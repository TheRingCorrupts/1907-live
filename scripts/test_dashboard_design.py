from pathlib import Path
import unittest

ROOT=Path(__file__).resolve().parents[1]
IOS=ROOT/"iOS/Live1907"

class DashboardDesignTests(unittest.TestCase):
    def test_selected_palette_and_scoreboard(self):
        palette=(IOS/"DashboardDesign.swift").read_text()
        app=(IOS/"Live1907App.swift").read_text()
        home=app.split("struct HomeView: View",1)[1].split("struct MatchesView:",1)[0]
        for marker in ["0xFFC574","0xFFB8C4","0x9DE3B5","0xD2D5DD","0x8DBDFF"]:
            self.assertIn(marker,palette)
        self.assertIn("DashboardPalette.outcome(last.result,scheme)",home)
        self.assertIn("DashboardPalette.zone(zone,scheme)",home)
        self.assertIn("MatchAtmosphere(home:match.home,away:match.away)",app)
        score=home.split("private func resultTeam",1)[1].split("private func leagueCard",1)[0]
        self.assertLess(score.index("Words.team(team,lang)"),score.index("score.map"))
        self.assertIn("AppFont.number",score)
        self.assertNotIn("ResultIndicator(",home)
        self.assertNotIn("Text(Words.get(\"GD\"",home)
        self.assertIn("Button {selectedMatch=last}",home)
        self.assertIn("Button {openMatches(2)}",home)
    def test_colour_contrast(self):
        def luminance(rgb):
            values=[((rgb>>shift)&255)/255 for shift in (16,8,0)]
            return sum(w*(v/12.92 if v<=.04045 else ((v+.055)/1.055)**2.4) for w,v in zip((.2126,.7152,.0722),values))
        def contrast(a,b):
            high,low=sorted((luminance(a),luminance(b)),reverse=True)
            return (high+.05)/(low+.05)
        for surface,ink in [(0xFFC574,0x783900),(0xFFB8C4,0x98132D),(0x9DE3B5,0x075C30),(0xD2D5DD,0x454955),(0x8DBDFF,0x123F91),(0x85DDB9,0x075C39),(0x30251C,0xFFB15B),(0x2D2024,0xFF8796),(0x1D3026,0x65DC99),(0x29292D,0xC5C5CB)]:
            self.assertGreaterEqual(contrast(surface,ink),4.5)
    def test_native_typography_and_packaging(self):
        font=(IOS/"AppFont.swift").read_text()
        workflow=(ROOT/".github/workflows/build.yml").read_text()
        project=(ROOT/"iOS/project.yml").read_text()
        self.assertIn(".system(style,design:.default).weight(resolved)",font)
        self.assertIn(".system(style,design:.default).weight(weight).monospacedDigit()",font)
        self.assertNotIn(".width(",font)
        self.assertNotIn(".custom(",font)
        self.assertNotIn("CTFontManagerRegisterFontsForURL",font)
        self.assertNotIn("Live1907Sans-",font)
        self.assertNotIn("Live1907Score-",font)
        self.assertNotIn("prepare-roboto.py",workflow)
        self.assertNotIn("prepare-inter.py",workflow)
        self.assertNotIn("path: Live1907/Fonts",project)
        self.assertIn("excludes: [Fonts]",project)
        self.assertIn('test ! -d "$RUNNER_TEMP/ipa/Payload/Live1907.app/Fonts"',workflow)
        self.assertIn('MARKETING_VERSION: "0.5.3"',project)


if __name__=="__main__":
    unittest.main()
