# Assets

Every game draws from one shared library of painted sprites, textures and backdrops in a single storybook style. Games ask for art by slot; the pipeline resolves slots to library assets; the browser loads them from the CDN. Per-game images are the exception: the title card, and a custom sprite only where the library has nothing suitable.

Open-world art (vehicles, street textures, blocks, animals, effects) has its own conventions: [OPENWORLD-ASSETS.md](OPENWORLD-ASSETS.md).

## The library

`library/` is committed and synced to the CDN under `lib/` by every AWS deploy.

| Path | Holds |
|---|---|
| `library/manifest.json` | The catalogue: one entry per asset |
| `library/files.lock` | Every art file with its size and hash |
| `library/ledger.jsonl` | Every image request made while generating the library, with its cost |
| `library/_jobs/` | One record per generation job |
| the other folders | Art by kind: backdrops, bosses, caps, characters, creatures, effects, enemies, items, projectiles, props, textures, vehicles, weapons |

**A locked file never changes.** A published game carries its own copy of each picture's manifest entry and cuts the file by those stored frames, and the CDN caches library files as immutable. So a file in `library/files.lock` never changes its bytes and never disappears. A redraw keeps its asset id and gets a new file name, which `gen --redo` does by itself; `packages/assets/src/lock.test.ts` checks every file. Run `pnpm --filter @gen/assets gen --lock` before handing art in. If a picture must stop being shown (it resembles an existing character or mark), also add a row to `packages/runtime/src/assets/retired.ts` so stored games load the replacement with its own frames.

### Manifest entries

The `Asset` type is in `packages/spec/src/assets.ts`.

- `id`, `kind`, `name`, `desc`, `tags`, `biomes`: used by search and by the matching model.
- `file`: path relative to the library root, also the CDN key. An animated asset is one horizontal strip.
- `frames`: rectangles by animation name; a static asset has a single `idle` frame. Each frame has a pivot: upright things at bottom centre, hanging props at top centre, held weapons at the grip, items, effects and projectiles at the centre.
- `tiles`: intended drawn height in tiles.
- `facing`: which way the drawn sprite faces in the file. The renderer flips by the entity's facing.
- `hue`, `hueShare`, `colors`: used for recolouring and matching.
- `tile`: `xy` for seamless textures, `x` for strips that tile horizontally.
- `light`: radius and colour for emissive props.
- `roles`: hints for generators and matching, such as the decor categories in `packages/spec/src/slots.ts`.

**Animation names** are `AnimName`. The sim's animation states map onto them, and anything missing is animated procedurally. **Style**: every prompt starts with `STYLE_BIBLE` in `packages/assets/src/style.ts`; per-game sprites use the same text.

## How slots resolve

