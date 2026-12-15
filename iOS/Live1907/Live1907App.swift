import SwiftUI
import Foundation
import UIKit
import SafariServices
import ImageIO

private let blue = Heritage.actionBlue
private let navy = Color(red: 10/255, green: 37/255, blue: 64/255)
private let pale = Color(red: 207/255, green: 227/255, blue: 1)
private let nightBackground = Heritage.night
private let nightCard = Heritage.charcoalSurface
private let dayBackground = Heritage.ivory
private let nightAccent = Heritage.lake

struct Match: Codable, Identifiable {
    let id: String
    let date: String
    let time: String
    let competition: String
    let home: String
    let away: String
    let homeScore: Int?
    let awayScore: Int?
    let venue: String
    let matchday: Int?
    let details: MatchReport?
    let status: String?
    let providerMatchID: Int?
    var utcKickoff: String? = nil
    var stage: String? = nil
    var displayStatus: String? {
        switch status {
        case "IN_PLAY", "PAUSED": return "IN_PROGRESS"
        case "POSTPONED", "SUSPENDED": return status
        default: return nil
        }
    }
    var result: String? {
        guard let homeScore, let awayScore else { return nil }
        if homeScore == awayScore { return "D" }
        return (home == "Como" ? homeScore > awayScore : awayScore > homeScore) ? "W" : "L"
    }
    func withFinalScore(_ final:LiveObservation)->Match {
        guard score==nil,final.isConfirmedFinal else{return self}
        return Match(id:id,date:date,time:time,competition:competition,home:home,away:away,homeScore:final.home,awayScore:final.away,venue:venue,matchday:matchday,details:details,status:"FINISHED",providerMatchID:providerMatchID,utcKickoff:utcKickoff,stage:stage)
    }
    func pendingMatchday(at now:Date=Date(),observationStatus:String?=nil)->Bool {
        MatchdaySelection.pending(kickoff:kickoff,now:now,score:score,status:status,observationStatus:observationStatus)
    }
    var awaitingFinal:Bool {
        guard score==nil,["Serie A","UEFA Champions League"].contains(competition),
              !["POSTPONED","SUSPENDED","CANCELLED"].contains(status ?? ""),let kickoff else{return false}
        return Date().timeIntervalSince(kickoff)>=125*60
    }
    var score: String? {
        guard let homeScore, let awayScore else { return nil }
        return "\(homeScore) – \(awayScore)"
    }
    var kickoff: Date? {
        guard time != "TBD" else { return nil }
        let key=(date+"|"+time+"|"+(utcKickoff ?? "")) as NSString
        if let cached=FixtureDateMemo.dates.object(forKey:key) {return cached as Date}
        if let utcKickoff, let instant = ISO8601DateFormatter().date(from: utcKickoff) {
            FixtureDateMemo.dates.setObject(instant as NSDate,forKey:key);return instant
        }
        let formatter = DateFormatter()
        formatter.locale = Locale(identifier: "en_US_POSIX")
        formatter.timeZone = TimeZone(identifier: "Europe/Rome")
        formatter.dateFormat = "yyyy-MM-dd HH:mm"
        guard let instant=formatter.date(from: date + " " + time) else{return nil}
        FixtureDateMemo.dates.setObject(instant as NSDate,forKey:key)
        return instant
    }
    func localTime(in zone: TimeZone = .autoupdatingCurrent) -> String {
        guard let kickoff else { return time }
        let stamp = String(kickoff.timeIntervalSince1970)
        let offset = String(zone.secondsFromGMT(for:kickoff))
        let key:NSString = ["localTime",stamp,zone.identifier,offset].joined(separator:"|") as NSString
        if let cached=FixtureDateMemo.labels.object(forKey:key){return cached as String}
        let f = DateFormatter(); f.locale = Locale(identifier: "en_US_POSIX")
        f.timeZone = zone; f.dateFormat = "HH:mm"
        let label=f.string(from:kickoff)
        FixtureDateMemo.labels.setObject(label as NSString,forKey:key)
        return label
    }
    func localDay(in zone: TimeZone = .autoupdatingCurrent) -> String {
        guard let kickoff else { return date }
        let stamp = String(kickoff.timeIntervalSince1970)
        let offset = String(zone.secondsFromGMT(for:kickoff))
        let key:NSString = ["localDay",stamp,zone.identifier,offset].joined(separator:"|") as NSString
        if let cached=FixtureDateMemo.labels.object(forKey:key){return cached as String}
        let f = DateFormatter(); f.locale = Locale(identifier: "en_US_POSIX")
        f.timeZone = zone; f.dateFormat = "yyyy-MM-dd"
        let label=f.string(from:kickoff)
        FixtureDateMemo.labels.setObject(label as NSString,forKey:key)
        return label
    }
    func zoneLabel(in zone: TimeZone = .autoupdatingCurrent) -> String {
        guard let kickoff else { return "" }
        let offset = zone.secondsFromGMT(for: kickoff)
        if ["Europe/Rome","Europe/Paris","Europe/Berlin","Europe/Madrid","Europe/Zurich"].contains(zone.identifier) {
            return offset == 7200 ? "CEST" : "CET"
        }
        return zone.abbreviation(for: kickoff) ?? zone.identifier
    }
}

// Cache immutable date conversions rather than repeatedly constructing formatters in list bodies.
private enum FixtureDateMemo {
    static let dates:NSCache<NSString,NSDate> = {let c=NSCache<NSString,NSDate>();c.countLimit=512;return c}()
    static let labels:NSCache<NSString,NSString> = {let c=NSCache<NSString,NSString>();c.countLimit=1536;return c}()
}

struct Article: Codable, Identifiable, Equatable {
    let id: String
    let category: String
    let title: String
    let titleIT: String
    let date: String
    let url: URL
    let urlIT: URL
    let summary: String?
    let summaryIT: String?
    let publisher: String?
    let credit: String?
    let opponent: String?
    var imageURL: URL? = nil
    var imageCredit: String? = nil
    var feedCategories: [String]? = nil
    var feedPublishers: [String]? = nil
    var publishedAt: Date? = nil
}
struct MatchReport: Codable {
    let scorers: [GoalEvent]
    let comoXI: [Int]
    let substitutions: [Substitution]
    let attendance: Int?
    let sourceURL: URL
    let playerNames: [String: String]?
    let ratings: [String: Double]?
    let ratingSource: String?
}
struct GoalEvent: Codable {
    let minute: Int
    let addedTime: Int?
    let player: String
    let team: String
}
struct Substitution: Codable {
    let minute: Int
    let out: Int
    let `in`: Int
}
struct PlayerProfile: Codable {
    let nationality: String?
    let age: Int?
    let appearances: Int?
    let minutes: Int?
    let starts: Int?
    let goals: Int?
    let sourceURL: URL
    let sourceAge: String?
    var birthDate: String? = nil
    var birthSource: URL? = nil
    var countryCode: String? = nil
    var statsChecked: String? = nil
}
struct Player: Codable, Identifiable {
    let number: Int
    let name: String
    let position: String
    let photoURL: URL?
    let profile: PlayerProfile?
    var id: Int { number }
}
struct Standing: Codable {
    let position: Int
    let played: Int
    let points: Int
    let won: Int
    let drawn: Int
    let lost: Int
}
struct Snapshot: Codable {
    let schema: Int
    let revision: Int?
    let asOf: String
    let season: String
    let matches: [Match]
    let news: [Article]
    let standing: Standing
    let players: [Player]
    let sources: [String: URL]
    let teamCrests: [String: URL]?
    let competitionLogos: [String: URL]?
    let imageSource: URL?
    let leagueTable: [LeagueRow]?
    let championsTable: [LeagueRow]?
    let championsTableAsOf: String?
    let dataStatus: DataStatus?
}
struct DataStatus: Codable {
    let mode: String
    let provider: String?
    let footballUpdatedAt: String?
    let playerStatsStatus: String?
    let newsStatus: String?
    var leagueCheckedAt: String? = nil
    var europeCheckedAt: String? = nil
}
struct LeagueRow: Codable, Identifiable {
    let position: Int
    let team: String
    let points: Int
    let played: Int
    let won: Int
    let drawn: Int
    let lost: Int
    let goalDifference: Int
    var providerTeamID: Int? = nil
    var crestURL: URL? = nil
    var id: String { team }
}

extension Snapshot {
    var isStructurallyValid: Bool {
        guard !matches.isEmpty, !players.isEmpty,
              Set(matches.map { $0.id }).count == matches.count,
              Set(players.map { $0.number }).count == players.count,
              matches.allSatisfy({ match in
                  (match.home == "Como") != (match.away == "Como") &&
                  ((match.homeScore == nil) == (match.awayScore == nil)) &&
                  (match.homeScore ?? 0) >= 0 && (match.awayScore ?? 0) >= 0
              }) else { return false }
        let completed = matches.filter { $0.competition == "Serie A" && $0.score != nil }
        guard completed.count == standing.played,
              completed.filter({ $0.result == "W" }).count == standing.won,
              completed.filter({ $0.result == "D" }).count == standing.drawn,
              completed.filter({ $0.result == "L" }).count == standing.lost else { return false }
        if let rows = leagueTable {
            guard rows.count == 20, Set(rows.map { $0.team }).count == 20,
                  let como = rows.first(where: { $0.team == "Como" }),
                  como.played == standing.played, como.points == standing.points,
                  como.position == standing.position else { return false }
        }
        if let rows = championsTable {
            guard rows.count == 36, Set(rows.map { $0.team }).count == 36 else { return false }
        }
        return true
    }
}

enum WorkerFootball {
    static let base = URL(string: "https://1907-live-api.ekowasamoa.workers.dev")!
    struct Team: Decodable {
        let id: Int
        let name: String
        let shortName: String?
        let crest: URL?
    }
    struct Season: Decodable { let startDate: String }
    struct Row: Decodable {
        let position: Int
        let team: Team
        let points: Int
        let playedGames: Int
        let won: Int
        let draw: Int
        let lost: Int
        let goalDifference: Int
    }
    struct Table: Decodable { let type: String; let table: [Row] }
    struct Tables: Decodable { let season: Season; let standings: [Table] }
    struct Goals: Decodable { let home: Int?; let away: Int? }
    struct Score: Decodable { let fullTime: Goals? }
    struct FixtureTeam: Decodable { let id: Int?; let name:String?; let shortName:String? }
    struct Fixture: Decodable {
        let id: Int
        let season: Season?
        let utcDate: String?
        let status: String?
        let stage: String?
        let homeTeam: FixtureTeam?
        let awayTeam: FixtureTeam?
        let matchday: Int?
        let venue: String?
        let score: Score?
        let minute:Int?
        let lastUpdated:String?
    }
    struct Fixtures: Decodable { let matches: [Fixture] }
    struct Competition {
        let rows: [LeagueRow]
        let matches: [Match]
    }
    struct RefreshError: LocalizedError {
        let detail: String
        var errorDescription: String? { detail }
    }
    static func require(_ condition: Bool, _ reason: String = "Unexpected football data", line: Int = #line) throws {
        if !condition { throw RefreshError(detail: "\(reason) (check \(line))") }
    }
    static func fetch<T: Decodable>(_ path: String, as type: T.Type) async throws -> T {
        guard !InternalBeta.enabled else { throw URLError(.notConnectedToInternet) }
        let url = path.split(separator: "/").reduce(base) { $0.appendingPathComponent(String($1)) }
        let request = URLRequest(url: url, cachePolicy: .reloadIgnoringLocalCacheData, timeoutInterval: 15)
        do {
            let (bytes, response) = try await URLSession.shared.data(for: request)
            guard let http = response as? HTTPURLResponse, http.url?.scheme == "https",
                  http.url?.host == base.host else { throw URLError(.badServerResponse) }
            guard (200..<300).contains(http.statusCode) else {
                throw RefreshError(detail: "HTTP \(http.statusCode)")
            }
            guard bytes.count < 2_000_000 else { throw RefreshError(detail: "Response too large") }
            return try JSONDecoder().decode(type, from: bytes)
        } catch let error as DecodingError {
            let context: DecodingError.Context
            switch error {
            case .dataCorrupted(let c), .keyNotFound(_, let c), .typeMismatch(_, let c), .valueNotFound(_, let c): context = c
            @unknown default: throw RefreshError(detail: "\(path): invalid response")
            }
            throw RefreshError(detail: "\(path): invalid field " + context.codingPath.map { $0.stringValue }.joined(separator: "."))
        } catch {
            if Task.isCancelled || (error as? URLError)?.code == .cancelled { throw CancellationError() }
            throw RefreshError(detail: "\(path): \(error.localizedDescription)")
        }
    }
    static func label(_ team: Team, known: Set<String>) -> String {
        let names = [team.shortName, Optional(team.name)].compactMap { $0 }
        let aliases = ["internazionale":"Inter", "inter milano":"Inter", "inter milan":"Inter",
                       "ac milan":"Milan", "as roma":"Roma", "ssc napoli":"Napoli",
                       "paris sg":"Paris Saint-Germain", "psg":"Paris Saint-Germain",
                       "bayern munchen":"Bayern Munich", "bayern münchen":"Bayern Munich",
                       "leipzig":"RB Leipzig", "aek":"AEK Athens", "lens":"Lens",
                       "betis":"Real Betis", "sporting":"Sporting CP", "man city":"Manchester City",
                       "man united":"Manchester United", "man utd":"Manchester United",
                       "rc lens":"Lens", "racing club de lens":"Lens", "pae aek":"AEK Athens",
                       "aek athens fc":"AEK Athens", "barça":"Barcelona", "fc barcelona":"Barcelona",
                       "real madrid cf":"Real Madrid", "liverpool fc":"Liverpool", "arsenal fc":"Arsenal",
                       "manchester city fc":"Manchester City", "club brugge kv":"Club Brugge"]
        for name in names {
            if name.lowercased().split(whereSeparator: { !$0.isLetter }).contains("como") { return "Como" }
            if let alias = aliases[name.lowercased()] { return alias }
            if let old = known.first(where: { $0.caseInsensitiveCompare(name) == .orderedSame }) { return old }
        }
        return names.first ?? team.name
    }
    static func competition(_ route: String, name: String, size: Int, expectedMatches: Int,
                            year: String, old: Snapshot) async throws -> Competition {
        async let standingsRequest = fetch(route + "/standings", as: Tables.self)
        async let fixturesRequest = fetch(route + "/matches", as: Fixtures.self)
        let (standings, fixtures) = try await (standingsRequest, fixturesRequest)
        return try parseCompetition(route, name: name, size: size, expectedMatches: expectedMatches,
                                    year: year, old: old, standings: standings, fixtures: fixtures)
    }
    static let leagueStages:Set<String> = ["LEAGUE_STAGE","GROUP_STAGE"]
    static let knockoutStages:Set<String> = ["PLAYOFFS","PLAYOFF_ROUND_1","PLAYOFF_ROUND_2","LAST_16","QUARTER_FINALS","SEMI_FINALS","FINAL"]
    static func parseCompetition(_ route: String, name: String, size: Int, expectedMatches: Int,
                                 year: String, old: Snapshot, standings: Tables, fixtures: Fixtures) throws -> Competition {
        try require(standings.season.startDate.hasPrefix(year + "-"), "\(name): unexpected season")
        let totals = standings.standings.filter { $0.type == "TOTAL" && $0.table.count == size }
        try require(totals.count == 1, "\(name): incomplete league table")
        let table = totals[0].table
        let known = Set(old.teamCrests?.keys.map { $0 } ?? [])
            .union((old.leagueTable ?? []).map { $0.team })
            .union((old.championsTable ?? []).map { $0.team })
        var labels: [Int: String] = [:]
        var rows: [LeagueRow] = []
        for r in table {
            try require(labels[r.team.id] == nil)
            let team = label(r.team, known: known)
            labels[r.team.id] = team
            try require(r.playedGames >= 0 && r.won >= 0 && r.draw >= 0 && r.lost >= 0 &&
                        r.playedGames == r.won + r.draw + r.lost)
            rows.append(LeagueRow(position: r.position, team: team, points: r.points,
                                  played: r.playedGames, won: r.won, drawn: r.draw,
                                  lost: r.lost, goalDifference: r.goalDifference, providerTeamID: r.team.id,
                                  crestURL: r.team.crest))
        }
        try require(Set(labels.values).count == size && Set(rows.map { $0.position }) == Set(1...size))
        let comoIDs = labels.filter { $0.value == "Como" }.map { $0.key }
        try require(comoIDs.count == 1, "\(name): Como missing or duplicated")
        let como = comoIDs[0]
        let iso = ISO8601DateFormatter()
        let dateFormat = DateFormatter()
        dateFormat.locale = Locale(identifier: "en_US_POSIX")
        dateFormat.timeZone = TimeZone(identifier: "Europe/Rome")
        dateFormat.dateFormat = "yyyy-MM-dd"
        let timeFormat = DateFormatter()
        timeFormat.locale = Locale(identifier: "en_US_POSIX")
        timeFormat.timeZone = TimeZone(identifier: "Europe/Rome")
        timeFormat.dateFormat = "HH:mm"
        let oldMatches = old.matches.filter { $0.competition == name }
        var matches: [Match] = []
        var leaguePhaseCount=0
        for fixture in fixtures.matches {
            let homeID = fixture.homeTeam?.id, awayID = fixture.awayTeam?.id
            if homeID != como && awayID != como { continue }
            let european=route == "champions-league"
            let leaguePhase=Self.leagueStages.contains(fixture.stage ?? "")
            if european {
                let knockout=Self.knockoutStages.contains(fixture.stage ?? "")
                // Do not invent opponents for a placeholder slot. Keep all confirmed ties.
                if knockout && (homeID == nil || awayID == nil) {continue}
                try require(leaguePhase || knockout,"Unexpected Champions League stage")
            }
            if !european || leaguePhase {leaguePhaseCount += 1}
            try require(fixture.season?.startDate.hasPrefix(year + "-") == true, "\(name): fixture season mismatch")
            guard let h = homeID, let a = awayID, let home = labels[h], let away = labels[a],
                  let utc = fixture.utcDate, let date = iso.date(from: utc), let status = fixture.status,
                  ["SCHEDULED","TIMED","IN_PLAY","PAUSED","FINISHED","POSTPONED","SUSPENDED","CANCELLED"].contains(status)
            else { throw RefreshError(detail: "\(name): incomplete Como fixture \(fixture.id)") }
            let localDay = dateFormat.string(from: date)
            let finished = status == "FINISHED"
            let hs = finished ? fixture.score?.fullTime?.home : nil
            let ascore = finished ? fixture.score?.fullTime?.away : nil
            if finished { try require(hs != nil && ascore != nil && (hs ?? -1) >= 0 && (ascore ?? -1) >= 0) }
            let previous = oldMatches.first { $0.providerMatchID == fixture.id } ??
                oldMatches.first { $0.home == home && $0.away == away && $0.matchday == fixture.matchday && (!european || (leaguePhase ? Self.leagueStages.contains($0.stage ?? "LEAGUE_STAGE") : $0.stage == fixture.stage && $0.date == localDay)) }
            let same = finished && previous?.home == home && previous?.away == away &&
                previous?.date == localDay && previous?.homeScore == hs && previous?.awayScore == ascore
            matches.append(Match(id: "fd-" + String(fixture.id), date: localDay,
                                 time: status == "SCHEDULED" ? "TBD" : timeFormat.string(from: date),
                                 competition: name, home: home, away: away, homeScore: hs, awayScore: ascore,
                                 venue: fixture.venue ?? "", matchday: european && !leaguePhase ? nil : fixture.matchday,
                                 details: same ? previous?.details : nil, status: status,
                                 providerMatchID: fixture.id, utcKickoff: status == "SCHEDULED" ? nil : utc,stage:fixture.stage))
        }
        try require(leaguePhaseCount == expectedMatches && Set(matches.map { $0.id }).count == matches.count, "\(name): incomplete or duplicate league-phase fixtures")
        if route == "champions-league" {
            try require(matches.count <= expectedMatches+9,"Unexpected number of knockout fixtures")
            let knownKnockouts=oldMatches.filter{Self.knockoutStages.contains($0.stage ?? "") && $0.providerMatchID != nil}
            try require(knownKnockouts.allSatisfy{old in matches.contains{$0.providerMatchID==old.providerMatchID}},"Previously confirmed knockout fixture missing")
        }
        if route == "serie-a" {
            guard let row = rows.first(where: { $0.team == "Como" }) else { throw URLError(.cannotParseResponse) }
            let completed = matches.filter { $0.score != nil }
            try require(completed.count == row.played &&
                        completed.filter { $0.result == "W" }.count == row.won &&
                        completed.filter { $0.result == "D" }.count == row.drawn &&
                        completed.filter { $0.result == "L" }.count == row.lost, "Serie A: fixtures and standings temporarily disagree")
        }
        return Competition(rows: rows.sorted { $0.position < $1.position }, matches: matches)
    }
    struct Outcome {
        let competition: Competition?
        let error: String?
    }
    static func attempt(_ route: String, name: String, size: Int, expectedMatches: Int,
                        year: String, old: Snapshot) async -> Outcome {
        do {
            return Outcome(competition: try await competition(route, name: name, size: size,
                               expectedMatches: expectedMatches, year: year, old: old), error: nil)
        } catch {
            return Outcome(competition: nil, error: name + ": " + error.localizedDescription)
        }
    }
    static func refreshed(_ old: Snapshot) async throws -> (Snapshot, String?) {
        guard let year = old.season.split(separator: "/").first else { throw URLError(.cannotParseResponse) }
        async let leagueRequest = attempt("serie-a", name: "Serie A", size: 20, expectedMatches: 38, year: String(year), old: old)
        async let europeRequest = attempt("champions-league", name: "UEFA Champions League", size: 36, expectedMatches: 8, year: String(year), old: old)
        let (league, europe) = await (leagueRequest, europeRequest)
        try Task.checkCancellation()
        return try combine(old, league: league, europe: europe)
    }
    static func combine(_ old: Snapshot, league: Outcome, europe: Outcome) throws -> (Snapshot, String?) {
        let errors = [league.error, europe.error].compactMap { $0 }.joined(separator: "\n")
        guard league.competition != nil || europe.competition != nil else {
            throw RefreshError(detail: errors.isEmpty ? "Football data unavailable" : errors)
        }
        var matches = old.matches
        var standing = old.standing
        if let updated = league.competition, let como = updated.rows.first(where: { $0.team == "Como" }) {
            matches.removeAll { $0.competition == "Serie A" }
            matches += updated.matches
            standing = Standing(position: como.position, played: como.played, points: como.points,
                                won: como.won, drawn: como.drawn, lost: como.lost)
        }
        if let updated = europe.competition {
            matches.removeAll { $0.competition == "UEFA Champions League" }
            matches += updated.matches
        }
        matches.sort { $0.date == $1.date ? $0.id < $1.id : $0.date < $1.date }
        let dayFormat = DateFormatter()
        dayFormat.locale = Locale(identifier: "en_US_POSIX")
        dayFormat.timeZone = TimeZone(identifier: "Europe/Rome")
        dayFormat.dateFormat = "yyyy-MM-dd"
        let now = Date()
        let day = dayFormat.string(from: now)
        let checked = ISO8601DateFormatter().string(from: now)
        var status = DataStatus(mode: errors.isEmpty ? "provider" : "partial", provider: "Football-Data.org",
                                footballUpdatedAt: nil, playerStatsStatus: "unverified",
                                newsStatus: old.dataStatus?.newsStatus ?? "editorial")
        status.leagueCheckedAt = league.competition != nil ? checked : old.dataStatus?.leagueCheckedAt
        status.europeCheckedAt = europe.competition != nil ? checked : old.dataStatus?.europeCheckedAt
        let next = Snapshot(schema: old.schema, revision: old.revision, asOf: day, season: old.season,
                            matches: matches, news: old.news, standing: standing,
                            players: old.players, sources: old.sources, teamCrests: old.teamCrests,
                            competitionLogos: old.competitionLogos, imageSource: old.imageSource,
                            leagueTable: league.competition?.rows ?? old.leagueTable,
                            championsTable: europe.competition?.rows ?? old.championsTable,
                            championsTableAsOf: europe.competition != nil ? day : old.championsTableAsOf,
                            dataStatus: status)
        try require(next.isStructurallyValid, "Combined snapshot failed validation")
        return (next, errors.isEmpty ? nil : errors)
    }
}

