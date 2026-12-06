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
assert merge_comp(d,"CL","UEFA Champions League","championsTable",36,standings,{"matches":matches},2026)==9
knockout=next(m for m in d["matches"] if m["id"]=="fd-9")
assert knockout["stage"]=="LAST_16" and knockout["matchday"] is None
print("Knockout sync regression passed")
