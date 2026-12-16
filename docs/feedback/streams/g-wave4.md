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
