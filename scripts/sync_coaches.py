"""Accept only dated, explicit, team-specific official coaching appointment announcements."""
import datetime as dt,json,re,urllib.parse
from html.parser import HTMLParser
from sync_club_rosters import ROSTERS,CLUB,club_url,get,norm
class Article(HTMLParser):
    def __init__(self,url):
        super().__init__(convert_charrefs=True)
        self.url=url;self.links=set();self.title=[];self.in_title=False;self.dates=set()
    def handle_starttag(self,tag,attrs):
        a=dict(attrs)
        if tag=="h1":self.in_title=True
        if tag=="meta" and (a.get("property") or a.get("name")) in {"article:published_time","datePublished"}:
            try:self.dates.add(dt.date.fromisoformat((a.get("content") or "")[:10]))
            except ValueError:pass
        if tag=="a":
            href=urllib.parse.urljoin(self.url,a.get("href") or "")
            p=urllib.parse.urlsplit(href)
            if club_url(href) and re.search(r"coach|allenator|coaching|mazzantini|fabregas",p.path,re.I):
                self.links.add(urllib.parse.urlunsplit((p.scheme,p.netloc,p.path,"","")))
    def handle_data(self,data):
        if self.in_title:self.title.append(data)
    def handle_endtag(self,tag):
        if tag=="h1":self.in_title=False
def extract(html,url):
    page=Article(url);page.feed(html)
    if len(page.dates)!=1:return None
    day=next(iter(page.dates))
    today=dt.date.today()
    if not today-dt.timedelta(days=90)<=day<=today:return None
    title=" ".join(" ".join(page.title).split()).replace("’","'")
    patterns=[
        r"^(.+?) (?:appointed|named|to officially become) (?:as )?(?:the )?head coach of como 1907(?:'s)? (women's|men's|women|men)(?: first team| team)?[.!]?$",
        r"^como 1907 (women's|men's|women|men) appoints (.+?) as (?:the )?head coach[.!]?$"
    ]
    match=re.fullmatch(patterns[0],title,re.I)
    if match:name,gender=match.groups()
    else:
        match=re.fullmatch(patterns[1],title,re.I)
        if not match:return None
        gender,name=match.groups()
    name=name.strip()
    if not 2<=len(name.split())<=5 or len(name)>85 or not all(c.isalpha() or c in " '-’." for c in name):return None
    if any(w in norm(name).split() for w in ["former","interim","assistant","academy","youth","rumour","rumor","reported","como"]):return None
    return ("women" if gender.lower().startswith("women") else "men",{"name":name,"sourceURL":url,"photoURL":None,"verifiedAt":day.isoformat()})
def main():
    data=json.loads(ROSTERS.read_text())
    current=data.get("coaches")
    if not current:return
    links=set()
    for url in (CLUB+"/en/",CLUB+"/en/latest-news/"):
        try:
            page=Article(url);page.feed(get(url));links.update(page.links)
        except Exception as e:print("Coach discovery unavailable:",type(e).__name__)
    candidates={}
    for url in sorted(links)[:24]:
        try:
            item=extract(get(url),url)
            if item:
                team,coach=item
                if coach["verifiedAt"]>current[team]["verifiedAt"]:
                    candidates.setdefault(team,[]).append(coach)
        except Exception as e:print("Coach announcement skipped:",type(e).__name__)
    changed=False
    for team,items in candidates.items():
        newest=max(x["verifiedAt"] for x in items)
        latest=[x for x in items if x["verifiedAt"]==newest]
        if len({norm(x["name"]) for x in latest})!=1:continue
        coach=latest[0]
        if norm(coach["name"])==norm(current[team]["name"]):continue
        current[team]=coach;changed=True
        print(team+": accepted dated official appointment")
    if changed:
        data["revision"]+=1
        ROSTERS.write_text(json.dumps(data,ensure_ascii=False,indent=2)+"\n")
    else:print("No new verified coach appointments")
if __name__=="__main__":main()
