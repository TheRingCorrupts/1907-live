"""Guard the rights-first presentation against accidental image restoration."""
from pathlib import Path
import unittest

APP = (Path(__file__).resolve().parents[1] / "iOS/Live1907/Live1907App.swift").read_text()

class LogoPresentationTests(unittest.TestCase):
    def test_crests_do_not_render_or_fetch(self):
        view = APP.split("struct Crest: View",1)[1].split("struct TeamMark: View",1)[0]
        self.assertIn("EmptyView()", view)
        self.assertNotIn("CachedMedia", view)
        self.assertNotIn("Image(", view)

    def test_competition_names_without_marks(self):
        self.assertNotIn("CompetitionMark(", APP)
        self.assertIn("Text(match.competition)", APP)

    def test_team_names_remain_visible(self):
        view = APP.split("struct TeamMark: View",1)[1].split("struct PlayerPortrait: View",1)[0]
        self.assertIn("Text(Words.team(team, lang))", view)
        self.assertNotIn("Crest(", view)

    def test_player_numbers_replace_photos(self):
        view = APP.split("struct PlayerPortrait: View",1)[1].split("private struct ComoStatisticsPanel",1)[0]
        self.assertIn("String(player.number)", view)
        self.assertNotIn("CachedMedia", view)
        self.assertNotIn("photoURL", view)

    def test_coach_and_diagnostics_do_not_fetch_images(self):
        self.assertNotIn("CachedMedia(url: coachPhoto", APP)
        self.assertNotIn("ImageConnectionTest()", APP)
        self.assertNotIn('Image("Venezia2026")', APP)

if __name__ == "__main__":
    unittest.main()
