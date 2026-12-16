# Stream G, wave 4 (16 Dec 2026)

Each issue was checked on main first (d0205c09, merged into `claude/dazzling-turing-xmvez6-difficulty`), then fixed at its root or recorded as already fixed, with a test on the stored game where it was seen.

| Issue | State | Commit and test |
|---|---|---|
| #125 (major): each fall puts the Stag back to full health while the waves run on | **fixed before**: 39d9e713 (stream C). While the boss's area is still running its waves, `resetBoss` keeps the boss's health and phase. | b16b4731 adds `verify/src/dynamic/human/wave-boss-fall.test.ts`. It replays the stored Straw Sentinel from the study's saved state at the Stag's entrance: the Stag is hurt to half, the player falls and respawns, and the Stag keeps its damage. The test fails with the old reset. |
| #51 (major): a game asked to be tough plays gentle | **fixed now, completing the earlier part.** Before this wave, the human stage already steered each boss against the chosen difficulty's own player and window (`HUMAN_PASS`, newcomer/average/practised). What was still owed: the mid bot's balance kept one window for every difficulty. Its region easing and raising, and its boss steering when the human stage is off, pulled a tough game back to standard and left a relaxed one as harsh. | d4036cb9: `BALANCE_WINDOW` in @gen/spec tuning (additive). Standard is exactly the old `TARGETS`. Tough keeps more of its edge: regions are eased only above 2x the bot's health, raised below 10%, and the boss aims at 45-85% health lost. Relaxed is eased sooner: regions above 1x, boss 20-55%. Test: `verify/src/dynamic/difficulty-window.test.ts`. Proof by numbers: the table below. A republish never makes a published number harder (neverHarder). |
| #167 (major): a one-enemy revision re-balanced the boss upward | **fixed before**: f8849d34 (`revise/never-harder.ts holdPublished`, applied on both revise paths, `run.ts` and `direct.ts`). | 4b1f22ca adds the stored Straw Sentinel case to `pipeline/src/revise/never-harder.test.ts`: "Make the crows a little slower." measured the Stag fresh at health x2.31, damage x1.34, and the published x1.46 and x1.05 hold. |
| #100 (minor): a story with "No fighting" ships as standard | **fixed now.** The difficulty question is always on the sheet since 238bbc8d, but it started on the prompt's reading or on standard. | 291cfece: the sheet starts on the prompt's reading when there is one; otherwise on what the other answers imply (No fighting or a cosy tone: relaxed; a tense tone: tough); otherwise standard. Test: `design/src/onboarding.test.ts`. |
| #86 (minor): shop prices not checked against what the game pays | **not fixed (in part)**. ce849a65 measures shop prices against what the difficulty's player earned and reports `human.shop_named`/`shop_tight` with the price to set. Since 543b6219 the stage edits no spec, and no pipeline step applies the lower price, so the Drowned Archive's Steel Quill still ships at 60. | Needs a pipeline settle that lowers the named price from the finding and re-verifies before shipping. That was not done in this wave. |
| #116 (polish): waves of 3 to 7 enemies | **not fixed (in part)**. ce849a65 judges waves with the profile (`human.waves_thin` / `waves_hard`) and eases too-hard waves. Thin waves are reported, not grown. | Needs wave sizes from a tuning table by genre and difficulty (worldgen/compile). Not started. |

## Does the difficulty chosen before generation change the game?

For each stored regional study game: first the game as it shipped, then the same spec verified again on this build (d4036cb9 and after) at relaxed, standard and tough. Each version is played through once by the same test player: the average profile, on the game's own seed. The last column is what the human stage measured with that difficulty's own player. Script: `pnpm --filter @gen/verify exec tsx scripts/difficulty-proof.ts <bundle.json ...>`. "verify failed" means that version did not pass verification on this build (the reasons differ, and the table shows only that it failed).

