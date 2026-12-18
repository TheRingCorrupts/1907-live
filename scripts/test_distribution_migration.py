import json
import pathlib
import unittest

ROOT = pathlib.Path(__file__).resolve().parents[1]
DIST = "TheRingCorrupts/1907-plus-distribution"
OLD = "TheRingCorrupts/1907-live"
FILES = ["data/snapshot.json","data/club-rosters.json","data/news-sources.json","data/women-football.json","data/broadcasts.json"]

class DistributionTests(unittest.TestCase):
    def test_ios_runtime_does_not_read_private_repo(self):
        for path in (ROOT / "iOS/Live1907").glob("*.swift"):
            source = path.read_text()
            self.assertNotIn(f"raw.githubusercontent.com/{OLD}/", source, path.name)
            self.assertNotIn("theringcorrupts.github.io/1907-live/", source, path.name)
        main = (ROOT / "iOS/Live1907/Live1907App.swift").read_text()
        self.assertIn('link("1907plus.com", "globe", "https://1907plus.com/")', main)
        self.assertNotIn('link("GitHub",', main)
        self.assertIn("1907Plus/\\(version) (https://1907plus.com/)", main)
        for page in ("privacy", "terms", "credits", "support"):
            self.assertIn(f'legalURL("{page}")', main)
        self.assertIn("path: ../LICENSE", (ROOT / "iOS/project.yml").read_text())
    def test_public_listing_and_mirror_allowlist(self):
        source = json.loads((ROOT / "source.json").read_text())
        self.assertEqual(len(source["apps"]), 1)
        app = source["apps"][0]
        self.assertTrue(app["downloadURL"].startswith(f"https://github.com/{DIST}/releases/download/"))
        self.assertTrue(all(v["downloadURL"].startswith(f"https://github.com/{DIST}/releases/download/") for v in app["versions"]))
        mirror = (ROOT / ".github/workflows/mirror-public-data.yml").read_text()
        paths = next(line.strip()[7:-1].split() for line in mirror.splitlines() if line.strip().startswith("paths=("))
        self.assertEqual(paths, FILES)
        self.assertIn('git add -- "${paths[@]}"', mirror)
        self.assertIn('cp -- "$GITHUB_WORKSPACE/$path" "$path"', mirror)
        self.assertIn("vars.DISTRIBUTION_READY == 'true'", mirror)
if __name__ == "__main__":
    unittest.main()
