# Production migration — checkpoint 1

Status: custom domains added and initial checks confirmed by operator on 2026-12-13. No application endpoint switch, release, storage migration or production deploy is authorized by this branch.

## Route inventory

| Service | Branded endpoint | Initial evidence |
| --- | --- | --- |
| Website | https://1907plus.com | Operator confirmed |
| Football | https://api.1907plus.com | Standings and fixtures returned data; /health not supported |
| News | https://news.1907plus.com | /health returned worker revision 5 |
| Editorial | https://editorial-api.1907plus.com | /ready returned revision 33, draft-only |

Keep legacy workers.dev endpoints enabled. The news and editorial Wrangler configurations have no route/routes keys, so retain dashboard-managed routes rather than changing them from code during this stage. The complete production football Worker is not present in the repository; do not overwrite it with its checked-in fragment.

## Verification gate

Run `python3 scripts/check_production_domains.py --self-test` for fixture assertions, then `python3 scripts/check_production_domains.py` from an operator machine with working access. This is a one-shot read-only check, not a continuous poller. It checks football and news response envelopes and unauthenticated editorial denial, not semantic data correctness or authenticated workflow health. Do not copy tokens or response bodies into public issue logs. Verify authenticated editorial diagnostics using the existing private procedure before any editorial client switch.

## Dependencies that must be migrated before repository privacy

- iOS: football and player-statistics endpoints; news source manifest and strict host allowlist; snapshot, rosters, broadcast and women's data; legal/support URLs and IPA source listing.
- Android: football endpoints, raw data base, update manifest, release API and exact APK URL validation.
- News Worker: remote news-sources manifest (fail-closed publisher permissions must be preserved).
- Editorial Worker: snapshot and curated evidence fetches; curated notes must not be copied to public website storage.
- Release distribution: signed/unsigned artifact requirements and integrity metadata must be preserved; existing installed clients still expect public GitHub URLs.

## Sequence

1. Confirm domain checks, auth denial, and legacy host availability.
2. Select durable storage for public permitted data and APK/IPA artifacts, and private storage for editorial evidence. Review costs and publication rights before provisioning. Do not copy the repository wholesale into Pages.
3. Build and verify scoped publisher workflows, with integrity checks, revision guards, rollback and no credentials in clients.
4. Stage new iOS/Android endpoint handling and updater changes; keep the old news manifest endpoint value until legacy clients are no longer dependent on the strict allowlist.
5. Test installs and upgrades, release new builds, and verify all background consumers and links.
6. Only after compatibility is resolved, obtain explicit operator approval to change GitHub visibility and retire legacy URLs. Older builds may require an upgrade; a private repo cannot serve their unauthenticated raw or release URLs.

Website product redesign/download centre remains a separate roadmap milestone. This document and script are outside the Pages output directory.
