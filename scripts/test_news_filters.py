"""Regression tests for the actual team/topic and source filtering helpers."""
import pathlib, subprocess, tempfile, json
root=pathlib.Path(__file__).resolve().parents[1]
src=(root/"iOS/Live1907/ComoNewsStore.swift").read_text()
classifier=src[src.index("enum NewsCategory {"):src.index("struct ComoNewsSource:")]
localization=(root/"iOS/Live1907/InterfaceLanguage.swift").read_text()
app=(root/"iOS/Live1907/Live1907App.swift").read_text()
words=app[app.index("struct Words {"):app.index("enum Official {")]
heritage=(root/"iOS/Live1907/HeritageDesign.swift").read_text()
helper=heritage[heritage.index("enum HeritageNews {"):]
stub=r'''
struct Article {
    let category:String
    let title:String
    let titleIT:String
    let publisher:String?
    let url:URL
    var feedCategories:[String]?=nil
    var feedPublishers:[String]?=nil
    var urlIT:URL {url}
    init(_ category:String,_ title:String,_ publisher:String="Como 1907",_ path:String="/news/") {
        self.category=category; self.title=title; self.titleIT=title; self.publisher=publisher
        self.url=URL(string:"https://example.com"+path)!
    }
}
'''
cases=r'''
let friendly=Article("Women","Women: free admission to Moncalieri friendly on 5 December")
precondition(HeritageNews.includes(friendly,women:true))
precondition(!HeritageNews.includes(friendly,women:false))
precondition(HeritageNews.matches(friendly,category:"Matchday"))
let transfer=Article("Women","Como Femminile: nuovo contratto")
precondition(HeritageNews.matches(transfer,category:"Transfers"))
let feed=Article("Transfers","New signing","Tutto Calcio Como · Women")
precondition(HeritageNews.includes(feed,women:true))
precondition(!HeritageNews.includes(feed,women:false))
let clubMen=Article("Club","Varela's Monza beats Como")
precondition(!HeritageNews.includes(clubMen,women:true))
let academy=Article("Academy","Primavera supera il Milan")
precondition(HeritageNews.includes(academy,women:false))
precondition(HeritageNews.matches(academy,category:"Academy"))
let men=Article("Transfers","Varela nel mirino del Como","Calcio Como · Transfers")
precondition(!HeritageNews.includes(men,women:true))
precondition(HeritageNews.publisherName(men.publisher)=="Calcio Como")
precondition(HeritageNews.publisherName("Como 1907 (IT)")=="Como 1907")
precondition(!HeritageNews.matches(men,category:"Football"))
let official=Article("Tickets","Como 1907 Women–Parma ticket information")
precondition(HeritageNews.includes(official,women:true))
precondition(!HeritageNews.includes(official,women:false))
precondition(HeritageNews.matches(official,category:"Tickets"))
var merged=Article("Football","Como news","Calcio Como")
merged.feedCategories=["Football","Transfers"]
merged.feedPublishers=["Calcio Como · Transfers"]
precondition(HeritageNews.matches(merged,category:"Transfers"))
precondition(!HeritageNews.matches(merged,category:"Football"))
precondition(HeritageNews.sourceNames(merged)==Set(["Calcio Como"]))
let sample=[friendly,transfer,feed,clubMen,academy,men,official,merged]
func legacyMatches(_ article:Article,category:String)->Bool {
    if category=="All" {return true}
    if category=="Women" {return HeritageNews.isWomen(article)}
    let tags=Set((article.feedCategories ?? [])+[HeritageNews.topic(article)]).subtracting(["Women","All"])
    if category=="Football" {return tags.subtracting(["Football"]).isEmpty}
    return tags.contains(category)
}
for category in NewsCategory.all {
    let (counts,tagged,sources)=HeritageNews.index(sample,categories:NewsCategory.all,filter:category)
    let expected=sample.filter{legacyMatches($0,category:category)}
    precondition(tagged.map(\\.title)==expected.map(\\.title))
    for k in NewsCategory.all {precondition(counts[k]==sample.filter{legacyMatches($0,category:k)}.count)}
    let expectedSources=expected.reduce(into:[String:Int]()) {counts,article in
        for source in HeritageNews.sourceNames(article) {counts[source,default:0]+=1}
    }
    precondition(sources==expectedSources)
}
precondition(Words.date("2026-12-07","it")==Words.date("2026-12-07","it"))
print("Team, topic, publisher and single-pass index regression tests passed")
'''
# Verify the real bundled dataset still surfaces transfer, match, youth and ticket stories.
snapshot=json.loads((root/"data/snapshot.json").read_text())
for article in snapshot["news"]:
    values=[article["category"], article["title"]+" "+article["titleIT"], article.get("publisher") or "Como 1907"]
    cases+="\nlet fixture"+str(snapshot["news"].index(article))+"=Article("+",".join(json.dumps(v,ensure_ascii=False) for v in values)+")"
cases+="\nlet bundled=["+",".join("fixture"+str(i) for i in range(len(snapshot["news"])))+"]"
cases+=r'''
for category in ["Transfers","Matchday","Academy","Tickets","Club"] {
    precondition(bundled.contains{HeritageNews.includes($0,women:false) && HeritageNews.matches($0,category:category)},"Missing bundled category: "+category)
}
print("Bundled news category tests passed")
'''
with tempfile.TemporaryDirectory() as tmp:
    path=pathlib.Path(tmp)/"test.swift"
    path.write_text("import Foundation\n"+localization+words+stub+classifier+helper+cases)
    subprocess.run(["swift",str(path)],check=True)