| Game | Version | Difficulty | Boss multipliers | Average player: outcome | Falls | Minutes | Health lost (points) | Boss tries | The difficulty's own player (human stage) |
|---|---|---|---|---|---|---|---|---|---|
| kitchen-titans | as shipped | tough | dough_golem hp x2.5 dmg x0.51; grand_souffle hp x1 dmg x1 | softlock | 1 | 1.9 | 90 | no boss met | (stored) |
| kitchen-titans | this build | relaxed | dough_golem hp x1 dmg x1; grand_souffle hp x1 dmg x1 | won | 0 | 3.9 | 110 | dough_golem won at try 1; grand_souffle won at try 1 | verify failed |
| kitchen-titans | this build | standard | dough_golem hp x1 dmg x1; grand_souffle hp x1 dmg x1 | won | 2 | 4.2 | 302 | dough_golem won at try 2; grand_souffle won at try 2 | verify failed |
| kitchen-titans | this build | tough | dough_golem hp x2.5 dmg x0.51; grand_souffle hp x1 dmg x1 | softlock | 1 | 1.9 | 90 | no boss met | practised: dough_golem usual try 2, 100% won, 92.2% lost; grand_souffle usual try 2, 100% won, 53.3% lost; 0 falls in places; ok |
| oasis-keepers | as shipped | relaxed | simoom hp x0.4 dmg x0.61 | won | 0 | 3.4 | 95 | simoom won at try 1 | (stored) |
| oasis-keepers | this build | relaxed | simoom hp x0.4 dmg x0.61 | won | 0 | 3.4 | 95 | simoom won at try 1 | newcomer: simoom usual try 1, 100% won, 14.4% lost; 0 falls in places; unproven |
| oasis-keepers | this build | standard | simoom hp x1 dmg x0.4 | won | 1 | 5.4 | 247 | simoom won at try 1 | average: simoom usual try 1, 100% won, 88% lost; 2 falls in places; unproven |
| oasis-keepers | this build | tough | simoom hp x1 dmg x0.7 | won | 2 | 6 | 337 | simoom won at try 3 | practised: simoom usual try 2, 100% won, 84.4% lost; 3 falls in places; unproven |
| paper-fox | as shipped | standard | the_shredder hp x1 dmg x1 | lost | 1 | 2.4 | 102 | no boss met | (stored) |
| paper-fox | this build | relaxed | the_shredder hp x1 dmg x1 | won | 0 | 5.9 | 13 | the_shredder won at try 1 | newcomer: the_shredder usual try 1, 100% won, 12.8% lost; 1 falls in places; hard |
| paper-fox | this build | standard | the_shredder hp x1 dmg x1 | won | 0 | 7.3 | 242 | the_shredder won at try 1 | average: the_shredder usual try 1, 100% won, 32% lost; 1 falls in places; ok |
| paper-fox | this build | tough | the_shredder hp x1 dmg x1 | won | 0 | 5.2 | 77 | the_shredder won at try 1 | verify failed |
| sunken-library | as shipped | standard | the_great_blot hp x1 dmg x0.77 | won | 10 | 10.8 | 1246 | the_great_blot won at try 1 | (stored) |
| sunken-library | this build | relaxed | the_great_blot hp x1 dmg x1 | won | 2 | 8.8 | 383 | the_great_blot won at try 1 | newcomer: the_great_blot usual try 1, 100% won, 62.4% lost; 1 falls in places; unproven |
| sunken-library | this build | standard | the_great_blot hp x1 dmg x0.77 | won | 4 | 9.5 | 573 | the_great_blot won at try 1 | average: the_great_blot usual try 1, 100% won, 86% lost; 4 falls in places; unproven |
| sunken-library | this build | tough | the_great_blot hp x1 dmg x1 | softlock | 10 | 12.7 | 973 | the_great_blot lost after 2 | verify failed |
| tide-knight | as shipped | relaxed | old_clacker hp x1 dmg x0.77; tangle_eel hp x1 dmg x1 | won | 0 | 11 | 210 | old_clacker won at try 1; tangle_eel won at try 1 | (stored) |
| tide-knight | this build | relaxed | old_clacker hp x1 dmg x0.77; tangle_eel hp x1 dmg x1 | won | 0 | 11 | 210 | old_clacker won at try 1; tangle_eel won at try 1 | newcomer: old_clacker usual try 1, 100% won, 61.1% lost; tangle_eel usual try 1, 100% won, 123% lost; 0 falls in places; ok |
| tide-knight | this build | standard | old_clacker hp x1 dmg x0.4; tangle_eel hp x1 dmg x1 | won | 4 | 14.4 | 716 | old_clacker won at try 1; tangle_eel won at try 5 | average: old_clacker usual try 1, 100% won, 61.4% lost; tangle_eel usual try 2, 100% won, 111.9% lost; 0 falls in places; ok |
| tide-knight | this build | tough | old_clacker hp x1 dmg x1.69; tangle_eel hp x1 dmg x1.39 | lost | 7 | 8.6 | 838 | old_clacker lost after 7 | practised: old_clacker usual try 2, 100% won, 108.8% lost; tangle_eel usual try 2, 100% won, 140.7% lost; 1 falls in places; ok |
| clockwork-mouse | as shipped | tough | brass_owl hp x1 dmg x0.2 | won | 4 | 9.3 | 308 | brass_owl won at try 2 | (stored) |
| clockwork-mouse | this build | relaxed | brass_owl hp x1 dmg x0.53 | won | 0 | 6.2 | 87 | brass_owl won at try 1 | newcomer: brass_owl usual try 1, 100% won, 32% lost; 0 falls in places; ok |
| clockwork-mouse | this build | standard | brass_owl hp x1 dmg x0.4 | won | 1 | 7 | 199 | brass_owl won at try 1 | average: brass_owl usual try 2, 67% won, 136.7% lost; 1 falls in places; ok |
| clockwork-mouse | this build | tough | brass_owl hp x1 dmg x0.43 | lost | 9 | 11.5 | 613 | brass_owl lost after 7 | practised: brass_owl usual try 2, 67% won, 71.3% lost; 1 falls in places; ok |
| drowned-archive | as shipped | standard | ink_warden hp x1 dmg x1 | won | 4 | 8.5 | 554 | ink_warden won at try 2 | (stored) |
| drowned-archive | this build | relaxed | ink_warden hp x1 dmg x0.77 | won | 1 | 6.4 | 256 | ink_warden won at try 1 | newcomer: ink_warden usual try 1, 100% won, 119.2% lost; 1 falls in places; unproven |
| drowned-archive | this build | standard | ink_warden hp x1 dmg x0.54 | won | 0 | 6.6 | 205 | ink_warden won at try 1 | average: ink_warden usual try 1, 100% won, 66% lost; 0 falls in places; ok |
| drowned-archive | this build | tough | ink_warden hp x1 dmg x1.3 | lost | 8 | 13.3 | 948 | ink_warden lost after 7 | practised: ink_warden usual try 3, 100% won, 98.9% lost; 3 falls in places; unproven |
| pumpkin-watch | as shipped | standard | harvest_moon_stag hp x1 dmg x1 | won | 0 | 3.1 | 17 | harvest_moon_stag won at try 1 | (stored) |
| pumpkin-watch | this build | relaxed | harvest_moon_stag hp x1 dmg x1 | won | 0 | 3.2 | 18 | harvest_moon_stag won at try 1 | newcomer: harvest_moon_stag usual try 1, 100% won, 18.4% lost; 0 falls in places; ok |
| pumpkin-watch | this build | standard | harvest_moon_stag hp x1.88 dmg x0.79 | won | 0 | 3.3 | 43 | harvest_moon_stag won at try 1 | average: harvest_moon_stag usual try 1, 100% won, 64% lost; 0 falls in places; ok |
| pumpkin-watch | this build | tough | harvest_moon_stag hp x2.07 dmg x1.52 | won | 3 | 5 | 327 | harvest_moon_stag won at try 4 | practised: harvest_moon_stag usual try 3, 67% won, 66.1% lost; 0 falls in places; ok |

