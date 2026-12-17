from pathlib import Path
from datetime import date
import json
import re
import unittest

ROOT = Path(__file__).resolve().parents[1]
APP = (ROOT / "iOS/Live1907/Live1907App.swift").read_text()
VIEWS = (ROOT / "iOS/Live1907/ClubArchiveViews.swift").read_text()
DATA = json.loads((ROOT / "data/club-archive.json").read_text())
CODES = {"en", "it", "fr", "es", "de", "id"}
CATEGORIES = {"origins", "stadium", "people", "honours", "matches", "culture", "women"}

class ClubArchiveTests(unittest.TestCase):
    def test_content(self):
        self.assertGreaterEqual(len(DATA), 37)
        self.assertGreaterEqual(sum(bool(e["date"]) for e in DATA), 22)
        self.assertEqual(len(DATA), len({e["id"] for e in DATA}))
        self.assertEqual({e["category"] for e in DATA}, CATEGORIES)
        for e in DATA:
            self.assertRegex(e["id"], r"^[a-z0-9-]+$")
            self.assertEqual(set(e["titles"]), CODES)
            self.assertEqual(set(e["bodies"]), CODES)
            self.assertTrue(all(v.strip() for v in e["titles"].values()))
            self.assertTrue(all(len(v.strip()) > 60 for v in e["bodies"].values()))
            self.assertTrue(e["sources"])
            self.assertTrue(all(s["url"].startswith("https://") and s["name"] for s in e["sources"]))
            self.assertIsInstance(e["opponents"], list)
            if e["date"]:
                self.assertEqual(date.fromisoformat(e["date"]).year, e["year"])
            self.assertNotIn("imageURL", e)

    def test_entry_points_and_local_storage(self):
        for marker in ["ClubArchiveHomeCards()", "TheClubView()", "ArchiveLocalDataView()"]:
            self.assertIn(marker, APP)
        self.assertIn('path: ../data/club-archive.json', (ROOT / "iOS/project.yml").read_text())
        self.assertIn('ClubArchiveMatchLinks(match:match)', (ROOT/"iOS/Live1907/PitchMatchCentre.swift").read_text())
        home=VIEWS.split("struct ClubArchiveHomeCards: View",1)[1].split("struct TheClubView: View",1)[0]
        self.assertNotIn("rotationEffect",home)
        self.assertIn("else if let fact = ClubArchive.fact",home)
        self.assertIn('clubArchiveSaved', VIEWS)
        self.assertIn('ClubArchive.anniversaries', VIEWS)
        self.assertIn('ClubArchive.fact', VIEWS)
        self.assertNotIn('AsyncImage(', VIEWS)
        self.assertNotIn('MediaCache.preload(preferred)', APP)
        self.assertNotIn('URLSession', VIEWS)

    def test_label_coverage(self):
        keys = set(re.findall(r'^            "([^"]+)":\[', VIEWS, re.M))
        used = set(re.findall(r'ClubArchiveLabels\.text\("([^"]+)"', VIEWS + APP))
        self.assertEqual(used - keys, set())
        self.assertTrue(CATEGORIES <= keys)

if __name__ == "__main__":
    unittest.main()
