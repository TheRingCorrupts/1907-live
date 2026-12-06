# 1907 Live

Independent, unofficial Como 1907 supporter app for iOS.

**0.4.3** · iOS 17+

## Features
- Home, Matches, News, Squad and More.
- Como-inspired blue and white design; system, light and dark appearance.
- English, Italian, French, Spanish, German and Indonesian interface.
- Dated, manually verified football data and official links.
- Delayed Serie A and UCL refresh through Cloudflare; independent competition fallback and local cache. Squad remains an editorial snapshot. News combines editorial links with on-device publisher RSS headlines.

- Remote crests, competition logos and Como player portraits, with native player profiles and image cache.

## News reader
- Independent news refresh on launch, foreground every 15 minutes, and pull-to-refresh; not a background notification service.
- Original-language titles and source links only from RSS, no copied article bodies. Feed availability is shown per publisher; some URLs are candidates and may fail until verified on device. Unsupported sources are website links only. Review publisher terms before broader distribution.
- Filters by category and source, search, URL deduplication and a 30-day local cache. On-device translation of headlines and available summaries where supported by Apple Translation (iOS 18+); original links remain intact. Transfer reporting is not treated as confirmed.

## Data policy
The app is not affiliated with Como 1907, Lega Serie A, UEFA or FIGC. All factual match data and article links are attributed to their original official sources. Bundled data is an editorial snapshot; the app obtains delayed fixture and table data via the Football-Data.org API. No scraping or claim of real-time scores. Remote images are referenced for identification during development, not bundled; rights remain with their owners and public release requires appropriate clearance. Football data provided by the Football-Data.org API; no raw provider data or credentials are committed. Review provider terms and graphic rights before broader distribution. No analytics, advertisements or accounts.

## Build
Install XcodeGen, run `cd iOS && xcodegen generate`, then open `Live1907.xcodeproj` in Xcode. GitHub Actions packages an unsigned IPA for development testing. Signing is the user's responsibility.

See [data/README.md](data/README.md) for snapshot maintenance.

### 0.2.3
News prioritizes academy, women and ticket coverage; stadium reporting belongs to Club. Editorial headlines refresh independently of football data. Women's roster is a dated official-source snapshot, with no invented player statistics or portraits. Calcio Como feed URLs are candidates pending on-device verification; source directory includes links to specialist sections.

### 0.2.4
Preserve publisher categories and recognize transfer section URLs; expand market-related headlines and ticket restriction classification. Add dated editorial reporting with rumours clearly attributed. Calcio Como transfer RSS is a candidate endpoint, and the Tutto Calcio Como market page is a direct source link until the XML endpoint is verified.

### 0.2.5
News sources are loaded from `data/news-sources.json` at runtime. Personal RSS reading continues directly on-device. Thumbnail URLs come only from explicit image RSS fields on configured hosts; no copied photos or article bodies. A separate Cloudflare news Worker is ready for deployment; its endpoint is disabled in the manifest until verified. Public server collection requires explicit `serverEnabled` permission per source. See `backend/news/README.md`.

### 0.2.6.1 maintenance (iOS version 0.2.6, incremented build)
Bundle and retain the last valid source manifest, preserve more-specific categories and image metadata, show direct vs central service status. Publisher-advertised Tutto Calcio Como section URLs are candidates: items must match the configured article section, and women's stories must identify Como 1907. The public backend remains disabled until verified and authorized. The source advertises buildVersion for compatible sideloaders.

### 0.3.5 typography and surfaces
Inter 4.1 (Rasmus Andersson and contributors, SIL Open Font License 1.1) is retrieved from the pinned official release during CI; the archive SHA-256, PostScript names, bundled faces and license are checked before publication. For local builds run the same `Prepare Inter typography` commands from the build workflow before XcodeGen. System-provided controls retain native fonts where UIKit owns rendering. Existing wordmark uses the system serif deliberately. Transparent logo assets keep their original art; some dark crests use a muted contrast background. Raster assets with embedded backgrounds are not modified.

### 0.3.6 calm results and full-time transitions
Neutral scores, table positions and labels with muted semantic markers shared across men's and women's screens. Match details place the result inside the card and use a compact information section. Confirmed full-time observations move into results immediately, persist locally (bounded to 32), and cannot regress to a delayed in-play report. After 125 minutes, stale or delayed in-play reports are labelled awaiting final result, not assumed finished. Standings remain independently validated; a confirmed result allows the regular refresh loop to retry without fabricating a new table. No Worker deployment changes required.

### 0.4.0 quality and broadcast guide
Searchable country selection, exact-match confirmation separated from regional listings and competition rights, manual refresh and cached-data indication. The home match card exposes a Where to watch shortcut. Broader official preview parsing accepts known combined-country labels and Italian preview titles without inferring unverified rights. Broadcasts remain a viewing guide, not in-app streaming. Existing rights coverage is not exhaustive; consult the provider's local schedule.

### 0.4.1 squad quality
Player birth dates and nationalities are cross-checked against the men's Serie A Torino–Como pre-match pointers and the women's Opta Como–Sassuolo pack (25 October 2026). Ages and upcoming birthdays use Europe/Rome calendar dates; missing birth dates are not guessed. Roster sources remain credited. The Venezia 2026 crest override was initially remote. PitchAPI season totals require a separately deployed and verified Worker endpoint; no unsupported stats are displayed.

### 0.4.2 Venezia crest hotfix
The previous remote override was not on the media host allowlist and old cached images could win. The shared Crest view now selects a dedicated local vector image before any remote cache; the original black, white, orange and green artwork includes the white border for dark backgrounds. Source: https://github.com/frertommy/team-logos/blob/main/MSI2026/Serie%20A/Venezia/venezia.svg ; visual reference https://en.veneziafc.it/ and https://archistadia.it/venezia-nuovo-logo-2026/ . Venezia FC retains all trademark and graphic rights. Asset is for independent development identification; review permission before public distribution.

### 0.4.3 Match Centre and crest refinements
The match detail sheet now supports PitchAPI lineups with confirmed/predicted labels, benches, match events, available ratings, and team stats, with foreground polling and bounded completed-match cache. Editorial match information remains the fallback. Additional provider stat labels not in the interface catalog retain the original label. Men's Serie A/UCL only for this route. Deployment of the updated football Worker is required before the new data is available; see backend/football/README.md. Dark-mode crests use reduced keylines on selected dark artwork, original colours elsewhere, and the local Venezia asset remains authoritative. No visual identity redesign.
