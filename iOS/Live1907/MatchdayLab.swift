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
    @State private var rankScenario=0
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
        if stage.score.1>=1 {result.append(MatchGoal(player:"Example 21",minute:58,added:0,side:"away",type:"goal"))}
        if stage.score.0>=2 {result.append(MatchGoal(player:"Example 10",minute:90,added:2,side:"home",type:"penalty"))}
        return result
    }
    private func lineup(_ offset:Int)->PitchDetail.Lineup {
        let coordinates:[(Double,Double)]=[(0.5,0.93),(0.14,0.70),(0.38,0.72),(0.62,0.72),(0.86,0.70),(0.22,0.46),(0.5,0.48),(0.78,0.46),(0.18,0.16),(0.5,0.12),(0.82,0.16)]
        var players:[PitchDetail.Person]=[]
        for number in 1...11 {
            let name:String = "Example " + String(number + offset)
            let shirt:String = String(number)
            let captain:Bool = number == 1
            let player = PitchDetail.Person(
                name:name, number:shirt, captain:captain,
                rating:stage.minute>0 ? 6.0+Double(number%4)/2:nil,
                status:stage.minute>=60 && number==8 ? "subbed_off":"on_pitch",
                pitchX:coordinates[number-1].0,pitchY:coordinates[number-1].1,
                minutes:stage.minute>0 ? min(stage.minute,90):nil,goals:nil,assists:nil
            )
            players.append(player)
        }
        let bench=(12...16).map { number in
            PitchDetail.Person(name:"Example "+String(number+offset),number:String(number),captain:false,
                rating:nil,status:"bench",pitchX:nil,pitchY:nil,minutes:nil,goals:nil,assists:nil)
        }
        return PitchDetail.Lineup(confirmed:true,formation:"4-3-3",starters:players,bench:bench)
    }
    private var detail:PitchDetail {
        var events=goals.map{goal in
            PitchDetail.Event(type:goal.type,minute:goal.minute,added:goal.added,side:goal.side,player:goal.player,incoming:nil,outgoing:nil)
        }
        if stage.minute>=20 {events.append(PitchDetail.Event(type:"yellow_card",minute:19,added:0,side:"away",player:"Example 24",incoming:nil,outgoing:nil))}
        if stage.minute>=60 {events.append(PitchDetail.Event(type:"substitution",minute:59,added:0,side:"home",player:nil,incoming:"Example 16",outgoing:"Example 8"))}
        events.sort{($0.minute,$0.added)<($1.minute,$1.added)}
        let status=stage == .lineup || stage == .kickoff ? "not_started":stage == .final ? "finished":"started"
        return PitchDetail(competition:match.competition,home:match.home,away:match.away,kickoff:ISO8601DateFormatter().string(from:kickoff),status:status,stale:stage == .stale,incomplete:false,updated:nil,homeLineup:lineup(0),awayLineup:lineup(20),events:events,stats:stage.minute>0 ? sampleStats:[])
    }
    private var sampleStats:[PitchDetail.Stat] {
        [PitchDetail.Stat(key:"possession",title:"Possession",home:"54%",away:"46%",group:nil),
         PitchDetail.Stat(key:"shots",title:"Shots",home:"12",away:"8",group:nil),
         PitchDetail.Stat(key:"shotsontarget",title:"Shots on target",home:"5",away:"2",group:nil),
         PitchDetail.Stat(key:"corners",title:"Corners",home:"4",away:"3",group:nil)]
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
                Divider()
                Text("Standings layout simulation").font(.headline)
                Picker("Sample standings",selection:$rankScenario) {
                    Text("Serie A · 05 / 20").tag(0)
                    Text("Champions League · 25 / 36").tag(1)
                    Text("Women · 03 / 12").tag(2)
                    Text("Missing full table").tag(3)
                }.pickerStyle(.menu)
                EditionRankSummary(position:rankScenario==1 ? 25:rankScenario==2 ? 3:5,
                    points:32,played:15,teamCount:rankScenario==3 ? nil:rankScenario==1 ? 36:rankScenario==2 ? 12:20,
                    champions:rankScenario==1,women:rankScenario==2,season:"SAMPLE",asOf:nil,lang:"en",showsTableLink:true)
            }.padding(16).frame(maxWidth:760).frame(maxWidth:.infinity)
        }.background(scheme == .dark ? Heritage.charcoalSurface:Heritage.paperSurface)
         .navigationTitle("Matchday simulation").navigationBarTitleDisplayMode(.inline)
    }
}
#endif
