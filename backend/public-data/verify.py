#!/usr/bin/env python3
"""Compare a proposed data release to a trusted prior release manifest.

Local files only; no secrets, publishing or network access.
A successful check is not a content rights grant.
"""
import argparse
import hashlib
import json
from pathlib import Path
import re

from prepare import FILES, inspect_data, unique_keys, reject_constant

def read_manifest(path):
    if path.is_symlink() or not path.is_file():
        raise ValueError("manifest must be a regular file")
    with path.open("rb") as stream:
        raw = stream.read(16385)
    if len(raw) > 16384:
        raise ValueError("manifest too large")
    doc = json.loads(raw, object_pairs_hook=unique_keys, parse_constant=reject_constant)
    if not isinstance(doc, dict) or set(doc) != {"schema", "files"} or type(doc["schema"]) is not int or doc["schema"] != 1:
        raise ValueError("invalid manifest schema")
    files = doc["files"]
    if not isinstance(files, dict) or set(files) != set(FILES):
        raise ValueError("invalid manifest file set")
    for name, row in files.items():
        if not isinstance(row, dict) or set(row) != {"revision", "bytes", "sha256"}:
            raise ValueError(f"{name}: invalid metadata")
        if type(row["revision"]) is not int or row["revision"] < 0:
            raise ValueError(f"{name}: invalid revision")
        if type(row["bytes"]) is not int or not 0 < row["bytes"] < FILES[name][1]:
            raise ValueError(f"{name}: invalid length")
        if not isinstance(row["sha256"], str) or not re.fullmatch(r"[a-f0-9]{64}", row["sha256"]):
            raise ValueError(f"{name}: invalid hash")
    return files

def verify_package(directory):
    if directory.is_symlink() or not directory.is_dir():
        raise ValueError("invalid package directory")
    if set(p.name for p in directory.iterdir()) != set(FILES) | {"manifest.json", "_headers"}:
        raise ValueError("unexpected package files")
    from prepare import HEADERS
    headers = directory / "_headers"
    if headers.is_symlink() or not headers.is_file() or headers.stat().st_size != len(HEADERS.encode()) or headers.read_bytes() != HEADERS.encode():
        raise ValueError("invalid security headers")
    _, actual = inspect_data(directory)
    expected = read_manifest(directory / "manifest.json")
    if actual != expected:
        raise ValueError("package differs from manifest")
    return actual

def compare(previous, candidate):
    for name in sorted(FILES):
        old, new = previous[name], candidate[name]
        if new["revision"] < old["revision"]:
            raise ValueError(f"{name}: revision rollback")
        if new["revision"] == old["revision"] and new != old:
            raise ValueError(f"{name}: same revision, changed content")

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("package", type=Path)
    group = parser.add_mutually_exclusive_group(required=True)
    group.add_argument("--previous", type=Path, help="trusted last approved manifest")
    group.add_argument("--initial", action="store_true", help="explicit initial baseline; not a publish command")
    args = parser.parse_args()
    candidate = verify_package(args.package)
    if args.previous:
        compare(read_manifest(args.previous), candidate)
    for name in sorted(candidate):
        print(f"PASS {name}: revision {candidate[name]['revision']}")
    print("Package integrity verified; no deployment performed.")

if __name__ == "__main__":
    main()
