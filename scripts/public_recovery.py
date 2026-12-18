"""Backup only the already-public application data and verify release listing consistency."""
import argparse
import hashlib
import json
import re
import tempfile
import zipfile
from pathlib import Path
from validate_snapshot import validate

FILES = ("source.json", "data/snapshot.json", "data/news-sources.json",
         "data/club-rosters.json", "data/broadcasts.json",
         "data/women-football.json", "data/club-archive.json")
MAX_BYTES = 20 * 1024 * 1024
MANIFEST = "manifest.json"
BUNDLE = "com.theringcorrupts.live1907"
BASE = "https://github.com/TheRingCorrupts/1907-plus-distribution/releases/download/"

def require(ok, message):
    if not ok:
        raise ValueError(message)

def release_info(source):
    apps = source["apps"]
    require(isinstance(apps, list) and len(apps) == 1, "Unexpected app listing")
    app = apps[0]
    require(app["bundleIdentifier"] == BUNDLE, "Unexpected bundle identifier")
    version, build = app["version"], app["buildVersion"]
    require(isinstance(version, str) and re.fullmatch(r"[0-9]+(?:\.[0-9]+){2,3}", version), "Invalid version")
    require(isinstance(build, str) and re.fullmatch(r"[1-9][0-9]*", build), "Invalid build")
    tag = f"v{version}-build-{build}"
    url = BASE + tag + "/1907-Live.ipa"
    require(app["downloadURL"] == url, "Unexpected download URL")
    require(type(app["size"]) is int and app["size"] > 0, "Invalid release size")
    latest = app["versions"][0]
    for key in ("version", "buildVersion", "downloadURL", "size"):
        require(latest[key] == app[key], "Inconsistent latest release: " + key)
    return {"version": version, "build": build, "tag": tag, "size": app["size"]}

def read_public(root):
    data = {}
    for name in FILES:
        path = root / name
        require(path.is_file() and not path.is_symlink() and path.resolve().is_relative_to(root.resolve()), "Invalid public file: " + name)
        require(0 < path.stat().st_size <= MAX_BYTES, "Invalid public file size: " + name)
        data[name] = path.read_bytes()
    return data

def validate_files(data):
    require(set(data) == set(FILES), "Unexpected backup contents")
    parsed = {name: json.loads(value) for name, value in data.items()}
    for name, value in parsed.items():
        require(isinstance(value, (dict, list)) and bool(value), "Empty or invalid data: " + name)
    validate(parsed["data/snapshot.json"])
    return release_info(parsed["source.json"])

def manifest(data):
    return {name: hashlib.sha256(data[name]).hexdigest() for name in FILES}

def create(root, output):
    data = read_public(root)
    info = validate_files(data)
    with zipfile.ZipFile(output, "x", compression=zipfile.ZIP_DEFLATED) as archive:
        for name in FILES:
            archive.writestr(name, data[name])
        archive.writestr(MANIFEST, json.dumps(manifest(data), sort_keys=True))
    verify(output)
    return info

def verify(path):
    with zipfile.ZipFile(path) as archive:
        entries = archive.infolist()
        require(len(entries) == len(FILES)+1 and {e.filename for e in entries} == set(FILES) | {MANIFEST}, "Unexpected or duplicate archive entries")
        for entry in entries:
            limit = 4096 if entry.filename == MANIFEST else MAX_BYTES
            require(0 < entry.file_size <= limit, "Invalid archive entry size")
        data = {name: archive.read(name) for name in FILES}
        require(json.loads(archive.read(MANIFEST)) == manifest(data), "Backup checksum mismatch")
    return validate_files(data)

def self_test(root):
    with tempfile.TemporaryDirectory() as temp:
        path = Path(temp) / "backup.zip"
        info = create(root, path)
        require(verify(path) == info, "Backup roundtrip failed")
        bad = Path(temp) / "bad.zip"
        with zipfile.ZipFile(path) as original, zipfile.ZipFile(bad, "w") as archive:
            for name in original.namelist():
                archive.writestr(name, b"{}" if name == FILES[0] else original.read(name))
        try:
            verify(bad)
        except ValueError:
            pass
        else:
            raise AssertionError("Tampered backup accepted")
        bad = Path(temp) / "extra.zip"
        with zipfile.ZipFile(path) as original, zipfile.ZipFile(bad, "w") as archive:
            for name in original.namelist():
                archive.writestr(name, original.read(name))
            archive.writestr("../outside", b"unexpected")
        try:
            verify(bad)
        except ValueError:
            pass
        else:
            raise AssertionError("Unexpected archive path accepted")
    print("Public backup roundtrip, checksum and entry allowlist checks passed")

if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("operation", choices=("create", "verify", "self-test"))
    parser.add_argument("archive", nargs="?", type=Path)
    args = parser.parse_args()
    root = Path(__file__).resolve().parents[1]
    if args.operation == "self-test":
        self_test(root)
    elif args.archive is None:
        parser.error("archive path required")
    else:
        info = create(root, args.archive) if args.operation == "create" else verify(args.archive)
        print(json.dumps(info))
