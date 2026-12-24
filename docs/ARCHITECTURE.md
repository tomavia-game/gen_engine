# Architecture

How a prompt becomes a game, what each package does and where state lives. The game spec is in [SPEC.md](SPEC.md), the model stages in [PIPELINE.md](PIPELINE.md), running the service in [OPERATIONS.md](OPERATIONS.md).

## The idea

A game is data, not code. Models fill in a compact JSON document, the **game spec**, using only ids from a fixed **vocabulary** (enemy archetypes, boss attacks, abilities, layouts, objectives). Movement, combat, level geometry, camera, art and sound are hand-built engine code that every spec inherits. A mechanic added to the engine is available to every later game.

## From prompt to play

```
browser (apps/web)                 API (packages/server)               worker (server + pipeline)
POST /api/jobs {prompt} ─────────► guards, runIntake
                       ◄────────── job "questions": the design sheet
POST /api/jobs/:id/start ────────► job "running", edit token ────────► runPipeline: brief, skeleton, fill,
                                                                       compile, verify (bots), repair, assets
   (optional plan review: job "review", POST /api/jobs/:id/approve)
GET /api/jobs/:id (poll) ◄──────── progress, title, cast
job "needs_shots" ──► the browser renders the draft off screen,
                      POST /api/jobs/:id/shots ──────────────────────► visual check, small fixes,
                                                                       publishVersion: games/<id>/v1/
                       ◄────────── job "done", gameId
/g/:id  GET /api/games/:id, fetch the bundle from the CDN, then in the browser:
        buildWorld(spec, seed) -> createSim(...) -> renderer, HUD, input, audio
```

A **job** is one pipeline run for one prompt; a **game** is its result. A **bundle** (`GameBundle` in `packages/spec/src/api.ts`) is all a browser needs to play: the spec, the resolved art for every slot and the balance multipliers verification found. Level geometry is not stored. The browser rebuilds it from the spec and seed, which is why world generation is deterministic.

## Packages

Packages are TypeScript source consumed directly; only the Lambda bundles and the site are built. Each has a README with its internals.

