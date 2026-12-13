#!/usr/bin/env python3
"""Read-only, unauthenticated checks of branded production endpoints.

No secrets, writes, AI requests, redirects, or response bodies in output.
Run once per migration checkpoint, not as a high-frequency poller.
"""
import json
import sys
import urllib.error
import urllib.request

LIMIT = 2_000_000

class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None

def get(url):
    opener = urllib.request.build_opener(NoRedirect())
    request = urllib.request.Request(url, headers={
        "Accept": "application/json", "User-Agent": "1907Plus-migration-check/1"
    })
    try:
        response = opener.open(request, timeout=20)
    except urllib.error.HTTPError as error:
        response = error
    with response:
        if response.geturl() != url:
            raise ValueError("unexpected URL")
        status = response.code
        data = response.read(LIMIT + 1)
        if len(data) >= LIMIT:
            raise ValueError("response too large")
        if not isinstance(payload := json.loads(data), dict):
            raise ValueError("expected JSON object")
        return status, payload

def standings(s, p):
    return s == 200 and isinstance(p.get("season"), dict) and isinstance(p.get("standings"), list) and any(
        isinstance(t, dict) and t.get("type") == "TOTAL" and isinstance(t.get("table"), list) and bool(t["table"]) for t in p["standings"])

def fixtures(s, p):
    return s == 200 and isinstance(p.get("matches"), list) and bool(p["matches"])

def news_health(s, p):
    return s == 200 and p.get("service") == "1907-live-news" and p.get("status") == "ok" and p.get("newsPath") == "/news"

def news_feed(s, p):
    return s == 200 and p.get("schema") == 1 and p.get("configStatus") == "ok" and isinstance(p.get("articles"), list) and p.get("status") == "ok" and bool(p["articles"])

def editorial_ready(s, p):
    return s == 200 and p.get("service") == "1907-editorial-pilot" and p.get("mode") == "draft-only" and isinstance(p.get("revision"), int) and p["revision"] >= 33

def editorial_health_denied(s, p):
    return s == 401 and p.get("code") == "token_missing"

def editorial_library_denied(s, p):
    return s == 404 and p.get("error") == "Not found"

CHECKS = (
    ("football standings", "https://api.1907plus.com/serie-a/standings", standings),
    ("football fixtures", "https://api.1907plus.com/serie-a/matches", fixtures),
    ("news health", "https://news.1907plus.com/health", news_health),
    ("news feed", "https://news.1907plus.com/news", news_feed),
    ("editorial readiness", "https://editorial-api.1907plus.com/ready", editorial_ready),
    ("editorial health rejects anonymous access", "https://editorial-api.1907plus.com/health", editorial_health_denied),
    ("editorial library rejects anonymous access", "https://editorial-api.1907plus.com/library/collection/status", editorial_library_denied),
)

def run(fetch=get):
    failed = 0
    for label, url, check in CHECKS:
        try:
            status, payload = fetch(url)
            ok = check(status, payload)
            print(f"{'PASS' if ok else 'FAIL'} {label}: HTTP {status}")
        except Exception as error:
            ok = False
            print(f"FAIL {label}: {type(error).__name__}")
        failed += not ok
    print(f"{len(CHECKS)-failed}/{len(CHECKS)} passed")
    return int(bool(failed))

def self_test():
    assert standings(200, {"season": {}, "standings": [{"type":"TOTAL","table":[{}]}]})
    assert not standings(200, {"season": {}, "standings": []})
    assert fixtures(200, {"matches":[{}]})
    assert not fixtures(200, {"matches":[]})
    assert news_health(200, {"service":"1907-live-news","status":"ok","newsPath":"/news"})
    assert news_feed(200, {"schema":1,"configStatus":"ok","status":"ok","articles":[{}]})
    assert not news_feed(200, {"schema":1,"configStatus":"github_fetch_failed","status":"degraded","articles":[]})
    assert not news_feed(200, {"schema":1,"configStatus":"ok","status":"partial","articles":[{}]})
    assert editorial_ready(200, {"service":"1907-editorial-pilot","revision":33,"mode":"draft-only"})
    assert not editorial_ready(200, {"service":"1907-editorial-pilot","revision":33,"mode":"public"})
    assert editorial_health_denied(401, {"code":"token_missing"})
    assert not editorial_health_denied(200, {"code":"token_missing"})
    assert editorial_library_denied(404, {"error":"Not found"})
    assert not editorial_library_denied(200, {"error":"Not found"})
    print("Fixture checks passed")

if __name__ == "__main__":
    if sys.argv[1:] == ["--self-test"]:
        self_test()
    elif not sys.argv[1:]:
        sys.exit(run())
    else:
        sys.exit("Usage: check_production_domains.py [--self-test]")
