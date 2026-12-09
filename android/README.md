# 1907 Plus for Android — 0.1.0-alpha01

Native Kotlin / Jetpack Compose implementation, Android 10+. Development is isolated from iOS on the android-development branch.

## Build
Use JDK 17, Android SDK 35 and Gradle 8.9. From this directory run:
    gradle :app:assembleDebug :app:lintDebug
The APK is at app/build/outputs/apk/debug/app-debug.apk. This is a debug-signed development artifact, not a Play release.

The Gradle project includes the existing repository data folder as assets, rather than duplicating football data. This first milestone is offline-only: dashboard, fixtures, men's and women's standings and squads, editorial news links, club archive, system/light/dark appearance. Dates and kickoffs are explicitly Europe/Rome. Missing scores are not fabricated. No crest or player photos, accounts, advertising, analytics or provider keys.

## Next milestones
- Verify Cloudflare football and news response contracts against the existing iOS implementation; add independent refresh, bounded cache and explicit freshness states.
- Match Centre: score, events, lineups, stats, broadcasters and completed-match protection.
- Match iOS 0.5.1 visual identity, including licensed condensed typography and qualification colours, and all six interface languages.
- Restore Android back navigation and screen state, tablet layouts, accessibility and device regression tests.
- Audit data/media permissions and Google Play requirements before any public release.

No backend or iOS files are changed by this Android milestone.
