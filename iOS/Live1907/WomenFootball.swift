import Foundation
import SwiftUI

enum WomenMedia {
    static let crests:[String:URL] = [
        "como women":URL(string:"https://d251ktlxwvtnkw.cloudfront.net/home-content-storage/fixture-teams/1785844582323_Logo-Como-Women-Black.png")!,
        "ternana women":URL(string:"https://d251ktlxwvtnkw.cloudfront.net/home-content-storage/fixture-teams/1785844932847_Logo-Ternana-Women.png")!,
        "napoli women":URL(string:"https://d251ktlxwvtnkw.cloudfront.net/home-content-storage/fixture-teams/1786273906737_Gemini_Generated_Image_kojotjkojotjkojo-removebg-preview.png")!
    ]
    // FIGC 2025 branding, raster copies from Wikimedia Commons for identification.
    // Trademark rights remain with the competition organizers.
    static let competitions:[String:URL] = [
        "Serie A Women":URL(string:"https://upload.wikimedia.org/wikipedia/commons/c/ce/Serie_A_Women_%282025-Now%29.png")!,
        "Serie A Women's Cup":URL(string:"https://thumb.wikimedia.org/wikipedia/commons/thumb/8/8c/Serie_A_Women%27s_Cup_%282025-Now%29.svg/250px-Serie_A_Women%27s_Cup_%282025-Now%29.svg.png")!,
        "Coppa Italia Women":URL(string:"https://thumb.wikimedia.org/wikipedia/commons/thumb/5/55/Coppa_Italia_Women_%282025-Now%29.svg/330px-Coppa_Italia_Women_%282025-Now%29.svg.png")!
    ]
    static func competitionLogo(_ name:String)->URL? {
        let normalized=name.replacingOccurrences(of:"’",with:"'").lowercased()
        switch normalized {
        case "serie a women","serie a women athora","serie a femminile":return competitions["Serie A Women"]
        case "serie a women's cup","serie a women cup":return competitions["Serie A Women's Cup"]
        case "coppa italia women","coppa italia femminile":return competitions["Coppa Italia Women"]
        default:return nil
        }
    }
}
struct WomenFootballPayload: Codable {
    let schema:Int
    let revision:Int
    let season:String
    let tableAsOf:String
    let fixturesSource:URL
    let standingsSource:URL
    let matches:[Match]
    let table:[LeagueRow]
    var next:Match? {
        let today=Calendar.current.startOfDay(for:Date())
        return matches.filter { m in
            m.score == nil && (m.kickoff.map{$0 >= Date()} ?? ((ISO8601DateFormatter().date(from:m.date+"T23:59:59Z") ?? .distantPast) >= today))
        }.sorted{$0.date == $1.date ? $0.time < $1.time : $0.date < $1.date}.first
    }
    var valid:Bool {
        let league=matches.filter{$0.competition == "Serie A Women"}
        guard schema == 1, revision > 0, season == "2026/27", league.count == 22,
              Set(league.compactMap{$0.matchday}).count == 22,Set(matches.map{$0.id}).count == matches.count,
              table.count == 12,Set(table.map{$0.team}).count == 12,table.map({$0.position}) == Array(1...12),
              let como=table.first(where:{$0.team == "Como"}),
              matches.allSatisfy({($0.home == "Como") != ($0.away == "Como") && (($0.homeScore == nil) == ($0.awayScore == nil)) && ($0.homeScore ?? 0)>=0 && ($0.awayScore ?? 0)>=0}),
              table.allSatisfy({$0.played == $0.won+$0.drawn+$0.lost}) else { return false }
        let played=league.filter{$0.score != nil}
        let gd=played.reduce(0){$0 + ($1.home == "Como" ? ($1.homeScore ?? 0)-($1.awayScore ?? 0) : ($1.awayScore ?? 0)-($1.homeScore ?? 0))}
        return played.count == como.played && played.filter{$0.result == "W"}.count == como.won && played.filter{$0.result == "D"}.count == como.drawn && played.filter{$0.result == "L"}.count == como.lost && gd == como.goalDifference
    }
}
@MainActor
final class WomenFootballStore:ObservableObject {
    static let fixturesURL=URL(string:"https://www.figc.it/it/serie-a-women/regular-season/calendario-e-risultati")!
    @Published private(set) var data:WomenFootballPayload?
    @Published private(set) var loading=false
    @Published private(set) var failed=false
    private let key="1907.women.football.v1"
    private let endpoint=URL(string:"https://raw.githubusercontent.com/TheRingCorrupts/1907-plus-distribution/main/data/women-football.json")!
    private var lastAttempt:Date?
    private let refreshCompletion = RefreshCompletion()
    init() {
        let bundled=Bundle.main.url(forResource:"women-football",withExtension:"json").flatMap{try? Data(contentsOf:$0)}
        data=[bundled,InternalBeta.enabled ? nil : UserDefaults.standard.data(forKey:key)].compactMap{$0}.compactMap{try? JSONDecoder().decode(WomenFootballPayload.self,from:$0)}.filter{$0.valid}.max{$0.revision < $1.revision}
    }
    func refresh(force:Bool=false) async {
        guard !InternalBeta.enabled else { return }
        if loading {
            if force && !Task.isCancelled { await refreshCompletion.wait() }
            return
        }
        guard !Task.isCancelled,force || (lastAttempt.map{Date().timeIntervalSince($0)>600} ?? true) else {return}
        refreshCompletion.begin()
        loading=true;lastAttempt=Date()
        defer{loading=false;refreshCompletion.finish()}
        do {
            let (bytes,response)=try await URLSession.shared.data(for:URLRequest(url:endpoint,cachePolicy:.reloadIgnoringLocalCacheData,timeoutInterval:8))
            guard let http=response as? HTTPURLResponse,(200..<300).contains(http.statusCode),http.url?.host == endpoint.host,bytes.count<300_000 else{throw URLError(.badServerResponse)}
            let next=try await Task.detached(priority:.utility) { try JSONDecoder().decode(WomenFootballPayload.self,from:bytes) }.value
            guard next.valid,next.revision >= (data?.revision ?? 0),!Task.isCancelled else{throw URLError(.cannotParseResponse)}
            if next.revision > (data?.revision ?? 0) || data == nil {data=next;UserDefaults.standard.set(bytes,forKey:key)}
            if failed {failed=false}
        }catch{if Task.isCancelled {lastAttempt=nil} else {failed=true}}
    }
}
struct WomenMatchesContent:View {
    @EnvironmentObject private var store:WomenFootballStore
    @AppStorage("language") private var lang=InterfaceLanguage.deviceDefault
    let mode:Int
    @State private var competition="All"
    var body:some View {
        if let data=store.data {
            if mode != 2 {Text(Words.get("Como 1907 Women · standings through ","Como 1907 Femminile · classifica al ",lang)+Words.date(data.tableAsOf,lang)).font(AppFont.font(.caption)).foregroundStyle(.secondary)}
            if store.failed { Text(Words.get("Showing last saved data.","Dati salvati.",lang)).font(AppFont.font(.caption)).foregroundStyle(.secondary) }
            if store.loading { ProgressView().controlSize(.small) }
            if mode == 2 {
                LeagueTableView(rows:data.table,women:true,season:data.season,asOf:data.tableAsOf)
                Link(Words.get("Official standings","Classifica ufficiale",lang),destination:data.standingsSource).font(AppFont.font(.subheadline))
            } else {
                Picker(Words.get("Competition","Competizione",lang),selection:$competition) {
                    Text(Words.get("All competitions","Tutte le competizioni",lang)).tag("All")
                    ForEach(Array(Set(data.matches.map{$0.competition})).sorted(),id:\.self){Text($0).tag($0)}
                }.pickerStyle(.menu)
                if mode==1 {ResultsLegend(lang:lang)}
                let items=data.matches.filter{ (mode == 1 ? $0.score != nil : $0.score == nil) && (competition == "All" || $0.competition == competition) }.sorted{mode == 1 ? $0.date > $1.date : $0.date < $1.date}
                SectionHeading(title:mode == 1 ? Words.get("Results","Risultati",lang) : Words.get("Fixtures","Calendario",lang))
                ForEach(items){match in MatchRow(match:match,editorialResult:mode==1);if mode != 1 {Divider()}}
                if items.isEmpty {Text(Words.get("No verified matches available","Nessuna partita verificata",lang)).foregroundStyle(.secondary)}
                if mode == 0 {Text(Words.get("Unconfirmed dates are the official matchweek dates; exact day and time may change.","Le date non confermate indicano la giornata di calendario; giorno e orario possono cambiare.",lang)).font(AppFont.font(.caption)).foregroundStyle(.secondary)}
                Link(Words.get("Official fixtures and results","Calendario e risultati ufficiali",lang),destination:WomenFootballStore.fixturesURL).font(AppFont.font(.subheadline))
            }
        }else{Text(Words.get("Women's football data unavailable","Dati femminili non disponibili",lang)).foregroundStyle(.secondary)}
    }
}
