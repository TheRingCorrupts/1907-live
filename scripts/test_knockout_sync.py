"""Synthetic provider payload: no upstream calls."""
import copy,json
from pathlib import Path
from sync_football import merge_comp
root=Path(__file__).resolve().parents[1]
d=json.loads((root/"data/snapshot.json").read_text())
rows=d["championsTable"]
season={"startDate":"2026-07-01"}
table=[dict(position=r["position"],team={"id":i+1,"name":r["team"]},points=r["points"],playedGames=r["played"],won=r["won"],draw=r["drawn"],lost=r["lost"],goalDifference=r["goalDifference"]) for i,r in enumerate(rows)]
como=next(r["team"]["id"] for r in table if r["team"]["name"]=="Como")
rival=2 if como==1 else 1
def fixture(i,stage,opponent):
    return dict(id=i,season=season,utcDate="2027-02-17T20:00:00Z",status="TIMED",stage=stage,homeTeam={"id":como},awayTeam={"id":opponent},matchday=i)
matches=[fixture(i,"LEAGUE_STAGE",rival) for i in range(1,9)]+[fixture(9,"LAST_16",rival),fixture(10,"LAST_16",None)]
standings={"season":season,"standings":[{"type":"TOTAL","table":table}]}
# Add exact prior fixture data, a stale date and an explicit new provider venue.
for i, date in ((1,"2027-02-17"), (2,"2027-02-16"), (3,"2027-02-17")):
    d["matches"].append(dict(id=f"prior-{i}",providerMatchID=i,competition="UEFA Champions League",
        home="Como",away=table[rival-1]["team"]["name"],date=date,matchday=i,
        stage="LEAGUE_STAGE",venue="Known Ground"))
matches[2]["venue"]="New Ground"
assert merge_comp(d,"CL","UEFA Champions League","championsTable",36,standings,{"matches":matches},2026)==9
by_id={m["id"]:m for m in d["matches"]}
# Existing fixtures in the real snapshot have no synthetic provider ids; added rows match by id.
assert by_id["fd-1"]["venue"]=="Known Ground"
assert by_id["fd-2"]["venue"]==""
assert by_id["fd-3"]["venue"]=="New Ground"
knockout=next(m for m in d["matches"] if m["id"]=="fd-9")
assert knockout["stage"]=="LAST_16" and knockout["matchday"] is None
print("Knockout sync regression passed")
