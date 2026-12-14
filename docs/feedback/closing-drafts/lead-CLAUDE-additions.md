# Additions to CLAUDE.md and AGENTS.md (the feedback round, 2026-12-14)

Draft. Each part is under its own heading so it can be placed. HTML comments name the source file and the commit it was read at; strip them before merging. "Integration branch" below is `claude/dazzling-turing-xmvez6` at `03835a71`, which is not on `main` (`main` is `5a3f79c2`).

<!-- Note for the lead: 03835a71 does not contain the heads of streams C (dc266679), D (ec55f4c9), E (74c1861e), G (49173a4b), J (eda3742c) or K's later head (2650fd98); checked with `git merge-base --is-ancestor`. Text below that depends on one of those heads says so. -->

---

## (a) Layout and boundaries: new rows and corrections

New rows for the table:

| Package | Owns | Imports from `@gen/*` |
|---|---|---|
| `packages/evals` | Model evals on the engine's own jobs: five suites in `src/suites/` (`image-gen`, `vector`, `match`, `elements`, `games`), the run record format (`src/record.ts`), the ranking rule every page uses (`src/rank.ts`), provenance of a run (`src/provenance.ts`), the blind judges (`src/judge/`), the request-file parser of the `evals` workflow (`src/request.ts`) | spec, design, assets, pipeline, verify, worldgen |
| `evals/` | Results of eval runs, written by `pnpm --filter @gen/evals eval` and the `evals` workflow (append-only history: never rename or remove a field): `runs/<suite>/<model>--<date>-<commit>.json`, `index.json`, the judges' packets, keys and answers in `judged/`, and `request`, the workflow's request file | |

<!-- packages/evals/package.json @ 03835a71 (dependencies: @gen/spec, design, assets, pipeline, verify, worldgen); packages/evals/README.md @ 03835a71; git ls-tree 03835a71 packages/evals/src evals/ -->

Corrections to existing rows (each checked against the tree at `03835a71`):

