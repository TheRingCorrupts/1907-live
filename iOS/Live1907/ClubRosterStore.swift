import Foundation
import SwiftUI

struct ClubCoach: Codable {
    let name:String
    let sourceURL:URL
    let photoURL:URL?
    let verifiedAt:String
    var role:String? = nil
    var valid:Bool {
        (role == nil || ["interim","head"].contains(role!)) && !name.isEmpty && name.count < 90 && sourceURL.scheme == "https" &&
        ["comofootball.com","www.comofootball.com"].contains(sourceURL.host ?? "") &&
        sourceURL.user == nil && sourceURL.password == nil && sourceURL.port == nil &&
        (photoURL == nil || (photoURL?.scheme == "https" && photoURL?.host == "d251ktlxwvtnkw.cloudfront.net"))
    }
}
struct ClubRosterPayload: Codable {
    let coaches:[String:ClubCoach]?
    let schema: Int
    let revision: Int
    let menChecked: String
    let womenChecked: String
    let men: [Player]
    let women: [Player]
    var valid: Bool {
        guard schema == 1, revision > 0 else { return false }
        let groups = Set(["Goalkeepers","Defenders","Midfielders","Forwards"])
        func check(_ list: [Player]) -> Bool {
            (18...40).contains(list.count) && Set(list.map { $0.number }).count == list.count &&
            Set(list.map { $0.position }) == groups &&
            list.allSatisfy { p in
                (1...99).contains(p.number) && !p.name.isEmpty && p.name.count < 90 &&
                (p.photoURL == nil || (p.photoURL?.scheme == "https" &&
                    ["d251ktlxwvtnkw.cloudfront.net","media.api-sports.io"].contains(p.photoURL?.host ?? "")))
            }
        }
        let m = Set(men.map { $0.name.folding(options:[.diacriticInsensitive,.caseInsensitive],locale:nil) })
        let w = Set(women.map { $0.name.folding(options:[.diacriticInsensitive,.caseInsensitive],locale:nil) })
        return check(men) && check(women) && m.isDisjoint(with:w) && (coaches.map { Set($0.keys) == Set(["men","women"]) && $0.values.allSatisfy(\.valid) } ?? true)
    }
}
@MainActor
final class ClubRosterStore: ObservableObject {
    @Published private(set) var data: ClubRosterPayload?
    private let key = "1907.club.roster.v1"
    private let endpoint = URL(string:"https://raw.githubusercontent.com/TheRingCorrupts/1907-plus-distribution/main/data/club-rosters.json")!
    private var lastAttempt: Date?
    private var loading = false
    private let refreshCompletion = RefreshCompletion()
    init() {
        let local = InternalBeta.enabled ? nil : UserDefaults.standard.data(forKey:key)
        let bundled = Bundle.main.url(forResource:"club-rosters",withExtension:"json").flatMap { try? Data(contentsOf:$0) }
        data = [local,bundled].compactMap { $0 }.compactMap { try? JSONDecoder().decode(ClubRosterPayload.self,from:$0) }.filter { $0.valid }.max { $0.revision < $1.revision }
    }
    func refresh(force: Bool = false) async {
        guard !InternalBeta.enabled else { return }
        if loading {
            if force && !Task.isCancelled { await refreshCompletion.wait() }
            return
        }
        guard !Task.isCancelled, force || (lastAttempt.map({Date().timeIntervalSince($0) >= 900}) ?? true) else {return}
        refreshCompletion.begin()
        loading = true; lastAttempt = Date()
        defer {
            if Task.isCancelled {lastAttempt=nil}
            loading = false; refreshCompletion.finish()
        }
        do {
            let (bytes,response) = try await URLSession.shared.data(for: URLRequest(url:endpoint,cachePolicy:.reloadIgnoringLocalCacheData,timeoutInterval:8))
            guard let http = response as? HTTPURLResponse, (200..<300).contains(http.statusCode),
                  http.url?.host == endpoint.host, bytes.count < 250_000 else { return }
            let candidate = try await Task.detached(priority:.utility) { try JSONDecoder().decode(ClubRosterPayload.self,from:bytes) }.value
            guard candidate.valid, candidate.revision >= (data?.revision ?? 0), !Task.isCancelled else { return }
            if candidate.revision > (data?.revision ?? 0) || data == nil {
                data = candidate
                UserDefaults.standard.set(bytes,forKey:key)
            }
        } catch { /* Keep the last complete roster. */ }
    }
}
