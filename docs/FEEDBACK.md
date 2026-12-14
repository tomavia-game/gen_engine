# The feedback round (2026-12-14)

This round closes the loops around generation: models are measured, games learn from the games before them, playtests behave like people, real play is recorded, and a finished game can still be changed. It also widens what a game can show and how it handles, and ends with a study of freshly generated games whose defects are traced to their causes and fixed.

This document is the round's design and record. The working protocol for agents is [feedback/README.md](feedback/README.md); each stream keeps its own notes in [feedback/streams/](feedback/streams/); the spend ledger is [feedback/LEDGER.md](feedback/LEDGER.md); who runs what is in [feedback/ROSTER.md](feedback/ROSTER.md).

## The request, in the owner's words

1. Create evals for different models in terms of visuals and element combination. Test out different OpenAI and Anthropic models by creating visuals and combining existing visuals for games. The evals should be on a separate part of the site with different categories like cost, visual complexity, speed in generation, speed in combination, number of bugs. Stick to deterministic qualities; where a quality cannot be measured in code, have Fable judges judge it.
2. Improve the combination of visuals, mechanics and the planning process that finds whether new visuals need to be generated for a game. In "Heat Run" there is no visual for a car being blown up, so it is just rotated, and the mechanics are quite janky. Mimic existing games more closely (research how other games do it, not only AI-generated ones). Let a user edit the controls before a game is generated and after.
3. Let a user revise a game after it is fully generated: the edit changes the game in place and the user is told when it is done. At most three edit prompts per game for now.
4. After generating new visuals across lacking categories (expand to new areas; open worlds are still weak and limited), generate 10 to 15 games across various concepts and types, do full playthroughs, document every issue of every game in a doc per game, create GitHub issues, then put fixing agents on them and document the root causes so similar issues do not happen again.
5. Make the library functional as references for future games. Every created game goes to the gallery automatically. When a new game is generated, a system checks the existing games for visuals, combinations and code that can be used, while preserving and prioritising what the user wants. Storylines are always new. If games are not similar enough, use nothing rather than give a bad result.
6. Improve the playthrough bots. They play almost perfectly, so a game can be called solvable without accounting for a human getting used to the controls, not understanding the next step, taking longer at each step and not playing perfectly. This produced an almost unbeatable boss in "Bit Bounce". The user chooses the difficulty before generation, and the playtests adjust to it.
7. For every game made by any user, track how people play: movement, where they get stuck, what they play more than once, which missions stop them. Store it in files in the codebase so future games improve from it. It is not personalised; it is a way to collect human data on how these games are played.
8. Rotate the SubQ Savant key and put it in the environment so the site has a working "generate with SubQ" switch for people to test generation with different models.

Everything is documented as it is built, agents keep each other informed so nothing that works today is lost, and everything is on `main` and the live site at the end.

## Owner decisions for this round

