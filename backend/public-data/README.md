# Public data staging (not deployed)

This is the preparation step for a separate, read-only data origin, tentatively
`data.1907plus.com`. It does not publish to the website or modify a production
Worker. Python 3 standard library only.

Run `python3 backend/public-data/prepare.py` to validate and stage in a temporary
directory, then discard the output. Run
`python3 -m unittest discover -s backend/public-data -p 'test_*.py'` for tests.
Only after local review, `python3 backend/public-data/prepare.py --stage`
writes an ignored, non-overwriting dist directory.

The exact five currently consumed JSON documents retain their bytes, revisions,
and schema. A small SHA-256 manifest supports integrity comparisons, not
independent signing or semantic accuracy. No GitHub metadata, private editorial
notes, credentials, historical candidate files or binaries are copied. The
existing newsEndpoint is preserved for older iOS versions.

## Before deployment

- Review data/source/image rights and confirm that all approved public fields may
  be served from the new host. Existing public availability is not permission.
- Prefer a dedicated Cloudflare Workers Static Assets service with an explicit
  output directory rather than the product website. Confirm free-plan limits
  and configure automatic builds only after review. A Wrangler template is included, with public routes disabled; no deployment credentials are included.
- Compare the new host's manifest to the exact approved source commit. Preserve
  rollback to the last approved deployment; reject revision regressions in the
  publication pipeline. Consumers should retain last-known-good data.
- Keep existing data links alive during the migration. Older installed clients
  hard-code GitHub paths and cannot retrieve private GitHub assets without an
  upgrade; the visibility change is a separate operator-approved gate.
- Private curated evidence requires a separate authenticated store/publisher.
  APK and IPA distribution is a separate milestone. The current Android APK
  exceeds the 25 MiB static asset limit; do not activate usage-billed R2 without
  reviewing costs and obtaining approval.

## Release gate (local only)

The `wrangler.template.toml` is deliberately not the default Wrangler filename.
It has no routes and disables workers.dev and preview URLs. Do not copy it to a
live configuration or run a deploy before clearance and explicit operator approval.
Static files can be served without invoking a Worker script.

After staging locally, run `python3 backend/public-data/verify.py backend/public-data/dist --initial`
for the first baseline, or use `--previous /path/to/trusted-manifest.json` for subsequent releases.
Keep the previous manifest from the last approved deployment in a trusted location.
The verifier rejects extra files, changed bytes, changed security headers, revision
regressions and same-revision content mutations. It does not authenticate the manifest,
confirm rights, inspect all nested fields for secrets, or upload anything.
Production automation must enforce this gate against trusted release state, not an
arbitrary manifest supplied by a contributor.

Rights register (compliance/rights-register.md) still marks underlying data/media
permissions unresolved. Do not publish this package to a new public origin until
field-level content clearance and production configuration review are complete.

## Synchronisation checkpoint

The separate dry-run workflow checks out the latest main commit, validates the
five approved-for-staging file paths, and compares their revisions and hashes to
the migration branch snapshot. It uses no secrets and uploads no data. Its local
receipt records source and comparison commit hashes, the candidate manifest hash,
and changed filenames. The staging comparison is not production release state.

Existing automated writers use the built-in GitHub token. Their push events do
not reliably trigger a second Actions workflow. For production, use a periodic
reconciliation job on the protected default branch, after explicit approval and
rights clearance. Fetch the latest committed data; serialize deployments; compare
against a trusted last deployed manifest (not this migration branch baseline);
skip unchanged releases; verify bytes after deployment; retain rollback state.
Do not start a schedule or configure Cloudflare credentials until these gates
are satisfied. GitHub scheduled workflows run from the default branch.

All existing sync jobs stay unchanged. Current content rights remain unresolved;
no source data is redistributed by this dry-run workflow.

## First real infrastructure deployment: empty bootstrap only

The explicitly named `wrangler.bootstrap.toml` is separate from the inactive
data template. It uses the intended new Worker name and custom domain, but
serves only `ready.json` and static headers from `bootstrap/`. It must not be
pointed at dist/. No repository data is exposed. Verify that neither the Worker
name nor the DNS hostname is already in use before proceeding. Existing
Workers, website and email must remain untouched. Use an authenticated operator
terminal; never share credentials.

From a clean checkout of production-migration, run:
```sh
cd backend/public-data
python3 verify_bootstrap.py
npx wrangler@latest deploy --config wrangler.bootstrap.toml --dry-run
npx wrangler@latest deploy --config wrangler.bootstrap.toml
python3 verify_bootstrap.py --live
```

The deploy command is an explicit manual action, not an automated workflow.
Stop if Wrangler proposes changing an existing hostname, requests a paid plan,
or reports a configuration error. The live verifier checks readiness, headers
and that five non-bootstrap paths return 404. This establishes connectivity
without exposing uncleared data. Later releases must replace the bootstrap
only after the publication gates are satisfied; do not redeploy the bootstrap
over a live data service. No app should consume this origin until a real
approved data release is verified.

