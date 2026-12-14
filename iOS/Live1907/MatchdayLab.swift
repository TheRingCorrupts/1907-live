#if DEBUG || INTERNAL_BETA
import SwiftUI

// Offline developer-only harness. Never writes to LiveMatchUpdates, provider
// caches, UserDefaults or the football store. The normal cards/centre render
// the supplied synthetic snapshots so layout and state changes can be tested.
struct MatchdayLab:View {
    private enum Stage:String,CaseIterable,Identifiable {
        case lineup="Confirmed lineups"
        case kickoff="Kickoff / waiting"
        case firstHalf="First half"
        case goal="Goal"
        case halfTime="Halftime"
        case secondHalf="Second half"
        case stale="Stale feed"
        case final="Full time"
        var id:String {rawValue}
        var elapsed:TimeInterval {
            switch self {
            case .lineup:return -1800
            case .kickoff:return 15
            case .firstHalf:return 1200
            case .goal:return 1800
            case .halfTime:return 2880
            case .secondHalf:return 4500
            case .stale:return 4650
            case .final:return 6600
            }
        }
        var score:(Int,Int) {
            switch self {
            case .lineup,.kickoff,.firstHalf:return (0,0)
            case .goal,.halfTime:return (1,0)
            case .secondHalf,.stale:return (1,1)
            case .final:return (2,1)
            }
        }
        var minute:Int {
            switch self {
            case .lineup,.kickoff:return 0
            case .firstHalf:return 20
            case .goal:return 30
            case .halfTime:return 45
            case .secondHalf,.stale:return 60
            case .final:return 90
            }
        }
    }
    @State private var stage:Stage = .lineup
    @Environment(\.colorScheme) private var scheme
    private let kickoff=Date(timeIntervalSince1970:1_767_296_700)
    private var now:Date {kickoff.addingTimeInterval(stage.elapsed)}
    private var match:Match {
        Match(id:"lab-match",date:"2026-01-01",time:"20:45",competition:"Serie A",home:"Como",away:"Example FC",homeScore:nil,awayScore:nil,venue:"Simulation ground",matchday:1,details:nil,status:"TIMED",providerMatchID:nil,utcKickoff:ISO8601DateFormatter().string(from:kickoff))
    }
    private var nextMatch:Match {
        let next=kickoff.addingTimeInterval(7*86400)
        return Match(id:"lab-next",date:"2026-01-08",time:"20:45",competition:"Serie A",home:"Example City",away:"Como",homeScore:nil,awayScore:nil,venue:"Simulation ground",matchday:2,details:nil,status:"TIMED",providerMatchID:nil,utcKickoff:ISO8601DateFormatter().string(from:next))
    }
    private var observation:LiveObservation? {
        guard stage != .lineup && stage != .kickoff else{return nil}
        let status=stage == .final ? "FINISHED":stage == .halfTime ? "PAUSED":"IN_PLAY"
        let stamp=now.addingTimeInterval(stage == .stale ? -180:stage == .secondHalf ? -65:0)
        return LiveObservation(status:status,home:stage.score.0,away:stage.score.1,minute:stage.minute,checked:stamp,updated:stamp,source:InternalBeta.enabled ? "Simulation" : "PitchAPI",stale:stage == .stale)
    }
    private var goals:[MatchGoal] {
        var result:[MatchGoal]=[]
        if stage.score.0>=1 {result.append(MatchGoal(player:"Example 9",minute:30,added:0,side:"home",type:"goal"))}
        if stage.score.1>=1 {result.append(MatchGoal(player:"Example 12",minute:58,added:0,side:"away",type:"goal"))}
        if stage.score.0>=2 {result.append(MatchGoal(player:"Example 10",minute:90,added:2,side:"home",type:"penalty"))}
        return result
    }
    private func lineup(_ offset:Int)->PitchDetail.Lineup {
        var players:[PitchDetail.Person]=[]
        for number in 1...11 {
            let name:String = "Example " + String(number + offset)
            let shirt:String = String(number)
            let captain:Bool = number == 1
            let player = PitchDetail.Person(
                name:name, number:shirt, captain:captain,
                rating:nil, status:nil, pitchX:nil, pitchY:nil,
                minutes:nil, goals:nil, assists:nil
            )
            players.append(player)
        }
        return PitchDetail.Lineup(confirmed:true,formation:"4-3-3",starters:players,bench:[])
    }
    private var detail:PitchDetail {
        var events=goals.map{goal in
            PitchDetail.Event(type:goal.type,minute:goal.minute,added:goal.added,side:goal.side,player:goal.player,incoming:nil,outgoing:nil)
        }
        if stage.minute>=20 {events.append(PitchDetail.Event(type:"yellow_card",minute:19,added:0,side:"away",player:"Example 14",incoming:nil,outgoing:nil))}
        if stage.minute>=60 {events.append(PitchDetail.Event(type:"substitution",minute:59,added:0,side:"home",player:nil,incoming:"Example 16",outgoing:"Example 8"))}
        events.sort{($0.minute,$0.added)<($1.minute,$1.added)}
        let status=stage == .lineup || stage == .kickoff ? "not_started":stage == .final ? "finished":"started"
        return PitchDetail(competition:match.competition,home:match.home,away:match.away,kickoff:ISO8601DateFormatter().string(from:kickoff),status:status,stale:stage == .stale,incomplete:false,updated:nil,homeLineup:lineup(0),awayLineup:lineup(11),events:events,stats:[])
    }
    var body:some View {
        ScrollView {
            VStack(alignment:.leading,spacing:16) {
                Text("SIMULATED • OFFLINE").font(.caption.weight(.black)).foregroundStyle(.orange)
                Text("Synthetic data only. No live scores, saved data or provider requests are changed.").font(.caption).foregroundStyle(.secondary)
                Picker("Scenario",selection:$stage) {
                    ForEach(Stage.allCases) {option in Text(option.rawValue).tag(option)}
                }.pickerStyle(.menu)
                if stage == .final {
                    Text("Next fixture").font(.headline)
                    MatchCard(match:nextMatch,preview:MatchdayPreview(now:now,observation:nil,goals:[]))
                    Text("Completed match").font(.headline)
                }
                MatchCard(match:match,preview:MatchdayPreview(now:now,observation:observation,goals:goals))
                PitchMatchCentre(match:match,previewDetail:detail) {EmptyView()}.id(stage)
            }.padding(16).frame(maxWidth:760).frame(maxWidth:.infinity)
        }.background(scheme == .dark ? Heritage.charcoalSurface:Heritage.paperSurface)
         .navigationTitle("Matchday simulation").navigationBarTitleDisplayMode(.inline)
    }
}
#endif
