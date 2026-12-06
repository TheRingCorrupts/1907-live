# 0.4.7 — player statistics development gate

The iOS 0.4.6 build and deployed Worker stay unchanged. No public release or automated publishing is enabled.

## First scope
Men's Serie A 2026/2027 only. PitchAPI provides match-level statistics, not season aggregates. Resolve league and team IDs, select finished fixtures, use confirmed lineups to count starts and player stat rows to count appearances. Sum explicit numeric metrics only; missing entries remain null. Match and player IDs prevent duplicates. Incomplete provider fixture coverage suppresses all season totals. The verifier now also requires agreement with football-data.org's finished fixtures from our existing Worker by UTC date, home/away side and full-time score. Authentication and quota errors stop the collector rather than exhausting the allowance. The roster is not yet linked: identity mapping must be verified before profile integration.

## Test
`node scripts/pitch-season-stats.mjs --self-test`

For authenticated testing, securely configure PITCHAPI_KEY in the local environment, then run `node scripts/pitch-season-stats.mjs 2026/2027`. Optional third argument is a private local output file, which must not be committed or redistributed. Only aggregate coverage counts appear in logs by default. Alternatively add PITCHAPI_KEY as a GitHub Actions repository secret and set PITCHAPI_VERIFY_ENABLED=true as a repository variable to opt in on subsequent dev/0.4.7 pushes. Remove or disable this variable after verification to avoid unnecessary quota use. Never paste the key into source or chat. No Cloudflare change is needed for this test.

## Before integration
- Confirm actual stat keys, types, team IDs and fixture completeness against independent match results.
- Pass the automated football-data.org fixture reconciliation and independently verify a sample of player totals; matching fixtures alone does not establish player-data accuracy.
- Verify stable ID mapping for every roster entry; no fuzzy matching or assigning absent players zero.
- Confirm provider terms permit the intended storage and public redistribution. Do not publish raw data or candidate outputs yet.
- Implement automatic refresh, shared normalized endpoint and client display with coverage and date. Keep women, cup, and European coverage separate and explicitly unavailable until verified.

Reference: https://pitchapi.dev/docs/player-stats and https://pitchapi.dev/docs/leagues
