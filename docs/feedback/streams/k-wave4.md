# Stream K, wave 4 (2026-12-16)

One row per issue: fixed before (commit), fixed now (commit, test) or not fixed (why, what it needs). The study stream writes `ROOT-CAUSES.md` and `TRACKER.md` from these rows.

| Issue | State | Detail |
|---|---|---|
| #169 sky-islands open world fails to build | (worker row, below) | |
| #196 arctic tool ladder has no first rung | (worker row, below) | |
| #40 ending choice never offered, after the win, or does nothing | (worker row, below) | |
| #211 a death or an arrest passes an escape stage | (worker row, below) | |
| #212 a fighter listed in two factions | (worker row, below) | |
| #33 finishing the finale does not win | fixed before | `ce3952a7` (compile: an open world is won by its finale; `open.win_not_finale`; `playtest.open_finale_no_win`; `winFix`) and `244a3a26` (the republish check repairs a stored game's win first). Nothing is owed for a player. The round A bundle of Woolwind still fails the replay gate by design: it is the game as shipped, and the gate runs no repair. |
| #39 talk and reach stages pass the tick they begin | fixed before, one leftover | `56153c0` (a talk counts a conversation during the stage, a reach holds while the player is there), `389dcf63` (compile merges a repeated stage, drops a first stage at the mission's own place), `47e96efe` (`playtest.open_stage_unplayed`). The round C case (redline-canyon, #248: a race that became "reach") is fixed in `e52b8a0e`. **Leftover, a real fault but small:** `playtest.open_stage_unplayed` is a warning since `5ccced74`, so a game being made can ship a story stage that passes in the moment it begins (the ladder drops such a stage only while the code is an error). It was made a warning because dropping the stage as a rider of another repair changed stored games' missions. What it needs: the code as an error for a game being made and a known condition for a stored one (the playtest codes have no such split today; `VerifyOptions.known` carries static codes only). Not done in this wave. |
| #43 a "no fighting" open world ships armed | fixed before, and now for vehicles | `90647ec`, `96b6384` (stream D with K: a peaceful game is not handed a swing, a defeat stage or a boss; the checklist miss stays an error). `e52b8a0e` (#251): in a peaceful open world the player's vehicle hurts nobody and the law sends only cars at a driver (`packages/sim/src/open/vehicles/collide.test.ts`). **Wish, not a fault:** law ranks authored as vehicles in such a game, and speeding as a crime (new vocabulary). |
| #44 floating islands come out as one ground | fixed before | `5887c89` (`spec.open.layout: "islands"`, the channel and bridges in `worldgen/src/open/islands.ts`), `ae144c6` (routes, bot and traffic over bridges), `6e97bd61` and `663f38d9` (islands tight against vessels, no boat over open sky, `open.islands_joined`, `open.sky_boat`), the authoring field and its prompt line (`authoring/open.ts`, `prompts/stages.ts`, `compile/open/world.ts`), and stream B's `e5ab36e4`, `d0338cc4` (open sky drawn between islands). Both leftovers the root-cause entry names (the pipeline sets the field; the renderers draw sky) are done. Owed only: the confirming game of the live round. |
| #45 a build that cannot be proven spends ten minutes | fixed in part, the rest is a wish | `61c434d` (the ladder is checked and mended at the preview compile, with a job note), `483e7bbb` (#216: the note no longer says "whole" for a ladder closed at its first stage; the stage rung hands over what a closed stage needs before any mission is cut). **Not fixed:** failing early, or asking the crafting stage again, when the preview finds no win. It needs a new prompt path and a measured saving first (about a quarter of the spend on the one game measured); it does not change what a player gets, so it is on the after-round list. |
| #250 the faster car handed over free | not attempted in this wave unless a row below says otherwise | The free car is compile's own `give_vehicle` of the fastest vehicle at a race's start line (`compile/open/missions.ts`); without it timed races run in the starting car, so timers and proofs need a look. |

## Worker rows

(filled as the workers hand back)

## What was run

(filled at hand-in)
