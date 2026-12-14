# TestFlight preparation — 0.6.6

Source audit based on main 07247870710288f90b33053077c7a19915c93a47: inspected all 32 iOS/Live1907 Swift files for imports, local storage, networking and required-reason API patterns; reviewed XcodeGen project. AppStorage and UserDefaults.standard store language, appearance, team preference, region, archive bookmarks, translations and downloaded football/news caches. Reason CA92.1 is appropriate for app-private defaults. No explicit required-reason calls for file timestamps, disk space, system boot time or active keyboard were found in this source scan. No third-party SDK package dependency is declared in project.yml. This is a source review, not a guarantee of binary-level coverage; inspect Apple validation and dependency changes.

PrivacyInfo.xcprivacy declares the identified required-reason API. Explicitly packaged as an app resource and checked against the source in unsigned and signed builds. No assertion of zero collected data: data collection/retention, Cloudflare and external image/news hosting are still subject to confirmation. The existing website privacy page is provisional. Finalize the data collection/tracking entries and App Store privacy answers after checking actual processing. See https://developer.apple.com/documentation/technotes/tn3183-adding-required-reason-api-entries-to-your-privacy-manifest and https://developer.apple.com/app-store/app-privacy-details/.

## Manual workflow
- testflight environment: restrict deployment to main. Secret names ASC_KEY_ID, ASC_ISSUER_ID, ASC_PRIVATE_KEY; variable APPLE_TEAM_ID. Never log or commit values.
- First run without options: unsigned Xcode 26 preflight. PRs run this without credentials.
- Select sign only on main: create signed archive, verify signature and manifest, discard archive at end of runner; no upload. May require additional certificate/provisioning permissions; diagnose failures instead of granting Admin by default.
- Upload remains blocked unless environment variable TESTFLIGHT_DISTRIBUTION_READY is explicitly true. Only set this after verifying actual data processing and relevant beta content rights, including provider feeds, news/photo assets and historical content; disable unsupported material before distribution. Confirm backend readiness and final manifest. Do not equate Apple approval with licensing.
- After upload processing, answer export compliance truthfully, enable internal owner testing, and verify device behavior. Do not distribute externally until separate release checks are complete.

No change to the existing unsigned release, Android or backend. No Apple upload is performed by a pull request.
