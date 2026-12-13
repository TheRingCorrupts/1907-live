#!/usr/bin/env python3
"""Prepare and verify the first approved public data release; never deploy.

A digest identifies reviewed bytes, not a licence. Review content and rights
before approving. No credentials, uploads or modifications to the live host.
"""
import argparse
import hashlib
import json
from pathlib import Path
import re
import tomllib
import urllib.error
import urllib.request

from prepare import FILES, stage
from sync_candidate import clean_data, git_commit
from verify import verify_package
from verify_bootstrap import NoRedirect, ORIGIN, live as bootstrap_live

ROOT = Path(__file__).resolve().parent
CONFIG = {
    "name": "1907-public-data",
    "compatibility_date": "2026-12-13",
    "workers_dev": False,
    "preview_urls": False,
    "routes": [{"pattern": "data.1907plus.com", "custom_domain": True}],
    "assets": {"directory": "./dist", "html_handling": "none", "not_found_handling": "none"},
}
FORBIDDEN = ("/ready.json", "/curated-evidence.json", "/.git/config",
             "/_headers", "/wrangler.toml", "/manifest.json.bak", "/index.html")


def digest(raw):
    return hashlib.sha256(raw).hexdigest()


def validate_config(root=ROOT):
    if tomllib.loads((root / "wrangler.release.toml").read_text()) != CONFIG:
        raise ValueError("unexpected public data release configuration")


def prepare_initial(source, destination):
    clean_data(source)
    commit = git_commit(source)
    stage(source / "data", destination)
    clean_data(source)
    if git_commit(source) != commit:
        raise ValueError("source changed during preparation; discard candidate")
    result = verify_package(destination)
    fingerprint = digest((destination / "manifest.json").read_bytes())
    print("Source commit:", commit)
    for name, metadata in sorted(result.items()):
        print(name, "revision", metadata["revision"], "sha256", metadata["sha256"])
    print("Candidate manifest SHA256:", fingerprint)
    print("Local candidate only. No rights approval or deployment performed.")
    return fingerprint


def approved_package(directory, approved_sha):
    if not re.fullmatch(r"[a-f0-9]{64}", approved_sha or ""):
        raise ValueError("explicit reviewed manifest SHA256 required")
    files = verify_package(directory)
    if digest((directory / "manifest.json").read_bytes()) != approved_sha:
        raise ValueError("candidate differs from approved manifest")
    return files


def fetch(path, limit):
    url = ORIGIN + path
    opener = urllib.request.build_opener(NoRedirect())
    try:
        response = opener.open(urllib.request.Request(url, headers={
            "Accept": "application/json",
            "Accept-Encoding": "identity",
            "User-Agent": "1907Plus-release-check/1.0",
        }), timeout=20)
    except urllib.error.HTTPError as error:
        response = error
    with response:
        if response.geturl() != url:
            raise ValueError("unexpected response URL")
        body = response.read(limit + 1)
        if len(body) > limit:
            raise ValueError(f"{path}: response exceeds expected size")
        return response.code, body, response.headers


def verify_live(directory, approved_sha, fetcher=fetch):
    files = approved_package(directory, approved_sha)
    for name in sorted(set(files) | {"manifest.json"}):
        expected = (directory / name).read_bytes()
        status, raw, headers = fetcher("/" + name, len(expected))
        if status != 200 or raw != expected:
            raise ValueError(f"{name}: live response differs from approved bytes")
        if ("no-store" not in headers.get("Cache-Control", "").lower()
                or headers.get("X-Content-Type-Options", "").lower() != "nosniff"
                or "noindex" not in headers.get("X-Robots-Tag", "").lower()
                or not headers.get("Content-Type", "").lower().startswith("application/json")):
            raise ValueError(f"{name}: expected response headers missing")
        print("PASS live", name, digest(raw))
    for path in FORBIDDEN:
        status, _, _ = fetcher(path, 16384)
        if status != 404:
            raise ValueError(f"{path}: expected HTTP 404, got {status}")
        print("PASS", path, "HTTP 404")
    print("Live approved package verified; no upload performed.")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    commands = parser.add_subparsers(dest="action", required=True)
    prepare = commands.add_parser("prepare")
    prepare.add_argument("--source-root", required=True, type=Path)
    for action in ("preflight", "verify-live"):
        command = commands.add_parser(action)
        command.add_argument("--approved-sha", required=True)
    args = parser.parse_args()
    validate_config()
    directory = ROOT / "dist"
    if args.action == "prepare":
        prepare_initial(args.source_root, directory)
    elif args.action == "preflight":
        approved_package(directory, args.approved_sha)
        bootstrap_live()
        print("Initial release preflight passed. No deployment performed.")
    else:
        verify_live(directory, args.approved_sha)


if __name__ == "__main__":
    main()
