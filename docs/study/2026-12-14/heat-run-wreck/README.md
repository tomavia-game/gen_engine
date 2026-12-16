# Heat Run: a rammed vehicle, before and after Milestone 1

The same scripted ram on the live published game (`arhg8c3druvcv2ef`), in the real player with software WebGL. `before/` is version 1 on the round's base; `after/` is version 2 on the Milestone 1 build (14:55 and 20:15 UTC runs; the frames in `after/` are from the second, which starts the target at 0.35 of its health after its intact shot, as the before run did).

| Stage | Before (v1) | After (v2, overhead: a scooter) | After (v2, chase: a sedan) |
|---|---|---|---|
| dented | seen | seen, after 1 ram | not shot |
| smoking | seen | seen, after 2 rams | seen, after 1 ram |
| burning | seen: small flash | seen: flames and a glow round the bike, damage numbers | not shot (went from smoking to wreck between two rams) |
| blast | none: the vehicle vanished at 69.8 s | happened; the script's normal loop noticed it 1.0 s late, so no blast frame | happened, noticed 1.6 s late, no blast frame |
| wreck / husk | none | a dark husk with an ember glow stays where it burned; seen from two more sides | a dark husk under a column of smoke in the alley, behind the player |

Verdict: the vehicle no longer vanishes; dented, smoking, burning and a lasting husk are all on screen. The blast itself is not captured (the run's held-frame stepping did not start in time); judge it from stream B's and C's own captures. The first after-run (14:55) failed for the script's sake: a bike's rams from 0.7 health did not reach burning in 24 rams, and the next target left the world between two reads, which crashed the script (fixed in `scripts/study/live/wreck.mjs`).
