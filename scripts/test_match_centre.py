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
if __name__=="__main__":unittest.main()
