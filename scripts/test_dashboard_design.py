from pathlib import Path
import unittest

ROOT=Path(__file__).resolve().parents[1]
IOS=ROOT/"iOS/Live1907"

class DashboardDesignTests(unittest.TestCase):
    def test_selected_palette_and_scoreboard(self):
        palette=(IOS/"DashboardDesign.swift").read_text()
        app=(IOS/"Live1907App.swift").read_text()
        home=app.split("struct HomeView: View",1)[1].split("struct MatchesView:",1)[0]
        for marker in ["0xFFC574","0xFCEFF1","0xEDF7F0","0xF1F3F5","0x8DBDFF"]:
            self.assertIn(marker,palette)
        results=app.split("struct MatchRow: View",1)[1].split("struct MatchDetailsSheet:",1)[0]
        self.assertIn("DashboardPalette.outcome(result,scheme)",results)
        self.assertIn("ForEach(Array(recentForm.reversed().prefix(3)))",home)
        self.assertIn("MatchRow(match:match,editorialResult:true)",home)
        self.assertIn("EditionRankSummary(row:row,teamCount:rows.count",home)
        self.assertIn("EditionRankSummary(position:standing.position",home)
        self.assertIn("teamCount:nil,champions:false",home)
        self.assertNotIn("private func leagueCard",home)
        self.assertIn(".background {EditionMatchBackdrop()}",app)
        self.assertIn("EditionTabBar(selection:tabSelection,language:language)",app)
        self.assertIn("MatchdayEdition.isComo(name) ? comoSize:opponentSize",app)
        self.assertIn("MatchCard(match:next,onOpen:{selectedMatch=next})",home)
        self.assertNotIn('Words.get("Upcoming fixtures"',home)
        self.assertIn("ClubArchiveHomeCards()",home)
        self.assertIn("FixtureDateColumn(day:match.localDay(),lang:lang,compact:true)",results)
        self.assertIn("resultTeam(match.home,score:separate ? homeScore:nil)",results)
        self.assertIn("resultTeam(match.away,score:separate ? awayScore:nil)",results)
        self.assertIn("let homeScore=resolved.homeScore.map",results)
        self.assertIn("let awayScore=resolved.awayScore.map",results)
        card=app.split("struct MatchCard: View",1)[1].split("struct MatchRow:",1)[0]
        self.assertIn("ScoreboardLiveBadge(observation:live",card)
        self.assertIn("ScoreboardGoals(goals:scoringGoals",card)
        self.assertIn("onBlue:true",card)
        self.assertNotIn("LiveMatchLabel(observation:live",card)
        self.assertNotIn("overlay(alignment:.top)",card)
        self.assertIn("dynamicTypeSize.isAccessibilitySize",card)
        self.assertIn("MatchdayEdition.signature.accessibilityHidden", (IOS/"MatchdayEdition.swift").read_text())
        self.assertIn("0x0555B8", (IOS/"HeritageDesign.swift").read_text())
        self.assertIn("MatchdayEdition.resultBackground(result,scheme)",results)
        score=results.split("private func resultTeam",1)[1]
        self.assertIn("Words.team(name,lang)",score)
        self.assertIn("MatchdayEdition.isComo(name) ? .title3 : .subheadline",score)
        self.assertIn("Text(score).font(AppFont.number(.title2,weight:.bold))",results)
        self.assertNotIn(".uppercased()",score)
        self.assertNotIn("lastResultCard(",home)
        self.assertIn("showsTableLink:true",home)
        self.assertNotIn("ResultIndicator(",home)
        self.assertNotIn("Text(Words.get(\"GD\"",home)
        self.assertIn("MatchDetailsSheet(match: match)",results)
        self.assertIn("Button {openMatches(2)}",home)
    def test_design_fidelity(self):
        app=(IOS/"Live1907App.swift").read_text()
        shared=(IOS/"MatchdayEdition.swift").read_text()
        club=(IOS/"ClubArchiveViews.swift").read_text()
        news=app.split("struct NewsView: View",1)[1].split("struct SquadView: View",1)[0]
        squad=app.split("struct SquadView: View",1)[1].split("struct MoreView: View",1)[0]
        more=app.split("struct MoreView: View",1)[1].split("struct SettingsMenu",1)[0]
        self.assertIn(".safeAreaInset(edge:.bottom,spacing:0)",app)
        self.assertIn("AppFont.font(.caption2,weight:index == selection",shared)
        self.assertIn("minHeight:49",shared)
        self.assertIn("Image(systemName:symbols[index])",shared)
        self.assertIn(".accessibilityLabel(labels[index])",shared)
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
        self.assertIn("rankSize:CGFloat=34",shared)
        rank=shared.split("private var rank:some View",1)[1].split("private func metric",1)[0]
        self.assertIn(".fixedSize(horizontal:true,vertical:false).layoutPriority(2)",rank)
        self.assertNotIn(".lineLimit(1)",rank)
        self.assertIn("ForEach(1...teamCount",shared)
        self.assertIn("position==self.position ? 13:8",shared)
        self.assertIn("Circle().fill(position==self.position",shared)
        self.assertIn("if let teamCount {tracker(teamCount)}",shared)
        self.assertIn("FootballZone.european(position):FootballZone.domestic(position,women:women)",shared)
        self.assertIn("LeagueTableView(rows:data.table,women:true,season:data.season,asOf:data.tableAsOf)",women)
        self.assertIn("editorialResult:mode==1",women)
        self.assertIn("editorialResult:mode==1",app)
        self.assertIn("MatchdayEdition.resultBackground(result,scheme)",app)
        summary=shared.split("struct EditionRankSummary:View",1)[1].split("struct EditionResultBackdrop:View",1)[0]
        self.assertNotIn(".background{EditionRankBackdrop()}",summary)
        self.assertNotIn("signatureFooter",summary)
        self.assertNotIn(".clipShape(",summary)
        self.assertIn("value?.accent(scheme) ?? Heritage.controlSurface(scheme)",summary)
        self.assertIn("zone(position)?.color(scheme) ?? Heritage.controlText(scheme)",summary)
        self.assertIn("position==self.position && zone(position)==nil ? Heritage.controlText(scheme):ink(zone(position))",summary)
        self.assertIn("current.color(scheme)",summary)
        self.assertNotIn("Canvas {",shared)
        self.assertNotIn("Path(ellipseIn:rect)",shared)
        self.assertNotIn("Text(watermark)",shared)
        self.assertIn("match.localTime()",app)
        self.assertNotIn("onWatch",app)
        self.assertIn("comoSize:CGFloat=34",app)
        self.assertIn("opponentSize:CGFloat=23",app)
        self.assertIn("editionTeam(match.home,home:true)",app)
        self.assertIn("editionTeam(match.away,home:false)",app)
        self.assertIn("AnyView(BroadcastGuide(match:current))",app)
    def test_colour_contrast(self):
        def luminance(rgb):
            values=[((rgb>>shift)&255)/255 for shift in (16,8,0)]
            return sum(w*(v/12.92 if v<=.04045 else ((v+.055)/1.055)**2.4) for w,v in zip((.2126,.7152,.0722),values))
        def contrast(a,b):
            high,low=sorted((luminance(a),luminance(b)),reverse=True)
            return (high+.05)/(low+.05)
        for surface,ink in [(0xFFC574,0x783900),(0xFCEFF1,0xC92E49),(0xEDF7F0,0x126C3B),(0xF1F3F5,0x586673),(0x8DBDFF,0x123F91),(0x85DDB9,0x075C39),(0x30251C,0xFFB15B),(0x302126,0xFA92A4),(0x192B23,0x69D49A),(0x23272D,0xA6AFBB)]:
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
