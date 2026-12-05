"""Sync women's league results only when FIGC match reports and a complete club table agree.
Never apply a men's table, FC Como Women data, guessed scores, or an incomplete update.
The original calendar uses official matchweek dates; unconfirmed times remain TBD.
"""
import copy
import datetime as dt
import json
import pathlib
import re
import unicodedata
import urllib.parse
import urllib.request
from html.parser import HTMLParser

ROOT=pathlib.Path(__file__).resolve().parents[1]
DATA=ROOT/"data/women-football.json"
FIGC="https://www.figc.it"
CATEGORY=FIGC+"/category/Serie-A-Women-Athora"
TABLE="https://comofootball.com/en/womens-team-standings/"
ALLOWED={"figc.it","www.figc.it","comofootball.com","www.comofootball.com"}
TEAMS={"Roma","Inter","Fiorentina","Juventus","Como","Milan","Parma","Como Women","Ternana Women","Napoli Women","Sassuolo","Lazio"}
def norm(s):
    s=unicodedata.normalize("NFKD",s.casefold().replace("’","'"))
    return " ".join(re.sub(r"[^\w']+"," ","".join(c for c in s if not unicodedata.combining(c))).split())
ALIASES={norm(x):x for x in TEAMS if x!="Como"}
ALIASES.update({"como 1907":"Como","como 1907 femminile":"Como","como 1907 women":"Como",
                "fc como women":"Como Women","como w":"Como Women",
                "ternana":"Ternana Women","ternana w":"Ternana Women","napoli w":"Napoli Women",
                "ac milan":"Milan","inter milan":"Inter","as roma":"Roma",
                "parma calcio":"Parma","juventus women":"Juventus"})
def team(s):
    return ALIASES.get(norm(s))
def approved(url):
    p=urllib.parse.urlsplit(url)
    return p.scheme=="https" and p.hostname in ALLOWED and not p.username and not p.password and not p.port
def get(url):
    class Redirect(urllib.request.HTTPRedirectHandler):
        def redirect_request(self,req,fp,code,msg,headers,newurl):
            if not approved(newurl):raise ValueError("unapproved redirect")
            return super().redirect_request(req,fp,code,msg,headers,newurl)
    if not approved(url):raise ValueError("unapproved URL")
    req=urllib.request.Request(url,headers={"User-Agent":"1907Live-women-results/1.0","Accept":"text/html"})
    with urllib.request.build_opener(Redirect()).open(req,timeout=12) as res:
        data=res.read(3_000_001)
        if len(data)>3_000_000:raise ValueError("oversized page")
        return data.decode("utf-8","replace")
class Page(HTMLParser):
    BLOCKS={"h1","h2","h3","h4","p","li","br","div","article","section"}
    def __init__(self,url):
        super().__init__(convert_charrefs=True)
        self.url=url;self.links=set();self.lines=[];self.parts=[];self.skip=0
        self.row=None;self.cell=None;self.rows=[]
    def flush(self):
        value=" ".join(" ".join(self.parts).split())
        if value:self.lines.append(value)
        self.parts=[]
    def handle_starttag(self,tag,attrs):
        if tag in {"script","style"}:self.skip+=1
        if self.skip:return
        a=dict(attrs)
        if tag in self.BLOCKS:self.flush()
        if tag=="tr":self.row=[]
        if tag in {"td","th"} and self.row is not None:self.cell=[]
        if tag=="a":
            href=urllib.parse.urljoin(self.url,a.get("href") or "")
            p=urllib.parse.urlsplit(href)
            if approved(href) and p.hostname in {"figc.it","www.figc.it"} and "/serie-a-women/news/" in p.path:
                self.links.add(urllib.parse.urlunsplit((p.scheme,p.netloc,p.path,"","")))
    def handle_data(self,data):
        if not self.skip:
            self.parts.append(data)
            if self.cell is not None:self.cell.append(data)
    def handle_endtag(self,tag):
        if tag in {"script","style"} and self.skip:self.skip-=1
        if self.skip:return
        if tag in self.BLOCKS:self.flush()
        if tag in {"td","th"} and self.row is not None and self.cell is not None:
            self.row.append(" ".join(" ".join(self.cell).split()));self.cell=None
        if tag=="tr" and self.row is not None:
            self.rows.append(self.row);self.row=None
