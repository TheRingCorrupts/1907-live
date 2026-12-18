"""Opt-in Football-Data.org adapter. No raw API responses or tokens in logs."""
import argparse
import copy
import json
import os
import re
import sys
import time
import urllib.request
from urllib.error import HTTPError, URLError
from pathlib import Path
from datetime import datetime, timezone
from zoneinfo import ZoneInfo
from validate_snapshot import validate, require

BASE = "https://api.football-data.org/v4"
COMPS = (("SA", "Serie A", "leagueTable", 20), ("CL", "UEFA Champions League", "championsTable", 36))
# Keep canonical display/crest keys separate from stable provider IDs.
ALIASES = {"internazionale": "Inter", "inter milano": "Inter", "inter milan": "Inter",
           "ac milan": "Milan", "as roma": "Roma", "ssc napoli": "Napoli",
           "paris sg": "Paris Saint-Germain", "psg": "Paris Saint-Germain",
           "bayern munchen": "Bayern Munich", "bayern münchen": "Bayern Munich",
           "leipzig": "RB Leipzig", "aek": "AEK Athens", "lens": "Lens",
           "betis": "Real Betis", "sporting": "Sporting CP", "man city": "Manchester City",
           "man united": "Manchester United", "man utd": "Manchester United",
           "rc lens": "Lens", "racing club de lens": "Lens", "pae aek": "AEK Athens",
           "aek athens fc": "AEK Athens", "barça": "Barcelona", "fc barcelona": "Barcelona",
           "real madrid cf": "Real Madrid", "liverpool fc": "Liverpool", "arsenal fc": "Arsenal",
           "manchester city fc": "Manchester City", "club brugge kv": "Club Brugge"}
def norm(s):
    return re.sub(r"[^\w]+", " ", s.casefold()).strip()
def team_label(t, known):
    names = [t.get(k) for k in ("shortName","name") if t.get(k)]
    if any(re.search(r"\bcomo\b", n.casefold()) for n in names):
        return "Como"
    for n in names:
        key = norm(n)
        if key in ALIASES:
            return ALIASES[key]
        for old in known:
            if key == norm(old):
                return old
    require(bool(names), "Missing team name")
    return names[0]

def get(path, token):
    # All requests are HTTPS; never print request headers or provider response bodies.
    req = urllib.request.Request(BASE + path, headers={"X-Auth-Token": token, "Accept": "application/json"})
    try:
        with urllib.request.urlopen(req, timeout=30) as resp:
            body = json.load(resp)
    except HTTPError as exc:
        raise RuntimeError("Football-Data.org HTTP " + str(exc.code) + " at " + path) from None
    except URLError:
        raise RuntimeError("Football-Data.org connection failed") from None
    time.sleep(6.5)
    return body

def rows_from(payload, size, known, year):
    require(str(payload["season"]["startDate"])[:4] == str(year), "Wrong standings season")
    totals = [s["table"] for s in payload["standings"] if s["type"] == "TOTAL" and len(s["table"]) == size]
    require(len(totals) == 1, "No complete league-phase table")
    rows = []
    labels = {}
    for r in totals[0]:
        tid = r["team"]["id"]
        label = team_label(r["team"], known)
        labels[tid] = label
        rows.append(dict(position=r["position"],team=label,providerTeamID=tid,points=r["points"],played=r["playedGames"],
                         won=r["won"],drawn=r["draw"],lost=r["lost"],goalDifference=r["goalDifference"]))
        crest = r["team"].get("crest")
        if isinstance(crest, str) and crest.startswith("https://crests.football-data.org/"):
            rows[-1]["crestURL"] = crest
    require(len(set(labels.values())) == size, "Duplicate canonical team labels")
    ids = [k for k,v in labels.items() if v == "Como"]
    require(len(ids) == 1, "Como missing or ambiguous")
    return sorted(rows, key=lambda r:r["position"]), labels, ids[0]

def merge_comp(d, code, name, key, size, standings, payload, year):
    known = set(d.get("teamCrests", {}))
    known.update(r["team"] for r in d.get(key, []))
    rows, labels, como = rows_from(standings,size,known,year)
    old = [m for m in d["matches"] if m["competition"] == name]
    out = []
    league_stages = {"LEAGUE_STAGE", "GROUP_STAGE"}
    knockout_stages = {"PLAYOFFS", "PLAYOFF_ROUND_1", "PLAYOFF_ROUND_2", "LAST_16", "QUARTER_FINALS", "SEMI_FINALS", "FINAL"}
    league_count = 0
    for m in payload["matches"]:
        require(str(m["season"]["startDate"])[:4] == str(year), "Wrong fixture season")
        h, a = (m.get("homeTeam") or {}).get("id"), (m.get("awayTeam") or {}).get("id")
        if como not in (h,a):
            continue
        league_phase = m.get("stage") in league_stages
        if code == "CL":
            knockout = m.get("stage") in knockout_stages
            if knockout and (h is None or a is None):
                continue
            require(league_phase or knockout, "Unexpected Champions League stage")
        if code != "CL" or league_phase:
            league_count += 1
        require(h in labels and a in labels, "Unknown fixture team")
        local = datetime.fromisoformat(m["utcDate"].replace("Z","+00:00")).astimezone(ZoneInfo("Europe/Rome"))
        status = m["status"]
        require(status in ("SCHEDULED","TIMED","IN_PLAY","PAUSED","FINISHED","POSTPONED","SUSPENDED","CANCELLED"), "Unsupported match status: " + status)
        previous = next((p for p in old if p.get("providerMatchID") == m["id"]), None)
        if previous is None:
            previous = next((p for p in old if p["home"] == labels[h] and p["away"] == labels[a] and p.get("matchday") == m.get("matchday") and (code != "CL" or (p.get("stage", "LEAGUE_STAGE") in league_stages if league_phase else p.get("stage") == m.get("stage") and p["date"] == local.date().isoformat()))), None)
        match = dict(id="fd-"+str(m["id"]),providerMatchID=m["id"],homeTeamID=h,awayTeamID=a,
                     date=local.date().isoformat(),time=local.strftime("%H:%M") if status != "SCHEDULED" else "TBD",
                     utcKickoff=m["utcDate"] if status != "SCHEDULED" else None,
                     status=status,competition=name,home=labels[h],away=labels[a],
                     venue=m.get("venue") or "",matchday=None if code == "CL" and not league_phase else m.get("matchday"),stage=m.get("stage"))
        # A missing venue in the competition feed is not a stadium change.
        # Restore only the same fixture on the same local date.
        if not str(match["venue"]).strip() and previous and (
            previous.get("home") == match["home"] and previous.get("away") == match["away"]
            and previous.get("date") == match["date"] and previous.get("matchday") == match["matchday"]
            and (previous.get("providerMatchID") is None or previous.get("providerMatchID") == match["providerMatchID"])
            and (previous.get("stage") is None or previous.get("stage") == match["stage"])
        ):
            match["venue"] = (previous.get("venue") or "").strip()
        if status == "FINISHED":
            score = m["score"]["fullTime"]
            require(type(score["home"]) is int and type(score["away"]) is int, "Finished game without score")
            match.update(homeScore=score["home"],awayScore=score["away"])
            if previous and previous.get("details") and previous.get("homeScore")==score["home"] and previous.get("awayScore")==score["away"] and previous["date"]==match["date"]:
                # Preserve separately attributed existing report only on exact identity and score match.
                match["details"]=previous["details"]
        out.append(match)
    require(league_count == (38 if code=="SA" else 8) and len({m["id"] for m in out}) == len(out), "Incomplete or duplicate league-phase schedule: " + code)
    if code == "CL":
        require(len(out) <= 17, "Unexpected number of knockout fixtures")
        known_knockouts = {m["providerMatchID"] for m in old if m.get("stage") in knockout_stages and m.get("providerMatchID") is not None}
        require(known_knockouts.issubset({m["providerMatchID"] for m in out}), "Previously confirmed knockout fixture missing")
    d["matches"] = [m for m in d["matches"] if m["competition"] != name] + out
    d[key]=rows
    if code == "SA":
        c=next(r for r in rows if r["team"]=="Como")
        d["standing"]={k:c[k] for k in ("position","played","points","won","drawn","lost")}
    else:
        d["championsTableAsOf"]=datetime.now(ZoneInfo("Europe/Rome")).date().isoformat()
    return len(out)

def run():
    p=argparse.ArgumentParser()
    p.add_argument("--snapshot",default="data/snapshot.json")
    p.add_argument("--publish",action="store_true")
    args=p.parse_args()
    token=os.environ.get("FOOTBALL_DATA_TOKEN")
    require(bool(token), "FOOTBALL_DATA_TOKEN is not configured")
    path=Path(args.snapshot)
    original=json.loads(path.read_text())
    year=int(original["season"].split("/")[0])
    d=copy.deepcopy(original)
    for code,name,key,size in COMPS:
        standings=get("/competitions/"+code+"/standings?season="+str(year),token)
        matches=get("/competitions/"+code+"/matches?season="+str(year),token)
        count=merge_comp(d,code,name,key,size,standings,matches,year)
        print(code + ": complete candidate fixture and standings data, " + str(count) + " Como fixtures")
    d["matches"].sort(key=lambda m:(m["date"],m["id"]))
    d["revision"]=original["revision"]+1
    d["asOf"]=datetime.now(ZoneInfo("Europe/Rome")).date().isoformat()
    d["dataStatus"]={"mode":"provider","provider":"Football-Data.org","footballUpdatedAt":datetime.now(timezone.utc).isoformat(),
                     "playerStatsStatus":"unverified","newsStatus":"editorial"}
    validate(d)
    if args.publish:
        require(os.environ.get("ALLOW_PROVIDER_PUBLICATION")=="true","Publication permission not confirmed")
        tmp=path.with_suffix(".tmp")
        tmp.write_text(json.dumps(d,ensure_ascii=False,indent=2)+"\n")
        tmp.replace(path)
        print("Validated candidate saved; workflow may commit it.")
    else:
        print("Dry run passed structural checks. No data written or published. Independent cross-check still required.")

if __name__=="__main__":
    try:
        run()
    except Exception as exc:
        # Never output provider bodies or credentials.
        print("Sync rejected: "+str(exc),file=sys.stderr)
        sys.exit(1)
