import contextlib
import io
import json
from pathlib import Path
import tempfile
import unittest

from prepare import FILES, stage
from release_gate import approved_package, digest, validate_config, verify_live, FORBIDDEN


class ReleaseGateTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        root = Path(self.temp.name)
        source = root / "data"
        source.mkdir()
        for name, (arrays, _) in FILES.items():
            obj = {"schema": 1, "revision": 1, **{key: [] for key in arrays}}
            if name == "news-sources.json":
                obj["newsEndpoint"] = "https://1907-live-news.ekowasamoa.workers.dev/news"
            (source / name).write_text(json.dumps(obj))
        self.dist = root / "dist"
        stage(source, self.dist)
        self.sha = digest((self.dist / "manifest.json").read_bytes())
        self.headers = {"Cache-Control": "no-store", "X-Content-Type-Options": "nosniff",
                        "X-Robots-Tag": "noindex", "Content-Type": "application/json"}
        self.paths = []

    def fetch(self, path, limit):
        self.paths.append(path)
        if path in FORBIDDEN:
            return 404, b"", {}
        return 200, (self.dist / path[1:]).read_bytes(), self.headers

    def test_exact_configuration(self):
        validate_config()

    def test_approval_is_exact(self):
        self.assertEqual(len(approved_package(self.dist, self.sha)), 5)
        for sha in ("", "a" * 64, "invalid"):
            with self.assertRaises(ValueError):
                approved_package(self.dist, sha)

    def test_live_exact_bytes_and_forbidden_paths(self):
        with contextlib.redirect_stdout(io.StringIO()):
            verify_live(self.dist, self.sha, self.fetch)
        self.assertEqual(set(self.paths), {"/" + name for name in FILES} | {"/manifest.json"} | set(FORBIDDEN))

    def test_mutated_live_file(self):
        def changed(path, limit):
            status, body, headers = self.fetch(path, limit)
            return status, body + b" ", headers
        with self.assertRaisesRegex(ValueError, "differs"):
            verify_live(self.dist, self.sha, changed)

    def test_missing_header(self):
        self.headers.pop("X-Robots-Tag")
        with self.assertRaisesRegex(ValueError, "headers"):
            verify_live(self.dist, self.sha, self.fetch)

    def test_unexpected_public_file(self):
        def exposed(path, limit):
            if path == "/curated-evidence.json":
                return 200, b"{}", self.headers
            return self.fetch(path, limit)
        with contextlib.redirect_stdout(io.StringIO()):
            with self.assertRaisesRegex(ValueError, "expected HTTP 404"):
                verify_live(self.dist, self.sha, exposed)

    def test_no_live_request_without_approval(self):
        with self.assertRaises(ValueError):
            verify_live(self.dist, "0" * 64, self.fetch)
        self.assertEqual(self.paths, [])


if __name__ == "__main__":
    unittest.main()
