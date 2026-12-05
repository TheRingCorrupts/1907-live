"""Validate published app data. Structural checks are not independent fact checks."""
import json
import sys
from pathlib import Path
from datetime import date

def require(condition, message):
    if not condition:
        raise ValueError(message)

def validate(d):
    require(d["schema"] == 1, "Unsupported schema")
    require(isinstance(d["revision"], int) and d["revision"] >= 1, "Bad revision")
    date.fromisoformat(d["asOf"])
    matches = d["matches"]
    require(len(matches) > 0 and len({m["id"] for m in matches}) == len(matches), "Duplicate or empty match IDs")
    require(len({p["number"] for p in d["players"]}) == len(d["players"]), "Duplicate shirt numbers")
    for m in matches:
        date.fromisoformat(m["date"])
        require((m["home"] == "Como") != (m["away"] == "Como"), "Not a Como fixture")
        h, a = m.get("homeScore"), m.get("awayScore")
        require((h is None) == (a is None), "Partial score")
        require(h is None or all(type(v) is int and v >= 0 for v in (h, a)), "Invalid score")
        report = m.get("details")
        if report:
            require(h is not None, "Report on unfinished fixture")
            require(len(report["comoXI"]) == 11 and len(set(report["comoXI"])) == 11, "Invalid starting XI")
            require(all(0 <= v <= 10 for v in (report.get("ratings") or {}).values()), "Invalid rating")
    for comp, key, size in (("Serie A", "leagueTable", 20), ("UEFA Champions League", "championsTable", 36)):
        rows = d.get(key)
        if rows is None:
            continue
        require(len(rows) == size and len({r["team"] for r in rows}) == size, "Incomplete table: " + comp)
        require([r["position"] for r in rows] == list(range(1, size + 1)), "Invalid positions")
        for r in rows:
            require(r["played"] == r["won"] + r["drawn"] + r["lost"], "Inconsistent games played")
        como = next(r for r in rows if r["team"] == "Como")
        played = [m for m in matches if m["competition"] == comp and m.get("homeScore") is not None]
        if comp == "UEFA Champions League":
            played = [m for m in played if m.get("stage", "LEAGUE_STAGE") in ("LEAGUE_STAGE", "GROUP_STAGE")]
        goals = [(m["homeScore"], m["awayScore"]) if m["home"] == "Como" else (m["awayScore"], m["homeScore"]) for m in played]
        require(len(goals) == como["played"], "Como played count mismatch: " + comp)
        require(sum(h > a for h,a in goals) == como["won"], "Como wins mismatch")
        require(sum(h == a for h,a in goals) == como["drawn"], "Como draws mismatch")
        require(sum(h < a for h,a in goals) == como["lost"], "Como losses mismatch")
        require(sum(h-a for h,a in goals) == como["goalDifference"], "Como goal difference mismatch")
        if comp == "Serie A":
            require(all(d["standing"][k] == como[k] for k in ("position","played","points","won","drawn","lost")), "Home standing mismatch")
    for p in d["players"]:
        x = p.get("profile") or {}
        for k in ("appearances", "starts", "minutes", "goals"):
            require(x.get(k) is None or type(x[k]) is int and x[k] >= 0, "Invalid player metric")
        if x.get("starts") is not None and x.get("appearances") is not None:
            require(x["starts"] <= x["appearances"], "Starts exceed appearances")
    return d

if __name__ == "__main__":
    validate(json.loads(Path(sys.argv[1]).read_text()))
    print("Snapshot structural checks passed (not independent factual verification).")
