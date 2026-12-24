# Replay gate

Does a change to the simulation, the generator, the checks or the bots break a game that passed before?

`packages/pipeline/smoke-results` (and its `flesh-*` folders) hold the specs of games real models wrote in earlier rounds, failed builds included. `scripts/replay-gate.sh` verifies every one of them again with the code of the checkout it runs in, without a model call, and writes one line per game and seed: the file, the seed, `PASS` or `FAIL`, and the ids of the blocking issues.

```bash
scripts/replay-gate.sh run /path/outside/the/repo/after.tsv                    # about 15 minutes, runs under scripts/heavy.sh
scripts/replay-gate.sh compare docs/feedback/replay/main-before.tsv /path/outside/the/repo/after.tsv
```

`compare` exits 1 when a game that passed before now fails, or a game is missing. It also lists games that were fixed and failing games whose reasons changed.

## The baseline

`main-before.tsv` is `main` at `b9869a3`, the commit the feedback round started from (2026-12-14): of the 28 stored results **20 pass and 8 fail**, and the seven games the study's round A shipped from the live site (`docs/study/2026-12-14/bundles/`) all pass. The eight that already failed there:

| Game | Why it fails on main |
|---|---|
| fox courier (seed 1234) | Boss cannot be beaten by the bot even after balance cut its damage to 0.27; the run times out |
| lighthouse keeper's cat (seed 1234) | A lantern stage makes no progress; a flag door does not open |
| open-world crime city, `make_gta` (four stored runs), frontier bounty hunter | `open.ammo_split`: an ammo item no gun loads (a check added after those games were written) |
| neon courier (seed 24991) | One mission stuck, the finale out of time |
| frontier bounty hunter (seed 9153) | A mission out of time as well |

These are stored results of builds that the pipeline at the time either failed or would repair further; the gate does not ask that they pass. It asks that the 20 that pass keep passing.

The seven study games are different: they pass today although the study showed six of them can be finished without their main content (stages that pass the moment they begin, a talk that advances two stages, a finale that does not win). For them a `BROKEN` line is the expected result of the fixes: the check that now sees the fault. Each is listed under "Accepted changes" with the stage and the repair ladder's answer.

## Rules of use

- A stream that changes `packages/sim`, `packages/worldgen`, `packages/verify` or the balance pass runs the gate before it names a milestone and puts the `compare` output in its stream doc.
- A `BROKEN` line is allowed only when the game was wrong and the old code could not see it (for example, a mission that used to pass on history and is now really played). Each such line is listed below with the reason.
- The lead runs the gate on the integration branch before every push to `main`.
- When the study adds its own stored games (`docs/study/`), pass their folder as an extra argument to `run`; a new game shows as `NEW`.

## Accepted changes

On the tree that goes to `main` as Milestone 1, 11 lines are `BROKEN` and 3 `CHANGED` against the baseline. Each is a stored game that was wrong in a way the old code could not see; none is a playtest that used to pass and now fails for a reason of the new code. The counts and the run are in "Runs" below.