@MainActor
final class FootballStore: ObservableObject {
    @Published private(set) var data: Snapshot?
    @Published private(set) var loading = false
    @Published private(set) var failed = false
    @Published private(set) var refreshError: String?
    @Published private(set) var partialRefresh = false
    @Published private(set) var lastSuccessfulRefresh: Date?
    let liveUpdates=LiveMatchUpdates()
    private var liveLoading=false
    private(set) var livePollDelay:Double=15
    private var liveLastAttempt:Date?
    private var fallbackLastAttempt:Date?
    private let cacheKey = "1907.snapshot.v7"
    private let endpoint = URL(string: "https://raw.githubusercontent.com/TheRingCorrupts/1907-live/main/data/snapshot.json")!
    private var lastAttempt: Date?
    private let refreshCompletion = RefreshCompletion()
    init() {
        let decoder = JSONDecoder()
        let cached = (InternalBeta.enabled ? nil : UserDefaults.standard.data(forKey: cacheKey)).flatMap { try? decoder.decode(Snapshot.self, from: $0) }
        let bundled = Bundle.main.url(forResource: "snapshot", withExtension: "json").flatMap { try? Data(contentsOf: $0) }.flatMap { try? decoder.decode(Snapshot.self, from: $0) }
        if let cached, cached.schema == 1, cached.isStructurallyValid, cached.asOf >= (bundled?.asOf ?? ""), (cached.revision ?? 0) >= (bundled?.revision ?? 0) { data = cached }
        else { data = bundled.flatMap { $0.isStructurallyValid ? $0 : nil } }
    }
    func refreshLive(force:Bool=false) async {
        guard !InternalBeta.enabled else { return }
        guard !liveLoading,let snapshot=data else{return}
        if !force,let liveLastAttempt,Date().timeIntervalSince(liveLastAttempt)<14{return}
        let now=Date()
        let candidates=snapshot.matches.filter{match in
            guard match.score==nil,liveUpdates.observations[LiveObservation.key(match)]?.isConfirmedFinal != true,["Serie A","UEFA Champions League"].contains(match.competition),let kickoff=match.kickoff else{return false}
            let delta=now.timeIntervalSince(kickoff)
            return (-900...14400).contains(delta)
        }
        let keys=Set(candidates.map(LiveObservation.key))
        var inPlay=liveUpdates.observations.filter{keys.contains($0.key)}
        defer {
            if !Task.isCancelled {
                let newlyFinished=inPlay.contains{ key,value in
                    value.isConfirmedFinal && liveUpdates.observations[key]?.isConfirmedFinal != true
                }
                liveUpdates.replace(inPlay)
                // Allow the existing standings refresh loop to retry immediately
                // without assuming that the provider table already includes the result.
                if newlyFinished {lastAttempt=nil}
            }
        }
        livePollDelay = candidates.isEmpty ? 60 : 15
        guard !candidates.isEmpty else{return}
        liveLoading=true;liveLastAttempt=now
        defer{liveLoading=false}
        var pitchKeys=Set<String>()
        do {
            let payload=try await WorkerFootball.fetch("pitch/live",as:PitchClient.Payload.self)
            if payload.provider=="PitchAPI" {
                for match in candidates {
                    let entries=payload.matches.filter{$0.matches(match)}
                    if entries.count==1,let entry=entries.first,let observation=entry.observation(),!observation.stale {
                        let key=LiveObservation.key(match)
                        inPlay[key]=LiveObservation.preferred(previous:inPlay[key],incoming:observation)
                        // A delayed/stale-looking in-play report should not block a
                        // confirmed full-time score from the secondary provider.
                        if inPlay[key]?.awaitingFinal(kickoff:match.kickoff,now:now) != true {pitchKeys.insert(key)}
                    }
                }
            }
        }catch{if Task.isCancelled{return}}
        guard pitchKeys.count<candidates.count else{return}
        if !force,let fallbackLastAttempt,now.timeIntervalSince(fallbackLastAttempt)<55{return}
        fallbackLastAttempt=now
        let year=String(snapshot.season.split(separator:"/").first ?? "")
        let known=Set(snapshot.matches.flatMap{[$0.home,$0.away]})
        for competition in Set(candidates.map{$0.competition}).sorted() {
            let route=competition=="Serie A" ? "serie-a":"champions-league"
            do {
                let payload=try await WorkerFootball.fetch(route+"/matches",as:WorkerFootball.Fixtures.self)
                try Task.checkCancellation()
                for match in candidates where match.competition==competition && !pitchKeys.contains(LiveObservation.key(match)) {
                    let rows=competition=="Serie A" ? snapshot.leagueTable : snapshot.championsTable
                    let homeID=rows?.first{$0.team==match.home}?.providerTeamID
                    let awayID=rows?.first{$0.team==match.away}?.providerTeamID
                    func label(_ team:WorkerFootball.FixtureTeam?)->String? {
                        guard let team,let id=team.id,let name=team.name else{return nil}
                        return WorkerFootball.label(WorkerFootball.Team(id:id,name:name,shortName:team.shortName,crest:nil),known:known)
                    }
                    let matched=payload.matches.filter{fixture in
                        guard fixture.season?.startDate.hasPrefix(year+"-")==true else{return false}
                        if let id=match.providerMatchID{return id==fixture.id}
                        guard let utc=fixture.utcDate,let instant=ISO8601DateFormatter().date(from:utc),let kickoff=match.kickoff,abs(instant.timeIntervalSince(kickoff))<60 else{return false}
                        if let homeID,let awayID{return fixture.homeTeam?.id==homeID && fixture.awayTeam?.id==awayID}
                        return label(fixture.homeTeam)==match.home && label(fixture.awayTeam)==match.away
                    }
                    guard matched.count==1,let fixture=matched.first,let status=fixture.status else{continue}
                    let key=LiveObservation.key(match)
                    if let observation=LiveObservation.make(status:status,home:fixture.score?.fullTime?.home,away:fixture.score?.fullTime?.away,minute:fixture.minute,checked:Date(),updated:fixture.lastUpdated) {
                        inPlay[key]=LiveObservation.preferred(previous:inPlay[key],incoming:observation)
                    } else if inPlay[key]==nil {continue}
                }
            }catch{if Task.isCancelled{return}}
        }
    }
    func refresh(force: Bool = false) async {
        guard !InternalBeta.enabled else { return }
        if loading {
            if force && !Task.isCancelled { await refreshCompletion.wait() }
            return
        }
        guard !Task.isCancelled else {return}
        if !force, let lastAttempt, Date().timeIntervalSince(lastAttempt) < (failed ? 30 : 300) { return }
        lastAttempt = Date()
        refreshCompletion.begin()
        loading = true
        defer { loading = false; refreshCompletion.finish() }
        do {
            // The editorial snapshot supplies news, squad and cup data; a temporary
            // GitHub failure must not prevent a refresh from the football Worker.
            var baseline = data
            do {
                var components = URLComponents(url: endpoint, resolvingAgainstBaseURL: false)!
                components.queryItems = [URLQueryItem(name: "revision", value: "7")]
                let request = URLRequest(url: components.url ?? endpoint, cachePolicy: .reloadIgnoringLocalCacheData, timeoutInterval: 5)
                let (bytes, response) = try await URLSession.shared.data(for: request)
                guard let http = response as? HTTPURLResponse, (200..<300).contains(http.statusCode),
                      http.url?.scheme == "https", bytes.count < 2_000_000 else { throw URLError(.badServerResponse) }
                let editorial = try await Task.detached(priority:.utility) { try JSONDecoder().decode(Snapshot.self,from:bytes) }.value
                try Task.checkCancellation()
                if editorial.schema == 1, (editorial.revision ?? 0) >= (baseline?.revision ?? 0),
                   editorial.isStructurallyValid,
                   baseline == nil || (editorial.revision ?? 0) > (baseline?.revision ?? 0) ||
                   (baseline?.dataStatus?.provider == nil && editorial.asOf >= (baseline?.asOf ?? "")) {
                    // New editorial revisions update news and squad without replacing newer football results.
                    if let existing = baseline, existing.season == editorial.season, existing.dataStatus?.provider != nil {
                        baseline = Snapshot(schema: existing.schema, revision: editorial.revision, asOf: existing.asOf,
                            season: existing.season, matches: existing.matches.filter { $0.competition != "Coppa Italia" } +
                                editorial.matches.filter { $0.competition == "Coppa Italia" },
                            news: editorial.news, standing: existing.standing, players: editorial.players,
                            sources: editorial.sources, teamCrests: editorial.teamCrests,
                            competitionLogos: editorial.competitionLogos, imageSource: editorial.imageSource,
                            leagueTable: existing.leagueTable, championsTable: existing.championsTable,
                            championsTableAsOf: existing.championsTableAsOf, dataStatus: existing.dataStatus)
                    } else { baseline = editorial }
                }
            } catch {
                // Keep the last accepted snapshot as a baseline.
            }
            guard let baseline else { throw URLError(.cannotParseResponse) }
            try Task.checkCancellation()
            let (next, warning) = try await WorkerFootball.refreshed(baseline)
            try Task.checkCancellation()
            let bytes = try await Task.detached(priority:.utility) { try JSONEncoder().encode(next) }.value
            try Task.checkCancellation()
            data = next
            lastSuccessfulRefresh = Date()
            if partialRefresh != (warning != nil) {partialRefresh = warning != nil}
            if refreshError != warning {refreshError = warning}
            if failed != (warning != nil) {failed = warning != nil}
            UserDefaults.standard.set(bytes, forKey: cacheKey)
        } catch {
            if Task.isCancelled || error is CancellationError || (error as? URLError)?.code == .cancelled {
                lastAttempt = nil
                return
            }
            failed = true
            refreshError = error.localizedDescription
        }
    }
}

struct Words {
    static func team(_ name: String, _ language: String) -> String {
        guard language == "it" else { return name }
        return ["Barcelona":"Barcellona", "Bayern Munich":"Bayern Monaco", "RB Leipzig":"Lipsia", "AEK Athens":"AEK Atene", "Slavia Prague":"Slavia Praga", "Real Betis":"Betis Siviglia", "Stuttgart":"Stoccarda", "Inter Milan":"Inter"].first(where: { $0.key == name })?.value ?? name
    }
    static func competition(_ name: String, _ language: String) -> String {
        switch name {
        case "UEFA Champions League", "Champions League": return get("Champions League", "Champions League", language)
        case "Coppa Italia": return get("Coppa Italia", "Coppa Italia", language)
        default: return name
        }
    }
    static func get(_ english: String, _ italian: String, _ language: String) -> String {
        if language == "it" { return italian }
        return InterfaceLanguage.translate(english, language: language)
    }
    private static let dayLabels: NSCache<NSString,NSString> = {
        let cache=NSCache<NSString,NSString>(); cache.countLimit=512; return cache
    }()
    static func date(_ raw: String, _ language: String) -> String {
        let key = (language+"|"+raw) as NSString
        if let cached=dayLabels.object(forKey:key) {return cached as String}
        let parser = DateFormatter()
        parser.locale = Locale(identifier: "en_US_POSIX")
        parser.timeZone = TimeZone(identifier: "Europe/Rome")
        parser.dateFormat = "yyyy-MM-dd"
        guard let date = parser.date(from: raw) else { return raw }
        parser.locale = InterfaceLanguage.locale(language)
        parser.dateFormat = "EEE d MMM"
        let label=parser.string(from:date)
        dayLabels.setObject(label as NSString,forKey:key)
        return label
    }
}
enum Official {
    static func url(_ english: String, _ italian: String, _ language: String) -> URL {
        URL(string: language == "it" ? italian : english)!
    }
    static func fixtures(_ lang: String) -> URL { url("https://comofootball.com/en/fixtures-and-results/", "https://comofootball.com/partite/", lang) }
    static func standings(_ lang: String) -> URL { url("https://en.legaseriea.it/serie-a/standings?lang=en", "https://www.legaseriea.it/serie-a/classifica", lang) }
    static func news(_ lang: String) -> URL { url("https://comofootball.com/en/latest-news/", "https://comofootball.com/ultime-notizie/", lang) }
    static func squad(_ lang: String) -> URL { url("https://comofootball.com/en/players/", "https://comofootball.com/squadra/", lang) }
}

@main
struct Live1907App: App {
    init() { NativeTabPalette.installDefaults() }
    @StateObject private var store = FootballStore()
    @StateObject private var newsStore = ComoNewsStore()
    @StateObject private var translations = NewsTranslationStore()
    @StateObject private var womenStore = WomenFootballStore()
    @StateObject private var sharedRoster = ClubRosterStore()
    @AppStorage("appearance") private var appearance = "system"
    @AppStorage("language") private var language = "en"
    var body: some Scene {
        WindowGroup {
            Root().modifier(InternalBetaNotice()).environmentObject(store).environmentObject(store.liveUpdates).environmentObject(newsStore).environmentObject(translations).environmentObject(womenStore).environmentObject(sharedRoster)
                 .font(AppFont.font(.body))
                .environment(\.locale, InterfaceLanguage.locale(language))
                .task { UserDefaults.standard.removeObject(forKey:"mySubscriptions") }
                .preferredColorScheme(appearance == "dark" ? .dark : appearance == "light" ? .light : nil)
        }
    }
}

struct Root: View {
    @Environment(\.colorScheme) private var scheme
    @Environment(\.scenePhase) private var phase
    @AppStorage("language") private var language = "en"
    @State private var selected = 0
    @State private var matchMode = 0
    @State private var matchesRoute = 0
    @AppStorage("preferredWomenTeam") private var womenMatches = false
    @State private var tableCompetition = 0
    @State private var scrollEvents = Array(repeating:TabScrollRequest(),count:5)
    @State private var homeNewsPath: [NewsRoute] = []
    @State private var newsPath: [NewsRoute] = []
    @State private var lastReselectedTab: Int?
    @State private var lastReselection = Date.distantPast
    private func reselectTab(_ index:Int) {
        let now=Date()
        guard lastReselectedTab != index || now.timeIntervalSince(lastReselection) > 0.15 else {return}
        lastReselectedTab=index;lastReselection=now
        resetTab(index,animated:true)
    }
    private func resetTab(_ index: Int, animated: Bool) {
        guard scrollEvents.indices.contains(index) else { return }
        if index == 0 && !homeNewsPath.isEmpty { homeNewsPath.removeAll() }
        if index == 2 && !newsPath.isEmpty { newsPath.removeAll() }
        scrollEvents[index] = TabScrollRequest(revision:scrollEvents[index].revision+1,animated:animated)
    }
    private var tabSelection: Binding<Int> {
        Binding(get: { selected }, set: { value in
            if selected != value { selected = value }
            else { reselectTab(value) }
        })
    }
    var body: some View {
        TabView(selection: tabSelection) {
            NavigationStack(path:$homeNewsPath) {
                HomeView(selection: $selected, matchMode: $matchMode, tableCompetition: $tableCompetition, womenMatches: $womenMatches, matchesRoute: $matchesRoute)
                    .environment(\.tabScrollEvent, scrollEvents[0])
                    .navigationDestination(for:NewsRoute.self) { NewsReader(article:$0.article) }
            }
                .toolbar(.hidden,for:.tabBar)
                .tabItem { Label(Words.get("Home", "Home", language), systemImage: "house") }.tag(0)
            NavigationStack { MatchesView(mode: $matchMode, tableCompetition: $tableCompetition, women: $womenMatches).environment(\.tabScrollEvent, scrollEvents[1]) }
                .id(matchesRoute)
                .toolbar(.hidden,for:.tabBar)
                .tabItem { Label(Words.get("Matches", "Partite", language), systemImage: "calendar") }.tag(1)
            NavigationStack(path:$newsPath) {
                NewsView(women: $womenMatches)
                    .environment(\.tabScrollEvent, scrollEvents[2])
                    .navigationDestination(for:NewsRoute.self) { NewsReader(article:$0.article) }
            }
                .toolbar(.hidden,for:.tabBar)
                .tabItem { Label(Words.get("News","News",language), systemImage: "newspaper") }.tag(2)
            NavigationStack { SquadView(women: $womenMatches).environment(\.tabScrollEvent, scrollEvents[3]) }
                .toolbar(.hidden,for:.tabBar)
                .tabItem { Label(Words.get("Squad", "Rosa", language), systemImage: "tshirt") }.tag(3)
            NavigationStack { MoreView().environment(\.tabScrollEvent, scrollEvents[4]) }
                .toolbar(.hidden,for:.tabBar)
                .tabItem { Label(Words.get("More", "Altro", language), systemImage: "ellipsis") }.tag(4)
        }
        .toolbar(.hidden,for:.tabBar)
        .safeAreaInset(edge:.bottom,spacing:0) {
            EditionTabBar(selection:tabSelection,language:language)
        }
        .modifier(AppDataLifecycle(phase:phase,language:language,newsVisible:selected == 0 || selected == 2))
        // A normal tab change preserves navigation and scroll state; only reselectTab resets it.
        .sensoryFeedback(.selection,trigger:selected)
        .tint(scheme == .dark ? nightAccent : blue)
    }
}

