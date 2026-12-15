"""Stage invented fixtures only on an ephemeral TestFlight runner, never publish."""
import argparse
import datetime as dt
import json
import os
from pathlib import Path
import plistlib
import shutil

FILES = ("snapshot.json", "news-sources.json", "club-rosters.json", "broadcasts.json", "women-football.json", "club-archive.json")
ROOT = Path(__file__).resolve().parents[1]
def day(offset):
    return (dt.datetime.now(dt.timezone.utc).date() + dt.timedelta(days=offset)).isoformat()

def match(index, competition, prefix, opponent, offset, home=True, completed=False):
    return dict(id=f"sample-{prefix}-{index}", date=day(offset), time="20:45",
                competition=competition, home="Como" if home else opponent,
                away=opponent if home else "Como", homeScore=(2 if home else 0) if completed else None,
                awayScore=(0 if home else 2) if completed else None,
                venue="Sample ground", matchday=index, details=None,
                status="FINISHED" if completed else "TIMED", providerMatchID=None)

def players(prefix):
    return [dict(number=i, name=f"Sample {prefix} {i:02}", position=("Goalkeepers" if i <= 2 else "Defenders" if i <= 8 else "Midfielders" if i <= 14 else "Forwards"), photoURL=None, profile=None) for i in range(1,21)]

def table(count, como_position, prefix, played=True):
    rows = []
    for pos in range(1,count+1):
        won = int(played and pos <= como_position)
        lost = int(played and pos > como_position)
        rows.append(dict(position=pos, team="Como" if pos == como_position else f"Sample {prefix} {pos:02}",
                         points=3*won, played=won+lost, won=won, drawn=0, lost=lost,
                         goalDifference=2*won-2*lost))
    return rows

def fixtures():
    men, women = players("M"), players("W")
    sample_news = [dict(id="sample-news-"+str(i), category="Club" if i == 1 else "Football",
        title=title, titleIT=it, date=day(0), url=f"https://example.invalid/beta/{i}",
        urlIT=f"https://example.invalid/beta/{i}", summary="Invented text for testing the news layout, not a real report.",
        summaryIT="Testo inventato per provare la visualizzazione, non una notizia reale.",
        publisher="1907+ sample", credit="Original test content") for i,title,it in (
            (1,"Sample matchday preview","Anteprima di prova"),
            (2,"Sample training update","Aggiornamento di prova"))]
    league = [match(1,"Serie A","m","Sample FC 01",-3,completed=True),
              match(2,"Serie A","m","Sample FC 02",3,home=False),
              match(3,"Serie A","m","Sample FC 03",10)]
    european = [match(1,"UEFA Champions League","e","Sample Europe 01",6)]
    wm = [match(i,"Serie A Women","w",f"Sample Women {((i-1)%11)+1:02}",-3 if i==1 else 3+7*(i-2),
                home=i<=11,completed=i==1) for i in range(1,23)]
    coach = lambda name: dict(name=name,sourceURL="https://comofootball.com/",photoURL=None,verifiedAt=day(0))
    return {
        "snapshot.json":dict(schema=1,revision=1,asOf=day(0),season="2026/27",matches=league+european,news=sample_news,
            standing=dict(position=5,played=1,points=3,won=1,drawn=0,lost=0),players=men,sources={},
            teamCrests={},competitionLogos={},leagueTable=table(20,5,"FC"),championsTable=table(36,8,"Europe",False),
            championsTableAsOf=day(0),dataStatus=dict(mode="sample",provider=None,footballUpdatedAt=None,playerStatsStatus="Offline sample",newsStatus="Offline sample")),
        "news-sources.json":dict(schema=1,revision=1,sources=[]),
        "club-rosters.json":dict(schema=1,revision=1,menChecked=day(0),womenChecked=day(0),men=men,women=women,
            coaches=dict(men=coach("Sample coach M"),women=coach("Sample coach W"))),
        "broadcasts.json":dict(schema=1,revision=1,matches=[]),
        "women-football.json":dict(schema=1,revision=1,season="2026/27",tableAsOf=day(0),
            fixturesSource="https://example.invalid/fixtures",standingsSource="https://example.invalid/standings",
            matches=wm,table=table(12,4,"Women")),
        "club-archive.json":[],
    }

