import unittest
import json
import os
import pathlib
import subprocess
import sys
import tempfile
from release_order import release_key

class ReleaseOrderTests(unittest.TestCase):
    def test_numeric_builds(self):
        self.assertGreater(release_key("0.4.9.5", "179"), release_key("0.4.9.5", "177"))
        self.assertGreater(release_key("0.4.9.5", "100"), release_key("0.4.9.5", "99"))
    def test_version_priority(self):
        self.assertGreater(release_key("0.5.0", "180"), release_key("0.4.9.6", "999"))
        self.assertGreater(release_key("0.4.9.10", "1"), release_key("0.4.9.9", "999"))
        self.assertEqual(release_key("0.5.0", "1"), release_key("0.5.0.0", "1"))
    def test_publication_never_replaces_newer_listing(self):
        script = pathlib.Path(__file__).with_name("publish_source.py").resolve()
        with tempfile.TemporaryDirectory() as tmp:
            root = pathlib.Path(tmp)
            ipa = root / "app.ipa"
            ipa.write_bytes(b"fixture")
            source = root / "source.json"
            initial = {"apps":[{"bundleIdentifier":"com.theringcorrupts.live1907","version":"0.4.9.5","buildVersion":"179","versions":[]}]}
            source.write_text(json.dumps(initial))
            original = source.read_bytes()
            env = dict(os.environ, DISTRIBUTION_REPOSITORY="example/repo", TAG="test", VERSION="0.4.9.5", BUILD_VERSION="177", IPA=str(ipa), RELEASE_NOTES="fixture")
            subprocess.run([sys.executable,str(script)],cwd=root,env=env,check=True)
            self.assertEqual(source.read_bytes(),original)
            env["BUILD_VERSION"]="179"
            subprocess.run([sys.executable,str(script)],cwd=root,env=env,check=True)
            self.assertEqual(source.read_bytes(),original)
            env.update(VERSION="0.4.9.6",BUILD_VERSION="180")
            subprocess.run([sys.executable,str(script)],cwd=root,env=env,check=True)
            published = json.loads(source.read_text())["apps"][0]
            self.assertEqual(published["version"],"0.4.9.6")
            self.assertEqual(published["buildVersion"],"180")
            self.assertTrue(published["downloadURL"].startswith("https://github.com/example/repo/releases/download/"))
    def test_invalid_fails_closed(self):
        for version, build in [("latest","12"),("0.5.0","unknown"),("0.5.0","-1")]:
            with self.assertRaises(ValueError):
                release_key(version, build)

if __name__ == "__main__":
    unittest.main()