What the numbers show: the same average player meets a harder game at tough and an easier one at relaxed.
- In 5 of the 8 games, the falls rise from relaxed through standard to tough: oasis-keepers 0 / 1 / 2, sunken-library 2 / 4 / 10, tide-knight 0 / 4 / 7, clockwork-mouse 0 / 1 / 9, pumpkin-watch 0 / 0 / 3. kitchen-titans goes 0 / 2 / 1, but its tough version stuck the average player in a softlock before the first boss.
- At tough the boss's damage multiplier is the highest of the three in four games (tide-knight x1.69 against x0.4 at standard; drowned-archive x1.3 against x0.54; pumpkin-watch x1.52 against x0.79; oasis-keepers x0.7 against x0.4).
- The average player loses the tough versions of tide-knight, clockwork-mouse and drowned-archive, as a game made for practised players should allow.
- Two games do not follow the order:
  - drowned-archive: relaxed 1 fall, standard 0. The relaxed boss is eased less (x0.77) than standard's (x0.54), because the newcomer's window and the average player's window land in different places.
  - paper-fox: no falls at any difficulty, and less health lost at tough than at standard. The bot takes another route there; the one-life replay decides that game.
- Four versions did not pass verification on this build (kitchen-titans relaxed and standard, paper-fox tough, sunken-library tough). Their causes were not traced in this wave.

