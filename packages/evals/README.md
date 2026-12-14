# @gen/evals

Measures text and image models on the jobs this engine gives them, and writes results the site's `/evals` pages are built from. Design and log: `docs/feedback/streams/a-evals.md`.

```bash
pnpm --filter @gen/evals eval list                                  # suites and subjects
pnpm --filter @gen/evals eval <suite> --model <id> --dry            # fake models, no spend, writes to packages/evals/out/dry
OPENAI_API_KEY=proxy-injected SUBQ_API_KEY=proxy-injected \
  pnpm --filter @gen/evals eval <suite> --model <id> [--reps N] [--items a,b] [--resume]
pnpm --filter @gen/evals index                                      # rebuild evals/index.json
```

- A run writes `evals/runs/<suite>/<model>--<date>-<commit>.json` and rebuilds `evals/index.json`. `EVALS_DIR` moves both.
- The format is `src/record.ts`. Every summary number carries `n`. Result files are append-only history: never rename or remove a field.
- A suite lives in `src/suites/<id>/`: `index.ts` (the `Suite`: fixed items, `run`), `metrics.ts` (its columns, pure data). It reaches models only through `ctx.models` and the product's own code paths.
- Claude models run only in the `evals` workflow (push `evals/request`); the runner refuses them without a key, because the pipeline's router would quietly use a stand-in.

## image-gen

Nine fixed briefs (`src/suites/image-gen/briefs.ts`), one per library category, each a `Job` of the library's own shape: hero, enemy and boss pose sheets, a vehicle direction sheet, a prop sheet, a seamless texture, an effect sheet, an item icon sheet and a backdrop, at the size and quality the library uses for that kind of job. A run sends the library's request with `ImageClient` (its ledger goes to the run's raw folder) and processes the picture with `processJobImage`; nothing is written to `library/`.

- Measured (`metrics.ts`): seconds and dollars per image and per usable sprite, the library's checks (slicing, bounds, background, seams, frame count) and one `checksPassed`, complexity at game scale (edge density, 5-bit colours, luminance entropy, `complexity`), frame consistency of pose and direction sheets, and `paletteDistance` to the library. Shared image measures are in `src/metrics/image.ts`.
- The palette reference is `src/suites/image-gen/library-palette.json`, written by `pnpm --filter @gen/evals exec tsx scripts/library-palette.ts` from at most 60 library assets per kind. Rerun it only when the library changes on purpose.
- `gpt-image-2` rejects `background: "transparent"`; the suite asks it for an opaque picture, flags the item (`request`), and the library's background check judges the result. Models without a price in the pipeline's table are priced as `gpt-image-2.6-sunburst` (`priceSource` flag).
- Samples are one WebP per item (at most 512 px, under 45 KB); the raw PNG and the processed sprites go to the raw folder.
## The `games` suite

Whole games per line-up (`--lineup claude|openai|openai-next|savant`): five fixed prompts in `src/suites/games/prompts.ts` (side view, top view, open city, open survival, and a sky-islands setting the library is thin on), seed 1234, images off. Each item runs the intake and `runPipelineDetailed` with a host like the smoke script's and writes the whole record in smoke's shape to `out/raw/games/<line-up>/<item>--rep<N>.json` (replayable with `packages/pipeline/scripts/replay.ts`). `collect.ts` turns a record into the numbers (pure); `measure.ts` runs engine code on it without models (static checks of the game as written, `buildWorld`, the slot list). `metrics.ts` says what each number counts. A dry run stands the four fixture games in for generated ones, with real offline art resolution and world building. A full line-up takes about 20 minutes with Claude or OpenAI and about 40 with Savant.

## Claude runs: the `evals` workflow

Edit `evals/request` (one run per line: `<suite> <model or line-up> [--reps N] [--items a,b]`) and push it to `main` or a `claude/dazzling-turing-xmvez6*` branch. `.github/workflows/evals.yml` checks each line (`scripts/request.ts`, `src/request.ts`; anything unknown rejects the line), runs the good ones one at a time, rebuilds the index, uploads `out/raw` as a seven-day artifact and commits `evals/` and `apps/web/public/eval-samples/` back with `[skip ci]`. Check a request locally with `npx tsx scripts/request.ts ../../evals/request` (prints the commands, runs nothing).
