#!/usr/bin/env python3
"""Stage a separate Serie A factual candidate, never publish or change clients.

Only two fixed upstream GETs; no raw provider response retained. The candidate
is not a rights approval and does not replace the mixed app snapshot.
"""
import argparse
from datetime import datetime, timezone, date
import hashlib
import json
import os
from pathlib import Path
import re
import shutil
import urllib.request

from prepare import HEADERS, unique_keys, reject_constant
from verify_bootstrap import NoRedirect

ROOT = Path(__file__).resolve().parent
LIMIT = 2_000_000
ORIGINS = {
    "adapter": "https://api.1907plus.com/serie-a",
    "provider": "https://api.football-data.org/v4/competitions/SA",
}
STATUS = {"SCHEDULED", "TIMED", "IN_PLAY", "PAUSED", "FINISHED",
          "POSTPONED", "SUSPENDED", "CANCELLED"}


def require(ok, message):
    if not ok:
        raise ValueError(message)


def integer(value, low=0, high=2**31-1):
    require(type(value) is int and low <= value <= high, "invalid integer field")
    return value


def name(value):
    require(isinstance(value, str) and 0 < len(value) <= 120
            and value == value.strip() and not any(ord(c) < 32 or ord(c) == 127 for c in value)
            and "://" not in value and "<" not in value and ">" not in value,
            "invalid team name")
    return value


def team(raw):
    result = {"id": integer(raw["id"], 1), "name": name(raw["name"])}
    if raw.get("shortName") is not None:
        result["shortName"] = name(raw["shortName"])
    return result


def season(raw, year):
    value = raw["startDate"]
    require(isinstance(value, str) and re.fullmatch(r"[0-9]{4}-[0-9]{2}-[0-9]{2}", value)
            and date.fromisoformat(value).year == year, "unexpected season")
    return {"startDate": value}


def utc(value):
    require(isinstance(value, str) and re.fullmatch(r"[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}Z", value),
            "invalid UTC kickoff")
    datetime.fromisoformat(value.replace("Z", "+00:00"))
    return value


def is_como(t):
    return any("como" in re.findall(r"[^\W\d_]+", t.get(k, "").lower())
               for k in ("name", "shortName"))


def project(table_doc, fixture_doc, year):
    current = season(table_doc["season"], year)
    totals = [s for s in table_doc["standings"] if s.get("type") == "TOTAL"]
    require(len(totals) == 1 and len(totals[0]["table"]) == 20,
            "Serie A total table incomplete")
    rows = []
    for raw in totals[0]["table"]:
        row = {"team": team(raw["team"]), "position": integer(raw["position"], 1, 20)}
        for key in ("playedGames", "won", "draw", "lost"):
            row[key] = integer(raw[key], 0, 38)
        row["points"] = integer(raw["points"], -200, 200)
        row["goalDifference"] = integer(raw["goalDifference"], -500, 500)
        require(row["playedGames"] == row["won"] + row["draw"] + row["lost"],
                "inconsistent table row")
        rows.append(row)
    require({r["position"] for r in rows} == set(range(1, 21)), "duplicate/missing positions")
    teams = {r["team"]["id"]: r["team"] for r in rows}
    require(len(teams) == 20, "duplicate team IDs")
    como = [r for r in rows if is_como(r["team"])]
    require(len(como) == 1, "Como missing or duplicated")
    como = como[0]
    cid = como["team"]["id"]
    matches = []
    for raw in fixture_doc["matches"]:
        h, a = raw["homeTeam"]["id"], raw["awayTeam"]["id"]
        if cid not in (h, a):
            continue
        require(type(h) is int and type(a) is int and h in teams and a in teams and h != a,
                "unknown fixture team")
        require(season(raw["season"], year) == current, "fixture season mismatch")
        status = raw["status"]
        require(status in STATUS, "unknown match status")
        day = integer(raw["matchday"], 1, 38)
        # Keep the existing app's team identity mapping; omit all graphics,
        # event details, commentary and live partial scores from this package.
        stage = raw.get("stage")
        require(stage in (None, "REGULAR_SEASON"), "unexpected Serie A stage")
        full = (raw.get("score") or {}).get("fullTime") or {}
        hs = integer(full.get("home"), 0, 100) if status == "FINISHED" else None
        aw = integer(full.get("away"), 0, 100) if status == "FINISHED" else None
        match = {"id": integer(raw["id"], 1), "season": current,
                 "utcDate": utc(raw["utcDate"]), "status": status, "matchday": day,
                 "homeTeam": teams[h], "awayTeam": teams[a],
                 "score": {"fullTime": {"home": hs, "away": aw}}}
        if stage:
            match["stage"] = stage
        matches.append(match)
    require(len(matches) == 38 and {m["matchday"] for m in matches} == set(range(1, 39))
            and len({m["id"] for m in matches}) == 38, "Como fixtures incomplete or duplicated")
    opponents = {(m["homeTeam"]["id"], m["awayTeam"]["id"]) for m in matches}
    expected = {(cid, t) for t in teams if t != cid} | {(t, cid) for t in teams if t != cid}
    require(opponents == expected, "home/away fixture coverage mismatch")
    w = d = l = 0
    for m in matches:
        if m["status"] != "FINISHED":
            continue
        score = m["score"]["fullTime"]
        own, other = (score["home"], score["away"]) if m["homeTeam"]["id"] == cid else (score["away"], score["home"])
        w += own > other
        d += own == other
        l += own < other
    require((w,d,l) == (como["won"],como["draw"],como["lost"]),
            "Como fixtures and standings disagree; retry after provider settles")
    return {"season": current, "standings": [{"type": "TOTAL",
             "table": sorted(rows, key=lambda x:x["position"])}]}, {"matches": sorted(matches, key=lambda x:x["matchday"])}


