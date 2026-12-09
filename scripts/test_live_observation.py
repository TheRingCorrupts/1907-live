import pathlib, subprocess, tempfile
root=pathlib.Path(__file__).resolve().parents[1]
src=(root/"iOS/Live1907/LiveObservation.swift").read_text()
logic=src[src.index("struct LiveObservation:"):src.index("@MainActor\nfinal class LiveMatchUpdates")]
stub='struct Match { let competition:String; let date:String; let home:String; let away:String }\n'
cases=r'''
let now=Date()
precondition(LiveObservation.make(status:"TIMED",home:nil,away:nil,minute:nil,checked:now,updated:nil)==nil)
let live=LiveObservation.make(status:"IN_PLAY",home:1,away:0,minute:67,checked:now,updated:nil)!
precondition(live.isPlaying && live.minute==67 && live.score=="1 – 0")
let unknown=LiveObservation.make(status:"IN_PLAY",home:nil,away:nil,minute:nil,checked:now,updated:nil)!
precondition(unknown.score==nil && unknown.minute==nil)
precondition(LiveObservation.make(status:"FINISHED",home:nil,away:nil,minute:nil,checked:now,updated:nil)==nil)
let finished=LiveObservation.make(status:"FINISHED",home:2,away:1,minute:90,checked:now,updated:nil)!
precondition(!finished.isPlaying && finished.score=="2 – 1")
precondition(LiveObservation.make(status:"PAUSED",home:0,away:0,minute:999,checked:now,updated:nil)!.minute==nil)
precondition(finished.isConfirmedFinal)
var staleFinal=finished
staleFinal.stale=true
precondition(!staleFinal.isConfirmedFinal)
var pitch=live
pitch.source="PitchAPI"
precondition(LiveObservation.preferred(previous:pitch,incoming:finished)==finished)
precondition(LiveObservation.preferred(previous:finished,incoming:pitch)==finished)
precondition(LiveObservation.preferred(previous:pitch,incoming:live)==pitch)
let kickoff=now.addingTimeInterval(-126*60)
precondition(live.awaitingFinal(kickoff:kickoff,now:now))
let awaiting=live.presentation(kickoff:kickoff,now:now)
precondition(awaiting.status=="AWAITING_FINAL" && !awaiting.isPlaying && awaiting.score==live.score && !awaiting.isConfirmedFinal)
precondition(!live.awaitingFinal(kickoff:now.addingTimeInterval(-60*60),now:now))
let fresh=LiveObservation(status:"IN_PLAY",home:1,away:0,minute:90,checked:now,updated:now,source:"PitchAPI")
precondition(!fresh.awaitingFinal(kickoff:kickoff,now:now))
let encoded=try! JSONEncoder().encode(finished)
precondition(try! JSONDecoder().decode(LiveObservation.self,from:encoded)==finished)
let scheduled=now.addingTimeInterval(60)
precondition(!MatchdaySelection.pending(kickoff:scheduled,now:now,score:nil,status:"TIMED"))
precondition(MatchdaySelection.pending(kickoff:now,now:now,score:nil,status:"TIMED"))
precondition(MatchdaySelection.pending(kickoff:now.addingTimeInterval(-30*60),now:now,score:nil,status:"TIMED"))
precondition(MatchdaySelection.pending(kickoff:now.addingTimeInterval(-130*60),now:now,score:nil,status:"TIMED"))
precondition(!MatchdaySelection.pending(kickoff:now,now:now,score:"2 – 1",status:"FINISHED"))
precondition(!MatchdaySelection.pending(kickoff:now,now:now,score:nil,status:"POSTPONED"))
precondition(!MatchdaySelection.pending(kickoff:now,now:now,score:nil,status:"TIMED",observationStatus:"CANCELLED"))
precondition(!MatchdaySelection.pending(kickoff:now.addingTimeInterval(-7*3600),now:now,score:nil,status:"TIMED"))
// Simulated match clock: confirmed kickoff, running, delayed updates,
// added time, halftime, second half, stale data and confirmed final.
let origin=Date(timeIntervalSince1970:1_800_000_000)
func observation(_ status:String,_ minute:Int,_ clock:String?=nil,source:String="PitchAPI",stale:Bool=false)->LiveObservation {
    LiveObservation(status:status,home:1,away:0,minute:minute,checked:origin,updated:origin,source:source,stale:stale,clock:clock)
}
let ticking=observation("IN_PLAY",57)
precondition(ticking.displayMinute(at:origin)=="57′")
precondition(ticking.displayMinute(at:origin.addingTimeInterval(59))=="57′")
precondition(ticking.displayMinute(at:origin.addingTimeInterval(60))=="≈58′")
precondition(ticking.displayMinute(at:origin.addingTimeInterval(91))=="57′")
precondition(ticking.isOutdated(at:origin.addingTimeInterval(91)))
precondition(observation("PAUSED",45).displayMinute(at:origin.addingTimeInterval(65))=="45′")
precondition(observation("IN_PLAY",45,"45+2′").displayMinute(at:origin.addingTimeInterval(65))=="45+2′")
precondition(observation("IN_PLAY",90).displayMinute(at:origin.addingTimeInterval(65))=="90′")
precondition(observation("IN_PLAY",57,source:"Football-Data.org").displayMinute(at:origin.addingTimeInterval(65))=="57′")
precondition(observation("IN_PLAY",57,stale:true).displayMinute(at:origin.addingTimeInterval(65))=="57′")
precondition(observation("IN_PLAY",46).displayMinute(at:origin.addingTimeInterval(60))=="≈47′")
precondition(observation("FINISHED",90).displayMinute(at:origin.addingTimeInterval(65))=="90′")
let g1=MatchGoal(player:"Example A",minute:23,added:0,side:"home",type:"goal")
let g2=MatchGoal(player:"Example B",minute:45,added:2,side:"away",type:"penalty")
let g3=MatchGoal(player:"Example C",minute:89,added:0,side:"home",type:"goal")
precondition(g2.minuteLabel=="45+2′")
precondition(MatchGoal.validated([g2,g1,g1],home:1,away:1)==[g1,g2])
precondition(MatchGoal.validated([g1,g2],home:2,away:1)==nil)
precondition(MatchGoal.validated([g1,g2],home:2,away:0)==nil)
precondition(MatchGoal.validated([g3,g2,g1],home:2,away:1)==[g1,g2,g3])
let own=MatchGoal(player:"Example D",minute:77,added:0,side:"away",type:"own_goal")
precondition(MatchGoal.validated([own,g1],home:2,away:0) != nil)
precondition(MatchGoal.validated([g1],home:0,away:0)==nil) // a VAR reversal must hide an old scorer
let cancelled=MatchGoal(player:"Example E",minute:56,added:0,side:"away",type:"yellow_card")
precondition(MatchGoal.validated([cancelled],home:0,away:1)==nil)
print("Live observation, kickoff, clock and scorer simulation tests passed")
'''
with tempfile.TemporaryDirectory() as tmp:
    path=pathlib.Path(tmp)/"live.swift"
    path.write_text("import Foundation\n"+stub+logic+cases)
    subprocess.run(["swift",str(path)],check=True)
