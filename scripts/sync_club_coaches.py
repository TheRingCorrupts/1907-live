"""Conservative first-team coach sync from official club announcements.
Only explicit, dated appointment statements are accepted; ambiguous reports require review.
"""
import argparse
import datetime as dt
import json
import re
import urllib.parse
from html.parser import HTMLParser
from email.utils import parsedate_to_datetime
from xml.etree import ElementTree as ET
from zoneinfo import ZoneInfo
from sync_club_rosters import ROOT, ROSTERS, SOURCES, get, club_url, norm, official_photo

FEEDS = ("https://comofootball.com/feed/", "https://comofootball.com/en/feed/")
API = "https://comofootball.com/wp-json/wp/v2/posts?per_page=20&_fields=date_gmt,link,title,content"
ROME = ZoneInfo("Europe/Rome")

class Plain(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.parts = []
        self.skip = 0
    def handle_starttag(self, tag, attrs):
        if tag in ("script", "style", "blockquote", "q"): self.skip += 1
        if tag in ("p", "br", "div", "li", "h2"): self.parts.append("\n")
    def handle_endtag(self, tag):
        if tag in ("script", "style", "blockquote", "q") and self.skip: self.skip -= 1
        if tag in ("p", "div", "li", "h2"): self.parts.append("\n")
    def handle_data(self, data):
        if not self.skip: self.parts.append(data)
def plain(html):
    p = Plain()
    p.feed(html)
    return "\n".join(" ".join(line.split()) for line in "".join(p.parts).splitlines() if line.strip())

# Case-sensitive proper names; the institutional verbs are case-insensitive.
NAME = r"[A-ZÀ-ÖØ-Þ][a-zà-öø-ÿA-ZÀ-ÖØ-Þ'’.-]+(?: [A-ZÀ-ÖØ-Þ][a-zà-öø-ÿA-ZÀ-ÖØ-Þ'’.-]+){1,4}"
WOMEN = r"(?:Como 1907 Femminile|Como 1907 Women(?:'s)?|Como 1907 Women’s)"
MEN = r"Como 1907"
ROLE_IT = r"(?:nuovo |nuova )?allenat(?:ore|rice)(?: ad interim)? (?:della |del )?(?:prima squadra(?: maschile| femminile)?)"
ROLE_EN = r"(?:new |interim )?head coach(?: of the (?:men's |women's )?first team)?"
PATTERNS = [
    r"(?i:{team} (?:è liet[oa] di annunciare|annuncia|comunica) (?:la nomina di |l'ingaggio di |l’ingaggio di ))(?P<name>{name}) (?i:(?:come|quale|nel ruolo di) {role})(?P<tail>[^.!?]*)[.!]?",
    r"(?i:{team} (?:is pleased to announce|announces|confirms) the appointment of )(?P<name>{name}) (?i:as (?:the )?{role})(?P<tail>[^.!?]*)[.!]?",
]
def appointment(body):
    found = set()
    for line in plain(body).splitlines():
        # No quotes, youth-team statements, rumours, future conditional appointments or staff-only roles.
        if re.search(r"\b(?:academy|primavera|under.?1[0-9]|giovanili|assistant|assistente|in seconda|rumour|indiscrezion|would|potrebbe)\b",line,re.I):
            continue
        if any(mark in line for mark in ('"', '“', '”', '«', '»')): continue
        for team, team_pattern in (("women", WOMEN), ("men", MEN)):
            for template, role in zip(PATTERNS, (ROLE_IT, ROLE_EN)):
                m = re.fullmatch(template.format(team=team_pattern,name=NAME,role=role),line)
                if not m: continue
                if team == "men" and not re.search(r"\b(?:maschile|men's first team)\b",line,re.I): continue
                if re.search(r"\b(?:not|non|former|ex|until|fino|next season|prossima stagione)\b",m.group("tail"),re.I): continue
                if m.group("tail").strip() not in ("", "."): continue
                interim = bool(re.search(r"\b(?:ad interim|interim head coach)\b",line,re.I))
                found.add((team,m.group("name"),"interim" if interim else "head"))
    return next(iter(found)) if len(found)==1 else None

def candidates():
    result = []
    successful = 0
    for url in FEEDS:
        try:
            root = ET.fromstring(get(url))
            if root.tag != "rss": raise ValueError("not RSS")
            successful += 1
            for item in root.findall("./channel/item")[:40]:
                link = item.findtext("link","")
                date = parsedate_to_datetime(item.findtext("pubDate",""))
                body = item.findtext("{http://purl.org/rss/1.0/modules/content/}encoded","")
                if club_url(link) and date.tzinfo and body:
                    result.append((date,link,body))
        except Exception as e:
            print("Official feed unavailable:",str(e)[:160])
    try:
        posts = json.loads(get(API))
        if not isinstance(posts,list): raise ValueError("not a posts list")
        successful += 1
        for post in posts[:20]:
            link = post["link"]
            date = dt.datetime.fromisoformat(post["date_gmt"].removesuffix("Z")).replace(tzinfo=dt.timezone.utc)
            body = post["content"]["rendered"]
            if club_url(link) and body: result.append((date,link,body))
    except Exception as e:
        print("Official posts API unavailable:",str(e)[:160])
    if not successful: raise RuntimeError("No accessible official announcement source; no roster changed")
    return result

def apply(roster, records, now):
    changed = False
    for team in ("men","women"):
        current = roster["coaches"][team]
        last = dt.date.fromisoformat(current["verifiedAt"])
        matches = []
        for date,link,body in records:
            if not club_url(link) or date > now or date.astimezone(ROME).date() <= last: continue
            if (now-date).days > 14: continue
            parsed = appointment(body)
            if parsed and parsed[0] == team: matches.append((date,link,parsed))
            elif re.search(r"\b(?:esonerat[oa]|sollevat[oi]|dismissed|relieved of|ad interim|interim head coach)\b",plain(body),re.I):
                print("Possible coaching change needs review:",link)
        if not matches: continue
        # Conflicting same-day statements or differing successor candidates require review.
        unique = {(entry[2][1],entry[2][2]) for entry in matches}
        if len(unique) != 1:
            print(team+": conflicting appointments; retaining current coach")
            continue
        date,link,(_,name,role) = max(matches,key=lambda item:item[0])
        if norm(name)==norm(current["name"]) and role==current.get("role","head"): continue
        day = date.astimezone(ROME).date().isoformat()
        roster.setdefault("coachHistory",{}).setdefault(team,[]).append(
            {**current,"replacedOn":day,"replacementSourceURL":link})
        roster["coaches"][team] = {"name":name,"role":role,"sourceURL":link,"photoURL":None,"verifiedAt":day}
        changed = True
        print(team+": accepted explicit official appointment:",name,role)
    if changed: roster["revision"] += 1
    return changed

class NamedPhotos(HTMLParser):
    """Only images explicitly labelled with the person's full name."""
    def __init__(self, base, name):
        super().__init__(convert_charrefs=True)
        self.base = base
        self.name = norm(name)
        self.urls = set()
        self.skip = 0

    def handle_starttag(self, tag, attrs):
        if tag in ("script", "style", "blockquote", "q"): self.skip += 1
        if self.skip or tag != "img": return
        a = dict(attrs)
        if norm(a.get("alt") or "") != self.name: return
        # Prefer the real lazy-load image over a placeholder.
        for key in ("data-src", "data-lazy-src", "src"):
            url = urllib.parse.urljoin(self.base, a.get(key) or "")
            if official_photo(url):
                self.urls.add(url)
                break

    def handle_endtag(self, tag):
        if tag in ("script", "style", "blockquote", "q") and self.skip: self.skip -= 1

def named_photos(html, url, name):
    if not club_url(url): return set()
    parser = NamedPhotos(url, name)
    parser.feed(html)
    return parser.urls

def fill_missing_coach_photos(roster, records, now, fetch=get):
    changed = False
    for team in ("men", "women"):
        coach = roster["coaches"][team]
        if coach.get("photoURL"): continue
        urls = set()
        for date, link, body in records:
            if date <= now:
                urls.update(named_photos(body, link, coach["name"]))
        pages = dict.fromkeys([coach.get("sourceURL") or "", *SOURCES[team]])
        for page in pages:
            if not club_url(page): continue
            try:
                urls.update(named_photos(fetch(page), page, coach["name"]))
            except Exception as e:
                print("Official photo page unavailable:", str(e)[:160])
        # Do not guess when several distinct official images match.
        if len(urls) != 1: continue
        coach["photoURL"] = next(iter(urls))
        changed = True
        print(team + ": official labelled coach photo added:", coach["name"])
    return changed

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--publish",action="store_true")
    args = parser.parse_args()
    roster = json.loads(ROSTERS.read_text())
    now = dt.datetime.now(dt.timezone.utc)
    try:
        records = candidates()
    except RuntimeError as e:
        print(str(e))
        records = []
    changed = apply(roster, records, now)
    photos_changed = fill_missing_coach_photos(roster, records, now)
    if photos_changed and not changed: roster["revision"] += 1
    if changed or photos_changed:
        if args.publish:
            temp = ROSTERS.with_suffix(".tmp")
            temp.write_text(json.dumps(roster,ensure_ascii=False,indent=2)+"\n")
            temp.replace(ROSTERS)
    else: print("No eligible new official appointment or unambiguous coach photo")
if __name__ == "__main__": main()
