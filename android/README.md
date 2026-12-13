# 1907 Plus for Android — 0.5.0-alpha01

Native Kotlin / Jetpack Compose implementation, Android 10+. Development is isolated from iOS on the android-development branch.

## Development builds
Use JDK 17, Android SDK 35 and Gradle 8.9. From this directory run `gradle :app:assembleDebug :app:lintDebug`.
The APK is at app/build/outputs/apk/debug/app-debug.apk. GitHub Actions provides a debug-signed APK in its artifacts. Debug signatures may differ between runners; uninstall the previous debug build if Android rejects the update signature.

## Shared football data
- Same Cloudflare football-data.org standings and fixtures routes as iOS, with independent Serie A / Champions League validation, Europe/Rome kickoffs, and local last-good cache. Foreground PitchAPI polling during the 15-minute-before to four-hour-after kickoff window (approximately 15 seconds between polls); delayed Football-Data.org fallback no more than once per minute. Reports have source and freshness labels. Confirmed finals persist separately (up to 32) and do not alter league tables. The polling and fallback are not verified on a real device yet.
- Women’s football, club rosters and editorial headlines refresh from the existing main-branch data files. Publisher RSS and authorized image integrations are separate work.
- No API tokens are embedded. Failed provider requests leave saved competition data intact. The UI displays the refresh result instead of inventing scores.

## Stable APK distribution / in-app update check
The More screen checks public GitHub Android prereleases named android-build-N, with an APK asset named 1907-plus-android.apk. Signed APK downloads use Android DownloadManager; the user opens the APK from Downloads and Android checks the signature. Debug builds can also discover successful versioned GitHub Actions ZIP artifacts; these require manual extraction and may require GitHub sign-in. iOS releases are excluded.

The owner must first create and retain a private signing key. Do not commit the keystore or share passwords in chat. For example, on a machine with JDK installed:
```sh
keytool -genkeypair -v -keystore 1907-test-signing.p12 -storetype PKCS12 -alias 1907-test -keyalg RSA -keysize 3072 -validity 10000
base64 -w0 1907-test-signing.p12
```
Store the base64 output in GitHub Settings → Secrets and variables → Actions → New repository secret (ANDROID_KEYSTORE_B64), and add ANDROID_KEYSTORE_PASSWORD, ANDROID_KEY_ALIAS and ANDROID_KEY_PASSWORD (PKCS12 generally uses the same key/store password). Keep an offline backup. Review publisher and provider permissions before enabling the public test prerelease job. Set repository variable ANDROID_TEST_RELEASES=true only after those checks. Each successful Android push can then publish a signed prerelease; increment versionCode for each new signed build. Do not switch signing keys between releases. A debug installation normally needs a one-time uninstall before installing a permanently signed build; this clears local app data.

### First signed release verification
The first successful signed prerelease for versionCode 6 should provide a direct APK at `https://github.com/TheRingCorrupts/1907-live/releases/download/android-build-6/1907-plus-android.apk`. Verify the release job and APK installation before declaring signing or updates operational. Retain the same certificate for all subsequent builds; test in-place updates with a higher versionCode.

## 0.4.1 visual foundation
The Android Heritage theme now follows iOS HeritageDesign, AppFont and MatchdayEdition: named colour and type roles, 18 dp gutters, full-width Edition banners, underlined segments, editorial dividers, adaptive launcher icon and system-bar contrast. Team selection persists and editorial news follows the selected team. See [parity plan](docs/parity-plan.md) for staged work and acceptance checks. Actual visual parity still requires side-by-side device screenshots.

## Next milestones
- Validate backend responses and device navigation on a physical Android device.
- Verify PitchAPI live scores during a real match; implement match events, lineups, stats and broadcast guide.
- News RSS/permissions, authorized images, headline translation, article previews.
- Player season and historical stats, coach details, images where allowed.
- Six interface languages, archive search/bookmarks, tablet layouts, accessibility and performance testing.
- Google Play requirements and rights review before public store distribution.

No backend or iOS files are changed by this Android milestone.

## 0.4.2 stability
Team segments measure their own label rather than a full-width underline; team switches clear news search; standings remain within Matches; pull-to-refresh; stable keys for matches/news/table; startup and final-cache writes off the main thread; correct terminal-score checks; Coppa Italia refresh from validated main snapshot; shared security documentation. Main and Android bundled snapshot, roster, women's and archive blobs were already identical at inspection. No full branch merge, no claim of device parity. Signed build 7 is the first in-place upgrade test from signed build 6.

## 0.4.3 news and update reliability
Android reads the same central news endpoint and current source manifest as iOS, with an enabled-source/HTTPS publisher-host allowlist, recent headline cache, deduplication and feed-status reporting. Sky Sport and Corriere dello Sport paused on Android as broad, currently server-disabled sources; no shared source configuration or iOS changes. Not a measured feed-outage finding. No new publisher enabled, no images or article text fetched. Editorial/local news preserved; an unreachable config fails closed for automated headlines. Signed installations check daily on launch (manual check remains). Physical-device and live Worker verification outstanding.

