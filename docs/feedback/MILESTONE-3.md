# Milestone 3: the closing release of the feedback round

Written by the lead on 16 December 2026. Milestone 2b went live at 07:01 UTC that day (`docs/feedback/MILESTONE-2B.md`). This release holds the second wave of fixes from the study of round C's games and what the edits on the 2b build showed. It is the last release of the round.

## What it holds

| Part | From | What changes |
|---|---|---|
| The rooms of a boss's region are judged (#260) | stream G, `7063ef5b` | The test player's falls in a boss's region outside the fight count as falls in a place like any other, and only that region's own enemies are eased, never the boss's numbers or what it summons. The balance bot does the same. Easing only, never harder |
| A race stays a race (#248) | stream K, `2a446ac8` | Compile no longer turns a race that finishes off the roads into "reach the place": it finishes at the open district's place beside it, with its timer. A mission whose words say "race" with no race stage is an error (`open.race_not_raced`) that the pipeline repairs by rewriting the words; a race the bot finishes within five seconds of its start is an error (`playtest.open_race_short`) |
| No fighting means no ramming (#251) | stream K, `2a446ac8` | In an open world whose weapons are all of kind `none`, the player's vehicle hurts nobody and the law answers a driver with its cars only. Every other game is untouched |
| Evals: no rank on one item | stream A, `e20cb7ab` | A column that stands on a single item is shown with its spread and never ranked. The columns that exist only for shipped games are ranked over the games every compared line-up shipped. A run's newest record is chosen by its date. The evals request file runs only on the branch it names (`@branch <name>`), like the smoke request |
| The study's records | stream J, `aad60edf` | The edits on the 2b build in the three games' documents, issues #263 to #266, and Bit Bounce version 3 played live from the saved boss state: no hit from the body at rest (version 2: 185 of 216 hits) |
| Repo instructions | lead | `CLAUDE.md` and `AGENTS.md` from the reviewed closing draft: simulation versions, the guide rule, the edit rules, the checks before a release, the request files |
| Edits are judged on what they changed (#263 to #265) | stream E, `10d68c91` | A line the edit did not write, which the edited game makes untrue, is rewritten by the text pass and listed in the change list ("Rewrote ..., which the change had made untrue"), or stays as published; it never stops the edit. A fault in the edit's own new line is corrected by the text pass first ("Corrected ... so it says what the game does"); only a promise the game cannot keep at all still stops it. A request about how a place looks, which adds, removes or reworks nothing, is a look edit on the stored game. In an open world the points of interest that compile places from the missions follow a request about missions |
| A race over within seconds has a rung (#248) | stream K, `70b6975e` | `settleShortRaces` in the open-world ladder answers `playtest.open_race_short`: the stage becomes a drive to its finish with no clock, or is dropped like an unplayed stage when the finish is not on the open map |

## Contract

Nothing in `@gen/spec` changes. Verification gains two codes, both errors: `open.race_not_raced` (static, repaired in code) and `playtest.open_race_short`.

The rule for worlds without fighting (`packages/sim/src/open/core/peace.ts`) is read by the simulation for every open world, stored ones included. It ships on under the rule from Milestone 2 (F2): no stored game loses a playtest with it. One published game is such a world, the racing game of round C; its playtests are unchanged and its fault (38 patrol officers run over in one drive) is what the rule removes.

A published game can now fail the plain check on `open.race_not_raced` while the republish check passes it after rewriting the words: the racing game does (one line). It is republished after the release so that its text says what the stage asks.

## Gates

| Gate | Tree | Result |
|---|---|---|
| Typecheck of sim, verify, pipeline, evals, web | `bf088dee` | clean |
| Tests of what the merges touch | `bf088dee` | verify human and balance 27 files, 204 tests; evals and the site's evals code 24 files, 191 tests; the racing fixes 39 files, 440 tests: all pass |
| The evals browser flow on a local site | `890898ec` | 26 steps pass |
| The racing game's bundle through the republish check | `bf088dee` | passes after one line of text is rewritten; four seconds to spare on its tightest timer |
| Published replay | `bf088dee` | the same outcomes for all eight older games as on the 2b tree; in The Drowned Archive two playtests finish sooner (253 s to 208 s, 447 s to 398 s), the effect of #260 easing the rooms of a boss's region |
| Reverify of the eight older published games | `bf088dee` | 8 of 8; every boss and balance line identical to the 2b run |
| Replay gate against `m2b-62ce821a.tsv` | `bf088dee` | 46 unchanged, 0 fixed, 1 broken, 0 missing, 1 changed (`docs/feedback/replay/m3-bf088dee.tsv`). Broken: the racing game on `open.race_not_raced`, the static check #248 asks to fail on that bundle; no playtest is lost and the republish check repairs the words. Changed: a stored frontier game that already failed gains `playtest.open_race_short` |
| CI (the whole suite and every typecheck) | `bf088dee` | green |
| Stream E's edit fix | `4bd69952` | pipeline typecheck clean; the revise suites 28 files, 252 tests pass (6 skipped); the identity test and the server's tests 27 files, 301 tests pass. The browser flow for edits was not run again: nothing in the site or the server changed |
| Stream K's ladder rung | `589f108a` | pipeline typecheck clean; the stage suites 40 files, 306 tests pass, among them `short-race.test.ts`, which plays the stored frontier game's mission to its end after the rung |
| What changed after `bf088dee` | `589f108a` | `packages/pipeline/src/revise/`, `packages/pipeline/src/stages/open-ladder.ts`, their tests and documents. Nothing in the simulation, the generator, verification, the contract, the player, the server or the site, so the published replay, the reverify and the replay gate above stand for the tree that ships |
| Open-world acceptance run | `589f108a` | 2 of 2 pass (202 s) |
| CI (the whole suite and every typecheck) | `13a8c6ea` | green: 665 test files, 7,413 tests pass. The commits after it change documents, the ledger, the request files of the confirming round (`scripts/study/rounds/d/`) and the test that reads them (24 tests pass) |

## What is not proven

- The Patrol Spotter loss that stopped both edits of the racing game could not be reproduced with the stand-in models (their rewrite kept the enemy). The test builds that state by hand from the stored bundle. The live proof is a content edit on the racing game after the release, when the day's edit allowance is back.
- The two Tide Knight edits were not replayed after the fix; the same live proof covers the shop edit.
- A whole build that reaches the ladder from a short race and ends proved: the test proves the ladder step and the mission after it, not the build loop from start to end.
- Left as seen: the change list of an edit can say "beats changed" for a district, which is not a creator's word. Why the simulation's lengthening of short races leaves the frontier game's route at 19 tiles was not looked into.

## Release log (16 December 2026, times in UTC)

| Time | Step | Result |
|---|---|---|
| 09:22 | Push to `main` (`b1fbf254`, 46 commits after `5eba06be`; ancestry checked) | accepted |
| 09:24 | AWS deploy | green; the API's health: storage aws, pipeline real, access code on, models `savant`, telemetry on |
| 09:25 to 09:31 | Check of every published game, in a push of its own (`464fbe09`), read from the job's log | 15 games: 1 passes as it is, 9 pass with new numbers, 5 pass after a code repair, 0 fail, 0 skipped; 1 of those passes with known conditions (Rain Ring Courier, as before). Nothing was published. The racing game is one of the five code repairs, as expected |
| 09:32 to 09:33 | Site deployed from `464fbe09` | done |
| 09:34 | Live look | home, gallery (15 cards), `/evals` and its 23 linked pages answer 200 with no console error and no failed request |
| 09:35 to 09:37 | Live play | the racing game and the roguelite start and play; the play-data request is accepted (204) |
| 09:37 to 09:38 | The racing game republished (`4375cc00`) | version 2, after a code repair. In the live bundle every mission whose words say "race" now has a race stage; the finale no longer tells the player to race where no stage is a race (#248) |
| 10:07 | CI on `main` (`4bcfefb9`: the released code and the release records) | green |
| 09:42 to 09:50 | The tracker reconciled by the study stream (`docs/study/TRACKER.md`) | 50 issues have their fix live and are ready to close; the stream's first close was refused by its session's permission check, so none was closed and the lead did not close them another way. The owner decides |
| 10:51 to 10:53 | The owner's answer: "yes close issues" | the lead closed all 50, each with a comment naming its fix and milestone |

The site's plain health address answers scripted requests with the host's bot check; the API's own address (`infra/outputs.json`) is the one to read after a deploy.

## Confirming on the live site (17 December)

The day's allowances on the live site (eight games and twelve edit requests per address) were spent on 16 December by round C and the edits. The confirming round (`scripts/study/rounds/d/`) runs after they reset: seven new games (two of them the round B jobs that failed to build, #169 and #170) and the three edits that the 2b build refused. Its results are added here and in `docs/study/2026-12-17/`.

## Not in this release

- #250: the racing game hands the player the fastest car at each start line. Compile writes that gift itself; taking it away puts the timed races into the starting car, so every timer and proof would need another look.
- #220 and #221 (a new chain of rooms on every run; a choice after every room), #223 and #181 (guide steps that need the replay gate on the whole tree and a small push planner), the generator half of #229, #225, #230.
- The law ranks of a world without fighting written as vehicles, and speeding as a crime: new vocabulary.
