# 0.4.7 — Como player and coach statistics

The 0.4.7 football Worker has been deployed and verified; the 0.4.6 SideStore release remains available until the new release is approved. The production writer is disabled by default.

## Coverage
Men's Serie A 2025/2026 and 2026/2027, plus Champions League 2026/2027. Historical totals mean only the listed competitions/seasons, not a complete career. Cup, women's and older records are not included. The configured season list must be extended at season rollover. Confirm availability of older seasons before attempting archival refreshes.

Completed fixtures are matched against football-data.org by date, home/away side and full-time score. Only confirmed lineups, player statistics and substitution events count toward participation. A ledger preserves stable match/player IDs; recent fixtures and older snapshots are periodically rechecked. Missing or independently disputed metrics are null, not zero. Coach records use confirmed lineup coach names. Penalty advancement is separate from the match-score record.

The private snapshot preview projects only unambiguous reference-name/shirt-number candidates matching the roster. The refresh automatically accepts unambiguous candidates on the official roster, retains stable player IDs in a private registry, and quarantines conflicting mappings. Birth dates come from the roster, not independently verified provider birth dates; missing dates remain null. Youth, nonparticipating and former squad entries without a current verified mapping are omitted from public profiles, not assigned zero. Former players' ledger records are retained.

## Development tests
```sh
node scripts/pitch-season-stats.mjs --self-test
node scripts/pitch-career-stats.mjs --self-test
node scripts/pitch-stats-snapshot.mjs --self-test
node scripts/pitch-stats-refresh.mjs --self-test
node --test backend/football/pitch.test.mjs
```
Development verification defaults to the real refresh in private staging when publication is disabled. Optional deep verification runs separately to avoid duplicate authenticated requests. PITCHAPI_VERIFY_ENABLED=true opts in to authenticated verification on dev/0.4.7. Existing secrets PITCHAPI_KEY and FOOTBALL_DATA_TOKEN are required for live checks. With explicit publication approval, the activation job promotes a recent verified staged snapshot without repeating provider requests.

## Production setup and activation
1. Create a dedicated Cloudflare Workers KV namespace, e.g. 1907-player-stats.
2. On the existing 1907-live-api Worker, add KV binding PLAYER_STATS pointing to that namespace. Keep LIVE_DATA and existing secrets unchanged. Deploy the reviewed combined Worker with the new pitch-append.js; never replace the original football routes or deploy this to the news Worker.
3. In repository Settings > Secrets and variables > Actions, add repository variables CF_ACCOUNT_ID and CF_PLAYER_STATS_NAMESPACE_ID. Add repository secret CF_PLAYER_STATS_TOKEN using a Cloudflare API token limited to Workers KV Storage Write on the relevant account. Never paste the token into chat or source. Review account scope; this permission can affect other namespaces in that account.
4. Review data rights and candidate identity mappings before setting PLAYER_STATS_PUBLISH_ENABLED=true. Leave it unset until approved. The provider terms permit redistribution but do not grant rights over underlying third-party competition data.
5. The development activation job promotes the verified private snapshot and checks the public endpoint. The recurring production workflow is restricted to main, where it must be installed before schedule/manual dispatch. It is scheduled at 03:17 and 15:17 UTC. Subsequent runs reuse ledger entries. Incomplete scopes or reduced coverage preserve the previous complete public snapshot. The API publishes only the projected client snapshot, not internal ledger state.
6. Verify GET /pitch/como-statistics returns schema 1 with expected coverage; check player and coach sheets on an actual device. Do not release 0.4.7 solely on synthetic or compilation success.

Private KV key como-statistics:state:v1 stores normalized ledger and the identity registry; como-statistics:staged:v1 stores the verified private snapshot; public-facing key como-statistics:v1 is read through the allowlisted endpoint only. The Worker has no public write endpoint.

References:
- https://pitchapi.dev/terms
- https://pitchapi.dev/docs
- https://developers.cloudflare.com/kv/concepts/kv-namespaces/
- https://developers.cloudflare.com/api/resources/kv/subresources/namespaces/subresources/values/methods/update/
- https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows
