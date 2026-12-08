# Technical privacy audit — partial
Reviewed main application, ComoNewsStore, NewsTranslation, RegionalSupport, NewsPhoto, ComoStatisticsData, iOS/project.yml and news worker/config on 2026-12-08.
- Local UserDefaults: appearance, language, women-team preference, news/snapshot/config caches and translation preferences/cache.
- RegionalSupport uses device locale region for broadcast suggestions; not GPS in reviewed code.
- NewsTranslation uses Apple Translation framework on supported OS; language downloads may occur. No claim that all system processing is audited.
- URLSession requests to Cloudflare, GitHub raw content, publisher sites and image hosts expose network metadata. NewsPhoto disables cookies and restricts redirects; other shared sessions need review.
- NewsPhoto disk cache 64 MiB; main media cache 48 MiB; statistics actor retains last good data in memory.
- No advertising/tracking SDK declared in reviewed XcodeGen project; remaining source, generated app manifest and runtime traffic require verification.
- News worker logs configuration warnings and uses Cache API; deployed logging, retention, access and separate football worker settings unknown.
- Support email receives voluntarily supplied personal data. Establish retention and deletion procedure.
- Pending: controller identity (only disclose when required, with operator approval), legal bases, recipients/transfers, retention, rights, privacy manifest and required-reason API declarations, full dependency and network audit, Android audit when implemented.
Do not claim zero personal data or submit final privacy labels yet.
