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
- Claude models run only in the `evals` workflow (see "Claude runs: the `evals` workflow" below); the runner refuses them without a key, because the pipeline's router would quietly use a stand-in.

## Ranking: repetitions, code and library

- Every run records `inputs.code` (the git tree hash of `packages/` at HEAD: unlike the commit, it does not move with docs or results commits), `inputs.library` (sha256 of `library/manifest.json`) and `inputs.dirty` when either had uncommitted changes (`src/provenance.ts`). Dry runs record `"dry"`. The index copies the three.
- Every summary `Stat` carries the spread across repetitions: `reps` (repetitions that reported the metric), `repMin`, `repMax` (lowest and highest per-repetition mean; ratio metrics take the ratio per repetition).
- The rule every leaderboard, highlight and rank on the site uses is `src/rank.ts`: each subject's newest complete run; the ranking set is the runs on the code and library of the newest clean run of that suite; a run is ranked on a metric only with `reps >= 3`; rows ordered by mean, and a row whose `[repMin, repMax]` overlaps the row above shares its rank (ties chain down the list). The rest are listed as not ranked, with the reason. Every suite defaults to three repetitions; for `games` the lead runs fewer prompts (`--items`) three times rather than all five once.

## The match gold set's second labeller

`gold/<game>.json` was labelled by a Claude agent; `gold/<game>.second.json` by an OpenAI model that saw the same slots and shortlists (`src/suites/match/labelling.ts`) but not the first labeller's answers. `gold/agreement.json` holds their agreement per game and overall (slots whose acceptable sets overlap, mean Jaccard, Cohen's kappa on every per-candidate decision); the suite's limits and every run's notes quote it, and runs report `goldAgreementSecond` and `goldAgreementBoth` beside `goldAgreement`.

```bash
OPENAI_API_KEY=proxy-injected NODE_USE_ENV_PROXY=1 pnpm --filter @gen/evals exec tsx scripts/gold-second.ts [--model gpt-6.2-astra] [--games a,b]
pnpm --filter @gen/evals exec tsx scripts/gold-second.ts --agreement   # recompute agreement.json only
```

A gold label is valid for a slot only while the job still asks about that slot and offers the same set of shortlist ids it was labelled against (the recorded `shortlist`). When the library or the resolver's rules change:

- CI does not break. Runs score every gold agreement column only over slots with a valid label, report `goldSlots`, `staleSlots` and `goldCoverage`, flag the item (`stale`) and say in the run's notes how many slots were left out; validity, shared sprites, wrong era, time and cost still cover every slot. The tests check the gold files against themselves (ids from the recorded shortlist, the second labeller answering the same slots, `agreement.json` recomputed from the files), and one test warns per stale game without failing. A ranked run is where a stale gold set is refused (`scripts/ranked.sh`).
- A ranked run needs a fresh gold set: `scripts/ranked.sh` runs `gold-diff.ts --strict` first and skips `match` while any slot is stale (`EVALS_ALLOW_STALE=1` runs it anyway; its agreement columns then cover fewer slots than older runs, so compare them only at equal `goldCoverage`).
- To relabel:

   1. `pnpm --filter @gen/evals exec tsx scripts/gold-diff.ts --json /tmp/gold-diff.json` lists, per game, the slots the job no longer asks, the new ones and those whose shortlist changed (every gold slot records the `shortlist` it was labelled against), with the candidates marked new; its last line is the verdict (fresh, or N of M slots stale).
   2. Relabel the added and changed slots in `gold/<game>.json` by the same rule (re-judge the whole shortlist, 0 to 5 ids, a reason each), drop the removed ones, update each slot's `shortlist`, `relabelled` and `library`; leave unchanged slots alone.
   3. Rerun the second labeller on those slots only: `gold-second.ts --slots /tmp/gold-diff.json` (it rewrites `agreement.json`); rerun it without `--slots` when the model changes.

## image-gen