// Keep provider publications and translation preparation out of the navigation root.
private struct AppDataLifecycle:ViewModifier {
    @EnvironmentObject private var store:FootballStore
    @EnvironmentObject private var newsStore:ComoNewsStore
    @EnvironmentObject private var roster:ClubRosterStore
    let phase:ScenePhase
    let language:String
    let newsVisible:Bool
    func body(content:Content)->some View {
        content.modifier(NewsTranslationHost(articles:newsVisible ? newsStore.articles(editorial:store.data?.news ?? [],language:language):[],language:language))
        .task(id:phase) {
            guard phase == .active else{return}
            while !Task.isCancelled {
                await newsStore.refresh()
                do {try await Task.sleep(for:.seconds(300))} catch{return}
            }
        }
        .task(id:phase) {
            guard phase == .active else{return}
            while !Task.isCancelled {
                await store.refresh()
                do {try await Task.sleep(for:.seconds(60))} catch{return}
            }
        }
        .task(id:phase) {
            guard phase == .active else{return}
            while !Task.isCancelled {
                await store.refreshLive()
                do {try await Task.sleep(for:.seconds(store.livePollDelay))} catch{return}
            }
        }
        .task(id:phase) {
            guard phase == .active else{return}
            while !Task.isCancelled {
                await roster.refresh()
                do {try await Task.sleep(for:.seconds(900))} catch{return}
            }
        }
    }
}

struct Surface<Content: View>: View {
    @Environment(\.colorScheme) private var scheme
    @ViewBuilder let content: Content
    var body: some View {
        content.padding(12)
            .frame(maxWidth: .infinity, alignment: .leading)
            .background(scheme == .dark ? nightCard : Heritage.paperSurface)
            .overlay(alignment:.top) { Rectangle().fill(Heritage.border(scheme)).frame(height:1).allowsHitTesting(false) }
    }
}

private struct DefaultPageRefresh: ViewModifier {
    @EnvironmentObject private var store: FootballStore
    func body(content:Content)->some View {
        content.refreshable { await store.refresh(force:true) }
    }
}

private struct PageRefresh: ViewModifier {
    let action: (() async -> Void)?
    @ViewBuilder func body(content:Content)->some View {
        if let action {
            content.refreshable { await action() }
        } else {
            content.modifier(DefaultPageRefresh())
        }
    }
}

struct Page<Content: View>: View {
    var masthead:Binding<Bool>? = nil
    var refreshAction: (() async -> Void)? = nil
    @Environment(\.colorScheme) private var scheme
    @ViewBuilder let content: Content
    @Environment(\.tabScrollEvent) private var tabScrollEvent
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var appliedScrollRevision = 0
    var body: some View {
        VStack(spacing:0) {
        if let masthead {
            HeritageMasthead(women:masthead).padding(.horizontal,18).padding(.bottom,2)
                .background(scheme == .dark ? nightBackground : dayBackground)
        }
        ScrollViewReader { proxy in
            ScrollView {
                VStack(alignment:.leading,spacing:0) {
                    Color.clear.frame(height:1).id("tab-top").accessibilityHidden(true)
                    LazyVStack(alignment: .leading, spacing: MatchdayEdition.sectionSpacing) {
                        content
                    }.frame(maxWidth:760).padding(.horizontal,18).padding(.bottom,12).padding(.top,2).frame(maxWidth:.infinity)
                }
            }
            .modifier(PageRefresh(action:refreshAction))
            .scrollDismissesKeyboard(.interactively)
            .task(id:tabScrollEvent) { @MainActor in
                let request = tabScrollEvent
                guard request.revision != appliedScrollRevision else { return }
                await Task.yield()
                guard !Task.isCancelled else { return }
                request.perform(proxy,to:"tab-top",reduceMotion:reduceMotion)
                appliedScrollRevision = request.revision
            }
        }
        }
        .background((scheme == .dark ? nightBackground : dayBackground).ignoresSafeArea())
        .toolbarBackground(scheme == .dark ? nightBackground : dayBackground, for: .navigationBar)
        .toolbarBackground(.visible, for: .navigationBar)
        .toolbarColorScheme(scheme, for: .navigationBar)
        .navigationBarTitleDisplayMode(.inline)
    }
}

struct SnapshotNote: View {
    var compact=false
    @EnvironmentObject private var store: FootballStore
    @AppStorage("language") private var lang = "en"
    var body: some View {
        VStack(alignment: .leading, spacing: 4) {
            HStack(spacing: 6) {
                Image(systemName: store.failed ? "wifi.slash" : "clock")
                if let data = store.data {
                    Text((data.dataStatus?.mode == "partial" ? Words.get("Partial football update", "Aggiornamento parziale", lang) : data.dataStatus?.mode == "provider" ? Words.get("SA / UCL sync", "Sync Serie A / UCL", lang) : Words.get("Editorial snapshot", "Dati redazionali", lang)) + " · " + Words.date(data.asOf,lang))
                } else { Text(Words.get("Data unavailable", "Dati non disponibili", lang)) }
                Spacer()
                if store.loading { ProgressView().controlSize(.small) }
            }
            if compact { EmptyView() }
            else if store.loading { Text(Words.get("Updating football data…", "Aggiornamento dati calcio…", lang)) }
            else if store.partialRefresh || (!store.failed && store.data?.dataStatus?.mode == "partial") { Text(Words.get("Some data may be older. See More for details.", "Alcuni dati potrebbero non essere aggiornati. Vedi Altro.", lang)) }
            else if store.failed { Text(Words.get("Could not update. Showing last saved data.", "Aggiornamento non riuscito; dati salvati.", lang)) }
            else { Text(Words.get("Not a real-time feed", "Non in diretta", lang)) }
        }.font(AppFont.font(.caption2)).foregroundStyle(.secondary)
    }
}
struct DataStatusView: View {
    @EnvironmentObject private var store: FootballStore
    @AppStorage("language") private var lang = "en"
    var body: some View {
        let status = store.data?.dataStatus
        VStack(alignment: .leading, spacing: 8) {
            LabeledContent(Words.get("Football data", "Dati calcio", lang), value: status?.provider != nil ? "Football-Data.org" : Words.get("Editorial", "Redazionale", lang))
            if let checked = status?.leagueCheckedAt { Text("Serie A · " + checked).font(AppFont.font(.caption)).foregroundStyle(.secondary) }
            if let checked = status?.europeCheckedAt { Text("UCL · " + checked).font(AppFont.font(.caption)).foregroundStyle(.secondary) }
            if let time = status?.footballUpdatedAt { Text(time).font(AppFont.font(.caption)).foregroundStyle(.secondary) }
            LabeledContent(Words.get("Player statistics", "Statistiche giocatori", lang), value: Words.get("Pending verification", "Da verificare", lang))
            LabeledContent(Words.get("News","News",lang), value: Words.get("Independent publisher feeds", "Feed delle fonti", lang))
            LabeledContent(Words.get("Ratings", "Voti", lang), value: Words.get("Unavailable", "Non disponibili", lang))
            if let detail = store.refreshError {
                Text(detail).font(.caption.monospaced()).textSelection(.enabled).foregroundStyle(.secondary)
            }
            if let last = store.lastSuccessfulRefresh {
                Text(Words.get("Last device refresh: ", "Ultimo aggiornamento: ", lang) + last.formatted()).font(AppFont.font(.caption)).foregroundStyle(.secondary)
            }
            Text(Words.get("Football data provided by the Football-Data.org API","Dati calcio forniti dall’API Football-Data.org",lang)).font(AppFont.font(.caption)).foregroundStyle(.secondary)
        }
    }
}
struct SectionHeading: View {
    let title: String
    var action: String? = nil
    var onTap: (() -> Void)? = nil
    var body: some View {
        HStack {
            Text(title).font(AppFont.font(.title2,weight:.bold)).foregroundStyle(.primary)
            Spacer()
            if let action, let onTap { Button(action: onTap) { Label(action,systemImage:"arrow.right").labelStyle(.titleAndIcon).font(AppFont.font(.caption,weight:.medium)) }.buttonStyle(.plain).foregroundStyle(.tint) }
        }
    }
}

// Media requests use the provider's public HTTPS CDN; no API key in the app.
@MainActor
private enum MediaCache {
    static let memory: NSCache<NSURL, UIImage> = {
        let cache = NSCache<NSURL, UIImage>()
        cache.totalCostLimit = 48 * 1024 * 1024
        return cache
    }()
    private static var inFlight: [URL: Task<UIImage, Error>] = [:]
    private static let failures: NSCache<NSURL,NSDate> = {
        let c = NSCache<NSURL,NSDate>(); c.countLimit = 200; return c
    }()
    private static let darkLeagueMemory=NSCache<UIImage,UIImage>()
    static func darkLeagueImage(_ image:UIImage)->UIImage {
        if let cached=darkLeagueMemory.object(forKey:image) {return cached}
        guard let cg=image.cgImage else{return image}
        let adjusted=UIImage(cgImage:LeagueLogoCleanup.darkAppearance(cg),scale:image.scale,orientation:image.imageOrientation)
        darkLeagueMemory.countLimit=8
        darkLeagueMemory.setObject(adjusted,forKey:image)
        return adjusted
    }
    // Small decoded crests stay resident independently of the portrait cache.
    private static var crestMemory: [URL:UIImage] = [:]
    static func cached(_ url: URL) -> UIImage? {
        guard !InternalBeta.enabled else { return nil }
        return crestMemory[url] ?? memory.object(forKey:url as NSURL)
    }
    static let session: URLSession = {
        let config = URLSessionConfiguration.default
        config.urlCache = URLCache(memoryCapacity: 12 * 1024 * 1024, diskCapacity: 48 * 1024 * 1024, diskPath: "1907-media-v2")
        config.requestCachePolicy = .useProtocolCachePolicy
        config.timeoutIntervalForRequest = 20
        config.httpMaximumConnectionsPerHost = 4
        return URLSession(configuration: config)
    }()
    static func load(_ url: URL, fresh: Bool = false) async throws -> UIImage {
        guard !InternalBeta.enabled else { throw URLError(.notConnectedToInternet) }
        guard allowed(url) else { throw URLError(.unsupportedURL) }
        if !fresh, let image = cached(url) { return image }
        if !fresh, let task = inFlight[url] { return try await task.value }
        if fresh {
            let image = try await download(url, fresh: true)
            failures.removeObject(forKey:url as NSURL)
            return image
        }
        if let retryAfter = failures.object(forKey:url as NSURL), retryAfter.timeIntervalSinceNow > 0 {
            throw URLError(.resourceUnavailable)
        }
        let task = Task(priority:.utility) { try await download(url, fresh: false) }
        inFlight[url] = task
        defer { inFlight[url] = nil }
        do {
            let image = try await task.value
            failures.removeObject(forKey:url as NSURL)
            return image
        } catch {
            if !(error is CancellationError) && (error as? URLError)?.code != .cancelled {
                failures.setObject(Date().addingTimeInterval(30) as NSDate,forKey:url as NSURL)
            }
            throw error
        }
    }
    static func preload(_ urls: [URL]) async {
        // Limit speculative downloads so visible rows and the football API remain responsive.
        for start in stride(from: 0, to: urls.count, by: 4) {
            if Task.isCancelled { return }
            let end = min(start + 4, urls.count)
            await withTaskGroup(of: Void.self) { group in
                for url in urls[start..<end] {
                    group.addTask { _ = try? await load(url) }
                }
            }
        }
    }
    private static func allowed(_ url: URL) -> Bool {
        guard url.scheme == "https", url.user == nil, url.password == nil, url.port == nil,
              let host = url.host?.lowercased() else { return false }
        return ["media.api-sports.io", "d251ktlxwvtnkw.cloudfront.net", "crests.football-data.org", "upload.wikimedia.org", "thumb.wikimedia.org", "images.figc.it"].contains(host)
    }
    private static func download(_ url: URL, fresh: Bool) async throws -> UIImage {
        var request = URLRequest(url: url, cachePolicy: fresh ? .reloadIgnoringLocalCacheData : .returnCacheDataElseLoad, timeoutInterval: 15)
        request.setValue("1907Live/0.3.4 (https://github.com/TheRingCorrupts/1907-live)",forHTTPHeaderField:"User-Agent")
        request.setValue("image/png,image/*;q=0.9,*/*;q=0.1", forHTTPHeaderField: "Accept")
        let (data, response) = try await session.data(for: request)
        guard let http = response as? HTTPURLResponse else { throw URLError(.badServerResponse) }
        guard (200..<300).contains(http.statusCode) else {
            throw NSError(domain: "Image HTTP", code: http.statusCode, userInfo: [NSLocalizedDescriptionKey: "HTTP \(http.statusCode)"])
        }
        guard let finalURL = http.url, allowed(finalURL), finalURL.host == url.host,
              data.count < 8_000_000 else { throw URLError(.cannotDecodeContentData) }
        let maxPixels = url.path.contains("/teams/") || url.host == "crests.football-data.org" ? 192 : 480
        let decoded:UIImage? = await Task.detached(priority:.utility) {
        if let source = CGImageSourceCreateWithData(data as CFData, nil),
           let thumbnail = CGImageSourceCreateThumbnailAtIndex(source, 0, [
               kCGImageSourceCreateThumbnailFromImageAlways: true,
               kCGImageSourceThumbnailMaxPixelSize: maxPixels,
               kCGImageSourceShouldCacheImmediately: true,
               kCGImageSourceCreateThumbnailWithTransform: true
           ] as CFDictionary) {
            let isSerieAMark = url.path == "/football/leagues/135.png" || (url.host == "crests.football-data.org" && url.lastPathComponent == "cl11.png")
            return UIImage(cgImage: isSerieAMark ? LeagueLogoCleanup.removingWhiteMatte(thumbnail) : thumbnail)
        }
        return nil
        }.value
        guard let image = decoded else { throw URLError(.cannotDecodeContentData) }
        memory.setObject(image, forKey: url as NSURL, cost: (image.cgImage?.bytesPerRow ?? 0) * (image.cgImage?.height ?? 0))
        if url.path.contains("/teams/") || url.host == "crests.football-data.org" {
            if crestMemory.count < 150 || crestMemory[url] != nil { crestMemory[url] = image }
        }
        if !fresh {
            session.configuration.urlCache?.storeCachedResponse(CachedURLResponse(response: response, data: data), for: request)
        }
        return image
    }
}
struct CachedMedia<Placeholder: View>: View {
    let url: URL?
    var fill = false
    var alternateURLs: [URL] = []
    var stableIdentity: String? = nil
    var logoTint: Color? = nil
    var logoOutline: Color? = nil
    var darkLeagueArtwork = false
    @ViewBuilder let placeholder: Placeholder
    @State private var bitmap: UIImage?
    @State private var loadedURL: URL?
    @State private var loadedIdentity: String?
    private var candidates: [URL] {guard !InternalBeta.enabled else { return [] }; var seen=Set<URL>();return ([url].compactMap{$0}+alternateURLs).filter{seen.insert($0).inserted}}
    private var identity: String { stableIdentity ?? url?.absoluteString ?? "" }
    var body: some View {
        ZStack {
            if let bitmap, loadedIdentity == identity, let loadedURL,candidates.contains(loadedURL) {
                renderedImage(bitmap)
            } else if let cached = candidates.lazy.compactMap({MediaCache.cached($0)}).first {
                renderedImage(cached)
            } else {
                placeholder
            }
        }
        .task(id: identity + candidates.map(\.absoluteString).joined(separator:"|")) {
            let key = identity
            if loadedIdentity == key, bitmap != nil, let loadedURL,candidates.contains(loadedURL) { return }
            if let cached = candidates.lazy.compactMap({MediaCache.cached($0)}).first {
                bitmap = cached; loadedIdentity = key; loadedURL=candidates.first(where:{MediaCache.cached($0) === cached})
                return
            }
            for attempt in 0..<2 {
                for candidate in candidates {
                    if Task.isCancelled { return }
                    if let image = try? await MediaCache.load(candidate), !Task.isCancelled {
                        bitmap = image; loadedURL = candidate; loadedIdentity = key
                        return
                    }
                }
                if attempt == 0 { try? await Task.sleep(for:.seconds(2)) }
            }
        }
        .accessibilityHidden(true)
    }
    @ViewBuilder private func renderedImage(_ image:UIImage)->some View {
        if darkLeagueArtwork {
            Image(uiImage:MediaCache.darkLeagueImage(image)).renderingMode(.original).resizable().interpolation(.high).aspectRatio(contentMode:.fit)
        } else if let logoTint {
            Image(uiImage:image).renderingMode(.template).resizable().interpolation(.high)
                .aspectRatio(contentMode:.fit).foregroundStyle(logoTint)
        } else if let logoOutline {
            ZStack {
                Image(uiImage:image).renderingMode(.template).resizable().interpolation(.high)
                    .aspectRatio(contentMode:.fit).foregroundStyle(logoOutline)
                    .shadow(color:logoOutline,radius:0,x:0.35,y:0)
                    .shadow(color:logoOutline,radius:0,x:-0.35,y:0)
                    .shadow(color:logoOutline,radius:0,x:0,y:0.35)
                    .shadow(color:logoOutline,radius:0,x:0,y:-0.35)
                Image(uiImage:image).resizable().interpolation(.high).aspectRatio(contentMode:.fit)
            }
        } else {
            Image(uiImage:image).resizable().interpolation(.high).aspectRatio(contentMode:fill ? .fill : .fit)
        }
    }
}
struct ImageConnectionTest: View {
    @EnvironmentObject private var store: FootballStore
    @AppStorage("language") private var lang = "en"
    @State private var result = ""
    @State private var running = false
    var body: some View {
        VStack(alignment: .leading, spacing: 8) {
            Button {
                running = true
                result = ""
                Task {
                    var lines: [String] = []
                    let urls: [(String, URL?)] = [
                        ("Como", store.data?.teamCrests?["Como"]),
                        ("Monza", store.data?.teamCrests?["Monza"]),
                        ("Serie A", store.data?.competitionLogos?["Serie A"]),
                        ("Jean Butez", store.data?.players.first(where: { $0.number == 1 })?.photoURL)
                    ]
                    for (name, url) in urls {
                        guard let url else { lines.append(name + ": URL missing"); continue }
                        do {
                            let image = try await MediaCache.load(url, fresh: true)
                            lines.append(name + ": OK (\(Int(image.size.width))×\(Int(image.size.height)))")
                        } catch { lines.append(name + ": " + error.localizedDescription) }
                    }
                    result = lines.joined(separator: "\n")
                    running = false
                }
            } label: {
                Label(Words.get("Test image connection", "Test connessione immagini", lang), systemImage: "photo.badge.arrow.down")
            }.disabled(running)
            if running { ProgressView() }
            if !result.isEmpty { Text(result).font(.caption.monospaced()).textSelection(.enabled).foregroundStyle(.secondary) }
        }
    }
}
enum CrestPresentation {
    static func edge(for team:String)->Color? {
        switch CrestCatalog.key(team) {
        case "como","juventus","udinese":return Color.white.opacity(0.40)
        case "inter","atalanta":return Color.white.opacity(0.26)
        default:return nil
        }
    }
}
struct Crest: View {
    let team: String
    var size: CGFloat = 40
    var body: some View { EmptyView() }
}
struct TeamMark: View {
    @Environment(\.colorScheme) private var scheme
    @AppStorage("language") private var lang = "en"
    let team: String
    var size:CGFloat=64
    var body: some View {
        VStack(spacing: size<50 ? 3:7) {
            Text(Words.team(team, lang)).font(AppFont.font(size < 50 ? .subheadline : .title3,weight:team.lowercased().contains("como") ? .bold : .semibold)).foregroundStyle(Heritage.teamText(team,scheme)).lineLimit(1).minimumScaleFactor(0.7)
        }.frame(maxWidth: .infinity)
    }
}
struct PlayerPortrait: View {
    @Environment(\.colorScheme) private var scheme
    let player: Player
    var size: CGFloat = 52
    var body: some View {
        Text(player.number > 0 ? String(player.number) : "—")
            .font(AppFont.fixed(size * 0.48,weight:.bold))
            .monospacedDigit()
            .foregroundStyle(Heritage.controlText(scheme))
            .frame(width: size * 0.78, height: size * 0.78)
            .background(Heritage.selectedControl(scheme),in:RoundedRectangle(cornerRadius:size*0.17))
            .accessibilityHidden(true)
    }
}

