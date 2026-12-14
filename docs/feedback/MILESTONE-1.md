# Milestone 1: what goes to `main`, how it is checked, how it is undone

Written by the lead session while the final tips were being merged (2026-12-14, from 09:55 UTC), so that the push, the deploy and the checks after it can be followed by anyone who picks the round up. The log of what happened is in `docs/FEEDBACK.md`; this file is the plan and its results.

## What ships

Everything the streams handed in by the freeze and that passed the gates. By task of the owner's request:

| Task | What a person can do on the site after this deploy |
|---|---|
| 1 Evals | Open `/evals`: one leaderboard per category (cost, visual complexity, speed of generation, speed of combination, bugs, validity, judged quality) for the image models, the text models that draw, the models that pick and combine art and elements, and whole games. Runs of one or two repetitions are listed unranked; the three-repetition runs start on this tree once it is live |
| 2 Visuals, mechanics, controls | A vehicle is damaged in stages, smokes, burns, explodes with a blast and leaves a wreck. Driving coasts, glances off walls and pays for crashes. The design sheet has a controls editor; a finished game's creator can save new default controls; a player rebinds in the pause menu |
| 3 Revising | The creator of a finished game writes what to change, the game is edited in place and proved again, and the page says when it is done and what changed. Three edit prompts per game |
| 4 Study | Round A's fixes for regional games, open worlds, art picking and text. Round B (fifteen new games on this build) starts when it is live |
| 5 Gallery and references | Every finished game is published to the gallery (paged, 24 games a page). A new game is shown the art choices of similar published games (`PIPELINE_REFERENCES=art`, the default); stories, names and dialogue are always new |
| 6 Difficulty | The design sheet asks how challenging the game should be; verification plays the game with a model of a person of that level before handing it back; the card and the play page show the difficulty |
| 7 Play tracking | The player records anonymous play data (a switch in the pause menu; Do Not Track and Global Privacy Control are honoured) and a daily workflow turns it into aggregate files under `telemetry/` |
| 8 SubQ | Already live since 06:56 UTC (the switch) and 08:48 UTC (the fix for SubQ's pace) |

## What ships switched off, and why

| Switch | State | Why |
|---|---|---|
| On-foot feel changes in regional games and the overhead camera follow. By constant, as the mechanics stream read them from this tree: in `FEEL` (`packages/sim/src/feel.ts`) `aimAssistDeg: 0` (a soft lock in top view; built value 20) and `bossCalm: false` (no contact damage while a boss changes phase; it governs nothing else since the regional stream's boss fix); in `SIDE` (`packages/spec/src/tuning.ts`) `dashLedgeSnap: 0` (built 0.25), `ledgeSnap: 0` (built 0.2) and `wallJumpReach: 0.06` (the old reach; built 0.2); in `TOP` (same file) `knockbackHold: 0` (built 0.1) and `dashCooldown: 0.7` (the old value; tried 0.55); in `MOTION` (`packages/runtime/src/render3d/open/smooth.ts`) `overheadFollow: false` | off | With them on, eight recorded playthroughs changed and one stored boss fight could not be won (the wall-jump reach slowed the bot against it). Each built value is switched on by its own parity test (`packages/sim/src/parity/`), so the behaviour stays tested while off. Each goes on in Milestone 2, one at a time, the calm boss body first, bots first |
| Reference reuse beyond art (`PIPELINE_REFERENCES=all`: proven enemy set-ups and balance shown to the designer model) | off (`art` is the default) | The measurement with references on and off did not show games are better with it; one arm is being rerun |
| Gameplay elements for the default models | off, as before the round | Only the Savant preset uses them |
| Export of real play into `telemetry/` | runs daily from this deploy, on `main` only | The integrity fixes of code review 3 and of code review 5 are in this tree (one batch cannot invent sessions; one session counts each first-time event once and cannot set a game's medians); until people play, an export reads nothing and commits nothing. A run on any other branch is a dry run that writes nothing |
| The check for an open-world stage that passes in the step it begins (`playtest.open_stage_unplayed`) | a warning, not an error | The rule in the simulation is on: a talk, reach or law-escape stage needs the act after the stage begins. The check that reports a stage which is already true when it begins (something already held, a place the player already stands in) was an error for an hour: it cost most open-world jobs a second full playtest, flattened one stored game's finale and made a revision of an older open world end unproven. An error again in Milestone 2, once compile drops the common shapes itself |
| Pictures drawn for one game's missing states (`PIPELINE_STATE_IMAGES`) | off | The visual plan reports, for every game, which states and effects have art, which are derived from the base picture and which are missing; drawing the missing ones for one game is a paid step that waits for the evals' ranked runs |

Kill switches the owner can set as repository variables (they take effect at the next deploy): `REVISIONS=0` (the revise route answers 503 and the edit button is hidden), `OPEN_WORLDS=0`. The human stage of verification (`PIPELINE_HUMAN`), reference reuse (`PIPELINE_REFERENCES`) and play telemetry (`PIPELINE_TELEMETRY`) are read from the function's environment, which the stack does not pass yet: switching one of them off is a one-line change of its default and a deploy (about fifteen minutes).

## What is known not to be met

Written before the push so that nobody finds it out by playing. Each line has a number behind it and a place where it goes next; none of them makes a newly made game unwinnable as far as the gates can tell.

| What | The state, as measured | Where it goes |
|---|---|---|
| The Bit Bounce boss (row 6.2 of `ACCEPTANCE.md`) | The cause is found (balance multiplied the boss's health by 3.76 at the bot's pace) and the balance pass is now held to a model of a person. In the simulation the practised profile wins after re-balancing. In the real browser player a scripted player won 0 of 46 tries: 23 on the boss as it is live, 23 on the re-balanced one. The stream's reading of those tries: the re-balanced boss can be beaten by a player who keeps attacking about once a second while stepping out of the warned attacks, and not by one who attacks much less | People settle it on the live site after the deploy. G, Milestone 2: a floor for bosses on the hard setting and floors for tall bosses |
| A mystery told by talking (round A's detective prompt) | Three real-model runs of that prompt on today's code all shipped a husk: two places, one to three people, a quest of "talk, then reach", no accusation. The first full playtest fails on a logic fault that no geometry repair can mend, and the ladder goes down to its last resort. The creator is told what was cut; the game is not the one asked for | L, Milestone 2: the causes are fixed on a worker branch with tests; then one real-model run to see the whole game |
| `hotel-heron`, published in round A | Fails verification on the fault it was published with: its deciding choice decides nothing (issue #36). A new game with that fault is repaired at compile and blocked by verify | F says whether the republish path runs the compile repair or the game needs a revision by its creator |
| Stored open worlds | Ten stored open worlds (two of them study games on the live site) fail the new finale and key rules as stored: the last fight can be had before the story reaches it, a key opens nothing, or finishing the finale does not win. Each is repaired when it is rebuilt (the ladder's table in `streams/k-openworld.md`) | The two published ones are repaired by the republish after the deploy (lead, F) |
| New art for a state that has none (row 2.1) | The visual plan lists, for every game, which states have art, which are derived and which are missing. Drawing the missing ones for one game is proved on one real job and ships switched off (`PIPELINE_STATE_IMAGES`) | B, after the evals' ranked runs say which image model to pay for |
| The frames from the real player (row 4.1) | Two blind judges preferred the new picture in 73% and 74% of 192 pairs from the art audit. The 28 before and after frames taken in the real player are not judged blind | I, Milestone 2 |
| On-foot feel in regional games | Aim assist, the calm boss body at a phase change, the dash ledge pop, the wider wall-jump reach, the held knockback and the overhead camera follow are all off: with them on, eight recorded playthroughs changed and one stored boss could not be beaten | C, Milestone 2, one at a time, bots first |
| The guide's "door held shut by other enemies" step (review 5, h3) | Right when the foe asked for is in the player's own room. A foe that can be walked to in another room still loses the step to another room's shut door until the player enters its room: a detour of one step | K, Milestone 2, with a walking reach inside an area |
| The other review 5 findings ruled for Milestone 2 | g6 to g8, h6 to h12, e2, e9 to e11, e13, e15 and what is left of d3, d6 and d8; each is in `reviews/code-review-5.md` with its owner | The owners |
| A Savant game made through the live page and played (row 8.2) | Two Savant jobs finished on the live stack through the API; none was made through the page and played in a browser yet | A, after the deploy |
| New games on the code that ships (rows 4.2 and 9.1) | Round A's seven games were made on the old code. Round B (fifteen prompts) is made and played on this build | J, after the deploy |

## The gates

From `docs/FEEDBACK.md`, "Gates before every push to main". Results are filled in as each is run on the final tree; a gate that is not green is named, with the reason the push went ahead or did not.

| Gate | How | Result on the final tree |
|---|---|---|
| 1 CI | The integration branch's run for the pushed sha: typecheck, the whole suite, the Lambda bundles | Green on the pushed commit `a93d2e8e` at 12:45 UTC (run 49284845058: typecheck 1 min 44 s, tests 22 min 47 s, bundles). The run before it, on the code tree `065061ef`, failed only on the two open-world recordings named in the next row; the one commit between the two runs that touches code re-records them |
| Whole suite and typecheck, locally | `scripts/heavy.sh pnpm typecheck`, `scripts/heavy.sh pnpm vitest run` | On `065061ef`: typecheck clean; 5,825 tests passed, 2 failed, 7 skipped, 14 todo (450 files). The two failures are the open-world bot's recordings, which moved with the merged vehicle, traffic and survival changes; they were re-recorded once on this tree by their owner with a sentence each on what moved, and pass on the pushed commit |
| 2 Open-world acceptance | `GEN_OPEN_ACCEPTANCE=1 scripts/heavy.sh pnpm vitest run packages/verify/src/dynamic/open/open.acceptance.test.ts` | 2 of 2 on `065061ef` at 12:31 UTC (both reference games, seeds 1 to 5, the drill pass, the wanted-level probes); also 2 of 2 on the same tree with the re-record, run by the difficulty stream. It had failed twice on earlier trees of the morning, each time for a change in code the open-world bot shares; both are in the log |
| 3 Default path identity | `packages/pipeline/src/elements/identity.test.ts`; any re-recorded hash is named with the prompt change behind it | Passes in the whole suite on `065061ef`. The hashes re-recorded during the round are named in the commits that changed them (the difficulty question on the sheet, the controls, the reference and visual-plan lines); none was re-recorded after the freeze |
| 4 Replay gate | `scripts/replay-gate.sh run` and `compare` against `docs/feedback/replay/main-before.tsv`; every changed line explained in `docs/feedback/replay/README.md` | On `065061ef` at 12:18 UTC: 20 unchanged, 1 fixed, 11 broken, 3 changed. Each of the 14 is listed under "Accepted changes" there: ten stored open worlds under the new finale and key rules (two of them live study games, repaired by the republish), `hotel-heron` on the fault it was published with, and three already failing games whose reasons changed. No stored game fails a playtest it passed on `main` for a reason of the new code |
| 5 Combined browser flows | `scripts/flows.sh`: gallery, revise, evals, telemetry, difficulty, model, controls, state visuals | On `065061ef`, 11:58 to 12:33 UTC: gallery, revise, state, telemetry, difficulty, model and controls (18 of 18) pass in the combined run. The evals flow timed out on two page loads while the whole test suite ran on the same machine and passes alone on the same tree (21 of 21, 69 s): the development server compiling a page under load, not the pages. Rows in `FLOWS.md` |
| 6 Second reader | Code reviews 1 to 5 in `docs/feedback/reviews/`; no blocker open | Five reviews by readers who were given no stream's account of its own work. Every finding ruled "before the push" is fixed in this tree or, for one (review 5, h3), fixed in part and listed under "What is known not to be met". What each of parts g and h was fixed by and checked with is at the end of part h in `reviews/code-review-5.md` |
| 7 Infra and workflows read line by line | `ci.yml`, `evals.yml`, `logs-request.yml`, `ops-request.yml`, `pipeline-smoke.yml`, `telemetry-export.yml`, `deploy-aws.yml`, `infra/ops-plan.mjs`, `infra/deploy.sh`, `infra/stack.yaml` | Read on `94597357` and at the revise merge: one hardening made (the log workflow gives its keys to the one step that reads logs); the stack gains one parameter (`Revisions`, default 1). Read again on the pushed tree for everything that changed since: the `REVISIONS` variable passed through the deploy, the telemetry export limited to `main` (the job, the write flag and the commit step), comments. What the push itself starts is listed under "The push" |
| Contract | The audit in `docs/feedback/CONTRACT.md`, repeated on the final tree | Three passes; nothing in `packages/spec` changed after the third (checked by diff). Every change of the round to `@gen/spec` is additive and every new field on a game, job or record is optional |
| Site build | A preview deployment of the final tree builds (`scripts/deploy-vercel.sh --preview`) | Built at 12:10 UTC from the code of the pushed tree (the export leaves `docs/` and `library/` out, so the documents committed after it do not change what was built) |

## The push

1. `main` is merged into the integration branch first. `main` holds only the SubQ fix series, which the integration branch already has through the evals stream with later changes on top: a trial merge showed no file where `main` has something the branch lacks (five files conflict, and in each the lines only `main` has are older versions of lines the round changed). The merge therefore records `main` as merged and keeps the branch's tree; this is checked again at the time of the push in case `main` moved.
2. `evals/request` has no run line; `packages/pipeline/smoke-request` names no branch; `infra/ops-request.json` is unchanged (so the push starts no ops run).
3. The push to `main` starts: the AWS deploy (it touches `packages/`, `infra/`, `library/`), CI, and one telemetry export (the push adds `telemetry/export-request`; with no play stored it reads nothing and commits nothing). It also starts one run of the log workflow, because the push adds `.github/ops/logs-request.json` with the last request stored in it (how often the visual check ran on live jobs in the last day): read-only, at most 300 masked lines.
4. When the deploy's annotations and `/api/health` are good, the site is deployed with `scripts/deploy-vercel.sh` (production) from the same commit.

What the push of 12:46 UTC started: the AWS deploy, CI and the log run. **No telemetry export started**, although the push adds `telemetry/export-request`: the push changes 3,128 files and the request file is the 3,126th of them, and the path filter of a workflow does not read a list that long to its end (GitHub documents a limit of 300 files; why the deploy's own filter still matched is not established). Nothing is lost by it: with no play stored the run would have read nothing. The daily run at 05:17 UTC and a new dated line in the request file both start one, and the telemetry stream asks for the first when it has a scripted session to export.


## The deploy, as it went

| When (UTC) | What | Result |
|---|---|---|
| 12:46 | `a93d2e8e` pushed to `main` (from `f6758bc6`, a fast-forward) | accepted |
| 12:47 to 12:49 | AWS deploy (run 49289585247) | success: the stack update, the library sync, the live health step and the outputs step; `infra/outputs.json` did not change, so `main` did not move. Annotations: the SubQ key is present and the Savant choice is on |
| 12:48 | `/api/health` on the live API | `ok`, storage `aws`, pipeline `real`, the access code on, `models: ["savant"]`, and `telemetry: true`, which the old build did not report |
| 12:47 | The log run the push started | success; 0 matching lines, as expected: the line it looks for is printed by the new build only |
| 12:50 to 12:52 | Site deploy, production, from the same commit | success. `/`, `/gallery`, `/gallery?page=2`, `/evals`, the five suite pages, `/evals/method` and a play page (`/g/<id>`) answer 200 |
| 12:53 | Round B started on the live site | the first eight games through the site's own pages from the lead's machine, the other seven from the revise stream's machine |

## Checks on the live site, and who runs them

| Check | Who | Proves (rows of `ACCEPTANCE.md`) |
|---|---|---|
| `/api/health` and the deploy's annotations | lead | 9.4 |
| `/evals` answers and shows the stored results | lead, A (the model-choice flow against the live site) | 1.3, 8.3 |
| A controls save and then a revision on `drowned-archive`, a round A game stored before the deploy | J (it holds round A's edit tokens) | 2.6, 3.1 to 3.3, and that old games take the new features |
| Heat Run replayed with the wreck scenario in three cameras, frames before and after | J | 2.2 |
| The republish check of every published game on this build (`"republish": "all"` in `infra/ops-request.json`, a check that never publishes) | lead pushes, F reads | old games still verify, and which do not |
| One Savant game with the model shown on its page | A | 8.2, 8.3 |
| One live job's human-stage timings from the worker log (a logs request) | lead, G | 6.1, and that the stage fits in the worker's time |
| A game made on the live site appears in the gallery with no further step | J (round B's first game) | 5.1 |
| Play data arrives: a scripted session is stored and kept apart from human play | H | 7.1 to 7.3 |

## Undoing it

- The previous `main` is `f6758bc6`. If generation or play breaks on the live site and the cause is not found in minutes: revert the merge commit on `main` (`git revert -m 1 <merge>`), push, and the deploy puts the old code back in about fifteen minutes; then the site (`scripts/deploy-vercel.sh`).
- Data written by the new code is readable by the old: every new field on a game, job or record is optional (`CONTRACT.md`). Games made while Milestone 1 was live keep playing after a rollback; their revision history and saved controls are ignored by the old code, not lost.
- Revisions alone can be switched off without a rollback (`REVISIONS=0`, owner).
