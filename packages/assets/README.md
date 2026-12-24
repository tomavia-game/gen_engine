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
| `taxonomy/` | What the library contains: biomes, characters, enemies, items, objects, and the job list (`jobs.ts`); open-world art in `vehicles.ts`, `modern.ts`, `openworld.ts`, `biomes_e.ts`, with its jobs in `jobs_ow.ts`; food, seed, armour, note and collectible icons, crops and animals in `flesh.ts`, with their jobs in `jobs_flesh.ts`; the feedback round's art (state visuals, points of interest and street sets, casts and vehicles for new settings, regional gaps, survival blocks, animals, a dark forest set) in `fb_*.ts`, with its jobs in `jobs_fb.ts`; the art of ancient Egypt, old and everyday Japan, and a few common things (`cul_any_*`), with its jobs, in `cultures.ts` |

## Commands

```bash
pnpm --filter @gen/assets typecheck
pnpm vitest run packages/assets
NODE_USE_ENV_PROXY=1 pnpm --filter @gen/assets gen -- --only biome:forest --dry-run   # what would run, and the cost
NODE_USE_ENV_PROXY=1 pnpm --filter @gen/assets gen -- --only enemies                 # generate
pnpm --filter @gen/assets gen -- --manifest                                          # rebuild the manifest only
pnpm --filter @gen/assets gen -- --only bosses --contact                             # contact sheets for review
pnpm --filter @gen/assets exec tsx scripts/review-frames.ts boss hurt /tmp/review     # one frame per asset, as montages
pnpm --filter @gen/assets exec tsx scripts/review-frames.ts vehicle dirs /tmp/review  # all six views of each vehicle on one row
pnpm --filter @gen/assets exec tsx scripts/batch-sheets.ts fb_poi docs/feedback/streams/i-art --png /tmp/sheets  # review sheets of finished groups, small WebP and full PNG
```

Job types: `sheet`, `poses`, `states`, `texture` (with `seam: "match"` for facades), `strip`, `backdrop`, `flipbook` for effect sequences (cut by the grid into equal cells listed in `frames.idle`), and `dirs` for vehicles and mounts (six views in a three by two grid, sliced into `frames.dir` S, SE, E, NE, N with a bottom-centre pivot and `frames.top` facing east with a centre pivot; see "Open-world art" in docs/ASSETS.md). A sheet entry's `alias` adds animation names that reuse its idle frame (the wrecks' `wreck`).

Animals are their own asset kind, `creature` (groups `flesh_animals`; icons are `flesh_items`, crops `flesh_blocks`): one side view per file, facing right, pivot at the feet, roles `animal`, `creature` and the creature kinds they suit (`prey`, `herd`, `pet`, `steed`, `fish`). A single-view animal is one picture; an animated one (role `animated`, ids `crt_<name>_w`) is a `poses` strip of `idle` and two `walk` frames, which the 3D layer plays.

All options are documented at the top of `scripts/gen-library.ts`. Full workflow, conventions and costs: [docs/ASSETS.md](../../docs/ASSETS.md).

## Gotchas

- The default spend cap is $110, measured from `library/ledger.jsonl`, so it holds across runs. Commit the ledger with the art.
- Raw downloads are cached in `.cache/assets-work/` (git-ignored); `--reprocess` reuses them at no cost.
- Library files are cached as immutable on the CDN: a changed image needs a new file name.
- New jobs go after every older job (open-world jobs are appended by `openWorldJobs`, then `fleshJobs`), because ids are de-duplicated in creation order and an existing id must never change.
- `--cap` is an absolute ledger total, not a budget for one run: pass the current total plus what this run may spend.
- `sharp` is a native module. It is excluded from the Lambda bundle and installed separately for Linux x64 by `pnpm lambda:build`.

## A shipped file never changes

A published game is immutable JSON that carries its own copy of each picture's manifest entry (file, size, frames), and the browser cuts the file it loads by those stored frames. `infra/deploy.sh` uploads library files as immutable for a year, and nothing invalidates the CDN. So:

- **A library file that is locked never changes its bytes and never disappears.** `library/files.lock` lists every art file with its size and sha256. `src/lock.test.ts` reads every file and fails when a locked file is missing or differs, or a file is not locked.
- **A redraw keeps its asset id and gets a new file name.** `gen --redo` does this by itself: when the file it would write is locked and the bytes differ, the picture is written as `<id>_r1.webp` (then `_r2`), the manifest entry points at it, and the old file stays for the stored games that name it.
- **Lock before handing art in:** `pnpm --filter @gen/assets gen --lock` appends the new files. It only appends and refuses to run when a locked file changed or is gone: restore the file from git and give the new art a new name.
- **Removing a picture for likeness** (it resembles an existing character or mark) is the one case where stored games must stop showing the old file. It needs three things: the redraw under a new file name; a line in the runtime's table `packages/runtime/src/assets/retired.ts` (old file name to the new entry), so every stored game loads the new file and cuts it by the new frames; and the owner may invalidate the old path at the CDN. The one such file so far is `character/chr_chef.webp` (2026-12-14): its old picture was replaced in place before this rule existed, so the file holds the new sheet's bytes, `chr_chef` points at `character/chr_chef_r1.webp`, and the table sends every stored game there.