- **Spend ceiling: $300** for model and image calls (allocations in the ledger). Stop at the ceiling.
- **Deploys at tested milestones.** A milestone passes the full suite and the open-world acceptance run before it goes to `main`. The study's games are made and played on the live site.
- **SubQ on the live site** needs the repository secret `SUBQ_API_KEY`, which only the owner can set; the workspace key was rotated on 2026-12-14.
- **Claude runs go through GitHub Actions** (the repository's Anthropic secret) or the live site. The build workspace has no Anthropic key and cannot hold one. OpenAI and SubQ run directly.
- **Defaults taken by the lead** (the owner was told and can change them): controls are rebindable on the design sheet before generation and in the pause menu after, the creator's layout is saved with the game and each player's changes in their browser; only the creator revises a game, three prompts per game, each one a new bot-verified version; every finished game is published automatically, mature games keep their tag and notice, old test drafts stay unpublished; play tracking is anonymous (no accounts, no IPs, a notice on the play page), raw events stay in AWS and compact summaries are committed to the repo by a workflow.

## Streams

Eleven streams (ten from the start, K added after the study's first round), each led from its own cloud session with Opus workers on that session's machine. The lead session integrates.

| Stream | Branch suffix | Request | Owns |
|---|---|---|---|
| A evals | `-evals` | 1, 8 | A new `packages/evals`, results under `evals/`, the `/evals` part of the site, the evals workflow, model choices and the SubQ switch |
| B visuals | `-visuals` | 2 | The visual plan stage in the pipeline, visuals for every state a mechanic can put something in (wrecks, fire, explosions), the presentation coverage test, both renderers' effects |
| C mechanics | `-mechanics` | 2 | Research on how shipped games handle each mechanic the engine has, a parity checklist with tests, the sim fixes (driving, collisions, destruction, combat feel) |
| D controls | `-controls` | 2 | `spec.controls`, the controls section of the design sheet, rebinding in the pause menu, hints that follow the bindings |
| E revise | `-revise` | 3 | `runRevision`, the revise route and job, the Revise panel on the play page, the limit of three |
| F gallery | `-gallery` | 5 | Automatic publishing, the one function that publishes a version, reference cards for published games, the reference check during generation |
| G difficulty | `-difficulty` | 6 | The human model for the bots, acceptance and balance per difficulty, difficulty on the design sheet, the Bit Bounce boss |
| H telemetry | `-telemetry` | 7 | The event schema, the collector in the player, the route and storage, the export of summaries into `telemetry/`, the consumers |
| I art | `-art` | 4 | The library audit and the new art; the only writer of `library/` |
| J study | `-study` | 4 | The playthrough harness, the study rounds, a doc per game in `docs/study/2026-12-14/`, GitHub issues, root causes |
| K open worlds | `-openworld` | 4 | Added after study round A: open-world missions and objectives, the finale and the win, the generator's layouts (islands first), the open playtest and the open ladder |

Branches are `claude/dazzling-turing-xmvez6<suffix>`; the integration branch is `claude/dazzling-turing-xmvez6`.

## Where the streams meet

These are decided here so streams do not diverge. A change to one of them is announced to the lead before it is pushed.

1. **One way to publish a version.** F owns a single server function that turns a finished bundle into the next published version of a game. Job completion (automatic gallery), E's revisions, D's "save as this game's controls" and G's re-balance of a published game all call it. F lands it first; the others build on it.
2. **The design sheet is data.** It is rendered from `Job.questions`. G's difficulty is an ordinary question in the Play group, always present. D adds one optional field to `StartJobRequest` and its own component. Nobody restructures the sheet.
3. **Destruction and damage.** C owns the simulation's states and events (what a vehicle or an object goes through when it is hit, burns, blows up and lies wrecked). B owns how each state and event looks and sounds in every renderer, and a coverage test that fails when a `SimEvent` kind or a visible state has no presentation. I makes the art B asks for.
4. **State visual slots.** B defines the slot keys for state visuals (additive in `packages/spec/src/slots.ts`) and what each picture must show. I generates them. The runtime derives a stand-in from the base sprite when a bundle has no art for a state, so games published before this round are fixed too.
5. **Play data.** H owns the event schema and the files in `telemetry/`. G reads a calibration file (how long people take and how often they fall, against the bot) when it exists. F may rank reference games by how people fared in them. A may chart it. Each consumer works with the file absent.
6. **Contracts are additive.** Each stream puts its own types in a new file under `packages/spec/src/` and touches `spec.ts`, `api.ts`, `pipeline.ts` and `sim.ts` with single optional fields only.
7. **The default path changes only on purpose.** A stream whose change alters the default models' prompts, schemas or compiled spec re-records `packages/pipeline/src/elements/identity.test.ts` in its own branch and says so in its notes; the lead re-records once more after merging. A context block that is empty (no references, no lessons) must leave every request byte-identical.
8. **Stream leads fix what the study finds in their area.** J routes each issue through the lead session to the stream that owns the code.

## Order of work

1. **Wave 1, features** (all streams at once). J runs study round A meanwhile: eight games made on the live site as it is today, played in full, documented and filed. That gives every stream evidence early and a baseline to measure against.
2. **Milestone 1.** Streams merge into the integration branch as they reach tested milestones, in dependency order (F before E; C before B's coverage test goes strict; H's schema before G's calibration). Full suite, acceptance run, then `main`, the AWS deploy and the Vercel deploy.
3. **Wave 2, study round B** on the live site with the new features: 12 to 15 new games across concepts and kinds, each made with a chosen difficulty and edited controls, revised after generation, played in full by human-like bots and in the real player, documented and filed.
4. **Wave 3, fixes.** Each issue gets a root cause, a fix and a check that would have caught it. Milestone 2 deploy. Round C replays the affected games and regenerates where the pipeline was at fault.
5. **Close.** Final deploy, STATUS.md and the other docs brought up to date, this document completed with what each stream delivered and measured.

## Status

| Stream | State | Delivered and measured |
|---|---|---|
| A evals | design pushed, building | New package `packages/evals` with five suites (image generation, vector conversion, asset matching, element combination, whole games), results as files in `evals/`, a workflow started by a request file, pages under `/evals`. |
| B visuals | design pushed, building | Found the cause in Heat Run: the sim removes a vehicle when it explodes and the bundle's wreck art has one view, so the car snaps to another heading for the fuse and vanishes. New `packages/spec/src/visuals.ts` (state slots, wreck classes, effect names, stand-ins, the coverage report). |
| C mechanics | design pushed, building | Destruction contract in `packages/spec/src/destruction.ts`: damage stages, a husk that stays (`Flag.Wrecked`), a `destruct` event at each stage change, blast falloff and chain. One derivation of the stage is shared with B (ruling in the integration log). |
| D controls | design pushed, building | New `packages/spec/src/controls.ts`; optional `controls` on the spec, the start request and the pipeline input; `POST /api/games/:id/controls`. No sim or prompt change. |
| E revise | design and contract pushed, building | `packages/spec/src/revision.ts` (three published revisions a game, 400 characters a prompt); a balance-only path with typed operations and no rewrite call; a creator drawer on the play page. |
| F gallery | building | Owns the one publish function (`packages/server/src/publish.ts`); E, D and G call it. |
| G difficulty | design pushed, building | Found the cause in Bit Bounce: balance multiplied the boss's health by 3.76 to stretch the fight to 40 s at the bot's pace (a press every 0.22 s, never pausing); a bot pressing every 0.5 s wins 9 of 20, a newcomer-like one 4 of 20. New `packages/spec/src/human.ts` (profiles, the human report). |
| H telemetry | building | |
| I art | audit pushed, generating | Baseline over 119 stored results and the 4 fixtures: 903 poor entity matches, 626 open-world world-slot fallbacks, points of interest fall back in 533 of 625 slots, bosses poor in 95 of 133. New areas come as art for existing biomes (frontier, medieval, wasteland, snow, tropical, far future, haunted), no new vocabulary. |
| J study | round A made, playthroughs running | Eight jobs on the live site gave seven games and one failed build for $11.28 ($0.55 to $2.28 a game). Nine major findings confirmed in code so far (see the integration log, 07:36 UTC); per-game docs in `docs/study/2026-12-14/`. |
| K open worlds | starting | |

## Integration log

Newest last. One line per merge into the integration branch and per deploy.

- 2026-12-14 06:40 UTC: round opened on `main` at `d90af96`. SubQ key rotated in the workspace and checked (model list and one Savant call).
- 2026-12-14 06:53 UTC: pushed `b9869a3` to `main` (one line in `infra/deploy-request`, code unchanged) to redeploy so the stack re-reads the secrets; the deploy's SubQ annotation says whether the `SUBQ_API_KEY` secret was there.
- 2026-12-14 06:55 UTC: rulings sent to the streams. (1) Asset resolution: I owns changes in `assets/open.ts` for new roles and the manifest; B puts the visual plan and state visuals in its own files; F puts reference reuse in its own module; each adds one call site and tells the other two where. (2) Vehicle damage has one derivation: C's `damageStage()` in `destruction.ts` with thresholds in `tuning.ts`; B's `visuals.ts` keys its states to C's stage names and drops its own thresholds, because C's smoking stage also slows the car and the smoke must start at the same health. (3) F pushes the plain extraction of the publish function first; E keeps its own off the shared path. (4) The live limits (8 games per IP per day, $50 a day) stay as they are; study round B is planned as two batches on either side of 00:00 UTC.
- 2026-12-14 06:56 UTC: deploy run 49230663622 succeeded with "SubQ key: present; this deploy switches the savant model choice on". The live `/api/health` returns `"models":["savant"]` and the home page shows the switch "Write it with SubQ Savant" (checked in a headless browser: shown, off by default, toggles). Still to do for task 8: one Savant game made on the live site from start to finish (stream A).
- 2026-12-14 07:00 UTC: first integration at `4167dce`. Merged F's first milestone `0bcc11c` (the publish function and automatic publishing, 52 server tests) and the contract commits of B (`visuals.ts`, slot helpers), D (`controls.ts`), E (`revision.ts`) and H (`telemetry.ts`, the new package `@gen/telemetry`), plus main's `b9869a3`. Added `.gitattributes` so `packages/spec/src/index.ts` merges with the union driver (every stream adds one export line there). Checked: typecheck of all 12 packages, 108 tests in spec, server, telemetry and revise, and the default-path identity test.
- 2026-12-14 07:00 UTC: B and C agreed the vehicle stages: intact, dented, smoking, burning, wreck (C's names and thresholds; the blast is an event, not a stage).
- 2026-12-14 07:05 UTC: old drafts stay private when automatic publishing ships (their creators were asked and did not publish). F adds a flag to its back-fill script that publishes them, for the owner to run if "every created game right now" was meant to include them. Open decision for the owner, listed in the final report.
- 2026-12-14 07:02 UTC: the first Savant game on the live site failed (job `9tzbaahgv9v6s92j`: intake hit its 24 s cap, the brief failed after 230 s, no tokens, $0). Cause found by stream A at 07:21: SubQ answered at 55 output tokens a second today (one call alone, nothing else on the account) against the 120 to 170 the Savant time caps were tuned on on 2026-12-03, so the brief needs 110 to 250 s against caps of 130 s and 100 s and every Savant job fails there. It reproduces in the workspace; it is not the key and not the Lambda. The worker's log held no provider error at all (the pipeline dropped it); stream A's `4bf57eb` adds one line per failed model call. Fix asked of A: the SubQ path measures its own pace in the job and scales its caps, projects the time before the expensive part and makes an open world regional when it cannot fit in the worker's 900 s (said plainly to the creator), and keeps fewer calls open when slow. Row 8.2 stays open until a Savant game finishes on the live site.
- 2026-12-14 07:06 UTC: `logs-request.yml` added (`8481bb9`): a read-only workflow that prints requested lines of the live worker or API log, started by pushing `.github/ops/logs-request.json`. `docs/OPERATIONS.md` describes it.
- 2026-12-14 07:13 UTC: merged D's first milestone `2719dba` (input compiled from one action table, bindings editable on the design sheet and in the pause menu, labels and hints follow them, `POST /api/games/:id/controls` through the publish function). Checked: typecheck of all packages, 972 tests in spec, server, runtime and the pipeline's compile and identity tests.
- 2026-12-14 07:24 UTC: the CI job's limit raised from 20 to 40 minutes (a run was still in its test step after 17). E's milestone conflicts with D's in eight server and web files; E merges the integration branch and resolves them on its side.
- 2026-12-14 07:33 UTC: design review 1 finished (an independent reader, 37 findings): `docs/feedback/reviews/design-review-1.md` holds the lead's ruling on each and the review as written. The most serious: a revision finished a game by a second route and dropped saved controls and the human report; a balance edit could rebuild the unbeatable boss; play data from anyone could reach committed files and prompts; scripted study sessions would be counted as human play; the visual plan could never decide to generate art; nobody owned what motion looks like in the browser; reuse was unmeasured. One rule breach was stopped: stream I planned to re-word a gun-icon request the image provider had declined. The acceptance matrix was tightened where the review showed a proof was too weak.
- 2026-12-14 07:33 UTC: merged E's second milestone `e07731e` (the revise route, the revision job on the publish function, the creator drawer and Revise panel, a 13-step browser flow). Checked: typecheck of all packages, 380 tests in spec, server, revise, compile, identity and web.
- 2026-12-14 07:36 UTC: study round A, first findings (stream J; eight jobs, seven games, one failed build, $11.28). Confirmed in code and seen in more than one game: (1) open-world "talk" and "reach" stages pass the moment they begin if the player ever did that before, so whole missions finish on accept; (2) in one game finishing the finale does not win, and the open playtest never checked for the win; (3) an arctic survival game failed after 583 s with only the generic error, and nothing about the reason is kept on the job; (4) games ship with checklist failures relabelled as warnings ("no fighting" games with fights); (5) a final area open from the start because its key opens nothing; (6) balance has one target for every difficulty, and two "tough" games had boss damage cut to 0.32 and 0.13 of what was written; (7) cast and vehicles drawn as the wrong thing in every open world, with the image allowance unused; (8) "floating islands joined by bridges" came out as one flat ground; (9) asked-for chases cut to drives while the job says only "made simpler".
- 2026-12-14 07:40 UTC: the first full CI run of the integration branch passed (`1a50166`, 15 minutes): typecheck, the whole suite, the Lambda bundles.
- 2026-12-14 07:45 UTC: stream K added for open-world missions, layout and proof, which no stream owned (findings 1, 2, 5, 8, 9 and the survival half of 3). Routing of the rest: 3 (the reason kept on the job) to F with A's error classes; 4 to D; 6 to G; 7 to I and B. K's share is $10 from the reserve.
