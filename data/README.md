# Snapshot maintenance

The JSON is manually reviewed against the club and league websites. It is not a real-time feed. Update `asOf` only after verifying the data. Times are Europe/Rome local times, not device local time. Scores are omitted until verified. The app caches the last valid snapshot and shows its date.

Do not automate scraping or redistribute protected images without permission. The native app refreshes this repository's snapshot, not the league's private APIs.

## Media

Optional `photoURL`, `teamCrests`, and `competitionLogos` fields point to the API-SPORTS public image CDN. IDs were matched using provider documentation and public team/player listings; verify each against API responses before production. Missing assets fall back to text or a neutral silhouette. Images are not owned by the API provider; obtain necessary permissions before public distribution. No API credentials are stored in the app or repository.

## Season snapshot (2026-12-05)

38 Serie A rounds: https://en.legaseriea.it/team/como/schedule

Full standings: https://en.legaseriea.it/serie-a/standings?lang=en

UEFA league phase: https://www.uefa.com/uefachampionsleague/news/02a8-2176fa83582b-d99f0b27f405-1000--champions-league-league-phase-fixtures-by-team/

Serie A kickoff times converted from UTC to Europe/Rome. TBD denotes unavailable or unconfirmed times; future dates are provisional. Knockout matches are added only when confirmed. This is a manually maintained snapshot, not an API feed.

## Player and match details

Individual Como official profiles supply age, nationality and selected Serie A 2026/27 figures. Retrieved December 5, 2026; cached source ages vary and exact update dates are not known. These are not up-to-date matchday totals. Null values mean unavailable; no inferred zeros. Omit suspect keeper clean-sheet counts. Match report fields are transcribed factual lineups, goals and attendance from official club reports; only matches with available details display them. URLs are stored with each record.

## News content

Native reader shows original 1907 Live summaries of club facts with publisher attribution, original match graphics using existing crest references, and a link to the publisher displayed in SFSafariViewController. Do not copy full publisher articles or photographs without permission. RSS is a future source: confirm feed endpoint, usage terms, and syndication rights before activation. Optional article metadata allows future author attribution and publisher integrations.

## Champions League table and match details

36-team table calculated from all 90 official UEFA league phase results through 25 November 2026: https://www.uefa.com/uefachampionsleague/news/02a8-2174c9e9019d-f909a77bd77a-1000--2026-27-uefa-champions-league-all-the-league-phase-fix/. Sorted by points, GD, goals, away goals, wins, away wins (provisional ordering). No live integration. Unmapped crest IDs use text fallback. Juventus match details use the official Juventus report for minute discrepancies with Como's report; substitutions and scorers are independently checked against Sky. Ratings fields are optional, not populated until an authorized rating data source is connected.

## Data accuracy milestone

Unverified player season metrics and ages withheld until independently reconciled. Editorial snapshot is not a verified live feed. Provider sync is opt-in. See backend/README.md.
