"""Run the production qualification-zone logic on all boundary cases."""
import pathlib, subprocess, tempfile
root=pathlib.Path(__file__).resolve().parents[1]
src=(root/"iOS/Live1907/FootballStatus.swift").read_text()
zones=src[src.index("enum FootballZone:"):src.index("extension FootballZone")]
cases=r'''
for position in 1...20 {
    let expected:FootballZone? = position<=4 ? .champions : position<=6 ? .europa : position==7 ? .conference : position>=18 ? .relegation : nil
    precondition(FootballZone.domestic(position,women:false)==expected)
}
for position in 1...12 {
    let expected:FootballZone? = position<=3 ? .womenChampions : position==12 ? .relegation : nil
    precondition(FootballZone.domestic(position,women:true)==expected)
}
precondition(FootballZone.domestic(0,women:false)==nil)
precondition(FootballZone.domestic(21,women:false)==nil)
precondition(FootballZone.european(8)==.roundOf16)
precondition(FootballZone.european(9)==.playoff)
precondition(FootballZone.european(24)==.playoff)
precondition(FootballZone.european(25)==.eliminated)
print("Football zone boundary tests passed")
'''
with tempfile.TemporaryDirectory() as tmp:
    path=pathlib.Path(tmp)/"zones.swift"
    path.write_text("import Foundation\n"+zones+cases.replace(")==.",") == ."))
    subprocess.run(["swift",str(path)],check=True)
