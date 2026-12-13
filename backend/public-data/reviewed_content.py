#!/usr/bin/env python3
"""Generate a local release module for separately reviewed exact content bytes.
Approval JSON stays outside the repository. No upload or deployment."""
import argparse
import hashlib
import json
from pathlib import Path
import re
from content_candidates import editorial, cup, roster, women, broadcasts, encode

PROJECTORS={"editorial":editorial,"cup":cup,"club-rosters":roster,"women-football":women,"broadcasts":broadcasts}
BASE=Path(__file__).resolve().parent

def prepare(candidate_dir, approvals):
    if approvals.get("schema")!=1 or not isinstance(approvals.get("datasets"),list) or not approvals["datasets"]:
        raise ValueError("An explicit nonempty reviewed approval list is required")
    result={}
    for entry in approvals["datasets"]:
        name=entry.get("dataset")
        digest=entry.get("sha256")
        if name not in PROJECTORS or "/v1/"+name+".json" in result or not isinstance(digest,str) or not re.fullmatch(r"[a-f0-9]{64}",digest):
            raise ValueError("Unknown, duplicate or unpinned dataset")
        if entry.get("rightsReviewed") is not True or entry.get("freshnessReviewed") is not True:
            raise ValueError("Separate source/rights and freshness reviews required")
        p=candidate_dir/(name+".json")
        if p.is_symlink() or not p.is_file() or p.stat().st_size>500_000:
            raise ValueError("Missing or oversized content")
        raw=p.read_bytes()
        if hashlib.sha256(raw).hexdigest()!=digest:
            raise ValueError("Approved hash does not match candidate")
        value=json.loads(raw)
        if value.get("revision")!=entry.get("revision") or encode(PROJECTORS[name](value))!=raw:
            raise ValueError("Revision or strict projection mismatch")
        result["/v1/"+name+".json"]={"sha256":digest,"body":raw.decode("utf-8")}
    return result

def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("--approval-file",type=Path,required=True)
    p.add_argument("--candidate-dir",type=Path,default=BASE/"dist-content-review")
    args=p.parse_args()
    result=prepare(args.candidate_dir,json.loads(args.approval_file.read_text()))
    out=BASE/"dist-content-release"
    out.mkdir(exist_ok=True)
    (out/"approved-content.mjs").write_text("export const APPROVED_CONTENT = Object.freeze("+json.dumps(result,ensure_ascii=True,separators=(",",":"))+");\n")
    print(json.dumps({"prepared":[{"route":k,"sha256":v["sha256"]} for k,v in result.items()],"published":False},indent=2))
    print("Release configuration defaults to disabled. Review and operator deployment are separate actions.")
if __name__=="__main__":
    main()
