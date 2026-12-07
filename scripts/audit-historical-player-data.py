"""Read-only historical data audit. No player data published, no production credentials."""
import hashlib, json, lzma, pathlib, re, sqlite3, tempfile, urllib.request, unicodedata
from collections import Counter
ROOT=pathlib.Path(__file__).resolve().parents[1]
REPO="https://github.com/fm-devlab/11footy-dataset/releases/download/11footy-2026-11-10/"
def fetch(name,limit):
    req=urllib.request.Request(REPO+name,headers={"User-Agent":"1907-plus-history-audit"})
    with urllib.request.urlopen(req,timeout=60) as response:
        data=response.read(limit+1)
    if len(data)>limit: raise ValueError("asset exceeds limit")
    return data
def normalized(s):
    return "".join(c for c in unicodedata.normalize("NFKD",s or "").lower() if c.isalnum() and not unicodedata.combining(c))
def db(name,folder,hashes):
    data=fetch(name,64*1024*1024)
    if hashes.get(name)!=hashlib.sha256(data).hexdigest(): raise ValueError("asset checksum mismatch")
    output=folder/name.removesuffix(".xz")
    with lzma.LZMAFile(__import__("io").BytesIO(data)) as f, output.open("wb") as w:
        total=0
        while chunk:=f.read(1024*1024):
            total+=len(chunk)
            if total>1024*1024*1024: raise ValueError("uncompressed asset exceeds limit")
            w.write(chunk)
    con=sqlite3.connect(output.as_uri()+"?mode=ro&immutable=1",uri=True)
    con.row_factory=sqlite3.Row
    con.execute("PRAGMA trusted_schema=OFF")
    return con
def audit(con,players,scope):
    if con.execute("SELECT COUNT(*) FROM seasons WHERE season=?",(int(scope["season"][:4]),)).fetchone()[0]==0:
        return {"season":scope["season"],"competition":scope["competition"],"expected":scope["expected"],"status":"season_not_available","matchedScores":0,"lineups":0}
    # Join team names through the public match database, not inferred player identities.
    teams=con.execute("SELECT team_id,name FROM teams").fetchall()
    como=[r["team_id"] for r in teams if normalized(r["name"]) in {"como","como1907","calciocomo","calciocomo1907","comocalcio","comocalcio1907","comofc"}]
    if len(como)!=1: raise ValueError("ambiguous Como identity")
    tid=como[0]
    matches=con.execute("SELECT m.* FROM matches m JOIN seasons s ON m.season_id=s.season_id WHERE s.season=? AND (m.home_team_id=? OR m.away_team_id=?)",(int(scope["season"][:4]),tid,tid)).fetchall()
    refs={m["date"]:m for m in scope["matches"]}
    matched=0
    lineups=0
    complete_minutes=0
    complete_goals=0
    complete_assists=0
    player_ids=set()
    roster=json.loads((ROOT/"data/club-rosters.json").read_text())["men"]
    name_index={}
    for p in players.execute("SELECT player_id,name,birth_date FROM players"):
        name_index[p["player_id"]]=(normalized(p["name"]),p["birth_date"])
    for m in matches:
        ref=refs.get(m["local_date"])
        home=m["home_team_id"]==tid
        if not ref or home!=(ref["home"]=="Como 1907") or m["home_goals"]!=ref["scoreHome"] or m["away_goals"]!=ref["scoreAway"]: continue
        matched+=1
        rows=con.execute("SELECT * FROM match_players WHERE match_id=? AND team_id=?",(m["match_id"],tid)).fetchall()
        active=[p for p in rows if p["started"]==1 or (p["minute_on"] is not None and p["minute_on"]>=0 and p["on_bench"]==1) or (p["minutes_played"] or 0)>0]
        if len({p["player_id"] for p in rows})!=len(rows) or sum(p["started"]==1 for p in rows)!=11 or not 11<=len(active)<=16: continue
        lineups+=1
        player_ids.update(p["player_id"] for p in active)
        stats={p["player_id"]:p for p in con.execute("SELECT * FROM player_match_statistics WHERE match_id=? AND team_id=?",(m["match_id"],tid))}
        if all(p["minutes_played"] is not None for p in active):complete_minutes+=1
        if all(p["player_id"] in stats and stats[p["player_id"]]["goals"] is not None for p in active):complete_goals+=1
        if all(p["player_id"] in stats and stats[p["player_id"]]["assists"] is not None for p in active):complete_assists+=1
    mapped=0
    for p in roster:
        name=normalized(p["name"]); birth=p.get("profile",{}).get("birthDate")
        candidates=[pid for pid in player_ids if name_index.get(pid)==(name,birth) and birth]
        if len(candidates)==1:mapped+=1
    return {"season":scope["season"],"competition":scope["competition"],"expected":len(refs),"matchedScores":matched,"lineups":lineups,"completeMinutes":complete_minutes,"completeGoals":complete_goals,"completeAssists":complete_assists,"strictRosterMatches":mapped,"coachData":False}
def main():
    hashes={}
    for line in fetch("SHA256SUMS",100000).decode().splitlines():
        m=re.fullmatch(r"([a-f0-9]{64})\s+\*?([^\s]+)",line.strip())
        if m:hashes[m[2]]=m[1]
    archive=json.loads((ROOT/"data/historical-como-fixtures.json").read_text())
    with tempfile.TemporaryDirectory() as tmp:
        folder=pathlib.Path(tmp)
        players=db("players.db.xz",folder,hashes)
        for league,asset in [("Serie B","italy.serie-b.db.xz"),("Serie A","italy.serie-a.db.xz")]:
            con=db(asset,folder,hashes)
            for label, conn in [(league,con),("players",players)]:
                tables=conn.execute("SELECT name FROM sqlite_master WHERE type='table' ORDER BY name").fetchall()
                schema={t[0]:[x[1] for x in conn.execute('PRAGMA table_info("'+t[0].replace('"','""')+'")')] for t in tables}
                print("HISTORY_SCHEMA "+json.dumps({"db":label,"tables":schema}),flush=True)
            print("COMO_TEAM_CANDIDATES "+json.dumps({"league":league,"teams":[dict(t) for t in con.execute("SELECT team_id,name FROM teams WHERE lower(name) LIKE '%como%'")]}),flush=True)
            print("HISTORY_SEASONS "+json.dumps({"league":league,"rows":[dict(s) for s in con.execute("SELECT * FROM seasons LIMIT 50")]}),flush=True)
            for scope in archive["scopes"]:
                if scope["competition"]==league:
                    try:print("PLAYER_HISTORY_AUDIT "+json.dumps(audit(con,players,scope)),flush=True)
                    except (ValueError,sqlite3.Error,IndexError) as e:print("HISTORY_AUDIT_BLOCKED "+json.dumps({"season":scope["season"],"league":league,"reason":str(e)}),flush=True)
            con.close()
        players.close()
if __name__=="__main__":main()