The bootstrap verifier identifies itself with a descriptive User-Agent instead of
the default Python urllib signature, as recommended by Cloudflare for error 1010:
https://developers.cloudflare.com/support/troubleshooting/http-status-codes/cloudflare-1xxx-errors/error-1010/
A remaining HTTP 403 is a failed check, not a pass. Inspect security events and
test intended mobile/backend clients before production cutover. No global
security settings or access rules need changing for this verifier fix.

## First release verification (prepared, not authorized)

The separate `release_gate.py` stages exact committed source bytes from a clean
main checkout into ignored dist/. It prints the candidate manifest fingerprint.
Review the complete candidate and private permission evidence before approving
that fingerprint. The candidate must not be uploaded merely because tests pass.
`wrangler.release.toml` targets only the existing branded Worker and exact dist
directory. It is not the default configuration.

```sh
python3 release_gate.py prepare --source-root /path/to/clean-main
# STOP for review and rights clearance. Only after explicit approval:
python3 release_gate.py preflight --approved-sha "$APPROVED_SHA"
# Preflight checks both local bytes and the still-empty live bootstrap.
# A separate operator-authorized Wrangler deployment is required.
# After that deployment, verify:
python3 release_gate.py verify-live --approved-sha "$APPROVED_SHA"
```

The live verifier checks exact bytes of all five JSON files and manifest,
expected response headers, and negative paths including private evidence.
No redirects are accepted. The initial production package intentionally replaces
bootstrap readiness metadata with manifest.json. The script does not deploy,
automate publication, grant rights, or alter the currently installed apps.
Keep the verified manifest and Cloudflare deployment/version ID privately as
the first trusted production baseline. Do not re-use initial preflight for
subsequent updates. Automated publication must enforce that baseline separately.

## Narrow factual candidate (separate contract, not deployed)

`factual_candidate.py` projects only 20 Serie A standings rows and 38 Como
league fixtures from two fixed read-only endpoints. The output preserves
the existing provider-response field shapes used by both mobile adapters,
but is a separate versioned path: `v1/serie-a/standings.json` and
`v1/serie-a/matches.json`. It is not a replacement for snapshot.json,
and does not carry images, profile data, editorial content, live partial
scores, or credentials. Existing live-score routes and both clients remain
unchanged. Tests validate the projected structure, not actual mobile runtime
integration. No Champions League, historical or women's data is included yet.

```sh
python3 factual_candidate.py --season 2026
```

This uses the existing branded adapter, with no secrets and two GET requests.
For traceable direct Football-Data.org provenance use `--source provider`
with the existing key in the local FOOTBALL_DATA_TOKEN environment variable.
Never paste keys into chats or commit them. The adapter provenance is recorded
as the adapter, not as proof of upstream licence. A manifest records source,
observation time and hashes. The output is ignored dist-factual/, never dist/.
No production deployment configuration is provided for this candidate.
Confirm single-app/public cache scope under https://www.football-data.org/about
and review the exact data before approval. Provider attribution must be visible
in the apps, not solely in the manifest. For publication, add a separate exact
package verifier, trusted baseline, and consumer integration with last-good
retention. No automatic import or public upload is enabled by these changes.

## Standalone editorial candidate — local review only
Run `python3 editorial_candidate.py` from this folder. It projects the committed snapshot's project-credited editorial notes to ignored dist-editorial-review/editorial.json plus a review.json receipt (source and candidate SHA-256, each ID pending). No images, player data, match data or raw articles are included. Project credit is a selection filter, not an ownership or permission attestation. Do not upload either file until individual review and a separate controlled release contract are complete. No new endpoint or client cutover yet.

## Split content contracts — staged only
The five local-only projections are generated by `python3 content_candidates.py`. Each exact SHA-256/revision requires independent source/rights and freshness review. Roster candidate excludes photos and history; women's and cup projections exclude rich media/details; broadcast entries contain source links and service names (not stream URLs). Existing datasets are not necessarily current; the women's table is dated 22 November and all three existing broadcast entries are past matches as of 13 December. No publication is implied by validation.

A reviewed operator can supply a private approval JSON (schema 1, datasets array; each entry dataset, sha256, revision, rightsReviewed:true, freshnessReviewed:true) to `python3 reviewed_content.py --approval-file /private/path/approval.json`. This checks exact candidate bytes and allowlisted shape, creates an ignored release module; it does not prove rights, verify real-world freshness, deploy or publish. Increment revisions for changed content as appropriate and maintain a trusted last deployed revision/hash baseline before enabling. The separate `wrangler.content.toml` defaults ALL three release flags to false. It requires the generated module. Do not deploy it over active flags; preserve approved configuration on subsequent changes. Normal `wrangler.gateway.toml` never imports unpublished data. Unapproved and absent datasets return HTTP 503; raw snapshot stays 404. Client source changes are staged on migration branches only; not a feature-complete public build until content is verified, source review resolved, and device tested. No rollout authorized.
