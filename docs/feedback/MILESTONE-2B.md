# Milestone 2b: a simulation version per game, and the first fixes from round C

Started 2026-12-16 by the lead, after Milestone 2 went live (`docs/feedback/MILESTONE-2.md`). This page is filled as the work lands; a line that says "pending" has not been checked yet.

## Why it exists

The owner named one boss as close to unbeatable for a person (Bit Bounce). The study found the cause in every side-view game: a boss's body hurt on touch at all times, so a person learning the controls lost health by standing near it, while the bot never did. The rule that answers it (a body hurts only while a body attack strikes) was built for Milestone 2 as one switch for every game. With it on, two stored games lost a playtest, so it shipped off (`docs/feedback/CONTRACT.md`, the rule that follows from F2).

Milestone 2b gives the rule to every new game without touching a stored one.

## What it holds

| Part | Where | State |
|---|---|---|
| `spec.meta.sim` (absent means 1), `SIM_VERSION` 2, `SIM_BOSS_BODY` 2 | `packages/spec/src/spec.ts` | merged (`6b1c4adb`) |
| The body rule read from the game, the global switch removed | `packages/sim/src/boss/helpers.ts` (`bodyRule`), `machine.ts`, four patterns | merged |
| Compile writes the current version into a new game; decompile, repair and revision keep the stored one | `packages/pipeline/src/compile/sim.ts` | merged |
| The bot reads a boss's line that starts behind its centre as the boss's own charge, in version-2 games only | `packages/verify/src/dynamic/combat.ts` (`rearStart`) | merged |
| Balance never fails a game the bot won as played (it steps the numbers back) | `packages/verify/src/dynamic/balance.ts` (`stepBack`) | merged (`4554d6a0`) |
| The shut-room guide step in open worlds (issue #135) | `packages/sim/src/guide/index.ts` | merged (`88a847db`), with a test |
| Republish one named published game onto the current simulation version | `packages/pipeline/src/rebalance.ts` (`reverify` with `sim: "current"`), `republishSim` in the ops request (named games only, refused with "all") | merged (`ee138250`) |
| Savant's intake asks a short form inside the request; the plain-words reading recognises a described open world and offers every kind of game (issue #233) | `packages/pipeline/src/stages/intake-savant.ts`, `authoring/axes.ts`, `packages/design/src/onboarding.ts` | taken from stream A (`db72243b`, `16c79140`) |
| A stagecoach is the library's stagecoach, a mount is never a pack animal, a kitchen is not a dungeon, a failed model call's line says what the provider said (issues #238, #231, #242) | `packages/pipeline/src/assets/`, `providers/router.ts` | merged (`22c94cee`) |
| An open world's item is said to be in the nearest district in reach, full health is a full row of hearts, a one-life game's down card offers no "Try again" (issues #218, #232, #224) | `packages/verify/src/text.ts`, `packages/runtime/src/ui/` | merged (stream D, `cba7e0d9`) |
| An edit never raises a fight it was not asked to, never makes a substitute unasked, never cuts a gate unasked; a refusal offers the reader's own nearest change or nothing | `packages/pipeline/src/revise/` (`never-harder.ts`, `run.ts`, `triage.ts`) | merged (stream E, `08356d97`) |
| One life: the human verdict is about the whole run, and the place that ends it is eased, not a boss; an arena's waves that are too hard are eased (issues #222, #235) | `packages/verify/src/dynamic/human/stage.ts`, `packages/pipeline/src/stages/fixes.ts` | merged (stream G, `7048aca2`) |
| A clear stage waits only on its own region's waves (blocker #237); a fighter on the wrong side of the member lists is put right (#219, #241); a steal stage's clock counts the walk and the ride (#240) | `packages/sim/src/logic/quests.ts`, `packages/sim/src/open/missions/stages.ts`, `packages/pipeline/src/compile/open/flesh/cast.ts` | merged (stream K, `fa7553de`) |
| A boss rush is its bosses with a choice of upgrades between them (#227, #228); a side arena places its boss once (#229); a region named for a kind of land is drawn as that land (#234); a percent upgrade's amount of 1 to 5 is a tier; no promise of new rooms per run; a clear-gated exit says to defeat the enemies first | `packages/pipeline/src/compile/`, `packages/sim/src/guide/plan.ts`, `packages/sim/src/logic/index.ts` | merged (stream L, `80ef67d9`) |
| The scrap and workbench loop of a survival city (blocker #216, #217): what the story has given by a stage, the static error `open.source_loop`, a closed source handed over at the stage; the bot tries an item's other sources | `packages/verify/src/open/held.ts`, `packages/pipeline/src/compile/open/`, `packages/verify/src/dynamic/open/survival.ts` | merged (stream K, `9e696942`). The failed build's plan passes the ladder; the same game from its authored sections still fails on four other faults, so a fresh run of that prompt is not proven to build |
| An abilities game keeps its ability gates through the repair ladder (#243); the sheet's roguelite answer says a power-up comes on a level-up | `packages/pipeline/src/stages/` (`fixes.ts`, `core.ts`, `repair.ts`), `packages/design/src/onboarding.ts` | merged (stream L, `ee461711`). The request hashes of the default path were re-recorded for that one sentence, on the lead's ruling; the compiled-spec hashes did not move |

## Gates

| Gate | Tree | Result |
|---|---|---|
| Typecheck of spec, sim, verify, pipeline, runtime, evals | the worker's tree | passed |
| Vitest: spec, sim, verify, pipeline | the worker's tree | spec 94, sim 1647, verify 935 with one count to re-record (done in `e28c6cea`), pipeline 1548 with one test fixed afterwards |
| Open-world acceptance run | the worker's tree | 2 of 2 |
| The eight published games replayed | `e28c6cea` | identical to the shipped tree: the same outcomes and the same 13 condition lines |
| The published games re-verified (numbers never higher) | `e28c6cea` | 8 of 8 pass; no boss number is higher than the published one. Three open-world bosses measure a little differently from the shipped tree's run, the effect of the step-back (Dorian Vance hp x0.62 where it was x0.59; Silas Crane stays at the published hp x0.68) |
| Replay gate over every stored game | `e28c6cea` | against the shipped tree's table: 41 unchanged, 0 fixed, 0 broken, 0 missing. Round C's seven stored games are new lines: six pass, and the western open world fails with `playtest.open_mission_stuck`, which is issue #237 seen by the bot (table: `docs/feedback/replay/m2b-e28c6cea.tsv`) |
| CI (the whole suite and every typecheck) | `11cd8092` (the simulation version, #135, the study's first batch) | green |
| CI on the tree that ships | `62ce821a` | green (run of 06:19 UTC, 41 minutes) |
| The published games replayed and re-verified on the tree with the streams' first wave | `80ef67d9` | replay: the same outcomes for all eight; re-verify: 8 of 8 pass, boss numbers and repairs identical to the run on `e28c6cea` |
| The same and the replay gate on the tree with every stream's fixes | `62c00ad6` | replay gate against `m2b-e28c6cea.tsv`: 46 unchanged, 1 fixed (the western's finale, #237), 1 broken (the published roguelite: `inject.quest_stage`, `human.run_lost`). See "A fault caught before the release" |
| Published replay, reverify, replay gate and acceptance on the tree that ships | `62ce821a` | published replay: the same outcomes for all eight as on the shipped tree (two mission times differ, both won). Reverify: 8 of 8, no boss number higher than published. Replay gate against `m2b-e28c6cea.tsv`: 47 unchanged, 1 fixed (the western's finale, #237), 0 broken, 0 missing (`docs/feedback/replay/m2b-62ce821a.tsv`). Open-world acceptance run: 2 of 2 (222 s) |

## Release order

The same as Milestone 2: main after a fetch and an ancestry check, the AWS deploy, `/api/health`, the republish check in a push of its own (all games, nothing marked), every annotation read, then the site. A rollback goes site first (`docs/feedback/CONTRACT.md`, fifth pass, says why this one matters more than usual).

## Release log (16 December 2026, times in UTC)

| Time | Step | Result |
|---|---|---|
| 07:01 | Push to `main` (`ec72516e`), after a fetch and an ancestry check; the ops request file at rest | the ops workflow ran and asked for nothing |
| 07:04 | AWS deploy | green; `/api/health` ok, storage aws, pipeline real, the Savant choice offered, telemetry on |
| 07:04 | The check of every published game, in a push of its own (`a7dfa8f9`) | 15 games: 2 pass as they are, 9 pass with new numbers, 3 pass after a code repair, 1 fails, 0 skipped. Nothing was published or marked |
| 07:15 | Site deployed from `a7dfa8f9` | home, the gallery (15 games) and all 23 evals pages answer 200 with no console error and no failed request; Bit Bounce and the western start and run, play data is accepted (204) |
| 07:19 | Bit Bounce, dry run at simulation version 2 (`9f6631f2`) | passes on the live build: the test player beat the boss on the first try, no number changed |
| 07:20 | Bit Bounce republished (`b4b5fa13`) | version 3; its live bundle carries `meta.sim: 2`, so its boss hurts by touch only while a body attack strikes |
| 07:22 | The western republished (`5eba06be`) | version 3; its last boss is back at hp x0.63, damage x0.12 (an edit had put it at full strength, #255) |

The one failing game is the roguelite at version 3 (`human.run_lost`, see "A fault caught before the release"); the check changes nothing, so it plays as before.

GitHub shows at most ten result lines of a workflow step as annotations. With fifteen games the check's annotations are not the whole result: read the job's log (`gh api repos/{owner}/{repo}/actions/jobs/<job id>/logs`), whose last notice is the tally.

Still to read: a newly made game's `meta.sim` (the first game made after 00:00 UTC on 17 December, when the day's allowance returns), and the boss of Bit Bounce version 3 played by the study's scripted player (asked of the study stream).

## Edits on the live build (07:24 to 07:40)

Five edits held for this release went to three round C games through the site, then the roguelite's third:

| Game | Request | Result |
|---|---|---|
| The library game | make the last boss a little easier | published as version 2 in 54 s |
| The crab game | add a shop that sells a stronger claw | refused, not counted: the new text named the old shopkeeper as the seller of the new shop |
| The crab game | make the caves darker | not published, not counted: "changed parts of the game you did not ask about" |
| The racing game | faster rivals in the last two races | refused, not counted: blamed for an intro line about an enemy that the published game has and the rebuild lost |
| The racing game | add a night race | refused, not counted: the same line |
| The roguelite (third and last edit) | make the first rooms easier | published as version 4 in 21 s: two rooms eased, the newcomer finishes the one-life run. The page says all three edits are used |

With version 4 the roguelite passes verification again, so all fifteen published games pass on this build (version 4 reverified on the integration tree: OK).

So the fixes for #255 and #256 hold (nothing was counted that changed nothing, no fight rose), and a new fault shows: an edit that rebuilds the game on a newer build is held responsible for what the rebuild itself changed, and for the racing game that blocks every content edit. The records are in `docs/study/2026-12-16/data/`; the edits stream has the task.

## Measured: the two published side-view games at simulation version 2

A dry run of the named republish option on local copies of the live games, on the tree `ee138250` (2026-12-16 04:40 UTC). Nothing was published.

| Game | Result | Numbers |
|---|---|---|
| Bit Bounce (version 2, balanced) | passes; the average player beat Metastable on the first try | unchanged: no boss key before or after, the two enemy keys as published; no key higher |
| Tick Tock Climb (version 3, tough) | passes; the practised player beat Brass Owl on the third try | Brass Owl keeps damage x0.18 and hp x0.8; its helpers come down to x0.33 and three arena enemies from x1.25 to x0.5; no key higher. The whole-game line still says the player fell three times in Pendulum Shaft, as it does at version 1 |

Each result carries the line a creator is shown: "Bosses now hurt you only when they attack: touching a boss while it rests or gets ready does no damage."

## A fault caught before the release

The regional stream's fix for #223 made the guide say "Defeat the enemies here" while a clear-gated exit on the route is shut (`90f4e564`, the simulation's guide). Its own gate showed every stored game unchanged, because its tree did not yet hold the one-life check (#222). With both in one tree, the simulated player, who follows the guide's target, played the published roguelite's first rooms differently, lost the eased run, and the game failed verification. The regional stream found it in its next gate, said so, and reverted the change (`70cdcf5f`, merged as `62ce821a`). The lead's gate on the tree before the revert shows the same one broken line.

The rule that follows: a change to the guide's text or target is a change to how games are played, because the simulated player and the guide-follower read it. It needs the replay gate on a tree that holds every stream's work, like any simulation rule. #223 is open again, with #181, as guide work for a later round.

The live roguelite is at version 3 (two edits later: relaxed, its map laid out again). That version fails the one-life check on the tree that ships too: the newcomer loses the whole run in the first rooms even eased. The check publishes nothing, so the live game stays as it is; its last edit will ask for gentler first rooms, which tries the new "room" rung on the live build.

## Not made in this milestone, and said so

- A different chain of rooms on every run of a roguelite (#220) and a choice of power-up after every room (#221). Both are engine work the bots would have to prove (a generator keyed on the run; a choice after each of about thirty rooms is a balance change). The text check now corrects the promise, and the creator reads "Every run uses the same rooms" and "You pick a Fold when you level up, not after every room".
- "Move the ability earlier" as a smaller cut of the ladder for an abilities game; the generator half of #229; #225; #230.
- A second wave is with the streams for the next release: #260 (the human check skips the rooms of a boss's region; the fix is written and waits), #248, #250 and #251 (the racing game). #181 (the plate loop) was tried and taken out again: marking the block is not sound without telling the player where to stand to push it, which needs a small push planner in the guide.

## Not measured

- Whether Savant's short intake answers inside the request. Stream A's session refused the timing call to SubQ and it was not made another way. The first Savant game after the release shows it: an empty notice on the sheet means the model answered.
- None of the art fixes was looked at in a player; the checks are on the stored needs of the two games (`packages/pipeline/src/assets/study-c.test.ts`). The library has no kitchen set, so a light kitchen now draws the sweet-shop set.