private struct ComoStatisticsPanel: View {
    @Environment(\.colorScheme) private var scheme
    @AppStorage("language") private var lang = "en"
    let name: String
    var birthDate: String? = nil
    var position: String? = nil
    var coach = false
    @State private var response: ComoStatsEnvelope?
    @State private var showingCachedStatistics = false
    @State private var scopeID = "history"
    @State private var loading = true
    private var scopes: [ComoStatsScope] { response?.scopes ?? [] }
    private var selected: ComoStatsScope? { scopes.first { $0.id == scopeID } ?? scopes.first }
    private var person: ComoStatsPerson? {
        selected?.person(name:name,birthDate:birthDate,coach:coach)
    }
    private func tr(_ en: String, _ it: String, _ fr: String, _ es: String, _ de: String, _ id: String) -> String {
        ["it":it,"fr":fr,"es":es,"de":de,"id":id][lang] ?? en
    }
    private var metrics: [(String,String)] {
        if coach {
            return [("matches",tr("Matches","Partite","Matchs","Partidos","Spiele","Laga")),("wins",tr("Wins","Vittorie","Victoires","Victorias","Siege","Menang")),("draws",tr("Draws","Pareggi","Nuls","Empates","Remis","Seri")),("losses",tr("Losses","Sconfitte","Défaites","Derrotas","Niederlagen","Kalah")),("winRate",tr("Win rate","% vittorie","% victoires","% victorias","Siegquote","% menang")),("pointsPerLeagueMatch",tr("League pts/game","Punti/partita","Pts/match","Pts/partido","Pkt./Spiel","Poin/laga")),("goalsFor",tr("Goals for","Gol fatti","Buts marqués","Goles a favor","Tore","Gol cetak")),("goalsAgainst",tr("Goals against","Gol subiti","Buts encaissés","Goles en contra","Gegentore","Gol kebobolan")),("cleanSheets",tr("Clean sheets","Porte inviolate","Clean sheets","Porterías a cero","Zu null","Nirbobol"))]
        }
        guard let person else { return [] }
        let labels = [
            "appearances": tr("Appearances","Presenze","Matchs","Partidos","Einsätze","Penampilan"),
            "starts": tr("Starts","Da titolare","Titularisations","Titularidades","Startelf","Starter"),
            "minutes": tr("Minutes","Minuti","Minutes","Minutos","Minuten","Menit"),

            "cleanSheets": tr("Clean sheets","Porte inviolate","Clean sheets","Porterías a cero","Zu null","Nirbobol"),
            "goals": tr("Goals","Gol","Buts","Goles","Tore","Gol"),
            "assists": "Assist"
        ]
        return PlayerStatVisibility.keys(position: position, metrics: person.metrics).compactMap { key in
            labels[key].map { (key, $0) }
        }
    }
    private func label(_ scope: ComoStatsScope) -> String {
        guard scope.id == "history" else { return scope.season + " · " + scope.competition }
        return tr("Available records","Dati disponibili","Données disponibles","Datos disponibles","Verfügbare Daten","Data tersedia")
    }
    private var coverageStart: String? {
        guard let start = response?.firstSeason else { return nil }
        return String(start.prefix(4)) + "/" + String(start.suffix(2))
    }
    private func value(_ key: String) -> String {
        guard let raw = person?.metrics[key], let v = raw, v.isFinite, v >= 0 else { return "—" }
        let decimal = ["averageRating","winRate","pointsPerLeagueMatch"].contains(key)
        let formatted = v.formatted(.number.precision(.fractionLength(decimal ? 1 : 0)).locale(InterfaceLanguage.locale(lang)))
        return key == "winRate" ? formatted + "%" : formatted
    }
    var body: some View {
        VStack(alignment: .leading, spacing: 10) {
            Text(tr("Statistics for Como","Statistiche con il Como","Statistiques avec Como","Estadísticas con Como","Statistik für Como","Statistik bersama Como")).font(AppFont.font(.headline))
            if loading { ProgressView().frame(maxWidth: .infinity) }
            else if let selected {
                Picker(tr("Coverage","Copertura","Couverture","Cobertura","Abdeckung","Cakupan"), selection: $scopeID) {
                    ForEach(scopes) { scope in Text(label(scope)).tag(scope.id) }
                }.pickerStyle(.menu).tint(Heritage.controlText(scheme))
                Text("\(selected.covered)/\(selected.expected) " + tr("fixtures checked","partite controllate","matchs contrôlés","partidos comprobados","Spiele abgeglichen","jadwal diperiksa")).font(AppFont.font(.caption)).foregroundStyle(.secondary)
                if selected.id == "history" {
                    Text((response?.competitions ?? []).joined(separator:" · ")).font(AppFont.font(.caption2)).foregroundStyle(.secondary)
                }
                LazyVGrid(columns: [GridItem(.flexible()), GridItem(.flexible())], spacing: 8) {
                    ForEach(metrics, id: \.0) { metric in
                        VStack(alignment: .leading, spacing: 4) {
                            Text(value(metric.0)).font(AppFont.font(.title2,weight:.bold)).monospacedDigit().foregroundStyle(Heritage.controlText(scheme))
                            Text(metric.1).font(AppFont.font(.caption)).foregroundStyle(.secondary)
                        }.frame(maxWidth:.infinity,alignment:.leading).padding(10)
                            .background(Heritage.controlSurface(scheme),in:RoundedRectangle(cornerRadius:10))
                    }
                }
                if !selected.complete || person == nil || metrics.isEmpty {
                    Text(tr("Verified statistics unavailable for this selection.","Statistiche verificate non disponibili per questa selezione.","Statistiques vérifiées indisponibles pour cette sélection.","Estadísticas verificadas no disponibles para esta selección.","Keine verifizierten Statistiken für diese Auswahl.","Statistik terverifikasi belum tersedia untuk pilihan ini.")).font(AppFont.font(.caption)).foregroundStyle(.secondary)
                }
                if let coverageStart {
                    Text(tr("Coverage starts in","Copertura dal","Couverture depuis","Cobertura desde","Erfasste Daten seit","Cakupan sejak") + " " + coverageStart + ".").font(AppFont.font(.caption2)).foregroundStyle(.secondary)
                }
                Text(tr("Available competitions only; not full career totals. — means unavailable.","Solo competizioni disponibili; non totali di carriera. — indica dato non disponibile.","Compétitions disponibles uniquement ; pas le total de carrière. — signifie indisponible.","Solo competiciones disponibles; no son totales de carrera. — indica dato no disponible.","Nur verfügbare Wettbewerbe; keine vollständigen Karrieredaten. — bedeutet nicht verfügbar.","Hanya kompetisi yang tersedia; bukan total karier. — berarti tidak tersedia.")).font(AppFont.font(.caption2)).foregroundStyle(.secondary)
                if showingCachedStatistics {
                    Text(tr("Showing last verified snapshot.","Ultimi dati verificati salvati.","Dernières données vérifiées enregistrées.","Últimos datos verificados guardados.","Letzte geprüfte Daten.","Data terverifikasi terakhir.")).font(AppFont.font(.caption)).foregroundStyle(.secondary)
                }
                if !coach && (position == "Goalkeepers" || position == "Defenders"), person != nil, !metrics.contains(where: { $0.0 == "cleanSheets" }) {
                    Text(tr("Clean sheets not available yet.","Porte inviolate non ancora disponibili.","Clean sheets pas encore disponibles.","Porterías a cero aún no disponibles.","Zu-null-Spiele noch nicht verfügbar.","Nirbobol belum tersedia.")).font(AppFont.font(.caption)).foregroundStyle(.secondary)
                }
                if !coach && metrics.contains(where: { $0.0 == "cleanSheets" }) {
                    Text(tr("Clean sheets: 60+ minutes played in a team clean sheet.","Porte inviolate: almeno 60 minuti giocati in una partita senza gol subiti dal Como.","Clean sheets : au moins 60 minutes jouées sans but encaissé par Côme sur le match.","Porterías a cero: al menos 60 minutos jugados en un partido sin goles encajados por Como.","Zu null: mindestens 60 gespielte Minuten in einem Spiel ohne Gegentor für Como.","Nirbobol: minimal 60 menit bermain dalam laga tanpa gol kebobolan Como.")).font(AppFont.font(.caption2)).foregroundStyle(.secondary)
                }
                Text("PitchAPI · football-data.org").font(AppFont.font(.caption2)).foregroundStyle(.secondary)
                if let date = response?.updated { Text(date.prefix(10)).font(AppFont.font(.caption2)).foregroundStyle(.secondary) }
            } else {
                Text(tr("Verified statistics are not available yet.","Statistiche verificate non ancora disponibili.","Statistiques vérifiées pas encore disponibles.","Estadísticas verificadas aún no disponibles.","Verifizierte Statistiken noch nicht verfügbar.","Statistik terverifikasi belum tersedia.")).font(AppFont.font(.footnote)).foregroundStyle(.secondary)
            }
        }.task {
            defer { loading = false }
            do {
                let result = try await ComoStatisticsCache.shared.load()
                guard !Task.isCancelled else { return }
                response = result.snapshot
                showingCachedStatistics = result.isCached
                scopeID = result.snapshot.bestScope(name:name,birthDate:birthDate,coach:coach) ?? "history"
            } catch { }
        }
    }
}
private struct ComoCoachStatisticsSheet: View {
    let name: String
    let source: URL
    @Environment(\.dismiss) private var dismiss
    @Environment(\.colorScheme) private var scheme
    @AppStorage("language") private var lang = "en"
    var body: some View {
        ScrollView {
            VStack(alignment:.leading,spacing:16) {
                Text(name).font(AppFont.font(.title2,weight:.bold))
                ComoStatisticsPanel(name:name,coach:true)
                Link(Words.get("Source: Como 1907","Fonte: Como 1907",lang),destination:source).font(AppFont.font(.caption))
                Button { dismiss() } label: { Text(Words.get("Done","Fine",lang)).frame(maxWidth:.infinity).padding(10) }.buttonStyle(.borderedProminent)
            }.padding(18)
        }.background(scheme == .dark ? nightBackground : dayBackground)
         .presentationBackground(scheme == .dark ? nightBackground : dayBackground)
    }
}

