import Foundation

struct ComoStatsEnvelope: Decodable, Sendable {
    let schema: Int
    let updated: String
    let scopes: [ComoStatsScope]

    var timestamp: Date? {
        let formatter = ISO8601DateFormatter()
        if let date = formatter.date(from: updated) { return date }
        formatter.formatOptions = [.withInternetDateTime,.withFractionalSeconds]
        return formatter.date(from: updated)
    }
    var individualScopes: [ComoStatsScope] {
        scopes.filter { $0.id != "history" && $0.complete && $0.covered > 0 }
    }
    var competitions: [String] {
        Array(Set(individualScopes.map(\.competition))).sorted()
    }
    var firstSeason: String? {
        individualScopes.map(\.season)
            .filter { $0.range(of: #"^\d{4}/\d{4}$"#, options: .regularExpression) != nil }
            .sorted().first
    }

    func playedScopes(name: String, birthDate: String?, coach: Bool) -> [ComoStatsScope] {
        individualScopes.filter { scope in
            guard let person = scope.person(name:name,birthDate:birthDate,coach:coach),
                  let appearances = person.metrics[coach ? "matches" : "appearances"] ?? nil else { return false }
            return appearances > 0
        }
    }
    func firstSeason(name: String, birthDate: String?, coach: Bool) -> String? {
        playedScopes(name:name,birthDate:birthDate,coach:coach).map(\.season)
            .filter { $0.range(of: #"^\d{4}/\d{4}$"#, options: .regularExpression) != nil }
            .sorted().first
    }
    func competitions(name: String, birthDate: String?, coach: Bool) -> [String] {
        Array(Set(playedScopes(name:name,birthDate:birthDate,coach:coach).map(\.competition))).sorted()
    }

    func validated(now: Date = Date()) throws -> ComoStatsEnvelope {
        guard schema == 1, let timestamp, timestamp <= now.addingTimeInterval(3600),
              !scopes.isEmpty, scopes.count <= 40,
              Set(scopes.map(\.id)).count == scopes.count else { throw URLError(.cannotParseResponse) }
        guard scopes.allSatisfy({ scope in
            !scope.id.isEmpty && scope.id.count <= 60 &&
            scope.covered >= 0 && scope.expected >= scope.covered && scope.expected <= 10000 &&
            (!scope.complete || scope.covered == scope.expected) &&
            scope.players.count <= 300 && scope.coaches.count <= 100
        }) else { throw URLError(.cannotParseResponse) }
        if let history = scopes.first(where: { $0.id == "history" }) {
            let parts = scopes.filter { $0.id != "history" }
            guard !parts.isEmpty,
                  history.covered == parts.reduce(0, { $0 + $1.covered }),
                  history.expected == parts.reduce(0, { $0 + $1.expected }),
                  !history.complete || parts.allSatisfy(\.complete) else { throw URLError(.cannotParseResponse) }
        }
        return self
    }

    func bestScope(name: String, birthDate: String?, coach: Bool) -> String? {
        let ordered = scopes.sorted { lhs, rhs in
            if (lhs.id == "history") != (rhs.id == "history") { return lhs.id == "history" }
            if lhs.season != rhs.season { return lhs.season > rhs.season }
            return lhs.id < rhs.id
        }
        return ordered.first {
            guard let person = $0.person(name:name,birthDate:birthDate,coach:coach) else { return false }
            return ((person.metrics[coach ? "matches" : "appearances"] ?? nil) ?? 0) > 0
        }?.id ?? ordered.first { $0.person(name:name,birthDate:birthDate,coach:coach) != nil }?.id ?? ordered.first?.id
    }
}
struct ComoStatsScope: Decodable, Identifiable, Sendable {
    let id: String
    let season: String
    let competition: String
    let covered: Int
    let expected: Int
    let complete: Bool
    let players: [ComoStatsPerson]
    let coaches: [ComoStatsPerson]

    func person(name: String, birthDate: String?, coach: Bool) -> ComoStatsPerson? {
        guard complete, covered > 0 else { return nil }
        let candidates = (coach ? coaches : players).filter {
            $0.name.compare(name, options: [.caseInsensitive, .diacriticInsensitive]) == .orderedSame &&
            (coach || $0.birthDate == birthDate)
        }
        guard candidates.count == 1, let candidate = candidates.first else { return nil }
        return candidate.checked(covered:covered,coach:coach)
    }
}
struct ComoStatsPerson: Decodable, Sendable {
    let name: String
    let birthDate: String?
    let metrics: [String: Double?]

    func checked(covered: Int, coach: Bool) -> ComoStatsPerson? {
        let countKeys: Set<String> = ["appearances","starts","minutes","goals","assists","cleanSheets","matches","wins","draws","losses","goalsFor","goalsAgainst","saves","clearances","interceptions","touches","chancesCreated"]
        func count(_ key: String) -> Double? {
            guard let value = metrics[key] ?? nil, value.isFinite, value >= 0,
                  value.rounded(.towardZero) == value else { return nil }
            return value
        }
        let mainKey = coach ? "matches" : "appearances"
        guard let total = count(mainKey), total <= Double(covered) else { return nil }
        var result = metrics
        for (key, raw) in metrics {
            guard let value = raw, value.isFinite, value >= 0,
                  !countKeys.contains(key) || value.rounded(.towardZero) == value else {
                result.updateValue(nil,forKey:key); continue
            }
        }
        func withhold(_ key: String) { result.updateValue(nil,forKey:key) }
        for key in ["starts","cleanSheets","wins","draws","losses"] {
            if let value = count(key), value > total { withhold(key) }
        }
        if let minutes = count("minutes"), minutes > total * 150 { withhold("minutes") }
        if coach, let wins = count("wins"), let draws = count("draws"), let losses = count("losses"),
           wins + draws + losses != total {
            for key in ["wins","draws","losses","winRate","pointsPerLeagueMatch"] { withhold(key) }
        }
        if let value = metrics["winRate"] ?? nil, value > 100 { withhold("winRate") }
        if let value = metrics["pointsPerLeagueMatch"] ?? nil, value > 3 { withhold("pointsPerLeagueMatch") }
        if let value = metrics["averageRating"] ?? nil, value > 10 { withhold("averageRating") }
        if total == 0 {
            for key in ["starts","minutes","goals","assists","cleanSheets","wins","draws","losses","goalsFor","goalsAgainst"] {
                if let value = count(key), value != 0 { withhold(key) }
            }
        }
        return ComoStatsPerson(name:name,birthDate:birthDate,metrics:result)
    }
}

// One shared read-only snapshot for every player and coach. Coalesce concurrent
// opens, keep the last valid response during network failures, never invent data.
actor ComoStatisticsCache {
    static let shared = ComoStatisticsCache()
    struct Result: Sendable {
        let snapshot: ComoStatsEnvelope
        let isCached: Bool
    }
    private var lastGood: ComoStatsEnvelope?
    private var checkedAt: Date?
    private var inFlight: Task<ComoStatsEnvelope, Error>?

    func load(now: Date = Date()) async throws -> Result {
        if let lastGood, let checkedAt, now.timeIntervalSince(checkedAt) >= 0,
           now.timeIntervalSince(checkedAt) < 300 {
            return Result(snapshot:lastGood,isCached:false)
        }
        if let inFlight {
            do {
                let incoming = try await inFlight.value
                if let lastGood, let old = lastGood.timestamp, let new = incoming.timestamp, new < old {
                    return Result(snapshot:lastGood,isCached:true)
                }
                return Result(snapshot:incoming,isCached:false)
            }
            catch {
                if let lastGood { return Result(snapshot:lastGood,isCached:true) }
                throw error
            }
        }
        let task = Task { try await Self.fetchSnapshot() }
        inFlight = task
        defer { inFlight = nil }
        do {
            let incoming = try await task.value
            if let lastGood, let old = lastGood.timestamp, let new = incoming.timestamp, new < old {
                return Result(snapshot:lastGood,isCached:true)
            }
            lastGood = incoming
            checkedAt = Date()
            return Result(snapshot:incoming,isCached:false)
        } catch {
            if let lastGood { return Result(snapshot:lastGood,isCached:true) }
            throw error
        }
    }

    private static func fetchSnapshot() async throws -> ComoStatsEnvelope {
        let url = URL(string:"https://1907-live-api.ekowasamoa.workers.dev/pitch/como-statistics")!
        let request = URLRequest(url:url,cachePolicy:.reloadIgnoringLocalCacheData,timeoutInterval:10)
        let (data,response) = try await URLSession.shared.data(for:request)
        guard let http = response as? HTTPURLResponse, http.statusCode == 200,
              http.url?.host == url.host, http.url?.path == url.path,
              data.count <= 1_000_000 else { throw URLError(.badServerResponse) }
        return try JSONDecoder().decode(ComoStatsEnvelope.self,from:data).validated()
    }
}
