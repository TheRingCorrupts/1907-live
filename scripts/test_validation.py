import copy
import json
import unittest
from pathlib import Path
from validate_snapshot import validate
from sync_football import team_label, rows_from

class ValidationTests(unittest.TestCase):
    def setUp(self):
        self.data = json.loads(Path("data/snapshot.json").read_text())

    def test_baseline(self):
        validate(self.data)

    def test_bad_score(self):
        d = copy.deepcopy(self.data)
        game = next(m for m in d["matches"] if m.get("homeScore") is not None)
        game["homeScore"] = -1
        with self.assertRaises(ValueError):
            validate(d)

    def test_mismatch(self):
        d = copy.deepcopy(self.data)
        d["standing"]["points"] += 1
        with self.assertRaises(ValueError):
            validate(d)

    def test_duplicate(self):
        d = copy.deepcopy(self.data)
        d["matches"].append(copy.deepcopy(d["matches"][0]))
        with self.assertRaises(ValueError):
            validate(d)

    def test_team_identity(self):
        self.assertEqual(team_label({"name": "Como 1907","shortName":"Como"}, set()), "Como")
        self.assertEqual(team_label({"name": "FC Internazionale Milano","shortName":"Inter Milan"}, {"Inter"}), "Inter")

    def test_reject_wrong_season(self):
        with self.assertRaises(ValueError):
            rows_from({"season":{"startDate":"2025-08-01"}},20,set(),2026)

if __name__ == "__main__":
    unittest.main()
