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
| **Total so far** (text suites and Claude runs in progress, added when they end) | | **2.02** |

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
- In progress: `SUBQ_CALL_SCALE` and `SUBQ_DEADLINE_SCALE` (an operator's restatement of Savant's pace, read only when a role is on SubQ) and a local run at four times the caps to see whether a regional game finishes.

### Evidence (rows of docs/feedback/ACCEPTANCE.md)

| Row | What was run | Result | Where |
|---|---|---|---|
| 1.1 | `pnpm --filter @gen/evals eval <suite> --model <id>`; dry runs of all five suites in the tests | five suites run from one command and write `evals/runs/<suite>/*.json` and `evals/index.json` | `packages/evals`, `evals/` |
| 1.2 | `image-gen` on five OpenAI image models; text suites in progress | five image models done; text models and Claude pending | `evals/runs/` |
| 1.3 | production build and headless check of `/evals` on the real results | passes locally at desktop and phone width; not on the live site yet | `apps/web/app/(site)/evals`, `apps/web/scripts/evals-check.mjs` |
| 1.4 | the overview's leaderboards | cost, visual complexity, speed in generation, speed in combination, bugs, validity, judged quality, each a number per model with its n; three are still empty until the text and games runs land | `/evals` |
| 1.5 | every metric has an `about` sentence shown on `/evals/method`; `judge pack` and `judge merge` tested | judging not yet run | `packages/evals/src/judge` |
| 8.2 | one live Savant job | failed at the brief; cause above | this section |
| 8.3 | | the switch and the tag exist from the earlier round; a wider choice is not built yet | |
