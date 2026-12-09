import Foundation

struct ClubArchiveSource: Codable, Hashable {
    let name: String
    let url: URL
}

struct ClubArchiveEntry: Codable, Identifiable, Hashable {
    let id: String
    let category: String
    let year: Int
    let date: String?
    let sources: [ClubArchiveSource]
    let titles: [String:String]
    let bodies: [String:String]
    let opponents: [String]
    func title(_ language: String) -> String { titles[language] ?? titles["en"] ?? "" }
    func body(_ language: String) -> String { bodies[language] ?? bodies["en"] ?? "" }
}

enum ClubArchive {
    static let entries: [ClubArchiveEntry] = {
        guard let url = Bundle.main.url(forResource: "club-archive", withExtension: "json"),
              let data = try? Data(contentsOf: url),
              let entries = try? JSONDecoder().decode([ClubArchiveEntry].self, from: data) else { return [] }
        return entries.sorted { ($0.year, $0.date ?? "", $0.id) < ($1.year, $1.date ?? "", $1.id) }
    }()
    static var calendar: Calendar {
        var calendar = Calendar(identifier: .gregorian)
        calendar.timeZone = TimeZone(identifier: "Europe/Rome") ?? .gmt
        return calendar
    }
    static func anniversaries(in entries: [ClubArchiveEntry], now: Date) -> [ClubArchiveEntry] {
        let c = calendar.dateComponents([.year,.month,.day], from: now)
        guard let y = c.year, let m = c.month, let d = c.day else { return [] }
        let suffix = String(format: "%02d-%02d", m, d)
        return entries.filter { $0.year < y && $0.date?.hasSuffix(suffix) == true }.sorted { $0.year < $1.year }
    }
    static func fact(in entries: [ClubArchiveEntry], now: Date) -> ClubArchiveEntry? {
        let today = calendar.startOfDay(for: now)
        let epoch = calendar.date(from: DateComponents(year: 2000, month: 1, day: 1)) ?? today
        let ordinal = calendar.dateComponents([.day], from: epoch, to: today).day ?? 0
        let pool = entries.filter { entry in
            !anniversaries(in: entries, now: now).contains(where: { $0.id == entry.id })
        }
        guard !pool.isEmpty else { return nil }
        return pool[(ordinal % pool.count + pool.count) % pool.count]
    }
    static func related(in entries: [ClubArchiveEntry], opponent: String, women: Bool) -> [ClubArchiveEntry] {
        entries.filter { entry in
            (entry.category == "women") == women &&
            entry.opponents.contains { $0.caseInsensitiveCompare(opponent) == .orderedSame }
        }.sorted { $0.year > $1.year }
    }
}
