# 1907+ approved design direction (0.6.7)

Use the existing native app and the approved simple matchday prototype as references. Match/current fixture at the top of Home; only Fixtures, Results and Table under Matches. No redundant Next match tab and no per-match reminder action. Notification controls belong in preferences. Use neutral separators, modest corner radii (4–12 points), restrained tonal geometry, bold readable system typography and blue Como names. Win/draw/loss colours and league-zone colours have meaning; avoid decorative coloured borders. Preserve the existing signature-blue rank summary, rank/points/played, rank tracker, legends and zone footer; update the background to subtle circles. Preserve dark/light parity. No lake scenery, club logos or invented football data in production.

## Regression gate before merge / internal distribution

- Existing kickoff timezone conversion (including CET/CEST, TBD and midnight), live selection, pending data, stale source, half-time, stoppage time and confirmed final; no loss of timer or goal events.
- Confirmed formations, substitutes, coach, statistics, player details, broadcast country preference and match-centre fallbacks.
- Fixtures, results, domestic and Champions League/knockout tables, men's/women's switching, refresh, scrolling/reselection, news sources/images/translations and all supported languages.
- Inspect on iPhone in both themes and at larger Dynamic Type; beta banner must not cover the header. Check Home actions and broadcast routing. Use existing Matchday Lab for simulation; internal TestFlight stays offline/sample-only.
- Do not replace native provider/refresh logic with prototype HTML or invented data. Run existing checks, inspect CI and exercise on-device before considering the visual result approved. Keep 0.6.6 as fallback.
