
// Tests execute against the exact bundled JSON, not synthetic history.
let fixture = try Data(contentsOf: URL(fileURLWithPath:"data/club-archive.json"))
let archive = try JSONDecoder().decode([ClubArchiveEntry].self, from:fixture)
func day(_ year:Int,_ month:Int,_ day:Int) -> Date {
    ClubArchive.calendar.date(from:DateComponents(year:year,month:month,day:day,hour:12))!
}
precondition(archive.count >= 18)
precondition(Set(ClubArchive.anniversaries(in:archive,now:day(2027,5,10)).map(\.id)) == Set(["promotion-2024","six-wins-2025","europe-2026"]))
precondition(ClubArchive.anniversaries(in:archive,now:day(2026,5,10)).map(\.id) == ["promotion-2024","six-wins-2025"])
precondition(ClubArchive.anniversaries(in:archive,now:day(2026,12,9)).isEmpty)
precondition(ClubArchive.anniversaries(in:archive,now:day(2027,7,30)).map(\.id) == ["sinigaglia"])
let first = ClubArchive.fact(in:archive,now:day(2026,12,9))
let second = ClubArchive.fact(in:archive,now:day(2026,12,10))
precondition(first != nil && second != nil && first?.id != second?.id)
precondition(ClubArchive.fact(in:[],now:day(2026,12,9)) == nil)
precondition(ClubArchive.related(in:archive,opponent:"Milan",women:false).map(\.id) == ["milan-1985"])
precondition(ClubArchive.related(in:archive,opponent:"Trastevere",women:false).isEmpty)
precondition(ClubArchive.related(in:archive,opponent:"Trastevere",women:true).map(\.id) == ["women-2026"])
for e in archive { for lang in ["en","it","fr","es","de","id"] { precondition(!e.title(lang).isEmpty && !e.body(lang).isEmpty) } }
print("Club archive date, rotation, related match and language checks passed.")
