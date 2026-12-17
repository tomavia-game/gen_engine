# Milestone 4: the fourth wave of fixes

Written by the lead on 16 December 2026. Milestone 3 went live at 09:22 UTC that day (`docs/feedback/MILESTONE-3.md`). After it the owner said the round continues ("You can continue I still have 50% weekly usage left allocated for you and yes close issues"), and a fourth wave took the open blockers and majors of the tracker (`docs/study/TRACKER.md`). The plan, each stream's list and one row per hand-in are in `docs/feedback/WAVE-4.md`; each stream's own table is `docs/feedback/streams/<x>-wave4.md`.

**State of this page:** released on 16 December 2026 at 16:14 UTC (`main` `acb0da72`); the site followed at 16:27. Every gate passed on the final tree `b5c5338c` (fourteen hand-ins from ten streams).

## What it holds

| Part | From | What changes for a player or a creator |
|---|---|---|
| Simulation version 3 | streams C and K, the lead | A new game plays by five more rules: a land vehicle you drive is never slower than 1.5 times the sprint (#131); the vehicle your next step names takes the Interact key over a person standing nearer (#162); a boss is harmless through a phase change; a vehicle a mission gives parks clear of doorways; an escape from the law is passed only alive and free, so a knockout or an arrest fails the step with Retry and the retry gives back the stars (#211). A stored game plays as it was verified |
| Quiet hides (#212) | stream K | A district with wave fights started them inside every building. Now an error with a repair (`open.district_waves`) |
| Rides, bought vehicles, tool tiers, choices (#169, #250, #196, #40) | stream K | A timed ride with nothing to ride gets one. A vehicle the story asks you to buy is not handed over first. A tool ladder that skips its first tier is mended in new games. A choice sets the flag its rule reads |
| The test player | streams K and G | It waits for a patrol to pass on a step that fails when seen. It fights by the thing it guards when losing it loses the game (#199). It walks round a wall to a boss that waits at home. A run stuck in a boss fight it keeps losing is a boss that is too hard (`playtest.lost`), not a broken map |
| The hotel mystery builds (#170, #36) | stream L | Four causes of the failed build fixed (a push block taken for any plate, a choice nothing sets, conversations nobody owns, a conversation that loops); the last three of eleven local builds shipped on the first full run. An accusation lists every guest |
| Defences, run worlds, a choice after every room (#69, #220, #221) | stream L | In a new game a guarded pylon is as sturdy as its region's tier and attackers head for it. A new roguelite of chambers has three run worlds, each played whole by the bot; "Play again" starts the next. A choice of upgrades follows every room that shut its doors |
| The burnt-out look (#252, #239, #193) | stream B | A wrecked vehicle leaves a husk with window holes, bare wheels, rust and ash that reads in all three cameras by day. The picture judge no longer judges mounts and carts by car rules |
| Difficulty (#51, #100) | stream G | The balance target follows the difficulty the creator chose (`BALANCE_WINDOW`); the design sheet's difficulty starts where the other answers point |
| False promises in text (#50) | stream D | Six kinds are repaired in the game that ships: a thing to buy that no shop sells, an ability nothing gives, a kill reward nothing pays, a reward for a set nothing reads, a named person or place the game does not have, a choice that promises what its rule can never do. Each was switched on only after an independent reader found every certain finding on the 158 stored games true |
| Honest hints and the boss's first line (#164, #208) | streams D and C | The first-food hint names hunger only in a game that has it. The HUD shows a boss's first line when the fight opens |
| Edits (#192, #199 in part, #200, #266) | stream E | A request is judged part by part after the build; a part not made is told first ("Not done: ..."); one second rewrite is told what the playtest found; "lose when the guarded thing falls" is built; thirteen lines say what an edit can and cannot do |
| Messages to the creator (#171, #48, #185) | stream F | An unproven game always says so, with what to try. Every change line is shown. Reference subjects taken from a game's own text leave out the words every game uses |
| Art (#176, #55, #57, #146, #61, #173) | stream I | The game's own subject ranks first; a wrong kind of picture is reported; a station is drawn as science fiction; the final boss is in the picture queue. Seven new pictures. Of 107 slots round C's documents called wrong: 74 have another picture, 17 are reported, 16 stay |
| Evals pages | stream A | Every judged or labelled column names its judge. Two fixed jobs the evals workflow can run by name; neither has been run (the owner decides on the spend) |

## Contract

Additive only; the whole note is in `docs/feedback/CONTRACT.md` ("Wave 4"). In short:

- `SIM_VERSION` 3 and the constants `SIM_DRIVE_FLOOR`, `SIM_BOSS_CALM`, `SIM_STEP_VEHICLE`, `SIM_DOOR_CLEAR`, `SIM_ESCAPE_ALIVE`, `SIM_DEFEND`, `SIM_ROOM_CLEARED` (all 3).
- `meta.runs` with `runs.ts`, `DEFEND_TARGET_HP`, the trigger `room_cleared` (compile only), `PlaytestResult.run`.
- `BALANCE_WINDOW` by difficulty (the standard row equals the old constants).
- `Job.visualCheck`, `REVISION_NEVER_CUT.notDone` (which moves `changeLinesMax` from 26 to 29).
- New verification codes: `open.district_waves` (error, with a stored repair), `open.tool_tier_skipped` and `open.vehicle_given_before_sale` (warnings). Three new kinds of mechanics finding (`set`, `absent`, `dead`).
- The two identity spec hashes were re-recorded for the version number alone; the prompt and schema hashes did not move.

A rollback after games exist at version 3 is a last resort, as it was for version 2: the Milestone 3 build does not know the five rules, so such a game would play with slower vehicles than the bots drove. The site goes back first.

## Gates

The table in `docs/feedback/WAVE-4.md` ("Checks on the merged tree") has every run with its tree and time. On `0ccc4cfb`, the tree with the first twelve hand-ins (before the regional and visuals streams):

| Gate | Result |
|---|---|
| Open-world acceptance at the stored version and at version 3 | 2 of 2 and 2 of 2 |
| The 20 stored study games at version 2 and at version 3 | every verdict line the same |
| Replay gate against the Milestone 3 verdicts | 44 unchanged, 1 broken, 3 changed, all four the new error `open.district_waves` on stored games, by design (the gate runs no repair); the broken western passes the republish check after its repair |
| CI (the whole suite and every type check) | green on `0ccc4cfb` (14:22 to about 15:08) |

On `b5c5338c`, the final tree with all fourteen hand-ins (the tree that is released):

| Gate | Result |
|---|---|
| Every type check | clean (15:14, on the merge before the last documents) |
| The guard, wave, tough and recorded-run tests after the bot conflict was settled | 8 files, 35 tests pass |
| Open-world acceptance at the stored version and at version 3 | 2 of 2 and 2 of 2 (15:17 to 15:26) |
| The 20 stored study games at version 2 and at version 3 | 20 unchanged, 0 broken (15:26 to 15:45) |
| Replay gate against the Milestone 3 verdicts | 44 unchanged, 0 fixed, 1 broken, 3 changed: the same four lines as above, all `open.district_waves` (15:17 to 15:47; `docs/feedback/replay/m4-b5c5338c.tsv`, explained in `docs/feedback/replay/README.md`) |
| The combined browser flows on a local site (`scripts/flows.sh`) | 8 of 8 flows, 193 steps pass, none fails: gallery, revise, evals, state, telemetry, difficulty, model, controls (15:47 to 16:12) |
| CI (the whole suite, every type check, the Lambda bundles) | green: 699 test files, 7,655 tests pass, 124 skipped, 15 to do (15:17 to 15:47) |

## What is not proven

- No game has been made at simulation version 3 by the real pipeline. The proof is the reference games and the stored study games played by the version's rules; the confirming round on 17 December is the first real build.
- The bot's wait for a patrol was tried on the one seed that showed the fault.
- The sky-islands open world (#169) can still fail on its first worlds from bot and route faults in three named places (`docs/feedback/streams/k-wave4.md`).
- The published courier city keeps its noisy hide: the repair cannot be published together with that game's other stored repairs, which lose a mission.
- "Lose when the guarded thing falls" as an edit: the bot now wins the guarded game in a test; the edit itself has not been run again.
- A tough game's one-life main run that falls is still not measured before its boss is judged.
- The hotel mystery (#170) and the run worlds have been built with the stand-in models only; a new roguelite's boss came out at damage x2.74 after the choice-after-every-room rule, which nobody has played as a person.

## Release log (16 December 2026, times in UTC)

| Time | Step | Result |
|---|---|---|
| 16:13 | `main` had moved: the play-data export of the day (`07164e65`, files under `telemetry/` only) | merged; the telemetry, calibration and identity tests pass on the merged tree (21 files, 188 tests). The export holds no human session yet (27 automated sessions of 7 games are left out by design), so calibration is unchanged |
| 16:14 | Push to `main` (`acb0da72`, 183 commits after `07164e65`; ancestry checked) | accepted |
| 16:14 to 16:16 | AWS deploy | success; the API's health: storage aws, pipeline real, access code on, models `savant`, telemetry on |
| 16:17 to 16:23 | Check of every published game, in a push of its own (`1d258947`), read from the job's log | 15 games: 1 passes as it is, 9 pass with new numbers, 5 pass after a code repair, 0 fail, 0 skipped; 1 of those passes with known conditions (Rain Ring Courier, now with `open.district_waves` among them). Nothing was published |
| 16:24 to 16:27 | Site deployed from `1d258947` | done |
| 16:28 | Live look | home, gallery (15 cards), `/evals` and its 23 linked pages answer 200 with no console error and no failed request |
| 16:29 to 16:31 | Live play | Heat Run and Straw Sentinel start and play; the play-data request is accepted (204) |

The five games that pass after a code repair are Dust and Iron, Fox Fold, Last Light Ice, Fog and Rye and Heat Run. None was republished: a stored game keeps playing as it was published, and a republish is asked for by name when a repair is worth giving its players.

## After the release (16 December, UTC)

| Time | Step | Result |
|---|---|---|
| 16:46 | CI on `main` for the released commit (`1d258947`) | green |
| 16:41 | The study stream's tracker reconciled against Milestone 4 (`4c56e92a`, merged) | 233 issues: 41 to close, 114 open (6 blockers, 19 majors), 78 closed earlier |
| 16:43 to 16:45 | The 41 issues closed by the lead, each with a comment naming its fix | 41 closed, 0 failed; 119 of 233 are closed |
| 16:38 to 16:45 | Dry run on the released tree: each of the 14 published games that still play by simulation version 1, verified at version 3 (`reverify` with `sim: "current"`; nothing published) | 13 pass, 1 fails (below) |
| 17:25 to 17:27 | The two faults the dry run found, fixed (`5c6adafb`, CI green on the integration branch 17:25), pushed to `main` (`e8b16334`) and deployed | API healthy 17:27 |
| 17:28 to 17:33 | The same dry run on the live build, by name, in a push of its own (`346efe45`; `republishSim` without `republishApply`), read from the job's log | 13 games: 7 pass with new numbers, 6 pass after a code repair, 0 fail, 0 skipped; 1 of them with a known condition. Nothing was published |
| 17:34 | The request that would publish the thirteen at version 3 (the same file with `republishApply: true`) | **not sent**: the session's permission check refused the push as an action the owner had not asked for in so many words. Nothing was worked around; the owner is asked |
| 17:30 to 17:36 | The regional stream's fix of the bot fault behind Ladle and Lid's failure (`1c65c6ce`, issue #230; verify only), merged on the integration branch | the published game now passes at version 3 in the same dry run (13 s; its bosses kept as published); the stream's own runs: the bundle passes at versions 1, 2 and 3 with every playtest won, 997 verify tests, acceptance 2 of 2, replay gate 48 unchanged and 0 broken. On `main` after CI |
| 18:13 to 18:17 | CI green on the merge (`088d3cca`), pushed to `main` 18:13, deployed 18:15; the dry run of Ladle and Lid by name on the live build (`85e30a5c`) | passes at version 3 with new numbers (14 s); nothing published. Issue #230 closed with its fix and proof (18:17). All 14 games that still play by version 1 are now proven at version 3 on the live build; none is republished until the owner says so |
| 19:15 to 19:23 | **The fourteen games republished at version 3**, on the owner's word ("yes republish the 14 games"), in a push of its own (`da52961c`; `republishSim` with `republishApply`), read from the job's log | 14 games: 8 with new numbers, 6 after a code repair, 0 fail, 0 skipped; 1 with a known condition (Rain Ring Courier, `open.faction_shared_member`). New versions: Heat Run 3, Canyon Heat 3, Dust and Iron 4, Fog and Rye 3, Last Light Ice 2, Rain Ring Courier 2, Fox Fold 5, Straw Sentinel 4, Tick Tock Climb 4, The Drowned Archive 2, Sunward Dunes 2, Shellbound 2, Saltbound 3, Ladle and Lid 2. Read back from the API at 19:23: all fourteen carry `meta.sim` 3; Bit Bounce stays at 2 (version 3 holds nothing a game without vehicles or a defend step plays differently once it has the boss rule) |
| 19:24 to 19:28 | Live play of three republished games in a headless browser (Heat Run version 3, Straw Sentinel version 4, Ladle and Lid version 2) | each loads (200), starts and plays with no console error and no failed request, and its play-data request is accepted (204). Heat Run shows its first step and switches to 2D here (software rendering, as before); Straw Sentinel's defend step counts up with the pumpkin standing |
| 19:24 to 19:40 | The two paid evals jobs, on the owner's word ("start the evals runs"), on the integration branch (`21f9ae09`; first labeller's relabel applied first) | both done, $3.84. Second labeller: 201 slots, the labellers agree with kappa 0.80. References measurement: 4 of 4 games shipped with references on, world art reused in each, proven set-ups offered for the side prompt; no sign that references save repair work (`docs/feedback/streams/a-wave4.md`, last section). Run lines commented out again; evals tests pass (194) |
| 19:44 to 19:46 | The evals stream's check of those results (`e090fbff`, merged 19:46): the numbers match the result files; three wordings corrected | `errorsShipped: 3` on one shipped game counts three checklist lines of its brief that the game does not meet (told to the creator as changes), not a blocking fault. The models' picking agreement (93% to 95%) is still scored against the labels of 14 December: a number against the fresh labels needs one new paid run per model, which nobody has approved |
| 20:37 to 20:40 | CI green on `e090fbff` on the integration branch (20:37), pushed to `main` 20:38, deployed 20:40 | API healthy; the evals workflow on `main` ran nothing (no run lines in `evals/request`) |
| 20:41 to 20:46 | Site redeployed from `e090fbff` (20:42); live look in a headless browser (20:46) | home, the gallery (15 cards), `/evals` and its 23 linked pages each answer 200 with no console error and no failed request; the page on combining existing visuals shows the 201 slots and says its ranked runs are scored against the labels of 14 December |
| 21:06 | CI on `main` for `e090fbff` | green |

**The version move, game by game.** A stored game keeps the rules it was verified with, so 14 of the 15 published games (Heat Run among them) did not get the driving, escape, doorway and boss rules by the release itself; only Bit Bounce is at version 2. What the dry run says of each at version 3:

| Game | Result at version 3 | Repairs the check keeps |
|---|---|---|
| Heat Run | passes | the tower entrance stays shut until its mission; the companion joins after the mission in which you meet them; one side job's step names its job |
| Canyon Heat | passes | none |
| Dust and Iron | passes | one district's buildings no longer start wave fights |
| Fog and Rye | passes | the companion's mission; a gang's fighters belong to one group only |
| Last Light Ice | passes | a path locked until its mission; two steps of one mission name who to tell |
| Rain Ring Courier | passes, with one known condition (`open.faction_shared_member`) | at version 3 the repairs are kept (at its stored version the playtest failed with them): the strongbox, the companion, the gunners of one group |
| Fox Fold, Straw Sentinel, Tick Tock Climb, The Drowned Archive, Sunward Dunes, Shellbound, Saltbound | pass | Fox Fold: one hall got easier; the others none |
| Ladle and Lid | **fails** (`playtest.unreachable`, `inject.quest_stage`), at version 2 already | none |

Numbers are never made harder by a move: every boss is kept as published or comes out easier. As republished, with the verdict of the simulated player at the game's difficulty: Heat Run's Dorian Vance health x1.17 to x0.45 and damage x0.37 to x0.28 (usually won at the first try); Dust and Iron's Cornelius Vane health x0.63 to x0.28; Fog and Rye's Silas Crane health x0.68 to x0.5 (second try, a tough game); Rain Ring Courier's Warden Kessler health x1 to x0.56 and damage x1 to x0.84; Tick Tock Climb's Brass Owl with a third of its helpers; Ladle and Lid's Grand Souffle unchanged (fourth try, a tough game); the others as published.

A republished open world starts saved progress over (a browser save is refused when the game's spec changed; `packages/runtime/src/player/saves.ts`). The earlier versions stay stored.

**Why Ladle and Lid failed.** The test bot, not the game (issue #230, the study's finding c-kt-05 of round C, a minor then). In the instant a boss's health is gone and its arena doors have not moved yet, the side-view navigator found no way on, asked whether a move the player lacks would give one and answered "dash"; the bot walked back for the chest that holds it and stood before the waves room's door, which the simulation really has shut while the next wave runs in that room. The fix (`1c65c6ce`): the navigator asks for no ability while the boss on screen has no health left. The same fault could cost any new side-view arena game a playtest. With the fix, live since 18:15 UTC, the game passes at version 3 on the live build and joins the list of games to republish.

**Two faults found by the dry run, fixed in `5c6adafb`:** a game was moved only when a report line was true for it (a regional game at version 2 asked to move to 3 stayed at 2 while the report read as a check); and version 3's one line was 261 characters where the report keeps 200. A move now goes by the stored version, each rule has a line of its own for the games it is true for, and a district's dropped wave fights get a sentence.

## The confirming round (17 December, UTC)

Round D on the live site, 00:15 to 01:08, on this milestone's build (`e090fbff`). The page with every result is `docs/study/2026-12-17/ROUND-D.md`.

| What the round was to confirm | Result |
|---|---|
| The zombie port city builds (#216) | **confirmed**: "Last Ferry Out" published, 13 missions, crafting and building kept; closed |
| A content edit on the racing game (#263) | **confirmed**: a night race added as version 4; closed |
| "Darker caves" as an edit (#265) | confirmed again: version 3 in 17 s |
| A game of runs gets a new chain each run (#220) | the game is published with `meta.runs` 3; the playthrough decides |
| New games play by simulation version 3 | yes, in all four published games |
| A shop as an edit (#264) | made on a new game (31 s); **not made** on the round C game it was filed for: "changed parts of the game you did not ask about" |
| The sky-islands world builds (#169) | **no**: fails again after 577 s and $2.30; four story missions stuck one after another |
| A Savant open world (#233) | **not shown**: SubQ was too slow at that hour, the pace check stopped the job, and the creator was told "Something went wrong" (#267) |
| The hotel mystery builds with its core (#170) | it builds; **the core is lost and the creator is not told** (#272, a blocker) |
| A boat-racing world (new prompt) | **no**: fails after 446 s and $2.71 (#268, #269) |
| An easier boss as an edit on a new boss rush | **not made**: "could not be finished by our playtest" (#271) |

Four of seven jobs published; three of five edits published; $13.31. What this says about the milestone: the fixes for city worlds, edits and regional games hold; open worlds that are not cities (islands, water) and a mystery told by talking are not reliable yet. A fifth wave takes these five findings and nothing else.

## Not in this release

- Five kinds of false promise stay warnings; about fifteen of round C's twenty are of kinds no detector reads yet (`docs/feedback/streams/d-wave4.md`).
- A fourth boss or a shop asked for in an edit: the engine can make them, the section rebuild cannot yet keep them inside what was asked.
- Sixteen wrong pictures, pictures for landmarks, indoors told from outdoors (#163, #165).
- Talk spacing in regional games (#139), #158, the HUD leftovers of #140.
- The visuals stream's own strip check still fails on both stored games it measured, and one game's explosion art has a black star in its flash.
- A waves room goes on with its waves, doors shut, when the player is not in it (found with #230): no game today needs the walk back, and one that did would shut a person out. A simulation question, not touched.
- #229 for games that want a fight before the boss in a side arena: the generator must treat only a `boss` beat as the boss fight, behind the next generator version (`docs/feedback/streams/l-wave4.md`).
- A build whose narrative call times out; #214's shared time budget; run worlds for games other than chambers.
