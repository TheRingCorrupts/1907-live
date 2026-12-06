from pathlib import Path
import unittest
ROOT=Path(__file__).resolve().parents[1]
class Tests(unittest.TestCase):
    def test_match_centre_fallback_and_cache(self):
        app=(ROOT/"iOS/Live1907/Live1907App.swift").read_text()
        centre=(ROOT/"iOS/Live1907/PitchMatchCentre.swift").read_text()
        self.assertIn("PitchMatchCentre(match:current) { editorialFallback(current) }",app)
        self.assertIn("next.status==\"finished\" && !next.stale",centre)
        self.assertIn("payload.matches.first(where:{$0.matches(match)})",centre)
        self.assertIn("lineup.confirmed",centre)
        self.assertIn("guard phase == .active",centre)
        self.assertIn("Task.isCancelled",centre)
        self.assertIn('Image("Venezia2026")',app)
        self.assertIn("CrestPresentation.edge(for:team)",app)
        sheet=app.split("struct MatchDetailsSheet: View",1)[1].split("@ViewBuilder private func editorialFallback",1)[0]
        self.assertIn("MatchCard(match: current,compact:true)",sheet)
        self.assertNotIn("Match information",sheet)
        self.assertLess(sheet.index("PitchMatchCentre"),sheet.index("BroadcastGuide"))
        self.assertIn("saved = !recent",centre)
        self.assertIn("A partial response must not erase",centre)
if __name__=="__main__":unittest.main()
