import json
from pathlib import Path
import subprocess
import tempfile
import unittest

from prepare import FILES
from sync_candidate import candidate

class SynchronisationTests(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name)
        self.old = self.root / "old"
        self.new = self.root / "new"
        self.receipt = self.root / "receipt.json"
        for root in (self.old, self.new):
            (root / "data").mkdir(parents=True)
            self.git(root, "init", "-q")
            self.git(root, "config", "user.email", "test@example.invalid")
            self.git(root, "config", "user.name", "Fixture")
            for name, (keys, _) in FILES.items():
                doc = {"schema": 1, "revision": 2, **{key: [] for key in keys}}
                if name == "news-sources.json":
                    doc["newsEndpoint"] = "https://1907-live-news.ekowasamoa.workers.dev/news"
                (root / "data" / name).write_text(json.dumps(doc))
            self.commit(root)

    def git(self, root, *args):
        return subprocess.check_output(["git", "-C", str(root), *args], stderr=subprocess.DEVNULL, text=True)

    def commit(self, root):
        self.git(root, "add", "data")
        self.git(root, "commit", "-qm", "Fixture")

    def change(self, revision, commit=True):
        p = self.new / "data" / "snapshot.json"
        doc = json.loads(p.read_text())
        doc.update(revision=revision, matches=[{"fixture": 1}])
        p.write_text(json.dumps(doc))
        if commit:
            self.commit(self.new)

    def test_unchanged(self):
        result = candidate(self.new, self.old, self.receipt)
        self.assertEqual(result["changed"], [])
        self.assertFalse(result["published"])

    def test_advanced_revision(self):
        self.change(3)
        result = candidate(self.new, self.old, self.receipt)
        self.assertEqual(result["changed"], ["snapshot.json"])
        self.assertEqual(result["files"]["snapshot.json"]["revision"], 3)
        self.assertEqual(json.loads(self.receipt.read_text()), result)

    def test_reject_dirty(self):
        self.change(3, commit=False)
        with self.assertRaises(ValueError):
            candidate(self.new, self.old, self.receipt)
        self.assertFalse(self.receipt.exists())

    def test_reject_rollback(self):
        self.change(1)
        with self.assertRaises(ValueError):
            candidate(self.new, self.old, self.receipt)
        self.assertFalse(self.receipt.exists())

    def test_reject_same_revision_mutation(self):
        self.change(2)
        with self.assertRaises(ValueError):
            candidate(self.new, self.old, self.receipt)
        self.assertFalse(self.receipt.exists())
