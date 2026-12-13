# Public data publication review — 2026-12-13

Inspected main commit 864eb46aa2bcaf1ef85980e2b6a42be9d4e0b63a.
This inventory is not a rights clearance. Do not copy correspondence or personal
account details into this repository. No data has been deployed to the new host.

| Document | Observed content | Required review |
| --- | --- | --- |
| snapshot.json rev14 | 47 fixtures/results (some lineups, scorers, substitutions, attendance); 20 Serie A and 36 UCL table entries; 27 player entries; 23 original editorial entries; photo URLs, team crests and competition logos | Confirm fixture/table provenance and underlying database permissions; verify independently authored news and citations; review photos/logos separately. |
| club-rosters.json rev5 | 27 men's and 26 women's entries, profile and birth-source links, coaching records/history, photos | Verify source and permissible processing of roster/profile facts; obtain image clearance or implement an explicit text fallback. |
| broadcasts.json rev4 | 3 match broadcast listings with club match-preview citations | Review extraction and republication scope of listings; distinguish factual schedule data from copied content. |
| women-football.json rev1 | 27 fixtures and 12 table entries, FIGC fixtures and club standings cited | Review competition data/database terms and provenance. |
| news-sources.json rev9 | 19 source configurations (links, RSS endpoints, flags); no article body/image payload | Verify the actual permission for each enabled operation; do not activate any additional publisher or translate RSS titles without clearance. |

## Specific findings

- Snapshot player and roster/coach photo links use d251ktlxwvtnkw.cloudfront.net.
  The snapshot crest and competition-logo mappings use media.api-sports.io.
  Referencing a URL rather than hosting the image is not a blanket rights grant.
- Snapshot citations include the club, Lega Serie A, UEFA, other clubs and
  several news publishers. The presence of a citation does not establish a grant.
- The news configuration currently has TUTTOmercatoWEB marked serverEnabled=true
  and all serverImages flags false. The checked-in rights register does not
  record a confirmed grant for TUTTOmercatoWEB. Reconcile this with private
  permission evidence before a new publication; do not silently enable or
  disable existing production sources through a migration.
- Tutto Calcio Como direct RSS rights (where documented privately) must be
  distinguished from server ingestion, previews, translations and image use.
  Do not infer those additional rights from a direct RSS permission.
- The new editorial pilot uses a different source policy; do not conflate that
  pilot with the currently installed apps or old news Worker.

## Cutover decision

Hold the full five-file package until the operator records the applicable
permission or lawful basis, scope, attribution and evidence privately, and
reviews all nested fields of the exact approved revision. If assets are not
cleared, prepare a versioned client-compatible replacement without those
assets and test it separately; do not silently alter an existing revision.
The read-only bootstrap is already live and can remain so without exposing
these files. Existing live feeds and old app URLs are unchanged by this review.

For ongoing automation, approve the allowed sources and fields, not just
a one-time file hash. A new source, image host, field, or changed permission
requires review. The previous trusted deployed manifest is needed for revision
checks. A successful CI run is not proof of rights or runtime correctness.
