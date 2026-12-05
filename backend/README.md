# Football data foundation — 0.2.0 alpha

## Activation (not configured by default)
1. Register a free account for this application at https://www.football-data.org/client/register and review its terms.
2. In GitHub Settings → Secrets and variables → Actions → Secrets, add `FOOTBALL_DATA_TOKEN`. Never put it in app source, a public commit, or chat.
3. Run **Football data sync** manually in Actions. With no opt-in variable, it is a dry run, fetching four API responses, validating and printing only counts. No provider data is committed. A passing run establishes structural compatibility, not accuracy or legal permission.
4. Cross-check actual current-season results, teams and dates with Serie A and UEFA. Confirm with the provider that a public app-specific normalized JSON cache in this public repository is permitted (including retention/history). If it is not, use a private backend/cache instead. Do not enable public sync before these checks.
5. Only after these steps, create repository variable `FOOTBALL_SYNC_ENABLED=true`. The workflow then updates the app snapshot every three hours, subject to GitHub scheduling delays. Pull-to-refresh and reopening the app retrieve updated snapshots independently of IPA builds. Remove the variable to disable publication; revoke the token if necessary.

## Deliberate limitations
- Football-Data.org free plan covers SA/CL fixtures, delayed scores, standings. No live feed, ratings, full player statistics, or Coppa Italia sync. Champions League adapter only supports the league phase and rejects knockout data until modeled.
- Current-season authenticated responses have not been tested; provider restrictions or schema differences may fail closed.
- The adapter does not publish partial or structurally inconsistent core data. Last accepted snapshot stays available; Git push conflict fails instead of overwriting newer commits.
- Earlier player statistics and ages were removed pending audit. Existing names, portraits, nationality, reports and cup/news snapshot remain editorial and require independent verification. Shirt-number match report references are legacy; provider match and team IDs are now stored for synchronized records, but stable player IDs remain a future task.
- GitHub scheduling is not real-time. A dedicated backend can replace the temporary transport later; no paid services are provisioned.
- Provider attribution in the app is displayed for synced snapshots. See https://www.football-data.org/client/register for terms; graphics need separate rights.
- Evaluate Highlightly, PitchAPI and Soccer Data separately using their documented endpoints, actual free accounts, rights and current-season coverage. No unofficial Sofascore/Flashscore scraping.
