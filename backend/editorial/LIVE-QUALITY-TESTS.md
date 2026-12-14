# Private live quality checks
This is a manual test harness, not a deployment or a publication feature.
The default command (or --list) is offline and lists four previously researched
December 12 stories and twenty fixed fictional cases. CI uses mocked transports only.

After the editorial storage migration has been deployed and verified, use an
authenticated local environment with TOKEN set (never paste it into chat).
Before a real-news request, recheck the selected source and rights yourself;
the original evidence is a historical test, not a fresh fact verification.

- node test-live.mjs --list
- node test-live.mjs recent 0 --run --attest
- node test-live.mjs historical 0 --run --attest
- node test-live.mjs benchmark denial both --run --attest --free-project

Each command performs at most one authenticated inference request, after a health
check for revision 34. The benchmark may invoke each selected provider once.
The actual account quota and billing must be verified independently.
Gemini remains restricted to the fictional benchmark; real news goes only to
the existing Cloudflare draft endpoint. Do not send unapproved publisher text.
The recent checks validate output shape, required anchors, numeric evidence and
editorial rules. Human review of all six languages, semantic accuracy, status,
negation, attribution and rights is still necessary; there is no automated winner.
The live test does not save or publish drafts. No automatic retries or CI inference.
