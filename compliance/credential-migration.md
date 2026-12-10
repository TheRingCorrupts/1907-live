# Production credential isolation — migration gate

Status: proposed operator configuration, NOT yet applied or verified. The 0.6.4 patch does not change live secrets, token scopes, environments, branch rules or Cloudflare deployments.

## First: protect ownership
- Enable strong GitHub, Cloudflare and developer-email authentication, preferably passkeys; store recovery codes securely offline.
- Review authorised applications, collaborators and tokens; revoke unused access. Keep the current scheduled jobs functioning during migration.
- Enable GitHub secret scanning, push protection and private vulnerability reporting where available. Review existing alerts and rotate any confirmed exposed key without publishing it.

## Second: inventory and separate credentials
- Inventory each workflow referencing PITCHAPI_KEY, FOOTBALL_DATA_TOKEN, API_FOOTBALL_KEY, CF_PLAYER_STATS_TOKEN and Android signing secrets, including existing development branches. Record names and scopes only, never values.
- Create dedicated development credentials and staging storage for diagnostic jobs. Historical branches must be disabled, archived or migrated before removing repository-level production secrets. Editing main does not change existing workflow definitions on other branches.
- Verify actual Cloudflare token resource scoping in the dashboard. Do not assume a Workers KV Storage Write permission is namespace-scoped. If a namespace-specific token is unavailable, use an appropriately isolated service/account or a narrowly authorised writer design.
- Create a production-data GitHub Environment restricted to the protected release branch, and move production secrets into it only after corresponding jobs explicitly reference it. Unattended scheduled refreshes must not depend on a human approval for each run. Restrict signing and deployment to separately reviewed jobs/environments. Check plan and solo-owner approval limitations.
- Verify candidate configuration on staging. Cut over one workflow at a time; remove old repository secrets and revoke superseded tokens only after the replacement jobs are verified. No credential values belong in this repository or chat.
- The legacy same-repository PR path of historical-readiness.yml is removed in 0.6.4. This alone does NOT revoke secrets accessible by other branch workflows.

## Third: branch and release protection
- Map all automated writes to main (football, roster, women, broadcasts, coach and source listing). Migrate machine-written data to a validated publication channel with compatible client URLs BEFORE enforcing rules that would block existing jobs. Do not break updates for installed clients.
- Restrict force pushes/deletion and require reviewed changes and passing checks, with a tightly controlled migration for bots. Set the default Actions token to read-only.
- The new iOS pipeline builds with a read-only token and publishes only from main, in a separate job. SHA256SUMS detects altered files if the expected hashes are trusted; it is not an independent signature or protection from repository takeover.
- Android signing isolation is a separate Android branch task. Maintain offline encrypted test-key backups, separate store/upload keys and avoid supplying signing credentials to untrusted build code.

## Acceptance checks
Confirm the actual environment and token restrictions; a PR cannot obtain production secrets or publish; scheduled refresh still publishes verified totals; release validation and publishing pass; a rollback is tested. Stop and investigate failures instead of bypassing controls.
