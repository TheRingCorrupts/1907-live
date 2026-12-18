import json, os, datetime, pathlib
p = pathlib.Path("source.json")
source = json.loads(p.read_text())
base = "https://github.com/" + os.environ["DISTRIBUTION_REPOSITORY"] + "/releases/download/" + os.environ["TAG"] + "/"
version = os.environ["VERSION"]
date = datetime.datetime.now(datetime.timezone.utc).isoformat()
size = pathlib.Path(os.environ["IPA"]).stat().st_size
app = {
  "name": "1907 Plus", "bundleIdentifier": "com.theringcorrupts.live1907",
  "developerName": "1907 Plus", "subtitle": "Independent Como 1907 fan app",
  "localizedDescription": "Browse delayed football data, fixtures, standings, publisher news feeds and the first-team squad. Not a real-time feed.",
  "iconURL": base + "AppIcon.png", "tintColor": "0068E8",
  "version": version, "buildVersion": os.environ["BUILD_VERSION"], "versionDate": date, "versionDescription": os.environ["RELEASE_NOTES"],
  "downloadURL": base + "1907-Live.ipa", "size": size,
  "versions": [{"version": version, "buildVersion": os.environ["BUILD_VERSION"], "date": date, "downloadURL": base + "1907-Live.ipa", "size": size, "minOSVersion": "17.0", "localizedDescription": os.environ["RELEASE_NOTES"]}]
}
previous = next((a for a in source.get("apps",[]) if a.get("bundleIdentifier") == app["bundleIdentifier"]), {})
# Compare marketing version first and numeric CI build second. A rerun
# or an older checkout must never replace a newer installable listing.
from release_order import release_key
if previous and release_key(previous["version"], previous["buildVersion"]) >= release_key(version, app["buildVersion"]):
    print("Source already lists an equal or newer version/build; leaving it unchanged.")
    raise SystemExit(0)
history = previous.get("versions", [])
for entry in history:
    if entry.get("version") == "0.2.6" and not entry.get("buildVersion") and "build-18/" in entry.get("downloadURL", ""):
        entry["buildVersion"] = "18"
app["versions"] += [entry for entry in history if entry.get("downloadURL") != app["downloadURL"]][:4]
source["name"] = "1907 Plus"
source["iconURL"] = app["iconURL"]
source["apps"] = [app]
p.write_text(json.dumps(source, indent=2) + "\n")
