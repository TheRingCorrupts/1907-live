# Security and reliability release gates
Source review findings: news image session disables cookies and limits redirects to HTTPS same host; statistics cache has last-good fallback; news worker uses Cache API. These are limited code observations, not a penetration test.
- Verify no API secrets in shipped binaries, source/history or public logs; rotate any exposed credentials without printing them.
- Inspect deployed Cloudflare worker code/config, access controls, logging/retention, rate limits and quota protections; do not enable paid features without approval.
- Inventory dependencies and licences, check vulnerabilities, generated entitlements and privacy manifest.
- Test offline mode, timeouts, malformed payloads, stale cache, quota exhaustion and recovery.
- Verify backups and restoration of configuration and release metadata; protect credentials separately.
- Measure startup, scrolling, memory and battery on physical iPhone/iPad; Android separately.
- Require passing CI, device smoke test and rollback procedure before release. No security certification or completed runtime audit claimed.
