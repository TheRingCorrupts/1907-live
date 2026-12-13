from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urlsplit, unquote
import unittest

ROOT=Path(__file__).resolve().parents[1]/"docs"

class Page(HTMLParser):
    def __init__(self, path):
        super().__init__()
        self.links=[];self.ids=[];self.lang=None;self.h1=0
        self.feed(path.read_text())
    def handle_starttag(self,tag,attrs):
        a=dict(attrs)
        if tag=="html":self.lang=a.get("lang")
        if tag=="h1":self.h1+=1
        if a.get("id"):self.ids.append(a["id"])
        if tag in ("a","link","script","img"):
            u=a.get("href") or a.get("src")
            if u:self.links.append((tag,u))

def resolve(source,url):
    p=unquote(urlsplit(url).path)
    target=ROOT/p.lstrip("/") if p.startswith("/") else source.parent/p if p else source
    if target.is_dir():target=target/"index.html"
    if not target.exists() and not target.suffix:target=target.with_suffix(".html")
    return target

class WebsiteTests(unittest.TestCase):
    def test_local_routes(self):
        pages=list(ROOT.rglob("*.html"))
        self.assertEqual(len(pages),12)
        for source in pages:
            page=Page(source)
            self.assertEqual(page.lang,"en" if "en" in source.relative_to(ROOT).parts else "it")
            self.assertEqual(page.h1,1,source)
            self.assertEqual(len(page.ids),len(set(page.ids)))
            for tag,url in page.links:
                u=urlsplit(url)
                if u.scheme or u.netloc:
                    self.assertNotIn(tag,("script","img"))
                    self.assertNotIn(".apk",url)
                    continue
                target=resolve(source,url)
                self.assertTrue(target.is_file(),(source,url,target))
                if u.fragment:
                    self.assertIn(u.fragment,Page(target).ids,(source,url))
    def test_status(self):
        for source in [ROOT/"download.html",ROOT/"en/download.html"]:
            s=source.read_text()
            self.assertNotIn("downloads.1907plus.com",s)
            self.assertIn("TestFlight",s)
            self.assertIn("Android",s)
            self.assertIn('class="unavailable"',s)
if __name__=="__main__":unittest.main()
