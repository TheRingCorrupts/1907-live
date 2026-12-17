import Foundation
import SwiftUI

struct PitchDetail:Codable {
    struct Person:Codable {
        let name:String
        let number:String?
        let captain:Bool
        let rating:Double?
        let status:String?
        let pitchX:Double?
        let pitchY:Double?
        let minutes:Int?
        let goals:Int?
        let assists:Int?
    }
    struct Lineup:Codable {
        let confirmed:Bool
        let formation:String?
        let starters:[Person]
        let bench:[Person]
    }
    struct Event:Codable {
        let type:String
        let minute:Int
        let added:Int
        let side:String?
        let player:String?
        let incoming:String?
        let outgoing:String?
    }
    struct Stat:Codable {
        let key:String
        let title:String
        let home:String
        let away:String
        let group:String?
    }
    struct Payload:Decodable {
        let provider:String
        let matches:[PitchDetail]
    }
    let competition:String
    let home:String
    let away:String
    let kickoff:String
    let status:String
    let stale:Bool
    let incomplete:Bool?
    let updated:String?
    let homeLineup:Lineup?
    let awayLineup:Lineup?
    let events:[Event]
    let stats:[Stat]
    func preservingConfirmedLineups(from old:PitchDetail?)->PitchDetail {
        let home=old?.homeLineup?.confirmed == true && homeLineup?.confirmed != true ? old?.homeLineup:homeLineup
        let away=old?.awayLineup?.confirmed == true && awayLineup?.confirmed != true ? old?.awayLineup:awayLineup
        let retain=old?.status != "not_started" && status != "not_started"
        // A fresh empty timeline can be an official reversal; never restore goals
        // merely because the new timeline is empty. Retain only explicitly partial events.
        let mergedEvents=retain && (stale || incomplete == true) && events.isEmpty ? (old?.events ?? events):events
        let mergedStats=retain && stats.isEmpty ? (old?.stats ?? stats):stats
        let retained=mergedEvents.count>events.count || mergedStats.count>stats.count
        return PitchDetail(competition:competition,home:self.home,away:self.away,kickoff:kickoff,status:status,stale:stale,incomplete:status=="finished" && retained ? true:incomplete,updated:updated,homeLineup:home,awayLineup:away,events:mergedEvents,stats:mergedStats)
    }
    var isIncomplete:Bool {status=="finished" && (incomplete ?? stale)}
    var useful:Bool {homeLineup != nil || awayLineup != nil || !events.isEmpty || !stats.isEmpty}
    func matches(_ match:Match)->Bool {
        guard competition==match.competition,let target=match.kickoff,
              let stamp=ISO8601DateFormatter().date(from:kickoff) ?? PitchClient.Entry.fractional(kickoff),
              abs(stamp.timeIntervalSince(target))<120 else{return false}
        let known:Set<String>=[match.home,match.away]
        func label(_ name:String)->String {
            WorkerFootball.label(WorkerFootball.Team(id:0,name:name,shortName:nil,crest:nil),known:known)
        }
        return label(home)==match.home && label(away)==match.away
    }
}
struct PitchMatchCentre<Fallback:View>:View {
    let match:Match
    @ViewBuilder let fallback:Fallback
    private let previewDetail:PitchDetail?
    private let showsHeader:Bool
    private let providerEnabled:Bool
    private let broadcast:AnyView?
    private let editorialLineups:AnyView?
    init(match:Match,showsHeader:Bool=false,previewDetail:PitchDetail?=nil,providerEnabled:Bool=true,broadcast:AnyView?=nil,editorialLineups:AnyView?=nil,@ViewBuilder fallback:()->Fallback) {
        self.match=match
        self.showsHeader=showsHeader
        self.previewDetail=previewDetail
        self.providerEnabled=providerEnabled
        self.broadcast=broadcast
        self.editorialLineups=editorialLineups
        self.fallback=fallback()
        _detail=State(initialValue:previewDetail)
    }
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @Environment(\.scenePhase) private var phase
    @Environment(\.colorScheme) private var scheme
    @AppStorage("language") private var lang=InterfaceLanguage.deviceDefault
    @State private var detail:PitchDetail?
    @State private var loading=false
    @State private var saved=false
    @State private var refreshID=0
    @State private var lastChecked:Date?
    @State private var showAll=false
    @State private var tab="overview"
    @State private var teamSide="home"
    @State private var showBench=false
    @State private var showPitch=true
    @EnvironmentObject private var roster:ClubRosterStore
    @EnvironmentObject private var liveUpdates:LiveMatchUpdates
    @EnvironmentObject private var store:FootballStore
    @EnvironmentObject private var womenStore:WomenFootballStore
    @State private var selectedPlayer:Player?
    private let cacheKey="1907.pitch.details.v2"
    private struct Saved:Codable {let detail:PitchDetail;let checked:Date}
    private var cacheID:String {match.competition+"|"+match.home+"|"+match.away+"|"+(match.kickoff.map{String(Int($0.timeIntervalSince1970))} ?? match.date)}
    private var stats:[PitchDetail.Stat] {
        guard let detail else{return []}
        let sorted=detail.stats.enumerated().sorted { a,b in
            let x=PitchStatWords.priority(a.element.key),y=PitchStatWords.priority(b.element.key)
            return x == y ? a.offset < b.offset : x < y
        }.map { $0.element }
        return showAll ? sorted : Array(sorted.prefix(10))
    }
    private var tabs:[String] {
        ["overview","lineups","stats"] + (broadcast == nil ? []:["broadcast"])
    }
    private func tabTitle(_ value:String)->String {
        switch value {
        case "lineups":return Words.get("Lineups","Formazioni",lang)
        case "stats":return Words.get("Statistics","Statistiche",lang)
        case "broadcast":return Words.get("Where to watch","Dove vederla",lang)
        default:return Words.get("Overview","Riepilogo",lang)
        }
    }
    private var headerRefresh:(() -> Void)? {
        guard providerEnabled,previewDetail == nil else{return nil}
        return {
            refreshID += 1
            if match.pendingMatchday() || liveUpdates.observation(for:match)?.isPlaying == true {
                Task {await store.refreshLive(force:true)}
            }
        }
    }
    var body:some View {
        VStack(alignment:.leading,spacing:14) {
            if showsHeader {
                MatchCard(match:match,compact:true,onRefresh:headerRefresh,refreshing:loading)
            }
            if saved || (detail?.stale == true && detail?.isIncomplete != true) {
                Label(Words.get("Showing last saved data","Dati salvati",lang),systemImage:"clock").font(AppFont.font(.caption2)).foregroundStyle(.secondary)
            } else if detail?.isIncomplete == true {
                Label(Words.get("Some data unavailable","Alcuni dati non disponibili",lang),systemImage:"info.circle").font(AppFont.font(.caption2)).foregroundStyle(.secondary)
            }
            ScrollView(.horizontal,showsIndicators:false) {
                HStack(spacing:16) {
                    ForEach(tabs,id:\.self) { value in
                        Button {tab=value} label:{
                            Text(tabTitle(value)).font(.subheadline.weight(tab == value ? .bold:.medium))
                                .foregroundStyle(tab == value ? Heritage.controlText(scheme):Color.secondary)
                                .fixedSize().frame(minHeight:44)
                                .contentShape(Rectangle())
                        }.buttonStyle(.plain).accessibilityAddTraits(tab == value ? [.isSelected]:[])
                    }
                }
            }
            let active=tabs.contains(tab) ? tab : "overview"
            if active=="overview" {
                if let detail, !detail.events.isEmpty {eventSection(detail)}
                else if !loading && (detail == nil || detail?.useful == false || editorialLineups != nil), match.score != nil {fallback}
                if previewDetail == nil,match.score == nil,let kickoff=match.kickoff,kickoff>Date() { preMatchContext() }
                matchInformation()
                if previewDetail == nil && !InternalBeta.enabled {ClubArchiveMatchLinks(match:match)}
                if match.score == nil && match.competition == "UEFA Champions League" && previewDetail == nil {
                    Link(Words.get("Official match information","Informazioni ufficiali",lang),destination:URL(string:"https://www.uefa.com/uefachampionsleague/fixtures-results/")!).font(AppFont.font(.caption))
                }
            } else if active=="lineups" {
                if let detail,detail.homeLineup != nil || detail.awayLineup != nil {
                    lineupSection(detail)
                    if let editorialLineups, (MatchdayEdition.isComo(match.home) ? detail.homeLineup:detail.awayLineup) == nil {editorialLineups}
                } else if let editorialLineups {editorialLineups}
                else {unavailable(Words.get("Lineups unavailable","Formazioni non disponibili",lang))}
                if previewDetail == nil,match.score == nil,let kickoff=match.kickoff,kickoff>Date() {currentCoach()}
            } else if active=="stats" {
                if !stats.isEmpty {statSection()}
                else {unavailable(Words.get("Statistics unavailable","Statistiche non disponibili",lang))}
            } else if let broadcast {broadcast}
            if loading {
                HStack(spacing:8) {ProgressView().controlSize(.small);Text(Words.get("Updating football data…","Aggiornamento dati calcio…",lang)).font(AppFont.font(.caption)).foregroundStyle(.secondary)}
            }
            if detail?.useful == true {
                HStack(spacing:6) {
                    Text(previewDetail == nil ? "PitchAPI":"SIMULATED")
                    if let lastChecked {Text("· "+lastChecked.formatted(.dateTime.day().month(.abbreviated).hour().minute().locale(InterfaceLanguage.locale(lang))))}
                }.font(AppFont.font(.caption2)).foregroundStyle(.secondary)
            }
        }
        .sensoryFeedback(.selection,trigger:tab)
        .sensoryFeedback(.selection,trigger:teamSide)
        .sensoryFeedback(.selection,trigger:showPitch)
        .animation(reduceMotion ? nil : .easeInOut(duration:0.16),value:tab)
        .onAppear {teamSide=MatchdayEdition.isComo(match.away) ? "away":"home"}
        .task {if previewDetail == nil && providerEnabled {await roster.refresh()}}
        .onChange(of:tabs,initial:true) { _,next in if !next.contains(tab) {tab=next.first ?? "overview"} }
        .sheet(item:$selectedPlayer) { player in PlayerQuickView(player:player).presentationDetents([.large]).presentationDragIndicator(.visible) }
        .task(id:match.id+"|"+String(refreshID)+"|"+String(describing:phase)) {
            guard previewDetail == nil,phase == .active,providerEnabled else{return}
            if detail == nil,let cached=cache()[cacheID],cached.detail.matches(match) {
                detail=cached.detail;lastChecked=cached.checked
                liveUpdates.acceptScorers(cached.detail,for:match)
                let recent=Date().timeIntervalSince(cached.checked)<21600 && cached.detail.status=="finished" && !cached.detail.stale && !cached.detail.isIncomplete
                let hasCoordinates=[cached.detail.homeLineup,cached.detail.awayLineup].compactMap{$0}.contains{$0.starters.allSatisfy{$0.pitchX != nil && $0.pitchY != nil}}
                saved = !recent
                if refreshID==0,recent,hasCoordinates {return}
            }
            var finishedAttempts=0
            var firstFinishedAttempt:Date?
            while !Task.isCancelled {
                await refresh()
                guard !Task.isCancelled else{return}
                if let detail,detail.status=="finished" {
                    if !detail.stale && !detail.isIncomplete {return}
                    finishedAttempts += 1
                    if firstFinishedAttempt == nil {firstFinishedAttempt=Date()}
                    if finishedAttempts >= 20 || Date().timeIntervalSince(firstFinishedAttempt ?? Date()) >= 600 {return}
                }
                guard let kickoff=match.kickoff else{return}
                let delta=Date().timeIntervalSince(kickoff)
                if delta>4*3600 || delta < -48*3600 {return}
                let interval:Double=delta >= -60*60 ? 30 : delta >= -2*3600 ? 120 : 900
                do {try await Task.sleep(for:.seconds(interval))} catch {return}
            }
        }
    }
    private func unavailable(_ title:String)->some View {
        Text(title).font(.subheadline).foregroundStyle(.secondary).padding(.vertical,12)
            .frame(maxWidth:.infinity,alignment:.leading)
    }
    @ViewBuilder private func preMatchContext()->some View {
        let women=match.competition.contains("Women")
        let rows:[LeagueRow]=women ? (womenStore.data?.table ?? []):(match.competition=="UEFA Champions League" ? (store.data?.championsTable ?? []):(match.competition=="Serie A" ? (store.data?.leagueTable ?? []):[]))
        let fixtures=(women ? (womenStore.data?.matches ?? []):(store.data?.matches ?? [])).map{liveUpdates.resolved($0)}
        let cutoff=min(match.kickoff ?? Date(),Date())
        let finished=fixtures.filter { $0.score != nil && ($0.kickoff ?? .distantFuture)<cutoff }
            .sorted{($0.date,$0.time,$0.id)>($1.date,$1.time,$1.id)}
        let como=MatchdayEdition.isComo(match.home) ? match.home:match.away
        let recent=Array(finished.filter { MatchdayEdition.isComo($0.home) || MatchdayEdition.isComo($0.away) }.prefix(5))
        // The feed contains Como fixtures, not a complete opponent schedule.
        // Do not infer the opponent's form from Como's head-to-head history.
        if !recent.isEmpty {
            SectionHeading(title:Words.get("Recent form","Forma recente",lang)+" · "+Words.team(como,lang))
            Text(Words.get("Como score first","Risultato del Como per primo",lang)).font(.caption2).foregroundStyle(.secondary)
            VStack(spacing:7) {
                ForEach(recent) { fixture in
                    let home=MatchdayEdition.isComo(fixture.home)
                    let palette=DashboardPalette.outcome(fixture.result,scheme)
                    HStack(spacing:8) {
                        VStack(alignment:.leading,spacing:2) {
                            Text(Words.team(home ? fixture.away:fixture.home,lang)).font(.subheadline.weight(.semibold))
                            Text(Words.date(fixture.localDay(),lang)+" · "+(home ? Words.get("Home team","Casa",lang):Words.get("Away team","Trasferta",lang))).font(.caption2).foregroundStyle(.secondary)
                        }
                        Spacer(minLength:4)
                        // Scores here are explicitly from Como's perspective (Como first).
                        if let h=fixture.homeScore,let a=fixture.awayScore {
                            Text(home ? "\(h) – \(a)":"\(a) – \(h)").font(AppFont.number(.subheadline,weight:.bold))
                        }
                        Text(ResultTone.label(fixture.result,lang)).font(.caption.weight(.semibold)).foregroundStyle(palette.accent)
                            .frame(minWidth:55,alignment:.trailing)
                    }.padding(.horizontal,10).padding(.vertical,8)
                        .background(palette.surface,in:RoundedRectangle(cornerRadius:7))
                }
            }
        }
        let sides=[match.home,match.away].compactMap { team in rows.first(where: { $0.team.caseInsensitiveCompare(team) == .orderedSame || (MatchdayEdition.isComo($0.team) && MatchdayEdition.isComo(team)) }) }
        if sides.count==2 {
            SectionHeading(title:Words.get("League position","Posizione",lang))
            HStack(alignment:.top,spacing:14) {
                ForEach(sides) { row in
                    let zone=match.competition=="UEFA Champions League" ? FootballZone.european(row.position):FootballZone.domestic(row.position,women:women)
                    VStack(alignment:.leading,spacing:5) {
                        Text(Words.team(row.team,lang)).font(.subheadline.weight(.bold)).foregroundStyle(Heritage.teamText(row.team,scheme))
                        Text(InterfaceLanguage.rankLabel(row.position,language:lang)).font(.title2.weight(.heavy)).foregroundStyle(zone?.color(scheme) ?? .primary)
                        Text(String(row.points)+" "+Words.get("pts","pt",lang)).font(.subheadline.weight(.semibold)).monospacedDigit()
                        if let zone {Text(zone.label(lang)).font(.caption2).foregroundStyle(zone.color(scheme))}
                    }.frame(maxWidth:.infinity,alignment:.leading)
                }
            }.padding(.vertical,6)
        }
        let opponent=MatchdayEdition.isComo(match.home) ? match.away:match.home
        let meetings=finished.filter { fixture in
            (MatchdayEdition.isComo(fixture.home) && fixture.away.caseInsensitiveCompare(opponent) == .orderedSame) ||
            (MatchdayEdition.isComo(fixture.away) && fixture.home.caseInsensitiveCompare(opponent) == .orderedSame)
        }.prefix(3)
        if !meetings.isEmpty {
            SectionHeading(title:Words.get("Recent meetings","Ultimi precedenti",lang))
            ForEach(Array(meetings)) { fixture in
                HStack {
                    Text(Words.date(fixture.localDay(),lang)).font(.caption).foregroundStyle(.secondary)
                    Spacer(minLength:4)
                    Text(Words.team(fixture.home,lang)).font(.caption.weight(.semibold))
                    Text(fixture.score ?? "—").font(AppFont.number(.subheadline))
                    Text(Words.team(fixture.away,lang)).font(.caption.weight(.semibold))
                }
            }
        }
    }
    @ViewBuilder private func currentCoach()->some View {
        let women=match.competition.contains("Women")
        if let coach=roster.data?.coaches?[women ? "women":"men"],coach.valid {
            SectionHeading(title:Words.get("Current club coach","Allenatore attuale del club",lang))
            Text(coach.name).font(.subheadline.weight(.semibold))
            Text(Words.date(String(coach.verifiedAt.prefix(10)),lang)).font(.caption).foregroundStyle(.secondary)
        }
    }
    private func matchInformation()->some View {
        VStack(alignment:.leading,spacing:12) {
            SectionHeading(title:Words.get("Match information","Informazioni partita",lang))
            if !match.venue.isEmpty {
                HStack {Text(Words.get("Venue","Stadio",lang)).foregroundStyle(.secondary);Spacer();Text(match.venue).fontWeight(.semibold)}
            }
            HStack {Text(Words.get("Competition","Competizione",lang)).foregroundStyle(.secondary);Spacer();Text(Words.competition(match.competition,lang)).fontWeight(.semibold)}
            if let round=match.matchday {
                HStack {Text(Words.get("MD","G",lang)).foregroundStyle(.secondary);Spacer();Text(String(round)).monospacedDigit()}
            }
        }.font(.subheadline).padding(.vertical,10)
    }
    private func cache()->[String:Saved] {
        guard let data=UserDefaults.standard.data(forKey:cacheKey) else{return [:]}
        return (try? JSONDecoder().decode([String:Saved].self,from:data)) ?? [:]
    }
    @MainActor private func refresh() async {
        guard let kickoff=match.kickoff else{return}
        let date=String(ISO8601DateFormatter().string(from:kickoff).prefix(10))
        loading=true
        defer {loading=false}
        do {
            let payload=try await WorkerFootball.fetch("pitch/details/"+date,as:PitchDetail.Payload.self)
            guard !Task.isCancelled else{return}
            guard payload.provider=="PitchAPI",let next=payload.matches.first(where:{$0.matches(match)}),next.useful else {saved=detail != nil;return}
            if let old=detail,old.status=="finished" && next.status != "finished" {saved=true;return}
            // A partial response must not erase a richer completed match.
            if let old=detail,old.status=="finished",next.status=="finished",
               (next.homeLineup == nil && old.homeLineup != nil || next.awayLineup == nil && old.awayLineup != nil ||
                next.stats.isEmpty && !old.stats.isEmpty || next.events.isEmpty && !old.events.isEmpty) {saved=true;return}
            // Preserve official XIs without blocking newer events or statistics.
            let merged=next.preservingConfirmedLineups(from:detail)
            let retained=merged.events.count>next.events.count || merged.stats.count>next.stats.count
            detail=merged;lastChecked=Date();saved=retained
            liveUpdates.acceptScorers(merged,for:match)
            if next.status=="finished" && (!next.stale || next.isIncomplete) {
                var entries=cache()
                entries[cacheID]=Saved(detail:merged,checked:Date())
                let newest=entries.sorted{$0.value.checked>$1.value.checked}.prefix(40)
                let bounded=Dictionary(uniqueKeysWithValues:newest.map{($0.key,$0.value)})
                if let bytes=try? JSONEncoder().encode(bounded),bytes.count<1_500_000 {UserDefaults.standard.set(bytes,forKey:cacheKey)}
            }
        } catch {if !Task.isCancelled {saved=detail != nil}}
    }
    private func eventLabel(_ event:PitchDetail.Event)->String {
        switch event.type {
        case "goal":return Words.get("Goal","Gol",lang)
        case "own_goal":return Words.get("Own goal","Autogol",lang)
        case "penalty":return Words.get("Penalty","Rigore",lang)
        case "yellow_card":return Words.get("Yellow card","Ammonizione",lang)
        case "red_card":return Words.get("Red card","Espulsione",lang)
        case "second_yellow":return Words.get("Second yellow card","Seconda ammonizione",lang)
        default:return Words.get("Substitutions","Sostituzioni",lang)
        }
    }
    private func eventIcon(_ type:String)->String {
        switch type {
        case "yellow_card","red_card","second_yellow":return "rectangle.portrait.fill"
        case "substitution":return "arrow.left.arrow.right"
        default:return "soccerball"
        }
    }
    private func eventSection(_ detail:PitchDetail)->some View {
        VStack(alignment:.leading,spacing:8) {
            SectionHeading(title:Words.get("Match timeline","Cronologia partita",lang))
            Group {
                VStack(spacing:10) {
                    ForEach(Array(detail.events.enumerated()),id:\.offset) { index,event in
                        if index>0 {Divider()}
                        HStack(alignment:.top,spacing:9) {
                            Text(String(event.minute)+(event.added>0 ? "+"+String(event.added):"")+"′").font(AppFont.font(.caption,weight:.semibold)).monospacedDigit().frame(width:43,alignment:.leading)
                            Image(systemName:eventIcon(event.type)).foregroundStyle(event.type=="yellow_card" ? Color(red:0.80,green:0.60,blue:0.08) : ["red_card","second_yellow"].contains(event.type) ? Color.red : Color.secondary)
                            VStack(alignment:.leading,spacing:3) {
                                Text(eventLabel(event)).font(AppFont.font(.caption)).foregroundStyle(.secondary)
                                if event.type=="substitution" {
                                    if let incoming=event.incoming {HStack(spacing:5){Image(systemName:"arrow.up.circle.fill").foregroundStyle(Color.green);Text(incoming).foregroundStyle(.primary)}.font(AppFont.font(.subheadline)).accessibilityLabel(Words.get("IN","ENTRA",lang)+" "+incoming)}
                                    if let outgoing=event.outgoing ?? event.player {HStack(spacing:5){Image(systemName:"arrow.down.circle.fill").foregroundStyle(Color.red);Text(outgoing).foregroundStyle(.primary)}.font(AppFont.font(.subheadline)).accessibilityLabel(Words.get("OUT","ESCE",lang)+" "+outgoing)}
                                } else if let player=event.player {Text(player).font(AppFont.font(.subheadline,weight:.semibold))}
                            }
                            Spacer(minLength:4)
                            if let side=event.side, ["home","away"].contains(side) {
                                let team = side == "home" ? match.home : match.away
                                Text(Words.team(team,lang)).font(AppFont.font(.caption2,weight:.medium)).foregroundStyle(Heritage.teamText(team,scheme)).multilineTextAlignment(.trailing).frame(maxWidth:100,alignment:.trailing)
                            }
                        }
                    }
                }
            }
        }
    }
    private func lineupSection(_ detail:PitchDetail)->some View {
        VStack(alignment:.leading,spacing:8) {
            if detail.homeLineup != nil && detail.awayLineup != nil {
                HeritageSegments(selection:Binding(get:{teamSide=="home" ? 0:1},set:{teamSide=$0==0 ? "home":"away"}),options:[Words.team(match.home,lang),Words.team(match.away,lang)],label:Words.get("Lineups","Formazioni",lang))
                .onChange(of:teamSide) { _,_ in showBench=false }
            }
            if teamSide=="home",let home=detail.homeLineup {teamLineup(home,team:match.home)}
            else if let away=detail.awayLineup {teamLineup(away,team:match.away)}
            else if let home=detail.homeLineup {teamLineup(home,team:match.home)}
        }
    }
    private func teamLineup(_ lineup:PitchDetail.Lineup,team:String)->some View {
        Group {
            VStack(alignment:.leading,spacing:6) {
                HStack {
                    Text(Words.team(team,lang)).font(AppFont.font(.headline)).foregroundStyle(Heritage.teamText(team,scheme))
                    Spacer()
                    if let formation=lineup.formation {Text(formation).font(AppFont.font(.subheadline,weight:.semibold)).monospacedDigit()}
                }
                Text(lineup.confirmed ? Words.get("Confirmed lineup","Formazione ufficiale",lang):Words.get("Predicted lineup","Formazione prevista",lang)).font(AppFont.font(.caption)).foregroundStyle(.secondary)
                if let points=formationPoints(lineup) {
                    HeritageSegments(selection:Binding(get:{showPitch ? 0:1},set:{showPitch=$0==0}),options:[Words.get("Pitch","Campo",lang),Words.get("List","Elenco",lang)],label:Words.get("Lineups","Formazioni",lang))
                    if showPitch {formationView(lineup,points:points,team:team)}
                    else {ForEach(Array(lineup.starters.enumerated()),id:\.offset) {_,player in person(player,showRating:lineup.confirmed && detail?.status != "not_started",team:team)}}
                } else {
                    ForEach(Array(lineup.starters.enumerated()),id:\.offset) {_,player in person(player,showRating:lineup.confirmed && detail?.status != "not_started",team:team)}
                }
                if !lineup.bench.isEmpty {
                    Divider()
                    DisclosureGroup(isExpanded:$showBench) {
                        ForEach(Array(lineup.bench.enumerated()),id:\.offset) {_,player in person(player,showRating:lineup.confirmed && detail?.status != "not_started",team:team)}
                    } label: {Text(Words.get("Bench","Panchina",lang)).font(AppFont.font(.caption,weight:.semibold))}
                }
            }
        }
    }
    private func localPlayer(_ player:PitchDetail.Person,team:String)->Player? {
        guard previewDetail == nil,team=="Como" else{return nil}
        let players=(roster.data?.men ?? [])+(store.data?.players ?? [])
        let target=player.name.folding(options:[.diacriticInsensitive,.caseInsensitive],locale:nil).split(separator:" ").map(String.init)
        return players.first { candidate in
            guard String(candidate.number)==player.number else{return false}
            let words=candidate.name.folding(options:[.diacriticInsensitive,.caseInsensitive],locale:nil).split(separator:" ").map(String.init)
            return words==target || (target.count==1 && words.contains(target[0])) || (words.count==1 && target.contains(words[0])) || (words.last != nil && words.last==target.last)
        }
    }
    private func person(_ player:PitchDetail.Person,showRating:Bool,team:String)->some View {
        let local=localPlayer(player,team:team)
        return HStack(spacing:8) {
            Text(player.number ?? "—").font(AppFont.font(.caption)).monospacedDigit().foregroundStyle(.secondary).frame(width:24,alignment:.leading)
            VStack(alignment:.leading,spacing:2) {
                Text(player.name).font(AppFont.font(.subheadline)).foregroundStyle(Heritage.teamText(team,scheme))
                if showRating,let minutes=player.minutes {Text(String(minutes)+"′").font(AppFont.font(.caption2)).foregroundStyle(.secondary)}
            }
            if player.captain {Text("C").font(AppFont.font(.caption2,weight:.bold)).foregroundStyle(.secondary)}
            Spacer(minLength:2)
            if showRating,let goals=player.goals,goals>0 {Image(systemName:"soccerball").font(.caption);if goals>1 {Text(String(goals)).font(.caption2)}}
            if showRating && (player.status=="subbed_off" || player.status=="sent_off") {Image(systemName:"arrow.down.circle").foregroundStyle(.secondary)}
            if showRating,let rating=player.rating,(0...10).contains(rating) {Text(rating.formatted(.number.precision(.fractionLength(1)).locale(InterfaceLanguage.locale(lang)))).font(AppFont.font(.caption,weight:.semibold)).monospacedDigit().foregroundStyle(Heritage.controlText(scheme))}
            if let local {Button {selectedPlayer=local} label:{Image(systemName:"chevron.right").font(.caption).frame(width:24,height:32)}.buttonStyle(.plain).accessibilityLabel(local.name)}
        }.foregroundStyle(.primary).frame(maxWidth:.infinity,alignment:.leading).padding(.vertical,2)
    }
    private func formationPoints(_ lineup:PitchDetail.Lineup)->[CGPoint]? {
        let raw=lineup.starters.compactMap { p -> CGPoint? in
            guard let x=p.pitchX,let y=p.pitchY,(0...1).contains(x),(0...1).contains(y) else{return nil}
            return CGPoint(x:x,y:y)
        }
        guard raw.count==11,let keeper=raw.first else{return nil}
        let xDepth=abs(keeper.x-0.5)>abs(keeper.y-0.5)
        let depth=xDepth ? keeper.x:keeper.y
        guard abs(depth-0.5)>0.2 else{return nil}
        let points=raw.map { p -> CGPoint in
            let across=xDepth ? p.y:p.x
            let d=xDepth ? p.x:p.y
            return CGPoint(x:across,y:depth<0.5 ? 1-d:d)
        }
        guard points.dropFirst().contains(where:{abs($0.y-points[0].y)>0.35}),
              Set(points.map {String(format:"%.2f:%.2f",Double($0.x),Double($0.y))}).count==11 else{return nil}
        return points
    }
    private func formationView(_ lineup:PitchDetail.Lineup,points:[CGPoint],team:String)->some View {
        GeometryReader { g in
            ZStack {
                RoundedRectangle(cornerRadius:12).fill(Heritage.rgb(scheme == .dark ? 0x192E27:0xE1ECE5))
                RoundedRectangle(cornerRadius:2).stroke(Heritage.positive(scheme).opacity(0.35),lineWidth:1).padding(10)
                Rectangle().fill(Heritage.positive(scheme).opacity(0.35)).frame(height:1).padding(.horizontal,10)
                Circle().stroke(Heritage.positive(scheme).opacity(0.35),lineWidth:1).frame(width:64,height:64)
                ForEach([0,1],id:\.self) { end in
                    Rectangle().stroke(Heritage.positive(scheme).opacity(0.35),lineWidth:1).frame(width:g.size.width*0.52,height:46).position(x:g.size.width/2,y:end==0 ? 33:g.size.height-33)
                    Rectangle().stroke(Heritage.positive(scheme).opacity(0.35),lineWidth:1).frame(width:g.size.width*0.24,height:18).position(x:g.size.width/2,y:end==0 ? 19:g.size.height-19)
                }
                ForEach(Array(lineup.starters.enumerated()),id:\.offset) { i,p in
                    let marker=VStack(spacing:2) {
                        Text(p.number ?? "—").font(AppFont.font(.caption,weight:.bold)).monospacedDigit().foregroundStyle(.white).frame(width:26,height:26).background(MatchdayEdition.isComo(team) ? MatchdayEdition.actionFill:Heritage.rgb(0x586579),in:Circle())
                        Text(p.name.split(separator:" ").last.map(String.init) ?? p.name).font(AppFont.font(.caption2,weight:.semibold)).lineLimit(1).minimumScaleFactor(0.7)
                        if lineup.confirmed,detail?.status != "not_started",let rating=p.rating,(0...10).contains(rating) {Text(rating.formatted(.number.precision(.fractionLength(1)).locale(InterfaceLanguage.locale(lang)))).font(.caption2.monospacedDigit()).padding(.horizontal,4).background(Heritage.controlSurface(scheme),in:Capsule())}
                    }.foregroundStyle(.primary).frame(width:62)
                    Group {
                        if let local=localPlayer(p,team:team) {
                            Button {selectedPlayer=local} label:{marker}.buttonStyle(.plain)
                        } else {marker}
                    }.position(x:32+points[i].x*(g.size.width-64),y:36+points[i].y*(g.size.height-72))
                    .accessibilityLabel(p.name)
                }
            }
        }.frame(height:420)
    }
    private func statSection()->some View {
        VStack(alignment:.leading,spacing:8) {
            SectionHeading(title:Words.get("Match statistics","Statistiche partita",lang))
            Group {
                VStack(spacing:12) {
                    HStack {Text(Words.team(match.home,lang)).font(AppFont.font(.caption)).foregroundStyle(Heritage.teamText(match.home,scheme));Spacer();Text(Words.team(match.away,lang)).font(AppFont.font(.caption)).foregroundStyle(Heritage.teamText(match.away,scheme))}
                    ForEach(stats,id:\.key) {stat in
                        VStack(spacing:5) {
                            HStack {
                                Text(PitchStatWords.value(stat.home,key:stat.key,language:lang)).font(AppFont.font(.subheadline,weight:.semibold)).monospacedDigit()
                                Spacer()
                                Text(statTitle(stat)).font(AppFont.font(.caption)).foregroundStyle(.secondary).multilineTextAlignment(.center)
                                Spacer()
                                Text(PitchStatWords.value(stat.away,key:stat.key,language:lang)).font(AppFont.font(.subheadline,weight:.semibold)).monospacedDigit()
                            }
                            if let home=number(stat.home),let away=number(stat.away),home+away>0 {
                                GeometryReader {g in
                                    HStack(spacing:2) {
                                        Capsule().fill(MatchdayEdition.isComo(match.home) ? Heritage.controlText(scheme):Color.secondary.opacity(0.45)).frame(width:max(0,(g.size.width-2)*CGFloat(home/(home+away))))
                                        Capsule().fill(MatchdayEdition.isComo(match.away) ? Heritage.controlText(scheme):Color.secondary.opacity(0.45))
                                    }
                                }.frame(height:4)
                            }
                        }
                    }
                    if let detail,detail.stats.count>10 {
                        Button(showAll ? Words.get("Show less","Mostra meno",lang):Words.get("All statistics","Tutte le statistiche",lang)){showAll.toggle()}.font(AppFont.font(.caption,weight:.semibold))
                    }
                }
            }
        }
    }
    private func number(_ value:String)->Double? {
        let clean=String(value.split(separator:" ").first ?? "").replacingOccurrences(of:"%",with:"").trimmingCharacters(in:.whitespaces)
        guard let n=Double(clean),n.isFinite,n>=0 else{return nil}
        return n
    }
    private func statTitle(_ stat:PitchDetail.Stat)->String {
        PitchStatWords.title(key:stat.key,fallback:stat.title,language:lang)
    }
}
