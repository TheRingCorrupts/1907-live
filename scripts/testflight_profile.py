"""Build and verify two explicit TestFlight profiles without changing normal app releases."""
import argparse
import json
import os
from pathlib import Path
import plistlib
import shutil
from urllib.parse import urlsplit
import tempfile
import unittest

import internal_beta

PROFILES = ("internal-sample", "external-candidate")
ROOT = Path(__file__).resolve().parents[1]
PHONE = {"UIInterfaceOrientationPortrait", "UIInterfaceOrientationLandscapeLeft",
         "UIInterfaceOrientationLandscapeRight"}
TABLET = PHONE | {"UIInterfaceOrientationPortraitUpsideDown"}


def require(condition, message):
    if not condition:
        raise ValueError(message)


def verify_normal_sources(root):
    spec = (root / "iOS/project.yml").read_text()
    require("InternalOfflineBeta" not in spec and "INTERNAL_BETA" not in spec,
            "External candidate must use the normal unstaged project")
    require('INFOPLIST_KEY_CFBundleDisplayName: "1907 Plus"' in spec,
            "Normal app display name is required")
    snap = json.loads((root / "data/snapshot.json").read_bytes())
    require(snap.get("dataStatus", {}).get("mode") != "sample",
            "Sample snapshot cannot be packaged as an external candidate")
    require(bool(snap.get("matches")) and bool(snap.get("players")),
            "Missing normal football and squad resources")
    for item in snap["matches"] + snap.get("news", []):
        require(not item["id"].startswith("sample-"), "Unexpected sample record")
    for name in internal_beta.FILES:
        require((root / "data" / name).is_file(), f"Missing normal resource: {name}")


TCC_NAMES = {"Tutto Calcio Como", "Tutto Calcio Como · Transfers",
             "Tutto Calcio Como · Academy", "Tutto Calcio Como · Women"}


def approved_link(value):
    try:
        u = urlsplit(value)
        return (u.scheme == "https" and u.hostname in {"www.tuttocalciocomo.it", "tuttocalciocomo.it"}
                and u.username is None and u.password is None and u.port is None)
    except (ValueError, TypeError):
        return False


def stage_external_news(root):
    snap_path = root / "data/snapshot.json"
    snap = json.loads(snap_path.read_bytes())
    allowed = []
    for article in snap.get("news", []):
        if article.get("publisher") not in TCC_NAMES or not approved_link(article.get("urlIT")) or not approved_link(article.get("url")):
            continue
        title = article.get("titleIT")
        if not isinstance(title, str) or not title.strip() or len(title) > 350:
            continue
        allowed.append(dict(id=article["id"], category=article["category"], title=title, titleIT=title,
                            date=article["date"], url=article["urlIT"], urlIT=article["urlIT"],
                            publisher=article["publisher"], credit="RSS · beta"))
    snap["news"] = allowed
    snap_path.write_text(json.dumps(snap, ensure_ascii=False, indent=2) + "\n")
    config_path = root / "data/news-sources.json"
    config = json.loads(config_path.read_bytes())
    config["sources"] = [dict(s, imageHosts=[], previewMetadata=False, serverEnabled=False, serverImages=False)
                         for s in config.get("sources", [])
                         if s.get("name") in TCC_NAMES and approved_link(s.get("website"))
                         and (s.get("feed") is None or approved_link(s["feed"]))]
    config.pop("disabledSources", None)
    config.pop("newsEndpoint", None)
    config_path.write_text(json.dumps(config, ensure_ascii=False, indent=2) + "\n")


def verify_external_news(root):
    snap = json.loads((root / "data/snapshot.json").read_bytes())
    for article in snap.get("news", []):
        require(article.get("publisher") in TCC_NAMES and approved_link(article.get("url")) and approved_link(article.get("urlIT")),
                "Unapproved bundled article")
        require(article.get("title") == article.get("titleIT") and article.get("url") == article.get("urlIT"),
                "Unexpected translated title or different link")
        require(not any(article.get(k) for k in ("summary", "summaryIT", "imageURL", "imageCredit")),
                "Unexpected article body or photograph")
    config = json.loads((root / "data/news-sources.json").read_bytes())
    require(not config.get("newsEndpoint"), "Unapproved central news feed")
    for source in config.get("sources", []):
        require(source.get("name") in TCC_NAMES and approved_link(source.get("website")) and
                (source.get("feed") is None or approved_link(source["feed"])) and
                not source.get("imageHosts") and not source.get("previewMetadata") and
                not source.get("serverEnabled") and not source.get("serverImages"),
                "Unapproved bundled source")


