# 1907 Plus website

Static website served from `docs/` through Cloudflare Pages. Italian at `/`, English at `/en/`. Site-only changes need no iOS/Android build, backend change or secret. No production deployment without owner approval.

## Web 1.1 — compact product layout

- Compact mobile-first page with system typography matching the native app font family on Apple devices, with stronger controlled headings and tighter mobile navigation. The owner approved this typography preview on 17 December 2026; the bilingual roadmap records the Web 1.1 redesign. Light and dark themes follow the system preference. Homepage has no app screenshots, mock-ups, marketing slogans, or carousel.
- Public distribution is exclusively TestFlight and Google Play. `distribution.json` defaults to null links. Insert a genuine and independently verified public invitation/store URL only after owner approval. The client accepts HTTPS URLs on the respective Apple and Google domains; unrecognized URLs fail closed. No client claim about a store build is derived from development metadata.
- Development updates are a separate bilingual page, not a store release history. Update those notes after an approved release; a public-store release automation does not yet exist.
- Matchday checks `https://data.1907plus.com/ready.json` for service/schema/enabled, then reads the public Serie A matches endpoint only after an enabled response. Accepts the expected football-data style explicit `TIMED` and `FINISHED` statuses, UTC kickoff, matching Como names, and confirmed integer full-time scores. Unknown schemas, CORS errors, outages and disabled gates fail closed. No direct call to the legacy Worker, bundled snapshot, or external provider. Production public gateway is disabled and currently does not provide a browser CORS header; real payload and CORS must be verified once the owner separately approves/activates football-data publication. The UI shows a single compact unavailable status in the meantime.
- Report pages generate an email to the existing support address locally without submitting entered values to the site, sending email automatically, storing form values or adding tracking. Users can copy the report and attach screenshots in their mail client if they choose.
- The website paragraph of both existing privacy notices describes the changed actual website behavior; no other privacy or beta readiness text is revised.

## Review

Run `python3 -m http.server 8765 --directory docs` from the repository root and visit `/` and `/en/`. Verify light/dark layouts, link targets, distribution URL gating, unavailable/available match states, local bug-report generation and keyboard controls. The owner approved publishing the design from `website/typography-preview` on 17 December 2026. Future production changes still require separate approval.
