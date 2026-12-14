# Root causes of the study's issues

One entry per GitHub issue of the playthrough study that began on 2026-12-14 (label `study-2026-12-14`), written by the stream that fixed it. Stream J owns this file's shape and checks every entry in round C by replaying the game that showed the defect. The games and their docs are in [2026-12-14/](2026-12-14/); the harness is described in [README.md](README.md).

An entry is complete only when all six lines are filled. "Check" must be something a machine runs that **fails on the old behaviour**: a test (file and name), a verify code, or a compile repair with its test. A fix without one is not done.

## Shape of an entry

```
### #<issue number>: <the issue's title>
- **Seen in:** <game slug(s)>, round <A|B>; severity <blocker|major|minor|polish>; area <package>
- **Symptom:** what the player saw, in one or two sentences.
- **Root cause:** the real cause in the code or the prompt, with file and function. Not the nearest symptom: say why the thing that should have stopped it (a verify check, a bot, a compile repair, a test) did not.
- **Fix:** what changed, with the commit.
- **Check:** the test, verify code or repair that now fails on the old behaviour, and where it lives.
- **Round C:** <filled by stream J: the replay or the regenerated game, and whether the defect is gone>
```

Group entries under the area headings below, in issue order. An issue that stays open gets an entry too, with "Fix: none" and the reason.

## pipeline

### #112: The progress list shows "Writing, casting and painting" running during playtesting and packaging
- **Seen in:** cannery-row, sky-shepherd, clockwork-mouse, round A; severity polish; area pipeline
- **Symptom:** while the game was playtested, repaired and packaged, the progress screen's first running stage stayed "Writing, casting and painting: Checking the game's text"; verify never got a duration.
- **Root cause:** `runPipelineDetailed` (`packages/pipeline/src/run.ts`) marked `fill` done at 72, then set it back to `running` at 74 for the text pass and never closed it; `verifyAndRepair` (`stages/repair.ts`) set `verify` and `repair` running and nothing set them done, so only the job runner's close at publish ended them. No test looked at the order of stage states over a run.
- **Fix:** `run.ts` marks `fill` done when the text pass ends, before verification, and closes `verify` and `repair` (when they ran) once playtests and repairs are over, from a per-run record of each stage's last status (`Run.stageStatus`). The server's fake pipeline and the web mock already ran their stages in order. Commit "pipeline: close the fill stage after the text pass, and verify and repair before packaging (#112)".
- **Check:** `packages/pipeline/src/run.test.ts`, "closes the fill before verification and leaves no stage running at the end (issue #112)": fill's last `done` comes after its last `running` and before the first `verify` update, every stage's last status is `done`, verify and repair end before publish starts. Fails on the old `run.ts` (fill running after its done).
- **Round C:**

## verify

## sim

## worldgen

## runtime

## assets

## web

## server

### #113: While the plan is written the progress screen shows 5% and every stage pending
- **Seen in:** ringside-couriers, round A; severity polish; area server
- **Symptom:** for 112 s while the plan was written, and 85 s while it was revised, the progress screen showed 5% with every stage pending and no note.
- **Root cause:** the real plan writer (`runPlanDetailed`, `packages/pipeline/src/plan.ts`) never called `host.progress`, and the server's `planPhase` (`packages/server/src/jobs/run.ts`) wrote nothing to the job's stages before it; only the build (`run.ts`) set `brief` running. The server's fake pipeline and the web mock did report "Writing the plan", so every test and the local site looked right: no test ran the plan phase with a plan writer that reports nothing.
- **Fix:** `planPhase` sets the design stage running at 8% with "Writing the plan" or "Revising the plan with your change" before it calls the pipeline; `runPlanDetailed` reports the same notes, "Writing the story" for an open world's bible, and "Plan ready" when done; the fake and the mock use the same revision note. The web's stage list already shows a running stage's note. Commit "server, pipeline: show the design stage running with a note while the plan is written (#113)".
- **Check:** `packages/server/src/review.test.ts`, "while the plan is written or revised the design stage runs with a note, even when the pipeline reports nothing (issue #113)" (a plan writer that reports nothing and waits; the job must show `brief: running` with the note; fails on the old `planPhase`, the job stays at 5%); `packages/pipeline/src/plan.test.ts`, "shows the design stage running with a plain note while the plan is written and revised (issue #113)".
- **Round C:**
