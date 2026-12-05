"""Regression tests for the actual team/topic and source filtering helpers."""
import pathlib, subprocess, tempfile
root=pathlib.Path(__file__).resolve().parents[1]
src=(root/"iOS/Live1907/ComoNewsStore.swift").read_text()
classifier=src[src.index("enum NewsCategory {"):src.index("struct ComoNewsSource:")]
heritage=(root/"iOS/Live1907/HeritageDesign.swift").read_text()
helper=heritage[heritage.index("enum HeritageNews {"):]
stub=r'''
struct Article {
    let category:String
    let title:String
    let titleIT:String
    let publisher:String?
    let url:URL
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
print("Team, topic and publisher regression tests passed")
'''
with tempfile.TemporaryDirectory() as tmp:
    path=pathlib.Path(tmp)/"test.swift"
    path.write_text("import Foundation\n"+stub+classifier+helper+cases)
    subprocess.run(["swift",str(path)],check=True)