## 0.4.4 match and squad parity
Matches follows iOS MatchRow and MatchesView: month groups, dedicated matchday section, compact fixtures, result bands, result legend and human-readable fixture state. Squad adds the blue edition overview, search, age/name sorting, known-age metadata, upcoming birthdays and official coach link. Missing birthdays remain unknown; average appears only when all ages are available. No player statistics or images invented. Signed build 9 remains compatible with prior stable signatures. Device checks still required.

## 0.5.0 Match Centre
Dedicated MatchCentreScreen, MatchCentreData and MatchCentreRules modules. Shared validated PitchAPI detail endpoint and request coalescing for goals and match centre; overview/events, confirmed or predicted lineups, coordinate-validated pitch/list, substitutes, ratings when present, statistics and matchday country-specific official TV listings. Complete final details cached; partial results retain richer existing detail. Editorial fallback preserves report goals, shirt numbers, substitutions, attendance and source. No inferred positions, fabricated statistics, or unverified photos. Referee and match-specific coaches are not in the inspected Pitch detail contract and remain pending. Provider and device validation still required; no iOS/Worker changes.

## 0.5.0.1 device feedback
Pre-match preview (known table, Como form and verified lineup status), three match tabs, matchday broadcasts within overview, green/red substitution indicators. Missing TV listing stays missing, not guessed. Signed updater downloads to app-specific storage, validates package name/version/signature, opens system installer on completion in foreground; permission screen only if needed. No silent install. First transition from build 10 still uses old download flow; test build 11 to later version in-app. No new publisher rights or iOS changes.

## 0.5.1 player and coach profiles
Team-coded timeline for all events (Como blue, opponent neutral; card colors and green/red substitution arrows retained). Profile overview, verified shared statistics endpoint, strict name/birth matching, complete competition scopes, no inferred zero, cached snapshots, season/competition selection and coach records. Women's profile snapshot metrics only when present. Historical aggregate, lineup-to-profile navigation and live coverage remain pending. Signed build 12 is the first test of the new installer from build 11. No iOS or Worker modifications.

## 0.5.2 News Edition
Tutto Calcio Como direct RSS (headline/link only) with bounded XML parser, recent cache and source-host validation. TUTTOmercatoWEB automatic feed paused on Android pending separate publisher permission; other existing editorial links preserved. Source filtering, category cleanup, featured headline, bilingual editorial fields, preview with original publisher link. No new photographs or machine translation enabled pending rights/privacy review; do not treat RSS permission as an image grant. No iOS or Worker change. Signed build 13.

## 0.5.3 Historical Statistics & Club Records
Expose validated history aggregate only with complete provider coverage, explicit covered-seasons label and per-season/competition options; never imply full career or complete all-time data. Archive reader, searchable categories, local bookmarks, six existing story languages, daily fact and exact dated anniversaries, related-opponent stories on match centre. Bundled sourced archive; no new API-Football redistribution or media. Full UI localisation and broader verified historical coverage remain pending. Signed build 14; iOS/Worker unchanged.

## 0.5.4 Performance & Navigation
Live clock state isolated from broad list rebuilding; idle polling 60s versus active 15s; final cache written only on confirmed-final changes. Foreground-only periodic refresh, updater waits for an active download, saved release discovery survives restart. Stable home item keys, memoized news/roster/fixture inputs; preserve match detail scroll and saveable tab state when visiting verified Como player profiles, with strict name and shirt match, and back navigation returns to match. Initial navigation effects no longer reset restored team/filter scroll. No benchmark or physical-device performance claim; verify signed upgrade and back/scroll behavior. Signed build 15, iOS/backend unchanged.

## 0.5.4.1 Update discovery hotfix
Reported symptom: phone shows Could not check for updates despite published signed build 15. Exact device-side network error not available. Replace sole GitHub releases-list dependency with small raw GitHub manifest in dedicated android-update-channel branch; authenticated CI writes it only after verifying actual published signed APK, prevents rollback, preserves release asset. Existing release-list fallback remains. Preserve saved update after a failed manual check, report specific HTTP/network failures, verify expected SHA-256 and size when available in addition to Android package/signing/version checks. Build 16 may need manual installation from build 15, then test in-app discovery and upgrade on next build. No iOS or Worker change.

## 0.5.5 Match Centre Refinement
Polling lifted out of lazy list item to selected match screen lifecycle; match-at-a-glance verified stats above timeline; better confirmed lineup status and large-text fallback; consistent Como aliases across standings/form/team accents; reject stale or poorer final reports and preserve confirmed lineups. Broadcast country picker includes all ISO countries, region labels and separate loading/unavailable messages; matchday-only and no invented services. Match referee/coach information remains unavailable unless provided by verified match-specific source. First test of update manifest from signed build 16 to 17. No iOS or Worker changes.