1. **Slot keys.** Specs and generators ask for art by key (`packages/spec/src/slots.ts`): entity slots such as `enemy:moss_crab`, world slots such as `prop:forest:tall` or `terrain:snow:ground`.
2. **Offline resolution** (`packages/pipeline/src/assets/offline.ts`). Every slot gets a pick without a model. World slots go by kind, biome and role. Entity slots search the look tags (`packages/assets/src/search.ts`) and are held to the kind of thing the look names before anything else counts (`kind.ts`): a person is not drawn as an animal, a vehicle not as another kind of vehicle. A projectile is searched by what flies, not by who shoots (`shots.ts`). The game's setting and era steer which set a place draws from (`setting.ts`, `THEME_RULES`).
3. **Model refinement** (`packages/pipeline/src/assets/resolve.ts`). The small model chooses among each entity slot's shortlist in one call. A choice is refused when it scores far below the offline pick, is another kind of thing than the look names, or gives a named character another's picture.
4. **Custom sprites** (`spend.ts`). For priority slots whose pick is poor, missing or the wrong kind (the hero, then bosses, then signature enemies), the pipeline may generate a sprite within the per-game caps and store it with the game. It is one still image and is not added to the library.
5. **The visual plan** then reports how every slot ended up ([PIPELINE.md](PIPELINE.md#the-visual-plan)).
6. **Result.** `ResolvedAssets` maps each slot key to an asset id with alternates, optional hue, tint and scale, or a URL for a per-game image. It embeds the manifest entries it uses, so the browser needs no second fetch.
7. **In the browser** (`packages/runtime/src/assets/`). Props vary among alternates by a hash of their world position, so scenery is varied and stays put between runs. Anything unresolved or not yet loaded draws a placeholder, so a frame never waits.
8. **Decor planning** (`packages/runtime/src/render2d/decorPlan.ts`). Generators emit more decor than a scene can carry; the renderer keeps structures and landmarks first, then lights, tall scenery and filler, and keeps paths clear.

**Culture and age** (`packages/pipeline/src/assets/culture.ts`). The words of the game, not a field, say whether it is set in ancient Egypt, old or everyday Japan or the African savanna. In such a game art with that role leads, foreign and garden pieces leave every pool that still holds a neutral or fitting one, and a look that names another culture keeps its art. Art of a culture is closed to every other game. When most of what such a game shows is not of its culture, the creator reads one line (`thinArtNote`).

**Things are what they are called.** Items (`items.ts`), landmarks (`sights.ts`), weapons in the hand (`packages/runtime/src/render3d/viewmodel.ts`) and people (`armed.ts`: no weapon the look does not name) are matched on the noun of their name first. What has no picture of its kind is drawn as a sign or a parcel and flagged, never as another thing. A person or an animal takes no large colour turn (`skinHue` in `figure.ts`).

## Generating more art

Tooling is in `packages/assets`; its README lists the files and job types. Generation needs the OpenAI key (in the build workspace the proxy injects it, hence `NODE_USE_ENV_PROXY=1`).

```bash
NODE_USE_ENV_PROXY=1 pnpm --filter @gen/assets gen -- --only biome:forest --dry-run   # what would run and its cost
NODE_USE_ENV_PROXY=1 pnpm --filter @gen/assets gen -- --only enemies --concurrency 4  # generate a group
NODE_USE_ENV_PROXY=1 pnpm --filter @gen/assets gen -- --redo enm_acorn_beetle --note "facing right, side view"
pnpm --filter @gen/assets gen -- --reprocess forest_tall     # re-slice from cached downloads, no cost
pnpm --filter @gen/assets gen -- --manifest                  # rebuild the manifest
pnpm --filter @gen/assets gen -- --only bosses --contact     # contact sheets for review
pnpm --filter @gen/assets exec tsx scripts/review-frames.ts boss hurt /tmp/review
```

- **A run** (`packages/assets/src/runner.ts`): for each job in the taxonomy, build the prompt, request the image, cache the download, slice the sheet into sprites, trim, set pivots, repair texture seams, measure colours, encode, and write files plus a job record. A job with a record is finished, so reruns skip it.
- **Automatic checks** reject an attempt with the wrong number of sprites, a sprite cut off by the edge, touching sprites or an opaque background, and regenerate it a limited number of times. They cannot judge pose or facing: review by eye with contact sheets and frame montages, and send bad results back with `--redo`.
- **The ledger is the budget.** Before each request the client checks the ledger total against the cap (`--cap`, an absolute total, not a budget for one run), so a run cannot overspend across restarts. Commit the ledger with the art.
- **New jobs go after every older job.** Ids are de-duplicated in creation order and an existing id must never change.
- **To add art**: add jobs to `packages/assets/src/taxonomy/`, dry-run, generate, review, lock, commit the files, manifest, job records and ledger, then ask for a deploy so the CDN gets them.

## Known issues

- Four-legged bosses tend to rear up in both the wind-up and the hurt pose, so the two can read alike at game size.
- The `neon` treatment is disabled: edge glow on painted art was too noisy.
- The image provider declined held guns and gun icons, so gun pickups have no icon of their own.
