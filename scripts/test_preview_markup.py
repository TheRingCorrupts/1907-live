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
print("Preview metadata fixture tests passed")
'''
with tempfile.TemporaryDirectory() as tmp:
    p=pathlib.Path(tmp)/"test.swift"
    p.write_text(src+"\n"+cases)
    subprocess.run(["swift",str(p)],check=True)
