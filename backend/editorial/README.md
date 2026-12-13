# 1907 Plus Editorial AI pilot (draft-only)
Separate experimental Worker, not connected to the public apps or existing production news/football Workers. One manually requested draft per authenticated call. No automatic RSS processing, no cron, no storage or publication route. Never submit unapproved publisher article text, private data, or copied creative phrasing. Use only original factual notes with a documented legal basis and sources. Rights attestation is an operator assertion, not a licence verification.
 
## Setup
Cloudflare Workers & Pages: create a separate Worker named `1907-editorial-pilot` using Git branch `editorial-ai-pilot`, root `backend/editorial`, build `npm test`, deploy `npx wrangler deploy`. The Wrangler config declares the AI binding. Alternatively from the checkout run `cd backend/editorial && npm test && npx wrangler deploy`. No Gemini key, no change to production Workers. Keep free plan limits; no automatic retry or scheduled spending.
 
In the new Worker's Settings > Variables and Secrets add an encrypted secret `EDITORIAL_TEST_TOKEN` of at least 32 random characters (for example generated locally by `openssl rand -hex 32`). Never commit or share it. Before the secret is configured the endpoints return 404. Restrict access further with Cloudflare Access if available.
 
Use an authenticated GET /health to verify the binding, then POST /draft with JSON using a bearer token. Example fixture (fictional, not news):
```json
{
  "rightsAttested": true,
  "notesAreOriginal": true,
  "category": "Club",
  "status": "reported",
  "sources": [
    {
      "name": "Example only",
      "url": "https://www.calciocomo.it/example-fixture",
      "factNotes": "Fictional test notes: a proposal is being discussed; it is not approved."
    }
  ]
}
```
The returned six editions are drafts only. Structural checks are not independent fact checking or language verification. A human must compare every edition with evidence, check names/numbers/uncertainty and source permission. No app displays pilot output. Future stages: approved source ingestion, deduplication, persisted reviewed editions, shared API contract and controlled publication. Model: Llama 3.3 70B Fast with JSON mode. Real model inference and account limits require deployment testing. Mock tests do not establish translation quality. No new recurring jobs.

## Deployment branch
Production branch for this separate pilot Worker must be `editorial-ai-pilot`, not `main`. After changing branch settings, a new push to `backend/editorial/` triggers a fresh build rather than retrying the previous main-branch commit.

## Revision 2: authentication troubleshooting
GET /ready is public liveness only; it reports revision 2 without invoking AI or revealing configuration. GET /health reports secret_not_configured (503), token_missing or token_mismatch (401), or authenticated AI binding status. No token values or hashes are returned. POST /draft stays protected and fails closed. Keep the token as a runtime Secret, at least 32 characters.
