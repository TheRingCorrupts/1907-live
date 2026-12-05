import Foundation
import SwiftUI

enum CrestCatalog {
    static func key(_ name: String) -> String {
        let clean = name.folding(options:[.diacriticInsensitive,.caseInsensitive],locale:Locale(identifier:"en_US_POSIX"))
            .lowercased().trimmingCharacters(in:.whitespacesAndNewlines)
        let aliases = ["rc lens":"lens","racing club de lens":"lens","pae aek":"aek athens","aek":"aek athens","aek athens fc":"aek athens","barca":"barcelona","fc barcelona":"barcelona","real madrid cf":"real madrid","liverpool fc":"liverpool","arsenal fc":"arsenal","manchester city fc":"manchester city","sporting clube de portugal":"sporting cp","club brugge kv":"club brugge","fc porto":"porto","psv":"psv eindhoven","bayern munchen":"bayern munich","fc bayern munchen":"bayern munich","inter milano":"inter","internazionale":"inter"]
        return aliases[clean] ?? clean
    }
    // Known API-Football team IDs; remote provider crests cover remaining clubs.
    static func fallback(_ key: String) -> URL? {
        let ids = ["real madrid":541,"liverpool":40,"arsenal":42,"manchester city":50,
                   "sporting cp":228,"borussia dortmund":165,"aston villa":66,"club brugge":569,
                   "galatasaray":645,"bayern munich":157,"fenerbahce":611,"stuttgart":172,
                   "atletico madrid":530,"bodo/glimt":327,"porto":212,"villarreal":533,
                   "shakhtar donetsk":550,"lille":79,"psv eindhoven":197,"lens":116,
                   "aek athens":575,"barcelona":529]
        guard let id = ids[key] else { return nil }
        return URL(string:"https://media.api-sports.io/football/teams/\(id).png")
    }
}

enum BroadcastDirectory {
    static var country: String { Locale.autoupdatingCurrent.region?.identifier ?? "" }
    static let uefa = URL(string:"https://www.uefa.com/uefachampionsleague/news/0253-0d82037aaedd-f371c464f919-1000--where-to-watch-the-champions-league-tv-broadcast-partners-live-streams/")!
    static let serieA = URL(string:"https://dazngroup.com/press-room/dazn-renews-serie-a-rights-in-the-uk-ireland-for-the-2026-27-season/")!
    static func partners(competition: String,country: String) -> String? {
        if competition == "UEFA Champions League" {
            return ["IT":"Sky / Prime Video","GB":"TNT Sports / Prime Video","DE":"DAZN / Prime Video","FR":"Canal+","US":"Paramount+ / TUDN / DAZN","CA":"DAZN / OneSoccer","GH":"SuperSport / Canal+ / New World TV","CI":"NCI / SuperSport / Canal+ / New World TV","ES":"Movistar Plus+","PT":"Sport TV / DAZN / LiveMode","CH":"blue / SRG","AT":"Sky / Canal+","AU":"Stan Sport"][country]
        }
        if competition == "Serie A" {
            return ["IT":"DAZN / Sky (selected games)","GB":"DAZN / TNT Sports / BBC","IE":"DAZN","DE":"DAZN","FR":"DAZN","AT":"DAZN","CH":"DAZN","US":"CBS / Paramount+"][country]
        }
        return nil
    }
}
struct BroadcastCountryPicker: View {
    @AppStorage("broadcastCountry") private var country = "auto"
    @AppStorage("language") private var lang = "en"
    private var locale: Locale { Locale(identifier:lang == "it" ? "it_IT" : "en_GB") }
    private var codes: [String] {
        Locale.Region.isoRegions.map { $0.identifier }.sorted {
            (locale.localizedString(forRegionCode:$0) ?? $0) < (locale.localizedString(forRegionCode:$1) ?? $1)
        }
    }
    var body: some View {
        Picker(Words.get("Broadcast country","Paese TV",lang),selection:$country) {
            Text(Words.get("Automatic (device region)","Automatico (regione dispositivo)",lang)).tag("auto")
            ForEach(codes,id:\.self) { code in Text(locale.localizedString(forRegionCode:code) ?? code).tag(code) }
        }
    }
}
struct BroadcastGuide: View {
    let match: Match
    @AppStorage("broadcastCountry") private var selection = "auto"
    @AppStorage("language") private var lang = "en"
    private var code: String { selection == "auto" ? BroadcastDirectory.country : selection }
    var body: some View {
        VStack(alignment:.leading,spacing:7) {
            Text(Words.get("Where to watch","Dove vederla",lang)).font(.headline)
            BroadcastCountryPicker()
            if let partners = BroadcastDirectory.partners(competition:match.competition,country:code) {
                Text(partners).font(.subheadline.weight(.semibold))
                Text(Words.get("Season broadcast partners, not a confirmed channel for this match.","Emittenti della stagione, non canale confermato per questa partita.",lang)).font(.caption).foregroundStyle(.secondary)
            } else {
                Text(Words.get("No verified listing for this country yet.","Emittenti non ancora verificate per questo paese.",lang)).font(.caption).foregroundStyle(.secondary)
            }
            if match.competition == "UEFA Champions League" {
                Link(Words.get("UEFA broadcast partners","Emittenti UEFA",lang),destination:BroadcastDirectory.uefa).font(.caption)
            } else if match.competition == "Serie A" {
                Link(Words.get("Official fixture information","Informazioni ufficiali partita",lang),destination:Official.fixtures(lang)).font(.caption)
            }
        }
    }
}
