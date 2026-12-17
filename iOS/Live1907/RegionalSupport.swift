import Foundation
import SwiftUI

enum CrestCatalog {
    static func key(_ name: String) -> String {
        let clean = name.folding(options:[.diacriticInsensitive,.caseInsensitive],locale:Locale(identifier:"en_US_POSIX"))
            .lowercased().trimmingCharacters(in:.whitespacesAndNewlines)
        let aliases = ["venezia fc":"venezia","fc venezia":"venezia","venezia football club":"venezia","venezia f.c.":"venezia","rc lens":"lens","racing club de lens":"lens","pae aek":"aek athens","aek":"aek athens","aek athens fc":"aek athens","barca":"barcelona","fc barcelona":"barcelona","real madrid cf":"real madrid","liverpool fc":"liverpool","arsenal fc":"arsenal","manchester city fc":"manchester city","sporting clube de portugal":"sporting cp","club brugge kv":"club brugge","fc porto":"porto","psv":"psv eindhoven","bayern munchen":"bayern munich","fc bayern munchen":"bayern munich","inter milano":"inter","internazionale":"inter"]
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

struct RightsListing: Identifiable {
    let name:String
    let scope:String // all, selected, regional, season
    let access:String // paid, freeRegistration, freeTV, varies
    let source:URL
    var id:String { name }
}
enum BroadcastDirectory {
    static var country:String { countryCode(Locale.autoupdatingCurrent.region?.identifier ?? "") }
    static func countryCode(_ raw:String)->String {
        let value=raw.trimmingCharacters(in:.whitespacesAndNewlines).uppercased()
        return ["UK":"GB","DEU":"DE","GER":"DE","AUT":"AT","CHE":"CH","USA":"US","ITA":"IT","FRA":"FR","ESP":"ES","NLD":"NL"][value] ?? value
    }
    static func competitionKey(_ raw:String)->String {
        let name=raw.folding(options:[.diacriticInsensitive,.caseInsensitive],locale:Locale(identifier:"en_US_POSIX")).lowercased()
        if name.contains("women") || name.contains("femminil") {
            if name.contains("coppa") || name.contains("cup") {return "women-cup"}
            if name.contains("serie a") {return "women-league"}
        }
        if name.contains("champions league") && !name.contains("women") {return "ucl"}
        if name.contains("coppa italia") {return "cup"}
        if name.contains("serie a") {return "league"}
        return name.trimmingCharacters(in:.whitespacesAndNewlines)
    }
    static let dach=URL(string:"https://dazngroup.com/press-room/dazn-verlaengert-serie-a-rechte-dach-bis-2029/")!
    static let france=URL(string:"https://dazngroup.com/press-room/dazn-renews-exclusive-serie-a-rights-through-2029-in-france-and-reaffirms-its-long-term-commitment-to-football/")!
    static let spain=URL(string:"https://dazngroup.com/press-room/dazn-acquires-exclusive-serie-a-rights-for-spain-until-2027/")!
    static let netherlands=URL(string:"https://www.ziggo.nl/entertainment/sport/voetbal/serie-a")!
    static let africa=URL(string:"https://www.fourfourtwo.com/competition/watch-serie-a-2026-27")!
    static let uefa = URL(string:"https://www.uefa.com/uefachampionsleague/news/0253-0d82037aaedd-f371c464f919-1000--where-to-watch-the-uefa-champions-league-tv-channels-live-streams/")!
    static let serieA = URL(string:"https://dazngroup.com/press-room/dazn-renews-serie-a-rights-in-the-uk-ireland-for-the-2026-27-season/")!
    static let women = URL(string:"https://www.figc.it/it/serie-a-women/news/dove-vedere-la-serie-a-women-tutte-le-partite-su-dazn-una-a-weekend-su-raisport-e-ogni-martedi-ecco-la-rosa-del-calcio-ltu5839v")!
    static let paramount = URL(string:"https://www.paramountpressexpress.com/paramount-plus/shows/soccer/releases/?view=112947-cbs-sports-and-lega-serie-a-extend-us-media-rights-partnership-through-20262027-season-with-all-matches-to-continue-to-be-streamed-on-paramount")!
    static let italian = URL(string:"https://dazngroup.com/press-room/dazn-remains-ultimate-destination-for-serie-a-fans/")!
    static let sky = URL(string:"https://programmi.sky.it/sport/calcio/serie-a")!
    static let bein = URL(string:"https://www.beinsports.com/en-au/football/serie-a/articles-video/how-to-watch-serie-a-in-australia-2026-08-21")!
    // UEFA list, 30 Nov 2026. Highlights-only partners omitted.
    private static let european:[String:[String]] = [
        "AL": ["Tring","TOP Channel"],
        "AM": ["Fast Media"],
        "AT": ["Sky","Canal+"],
        "AZ": ["CBC Sport","TVNet","İctimai TV"],
        "BY": ["Okko","CTV"],
        "BE": ["DPG Media","RTL Belgium","Proximus","Telenet"],
        "BA": ["Arena Sport"],
        "BG": ["bTV","A1 Bulgaria"],
        "HR": ["HRT","Arena Sport"],
        "CY": ["CYTA"],
        "CZ": ["TV Nova"],
        "DK": ["Viaplay"],
        "EE": ["TV3"],
        "FI": ["MTV Oy"],
        "FR": ["Canal+"],
        "GE": ["Setanta","Silknet"],
        "DE": ["DAZN","Prime Video"],
        "GI": ["Gibtelecom"],
        "GR": ["MagentaTV platform","AlterEgo"],
        "HU": ["RTL","Sport 1"],
        "IS": ["Syn","Viaplay"],
        "IL": ["The Sports Channel"],
        "IT": ["Sky","Prime Video"],
        "KZ": ["Qsport","Qazsport","Khabar"],
        "XK": ["RTK","Artmotion"],
        "LV": ["TV3"],
        "LT": ["TV3"],
        "LU": ["DPG Media","RTL Luxembourg","DAZN"],
        "MT": ["PBS","Melita"],
        "MD": ["Setanta","Jurnal TV"],
        "ME": ["Arena Sport"],
        "NL": ["Ziggo Sport"],
        "MK": ["Arena Sport"],
        "NO": ["TV2 Norway"],
        "PL": ["Canal+","TVP"],
        "PT": ["Sport TV","DAZN","LiveMode"],
        "IE": ["RTÉ","Premier Sports","Virgin Media"],
        "RO": ["DIGI","Clever Media"],
        "RS": ["Arena Sport"],
        "RU": ["Okko","CTV"],
        "SK": ["TV Nova"],
        "SI": ["Pro Plus","Sportklub"],
        "ES": ["Movistar Plus+"],
        "SE": ["Viaplay"],
        "CH": ["blue","SRG"],
        "TR": ["TRT"],
        "UA": ["Megogo"],
        "GB": ["TNT Sports","Prime Video"],
        "CM": ["CRTV","SuperSport","Canal+","New World TV"],
        "CI": ["NCI","SuperSport","Canal+","New World TV"],
        "MU": ["MBC","SuperSport","Canal+","New World TV"],
        "NG": ["SuperSport"],
        "ZA": ["SuperSport"],
        "GH": ["SuperSport","Canal+","New World TV"],
        "AR": ["FOX Sports Argentina","ESPN"],
        "BR": ["TNT Sports","SBT"],
        "CA": ["DAZN","OneSoccer"],
        "DO": ["Televideo","ESPN","CPST"],
        "HT": ["Canal+","CPSL"],
        "MX": ["Max","FOX"],
        "SR": ["ATV","CPSL"],
        "US": ["Paramount+","TUDN","DAZN"],
        "AU": ["Stan Sport"],
        "BD": ["Sony","Tapmad"],
        "BN": ["beIN"],
        "KH": ["beIN"],
        "CN": ["iQIYI"],
        "HK": ["beIN"],
        "IN": ["Sony"],
        "ID": ["beIN","SCTV"],
        "JP": ["WOWOW"],
        "KG": ["Quest Media"],
        "LA": ["beIN"],
        "MO": ["TDM"],
        "MY": ["beIN"],
        "MN": ["Premier Sports"],
        "MM": ["Canal+"],
        "NZ": ["DAZN"],
        "PK": ["Sony","Tapmad"],
        "PH": ["beIN"],
        "SG": ["beIN"],
        "KR": ["SPOTV"],
        "TW": ["Elta"],
        "TJ": ["Quest Media","Varzish TV"],
        "TH": ["beIN"],
        "TL": ["beIN"],
        "TM": ["Quest Media"],
        "UZ": ["Z'OR TV","Quest Media"],
        "VN": ["VTVCab","Viettel","MyTV"]
    ]
    // Use the same rights lookup as the guide; never show an unsupported country
    // merely because it exists in the ISO region directory.
    static func supportedCountries(competitions:[String],date:String,confirmed:[String]=[])->Set<String> {
        let candidates=Set(Locale.Region.isoRegions.map { countryCode($0.identifier) }.filter { $0.count==2 }).union(["XK"])
        let rights=candidates.filter { code in
            competitions.contains { !listings(competition:$0,country:code,date:date).isEmpty }
        }
        let exact=confirmed.map(countryCode).filter { candidates.contains($0) }
        return Set(rights).union(exact)
    }
    static func listings(competition:String,country:String,date:String)->[RightsListing] {
        let country=countryCode(country)
        let competition=competitionKey(competition)
        // These three-year agreements also cover the cup; use their actual expiry.
        if ["league","cup"].contains(competition),date >= "2026-08-01",date <= "2029-06-30" {
            if ["DE","AT","CH"].contains(country) {return [RightsListing(name:"DAZN",scope:"all",access:"paid",source:dach)]}
            if country=="FR" {return [RightsListing(name:"DAZN",scope:"all",access:"paid",source:france)]}
        }
        guard date >= "2026-08-01",date <= "2027-06-30" else {return []}
        if ["league","cup"].contains(competition),country=="ES" {return [RightsListing(name:"DAZN",scope:"all",access:"paid",source:spain)]}
        if competition == "league" {
            if country == "IT" {
                return [RightsListing(name:"DAZN",scope:"all",access:"paid",source:italian),
                        RightsListing(name:"Sky",scope:"selected",access:"paid",source:sky),
                        RightsListing(name:"NOW",scope:"selected",access:"paid",source:sky)]
            }
            if ["GB","IE"].contains(country) {
                return [RightsListing(name:"DAZN",scope:"all",access:"paid",source:serieA)]
            }
            if country=="NL" {return [RightsListing(name:"Ziggo Sport",scope:"selected",access:"paid",source:netherlands)]}
            if ["GH","CI","NG","ZA","KE","UG","TZ","ZM","ZW","BW","NA","MW","MZ","RW","CM","SN"].contains(country) {return [RightsListing(name:"SuperSport",scope:"regional",access:"paid",source:africa)]}
            if ["AE","BH","DZ","EG","IQ","JO","KW","LB","LY","MA","OM","QA","SA","TN","YE"].contains(country) {return [RightsListing(name:"STARZPLAY",scope:"regional",access:"paid",source:africa)]}
            if country == "US" {
                return [RightsListing(name:"Paramount+",scope:"all",access:"paid",source:paramount),
                        RightsListing(name:"CBS Sports",scope:"selected",access:"varies",source:paramount)]
            }
            if ["AU","NZ"].contains(country) {
                return [RightsListing(name:"beIN SPORTS CONNECT",scope:"all",access:"paid",source:bein)] + (country == "AU" ? [
                    RightsListing(name:"Prime Video (beIN add-on)",scope:"season",access:"paid",source:bein),
                    RightsListing(name:"Fetch TV",scope:"season",access:"paid",source:bein)] : [])
            }
        }
        if competition == "women-league",country == "IT" {
            return [RightsListing(name:"DAZN",scope:"all",access:"freeRegistration",source:women),
                    RightsListing(name:"Rai / RaiPlay",scope:"selected",access:"freeTV",source:women)]
        }
        if competition == "ucl" {
            let paid=Set(["DAZN","Prime Video","Sky","Paramount+","Canal+","TNT Sports","Stan Sport","Max","Viaplay","beIN","SuperSport","SPOTV","Movistar Plus+"])
            if let names=european[country] {
                return names.map{RightsListing(name:$0,scope:"season",access:paid.contains($0) ? "paid":"varies",source:uefa)}
            }
            // Regional rights are not an exact-match listing.
            let groups:[(String,[String])]=[
                ("AE BH DZ EG IQ JO KW LB LY MA OM PS QA SA SD SY TN YE",["beIN"]),
                ("AO BJ BW BF BI CV CF TD KM CG CD DJ GQ ER SZ ET GA GM GN GW KE LS LR MG MW ML MR MZ NA NE RW ST SN SC SL SO SS TZ TG UG ZM ZW",["SuperSport","Canal+","New World TV"]),
                ("BZ CR SV GT HN NI PA BO CL CO EC GY PY PE UY VE",["ESPN"]),
                ("AG BS BB DM GD JM KN LC VC TT AI AW BQ CW KY MS SX TC VG",["CPSL (Flow Sports / Rush Sports)"]),
                ("BT MV NP LK",["Sony"]),
                ("FJ KI MH FM NR PW PG WS SB TO TV VU",["Digicel"])
            ]
            if let group=groups.first(where:{$0.0.split(separator:" ").contains(Substring(country))}) {
                return group.1.map{RightsListing(name:$0,scope:"regional",access:paid.contains($0) ? "paid":"varies",source:uefa)}
            }
        }
        return []
    }
}
struct BroadcastCountryPicker: View {
    // When opened inside a match, only that fixture's data is eligible.
    // Settings show the union of supported competitions and known match listings.
    var matchCountries:Set<String>? = nil
    @State private var knownCountries:Set<String> = []
    @AppStorage("broadcastCountry") private var country = "auto"
    @AppStorage("language") private var lang = InterfaceLanguage.deviceDefault
    @Environment(\.colorScheme) private var scheme
    @State private var showCountries=false
    @State private var query=""
    private var locale: Locale { InterfaceLanguage.locale(lang) }
    private var codes: [String] {
        let today=String(ISO8601DateFormatter().string(from:Date()).prefix(10))
        let available=matchCountries ?? BroadcastDirectory.supportedCountries(
            competitions:["Serie A","UEFA Champions League","Coppa Italia","Serie A Women"],
            date:today,confirmed:Array(knownCountries))
        return available.sorted {
            countryName($0).localizedCompare(countryName($1)) == .orderedAscending
        }
    }
    private var filtered:[String] {
        codes.filter{query.isEmpty || countryName($0).localizedCaseInsensitiveContains(query) || $0.localizedCaseInsensitiveContains(query)}
    }
    var body: some View {
        Button {query="";showCountries=true} label:{
            HStack(spacing:8) {
                Text(Words.get("Broadcast country","Paese TV",lang)).font(MatchdayEdition.rowTitle).foregroundStyle(Color.primary)
                Spacer(minLength:8)
                Text(countryName(country)).font(AppFont.font(.caption,weight:.semibold)).lineLimit(1)
                Image(systemName:"chevron.right").font(.caption2.weight(.semibold))
            }.foregroundStyle(Heritage.controlText(scheme)).frame(maxWidth:.infinity,minHeight:44).contentShape(Rectangle())
        }.buttonStyle(.plain)
        .task {
            guard matchCountries == nil else{return}
            knownCountries=await MatchBroadcastStore.shared.knownCountries()
        }
        .sheet(isPresented:$showCountries) {
            NavigationStack {
                List {
                    Section {
                        countryRow("auto")
                    }
                    Section {
                        ForEach(filtered,id:\.self) { countryRow($0) }
                    }
                }
                .searchable(text:$query,prompt:Words.get("Search countries","Cerca paesi",lang))
                .navigationTitle(Words.get("Broadcast country","Paese TV",lang))
                .navigationBarTitleDisplayMode(.inline)
                .toolbar {ToolbarItem(placement:.confirmationAction){Button(Words.get("Done","Fine",lang)){showCountries=false}}}
            }.tint(Heritage.controlText(scheme)).presentationDetents([.large])
        }
    }
    private func countryRow(_ code:String)->some View {
        Button {country=code;showCountries=false} label:{
            HStack {
                Text(countryName(code)).foregroundStyle(.primary)
                Spacer()
                if country==code {Image(systemName:"checkmark").foregroundStyle(Heritage.controlText(scheme))}
            }.contentShape(Rectangle())
        }.buttonStyle(.plain)
        .accessibilityAddTraits(country==code ? [.isSelected]:[])
    }
    private func countryName(_ code:String)->String {
        if code == "auto" { return (locale.localizedString(forRegionCode:BroadcastDirectory.country) ?? BroadcastDirectory.country) + " · " + Words.get("Automatic","Automatico",lang) }
        return locale.localizedString(forRegionCode:code) ?? code
    }
}
struct BroadcastGuide: View {
    let match:Match
    @AppStorage("broadcastCountry") private var selection="auto"
    @AppStorage("language") private var lang=InterfaceLanguage.deviceDefault
    @State private var confirmed:MatchBroadcastEntry?
    @State private var loading=true
    @State private var checked:Date?
    @State private var cached=false
    @Environment(\.colorScheme) private var scheme
    private var code:String {selection == "auto" ? BroadcastDirectory.country : BroadcastDirectory.countryCode(selection)}
    private var rights:[RightsListing] {BroadcastDirectory.listings(competition:match.competition,country:code,date:match.date)}
    private var local:BroadcastListing? {confirmed?.listing(for:code)}
    private var additional:[RightsListing] {
        let known=Set((local?.services ?? []).map{BroadcastService.canonical($0)})
        // Only add whole-league rights alongside an exact listing. Do not imply a
        // selected-match partner carries a fixture which the club did not list.
        return rights.filter{!known.contains(BroadcastService.canonical($0.name)) && (local == nil || $0.scope == "all")}
    }
    private func serviceRow(_ name:String,_ label:String)->some View {
        HStack(spacing:10) {
            Image(systemName:BroadcastService.kind(name) == "stream" ? "play.tv" : "tv")
                .font(.subheadline.weight(.medium)).foregroundStyle(Heritage.controlText(scheme))
                .frame(width:24)
            VStack(alignment:.leading,spacing:2) {
                Text(name).font(MatchdayEdition.rowTitle).foregroundStyle(.primary)
                Text(label).font(MatchdayEdition.metadata).foregroundStyle(Heritage.muted(scheme))
            }
            Spacer(minLength:4)
        }.padding(.vertical,7)
    }
    private func scope(_ item:RightsListing)->String {
        switch item.scope {
        case "all":return Words.get("All matches under current competition rights","Tutte le partite della competizione",lang)
        case "regional":return Words.get("Regional rights · check this match","Diritti regionali · verifica la gara",lang)
        case "selected":return Words.get("Selected matches only","Solo alcune partite",lang)
        default:return Words.get("Season partner · match not confirmed","Partner stagionale · partita non confermata",lang)
        }
    }
    private func access(_ item:RightsListing)->String {
        switch item.access {
        case "paid":return Words.get("Subscription / add-on may be required","Può richiedere abbonamento / opzione",lang)
        case "freeRegistration":return Words.get("Usually free registration; check this fixture","Di norma registrazione gratuita; verifica la gara",lang)
        case "freeTV":return Words.get("Free-to-air / free streaming","In chiaro / streaming gratuito",lang)
        default:return Words.get("Check local access","Verifica accesso locale",lang)
        }
    }
    var body:some View {
        VStack(alignment:.leading,spacing:12) {
            HStack(spacing:8) {
                BroadcastCountryPicker(matchCountries:BroadcastDirectory.supportedCountries(
                    competitions:[match.competition],date:match.date,
                    confirmed:confirmed?.listings.flatMap(\.countries) ?? []))
                Button {Task {await refresh(force:true)}} label:{
                    Group {if loading {ProgressView().controlSize(.small)} else {Image(systemName:"arrow.clockwise").font(.subheadline.weight(.medium))}}
                        .frame(width:44,height:44)
                }.buttonStyle(.plain).foregroundStyle(Heritage.controlText(scheme)).disabled(loading)
                    .accessibilityLabel(Words.get("Refresh broadcast listings","Aggiorna palinsesti",lang))
            }
            if let local {
                VStack(alignment:.leading,spacing:4) {
                    Label(local.region == nil ? Words.get("Confirmed for this match","Confermato per questa partita",lang) : Words.get("Regional match listing","Palinsesto regionale della partita",lang),systemImage:local.region == nil ? "checkmark.seal":"globe")
                        .font(MatchdayEdition.rowTitle).foregroundStyle(Heritage.controlText(scheme))
                    ForEach(local.services,id:\.self) { service in
                        serviceRow(service,BroadcastService.kind(service) == "stream" ? Words.get("Streaming","Streaming",lang) : Words.get("TV / streaming","TV / streaming",lang))
                    }
                    Text(local.region == nil ? Words.get("Confirmed by the club for this match.","Confermato dal club per questa partita.",lang) : Words.get("Regional listing; verify local availability.","Indicazione regionale; verifica la disponibilità locale.",lang)).font(MatchdayEdition.metadata).foregroundStyle(Heritage.muted(scheme))
                }.padding(12).background(Heritage.selectedControl(scheme),in:RoundedRectangle(cornerRadius:8))
            }
            if !additional.isEmpty {
                VStack(alignment:.leading,spacing:4) {
                    Text(Words.get("Competition rights","Diritti della competizione",lang)).font(MatchdayEdition.rowTitle)
                    Text(Words.get("Check the provider’s schedule for this fixture.","Programmazione di questa partita da verificare.",lang)).font(MatchdayEdition.metadata).foregroundStyle(Heritage.muted(scheme))
                    ForEach(additional) { item in
                        serviceRow(item.name,scope(item))
                        if item.id != additional.last?.id {Divider()}
                    }
                }
            }
            if local == nil && additional.isEmpty && !loading {
                Text(Words.get("Match broadcaster not verified for this country. Check the local schedule below.","Emittente non verificata per questo paese. Consulta i palinsesti locali.",lang)).font(AppFont.font(.caption)).foregroundStyle(Heritage.muted(scheme))
            }
            Divider()
            DisclosureGroup(Words.get("Sources and schedules","Fonti e palinsesti",lang)) {
                VStack(alignment:.leading,spacing:8) {
                    ForEach(additional) {item in
                        Link(destination:item.source) {Label(item.name,systemImage:"arrow.up.right").font(AppFont.font(.caption))}
                    }
                    if let confirmed { Link(Words.get("Official match preview","Presentazione ufficiale",lang),destination:confirmed.source).font(AppFont.font(.caption)) }
                    else if BroadcastDirectory.competitionKey(match.competition) == "ucl" { Link(Words.get("UEFA broadcast partners","Emittenti UEFA",lang),destination:BroadcastDirectory.uefa).font(AppFont.font(.caption)) }
                    else if match.competition.contains("Women") { Link(Words.get("Official fixture information","Informazioni ufficiali partita",lang),destination:WomenFootballStore.fixturesURL).font(AppFont.font(.caption)) }
                    else { Link(Words.get("Official fixture information","Informazioni ufficiali partita",lang),destination:Official.fixtures(lang)).font(AppFont.font(.caption)) }
                    Link("Live Soccer TV",destination:URL(string:"https://www.livesoccertv.com/")!).font(AppFont.font(.caption))
                    Link("JustWatch Sports",destination:URL(string:"https://sports.justwatch.com/")!).font(AppFont.font(.caption))
                    Text(Words.get("External guides; their availability is not verified by 1907 Plus.","Guide esterne; disponibilità non verificata da 1907 Plus.",lang)).font(MatchdayEdition.metadata).foregroundStyle(Heritage.muted(scheme))
                }.padding(.top,8).frame(maxWidth:.infinity,alignment:.leading)
            }.font(MatchdayEdition.rowTitle).tint(Heritage.controlText(scheme))
            if let checked {Text(Words.get("Last checked: ","Ultimo controllo: ",lang)+checked.formatted(.dateTime.day().month(.abbreviated).hour().minute().locale(InterfaceLanguage.locale(lang)))).font(MatchdayEdition.metadata).foregroundStyle(Heritage.muted(scheme))}
            if cached {Text(Words.get("Showing saved broadcast information","Palinsesti salvati",lang)).font(MatchdayEdition.metadata).foregroundStyle(Heritage.muted(scheme))}
        }.task(id:match.id) {await refresh(force:false)}
    }
    @MainActor private func refresh(force:Bool) async {
        loading=true
        let result=await MatchBroadcastStore.shared.lookup(for:match,force:force)
        if !Task.isCancelled {confirmed=result.entry;checked=result.checked;cached=result.cached;loading=false}
    }
}
