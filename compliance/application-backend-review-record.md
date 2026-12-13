# 1907 Plus — legal and store-review architecture record
Reviewed 13 December 2026. Internal engineering record, not a licence or legal opinion.

## Application and data use
1907 Plus is intended as one independent, free, noncommercial mobile application with iOS and Android clients, a common backend and a branded support/download website. It is not a data resale or third-party API product. The application gateway was deployed on 13 December 2026 in disabled mode (version e49d9b0a-25c5-4d59-978a-c98426a42a61); readiness and HTTP 503 on the data route were verified by the operator. Existing live routes and clients remain unchanged.

Football-Data.org terms (last updated 1 June 2018, reviewed 13 December 2026):
https://www.football-data.org/about — section 2.3 permits a registered application across platforms; section 3 requires fair usage; section 6 protects credentials; section 7 requires visible attribution; section 9.1 restricts continued use after cancellation; section 9.2 distinguishes graphics rights.
https://www.football-data.org/documentation/faq — attribution guidance.
https://docs.football-data.org/general/v4/policies.html — API policies.
Application-specific caching is a reasonable interpretation of the single-application scope, not an explicit grant of public redistribution. Verify the registration and plan and seek clarification if needed. No claim that public URLs are private or exclusive to the mobile clients.

## Implemented safeguards (staged)
- Two GET-only fixed routes for current Serie A table and Como fixtures; no generic proxy, arbitrary competition or historical query, bulk downloadable database or raw upstream response.
- Existing football Worker reached via Cloudflare service binding; no additional provider credentials or client-shipped shared secret.
- Only allowlisted factual fields, 20 teams, 38 fixtures, season and result consistency. Excludes media, player profiles, editorial content, live partial scores.
- Validated paired response cached internally for up to 120 seconds per location. No downstream cache permission, no stale server data on upstream failure. Existing mobile last-good policy is not yet integrated with this gateway.
- Native approximate rate limiting (30 requests per minute per connecting IP per location), not proof of client identity. No custom IP storage or analytics; Cloudflare processes network metadata and its own platform retention policies must be accounted for. No claim of zero personal-data processing.
- Default disabled flag checked before cache; disable on provider cancellation or permission change. Review cached client data and other provider paths as part of cancellation procedure. No new paid plan requested.
- No publishing, personal accounts or AI functionality in gateway.

Cloudflare references: https://developers.cloudflare.com/workers/runtime-apis/bindings/service-bindings/ ; https://developers.cloudflare.com/workers/runtime-apis/bindings/rate-limit/ ; https://developers.cloudflare.com/workers/runtime-apis/cache/ .

## Before release
Confirm existing provider registration, current subscription scope, upstream provenance, and applicable underlying rights. Ensure visible attribution in both clients; iOS already has an attribution string, Android attribution wording was updated on its migration branch; verify the new build and settings on-device. Test service binding against live data, device integration, rate limiting, disable switch, provider cancellation handling, cache freshness and rollback. Initial staging package previously validated 20 teams/38 fixtures via branded API on 13 December 2026; no publication occurred.
Keep original source/rights decision in public-data-rights-decision-2026-12-13.md and private provider correspondence outside public repository. Historical data, logos/photos, publisher translation/server ingestion and separate underlying competition rights remain unresolved. Private editorial D1 migration does not grant publication rights. Do not claim affiliation or permission not obtained. Update App Store/Play review notes, privacy policy and data disclosures based on actual deployed behavior, not this design. Never include API keys, private emails or tokens in review notes or public commits.

## Private connection check
A separate operator-only GET /internal/connection-check is staged. It requires a random 64-hex-character GATEWAY_PROBE_TOKEN secret, returns only validation counts and connection status, does not populate the public-data cache, and does not change FOOTBALL_ENABLED. No token, raw payload or provider error is returned or forwarded. With no secret, the route is unavailable. Use only a temporary dedicated secret and remove it after the check. It is not a mobile authentication mechanism. Public delivery and client cutover remain separate release decisions. No claim of provider permission is made by this diagnostic.

## Live verification receipt — 13 December 2026
Operator deployed diagnostic-capable gateway version 2496d363-5910-4b5a-ab61-a04f62da69f0 (before temporary secret changes). Authenticated connection check observed at 10:14:58.106 UTC returned ready=true, serviceBinding=verified, seasonStartYear=2026, standingsRows=20, comoFixtures=38, publicDataEnabled=false. This confirms service-binding connectivity and validation against real upstream responses at that time. The operator then successfully deleted GATEWAY_PROBE_TOKEN and unset the local variable. No secret values were recorded. Public activation, client integration, on-device tests and provider scope review remain outstanding; the diagnostic is not evidence of licensing permission. Android migration attribution build passed GitHub Actions run 49096701426; iOS attribution was already present. No public activation or change to client endpoints is authorized by this receipt.
