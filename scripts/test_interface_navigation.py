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
        home = APP.split("struct HomeView: View",1)[1].split("struct MatchesView:",1)[0]
        self.assertIn("EditionRankSummary(row:row,teamCount:rows.count", home)
        self.assertIn("EditionRankSummary(position:standing.position", home)
        self.assertNotIn("private func leagueCard", home)
        self.assertIn("openMatches(2)", APP)
    def test_language_catalog(self):
        keys = re.findall(r'^        "([^"]+)": \[', LANG, re.M)
        self.assertEqual(len(keys), len(set(keys)))
        self.assertGreater(len(keys), 100)
        for key in ["Home", "Matches", "Women", "Standings", "News", "Language"]:
            self.assertIn(key, keys)
        self.assertIn('["en","it","fr","es","de","id"]', LANG)

    def test_localized_home_rank_and_competitions(self):
        for key in ["Recent form", "FT", "Champions League", "Coppa Italia"]:
            self.assertIn(f'"{key}": [', LANG)
        shared = (ROOT / "iOS/Live1907/MatchdayEdition.swift").read_text()
        self.assertIn("InterfaceLanguage.rankLabel(position,language:lang)", shared)
        self.assertIn("Words.competition(match.competition,lang)", APP)
        self.assertIn("Words.get(\"Recent form\",\"Forma recente\",lang)", APP)
        self.assertIn('if (11...13).contains(lastTwo)', LANG)
        self.assertIn('case "id": return "Peringkat', LANG)
        translation = (ROOT / "iOS/Live1907/NewsTranslation.swift").read_text()
        self.assertIn('if article.publisher == "Como 1907 (IT)" { return "it" }', translation)

    def test_native_tab_palette(self):
        tab = (ROOT / "iOS/Live1907/TabNavigation.swift").read_text()
        self.assertIn("NativeTabPalette.installDefaults()", APP)
        self.assertIn("EditionTabBar(selection:tabSelection,language:language)", APP)
        self.assertIn(".toolbar(.hidden,for:.tabBar)", APP)
        self.assertNotIn(".toolbarColorScheme(scheme, for: .tabBar)", APP)
        self.assertIn("item.selected.iconColor = selected", tab)
        self.assertIn("item.selected.titleTextAttributes = [.foregroundColor: selected]", tab)
        self.assertIn("appearance.compactInlineLayoutAppearance", tab)
        self.assertIn("bar.scrollEdgeAppearance = config", tab)
        self.assertIn("NativeTabPalette.apply(to: tab.tabBar, scheme: scheme)", tab)

    def test_primary_action_and_more_layout(self):
        card = APP.split("struct MatchCard: View", 1)[1].split("struct MatchRow: View", 1)[0]
        self.assertIn("Button(action:onOpen)", card)
        self.assertIn('Words.get("Match centre","Centro partita",lang)', card)
        self.assertIn(".foregroundStyle(Heritage.controlText(scheme))", card)
        self.assertIn(".frame(minHeight:44)", card)
        self.assertIn(".background {EditionMatchBackdrop()}", card)
        self.assertIn("EditionTitle(title:Words.get", APP)
        more = APP.split("struct MoreView: View {", 1)[1]
        self.assertIn(".toolbar(.hidden,for:.navigationBar)", more)
        self.assertIn("EditionSectionLabel", more)
        self.assertNotIn('detail(Words.get("Broadcast country"',more)
        self.assertIn('link("1907plus.com", "globe", "https://1907plus.com/")',more)
        self.assertNotIn("List {", more)
        self.assertIn(".frame(minHeight:44)", more)

    def test_palette_contrast_and_zone_roles(self):
        theme = (ROOT / "iOS/Live1907/HeritageDesign.swift").read_text()
        status = (ROOT / "iOS/Live1907/FootballStatus.swift").read_text()
        def luminance(rgb):
            channels = [((rgb >> shift) & 255) / 255 for shift in (16,8,0)]
            linear = [v/12.92 if v <= .04045 else ((v+.055)/1.055)**2.4 for v in channels]
            return sum(a*b for a,b in zip(linear,(.2126,.7152,.0722)))
        def contrast(a,b):
            high, low = sorted((luminance(a),luminance(b)),reverse=True)
            return (high+.05)/(low+.05)
        for role, light, dark in [
            ("controlText",0x0555B8,0x66A6FF),("europa",0xBC4900,0xFFAD42),
            ("positive",0x087F4B,0x39D98A),("negative",0xD01E36,0xFF667D),
            ("muted",0x626D7B,0xA6AFBD),("playoff",0x6D49C8,0xB9A1FF)
        ]:
            for rgb in (light,dark):
                self.assertIn(f"0x{rgb:06X}",theme)
            self.assertGreaterEqual(contrast(light,0xFFFFFF),4.5,role)
            self.assertGreaterEqual(contrast(dark,0x131313),4.5,role)
            self.assertGreaterEqual(contrast(dark,0x000000),4.5,role)
            self.assertIn(f"Heritage.{role}(scheme)",status)
        # Result-specific rows retain semantic colour and readable labels in both themes.
        palette = (ROOT / "iOS/Live1907/DashboardDesign.swift").read_text()
        outcome = palette.split("static func outcome",1)[1].split("static func zone",1)[0]
        pairs = re.findall(r"light:0x([0-9A-F]{6}),dark:0x([0-9A-F]{6}),lightInk:0x([0-9A-F]{6}),darkInk:0x([0-9A-F]{6})", outcome)
        self.assertEqual(len(pairs), 3)
        self.assertEqual([a for a,_,_,_ in pairs], ["EDF7F0", "FCEFF1", "F1F3F5"])
        for light, dark, light_ink, dark_ink in pairs:
            self.assertGreaterEqual(contrast(int(light,16),int(light_ink,16)),4.5)
            self.assertGreaterEqual(contrast(int(dark,16),int(dark_ink,16)),4.5)
        self.assertIn('case "D":return Heritage.muted(scheme)',status)
        self.assertIn("case .europa:return Heritage.europa(scheme)",status)
        self.assertIn("case .relegation,.eliminated:return Heritage.negative(scheme)",status)

    def test_como_identity_and_broadcast_layout(self):
        theme = (ROOT / "iOS/Live1907/HeritageDesign.swift").read_text()
        broadcast = (ROOT / "iOS/Live1907/RegionalSupport.swift").read_text()
        pitch = (ROOT / "iOS/Live1907/PitchMatchCentre.swift").read_text()
        self.assertIn("static func teamText", theme)
        self.assertIn("Heritage.teamText(team,scheme)", APP)
        self.assertIn("Heritage.teamText(team,scheme)", pitch)
        self.assertIn("Heritage.teamText(name,scheme)", APP)
        self.assertIn("Text(coachName).font(MatchdayEdition.headline).foregroundStyle(.primary)", APP)
        self.assertIn("serviceRow(item.name,scope(item))", broadcast)
        self.assertIn("Link(destination:item.source)", broadcast)
        self.assertIn("Sources and schedules",broadcast)
        self.assertNotIn("1907 Live.",broadcast)
        self.assertIn("Confirmed for this match", broadcast)
        self.assertIn("Heritage.selectedControl(scheme)", broadcast)

    def test_tab_reset_requests_and_native_back(self):
        tab = (ROOT / "iOS/Live1907/TabNavigation.swift").read_text()
        self.assertIn("struct TabScrollRequest: Equatable", tab)
        self.assertIn("transaction.disablesAnimations = true", tab)
        self.assertIn("tap.cancelsTouchesInView = false", tab)
        self.assertIn("tap.delaysTouchesEnded = false", tab)
        self.assertNotIn(".onChange(of:selected) { _, value in resetTab(value,animated:false) }", APP)
        self.assertIn("resetTab(index,animated:true)", APP)
        self.assertIn("scrollEvents.indices.contains(index)", APP)
        self.assertIn('Color.clear.frame(height:1).id("tab-top")', APP)
        self.assertNotIn('.background(alignment:.top) {Color.clear.frame(height:1).id("tab-top")', APP)
        self.assertIn('request.perform(proxy,to:"tab-top",reduceMotion:reduceMotion)', APP)
        self.assertIn('request.perform(proxy,to:"more-top",reduceMotion:reduceMotion)', APP)
        self.assertIn("NavigationStack(path:$homeNewsPath)", APP)
        self.assertIn("NavigationStack(path:$newsPath)", APP)
        self.assertIn("NavigationLink(value:NewsRoute(article:article))", APP)
        reader = APP.split("struct NewsReader: View",1)[1].split("struct HomeView: View",1)[0]
        self.assertNotIn("NavigationStack {", reader)
        self.assertIn(".toolbar(.visible,for:.navigationBar)", reader)
        self.assertIn("CADisableMinimumFrameDurationOnPhone: true", (ROOT / "iOS/project.yml").read_text())
        page = APP.split("struct Page<",1)[1].split("struct SnapshotNote",1)[0]
        self.assertNotIn("@EnvironmentObject private var store",page)
        self.assertIn(".modifier(PageRefresh(action:refreshAction))",page)
        self.assertIn(".presentationContentInteraction(.scrolls)",APP)
        self.assertIn("LazyVStack(spacing:0)",APP.split("struct SquadView",1)[1])

    def test_bright_indicators_and_readable_light_labels(self):
        theme = (ROOT / "iOS/Live1907/HeritageDesign.swift").read_text()
        status = (ROOT / "iOS/Live1907/FootballStatus.swift").read_text()
        for role, rgb in [("europa", "FF9500"), ("positive", "28C76F"), ("negative", "FF3B30"), ("playoff", "9B73FF")]:
            self.assertIn(f"static func {role}Accent", theme)
            self.assertIn(f"rgb(0x{rgb})", theme)
            self.assertIn(f"Heritage.{role}Accent(scheme)", status)
        self.assertNotIn("Circle().fill(zone.accent(scheme))", status)
        self.assertNotIn("Circle().fill(ResultTone.accent(result,scheme))", status)
        self.assertIn("DashboardPalette.zone(zone,scheme).accent", status)
        self.assertIn("ResultTone.color(result,scheme)", status)
        self.assertIn("LeagueZoneLabel(zone:zone,lang:lang)", APP)
        self.assertIn("ResultIndicator(result:result,lang:lang)", APP)
        self.assertIn("ForEach(recentForm)", APP)
        home = APP.split("struct HomeView: View",1)[1].split("struct MatchesView:",1)[0]
        self.assertIn("ForEach(Array(recentForm.reversed().prefix(3)))", home)
        self.assertIn("MatchRow(match:match,editorialResult:true)", home)
        self.assertLess(home.index("MatchRow(match:match,editorialResult:true)"), home.index("if !recentForm.isEmpty"))
        self.assertLess(home.index("if !recentForm.isEmpty"), home.index("EditionRankSummary(row:row"))
        self.assertEqual(home.count("if !recentForm.isEmpty"),1)
        self.assertIn("openMatches(1)", home)
        self.assertNotIn("lastResultCard(", home)
        row = APP.split("struct MatchRow: View",1)[1].split("struct MatchDetailsSheet:",1)[0]
        self.assertIn(".accessibilityValue(ResultTone.label(result,lang))",row)
        self.assertIn("MatchdayEdition.resultBackground(result,scheme)", row)
        self.assertIn("MatchDetailsSheet(match: match)", row)
        self.assertIn("MatchdayEdition.isComo(name) ? .headline", row)
        self.assertIn("formLetter(result)", APP)
        self.assertIn("liveUpdates.observation(for:m) == nil", APP)
        self.assertIn(".suffix(5)", APP)
        self.assertIn("Button {selectedMatch=match}", APP)
        self.assertNotIn("fill(zone.color(scheme))", APP)

    def test_performance_guards(self):
        news = (ROOT / "iOS/Live1907/NewsPhoto.swift").read_text()
        translation = (ROOT / "iOS/Live1907/NewsTranslation.swift").read_text()
        self.assertIn("HeritageNews.index(articles,categories:categories,filter:filter)", APP)
        self.assertIn("dayLabels.object(forKey:key)", APP)
        self.assertIn("failures.object(forKey:url as NSURL)", APP)
        self.assertIn("imageFailures.object(forKey:url as NSURL)", news)
        self.assertIn("inFlight[imageKey] = nil",news)
        thumbnail = APP.split("struct NewsThumbnail:View",1)[1].split("struct NewsRoute:",1)[0]
        article_row = APP.split("struct ArticleRow: View",1)[1].split("struct OriginalArticleBrowser",1)[0]
        self.assertIn("maxPixelSize:hero ? 960:360",thumbnail)
        self.assertNotIn("maxPixelSize:featured",thumbnail)
        self.assertIn("maxPixelSize:featured ? 960:360",article_row)
        model = APP.split("struct Match:",1)[1].split("@MainActor\nfinal class FootballStore",1)[0]
        self.assertIn("private enum FixtureDateMemo",model)
        self.assertIn("FixtureDateMemo.dates.object(forKey:key)",APP)
        self.assertIn("FixtureDateMemo.labels.object(forKey:key)",APP)
        self.assertIn("AppDataLifecycle",APP)
        self.assertIn("Task.sleep(for:.milliseconds(350))",translation)
        self.assertIn("@EnvironmentObject private var roster:ClubRosterStore",(ROOT/"iOS/Live1907/PitchMatchCentre.swift").read_text())
        self.assertIn("kCGImageSourceShouldCacheImmediately:true", news)
        self.assertIn("loaded.image != nil || loaded.retryAfter > Date()", news)
        self.assertIn("cachedKeys.contains(cacheKey(headline,target))", translation)
        self.assertIn("onCancel:{preparation.cancel()}", translation)
        self.assertIn("guard !changed.isEmpty else { return }", translation)

    def test_shared_refresh_and_roster(self):
        for name in ["Live1907App.swift","ClubRosterStore.swift","WomenFootball.swift","ComoNewsStore.swift"]:
            code = (ROOT / "iOS/Live1907" / name).read_text()
            self.assertIn("await refreshCompletion.wait()",code)
            self.assertIn("refreshCompletion.begin()",code)
            self.assertIn("refreshCompletion.finish()",code)
        self.assertIn("@StateObject private var sharedRoster = ClubRosterStore()",APP)
        self.assertIn(".environmentObject(sharedRoster)",APP)
        self.assertIn("@EnvironmentObject private var birthdayRoster:ClubRosterStore",APP)
        self.assertIn("@EnvironmentObject private var clubRoster:ClubRosterStore",APP)
        self.assertIn("livePollDelay = candidates.isEmpty ? 60 : 15",APP)
        self.assertIn("Task.sleep(for:.seconds(store.livePollDelay))",APP)
        self.assertIn("else { reselectTab(value) }",APP)
        self.assertIn("lastReselectedTab != index",APP)
        self.assertIn(".allowsHitTesting(false)",APP.split("struct Surface<",1)[1].split("private struct DefaultPageRefresh",1)[0])
        news = (ROOT / "iOS/Live1907/ComoNewsStore.swift").read_text()
        self.assertIn("if nextSaved != saved",news)
        self.assertIn("if directory != accepted",news)
        self.assertIn("if sourceLastSuccess != success",news)

if __name__ == "__main__":
    unittest.main()
