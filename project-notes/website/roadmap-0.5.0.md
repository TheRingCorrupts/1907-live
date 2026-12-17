# 1907+ — 0.5.0 roadmap
Status: initial 0.5.0 Heritage implementation on release branch, pending build validation and publication. 0.4.9.9 is the verified published baseline (build 207). No new paid subscription, account system or social feature approved.
## 0.4.9.9 maintenance
- Replace isolated standings rank with locale-correct ordinal (English: 5th place; Italian: 5° posto).
- Audit mixed-language UI and headline translation behaviour across EN, IT, FR, ES, DE, ID; preserve original publisher link and language.
- Preserve the existing premium dashboard, recent form and navigation.
## 0.5.0 major release
### The Club
- Main destination under More; use existing design system and navigation, not a separate tourism-style interface.
- About Como: neutral independent editorial voice, never imply club affiliation.
- Origins: chapter-based history, foundation to present, including difficult periods, not only modern success.
- Club Archive: verified seasons, matches, squads, honours, notable figures, stadium, supporter culture and women's football, where sources and publication rights permit.
- Did You Know?: locally rotating verified facts; avoid unnecessary repetition.
- On This Day: significant verified anniversaries keyed by month/day, hide if no meaningful event. Link to archive and relevant Origins article.
- Home: compact featured editorial story or anniversary/fact; match centre may link to verified historical encounters. Preserve existing football-first layout.
- Original articles, per-entry source citations, dates, credits, corrections, offline reading and six supported languages.
### Visual identity and asset rights
- Restore cleared club crests solely for team identification in fixtures, results, standings and match centre. Competition logos are assessed separately; obtain necessary permissions.
- Never use third-party marks in app branding, app icon or misleading store metadata.
- EU Regulation 2017/1001 Art. 14(1)(c), (2): assess referential use under honest practices, separately from copyright and provider terms. Do not equate disclaimer or Apple approval with permission.
- Prefer existing providers with permitted asset use; individual licence/rights verification for photographs (e.g. Wikimedia Commons), player portraits and archival assets. No dependency on museum reply or unapproved paid agency agreement.
- Per-asset registry: owner, original source, exact licence or documented legal basis, scope, platform, territory, attribution, modification/caching rules, evidence and review date.
- Build per-asset allowlist and default-deny fallback (team names/abbreviations, original generic graphics and plain competition names). Unresolved assets remain disabled in public builds; do not hide prohibited features from App Review or enable them later to circumvent review.
- Review Apple 5.2.1 and rights-documentation requirements; if rejected, correct the issue, rebuild and resubmit. Approval is not a legal clearance.
### Football experience and polish
- Preserve established Inter typography, consistent blue accents, light/dark themes, native transitions and compact spacing.
- Player profiles and statistics reliability; no invented metrics or unverified historical datasets.
- Match centre and fixture clarity, performance, translation quality and six-language consistency.
### Privacy and release readiness
- No mandatory accounts, ads, tracking or behavioural analytics; offline archive where rights allow; minimize logs, caches and external requests. Verify actual processing and GDPR disclosure.
- Maintain bilingual website notices and in-app credits, source citations and rights contact.
- Complete existing compliance gates, app signing, device testing, store metadata and privacy labels before public distribution.
## Delivery gates
1. Alpha: content model, archive UI, sample sourced entries, asset fallbacks.
2. Beta: integration, accessibility, translations, rights evidence, offline and performance tests.
3. Release candidate: full regression, actual device tests, privacy and rights review; only ship verified features.
4. Production: build from main after validation; publish through existing source and verify published build number and release asset. No manual ZIP workflow for the operator.

## Initial release scope and deferred work
- Implemented in code: The Club, searchable offline Club Archive, Origins category, 19 sourced stories in six languages, bookmarks, daily facts, dated anniversaries, selected opponent context, local-data controls, in-app policy links.
- No formal partnerships or paid subscriptions as launch dependencies. Original editorial content and independently verified facts remain the basis.
- Deferred: uncleared image/crest restoration, exhaustive match and former-player statistics, further content expansion, broader design changes, full privacy audit and App Store submission. Never represent deferred features as delivered.
