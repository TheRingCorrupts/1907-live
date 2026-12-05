# News Worker deployment

This service is separate from the existing 1907-live-api football Worker. No football secrets or KV changes required.

1. In Cloudflare Workers & Pages, create a Worker named `1907-live-news` via Connect to Git. Select this repo and main, set root directory to `backend/news`, deploy command `npx wrangler deploy`. Alternatively run `npm install && npx wrangler deploy` in that directory with your own authenticated Wrangler session.
2. Test `https://1907-live-news.ekowasamoa.workers.dev/news`. With no authorized sources, a valid empty response is expected.
3. Set `newsEndpoint` in `data/news-sources.json` to that exact HTTPS endpoint only after verifying it. No app rebuild required.
4. Review the publisher terms and obtain any needed permissions for public caching/redistribution and image display. Set `serverEnabled: true` only for approved feeds. Keep personal-only feeds on device. Edit source and image hosts in the manifest without rebuilding. Unavailable server feeds fall back to direct RSS, and previously saved headlines remain available.

The Worker collects on demand, caches successful responses at the edge for ten minutes, validates source URLs, rejects DTDs, limits response sizes and retains only headlines, categories, attribution and original links. Images remain at the publisher and are not proxied. No scheduled ChatGPT task. `npm test` in this directory runs fixture tests. No API credentials committed.

## Setup checklist
In Workers & Pages → Create application → GitHub select `TheRingCorrupts/1907-live`, project name `1907-live-news`, production branch `main`, root directory `backend/news`, build command `npm test` (after dependency installation), deploy command `npx wrangler deploy`. If the UI does not auto-install dependencies use `npm install --ignore-scripts && npm test` as build command. Set build watch paths to `backend/news/**` if available. No secrets or KV bindings. Verify `/health` returns `service: 1907-live-news` and `/news` returns schema 1. Do not edit the existing football Worker.

## Endpoint diagnostics
`/health` identifies the deployed Worker revision. `/news` reports `configStatus` (`ok` or a sanitized GitHub retrieval error code) and `status` (`not_configured`, `ok`, `partial`, or `degraded`). A config failure returns an empty schema-compatible envelope, is not cached, and never enables publishers. The app falls back to direct RSS. A cache outage does not block the endpoint. Test the actual HTTP handler with `npm test`.
