# Milestone 4: the fourth wave of fixes

Written by the lead on 16 December 2026. Milestone 3 went live at 09:22 UTC that day (`docs/feedback/MILESTONE-3.md`). After it the owner said the round continues ("You can continue I still have 50% weekly usage left allocated for you and yes close issues"), and a fourth wave took the open blockers and majors of the tracker (`docs/study/TRACKER.md`). The plan, each stream's list and one row per hand-in are in `docs/feedback/WAVE-4.md`; each stream's own table is `docs/feedback/streams/<x>-wave4.md`.

**State of this page:** every gate passed on the final tree `b5c5338c` (fourteen hand-ins from ten streams); the release log below is filled in as the steps happen.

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

## Release log

Filled in at the release.

## Not in this release

- Five kinds of false promise stay warnings; about fifteen of round C's twenty are of kinds no detector reads yet (`docs/feedback/streams/d-wave4.md`).
- A fourth boss or a shop asked for in an edit: the engine can make them, the section rebuild cannot yet keep them inside what was asked.
- Sixteen wrong pictures, pictures for landmarks, indoors told from outdoors (#163, #165).
- Talk spacing in regional games (#139), #158, the HUD leftovers of #140.
- The visuals stream's own strip check still fails on both stored games it measured, and one game's explosion art has a black star in its flash.
- A build whose narrative call times out; #214's shared time budget; run worlds for games other than chambers.
