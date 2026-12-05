"""Collect factual match broadcast listings from official club previews only."""
import datetime as dt
import json
import pathlib
import re
import unicodedata
import urllib.parse
import urllib.request
from html.parser import HTMLParser

ROOT = pathlib.Path(__file__).resolve().parents[1]
BASE = "https://comofootball.com"
MANIFEST = ROOT / "data/broadcasts.json"
SNAPSHOT = ROOT / "data/snapshot.json"
MAX_BYTES = 2_500_000
REGIONS = {
    "latin america": ("Latin America", "AR BO BR CL CO CR DO EC GT HN MX NI PA PE PY SV UY VE"),
    "america latina": ("Latin America", "AR BO BR CL CO CR DO EC GT HN MX NI PA PE PY SV UY VE"),
    "balkans": ("Balkans", "AL BA HR ME MK RS SI"),
    "balcani": ("Balkans", "AL BA HR ME MK RS SI"),
    "mena": ("MENA", "AE BH DZ EG IQ JO KW LB LY MA OM QA SA TN YE"),
    "middle east and north africa": ("MENA", "AE BH DZ EG IQ JO KW LB LY MA OM QA SA TN YE"),
}
COUNTRIES = {
    "italy":"IT","italia":"IT","uk":"GB","united kingdom":"GB","regno unito":"GB",
    "usa":"US","us":"US","united states":"US","stati uniti":"US",
    "south korea":"KR","corea del sud":"KR","germany":"DE","germania":"DE",
    "france":"FR","francia":"FR","spain":"ES","spagna":"ES","portugal":"PT",
    "portogallo":"PT","austria":"AT","switzerland":"CH","svizzera":"CH",
    "canada":"CA","australia":"AU","ghana":"GH","ivory coast":"CI","cote d'ivoire":"CI",
    "costa d'avorio":"CI","japan":"JP","giappone":"JP","india":"IN","ireland":"IE",
    "irlanda":"IE","brazil":"BR","brasile":"BR","mexico":"MX","messico":"MX",
    "netherlands":"NL","paesi bassi":"NL","belgium":"BE","belgio":"BE",
    "indonesia":"ID","malaysia":"MY","singapore":"SG",
    "thailand":"TH","thailandia":"TH","philippines":"PH","filippine":"PH","vietnam":"VN",
    "denmark":"DK","danimarca":"DK","sweden":"SE","svezia":"SE","norway":"NO","norvegia":"NO",
    "finland":"FI","finlandia":"FI","poland":"PL","polonia":"PL","greece":"GR","grecia":"GR",
    "turkey":"TR","turchia":"TR","south africa":"ZA","sudafrica":"ZA","nigeria":"NG",
    "new zealand":"NZ","nuova zelanda":"NZ","hong kong":"HK","taiwan":"TW","china":"CN","cina":"CN",
}
MONTHS = {m.lower():i for i,m in enumerate(["January","February","March","April","May","June","July","August","September","October","November","December"],1)}
MONTHS.update({m:i for i,m in enumerate("gennaio febbraio marzo aprile maggio giugno luglio agosto settembre ottobre novembre dicembre".split(),1)})
ALIASES = {"real betis":["real betis","betis"],"barcelona":["barcelona","barca"],"lens":["lens","rc lens"],"aek athens":["aek","aek athens","pae aek"],"paris saint germain":["paris saint germain","psg"],"como":["como","como 1907"]}
def norm(s):
    s=unicodedata.normalize("NFKD",s.casefold().replace("’","'"))
    return " ".join(re.sub(r"[^\w']+", " ", "".join(c for c in s if not unicodedata.combining(c))).split())
def approved(url):
    p=urllib.parse.urlsplit(url)
    return p.scheme=="https" and p.hostname in {"comofootball.com","www.comofootball.com"} and not p.username and not p.password and not p.port
def get(url):
    class Redirect(urllib.request.HTTPRedirectHandler):
        def redirect_request(self,req,fp,code,msg,headers,newurl):
            if not approved(newurl): raise ValueError("unapproved redirect")
            return super().redirect_request(req,fp,code,msg,headers,newurl)
    if not approved(url): raise ValueError("unapproved URL")
    req=urllib.request.Request(url,headers={"User-Agent":"1907Live-broadcast-check/1.0","Accept":"text/html"})
    with urllib.request.build_opener(Redirect()).open(req,timeout=12) as res:
        data=res.read(MAX_BYTES+1)
        if len(data)>MAX_BYTES: raise ValueError("oversized page")
        return data.decode("utf-8","replace")
class Page(HTMLParser):
    BLOCKS={"h1","h2","h3","h4","p","li","br","div","section","article","tr"}
    def __init__(self,url):
        super().__init__(convert_charrefs=True)
        self.url=url;self.links=set();self.lines=[];self.parts=[];self.skip=0;self.in_h1=False;self.title=[]
    def flush(self):
        value=" ".join(" ".join(self.parts).split())
        if value:self.lines.append(value)
        self.parts=[]
    def handle_starttag(self,tag,attrs):
        if tag in {"script","style"}:self.skip+=1
        if self.skip:return
        if tag in self.BLOCKS:self.flush()
        if tag=="h1":self.in_h1=True
        if tag=="a":
            href=urllib.parse.urljoin(self.url,dict(attrs).get("href") or "")
            p=urllib.parse.urlsplit(href)
            if approved(href) and any(word in p.path.lower() for word in ("preview","anteprima-partita","presentazione-della-partita")):
                self.links.add(urllib.parse.urlunsplit((p.scheme,p.netloc,p.path,"","")))
    def handle_data(self,data):
        if not self.skip:
            self.parts.append(data)
            if self.in_h1:self.title.append(data)
    def handle_endtag(self,tag):
        if tag in {"script","style"} and self.skip:self.skip-=1
        if self.skip:return
        if tag in self.BLOCKS:self.flush()
        if tag=="h1":self.in_h1=False
