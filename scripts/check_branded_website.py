#!/usr/bin/env python3
"""Compare public website pages without printing response bodies.

Only normalize Cloudflare's documented email-obfuscation markup and HTML
whitespace. Unexpected changes in text, headings or links fail the check.
"""
import argparse
from html.parser import HTMLParser
from pathlib import Path
import re
import subprocess
import tempfile

ROOT = Path(__file__).resolve().parents[1]
ORIGIN = "https://1907plus.com"
PAGES = ("privacy", "terms", "credits", "support")

def decode_email(value):
    raw = bytes.fromhex(value)
    if len(raw) < 2:
        raise ValueError("invalid obfuscated email")
    return bytes(x ^ raw[0] for x in raw[1:]).decode("utf-8")

class Page(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.tokens = []
        self.pending = []
        self.skip = None

    def flush(self):
        value = re.sub(r"\s+", " ", "".join(self.pending)).strip()
        self.pending.clear()
        if value:
            self.tokens.append(("text", value))

    def handle_starttag(self, tag, attrs):
        if self.skip:
            return
        attrs = dict(attrs)
        if tag == "script" and re.fullmatch(r"/cdn-cgi/scripts/[a-fA-F0-9]+/cloudflare-static/email-decode\.min\.js", attrs.get("src", "")):
            self.skip = "script"
            return
        if tag == "a" and attrs.get("href", "").startswith("/cdn-cgi/l/email-protection#"):
            attrs["href"] = "mailto:" + decode_email(attrs["href"].split("#", 1)[1])
        if tag == "span" and attrs.get("class") == "__cf_email__" and "data-cfemail" in attrs:
            self.pending.append(decode_email(attrs["data-cfemail"]))
            self.skip = "span"
            return
        self.flush()
        self.tokens.append(("start", tag, tuple(sorted(attrs.items()))))

    def handle_endtag(self, tag):
        if self.skip:
            if tag == self.skip:
                self.skip = None
            return
        self.flush()
        self.tokens.append(("end", tag))

    def handle_data(self, data):
        if not self.skip:
            self.pending.append(data)

    def handle_decl(self, decl):
        self.flush()
        self.tokens.append(("decl", decl.lower()))

    def handle_startendtag(self, tag, attrs):
        self.handle_starttag(tag, attrs)
        self.handle_endtag(tag)

def normalized(raw):
    parser = Page()
    parser.feed(raw.decode("utf-8"))
    parser.close()
    parser.flush()
    if parser.skip:
        raise ValueError("unclosed obfuscation markup")
    return parser.tokens

def verify(expected, actual):
    if expected == actual:
        return "exact bytes"
    left, right = normalized(expected), normalized(actual)
    if left == right:
        return "equivalent HTML"
    at = next((i for i, pair in enumerate(zip(left, right)) if pair[0] != pair[1]), min(len(left),len(right)))
    a = left[at][0:1] if at < len(left) else ("end-of-file",)
    b = right[at][0:1] if at < len(right) else ("end-of-file",)
    raise ValueError(f"HTML differs at token {at} ({a[0]} vs {b[0]}); expected {len(left)} tokens, received {len(right)}")

def live():
    failures = 0
    with tempfile.TemporaryDirectory() as temp:
        dest = Path(temp) / "page.html"
        for lang in ("", "en/"):
            for name in PAGES:
                path = lang + name
                try:
                    code = subprocess.check_output(["curl", "-q", "--silent", "--show-error", "--max-time", "20", "--max-filesize", "100000", "--proto", "=https", "--user-agent", "1907Plus-website-check/1.0", "--output", str(dest), "--write-out", "%{http_code}", ORIGIN + "/" + path], text=True)
                    if code != "200":
                        raise ValueError("HTTP " + code)
                    result = verify((ROOT / "docs" / (path + ".html")).read_bytes(), dest.read_bytes())
                    print(f"PASS /{path}: HTTP 200, {result}", flush=True)
                except (ValueError, OSError, subprocess.SubprocessError) as error:
                    failures += 1
                    print(f"FAIL /{path}: {error}", flush=True)
    if failures:
        raise SystemExit(f"{failures} website pages failed verification")

if __name__ == "__main__":
    live()
