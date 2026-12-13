import json
from pathlib import Path
from unittest import TestCase
from test_prepare import PackagingTests
from prepare import stage
from verify import verify_package, compare, read_manifest

class ReleaseGateTests(TestCase):
    def setUp(self):
        fixture = PackagingTests()
        fixture.setUp()
        self.addCleanup(fixture.doCleanups)
        self.source = fixture.source
        self.out = fixture.out
        self.previous = stage(self.source, self.out)

    def test_exact_package(self):
        self.assertEqual(verify_package(self.out), self.previous)

    def test_extra_file_rejected(self):
        (self.out / "unexpected.json").write_text("{}")
        with self.assertRaises(ValueError):
            verify_package(self.out)

    def test_tampering_rejected(self):
        p = self.out / "snapshot.json"
        p.write_bytes(p.read_bytes() + b" ")
        with self.assertRaises(ValueError):
            verify_package(self.out)

    def test_header_tampering_rejected(self):
        (self.out / "_headers").write_text("/*\n")
        with self.assertRaises(ValueError):
            verify_package(self.out)

    def test_invalid_manifest_rejected(self):
        p = self.out / "manifest.json"
        p.write_text('{"schema":1,"schema":1,"files":{}}')
        with self.assertRaises(ValueError):
            read_manifest(p)

    def test_monotonic_revision(self):
        compare(self.previous, self.previous)
        for revision in (1, 2):
            changed = json.loads(json.dumps(self.previous))
            changed["snapshot.json"].update(revision=revision, sha256="f"*64)
            with self.assertRaises(ValueError):
                compare(self.previous, changed)
        advanced = json.loads(json.dumps(self.previous))
        advanced["snapshot.json"].update(revision=3, sha256="f"*64)
        compare(self.previous, advanced)
