"""Run Swift adapter regression tests on macOS, with synthetic fixtures only."""
import pathlib
import subprocess
import tempfile

root = pathlib.Path(__file__).resolve().parents[1]
src = (root / "iOS/Live1907/Live1907App.swift").read_text()
model = src[src.index("struct Match:"):src.index("@MainActor\nfinal class FootballStore")]
live_src = (root / "iOS/Live1907/LiveObservation.swift").read_text()
model += "\n" + live_src[live_src.index("struct LiveObservation:"):live_src.index("@MainActor\nfinal class LiveMatchUpdates")]
tests = r'''
func runTests() throws {
let sampleURL = URL(fileURLWithPath: CommandLine.arguments[1])
let old = try JSONDecoder().decode(Snapshot.self, from: Data(contentsOf: sampleURL))
let fixtureJSON = """
{"matches":[{"id":999,"season":null,"utcDate":null,"status":null,"stage":"LAST_16","homeTeam":{"id":null,"name":null},"awayTeam":null,"matchday":null,"venue":null,"score":{"fullTime":null}}]}
"""
let fixtures = try JSONDecoder().decode(WorkerFootball.Fixtures.self, from: Data(fixtureJSON.utf8))
precondition(fixtures.matches.count == 1 && fixtures.matches[0].homeTeam?.id == nil)
// Build a synthetic provider league table and eight league-phase fixtures plus one known knockout.
let season=["startDate":"2026-07-01"]
let tableRows=old.championsTable!.enumerated().map { index,row -> [String:Any] in
    ["position":row.position,"team":["id":index+1,"name":row.team],"points":row.points,"playedGames":row.played,"won":row.won,"draw":row.drawn,"lost":row.lost,"goalDifference":row.goalDifference]
}
let tableData=try JSONSerialization.data(withJSONObject:["season":season,"standings":[["type":"TOTAL","table":tableRows]]])
let tables=try JSONDecoder().decode(WorkerFootball.Tables.self,from:tableData)
let comoID=old.championsTable!.firstIndex{$0.team=="Como"}!+1
let rivalID=comoID==1 ? 2:1
func testFixture(_ id:Int,_ stage:String,_ opponent:Any)->[String:Any] {
    ["id":id,"season":season,"utcDate":"2027-02-17T20:00:00Z","status":"TIMED","stage":stage,"homeTeam":["id":comoID],"awayTeam":["id":opponent],"matchday":id]
}
let synthetic=(1...8).map{testFixture($0,"LEAGUE_STAGE",rivalID)}+[testFixture(9,"LAST_16",rivalID),testFixture(10,"LAST_16",NSNull())]
let fixtureData=try JSONSerialization.data(withJSONObject:["matches":synthetic])
let knockoutFixtures=try JSONDecoder().decode(WorkerFootball.Fixtures.self,from:fixtureData)
let parsed=try WorkerFootball.parseCompetition("champions-league",name:"UEFA Champions League",size:36,expectedMatches:8,year:"2026",old:old,standings:tables,fixtures:knockoutFixtures)
precondition(parsed.matches.count==9 && parsed.matches.last?.stage=="LAST_16" && parsed.matches.last?.matchday==nil)
let league = WorkerFootball.Competition(rows: old.leagueTable!, matches: old.matches.filter { $0.competition == "Serie A" })
let europe = WorkerFootball.Competition(rows: old.championsTable!, matches: old.matches.filter { $0.competition == "UEFA Champions League" })
let goodLeague = WorkerFootball.Outcome(competition: league, error: nil)
let goodEurope = WorkerFootball.Outcome(competition: europe, error: nil)
let bad = WorkerFootball.Outcome(competition: nil, error: "Synthetic API failure")
let (partial, warning) = try WorkerFootball.combine(old, league: goodLeague, europe: bad)
precondition(partial.isStructurallyValid && partial.dataStatus?.mode == "partial" && warning != nil)
precondition(partial.championsTableAsOf == old.championsTableAsOf)
precondition(partial.dataStatus?.leagueCheckedAt != nil && partial.dataStatus?.europeCheckedAt == nil)
let (europeOnly, secondWarning) = try WorkerFootball.combine(old, league: bad, europe: goodEurope)
precondition(europeOnly.isStructurallyValid && secondWarning != nil && europeOnly.standing.points == old.standing.points)
let (full, noWarning) = try WorkerFootball.combine(old, league: goodLeague, europe: goodEurope)
precondition(full.isStructurallyValid && full.dataStatus?.mode == "provider" && noWarning == nil)
do {
    _ = try WorkerFootball.combine(old, league: bad, europe: bad)
    fatalError("Both failed requests must reject the refresh")
} catch is WorkerFootball.RefreshError {}
let rome = TimeZone(identifier:"Europe/Rome")!
let ny = TimeZone(identifier:"America/New_York")!
let sample = Match(id:"test",date:"2026-12-05",time:"20:45",competition:"Serie A",home:"Como",away:"Monza",homeScore:nil,awayScore:nil,venue:"",matchday:nil,details:nil,status:"TIMED",providerMatchID:nil,utcKickoff:"2026-12-05T19:45:00Z")
precondition(sample.localTime(in:rome) == "20:45" && sample.zoneLabel(in:rome) == "CET")
precondition(sample.localTime(in:ny) == "14:45")
let final = LiveObservation.make(status:"FINISHED",home:2,away:1,minute:90,checked:Date(),updated:nil)!
var knownVenue=sample
knownVenue.venue="Example Stadium"
precondition(sample.retainingVenue(from:[knownVenue]).venue=="Example Stadium")
var providerVenue=sample
providerVenue.venue="New Stadium"
precondition(providerVenue.retainingVenue(from:[knownVenue]).venue=="New Stadium")
precondition(sample.retainingVenue(from:[knownVenue,providerVenue]).venue.isEmpty)
let differentDay = Match(id:"test",date:"2026-12-06",time:"20:45",competition:"Serie A",home:"Como",away:"Monza",homeScore:nil,awayScore:nil,venue:"Other Stadium",matchday:nil,details:nil,status:"TIMED",providerMatchID:nil)
precondition(sample.retainingVenue(from:[differentDay]).venue.isEmpty)
let completed = sample.withFinalScore(final)
precondition(completed.score == "2 – 1" && completed.result == "W" && completed.status == "FINISHED")
precondition(completed.id == sample.id && completed.utcKickoff == sample.utcKickoff)
let delayed = LiveObservation.make(status:"IN_PLAY",home:0,away:0,minute:20,checked:Date(),updated:nil)!
precondition(sample.withFinalScore(delayed).score == nil)
precondition(completed.withFinalScore(delayed).score == "2 – 1")
// Results must be from the supported Como team's perspective.
func result(_ home:String,_ away:String,_ h:Int,_ a:Int)->String? {
    Match(id:"result",date:"2026-12-05",time:"20:45",competition:"Serie A",home:home,away:away,homeScore:h,awayScore:a,venue:"",matchday:nil,details:nil,status:"FINISHED",providerMatchID:nil).result
}
precondition(result("Como 1907 Femminile","Milan",2,1)=="W")
precondition(result("Milan","Como Women",0,2)=="W")
precondition(result("Milan","Como 1907 Women",2,0)=="L")
precondition(result("Milan","Como",1,1)=="D")
precondition(result("Milan","Monza",2,1)==nil)
let summer = Match(id:"summer",date:"2027-08-21",time:"20:45",competition:"Serie A",home:"Como",away:"Monza",homeScore:nil,awayScore:nil,venue:"",matchday:nil,details:nil,status:"TIMED",providerMatchID:nil)
precondition(summer.zoneLabel(in:rome) == "CEST")
precondition(summer.localDay(in:TimeZone(identifier:"Asia/Tokyo")!) == "2027-08-22")
print("Worker adapter regression tests passed")
}
try runTests()
'''
with tempfile.TemporaryDirectory() as tmp:
    path = pathlib.Path(tmp) / "adapter.swift"
    beta_mode = (root / "iOS/Live1907/InternalBetaMode.swift").read_text()
    path.write_text("import Foundation\n" + beta_mode + "\n" + model + "\n" + tests)
    subprocess.run(["swift", str(path), str(root / "data/snapshot.json")], check=True)
