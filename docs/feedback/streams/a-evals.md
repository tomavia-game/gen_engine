# Stream A: model evals, model choices and the SubQ switch

Branch `claude/dazzling-turing-xmvez6-evals`. Budget share: $70. Requests 1 and 8 in [../../FEEDBACK.md](../../FEEDBACK.md).

## Goal

A measured comparison of text and image models on the jobs this engine gives them, shown on its own part of the site, built so it can be run again after any change. And a working "generate with SubQ" switch on the live site.

## What exists today (starting points; check them)

- Model routing: `packages/pipeline/src/providers/` (`router.ts`, `anthropic.ts`, `openai.ts`, `subq.ts`). Roles `small`, `mid`, `top` are set per role with `MODEL_SMALL|MID|TOP` as `"<provider>:<model id>"`; `MODEL_PRESET=savant` puts every text role on SubQ Savant; image models with `MODEL_IMAGE`, `MODEL_IMAGE_FAST` (docs/PIPELINE.md, "Model routing and environment").
- Whole-game runs without the server: `packages/pipeline/scripts/gen.ts`, `smoke.ts`, `smoke-report.ts`, results in `packages/pipeline/smoke-results/`; `replay.ts` replays stored results without model calls.
- Asset matching (combining existing visuals): `packages/pipeline/src/assets/resolve.ts`; the visual check: `stages/visual.ts`. Library tooling and its automated checks: `packages/assets`, `docs/ASSETS.md`; the library itself: `library/manifest.json`.
- Gameplay elements and how a model picks them: `docs/ELEMENTS.md`, `packages/pipeline/scripts/elements.ts`.
- The site: `apps/web` (Next.js App Router; pages under `app/(site)/`, header in `components/SiteHeader.tsx`). The model switch on the create form: `components/create/CreateForm.tsx`, `lib/models.ts`, `MODEL_CHOICES` in `packages/spec/src/api.ts`, `packages/server/src/models.ts`.
- Models reachable from the workspace: OpenAI text (`gpt-6.3-astra`, `gpt-6.2-astra`, `gpt-6.2-sol`, `gpt-6.1-terra`, `gpt-6-luna`, the 5.x line) and image models (`gpt-image-2.6-sunburst`, `gpt-image-2.6-flare`, `gpt-image-2.5-sunburst`, `gpt-image-2.5-flare`, `gpt-image-2`); SubQ (`subq-savant-1.4`, `subq-snap-*`). Claude models (Opus 5.5, Sonnet 5.5, Haiku 5.5) only inside GitHub Actions.

## Deliverables

1. **`packages/evals`**: suites, deterministic metrics, runners and a results format. Results are committed under `evals/` at the repository root as JSON (one file per run, plus an index the site reads). Every run records the model ids, the commit, the date, the prompts and seeds, the spend and how many repetitions stand behind each number.
2. **Suites**, each reporting cost, time and its own measures:
   - *Creating visuals with image models*: a fixed set of asset briefs across the library's categories (character, enemy, boss, vehicle as a directional set, prop, tile or texture, effect sheet, item icon, backdrop), made through the same code path the library uses. Measured in code: dollars and seconds per usable asset, the share that passes the library's own checks (slicing, bounds, clean background, frame count), visual complexity (edge density, colour count, entropy at game scale), consistency across the frames of one sheet, closeness to the library's palette.
   - *Creating visuals with text models*: the engine draws some visuals in code. Give each text model briefs to draw as vector art; measure validity, whether it renders inside its box, element count, palette, size, time and cost. This is where Claude and GPT models compete directly on making a visual.
   - *Combining existing visuals*: the asset-matching job on fixed game briefs with a hand-labelled gold set. Measured in code: valid ids and roles, agreement with the gold set, tag overlap between the chosen art and the entity's look, one sprite used for two different characters, pictures from the wrong era or place, time ("speed in combination") and cost.
   - *Combining elements*: the encounters job with the gameplay-element library on: valid picks, picks compile kept, picks the sim proves.
   - *Whole games*: a fixed set of prompts across kinds (side view, top view, open city, open survival, at least one new area) per model line-up. Measured from what the pipeline already reports: finished or not, seconds, dollars, how verification went (first time, code repairs, simplified, spine, failed), issues by code and severity before repair ("number of bugs"), what the ladder cut, text issues, schema slips and corrective retries, stages degraded to defaults, art slots matched from the library against generated or missing, and the built game's visual complexity (distinct assets, decor density, draw calls where the renderer cost script gives them).
   - Later, when the other streams land: revision success (E), how human-model playtests fare on each model's games (G), reuse from the reference library (F), state-visual coverage (B). Design the record so those columns can be added.
3. **Judged scores only where code cannot measure** (style fit with the painted storybook family, readability at game size, faithfulness to the brief). Judges are Fable sub-agents (`model: "fable"`) working blind on anonymised packets with a written rubric, at least two per item; store each score, the number of judges and their agreement, and show judged columns as judged.
4. **Claude runs in Actions**: a workflow of the `pipeline-smoke` kind (a request file pushed to the branch starts it; results are committed back). Keep runs short and few: Actions minutes are shared with the deploys.
5. **The `/evals` part of the site**: an overview with one leaderboard per category (cost, visual complexity, speed in generation, speed in combination, bugs, validity, judged quality), a page per suite with its table, charts and sample outputs, a page per model, and a plain method page (what is measured, how, the date, the caveats). Linked from the header. Data is read from the committed results at build time. Sample images are small WebP files the web app can serve.
6. **SubQ on the live site** (request 8): once the owner has set the repository secret `SUBQ_API_KEY` and the lead has deployed, check that `/api/health` lists `savant`, that the create form shows the switch, and that a Savant game started on the site finishes inside the worker's limits. Fix what stops it. Update `docs/OPERATIONS.md`.
7. Optional, only if it is cheap and leaves the default path untouched: a third model choice on the site that runs the OpenAI line-up, so people can compare three families by hand. Record on the game which choice made it (`GameRecord.model`, additive) so the gallery can show it.

## Interfaces

- You read what other streams produce; you do not change their code. Tell the lead which fields you would like on `PipelineOutput` or the verify report if a metric needs one.
- F adds automatic publishing; if you add `GameRecord.model`, agree the field with F.

