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

(The lead of this stream writes here: design, decisions with reasons, measurements, spend, what is left.)
