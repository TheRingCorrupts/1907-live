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

## Revision 3: football editorial quality
Uses a more specific multilingual sports desk prompt, including proposal/offer distinctions, transfer stages, negation, match results, source attribution and natural language style. Optional mustPreserve anchors must occur in editor notes and appear verbatim in every output edition. Numeric tokens must occur in the notes or source names. These deliberately narrow checks cannot detect all factual reversals (e.g. winner/loser), misattribution, invented names or poor translations; human review remains required. Draft generation still makes one AI call per request with the existing token limit.
The review cases are historical examples derived from the app's existing editorial snapshot, not independently reverified news, and a fictional example. Run the local live test manually from this branch checkout with `TOKEN="$TOKEN" node backend/editorial/test-live.mjs 0` (0 match result, 1 transfer denial, 2 fictional proposal). It checks revision 3 before making a single authenticated AI request. Do not share token values. No automated AI costs in CI. No app, production Worker, secret or publication change.

## Revision 4: distinct direct publisher integration
Tutto Calcio Como uses a separate authenticated POST /publisher-preview route; it is not rewritten or summarized by the editorial drafting engine. Original Italian titles are preserved exactly, with fixed publisher identity and an original link on the publisher's domain. A manual original-only preview requires an RSS rights attestation for real headlines, and consumes no AI quota. A private five-language translation preview requires a separate documented legal basis for actual publisher headlines. Fictional test titles may be used for demonstrations (clearly identified as fictional). A rights attestation is not a licence verification.
Both paths return publishable:false, reviewRequired:true, translationPubliclyEnabled:false. There is no public translation approval toggle or publishing endpoint. Existing app RSS behavior and other production Workers are unchanged. The endpoint does not fetch RSS itself: the operator supplies an original title and link. A future reviewed integration will connect the approved feed and add a dedicated app publisher filter. No public translation before approval/legal review; no article summaries or images copied.
Example request (fictional):
```json
{
  "publisher": "Tutto Calcio Como",
  "url": "https://www.tuttocalciocomo.it/example-fixture",
  "title": "Titolo di esempio: proposta in discussione",
  "category": "Club",
  "fictional": true,
  "mode": "translation-preview"
}
```
CI explicitly runs worker.test.mjs, excluding test-live.mjs (manual authenticated inference only). Existing editorial drafting remains separate. Live test helper now expects revision 4. No automatic AI calls.

## Revision 5: private RSS preview
Authenticated GET /publisher-feed?section=all (also transfers, academy, women) reads one fixed configured Tutto Calcio Como feed, on demand, max 20 recent headlines. No arbitrary URLs, redirects, article scraping, full text, images, caching, AI calls, automatic translations or publication. Reduced RSS permission is treated separately from translation; use only for the existing approved publisher preview and stop if permission changes. Exact publisher wording is retained apart from XML entity decoding and surrounding whitespace. No new secret or binding. npm install --ignore-scripts --no-audit --no-fund && npm test before deployment if the build system does not install dependencies automatically. The production news manifest and apps remain unchanged. Actual RSS availability needs a live authenticated check.

## Revision 6: duplicate story review and preferred publisher
POST /story-review (authenticated) compares 1–8 manually supplied stories with original factual notes and rights attestation. Direct Tutto Calcio Como entries require RSS attestation; other entries require original editorial title attestation. Each item has id, publisher, url, title, factNotes, publishedAt (UTC ISO timestamp), category, event, status, team, subjects. The allowed publisher/domain mapping is fixed. Exact matching notes with matching context need no AI. Otherwise one optional AI comparison call uses only original factual notes and context, never original RSS headlines or URLs. Related/uncertain/malformed results remain separate. Candidate gates protect different event stages, status, teams, subjects, numeric evidence and publication windows (72 hours); complete-link clustering prevents transitive false merges. Matching groups prefer Tutto Calcio Como even if another publisher is newer, retaining its original headline; without Tutto the newest leads. Alternate source links are retained in review records only. Uncertain or materially different reports must stay separate. No public deletion, automatic publication, storage or app feed changes. All proposed merges, including exact note matches, require human review. The model cannot establish independent factual accuracy or permission. No additional binding or secret.

## Revision 7: private dual-provider benchmark
GEMINI_API_KEY is an encrypted runtime secret. Authenticated health reports presence only, never key validity or billing status. POST /benchmark accepts ONLY a fixed fictional case (proposal, denial, result), provider (cloudflare, gemini, both), privateTestAttested:true and for Gemini freeProjectAttested:true. Use only as an adult developer in a permitted region on an unbilled Gemini project. The API cannot verify billing configuration; the attestation is not a spend cap. No custom input, real news, publisher RSS, personal data, automated calls, retries, tools, grounding or paid fallback. One inference per selected provider, output separately checked with existing structural/evidence rules. No provider automatically wins, and no benchmark output is published. Gemini model gemini-3.1-flash-lite is listed with free text token pricing; project quotas and access must be checked live. Review Google's regional/age restrictions before any production integration; the current public app remains entirely separate. No changes to existing draft, story-review, publisher routes or production apps.