def parse_table(html):
    page=Page(TABLE);page.feed(html)
    valid=[]
    for cells in page.rows:
        if len(cells)!=10:continue
        name=team(cells[1])
        if not name:continue
        try:pos,played,w,d,l,gf,ga,gd,pts=map(int,[cells[0]]+cells[2:])
        except ValueError:continue
        if not (1<=pos<=12 and 0<=played<=22 and min(w,d,l,gf,ga,pts)>=0 and played==w+d+l and gd==gf-ga and pts==3*w+d):
            continue
        valid.append(dict(position=pos,team=name,played=played,won=w,drawn=d,lost=l,goalDifference=gd,points=pts))
    if len(valid)!=12 or {r["team"] for r in valid}!=TEAMS or {r["position"] for r in valid}!=set(range(1,13)):
        raise ValueError("no complete identifiable 12-team women's table")
    if sum(r["won"] for r in valid)!=sum(r["lost"] for r in valid) or sum(r["goalDifference"] for r in valid)!=0 or sum(r["played"] for r in valid)%2:
        raise ValueError("table totals disagree")
    return sorted(valid,key=lambda r:r["position"])
def validate(data):
    league=[m for m in data["matches"] if m["competition"]=="Serie A Women"]
    if data["schema"]!=1 or data["season"]!="2026/27" or len(league)!=22 or {m["matchday"] for m in league}!=set(range(1,23)):
        raise ValueError("wrong season or incomplete league schedule")
    if len({m["id"] for m in data["matches"]})!=len(data["matches"]):
        raise ValueError("duplicate match ID")
    for m in data["matches"]:
        dt.date.fromisoformat(m["date"])
        if (m["home"]=="Como")==(m["away"]=="Como"):
            raise ValueError("not a Como 1907 fixture")
        h,a=m.get("homeScore"),m.get("awayScore")
        if (h is None)!=(a is None) or (h is not None and (type(h)!=int or type(a)!=int or min(h,a)<0)):
            raise ValueError("invalid score")
    rows=data["table"]
    if len(rows)!=12 or {r["team"] for r in rows}!=TEAMS or [r["position"] for r in rows]!=list(range(1,13)):
        raise ValueError("invalid table")
    if any(r["played"]!=r["won"]+r["drawn"]+r["lost"] or r["points"]!=3*r["won"]+r["drawn"] for r in rows):
        raise ValueError("invalid table totals")
    como=next(r for r in rows if r["team"]=="Como")
    scores=[(m["homeScore"],m["awayScore"]) if m["home"]=="Como" else (m["awayScore"],m["homeScore"]) for m in league if m.get("homeScore") is not None]
    if (len(scores),sum(h>a for h,a in scores),sum(h==a for h,a in scores),sum(h<a for h,a in scores),sum(h-a for h,a in scores))!=(como["played"],como["won"],como["drawn"],como["lost"],como["goalDifference"]):
        raise ValueError("Como results and table do not agree")
    return data
