"""Build an isolated 2024/25 candidate archive. Do not combine with live totals."""
import hashlib, json, pathlib, sys, tempfile, re
from collections import Counter
from runpy import run_path
_helpers=run_path(str(pathlib.Path(__file__).with_name("audit-historical-player-data.py")))
ROOT,db,fetch,normalized=(_helpers[k] for k in ("ROOT","db","fetch","normalized"))
def require(condition,message):
    if not condition: raise ValueError(message)
def candidate(con,people,scope,roster):
    team_ids=[x[0] for x in con.execute("SELECT team_id FROM teams WHERE name='Como'")]
    require(len(team_ids)==1,"Como identity not unique")
    tid=team_ids[0]
    matches=con.execute("SELECT m.* FROM matches m JOIN seasons s ON m.season_id=s.season_id WHERE s.season=2024 AND (m.home_team_id=? OR m.away_team_id=?)",(tid,tid)).fetchall()
    refs={m["date"]:m for m in scope["matches"]}
    require(len(matches)==len(refs)==38,"historical fixture coverage mismatch")
    profiles={p["player_id"]:dict(p) for p in people.execute("SELECT player_id,name,short_name,birth_date FROM players")}
    rows_out=[]; seen=set(); ids=set(); differences=Counter()
    for m in sorted(matches,key=lambda m:m["local_date"]):
        date=m["local_date"]; ref=refs.get(date); home=m["home_team_id"]==tid
        require(date not in seen and ref and home==(ref["home"]=="Como 1907") and m["home_goals"]==ref["scoreHome"] and m["away_goals"]==ref["scoreAway"],"historical score/date/side mismatch")
        seen.add(date)
        lines=con.execute("SELECT * FROM match_players WHERE match_id=? AND team_id=?",(m["match_id"],tid)).fetchall()
        stats_rows=con.execute("SELECT * FROM player_match_statistics WHERE match_id=? AND team_id=?",(m["match_id"],tid)).fetchall()
        stats={p["player_id"]:p for p in stats_rows}
        require(len(lines)==len({p["player_id"] for p in lines}) and len(stats)==len(stats_rows),"duplicate player record")
        active=[p for p in lines if p["started"]==1 or (p["minute_on"] is not None and p["minute_on"]>=0 and p["on_bench"]==1) or (p["minutes_played"] or 0)>0]
        require(sum(p["started"]==1 for p in active)==11 and 11<=len(active)<=16,"invalid participation count")
        pids={p["player_id"] for p in active}
        explicit={p["player_id"] for p in stats_rows if p["appeared"]==1 or p["came_on"]==1 or (p["minutes_played"] or 0)>0}
        require(not (explicit-pids),"independent participation rows disagree")
        goals_against=m["away_goals"] if home else m["home_goals"]
        data=[]
        for p in active:
            pid=p["player_id"]; s=stats.get(pid); mins=p["minutes_played"]
            require(pid in profiles and s is not None,"missing player profile or statistics")
            require(type(mins) is int and 0<=mins<=120 and (p["started"]!=1 or mins>0),"invalid minutes")
            for key in ["goals","assists"]:require(type(s[key]) is int and 0<=s[key]<=20,"missing core scoring metric")
            if s["minutes_played"] is not None and s["minutes_played"]!=mins: differences["minutes"]+=1
            ids.add(pid)
            data.append({"sourcePlayerId":pid,"started":p["started"]==1,"minutes":mins,"goals":s["goals"],"assists":s["assists"],"cleanSheets":int(mins>=60 and goals_against==0)})
        rows_out.append({"date":date,"sourceMatchId":m["match_id"],"home":home,"opponent":ref["away"] if home else ref["home"],"goalsFor":m["home_goals"] if home else m["away_goals"],"goalsAgainst":goals_against,"players":data})
    require(seen==set(refs),"incomplete archive")
    # Keep provider IDs separate. Never guess a cross-provider ID or assign zeros to unmatched players.
    matches_by_roster=[]
    for p in roster:
        name=normalized(p["name"]); birth=p.get("profile",{}).get("birthDate")
        candidates=[pid for pid in ids if birth and profiles[pid]["birth_date"]==birth and name in {normalized(profiles[pid]["name"]),normalized(profiles[pid]["short_name"])}]
        if len(candidates)==1:matches_by_roster.append({"name":p["name"],"birthDate":birth,"sourcePlayerId":candidates[0]})
    require(len({x["sourcePlayerId"] for x in matches_by_roster})==len(matches_by_roster),"identity collision")
    require(len(matches_by_roster)>=7,"fewer identities than verified audit")
    return {"schema":1,"status":"private_candidate_not_public","season":"2024/2025","competition":"Serie A","expected":38,"covered":38,"source":{"name":"11footy","release":"11footy-2026-11-10","license":"CC BY-NC 4.0","url":"https://github.com/fm-devlab/11footy-dataset","reference":"OpenFootball","referenceBlobSHA":scope["sourceBlobSHA"],"changes":"Como fixtures and participating player metrics extracted; clean sheets calculated from match score and minutes."},"players":[{"sourcePlayerId":i,"name":profiles[i]["name"],"birthDate":profiles[i]["birth_date"]} for i in sorted(ids)],"rosterCandidates":matches_by_roster,"matches":rows_out,"diagnostics":dict(differences),"coachRecords":[]}
def main():
    if len(sys.argv)!=2: raise SystemExit("output path required")
    archive=json.loads((ROOT/"data/historical-como-fixtures.json").read_text())
    scope=next(s for s in archive["scopes"] if s["season"]=="2024/2025" and s["competition"]=="Serie A")
    roster=json.loads((ROOT/"data/club-rosters.json").read_text())["men"]
    hashes={}
    for line in fetch("SHA256SUMS",100000).decode().splitlines():
        m=re.fullmatch(r"([a-f0-9]{64})\s+\*?([^\s]+)",line.strip())
        if m:hashes[m[2]]=m[1]
    with tempfile.TemporaryDirectory() as tmp:
        folder=pathlib.Path(tmp)
        people=db("players.db.xz",folder,hashes)
        con=db("italy.serie-a.db.xz",folder,hashes)
        out=candidate(con,people,scope,roster)
        con.close();people.close()
    with pathlib.Path(sys.argv[1]).open("x",encoding="utf-8") as f:json.dump(out,f,ensure_ascii=False,separators=(",",":"))
    print("HISTORY_CANDIDATE "+json.dumps({"covered":out["covered"],"players":len(out["players"]),"participations":sum(len(m["players"]) for m in out["matches"]),"mapped":len(out["rosterCandidates"]),"diagnostics":out["diagnostics"],"coaches":0}))
if __name__=="__main__":main()