struct PlayerQuickView: View {
    @Environment(\.colorScheme) private var scheme
    let player: Player
    var women = false
    @AppStorage("language") private var lang = "en"
    @Environment(\.dismiss) private var dismiss
    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 15) {
                HStack(alignment:.center,spacing:14) {
                    VStack(alignment:.leading,spacing:6) {
                        Text(women ? "Como 1907 Femminile":"Como 1907").font(MatchdayEdition.eyebrow).tracking(1).foregroundStyle(MatchdayEdition.onBlueSecondary)
                        Text(player.name).font(.largeTitle.weight(.heavy)).tracking(-0.7).foregroundStyle(.white)
                        Text(position).font(.subheadline).foregroundStyle(MatchdayEdition.onBlueSecondary)
                    }
                    Spacer(minLength:0)
                    Text(String(player.number)).font(.system(.largeTitle,design:.default).weight(.black)).monospacedDigit().foregroundStyle(.white)
                }.padding(18).frame(maxWidth:.infinity,alignment:.leading).background{EditionBackdrop(watermark:String(player.number))}.padding(.horizontal,-18)
                if let profile = player.profile {
                    HStack(spacing: 10) {
                        if let nationality = profile.nationality {
                            VStack(alignment: .leading, spacing: 3) {
                                Text(Words.get("Nationality", "Nazionalità", lang)).font(AppFont.font(.caption)).foregroundStyle(.secondary)
                                Text(PlayerBirthday.nationality(profile,language:lang) ?? nationality).font(AppFont.font(.subheadline,weight:.bold)).foregroundStyle(Heritage.controlText(scheme))
                            }.frame(maxWidth: .infinity, alignment: .leading)
                        }
                        if let age = player.ageToday {
                            VStack(alignment: .leading, spacing: 3) {
                                Text(Words.get("Age", "Età", lang)).font(AppFont.font(.caption)).foregroundStyle(.secondary)
                                Text(String(age)).font(AppFont.font(.subheadline,weight:.bold)).foregroundStyle(Heritage.controlText(scheme))
                            }.frame(maxWidth: .infinity, alignment: .leading)
                        }
                    }
                    if let date=profile.birthDate {Surface { VStack(alignment:.leading,spacing:6){Text(Words.get("Date of birth","Data di nascita",lang)).font(AppFont.font(.caption)).foregroundStyle(.secondary);Text(PlayerBirthday.fullLabel(date,language:lang)).font(AppFont.font(.headline));if let source=profile.birthSource {Link(Words.get("Birth date source","Fonte data di nascita",lang),destination:source).font(AppFont.font(.caption2))}} } }
                    if !women {
                        ComoStatisticsPanel(name:player.name,birthDate:profile.birthDate,position:player.position)
                    } else if profile.appearances != nil || profile.minutes != nil || profile.starts != nil || profile.goals != nil {
                    Text("Serie A · 2026/27").font(AppFont.font(.headline))
                    if let checked=profile.statsChecked {Text(Words.get("Last checked: ","Ultimo controllo: ",lang)+Words.date(checked,lang)).font(AppFont.font(.caption2)).foregroundStyle(.secondary)}
                    LazyVGrid(columns: [GridItem(.flexible()), GridItem(.flexible())], spacing: 8) {
                        if PlayerStatVisibility.shows("appearances", value: profile.appearances.map(Double.init)) { metric(Words.get("Appearances", "Presenze", lang), profile.appearances) }
                        if PlayerStatVisibility.shows("minutes", value: profile.minutes.map(Double.init)) { metric(Words.get("Minutes", "Minuti", lang), profile.minutes) }
                        if PlayerStatVisibility.shows("starts", value: profile.starts.map(Double.init)) { metric(Words.get("Starts", "Titolare", lang), profile.starts) }
                        if PlayerStatVisibility.shows("goals", value: profile.goals.map(Double.init)) { metric(Words.get("Goals", "Gol", lang), profile.goals) }
                    }
                    Text(Words.get("Club profile snapshot; figures may be behind the latest matchday. — means unavailable.", "Dati del profilo ufficiale; possono non includere le ultime giornate. — indica dato non disponibile.", lang)).font(AppFont.font(.caption2)).foregroundStyle(.secondary)
                    } else {
                        Text(Words.get("Season statistics pending verification.", "Statistiche stagionali in attesa di verifica.", lang)).font(AppFont.font(.footnote)).foregroundStyle(.secondary)
                    }
                    Link(women ? Words.get("Player data source","Fonte dati giocatore",lang) : Words.get("Source: Como 1907", "Fonte: Como 1907", lang), destination: profile.sourceURL).font(AppFont.font(.caption))
                } else {
                    Text(Words.get("Statistics unavailable", "Statistiche non disponibili", lang)).font(AppFont.font(.footnote)).foregroundStyle(.secondary)
                }
                Button { dismiss() } label: {
                    Text(Words.get("Done", "Fine", lang)).font(AppFont.font(.headline)).frame(maxWidth: .infinity).padding(10)
                }.buttonStyle(.borderedProminent)
            }.padding(18)
        }.background(scheme == .dark ? nightBackground : dayBackground)
         .presentationBackground(scheme == .dark ? nightBackground : dayBackground)
    }
    private func metric(_ label: String, _ value: Int?) -> some View {
        VStack(alignment: .leading, spacing: 4) {
            Text(value.map { String($0) } ?? "—").font(AppFont.font(.title2,weight:.bold)).monospacedDigit().foregroundStyle(Heritage.controlText(scheme))
            Text(label).font(AppFont.font(.caption)).foregroundStyle(.secondary)
        }.frame(maxWidth: .infinity, alignment: .leading).padding(10)
            .background(Heritage.selectedControl(scheme), in: RoundedRectangle(cornerRadius: 10))
    }
    private var position: String {
        switch player.position {
        case "Goalkeepers": return Words.get("Goalkeeper", "Portiere", lang)
        case "Defenders": return Words.get("Defender", women ? "Difensora":"Difensore", lang)
        case "Midfielders": return Words.get("Midfielder", "Centrocampista", lang)
        case "Forwards": return Words.get("Forward", "Attaccante", lang)
        default: return player.position
        }
    }
}
struct MatchCard: View {
    let match: Match
    @EnvironmentObject private var liveUpdates:LiveMatchUpdates
    var preview:MatchdayPreview?=nil
    private var live:LiveObservation? {
        if let preview {return preview.observation?.isConfirmedFinal == true ? nil:preview.observation}
        return liveUpdates.observation(for:match)
    }
    private var resolved:Match {
        if let preview {
            if let final=preview.observation,final.isConfirmedFinal {return match.withFinalScore(final)}
            return match
        }
        return liveUpdates.resolved(match)
    }
    private var scoringGoals:[MatchGoal] {preview?.goals ?? liveUpdates.scorers(for:match)}
    private var waitingForLive:Bool {match.pendingMatchday(at:preview?.now ?? Date())}
    private var awaitingResult:Bool {preview == nil && match.awaitingFinal}
    @Environment(\.scenePhase) private var scenePhase
    var onOpen: (() -> Void)? = nil
    var compact = false
    var onWatch: (() -> Void)? = nil
    @Environment(\.colorScheme) private var scheme
    @AppStorage("language") private var lang = "en"
    private var knockoutLabel:String? {
        guard match.competition=="UEFA Champions League" else{return nil}
        switch match.stage {
        case "PLAYOFFS","PLAYOFF_ROUND_1","PLAYOFF_ROUND_2":return Words.get("Knockout play-offs","Spareggi",lang)
        case "LAST_16":return Words.get("Round of 16","Ottavi di finale",lang)
        case "QUARTER_FINALS":return Words.get("Quarter-finals","Quarti di finale",lang)
        case "SEMI_FINALS":return Words.get("Semi-finals","Semifinali",lang)
        case "FINAL":return Words.get("Final","Finale",lang)
        default:return nil
        }
    }
    @ScaledMetric(relativeTo:.largeTitle) private var comoSize:CGFloat=25
    @ScaledMetric(relativeTo:.title2) private var opponentSize:CGFloat=23
    @ScaledMetric(relativeTo:.largeTitle) private var scoreSize:CGFloat=34
    private var scoreText:String {
        live?.score ?? resolved.score ?? (live != nil || awaitingResult || waitingForLive ? "—" : match.time == "TBD" ? Words.get("TBD","Da def.",lang) : match.localTime())
    }
    private var statusText:String {
        if resolved.score != nil {return Words.get("Full time","Finale",lang)}
        if awaitingResult {return Words.get("Awaiting final result","In attesa del risultato finale",lang)}
        if waitingForLive {return Words.get("Waiting for live data","In attesa di dati in diretta",lang)}
        if match.displayStatus == "POSTPONED" {return Words.get("Postponed","Rinviata",lang)}
        if match.displayStatus == "SUSPENDED" {return Words.get("Suspended","Sospesa",lang)}
        return match.time == "TBD" ? Words.get("Time TBC","Orario da definire",lang) : match.zoneLabel()
    }
    private func editionTeam(_ name:String,home:Bool)->some View {
        VStack(alignment:home ? .leading:.trailing,spacing:9) {
            Text(Words.team(name,lang).uppercased())
                .font(.system(size:MatchdayEdition.isComo(name) ? comoSize:opponentSize,weight:MatchdayEdition.isComo(name) ? .black:.bold))
                .tracking(-0.5).foregroundStyle(Heritage.teamText(name,scheme))
                .multilineTextAlignment(home ? .leading:.trailing)
                .lineLimit(3).minimumScaleFactor(0.7)
            Text(Words.get(home ? "Home":"Away",home ? "Casa":"Trasferta",lang).uppercased())
                .font(.caption2.weight(.semibold)).foregroundStyle(.secondary)
        }.frame(maxWidth:.infinity,alignment:home ? .leading:.trailing)
    }
    private var scoreBlock:some View {
        VStack(spacing:5) {
            Text(scoreText).font(.system(size:scoreSize,weight:.heavy)).monospacedDigit()
                .lineLimit(1).minimumScaleFactor(0.55)
            if let live {ScoreboardLiveBadge(observation:live,lang:lang,previewNow:preview?.now,onBlue:false)}
            else {Text(statusText).font(.caption.weight(.semibold)).foregroundStyle(.secondary).multilineTextAlignment(.center)}
            Text(Words.date(match.localDay(),lang)).font(.caption2.weight(.medium)).foregroundStyle(.secondary).multilineTextAlignment(.center)
            if let result=resolved.result {Text(ResultTone.label(result,lang)).font(.caption.weight(.semibold)).foregroundStyle(ResultTone.color(result,scheme))}
        }.foregroundStyle(.primary)
    }
    private var canWatch:Bool {
        resolved.score == nil && !awaitingResult && !["POSTPONED","SUSPENDED","CANCELLED"].contains(match.status ?? "")
    }
    var body: some View {
        VStack(alignment:.leading,spacing:20) {
            HStack(alignment:.top,spacing:8) {
                Text(Words.competition(match.competition,lang)).textCase(.uppercase).font(.caption.weight(.bold)).tracking(1)
                Spacer(minLength:4)
                if let round=match.matchday {Text(Words.get("MD","G",lang)+" "+String(round)).font(.caption2.weight(.semibold))}
                else if let knockoutLabel {Text(knockoutLabel).font(.caption2.weight(.semibold))}
            }.foregroundStyle(.secondary)
            ViewThatFits(in:.horizontal) {
                HStack(alignment:.top,spacing:10) {
                    editionTeam(match.home,home:true)
                    scoreBlock.frame(maxWidth:145)
                    editionTeam(match.away,home:false)
                }
                VStack(spacing:12) {
                    editionTeam(match.home,home:true)
                    scoreBlock.frame(maxWidth:.infinity)
                    editionTeam(match.away,home:false)
                }
            }
            if !scoringGoals.isEmpty {
                ScoreboardGoals(goals:scoringGoals,home:match.home,away:match.away,lang:lang).foregroundStyle(.primary)
            }
            if !match.venue.isEmpty {
                Text(match.venue).font(.subheadline).foregroundStyle(.secondary).multilineTextAlignment(.center).frame(maxWidth:.infinity)
            }
            if let live,preview == nil {
                LiveSourceCaption(observation:live,lang:lang)
            }
            if let onOpen {
                ViewThatFits(in:.horizontal) {
                    HStack(spacing:10) {
                        if canWatch {matchAction(Words.get("Where to watch","Dove vederla",lang),primary:true,action:onWatch ?? onOpen)}
                        matchAction(Words.get("Match centre","Centro partita",lang),primary:!canWatch,action:onOpen)
                    }
                    VStack(spacing:8) {
                        if canWatch {matchAction(Words.get("Where to watch","Dove vederla",lang),primary:true,action:onWatch ?? onOpen)}
                        matchAction(Words.get("Match centre","Centro partita",lang),primary:!canWatch,action:onOpen)
                    }
                }
            }
        }.padding(.horizontal,18).padding(.vertical,24)
         .frame(maxWidth:.infinity,alignment:.leading)
         .background {EditionMatchBackdrop()}
        .task(id:match.id+"|"+scoreText+"|"+String(describing:scenePhase)) {
            guard preview == nil, !compact, scenePhase == .active else{return}
            while !Task.isCancelled {
                await liveUpdates.refreshScorers(for:match)
                guard live?.isPlaying == true || live?.status == "AWAITING_FINAL" else{return}
                do {try await Task.sleep(for:.seconds(30))} catch{return}
            }
        }
    }
    private func matchAction(_ label:String,primary:Bool,action:@escaping ()->Void)->some View {
        Button(action:action) {
            Text(label).font(.subheadline.weight(.semibold)).multilineTextAlignment(.center)
                .frame(maxWidth:.infinity,minHeight:44).padding(.horizontal,5)
                .foregroundStyle(primary ? Color.white:Color.primary)
                .background(primary ? MatchdayEdition.actionFill:Color.clear,in:RoundedRectangle(cornerRadius:8))
                .overlay {RoundedRectangle(cornerRadius:8).strokeBorder(primary ? Color.clear:Heritage.border(scheme),lineWidth:1)}
        }.buttonStyle(.plain)
    }
}
struct MatchRow: View {
    @Environment(\.colorScheme) private var scheme
    let match: Match
    var editorialResult=false
    @EnvironmentObject private var liveUpdates:LiveMatchUpdates
    private var live:LiveObservation? {liveUpdates.observation(for:match)}
    private var resolved:Match {liveUpdates.resolved(match)}
    @AppStorage("language") private var lang = "en"
    @State private var showDetails = false
    var body: some View {
        Button { showDetails = true } label: {
            if editorialResult,let score=resolved.score,let result=resolved.result {
                resultBand(score:score,result:result)
            } else {
            HStack(alignment:.center,spacing:12) {
                VStack(alignment:.leading,spacing:4) {
                    Text(String(match.localDay().suffix(2))).font(.title.weight(.heavy)).monospacedDigit()
                    Text(Words.date(match.localDay(), lang)).font(.caption2).foregroundStyle(.secondary)
                }.frame(width:53,alignment:.center)
                VStack(alignment:.leading,spacing:8) {
                    Text(Words.competition(match.competition,lang)).font(.caption2.weight(.medium)).foregroundStyle(.secondary)
                HStack(spacing: 10) {
                    VStack(alignment: .leading, spacing: 7) {
                        team(match.home)
                        team(match.away)
                    }
                    Spacer(minLength: 4)
                    if let live {
                        VStack(alignment:.trailing,spacing:5){Text(live.score ?? "—").font(AppFont.number(.title2,weight:.bold).monospacedDigit());LiveMatchLabel(observation:live,lang:lang)}
                    } else if let score = resolved.score {
                        Text(score).font(AppFont.number(.title2,weight:.bold)).monospacedDigit().foregroundStyle(.primary)
                        if let result = resolved.result {
                            ResultIndicator(result:result,lang:lang)
                        }
                    } else {
                        Text(match.awaitingFinal ? Words.get("Awaiting final result","In attesa del risultato finale",lang) : match.displayStatus == "IN_PROGRESS" ? Words.get("In progress", "In corso", lang) : match.pendingMatchday() ? Words.get("Waiting for live data","In attesa di dati in diretta",lang) : match.displayStatus == "POSTPONED" ? Words.get("Postponed", "Rinviata", lang) : match.displayStatus == "SUSPENDED" ? Words.get("Suspended", "Sospesa", lang) : match.time == "TBD" ? Words.get("TBD", "Da def.", lang) : match.localTime())
                            .font(AppFont.font(.subheadline,weight:.semibold)).monospacedDigit().foregroundStyle(.secondary)
                    }
                }
                }
            }.padding(.vertical,10).foregroundStyle(.primary).multilineTextAlignment(.leading).contentShape(Rectangle())
            }
        }.buttonStyle(.plain)
        .sheet(isPresented: $showDetails) { MatchDetailsSheet(match: match) }
    }
    private func resultBand(score:String,result:String)->some View {
        VStack(alignment:.leading,spacing:9) {
            HStack {
                Text((Words.date(match.localDay(),lang)+" · "+Words.competition(match.competition,lang)).uppercased())
                    .font(MatchdayEdition.eyebrow).tracking(0.5).foregroundStyle(.secondary)
                Spacer(minLength:4)
                Text(Words.get("FT","FIN",lang)).font(.caption2.weight(.semibold)).foregroundStyle(.secondary)
            }
            HStack(alignment:.center,spacing:12) {
                VStack(alignment:.leading,spacing:5) {
                    resultTeam(match.home)
                    resultTeam(match.away)
                }.frame(maxWidth:.infinity,alignment:.leading)
                Text(score).font(.largeTitle.weight(.heavy)).monospacedDigit().lineLimit(1).minimumScaleFactor(0.6)
            }
            Divider()
            HStack {
                Text(ResultTone.label(result,lang).uppercased()).font(.caption.weight(.bold)).foregroundStyle(ResultTone.color(result,scheme))
                Spacer(minLength:4)
                Label(Words.get("Match centre","Centro partita",lang),systemImage:"arrow.up.right").font(.caption.weight(.semibold)).foregroundStyle(.secondary)
            }
        }.padding(.horizontal,18).padding(.vertical,12)
         .frame(maxWidth:.infinity,alignment:.leading)
         .foregroundStyle(.primary)
         .background {EditionResultBackdrop(result:result,score:score)}
         .clipShape(RoundedRectangle(cornerRadius:8))
         .contentShape(Rectangle())
    }
    private func resultTeam(_ name:String)->some View {
        Text(Words.team(name,lang))
            .font(MatchdayEdition.isComo(name) ? .title2.weight(.heavy):.subheadline.weight(.semibold))
            .foregroundStyle(Heritage.teamText(name,scheme))
            .lineLimit(2).minimumScaleFactor(0.75)
    }
    private func team(_ name: String) -> some View {
        HStack(spacing: 7) {
            Text(Words.team(name, lang)).font(AppFont.font(.subheadline,weight:name == "Como" ? .bold : .medium))
                .foregroundStyle(Heritage.teamText(name,scheme))
                .lineLimit(1).minimumScaleFactor(0.75)
        }
    }
}
struct MatchDetailsSheet: View {
    @EnvironmentObject private var store: FootballStore
    @Environment(\.colorScheme) private var scheme
    @State private var selectedPlayer: Player?
    @EnvironmentObject private var liveUpdates:LiveMatchUpdates
    let match: Match
    var initialBroadcast=false
    @Environment(\.dismiss) private var dismiss
    @AppStorage("language") private var lang = "en"
    var body: some View {
        let latest=store.data?.matches.first{LiveObservation.key($0)==LiveObservation.key(match)} ?? match
        let current=liveUpdates.resolved(latest.score != nil ? latest : match)
        return NavigationStack {
            ScrollViewReader { proxy in
            ScrollView {
                VStack(alignment: .leading, spacing: 9) {
                    MatchCard(match: current,compact:true).padding(.horizontal,-12)
                    if ["Serie A","UEFA Champions League"].contains(current.competition), current.kickoff != nil,
                       !["POSTPONED","SUSPENDED","CANCELLED"].contains(current.status ?? "") {
                        PitchMatchCentre(match:current) { editorialFallback(current) }
                    } else {editorialFallback(current)}
                    if current.score == nil && !current.awaitingFinal && !["POSTPONED","SUSPENDED","CANCELLED"].contains(current.status ?? "") {
                        Surface { BroadcastGuide(match: current) }.id("match-broadcast")
                    }
                    if current.score == nil && current.competition == "UEFA Champions League" {
                        Link(Words.get("Official match information","Informazioni ufficiali",lang),destination:URL(string:"https://www.uefa.com/uefachampionsleague/fixtures-results/")!).font(AppFont.font(.caption))
                    }
                    if !InternalBeta.enabled { ClubArchiveMatchLinks(match:current) }
                    if match.providerMatchID == nil { Text(Words.get("Editorial match record", "Scheda partita redazionale", lang)).font(AppFont.font(.caption2)).foregroundStyle(.secondary) }
                    if ["Serie A","UEFA Champions League"].contains(current.competition) {SnapshotNote(compact:true)}
                }.padding(12)
            }
            .task { if initialBroadcast { await Task.yield(); proxy.scrollTo("match-broadcast",anchor:.top) } }
            }.background(scheme == .dark ? nightBackground : dayBackground)
                .navigationTitle(Words.get("Match details", "Dettagli partita", lang))
                .toolbarBackground(scheme == .dark ? nightBackground : dayBackground, for: .navigationBar)
                .toolbarBackground(.visible, for: .navigationBar)
                .toolbarColorScheme(scheme, for: .navigationBar)
                .navigationBarTitleDisplayMode(.inline)
                .toolbar { ToolbarItem(placement: .confirmationAction) { Button(Words.get("Done", "Fine", lang)) { dismiss() }.foregroundStyle(.tint) } }
        }.presentationDetents([.large]).presentationDragIndicator(.visible)
            .sheet(item: $selectedPlayer) { player in PlayerQuickView(player: player).presentationDetents([.large]).presentationDragIndicator(.visible) }
    }
    @ViewBuilder private func editorialFallback(_ current:Match)->some View {
        if let report=current.details ?? match.details {
            Text(Words.get("Editorial match report","Resoconto redazionale",lang)).font(AppFont.font(.caption)).foregroundStyle(.secondary)
            reportContent(report)
        } else {
            Text(Words.get("Lineups and detailed match statistics are not yet available.","Formazioni e statistiche dettagliate non ancora disponibili.",lang)).font(AppFont.font(.footnote)).foregroundStyle(Heritage.muted(scheme))
            if current.score != nil {
                Link(Words.get("Official match information","Informazioni ufficiali",lang),destination:match.competition.contains("Women") ? WomenFootballStore.fixturesURL : Official.fixtures(lang)).font(AppFont.font(.footnote))
            }
        }
    }
    @ViewBuilder private func reportContent(_ report: MatchReport) -> some View {
        goalsSection(report)
        lineupSection(report)
        substitutionsSection(report)
        reportFooter(report)
    }
    @ViewBuilder private func goalsSection(_ report: MatchReport) -> some View {
                        SectionHeading(title: Words.get("Goals", "Gol", lang))
                        Surface {
                            VStack(spacing: 10) {
                                ForEach(Array(report.scorers.enumerated()), id: \.offset) { _, event in
                                    HStack {
                                        Text(String(event.minute) + (event.addedTime.map { "+" + String($0) } ?? "") + "′").font(AppFont.font(.caption,weight:.bold)).monospacedDigit()
                                        Image(systemName: "soccerball")
                                        Text(event.player).font(AppFont.font(.subheadline,weight:.semibold))
                                        Spacer()
                                        Text(Words.team(event.team, lang)).font(AppFont.font(.caption)).foregroundStyle(.secondary)
                                    }.foregroundStyle(event.team == "Como" ? (Heritage.controlText(scheme)) : Color.primary)
                                }
                            }
                        }

    }
    @ViewBuilder private func lineupSection(_ report: MatchReport) -> some View {
                        SectionHeading(title: Words.get("Como starting XI", "Como titolari", lang))
                        Surface {
                            VStack(spacing: 8) {
                                ForEach(report.comoXI, id: \.self) { number in
                                    if let player = store.data?.players.first(where: { $0.number == number }) {
                                        Button { selectedPlayer = player } label: {
                                            HStack(spacing: 9) {
                                                PlayerPortrait(player: player, size: 33)
                                                Text(player.name).font(AppFont.font(.subheadline,weight:.semibold)).foregroundStyle(Heritage.controlText(scheme))
                                                Spacer()
                                                if let sub = report.substitutions.first(where: { $0.out == number }) {
                                                    Image(systemName: "arrow.left.arrow.right").foregroundStyle(.orange)
                                                    Text("\(sub.minute)′").font(AppFont.font(.caption)).foregroundStyle(.secondary)
                                                }
                                                if let rating = report.ratings?[String(number)] { ratingChip(rating) }
                                                Image(systemName: "chevron.right").font(AppFont.font(.caption)).frame(width: 30, height: 36)
                                            }.frame(maxWidth: .infinity, alignment: .leading).contentShape(Rectangle())
                                        }.buttonStyle(.plain)
                                    } else {
                                        Text("#" + String(number)).font(AppFont.font(.subheadline))
                                    }
                                    Divider()
                                }
                            }
                        }

    }
    @ViewBuilder private func substitutionsSection(_ report: MatchReport) -> some View {
                        if !report.substitutions.isEmpty {
                            SectionHeading(title: Words.get("Substitutions", "Sostituzioni", lang))
                            Surface {
                                VStack(spacing: 12) {
                                    ForEach(Array(report.substitutions.sorted { $0.minute < $1.minute }.enumerated()), id: \.offset) { _, sub in
                                        HStack(alignment: .center, spacing: 12) {
                                            Text("\(sub.minute)′").font(AppFont.font(.caption,weight:.bold)).monospacedDigit().frame(width: 38, alignment: .leading)
                                            VStack(alignment: .leading, spacing: 7) {
                                                substitutionPlayer(sub.in, incoming: true, report: report)
                                                substitutionPlayer(sub.out, incoming: false, report: report)
                                            }
                                        }
                                        Divider()
                                    }
                                }
                            }
                        }

    }
    @ViewBuilder private func reportFooter(_ report: MatchReport) -> some View {
                        if let ratingSource = report.ratingSource, report.ratings != nil {
                            Text(Words.get("Ratings source: ", "Fonte voti: ", lang) + ratingSource).font(AppFont.font(.caption)).foregroundStyle(.secondary)
                        } else {
                            Text(Words.get("Player ratings are not available from the current data source.", "Voti dei giocatori non disponibili dalla fonte attuale.", lang)).font(AppFont.font(.caption)).foregroundStyle(.secondary)
                        }
                        if let attendance = report.attendance {
                            Surface { LabeledContent(Words.get("Attendance", "Spettatori", lang), value: attendance.formatted()) }
                        }
                        Link(Words.get("Official match report", "Resoconto ufficiale", lang), destination: report.sourceURL).font(AppFont.font(.footnote))

    }
    private func ratingChip(_ value: Double) -> some View {
        let color: Color = value >= 7.5 ? .green : value >= 6.5 ? .orange : .red
        return Text(value, format: .number.precision(.fractionLength(1)))
            .font(AppFont.font(.caption,weight:.bold)).monospacedDigit().foregroundStyle(color)
            .padding(5).background(color.opacity(0.14), in: RoundedRectangle(cornerRadius: 5))
    }
    private func substitutionPlayer(_ number: Int, incoming: Bool, report: MatchReport) -> some View {
        let player = store.data?.players.first { $0.number == number }
        let name = player?.name ?? report.playerNames?[String(number)] ?? "#" + String(number)
        return Button {
            if let player { selectedPlayer = player }
        } label: {
            HStack(spacing: 7) {
                Image(systemName: incoming ? "arrow.up.circle.fill" : "arrow.down.circle.fill")
                    .foregroundStyle(incoming ? Heritage.positive(scheme) : Heritage.negative(scheme))
                if let player { PlayerPortrait(player: player, size: 30) }
                Text(name).font(AppFont.font(.subheadline,weight:incoming ? .semibold : .regular)).foregroundStyle(.primary)
                Spacer(minLength: 0)
                if let rating = report.ratings?[String(number)], incoming { ratingChip(rating) }
                Text(incoming ? Words.get("IN", "ENTRA", lang) : Words.get("OUT", "ESCE", lang))
                    .font(AppFont.font(.caption2,weight:.bold)).foregroundStyle(incoming ? Heritage.positive(scheme) : Heritage.negative(scheme))
            }.frame(maxWidth: .infinity, alignment: .leading).contentShape(Rectangle())
        }.buttonStyle(.plain).disabled(player == nil)
    }
}
struct LeagueTableView: View {
    let rows: [LeagueRow]
    var champions = false
    var women = false
    var season:String? = nil
    var asOf:String? = nil
    @AppStorage("language") private var lang = "en"
    @Environment(\.colorScheme) private var scheme
    var body: some View {
        VStack(spacing:5) {
            if let como=rows.first(where:{MatchdayEdition.isComo($0.team)}) {
                EditionRankSummary(row:como,teamCount:rows.count,champions:champions,women:women,season:season,asOf:asOf,lang:lang)
            }
            LazyVStack(spacing: 0) {
                HStack(spacing: 4) {
                    Text("#").frame(width: 21)
                    Text(Words.get("Club", "Squadra", lang)).frame(maxWidth: .infinity, alignment: .leading)
                    Text(Words.get("P", "G", lang)).frame(width: 23)
                    Text(Words.get("GD", "DR", lang)).frame(width: 30)
                    Text(Words.get("PTS", "PT", lang)).frame(width: 30)
                }.font(AppFont.font(.caption2,weight:.bold)).foregroundStyle(.secondary).padding(.vertical,8).background(scheme == .dark ? Heritage.charcoalSurface:Heritage.rgb(0xE6E8EB))
                ForEach(rows) { row in
                    HStack(spacing: 4) {
                        Text(String(row.position)).font(AppFont.font(.caption,weight:.semibold)).frame(width: 21)
                            .foregroundStyle(.secondary)
                        HStack(spacing: 6) {
                            Text(Words.team(row.team, lang)).font(AppFont.font(.subheadline,weight:MatchdayEdition.isComo(row.team) ? .bold : .medium)).foregroundStyle(Heritage.teamText(row.team,scheme)).lineLimit(1).minimumScaleFactor(0.7)
                        }.frame(maxWidth: .infinity, alignment: .leading)
                        Text(String(row.played)).frame(width: 23)
                        Text(row.goalDifference > 0 ? "+" + String(row.goalDifference) : String(row.goalDifference)).frame(width: 30)
                        Text(String(row.points)).bold().frame(width: 30)
                    }.font(AppFont.font(.caption)).monospacedDigit().foregroundStyle(Color.primary).padding(.vertical, 9)
                        .background(row.team == "Como" ? Heritage.controlText(scheme).opacity(scheme == .dark ? 0.17:0.08) : Color.clear)
                        .overlay(alignment:.leading) { if let zone=zone(row.position) { Rectangle().fill(zone.accent(scheme)).frame(width:3) } }
                    Divider()
                }
            }
        }
        VStack(alignment:.leading,spacing:7) {
            ForEach(champions ? [FootballZone.roundOf16,.playoff,.eliminated] : women ? [.womenChampions,.relegation] : [.champions,.europa,.conference,.relegation],id:\.self) {zone in
                LeagueZoneLabel(zone:zone,lang:lang)
            }
            if !champions && !women {
                Text(Words.get("Projected zones: assumes the Coppa Italia winner finishes in the top five. Extra UEFA places or cup results may change them.","Zone previste: si presume che la vincitrice della Coppa Italia arrivi tra le prime cinque. I posti UEFA aggiuntivi o i risultati di coppa possono modificarle.",lang)).font(AppFont.font(.caption2)).foregroundStyle(.secondary)
            }
        }
    }
    private func zone(_ position:Int)->FootballZone? {
        champions ? FootballZone.european(position) : FootballZone.domestic(position,women:women)
    }
}
// Original editorial graphics, not third-party article photography.
struct NewsThumbnail:View {
    @EnvironmentObject private var newsStore:ComoNewsStore
    let article:Article
    var hero=false
    var body:some View {
        NewsImageContent(url:article.imageURL,articleURL:article.url,allowedHosts:newsStore.previewHosts(for:article),maxPixelSize:hero ? 960:360) {bitmap in
            if let bitmap {NewsImageView(bitmap:bitmap,hero:hero)}
        }
    }
}
struct NewsRoute: Hashable {
    let article: Article
    static func == (lhs:Self,rhs:Self) -> Bool { lhs.article.id == rhs.article.id }
    func hash(into hasher:inout Hasher) { hasher.combine(article.id) }
}
struct ArticleRow: View {
    @Environment(\.colorScheme) private var scheme
    let article:Article
    var featured=false
    @EnvironmentObject private var translations:NewsTranslationStore
    @EnvironmentObject private var newsStore:ComoNewsStore
    @AppStorage("language") private var lang="en"
    private var publicationLabel: String {
        let publisher=HeritageNews.publisherName(article.publisher)
        let day=Words.date(article.date,lang)
        let base=publisher+" · "+day
        guard let stamp=article.publishedAt, stamp <= Date().addingTimeInterval(300) else {return base}
        let formatter=DateFormatter()
        formatter.locale=InterfaceLanguage.locale(lang)
        formatter.dateStyle = .none
        formatter.timeStyle = .short
        return base+" · "+formatter.string(from:stamp)
    }
    private var metadata: some View {
        VStack(alignment:.leading,spacing:5) {
            Text(NewsCategory.label(HeritageNews.topic(article),language:lang).uppercased()).font(MatchdayEdition.eyebrow).foregroundStyle(Heritage.controlText(scheme)).tracking(0.7)
            Text(translations.headline(article,language:lang))
                .font(featured ? MatchdayEdition.headline : MatchdayEdition.rowTitle)
                .foregroundStyle(.primary).multilineTextAlignment(.leading)
                .fixedSize(horizontal:false,vertical:true)
                .frame(maxWidth:.infinity,alignment:.leading)
            Text(publicationLabel).font(MatchdayEdition.metadata).foregroundStyle(Heritage.muted(scheme))
            if translations.isTranslated(article,language:lang) {Text(Words.get("Auto-translated","Traduzione automatica",lang)).font(AppFont.font(.caption2)).foregroundStyle(.secondary)}
        }
    }
    var body:some View {
        NewsImageContent(url:article.imageURL,articleURL:article.url,allowedHosts:newsStore.previewHosts(for:article),maxPixelSize:featured ? 960:360) {bitmap in
            NavigationLink(value:NewsRoute(article:article)) {
                if featured {
                    VStack(alignment:.leading,spacing:8) {
                        if let bitmap {NewsImageView(bitmap:bitmap,hero:true)}
                        metadata
                    }
                } else {
                    HStack(alignment:.top,spacing:12) {
                        if let bitmap {NewsImageView(bitmap:bitmap)}
                        metadata
                        Image(systemName:"chevron.right").font(AppFont.font(.caption2)).foregroundStyle(.secondary)
                    }
                }
            }.buttonStyle(.plain).frame(maxWidth:.infinity,alignment:.leading).contentShape(Rectangle())
        }
    }
}
struct OriginalArticleBrowser: UIViewControllerRepresentable {
    let url: URL
    func makeUIViewController(context: Context) -> SFSafariViewController {
        SFSafariViewController(url: url)
    }
    func updateUIViewController(_ controller: SFSafariViewController, context: Context) {}
}
struct NewsReader: View {
    let article: Article
    @EnvironmentObject private var translations: NewsTranslationStore
    @State private var originalText = false
    @AppStorage("language") private var lang = "en"
    @Environment(\.colorScheme) private var scheme
    @State private var showOriginal = false
    private var title: String { originalText ? NewsTranslationStore.baseHeadline(article,language:lang) : translations.headline(article,language:lang) }
    private var original: URL { lang == "it" ? article.urlIT : article.url }
    var body: some View {
            ScrollView {
                VStack(alignment: .leading, spacing: 15) {
                    NewsThumbnail(article: article, hero: true)
                    if let credit = article.imageCredit ?? article.publisher {
                        Text(Words.get("Article and any preview image: ", "Articolo ed eventuale immagine: ", lang) + credit).font(AppFont.font(.caption2)).foregroundStyle(.secondary)
                    }
                    Text(title).font(AppFont.font(.largeTitle,weight:.semibold)).foregroundStyle(.primary)
                    if translations.isTranslated(article,language:lang) { Button(originalText ? Words.get("Show translation","Mostra traduzione",lang) : Words.get("Show original text","Mostra testo originale",lang)) { originalText.toggle() }.font(AppFont.font(.caption)) }
                    HStack(spacing: 8) {
                        VStack(alignment: .leading, spacing: 3) {
                            Text(article.publisher ?? "Como 1907").font(AppFont.font(.subheadline,weight:.bold)).foregroundStyle(scheme == .dark ? nightAccent : blue)
                            Text(Words.date(article.date, lang)).font(AppFont.font(.caption)).foregroundStyle(.secondary)
                        }
                    }
                    Divider()
                    if article.credit?.hasPrefix("RSS") == true {
                        Text(Words.get("Publisher headline. Open the source for the full article in its original language.", "Titolo della fonte. Apri la fonte per leggere l’articolo completo nella lingua originale.", lang)).foregroundStyle(.secondary)
                        if article.category == "Transfers" && article.publisher != "Como 1907" {
                            Text(Words.get("Transfer reporting is not an official confirmation.", "Le indiscrezioni di mercato non sono conferme ufficiali.", lang)).font(AppFont.font(.caption)).foregroundStyle(.secondary)
                        }
                    } else {
                        Text(Words.get("1907 Plus summary", "Sintesi di 1907 Plus", lang)).font(AppFont.font(.caption,weight:.bold)).foregroundStyle(scheme == .dark ? nightAccent : blue)
                        if let summary = originalText ? NewsTranslationStore.baseSummary(article,language:lang) : translations.summary(article,language:lang) {
                            Text(summary).font(AppFont.font(.body)).lineSpacing(5).frame(maxWidth: .infinity, alignment: .leading)
                        } else {
                            Text(Words.get("No summary available yet.", "Sintesi non ancora disponibile.", lang)).foregroundStyle(.secondary)
                        }
                    }
                    Button { if !InternalBeta.enabled { showOriginal = true } } label: {
                        Label(Words.get("Read original article", "Leggi l’articolo originale", lang), systemImage: "safari")
                            .font(AppFont.font(.subheadline,weight:.bold)).frame(maxWidth: .infinity).padding(10)
                    }.buttonStyle(.borderedProminent).tint(Heritage.controlText(scheme)).foregroundStyle(Heritage.buttonText(scheme)).disabled(InternalBeta.enabled)
                    Text(Words.get("Original reporting credited to the publisher. Match graphics by 1907 Plus.", "Notizia originale attribuita alla fonte. Grafica di 1907 Plus.", lang)).font(AppFont.font(.caption2)).foregroundStyle(.secondary)
                }.padding(16)
            }.background(scheme == .dark ? nightBackground : dayBackground)
                .navigationTitle(Words.get("News","Notizie",lang)).navigationBarTitleDisplayMode(.inline)
                .toolbar(.visible,for:.navigationBar)
                .toolbarBackground(scheme == .dark ? nightBackground : dayBackground, for: .navigationBar)
                .toolbarBackground(.visible, for: .navigationBar)
                .toolbarColorScheme(scheme, for: .navigationBar)
                .toolbar {
                    ToolbarItem(placement: .primaryAction) { if !InternalBeta.enabled { ShareLink(item: original).foregroundStyle(.tint) } }
                }
        .sheet(isPresented: $showOriginal) { OriginalArticleBrowser(url: original).ignoresSafeArea() }
    }
}

