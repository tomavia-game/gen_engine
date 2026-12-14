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

### #33: Finishing the finale does not win: Woolwind then asks for a boss fight
- **Seen in:** sky-shepherd, round A; severity blocker; area pipeline (with verify)
- **Symptom:** the last mission ended, the game went on, and the guide asked for a boss fight the mission never mentioned; the bot lost it. A "no fighting" game could not be won without fighting.
- **Root cause:** `compileWith` in `packages/pipeline/src/compile/compile.ts` ("win and lose") pointed an open world's win at its finale only when the model had written kind `quest`; a model-written `boss` (or `flag`) win was kept even though the finale never fought that boss. Nothing stopped it because no static check tied `spec.win` to the finale, and `playMission` (`packages/verify/src/dynamic/open/playtest.ts`) counted "finale quest done" as the mission passing without ever reading `state.mode`.
- **Fix:** `ce3952a`. Compile: an open world is won by finishing its finale; a boss win is kept only when defeating that boss is the finale's last stage; a game with combat `none` gets no boss stage added. Verify: `open.win_not_finale` (error). Playtest: a finale passes only when the game is won after it. Repair: `winFix` before any model round.
- **Check:** `packages/verify/src/dynamic/open/win.test.ts` ("a win the finale does not bring about": outcome was `done` before); `packages/verify/src/open/mutations.test.ts` (three `win:` cases, code `open.win_not_finale`); `packages/pipeline/src/compile/open.test.ts` ("an open world's win is its finale whatever kind was written"); `packages/pipeline/src/stages/open-ladder.test.ts` ("the win follows the finale"). On the shipped bundle: `staticCheck` now reports `open.win_not_finale`, and `winFix` turns the win into the finale quest.
- **Round C:**

### #34: An arctic survival world fails to build; the stand-in passes only by flattening the tool ladder
- **Seen in:** ice-shelf, round A; severity blocker; area pipeline (with sim and the bot)
- **Symptom:** the live job failed after 583 s; the same prompt on stand-in models passed only after every tool tier was set to 0, a mission was cut and the mast repair that ends the story became a bird fight.
- **Root cause:** not the tool ladder (it was consistent: each pick was craftable below its seal). The models gave the finale's stage 4 a `win` action in `then`; compile then appended the boss stage after it ("main quest never asked for the final boss", `compile.ts`), so the win ended the game before the stage the solver had to reach: `win.unreachable`. The error names no block, and `stripStatic` (`packages/pipeline/src/stages/open-ladder.ts`) fell through to "every natural block" and flattened all four tiers, which cured nothing; the plain finale hid the fault. Three more faults then cost missions: a delivery to a door (the sim takes items only at people and altars, while verify accepted any usable object), a fish whose only lake lay beyond the bot's shore search, and a bed written `hidden: true` that the night guide sent the player to although it takes no press.
- **Fix:** `170db22` (`finaleOnlyWins`: a win action never comes before the finale's last stage; deliveries go to the altar that takes the item or to the giver; verify reports a delivery to a non-altar object), `61c434d` (`compile/open/tiers.ts`: the ladder is played forward and lined up one change at a time; `stripStatic` lowers only what a missing tool's chain lacks or one named block by one tier, never everything), `d0cbbae` (hidden beds are not offered; the bot looks for water across the map).
- **Check:** `packages/pipeline/src/compile/open/stages.test.ts` (the finale win action, the delivery), `packages/pipeline/src/compile/open/tiers.test.ts` (a ladder authored out of line compiles winnable with every tier kept; fails with the alignment off), `packages/pipeline/src/stages/open-ladder.test.ts` (an unreachable win unrelated to tools changes no tier), `packages/sim/src/open/core/night.test.ts` (the hidden bed), verify `mutations.test.ts` (delivery to a door). Replayed offline from the stored stand-in run: `replay.ts --ladder` passes on the first full run in 44.5 s with all four tiers, all five regions and all eleven missions (before: six full runs, no tiers, a mission and the mast repair lost).
- **Round C:**