## Acceptance

- One command runs any suite for a named model and writes a result file; a second run on the same inputs differs only where the model itself varies, and the result says how many repetitions it holds.
- At least: three OpenAI text models, three Claude models, SubQ Savant, and four image models have results in every suite that applies to them.
- The site's evals pages build from the committed results and are checked in a headless browser at desktop and phone width.
- The method page states every limit honestly (sample sizes, judged columns, what was not run).

## Notes and log

### Design (2026-12-14, written before any code)

**Shape.** One new package, `packages/evals` (imports `@gen/spec`, `@gen/design`, `@gen/assets`, `@gen/pipeline`, `@gen/verify`; nothing imports it except its own scripts and, for types only, `apps/web`). It never changes another package's code: every suite calls the code path the product uses (the library's image runner and checks, the pipeline's asset job, encounters request and `runPipelineDetailed`) through exports that exist today. No `@gen/spec` change is needed for deliverables 1 to 6.

**One command.** `pnpm --filter @gen/evals eval <suite> --model <id> [--reps N] [--items a,b] [--dry]` writes one result file `evals/runs/<suite>/<subject>--<date>-<commit7>.json` and rebuilds `evals/index.json`. `--dry` uses a fake model and costs nothing (this is what the tests run). Suites: `image-gen`, `vector`, `match`, `elements`, `games`. For `games` the subject is a line-up (`--lineup claude|openai|openai-next|savant|<small>,<mid>,<top>`), because a whole game is written by three roles.

**The record** (`packages/evals/src/record.ts`, validated with zod on write and on read):

