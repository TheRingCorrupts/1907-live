import json
from pathlib import Path
import unittest
from content_candidates import roster,women,cup,broadcasts
ROOT=Path(__file__).resolve().parents[2]/"data"
def read(name): return json.loads((ROOT/name).read_text())
class ContentCandidatesTests(unittest.TestCase):
    def test_roster_no_media(self):
        r=roster(read("club-rosters.json"))
        self.assertEqual(len(r["men"]),27)
        self.assertEqual(len(r["women"]),26)
        self.assertNotIn("photoURL",json.dumps(r))
        self.assertNotIn("coachHistory",r)
    def test_women_complete(self):
        w=women(read("women-football.json"))
        self.assertEqual(len(w["matches"]),27)
        self.assertEqual(len(w["table"]),12)
    def test_cup_isolated(self):
        c=cup(read("snapshot.json"))
        self.assertTrue(c["matches"])
        self.assertTrue(all(x["competition"]=="Coppa Italia" and "details" not in x for x in c["matches"]))
        self.assertNotIn("news",c)
    def test_broadcasts_no_extra_fields(self):
        b=broadcasts(read("broadcasts.json"))
        self.assertEqual(len(b["matches"]),3)
        self.assertTrue(all("source" in x and "listings" in x for x in b["matches"]))
