"""Guard against reintroducing rectangular crest backgrounds."""
from pathlib import Path
import unittest

APP = (Path(__file__).resolve().parents[1] / "iOS/Live1907/Live1907App.swift").read_text()
class LogoPresentationTests(unittest.TestCase):
    def test_crests_have_no_background_tiles(self):
        for start,end in [("struct Crest: View", "struct CompetitionMark: View"), ("struct CompetitionMark: View", "struct TeamMark: View")]:
            view = APP.split(start,1)[1].split(end,1)[0]
            self.assertNotIn(".background(", view)
            self.assertNotIn("darkLogoSupport", view)
            self.assertIn("CachedMedia", view)
    def test_crest_uses_original_media(self):
        view = APP.split("struct Crest: View",1)[1].split("struct CompetitionMark: View",1)[0]
        self.assertIn("crestURLs.first", view)
        self.assertNotIn("renderingMode(.template)", view)
    def test_dark_mode_marks_use_sharp_contrast(self):
        crest = APP.split("struct Crest: View",1)[1].split("struct CompetitionMark: View",1)[0]
        mark = APP.split("struct CompetitionMark: View",1)[1].split("struct TeamMark: View",1)[0]
        self.assertIn("logoOutline:edgeContrast", crest)
        self.assertNotIn(".shadow(", crest)
        self.assertIn('competition == "UEFA Champions League" ? Color.white : nil', mark)
        self.assertIn("width:27,height:27", mark)
        self.assertNotIn(".shadow(", mark)
    def test_serie_a_matte_cleanup_is_scoped(self):
        self.assertIn('url.path == "/football/leagues/135.png"',APP)
        self.assertIn('url.lastPathComponent == "cl11.png"',APP)
        self.assertIn("LeagueLogoCleanup.removingWhiteMatte(thumbnail)",APP)
        code=(Path(__file__).resolve().parents[1]/"iOS/Live1907/LeagueLogoCleanup.swift").read_text()
        self.assertIn("corners.allSatisfy",code)
        self.assertIn("255-matte",code)
        mark = APP.split("struct CompetitionMark: View",1)[1].split("struct TeamMark: View",1)[0]
        self.assertNotIn('competition == "Serie A" ? Color.white',mark)
        self.assertIn('darkLeagueArtwork: scheme == .dark && competition == "Serie A"',mark)
        self.assertIn("LeagueLogoCleanup.darkAppearance(cg)",APP)
        self.assertIn("MediaCache.darkLeagueImage(image)).renderingMode(.original)",APP)
    def test_venezia_local_asset_precedes_remote_cache(self):
        import json
        root = Path(__file__).resolve().parents[1]
        asset = root / "iOS/Live1907/Assets.xcassets/Venezia2026.imageset"
        contents = json.loads((asset/"Contents.json").read_text())
        self.assertEqual(contents["images"][0]["filename"], "venezia.svg")
        self.assertTrue(contents["properties"]["preserves-vector-representation"])
        svg = (asset/"venezia.svg").read_text()
        for color in ('fill="black"', 'fill="white"', '#FF6900', '#006937'):
            self.assertIn(color, svg)
        view = APP.split("struct Crest: View",1)[1].split("struct CompetitionMark: View",1)[0]
        self.assertIn('if CrestCatalog.key(team) == "venezia"',view)
        self.assertLess(view.index('Image("Venezia2026")'), view.index("CachedMedia(url: crestURLs.first"))
        self.assertNotIn("gamingtubebd",view)
if __name__ == "__main__":
    unittest.main()
