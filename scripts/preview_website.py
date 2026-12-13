#!/usr/bin/env python3
"""Local preview of Cloudflare Pages-style extensionless HTML routes."""
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit
import argparse

ROOT = Path(__file__).resolve().parents[1] / "docs"

class Handler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(ROOT), **kwargs)
    def send_head(self):
        path = urlsplit(self.path).path
        candidate = Path(self.translate_path(path))
        if not candidate.exists() and not candidate.suffix and candidate.with_suffix(".html").is_file():
            self.path = path + ".html"
        return super().send_head()

if __name__ == "__main__":
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("--port", type=int, default=8000)
    args = p.parse_args()
    with ThreadingHTTPServer(("127.0.0.1", args.port), Handler) as server:
        print(f"1907 Plus preview: http://127.0.0.1:{args.port}", flush=True)
        server.serve_forever()
