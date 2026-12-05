# Snapshot maintenance

The JSON is manually reviewed against the club and league websites. It is not a real-time feed. Update `asOf` only after verifying the data. Times are Europe/Rome local times, not device local time. Scores are omitted until verified. The app caches the last valid snapshot and shows its date.

Do not automate scraping or redistribute protected images without permission. The native app refreshes this repository's snapshot, not the league's private APIs.

## Media

Optional `photoURL`, `teamCrests`, and `competitionLogos` fields point to the API-SPORTS public image CDN. IDs were matched using provider documentation and public team/player listings; verify each against API responses before production. Missing assets fall back to text or a neutral silhouette. Images are not owned by the API provider; obtain necessary permissions before public distribution. No API credentials are stored in the app or repository.