struct HomeView: View {
    @EnvironmentObject private var liveUpdates:LiveMatchUpdates
    @Environment(\.colorScheme) private var scheme
    @EnvironmentObject private var womenStore:WomenFootballStore
    @EnvironmentObject private var store:FootballStore
    @EnvironmentObject private var newsStore:ComoNewsStore
    @AppStorage("language") private var lang="en"
    @Binding var selection:Int
    @Binding var matchMode:Int
    @Binding var tableCompetition:Int
    @Binding var womenMatches:Bool
    @Binding var matchesRoute:Int
    @State private var selectedMatch:Match?
    @State private var openBroadcast=false
    @Environment(\.dynamicTypeSize) private var homeTextSize
    @ScaledMetric(relativeTo:.largeTitle) private var seasonRankSize:CGFloat=52
    @EnvironmentObject private var birthdayRoster:ClubRosterStore
    @Environment(\.scenePhase) private var birthdayPhase
    @State private var birthdayDay=Date()
    @State private var matchClock=Date()
    private var birthdayPlayers:[Player] {womenMatches ? (birthdayRoster.data?.women ?? WomenRoster.players) : (birthdayRoster.data?.men ?? store.data?.players ?? [])}
    private var matches:[Match] {womenMatches ? (womenStore.data?.matches ?? []) : (store.data?.matches ?? []).map{liveUpdates.resolved($0)}}
    private var rows:[LeagueRow] {womenMatches ? (womenStore.data?.table ?? []) : (store.data?.leagueTable ?? [])}
    private var selectionTime:Date {max(matchClock,Date())}
    private var upcoming:[Match] {
        let now=selectionTime
        return matches.filter { m in
            MatchdaySelection.eligible(score:m.score,status:m.status,observationStatus:liveUpdates.observation(for:m)?.status) &&
            (m.kickoff ?? ISO8601DateFormatter().date(from:m.date+"T23:59:59Z") ?? .distantPast) > now
        }.sorted{$0.date == $1.date ? $0.time < $1.time : $0.date < $1.date}
    }
    private var liveMatch:Match? {
        let now=selectionTime
        let current=matches.filter { m in
            let observed=liveUpdates.observation(for:m)
            guard MatchdaySelection.eligible(score:m.score,status:m.status,observationStatus:observed?.status) else{return false}
            return observed?.isPlaying == true || observed?.status == "AWAITING_FINAL" || m.pendingMatchday(at:now,observationStatus:observed?.status)
        }
        return current.sorted{($0.kickoff ?? .distantPast)>($1.kickoff ?? .distantPast)}.first
    }
    private var last:Match? {recentForm.last}
    private var articles:[Article] {
        newsStore.articles(editorial:store.data?.news ?? [],language:lang).filter { HeritageNews.includes($0,women:womenMatches) }
    }
    private func openMatches(_ mode:Int) {
        tableCompetition=0; matchMode=mode; matchesRoute += 1; selection=1
    }
    var body:some View {
        Page(masthead:$womenMatches,refreshAction:{
            async let news:Void=newsStore.refresh(force:true)
            async let roster:Void=birthdayRoster.refresh(force:true)
            if womenMatches {await womenStore.refresh(force:true)} else {async let live:Void=store.refreshLive(force:true);await store.refresh(force:true);await live}
            _ = await (news,roster)
            birthdayDay=Date()
        }) {
            ForEach(birthdayPlayers.filter{PlayerBirthday.daysUntil($0.profile?.birthDate,now:birthdayDay)==0}) { player in
                Surface {
                    HStack(spacing:12) {
                        PlayerPortrait(player:player)
                        VStack(alignment:.leading,spacing:4) {
                            Label(Words.get("Happy birthday!","Buon compleanno!",lang),systemImage:"birthday.cake").font(AppFont.font(.caption,weight:.semibold)).foregroundStyle(Heritage.controlText(scheme))
                            Text(player.name).font(AppFont.font(.headline)).foregroundStyle(Heritage.controlText(scheme))
                        }
                        Spacer()
                        if let age=player.ageToday {Text(String(age)).font(AppFont.font(.title2,weight:.semibold)).monospacedDigit()}
                    }
                }
            }
            if let current=liveMatch {MatchCard(match:current,onOpen:{openBroadcast=false;selectedMatch=current},onWatch:{openBroadcast=true;selectedMatch=current}).padding(.horizontal,-18)}
            else if let next=upcoming.first { MatchCard(match:next,onOpen:{openBroadcast=false;selectedMatch=next},onWatch:{openBroadcast=true;selectedMatch=next}).padding(.horizontal,-18) }
            else { Surface { Text(Words.get("No upcoming fixture available","Nessuna prossima gara disponibile",lang)).foregroundStyle(.secondary); Button(Words.get("View fixtures","Calendario",lang)){openMatches(0)} } }
            if rows.contains(where:{$0.team=="Como"}) || (!womenMatches && store.data?.standing != nil) || last != nil {
                VStack(alignment:.leading,spacing:16) {
                    if let last {lastResultCard(last)}
                    if let row=rows.first(where:{$0.team=="Como"}) {
                        leagueCard(position:row.position,points:row.points,played:row.played,goalDifference:row.goalDifference)
                    } else if !womenMatches,let standing=store.data?.standing {
                        leagueCard(position:standing.position,points:standing.points,played:standing.played,goalDifference:nil)
                    }
                }.fixedSize(horizontal:false,vertical:true)
            }
            if !recentForm.isEmpty {
                ViewThatFits(in:.horizontal) {
                    HStack(spacing:4) {formLabel;Spacer(minLength:2);formButtons}
                    VStack(alignment:.leading,spacing:4) {formLabel;ScrollView(.horizontal,showsIndicators:false){formButtons}}
                }.padding(.horizontal,12).padding(.vertical,4)
                .frame(maxWidth:.infinity,alignment:.leading)
                
            }
            SectionHeading(title:Words.get("Latest news","Ultime notizie",lang),action:Words.get("See all","Tutte",lang)){selection=2}
            if let first=articles.first {ArticleRow(article:first,featured:true)}
            ForEach(Array(articles.dropFirst().prefix(2))) {article in Divider();ArticleRow(article:article)}
            if articles.isEmpty {Text(Words.get("No matching news available","Nessuna notizia disponibile",lang)).font(AppFont.font(.caption)).foregroundStyle(.secondary)}
            if !InternalBeta.enabled { ClubArchiveHomeCards() }
            SectionHeading(title:Words.get("Upcoming fixtures","Calendario",lang),action:Words.get("See all","Tutte",lang)){openMatches(0)}
            ForEach(Array((liveMatch == nil ? Array(upcoming.dropFirst()):upcoming.filter{$0.id != liveMatch?.id}).prefix(3))) {match in MatchRow(match:match);Divider()}
            if let row=rows.first(where:{$0.team=="Como"}) {
                SectionHeading(title:Words.get("Standings","Classifica",lang),action:Words.get("Full table","Completa",lang)){openMatches(2)}
                VStack(spacing:0) {
                    ForEach(rows.filter{abs($0.position-row.position)<=1}) {item in
                        HStack(spacing:10) {
                            Text(String(item.position)).font(AppFont.font(.caption).monospacedDigit()).frame(width:24).foregroundStyle(.secondary)
                            Text(Words.team(item.team,lang)).font(AppFont.font(.subheadline,weight:item.team=="Como" ? .semibold : .regular)).foregroundStyle(Heritage.teamText(item.team,scheme))
                            Spacer()
                            Text(String(item.points)+" "+Words.get("pts","pt",lang)).font(AppFont.font(.caption).monospacedDigit())
                        }.padding(.vertical,9).padding(.horizontal,8).background(item.team=="Como" ? Heritage.controlText(scheme).opacity(scheme == .dark ? 0.17:0.10) : .clear,in:RoundedRectangle(cornerRadius:5))
                        .overlay(alignment:.leading) {if let zone=FootballZone.domestic(item.position,women:womenMatches) {RoundedRectangle(cornerRadius:1).fill(zone.accent(scheme)).frame(width:3).padding(.vertical,5)}}
                        Divider()
                    }
                }
            }
            if womenMatches {
                if let date=womenStore.data?.tableAsOf {Text(Words.get("Standings as of ","Classifica al ",lang)+Words.date(date,lang)).font(AppFont.font(.caption2)).foregroundStyle(.secondary)}
                if womenStore.failed {Text(Words.get("Showing last saved data","Dati salvati",lang)).font(AppFont.font(.caption2)).foregroundStyle(.secondary)}
            } else {SnapshotNote()}
        }.toolbar(.hidden,for:.navigationBar)
        .task {await birthdayRoster.refresh()}
        .onChange(of:birthdayPhase){_,phase in if phase == .active {birthdayDay=Date();Task{await birthdayRoster.refresh()}}}
        .sheet(item:$selectedMatch,onDismiss:{openBroadcast=false}){match in MatchDetailsSheet(match:match,initialBroadcast:openBroadcast)}
        .task(id:womenMatches){if womenMatches {await womenStore.refresh()}}
        .task(id:birthdayPhase) {
            guard birthdayPhase == .active else{return}
            var previous=Date()
            matchClock=previous
            while !Task.isCancelled {
                do {try await Task.sleep(for:.seconds(15))} catch{return}
                let now=Date()
                // Invalidate only at matchday boundaries, not on every timer tick.
                if matches.contains(where:{ m in
                    guard m.score==nil,let kickoff=m.kickoff else{return false}
                    return [kickoff,kickoff.addingTimeInterval(125*60),kickoff.addingTimeInterval(MatchdaySelection.pendingLimit)].contains{previous<$0 && $0<=now}
                }) {matchClock=now}
                previous=now
            }
        }
    }
    private var recentForm:[Match] {
        Array(matches.filter { m in
            m.result != nil && (m.home=="Como" || m.away=="Como") &&
            liveUpdates.observation(for:m) == nil &&
            !["IN_PLAY","PAUSED","IN_PROGRESS","POSTPONED","SUSPENDED","CANCELLED"].contains(m.status ?? "")
        }.sorted { ($0.date,$0.time,$0.id) < ($1.date,$1.time,$1.id) }.suffix(5))
    }
    private var formLabel:some View {
        Text(Words.get("Recent form","Forma recente",lang)).font(AppFont.font(.caption,weight:.medium))
    }
    private var formButtons:some View {
        HStack(spacing:5) {
            ForEach(recentForm) { match in
                if let result=match.result {formButton(match,result:result)}
            }
        }
    }
    private func formButton(_ match:Match,result:String)->some View {
        let home=Words.team(match.home,lang)
        let away=Words.team(match.away,lang)
        let outcome=ResultTone.label(result,lang)
        let label=[home,away,match.score ?? "",outcome].joined(separator:", ")
        let tone=DashboardPalette.outcome(result,scheme).accent
        return Button {selectedMatch=match} label:{
            Text(formLetter(result))
                .font(AppFont.font(.caption,weight:.semibold))
                .foregroundStyle(tone)
                .frame(width:26,height:26)
                .background(MatchdayEdition.resultBackground(result,scheme),in:RoundedRectangle(cornerRadius:4))
                .frame(minWidth:44,minHeight:44)
                .contentShape(Rectangle())
        }.buttonStyle(.plain)
        .accessibilityLabel(label)
    }
    private func formLetter(_ result:String)->String {
        let letters:[String:[String:String]] = [
            "it":["W":"V","D":"P","L":"S"],"fr":["W":"V","D":"N","L":"D"],
            "es":["W":"V","D":"E","L":"D"],"de":["W":"S","D":"U","L":"N"],
            "id":["W":"M","D":"S","L":"K"]
        ]
        return letters[lang]?[result] ?? result
    }
    private func lastResultCard(_ last:Match)->some View {
        let palette=DashboardPalette.outcome(last.result,scheme)
        return Button {selectedMatch=last} label:{
            VStack(alignment:.leading,spacing:12) {
                HStack {
                    Text(Words.get("Last result","Ultimo risultato",lang).uppercased()+" / "+Words.date(last.localDay(),lang)).font(.caption2.weight(.bold)).tracking(0.6)
                    Spacer(minLength:4)
                    Text(Words.get("FT","FIN",lang)).font(.caption.weight(.semibold)).accessibilityLabel(Words.get("Full time","Finale",lang))
                }.foregroundStyle(palette.accent)
                HStack(spacing:8) {
                    resultTeam(last.home,leading:true)
                    Text(last.score ?? "—").font(.largeTitle.weight(.heavy)).monospacedDigit().lineLimit(1).minimumScaleFactor(0.65)
                    resultTeam(last.away,leading:false)
                }.foregroundStyle(.primary)
                let goals=liveUpdates.scorers(for:last)
                if !goals.isEmpty {
                    ScoreboardGoals(goals:goals,home:last.home,away:last.away,lang:lang).foregroundStyle(.primary)
                }
                Divider()
                HStack {
                    Text(ResultTone.label(last.result,lang).uppercased()).font(.caption.weight(.bold))
                    Spacer()
                    Label(Words.get("Match centre","Centro partita",lang),systemImage:"arrow.up.right").font(.caption.weight(.medium))
                }.foregroundStyle(palette.accent)
            }.padding(18).frame(maxWidth:.infinity)
             .background(MatchdayEdition.resultBackground(last.result,scheme),in:RoundedRectangle(cornerRadius:8))
        }.buttonStyle(DashboardPressStyle())
         .accessibilityElement(children:.combine)
         .accessibilityHint(Words.competition(last.competition,lang))
         .task(id:last.id+"|"+(last.score ?? "")) {await liveUpdates.refreshScorers(for:last)}
    }
    private func resultTeam(_ team:String,leading:Bool)->some View {
        Text(Words.team(team,lang).uppercased())
            .font(AppFont.font(MatchdayEdition.isComo(team) ? .title2:.subheadline,weight:MatchdayEdition.isComo(team) ? .heavy:.semibold))
            .foregroundStyle(Heritage.teamText(team,scheme))
            .lineLimit(homeTextSize.isAccessibilitySize ? nil:2).minimumScaleFactor(0.7)
            .frame(maxWidth:.infinity,alignment:leading ? .leading:.trailing)
    }
    private func seasonMetric(_ value:String,_ label:String)->some View {
        VStack(alignment:.leading,spacing:5) {
            Text(value).font(.largeTitle.weight(.heavy)).monospacedDigit().lineLimit(1).minimumScaleFactor(0.65)
            Text(label.uppercased()).font(.caption2.weight(.medium)).foregroundStyle(.secondary)
        }.frame(maxWidth:.infinity,alignment:.leading)
    }
    private func leagueCard(position:Int,points:Int,played:Int,goalDifference:Int?)->some View {
        let zone=FootballZone.domestic(position,women:womenMatches)
        let palette=DashboardPalette.zone(zone,scheme)
        return Button {openMatches(2)} label:{
            VStack(alignment:.leading,spacing:14) {
                HStack {
                    Text((womenMatches ? Words.get("League position","Posizione",lang):"Serie A / "+Words.get("Standings","Classifica",lang)).uppercased()).font(.caption2.weight(.bold)).tracking(1)
                    Spacer(minLength:4)
                    Image(systemName:"arrow.up.right").font(.caption.weight(.semibold))
                }.foregroundStyle(.secondary)
                let metrics=homeTextSize.isAccessibilitySize ? AnyLayout(VStackLayout(alignment:.leading,spacing:12)):AnyLayout(HStackLayout(alignment:.top,spacing:12))
                metrics {
                    VStack(alignment:.leading,spacing:5) {
                        Text(String(format:"%02d",position)).font(.system(size:seasonRankSize,weight:.black)).monospacedDigit()
                            .accessibilityLabel(InterfaceLanguage.rankLabel(position,language:lang))
                        Rectangle().fill(zone?.accent(scheme) ?? palette.accent).frame(height:3)
                        if let zone {LeagueZoneLabel(zone:zone,lang:lang).foregroundStyle(palette.accent)}
                    }.frame(maxWidth:.infinity,alignment:.leading)
                    seasonMetric(String(points),Words.get("Points","Punti",lang))
                    seasonMetric(String(played),Words.get("played","giocate",lang))
                }
            }.foregroundStyle(.primary).padding(.vertical,8).frame(maxWidth:.infinity,alignment:.leading)
        }.buttonStyle(DashboardPressStyle()).accessibilityElement(children:.combine)
    }
}
struct MatchesView: View {
    @Environment(\.colorScheme) private var scheme
    @EnvironmentObject private var liveUpdates:LiveMatchUpdates
    @EnvironmentObject private var womenStore: WomenFootballStore
    @EnvironmentObject private var store: FootballStore
    @AppStorage("language") private var lang = "en"
    @Binding var mode: Int
    @State private var competition = "All"
    @Binding var tableCompetition: Int
    @Binding var women: Bool
    @State private var championsPhase = 0
    var body: some View {
        Page(masthead:$women,refreshAction:{
            if women { await womenStore.refresh(force:true) } else {
                async let live:Void=store.refreshLive(force:true)
                await store.refresh(force:true)
                await live
            }
        }) {
            if mode != 2 {EditionTitle(title:Words.get("Matches","Partite",lang),watermark:"26").padding(.horizontal,-18)}
            HeritageSegments(selection:$mode,options:[Words.get("Fixtures","Calendario",lang),Words.get("Results","Risultati",lang),Words.get("Table","Classifica",lang)],label:Words.get("Match view","Vista partite",lang))
            if women { WomenMatchesContent(mode:mode) } else if let data = store.data {
                if mode == 2 {
                    HeritageSegments(selection:$tableCompetition,options:["Serie A",Words.competition("UEFA Champions League",lang)],label:Words.get("Competition","Competizione",lang))
                    if tableCompetition == 1 {
                        HeritageSegments(selection:$championsPhase,options:[Words.get("League phase","Fase campionato",lang),Words.get("Knockout phase","Fase finale",lang)],label:Words.get("Competition","Competizione",lang))
                    }
                    if tableCompetition == 1 && championsPhase == 1 {
                        ComoKnockoutView(matches:data.matches,season:data.season)
                    } else if let table = tableCompetition == 0 ? data.leagueTable : data.championsTable, !table.isEmpty {
                        LeagueTableView(rows: table, champions: tableCompetition == 1,season:data.season,asOf:tableCompetition == 1 ? data.championsTableAsOf:data.dataStatus?.leagueCheckedAt.map{String($0.prefix(10))})
                    } else { Text(Words.get("Full table unavailable. Refresh data.", "Classifica non disponibile. Aggiorna i dati.", lang)).foregroundStyle(.secondary) }
                    Link(Words.get("Official league table", "Classifica ufficiale", lang), destination: tableCompetition == 0 ? Official.standings(lang) : URL(string: lang == "it" ? "https://it.uefa.com/uefachampionsleague/standings/" : "https://www.uefa.com/uefachampionsleague/standings/")!).font(AppFont.font(.subheadline))
                } else {
                    Picker(Words.get("Competition", "Competizione", lang), selection: $competition) {
                        Text(Words.get("All competitions", "Tutte le competizioni", lang)).tag("All")
                        Text("Serie A").tag("Serie A")
                        Text(Words.competition("UEFA Champions League",lang)).tag("UEFA Champions League")
                        Text(Words.competition("Coppa Italia",lang)).tag("Coppa Italia")
                    }.pickerStyle(.menu).tint(Heritage.controlText(scheme))
                    if mode == 1 {
                        ResultsLegend(lang:lang)
                    }
                    let resolvedMatches=data.matches.map{liveUpdates.resolved($0)}
                    let active=resolvedMatches.filter{ m in
                        let observed=liveUpdates.observation(for:m)
                        return (observed != nil || m.pendingMatchday(observationStatus:observed?.status)) && (competition=="All" || m.competition==competition)
                    }
                    let activeIDs=Set(active.map(\.id))
                    if mode==0 && !active.isEmpty {
                        SectionHeading(title:Words.get("Matchday","Giornata",lang))
                        ForEach(active){match in MatchRow(match:match);Divider()}
                    }
                    let matches = resolvedMatches.filter { (mode == 1 ? $0.score != nil : $0.score == nil && !activeIDs.contains($0.id)) && (competition == "All" || $0.competition == competition) }.sorted { mode == 1 ? $0.date > $1.date : $0.date < $1.date }
                    let months = Array(Set(matches.map { String($0.localDay().prefix(7)) })).sorted(by: mode == 1 ? (>) : (<))
                    ForEach(months, id: \.self) { month in
                        SectionHeading(title: monthTitle(month))
                        ForEach(matches.filter { $0.localDay().hasPrefix(month) }) { match in
                            MatchRow(match:match,editorialResult:mode==1)
                            if mode != 1 {Divider()}
                        }
                    }
                    if matches.isEmpty { Text(Words.get("No matches in snapshot", "Nessuna partita nei dati", lang)).foregroundStyle(.secondary) }
                    if mode == 0 { Text(Words.get("Future dates and times may change. TBD means kickoff is not confirmed.", "Date e orari futuri possono cambiare. Da def. indica orario non confermato.", lang)).font(AppFont.font(.caption)).foregroundStyle(.secondary) }
                    Link(Words.get("Official fixtures and results", "Calendario e risultati ufficiali", lang), destination: Official.fixtures(lang)).font(AppFont.font(.subheadline))
                }
            }
            if !women { SnapshotNote(compact:true) }
        }.toolbar(.hidden,for:.navigationBar)
        .task(id:women) { if women { await womenStore.refresh() } }
    }
    private func monthTitle(_ month: String) -> String {
        let df = DateFormatter()
        df.locale = Locale(identifier: "en_US_POSIX")
        df.dateFormat = "yyyy-MM"
        guard let date = df.date(from: month) else { return month }
        df.locale = InterfaceLanguage.locale(lang)
        df.dateFormat = "MMMM yyyy"
        return df.string(from: date).capitalized
    }
}

