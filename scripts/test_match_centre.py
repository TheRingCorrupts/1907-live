from pathlib import Path
import unittest
ROOT=Path(__file__).resolve().parents[1]
class Tests(unittest.TestCase):
    def test_match_centre_fallback_and_cache(self):
        app=(ROOT/"iOS/Live1907/Live1907App.swift").read_text()
        centre=(ROOT/"iOS/Live1907/PitchMatchCentre.swift").read_text()
        self.assertIn("PitchMatchCentre(match:current) { editorialFallback(current) }",app)
        self.assertIn('next.status=="finished" && (!next.stale || next.isIncomplete)',centre)
        self.assertIn("let incomplete:Bool?",centre)
        self.assertIn("finishedAttempts >= 20",centre)
        self.assertIn("if showRating,let minutes=player.minutes",centre)
        self.assertIn("if showRating,let goals=player.goals",centre)
        self.assertIn('if lineup.confirmed,detail?.status != "not_started"',centre)
        self.assertIn("else if let knockoutLabel",app)
        self.assertIn("payload.matches.first(where:{$0.matches(match)})",centre)
        self.assertIn("lineup.confirmed",centre)
        self.assertIn("guard previewDetail == nil,phase == .active",centre)
        self.assertIn("liveUpdates.acceptScorers(merged,for:match)",centre)
        self.assertIn("previewDetail == nil,team==",centre)
        self.assertIn("Task.isCancelled",centre)
        self.assertNotIn('Image("Venezia2026")',app)
        self.assertIn("var body: some View { EmptyView() }",app)
        sheet=app.split("struct MatchDetailsSheet: View",1)[1].split("@ViewBuilder private func editorialFallback",1)[0]
        self.assertIn("MatchCard(match: current,compact:true)",sheet)
        self.assertNotIn("Match information",sheet)
        self.assertLess(sheet.index("PitchMatchCentre"),sheet.index("BroadcastGuide"))
        self.assertIn("saved = !recent",centre)
        self.assertIn("A partial response must not erase",centre)
        self.assertIn("delta >= -60*60 ? 30",centre)
        self.assertIn("preservingConfirmedLineups",centre)
if __name__=="__main__":unittest.main()
