# 1907 Live

Independent, unofficial Como 1907 supporter app for iOS.

**0.2.0-alpha.1** · iOS 17+

## Features
- Home, Matches, News, Squad and More.
- Como-inspired blue and white design; system, light and dark appearance.
- English and Italian interface.
- Dated, manually verified football data and official links.
- Cached snapshots with manual refresh from this repository.

- Remote crests, competition logos and Como player portraits, with native player profiles and image cache.

## Data policy
The app is not affiliated with Como 1907, Lega Serie A, UEFA or FIGC. All factual match data and article links are attributed to their original official sources. The initial data is an editorial snapshot, not an automated live feed. No scraping or claim of real-time scores. Remote images are referenced for identification during development, not bundled; rights remain with their owners and public release requires appropriate clearance. Automated live data requires authorized access. No analytics, advertisements or accounts.

## Build
Install XcodeGen, run `cd iOS && xcodegen generate`, then open `Live1907.xcodeproj` in Xcode. GitHub Actions packages an unsigned IPA for development testing. Signing is the user's responsibility.

See [data/README.md](data/README.md) for snapshot maintenance.