def stage():
    if os.environ.get("GITHUB_ACTIONS") != "true":
        raise SystemExit("Only run staging in a disposable GitHub Actions checkout.")
    for name,value in fixtures().items():
        (ROOT/"data"/name).write_text(json.dumps(value,ensure_ascii=False,indent=2)+"\n")
    assets=ROOT/"iOS/Live1907/Assets.xcassets"
    # Retain only the project-owned app icon and asset catalogue metadata.
    for path in assets.iterdir():
        if path.name not in {"Contents.json","AppIcon.appiconset"}:
            if path.is_dir(): shutil.rmtree(path)
            else: path.unlink()
    spec=ROOT/"iOS/project.yml"
    s=spec.read_text()
    old='        CADisableMinimumFrameDurationOnPhone: true'
    assert s.count(old)==1
    s=s.replace(old,old+'\n        InternalOfflineBeta: true')
    old='INFOPLIST_KEY_CFBundleDisplayName: "1907 Plus"'
    assert s.count(old)==1
    s=s.replace(old,'INFOPLIST_KEY_CFBundleDisplayName: "1907+ Beta"')
    spec.write_text(s)

def verify(app):
    info=plistlib.loads((app/"Info.plist").read_bytes())
    assert info.get("InternalOfflineBeta") is True
    assert info.get("CFBundleDisplayName")=="1907+ Beta"
    # App Store Connect validates the packaged plist, not the XcodeGen source.
    assert set(info.get("UIDeviceFamily", [])) == {1, 2}, "Expected universal iPhone/iPad build"
    phone = {"UIInterfaceOrientationPortrait", "UIInterfaceOrientationLandscapeLeft",
             "UIInterfaceOrientationLandscapeRight"}
    tablet = phone | {"UIInterfaceOrientationPortraitUpsideDown"}
    assert set(info.get("UISupportedInterfaceOrientations", [])) == phone, "Missing iPhone orientations"
    assert set(info.get("UISupportedInterfaceOrientations~ipad", [])) == tablet, "Missing iPad multitasking orientations"
    assert not info.get("UIRequiresFullScreen", False), "Unexpected iPad full-screen restriction"
    for name in FILES:
        expected=(ROOT/"data"/name).read_bytes()
        assert (app/name).read_bytes()==expected, name
    snap=json.loads((app/"snapshot.json").read_bytes())
    assert snap["dataStatus"]["mode"]=="sample"
    assert all(m["id"].startswith("sample-") for m in snap["matches"])
    assert all(a["id"].startswith("sample-") and a["publisher"]=="1907+ sample" for a in snap["news"])
    assert not json.loads((app/"club-archive.json").read_bytes())
    assert not json.loads((app/"news-sources.json").read_bytes())["sources"]
    assert not json.loads((app/"broadcasts.json").read_bytes())["matches"]
    for p in app.rglob("*"):
        if p.is_file() and p.suffix.lower() in {".json",".svg",".html",".csv",".pdf",".jpg",".jpeg",".webp"}:
            assert p.parent==app and p.name in FILES, f"Unexpected content resource: {p.relative_to(app)}"
    print("Verified internal-only sample resources and identity")

def self_test():
    f=fixtures()
    assert set(f)==set(FILES)
    s=f["snapshot.json"]
    assert len(s["leagueTable"])==20 and len(s["championsTable"])==36
    assert s["standing"]["played"]==sum(m["competition"]=="Serie A" and m["homeScore"] is not None for m in s["matches"])
    assert len(f["women-football.json"]["matches"])==22
    assert len(f["women-football.json"]["table"])==12
    assert all(p["photoURL"] is None and p["name"].startswith("Sample ") for group in ("men","women") for p in f["club-rosters.json"][group])
    assert not f["news-sources.json"]["sources"] and not f["club-archive.json"]
    print("Synthetic fixture self-test passed")

if __name__=="__main__":
    p=argparse.ArgumentParser()
    p.add_argument("action",choices=("stage","verify","self-test"))
    p.add_argument("app",nargs="?",type=Path)
    a=p.parse_args()
    if a.action=="stage": self_test(); stage()
    elif a.action=="verify":
        if a.app is None: p.error("verify requires app path")
        verify(a.app)
    else: self_test()
