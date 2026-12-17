# 1907+ website

Static website served from `docs/` through Cloudflare Pages. Italian at `/`, English at `/en/`. Site-only changes need no iOS/Android build, backend change or secret. No deployment without owner approval; check Cloudflare preview/production triggers before pushing.

## Web 1.1

- No app screenshots, mock-ups, illustrations or carousel.
- Homepage release metadata reads the existing public iOS sideload source manifest. The dated build 274 fallback is explicitly last verified, not latest if the source cannot be reached. This is not a TestFlight availability indicator.
- TestFlight and Android stay non-downloadable until genuine public invitation/APK URLs are independently verified and approved. Do not invent release availability; the Android service currently reports `enabled:false`.
- Matchday checks `https://data.1907plus.com/ready.json` for service/schema/enabled, then reads the public Serie A matches endpoint only after an enabled response. Accepts the expected football-data style explicit `TIMED` and `FINISHED` statuses, UTC kickoff, matching Como names, and confirmed integer full-time scores. Unknown schemas, CORS errors, outages and disabled gates fail closed. No direct call to the legacy Worker, bundled snapshot, or external provider. Production public gateway is disabled and currently does not provide a browser CORS header; real payload and CORS must be verified once the owner separately approves/activates football-data publication. The UI shows unavailable in the meantime.
- Report pages generate an email to the existing support address locally without submitting entered values to the site, sending email automatically, storing form values or adding tracking. Users can copy the report and attach screenshots in their mail client if they choose.
- The website paragraph of both existing privacy notices describes the changed actual website behavior; no other privacy or beta readiness text is revised.

## Test locally

From the repository root, run `python3 -m http.server 8765 --directory docs` and visit `http://localhost:8765/` and `/en/`. Verify current manifest/fallback, responsive layout, link targets, inaccessible/disabled gateway, approved gateway contract with mock responses, local bug-report generation and keyboard controls. Do not change permission or deployment settings from this site-only branch.

## Preview review

Owner approved a preview-only Cloudflare Pages deployment from `website/web-1.1` on 17 December 2026. Production deployment and merge into `main` remain unapproved. Verify both language versions on desktop and a phone before requesting production approval.