## Revision 8: Gemini diagnostics
The first real benchmark reached Cloudflare successfully but Gemini returned a generic failure. This revision removes the optional thinking override (Flash-Lite defaults to minimal thinking) and reports fixed diagnostic categories plus provider HTTP status, never raw provider errors, keys, or project identifiers. It does not establish the underlying cause until another manually requested fictional benchmark. Region, billing or access restrictions must be respected, not bypassed. No retries, model fallback, additional inference, billing changes or production integration.

## Revision 9: Workers-compatible Gemini transport
The deployed revision 8 benchmark failed in zero milliseconds with no upstream HTTP status. The pilot has compatibility_date 2026-12-05; Cloudflare documents that redirect:"error" is not enabled by default until 2026-12-22. Use redirect:"manual", explicitly reject every 3xx response without forwarding credentials, and call global fetch with its original receiver. Tests cover redirects, receiver binding and safe runtime diagnostics. No secret changes, retries, model fallback, billing changes or production integration. Root cause remains to be confirmed through a live authenticated benchmark.

## Revision 10: benchmark suite and honest quality scorecard
Authenticated GET /benchmark/cases returns the 20 fixed fictional scenarios and human scoring rubric without AI calls. POST /benchmark remains a single selected case, one inference per selected provider, no automatic suite execution, retries, or publishing. Each successful provider result contains per-language structural metrics and required anchors, case-specific review criteria and null human scores. A reviewer rates accuracy (35%), certainty/negation (25%), football terminology (15%), language (15%) and attribution (10%) on 0–4 scale; weighted sum is out of 100. No fabricated quality scores, automatic winner or claim that structural checks establish truth. Compare the same cases across models and all six languages. Test only with private fictional inputs and unbilled Gemini project. Live RSS, draft and duplicate review routes unchanged.

## Revision 11: private D1 library
Optional EDITORIAL_DB D1 binding (not yet configured in Wrangler; create database first, then add real UUID to config). Apply migrations/0001_library.sql remotely before binding. Existing endpoints remain operational without D1. Health reports libraryConfigured (binding presence only). Authenticated POST /library/drafts accepts the existing draft input; a canonical evidence/model/prompt hash caches identical successful drafts. Changed evidence creates a new pending record. Concurrent identical requests can generate twice, but INSERT OR IGNORE retains one immutable result. Increment the draft prompt version when the editorial prompt changes. GET /library/drafts lists 30 recent records. POST /library/drafts/{id}/review requires explicit humanReviewAttested and decision accepted/rejected; acceptance also requires allLanguagesChecked and rightsRechecked. Review is private and final for that draft, not a publication approval.
POST /library/stories stores the existing story-review batch (original editor notes, publisher identity, attestations) with stable content identifiers independent of caller ID and tracking query parameters. GET /library/stories lists 30 records without notes. POST /library/stories/{id}/review compares against up to seven stored reports matching category, event, status, team and subjects within 72 hours on either side of the anchor; signals truncation. Existing safeguards and Tutto Calcio Como lead preference apply. All merge suggestions remain private and unapproved. No automatic ingestion, storage of publisher translation previews, public feed, cleanup job, paid fallback, or Gemini use. Node SQLite tests execute the actual migration and SQL via a test D1 adapter; live D1 still requires configuration and verification. Keep Workers Free and do not submit private data or unlicensed text. No database IDs guessed and no secrets changed.

### Revision 11 database binding
The separately created D1 database 1907-editorial-library (EEUR) is bound as EDITORIAL_DB in Wrangler. Apply the checked-in migration remotely with `npx wrangler@latest d1 migrations apply EDITORIAL_DB --remote` from backend/editorial in a checkout of this branch, or execute the idempotent migrations/0001_library.sql file by database name from the authenticated local CLI. The binding does not create tables automatically. Verify GET /health shows libraryConfigured:true and an authenticated GET /library/drafts returns an empty list or existing records. No production Worker bindings, keys or schedules changed.

## Revision 12: shared private feed contract
Apply migrations/0002_feed_preview.sql remotely to the existing editorial D1 database. No new binding. Authenticated POST /library/feed-preview stages an explicitly reviewed complete snapshot (1–30 groups, max 40 distinct stored story IDs); body requires humanReviewAttested:true, rightsRechecked:true, completeSnapshotAttested:true, groups:[{storyIds:[...],sameFactsAttested:true for duplicate groups,draftId:accepted draft ID for non-Tutto lead}]. Every grouped pair must pass the existing context gates, and semantic equivalence is a human attestation. Lead selection is deterministic: Tutto Calcio Como first, otherwise newest. Direct publisher cards preserve only the original Italian title and link, never accept a translated draft. Other cards require an accepted six-language draft matching the lead and selected source evidence. No inference occurs when staging or reading. GET /library/feed-preview?lang=fr&publisher=all (also tutto-calcio-como or editorial) returns selected language articles, original Italian fallback for Tutto, no internal notes, alternate sources or private credentials. Snapshots are private, full replacements of the previous preview, not public publications. Older distinct snapshots remain in D1; reselecting an identical snapshot refreshes its selection time. No automatic ingestion, automatic merges, public route, client code, or Gemini production use. Apps must not embed the operator token; future public delivery needs a separate reviewed export and public-read-only route.
