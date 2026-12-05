from pathlib import Path
import re
import unittest

ROOT = Path(__file__).resolve().parents[1]
APP = (ROOT / "iOS/Live1907/Live1907App.swift").read_text()
LANG = (ROOT / "iOS/Live1907/InterfaceLanguage.swift").read_text()

class InterfaceTests(unittest.TestCase):
    def test_home_table_route_resets_matches_view(self):
        self.assertIn("tableCompetition=0; matchMode=mode; matchesRoute += 1; selection=1", APP)
        self.assertIn(".id(matchesRoute)", APP)
        self.assertIn("leagueCard(position:", APP)
        self.assertIn("openMatches(2)", APP)
    def test_language_catalog(self):
        keys = re.findall(r'^        "([^"]+)": \[', LANG, re.M)
        self.assertEqual(len(keys), len(set(keys)))
        self.assertGreater(len(keys), 100)
        for key in ["Home", "Matches", "Women", "Standings", "News", "Language"]:
            self.assertIn(key, keys)
        self.assertIn('["en","it","fr","es","de","id"]', LANG)

if __name__ == "__main__":
    unittest.main()