// View-local memo; no published mutation or invalidation during body evaluation.
private final class NewsListIndexMemo {
    private var input:[Article]=[]
    private var categories:[String]=[]
    private var cached:[String:([String:Int],[Article],[String:Int])]=[:]
    func index(_ articles:[Article],categories:[String],filter:String)->([String:Int],[Article],[String:Int]) {
        if input != articles || self.categories != categories {
            input=articles;self.categories=categories;cached.removeAll(keepingCapacity:true)
        }
        if let result=cached[filter] {return result}
        let result=HeritageNews.index(articles,categories:categories,filter:filter)
        cached[filter]=result
        return result
    }
}

struct NewsView: View {
    @Environment(\.colorScheme) private var scheme
    @EnvironmentObject private var translations: NewsTranslationStore
    @EnvironmentObject private var store: FootballStore
    @EnvironmentObject private var newsStore: ComoNewsStore
    @AppStorage("language") private var lang = "en"
    @Binding var women:Bool
    @State private var filter = "All"
    @State private var publisher = "All"
    @State private var query = ""
    @State private var indexMemo=NewsListIndexMemo()
    var body: some View {
        let articles = newsStore.articles(editorial: store.data?.news ?? [], language: lang).filter { HeritageNews.includes($0,women:women) }
        let categories=NewsCategory.all.filter{$0 != "Women" || women}
        let (categoryCounts,tagged,sourceCounts) = indexMemo.index(articles,categories:categories,filter:filter)
        let publishers=sourceCounts.keys.sorted()
        let effectivePublisher=publishers.contains(publisher) ? publisher : "All"
        let visible=tagged.filter {article in
            (effectivePublisher=="All" || HeritageNews.sourceNames(article).contains(effectivePublisher)) &&
            (query.isEmpty || translations.headline(article,language:lang).localizedCaseInsensitiveContains(query) || article.title.localizedCaseInsensitiveContains(query) ||
             article.titleIT.localizedCaseInsensitiveContains(query) ||
             HeritageNews.publisherName(article.publisher).localizedCaseInsensitiveContains(query))
        }
        Page(masthead:$women,refreshAction: { await newsStore.refresh(force: true) }) {
            EditionTitle(title:Words.get("News","Notizie",lang)).padding(.horizontal,-18)
            categoryBar(categories:categories,counts:categoryCounts)
            EditionSearchField(title:Words.get("Search news","Cerca notizie",lang),query:$query,clearLabel:Words.get("Clear search","Cancella ricerca",lang))
            HStack {
                Text(Words.get("Source", "Fonte", lang).uppercased()).font(MatchdayEdition.eyebrow).foregroundStyle(.secondary)
                Spacer()
                Picker(Words.get("Source", "Fonte", lang), selection: Binding(get:{effectivePublisher},set:{publisher=$0})) {
                    Text(Words.get("All sources", "Tutte le fonti", lang)).tag("All")
                    ForEach(publishers, id: \.self) { name in Text(name+" ("+String(sourceCounts[name] ?? 0)+")").tag(name) }
                }.pickerStyle(.menu).font(.caption.weight(.semibold)).tint(Heritage.controlText(scheme))
            }
            DisclosureGroup {
                VStack(alignment: .leading, spacing: 8) {
                    HStack {
                        Text(Words.get("News feed", "Notizie", lang)).font(AppFont.font(.headline))
                        Spacer()
                        if newsStore.loading { ProgressView().controlSize(.small) }
                        else {
                            Button { Task { await newsStore.refresh(force: true) } } label: { Image(systemName: "arrow.clockwise").font(.subheadline.weight(.medium)).frame(width:44,height:44) }.foregroundStyle(Heritage.controlText(scheme))
                                .accessibilityLabel(Words.get("Refresh news", "Aggiorna notizie", lang))
                        }
                    }
                    if let last = newsStore.lastChecked {
                        Text(Words.get("Last checked: ", "Ultimo controllo: ", lang) + last.formatted(.dateTime.day().month(.abbreviated).year().hour().minute().locale(InterfaceLanguage.locale(lang)))).font(AppFont.font(.caption)).foregroundStyle(.secondary)
                    }
                    if newsStore.backendActive {
                        Text(Words.get("Central service · ", "Servizio centrale · ", lang) + String(newsStore.centralSourceCount) + Words.get(" active sources", " fonti attive", lang)).font(AppFont.font(.caption2)).foregroundStyle(.secondary)
                    } else if newsStore.backendConfigured {
                        Text(Words.get("Central service unavailable · direct feeds", "Servizio centrale non disponibile · feed diretti", lang)).font(AppFont.font(.caption2)).foregroundStyle(.secondary)
                    } else {
                        Text(Words.get("Direct publisher feeds", "Feed diretti delle fonti", lang)).font(AppFont.font(.caption2)).foregroundStyle(.secondary)
                    }
                    if newsStore.configIsCached {
                        Text(Words.get("Using saved source settings", "Impostazioni delle fonti salvate", lang)).font(AppFont.font(.caption2)).foregroundStyle(.secondary)
                    }
                    if newsStore.failedCount > 0 {
                        Text(Words.get("Some feeds unavailable; saved news retained.", "Alcune fonti non disponibili; notizie salvate conservate.", lang)).font(AppFont.font(.caption)).foregroundStyle(.secondary)
                    }
                    Text(Words.get("Headlines may be translated on-device. Original articles stay unchanged. Transfer reports may be unconfirmed.", "I titoli possono essere tradotti sul dispositivo. Gli articoli originali restano invariati. Le notizie di mercato potrebbero non essere confermate.", lang)).font(AppFont.font(.caption2)).foregroundStyle(.secondary)
                }
            } label: {
                HStack(spacing:8) {
                    Label(Words.get("Feed status","Stato delle notizie",lang),systemImage:"dot.radiowaves.left.and.right")
                    if newsStore.loading {ProgressView().controlSize(.small)}
                }.font(MatchdayEdition.metadata)
            }
            if filter == "Tickets" {
                Surface {
                    VStack(alignment: .leading, spacing: 10) {
                        Link(destination:URL(string:"https://tickets.comofootball.com/")!) {
                            Label(Words.get("Official ticket shop","Biglietteria ufficiale",lang),systemImage:"ticket")
                        }
                        Link(destination:URL(string:lang == "it" ? "https://comofootball.com/accrediti-persone-con-disabilita/" : "https://comofootball.com/en/disabled-fans/")!) {
                            Label(Words.get("Accessible tickets","Biglietti accessibili",lang),systemImage:"figure.roll")
                        }
                    }
                }
            }
            if visible.isEmpty {
                Surface {
                    VStack(alignment:.leading,spacing:9) {
                        Text(Words.get("No matching articles.", "Nessun articolo corrispondente.", lang)).foregroundStyle(.secondary)
                        if filter != "All" || effectivePublisher != "All" || !query.isEmpty {
                            Button(Words.get("Clear filters","Azzera filtri",lang)){filter="All";publisher="All";query=""}.font(AppFont.font(.subheadline))
                        }
                    }
                }
            }
            if let first=visible.first {ArticleRow(article:first,featured:true)}
            ForEach(Array(visible.dropFirst())) { article in Divider();ArticleRow(article:article) }
            DisclosureGroup {
                VStack(alignment: .leading, spacing: 12) {
                    Text(Words.get("Feed totals across all categories","Totali delle fonti per tutte le categorie",lang)).font(AppFont.font(.caption2)).foregroundStyle(.secondary)
                    ForEach(newsStore.directory) { source in
                        HStack {
                            Link(source.name, destination: source.website)
                            Spacer()
                            if let status = newsStore.sourceStatus[source.name] {
                                VStack(alignment:.trailing,spacing:3) {
                                    Text(status=="Unavailable" ? Words.get("Unavailable","Non disponibile",lang):status).font(AppFont.font(.caption2)).foregroundStyle(.secondary)
                                    if let time=newsStore.sourceLastSuccess[source.name] {Text(time.formatted(date:.omitted,time:.shortened)).font(AppFont.font(.caption2)).foregroundStyle(.secondary)}
                                    if let day=newsStore.sourceNewest[source.name] {Text(Words.get("Newest: ","Ultima: ",lang)+Words.date(day,lang)).font(AppFont.font(.caption2)).foregroundStyle(.secondary)}
                                }
                            } else if source.feed == nil {
                                Text(Words.get("Website only", "Solo sito", lang)).font(AppFont.font(.caption2)).foregroundStyle(.secondary)
                            }
                        }
                    }
                }
            } label: {
                Label(Words.get("Source directory","Elenco delle fonti",lang),systemImage:"list.bullet.rectangle").font(AppFont.font(.subheadline,weight:.medium))
            }
        }.toolbar(.hidden,for:.navigationBar).scrollDismissesKeyboard(.interactively)
        .onChange(of:women){_,_ in filter="All";publisher="All"}
            .onChange(of: publishers) { _, values in if publisher != "All" && !values.contains(publisher) { publisher = "All" } }
    }
    private func categoryBar(categories:[String],counts:[String:Int])->some View {
        ScrollView(.horizontal, showsIndicators: false) {
            HStack(spacing:18) {
                ForEach(categories, id: \.self) { category in
                    Button { filter = category; publisher = "All" } label: {
                        HStack(spacing:6) {
                            Text(NewsCategory.label(category,language:lang)).font(AppFont.font(.caption,weight:.semibold))
                            Text(String(counts[category] ?? 0)).font(AppFont.font(.caption2).monospacedDigit()).foregroundStyle(filter == category ? Heritage.controlText(scheme) : .secondary)
                        }.frame(minHeight:44)
                            .foregroundStyle(filter == category ? Heritage.controlText(scheme) : .secondary)
                            .overlay(alignment:.bottom) {Rectangle().fill(filter == category ? Heritage.controlText(scheme):Color.clear).frame(height:3)}
                            .fixedSize(horizontal:true,vertical:false)
                    }.buttonStyle(.plain).accessibilityAddTraits(filter == category ? [.isSelected] : [])
                }
            }
        }.overlay(alignment:.bottom) {Rectangle().fill(Heritage.border(scheme)).frame(height:1).allowsHitTesting(false)}
    }

}

