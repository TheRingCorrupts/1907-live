import pathlib
import plistlib
import re
import tempfile
import unittest
import zipfile
from release_integrity import ASSETS, BUNDLE, MANIFEST, PLIST, check

ROOT = pathlib.Path(__file__).resolve().parents[1]


class ReleaseIntegrityTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.root = pathlib.Path(self.temp.name)
        self.ipa()
        (self.root / ASSETS[1]).write_bytes(b"fixture icon")

    def ipa(self, version="0.6.4", build="226", bundle=BUNDLE, duplicate=False):
        with zipfile.ZipFile(self.root / ASSETS[0], "w") as archive:
            info = plistlib.dumps({"CFBundleIdentifier": bundle,
                                   "CFBundleShortVersionString": version,
                                   "CFBundleVersion": build})
            archive.writestr(PLIST, info)
            if duplicate:
                archive.writestr(PLIST, info)

    def test_roundtrip(self):
        check(self.root, "0.6.4", "226", create=True)
        self.assertEqual(check(self.root, "0.6.4", "226"), "0.6.4")

    def test_tampered_asset(self):
        check(self.root, "0.6.4", "226", create=True)
        (self.root / ASSETS[1]).write_bytes(b"tampered icon")
        with self.assertRaises(ValueError):
            check(self.root, "0.6.4", "226")

    def test_wrong_version_build_and_identifier(self):
        for version, build, bundle in [("0.6.3", "226", BUNDLE),
                                       ("0.6.4", "225", BUNDLE),
                                       ("0.6.4", "226", "invalid.bundle")]:
            self.ipa(version, build, bundle)
            with self.assertRaises(ValueError):
                check(self.root, "0.6.4", "226", create=True)

    def test_duplicate_plist_and_altered_ipa(self):
        self.ipa(duplicate=True)
        with self.assertRaises(ValueError):
            check(self.root, "0.6.4", "226", create=True)
        self.ipa()
        check(self.root, "0.6.4", "226", create=True)
        with zipfile.ZipFile(self.root / ASSETS[0], "a") as archive:
            archive.writestr("Payload/Live1907.app/extra", b"changed")
        with self.assertRaises(ValueError):
            check(self.root, "0.6.4", "226")

    def test_missing_and_malformed_manifest(self):
        with self.assertRaises(ValueError):
            check(self.root, "0.6.4", "226")
        check(self.root, "0.6.4", "226", create=True)
        (self.root / MANIFEST).write_text("0" * 64 + "  ../untrusted\n")
        with self.assertRaises(ValueError):
            check(self.root, "0.6.4", "226")


class PipelineTests(unittest.TestCase):
    def test_compile_and_publish_have_separate_permissions(self):
        workflow = (ROOT / ".github/workflows/build.yml").read_text()
        build, publish = workflow.split("\n  publish:\n", 1)
        self.assertNotIn("contents: write", build)
        self.assertIn("contents: read", build)
        self.assertNotIn("GH_TOKEN:", build)
        self.assertNotIn("gh release create", build)
        self.assertIn("needs: build", publish)
        self.assertIn("github.ref == 'refs/heads/main'", publish)
        self.assertIn("github.event_name == 'push'", publish)
        self.assertIn("github.event_name == 'workflow_dispatch'", publish)
        self.assertIn("contents: write", publish)
        self.assertIn("release_integrity.py verify", publish)
        self.assertEqual(workflow.count("persist-credentials: false"), 2)
        for action in re.findall(r"(?m)^\s*- uses: ([^\s]+)", workflow):
            self.assertRegex(action, r"@[0-9a-f]{40}$")

    def test_historical_pr_does_not_receive_audit_credentials(self):
        workflow = (ROOT / ".github/workflows/historical-readiness.yml").read_text()
        synthetic, audit = workflow.split("\n  audit:\n", 1)
        self.assertNotIn("secrets.", synthetic)
        self.assertIn("needs: synthetic", audit)
        self.assertIn("github.event_name == 'workflow_dispatch' && github.ref == 'refs/heads/main'", audit)
        self.assertNotIn("github.head_ref", audit)
        self.assertNotIn("github.event.pull_request", audit)

if __name__ == "__main__":
    unittest.main()
