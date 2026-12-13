# Private editorial storage migration (staged, not deployed)

Revision 34 is based on the live revision 33. It adds a staged input table
(0005_private_inputs.sql) and authenticated imports; the existing collection,
reviewed drafts, daily AI limits, publication restrictions, RSS source policy
and prompt are unchanged. The default mode remains legacy. The dedicated
migration branch is not the live editorial branch.

## Security and operations

- POST /library/collection/import/project and /curated accept only bounded,
  project-authored factual inputs and explicit original/rights attestations.
  They accept the existing editorial admin token or a separately configured,
  distinct EDITORIAL_SYNC_TOKEN that has no library read, draft or AI privileges.
- GET /library/collection/import/status requires the existing editorial admin
  credential; it returns revision, hash, readiness and minimum revision only.
  No public evidence reads. No AI or publishing in the import routes.
- Import revisions are monotonic, with canonical same-revision idempotence.
  Lower revisions and changed contents at the same revision are rejected.
  Imports stage into D1 independently of the current derived collection.
- The collector in explicit EDITORIAL_EVIDENCE_MODE=private reads those staged
  inputs instead of either raw GitHub URL. Missing/invalid/stale private inputs
  retain the last good derived evidence and report unavailable; no public GitHub
  fallback. Other publisher discovery and review paths remain unchanged.
  An invalid mode is rejected rather than silently using legacy mode.
- Before a first import review source material and rights privately. Source
  snapshots are projected to eligible original English summaries and their
  attribution; no full snapshot, publisher headlines, photos or unrelated data
  is sent. Curated notes use the existing bounded validator.
- The new table is not a substitute for clearing evidence for eventual public
  release. Existing GitHub history is public until the separate privacy cutover.
  No private data is added to the public data host.

## Operator deployment gates

1. Confirm CI and the exact migration branch. Apply only the new idempotent
   migration to the existing editorial D1 database using Wrangler
   `d1 execute 1907-editorial-library --remote --file migrations/0005_private_inputs.sql`.
   Confirm the table exists; never reset the database.
2. Deploy rev34 with the current wrangler.toml (legacy mode). Verify /ready
   and existing authenticated collection and pipeline status; do not generate
   drafts just to verify this patch.
3. Review current source snapshots from main and editorial-ai-pilot. Run
   `node sync-private-evidence.mjs --project /path/to/snapshot.json --curated /path/to/curated-evidence.json`
   for a local dry run. Only if the content is approved, add `--send --attest`
   with EDITORIAL_SYNC_TOKEN set in the environment (initial manual transfer
   can use the existing admin token locally). Never paste credentials in chat.
   Verify both source revisions and readiness via authenticated import/status.
4. Configure a separate narrowly scoped sync credential in Cloudflare and a
   protected GitHub environment; implement periodic reconciled pushes from
   approved branches. Do not schedule production imports until the operator
   approves the source policy and credentials. Do not grant the automation
   the editorial admin token.
5. Explicitly enable private mode only when both inputs are ready and at least
   as recent as the live collector. Persist EDITORIAL_EVIDENCE_MODE=private
   in reviewed Wrangler configuration, deploy and run one collection-only
   check, verify both source counts/revisions and existing draft continuity.
   Keep the old public inputs reachable until this cutover is verified.
   Roll back by restoring legacy mode only while those inputs remain accessible.

No live deployment, D1 migration, new credentials, automated imports or mode
switch is performed by CI. This branch is a safe preparation checkpoint.