| Package | What it does |
|---|---|
| `@gen/spec` | The contracts every package shares: vocabulary, `GameSpec`, `BuiltWorld`, the `Sim` API, tuning tables, asset and API types, the pipeline host seam, HUD kit ids, the text style and its limits, four fixture games. No logic beyond parsing and pure helpers. [SPEC.md](SPEC.md) |
| `@gen/design` | Curated data the pipeline designs from: palettes, genre recipes, the design sheet's questions, pattern cards, gameplay elements, voices, protected names; and `chooseHud` and `chooseFeel`, which pick a game's HUD kit and its handling model. |
| `@gen/sim` | `createSim(options)`: a deterministic simulation in fixed 1/60 s ticks. Player controllers for side and top view, combat, enemies, bosses, objects, quests, dialogue, rules, shops, waves; the open-world systems; the guide that writes instructions. State is one plain-data tree, so saves are JSON. [`packages/sim/ARCHITECTURE.md`](../packages/sim/ARCHITECTURE.md) |
| `@gen/worldgen` | `buildWorld(spec, seed)`: one `Area` per region for nine regional layouts, or one seamless area for an open world. `checkWorld` proves reachability and that jumps fit the player. |
| `@gen/verify` | `verify(spec, options)`: static checks and code fixes, a progression solver, bots that play the whole game on the real sim, state injection for bosses and gates, auto-balance, and a simulated human player per difficulty. Returns a possibly fixed spec and a `VerifyReport`. |
| `@gen/pipeline` | `runIntake`, `runPipeline`, `runRevision`: model stages write flat authoring sections, `compile` turns them into a spec, verification and a repair ladder make it pass, the asset stage resolves art. It also builds and proves variant sets. [PIPELINE.md](PIPELINE.md) |
| `@gen/runtime` | The browser player. `GamePlayer` owns the loop: read input, step the sim, draw with interpolation, play audio from sim events, update the HUD. A PixiJS 2D renderer and three.js 3D renderers; a HUD that wears one of several kits ([HUD.md](HUD.md)) and a message director that decides what text is on screen; audio is synthesised, there are no audio files. |
| `@gen/assets` | Offline tooling for the painted art library in `library/`: generation, slicing, checks, manifest. [ASSETS.md](ASSETS.md) |
| `@gen/telemetry` | Anonymous play recording, its aggregation into committed files (a game's numbers, per-play traces) and the briefs that tell a coding agent what is wrong in a game. [TELEMETRY.md](TELEMETRY.md) |
| `@gen/server` | `handleApi(request)` on web-standard `Request` and `Response`, so one handler runs in Next.js, in the API Lambda and in the dev server. Jobs, storage adapters (`STORAGE=local` or `aws`), publishing, revisions, variant sets, the play-data route and its export. |
| `@gen/evals` | Measures models on the engine's own jobs and ranks the runs. `packages/evals/README.md` |
| `apps/web` | The Next.js site: create, design sheet and progress, play, gallery, variants, evals, and the owner's private play-data page. |

Open worlds (`spec.open`: one seamless world with missions, vehicles, a wanted level, crafting and building) live in `open/` folders of the same packages: [OPENWORLD.md](OPENWORLD.md) and [FLESHOUT.md](FLESHOUT.md). How an open world handles (movement, camera, weapons, the weight of a hit) is one optional field, `spec.feel`, that names a handling model; the simulation (`packages/sim/src/handling/`) and the player both read it, and a game without it handles as before ([FEEL.md](FEEL.md)).

A **variant set** (`variants/<set>/`, [`variants/README.md`](../variants/README.md)) is one base game in two to eight versions, each a patch or a whole spec, built and proved like a republish and published as separate games so the owner can compare them. A variant's record carries `variant`; it has no reference card and no edit token and stays out of what is pooled across games.

## Seams

1. **The contracts in `@gen/spec`.** Spec, world, sim API and asset formats are all that packages share. Changes are additive only: published bundles are immutable and must keep loading.
2. **The pipeline host** (`PipelineHost` in `packages/spec/src/pipeline.ts`). The pipeline asks its host for configuration, the library manifest, a place for generated images, a progress sink and client screenshots. The server's `JobHost` and the CLI in `packages/pipeline/scripts/gen.ts` implement it. The server reaches the pipeline only through `packages/server/src/pipeline/index.ts`, which also supplies the fixture pipeline (`PIPELINE=fake`).
3. **The runtime contracts** (`packages/runtime/src/contracts.ts`). Renderer, input, audio and HUD each implement one interface, so the player shell can fall back from 3D to 2D on a weak device.
4. **The simulation imports no DOM, renderer or clock.** Bots play every game headless in Node, far faster than real time.

## How the player is told what to do

A player must always know the goal, the next step and where it is. None of that is left to model prose.

1. **The simulation writes the instructions.** `packages/sim/src/guide/` composes every quest's instruction and target, the next-step guide (`SimState.guide`) with its reason, control hints with device tokens, and the death line (`SimState.deathText`), from the spec's names and the built world. When the way is blocked it works back through closed exits, locks and missing items to the first thing the player can do. A bot that only follows `state.guide` wins the reference games, which is the proof the guide is truthful.
2. **The HUD shows them, and one place decides how much.** The message director (`packages/runtime/src/ui/director.ts`) takes every line the game could show (tracker, hints, toasts, cards, banners, lessons) and decides which reach the screen and when, by the policy of the game's text density (`MESSAGE_POLICY`): at `lean` the tracker is one short line with a marker on the target, and where and how appear only when the player stalls. HUD components and kits draw what the director hands them. The help panel always has goal, step and controls.
3. **Model-written text carries what the screen cannot show, in few words.** Goal, intro, dialogue, titles and item text are written in the game's voice inside the limits of its text style (`spec.meta.text`), follow the writing skills in `skills/`, are checked by `plainTextIssues` in `@gen/verify`, and are repaired or rebuilt from templates by `packages/pipeline/src/text/`. After repair the text is read again against the game that ships, so no line names what was cut.

## Where state lives

| State | Production | Local (`STORAGE=local`) |
|---|---|---|
| Jobs, games, reference cards, counters, locks, pending screenshots, build records | one DynamoDB table | `.data/db/` |
| Draft and published bundles, per-game images | S3 behind CloudFront, immutable keys (`games/<id>/v<n>/bundle.json`) | `.data/files/`, served at `/api/files/` |
| Library art and `manifest.json` | S3 `lib/`, synced by the deploy | `library/` |
| Raw play telemetry | DynamoDB with a TTL, never the public bucket | `.data/telemetry/` |
| What play data says | `telemetry/` in the repository, written by the `telemetry-export` workflow: per game its numbers, per-play traces and a brief; lessons, calibration, the probe file. The owner's page reads private copies in the table | same |
| Variant sets | `variants/` in the repository; a published variant is a game like any other | same |
| A creator's jobs and edit tokens, a player's saves, bindings and settings | the browser's `localStorage` | same |

Key layouts and record shapes are in `packages/server/README.md`.

In production the site runs on Vercel and rewrites `/api/*` to the API Lambda; the API starts the worker Lambda asynchronously, with no retries, so a job is never paid for twice. Intake runs inside the API request so questions appear at once. Publishing is automatic: when the pipeline returns, `runJob` calls `publishVersion` (`packages/server/src/publish.ts`), which writes the bundle, claims the version with a conditional write, lists the game in the gallery and stores its reference card. A failed job makes no game.

## How art reaches the screen

1. Generators and the spec name art by **slot key**, never by asset id: `enemy:moss_crab`, `terrain:cave:ground` (`packages/spec/src/slots.ts`).
2. The pipeline's asset stage resolves each slot against `library/manifest.json` (world slots by biome and role, entity slots by tags and then a small model choosing from a shortlist) and embeds the chosen manifest entries in the bundle as `ResolvedAssets`.
3. The runtime loads textures from the CDN, picks among alternates by a hash of world position, and draws a placeholder for anything missing or still loading, so a frame never waits on the network.

## Design decisions

- **A spec and one runtime, not code per game.** A spec in a closed vocabulary can be validated, repaired by code, played by bots and rendered by an engine tuned once by hand. Expressiveness grows by adding vocabulary.
- **Tiers, not numbers.** Models write tiers 1 to 5 and intent; `packages/spec/src/tuning.ts` turns tiers into values and auto-balance adjusts them from measured fights. Retuning the engine retunes every game.
- **Flat authoring schemas compiled in code.** Models fill small flat sections with enums; `compile` adds defaults, clamps, ids, references and lock-and-key order deterministically. Small schemas are also what strict structured output accepts.
- **Library-first art.** One painted style, matched by tags and varied by hue, so most games generate only a title card.
- **Screenshots come from the creator's browser.** It already has the real renderer. The visual check is optional: if no screenshots arrive in time, the game ships without it.
- **Code-first repair, then honest failure.** Most problems are fixed by code. Models repair only the sections an issue points at. If the game still fails, a ladder cuts optional content step by step, playing each step, and the creator is shown what was cut (`Job.changes`). A game the bots cannot finish does not ship.
- **Determinism end to end.** Worldgen and the sim use seeded RNGs only, so the world the bots proved is the world the browser builds.
