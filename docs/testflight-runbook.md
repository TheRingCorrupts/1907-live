# 1907 Plus — TestFlight runbook

## Verified repository baseline
- XcodeGen project: iOS/project.yml; scheme Live1907; bundle ID com.theringcorrupts.live1907.
- Marketing version at preparation: 0.6.5; iOS deployment target 17.0; iPhone and iPad.
- Existing unsigned IPA release/source.json workflow stays unchanged.
- App Store Connect uploads require Xcode 26 and iOS 26 SDK (Apple requirement since April 28, 2026).
- This branch adds a separate manual workflow, defaulting to a credential-free preflight. It has not yet been executed.

## Before signing/upload
1. Activate Apple Developer Program membership, accept agreements and register the exact existing explicit bundle ID. Create an iOS app record with that ID; suggested name 1907 Plus (subject to availability), SKU 1907PLUS-IOS, primary language English.
2. Complete a source and dependency audit for required-reason APIs and include an accurate iOS/Live1907/PrivacyInfo.xcprivacy. Check archive inclusion. Do not assume absence of analytics means no privacy manifest is required. Review actual network data, logs, retention and privacy declarations.
3. Confirm that beta-distributed content, graphics and data are covered by permissions; disable any unsupported content before distributing. Verify current production backend availability and test the migrated gateway independently. Do not activate production as part of this workflow.
4. Configure GitHub environment testflight, restrict it to main, enable approvals if supported. Set environment variable APPLE_TEAM_ID. Create a team App Store Connect API key authorized for signing/provisioning and upload; store ASC_KEY_ID, ASC_ISSUER_ID and ASC_PRIVATE_KEY (entire p8 content) as environment secrets, never in the repository or chat. Team keys can have account-wide access; use minimum viable permissions and revoke when no longer needed.
5. Merge this PR only after review. Run Actions > TestFlight (manual) > Run workflow with upload unchecked; inspect logs. Run the existing full validation suite and real-device smoke tests separately; preflight runs a subset and checks the unsigned compile.
6. Only after passing the above, dispatch on main with upload checked. This attempts Xcode automatic signing and export/upload. If CI cannot obtain signing assets with the API key, set up a distribution certificate and matching App Store provisioning profile securely in CI rather than weakening checks. This path remains unverified until Apple credentials and a successful runner job are available.
7. App Store Connect > 1907 Plus > TestFlight: wait for processing, answer export compliance accurately, create internal group and add the owner. Do not invite outside testers or submit to public App Review until content permissions and release checks are complete.

## Suggested first internal test
- Launch, tab switching and scrolling; dark/light and language change.
- Men/women squads, fixtures, standings, match centre including no-match day and live transitions.
- Offline/error states, cached data, news links and permitted previews.
- Privacy/support pages, no misleading affiliation, no exposed provider secrets.
- Record device/OS/build, crash or issue, reproduction steps and screenshot.

## Apple references
- https://developer.apple.com/support/upcoming-requirements/requirement-20260428a
- https://developer.apple.com/help/app-store-connect/manage-builds/upload-builds/
- https://developer.apple.com/testflight/
- https://developer.apple.com/documentation/bundleresources/privacy_manifest_files
- https://developer.apple.com/help/app-store-connect/get-started/app-store-connect-api
