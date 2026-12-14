#!/usr/bin/env python3
"""Local editorial-only review candidate. Never publishes or approves content."""
import argparse
import hashlib
import json
from datetime import date
from pathlib import Path
from urllib.parse import urlsplit

FIELDS = ("id", "date", "category", "title", "titleIT", "url", "urlIT",
          "publisher", "credit", "summary", "summaryIT", "opponent")
REQUIRED = FIELDS[:9]
CATEGORIES = {"Tickets", "Women", "Transfers", "Club", "Matchday", "Academy", "Football"}
CREDITS = {"1907 Plus", "1907 Live"}
LAUNCH_PUBLISHERS = {"Como 1907": {"comofootball.com", "www.comofootball.com", "tickets.comofootball.com"},
                     "Como 1907 (IT)": {"comofootball.com", "www.comofootball.com", "tickets.comofootball.com"},
                     "Official tickets": {"tickets.comofootball.com"}}
# TCC remains original direct RSS only, not a rewritten editorial candidate.

def project(source):
    if source.get("schema") != 1 or type(source.get("revision")) is not int or source["revision"] < 1:
        raise ValueError("Invalid snapshot schema or revision")
    if not isinstance(source.get("news"), list) or len(source["news"]) > 250:
        raise ValueError("Invalid news collection")
    rows, seen = [], set()
    for entry in source["news"]:
        if not isinstance(entry, dict):
            raise ValueError("Invalid editorial entry")
        if entry.get("credit") not in CREDITS or entry.get("publisher") not in LAUNCH_PUBLISHERS:
            continue
        row = {k: entry[k] for k in FIELDS if k in entry}
        if not all(k in row for k in REQUIRED):
            raise ValueError("Missing editorial field")
        if not all(isinstance(v, str) and 0 < len(v) <= (2000 if k.startswith("summary") else 1000)
                   and not any(ord(c) < 32 for c in v) for k,v in row.items()):
            raise ValueError("Invalid editorial text")
        if date.fromisoformat(row["date"]).isoformat() != row["date"] or row["category"] not in CATEGORIES:
            raise ValueError("Invalid editorial date or category")
        if row["id"] in seen:
            raise ValueError("Duplicate editorial ID")
        for key in ("url", "urlIT"):
            u = urlsplit(row[key])
            if u.scheme != "https" or u.hostname not in LAUNCH_PUBLISHERS[row["publisher"]] or u.username or u.password or u.port is not None:
                raise ValueError("Invalid source link")
        seen.add(row["id"])
        rows.append(row)
    return {"schema": 1, "revision": source["revision"], "news": rows}

def encode(obj):
    return (json.dumps(obj, ensure_ascii=False, sort_keys=True, indent=2) + "\n").encode()

def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("--source", type=Path, default=Path(__file__).resolve().parents[2] / "data/snapshot.json")
    args = p.parse_args()
    raw = args.source.read_bytes()
    result = project(json.loads(raw))
    out = Path(__file__).resolve().parent / "dist-editorial-review"
    out.mkdir(exist_ok=True)
    payload = encode(result)
    (out / "editorial.json").write_bytes(payload)
    receipt = {"status": "review_required", "published": False,
               "sourceSha256": hashlib.sha256(raw).hexdigest(),
               "candidateSha256": hashlib.sha256(payload).hexdigest(),
               "sourceRevision": result["revision"], "entries": len(result["news"]),
               "review": [{"id": a["id"], "publisher": a["publisher"], "status": "pending"} for a in result["news"]]}
    (out / "review.json").write_bytes(encode(receipt))
    print(json.dumps({k:v for k,v in receipt.items() if k != "review"}, indent=2))
    print("Local only: dist-editorial-review/. Credits are not proof of rights. No deployment.")

if __name__ == "__main__":
    main()
