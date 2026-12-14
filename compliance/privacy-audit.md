# Technical privacy audit — partial
Reviewed main application, ComoNewsStore, NewsTranslation, RegionalSupport, NewsPhoto, ComoStatisticsData, iOS/project.yml and news worker/config on 2026-12-08.
- Local UserDefaults: appearance, language, women-team preference, news/snapshot/config caches and translation preferences/cache.
- RegionalSupport uses device locale region for broadcast suggestions; not GPS in reviewed code.
- NewsTranslation uses Apple Translation framework on supported OS; language downloads may occur. No claim that all system processing is audited.
- URLSession requests to Cloudflare, GitHub raw content, publisher sites and image hosts expose network metadata. NewsPhoto disables cookies and restricts redirects; other shared sessions need review.
- NewsPhoto disk cache 64 MiB; main media cache 48 MiB; statistics actor retains last good data in memory.
- No advertising/tracking SDK declared in reviewed XcodeGen project; remaining source, generated app manifest and runtime traffic require verification.
- News worker logs configuration warnings and uses Cache API; deployed observability was subsequently reviewed (see below).
- Support email receives voluntarily supplied personal data. Establish retention and deletion procedure.
- Pending: controller identity (only disclose when required, with operator approval), legal bases, recipients/transfers, retention, rights, full data-collection/tracking declarations, dependency and network audit, Android audit when implemented.
Do not claim zero personal data or submit final privacy labels yet.

## 2026-12-14 — internal TestFlight preparation
- App-private UserDefaults reason CA92.1 declared in PrivacyInfo.xcprivacy; packaged manifest validation and signed archive succeeded in TestFlight workflow run #4. This verifies the required-reason declaration and packaging, not all privacy practices.
- Operator confirmed that production Serie A standings, fixtures and player-statistics endpoints return data. Payload freshness/schema and other routes have not been independently verified in this check. Health/readiness paths returned endpoint-not-found; no new gateway activation inferred.
- Production football Worker: operator reported reducing routine invocation logging and sampling; dashboard persistence of diagnostic logs remains enabled. Changes have not been independently re-read.
- News Worker: screenshot supplied in response to request for its observability settings shows logging, tracing and issue collection disabled, with no configured export destinations. Worker identity is not visible in screenshot; confirm identity before treating this as final deployed evidence.
- Cloudflare and other network services may still process connection metadata. Request/diagnostic content, actual retention, access controls, shared URLSession behavior, other hosting and email processing remain to be verified. Do not equate disabled observability with no data processing.
- Public privacy notice and App Store privacy answers remain provisional pending operator/controller details, actual data flows, retention, rights and recipients. No distribution authorization inferred from signing.
