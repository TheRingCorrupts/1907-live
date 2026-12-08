from pathlib import Path
import json, datetime, unittest
ROOT=Path(__file__).resolve().parents[1]
class Tests(unittest.TestCase):
    def test_birth_dates(self):
        roster=json.loads((ROOT/"data/club-rosters.json").read_text())
        for team in ("men","women"):
            for player in roster[team]:
                profile=player["profile"] or {}
                if "birthDate" in profile:
                    date=datetime.date.fromisoformat(profile["birthDate"])
                    self.assertTrue(1956<=date.year<=2012)
                    self.assertTrue(profile["birthSource"].startswith("https://"))
                    self.assertEqual(len(profile["countryCode"]),2)
    def test_birthday_and_rights_first_ui(self):
        app=(ROOT/"iOS/Live1907/Live1907App.swift").read_text()
        self.assertIn("PlayerBirthday.daysUntil",app)
        self.assertIn("birthdayRoster.refresh",app)
        self.assertNotIn('Image("Venezia2026")',app)
        self.assertIn("sortedPlayers(filtered",app)
if __name__=="__main__":unittest.main()