Nine fixed briefs (`src/suites/image-gen/briefs.ts`) and six state-picture edits (below), one per library category, each a `Job` of the library's own shape: hero, enemy and boss pose sheets, a vehicle direction sheet, a prop sheet, a seamless texture, an effect sheet, an item icon sheet and a backdrop, at the size and quality the library uses for that kind of job. A run sends the library's request with `ImageClient` (its ledger goes to the run's raw folder) and processes the picture with `processJobImage`; nothing is written to `library/`.

- Measured (`metrics.ts`): seconds and dollars per image and per usable sprite, the library's checks (slicing, bounds, background, seams, frame count) and one `checksPassed`, complexity at game scale (edge density, 5-bit colours, luminance entropy, `complexity`), frame consistency of pose and direction sheets, and `paletteDistance` to the library. Shared image measures are in `src/metrics/image.ts`.
- The palette reference is `src/suites/image-gen/library-palette.json`, written by `pnpm --filter @gen/evals exec tsx scripts/library-palette.ts` from at most 60 library assets per kind. Rerun it only when the library changes on purpose.
- `gpt-image-2` rejects `background: "transparent"`; the suite asks it for an opaque picture, flags the item (`request`), and the library's background check judges the result. Models without a price in the pipeline's table are priced as `gpt-image-2.6-sunburst` (`priceSource` flag).
- Samples are one WebP per item (at most 512 px, under 45 KB); the raw PNG and the processed sprites go to the raw folder.
- State-picture edits (`edits.ts`, `edit-run.ts`, `edit-measure.ts`): six items `edit-<base>-<pose>`, three fixed base sprites (`edit-bases/`: the idle frames of `chr_knight_pim`, `enm_inkpot` and `enm_fb_grey_wolf`, cropped from the library once) each in the two poses the product makes (`hurt`, `tell`). The request is the product's own `editImage` (`@gen/pipeline/visuals/stateImages`: `statePrompt`, 1024x1024, medium, transparent, PNG, the base file as input) on the suite's metered router; the subject's `MODEL_IMAGE` picks the model. Scored by the product's `checkStateImage` when `@gen/pipeline/visuals/imageCheck` is in the tree (flag `stateCheck: product`), otherwise by the independent checks (`stateCheck: independent`): transparent background, one figure, `heightRatio`, `footOffset`, `baseHistogramDistance`, and `changedShare` (an unchanged picture fails either way). The independent checks also hold the figure's size against the base (`sizeRatio`, 1 to 10). Each edit item writes `keptBase` (the measured checks alone). The suite's columns come in two blocks (`MetricDef.scope`), declared once in `metrics.ts` (`PLAN`) and applied by `summariseWith`: sheet columns keep their ids and cover the nine sheets only; edit columns are `edit.<per-item key>` and cover the six edits only (`edit.keptBase`; `edit.judgedSameCharacter`, every judge scoring faithfulness 3 or more; `edit.usable`, both; `edit.seconds`, `edit.usd`, `edit.judged.*`, the measure details). `solidityRatio` and `limbGain` are a noisy limb hint, reported (flag `limbSuspect` at two or more thin parts gained, per item and repetition) and never part of any pass. Samples show the base (left) and the result at the base's height (right).
## The `games` suite

Whole games per line-up (`--lineup claude|openai|openai-next|savant`): five fixed prompts in `src/suites/games/prompts.ts` (side view, top view, open city, open survival, and a sky-islands setting the library is thin on), seed 1234, images off. Each item runs the intake and `runPipelineDetailed` with a host like the smoke script's and writes the whole record in smoke's shape to `out/raw/games/<line-up>/<item>--rep<N>.json` (replayable with `packages/pipeline/scripts/replay.ts`). `collect.ts` turns a record into the numbers (pure); `measure.ts` runs engine code on it without models (static checks of the game as written, `buildWorld`, the slot list). `metrics.ts` says what each number counts. A dry run stands the four fixture games in for generated ones, with real offline art resolution and world building. A full line-up takes about 20 minutes with Claude or OpenAI and about 40 with Savant.

- Every `Stat` carries `items` (distinct items behind it) and `itemsKey` (a hash of their ids). `rank.ts` ranks runs on a metric only when their `itemsKey` matches (else "measured on a different set of items"), keeps a run with estimated dollars out of every `usd` metric ("its price is an estimate"), and leaves a subject in a metric's `notRankedFor` out with its `notRankedWhy`. `scripts/resummarise.ts [--raw <dir>] [--write]` recomputes every committed summary with today's definitions, with no model call, re-measures stored edit pictures (only when they reproduce every stored number), marks failures known to be the engine's (`cause: engine`), and refuses to change any pre-existing number except the image-gen sheet columns of runs that had edits.
- Shipped-only columns of whole games (`SHIPPED_ONLY` in `src/suites/games/metrics.ts`) cover only the games a line-up shipped, so line-ups that shipped different prompts are never ranked on them. The index (`buildIndex`) adds a `common.<id>` copy of each to the latest entries' summaries, over the shipped results of the prompts every compared line-up (newest complete run on the reference code and library) shipped at least once (`src/common.ts`); the copies carry the leaderboard category and are shown as their own block, whose heading on the site names those games. Run files never hold them; with no common game, or one line-up, there are none.
- `changesTold` counts the lines the build told the creator it changed (`output.changes`, the job's list of changes); shipped games only. The raw record keeps the list as `changes`; older records kept only the `changed: ` notes, from which `changesOf` (`collect.ts`) reads the same list. `scripts/backfill-changes.ts <run file> <raw dir>` adds the column to a finished run from its raw records, with no model call, and refuses to change any other number.

### References on and off (stream F)

Reuse of earlier games (`docs/REFERENCES.md`) is measured with a fixed library of cards and two arms (`src/suites/games/refs.ts`):

```bash
D=/tmp/refs   # any folder outside the repository
# 1. Library pass: games made with references off leave their cards in $D/cards.
EVALS_DIR=$D/library EVALS_REFS_SAVE=$D/cards PIPELINE_REFERENCES=0 OPENAI_API_KEY=proxy-injected \
  pnpm --filter @gen/evals eval games --lineup openai --items side,top --reps 1
# 2. The arms, on the same library (read only: a measured run never writes into EVALS_REFS).
EVALS_DIR=$D/off EVALS_REFS=$D/cards PIPELINE_REFERENCES=0   OPENAI_API_KEY=proxy-injected pnpm --filter @gen/evals eval games --lineup openai --items side,top --reps 2
EVALS_DIR=$D/all EVALS_REFS=$D/cards PIPELINE_REFERENCES=all OPENAI_API_KEY=proxy-injected pnpm --filter @gen/evals eval games --lineup openai --items side,top --reps 2
```

- `EVALS_REFS=<dir>` gives the host `loadReferences()` with every `.json` card in the folder (as `gen.ts --refs` reads them); unset, the host has no reference methods. `EVALS_REFS_SAVE=<dir>` also writes each game's own card there (gameId `evals-<line-up>-<item>-rep<N>-<time>`, version 1); every card is kept beside the raw record as `<item>--rep<N>.reference.json` either way.
- Set-ups ("Proven in similar games") are offered only from cards whose `outcome.human.verdict` is `ok`; check the library's cards before reading the `all` arm.
- Columns: `refsLibrary`, `referencesOffered` (0 under `PIPELINE_REFERENCES=0`), `reuseGames`, `reusedArt`, `reusedWorldArt`, `reusedSprites`, `setupsOffered` (from the pipeline's reuse note), `humanOk` with the flag `humanVerdict`; the flag `references` is the switch (`default` when unset). Dry runs and older results have none of them.
- The run's `inputs.hash` takes the switch and a hash of the library's card ids when either is set, so the two arms are never resumed into each other; with neither set the hash is as before.
- Compare the arms on `errorsShipped`, `warnsShipped`, `cuts`, `shipped`, seconds and dollars. The measurement of December 2026 is in `docs/feedback/streams/a-refs-measurement/`.

## Claude runs: the `evals` workflow

Edit `evals/request` (one run per line: `<suite> <model or line-up> [--reps N] [--items a,b]`), add the line `@branch <your branch>` and push it. The file travels with merges, so the workflow runs a request only on the branch it names and nothing anywhere else; comment the lines out again in the commit that records the results. A request may also name a fixed job, `@job gold-second` (the gold set's second labeller on the slots of the newest list in `evals/gold-relabel/`) or `@job refs-all` (the references measurement's library pass and `all` arm, written to `docs/feedback/streams/a-refs-measurement/<date>/`); `scripts/job.ts` holds their commands, and nothing of the line but the name is used. `.github/workflows/evals.yml` checks each line (`scripts/request.ts`, `src/request.ts`; anything unknown rejects the line), runs the good ones one at a time, rebuilds the index, uploads `out/raw` as a seven-day artifact and commits `evals/` and `apps/web/public/eval-samples/` back with `[skip ci]`. Check a request locally with `npx tsx scripts/request.ts ../../evals/request` (prints the commands, runs nothing).
