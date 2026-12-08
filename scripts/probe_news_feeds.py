"""Read-only diagnostic: check configured feeds without publishing article data."""
import concurrent.futures
import json
import pathlib
import urllib.parse
import urllib.request
import xml.etree.ElementTree as ET
from datetime import datetime, timezone
from email.utils import parsedate_to_datetime
from html.parser import HTMLParser
from news_gap_diagnostics import missing_ticket_links

ROOT = pathlib.Path(__file__).resolve().parents[1]
CONFIG = json.loads((ROOT / "data/news-sources.json").read_text())
MAX = 2_000_000

def host(url):
    return (urllib.parse.urlsplit(url).hostname or "").removeprefix("www.")

def get(url, website):
    # Reject cross-publisher redirects before retrieving content.
    class Redirect(urllib.request.HTTPRedirectHandler):
        def redirect_request(self, req, fp, code, msg, headers, newurl):
            if urllib.parse.urlsplit(newurl).scheme != "https" or host(newurl) != host(website):
                raise ValueError("cross-publisher redirect")
            return super().redirect_request(req, fp, code, msg, headers, newurl)
    if urllib.parse.urlsplit(url).scheme != "https" or host(url) != host(website):
        raise ValueError("unexpected URL")
    request = urllib.request.Request(url, headers={"User-Agent":"1907Live-feed-check/1.0", "Accept":"application/rss+xml, application/atom+xml, application/xml, text/xml, text/html;q=0.5"})
    with urllib.request.build_opener(Redirect()).open(request, timeout=12) as res:
        data = res.read(MAX+1)
        if len(data)>MAX: raise ValueError("oversized")
        return data

def local(tag): return tag.split("}")[-1].lower()

def entry_date(entry):
    for child in entry:
        if local(child.tag) not in {"pubdate","published","updated","date"} or not child.text:
            continue
        try:
            stamp = parsedate_to_datetime(child.text)
        except (ValueError, TypeError, OverflowError):
            try: stamp = datetime.fromisoformat(child.text.replace("Z","+00:00"))
            except ValueError: continue
        if stamp.tzinfo is None: stamp = stamp.replace(tzinfo=timezone.utc)
        return stamp.astimezone(timezone.utc)
    return None

def freshness(entries, now=None):
    now = now or datetime.now(timezone.utc)
    dates = [d for e in entries if (d:=entry_date(e)) is not None and d <= now]
    if not dates: return "EMPTY" if not entries else "NO_VALID_DATE"
    newest = max(dates)
    return ("STALE" if (now-newest).total_seconds()>72*3600 else "FRESH") + " newest=" + newest.isoformat()


class Links(HTMLParser):
    def __init__(self):
        super().__init__()
        self.links = set()
    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        href = a.get("href") or ""
        if tag == "link" and "alternate" in a.get("rel", "").lower() and ("rss" in a.get("type","") or "atom" in a.get("type","")):
            self.links.add(href)
        elif tag == "a" and ("/rss/" in href or "/feed/" in href or href.endswith(".xml")):
            self.links.add(href)

def inspect(source):
    name, website, feed = source["name"], source["website"], source.get("feed")
    if not feed: return name, "website only", []
    try:
        data = get(feed,website)
        if b"<!DOCTYPE" in data.upper() or b"<!ENTITY" in data.upper(): raise ValueError("DTD blocked")
        root=ET.fromstring(data)
        if local(root.tag) not in {"rss","feed","rdf"}: raise ValueError("not RSS/Atom")
        entries=[e for e in root.iter() if local(e.tag) in {"item","entry"}]
        images=sum(any(local(c.tag) in {"thumbnail","content","enclosure"} and c.get("url") and (local(c.tag)=="thumbnail" or c.get("medium")=="image" or c.get("type","").startswith("image/")) for c in e.iter()) for e in entries)
        sections = {}
        article_links = []
        for e in entries:
            link = next((c.text or c.get("href","") for c in e if local(c.tag)=="link"), "")
            if link: article_links.append(link)
            section = next(iter(filter(None, urllib.parse.urlsplit(link).path.split("/"))), "")
            sections[section] = sections.get(section,0)+1
        required=source.get("requiredSection")
        if required and sections.get(required,0)==0:
            return name, f"section NOT verified: expected {required}; observed {sections}", []
        return name, f"RSS/Atom OK: {len(entries)} entries, {images} with declared images; sections {sections}; {freshness(entries)}", article_links
    except Exception as exc:
        return name, f"not verified ({type(exc).__name__}: {str(exc)[:120]})", []

official_links = []
with concurrent.futures.ThreadPoolExecutor(max_workers=5) as pool:
    for name,result,links in pool.map(inspect,CONFIG["sources"]):
        if name in {"Como 1907","Como 1907 (IT)"}: official_links.extend(links)
        print(f"{name}: {result}")
        if name in {"Como 1907","Como 1907 (IT)"} and ("FRESH newest=" not in result):
            print(f"::warning title=Official news feed freshness::{name}: {result}")
# Compare official ticket article links with configured RSS and the editorial snapshot.
# This reports candidate gaps only; nothing is copied into or published by the app.
try:
    snapshot = json.loads((ROOT / "data/snapshot.json").read_text())
    known_links = official_links + [a[key] for a in snapshot.get("news",[]) for key in ("url","urlIT") if a.get(key)]
    for page in ("https://www.comofootball.com/en/latest-news/", "https://www.comofootball.com/ultime-notizie/"):
        try:
            html = get(page,page).decode("utf-8","replace")
            missing = missing_ticket_links(html,page,known_links)
            print(f"Official ticket link coverage: {page}: {len(missing)} candidate gaps")
            for link in missing[:15]: print(f"::warning title=Possible official ticket news gap::{link}")
        except Exception as exc:
            print("Official ticket coverage unavailable:",page,type(exc).__name__)
except Exception as exc:
    print("Snapshot comparison unavailable:",type(exc).__name__)

# Discover only advertised feed links, not content. These are candidates requiring validation.
for website,page in [
    ("https://www.tuttocalciocomo.it/","https://www.tuttocalciocomo.it/info_rss/"),
    ("https://comofootball.com/","https://comofootball.com/en/latest-news/"),
    ("https://www.calciocomo.it/","https://www.calciocomo.it/news/calciomercato/"),
]:
    try:
        parser=Links()
        parser.feed(get(page,website).decode("utf-8","replace"))
        candidates=sorted({urllib.parse.urljoin(page,x) for x in parser.links if host(urllib.parse.urljoin(page,x))==host(website)})
        print("Advertised candidates for",website,":",", ".join(candidates[:25]) or "none detected")
    except Exception as exc:
        print("Discovery unavailable for",website,type(exc).__name__)

# Verify every publisher-advertised numeric section; IDs are not display order.
website = "https://www.tuttocalciocomo.it/"
try:
    parser = Links()
    parser.feed(get(website+"info_rss/",website).decode("utf-8","replace"))
    section_feeds = sorted({urllib.parse.urljoin(website,x) for x in parser.links
        if host(urllib.parse.urljoin(website,x)) == host(website)
        and urllib.parse.parse_qs(urllib.parse.urlsplit(x).query).get("section")})
    with concurrent.futures.ThreadPoolExecutor(max_workers=4) as pool:
        for name,result,_ in pool.map(inspect,[{"name":url,"website":website,"feed":url} for url in section_feeds]):
            print("Section mapping:",name,result)
except Exception as exc:
    print("Section mapping unavailable:",type(exc).__name__)