## The four versions that did not pass verify (follow-up)

Traced on the integration head 010e251a. "Settled" means a game made at that difficulty would get through the pipeline's own steering and ladder.

| Version | What fails, and why | Would a game made at that difficulty be settled? |
|---|---|---|
| kitchen-titans, relaxed and standard | `playtest.unreachable` and `inject.quest_stage`: in the Pantry Pit the mid bot finds no jump route to the chest with the Whisk Boots (`max climb 3.6, max gap 5.7`). The stored world was built for the tough game. The world does not depend on the difficulty, but the bot's route there does, and why it differs was not traced. The other failures are brief misses (`checklist.fail`), which never block. | **Yes; an effect of re-targeting a finished game by hand.** The ladder's first navigation rung (`seedFix(1)`, world seed +1) passes the relaxed version: pass true, human verdict ok, only the excused `inject.quest_stage` left. |
| paper-fox, tough | `inject.quest_stage` (time) only. The main run fell once (one life) and the balance re-check won the whole game, so the pipeline's verdict passes it. | **Yes, it ships, but without a human measurement.** The human stage reads only the main run as won, so it skips the game; at tough the practised player is not measured. Making the stage read the re-check as the verdict does brings up `human.boss_unmet` (the main run never met the Shredder) and fails the verdict. I took that change back out rather than change a passing tough game the day before the tough round. Owed: a one-life game whose main run fell should have its run measured (the #222 replay) before the boss is judged. |
| sunken-library, tough | Before: `playtest.softlock` ("no progress for 90s") with 16 falls in the Great Blot's fight. That is a loss at the boss, but it was reported as a stuck way, so the human stage never ran and the ladder would have tried new world seeds. **Fixed now** (88adbbc2): a run stuck while defeating a boss it fought and did not beat is `playtest.lost` at that boss (`endedAtBoss`), which balance and the human stage take, and which the ladder answers at the fight. Test: `verify/src/dynamic/human/tough-stored.test.ts`. | **Not yet.** With the fix the human stage measures the Blot: the practised player wins at the second try, steered to damage x1.3. But the practised player's whole run sticks at the Blot Cellar's sealed room (`blocked by flag blot_cellar_seal_2, key black_key`, after 5 falls there), and the mid bot loses at x1.3. So it ends as `balance.failed`. The ladder's boss rung changes nothing (the Blot is at toughness 1 with its attacks a tier softer), so it would go on to the model repair and the cutting rungs. The sealed room after falls in the cellar is the open fault and needs tracing in the sim or bot. |

