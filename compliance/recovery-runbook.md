# Recovery runbook — public data and release integrity

## Automated coverage
The daily Public recovery and release health workflow runs at 04:35 UTC on the default branch. It creates a ZIP of seven explicitly allowed, already-public JSON files, verifies hashes and snapshot structure, and uploads a 30-day GitHub Actions artifact. It then downloads the currently listed IPA, icon and checksum file from the exact release tag and verifies their identity, hashes and listed IPA size. No provider keys, private statistics ledgers, customer data or signing material are included. A red workflow is an investigation signal, not an automatic rollback. Check GitHub Actions notification settings; no external alert channel is configured.

## Recover public files
1. Freeze the affected writer, identify the last known good run and record current main commit. Download its public-data-backup artifact; unzip the GitHub artifact wrapper only.
2. On a clean trusted checkout run python3 scripts/public_recovery.py verify /path/to/public-data.zip. Do not extract an unverified archive.
3. Review the differences and verify the data against the relevant sources. Restore only affected public JSON files on a new branch, not the entire repository. Run the normal checks and merge only after review. Resume the writer and verify the next refresh.
4. Never blindly restore an older source.json: the listing is monotonic. For an app regression, revert the affected changes and issue a new higher version through the normal build; retain known-good releases. A failed daily release check may reflect a temporary GitHub outage; retry and inspect before changing production.

## Outside this backup
GitHub artifacts are retained for 30 days (subject to account policy), not independent disaster-recovery storage. Periodically download verified public backups to offline storage. Private KV state, frozen ledgers and identity registry require a separate access-controlled, encrypted backup with provider licensing and retention reviewed; do not export them to GitHub artifacts. Export the complete Cloudflare Worker and record bindings, deployment versions and rollback steps separately; record names only, never secrets. Retain recovery codes and Android signing backups offline. Credential migration remains operator-gated. No actual Cloudflare restore or offsite backup has yet been verified.

## Acceptance
Confirm the scheduled run produces a verified artifact and passes release health checks. Rehearse restoring selected public data on a temporary branch; validate but do not merge. A real production recovery drill, notification delivery and external backup are not implied by a passing unit test.