| Line | Codes on this tree | Why the game was wrong | What happens to it |
|---|---|---|---|
| Eight stored open worlds from earlier rounds: frozen island 24991 #1 and #2 and 9153 #1, neon city courier 9153 #1, `make_gta` 9153 #2, `make_minecraft` 9153 #2 and #3, rainy harbour 9153 #1 | `open.finale_open`; three of them also `open.key_opens_nothing` | The finale rules of this round: the last fight can be had before the story reaches it, or a key the story hands out opens nothing | Stored results of old builds; none is published. Rebuilt, the ladder's deterministic repair mends each (the table in `streams/k-openworld.md`: all end proved with every district kept) |
| Frozen island 24991 #1, in addition | `playtest.open_mission_timeout` on one story mission | Under the stage rule (a reach stage needs the act after the stage begins) the bot's stored route for that mission no longer fits its time | Fixed on the open-world stream's second tree, which is not in this milestone |
| `ringside-couriers` and `sky-shepherd`, study games published on the live site | `open.win_not_finale` with `open.finale_open`, and with `playtest.open_finale_no_win` | Found by playing in round A: one is won by a flag that the finale's end does not set, the other by a boss while its finale ends on a survive stage | Republished after the deploy through the named republish; the check's own repair mends the win and the finale's door |
| `hotel-heron`, a study game published on the live site | `choice.decides_nothing` | Found by playing in round A (issue #36): its deciding choice decides nothing | The republish path does not run the compile repair that mends it; it needs a revision by its creator. New games with this fault are repaired at compile and blocked by verify |
| `make_gta` 24991 #1, neon city courier 24991 #1 (failing on `main` already) | gain `open.finale_open` or `open.key_opens_nothing` | The same rules | As the eight above |
| Frontier valley 9153 #1 (failing on `main` already) | loses `playtest.open_mission_timeout`, keeps `open.ammo_split` | An improvement | |

Two more that are not accepted changes but are worth their line here:

- Fox courier, seed 1234, is `FIXED`: its boss can be beaten after the regional fixes.
- `drowned-archive` passes with a note. Its replay prints `inject.quest_stage` on the stage of its last boss and excuses it, because the first whole run is lost at that boss and the human stage then tunes the fight (health 0.4, damage 0.7 of what was written) until the model of an average player wins. The creator is told so in one sentence. Whether a fight eased that far is still a fight is a calibration question for Milestone 2.

## Milestone 2: conditions the newer open-world checks find

The open-world stream added static checks in Milestone 2 (`open.ending_unreachable`: an ending whose choice is never offered; `open.companion_early`: a companion who joins before the story meets them; `open.faction_shared_member`: an enemy kind two factions list; `open.key_early`: a story key that can be had before its mission; `city.job_unnamed`: a job stage that names no job) and made `open.finale_open` prove the finale's seal with the progress search. A game being made is repaired for each (a compile settle per code) or fails honestly. A stored game is verified raw by this gate, so every stored open world that has one of these conditions now reads `FAIL` here, on the static finding alone:

| Line | Was (live tree) | Static codes added | Play result |
|---|---|---|---|
| fantasy kingdom 9153 #1 | pass | `open.key_early` | unchanged |
| `make_gta` 9153 #1 | pass | `open.ending_unreachable`, `open.faction_shared_member` | unchanged |
| `make_minecraft` 1234 #1, 9153 #1 | pass | `open.ending_unreachable` | unchanged |
| `make_minecraft` 9153 #4 | pass | `open.finale_open` | unchanged |
| `cannery-row` (round A bundle, seed 735423814) | pass | five of the codes above | unchanged |
| Eleven lines that failed already | fail | one to four of the codes above | unchanged, one mission timeout gone |

Of the six round B bundles, the three regional games pass (`clockwork-mouse`, `drowned-archive`, `pumpkin-watch`) and the three open worlds fail on these static codes only (`cannery-row`, `ice-shelf`, `ringside-couriers`).

What this means for a published game: nothing changes for its players, because a published game is never verified again unless it is republished or edited. When it is, `reverify` (`packages/pipeline/src/rebalance.ts`) first applies the model-free repair of each condition; if the repaired game fails its playtest, the stored game is played as it is with the conditions listed as known (`VerifyOptions.known`), and the republish list names it "passes with known conditions". A stored game is never refused for a condition it already had. These lines are therefore accepted as `BROKEN` under the rule above (the game was wrong and the old code could not see it), and the lead checks every published game through `reverify` before the site goes out (`docs/feedback/MILESTONE-2.md`, release rule 3).

How to read a later run of this milestone: compare it with `m2-after-openworld.tsv`, not only with the baseline. A line that differs from that file was changed by a tip merged after the open-world tip.

## Milestone 2: the regional tip

The run on `03835a71` (the regional and telemetry tips merged; result kept as `m2-after-regional.tsv`) differs from `m2-after-openworld.tsv` in three lines:

| Line | Change | Cause | What happens to it |
|---|---|---|---|
| boss rush of the four seasons, seed 1234 | pass to fail, with no blocking code in the gate's run | The regional tip's rule that only a whole playthrough proves a game (`b1b7090e`, `verdict` in `packages/pipeline/src/stages/fixes.ts`). The three playtests are the same as on every tree since Milestone 1: the mid bot gives up at Solarch in the first run and at Harrow in the third, and the only win is the balance re-check, which starts at the first boss (`from: "boss"`). Before the rule that re-check counted as the win; now nothing proves the game | Accepted: a stored result of an old build, not published, that was never played through. A new game in this state goes to the repair ladder instead of shipping |
| lighthouse keeper's cat, seed 1234 (failing on `main` already) | gains `inject.gate_leaks` | The regional tip's check for a door that lets the player through without what it asks for | Accepted: one more true finding on a game that already failed |
| `ringside-couriers`, seed 1542599689 (the published Rain Ring Courier) | gains `playtest.open_mission_timeout` on the story mission "Break the Valve Locks" | Bisected by the lead to the regional tip: won at 267.3 s on the tree before it, 313.8 s against a cap of 300 s after it (115.8 s on the live tree). Both decision logs are the same to the tenth of a second until the escape from four wanted stars; a shift of 0.2 s moves the level's next drop by 23 s and the dusk step then takes the bot away from a pickup eight seconds off. A proof with no margin, not a dead end: a player has no timer here | **Open.** The cause of the shift, and of an escape that takes 174 to 197 s where the whole mission took 116 s on the live tree, is with the regional, open-world and mechanics streams; the site is not deployed before it is answered |

The same boss rush file also showed that a line of this gate can depend on how busy the machine is. In the gate's run (beside the whole suite) the game failed with no blocking code; replayed alone a minute later on the same tree it carried `inject.quest_stage` on its second stage, with the test player's numbers for its first two bosses in the balance. The verdict was "fail" both times, for the rule above, but the codes differed. Until the cause is named (the human stage's wall clock is the suspect), a line whose only change is an `inject.` or `human.` code on a game with boss fights is replayed alone before it is judged.

## Known unstable line

`make_gta.json seed 9153 #1` (the stored result in `flesh-b`) can land on either side of a latent bot fault: in the finale the bot hunts the tower guards and reports "no walkable path" while one enemy that is not part of the objective keeps the room it stands in sealed. It passes on `main` and on the integration branch and failed once on a stream's branch; stream C showed the same softlock at the round's opening commit when the finale is played on its own. Until stream K's fix (a scene test and the hunt goal clearing such a room) is merged, a `BROKEN` on this one line is re-run before it is judged.

Stream K's fix is in Milestone 1 (the guide's step for a door held shut by other enemies, `d37d7016`, narrowed by `c77ebdaf`): the line has passed in every run since `a79490b2`, the last four included.

## Runs

| When (UTC) | Code | Result |
|---|---|---|
| 2026-12-14 07:35 | `main` `b9869a3` | 20 pass, 8 fail (the baseline) |
| 2026-12-14 07:55 | integration `bc424e18` (controls and revise merged) | 28 unchanged, 0 broken |
| 2026-12-14 07:57 | `main` `b9869a3`, the seven study games | 7 pass (added to the baseline) |
| 2026-12-14 09:39 | integration `a79490b2` (every stream's first freeze hand-in) | 18 unchanged, 1 fixed, 13 broken, 4 failing games with changed reasons; each line has an owner in "The run on `a79490b2`" below |
| 2026-12-14 10:38 | stack `992a46d6` (the pushed head `8857f0b1` plus the study and telemetry merges) | 17 unchanged, 1 fixed, 14 broken, 3 changed. New against the 09:39 run: `drowned-archive` and `pumpkin-watch` broken (see "Two games whose fights were never played on `main`" below); a stealth stage of a stored neon city failed (the mechanics stream's two edits in the open-world bot, dropped in the next run); `clockwork-mouse` and the "Burn Notice" mission pass again |
| 2026-12-14 11:01 | stack `ade70df0` (plus the mechanics, open-world and regional follow-up tips) | 18 unchanged, 1 fixed, 13 broken, 3 changed. `pumpkin-watch` and the boss rush pass again, the neon city's stealth stage too; one stored fantasy kingdom is newly stuck at its finale (an arena boss held for waves that an open world never starts: the regional stream found it itself and fixed it in `cd8ca2c1`). **This run is void for boss fights**: the tree had the merge fault of code review 5, g1 (no boss harms by touch until its first attack ends); the run on the final tree replaces it |
| 2026-12-14 11:40 | stack `0a140cb0` (every Milestone 1 merge; the merge fault of g1 fixed) | 19 unchanged, 1 fixed, 12 broken, 3 changed. `clockwork-mouse` broken at a boss phase the checker injects: the regional stream's commit of 11:16, which played a boss's later-phase intro when a phase is injected, asked for by the lead on a reader's point. Proved by taking the one file back in a spare worktree; taken out again in `9d07a608` |
| 2026-12-14 12:05 | stack `8958b490` (the injected intro taken out) | 20 unchanged, 1 fixed, 11 broken, 3 changed. `clockwork-mouse` passes again |
| 2026-12-14 12:18 | stack `065061ef`, **the code of Milestone 1** (plus the guide's narrowed shut-door step and the win repair that leaves a legal boss win alone) | 20 unchanged, 1 fixed, 11 broken, 3 changed: the same lines as at 12:05, each under "Accepted changes" above. 17 of the 35 stored results pass as stored, 18 fail (8 of them failed on `main` already) |
| 2026-12-14 21:10 | integration `60933249` (Milestone 1 plus the gallery and art tips and **the open-world tip of Milestone 2**; the six round B bundles added to the run) | 11 unchanged, 1 fixed, 17 broken, 6 changed against the baseline; against the tree that is live (`m1-live.tsv`, the 12:18 run's result) **no play result is worse**: no `playtest.`, `inject.`, `balance.` or `human.` code is new on any line, and one mission timeout is gone (frozen island 24991 #1). Six lines go from pass to fail on static findings only, see "Milestone 2: conditions the newer open-world checks find" below. The result is kept as `m2-after-openworld.tsv`, so the lines the later tips change can be told from these |
| 2026-12-14 22:37 | integration `03835a71` (plus the gallery, evals and visuals follow-ups, **the regional tip and the telemetry tip**) | Against `m2-after-openworld.tsv`: 38 unchanged, 1 broken (the boss rush), 2 changed (the lighthouse game, the published Rain Ring Courier); see "Milestone 2: the regional tip". The run on `ebd506c1` at 21:57 (gallery, evals, visuals) was identical to `m2-after-openworld.tsv` line for line. Kept as `m2-after-regional.tsv` |

## The run on `a79490b2`

The first run with every stream's freeze hand-in merged (seven minutes). Each line that is not "unchanged" has an owner. Where two merges could have caused a line, the file was verified again at each merge commit (`scripts/replay.ts <file>` in a checkout of that commit), so the owner below is measured, not guessed.

| Line | Result | Cause, and how it was found | Owner |
|---|---|---|---|
| fox courier, seed 1234 | FIXED (was a timeout and a failed balance) | The boss can now be beaten after the regional fixes | L |
| eight stored open worlds (`open.finale_open`, `open.key_opens_nothing`), `ringside-couriers` (`open.win_not_finale`, `open.finale_open`), `sky-shepherd` (`open.win_not_finale`, `playtest.open_finale_no_win`); two already failing games gain the same codes | BROKEN or CHANGED | The finale rules: on these stored specs the last fight can be had before the story reaches it, a key opens nothing, or finishing the finale does not win. The old code could not see it. The ladder's answer for each is in K's table (all end proved with every district kept) | K |
| `hotel-heron`, seed 110167165 | BROKEN, `choice.decides_nothing` | The new error for a deciding choice that decides nothing (issue #36): the fault the study found by playing | L |
| boss rush of the four seasons, seed 1234 | BROKEN, `inject.quest_stage` on "Defeat Verdance, Spring" | Passes at `dba94bf9`, at C's merge and at K's; fails from `6703e79c`, the merge of the regional stream. Either the quest-skip fix now sees a stage that was never really proved, or the stage check regressed: L answers which, with the ladder's result | L |
| `clockwork-mouse` (Tick Tock Climb), seed 1257617179 | BROKEN, `inject.boss_phase` on both phases, `inject.quest_stage` | Passes at `dba94bf9`; fails from `3bef31e5`, the merge of the mechanics stream: the boss cannot be beaten within 120 s even with the player invulnerable. A regression of the on-foot changes; it must pass again before the push to `main` | C |
| `flesh-f/make_gta`, seed 1234 | CHANGED: gains `playtest.open_mission_stuck` on the story mission "Burn Notice" | Every mission is won at `dba94bf9`; from `3bef31e5`, the merge of the mechanics stream, the bot cannot take the mission from its giver (no progress for 60 s at the giver's place). A regression; it must pass again before the push to `main` | C |

The rule the bisect followed is worth keeping: a line that breaks on the merged tree is first given to the stream whose merge commit it starts at, never to the stream whose area it "looks like".

## Two games whose fights were never played on `main`

`drowned-archive` (seed 549841249) and `pumpkin-watch` (seed 1019838583) are study games that the live site made and published on `main`'s code. Both pass on `main`; the bot "wins" them in 76 s and 35 s. They do so because a conversation passed their fight stages (the quest-skip fault, issue #35): the bosses were never fought, so they were never balanced either.

How the breaking commit was found, since the first bisect pointed at the wrong stream. Both games pass at every commit up to `5d678368` and fail from `1045de8d`, the merge in which the mechanics stream switched its on-foot changes off. That merge did not break them. With the two bundles copied outside the tree and the switch-off applied by patch at older commits (`git diff 69348454^ 69348454` and `45b1f353^ 45b1f353` over `packages/`), both pass on `main`, before the mechanics merge, after it and after the open-world merge, and both fail at `6703e79c`, the first merge of the regional stream, which made a conversation unable to pass a fight. The mechanics stream's calm boss body (no harm from a boss's touch during its intro and its phase changes) had made the now-real fights winnable for the bot; switching it off showed what the regional fix had exposed. On `992a46d6`, `FEEL.bossCalm` on alone gives `drowned-archive` three wins (287 s, 75 s, 344 s); aim assist on alone does not.

The lesson for the next bisect: when a line breaks at a commit that only switches something off, apply the switch-off at older commits too before naming an owner.

## Two lines that changed with the race checks (`2a446ac8`, against `m2b-62ce821a.tsv`)

| Line | Result | Cause | Owner |
|---|---|---|---|
| `redline-canyon`, seed 554479978 | BROKEN, `open.race_not_raced` | The new static error of issue #248, which is meant to fail on this game: its finale's stage line and description tell the player to race and no stage of it is a race (compile had turned the race into "reach the canyon"). No playtest is lost. The republish check rewrites the two lines (`raceWordsFix`, a stored-game settle) and passes | K |
| `flesh-c/a_frontier_valley_where_you_are_a_bounty_hunter`, seed 9153 (already failing) | CHANGED: gains `playtest.open_race_short` | A true case, not a misreading: the activity "Red Mesa Race" runs 19 tiles from the Race Post to Bone Arch in one district, and the bot passes its five checkpoints in about three seconds on a horse. A game being made gets the ladder's rung for it (`settleShortRaces`: the stage becomes a drive; `stages/short-race.test.ts` plays this game's mission to its end after it) | K |

## Wave 4, stream K (`c2cc2715`, against `m3-bf088dee.tsv`): 44 unchanged, 1 broken, 3 changed

| Line | Result | Cause | Owner |
|---|---|---|---|
| `dry-gulch`, seed 135083790 | BROKEN, `open.district_waves` | The new static error of issue #212: the district Railhead Yards has region waves, so walking into any building there starts waves of its enemies. No playtest is lost. The gate repairs nothing; with the stored settle applied (`wavesFix`, what a republish does) the game verifies PASS on its seed | K |
| `flesh-c` neon courier city seed 9153, `ringside-couriers` seeds 1542599689 and 1321390350 (all already failing) | CHANGED: gain `open.district_waves` | The same condition in three games that already fail on older static codes | K |

`open.tool_tier_skipped` (#196) and `open.vehicle_given_before_sale` (#250) are warnings and change no line.

## Wave 5, stream E (`05efcfb2`, against `m4-b5c5338c.tsv`): 48 unchanged, 0 broken, 4 new

The change: a replayed stage that ends with a boss down gets the boss checks' time on top of the flat 150 s (`stageCap` in `packages/verify/src/dynamic/inject.ts`, issue #271). It can only let a replay finish that ran out of time before, and no stored line changed. The four new lines are round D's bundles (`flooded-mine`, `hive-wardens`, `hotel-heron`, `last-ferry`), all PASS; the result is kept as `w5-05efcfb2.tsv`. The run was made at `22095d9f`; the two later commits touch only the edit path, which the gate does not run.

## Wave 5b, stream K (`35fe6855`, against `m4-b5c5338c.tsv`): 48 unchanged, 0 broken, 4 new

The four new lines are the round D bundles, which the baseline does not hold. Three pass as they do without this wave's changes. The fourth is meant to fail:

| Line | Result | Cause | Owner |
|---|---|---|---|
| `last-ferry`, seed 745874125 | FAIL, `open.source_runs_dry` (it passes on the tree before this wave) | The new static error (`packages/verify/src/open/rundry.ts`): the first story stage needs Scrap, which only two breakable boxes give while every lasting source needs Scrap first; the test player wins, a person who crafts in another order is stuck (issues #279 to #281). No playtest is lost: every mission is still won on the game as stored. The gate repairs nothing; the stored settle (the Scrap Heap mined by hand) then meets a route fault in a later mission, so a republish keeps the game as stored (`docs/feedback/streams/k-wave5b.md`, "Republish") | K |

## Wave 5c, stream K (the bot's road router reads cut and standing walls; against `m4-b5c5338c.tsv`): 48 unchanged, 0 broken, 4 new

The same four new lines as wave 5b, with the same results: three round D bundles pass, `last-ferry` fails on `open.source_runs_dry` (the game as stored). No stored game's line moved with the router change.

## Wave 5c (#288): one changed line

Stream L's run on `439cf80d` against `m5-be9f3819.tsv`: 51 unchanged, 1 changed, nothing broken. `hotel-heron.json seed 110167165` (round A's hotel) already failed with `choice.decides_nothing` and now also reports `accusation.bypass` ("3 names of the accusation pass the step"): the new check on an accusation's flag states the same fault. The run's result is not kept as a baseline.

## Round F, stream Promises (`61d9e82`, against the same gate run on its base `118e7e9`): 54 unchanged, 1 broken

Both runs were made on one machine; the after run is `f-promises-61d9e82.tsv` (24 pass, 31 fail; the base run gave 25 and 30).

| Line | Result | Cause | Owner |
|---|---|---|---|
| `museum-night`, seed 1025527966 | BROKEN, `choice.option_no_end` | The new static error of issue #306, and a true case: "Keep The Lantern Girl for my family" ends nothing, the last stage waits on the other option's flag and the question is asked again for ever. No playtest is lost (the bots pick the option that wins, as before). The gate repairs nothing; a rebuild of the stored game is mended by `compile/fates.ts`, and a republish check mends the stored spec without a model (`fateFix` in `stages/repair.ts`), which the gate does not run. | Promises |

`ronin-bridge` keeps its line: the choice nobody is shown (#315) is now a failed `has_choice` checklist line, which is not blocking. `text.wrong_direction`, the carrier kind of `text.promise_unkept`, `finale.early` and the wider `text.count_mismatch` are warnings and change no line. The side-quest tracker text of #319 changed no line: no regional bot reads a side quest's line.

## Round F, proving (#292, #312; against `m5-be9f3819.tsv`): 52 unchanged, 0 fixed, 0 broken, 3 new

The change: the side-view bot steers off a bounce pad, and its route map counts a door as open as soon as its gate is met. Both can move how the bot plays a stored regional game; no stored verdict moved. The three new lines are this round's bundles (`museum-night`, `pharaoh-tiles`, `ronin-bridge`), all PASS.

Against `main-before.tsv` the same run lists 17 broken, 1 fixed and 7 changed lines. None is this change's: each has the same verdict and codes in `m5-be9f3819.tsv`, made before it, and is explained in the sections above. The result is not kept as a baseline.

## Round F, proving, worker E (#301 and the pay check of #86; against `m5-be9f3819.tsv`): 52 unchanged, 0 broken, 3 new

The change: only the enemies that dealt a place's falls are eased, enemies that do not come back pay their drops once, and shop prices follow what the world and the bots pay. No verdict and no list of codes of a stored game moved. Against `main-before.tsv` the run shows 17 `BROKEN`, 1 `FIXED` and 7 `CHANGED` lines plus the later rounds' bundles; none is this change's: the 52 lines that `m5-be9f3819.tsv` holds are identical, so every one was there before it. A run of the same base with only the bot's route changes also gives the same 55 lines.

The new lines are round F's bundles:

| Line | Result | Cause | Owner |
|---|---|---|---|
| `ronin-bridge`, seed 1356509552 | PASS | New bundle. Its shop is repaired on the way: bracer 15 to 2, Iron Armour 30 to 13, rice ball 5 to 2 (the world pays at most 22 coins, 13 expected; the bots hold 2 to 5 before the boss) | E |
| `pharaoh-tiles`, seed 637136993 | PASS | New bundle. Its falls are on spikes, so `jackal_statue.damage` stays as written | E |
| `museum-night`, seed 1025527966 | PASS, `inject.quest_stage` | New bundle. The same code stands on the tree before this change; its falls are on spikes, so `night_guard.damage` stays as written | E |

One more stored game gets another price from verification: `drowned-archive` of 2026-12-14 (Steel Quill 60 to 4).

## Round F, proving, worker G (#99 and the two-plate push; against worker E's run): 54 unchanged, 0 broken, 1 changed

The change: the top-view bot does not cut the corner of a spike beside a free lane, plans again when a hazard has put it back, and pushes the block its plan names. Against `m5-be9f3819.tsv`: 52 unchanged, 0 broken, 3 new, as in the two runs above.

| Line | Before | After | Cause |
|---|---|---|---|
| `museum-night`, seed 1025527966 | PASS, `inject.quest_stage` | PASS | Stage 3, played from where it begins, ran out of time on the spikes of the Grand Galleries. The bot now walks the free lane |

The low, mid and high bots also played the 15 stored regional top-view games (the study's bundles and the top level of `smoke-results`) with the old and the new code, 45 runs: 37 won with both, no outcome changed, falls on spikes from 17 to 0. The 17 were `museum-night` (4, 5 and 5) and `pharaoh-tiles` (1 each). The other games play the same.

## Round F, the World stream: no changed line

Run on `4c61a8c` (the picker, one copy of a key item, open secrets, people in sight, the guard's view and the two guide rules merged) against the same run on the stream's base `118e7e9`: 55 lines, 25 pass and 30 fail both times, 55 unchanged, nothing broken (`f-world-4c61a8c.tsv`). Every rule that moves a world sits behind generator version 3 and every rule that moves play behind simulation version 4, and no stored game holds either. The art and the page work merged after the run touch no code the gate reads; the size table of the people check (`DECOR_SIZE`) was brought up to the new pictures after it and is read at generator version 3 only.

## Round F, proving, stream F (side-view bot, hub rooms, `SIM_BOSS_ROOM`; against stream D's run on `a3a1412`): 55 unchanged, 0 fixed, 0 broken

The change: the side-view bot counts ground before a platform, stays with the foes that shut a room, finishes long climbs and slides, and opens the way to a foe it hunts; hubs from generator version 3 have doors in their sealed rooms; from simulation version 4 a side-view boss with a room wakes when the player enters it. The versions do not touch a stored game. The bot changes can move how it plays one, and no stored verdict or code moved. The result is not kept as a baseline.

## Round F, proving, second batch (`f-proving2-85d7577.tsv`; against the stream's own run on `e6fff53`): 62 lines, 38 unchanged, 16 changed, 1 broken, 7 new

The change: issues #334, #335, #54, #346, #329, #330, #332, #341, #39, #138, #40, #72, #48 and four more rules of simulation version 4 (`SIM_ALTAR_AGAIN`, `SIM_ACTIVATE_FRESH`, `SIM_SWITCH_STAYS`, `SIM_DEFEAT_LEFT`). The earlier run did not yet hold the work of the other two streams, so the one broken line comes from there.

| Lines | Before | After | Why |
|---|---|---|---|
| 13 lines of stored crime cities (`make_gta` 5, the neon courier city 2, the gang city, the harbour city, `cannery-row` 2, `ringside-couriers` 2) and `dry-gulch` | FAIL | FAIL, plus `open.law_foe` | The new check of #332: a story mission sends the player to beat a member of the law. A true finding in each; a known condition of a stored game (`STORED_SETTLES`), settled by an edit or a republish check. |
| the frozen island, `make_minecraft` #3, `cannery-row` seed 735423814 | FAIL | FAIL, plus `open.ending_overridden` | The new check of #40: the finale names the ending although a choice decides it. Known condition, settled the same way. |
| `museum-night`, seed 1025527966 | PASS | FAIL, `choice.option_no_end` | Not from this stream: the check of #306 (Promises), merged from the round's branch between the two runs. `reverify` settles it (`REGIONAL_STORED_SETTLES`) and the game passes. |
| `engine-nine`, `palm-castaway` (new bundles) | | FAIL, `open.law_foe`, `open.ending_overridden` | The faults of #332 and #40 as stored. `reverify` of each bundle passes with no error left. |
| `derelict-nine`, `rooftop-post`, `white-cell`, `savanna-lens`, `ramen-run` (new bundles) | | PASS | |

No line that passed fails because of this stream's work. The open-world acceptance run passes 2 of 2 as stored and 2 of 2 with `GEN_ACCEPT_SIM=4`.

## Round F, the three streams together (`f-merged-d675714.tsv`)

| Against | Result |
|---|---|
| `m5-be9f3819.tsv`, the released version | 36 unchanged, 16 changed, 0 fixed, 0 broken, 10 new |
| `f-proving2-85d7577.tsv` | 61 unchanged, 1 changed, 0 broken |

- The 16 changed lines were FAIL before and are FAIL now. They gain `open.law_foe` or `open.ending_overridden`, the checks of #332 and #40, explained in the section above.
- `a_neon_city_where_you_are_a_courier_who_climbs_r`, seed 24991, loses `playtest.open_mission_timeout`: the mission is finished now. That run depends on the clock of the machine, so it is not claimed as a fix.
- After this run only the open-world bot's choice of a place for a station changed (`placeSpot`). The reference survival world was played again with it, by generator versions 1 and 3, with and without failed stages, on seeds 1 to 5: every story mission and the finale are done.
## Round F, stream Promises, the later batches (`b6acb83`, against the same gate run on the Proving tip `85d7577`): 62 unchanged, 0 fixed, 0 broken, 0 missing

The tree holds the Promises work since `61d9e82` (the stored settles, the ramen batch, the rooftop cases, things to read, request verbs, the safari fixes, the bounded compile passes) merged with the lead's branch and the Proving stream. No line of `f-promises-b6acb83.tsv` differs from the base run: the new checks are warnings or need a checklist line no stored game holds (`makes_item`, `text_per_item`, `has_animals`), and the compile rules act on a rebuild, not on a stored spec. An earlier run of this stream at `7e48c35` against its base `4a9df45` also had no changed line (56 unchanged).

## Round F merged with the newer `main` (`aaee958`, `f-main-aaee958.tsv`)

| Against | Result |
|---|---|
| `main-before.tsv` | 36 unchanged, 16 changed, 0 fixed, 0 broken, 10 new |
| `f-merged-d675714.tsv` | 62 unchanged |

The 16 changed lines are the ones explained in the two sections above.

## Round F and round 2 merged (`r2-27e3fc51.tsv`; against `f-main-aaee958.tsv`): 62 unchanged, 0 fixed, 0 broken

The merge of round F with the side-view and top-view handling models, the HUD work and the text rules changes no stored game's verdict or codes. The bot that stops backing away after ten seconds in which nobody is hurt is in this run too.
