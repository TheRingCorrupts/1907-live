# 1907+ approved design direction (0.6.7)

Use the existing native app and the approved simple matchday prototype as references. Match/current fixture at the top of Home; only Fixtures, Results and Table under Matches. No redundant Next match tab and no per-match reminder action. Notification controls belong in preferences. Use neutral separators, modest corner radii (4–12 points), restrained tonal geometry, bold readable system typography and blue Como names. Win/draw/loss colours and league-zone colours have meaning; avoid decorative coloured borders. Preserve the existing signature-blue rank summary, rank/points/played, rank tracker, legends and zone footer; update the background to subtle circles. Preserve dark/light parity. No lake scenery, club logos or invented football data in production.

## Regression gate before merge / internal distribution

- Existing kickoff timezone conversion (including CET/CEST, TBD and midnight), live selection, pending data, stale source, half-time, stoppage time and confirmed final; no loss of timer or goal events.
- Confirmed formations, substitutes, coach, statistics, player details, broadcast country preference and match-centre fallbacks.
- Fixtures, results, domestic and Champions League/knockout tables, men's/women's switching, refresh, scrolling/reselection, news sources/images/translations and all supported languages.
- Inspect on iPhone in both themes and at larger Dynamic Type; beta banner must not cover the header. Check Home actions and broadcast routing. Use existing Matchday Lab for simulation; internal TestFlight stays offline/sample-only.
- Do not replace native provider/refresh logic with prototype HTML or invented data. Run existing checks, inspect CI and exercise on-device before considering the visual result approved. Keep 0.6.6 as fallback.

## 0.6.8 consistency pass

- Restore prominent Como typography, compact opponent name, correct home/away ordering without redundant labels. One Home match-centre action; broadcast is a tab within the centre.
- Persistent Overview, Lineups, Statistics across upcoming/live/final. Broadcast only when the existing eligibility rules allow it. Never fabricate missing data. Keep editorial fallback, refresh, formation coordinates, rating guards and source captions.
- Neutral headings for News/Matches, softer squad/profile/archive surfaces and subtle circles. Preserve standings rank tracker and all zone colours.
- Device check all three match states, long translated labels, light/dark, men/women and broadcast selection before approving visual fidelity.

## 0.6.9 — Home standings

Home and full table now render EditionRankSummary. Remove old duplicate leagueCard and seasonMetric. Keep real rank/points/played, qualification zone, table routing, and men's/women's season. If full table is missing, display known standing without inventing team count or tracker. Regression checks target Home specifically.

### Consolidated 0.6.9 checks

Rank digits use intrinsic width and priority, with a stacked fallback. Overview has available recent Como results and league comparison; editorial lineups/substitutions are routed to Lineups. Current verified club coach is labelled as such only for upcoming fixtures; the feed has no match-specific coach field. Historical editorial profile links require both recorded name and shirt number. Retain empty statistics and explicitly stale/partial timelines, mark retained data and incomplete finals; a fresh empty timeline must permit reversals. The offline lab includes synthetic pitch coordinates, bench, statistics and standings samples. Source checks and compiled Swift merge cases supplement, but do not replace, device testing.