For tomorrow's tough boss rush: a tough boss the mid bot keeps dying to is now a loss at that boss, and the practised player's fights and whole run decide, so the ladder no longer tries new world seeds for it. The sunken-library case shows the other risk: the practised player's whole run must not stick anywhere else, or the job fails as `balance.failed`.

## Wave 4, second follow-up: the sealed room at the Blot, and #199

| Item | Cause | Fix and test |
|---|---|---|
| sunken-library at tough: the practised player's whole run sticks beside the Great Blot ("blocked by flag blot_cellar_seal_2, key black_key") | **The bot's plan; not the sim, not the world.** At the stuck point every gate is open: the seal flag is set, the black key is held and the key door is open, so the note is a stale report from an earlier failed plan. The Blot waits at home in its second phase, with a pillar (x 21-22, rows 46-47) on the straight line between it and the bot. The bot is inside its fight distance (gap under 3.2), so the fight's own steering walks straight at the Blot, into the pillar, for 90 s. | c30eee85, e225f925 and cf2f66ba: in a boss fight whose straight line to the boss is walled (top view, regional), the bot walks its planned path instead (`CombatOut.detour`). A wider goal radius for the boss task was tried and taken back out (cf2f66ba): it moved two Tick Tock Climb tough tests and was not needed. The detour moves the three recorded top_lanternfox bot runs, whose outcomes stay won, lost and won; they are re-recorded in `human/legacy.test.ts`. Test: `verify/src/dynamic/human/tough-stored.test.ts`, where the practised player finishes the stored game at tough. Restricted to boss fights because the first version, which also detoured ordinary fights, broke paper-fox's one-life replay in the Ink Study (replay gate, below). |
| #199: in a wave defence lost when the guarded thing falls, the bot chases foes across the sealed room | The bot fought with `engageR 60` across the sealed wave room and left the target. | c30eee85: when the defend stage's target falling loses the game (a rule on `object_destroyed` that loses, as `compile/guard.ts` writes it), the bot fights only within `GUARD_REACH` (5 tiles) of the target. A defend whose target only restarts the stage plays as before. Test: `pipeline/src/compile/guard-bot.test.ts`, Straw Sentinel with its guard rule on seed 884243080: lost without the change (checked), won with it. |

### Replay gate, before and after (scripts/replay-gate.sh)

Before: the integration head b0e5926d (583d4025 merged). After: e225f925, then the final cf2f66ba. Both cover the 48 stored game results (smoke results and the study bundles, regional ones included).

| Run | Pass | Fail | Compared with before |
|---|---|---|---|
| before (b0e5926d) | 20 | 28 | |
| after, first version (c30eee85: detour in every top-view fight) | 19 | 29 | 1 broken: `paper-fox.json seed 1392889390`, `human.run_lost` (the one-life replay is lost in the Ink Study) |
| after (e225f925: detour in boss fights only) | 20 | 28 | 48 unchanged, 0 fixed, 0 broken |
| after, final (cf2f66ba: goal radius back to 1.2) | 20 | 28 | 48 unchanged, 0 fixed, 0 broken |

The wave and defend fixtures (`verify/src/dynamic/waves.test.ts`: the dark nine-wave arena and the defend stage on a pylon; `human/waves.test.ts`) pass after: 8 of 8.

Tests on cf2f66ba: `pnpm vitest run packages/verify packages/pipeline`: 344 files, 2,628 passed, 0 failed.

Not done: item 3 (measure a fallen one-life main run before the boss is judged, paper-fox at tough).
