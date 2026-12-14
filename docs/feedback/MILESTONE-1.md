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
| 5 Gallery and references | Every finished game is published to the gallery. A new game is shown the art choices of similar published games (`PIPELINE_REFERENCES=art`, the default); stories, names and dialogue are always new |
| 6 Difficulty | The design sheet asks how challenging the game should be; verification plays the game with a model of a person of that level before handing it back; the card and the play page show the difficulty |
| 7 Play tracking | The player records anonymous play data (a switch in the pause menu; Do Not Track and Global Privacy Control are honoured) and a daily workflow turns it into aggregate files under `telemetry/` |
| 8 SubQ | Already live since 06:56 UTC (the switch) and 08:48 UTC (the fix for SubQ's pace) |

## What ships switched off, and why

| Switch | State | Why |
|---|---|---|
| On-foot feel changes in regional games (aim assist, the calm boss body, the dash ledge pop, the wider wall-jump reach, the held knockback) and the overhead camera follow | off | With them on, eight recorded playthroughs changed and one stored boss fight could not be won. Each goes on in Milestone 2, one at a time, bots first |
| Reference reuse beyond art (`PIPELINE_REFERENCES=all`: proven enemy set-ups and balance shown to the designer model) | off (`art` is the default) | The measurement with references on and off did not show games are better with it; one arm is being rerun |
| Gameplay elements for the default models | off, as before the round | Only the Savant preset uses them |
| Export of real play into `telemetry/` | runs daily from this deploy, on `main` only | The integrity fixes of code review 3 and of code review 5 are in this tree (one batch cannot invent sessions; one session counts each first-time event once and cannot set a game's medians); until people play, an export reads nothing and commits nothing. A run on any other branch is a dry run that writes nothing |
| The check for an open-world stage that passes in the step it begins (`playtest.open_stage_unplayed`) | a warning, not an error | The rule in the simulation is on: a talk, reach or law-escape stage needs the act after the stage begins. The check that reports a stage which is already true when it begins (something already held, a place the player already stands in) was an error for an hour: it cost most open-world jobs a second full playtest, flattened one stored game's finale and made a revision of an older open world end unproven. An error again in Milestone 2, once compile drops the common shapes itself |
| Pictures drawn for one game's missing states (`PIPELINE_STATE_IMAGES`) | off | The visual plan reports, for every game, which states and effects have art, which are derived from the base picture and which are missing; drawing the missing ones for one game is a paid step that waits for the evals' ranked runs |

Kill switches the owner can set as repository variables (they take effect at the next deploy): `REVISIONS=0` (the revise route answers 503 and the edit button is hidden), `OPEN_WORLDS=0`. The human stage of verification (`PIPELINE_HUMAN`), reference reuse (`PIPELINE_REFERENCES`) and play telemetry (`PIPELINE_TELEMETRY`) are read from the function's environment, which the stack does not pass yet: switching one of them off is a one-line change of its default and a deploy (about fifteen minutes).

## The gates

From `docs/FEEDBACK.md`, "Gates before every push to main". Results are filled in as each is run on the final tree; a gate that is not green is named, with the reason the push went ahead or did not.

| Gate | How | Result on the final tree |
|---|---|---|
| 1 CI | The integration branch's run for the pushed sha: typecheck, the whole suite, the Lambda bundles | |
| 2 Open-world acceptance | `GEN_OPEN_ACCEPTANCE=1 scripts/heavy.sh pnpm vitest run packages/verify/src/dynamic/open/open.acceptance.test.ts` | |
| 3 Default path identity | `packages/pipeline/src/elements/identity.test.ts`; any re-recorded hash is named with the prompt change behind it | |
| 4 Replay gate | `scripts/replay-gate.sh run` and `compare` against `docs/feedback/replay/main-before.tsv`; every changed line explained in `docs/feedback/replay/README.md` | |
| 5 Combined browser flows | `scripts/flows.sh`: gallery, revise, evals, telemetry, difficulty, model, controls, state visuals | |
| 6 Second reader | Code reviews 1 to 5 in `docs/feedback/reviews/`; no blocker open | |
| 7 Infra and workflows read line by line | `ci.yml`, `evals.yml`, `logs-request.yml`, `ops-request.yml`, `pipeline-smoke.yml`, `telemetry-export.yml`, `deploy-aws.yml`, `infra/ops-plan.mjs`, `infra/deploy.sh`, `infra/stack.yaml` | Read on `94597357` and at the revise merge: one hardening made (the log workflow gives its keys to the one step that reads logs); the stack gains one parameter (`Revisions`, default 1) |
| Contract | The audit in `docs/feedback/CONTRACT.md`, repeated on the final tree | |
| Site build | A preview deployment of the final tree builds (`scripts/deploy-vercel.sh --preview`) | |

## The push

1. `main` is merged into the integration branch first. `main` holds only the SubQ fix series, which the integration branch already has through the evals stream with later changes on top: a trial merge showed no file where `main` has something the branch lacks (five files conflict, and in each the lines only `main` has are older versions of lines the round changed). The merge therefore records `main` as merged and keeps the branch's tree; this is checked again at the time of the push in case `main` moved.
2. `evals/request` has no run line; `packages/pipeline/smoke-request` names no branch; `infra/ops-request.json` is unchanged (so the push starts no ops run).
3. The push to `main` starts: the AWS deploy (it touches `packages/`, `infra/`, `library/`), CI, and one telemetry export (the push adds `telemetry/export-request`; with no play stored it reads nothing and commits nothing).
4. When the deploy's annotations and `/api/health` are good, the site is deployed with `scripts/deploy-vercel.sh` (production) from the same commit.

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