| Package | Owns (change) | Imports from `@gen/*` (change) |
|---|---|---|
| `packages/spec` | Add to the list: controls (`controls.ts`), revisions and their limits (`revision.ts`, `REVISION_LIMITS`), the visual states (`visuals.ts`), vehicle destruction stages (`destruction.ts`), the human model's contract (`human.ts`), play telemetry formats and floors (`telemetry.ts`, `TELEMETRY_LIMITS`), reference cards (`reference.ts`), the generator version (`spec.meta.gen`, `GEN_VERSION`) | unchanged (none) |
| `packages/pipeline` | Add: revisions after generation (`src/revise/`, entry `runRevision`), the visual plan (`src/visuals/`), the reference check (`src/reference/`), the one function that finishes a game (`src/finish.ts`), re-verification of a stored game for a republish (`src/rebalance.ts`, `reverify`), play data in prompts and verification (`src/lessons.ts`, `src/calibration.ts`) | add telemetry (listed in `package.json`; the source outside tests does not import it at `03835a71`) |
| `packages/server` | Add: the publish function (`src/publish.ts`), the revise route and job (`src/revise/`, `src/jobs/revise.ts`), the controls route (`src/controls/`), the telemetry route and export (`src/telemetry.ts`, `src/telemetryExport*.ts`, `src/telemetryOutbox.ts`), reference cards (`src/references.ts`), the republish check (`src/republish.ts`, `scripts/republish.ts`) | add telemetry, verify, worldgen (the export builds each game's closed set from its bundle). The pipeline is still reached only through `src/pipeline/index.ts` |
| `packages/runtime` | Add: the play recorder in the player shell (`src/telemetry/`), bindings compiled from the controls table (`src/input/compiled.ts`), the pause-menu Controls screen (`src/ui/screens/Controls.tsx`), a player's own bindings (`src/player/controls.ts`), retired library files (`src/assets/retired.ts`) | add telemetry; assets and pipeline as dev dependencies only |
| `packages/telemetry` | unchanged | as listed (spec; tests also use sim, worldgen, verify) |
| `apps/web` | Add: the `/evals` pages (`app/(site)/evals/`, `components/evals/`, `lib/evals/`), the creator area on the play page with the Revise panel (`components/play/creator/`, `lib/revise.ts`), the controls section of the design sheet (`components/make/ControlsSection.tsx`, `lib/controls.ts`), and the browser flow scripts (`scripts/*-flow.mjs`, `scripts/evals-check.mjs`, `scripts/auto-gallery-check.mjs`, `scripts/telemetry-e2e.mjs`) | add design, evals |

<!-- package.json files of pipeline, server, runtime, telemetry and apps/web @ 03835a71 (dependencies vs devDependencies read with a JSON parse); git grep "@gen/telemetry" 03835a71 -- packages/pipeline/src (only calibration.test.ts); git grep "@gen/verify|@gen/worldgen" packages/server/src (telemetryExport.ts); git grep "@gen/pipeline" packages/server/src (pipeline/index.ts, fake.ts comment, config.ts comment); git ls-tree of packages/spec/src, packages/pipeline/src, packages/server/src, apps/web @ 03835a71 -->
<!-- The existing CLAUDE.md row for packages/runtime says "(the dev harness also uses pipeline)"; at 03835a71 runtime's package.json lists @gen/assets and @gen/pipeline as devDependencies, which fits that note. -->

---

## (b) Documents to add to the opening paragraph

- How play is recorded anonymously and fed back into later games (the path, the rules, the floors, the release order) is in `docs/TELEMETRY.md`; the package is described in `packages/telemetry/README.md`.
<!-- docs/TELEMETRY.md @ 03835a71, lines 1-24 -->
- How models are measured on the engine's own jobs, how runs are ranked and how the `evals` workflow is started is in `packages/evals/README.md`; the site shows the results under `/evals`.
<!-- packages/evals/README.md @ 03835a71 -->
- The feedback round of 2026-12-14 (evals, visuals, mechanics, controls, edits after generation, gallery and references, difficulty, play telemetry, the study of generated games) is recorded in `docs/FEEDBACK.md` (the request, the owner's decisions, the integration log); each stream's notes, the milestones, the reviews and the replay gate are under `docs/feedback/`.
<!-- docs/FEEDBACK.md @ 03835a71 lines 1-18 and 28-47; git ls-tree 03835a71 docs/feedback -->
- Every defect the study of generated games found has one entry per root cause (symptom, cause, fix, a check that fails on the old behaviour, and a rule) in `docs/study/ROOT-CAUSES.md`.
<!-- docs/study/ROOT-CAUSES.md @ 03835a71 lines 1-27. The file at 03835a71 has more entries than at stream J's head eda3742c (1,023 lines against 710); the integration copy is the fuller one. -->

---

## (c) New section: What a creator can set and change

**Difficulty, chosen before generation.** The design sheet always asks how challenging the game should be, in its Play group: Relaxed ("For someone new to games"), Balanced ("For someone who plays now and then") or Tough ("For practised players"); the stored values are `relaxed`, `standard` and `tough`, and intake's reading of the prompt is the default. Verification then plays the game with a test player of the matching profile (`newcomer`, `average`, `practised`; `PROFILE_FOR` in `packages/spec/src/human.ts`): a simulated player that reacts later than a bot, makes mistakes and has a limited number of tries at each boss. It is a layer under the existing bots (`packages/verify/src/dynamic/human/`), not a new bot. Its numbers live in `packages/spec/src/tuning.ts` (`HUMAN` for the profiles, `HUMAN_PASS` for the window each difficulty accepts, `HUMAN_OPEN` for open worlds). The creator reads one playtest line on the progress screen (`Job.playtest.line`); its words come from `TEST_PLAYER` and `TEST_PLAYER_NOTE` in `human.ts`, so it always says "our test player", never that a person can beat the game.
<!-- docs/feedback/streams/g-difficulty.md @ 49173a4b: "Design" (lines 82-104), "What is built" (129-138), "Lead review of this stream's head" (1007-1009); packages/design/src/onboarding.ts @ 49173a4b lines 434-436 (labels and hints); packages/spec/src/human.ts @ 49173a4b lines 14-31; packages/spec/src/tuning.ts @ 03835a71 (HUMAN line 199, HUMAN_PASS 234, HUMAN_OPEN 250) -->

An example of the line, as a test on stream G's head holds it: "Playtested for a balanced game: our test player (average skill), a simulated player that reacts later than a bot, makes mistakes and has a limited number of tries, beat <boss> on the second try and finished in about 7 minutes."
<!-- packages/verify/src/dynamic/human/budget.test.ts @ 49173a4b line 98 -->

Not met, stream G's work is not merged at `03835a71`: the Bit Bounce boss in the real player (acceptance row 6.2) is open; the boss body rule that settles it ships switched off; and the third reader of stream G's head found that every not-proven path of the human stage still publishes.
<!-- docs/feedback/MILESTONE-2.md @ 03835a71 rows "G difficulty", "C and G together" and "Known not to be met" (first row) -->
<!-- Disagreement for the lead: on the live Milestone 1 build the line read "average player beat the Stag on the first try" (docs/feedback/streams/j-study.md @ eda3742c, round B table), not "our test player"; the "our test player" wording is on stream G's unmerged head. -->

**Controls, before and after generation.** The bindings are data: `packages/spec/src/controls.ts` holds one action table (`CONTROL_ACTIONS`), the defaults per kind of game (`CONTROL_DEFAULTS`), the checks (`controlIssues`, `fitControls`) and one sparse shape, `ControlsSpec`, that lists only the actions that differ from the defaults. Before generation the design sheet's Controls section sends it as `StartJobRequest.controls`; the server refuses a set with issues; compile fits it to the kind of game that was built and writes `spec.controls` once (`packages/pipeline/src/compile/controls.ts`; without controls the spec is untouched and the default path stays byte-identical). After generation the creator can save new controls from the play page (`POST /api/games/:id/controls`, edit token in the `x-edit-token` header only); the save publishes the game's next version through the publish function with reason `controls`, changes only `spec.controls`, makes no model call and uses none of the three edits. A player's own changes stay in their browser (`gx.controls:<saveKey>`). A player's save survives a controls version (the spec hash ignores `controls`), and play telemetry keeps counting a controls-only version with the game's earlier numbers.
<!-- docs/feedback/streams/d-controls.md @ ec55f4c9 lines 45-73 and the Evidence table (lines 134-143); docs/PIPELINE.md @ 03835a71 "Controls from the design sheet"; docs/feedback/MILESTONE-2.md @ 03835a71 row "D controls and HUD" ("a save changes only the game's controls and uses none of the three edits"); docs/TELEMETRY.md @ 03835a71 rule 7 -->

Not met: Accelerate, Brake and the steering still follow the move rows; "Reset to this game's controls" resets every device at once; the open world's touch top row is not mirrored; building rows are unchecked in a browser. Stream D's Milestone 2 head was sent back before its merge (the lead's review of `902d7df3`).
<!-- docs/feedback/streams/d-controls.md @ ec55f4c9 "What is left (after hand-in 2)", "Milestone 2 list", last paragraph of "Milestone 2 tip"; docs/feedback/MILESTONE-2.md @ 03835a71 row "D controls and HUD" -->

**Edits after generation.** The creator of a finished game can ask for three edits (`REVISION_LIMITS.perGame` in `packages/spec/src/revision.ts`; prompts of at most 400 characters, at most 8 requests per game per UTC day, at most 9 revision jobs ever per game, 12 requests per address per day across games). A revision is an ordinary worker job: `POST /api/games/:id/revise` (`packages/server/src/handler.ts`, the job in `packages/server/src/jobs/revise.ts`, lock and counters in `packages/server/src/revise/`) calls `runRevision` (`packages/pipeline/src/revise/run.ts`). Balance, text, look and renames edit the stored spec directly (`revise/direct.ts`); additions and removals take the section path, only for a game whose unedited rebuild equals the stored one. The changed game is proved by the bots before it is published as the next version; any other ending leaves the published version and files untouched. The count lives in atomic counters, not on the game record (`docs/OPERATIONS.md`, "Revisions"). `REVISIONS=0` switches editing off. The creator area is `apps/web/components/play/creator/` with `apps/web/lib/revise.ts`.
<!-- docs/OPERATIONS.md @ 03835a71 "Limits and spend caps" (Revisions row) and "Revisions"; packages/spec/src/revision.ts @ 03835a71 lines 21-38; docs/feedback/streams/e-revise.md @ 74c1861e "Design" (lines 44-77) and "What the next agent must know" (328-331); docs/PIPELINE.md @ 03835a71 "Revising a game" -->

What counts as one of the three differs between the live build and stream E's head. On the merged tree a request that ends `published`, `unproven` or `unchanged` uses an edit; faults, unsupported and refused requests are given back. On stream E's head (`74c1861e`, not merged) only a published new version uses an edit (`RevisionOutput.uncounted` on every other ending), and a `refused` or `unsupported` ending after paid work uses one.
<!-- docs/OPERATIONS.md @ 03835a71 Revisions row ("published, unproven and unchanged keep it") and packages/spec/src/revision.ts @ 03835a71 line 67; docs/feedback/streams/e-revise.md @ 74c1861e line 275 ("only a published new version uses an edit") and line 312 (refused and unsupported after paid work use the edit) -->
<!-- Disagreement for the lead: e-revise.md @ 74c1861e contradicts itself. Its "Design" section (lines 46-48) and Decisions table (line 129) still say published, unproven and unchanged count; line 275 says only a published version counts; line 312 says refused and unsupported after paid work count. docs/feedback/MILESTONE-2.md row "E revisions" says the published-only rule "is in the code but not in the document, the contract's comments, the stand-in pipeline or the site's mock". Settle the rule before this paragraph is merged. -->

The truth gate (stream E's head, not merged): `packages/pipeline/src/revise/truth.ts` runs stream D's unkept-promise detectors (`mechanicPromiseHits`, certain findings only) on the stored and the edited game at both publish points; a certain finding the stored game did not have, or one in a line the edit rewrote, stops the edit with the finding's own words and "Nothing was changed.", outcome `unsupported`, not counted. It also stops a line that promises a loss in a regional game that cannot be lost, and checks every wave count the text states.
<!-- docs/feedback/streams/e-revise.md @ 74c1861e lines 261, 272, 280; packages/pipeline/src/revise/run.ts @ 74c1861e lines 395-397 and 604-607; truth.ts exists at 74c1861e and not at 03835a71 -->

Not met, as stream E states it: the direction rule covers a whole-game easier or harder request and named bosses and enemies only, not regions, factions, world dials, speed, timers, waves or lives; wave counts are not checked in open worlds; an addition the playtest cannot finish is refused and not retried.
<!-- docs/feedback/streams/e-revise.md @ 74c1861e lines 272, 286, 321; docs/feedback/MILESTONE-2.md @ 03835a71 row "E revisions" -->

---

## (d) New bullets for "Rules that keep the system sound"

- **Library files never change in place.** A file in `library/files.lock` never changes its bytes and never disappears; a redrawn picture keeps its asset id and gets a new file name (`<id>_r1.webp`). `packages/assets/src/lock.test.ts` checks every library file against the lock. If a file was ever overwritten, add a row to `packages/runtime/src/assets/retired.ts` so stored games load the replacement with its own frames (`retired.test.ts`).
<!-- docs/OPERATIONS.md @ 03835a71 "Library files are immutable"; packages/runtime/src/assets/retired.ts @ 03835a71 header comment; docs/feedback/MILESTONE-2.md @ 03835a71 "Gates on the merged tree" (the library lock) -->

- **Generator versions.** `spec.meta.gen` is the version of the generator and play rules a game was proven with; absent means 1. A change in `@gen/worldgen` or `@gen/sim` that would alter a stored game's built world or how it plays either goes behind the next version (`GEN_VERSION` in `packages/spec/src/spec.ts`, a named constant, read as `(spec.meta.gen ?? 1) >= THAT_CONSTANT` at the one place the behaviour changes) or is proven on every stored game by name. Compile writes the lowest version a new game needs (`packages/pipeline/src/compile/gen.ts`); re-verifying or republishing never writes it. Add a test that a stored game without the field builds or plays exactly as before.
<!-- packages/spec/README.md @ 03835a71 "Generator versions"; packages/spec/src/spec.ts @ 03835a71 line 863; tests that read the versions at 03835a71: packages/pipeline/src/compile/gen.test.ts, packages/worldgen/src/top/arena.test.ts, packages/verify/src/dynamic/siege-gen.test.ts, packages/sim/src/logic/objectives.test.ts -->

- **A republish never makes a published number harder.** A re-balance of a published game keeps, per balance key, the lower of the published and the fresh multiplier, with the creator's own bias divided out and put back (`neverHarder`, rule R1 in `packages/pipeline/src/rebalance.ts`; tests in `rebalance.refuse.test.ts` and `rebalance.test.ts`).
<!-- packages/pipeline/src/rebalance.ts @ 49173a4b lines 108-125; rebalance.refuse.test.ts @ 49173a4b line 118 ("never ships a number harder than published (R1)"). NOT on 03835a71: neverHarder is absent there. Release rule 5 in docs/feedback/MILESTONE-2.md @ 03835a71 states the rule and says the lead applies no republish that would raise a number until it is in the code. Place this bullet only after stream G's head is merged. -->

- **Play data is a closed set.** Nothing a client sent reaches a committed file, a prompt or a log line unless it is a member of a closed set the code already knows: objective kinds and action names from the vocabulary at the route, every other id checked against the game version's own bundle at the export (`closedSetFromSpec`, `sanitizeBatch` in `packages/telemetry/src/aggregate/closed.ts`), lessons written by code from fixed words and checked again before a prompt (`packages/pipeline/src/lessons.ts`). `packages/telemetry/src/aggregate/hostile.test.ts` is the proof. A count of people is a count of address-days (a sender address on a UTC day), not of persons; say so wherever such a number is shown.
<!-- packages/telemetry/README.md @ 03835a71 "The closed-set rule"; docs/TELEMETRY.md @ 03835a71 rules 3 and 4 and "What a group is, exactly"; docs/feedback/MILESTONE-2.md @ 03835a71 row "H play tracking" (ruling on "three people") -->
<!-- The task named "a line of a log" for this rule. The sources say "a committed file or a prompt" (packages/telemetry/README.md, OPERATIONS.md); FEEDBACK.md 08:56 UTC (code review 3) says "No client string reaches a committed file, a prompt or a log line". The test named here covers files and prompts; no test for log lines was found. -->

- **The boss body rule ships off.** `FEEL.bossBodyInAttackOnly` (`packages/sim/src/feel.ts`) makes a boss's body hurt only while one of its body attacks strikes; it stays `false` until its gate is met (the replay gate with the rule on, the acceptance run, and a scripted real-player fight that wins Bit Bounce on at least two of three seeds). `packages/sim/src/boss/body.test.ts` ("ships off by default") pins the default.
<!-- packages/sim/src/boss/body.test.ts @ dc266679 lines 1-5 and 66; docs/feedback/streams/c-mechanics.md @ dc266679 "What the next agent must know"; docs/feedback/MILESTONE-2.md @ 03835a71 "Known not to be met", first row (the gate). NOT on 03835a71: neither the flag nor the test is there. Place after stream C's head is merged. -->

<!-- Contract note for the lead (not a rule to add): stream G's tip removes tuning numbers that Milestone 1 released in HUMAN_OPEN (tuning.ts); the lead accepted it as a contract exception because no stored game, bundle, job or report holds them (docs/FEEDBACK.md @ 03835a71, 22:05 UTC entry; g-difficulty.md @ 49173a4b "Contract note"). The existing rule "Never rename or remove an existing field" is about stored data; you may want to say that tuning constants are not covered by it, or keep the exception recorded in docs/feedback/CONTRACT.md only. -->

---

## (e) Checks before a release

**The replay gate.** `scripts/replay-gate.sh` verifies every stored game result (`packages/pipeline/smoke-results`, the study's bundles) again with the checkout's code, without a model call, and writes one line per game and seed. Run it after a change to the simulation, the generator, the checks, the bots or the balance pass, and compare with the baseline; every changed line is explained in `docs/feedback/replay/README.md`.

```bash
scripts/replay-gate.sh run /path/outside/the/repo/after.tsv          # about 15 minutes, runs under scripts/heavy.sh
scripts/replay-gate.sh compare docs/feedback/replay/main-before.tsv /path/outside/the/repo/after.tsv
```
<!-- docs/feedback/replay/README.md @ 03835a71 lines 1-12 and "Rules of use"; scripts/replay-gate.sh exists @ 03835a71 -->

**The browser flows.** `scripts/flows.sh` starts one local site (the real API in process, the fixture pipeline, a fresh data folder, no model calls) and runs eight flows one after another, one headless browser at a time; `scripts/flows.sh revise gallery` runs only those; `FLOWS_BASE=http://localhost:3000 scripts/flows.sh` uses a site already running. Each flow takes `--base` and `--out`:

| Flow | Command |
|---|---|
| gallery | `node apps/web/scripts/auto-gallery-check.mjs --base {base} --out {out}/gallery` |
| revise | `node apps/web/scripts/revise-flow.mjs --base {base} --out {out}/revise` |
| evals | `node apps/web/scripts/evals-check.mjs --base {base} --out {out}/evals` |
| state | `node packages/runtime/scripts/state-flow.mjs --base {base} --out {out}/state` (own harness; `--base` ignored) |
| telemetry | `node apps/web/scripts/telemetry-e2e.mjs --base {base} --out {out}/telemetry --data {out}/data --shots` |
| difficulty | `node apps/web/scripts/difficulty-flow.mjs --base {base} --out {out}/difficulty` |
| model | `node apps/web/scripts/model-choice-flow.mjs --base {base} --out {out}/model` |
| controls | `node apps/web/scripts/controls-flow.mjs --base {base} --out {out}/controls` |

A new flow lives in `apps/web/scripts/` (site) or `packages/runtime/scripts/` (player only), prints one `PASS` or `FAIL` line per step, makes no model call and is one line in the `FLOWS` list of `scripts/flows.sh` (`docs/feedback/FLOWS.md`).
<!-- scripts/flows.sh @ 03835a71 (the FLOWS array, verbatim); docs/feedback/FLOWS.md @ 03835a71 "Rules for a flow script"; git ls-tree 03835a71 apps/web/scripts (also holds evals-subjects.ts, which is not a flow) -->

**Request files.** A push that changes one of these files starts a workflow; push each in a small push of its own, because a workflow's path filter reads only the first 300 changed files of a push.

| File | Pushed to | What it does |
|---|---|---|
| `infra/deploy-request` | `main` | A dated line redeploys the AWS stack without a code change (the file is under `infra/`, so `deploy-aws.yml` starts). |
| `infra/ops-request.json` | `main` | Acts only on what changed in the file: `deleteGames` removes games and their reference cards; `publishDrafts` lists or publishes old private drafts; `republish` re-verifies listed games (`"all"`: every published game, a check that never publishes), `republishApply` publishes what is proved, `republishMark` records the verdict for the creator (`ops-request.yml`). |
| `.github/ops/logs-request.json` | `main` or a round branch | Prints the requested lines of the live worker or API log into the run's log, masked and read-only; `"record": "<job id>"` adds that job's build record. Set it to `{ "note": "...", "skip": true }` when read (`logs-request.yml`). |
| `telemetry/export-request` | `main` | A dated line runs the play telemetry export now; it also runs daily at 05:17 UTC (`telemetry-export.yml`). |
| `packages/pipeline/smoke-request` | a branch listed in `pipeline-smoke.yml` | Runs the real pipeline with Claude for each prompt and commits results, only when the file names that branch (`@branch <name>`). |
| `evals/request` | `claude/dazzling-turing-xmvez6-evals`, or a manual dispatch | Runs one eval per line with the repository's model keys and commits the results to `evals/` (`evals.yml`). Keep the file to comments only whenever it is merged: run lines travel with merges. |

<!-- docs/OPERATIONS.md @ 03835a71 "Workflows" table and the paragraph on the 300-file path filter, "The gallery" (republishing, old drafts, how an ops request runs), "Logs", "Play telemetry: Running the export"; .github/workflows/{ops-request,logs-request,telemetry-export,pipeline-smoke,evals,deploy-aws}.yml @ 03835a71 headers and `on:` blocks; evals/request @ 03835a71 header -->
<!-- Disagreements for the lead: (1) OPERATIONS.md's Workflows table says ops-request.yml "deletes the games listed in that file"; its own "The gallery" section and the workflow header add publishDrafts and republish. (2) packages/evals/README.md says to push evals/request "to main or a claude/dazzling-turing-xmvez6* branch"; evals.yml @ 03835a71 triggers on push only for claude/dazzling-turing-xmvez6-evals, plus workflow_dispatch. The table above follows the workflow file. (3) OPERATIONS.md "The gallery" says "the workflow step has not run in Actions" for republish; FEEDBACK.md 12:57 UTC records a republish check on the live stack (run 49291152250). (4) The FEEDBACK.md "To tidy" list says the round's branch names in the workflow triggers should go after the round; the rows naming round branches above would change then. -->

**Release order.** When a push to `main` changes both the API and the site:

1. Push to `main`; wait for the AWS deploy to finish and read `/api/health` (`"ok": true`, `"telemetry": true`).
2. Push `infra/ops-request.json` with `"republish": "all"` and `"republishMark": false`, in a push of its own: a check of every published game on the new build that publishes nothing. Read every line of its annotations. A published game that fails holds the site back until the cause is known.
3. Only then deploy the site (`scripts/deploy-vercel.sh`).

A newer site can send the API a field it refuses, which is why the API goes first.
<!-- docs/feedback/MILESTONE-2.md @ 03835a71 "Release rules" 1 to 3; docs/OPERATIONS.md @ 03835a71 "Release order: the API first, then the site" -->
<!-- Disagreement for the lead on rollback order: OPERATIONS.md and TELEMETRY.md @ 03835a71 say roll the site back first, then the API; MILESTONE-2.md release rule 1 says "the same order holds for a rollback" after stating API before site. Not included above until settled. -->

---

## (f) New lines for "Before you finish"

- [ ] A change to the simulation, the generator, the checks, the bots or the balance pass has a replay gate run compared with `docs/feedback/replay/main-before.tsv`, and every changed line is explained in `docs/feedback/replay/README.md`.
<!-- docs/feedback/replay/README.md @ 03835a71 "Rules of use" -->
- [ ] A change that would move how a stored game builds or plays sits behind `spec.meta.gen`, or is proven on every stored game by name.
<!-- packages/spec/README.md @ 03835a71 "Generator versions" -->
- [ ] A change to `apps/web`, `packages/runtime` or `packages/server` passes `scripts/flows.sh`.
<!-- docs/feedback/FLOWS.md @ 03835a71 opening ("A stream runs it before handing in a milestone that touches apps/web, packages/runtime or packages/server") -->
- [ ] No file already in `library/files.lock` was changed or removed (`packages/assets/src/lock.test.ts`).
<!-- docs/OPERATIONS.md @ 03835a71 "Library files are immutable" -->
- [ ] A request file you changed (`evals/request`, `packages/pipeline/smoke-request`, `infra/ops-request.json`, `.github/ops/logs-request.json`, `telemetry/export-request`) holds no request you did not mean to start on the branch it is merged into.
<!-- evals/request header and .github/workflows/evals.yml header @ 03835a71; docs/feedback/streams/a-evals.md @ 03835a71 "The accidental workflow runs" ($42.48); docs/feedback/streams/d-controls.md @ ec55f4c9 "Spend" ($4.06 from restoring a request file); docs/OPERATIONS.md @ 03835a71 "Logs" (set skip when read) -->
