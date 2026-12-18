#!/usr/bin/env bash
# Runs only in the protected, main-only manual signing job.
set -euo pipefail
case "${BETA_PROFILE:-}" in
  internal-sample) BETA_FLAGS=INTERNAL_BETA; INTERNAL_ONLY=true ;;
  external-candidate) BETA_FLAGS=EXTERNAL_BETA; INTERNAL_ONLY=false ;;
  *) echo 'Unknown or missing TestFlight profile'; exit 1 ;;
esac
if [[ "$UPLOAD_REQUESTED" == true && "$BETA_PROFILE" == external-candidate ]]; then
  if [[ "${EXTERNAL_APPROVED_SHA:-}" != "$GITHUB_SHA" ]]; then
    echo 'External upload blocked: explicit content/privacy clearance for this exact commit is required.'
    exit 1
  fi
fi
if [[ "$UPLOAD_REQUESTED" == true && "$DISTRIBUTION_READY" != true ]]; then
  echo 'Upload blocked: confirm distribution readiness first.'
  exit 1
fi
# The protected workflow can check approval before Xcode setup, without receiving credentials.
if [[ "${1:-}" == --check-approval ]]; then
  echo 'Selected TestFlight profile passed the release approval checks.'
  exit 0
fi
if [[ $# -ne 0 ]]; then echo 'Unknown signing argument'; exit 1; fi
: "${APPLE_TEAM_ID:?Set APPLE_TEAM_ID in the testflight environment}"
: "${BUILD_CERTIFICATE_BASE64:?Missing distribution certificate secret}"
: "${BUILD_PROVISION_PROFILE_BASE64:?Missing provisioning profile secret}"
: "${P12_PASSWORD:?Missing certificate password secret}"
[[ "$APPLE_TEAM_ID" =~ ^[A-Z0-9]{10}$ ]]
if [[ "$UPLOAD_REQUESTED" == true ]]; then
  : "${ASC_KEY_ID:?Missing ASC_KEY_ID}"
  : "${ASC_ISSUER_ID:?Missing ASC_ISSUER_ID}"
  : "${ASC_PRIVATE_KEY:?Missing ASC_PRIVATE_KEY}"
  [[ "$ASC_KEY_ID" =~ ^[A-Z0-9]{10}$ ]]
fi
test -f Live1907/PrivacyInfo.xcprivacy
umask 077
WORK="$(mktemp -d "$RUNNER_TEMP/1907-signing.XXXXXX")"
KEYCHAIN_PATH="$WORK/signing.keychain-db"
PROFILE_PATH=""
cleanup() {
  if [[ -n "$PROFILE_PATH" ]]; then rm -f "$PROFILE_PATH"; fi
  security delete-keychain "$KEYCHAIN_PATH" >/dev/null 2>&1 || true
  rm -rf "$WORK"
}
trap cleanup EXIT
printf '%s' "$BUILD_CERTIFICATE_BASE64" | base64 -D > "$WORK/distribution.p12"
printf '%s' "$BUILD_PROVISION_PROFILE_BASE64" | base64 -D > "$WORK/distribution.mobileprovision"
unset BUILD_CERTIFICATE_BASE64 BUILD_PROVISION_PROFILE_BASE64
security cms -D -i "$WORK/distribution.mobileprovision" > "$WORK/profile.plist"
# Reject wrong-team, development, ad hoc, expired or wildcard profiles before signing.
PROFILE_UUID="$(python3 - "$WORK/profile.plist" "$APPLE_TEAM_ID" <<'PY'
import datetime, plistlib, re, sys
p = plistlib.load(open(sys.argv[1], "rb"))
team = sys.argv[2]
e = p.get("Entitlements", {})
def require(condition, message):
    if not condition: raise SystemExit(message)
require(team in p.get("TeamIdentifier", []), "Provisioning profile team mismatch")
require(e.get("application-identifier") == team + ".com.theringcorrupts.live1907", "Provisioning profile bundle identifier mismatch")
require(e.get("com.apple.developer.team-identifier") == team, "Profile entitlement team mismatch")
require(e.get("get-task-allow") is False and not p.get("ProvisionedDevices") and not p.get("ProvisionsAllDevices"), "App Store Connect distribution profile required")
require(p["ExpirationDate"].replace(tzinfo=datetime.timezone.utc) > datetime.datetime.now(datetime.timezone.utc), "Provisioning profile expired")
uuid = p["UUID"]
require(re.fullmatch(r"[A-Fa-f0-9-]{36}", uuid), "Invalid profile UUID")
print(uuid)
PY
)"
KEYCHAIN_PASSWORD="$(openssl rand -hex 32)"
security create-keychain -p "$KEYCHAIN_PASSWORD" "$KEYCHAIN_PATH"
security set-keychain-settings -lut 3600 "$KEYCHAIN_PATH"
security unlock-keychain -p "$KEYCHAIN_PASSWORD" "$KEYCHAIN_PATH"
security import "$WORK/distribution.p12" -P "$P12_PASSWORD" -T /usr/bin/codesign -T /usr/bin/security -t cert -f pkcs12 -k "$KEYCHAIN_PATH"
unset P12_PASSWORD
security set-key-partition-list -S apple-tool:,apple:,codesign: -s -k "$KEYCHAIN_PASSWORD" "$KEYCHAIN_PATH" >/dev/null
unset KEYCHAIN_PASSWORD
security list-keychains -d user -s "$KEYCHAIN_PATH" "$HOME/Library/Keychains/login.keychain-db"
security find-identity -v -p codesigning "$KEYCHAIN_PATH" > "$WORK/identities.txt"
CERT_SHA1="$(python3 - "$WORK/profile.plist" "$WORK/identities.txt" <<'PY'
import hashlib, plistlib, re, sys
p = plistlib.load(open(sys.argv[1], "rb"))
allowed = {hashlib.sha1(c).hexdigest().upper() for c in p["DeveloperCertificates"]}
identities = re.findall(r'([A-Fa-f0-9]{40}) "Apple Distribution:[^"]+"', open(sys.argv[2]).read())
matches = sorted({i.upper() for i in identities} & allowed)
if len(matches) != 1: raise SystemExit("Expected one valid Apple Distribution identity matching the profile and private key")
print(matches[0])
PY
)"
PROFILE_DIR="$HOME/Library/Developer/Xcode/UserData/Provisioning Profiles"
mkdir -p "$PROFILE_DIR"
PROFILE_PATH="$PROFILE_DIR/$PROFILE_UUID.mobileprovision"
cp "$WORK/distribution.mobileprovision" "$PROFILE_PATH"
rm -f "$WORK/distribution.p12"
echo 'Verified distribution identity and matching App Store Connect provisioning profile.'
BUILD_NUMBER=$((10000 + GITHUB_RUN_NUMBER * 100 + GITHUB_RUN_ATTEMPT))
ARCHIVE="$RUNNER_TEMP/1907-testflight.xcarchive"
xcodebuild -project Live1907.xcodeproj -scheme Live1907 -configuration Release -destination 'generic/platform=iOS' -archivePath "$ARCHIVE" DEVELOPMENT_TEAM="$APPLE_TEAM_ID" CURRENT_PROJECT_VERSION="$BUILD_NUMBER" CODE_SIGN_STYLE=Manual CODE_SIGN_IDENTITY="$CERT_SHA1" PROVISIONING_PROFILE_SPECIFIER="$PROFILE_UUID" SWIFT_ACTIVE_COMPILATION_CONDITIONS="$BETA_FLAGS" archive
APP="$ARCHIVE/Products/Applications/Live1907.app"
plutil -lint "$APP/PrivacyInfo.xcprivacy"
cmp Live1907/PrivacyInfo.xcprivacy "$APP/PrivacyInfo.xcprivacy"
cmp ../LICENSE "$APP/LICENSE"
python3 ../scripts/testflight_profile.py verify "$BETA_PROFILE" "$APP"
codesign --verify --strict "$APP"
test "$(/usr/libexec/PlistBuddy -c 'Print CFBundleIdentifier' "$APP/Info.plist")" = com.theringcorrupts.live1907
test "$(/usr/libexec/PlistBuddy -c 'Print CFBundleVersion' "$APP/Info.plist")" = "$BUILD_NUMBER"
security cms -D -i "$APP/embedded.mobileprovision" > "$WORK/embedded.plist"
test "$(/usr/libexec/PlistBuddy -c 'Print UUID' "$WORK/embedded.plist")" = "$PROFILE_UUID"
xcodebuild -help > "$WORK/xcodebuild-help.txt" 2>&1
grep -q testFlightInternalTestingOnly "$WORK/xcodebuild-help.txt"
DESTINATION=export
if [[ "$UPLOAD_REQUESTED" == true ]]; then DESTINATION=upload; fi
python3 - "$WORK/ExportOptions.plist" "$APPLE_TEAM_ID" "$CERT_SHA1" "$PROFILE_UUID" "$DESTINATION" "$INTERNAL_ONLY" <<'PY'
import plistlib, sys
path, team, cert, profile, destination, internal_only = sys.argv[1:]
assert internal_only in ('true', 'false')
with open(path, "wb") as f:
    plistlib.dump(dict(method="app-store-connect", destination=destination, teamID=team,
        signingStyle="manual", signingCertificate=cert,
        provisioningProfiles={"com.theringcorrupts.live1907": profile},
        manageAppVersionAndBuildNumber=False, testFlightInternalTestingOnly=(internal_only == 'true')), f)
PY
if [[ "$UPLOAD_REQUESTED" != true ]]; then
  unset ASC_PRIVATE_KEY
  xcodebuild -exportArchive -archivePath "$ARCHIVE" -exportPath "$WORK/export" -exportOptionsPlist "$WORK/ExportOptions.plist"
  test -n "$(find "$WORK/export" -maxdepth 1 -name '*.ipa' -type f -print -quit)"
  echo 'Signed archive and local distribution export verified. No upload requested.'
  exit 0
fi
KEY_PATH="$WORK/AuthKey_$ASC_KEY_ID.p8"
printf '%s\n' "$ASC_PRIVATE_KEY" > "$KEY_PATH"
unset ASC_PRIVATE_KEY
# Authenticate upload only. Never enable automatic provisioning or certificate creation.
xcodebuild -exportArchive -archivePath "$ARCHIVE" -exportPath "$WORK/export" -exportOptionsPlist "$WORK/ExportOptions.plist" -authenticationKeyPath "$KEY_PATH" -authenticationKeyID "$ASC_KEY_ID" -authenticationKeyIssuerID "$ASC_ISSUER_ID"
