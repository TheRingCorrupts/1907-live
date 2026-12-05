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
print("Live observation validation tests passed")
'''
with tempfile.TemporaryDirectory() as tmp:
    path=pathlib.Path(tmp)/"live.swift"
    path.write_text("import Foundation\n"+stub+logic+cases)
    subprocess.run(["swift",str(path)],check=True)
