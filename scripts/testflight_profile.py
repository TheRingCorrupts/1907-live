"""Build and verify two explicit TestFlight profiles without changing normal app releases."""
import argparse
import json
import os
from pathlib import Path
import plistlib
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


def stage(profile):
    require(os.environ.get("GITHUB_ACTIONS") == "true", "Use a disposable CI checkout")
    if profile == "internal-sample":
        internal_beta.stage()
    else:
        verify_normal_sources(ROOT)
        print("Normal app resources retained; this is not content clearance.")


def verify_external(app, root=ROOT):
    verify_normal_sources(root)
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
                      "players": [{"name": "Player"}], "news": [{"id": "news-1"}]}
                     if name == "snapshot.json" else [])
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