## 0.5.6 News & Translation Edition
Approved Tutto Calcio Como general, transfer, academy and women RSS feeds refresh independently using same-host HTTPS redirects, bounded bodies and section filtering. Deduplicate using both editorial links and conservative publisher/date/title matching; maintain original published editions. Six reading-language choices; EN/IT published fields, explicit optional browser translation to six supported target languages, with external-transfer disclosure. No automatic machine translation or translation SDK in signed APK: Google ML Kit processes text locally but sends performance/utilization metrics and requires Google attribution, conflicting with original no-analytics goal pending decision and attribution review. No publisher photographs added without explicit rights. No background text transfer, API keys, iOS or Worker edits. Signed build 18.

## 0.5.6.1 News Media & Translation Fix
Optional Google ML Kit on-device translation 17.0.3, explicit enablement, six language pairs, published EN/IT fields preferred, original text retained on failure, Wi-Fi model downloads, bounded local translation cache and clear option. Official attribution image fetched during CI; fail closed if absent. Google SDK may collect diagnostics, configured languages and usage metrics even though news text is translated on-device. Review Google Play Data safety, privacy notice, third-party SDK behavior and official attribution before public store submission. Google translation information: https://cloud.google.com/translate; SDK disclosures: https://developers.google.com/ml-kit/android-data-disclosure. Native bounded HTTPS image loading and memory cache require explicit imageRights=authorized, nonempty imageCredit and approved publisher host. No photo rights inferred from RSS permission, no new photos activated. Original branded news graphic for featured stories without an authorised photo. Signed build 19, no iOS/Worker changes. Device validation required.

Build 19 retry: fix image loader Compose lint by using keyed state and LaunchedEffect. Package the unmodified individual png/color-regular.png from Google's official attribution ZIP instead of cropping the sample graphic. Translation remains disabled if the badge cannot be bundled. No version or signing changes.

## 0.6.0 International Edition
Persistent six-language interface selector in More, starting from supported device language; translated navigation, common sections, match tabs, match events, filters, settings, archive and news controls. Locale-specific date formatting on match cards and news. Keep team/competition/player names, URLs, numeric data, competition IDs and navigation keys unchanged. English fallback for untranslated dynamic status, diagnostics, legal and explanatory text; not complete interface localisation yet. News and archive language preferences stay independent. Kickoff timezone remains explicitly Europe/Rome. Build 20. No iOS or backend changes. Device validation and broader translation review required.

## 0.6.1 Settings & Personalisation
Approved editorial More layout: archive banner, compact preferences, dedicated updater, data sources, local data, official club links and legal links matching iOS. One interface language drives news and archive; duplicate language and translation controls removed from News and previews. Existing translation consent preserved; first-use prompt once if needed, optional Google translation management and cache clearing in More > Local data. Archive bookmarks preserved; explicit confirmation before clearing. Shared broadcast country preference. Debug simulator remains debug only. 24 additional common labels translated; technical/legal disclosures still English fallback. Android only, signed build 21. Android privacy policy and SDK data-safety declarations still require review before store submission. Physical device verification pending.

## 0.6.2 Data Integrity & Reliability
Protect completed provider fixtures against changed or missing finals, validate realistic score bounds and table totals, retain permitted recent RSS headlines when manifest fetch fails, and allow current valid data to display even when offline disk writes fail. Protect complete statistics coverage and strictly validate integral coverage counts and boolean completeness. Correct updater cancellation busy-state handling and persist installation permission state with explicit safe retry. Static manifest fallback checks for newer releases when manifest matches installed version; existing package/version/certificate/hash checks retained. Regression tests for final scores and statistics coverage. Conservative policy rejects conflicting completed match reports pending reviewed correction; does not automatically reconcile source disagreement. No changes to backend or iOS. Build 22. Physical device and live provider verification still required.

## 0.6.2.1 News visual polish
Based on device feedback: remove the oversized 180 x 38 dp Google attribution rectangle; preserve the unmodified official badge with original aspect ratio and a compact 158 dp wide container. Put attribution alongside publisher metadata on sufficiently wide cards, wrap below on narrow displays or large text settings, and keep it close to translated results in previews. Keep loading/failure states accessible, including partially translated previews, and retain the original-text control and Google privacy/disclaimer information. Reduce regular news card spacing; More layout and all other tabs untouched. No new publisher photos enabled. Build 23, Android only. Device visual validation pending. Attribution requirements: https://developers.google.com/ml-kit/language/translation/translation-terms and https://docs.cloud.google.com/translate/attribution.

## 0.6.3 Editorial News Edition
Approved text-first news design: large blue lead story, stronger headline typography, compact category/date/source metadata, latest-news section, clean dividers and existing category/source filters. Remove decorative fallback graphics and empty image space; photographs appear only if explicit authorisation and credit, allowed host and successful download are present. No automatic discovery of publisher preview images. Existing 1907 Plus/1907 Live editorial summaries and translations remain available; RSS headline translations require separate explicit translation permission, with original publisher links retained. Regression test for RSS permission separation. Applies to Android (including Home news rows and reader), not iOS or backend. Existing 0.6.2.1 compact official Google badge and approved More page retained. Build 24; broader Matchday refinements remain a separate task. No legal review or device verification implied.
