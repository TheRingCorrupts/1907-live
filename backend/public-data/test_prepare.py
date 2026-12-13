import hashlib
import json
from pathlib import Path
import tempfile
import unittest

from prepare import FILES, inspect_data, stage

class PackagingTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name)
        self.source = self.root / "data"
        self.source.mkdir()
        self.out = self.root / "dist"
        for name, (keys, _) in FILES.items():
            doc = {"schema": 1, "revision": 2, **{key: [] for key in keys}}
            if name == "news-sources.json":
                doc["newsEndpoint"] = "https://1907-live-news.ekowasamoa.workers.dev/news"
            (self.source / name).write_text(json.dumps(doc), encoding="utf-8")

    def test_exact_allowlist_and_integrity(self):
        (self.source / "private-editorial.json").write_text("{}")
        (self.source / ".env").write_text("fictional-test-secret")
        manifest = stage(self.source, self.out)
        self.assertEqual(set(p.name for p in self.out.iterdir()), set(FILES) | {"manifest.json", "_headers"})
        for name in FILES:
            raw = (self.source / name).read_bytes()
            self.assertEqual((self.out / name).read_bytes(), raw)
            self.assertEqual(manifest[name]["sha256"], hashlib.sha256(raw).hexdigest())
        self.assertEqual(json.loads((self.out / "manifest.json").read_text())["files"], manifest)

    def test_invalid_input_never_stages(self):
        (self.source / "snapshot.json").write_text('{"schema":1,"schema":1}')
        with self.assertRaises(ValueError):
            stage(self.source, self.out)
        self.assertFalse(self.out.exists())

    def test_missing_file(self):
        (self.source / "broadcasts.json").unlink()
        with self.assertRaises(ValueError):
            inspect_data(self.source)

    def test_symlink(self):
        path = self.source / "broadcasts.json"
        path.unlink()
        path.symlink_to(self.source / "snapshot.json")
        with self.assertRaises(ValueError):
            inspect_data(self.source)

    def test_incompatible_news_endpoint(self):
        path = self.source / "news-sources.json"
        doc = json.loads(path.read_text())
        doc["newsEndpoint"] = "https://news.1907plus.com/news"
        path.write_text(json.dumps(doc))
        with self.assertRaises(ValueError):
            inspect_data(self.source)

    def test_no_overwrite(self):
        self.out.mkdir()
        keep = self.out / "keep"
        keep.write_text("unchanged")
        with self.assertRaises(ValueError):
            stage(self.source, self.out)
        self.assertEqual(keep.read_text(), "unchanged")

if __name__ == "__main__":
    unittest.main()
