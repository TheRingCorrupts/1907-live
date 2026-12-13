#!/usr/bin/env python3
"""Stage only the five currently consumed public JSON documents.

Local preparation only. No Cloudflare credentials, network or deployment.
The rights review and production cutover are separate operator gates.
"""
import argparse
import hashlib
import json
from pathlib import Path
import shutil
import tempfile

ROOT = Path(__file__).resolve().parents[2]
# Existing consumer contracts, not a license to publish.
FILES = {
    "snapshot.json": (("matches", "news", "players", "leagueTable"), 2_000_000),
    "club-rosters.json": (("men", "women"), 2_000_000),
    "broadcasts.json": (("matches",), 2_000_000),
    "women-football.json": (("matches", "table"), 2_000_000),
    "news-sources.json": (("sources",), 150_000),
}
HEADERS = """/*
  Cache-Control: no-store
  X-Content-Type-Options: nosniff
  X-Robots-Tag: noindex
"""

def unique_keys(items):
    result = {}
    for key, value in items:
        if key in result:
            raise ValueError("duplicate JSON key")
        result[key] = value
    return result

def reject_constant(_):
    raise ValueError("nonfinite JSON value")

def inspect_data(source):
    if source.is_symlink() or not source.is_dir():
        raise ValueError("invalid source directory")
    assets = {}
    manifest = {}
    for name, (arrays, limit) in sorted(FILES.items()):
        path = source / name
        if path.is_symlink() or not path.is_file():
            raise ValueError(f"{name}: required regular file missing")
        with path.open("rb") as stream:
            raw = stream.read(limit + 1)
        if not raw or len(raw) >= limit:
            raise ValueError(f"{name}: invalid byte length")
        try:
            obj = json.loads(raw.decode("utf-8"), object_pairs_hook=unique_keys, parse_constant=reject_constant)
        except (UnicodeError, ValueError):
            raise ValueError(f"{name}: invalid JSON") from None
        if not isinstance(obj, dict) or type(obj.get("schema")) is not int or obj["schema"] != 1:
            raise ValueError(f"{name}: unsupported schema")
        rev = obj.get("revision")
        if type(rev) is not int or rev < 0:
            raise ValueError(f"{name}: invalid revision")
        if any(not isinstance(obj.get(key), list) for key in arrays):
            raise ValueError(f"{name}: missing required array")
        if name == "news-sources.json" and obj.get("newsEndpoint") != "https://1907-live-news.ekowasamoa.workers.dev/news":
            raise ValueError("news-sources.json: legacy endpoint must remain until client compatibility is resolved")
        assets[name] = raw
        manifest[name] = {"revision": rev, "bytes": len(raw), "sha256": hashlib.sha256(raw).hexdigest()}
    return assets, manifest

def stage(source, destination):
    if destination.exists() or destination.is_symlink():
        raise ValueError("staging directory exists; refusing overwrite")
    assets, manifest = inspect_data(source)
    destination.mkdir(parents=False, exist_ok=False)
    try:
        for name, raw in assets.items():
            (destination / name).write_bytes(raw)
        (destination / "manifest.json").write_text(json.dumps({"schema": 1, "files": manifest}, sort_keys=True, indent=2) + "\n", encoding="utf-8")
        (destination / "_headers").write_text(HEADERS, encoding="utf-8")
    except Exception:
        shutil.rmtree(destination)
        raise
    return manifest

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--stage", action="store_true", help="create local ignored dist directory; never deploy")
    args = parser.parse_args()
    if args.stage:
        manifest = stage(ROOT / "data", Path(__file__).parent / "dist")
    else:
        with tempfile.TemporaryDirectory() as temp:
            manifest = stage(ROOT / "data", Path(temp) / "dist")
    for name, metadata in manifest.items():
        print(f"PASS {name}: revision {metadata['revision']}, {metadata['bytes']} bytes")
    print("Local package validated; no deployment performed.")

if __name__ == "__main__":
    main()
