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
        self.assertIn("EditionRankSummary(row:row,teamCount:rows.count",home)
        self.assertIn("EditionRankSummary(position:standing.position",home)
        self.assertIn("teamCount:nil,champions:false",home)
        self.assertNotIn("private func leagueCard",home)
        self.assertIn(".background {EditionMatchBackdrop()}",app)
        self.assertIn("EditionTabBar(selection:tabSelection,language:language)",app)
        self.assertIn("MatchdayEdition.isComo(name) ? comoSize:opponentSize",app)
        self.assertIn("MatchCard(match:next,onOpen:{selectedMatch=next}).padding(.horizontal,-18)",home)
        card=app.split("struct MatchCard: View",1)[1].split("struct MatchRow:",1)[0]
        self.assertIn("ScoreboardLiveBadge(observation:live",card)
        self.assertIn("ScoreboardGoals(goals:scoringGoals",card)
        self.assertIn("onBlue:false",card)
        self.assertNotIn("LiveMatchLabel(observation:live",card)
        self.assertIn("MatchdayEdition.resultBackground(last.result,scheme)",home)
        score=home.split("private func resultTeam",1)[1]
        self.assertIn("Words.team(team,lang).uppercased()",score)
        self.assertIn("MatchdayEdition.isComo(team) ? .title2:.subheadline",score)
        self.assertIn('Text(last.score ?? "—")',home)
        self.assertIn("showsTableLink:true",home)
        self.assertNotIn("ResultIndicator(",home)
        self.assertNotIn("Text(Words.get(\"GD\"",home)
        self.assertIn("Button {selectedMatch=last}",home)
        self.assertIn("Button {openMatches(2)}",home)
    def test_design_fidelity(self):
        app=(IOS/"Live1907App.swift").read_text()
        shared=(IOS/"MatchdayEdition.swift").read_text()
        club=(IOS/"ClubArchiveViews.swift").read_text()
        news=app.split("struct NewsView: View",1)[1].split("struct SquadView: View",1)[0]
        squad=app.split("struct SquadView: View",1)[1].split("struct MoreView: View",1)[0]
        more=app.split("struct MoreView: View",1)[1].split("struct SettingsMenu",1)[0]
        self.assertIn(".safeAreaInset(edge:.bottom,spacing:0)",app)
        self.assertIn(".subheadline.weight(index == selection",shared)
        self.assertIn("minHeight:44,alignment:.center",shared)
        self.assertIn("EditionSearchField",news)
        self.assertNotIn("in:Capsule()",news)
        self.assertIn("filter == category ? Heritage.controlText(scheme):Color.clear",news)
        self.assertIn("ArticleRow(article:first,featured:true)",news)
        self.assertIn("EditionSectionLabel",squad)
        self.assertNotIn("selectedPlayer=featured",squad)
        self.assertIn("Text(String(squad.count))",squad)
        self.assertIn("SettingsDetailPage",more)
        self.assertIn("NewsTranslationSettings()",more)
        self.assertIn("DataStatusView()",more)
        self.assertIn("ComoKnockoutView(matches:data.matches",app)
        knockout=(IOS/"ComoKnockoutView.swift").read_text()
        self.assertIn("legs.count==2",knockout)
        self.assertIn("Full competition bracket not available",knockout)
        self.assertIn("MatchRow(match:match)",knockout)
        self.assertIn("LazyVStack(spacing:0)",squad)
        self.assertNotIn("Surface {",squad)
        self.assertNotIn("List {",more)
        self.assertIn('Text("Como 1907")',more)
        self.assertIn('Text("Como 1907")',club.split("struct TheClubView: View",1)[1])
    def test_rank_tracker_and_results(self):
        app=(IOS/"Live1907App.swift").read_text()
        shared=(IOS/"MatchdayEdition.swift").read_text()
        women=(IOS/"WomenFootball.swift").read_text()
        self.assertIn("EditionRankSummary(row:como,teamCount:rows.count",app)
        self.assertIn("rankSize:CGFloat=79",shared)
        rank=shared.split("private var rank:some View",1)[1].split("private func metric",1)[0]
        self.assertIn(".fixedSize(horizontal:true,vertical:false).layoutPriority(2)",rank)
        self.assertNotIn(".lineLimit(1)",rank)
        self.assertIn("ForEach(1...teamCount",shared)
        self.assertIn("position==self.position ? 18:7",shared)
        self.assertIn("if let teamCount {tracker(teamCount)}",shared)
        self.assertIn("FootballZone.european(position):FootballZone.domestic(position,women:women)",shared)
        self.assertIn("LeagueTableView(rows:data.table,women:true,season:data.season,asOf:data.tableAsOf)",women)
        self.assertIn("editorialResult:mode==1",women)
        self.assertIn("editorialResult:mode==1",app)
        self.assertIn("EditionResultBackdrop(result:result,score:score)",app)
        self.assertIn("Color.primary.opacity(0.045)",shared)
        self.assertIn("EditionRankBackdrop()",shared)
        self.assertIn("Path(ellipseIn:rect)",shared)
        self.assertIn("RoundedRectangle(cornerRadius:12)",shared)
        self.assertIn("match.localTime()",app)
        self.assertNotIn("onWatch",app)
        self.assertIn("comoSize:CGFloat=51",app)
        self.assertIn("opponentSize:CGFloat=24",app)
        self.assertIn("editionTeam(match.home)",app)
        self.assertIn("editionTeam(match.away)",app)
        self.assertIn("AnyView(BroadcastGuide(match:current))",app)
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
        exclusions = [entry.strip().strip('"').strip("'")
                      for line in project.splitlines()
                      if line.strip().startswith("excludes: [")
                      for entry in line.split("[",1)[1].split("]",1)[0].split(",")]
        self.assertIn("Fonts", exclusions)
        self.assertIn("PrivacyInfo.xcprivacy", exclusions)
        self.assertIn("path: Live1907/PrivacyInfo.xcprivacy\n        buildPhase: resources",project)
        self.assertIn('test ! -d "$RUNNER_TEMP/ipa/Payload/Live1907.app/Fonts"',workflow)
        versions=[line.split(":",1)[1].strip().strip('"')
                  for line in project.splitlines()
                  if line.strip().startswith("MARKETING_VERSION:")]
        self.assertEqual(len(versions),1,"Expected one marketing version")
        self.assertRegex(versions[0],r"\A[0-9]+(?:\.[0-9]+){1,3}\Z")
        self.assertTrue((ROOT/"release-notes"/(versions[0]+".md")).is_file(),
                        "Missing release notes for marketing version")


if __name__=="__main__":
    unittest.main()
