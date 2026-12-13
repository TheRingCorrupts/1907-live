# Publication decision — 13 December 2026

Scope: independent, free, noncommercial 1907 Plus mobile app and its branded
data origin. This is a technical/source-terms review, not legal advice or a
determination that all factual sports information is owned by a league.

Reviewed candidate source commit: b4741092bdad641ab900cd09c25cbe8e7e17f034.
Candidate manifest SHA-256: 9334a8694dd076e54ef1b1732d2539fa4cc4b888d6b11e524233fc9e38468c47.
The identifier is for review, not approval. No deployment authorized.

## Source terms reviewed

| Source | Finding | Action |
| --- | --- | --- |
| [Football-Data.org](https://www.football-data.org/about), §§2.3, 6, 7, 9 | Supports use in a single registered web/mobile application, requires visible attribution, prohibits continuing use of API data after subscription cancellation, and separates graphics rights. | Confirm registration/plan and branded backend/public JSON cache scope. Keep key server-side; include required attribution in both clients. |
| [PitchAPI](https://pitchapi.dev/terms), updated 11 Dec 2026; [provider comparison](https://pitchapi.dev/compare/sportradar-alternative) | Provider expressly permits redistribution and derivatives without mandatory credit, but does not confer underlying competition rights. | Use only traceably sourced API fields; assess underlying rights separately. Keep attribution voluntarily. |
| [API-Football](https://www.api-football.com/terms), 21 May 2025 | API access is not a publication licence; underlying data and media rights remain user responsibility. | Keep historical imports out of new publication until reviewed. Identification use of logos is not an unlimited licence. |
| [Lega Serie A](https://en.legaseriea.it/terms-and-conditions), §§2.4, 5.2 | Official platform limits use to personal/noncommercial purposes and restricts extraction/reuse absent written consent. | Do not assume official-site extraction is licensed merely because the app is free. Check pending outreach or alternative permitted provenance. |
| [UEFA](https://www.uefa.com/termsconditions/) | Official platform access licence is limited to private noncommercial use; linking conditions are separate. | Review UCL source provenance and applicable permissions before redistribution. |
| [FIGC](https://www.figc.it/it/full-html?path=%2Fcondizioni-di-utilizzo-del-servizio) | Public site terms search result limits reproduction to personal use; full page could not be retrieved during review. | Verify full terms and appropriate competition-data source before clearance. |
| Como 1907 and media | No verified blanket grant for club website data, photos or crests. Como TV terms do not establish a grant for the football website. | Keep each use separate; check club replies privately. |

EU legal distinction: [CJEU Football Dataco, C-604/10](https://eur-lex.europa.eu/legal-content/EN/TXT/?uri=CELEX%3A62010CJ0604) distinguishes copyright in original database selection/arrangement from sui generis database protection. Individual match facts, independently compiled statistics, systematic extraction, and photos/logos are not equivalent. Terms, provenance and applicable database/IP rights must be assessed separately; no blanket league ownership or blanket permission inferred.

## Exact candidate disposition

| File | Source/field findings | Decision |
| --- | --- | --- |
| snapshot.json rev14 | 47 matches, 20 Serie A rows, 36 UCL rows, 27 players, 23 news entries; official league/UEFA citations, club match detail citations, crest/competition URLs and club photos. API provenance cannot be inferred merely from current runtime backend. asOf 5 Dec, UCL table as of 25 Nov. | Hold exact mixed file. Separate traceable factual data, original news, images and source-specific details. Confirm freshness before release. |
| club-rosters.json rev5 | 27 men, 26 women, official club profile/birth/coach sources, club photo URLs. | Hold exact mixed file; review factual fields and photos separately. Review lawful personal-data processing for profiles. |
| broadcasts.json rev4 | 3 matches, club preview citations, broadcast listings. | Review factual schedule provenance/recency and reuse; no video or stream rights implied. |
| women-football.json rev1 | 27 matches, 12 table rows, FIGC fixtures and club standings. Table as of 22 Nov. | Hold until source scope and freshness assessed; no assumption of licence from public accessibility. |
| news-sources.json rev9 | 19 source configurations; link/endpoint metadata and enabled processing flags, no article bodies. TUTTOmercatoWEB enabled in existing config. | Review actual per-publisher permission; keep existing behaviour unchanged until explicit migration decision. Direct RSS permission does not imply server ingestion, title translation or images. |

The five-file package is an existing consumer contract, not an all-or-nothing
legal conclusion. A smaller source-reviewed release can be prepared separately
with a new contract/revision and client compatibility tests. Do not silently
remove fields from the existing revision or use placeholders as real data.
Original editorial notes approved for private processing are not automatically
approved for public publication.

## Remaining decisions and operational path

- Retrieve private replies and record scope, attribution, expiration, approved
  source fields and applicable legal basis outside the public repository.
  Outgoing requests, prior informal advice, and silence are not grants.
- First priority: confirm Football-Data.org same-application public cache
  scope; review independently sourced basic match facts versus league/club
  extraction. No need to solicit a new blanket licence if existing lawful
  basis already covers the exact use.
- Keep unreviewed graphics and historical API-Football data out of a new
  public release. Use explicitly versioned compatibility work if necessary.
- Do not approve the candidate hash or enable production deployment yet.
  The empty bootstrap remains operational. Existing consumers are unchanged.
- After an approved first release is deployed and verified, retain its manifest
  and version ID as trusted baseline. Future reconciliation must compare
  revisions and hashes, enforce approved sources/fields, and skip unchanged
  content. A new source or changed scope requires review.

No provider requests were sent and no new service or paid plan was activated
during this review.
