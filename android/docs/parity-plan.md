# Android parity plan

Baseline: iOS 0.6.3.1; Android 0.4.0. Based on the December 9 comparative code audit, which did not measure device performance or render screenshots. Findings below are tracked as implementation targets, not claims of verified parity.

| Cycle | Scope | Audit findings |
|---|---|---|
| 0.4.1 | Heritage tokens, masthead, typography, gutters, full-width banners, flat rows, adaptive icon, system bars | V-1–V-8, T-1 (partial), H-2–H-3 |
| 0.4.2 | Saved typed navigation stacks, refresh gestures, stable keys, accessibility, transition refinement | N-2–N-6 |
| 0.4.3 | In-page standings, compact month-grouped fixtures/results, signed GD, qualification and Home content | T-2–T-6, H-1 |
| 0.4.4 | Coppa refresh, validated scorer persistence, signed prereleases and data status | T-8, L-3, U-2–U-5 |
| 0.5 | Match Centre, events, confirmed lineups, formation, stats, broadcasts, editorial fallback | M-1–M-3 |
| 0.6 | RSS, images only where permitted, categories, summaries, links, translation | W-1–W-2 |
| 0.7 | Player and coach profiles, historical/season stats, birthdays and coverage indicators | P-1–P-3, A-2 |
| 0.8 | Archive, bookmarks, six languages, settings and legal links | A-1, L-2, S-1–S-2 |
| 0.9 | Performance measurement, tablet/accessibility testing, visual and functional regression | R-1–R-3 |
| 1.0 | Release only after parity verification, distribution and rights review | All |

## Architecture
Keep UI in Compose; share provider contracts rather than Swift UI code. Move new UI into feature files with a common Heritage theme. Gradually introduce immutable domain models, repository adapters, ViewModel state flows, and per-tab saved typed routes. Move disk parsing off the UI thread; isolate clock ticks in the relevant scoreboard. Keep live observations separate from confirmed finals and standings. Preserve last validated data on failure. Convert domain-facing English statuses into typed states before localisation, and use Android string resources. Establish a versioned design-token JSON and shared fixture/clock/zone/score-validation vectors after reviewing existing iOS values; generate or test native tokens without modifying iOS during the Android-only patch.

## Verification gates
- On a 360 dp phone and tablet, compare equivalent screens in light and dark mode against iOS: masthead, spacing, typography, full-width scoreboards, table rows, selectors, safe areas and touch targets. Check at large font scale and with TalkBack.
- Compare same fixture, source and timestamp on both platforms; never infer missing statistics or final scores. Test kickoff gap, stale feed, final transition, scorer reconciliation, provider failure, rescheduling and offline launch.
- Confirm navigation retains tab state and back works, and profile/detail links open correctly.
- Build, lint and run unit tests; record device performance instead of claiming speed improvements from source alone.
- Verify stable signed APK installation over the previous signed version, with the owner's private key retained securely. Debug ZIPs remain temporary.
- Confirm provider/publisher rights, privacy links, accessibility and all six languages before public release.

No changes to iOS or backend are required by this plan. Completion status must be recorded separately from build success.

## Revised target: iOS 0.6.5
0.4.2 is a stability foundation and first signed update; shared core data files checked identical to main, security docs selectively synchronized. Full branch rebase deferred to avoid overwriting iOS workflow configuration. Prioritize iOS 0.6.5 parity, not Android 1.0 numbering. News worker/authorized photos, full match centre, statistics and device verification remain incomplete.