def parse_report(html,url,fixtures):
    page=Page(url);page.feed(html);page.flush()
    pubdates=[]
    for line in page.lines:
        m=re.fullmatch(r"(\d{2})/(\d{2})/(\d{4}),?\s+\d{1,2}:\d{2}",line)
        if m:
            try:pubdates.append(dt.date(int(m[3]),int(m[2]),int(m[1])))
            except ValueError:pass
    if len(set(pubdates))!=1:return []
    pub=pubdates[0]
    changes=[]
    mode=None;roundno=None
    for line in page.lines:
        label=norm(line)
        title=re.match(r"^(risultati|programma) (?:dell|del|della)[ '\u2019]*(\d+)(?:a|ª)?\s+giornata di serie a women athora 2026 27",label)
        # NFKD turns the feminine ordinal into 'a'.
        if title:
            mode=title[1];roundno=int(title[2]);continue
        if mode is None:continue
        m=re.fullmatch(r"(.+?)\s*[-–—]\s*(.+?)\s+(\d{1,2})\s*[-–]\s*(\d{1,2})",line) if mode=="risultati" else None
        if m:
            h,a=team(m[1]),team(m[2])
            f=next((x for x in fixtures if x.get("matchday")==roundno and x["home"]==h and x["away"]==a),None)
            if f and abs((pub-dt.date.fromisoformat(f["date"])).days)<=7:
                changes.append((f["id"],{"homeScore":int(m[3]),"awayScore":int(m[4]),"status":"FINISHED"},pub))
            continue
        if mode=="programma":
            m=re.fullmatch(r"(.+?)\s*[-–—]\s*(.+?)\s*\((lunedi|martedi|mercoledi|giovedi|venerdi|sabato|domenica)\s+(\d{1,2})\s+ore\s+(\d{1,2})[:.](\d{2})\)",unicodedata.normalize("NFKD",line).encode("ascii","ignore").decode("ascii"),re.I)
            if m:
                h,a=team(m[1]),team(m[2])
                f=next((x for x in fixtures if x.get("matchday")==roundno and x["home"]==h and x["away"]==a),None)
                if f and f.get("homeScore") is None:
                    day=dt.date.fromisoformat(f["date"])
                    possible=[day+dt.timedelta(days=i) for i in range(-4,5)]
                    actual=next((d for d in possible if d.day==int(m[4]) and d.weekday()==["lunedi","martedi","mercoledi","giovedi","venerdi","sabato","domenica"].index(m[3].lower())),None)
                    if actual and 0<=int(m[5])<24 and 0<=int(m[6])<60:
                        changes.append((f["id"],{"date":actual.isoformat(),"time":f"{int(m[5]):02}:{int(m[6]):02}","status":"TIMED"},pub))
    return changes
def merge(original,rows,changes):
    d=copy.deepcopy(original)
    # Reject regression and conflicting results; prefer last accepted data.
    old={x["team"]:x for x in d["table"]}
    if any(r["played"]<old[r["team"]]["played"] for r in rows):
        raise ValueError("table is older than saved data")
    byid={m["id"]:m for m in d["matches"]}
    latest=dt.date.fromisoformat(d["tableAsOf"])
    for ident,update,pub in sorted(changes,key=lambda x:x[2]):
        f=byid[ident]
        if "homeScore" in update:
            if f.get("homeScore") is not None and (f["homeScore"],f["awayScore"])!=(update["homeScore"],update["awayScore"]):
                raise ValueError("conflicting official result")
            if f.get("homeScore") is None:latest=max(latest,pub)
            f.update(update)
        elif f.get("homeScore") is None:
            f.update(update)
    d["table"]=rows;d["tableAsOf"]=latest.isoformat()
    validate(d)
    if d!=original:d["revision"]+=1
    return d
def main():
    original=validate(json.loads(DATA.read_text()))
    fixtures=[m for m in original["matches"] if m["competition"]=="Serie A Women"]
    try:
        table=parse_table(get(TABLE))
        page=Page(CATEGORY);page.feed(get(CATEGORY))
        changes=[]
        for url in sorted(page.links)[:24]:
            try:changes.extend(parse_report(get(url),url,fixtures))
            except Exception as e:print("Report unavailable:",type(e).__name__)
        updated=merge(original,table,changes)
        print("Matched official observations:",len(changes))
        if updated!=original:
            DATA.write_text(json.dumps(updated,ensure_ascii=False,indent=2)+"\n")
            print("Validated women's schedule and table updated")
        else:print("No changed verified data")
    except Exception as e:
        print("Retaining last verified women's data:",str(e)[:160])
if __name__=="__main__":main()
