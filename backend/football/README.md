# PitchAPI additive route — deployment required
Existing Worker: 1907-live-api. Do not edit the news Worker. Keep all existing secrets.
1. Back up the current Worker code. In its editor, rename its existing object declaration from `export default {` to `const existingWorker = {`. If it does not use this object pattern, stop and adapt the hook instead.
2. Append the contents of pitch-append.js after the existing object. Deploy.
3. Visit https://1907-live-api.ekowasamoa.workers.dev/pitch/live . Expect a JSON object with provider PitchAPI and matches (empty outside the match window), or a sanitized error. Never paste the API key into code.
4. Verify during an actual match against an independent live score. Confirm existing /serie-a/standings and /serie-a/matches still respond.
The free API contract is https://pitchapi.dev/openapi.json. Date lookup is limited to current UTC dates, exact Como and supported competition; live cache 15 s per Cloudflare data center, date cache 300 s. This is not a globally coordinated rate limiter; monitor quota before scaling. Client falls back to delayed football-data.org and marks stale data. No provider credentials are committed. Authenticated integration is not yet verified.
