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
            return ["IT":"DAZN / Sky","GB":"DAZN / TNT Sports / BBC","IE":"DAZN","DE":"DAZN","FR":"DAZN","AT":"DAZN","CH":"DAZN","US":"CBS / Paramount+"][country]
        }
        return nil
    }
}
struct BroadcastCountryPicker: View {
    @AppStorage("broadcastCountry") private var country = "auto"
    @AppStorage("language") private var lang = "en"
    private var locale: Locale { Locale(identifier:lang == "it" ? "it_IT" : "en_GB") }
    private var codes: [String] {
        Locale.Region.isoRegions.map { $0.identifier }.filter { $0.count == 2 }.sorted {
            (locale.localizedString(forRegionCode:$0) ?? $0) < (locale.localizedString(forRegionCode:$1) ?? $1)
        }
    }
    var body: some View {
        Picker(Words.get("Broadcast country","Paese TV",lang),selection:$country) {
            Text(Words.get("Automatic","Automatico",lang) + " · " + (locale.localizedString(forRegionCode:BroadcastDirectory.country) ?? BroadcastDirectory.country)).tag("auto")
            ForEach(codes,id:\.self) { code in Text(locale.localizedString(forRegionCode:code) ?? code).tag(code) }
        }
    }
}
struct BroadcastGuide: View {
    let match: Match
    @AppStorage("broadcastCountry") private var selection = "auto"
    @AppStorage("language") private var lang = "en"
    @State private var confirmed: MatchBroadcastEntry?
    private var code: String { selection == "auto" ? BroadcastDirectory.country : selection }
    var body: some View {
        VStack(alignment:.leading,spacing:7) {
            Text(Words.get("Where to watch","Dove vederla",lang)).font(.headline)
            BroadcastCountryPicker()
            if let confirmed, let listing = confirmed.listing(for:code) {
                ForEach(listing.services,id:\.self) { service in
                    HStack(alignment:.top,spacing:9) {
                        Image(systemName:BroadcastService.kind(service) == "stream" ? "play.tv" : "tv")
                            .foregroundStyle(.tint)
                        VStack(alignment:.leading,spacing:2) {
                            Text(service).font(.subheadline.weight(.semibold))
                            Text(BroadcastService.label(service,lang)).font(.caption).foregroundStyle(.secondary)
                        }
                    }
                }
                Text(listing.region == nil ? Words.get("Confirmed by the club for this match.","Confermato dal club per questa partita.",lang) : Words.get("Regional listing; check availability in your country.","Indicazione regionale; verifica la disponibilità nel tuo paese.",lang)).font(.caption).foregroundStyle(.secondary)
            } else if confirmed != nil {
                Text(Words.get("The club asks viewers in other countries to check local listings.","Il club invita gli spettatori negli altri paesi a verificare i palinsesti locali.",lang)).font(.caption).foregroundStyle(.secondary)
            } else if let partners = BroadcastDirectory.partners(competition:match.competition,country:code) {
                Text(partners).font(.subheadline.weight(.semibold))
                Text(Words.get("Season partners only; individual match and subscription availability may vary.","Emittenti della stagione; disponibilità della partita e abbonamenti da verificare.",lang)).font(.caption).foregroundStyle(.secondary)
            } else {
                Text(Words.get("No verified listing for this country yet.","Emittenti non ancora verificate per questo paese.",lang)).font(.caption).foregroundStyle(.secondary)
            }
            if let confirmed {
                Link(Words.get("Source: official match preview","Fonte: presentazione ufficiale",lang),destination:confirmed.source).font(.caption)
            } else if match.competition == "UEFA Champions League" {
                Link(Words.get("UEFA broadcast partners","Emittenti UEFA",lang),destination:BroadcastDirectory.uefa).font(.caption)
            } else {
                Link(Words.get("Official fixture information","Informazioni ufficiali partita",lang),destination:Official.fixtures(lang)).font(.caption)
            }
        }.task(id:match.date + match.home + match.away) {
            confirmed = await MatchBroadcastStore.shared.entry(for:match)
        }
    }
}