- `EvalRun`: `schema` (1), `id`, `suite`, `subject` (`kind: "text" | "image" | "lineup"`, `id`, `label`, `provider`, `models` per role), `commit`, `date`, `runner` (`workspace` or `actions`), `inputs` (the item ids, a hash of every prompt and brief sent, seeds), `reps`, `spendUsd`, `seconds`, `items[]`, `summary`, `notes[]`, `limits[]`.
- `EvalItem`: `item`, `rep`, `ok`, `seconds`, `usd`, `metrics` (a flat map of numbers), `flags` (a flat map of strings, e.g. the verify path), `sample` (a path the site can serve), `judged` (per criterion: every judge's score, the mean, the number of judges, their spread), `error`.
- `summary[metric]`: `mean`, `min`, `max`, `n` (how many repetitions stand behind the number). The site never shows a number without its `n`.
- Open by construction: a later stream's column (revision success, human-model playtests, reuse, state-visual coverage) is one more key in `metrics` and one more entry in the metric catalogue (`src/catalogue.ts`: id, label, unit, which direction is better, `measured` or `judged`, the leaderboard category it counts toward). Nothing else changes.
- `evals/index.json`: the list of runs (id, suite, subject, date, commit, reps, spend) plus, per suite and subject, the newest run's summary. The site reads only the index and the run files.

**Determinism.** Inputs are fixed files in `packages/evals/src/suites/<suite>/` (briefs, gold sets, prompts, seeds). Everything measured in code is a pure function of the model's output, so a second run differs only where the model does; with `--dry` two runs are byte-identical apart from `date`, which a test checks.

**Suites.**

| Suite | Subjects | Items | Reps | Code path | Measures (all in code) |
|---|---|---|---|---|---|
| `image-gen` | image models: `gpt-image-2.6-sunburst`, `2.6-flare`, `2.5-sunburst`, `2.5-flare`, `gpt-image-2` | 9 briefs, one per library category (character sheet, enemy sheet, boss sheet, vehicle as a directional set, prop sheet, texture, effect sheet, item icons, backdrop) | 1 (2 on the three sheet briefs) | `@gen/assets`: the same prompts (`style.ts`), client and `processJobImage` the library runner uses, written to a scratch folder, never to `library/` | dollars and seconds per image and per usable asset; passes the library's checks (slice count, bounds, clean background, seams for textures); edge density, colour count and entropy at game scale; frame-to-frame consistency within a sheet (size spread, palette distance, foot line); distance to the library's palette for that category |
| `vector` | every text model | 8 briefs for art the engine draws in code (a crop growth stage, a held tool, a placed bed, a padlock beacon, a wreck marker, a minimap icon, a HUD emblem, a simple tree), answered as one SVG in a fixed box | 2 | the pipeline's router (`createModels`) with one JSON schema `{ svg }` | parses, only allowed elements, renders (sharp) inside its box, element count, path commands, colours used and distance to the brief's palette, bytes, edge density and entropy of the render, seconds, dollars |
| `match` | every text model | 6 fixed games (the four fixtures and two stored generated specs), each with a hand-labelled gold set of acceptable asset ids per entity slot | 2 | the pipeline's asset job (`assets/resolve.ts`) with the model under test in the small role, images off | valid ids and roles, agreement with the gold set (top pick in the accepted set), tag overlap between the pick and the entity's look, one sprite for two characters, era or place mismatches (biome tags against the game's), seconds ("speed in combination"), dollars |
| `elements` | every text model | 4 encounters briefs (two fixtures, two stored games), elements on | 2 | the request `scripts/elements.ts pick` replays (`encountersSystem`, `encountersElements`, compile, `runVerify`) | picks that are valid ids, picks on a listed archetype, picks compile kept, games the bots then proved, seconds, dollars |
| `games` | line-ups: `claude` (Haiku, Sonnet, Opus 5.5), `openai` (gpt-6-luna, gpt-6.2-sol, gpt-6.2-astra), `openai-next` (gpt-6-luna, gpt-6.1-terra, gpt-6.3-astra), `savant` | 5 prompts: side view, top view, open city, open survival, one that needs a new area | 1 | `runIntake` and `runPipelineDetailed` with a host like the smoke script's, images off | finished, seconds, dollars, verify path (first time, code repairs, simplified, spine, failed), issues by code and severity before repair, what the ladder cut, text issues before and after, schema slips and corrective retries (from the cost notes), stages degraded to defaults, slots matched, generated or missing, and the built world's distinct assets and decor density |

Whole games are measured per line-up, not per single model: that is the unit the pipeline runs, and a single-model open world on a top model would cost more than the suite is worth. Each model's page shows the line-ups it took part in and says so. If money is left, single-model line-ups (all roles on one mid model) run on the two regional prompts.

**Judged scores.** Only three criteria, only for `image-gen` and `vector`: style fit with the painted storybook family (image only), readability at game size, faithfulness to the brief. `evals judge pack` writes anonymised packets (shuffled, model names removed, a contact sheet at game scale next to library references) and the rubric; two Fable sub-agents per packet score 1 to 5 blind; `evals judge merge` writes every score, the mean, the count and the spread into the run files. The site marks these columns "judged".

**Claude runs.** `.github/workflows/evals.yml`, modelled on `pipeline-smoke`: a push that changes `evals/request` on a branch of this round runs the listed `suite model` lines with the repository's Anthropic secret and commits the result files back. Planned Actions use: one run for `vector`, `match`, `elements` on Haiku, Sonnet and Opus (about ten minutes) and one for `games` on the Claude line-up (about twenty).

**The site.** `apps/web/app/(site)/evals/`: `/evals` (one leaderboard per category: cost, visual complexity, speed in generation, speed in combination, bugs, validity, judged quality), `/evals/[suite]`, `/evals/models/[id]`, `/evals/method`. Server components read `evals/index.json` and the run files from the repository at build time (the way `next.config.ts` reads `infra/outputs.json`); charts are inline SVG drawn in code, no chart library. Sample images are WebP files at most 512 px wide in `apps/web/public/evals/`. "Evals" joins the header.

**The SubQ switch and a third choice.** The live check waits for the lead's word that the secret is set and deployed. The optional OpenAI choice (deliverable 7) comes last and only if cheap: `MODEL_CHOICES` gains `"openai"`, `jobEnv` sets the three `MODEL_*` roles, and `GameRecord.model` is agreed with stream F before anything is pushed.

**Order and workers** (Opus, one git worktree each, at most four at a time):

1. Lead: package skeleton, the record, the catalogue, the runner and `--dry`, the index builder. Everything else builds on this, so it lands first.
2. In parallel: W1 `image-gen` and the image metrics; W2 `vector`, `match` (with the gold sets) and `elements`; W3 `games` and the Actions workflow; W4 the site against dry-run data.
3. Lead: review and merge, then the paid runs (cheapest first), the Claude runs in Actions, the judges, the headless-browser check at desktop and phone width, the method page's limits, the full suite, hand-in.

**Contract touches.** None for deliverables 1 to 6. `apps/web/components/SiteHeader.tsx` gains one link. Root `evals/` is new. Deliverable 7 would touch `packages/spec/src/api.ts` (one enum value, one optional field) and is announced first.

**Planned spend** (share $70): image-gen about $8, vector $3, match $4, elements $3, games: Claude $7, OpenAI $9, OpenAI-next $10, Savant $1; development and reruns $10; live Savant check $1. About $56, the rest is reserve.

### Decisions

- 2026-12-14: results live in `evals/` at the root, samples in `apps/web/public/evals/` (the web app can only serve files under its own `public/`).
- 2026-12-14: prices come from the pipeline's table; a model with no list price there is priced at its tier's fallback and its dollars are marked "estimated" in the record and on the site.
- 2026-12-14: gold sets for `match` are labelled by an agent reading the library's descriptions and contact sheets, not by a person; the method page says so.

### Spend

| Date | What | Dollars |
|---|---|---|
| 2026-12-14 | model list calls (free) | 0.00 |
| 2026-12-14 | workers' sanity runs (W1 images 0.17, W2 text 0.01, W3 Savant 0.01) | 0.19 |
| 2026-12-14 | `image-gen` on five image models (0.37, 0.37, 0.18, 0.18, 0.68; the last three at estimated prices) | 1.78 |
| 2026-12-14 | Savant diagnosis: one live job (0.00 recorded, every call timed out), local runs and probes | 0.05 |
| 2026-12-14 | preliminary text suites, two repetitions: `vector`, `match`, `elements` on five OpenAI models and Savant (workspace) | 4.21 |
| 2026-12-14 | the same three suites on Haiku, Sonnet and Opus 5.5 (Actions run 49234464404) | 2.84 |
| 2026-12-14 | whole games on the OpenAI line-up: one side-view proof (0.60) and all five prompts once (4.90) | 5.50 |
| 2026-12-14 | second gold labeller, `gpt-6.2-astra`, six calls | 0.90 |
| 2026-12-14 | Savant fix: probes and three local whole games (0.12), one smoke run (0.04) | 0.16 |
| 2026-12-14 | relabelling the match gold set's second labeller for the 3,049-asset library | 0.71 |
| 2026-12-14 | two live Savant games for row 8.2 | 0.19 |
| 2026-12-14 | **accident**: the evals workflow ran the nine Claude lines on ten other branches and once, cut short, on the integration branch (see "The accidental workflow runs") | 42.48 |
| 2026-12-14 | relabelling the gold set on the Milestone 1 tree (second labeller) | 0.78 |
| 2026-12-14 | sanity calls for the sprite-edit items | 0.19 |
| 2026-12-14 | ranked runs, workspace: image-gen 4.48, vector 0.83, match 2.66, elements 1.41, whole games on the OpenAI line-up 3.58 | 12.96 |
| 2026-12-14 | ranked runs, Actions: the three text suites on Haiku, Sonnet, Opus 3.79; whole games on the Claude line-up 3.43 | 7.22 |
| **Total** of a share of $80 (stream F's references measurement, 5.84, is on F's line) | | **80.52** |

### Log

- 2026-12-14: design written and pushed.
- 2026-12-14: the core landed (`3accfd1`): `packages/evals` with the record (`src/record.ts`), subjects, the runner (dry runs with fake models and a frozen clock, a result file rewritten after every item, `--resume`), the index builder and the CLI. The command is `pnpm --filter @gen/evals eval <suite> --model <id>` (pnpm reads `run <x>` as a script name, so the script is called `eval`). The runner refuses a Claude subject without a key: the pipeline's router would quietly answer with an OpenAI stand-in and the result would carry the wrong name.
- 2026-12-14: blind judging landed (`36b0f4e`): `judge pack` writes anonymised packets (letters shuffled per item with a seeded generator, the key kept outside the packet), `judge merge` folds every judge's score into the run files.
- 2026-12-14: four workers started on their own worktrees: W1 `image-gen`, W2 `vector`, `match`, `elements`, W3 `games` and the workflow, W4 the site. Each may spend at most $1.50 to $2 on a sanity run; the full paid runs are the lead's.
- 2026-12-14: the live `/api/health` already lists `savant` (the stack kept a key from the earlier round). That key predates today's rotation, so the live check still waits for the lead's word that the new secret is deployed.
- 2026-12-14: all four workers reported and are merged. `image-gen` (W1), `vector`, `match`, `elements` (W2), `games` and `.github/workflows/evals.yml` (W3), the `/evals` pages (W4). Added to the core on their requests: a run-level ratio metric (`MetricDef.ratio`: dollars per usable sprite is all dollars over all usable sprites, so an image that yields nothing still costs). After the merges: evals and web typecheck, 157 tests pass in `packages/evals` and `apps/web`.
- 2026-12-14: `image-gen` ran on five image models, nine briefs each, one repetition. Passing the library's own checks: 2.6 Flare 9/9, 2.6 Sunburst 9/9, 2.5 Flare 9/9, 2.5 Sunburst 8/9 (the boss sheet came back as three touching figures), GPT Image 2 1/9 (it refuses a transparent background and paints an opaque one, so nothing slices; only the texture passed). Seconds per image: 8.7, 27, 18, 20, 47. Dollars per usable sprite: $0.006 for both 2.6 models; the 2.5 models and GPT Image 2 have no list price in the pipeline's table and are marked estimated.
- 2026-12-14: the site builds from the real results (`API_ORIGIN=local pnpm --filter @gen/web build`) and `apps/web/scripts/evals-check.mjs` passes all 18 page loads at 1280x800 and 390x844 (HTTP 200, no console errors, no sideways scroll, every image loaded); the lead looked at the overview and a suite page at both widths.
- 2026-12-14: the text suites are running on five OpenAI models and Savant in the workspace and on the three Claude models in Actions (`evals/request`, run 49234464404). The workflow does not commit `evals/index.json`: the index is derived, and whoever merges results rebuilds it with `pnpm --filter @gen/evals index`.

### The live SubQ switch (request 8): first attempt failed, cause found

- Live job `9tzbaahgv9v6s92j` (model `savant`, "a small top-down game about a lighthouse keeper's cat who relights three lamps"), 2026-12-14 06:57 UTC: intake answered after 24.3 s with side-view defaults (its model call hit the 24 s cap, so the prompt's words chose), the brief failed after 230 s, the job ended `failed` at 268 s, cost $0.
- It reproduces in the workspace with the same prompt (`gen --savant`): intake aborted at 24 s, the brief aborted at 130 s and its fallback at 100 s. So it is neither the Lambda nor the key.
- Cause: Savant's speed. One call alone, nothing else on the account from this machine: 5,570 output tokens (3,392 thinking) in 102 s, 55 tokens a second. The profile in `providers/subq.ts` was tuned on 2026-12-03 at 120 to 170. Intake needs about 3,800 output tokens and a brief 6,000 to 14,000, so neither fits its cap. With four calls open each ran at 45 to 55 tokens a second.
- The worker's log had no line about the provider (the lead read it). Fixed in `4bf57eb`: every failed model call writes one line, `[models] call failed: provider=... model=... role=... stage=... ms=... error=timeout|HTTP 429|...`, never the prompt, the reply or a key.
- A fixed multiple was not enough: with `SUBQ_CALL_SCALE=4` the brief still timed out at 260 s.
- The fix (commits `2dcc684`, `0b03a91`, `e39fe3c`, `5cd077b`, `9ed649c`, `0d77a22`, `4f33a95`, on top of `4bf57eb` and `6ee61b9`; design in docs/PIPELINE.md "Provider specifics", measurements in docs/STATUS.md):
  - SubQ streams the reply but not the thinking (113 s of silence, then text). A Savant call therefore has two phases: while it thinks, its own cap applies, stretched by the pace measured in the job; once text arrives it is cut only after 30 s of silence or at the run's deadline.
  - The job measures its pace (output tokens over seconds of its last calls) and stretches caps and the deadline by tuned over measured, from 1 to 4, up to the worker's 900 s wall less the ladder's grace. The stretch never shrinks once measured (calls in one job ran at 48 to 140 tokens a second).
  - Open calls per job follow the pace: 6, 4, 3, 2. `SUBQ_MAX_OPEN` caps it lower; `SUBQ_CALL_SCALE` and `SUBQ_DEADLINE_SCALE` still win when set; `PIPELINE_WALL_MS` restates the wall.
  - Before the brief the job projects what fits. An open world that cannot fit is made as a regional game, with a progress note and a line in `Job.changes`; if not even a regional game fits, the job stops at once with a plain message.
  - Intake's fallback (used when the intake model gives no answer, on any provider) now reads the view and named kinds of game from the prompt's words, and the sheet says the choices came from the words.
- Proof: locally the failed prompt finished in 703 s for $0.04, top view, verified with playtests; an open-world prompt was decided regional ("open world would need ~1300 s, 794 s left") and finished in 720 s, verified. In `pipeline-smoke` (run 49243285209, the repository's SubQ secret): the failed prompt, 624.6 s, $0.035, 4 of 4 regions, checklist 8/8, verified with two playtests (`packages/pipeline/smoke-results/savant-b/`). 916 tests in pipeline, server, web and evals pass on the merged tree, the identity test unchanged.
- Weak: a regional Savant game takes 10.5 to 12 minutes against a 15-minute wall, so a slower day fails early by design; no open world on Savant at this pace; two Savant jobs at once, the plan-review path and the Lambda path are untested; the narrative call failed in the smoke run (206 s) and code defaults were used.
- Deployed to main on its own (`f6758bc6`, 08:48 UTC), then proven live through the site's API with the switch on:
  - job `mj5h68btp663r5sx`, game `aba7afbqq36sfjqm` "Keeper's Cat" (the prompt that failed in the morning): done in 760 s, $0.1195, top view, 4 regions, playtested. Intake 26 s (timed out; the sheet showed the notice and top-down defaults), brief 224 s, skeleton 147 s, fill 326 s, assets 478 s.
  - "an open-world city where a bike courier works for two rival crews": game `664cdbvxucdhqxzq`, done in 710 s, $0.0753, made as a regional game; `Job.changes` holds "Made as a smaller game with regions instead of one open world: the writing model was too slow today to finish an open world in time."
  - Not exercised live: the early stop when not even a regional game fits, two Savant jobs at once, an 18+ idea. Both games are unpublished drafts without `model` until Milestone 1 brings publishing and `GameRecord.model` to main; the game page in a browser and the gallery tag are checked after that deploy.
  - A later gap the lead found and `aaf19225` closed: a streamed call's own cap now runs until the stream is open (a connection accepted and never answered was only cut by the SDK's ten-minute default).

### After the design review (docs/feedback/reviews/design-review-1.md, items 12, 20, 23, 24, 33)

- **24, how the evals rank and count** (agreed, done in `packages/evals/src/rank.ts`, `provenance.ts`, `summary.ts`): a run records `inputs.code` (the git tree hash of `packages/`, so a docs or results commit does not split runs), `inputs.library` (sha256 of the library manifest) and `inputs.dirty`. Every summary number gains the spread across repetitions (`reps`, `repMin`, `repMax`: the lowest and highest per-repetition mean). A model is ranked on a metric only with three or more repetitions, on the same code and library as the suite's newest clean run; neighbours whose spreads overlap tie. Everything else is listed "not ranked" with the reason. Suites default to three repetitions. `games` reports both bug counts: `errorsBefore` (in what the models wrote) and `issuesShipped` (errors and warnings left in what ships; a failed game ships nothing and reports none, `shipped` carries the failure).
- **24, second labeller**: `scripts/gold-second.ts` had `gpt-6.2-astra` label the same shortlists without seeing the first labeller's answers. Agreement over 213 slots: the two acceptable sets overlap on 90.1%, mean Jaccard 0.795, Cohen's kappa 0.765 over 1,689 accept-or-reject decisions; per game 74% (top_lanternfox) to 100% (side_emberwake). The second labeller is stricter. `match` now reports agreement with the first labeller, the second, and both.
- **23**: F added `GameRecord.model`; the play page shows the Savant tag to every visitor from it (before: only in the creator's browser) and the gallery card carries the same tag.
- **12**: the Savant notices go into `Job.changes`, which F's notes list shows first (agreed with F).
- **20**: F's references switch is measured with the games suite on two regional prompts, three repetitions per arm, charged to F's share up to $5; waits for F's switch and `loadReferences` contract on the integration branch.
- **33**: I was given the judge module's entry points (`pack`, `merge`, `RUBRIC` in `packages/evals/src/judge/`).
- **Consequence for the results**: everything measured so far ran with one or two repetitions on code that kept changing, so the site lists it and ranks none of it, and says so. The ranked runs (three repetitions, one code version) start after Milestone 1 is live, on that code. Planned matrix inside the share: `image-gen` five models; `vector`, `match`, `elements` on five OpenAI models, three Claude models and Savant; `games` on side view, top view and the open city for the Claude and OpenAI line-ups, Savant if its fix holds.

### Preliminary results (not ranked: one or two repetitions, several code versions)

- `vector` (8 briefs, 2 repetitions): valid SVGs that render: 16/16 for Luna, Terra, Sol, both Astras, Savant and Opus; Sonnet 15/16; Haiku 13/16. Each Claude failure is an SVG string that ends mid-attribute (`... height=`), as if a quote inside the JSON string was not escaped; that is what the product would have received. Seconds per drawing: Haiku 3.3, Luna 4.7, Sonnet 4.9, Opus 5.9, Sol 8.5, Terra 12, Astras 14, Savant 48.
- `match` (6 games, 2 repetitions): agreement with the first gold set 0.92 to 0.96 for all nine models against 0.78 for the offline picks with no model. So the model call is worth having and the models barely differ on it; the cheapest (Luna, $0.0015 a game) does as well as the dearest. Savant timed out once in 12 (60 s cap).
- `elements` (4 games, 2 repetitions): all five OpenAI models 8/8.
- `games`, OpenAI line-up, five prompts once: 5 of 5 shipped a verified game, 127 to 306 s, $0.48 to $1.86 ($4.90 together). Side view passed only through the sure path with 1 of 4 regions kept; the open city kept 9 of 10 story missions, the survival game 11 of 11. One to three errors in what the models wrote per game, none left in what shipped, 4 to 25 warnings left.
- `image-gen`, judged by two blind Fable judges (45 outputs, they never differed by more than one point): style fit 4.17 (2.6 Sunburst), 3.89 (2.6 Flare), 3.78 (both 2.5), 2.89 (GPT Image 2); readability 4.28 to 4.50 for the four newer models, 3.44 for GPT Image 2; faithfulness 4.06 (2.5 Flare) down to 2.50 (GPT Image 2).
- Found on the way: models without a list price were billed by the role of the call (GPT-6.3 Astra asked in the small role cost a hundredth of GPT-6.2 Astra). They are now priced at a same-tier stand-in (`PRICE_STAND_INS` in `subjects.ts`) and stay marked estimated; the preliminary files keep their old dollars.

### The accidental workflow runs (2026-12-14, stream A's fault)

- What happened: `.github/workflows/evals.yml` ran on a change to `evals/request` on every branch of the round. That file travels with merges. An older tip of this branch whose request file held nine run lines (the three text suites on Haiku, Sonnet and Opus) was merged into the integration branch; every stream that then merged the integration branch and pushed ran those nine lines, at three repetitions, on its own branch, and the workflow committed the results there.
- Cost, from the result files of each run: visuals 3.81, regional 3.87, gallery 3.80, revise 3.79, controls 3.79, openworld 3.77, difficulty 3.78, telemetry 3.78, mechanics 3.79, study 3.95, the art branch about 3.80 (started later, booked as finished), and the integration branch's run cancelled by the lead at about 0.55: $42.48 for eleven finished runs and one cancelled.
- Stopped by: the request file holds comments only at every hand-in (`bd2f7a47`), the workflow triggers only on `claude/dazzling-turing-xmvez6-evals` and by hand (`b928881a`), and the lead gave `pipeline-smoke` a `@branch` line for the same reason. Neither the lead nor this session was allowed to cancel runs in progress.
- The lesson for whoever builds the next request-file workflow: a file that starts paid work must name the one branch it runs on, in the workflow, from the first commit; and the commit that records results must also clear the request.
- The ten runs are real three-repetition measurements of the Claude models, but on ten code trees and the old art library, so the ranking rule excludes them. Their files are removed where they reach the evals branch; the method page states the accident.
- Consequence and the lead's decision: the share was raised to $80 (ten dollars moved from stream I's unspent share) so the ranked runs go ahead in full, about $18.50, all on the Milestone 1 tree.
- Tidy list for the end of the round: `evals.yml` must not name a round branch (main with a branch guard in the request file, or dispatch only); `packages/pipeline/smoke-request` on this branch still holds the Savant prompt of 2026-12-14.

### Ranked results (2026-12-14, three repetitions, one tree: packages `628e3469`, library `aafce08a`, 3,189 assets)

The tree is Milestone 1 (`a93d2e8e`) plus `packages/evals` changes only. Every number is the mean over items and repetitions; the bracket is the lowest and highest repetition mean. Overlapping brackets are a tie on the site.

- **Drawing as SVG (`vector`, 8 briefs).** Valid and rendering: 24 of 24 for Luna, Sol, Astra, Sonnet, Opus and Savant; Haiku 20 of 24 [0.75 to 1] (strings cut off mid-attribute again). Judged by two blind judges (164 drawings each): readability and faithfulness 4.67 and 4.71 for GPT-6.2 Astra, 4.42 and 4.67 for Sol, 4.21 and 4.25 for Opus, 3.81 and 3.79 for Sonnet, 3.33 and 3.42 for Savant, 3.30 and 3.48 for Haiku, 3.17 and 3.46 for Luna. Seconds per drawing: Haiku 4.4, Sonnet 4.9, Luna 5.4, Opus 6.1, Sol 7.6, Astra 12.1, Savant 51. Dollars per drawing: Luna $0.0004, Haiku $0.0006, Savant $0.0016, Sol $0.006, Sonnet $0.008, Opus $0.015, Astra $0.027.
- **Picking art (`match`, 6 games, 206 gold slots).** Agreement with the gold set 0.938 to 0.945 for all seven models against 0.896 for the offline picks with no model; the models do not differ (every bracket overlaps). With both labellers: 0.926 to 0.947. Seconds per game ("speed in combination"): Luna 6.5, Haiku 6.6, Sonnet 7.8, Opus 10.6, Sol 11.3, Astra 12.0, Savant 40.7. Dollars per game: Luna $0.0015, Savant $0.0023, Haiku $0.0024, Sol $0.029, Sonnet $0.045, Opus $0.089, Astra $0.115. Savant timed out on 3 of 18 (the 60 s cap), every other model answered 18 of 18. The plain conclusion: the cheapest model does this job as well as the dearest, and the job adds about five points over no model at all.
- **Combining gameplay elements (`elements`, 4 games).** Every model picked only valid library ids in 12 of 12. Games the bots then proved: 12 of 12 for Sonnet, Opus and Astra; 11 of 12 for Haiku, Luna, Sol and Savant; the picks broke a game (it failed while the control without them passed) once each for Sol and Savant.
- **Whole games (`games`, side-view and top-view prompt).** Claude line-up: 6 of 6 shipped, 100 s and $0.57 a game, 2.2 errors in what the models wrote, 6.2 issues left in what ships, 5.2 things cut by the ladder. OpenAI line-up: 3 of 6 shipped: the top-view game three times, the side-view game never ("We could not make the jumps, hazards, gauntlets, moving platforms and climbs..." after 96 to 146 s); 123 s and $0.60 a game, 2.2 errors written, 8.0 issues left, 7 cuts. On the earlier code the same side-view prompt shipped twice for this line-up, each time cut to one region of four; the Milestone 1 build refuses that instead of shipping it.
- **Image sheets (`image-gen`, 9 briefs).** Library checks at the first try: 2.6 Flare 27 of 27, 2.6 Sunburst 26 of 27, 2.5 Flare 25 of 27. Seconds per image: 8.1, 23, 17 (median). Dollars per image $0.041 for both 2.6 models. Judged: style fit 3.94 (Sunburst), 3.72 (2.6 Flare), 3.65 (2.5 Flare); readability 4.30 to 4.44; faithfulness 4.06 (2.5 Flare), 3.98 (2.6 Flare), 3.78 (Sunburst).
- **Sprite edits (`image-gen`, added for stream B: hero, inkpot and wolf, each "hurt" and "tell").** By the independent shape checks 17 of 18 pass for Flare and 15 of 18 for Sunburst. But Flare's three "hurt" edits of the legless inkpot all grew limbs (3, 5 and 5 thin parts gained; Sunburst 1, 1, 0), and the blind judges, who were told that a result which gives the character limbs it does not have is unfaithful, scored those three 2 of 5 and Sunburst's 4 to 5. Judged faithfulness over all edits: Sunburst 4.00, Flare 3.53. Sunburst's weak base is the wolf (2.5 to 3.5). $0.048 an edit; 8.6 s on Flare, 19.9 s on Sunburst. Stream B's check and the independent checks both pass the limb-growing pictures; only the limb measure and the judges catch them.
- Judges: two per item everywhere; mean spread 0.04 to 0.38 points by model in `vector`, 0.17 to 0.22 in `image-gen`, at most 2 on one item. Packets, keys and answers are in `evals/judged/`.

### After the ranked runs (2026-12-14, evening)

- `changesTold` is a column of the games suite: the number of lines the build tells the creator it changed (`output.changes`), for shipped games. Backfilled for the OpenAI line-up from the raw records' notes (the three shipped top-view games: 1, 12 and 0). Not backfilled for the Claude line-up: its raw records are the artifact `evals-raw-49298574474` of the Actions run, and the proxy refuses the storage host the download redirects to. With the artifact in hand (kept seven days): `pnpm --filter @gen/evals exec tsx scripts/backfill-changes.ts ../../evals/runs/games/lineup-claude--20261214-aee6f12.json <unzipped dir>`, then `pnpm --filter @gen/evals index`.
- The three raw records of the side-view game the OpenAI line-up never shipped are in `docs/feedback/streams/a-failed-side-games/` for stream L, who owns the regional ladder.
- The method page has a section "What the ranked runs found" (the limb-growing edits with which checks they passed and what the judges saw; what was measured before the matching fix) and "Beside the live site" (the study rounds' numbers; the live reference library unreadable until 13:06 UTC).
- Nothing was lost in the round's standstill (13:45 to 19:40 UTC): the local ranked script had finished every suite, both Actions runs ended with success, and no row was run again.
- Owed, with the lead's word: one relabel of the match gold set after stream I's matching fix is merged (about $0.80 from the lead's reserve); the `all` arm of stream F's references measurement against cards with a human verdict (about $2.30, reserve); the writer checked on two live Savant games after the Milestone 2 deploy (row 8.2).
- Checked on the tip: `pnpm typecheck` for every package; the whole suite (452 files, 5,842 tests, 7 skipped, 14 todo); the web build on the ranked results; `evals-check.mjs` 21 of 21 steps at both widths.

### After the independent reader's review of Milestone 2 (2026-12-14, night)

The reader found four places where the pages misled, and the lead added a fifth. What changed, and the numbers that replace the ones above:

- **Image ranks mixed item sets (M1).** The 2.6 models ran nine sheets and six edits, 2.5 Flare nine sheets only, and one column ranked them together. Every metric now has a scope (sheets or edits) and a record of which items it covers (`Stat.items`, `Stat.itemsKey`); a column is ranked only among runs that cover the same items, and the rest are listed as "measured on a different set of items". Like for like over the nine sheets: library checks at the first try 2.6 Flare 1.000, Sunburst 0.963, 2.5 Flare 0.926; judged style fit Sunburst 3.94, then 2.6 Flare 3.72 and 2.5 Flare 3.65, which tie. Cost is ranked for the two 2.6 models only; 2.5 Flare's price is an estimate.
- **Edits were counted as library-check passes (M2).** An edit is now "usable" only if it passes the measured checks (base kept, size kept, the shape checks) and both judges accept it as the same character. Usable edits: 2.6 Flare 12 of 18, Sunburst 13 of 18 (this replaces "17 of 18" and "15 of 18" above, which counted the shape checks alone). Flare loses all six inkpot edits (the three wind-up edits too: one judge scored each a 2); Sunburst loses mostly on the wolf (2 of 6 usable). Base kept 0.944 and 0.833; judged same character 0.667 and 0.889. The limb measure fired on 9 of 18 Flare edits and 6 of 18 Sunburst edits, including pictures the judges accepted, so every page calls it a noisy hint and nothing is ranked on it. The size check was added to the edit measure and run again over all 36 stored pictures; no verdict changed.
- **Model-written labels were badged "measured" (M3).** A metric now has one of three kinds: measured (code), judged (blind judges), labelled (scored against labels a model or an agent wrote). The match suite's agreement columns are labelled. GPT-6.2 Astra wrote the second label set, so it is not ranked on the two columns scored against it, and the page says why.
- **The accident sentence (M4).** The pages said ten runs and an exact figure; it was eleven runs and one cancelled, and $42.48 is the sum of what the runs recorded. The method text is computed from the committed files where it states a count or a total of the runs shown; the accident paragraph is not (its figures are typed in from the ledger and this doc, and the page says so).
- **Whole games (the lead's addition).** Stream L read the three raw records of the side-view game the OpenAI line-up never shipped: all three failed in the engine's generator and checks, and the Claude line-up passed by chance of layout. The stored run flags those three repetitions `cause: "engine"` with a note, and the pages say the gap is an engine failure fixed in Milestone 2, not a difference between the models. A re-measure on one code version for both line-ups is the lead's decision.
- **One rule of mine on top.** The item set a column is ranked on is the one most runs share, then the larger one, then the newest (`referenceItems` in `packages/evals/src/rank.ts`, two tests). Letting the newest run choose would have ranked the OpenAI line-up alone on the shipped-game columns, on the one game it shipped.
- **Side effects, left as they are and shown with their reason.** GPT-6.2 Sol is unranked on three `elements` columns (`validPicks`, `archetypeFit`, `picksKept`): it picked no elements on one of the four games, so those columns cover three games for it. The OpenAI line-up is unranked on the shipped-game columns for the same reason.
- **"Did it ship" is shown, not ranked, for the two line-ups** (`SHIPPED_NOT_RANKED` in `packages/evals/src/catalogue.ts`): the page had still marked Claude "best" on that column. A line-up comes off the list when it is measured again on code with the fix.
- **Pages (worker W15).** One table per item set on a scoped suite; the badge "against model-written labels"; "over N of M items" under a mean that stands on fewer results than were possible; an empty cell says "not reported" and links to the run's notes; flags are shown per repetition; the method text is computed from the files (`apps/web/lib/evals/facts.ts`).
- **Checked on this tip:** evals and web typecheck; 293 tests in 33 files (evals and web); the web build on the real results; `evals-check.mjs` 25 of 25 steps at both widths (four new content steps: scopes never mixed, the labelled badge, no empty cell, no stale method sentence). The whole suite was not run again: the change touches `packages/evals`, `apps/web` and `evals/` only.
- **Minors not fixed.** `scripts/judge.ts` still picks the newest run by file name (worked around by packing in a scratch directory); it is on the tidy list.

### After the second reader's review (docs/feedback/reviews/m2-evals-tip2.md, 2026-12-14, night)

Every number stood; six places still misled. None needed a model call.

1. **A lone row read as a winner.** A rank now needs at least two runs on the same items: a run that is the only one left on a column is listed with "nothing to rank it against on the same items" and no value is "best" (`packages/evals/src/rank.ts`, step 6 of the rule, with tests). The Claude line-up is therefore no longer "1" on the shipped-only games columns. The better form (rank shipped-only columns on the games every line-up shipped) is not built.
2. **Sample cards repeated the edits problem.** `itemView` in `packages/evals/src/catalogue.ts` gives an item as its own block reports it, from the suite's plan; the site's sample groups and cards use it (`apps/web/lib/evals/suite.ts`, `components/evals/Tables.tsx`). An edit's card shows the edit columns, its usable verdict and the judges' scores, never the sheet checks. Tested with a real item (Flare's inkpot "hurt" edit: usable 0, judges 2 and 2).
3. **Labels and families.** A model is not ranked on a column scored against labels its own family wrote: the Claude models on the first labeller's column, the OpenAI models on the second labeller's. Every model is ranked on "both labellers accept", with that caveat beside it (`packages/evals/src/suites/match/metrics.ts`, `index.ts`, `apps/web/lib/evals/method-text.ts`).
4. **The baseline comparison** (both-labeller agreement against a first-labeller baseline) is taken out of the method page; the page says why.
5. **The engine cause** is now worded as stream L's committed write-up shows and cites it (`docs/feedback/streams/l-regional.md`, "Stream A's three failed side-view games: what stopped each"; longer in `docs/study/ROOT-CAUSES.md`): the climbs were the cause in none; common to all three was a check on a generated key door the player can get over, and a ladder that could not mend it; Milestone 2 changes the check and the ladder, not yet the generator; the three records replay to shipped games, which is not a new measurement; why the Claude line-up shipped is not known. Changed in the run note (`evals/runs/games/lineup-openai--20261214-a59dc7e.json`, `scripts/resummarise.ts`), the suite's limits (`suites/games/index.ts`), `catalogue.ts` and the method text.
6. **The accident paragraph** says its figures come from `docs/feedback/LEDGER.md` and this doc, not from files shown on the site, and that most of those runs' result files are not in the repository.

Small: the "judged" badge's tooltip is the column's own description; "do not simply favour their own family" is gone; the comment in `rank.ts` describes the rule as it is.

Checked: evals and web typecheck; 294 tests in 33 files; the web build on the real results; `evals-check.mjs` 25 of 25.

### Two wording faults the lead found on the merged pages (2026-12-14, 21:41 UTC)

- **Items the numbers stand on.** Where a suite's items are listed, the page now says which of them the newest ranked runs cover, which are only in older unranked runs and which have no run, read from the runs (`itemCoverage`, `coverageSentence` in `apps/web/lib/evals/suite.ts`). Whole games: two of five (the side-view and the top-view prompt); the other three are only in older runs.
- **Flag and tally headings.** Every flag and tally has a plain label and one line saying what it is (`apps/web/lib/evals/labels.ts`); one without a label is not shown, and `labels.test.ts` fails when a committed run carries one that has no label. A sample card shows only values that have a column definition.
- **Chart legend.** The numbers in the scatter legend follow the models' names (the page sorts by label), not a value, so "1" and "2" there are not a rank. Not changed.
- Checked: web typecheck; 298 tests in 34 files (evals and web); web build; `evals-check.mjs` 25 of 25.

### Prepared for after round C (stacked on this branch after `eadf8747`; the lead merges them on his word)

- **Tidy list** (`e0509e8d`, merged as `9966fea1`): `evals.yml` names no branch; a request runs only on the branch its `@branch <name>` line names, as in `pipeline-smoke`; `scripts/judge.ts` packs each subject's newest run by date; `packages/pipeline/smoke-request` requests nothing. The push of this commit started both workflows on this branch and both ran nothing (evals run 49401623607: no run lines).
- **Shipped-only columns of whole games ranked over the games every compared line-up shipped** (worker W16, `packages/evals/src/common.ts`, computed when the index is built; no run file changes). On the ranked runs that is one game, the top-view adventure: bugs left in what ships 5.7 (Claude) and 8 (OpenAI), a tie; visual complexity 382 and 290, Claude first. The suite page names the game above that table and the method page says so in one sentence.
- Checked on the stacked tip: evals and web typecheck; 322 tests in 35 files; web build; `evals-check.mjs` 25 of 25.
- Last sha safe to merge before round C ends: `eadf8747`.

### Evidence (rows of docs/feedback/ACCEPTANCE.md)

| Row | What was run | Result | Where |
|---|---|---|---|
| 1.1 | `pnpm --filter @gen/evals eval <suite> --model <id>`; dry runs of all five suites in the tests | five suites run from one command and write `evals/runs/<suite>/*.json` and `evals/index.json` | `packages/evals`, `evals/` |
| 1.2 | all suites at three repetitions on one tree; Claude through `.github/workflows/evals.yml` (runs 49292749148 and 49298574474) | ranked results for three OpenAI image models, three OpenAI text models, Haiku, Sonnet and Opus 5.5 and Savant in `vector`, `match`, `elements`, and for the Claude and OpenAI line-ups in whole games; earlier single runs of two more text models and two more image models are listed unranked | `evals/runs/`, `evals/index.json` |
| 1.3 | production build on the real results, then `scripts/heavy.sh --browser node apps/web/scripts/evals-check.mjs --base <url> --out <dir>` | 21 of 21 steps pass at 1280x800 and 390x844; not on the live site yet | `apps/web/app/(site)/evals`, `apps/web/scripts/evals-check.mjs` |
| 1.4 | the overview's leaderboards | cost, visual complexity, speed in generation, speed in combination, bugs, validity, judged quality, each a number per model with its n and its spread; every category has data; nothing is ranked until the three-repetition runs (the page says why) | `/evals` |
| 1.5 | every metric has an `about` sentence shown on `/evals/method`; two blind Fable judges per item on the ranked image runs (117 outputs each) and the ranked drawing runs (164 each) | judged columns marked on the site; packets, keys and answers in `evals/judged/` | `packages/evals/src/judge` |
| 8.2 | one live Savant job (failed at the brief); after the fix, the same prompt locally and in `pipeline-smoke` | both finish verified (703 s and 625 s); live on the deployed fix: `aba7afbqq36sfjqm` in 760 s and `664cdbvxucdhqxzq` in 710 s (an open world made regional with the plain line). Still owed after Milestone 1: the switch and the tag seen in a browser on the live site | "The live SubQ switch" above, `packages/pipeline/smoke-results/savant-b/` |
| 8.3 | web typecheck and tests | the create form's switch chooses the writer; the play page and the gallery card name a Savant game's writer from `GameRecord.model`; browser flow `apps/web/scripts/model-choice-flow.mjs` passes 15 of 15 steps twice (fixture pipeline, 1280 and 390 wide); a third (OpenAI) choice is not built | `apps/web/components/GameCard.tsx`, `play/PlayClient.tsx` |
