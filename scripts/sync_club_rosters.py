"""Conservative club roster synchronization. Only public, official profile links.
Two matching, complete team-labelled pages and a repeat observation are required.
No match scores, fixtures or editorial articles are modified.
"""
import argparse, datetime, json, pathlib, re, unicodedata, urllib.request, urllib.parse
from collections import Counter
from html.parser import HTMLParser
ROOT = pathlib.Path(__file__).resolve().parents[1]
ROSTERS = ROOT / "data/club-rosters.json"
PENDING = ROOT / "data/roster-observations.json"
CLUB = "https://comofootball.com"
SOURCES = {
    "men": [CLUB+"/en/players/", CLUB+"/squadra/"],
    "women": [CLUB+"/squadra-femminile/", CLUB+"/en/womens-team-standings/", CLUB+"/en/women-match/", CLUB+"/partite-women/", CLUB+"/classifica-squadra-femminile/"],
}
POSITIONS = {"goalkeepers":"Goalkeepers","portieri":"Goalkeepers","portiere":"Goalkeepers",
"defenders":"Defenders","difensori":"Defenders","midfielders":"Midfielders","centrocampisti":"Midfielders",
"forwards":"Forwards","attaccanti":"Forwards"}
HEADINGS = {"men's first team":"men","prima squadra maschile":"men",
"women's first team":"women","prima squadra femminile":"women"}
CDN = "d251ktlxwvtnkw.cloudfront.net"
def norm(s):
    return " ".join("".join(c for c in unicodedata.normalize("NFKD",s.casefold().replace("’","'")) if not unicodedata.combining(c)).split())
def club_url(url):
    p=urllib.parse.urlsplit(url)
    return p.scheme=="https" and p.hostname in {"comofootball.com","www.comofootball.com"} and not p.username and not p.password and not p.port
def get(url):
    class SameClub(urllib.request.HTTPRedirectHandler):
        def redirect_request(self,req,fp,code,msg,headers,newurl):
            if not club_url(newurl): raise ValueError("cross-domain redirect")
            return super().redirect_request(req,fp,code,msg,headers,newurl)
    if not club_url(url): raise ValueError("unapproved host")
    req=urllib.request.Request(url,headers={"User-Agent":"1907Live-roster-check/1.0","Accept":"text/html"})
    with urllib.request.build_opener(SameClub()).open(req,timeout=15) as res:
        data=res.read(3_000_001)
        if len(data)>3_000_000: raise ValueError("oversized page")
        return data.decode("utf-8","replace")
def official_photo(url):
    p=urllib.parse.urlsplit(url)
    return p.scheme=="https" and p.hostname==CDN and not p.username and not p.password and not p.port and p.path.lower().endswith((".jpg",".jpeg",".png",".webp"))
class Cards(HTMLParser):
    def __init__(self, base):
        super().__init__(convert_charrefs=True)
        self.base=base; self.team=None; self.position=None; self.anchor=None; self.rows=[]; self.skip=0
    def handle_starttag(self,tag,attrs):
        a=dict(attrs)
        if tag in {"script","style"}: self.skip+=1
        if self.skip: return
        if tag=="a":
            href=urllib.parse.urljoin(self.base,a.get("href") or "")
            p=urllib.parse.urlsplit(href)
            if club_url(href) and re.fullmatch(r"/(?:en/)?(?:player|giocatrice|women-player|player-women)/[^/]+/?",p.path):
                self.anchor={"href":href,"parts":[],"images":[],"team":self.team,"position":self.position}
        if tag=="img" and self.anchor:
            for k in ("data-src","src"):
                src=urllib.parse.urljoin(self.base,a.get(k) or "")
                if official_photo(src): self.anchor["images"].append(src)
    def handle_data(self,data):
        if self.skip:return
        if self.anchor is not None: self.anchor["parts"].append(data.strip())
        else:
            t=norm(data)
            if t in HEADINGS: self.team=HEADINGS[t];self.position=None
            elif t in POSITIONS: self.position=POSITIONS[t]
    def handle_endtag(self,tag):
        if tag in {"script","style"} and self.skip: self.skip-=1
        if self.skip:return
        if tag!="a" or self.anchor is None:return
        a=self.anchor;self.anchor=None
        s=" ".join(x for x in a["parts"] if x)
        m=re.fullmatch(r"\s*(\d{1,2})\s*([^\d]{2,85})\s*",s)
        if not m or not a["team"] or not a["position"]:return
        n=int(m[1]);name=" ".join(m[2].split())
        if not 1<=n<=99 or len(name.split())<2:return
        self.rows.append(dict(team=a["team"],number=n,name=name,position=a["position"],source=a["href"],photoURL=next(iter(a["images"]),None)))