struct SquadView: View {
    @EnvironmentObject private var store: FootballStore
    @Environment(\.colorScheme) private var scheme
    @AppStorage("language") private var lang = "en"
    @State private var query = ""
    @State private var selectedPlayer: Player?
    @State private var showCoachStats = false
    @State private var sort="position"
    @Binding var women:Bool
    @EnvironmentObject private var clubRoster:ClubRosterStore
    private var squad:[Player] {women ? (clubRoster.data?.women ?? WomenRoster.players) : (clubRoster.data?.men ?? store.data?.players ?? [])}
    private var ages:[Int] {squad.compactMap(\.ageToday)}
    private var upcomingBirthdays:[Player] {squad.compactMap{player -> (Player,Int)? in
        guard let days=PlayerBirthday.daysUntil(player.profile?.birthDate),days<=30 else{return nil}
        return (player,days)
    }.sorted{$0.1<$1.1}.map{$0.0}}
    private var filtered:[Player] {squad.filter{query.isEmpty || $0.name.localizedCaseInsensitiveContains(query) || String($0.number)==query}}
    private func sortedPlayers(_ list:[Player])->[Player] {
        switch sort {
        case "age":return list.map{($0,$0.ageToday ?? 999)}.sorted{($0.1,$0.0.number)<($1.1,$1.0.number)}.map{$0.0}
        case "name":return list.sorted{$0.name.localizedCompare($1.name) == .orderedAscending}
        default:return list.sorted{$0.number<$1.number}
        }
    }
    var body: some View {
        let rosterAges=ages
        let birthdays=upcomingBirthdays
        let filteredPlayers=filtered
        Page(masthead:$women,refreshAction: {
            await clubRoster.refresh(force:true)
            if !women { await store.refresh(force:true) }
        }) {
            VStack(alignment:.leading,spacing:10) {
                Text((women ? "Como 1907 Femminile":"Como 1907").uppercased()).font(MatchdayEdition.eyebrow).tracking(1).foregroundStyle(MatchdayEdition.onBlueSecondary)
                Text(Words.get("Squad","Rosa",lang)).font(.largeTitle.weight(.black)).tracking(-1).foregroundStyle(.white)
                if query.isEmpty {
                    HStack(spacing:24) {
                        VStack(alignment:.leading,spacing:3) {
                            Text(String(squad.count)).font(.largeTitle.weight(.heavy)).monospacedDigit()
                            Text(Words.get("Players",women ? "Giocatrici":"Giocatori",lang).uppercased()).font(MatchdayEdition.eyebrow)
                        }
                        VStack(alignment:.leading,spacing:3) {
                            Text(rosterAges.count == squad.count && !rosterAges.isEmpty ? (Double(rosterAges.reduce(0,+))/Double(rosterAges.count)).formatted(.number.precision(.fractionLength(1)).locale(InterfaceLanguage.locale(lang))) : "—").font(.title.weight(.bold)).monospacedDigit()
                            Text(Words.get("Average age","Età media",lang).uppercased()).font(MatchdayEdition.eyebrow)
                        }
                        Spacer(minLength:0)
                    }.foregroundStyle(.white)

                }
            }.padding(.horizontal,18).padding(.vertical,14).frame(maxWidth:.infinity,alignment:.leading)
                .background{EditionBackdrop()}.padding(.horizontal,-18)
            EditionSearchField(title:Words.get("Find player","Cerca giocatore",lang),query:$query,clearLabel:Words.get("Clear search","Cancella ricerca",lang))
            if query.isEmpty && !birthdays.isEmpty {
                DisclosureGroup {
                    ForEach(birthdays) {player in
                        Button {selectedPlayer=player} label:{
                            HStack {
                                Text(player.name).font(MatchdayEdition.rowTitle).foregroundStyle(.primary)
                                Spacer()
                                Text(PlayerBirthday.nextLabel(player.profile?.birthDate,language:lang)).font(MatchdayEdition.metadata).foregroundStyle(.secondary)
                            }.frame(minHeight:44).contentShape(Rectangle())
                        }.buttonStyle(.plain)
                    }
                } label:{Label(Words.get("Upcoming birthdays","Prossimi compleanni",lang),systemImage:"birthday.cake").font(.caption.weight(.semibold))}
            }
            HStack {
                Text(Words.get("Sort by","Ordina per",lang)).font(AppFont.font(.caption)).foregroundStyle(.secondary)
                Spacer()
                Picker(Words.get("Sort by","Ordina per",lang),selection:$sort) {
                    Text(Words.get("Position","Ruolo",lang)).tag("position")
                    Text(Words.get("Age","Età",lang)).tag("age")
                    Text(Words.get("Name","Nome",lang)).tag("name")
                    Text(Words.get("Shirt number","Numero di maglia",lang)).tag("number")
                }.pickerStyle(.menu).tint(Heritage.controlText(scheme))
            }
            if query.isEmpty || coachName.localizedCaseInsensitiveContains(query) {
                EditionSectionLabel(title:coachRoleTitle)
                VStack(spacing:0) {
                    Button {
                        if women { if !InternalBeta.enabled { UIApplication.shared.open(coachSource) } } else { showCoachStats = true }
                    } label: {
                        HStack(spacing: 12) {
                            VStack(alignment: .leading, spacing: 4) {
                                Text(coachName).font(MatchdayEdition.headline).foregroundStyle(.primary)
                                Text(Words.get("Source: Como 1907", "Fonte: Como 1907", lang)).font(AppFont.font(.caption)).foregroundStyle(.secondary)
                            }
                            Spacer(minLength: 8)
                            Image(systemName: women ? "arrow.up.right" : "chevron.right").font(AppFont.font(.caption,weight:.semibold)).foregroundStyle(.tint)
                        }.foregroundStyle(.primary).frame(minHeight:48).contentShape(Rectangle())
                    }.buttonStyle(.plain)
                }
            }
            ForEach(sort == "position" ? ["Goalkeepers", "Defenders", "Midfielders", "Forwards"] : ["all"], id: \.self) { position in
                let players = sortedPlayers(filteredPlayers.filter { position == "all" || $0.position == position })
                if !players.isEmpty {
                    EditionSectionLabel(title:position == "all" ? Words.get("Players",women ? "Giocatrici":"Giocatori",lang) : title(position))
                    VStack(spacing:0) {
                        LazyVStack(spacing:0) {
                            ForEach(players) { player in
                                Button {
                                    selectedPlayer = player
                                } label: {
                                    HStack(spacing: 12) {
                                        Text("\(player.number)").font(AppFont.number(.title2,weight:.heavy)).monospacedDigit().foregroundStyle(Heritage.controlText(scheme)).frame(width:40)
                                        VStack(alignment:.leading,spacing:3) {
                                            Text(player.name).font(MatchdayEdition.rowTitle).foregroundStyle(.primary)
                                            Text(playerSubtitle(player)).font(MatchdayEdition.metadata).foregroundStyle(.secondary)
                                        }
                                        if PlayerBirthday.daysUntil(player.profile?.birthDate)==0 {Image(systemName:"birthday.cake").foregroundStyle(Heritage.controlText(scheme))}
                                        Spacer(minLength: 8)
                                        Image(systemName: "chevron.right").font(AppFont.font(.caption,weight:.semibold)).foregroundStyle(.tint).frame(width: 44, height: 44)
                                    }.foregroundStyle(.primary).frame(maxWidth: .infinity,minHeight:52,alignment: .leading).contentShape(Rectangle())
                                }.buttonStyle(.plain)
                                if player.id != players.last?.id { Divider() }
                            }
                        }
                    }
                }
            }
            if filteredPlayers.isEmpty {Text(Words.get("No matching players","Nessun giocatore trovato",lang)).font(AppFont.font(.caption)).foregroundStyle(.secondary)}
            if women {
                Text("Como 1907 Femminile · " + Words.get("Roster","Rosa",lang) + " · " + Words.date(clubRoster.data?.womenChecked ?? "2026-12-05",lang)).font(AppFont.font(.caption)).foregroundStyle(.secondary)
            } else {
                SnapshotNote(compact:true)
                if let day = clubRoster.data?.menChecked { Text(Words.get("Roster checked","Rosa verificata",lang) + " · " + Words.date(day,lang)).font(AppFont.font(.caption)).foregroundStyle(.secondary) }
            }
            Link(Words.get("Official player profiles", "Profili ufficiali", lang), destination: women ? WomenRoster.source : Official.squad(lang)).font(AppFont.font(.subheadline))
        }.toolbar(.hidden,for:.navigationBar)
            .onChange(of:women){_,_ in query="";selectedPlayer=nil;showCoachStats=false}
            .task { await clubRoster.refresh() }
            .sheet(isPresented:$showCoachStats) {
                ComoCoachStatisticsSheet(name:coachName,source:coachSource).presentationDetents([.large]).presentationDragIndicator(.visible)
            }
            .sheet(item: $selectedPlayer) { player in
                PlayerQuickView(player: player, women: women)
                    .presentationDetents([.large, .medium])
                    .presentationContentInteraction(.scrolls)
                    .presentationDragIndicator(.visible)
            }
    }
    private func playerSubtitle(_ player:Player)->String {
        var parts=[title(player.position)]
        if let nationality=PlayerBirthday.nationality(player.profile,language:lang) {parts.append(nationality)}
        if let age=player.ageToday {parts.append(String(age))}
        return parts.joined(separator:" · ")
    }
    private var currentCoach:ClubCoach? {clubRoster.data?.coaches?[women ? "women" : "men"]}
    private var coachName: String { currentCoach?.name ?? (women ? "Nils Nielsen" : "Cesc Fàbregas") }
    private var coachRoleTitle:String {
        if currentCoach?.role == "interim" || (currentCoach == nil && women) {
            return ["it":"Allenatore ad interim","fr":"Entraîneur par intérim","es":"Entrenador interino","de":"Interimstrainer","id":"Pelatih sementara"][lang] ?? "Interim head coach"
        }
        return Words.get("Head coach","Allenatore",lang)
    }
    private var coachPhoto: URL? {
        if let currentCoach {return currentCoach.photoURL}
        return women ? nil : URL(string: "https://d251ktlxwvtnkw.cloudfront.net/wp-content/uploads/2024/07/Marbella-106-2.jpg")
    }
    private var coachSource: URL {
        if let currentCoach {return currentCoach.sourceURL}
        return URL(string: women ? "https://comofootball.com/comunicato-ufficiale-del-club-3/" : "https://comofootball.com/en/cesc-fabregas-e-lallenatore-della-squadra-maschile-del-como-1907/")!
    }
    private func title(_ position: String) -> String {
        let italian = (women ? ["Goalkeepers":"Portieri", "Defenders":"Difensori", "Midfielders":"Centrocampiste", "Forwards":"Attaccanti"] : ["Goalkeepers":"Portieri", "Defenders":"Difensori", "Midfielders":"Centrocampisti", "Forwards":"Attaccanti"])[position] ?? position
        return Words.get(position, italian, lang)
    }
}

struct MoreView: View {
    @Environment(\.colorScheme) private var scheme
    @EnvironmentObject private var store: FootballStore
    @AppStorage("language") private var lang = "en"
    @AppStorage("appearance") private var appearance = "system"
    @Environment(\.tabScrollEvent) private var tabScrollEvent
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var appliedScrollRevision = 0
    var body: some View {
        VStack(alignment:.leading,spacing:0) {
            HeritageMasthead(women:nil).padding(.horizontal,18).padding(.bottom,2)
            scrollingContent
        }
        .background((scheme == .dark ? nightBackground : dayBackground).ignoresSafeArea())
        .tint(scheme == .dark ? nightAccent : blue)
        .toolbar(.hidden,for:.navigationBar)
    }
    private var scrollingContent:some View {
        ScrollViewReader { proxy in
            ScrollView {
                settingsContent
                    .frame(maxWidth:760,alignment:.leading)
                    .padding(.horizontal,18).padding(.bottom,12)
                    .frame(maxWidth:.infinity)
            }
            .task(id:tabScrollEvent) { @MainActor in
                let request = tabScrollEvent
                guard request.revision != appliedScrollRevision else { return }
                await Task.yield()
                guard !Task.isCancelled else { return }
                request.perform(proxy,to:"more-top",reduceMotion:reduceMotion)
                appliedScrollRevision = request.revision
            }
        }
    }
    private var settingsContent:some View {
        VStack(alignment:.leading,spacing:10) {
            Color.clear.frame(height:1).id("more-top").accessibilityHidden(true)
            clubHeader
            preferencesSection
            clubSection
            aboutSection
            versionFooter
        }
    }
    private var clubHeader:some View {
                NavigationLink(destination:TheClubView()) {
                    VStack(alignment:.leading,spacing:8) {
                        Text(ClubArchiveLabels.text("since",lang).uppercased()).font(MatchdayEdition.eyebrow).tracking(1.4).foregroundStyle(MatchdayEdition.onBlueSecondary)
                        Text("Como 1907").font(.largeTitle.weight(.black)).tracking(-1).foregroundStyle(.white)
                        HStack {
                            Text(ClubArchiveLabels.text("browse",lang)).font(MatchdayEdition.rowTitle)
                            Spacer()
                            Image(systemName:"arrow.up.right").font(.caption.weight(.bold))
                        }.foregroundStyle(.white).frame(minHeight:44)
                    }.padding(.horizontal,18).padding(.vertical,14).frame(maxWidth:.infinity,alignment:.leading)
                        .background {EditionBackdrop(watermark:"1907")}
                }.buttonStyle(.plain).padding(.horizontal,-18).disabled(InternalBeta.enabled)
    }
    @ViewBuilder private var preferencesSection:some View {
            EditionSectionLabel(title:Words.get("Settings","Impostazioni",lang))
            VStack(spacing:0) {
                SettingsMenu(title:Words.get("Language", "Lingua", lang), value:InterfaceLanguage.names[lang] ?? lang, icon:"globe") {
                    ForEach(InterfaceLanguage.codes,id:\.self) { code in
                        Button { lang=code } label: { if lang == code { Label(InterfaceLanguage.names[code] ?? code,systemImage:"checkmark") } else { Text(InterfaceLanguage.names[code] ?? code) } }
                    }
                }
                SettingsMenu(title:Words.get("Appearance", "Tema", lang),value:appearanceName(appearance),icon:"moon") {
                    ForEach(["system","light","dark"],id:\.self) { option in
                        Button { appearance=option } label: {
                            if appearance == option { Label(appearanceName(option),systemImage:"checkmark") }
                            else { Text(appearanceName(option)) }
                        }
                    }
                }
                detail(Words.get("Broadcast country","Paese TV",lang),"tv",destination:SettingsDetailPage(title:Words.get("Broadcast country","Paese TV",lang)) { BroadcastCountryPicker() })
                detail(Words.get("News translation","Traduzione notizie",lang),"character.bubble",destination:SettingsDetailPage(title:Words.get("News translation","Traduzione notizie",lang)) { NewsTranslationSettings() })
            }
    }
    @ViewBuilder private var clubSection:some View {
            EditionSectionLabel(title:Words.get("Club","Club",lang))
            VStack(alignment:.leading,spacing:0) {
                link(Words.get("Tickets", "Biglietti", lang), "ticket", "https://tickets.comofootball.com/")
                link("Como TV", "play.rectangle", "https://tv.comofootball.com/")
                link(Words.get("Official website", "Sito ufficiale", lang), "globe", lang == "it" ? "https://comofootball.com/" : "https://comofootball.com/en/")
                link(Words.get("UEFA competitions", "Competizioni UEFA", lang), "trophy", "https://www.uefa.com/")
                link("FIGC", "sportscourt", "https://www.figc.it/")
            }
    }
    @ViewBuilder private var aboutSection:some View {
            EditionSectionLabel(title:Words.get("About","Informazioni",lang))
            VStack(spacing:0) {
                detail(Words.get("Data and updates","Dati e aggiornamenti",lang),"arrow.triangle.2.circlepath",destination:dataSettings)
                detail(ClubArchiveLabels.text("localData",lang),"internaldrive",destination:ArchiveLocalDataView())
                if InternalBeta.enabled { detail("Internal beta privacy","hand.raised",destination:InternalBetaPrivacy()) }
                link(ClubArchiveLabels.text("privacy",lang), "hand.raised", legalURL("privacy"))
                link(ClubArchiveLabels.text("terms",lang), "doc.text", legalURL("terms"))
                link(ClubArchiveLabels.text("credits",lang), "list.bullet.rectangle", legalURL("credits"))
                link(ClubArchiveLabels.text("support",lang), "questionmark.circle", legalURL("support"))
                link("GitHub", "chevron.left.forwardslash.chevron.right", "https://github.com/TheRingCorrupts/1907-live")
            }
            #if DEBUG || INTERNAL_BETA
            detail("Matchday simulation","wrench.and.screwdriver",destination:MatchdayLab())
            #endif
    }
    private var dataSettings:some View {
        SettingsDetailPage(title:Words.get("Data and updates","Dati e aggiornamenti",lang)) {
            Button { Task { await store.refresh(force:true) } } label: {
                Label(Words.get("Refresh data","Aggiorna dati",lang),systemImage:"arrow.clockwise").frame(minHeight:44)
            }.disabled(store.loading)
            SnapshotNote()
            Divider()
            DataStatusView()
        }
    }
    private var versionLabel:String {
        let version = Bundle.main.object(forInfoDictionaryKey:"CFBundleShortVersionString") as? String ?? "—"
        let build = Bundle.main.object(forInfoDictionaryKey:"CFBundleVersion") as? String ?? "—"
        let versionTitle = Words.get("Version","Versione",lang)
        let buildTitle = Words.get("Build","Build",lang)
        return "\(versionTitle) \(version) · \(buildTitle) \(build)"
    }
    private var versionFooter:some View {
            VStack(alignment:.center,spacing:5) {
                Text("1907+").font(.title2.weight(.black)).foregroundStyle(Heritage.controlText(scheme))
                Text(versionLabel).font(AppFont.font(.caption)).monospacedDigit()
                Text(Words.get("Independent, unofficial fan app. Data may be delayed or incomplete.", "App indipendente non ufficiale. I dati possono essere in ritardo o incompleti.", lang)).font(AppFont.font(.footnote)).multilineTextAlignment(.center)
            }.foregroundStyle(.secondary).frame(maxWidth:.infinity).padding(.vertical,16)
    }
    private func legalURL(_ page:String)->String {
        "https://theringcorrupts.github.io/1907-live/" + (lang == "it" ? "" : "en/") + page + ".html"
    }
    private func appearanceName(_ value:String)->String {
        switch value {
        case "light":return Words.get("Light","Chiaro",lang)
        case "dark":return Words.get("Dark","Scuro",lang)
        default:return Words.get("System","Sistema",lang)
        }
    }
    private func detail<Destination:View>(_ title:String,_ icon:String,destination:Destination)->some View {
        NavigationLink(destination:destination) {
            HStack(spacing:12) {
                Image(systemName:icon).foregroundStyle(Heritage.controlText(scheme)).frame(width:24)
                Text(title).font(MatchdayEdition.rowTitle).foregroundStyle(.primary)
                Spacer(minLength:4)
                Image(systemName:"chevron.right").font(.caption.weight(.semibold)).foregroundStyle(.secondary)
            }.frame(minHeight:44).contentShape(Rectangle())
             .overlay(alignment:.bottom){Rectangle().fill(Heritage.border(scheme)).frame(height:1)}
        }.buttonStyle(.plain)
    }
    private func link(_ title: String, _ icon: String, _ url: String) -> some View {
        Link(destination: URL(string: url)!) {
            HStack(spacing:12) {
                Image(systemName:icon).foregroundStyle(Heritage.controlText(scheme)).frame(width:24)
                Text(title).font(MatchdayEdition.rowTitle).foregroundStyle(.primary)
                Spacer(minLength:4)
                Image(systemName:"arrow.up.right").font(.caption).foregroundStyle(Heritage.controlText(scheme))
            }.frame(minHeight:44).contentShape(Rectangle())
             .overlay(alignment:.bottom){Rectangle().fill(Heritage.border(scheme)).frame(height:1)}
        }.buttonStyle(.plain)
    }
}

struct SettingsDetailPage<Content:View>:View {
    @Environment(\.colorScheme) private var scheme
    let title:String
    @ViewBuilder let content:Content
    var body:some View {
        ScrollView {
            VStack(alignment:.leading,spacing:16) { content }
                .frame(maxWidth:760,alignment:.leading).padding(18).frame(maxWidth:.infinity)
        }.background((scheme == .dark ? nightBackground : dayBackground).ignoresSafeArea())
        .navigationTitle(title).navigationBarTitleDisplayMode(.inline).toolbar(.visible,for:.navigationBar)
    }
}
struct SettingsMenu<Options:View>:View {
    @Environment(\.colorScheme) private var scheme
    let title:String
    let value:String
    var icon:String? = nil
    @ViewBuilder let options:Options
    var body:some View {
        Menu {
            options
        } label:{
            HStack(spacing:12) {
                if let icon { Image(systemName:icon).foregroundStyle(Heritage.controlText(scheme)).frame(width:24) }
                Text(title).font(MatchdayEdition.rowTitle).foregroundStyle(Color.primary)
                Spacer(minLength:8)
                Text(value).font(AppFont.font(.subheadline)).lineLimit(1).foregroundStyle(.secondary)
                Image(systemName:"chevron.up.chevron.down").font(.caption.weight(.semibold))
            }.foregroundStyle(scheme == .dark ? nightAccent : blue)
            .frame(maxWidth:.infinity,minHeight:44,alignment:.leading).contentShape(Rectangle())
            .overlay(alignment:.bottom){Rectangle().fill(Heritage.border(scheme)).frame(height:1)}
        }.buttonStyle(.plain)
        .accessibilityLabel(title).accessibilityValue(value)
    }
}
