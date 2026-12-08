import pathlib, subprocess, tempfile
root=pathlib.Path(__file__).resolve().parents[1]
src=(root/"iOS/Live1907/PreviewMarkup.swift").read_text()
cases=r'''
let base = URL(string:"https://www.example.com/news/1")!
let hosts = ["www.example.com"]
let html = "<meta content='https://www.example.com/photo.jpg?a=1&amp;b=2' property='og:image'>"
precondition(PreviewMarkup.image(html,base:base,allowedHosts:hosts)?.absoluteString == "https://www.example.com/photo.jpg?a=1&b=2")
precondition(PreviewMarkup.image("<meta name='twitter:image' content='/pic.jpg'>",base:base,allowedHosts:hosts)?.absoluteString == "https://www.example.com/pic.jpg")
precondition(PreviewMarkup.image("<meta property='og:image' content='https://evil.example/photo.jpg'>",base:base,allowedHosts:hosts) == nil)
precondition(PreviewMarkup.rssImage("<p><img src='https://www.example.com/a.jpg'></p>") == "https://www.example.com/a.jpg")
let official = URL(string:"https://www.comofootball.com/en/latest-news/")!
let feeds = "<link rel='alternate' type='application/rss+xml' href='/en/football/feed/'><link rel='alternate' type='application/rss+xml' href='/feed/'><link rel='alternate' type='application/rss+xml' href='https://evil.example/en/feed/'><link rel='canonical' type='application/rss+xml' href='/en/fake/'><link rel='alternate' type='application/atom+xml' href='/en/football/feed/'>"
precondition(PreviewMarkup.advertisedFeeds(feeds,base:official,language:"en").map{ $0.absoluteString } == ["https://www.comofootball.com/en/football/feed/"])
precondition(PreviewMarkup.advertisedFeeds(feeds,base:official,language:"it").map{ $0.absoluteString } == ["https://www.comofootball.com/feed/"])
precondition(PreviewMarkup.advertisedFeeds(feeds,base:base,language:"en").isEmpty)
print("Preview metadata and feed discovery fixture tests passed")
'''
with tempfile.TemporaryDirectory() as tmp:
    p=pathlib.Path(tmp)/"test.swift"
    p.write_text(src+"\n"+cases)
    subprocess.run(["swift",str(p)],check=True)