def fetch(source, path, token=None):
    require(source in ORIGINS and path in ("standings", "matches"), "unsupported source/path")
    url = ORIGINS[source] + "/" + path
    headers = {"Accept":"application/json","User-Agent":"1907Plus-factual-candidate/1.0"}
    if source == "provider":
        require(isinstance(token,str) and bool(token.strip()), "FOOTBALL_DATA_TOKEN required")
        headers["X-Auth-Token"] = token
    opener = urllib.request.build_opener(NoRedirect())
    with opener.open(urllib.request.Request(url,headers=headers),timeout=20) as res:
        require(res.geturl() == url and res.status == 200, "unexpected upstream response")
        raw = res.read(LIMIT+1)
        require(len(raw) <= LIMIT, "upstream response too large")
    return json.loads(raw,object_pairs_hook=unique_keys,parse_constant=reject_constant)


def encoded(value):
    return (json.dumps(value,ensure_ascii=False,sort_keys=True,indent=2)+"\n").encode()


def stage(table_doc, fixtures_doc, year, source, dest, observed_at):
    require(source in ORIGINS, "invalid source")
    standings, fixtures = project(table_doc, fixtures_doc, year)
    require(not dest.exists() and not dest.is_symlink(), "candidate directory exists")
    assets = {"v1/serie-a/standings.json": encoded(standings),
              "v1/serie-a/matches.json": encoded(fixtures)}
    manifest = {"schema":1,"kind":"serie-a-factual-candidate","seasonStartYear":year,
                "source":ORIGINS[source],"observedAt":observed_at,
                "attribution":"Football data provided by the Football-Data.org API",
                "files":{path:{"bytes":len(raw),"sha256":hashlib.sha256(raw).hexdigest()}
                         for path,raw in sorted(assets.items())}}
    dest.mkdir()
    try:
        for path,raw in assets.items():
            f=dest/path
            f.parent.mkdir(parents=True,exist_ok=True)
            f.write_bytes(raw)
        (dest/"manifest.json").write_bytes(encoded(manifest))
        (dest/"_headers").write_text(HEADERS)
    except Exception:
        shutil.rmtree(dest)
        raise
    return manifest


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--season",type=int,required=True)
    parser.add_argument("--source",choices=tuple(ORIGINS),default="adapter")
    args=parser.parse_args()
    require(2000 <= args.season <= datetime.now(timezone.utc).year, "invalid season")
    dest=ROOT/"dist-factual"
    require(not dest.exists() and not dest.is_symlink(), "candidate directory already exists")
    token=os.environ.get("FOOTBALL_DATA_TOKEN") if args.source=="provider" else None
    t=fetch(args.source,"standings",token)
    m=fetch(args.source,"matches",token)
    manifest=stage(t,m,args.season,args.source,dest,datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"))
    print("Validated 20 standings rows and 38 Como league fixtures.")
    print("Source:",manifest["source"])
    print("Candidate manifest SHA256:",hashlib.sha256((dest/"manifest.json").read_bytes()).hexdigest())
    print("Local only. No rights approval, deployment, live-score change or client cutover.")


if __name__=="__main__":
    main()
