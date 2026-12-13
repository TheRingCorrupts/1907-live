#!/usr/bin/env python3
"""Build local-only, field-limited content candidates. No approval or deployment."""
import argparse
import hashlib
import json
from pathlib import Path
from editorial_candidate import project as editorial, encode

ROSTER_FIELDS=("number","name","position")
PROFILE_FIELDS=("nationality","countryCode","birthDate","sourceURL","birthSource")
COACH_FIELDS=("name","sourceURL","verifiedAt","role")
MATCH_FIELDS=("id","date","time","competition","home","away","homeScore","awayScore","venue","matchday","status","utcKickoff","stage")
TABLE_FIELDS=("position","team","played","won","drawn","lost","goalDifference","points")
def pick(row, fields):
    return {k:row[k] for k in fields if k in row}
def header(source):
    if source.get("schema")!=1 or type(source.get("revision")) is not int or source["revision"]<1:
        raise ValueError("Invalid source schema/revision")
    return pick(source,("schema","revision"))
def roster(source):
    out={**header(source),**pick(source,("menChecked","womenChecked"))}
    for team in ("men","women"):
        rows=source[team]
        if not 18<=len(rows)<=40 or len({x["number"] for x in rows})!=len(rows):
            raise ValueError("Incomplete roster")
        out[team]=[pick(x,ROSTER_FIELDS) | ({"profile":pick(x["profile"],PROFILE_FIELDS)} if x.get("profile") and x["profile"].get("sourceURL") else {}) for x in rows]
    if "coaches" in source:
        out["coaches"]={k:pick(v,COACH_FIELDS) for k,v in source["coaches"].items() if k in ("men","women")}
    return out
def women(source):
    out={**header(source),**pick(source,("season","tableAsOf","fixturesSource","standingsSource"))}
    out["matches"]=[pick(x,MATCH_FIELDS) for x in source["matches"]]
    out["table"]=[pick(x,TABLE_FIELDS) for x in source["table"]]
    if len(out["table"])!=12 or len([x for x in out["matches"] if x["competition"]=="Serie A Women"])!=22:
        raise ValueError("Incomplete women's football data")
    return out
def cup(source):
    return {**header(source),"season":source["season"],"matches":[pick(x,MATCH_FIELDS) for x in source["matches"] if x["competition"]=="Coppa Italia"]}
def broadcasts(source):
    return {**header(source),"matches":[pick(x,("date","home","away","competition","source")) | {"listings":[pick(y,("countries","region","services")) for y in x["listings"]]} for x in source["matches"]]}
def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("--source-root",type=Path,default=Path(__file__).resolve().parents[2])
    args=p.parse_args()
    out=Path(__file__).resolve().parent/"dist-content-review"
    out.mkdir(exist_ok=True)
    records=[]
    for name,file,project in [("editorial","snapshot.json",editorial),("cup","snapshot.json",cup),("club-rosters","club-rosters.json",roster),("women-football","women-football.json",women),("broadcasts","broadcasts.json",broadcasts)]:
        raw=(args.source_root/"data"/file).read_bytes()
        value=project(json.loads(raw))
        payload=encode(value)
        (out/(name+".json")).write_bytes(payload)
        records.append({"dataset":name,"source":file,"sourceSha256":hashlib.sha256(raw).hexdigest(),"sha256":hashlib.sha256(payload).hexdigest(),"revision":value["revision"],"status":"pending_review"})
    receipt={"schema":1,"published":False,"datasets":records}
    (out/"review.json").write_bytes(encode(receipt))
    print(json.dumps(receipt,indent=2))
    print("Local only. No rights or freshness approval; no uploads.")
if __name__=="__main__":
    main()