# Remove unused third-party media references from the external archive itself.
# Names, factual football data, original source links and normal app data remain.
MEDIA_KEYS = {"teamCrests", "competitionLogos", "imageSource", "photoURL", "crestURL", "imageURL", "imageCredit"}
MEDIA_FILES = ("snapshot.json", "club-rosters.json", "women-football.json")


def without_media(value):
    if isinstance(value, dict):
        return {key: without_media(item) for key, item in value.items() if key not in MEDIA_KEYS}
    if isinstance(value, list):
        return [without_media(item) for item in value]
    return value


def stage_external_media(root):
    for name in MEDIA_FILES:
        path = root / "data" / name
        value = json.loads(path.read_bytes())
        path.write_text(json.dumps(without_media(value), ensure_ascii=False, indent=2) + "\n")


def verify_external_media(root):
    for name in MEDIA_FILES:
        value = json.loads((root / "data" / name).read_bytes())
        require(value == without_media(value), f"Unexpected media references: {name}")


def stage(profile):
    require(os.environ.get("GITHUB_ACTIONS") == "true", "Use a disposable CI checkout")
    if profile == "internal-sample":
        internal_beta.stage()
    else:
        verify_normal_sources(ROOT)
        stage_external_news(ROOT)
        stage_external_media(ROOT)
        # Reuse the sample profile's conservative visual asset allowlist, not its invented data.
        assets = ROOT / "iOS/Live1907/Assets.xcassets"
        for path in assets.iterdir():
            if path.name not in {"Contents.json", "AppIcon.appiconset"}:
                if path.is_dir():
                    shutil.rmtree(path)
                else:
                    path.unlink()
        verify_external_news(ROOT)
        verify_external_media(ROOT)
        print("Real football resources retained; bundled news and imagery restricted. Content clearance still required.")


def verify_external(app, root=ROOT):
    verify_normal_sources(root)
    verify_external_news(root)
    verify_external_media(root)
    info = plistlib.loads((app / "Info.plist").read_bytes())
    require(info.get("CFBundleIdentifier") == "com.theringcorrupts.live1907", "Wrong bundle identifier")
    require(info.get("CFBundleDisplayName") == "1907 Plus", "Wrong normal display name")
    require(not info.get("InternalOfflineBeta", False), "Sample plist flag in external candidate")
    require(set(info.get("UIDeviceFamily", [])) == {1, 2}, "Missing device family")
    require(set(info.get("UISupportedInterfaceOrientations", [])) == PHONE, "Missing phone orientations")
    require(set(info.get("UISupportedInterfaceOrientations~ipad", [])) == TABLET, "Missing iPad orientations")
    require(not info.get("UIRequiresFullScreen", False), "Unexpected full-screen restriction")
    for name in internal_beta.FILES:
        require((app / name).read_bytes() == (root / "data" / name).read_bytes(),
                f"Packaged resource differs from normal app: {name}")
    require((app / "PrivacyInfo.xcprivacy").read_bytes() ==
            (root / "iOS/Live1907/PrivacyInfo.xcprivacy").read_bytes(), "Privacy manifest differs")
    print("Verified normal app identity and bundled data parity; rights and runtime parity still require review.")


def verify(profile, app):
    if profile == "internal-sample":
        internal_beta.verify(app)
    else:
        verify_external(app)


class ProfileTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name)
        self.app = self.root / "Test.app"
        self.app.mkdir()
        (self.root / "data").mkdir()
        (self.root / "iOS/Live1907").mkdir(parents=True)
        (self.root / "iOS/project.yml").write_text('INFOPLIST_KEY_CFBundleDisplayName: "1907 Plus"\n')
        self.info = {"CFBundleIdentifier": "com.theringcorrupts.live1907",
                     "CFBundleDisplayName": "1907 Plus", "UIDeviceFamily": [1, 2],
                     "UISupportedInterfaceOrientations": sorted(PHONE),
                     "UISupportedInterfaceOrientations~ipad": sorted(TABLET)}
        self.write_info()
        for name in internal_beta.FILES:
            value = ({"dataStatus": {"mode": "editorial"}, "matches": [{"id": "match-1"}],
                      "players": [{"name": "Player"}], "news": []}
                     if name == "snapshot.json" else {"sources": []} if name == "news-sources.json" else [])
            raw = json.dumps(value).encode()
            (self.root / "data" / name).write_bytes(raw)
            (self.app / name).write_bytes(raw)
        privacy = plistlib.dumps({})
        (self.root / "iOS/Live1907/PrivacyInfo.xcprivacy").write_bytes(privacy)
        (self.app / "PrivacyInfo.xcprivacy").write_bytes(privacy)

    def write_info(self):
        (self.app / "Info.plist").write_bytes(plistlib.dumps(self.info))

    def test_normal_candidate(self):
        verify_external(self.app, self.root)

    def test_news_policy_removes_unapproved_content(self):
        path = self.root / "data/snapshot.json"
        snap = json.loads(path.read_bytes())
        approved = dict(id="news-1", category="Football", date="2026-12-15", publisher="Tutto Calcio Como",
                        title="Translated", titleIT="Titolo", url="https://www.tuttocalciocomo.it/story",
                        urlIT="https://www.tuttocalciocomo.it/story", summary="Body", imageURL="https://example.com/image.jpg")
        snap["news"] = [approved, dict(approved, id="bad", publisher="TUTTOmercatoWEB"),
                        dict(approved, id="spoof", url="https://tuttocalciocomo.it.example.com/story")]
        path.write_text(json.dumps(snap))
        stage_external_news(self.root)
        result = json.loads(path.read_bytes())["news"]
        self.assertEqual(len(result), 1)
        self.assertEqual(result[0]["title"], "Titolo")
        self.assertNotIn("summary", result[0])
        self.assertNotIn("imageURL", result[0])
        verify_external_news(self.root)

    def test_external_media_keeps_factual_roster_and_match_data(self):
        path = self.root / "data/snapshot.json"
        value = json.loads(path.read_bytes())
        value.update(teamCrests={"Como": "https://example.com/crest.png"},
                     players=[{"name": "Player", "photoURL": "https://example.com/player.png",
                               "profile": {"sourceURL": "https://example.com/facts"}}],
                     leagueTable=[{"team": "Como", "points": 12, "crestURL": "https://example.com/crest.png"}])
        path.write_text(json.dumps(value))
        with self.assertRaises(ValueError):
            verify_external_media(self.root)
        stage_external_media(self.root)
        verify_external_media(self.root)
        clean = json.loads(path.read_bytes())
        self.assertEqual(clean["matches"], value["matches"])
        self.assertEqual(clean["players"], [{"name": "Player", "profile": {"sourceURL": "https://example.com/facts"}}])
        self.assertEqual(clean["leagueTable"], [{"team": "Como", "points": 12}])
        self.assertNotIn("teamCrests", clean)

    def test_external_runtime_scope(self):
        swift = ROOT / "iOS/Live1907"
        football = (swift / "Live1907App.swift").read_text()
        self.assertIn('ExternalBeta.enabled ? "1907.snapshot.external.v1" : "1907.snapshot.v7"', football)
        self.assertIn("var baseline = data\n            // The beta uses its staged editorial snapshot, not an unrestricted remote replacement.\n            if !ExternalBeta.enabled {", football)
        news = (swift / "ComoNewsStore.swift").read_text()
        self.assertIn("guard !ExternalBeta.enabled else { return acceptedConfig }", news)
        stats = (swift / "ComoStatisticsData.swift").read_text()
        self.assertIn("guard !InternalBeta.enabled, !ExternalBeta.enabled else", stats)
        self.assertIn("EXTERNAL_BETA", (ROOT / ".github/scripts/sign-testflight.sh").read_text())

    def test_reject_sample_identity(self):
        self.info["InternalOfflineBeta"] = True
        self.write_info()
        with self.assertRaises(ValueError):
            verify_external(self.app, self.root)

    def test_reject_changed_resource(self):
        (self.app / "news-sources.json").write_text("{}")
        with self.assertRaises(ValueError):
            verify_external(self.app, self.root)

    def test_reject_sample_source(self):
        snap = self.root / "data/snapshot.json"
        value = json.loads(snap.read_bytes())
        value["dataStatus"]["mode"] = "sample"
        snap.write_text(json.dumps(value))
        with self.assertRaises(ValueError):
            verify_external(self.app, self.root)

    def test_reject_missing_orientation(self):
        del self.info["UISupportedInterfaceOrientations~ipad"]
        self.write_info()
        with self.assertRaises(ValueError):
            verify_external(self.app, self.root)

    def test_reject_changed_privacy_manifest(self):
        (self.app / "PrivacyInfo.xcprivacy").write_bytes(b"changed")
        with self.assertRaises(ValueError):
            verify_external(self.app, self.root)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("action", choices=("stage", "verify", "self-test"))
    parser.add_argument("profile", choices=PROFILES, nargs="?")
    parser.add_argument("app", type=Path, nargs="?")
    args = parser.parse_args()
    if args.action == "self-test":
        result = unittest.TextTestRunner(verbosity=2).run(
            unittest.defaultTestLoader.loadTestsFromTestCase(ProfileTests))
        raise SystemExit(0 if result.wasSuccessful() else 1)
    if args.profile is None:
        parser.error("profile required")
    if args.action == "stage":
        stage(args.profile)
    elif args.app is None:
        parser.error("app path required")
    else:
        verify(args.profile, args.app)
