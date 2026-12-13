#!/usr/bin/env python3
"""Verify the bootstrap configuration and optionally the deployed origin.

Never serves or publishes real data. Live checks are unauthenticated GETs only.
"""
import argparse
import json
from pathlib import Path
import tomllib
import urllib.error
import urllib.request

ROOT = Path(__file__).resolve().parent
ORIGIN = "https://data.1907plus.com"
EXPECTED = {"service": "1907-public-data", "schema": 1, "mode": "bootstrap", "dataAvailable": False}
HEADERS = "/*\n  Cache-Control: no-store\n  X-Content-Type-Options: nosniff\n  X-Robots-Tag: noindex\n"

class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *args):
        return None

def validate(root=ROOT):
    config = tomllib.loads((root / "wrangler.bootstrap.toml").read_text())
    expected = {
        "name": "1907-public-data",
        "compatibility_date": "2026-12-13",
        "workers_dev": False,
        "preview_urls": False,
        "routes": [{"pattern": "data.1907plus.com", "custom_domain": True}],
        "assets": {"directory": "./bootstrap", "html_handling": "none", "not_found_handling": "none"}
    }
    if config != expected:
        raise ValueError("unexpected bootstrap configuration")
    folder = root / "bootstrap"
    if folder.is_symlink() or set(p.name for p in folder.iterdir()) != {"ready.json", "_headers"}:
        raise ValueError("unexpected bootstrap files")
    for p in folder.iterdir():
        if p.is_symlink() or not p.is_file() or p.stat().st_size > 1024:
            raise ValueError("invalid bootstrap asset")
    if json.loads((folder / "ready.json").read_text()) != EXPECTED:
        raise ValueError("unexpected readiness content")
    if (folder / "_headers").read_text() != HEADERS:
        raise ValueError("unexpected security headers")
    print("PASS bootstrap contains only readiness metadata and headers")

def fetch(path):
    url = ORIGIN + path
    opener = urllib.request.build_opener(NoRedirect())
    try:
        response = opener.open(urllib.request.Request(url, headers={"Accept": "application/json", "User-Agent": "1907Plus-bootstrap-check/1.0"}), timeout=15)
    except urllib.error.HTTPError as error:
        response = error
    with response:
        if response.geturl() != url:
            raise ValueError("unexpected response URL")
        body = response.read(4097)
        if len(body) > 4096:
            raise ValueError("unexpected response size")
        return response.code, body, response.headers

def live(fetcher=fetch):
    status, body, headers = fetcher("/ready.json")
    if status != 200:
        if status == 403:
            raise ValueError("bootstrap readiness: HTTP 403; check Cloudflare security events/client access")
        raise ValueError(f"bootstrap readiness: unexpected HTTP {status}")
    if json.loads(body) != EXPECTED:
        raise ValueError("bootstrap readiness: unexpected JSON content")
    if "no-store" not in headers.get("Cache-Control", "").lower() or headers.get("X-Content-Type-Options", "").lower() != "nosniff":
        raise ValueError("bootstrap response headers missing")
    print("PASS branded readiness endpoint")
    # Do not request real data from GitHub or print response contents.
    for path in ("/snapshot.json", "/news-sources.json", "/manifest.json", "/curated-evidence.json", "/.git/config"):
        status, _, _ = fetcher(path)
        if status != 404:
            raise ValueError(f"{path}: expected 404, got {status}")
        print(f"PASS {path}: HTTP 404")
    print("Bootstrap verified; no real data served by tested paths.")

if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--live", action="store_true")
    args = parser.parse_args()
    validate()
    if args.live:
        live()