### #45: A build that cannot be proven spends ten minutes and the whole model budget before it fails
- **Seen in:** ice-shelf, round A; severity major; area pipeline
- **Symptom:** the last model call ended four and a half minutes before the failure; $2.12 for no game.
- **Root cause:** verification runs only on the complete spec (`runPipelineDetailed`, `packages/pipeline/src/run.ts`); nothing looks at the tool ladder when districts, blocks, tools, recipes and seals first exist (the preview compile after the skeleton and crafting stages).
- **Fix:** part, `61c434d`: the job now carries a note from that preview ("tool ladder before the fill: whole" or what is out of reach), at no model cost, and compile mends the ladder there. Not done: re-asking the crafting stage or failing early when the preview's solver finds no win (it adds a prompt path; measured saving on this game about a quarter of the spend and four minutes). Stays open for that part.
- **Check:** `packages/pipeline/src/compile/open/tiers.test.ts` (`ladderNote`).
- **Round C:**

### #41: Promised seals are not built: the final area is open from the start, keys and bells open nothing
- **Seen in:** ringside-couriers (and the idle keys of sky-shepherd and cannery-row), round A; severity major; area pipeline (with verify)
- **Symptom:** the Governor's Spire stood open from the first minute, the Spire Keycard opened nothing, and a fresh game was won in 130 s without a mission (the win was a flag a lever in the Spire set).
- **Root cause:** nothing in compile seals a special region. `sealPromised` (`packages/pipeline/src/compile/open/seals.ts`) only seals open districts, and only when a mission's description says it opens one; the model gave the Spire a keycard and an `spire_open` flag and no gate on the connection, and compile kept that. Verify reported `item.key_unused` and `flag.unused` as warnings, which never block, and no check asked whether the place the story ends in can be entered before the story. The win, a flag set outside the finale, made the open door fatal (see #33).
- **Fix:** `74efd52` (and `ce3952a` for the win). `finaleSeal` in `packages/verify/src/open/finale.ts` decides which gate belongs on the way into the special region the finale ends in (the idle key a story mission hands out or has the player craft, else the idle flag a story mission sets for the place, else the mission before the finale) and when the place is open on purpose (another mission needs it). Verify: `open.finale_open` and `open.key_opens_nothing` (errors). Compile: `sealFinale` applies it; a key that still opens nothing becomes a plain story item. Repair: `gateFix` before any model round.
- **Check:** `packages/verify/src/open/mutations.test.ts` ("the finale's region with its gate gone", city and survival; "a key no gate names"); `packages/pipeline/src/stages/open-ladder.test.ts` ("gates that gate", three cases). On the shipped bundle: `open.finale_open` is reported and `gateFix` shuts the way from Neon Mile into the Governor's Spire behind `spire_keycard`; the solver still finds the win.
### #48: Job.changes says what a mission is now, not what was lost; some cuts are not listed
- **Seen in:** ringside-couriers, sky-shepherd, clockwork-mouse, drowned-archive, pumpkin-watch, round A; severity major; area pipeline
- **Symptom:** the creator's change list was empty for The Drowned Archive although the ladder removed every lock and the puzzle, empty for Straw Sentinel although its boss was renamed, and silent in Tick Tock Climb about three characters, both beetles, every jump and hazard section and the boss's softening.
- **Root cause:** `creatorChanges` (`packages/pipeline/src/stages/changes.ts`) compared only checklist results, regions, quests and mission stages between the game as written and the game that ships; it never looked at gates, locked doors, puzzles and other beats, layouts, characters, bosses, enemy behaviours, weapons or the steps of non-mission quests, so the ladder steps open, trim, plain, layouts, softer, bare and spine changed those without a line. The protected-names pass ran inside `build()` (`stages/repair.ts`) before the "authored" spec was taken, so the rename was invisible to the comparison and only counted as an info issue. `changes.ts` had tests only for the cases it named.
- **Fix:** `stages/changes-lost.ts` adds, from the two specs: each opened lock ("The way to "X" no longer needs the Brass Key: it was opened to make the game playable.", one line per lock, door objects and key-door beats on the same way folded in, many locks as one line); per place, the parts it lost, a simpler layout and a smaller size; characters, bosses and enemies cut; a boss made easier (health, attacks, fight stages); enemies that lost their own moves; a weapon added to a game written without fighting; hidden things shown; quest steps lost or counts lowered (non-mission quests). `build()` records the names the protected-names pass changed (`Built.names`, `namedRenames`), and the list says "The boss now called "Y" was renamed, because the name first written for it belongs to an existing game." without printing the protected name. Not changed here: the mission-stage sentence (what a mission lost rather than its new stages, and the "caught or grown" note on a collect-then-deliver mission) is stream K's, and the checklist line "Cut to make the game playable: No fighting: ..." still reads as a double negative. Commit "pipeline: the creator's change list names locks opened, parts of places, cast, fights and renames (#48)".
- **Check:** `packages/pipeline/src/stages/changes.test.ts`, "the creator's change list names what the ladder took (issue #48)": the open step's line per lock (regional key and ability gates, open-world tool and flag gates), many locks as one line, a rename line that does not repeat the protected name, trim and layouts per place, a softer boss, plain enemies and an added weapon, the spine's characters and lost quest steps, and no lines for an untouched game. Every case fails on the old `changes.ts` (no line).
- **Round C:**

### #112: The progress list shows "Writing, casting and painting" running during playtesting and packaging
- **Seen in:** cannery-row, sky-shepherd, clockwork-mouse, round A; severity polish; area pipeline
- **Symptom:** while the game was playtested, repaired and packaged, the progress screen's first running stage stayed "Writing, casting and painting: Checking the game's text"; verify never got a duration.
- **Root cause:** `runPipelineDetailed` (`packages/pipeline/src/run.ts`) marked `fill` done at 72, then set it back to `running` at 74 for the text pass and never closed it; `verifyAndRepair` (`stages/repair.ts`) set `verify` and `repair` running and nothing set them done, so only the job runner's close at publish ended them. No test looked at the order of stage states over a run.
- **Fix:** `run.ts` marks `fill` done when the text pass ends, before verification, and closes `verify` and `repair` (when they ran) once playtests and repairs are over, from a per-run record of each stage's last status (`Run.stageStatus`). The server's fake pipeline and the web mock already ran their stages in order. Commit "pipeline: close the fill stage after the text pass, and verify and repair before packaging (#112)".
- **Check:** `packages/pipeline/src/run.test.ts`, "closes the fill before verification and leaves no stage running at the end (issue #112)": fill's last `done` comes after its last `running` and before the first `verify` update, every stage's last status is `done`, verify and repair end before publish starts. Fails on the old `run.ts` (fill running after its done).
- **Round C:**

## verify

### (no issue number: replay gate) The open-world bot softlocks in a room that opens when it is clear, and in a special region it strayed into
- **Seen in:** stored games `flesh-b/make_gta.json` and `flesh-c/make_gta.json` seed 9153 (finale), `flesh-d/make_minecraft.json` seed 9153 ("Bring Nell Home", chained); found by stream C's replay gate runs; area verify (with sim's guide)
- **Symptom:** the gate's verdict on these games flipped with any small timing change: the bot stood in a room whose door opens when the room is clear, one enemy that was no objective target still alive in it, and reported "no walkable path" to the guards next door; in the other game it walked into the finale's den while hunting and stood there.
- **Root cause:** `OpenBot`'s hunt goal (`packages/verify/src/dynamic/open/bot.ts`) only fought the refs the stage names; the guide (`Planner.hunt`, `packages/sim/src/guide/plan.ts`) pointed through the wall at a wanted foe and never said the door opens on clear, so a person was as stuck as the bot. The director's fallback (`director.ts`) went "back outside" only from `int_` interiors, not from a special region. The den was open at all because its key opened nothing (#41).
- **Fix:** `c9ad54a` (the hunt sweeps whatever is hostile after finding no way to its targets), `3e8d6a2` (a strayed hunt goes back out), and `d37d701` ("Defeat the enemies here." with the reason "The door opens when the enemies nearby are defeated.").
- **Check:** `packages/verify/src/dynamic/open/sweep.test.ts` (the stored finale: softlock at 57 s before, done now), `packages/sim/src/guide/guide.test.ts` ("a door held shut by enemies that are not the ones asked for").
- **Round C:**

## sim

## worldgen

## runtime

## assets

## web

## server

### #47: A failed job says only "Something went wrong"; a cut game keeps no build record
- **Seen in:** clockwork-mouse, ice-shelf, round A; severity major; area server
- **Symptom:** the arctic job failed after ten minutes with the generic sentence and no reason, ladder record or verify report; Tick Tock Climb shipped cut to one boss arena and nothing of the game as written or of the ladder's runs was kept, so why the places were cut could not be found out.
- **Root cause:** `runJob` (`packages/server/src/jobs/run.ts`) kept only `out.bundle`, `out.cost` and `out.changes` of a finished run and only a generic message of a failed one; `runPipeline` (`packages/pipeline/src/run.ts`) dropped the `debug` that `runPipelineDetailed` returns (notes, sections, ladder), and the `detail` a `PipelineError` carries (notes, ladder, issues, sections) was only logged. No contract field carried a build record and no test asked for one to be stored. (The failure reason on the job, `Job.failure`, was added earlier by the stream lead.)
- **Fix:** additive `PipelineOutput.record?: BuildRecord` in `@gen/spec` (`pipeline.ts`); `runPipeline` fills it from the run (`buildRecordOf`: report, repair rounds and ladder, notes, timings, cost breakdown, text counts, the authored sections). The server keeps one record per job, finished or failed (`jobs/record.ts`): the pipeline's record, or a typed read of the error's `detail` (`failureDetail`), plus the job's failure, changes, cost and seconds, capped at 350 KB by dropping the largest parts first, never failing the job. It is stored with the job records (`Storage.putBuildRecord`: local `db/builds/<jobId>.json`, a DynamoDB item `build#<jobId>` on AWS), not in the bucket, because the CDN serves every bucket key. `docs/OPERATIONS.md` says where it is and how to read it. Commit "server, pipeline, spec: keep a build record for every finished or failed job (#47)".
- **Check:** `packages/server/src/jobs/record.test.ts`, "the build record (issue #47)": a finished job and a failed job (fake pipeline "unplayable", a `PipelineError` with detail) each leave a record with the report or the ladder, issues and the game as written; a crash leaves the failure; the record is not reachable through `/api/files/` and not under `files/`; the cap holds. `packages/server/src/storage/aws.test.ts` (the record is a table item) and `packages/pipeline/src/run.test.ts`, "hands the host a build record ... (issue #47)". All fail before the change (no `getBuildRecord`, no `record`).
- **Round C:**

### #113: While the plan is written the progress screen shows 5% and every stage pending
- **Seen in:** ringside-couriers, round A; severity polish; area server
- **Symptom:** for 112 s while the plan was written, and 85 s while it was revised, the progress screen showed 5% with every stage pending and no note.
- **Root cause:** the real plan writer (`runPlanDetailed`, `packages/pipeline/src/plan.ts`) never called `host.progress`, and the server's `planPhase` (`packages/server/src/jobs/run.ts`) wrote nothing to the job's stages before it; only the build (`run.ts`) set `brief` running. The server's fake pipeline and the web mock did report "Writing the plan", so every test and the local site looked right: no test ran the plan phase with a plan writer that reports nothing.
- **Fix:** `planPhase` sets the design stage running at 8% with "Writing the plan" or "Revising the plan with your change" before it calls the pipeline; `runPlanDetailed` reports the same notes, "Writing the story" for an open world's bible, and "Plan ready" when done; the fake and the mock use the same revision note. The web's stage list already shows a running stage's note. Commit "server, pipeline: show the design stage running with a note while the plan is written (#113)".
- **Check:** `packages/server/src/review.test.ts`, "while the plan is written or revised the design stage runs with a note, even when the pipeline reports nothing (issue #113)" (a plan writer that reports nothing and waits; the job must show `brief: running` with the note; fails on the old `planPhase`, the job stays at 5%); `packages/pipeline/src/plan.test.ts`, "shows the design stage running with a plain note while the plan is written and revised (issue #113)".
- **Round C:**