def parse(html,url,team):
    p=Cards(url);p.feed(html)
    rows={}
    for x in p.rows:
        if x["team"]!=team:continue
        k=norm(x["name"])
        if k in rows and (rows[k]["number"],rows[k]["position"])!=(x["number"],x["position"]):raise ValueError("conflicting duplicate card")
        rows[k]=x
    result=list(rows.values())
    if not 18<=len(result)<=40 or len({x["number"] for x in result})!=len(result) or set(x["position"] for x in result)!=set(POSITIONS.values()):
        raise ValueError("missing or incomplete team-labelled roster")
    return result
def signature(rows):
    return sorted((norm(x["name"]),x["number"],x["position"]) for x in rows)
def check_change(old,new):
    a={norm(x["name"]) for x in old};b={norm(x["name"]) for x in new}
    if len(a&b)<max(16,int(len(a)*.8)) or len(a-b)>3 or len(b-a)>5:
        raise ValueError("large or wrong-team change requires review")
def merge(old,new):
    prev={norm(x["name"]):x for x in old}
    out=[]
    for x in new:
        o=prev.get(norm(x["name"]),{})
        profile=dict(o.get("profile") or {})
        profile["sourceURL"]=x["source"]
        out.append(dict(number=x["number"],name=x["name"],position=x["position"],
                        photoURL=x["photoURL"] or o.get("photoURL"),profile=profile))
    return out
def refresh_photos(current, observations):
    """Update only a photo corroborated by at least two complete official pages."""
    changed = False
    indexed = [{norm(row["name"]):row for row in rows} for rows in observations]
    for player in current:
        key = norm(player["name"])
        matches = [rows[key].get("photoURL") for rows in indexed if key in rows]
        urls = [url for url in matches if url and official_photo(url)]
        if len(urls) >= 2 and len(set(urls)) == 1 and player.get("photoURL") != urls[0]:
            player["photoURL"] = urls[0]
            changed = True
    return changed

def run():
    args=argparse.ArgumentParser()
    args.add_argument("--publish",action="store_true")
    args=args.parse_args()
    roster=json.loads(ROSTERS.read_text())
    pending=json.loads(PENDING.read_text()) if PENDING.exists() else {}
    changed=False
    for team,urls in SOURCES.items():
        try:
            observations=[]
            for url in urls:
                try: observations.append(parse(get(url),url,team))
                except Exception: continue
            if len(observations)<2:raise ValueError("fewer than two complete team-labelled pages")
            first=observations[0]
            if any(signature(first)!=signature(other) for other in observations[1:]):raise ValueError("official pages disagree")
            check_change(roster[team],first)
            other="women" if team=="men" else "men"
            if {norm(x["name"]) for x in first}&{norm(x["name"]) for x in roster[other]}:raise ValueError("cross-team roster")
            merged=merge(roster[team],first)
            if signature(roster[team])==signature(merged):
                if refresh_photos(roster[team], observations):
                    changed=True
                    print(team+": verified official photo updates accepted")
                print(team+": roster membership unchanged")
                pending.pop(team,None)
                continue
            fingerprint=json.dumps(signature(merged),ensure_ascii=False)
            today=datetime.datetime.now(datetime.timezone.utc)
            prior=pending.get(team,{})
            if prior.get("fingerprint")==fingerprint and (today-datetime.datetime.fromisoformat(prior["observedAt"])).total_seconds()>=3600:
                roster[team]=merged
                roster[team+"Checked"]=today.date().isoformat()
                changed=True
                pending.pop(team,None)
                print(team+": repeated complete roster change accepted")
            else:
                if prior.get("fingerprint")!=fingerprint:
                    pending[team]={"fingerprint":fingerprint,"observedAt":today.isoformat()}
                print(team+": change observed; confirmation required")
        except Exception as e:
            print(team+": retained last valid roster ("+str(e)[:160]+")")
            pending.pop(team,None)
    if args.publish:
        if changed:
            roster["revision"]+=1
            ROSTERS.write_text(json.dumps(roster,ensure_ascii=False,indent=2)+"\n")
        PENDING.write_text(json.dumps(pending,ensure_ascii=False,indent=2)+"\n")
if __name__=="__main__":
    run()
