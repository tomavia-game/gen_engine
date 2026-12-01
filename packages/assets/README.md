# @gen/assets

Tooling for the painted art library in `library/`: image generation with a spend ledger, slicing sheets into sprites, trimming and pivots, seam repair for textures, colour measurement, WebP encoding, automatic checks, contact sheets, the manifest, and library search. It runs offline, when the library is extended; at request time the pipeline only uses `search.ts` and, for rare custom sprites, the image processing.

## Entry point

`@gen/assets` (`src/index.ts`). Main pieces:

| File | Does |
|---|---|
| `style.ts` | The style bible and prompt templates every image starts from |
| `client.ts` | OpenAI image client with the budget cap, rate limiting and `SpendLedger` (`library/ledger.jsonl`) |
| `runner.ts` | Runs a job: request, cache the download, slice, check, regenerate up to twice, write files and a job record |
| `slice.ts`, `process.ts`, `raster.ts`, `seams.ts`, `color.ts`, `atlas.ts` | Image processing (uses `sharp`) |
| `manifest.ts` | Builds and validates `library/manifest.json` from the job records |
| `search.ts` | Tag search over the manifest, used by the pipeline's asset stage |
| `contact.ts` | Contact sheets for review |
| `taxonomy/` | What the library contains: biomes, characters, enemies, items, objects, and the job list (`jobs.ts`) |

## Commands

```bash
pnpm --filter @gen/assets typecheck
pnpm vitest run packages/assets
NODE_USE_ENV_PROXY=1 pnpm --filter @gen/assets gen -- --only biome:forest --dry-run   # what would run, and the cost
NODE_USE_ENV_PROXY=1 pnpm --filter @gen/assets gen -- --only enemies                 # generate
pnpm --filter @gen/assets gen -- --manifest                                          # rebuild the manifest only
pnpm --filter @gen/assets gen -- --only bosses --contact                             # contact sheets for review
pnpm --filter @gen/assets exec tsx scripts/review-frames.ts boss hurt /tmp/review     # one frame per asset, as montages
```

All options are documented at the top of `scripts/gen-library.ts`. Full workflow, conventions and costs: [docs/ASSETS.md](../../docs/ASSETS.md).

## Gotchas

- The default spend cap is $110, measured from `library/ledger.jsonl`, so it holds across runs. Commit the ledger with the art.
- Raw downloads are cached in `.cache/assets-work/` (git-ignored); `--reprocess` reuses them at no cost.
- Library files are cached as immutable on the CDN: a changed image needs a new file name.
- `sharp` is a native module. It is excluded from the Lambda bundle and installed separately for Linux x64 by `pnpm lambda:build`.
