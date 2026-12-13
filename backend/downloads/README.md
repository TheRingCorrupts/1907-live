# Dedicated 1907 Plus downloads — staged
13 December 2026. No R2 subscription or bucket created by CI. No release published.

Initial bootstrap configuration `wrangler.bootstrap.toml` contains no bucket or paid bindings, and serves readiness only with download routes disabled. Operator checks hostname/name availability before deployment. Do not deploy bootstrap over a live release.

Existing Android testing build 27 (0.6.4.2-alpha01) has GitHub release asset digest c57b920ba63296630eb78cbfebe92855f170a45927bf14722e81dd0eab8bbf6b and 85220573 bytes, matching android-update-channel commit 537c1754e7051c17a6b3192126afd363eb014b1a. The APK bytes and signing certificate have not been independently downloaded/verified in this session. The version is for testing, not Play production. No new APK build or signing key created. Keep existing GitHub links until clients are migrated.

Cloudflare static assets max 25 MiB per file; this APK exceeds that limit.
R2 Standard free monthly allowance: 10 GB-month, 1 million Class A, 10 million Class B, no egress fees. Shared account usage and overages apply; R2 subscription/payment setup may be required. Do not activate R2 without explicit approval. Current sources:
https://developers.cloudflare.com/r2/pricing/
https://developers.cloudflare.com/workers/platform/limits/
https://developers.cloudflare.com/r2/api/workers/workers-api-reference/

## Planned operator gates
1. Deploy readiness-only bootstrap, verify ready.json enabled=false, manifest and APK paths 503, unrelated paths 404. No redirects to GitHub.
2. With cost approval, create dedicated private Standard bucket 1907-plus-releases. No r2.dev public access or direct bucket custom domain. No broad credentials in app. Use separate release write permissions.
3. Download exact reviewed existing GitHub asset locally; verify bytes and APK signature/package/version via verify_apk.py using a trusted previously installed test signer certificate fingerprint. Never trust a certificate obtained only from the candidate itself. Use Android SDK tools. Verify release content and permission to redistribute before uploading. Keep signing keys private.
4. Upload to exact immutable key android/build-27/c57b920ba63296630eb78cbfebe92855f170a45927bf14722e81dd0eab8bbf6b/1907-plus-android.apk. Never overwrite an existing object under this key. Read back through authenticated R2 CLI and re-run verification, record digest, signer and release approval privately. The worker verifies object size and ETag stability, not full hash of a streaming object; client SHA-256 and signer checks remain mandatory. Restrict write access and treat same-key mutations as a release incident.
5. Deploy wrangler.r2.toml disabled first, test bindings, then explicit activation after release review. Verify actual HTTPS manifest, HEAD, byte ranges, full APK SHA-256 and package/signature. 20 requests/min/IP/location is an approximate abuse control, not a global spending cap. Monitor account quotas; disable on abuse. No cache permits a quick stop.
6. Only after host verified migrate Android manifest and exact per-build URL allowlist. Preserve Android package, version monotonicity and signer checks; require SHA-256 and size. Test on-device upgrade from old installation. Do not automatically redirect legacy clients to new host. Future immutable releases and update promotion require a separate release pipeline with trusted baseline and explicit approval. This first worker is pinned to build 27 only; no auto release, archive listing or rollback to lower version.
7. Keep iOS delivery via TestFlight/App Store or explicitly supported signing/distribution mechanisms. An unsigned IPA is not a generally installable iPhone app.

## Store review
Google Play builds must use Play update mechanisms and remove external self-update installer and REQUEST_INSTALL_PACKAGES unless actually eligible under policy; separate direct testing distribution from Play flavor. No attempt to bypass Play review. See https://support.google.com/googleplay/android-developer/answer/16559646 and https://support.google.com/googleplay/android-developer/answer/12085295.
Store app signing continuity needs a separate plan. Downloading and signing are not equivalent to rights clearance. Review Android developer verification requirements before broad distribution. Legal/store notes: compliance/application-backend-review-record.md. No personal account data or signing secrets committed.