def parse_date(line):
    m=re.match(r"^(?:date|data)\s*:\s*(.*)$",line,re.I)
    if not m:return None
    s=m[1].lower().replace(","," ")
    s=re.sub(r"(\d)(st|nd|rd|th)\b",r"\1",s)
    words=s.split()
    if len(words)!=3:return None
    try:
        if words[0] in MONTHS:month,day=MONTHS[words[0]],int(words[1])
        else:day,month=int(words[0]),MONTHS[words[1]]
        return dt.date(int(words[2]),month,day).isoformat()
    except (ValueError,KeyError):return None
def team_names(team):
    key=norm(team)
    return ALIASES.get(key,[key])
def contains_team(text,team):
    return any(re.search(r"(?<!\w)"+re.escape(n)+r"(?!\w)",text) for n in team_names(team))
def parse_listing(line):
    if ":" not in line:return None
    label,value=line.split(":",1)
    raw_label=label
    label=norm(label)
    country=COUNTRIES.get(label)
    region=REGIONS.get(label)
    combined=[]
    if not country and not region:
        parts=[norm(s) for s in re.split(r"\s*(?:/|,|&|\band\b|\be\b)\s*",raw_label,flags=re.I)]
        if len(parts)<2 or any(p not in COUNTRIES for p in parts):return None
        combined=list(dict.fromkeys(COUNTRIES[p] for p in parts))
    # Keep provider names factual, and do not infer package/channel access.
    value=re.sub(r"\bDisney\s*\+", "Disney+", value,flags=re.I)
    services=[" ".join(s.split()) for s in re.split(r"\s+(?:&|and|e)\s+|\s*/\s*|\s*,\s*",value) if s.strip()]
    services=[{"dazn":"DAZN","disney+":"Disney+","starzplay":"STARZPLAY","espn":"ESPN","cbs":"CBS","spotv":"SPOTV"}.get(s.casefold(),s) for s in services]
    if not services or len(services)>8 or any(len(s)>100 for s in services):return None
    result={"countries":[country] if country else region[1].split() if region else combined,"services":list(dict.fromkeys(services))}
    if region:result["region"]=region[0]
    return result
def extract(html,url,fixtures):
    page=Page(url);page.feed(html);page.flush()
    title=norm(" ".join(page.title))
    if not any(x in title for x in ("match preview","anteprima partita","presentazione della partita")) or any(x in title.split() for x in ("women","femminile","primavera","academy","youth","under")):return None
    dates={d for line in page.lines if (d:=parse_date(line))}
    # Match the exact dated fixture, not merely an opponent or a reusable URL.
    candidates=[f for f in fixtures if f["date"] in dates and contains_team(title,f["home"]) and contains_team(title,f["away"])]
    if len(candidates)!=1:return None
    f=candidates[0]
    headings={"where to watch","where to watch the game","dove guardarla","dove vederla","dove vedere la partita"}
    listings=[]
    for i,line in enumerate(page.lines):
        if norm(line) not in headings:continue
        for item in page.lines[i+1:i+35]:
            row=parse_listing(item)
            if row:listings.append(row)
            elif listings:break
            elif norm(item).startswith("rest of the world") or norm(item).startswith("resto del mondo"):break
        if listings:break
    if not listings:return None
    keys=[(r.get("region"),tuple(r["countries"])) for r in listings]
    if len(set(keys))!=len(keys):return None
    return {k:f[k] for k in ("date","home","away","competition")} | {"source":url,"listings":listings}
def key(entry):
    return tuple(entry[k] for k in ("date","home","away","competition"))
def main():
    original=json.loads(MANIFEST.read_text())
    matches={key(x):x for x in original["matches"]}
    now=dt.date.today()
    fixtures=[f for f in json.loads(SNAPSHOT.read_text())["matches"] if now-dt.timedelta(days=7)<=dt.date.fromisoformat(f["date"])<=now+dt.timedelta(days=21)]
    links=set()
    for url in (BASE+"/en/",BASE+"/en/latest-news/",BASE+"/",BASE+"/ultime-notizie/"):
        try:
            page=Page(url);page.feed(get(url));links.update(page.links)
        except Exception as e:print("Discovery unavailable:",type(e).__name__)
    for url in sorted(links)[:24]:
        try:
            entry=extract(get(url),url,fixtures)
            if entry:
                matches[key(entry)]=entry
                print("Verified listing:",entry["date"],entry["home"],entry["away"])
        except Exception as e:print("Preview skipped:",type(e).__name__)
    # Preserve previously verified listings when the website is unavailable.
    ordered=sorted(matches.values(),key=key)[-120:]
    if ordered!=original["matches"]:
        original["matches"]=ordered;original["revision"]+=1
        MANIFEST.write_text(json.dumps(original,ensure_ascii=False,indent=2)+"\n")
    else:print("No changed verified listings")
if __name__=="__main__":main()
