# Milestone 5: the fixes after the confirming round

Written by the lead on 17 December 2026. Milestone 4 went live on 16 December at 16:14 UTC (`docs/feedback/MILESTONE-4.md`), the evals results followed on `main` at `e090fbff`, and the confirming round (round D, `docs/study/2026-12-17/ROUND-D.md`) made seven games on that build in the first hour of 17 December: four published, three failed to build, and three of five edits were made. The study stream played the four games and filed 15 more issues (#273 to #287). Wave 5 took what round D showed: the three failed builds, the two edits that were not made, the mystery that could be won without solving it, the heroes drawn against their looks, and the survival game whose guide and recipes led nowhere. Each stream's own page is `docs/feedback/streams/<x>-wave5.md` (K's second task: `k-wave5b.md`).

**State of this page:** released on 17 December 2026 at 05:09 UTC (`main` `3027c689`); the site followed at 05:21. Every gate passed on the final tree `be9f3819`. The live confirmations are under "After the release".

## What it holds

| Part | From | What changes for a player or a creator |
|---|---|---|
| A slow writing model is told as that (#267) | the lead | When a writing model is too slow for the job's clock, the job stops after one measurement and says so in its own sentence, instead of failing later with a build error |
| "We can't make X yet" reads as a sentence (#270) | the lead | The refusal of a request the engine cannot build names what it would take ("that takes Y, which this engine does not have") |
| An easier boss by edit (#271) | stream E | "Make the boss a little easier" is built: the boss stage's replay cap is lifted for the edit and tuning starts from the published multipliers, so the edit is not thrown away as unproven |
| A shopkeeper by edit (#264) | stream E | A revision no longer spends a model repair round on a checklist miss it did not cause; dialogue follows its speaker when the edit moves a character |
| Shrines that give (#169) | stream K | A shrine written as an altar that hands out the item it should take is mended at compile time; the repair ladder keeps time for its sure path. The sky-islands world that failed in rounds A, B and D builds from its recorded sections on the first seed, six of six districts, no mission cut |
| Boat worlds (#268) | stream K, the lead | The engine cannot yet race or time a boat between districts. A world of boats gets its story missions on a land ride and the creator is told in one line of the change list ("The story missions are driven on land: ..."); a district that sat behind a dungeon gets a way in. The lagoon world that failed in round D builds from its recorded sections, six of six districts |
| A race from a place to itself (#269) | stream K | Becomes a drive, or is dropped with a line |
| The change list says each sentence once | the lead | Two steps that lost the same count no longer repeat the sentence |
| The mystery keeps its accusation (#272) | stream L | Round D's mystery could be won by walking to the last room. The accusation is now the last step of the quest (compile adopts a naming conversation the model wrote); more than four suspects are asked in pages of three with "Someone else", none cut; a win text that tells the accusation as done is flagged (`text.ending_act`) and mended |
| The guide never gives the answer away | the lead | Where another answer of the same question loses the game, the next-step line says "Talk to X and make your choice" instead of naming the right choice |
| A failure sentence is never cut mid-word (#278) | the lead | The sentence for a failed open world fits its line by naming fewer missions ("and 2 more missions"); the server fits a long reason by whole sentences and keeps the advice whole |
| The death card names the boss only in its fight (#287) | the lead | A fall in the boss's region before the fight began names what knocked the player down, not the boss |
| Heroes drawn as their trade (#273) | stream I | The picker reads a person's trade from the whole look (and a title such as "Inspector"): art of another trade is refused, art of the same trade ranks first, a stated folk ("human miner") is not drawn by another folk, and a hero whose trade the library does not have is a flagged stand-in that goes first in the game's image queue. Round D's inspector is now the detective; the beekeeper and the miner ask for a picture |
| A material that cannot run out (#279) | stream K | Round D's survival game could be left with no Scrap and no way to get more: the playtest spent its first Scrap in the one order that works, a person did not. A new check (`open.source_runs_dry`, an error) finds a consumed material that only sources that run out give; the mend makes the block that drops it minable by hand. Of the 23 stored survival open worlds and both reference games only this one has it |
| A recipe makes what its words name (#279) | stream K | A recipe whose output is not in the game no longer falls back to the nearest name ("wood pick" made Scrap): a recipe written for a tool makes that tool, an unknown output is dropped with a line, two recipes that are the same become one. A story stage whose block no makeable tool mines is lowered (`open.stage_unmineable`, a warning) |
| The guide names no impossible craft (#280) | stream K | Where an input cannot be got (a ring of recipes), the guide goes on to the item's next source or keeps the stage's words with the reason ("Fallen Street Trees need a Hatchet to mine."). A watch on the playtest reports a craft line that stands without its inputs (`playtest.open_guide_undoable`, a warning) |
| A talk, then a delivery to the same person (#281, in part) | stream K | Becomes one stage, so the delivery is played. The escape that passes at once is left as written |
| Round D on paper | stream J | Seven documents (four playthroughs, three failed builds), 18 screenshots, 15 issues, the tracker reconciled: 254 issues |

## Contract

No change to `@gen/spec` in this milestone: no field, no vocabulary id, no simulation version constant. `SIM_VERSION` stays 3.

What a stored game sees without being republished: the guide's and the death card's words only (the death card names a boss only during its fight; the guide does not name the answer where another answer loses; the guide names no craft whose input cannot be got). The replay gate shows every stored game playing as before.

New verify codes: `open.source_runs_dry` (error, with a compile mend, a ladder settle and a stored settle), `open.stage_unmineable` (warning), `playtest.open_guide_undoable` (warning), `text.ending_act` (warning, mended by the text pass). The published Last Ferry Out carries `open.source_runs_dry` as a known condition: its line in the replay gate fails on purpose (`docs/feedback/replay/README.md`).

The picker (`packages/pipeline/src/assets`) serves every model choice, so a new game on the default models can get another library picture for a person whose look names a trade. Prompts, schemas and the compiled spec of a default game are unchanged (`elements/identity.test.ts`, no hash re-recorded).

## Gates

On `be9f3819`, the final tree with every wave 5 hand-in (the tree that is released; later commits are documents only):

| Gate | Result |
|---|---|
| Ladder replays of round D's two failed builds, from their recorded model sections, no model call | the sky islands: built in 139.9 s, 4 full runs, steps [clean > sure > sure], 6 of 6 districts, no mission cut; the lagoon: built in 40.8 s, 5 full runs, steps [seed > simplify > simplify > settle], 6 of 6 districts, the land-ride line in the change list (04:18 to 04:21) |
| Open-world acceptance at the stored version and at version 3 | 2 of 2 and 2 of 2 (04:21 to 04:25) |
| Replay gate against the Milestone 4 verdicts (`docs/feedback/replay/m4-b5c5338c.tsv`) | 48 unchanged, 0 fixed, 0 broken, 0 missing. Four new lines, the round D games: three pass, Last Ferry Out fails on `open.source_runs_dry`, which is the new check finding the dead end the study found (04:25 to 04:42; `docs/feedback/replay/m5-be9f3819.tsv`, explained in `docs/feedback/replay/README.md`) |
| The combined browser flows on a local site (`scripts/flows.sh`) | 8 of 8 flows, 193 steps pass, none fails: gallery, revise, evals, state, telemetry, difficulty, model, controls (04:43 to 05:01) |
| CI (the whole suite, every type check, the Lambda bundles) | green: 714 test files, 7,736 tests pass, 124 skipped, 15 to do (04:18 to 05:09) |

Earlier trees of the wave, each run by the lead after a merge: CI green on `989f7209` (02:45 to about 03:25) and on `88c55a5f` (03:36 to about 04:05); the replay gate on `88c55a5f`: 48 unchanged, 0 broken, 4 new lines all passing (before the new check); the picker, visual-plan and identity tests after the art merge: 38 files, 366 tests. Each stream's own runs are in its page; streams K, L and E each ran the replay gate on their own trees with the same 48 unchanged, 0 broken.

## What is not proven

- No game has been generated on this build yet. The two worlds that failed in round D are proven by replaying their recorded model sections through compile and the ladder with no model; a fresh build writes new sections.
- The mystery fix is proven on round D's recorded sections (both bots win, both endings play); the published mystery itself is unchanged until an edit or a new build.
- The picker's trade rule is proven on the stored specs of 24 study games. No game was generated on it, so the flagged hero reaching the image model and the stand-in note in a real build record are held by unit tests only. The word lists are a judgement: 21 of 121 named characters in those games get another picture, four of them doubtful (`docs/feedback/streams/i-wave5.md`).
- The two edits (#271, #264) were replayed locally from the stored games; the live edits follow the release.
- Boats raced or timed on water need a simulation rule behind a later version; the land ride is a stopgap that is told to the creator.
- Nobody has played Last Ferry Out with the mend; the published game is not mended. Re-verifying it by name brings the heap-by-hand mend forward, and the game brought forward then fails full verification on a route fault in a later mission ("Free Dani at Teague's Warehouse": the test player cannot reach the giver), so the check keeps the game as stored. Stream K is on that fault (wave 5c).
- A playtest that follows only the guide's steps is designed (`docs/feedback/streams/k-wave5b.md`), not built: the guide's step is text and a target. The static check stands in for the fault round D showed.
- The escape of #281 still passes the tick it begins.

## Release log (17 December 2026, times in UTC)

| Time | Step | Result |
|---|---|---|
| 05:09 | `main` had not moved since `e090fbff`; push to `main` (`3027c689`, 64 commits; ancestry checked) | accepted |
| 05:10 to 05:12 | AWS deploy | success; the API's health: storage aws, pipeline real, access code on, models `savant`, telemetry on |
| 05:12 to 05:19 | Check of every published game, in a push of its own (`4195a5a0`), read from the job's log | 19 games: 17 pass as they are, 2 pass with new numbers, 0 pass after a code repair, 0 fail, 0 skipped; 2 of those pass with known conditions (Rain Ring Courier; Last Ferry Out with `open.source_runs_dry`, whose mend was not kept because the playtest failed with it, as stream K found). Nothing was published |
| 05:19 to 05:21 | Site deployed from `4195a5a0` | done |
| 05:22 | Live look | home, gallery (19 cards), `/evals` and its 23 linked pages answer 200 with no console error and no failed request |
| 05:23 to 05:26 | Live play | Sting Operation and Last Ferry Out start and play; the play-data request is accepted (204) |

## After the release (17 December, UTC)

Written by the lead at 05:43 UTC. Everything here was done on the live site against the Milestone 5 build, with the study's runner, from one address.

| When | What | Result |
|---|---|---|
| 05:27 | Issues closed with the release | #267, #269, #270, #278, #280, #287 |
| 05:28 | Sting Operation: "Make the Hornet Queen a little easier." | **Made and published** as version 2 in 34 seconds ($0.003). The page says "The Hornet Queen is easier to beat". #271 closed |
| 05:29 | Shellbound: the shopkeeper edit that was not made in rounds C and D | **Made and published** as version 4 in 39 seconds ($0.38). #264 closed. Leftovers filed as #289: the page says "Not done: ... the Strong Claw is added as a weapon but is not in his stock" while the new shopkeeper does sell an upgrade whose text names another seller; an unused weapon; a rule written for a character who does not exist |
| 05:30 | Pearls in the Snow: "...naming the wrong guest loses." | **Refused** as unsupported ("The engine can only lose this game when the hero falls or a time limit runs out"), although the vocabulary has a `lose` action. Part of #289 |
| 05:32 | Pearls in the Snow: "Make naming the right guest the final step of the game." (the site's own suggestion) | **Published** as version 2 in 110 seconds ($0.52), and **still broken**: the stored accusation page with four wrong names is kept, the new page with the right name cannot be reached, and a new switch sets the right answer's flag, so the game is won without naming anyone. Filed as #288. #272 stays open |
| 05:33 to 05:38 | The sky-islands prompt, made new (round e) | **Failed** after 276 seconds ($2.63): "the test player could not find the way to secret" in two missions. A new shape: a step that asks for a hidden stash the bot cannot reach, with no simpler form in the ladder, and a sentence that shows an internal word. Filed as #290. #169 stays open |

What this proves and what it does not:

- **Proven on the live build:** an easier boss by edit (#271) and a shopkeeper by edit (#264).
- **Not proven:** the mystery (#272: the fix serves new builds and edits on the section path; the edit of the stored game went another way, #288), the sky islands (#169, now #290), the boat world (#268), heroes of their trade (#273). The address had used its eight games for the day by 05:33, so the remaining prompts wait for 00:00 UTC on 18 December.
- **Last Ferry Out** is still published with its dead end. Stream K found why its mend did not pass (wave 5c, `docs/feedback/streams/k-wave5c.md`): the bot's road router priced the road through a gate the player had cut open like a road through a standing wall, took the shorter road and paced at the wall. A person could walk it. With the fix the game passes full verification locally with its stored mend. The fix is merged on the integration branch (`a7ac300ed`) and is not released yet; the republish by name waits for the owner's word, because it publishes a change line and an easier boss.

Wave 5c is out to three streams (briefs sent 05:34 and 05:42): L on #288, E on #289, K on #290. Spend after the release: $3.53 (four edit requests $0.90, the failed job $2.63).

## Milestone 5c (17 December, UTC)

Written by the lead at 06:43 UTC. The owner asked to wrap the round up at 05:44 UTC ("Republish Last Ferry, ... just wrap up quickly ... commit everything pretty soon").

**What it holds.** Stream K's wave 5c: the test player's road router reads the live world (`packages/verify/src/dynamic/open/roads.ts`, `nav.ts`). A road through a wall the player has cut open is a way again; a road whose line crosses a standing wall of two or more cells is no way for a walker, in every open world from its first route. Bot only: no simulation, generator or `@gen/spec` change, so no stored game plays differently for a person. Also the final report of the round (`FINAL-REPORT.md`) and one recorded count in a stored-games test (`packages/verify/src/stored-hidden-pickups.test.ts`: 33 hidden pickups in 24 stored games, after the three versions edited on the Milestone 5 build were kept).

**Gates** (tree `e5a07539`, then `a23f4cd8` = that tree with docs and the count):

| Gate | Result |
|---|---|
| Open-world acceptance at the stored version | 2 of 2 (05:42 to 05:45) |
| Open-world acceptance at version 3 | 2 of 2 (05:45 to 05:49) |
| Replay gate against `replay/m5-be9f3819.tsv` | 52 unchanged, 0 fixed, 0 broken, 0 missing (05:49 to 06:16) |
| CI on `fcd82b80` | 713 test files pass, 1 failed: the stored-pickup count, which moved because study bundles were added; re-recorded and run alone on `a23f4cd8` (2 of 2) |

**Release log.**

| UTC | Step |
|---|---|
| 06:21 | `main` `a23f4cd8` |
| 06:24 | AWS deploy success; health ok (storage aws, pipeline real, access code on, telemetry on) |
| 06:24 to 06:26 | Last Ferry Out checked by name (dry run, push `404952e0`): passes after a code repair in 39 s; the repair line and Teague's retune as stream K measured locally |
| 06:26 to 06:28 | Last Ferry Out republished by name on the owner's word (push `959b0035`): **version 2**, 67 s. The change line: "Scrap Heaps can now be gathered by hand, so you can always get Scrap." Teague: health x1.1 to x0.74, damage x1.3 to x1.12 |
| 06:29 | Live play of version 2 for 40 s: loads, no errors, the guide gives the next step, telemetry 204 |
| 06:30 | #279 closed |

The site was not redeployed for this release: nothing in it reaches the browser (the router is the test player's, the report is a document).

## The final release (17 December, UTC)

Written by the lead at 07:59 UTC.

**What it holds.**

| Part | From | What changes |
|---|---|---|
| The shop edit's leftovers (#289) | stream E, with four review fixes by the lead's reviewer | An edit's item text names the true seller; a conversation written for a name nobody has goes to the one character without one, and never a narrator's scene or a conversation something already opens; an unused new weapon is left out; "add a shopkeeper who sells X" is judged by code only when something is sold, against what was asked; the re-balance after an edit is told in one sentence; a request for a losing answer is no longer refused as impossible |
| A teleport into a sealed district (#290) | stream K | The cause of the sky-islands failure: a mission carried the player into a district that was still sealed, and a person could not get out either. New static error `open.teleport_into_seal` with a mend (the way opens with the mission that carries the player in); the finale seal counts where a choice is spoken; a `discover` step the test player cannot prove has a last simpler form; the creator's sentence names every `discover` target in the game's words |
| Workflow tidy | the lead | The triggers no longer name the round's branches |

**Left out:** stream L's fix for #288 (the mystery's edit). It was merged at `bd390830` and reverted at `c5be6d3a` after an independent review found that the new checks `accusation.bypass` and `accusation.pages` flag mysteries that play correctly and that the model-free mend can name the wrong culprit (details in #288). No `@gen/spec` change in this release.

**Gates.**

| Gate | Tree | Result |
|---|---|---|
| Typechecks verify, pipeline, server | `45bbb788` and `bd390830` | clean |
| Open-world acceptance, stored version and version 3 | `45bbb788` | 2 of 2 and 2 of 2 (06:46 to 06:54) |
| Replay gate against `replay/m5-be9f3819.tsv` | `bd390830` | 51 unchanged, 0 broken; the one changed line (round A's hotel, already failing, also `accusation.bypass`) comes from the code that was reverted. The release tree's packages equal `45bbb788` exactly |
| CI | `c5be6d3a` | 717 test files pass, 2 skipped (07:15 to 07:44) |

**Release log.**

| UTC | Step |
|---|---|
| 07:44 | `main` `c5be6d3a` |
| 07:46 | AWS deploy success; health ok |
| 07:47 to 07:55 | Check of all 19 published games (push `c90cfb25`): 15 pass as they are, 4 with new numbers, 0 after a code repair, 0 fail, 0 skipped; 1 with a known condition (Rain Ring Courier, `open.faction_shared_member`). Last Ferry Out passes as it is. Nothing published |
| 07:55 to 07:57 | Site deployed from `c90cfb25` |
| 07:58 | Live look: home, gallery, `/evals` and 23 linked pages, 26 in all, each 200 with no errors |

## Not in this release

- Minor and polish issues of round D left open on purpose: #274, #275, #276, #277, #282, #283, #284, #285, #286 (#286 would need an additive field in the simulation's state that says why a choice of upgrades was offered).
- The mystery's leftovers (`docs/feedback/streams/l-wave5.md`): the owner asks in the lobby while the win text says "at the Long Table"; the sixth clue has no step (the 16-stage limit); a game that plays in about a third of the length that was asked is not lengthened (needs a design).
- K's leftovers (`docs/feedback/streams/k-wave5.md`): the lagoon finale's first line names the wrong place for its giver; a change list can say a race "was removed" where it became a drive.
- A beekeeper and a human miner are not in the library; rich clothes with no trade word ("elegant woman, tall feathered hat") still pick by text score.
- Everything on the after-round list of `docs/feedback/MILESTONE-4.md` ("Not in this release") that this page does not name.
