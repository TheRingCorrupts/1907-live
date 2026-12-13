#!/usr/bin/env python3
"""Stage a candidate from a separately checked-out main revision; never publish."""
import argparse
import hashlib
import json
from pathlib import Path
import re
import subprocess
import tempfile

from prepare import FILES, stage
from verify import compare, verify_package

def git_commit(root):
    value = subprocess.check_output(["git", "-C", str(root), "rev-parse", "--verify", "HEAD"], text=True).strip()
    if not re.fullmatch(r"[a-f0-9]{40}", value):
        raise ValueError("invalid Git commit")
    return value

def clean_data(root):
    # All selected bytes must be committed, including untracked replacements.
    paths = ["data/" + name for name in sorted(FILES)]
    status = subprocess.check_output(["git", "-C", str(root), "status", "--porcelain", "--untracked-files=all", "--", *paths], text=True)
    if status.strip():
        raise ValueError("source data checkout is dirty")
    for path in paths:
        subprocess.run(["git", "-C", str(root), "ls-files", "--error-unmatch", "--", path], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)

def candidate(source_root, baseline_root, destination):
    clean_data(source_root)
    clean_data(baseline_root)
    source_commit = git_commit(source_root)
    baseline_commit = git_commit(baseline_root)
    with tempfile.TemporaryDirectory() as temp:
        prior = Path(temp) / "baseline"
        current = Path(temp) / "candidate"
        stage(baseline_root / "data", prior)
        stage(source_root / "data", current)
        old = verify_package(prior)
        new = verify_package(current)
        compare(old, new)
        # Recheck source identity and bytes before reporting the result.
        if git_commit(source_root) != source_commit or git_commit(baseline_root) != baseline_commit:
            raise ValueError("checkout changed during staging")
        clean_data(source_root)
        clean_data(baseline_root)
        changes = [name for name in sorted(FILES) if old[name] != new[name]]
        manifest_hash = hashlib.sha256((current / "manifest.json").read_bytes()).hexdigest()
        if destination.exists() or destination.is_symlink():
            raise ValueError("candidate receipt exists")
        report = {"schema": 1, "mode": "dry-run", "sourceCommit": source_commit,
                  "comparisonCommit": baseline_commit, "candidateManifestSHA256": manifest_hash,
                  "changed": changes, "files": new, "published": False}
        destination.write_text(json.dumps(report, indent=2, sort_keys=True) + "\n", encoding="utf-8")
    print("Source commit:", source_commit)
    print("Comparison commit:", baseline_commit)
    for name in sorted(FILES):
        print(("CHANGED" if name in changes else "UNCHANGED"), name, "revision", new[name]["revision"])
    print("Dry-run only; baseline is a checkout, not a trusted deployed manifest.")
    return report

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--source-root", required=True, type=Path)
    parser.add_argument("--baseline-root", required=True, type=Path)
    parser.add_argument("--receipt", required=True, type=Path)
    args = parser.parse_args()
    candidate(args.source_root, args.baseline_root, args.receipt)

if __name__ == "__main__":
    main()
