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
  and configure automatic builds only after review. No wrangler config or
  deployment credentials are included here.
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
