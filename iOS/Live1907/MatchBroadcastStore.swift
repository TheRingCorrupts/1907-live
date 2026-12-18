import Foundation
import SwiftUI

struct BroadcastListing: Codable {
    let countries: [String]
    let region: String?
    let services: [String]
}
struct MatchBroadcastEntry: Codable {
    let date: String
    let home: String
    let away: String
    let competition: String
    let source: URL
    let listings: [BroadcastListing]
    func listing(for country:String) -> BroadcastListing? {
        let country=BroadcastDirectory.countryCode(country)
        return listings.first { $0.region == nil && $0.countries.map(BroadcastDirectory.countryCode).contains(country) } ??
        listings.first { $0.countries.map(BroadcastDirectory.countryCode).contains(country) }
    }
    var valid: Bool {
        source.scheme == "https" && ["comofootball.com","www.comofootball.com"].contains(source.host ?? "") &&
        source.user == nil && source.password == nil && source.port == nil &&
        !listings.isEmpty && listings.count <= 30 && listings.allSatisfy {
            !$0.countries.isEmpty && $0.services.count > 0 && $0.services.count <= 8 && $0.services.allSatisfy { !$0.isEmpty && $0.count <= 100 }
        }
    }
}
struct BroadcastPayload: Codable {
    let schema: Int
    let revision: Int
    let matches: [MatchBroadcastEntry]
}
struct BroadcastLookup {
    let entry:MatchBroadcastEntry?
    let checked:Date?
    let cached:Bool
}
actor MatchBroadcastStore {
    static let shared = MatchBroadcastStore()
    private var payload: BroadcastPayload?
    private var lastAttempt: Date?
    private var lastSuccessfulCheck: Date?
    private var refreshFailed=false
    private let key = "1907.broadcast.v1"
    private let endpoint = URL(string:"https://raw.githubusercontent.com/TheRingCorrupts/1907-plus-distribution/main/data/broadcasts.json")!
    private func decode(_ bytes:Data) -> BroadcastPayload? {
        guard bytes.count < 300_000, let value = try? JSONDecoder().decode(BroadcastPayload.self,from:bytes),
              value.schema == 1, value.revision >= 1, value.matches.count <= 120, value.matches.allSatisfy(\.valid) else { return nil }
        return value
    }
    private func refreshPayload(force:Bool=false) async {
        guard !InternalBeta.enabled else { return }
        if payload == nil {
            let bundled = Bundle.main.url(forResource:"broadcasts",withExtension:"json").flatMap{try? Data(contentsOf:$0)}
            payload = [bundled,UserDefaults.standard.data(forKey:key)].compactMap{$0}.compactMap{decode($0)}.max{$0.revision < $1.revision}
        }
        if lastAttempt.map({Date().timeIntervalSince($0)>(force ? 10 : 600)}) ?? true {
            lastAttempt = Date()
            refreshFailed=true
            do {
                let (bytes,response) = try await URLSession.shared.data(for:URLRequest(url:endpoint,cachePolicy:.reloadIgnoringLocalCacheData,timeoutInterval:6))
                if let http=response as? HTTPURLResponse,(200..<300).contains(http.statusCode),http.url?.host == endpoint.host,
                   let next=decode(bytes),next.revision >= (payload?.revision ?? 0) {
                    payload=next
                    refreshFailed=false
                    lastSuccessfulCheck=Date()
                    UserDefaults.standard.set(bytes,forKey:key)
                }
            } catch { }
        }
    }
    func knownCountries() async -> Set<String> {
        await refreshPayload()
        // A country with a verified fixture listing is selectable even if
        // there is no general season-rights agreement in the bundled directory.
        return Set(payload?.matches.flatMap { $0.listings.flatMap(\.countries) }.map(BroadcastDirectory.countryCode) ?? [])
    }
    func lookup(for match:Match,force:Bool=false) async -> BroadcastLookup {
        await refreshPayload(force:force)
        let entry=payload?.matches.first {
            $0.date == match.date && BroadcastDirectory.competitionKey($0.competition) == BroadcastDirectory.competitionKey(match.competition) &&
            CrestCatalog.key($0.home) == CrestCatalog.key(match.home) && CrestCatalog.key($0.away) == CrestCatalog.key(match.away)
        }
        return BroadcastLookup(entry:entry,checked:lastSuccessfulCheck,cached:payload != nil && (lastSuccessfulCheck == nil || refreshFailed))
    }
}
enum BroadcastService {
    static func canonical(_ name:String)->String {
        let n=name.lowercased().trimmingCharacters(in:.whitespacesAndNewlines)
        if n == "amazon prime" || n == "amazon prime video" {return "prime video"}
        if n == "beIN sports connect".lowercased() || n == "bein sports" {return "bein"}
        if n == "cbs" || n == "cbs sports" {return "cbs sports"}
        return n
    }
    static func kind(_ name:String) -> String {
        let n=name.lowercased()
        if ["dazn","disney+","starzplay","paramount+","prime video","stan sport","now","max","viaplay","bein sports connect","prime video (bein add-on)","raiplay","peacock","onesoccer"].contains(n) { return "stream" }
        return "tv"
    }
    static func label(_ name:String,_ lang:String) -> String {
        if kind(name) == "stream" { return Words.get("Streaming · Subscription may be required","Streaming · Può richiedere abbonamento",lang) }
        return Words.get("TV / streaming · Check local access","TV / streaming · Verifica accesso locale",lang)
    }
}
