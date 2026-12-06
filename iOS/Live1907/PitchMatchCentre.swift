import Foundation
import SwiftUI

struct PitchDetail:Codable {
    struct Person:Codable {
        let name:String
        let number:String?
        let captain:Bool
        let rating:Double?
        let status:String?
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
    let updated:String?
    let homeLineup:Lineup?
    let awayLineup:Lineup?
    let events:[Event]
    let stats:[Stat]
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
    @Environment(\.scenePhase) private var phase
    @Environment(\.colorScheme) private var scheme
    @AppStorage("language") private var lang="en"
    @State private var detail:PitchDetail?
    @State private var loading=false
    @State private var saved=false
    @State private var refreshID=0
    @State private var lastChecked:Date?
    @State private var showAll=false
    private let cacheKey="1907.pitch.details.v1"
    private struct Saved:Codable {let detail:PitchDetail;let checked:Date}
    private var cacheID:String {match.competition+"|"+match.home+"|"+match.away+"|"+(match.kickoff.map{String(Int($0.timeIntervalSince1970))} ?? match.date)}
    private var stats:[PitchDetail.Stat] {guard let detail else{return []};return showAll ? detail.stats : Array(detail.stats.prefix(10))}
    var body:some View {
        VStack(alignment:.leading,spacing:14) {
            HStack {
                Text(Words.get("Match centre","Centro partita",lang)).font(AppFont.font(.headline))
                Spacer()
                if loading {ProgressView().controlSize(.small)}
                Button {refreshID += 1} label:{Image(systemName:"arrow.clockwise").frame(width:36,height:36)}
                    .buttonStyle(.plain).foregroundStyle(Heritage.controlText(scheme)).disabled(loading)
                    .accessibilityLabel(Words.get("Refresh data","Aggiorna dati",lang))
            }
            if let detail,detail.useful {
                if saved || detail.stale {Text(Words.get("Showing last saved data","Dati salvati",lang)).font(AppFont.font(.caption)).foregroundStyle(.secondary)}
                if !detail.events.isEmpty {eventSection(detail)}
                if detail.homeLineup != nil || detail.awayLineup != nil {lineupSection(detail)}
                if !detail.stats.isEmpty {statSection()}
                Text("PitchAPI").font(AppFont.font(.caption2)).foregroundStyle(.secondary)
                if let lastChecked {Text(Words.get("Last checked: ","Ultimo controllo: ",lang)+lastChecked.formatted(date:.abbreviated,time:.shortened)).font(AppFont.font(.caption2)).foregroundStyle(.secondary)}
            } else {
                fallback
            }
        }
        .task(id:match.id+"|"+String(refreshID)+"|"+String(describing:phase)) {
            guard phase == .active else{return}
            if detail == nil,let cached=cache()[cacheID],cached.detail.matches(match) {
                detail=cached.detail;lastChecked=cached.checked;saved=true
                if refreshID==0,Date().timeIntervalSince(cached.checked)<21600 {return}
            }
            while !Task.isCancelled {
                await refresh()
                guard !Task.isCancelled else{return}
                if detail?.status=="finished" && detail?.stale==false {return}
                guard let kickoff=match.kickoff else{return}
                let delta=Date().timeIntervalSince(kickoff)
                if delta>4*3600 || delta < -48*3600 {return}
                let interval:Double=delta >= -15*60 ? 30 : delta >= -2*3600 ? 120 : 900
                do {try await Task.sleep(for:.seconds(interval))} catch {return}
            }
        }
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
            detail=next;lastChecked=Date();saved=false
            if next.status=="finished" && !next.stale {
                var entries=cache()
                entries[cacheID]=Saved(detail:next,checked:Date())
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
        case "red_card","second_yellow":return Words.get("Red card","Espulsione",lang)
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
            Surface {
                VStack(spacing:10) {
                    ForEach(Array(detail.events.enumerated()),id:\.offset) { _,event in
                        HStack(alignment:.top,spacing:9) {
                            Text(String(event.minute)+(event.added>0 ? "+"+String(event.added):"")+"′").font(AppFont.font(.caption,weight:.semibold)).monospacedDigit().frame(width:43,alignment:.leading)
                            Image(systemName:eventIcon(event.type)).foregroundStyle(event.type=="yellow_card" ? Color.orange : ["red_card","second_yellow"].contains(event.type) ? Color.red : Color.secondary)
                            VStack(alignment:.leading,spacing:3) {
                                Text(eventLabel(event)).font(AppFont.font(.caption)).foregroundStyle(.secondary)
                                if event.type=="substitution" {
                                    if let incoming=event.incoming {Text(Words.get("IN","ENTRA",lang)+" · "+incoming).font(AppFont.font(.subheadline))}
                                    if let outgoing=event.outgoing ?? event.player {Text(Words.get("OUT","ESCE",lang)+" · "+outgoing).font(AppFont.font(.subheadline))}
                                } else if let player=event.player {Text(player).font(AppFont.font(.subheadline,weight:.semibold))}
                            }
                            Spacer(minLength:4)
                            if let side=event.side {Crest(team:side=="home" ? match.home:match.away,size:24)}
                        }
                    }
                }
            }
        }
    }
    private func lineupSection(_ detail:PitchDetail)->some View {
        VStack(alignment:.leading,spacing:8) {
            SectionHeading(title:Words.get("Lineups","Formazioni",lang))
            if let home=detail.homeLineup {teamLineup(home,team:match.home)}
            if let away=detail.awayLineup {teamLineup(away,team:match.away)}
        }
    }
    private func teamLineup(_ lineup:PitchDetail.Lineup,team:String)->some View {
        Surface {
            VStack(alignment:.leading,spacing:10) {
                HStack {
                    Crest(team:team,size:30)
                    Text(Words.team(team,lang)).font(AppFont.font(.headline))
                    Spacer()
                    if let formation=lineup.formation {Text(formation).font(AppFont.font(.subheadline,weight:.semibold)).monospacedDigit()}
                }
                Text(lineup.confirmed ? Words.get("Confirmed lineup","Formazione ufficiale",lang):Words.get("Predicted lineup","Formazione prevista",lang)).font(AppFont.font(.caption)).foregroundStyle(.secondary)
                Text(Words.get("Starting XI","Titolari",lang)).font(AppFont.font(.caption,weight:.semibold))
                ForEach(Array(lineup.starters.enumerated()),id:\.offset) {_,player in person(player,showRating:lineup.confirmed)}
                if !lineup.bench.isEmpty {
                    Divider()
                    Text(Words.get("Bench","Panchina",lang)).font(AppFont.font(.caption,weight:.semibold))
                    ForEach(Array(lineup.bench.enumerated()),id:\.offset) {_,player in person(player,showRating:lineup.confirmed)}
                }
            }
        }
    }
    private func person(_ player:PitchDetail.Person,showRating:Bool)->some View {
        HStack(spacing:8) {
            Text(player.number ?? "—").font(AppFont.font(.caption)).monospacedDigit().foregroundStyle(.secondary).frame(width:28,alignment:.leading)
            Text(player.name).font(AppFont.font(.subheadline))
            if player.captain {Text("C").font(AppFont.font(.caption2,weight:.bold)).foregroundStyle(.secondary)}
            Spacer()
            if player.status=="subbed_off" || player.status=="sent_off" {Image(systemName:"arrow.down.circle").foregroundStyle(.secondary)}
            if showRating,let rating=player.rating,(0...10).contains(rating) {Text(rating,format:.number.precision(.fractionLength(1))).font(AppFont.font(.caption,weight:.semibold)).monospacedDigit().foregroundStyle(Heritage.controlText(scheme))}
        }
    }
    private func statSection()->some View {
        VStack(alignment:.leading,spacing:8) {
            SectionHeading(title:Words.get("Match statistics","Statistiche partita",lang))
            Surface {
                VStack(spacing:12) {
                    HStack {Crest(team:match.home,size:26);Text(Words.team(match.home,lang)).font(AppFont.font(.caption));Spacer();Text(Words.team(match.away,lang)).font(AppFont.font(.caption));Crest(team:match.away,size:26)}
                    ForEach(stats,id:\.key) {stat in
                        VStack(spacing:5) {
                            HStack {
                                Text(stat.home).font(AppFont.font(.subheadline,weight:.semibold)).monospacedDigit()
                                Spacer()
                                Text(statTitle(stat)).font(AppFont.font(.caption)).foregroundStyle(.secondary).multilineTextAlignment(.center)
                                Spacer()
                                Text(stat.away).font(AppFont.font(.subheadline,weight:.semibold)).monospacedDigit()
                            }
                            if let home=number(stat.home),let away=number(stat.away),home+away>0 {
                                GeometryReader {g in
                                    HStack(spacing:2) {
                                        Capsule().fill(Heritage.controlText(scheme)).frame(width:max(0,(g.size.width-2)*CGFloat(home/(home+away))))
                                        Capsule().fill(Color.secondary.opacity(0.45))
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
        let clean=value.replacingOccurrences(of:"%",with:"").trimmingCharacters(in:.whitespaces)
        guard let n=Double(clean),n.isFinite,n>=0 else{return nil}
        return n
    }
    private func statTitle(_ stat:PitchDetail.Stat)->String {
        switch stat.title.lowercased() {
        case "possession","ball possession":return Words.get("Possession","Possesso",lang)
        case "total shots","shots":return Words.get("Total shots","Tiri totali",lang)
        case "shots on target":return Words.get("Shots on target","Tiri in porta",lang)
        case "corners","corner kicks":return Words.get("Corners","Calci d’angolo",lang)
        case "expected goals","expected goals (xg)","xg":return Words.get("Expected goals","Gol attesi",lang)
        case "fouls":return Words.get("Fouls","Falli",lang)
        default:return stat.title
        }
    }
}
