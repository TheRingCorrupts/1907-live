import pathlib, subprocess, tempfile
root=pathlib.Path(__file__).resolve().parents[1]
src=(root/"iOS/Live1907/RegionalSupport.swift").read_text()
directory=src[src.index("struct RightsListing:"):src.index("struct BroadcastCountryPicker:")]
cases=r'''
for country in ["DE","de"," DE ","DEU","GER","AT","CH","FR","ES","GB","IE","NL","GH"] {
    precondition(!BroadcastDirectory.listings(competition:"Serie A Enilive",country:country,date:"2026-12-05").isEmpty,"Missing rights "+country)
}
precondition(BroadcastDirectory.listings(competition:"Serie A",country:"DE",date:"2026-12-05").first?.name=="DAZN")
precondition(BroadcastDirectory.listings(competition:"Coppa Italia",country:"DE",date:"2027-12-05").first?.name=="DAZN")
precondition(BroadcastDirectory.listings(competition:"Serie A",country:"DE",date:"2029-08-05").isEmpty)
precondition(BroadcastDirectory.listings(competition:"Serie A Women",country:"DE",date:"2026-12-05").isEmpty)
precondition(!BroadcastDirectory.listings(competition:"Champions League",country:"DE",date:"2026-12-09").isEmpty)
for country in ["BH","QA","KE","CO","JM","NP","FJ"] {
    let list=BroadcastDirectory.listings(competition:"Champions League",country:country,date:"2026-12-09")
    precondition(!list.isEmpty && list.allSatisfy{$0.scope=="regional"},"Missing regional rights "+country)
}
let league = BroadcastDirectory.supportedCountries(competitions:["Serie A"],date:"2026-12-05")
precondition(league.contains("IT") && league.contains("BH"))
precondition(!league.contains("ID"),"Do not show UCL-only countries for a league fixture")
let ucl = BroadcastDirectory.supportedCountries(competitions:["Champions League"],date:"2026-12-09")
precondition(ucl.contains("ID") && ucl.contains("BH") && ucl.contains("XK"))
let women = BroadcastDirectory.supportedCountries(competitions:["Serie A Women"],date:"2026-12-05")
precondition(women == Set(["IT"]))
let exact = BroadcastDirectory.supportedCountries(competitions:["Serie A"],date:"2026-12-05",confirmed:["ID"," uk ","XX",""])
precondition(exact.contains("ID") && exact.contains("GB") && !exact.contains("XX"))
precondition(BroadcastDirectory.supportedCountries(competitions:["Champions League"],date:"2028-12-05").isEmpty)
print("Broadcast country, competition, supported-country filtering and rights expiry tests passed")
'''
with tempfile.TemporaryDirectory() as tmp:
    path=pathlib.Path(tmp)/"rights.swift"
    path.write_text("import Foundation\n"+directory+cases)
    subprocess.run(["swift",str(path)],check=True)
