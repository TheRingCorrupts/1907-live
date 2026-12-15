# External TestFlight clearance — 2026-12-15

## Provider evidence reviewed
- Football-Data.org terms (https://www.football-data.org/about, clauses 2.3, 3, 4, 7, 9) cover a single application across web/mobile/platforms; require attribution and separate graphics rights. Pricing (https://www.football-data.org/pricing) lists delayed scores/schedules, fixtures and tables on free tier (10 calls/min); Livescores is €12/month before applicable VAT. Provider's private response recommended Livescores for the described app; it did not explicitly grant or deny free-tier public use. Confirm active subscription, plan scope, caching and expected usage before distribution. No subscription purchased.
- PitchAPI terms (https://pitchapi.dev/terms, dated 11 December 2026) permit use and redistribution of returned data, but do not grant rights over underlying competition data. Review upstream rights and actual plan, quotas and historical usage.
- API-Football historical datasets: clearance still unresolved. Inventory provenance for each historical resource and endpoint before external distribution.
- TCC: conditional reduced content and original-source links, no advertising income from their news. No separate image or translation permission confirmed. Other publisher permission not established. Evidence stays private.

## Proposed candidate restrictions
Compile EXTERNAL_BETA only for external-candidate; preserve sample and regular SideStore configurations. Keep real football data, normal screens and networking. Restrict bundled news to TCC headlines and original links, suppress central/editorial news refresh and old news cache, filter displayed news publisher/link at runtime, suppress automatic news translation and disable remote media loaders. Strip non-icon asset sets in disposable candidate checkout. Do not equate this patch with total content clearance: other image render paths, archive records, source metadata, raw snapshot downloads and cached payloads require review. TCC direct RSS availability and end-to-end rendering need device testing.

## Privacy and operational blockers
- Privacy manifest and signing/export checks passed in workflow #28 for previous candidate. Controller details, actual logging/retention, legal bases, recipients, transfers, data rights, support retention and App Store privacy answers still unverified.
- The current app constructs legal links under https://theringcorrupts.github.io/1907-live/ with Italian/default and /en/ paths. Those URLs and branded domain could not be independently retrieved during review; this is not evidence that they are offline. Verify HTTPS, status, content and support contact on a real device; coordinate website changes separately.
- Review actual deployed Worker configuration and runtime traffic with owner, without changing secrets or logging settings unilaterally.
- Confirm Apple beta review information, truthful content-rights and export-compliance answers. Apple review guidelines apply to TestFlight: https://developer.apple.com/app-store/review/guidelines/ .
- Exact-commit external approval gate remains unchanged. Do not set it until the release owner has verified outstanding evidence and explicitly approved upload.

No production change or submission in this PR. No claim of legal clearance.
