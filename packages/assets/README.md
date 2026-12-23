# @gen/assets

Tooling for the painted art library in `library/`: image generation with a spend ledger, slicing, pivots, seam repair, colour measurement, encoding, checks, contact sheets, the manifest and library search. It runs offline, when the library is extended. At request time the pipeline uses only `search.ts` and, for a custom sprite, the image processing. Conventions and workflow: [docs/ASSETS.md](../../docs/ASSETS.md).

| File in `src/` | Does |
|---|---|
| `style.ts` | The style bible and prompt templates every image starts from |
| `client.ts` | Image client with the budget cap, rate limiting and `SpendLedger` |
| `runner.ts` | Runs a job: request, cache the download, slice, check, regenerate, write files and a job record |
| `slice.ts`, `process.ts`, `raster.ts`, `seams.ts`, `color.ts`, `atlas.ts` | Image processing (uses `sharp`) |
| `manifest.ts` | Builds and validates `library/manifest.json` from the job records |
| `lock.ts` | `library/files.lock`: a locked file never changes its bytes |
| `search.ts` | Tag search over the manifest |
| `contact.ts` | Contact sheets for review |
| `taxonomy/` | What the library contains, and the job list (`jobs.ts` and the `jobs_*.ts` files appended after it) |

**Job types**: `sheet`, `poses`, `states`, `texture` (`seam: "match"` for facades), `strip`, `backdrop`, `flipbook` (cut by the grid into equal cells) and `dirs` (six views of a vehicle or mount). A sheet entry's `alias` adds animation names that reuse its idle frame.

## Commands

```bash
pnpm --filter @gen/assets typecheck
pnpm vitest run packages/assets
NODE_USE_ENV_PROXY=1 pnpm --filter @gen/assets gen -- [options]
pnpm --filter @gen/assets exec tsx scripts/review-frames.ts boss hurt /tmp/review     # one frame per asset, as montages
pnpm --filter @gen/assets exec tsx scripts/batch-sheets.ts <group prefix> <out dir>   # review sheets of finished groups
```

| Option of `gen` | Does |
|---|---|
| `--only a,b` | Groups or job ids, by prefix |
| `--dry-run` | Lists what would run and the estimated cost; no requests |
| `--limit N`, `--concurrency N` | At most N jobs; parallel image requests |
| `--redo a,b` | Rejects the current result of these jobs and regenerates them. A locked file keeps its bytes: the new picture gets a new file name and the manifest entry follows |
| `--note "text"` | Extra prompt text for this run, with `--redo` |
| `--reprocess a,b` | Re-slices and re-encodes from cached downloads, at no cost |
| `--lock` | Adds every art file not yet locked to `library/files.lock`. Run before handing art in |
| `--cap N` | Spend cap as an absolute ledger total, not a budget for one run |
| `--contact`, `--manifest` | Writes contact sheets, or rebuilds the manifest, and exits |
| `--work DIR` | Scratch directory for raw downloads (git-ignored by default) |

## Invariants

- **A locked file never changes and never disappears.** `src/lock.test.ts` reads every file and fails when a locked file is missing or differs, or a file is not locked. `--lock` only appends and refuses to run when a locked file changed: restore it from git and give the new art a new name.
- **New jobs go after every older job**, because ids are de-duplicated in creation order and an existing id must never change.
- **Commit the ledger with the art.** The cap is measured from `library/ledger.jsonl`, so it holds across runs.
- `sharp` is a native module. It is kept out of the Lambda bundle and installed for Linux x64 by `pnpm lambda:build`.
