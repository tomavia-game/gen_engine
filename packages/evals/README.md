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
