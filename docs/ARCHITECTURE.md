# Architecture

This document describes gen_engine as it is built on the `v1` branch: how a prompt becomes a game, what each package is responsible for, the contracts between them, where state lives, and why the main design decisions were made. For the game spec itself see [SPEC.md](SPEC.md); for the model stages see [PIPELINE.md](PIPELINE.md).

## The idea in one paragraph

A game is data, not code. Models fill in a compact JSON document, the **game spec**, using only ids from a fixed **vocabulary** (enemy archetypes, boss attack patterns, abilities, level layouts, quest objectives and so on). Everything that makes a game feel good, such as jump physics, hit-stop, telegraphs, level geometry, camera, art and sound, is hand-built engine code that every spec inherits. Adding a mechanic to the engine makes it available to every future game.

## From prompt to play

```
browser (apps/web)                 API (packages/server)                 worker (packages/server + pipeline)
──────────────────                 ─────────────────────                 ───────────────────────────────────
POST /api/jobs {prompt} ─────────► guards (access code, budget, IP)
                                   runIntake (moderation + small model)
                       ◄────────── job: status "questions", 2-3 questions
POST /api/jobs/:id/start {answers} ► conditional write -> "running",
                                   edit token issued, worker launched ──► runPipeline:
GET /api/jobs/:id (poll) ◄─────────  reads job record                     brief, skeleton, fill, compile,
  progress screen shows stages,                                           verify (bots), repair, assets
  title, cast, title card                                                 writes draft bundle, sets
                                                                          status "needs_shots"
job.draftBundleUrl ───► ShotTaker renders the draft off screen,
                        POST /api/jobs/:id/shots ─► stored ─────────────► visual check (vision model),
                                                                          small fixes, final draft bundle
                                                                          publishVersion: games/<id>/v1/,
                                                                          listed in the gallery
                       ◄────────── job: status "done", gameId
/g/:id  GET /api/games/:id ──────► game record (specUrl on the CDN)
        fetch bundle from CDN, then in the browser:
        buildWorld(spec, seed) -> createSim(...) -> renderer, HUD, input, audio
POST /api/games/:id/publish {editToken} ► only for drafts made before automatic publishing
```

A **job** is one run of the pipeline for one prompt. A **game** is its result. A **bundle** (`GameBundle` in `packages/spec/src/api.ts`) is everything needed to play: the spec, the resolved assets for every art slot, and the balance multipliers found by verification. The level geometry is not stored: the browser regenerates it from the spec and seed, which is why world generation must be deterministic.

## Packages

### `@gen/spec`: the contracts

No logic beyond schema parsing and a few pure helpers. Every other package depends on it.

| File | Contract |
|---|---|
| `vocab.ts` | Every id a model may write, with the one-line description shown to the model, the views it works in and an `enabled` flag. |
| `spec.ts` | The canonical `GameSpec` zod schema and `parseSpec`. |
| `tuning.ts` | Tier tables (tier 1 to 5 to numbers), movement constants, fairness floors (`FAIR`), difficulty multipliers, the regional difficulty ramp and enemy floors (`RAMP`), `sideEnvelope`. |
| `world.ts` | `BuiltWorld`, `Area`, tiles, spawns, decor, exits: the generator output shared by the sim and the renderer. |
| `sim.ts` | `Sim`, `InputFrame`, `SimState`, `SimEvent`, `Injection`, `CreateSim`. |
| `assets.ts`, `slots.ts` | The asset manifest, resolved assets and the slot-key scheme. |
| `words.ts` | How a spec name reads in a sentence: articles for boss and place names and the preposition for being in a place (`bossInSentence`, `placeInSentence`, `inPlace`), and plurals (`plural`: "2 Raw Fish", "3 Grey Wolves"). Shared by the simulation's instructions and the pipeline's text templates. |
| `verify.ts` | `Issue`, `PlaytestResult`, `VerifyReport`, `Verify`. |
| `api.ts` | HTTP types: `Job`, `StageStatus`, `GameRecord`, `GameBundle`, `Shot`. |
| `pipeline.ts` | `PipelineHost`, `RunIntake`, `RunPipeline`: the seam between the pipeline and whatever hosts it. |
| `content.ts` | `CONTENT_LIMITS`: the four limits every game keeps, mature or not. |
| `fixtures/` | Four hand-written reference games that every package tests against (`FIXTURES`): two regional, `side_emberwake` and `top_lanternfox` (`REGIONAL_FIXTURES`), and two open-world, `open_saltmarrow` (city) and `open_sundered_vale` (survival) (`OPEN_FIXTURES`). |

Open worlds (one seamless world, missions, vehicles, wanted level, crafting and building) are designed in [OPENWORLD.md](OPENWORLD.md); their contracts are in the files above, behind `spec.open`.

### `@gen/design`: curated creative data

Thirty palettes, fourteen genre recipes, nine onboarding axes (view, genre, combat, structure, progression, narrative, tone, length, difficulty), ninety pattern cards distilled from reference games, and a list of about 425 protected names (existing games, characters, franchises) with `findProtectedNames`. Cards are written in the engine's vocabulary and validated against it by tests. `docs/design/reference-games.md` explains where each card came from. It also holds the gameplay-element library (`src/elements/`): enemy behaviours written by SubQ Savant, proven by the engine's bots and reviewed, which the pipeline offers to the encounters stage and compiles by id when elements are on ([ELEMENTS.md](ELEMENTS.md)).

### `@gen/sim`: the simulation

`createSim(options)` returns a `Sim` that advances in fixed 1/60 s ticks. It has two player controllers (side view with coyote time, jump buffering, variable jump, wall jump, dash, glide and more; top view with eight-way movement, dodge, sprint and twin-stick aim), melee and ranged combat with elements and status effects, all 20 enemy archetypes and 18 boss attack patterns from the vocabulary, every object type, quests, dialogue graphs, event-condition-action rules, shops, XP and upgrade drafts, waves and region transitions. State is one plain-data tree, so `save()` and `load()` are JSON. `inject()` puts the game into a chosen situation for tests and verification. The `guide` module writes quest instructions, objective targets, the next-step guide and control hints (see "How the player is told what to do"). Internals and extension steps are in [`packages/sim/ARCHITECTURE.md`](../packages/sim/ARCHITECTURE.md).

### `@gen/worldgen`: level generation

`buildWorld(spec, seed)` makes one `Area` per region with the generator for its layout (`side_linear`, `side_vertical`, `side_hub`, `side_arena`, `top_dungeon`, `top_overworld`, `top_arena`, `top_chambers`, `top_town`). `planWorld` first decides the order regions are reached in and which abilities the player holds on entry, so side-view jumps are sized from `sideEnvelope` for that point in the game, and keys are placed before the gates that need them. Each region's ordered pacing **beats** (intro, teach, platforming, key_door, boss and so on) become hand-authored parametric chunks or rooms. `checkWorld` re-checks the result (reachability, envelope, spawns). Generators also emit **decor**: visual-only props keyed by slot.

### `@gen/verify`: proving a game sound

`verify(spec, options)` runs a list of stages and returns a possibly fixed spec and a `VerifyReport`:

1. **static**: code-first fixes (duplicate ids, view mismatches, dangling references, structure, dialogue, boss phases), then checks: references, view compatibility, structure, dialogue reachability, fairness, quests, rules, text (protected names; promises the game does not keep; wave counts), win and lose conditions, the regional difficulty ramp (a region more than `RAMP.maxStep` harder than the hardest one before it is lowered), and a **progression solver** that searches an abstract model of regions, gates, items, abilities and quests to prove the win is reachable without dead ends.
2. **checklist**: evaluates the design brief's requirement checklist against the spec.
3. **playtest** (dynamic): a goal-directed bot plays the whole game on a freshly built world with the real sim, following quest objectives, fighting, talking and using objects. It reports completion, deaths, time, and exactly where and why it got stuck. After a won run, each shop's cheapest price is checked against the currency the bot held by the next boss fight (and lowered to it, or covered by a start purse when the bot held none); top-view push blocks are shoved about carelessly and must still reach a plate; a permadeath game gets a warning when the mid-skill bot fell or nearly fell; a run-based game with `meta.runs` (#220: a small fixed set of run worlds, run r built and played from `runSeed(meta.seed, r)`, run 0 the play seed's world) has each other run world played whole by the last dynamic stage, `runs`, since the browser starts the next one after each fall; and the low-skill bot plays the first three minutes, where a fall outside a boss region is a warning that a newcomer meets a fight they cannot yet take (`playtest.opening_hard`).
4. **inject** (dynamic): starts each boss fight at each phase, stands in front of every gate with and without its requirement, and replays each main quest stage, using `Sim.inject`.
5. **balance** (dynamic): measures boss fights and region damage with the mid-skill bot and derives multipliers (`report.balance`, passed to the sim as `SimOptions.balance`) that bring fights into target windows, then plays again to confirm.
6. **human** (dynamic, feedback round): the game as the chosen difficulty's player meets it. A human model sits between the bot's intended input and the simulation (a person's reaction, press rate, timing error, wrong presses, lapses, reading pauses, learning across attempts; `packages/verify/src/dynamic/human/`). Each boss is fought as that profile over several seeds and its multipliers are steered into the difficulty's window (relaxed is proven with a newcomer, standard with an average player, tough with a practised one; `HUMAN` and `HUMAN_PASS` in `tuning.ts`); then the profile plays the whole game once. The result is `report.human`, stored on the bundle and shown to the creator as one plain line. That line reports how *our test player* did (a simulated player that reacts later than a bot, makes mistakes and gets a limited number of tries); it never claims that an average person can beat a fight. Open worlds get the same pass after their mission runs (`dynamic/open/human.ts`), on the job's clock (`HumanOptions.clockMs`) like the regional stage. Boss steering moved here from the mid-skill bot, whose rate of hitting no person has.

Every issue carries a stable code (`packages/verify/src/codes.ts`), a path into the spec and a message written so a repair model can act on it.

### `@gen/runtime`: the browser player

`GamePlayer` (a React component) owns the loop: input is read, the sim steps in fixed ticks (`FixedStep`, at most five catch-up ticks per frame), then the renderer draws with interpolation, audio reacts to sim events, and the HUD reads a store updated a few times a second. The pieces meet only through `src/contracts.ts`:

- `Renderer`: `createRenderer2D` is a PixiJS renderer with painted terrain contours, parallax backdrops, lighting, particles, telegraphs, post-process treatments and decor planning (which of the generator's decor entries are actually drawn).
- `InputSource`: keyboard and mouse, gamepad, touch (virtual stick and context buttons).
- `AudioEngine`: synthesised sound effects in four kits and a generative music engine with twelve moods; there are no audio files.
- `Hud`: React HUD and menus with six themes (health, objective tracker with the next step, objective waypoint, goal briefing and "What now?" help, boss bar, dialogue with choices, shop, level-up draft, pause, title, results).

In verification mode (`onShots`), the player fast-forwards the sim with scripted input and captures three moments (`start`, `traverse`, `fight`) with the real renderer.

### `@gen/assets`: the art library tooling

Generates, slices, checks and catalogues the painted sprite library in `library/`. Used offline, not at request time, except that the pipeline uses its image processing for the rare custom sprite. See [ASSETS.md](ASSETS.md).

### `@gen/pipeline`: prompt to bundle

Exports `runIntake` and `runPipeline` (the `PipelineHost` seam), plus `compile`, `decompile`, `renameProtected` and the model router. Stages, prompts, schemas, routing and cost are in [PIPELINE.md](PIPELINE.md).

### `@gen/telemetry`: how people really play

Every play of a game with an id is recorded anonymously and fed back (design and decisions: [feedback/streams/h-telemetry.md](feedback/streams/h-telemetry.md); what is collected and how to switch it off: [OPERATIONS.md](OPERATIONS.md), "Play telemetry"). The contracts are in `packages/spec/src/telemetry.ts`: the wire format (`TelemetryBatch`: a random per-play session id, the game and version, and compact events built only from spec ids, fixed words and small numbers), the limits, and the formats of the committed files.

- **Recorder** (`src/record/`): a pure function of what the player shell already sees (sim state, the frame's events, the input frame, a few host signals). It follows quest stages and missions, names what caused a fall, detects spells without progress and classifies them (idle, circling, far from where the guide points, wandering), numbers boss attempts, counts revisits, and samples the player's position onto a coarse grid once a simulated second. It never writes to the sim and costs about two microseconds a frame. The same code runs under the headless bots (`record/botSession.ts`), which is how the aggregator is tested on real play.
- **Collector** (`packages/runtime/src/telemetry/`): the browser shell around the recorder. It makes the session id, honours the pause-menu switch and the browser's do-not-track and Global Privacy Control signals, sends a batch every 30 seconds and a last one by `sendBeacon` when the page is hidden, and disables itself on any error. It is off in verification and screenshot modes and without a game id. Because it sits in the player and not in a game's files, games made before it existed are recorded too.
- **Route and raw store** (`packages/server/src/telemetry.ts`): `POST /api/telemetry` validates a batch against the strict schema, refuses unknown games, rate-limits per sender (by a daily hash, not an address) and in all, and stores the batch in the private table for 90 days. Nothing raw is ever written to the bucket, which is public through the CDN.
- **Aggregator and export** (`src/aggregate/`, `packages/server/scripts/telemetry-export.ts`, the `telemetry-export` workflow): raw batches after a cursor are folded into mergeable per-game accumulators (counts, sums, fixed-bucket histograms, sparse grids), so the export is incremental and exactly-once while raw data expires; the accumulator is kept in each game's file. From them it writes `telemetry/games/<id>.json`, `index.json`, `lessons.json` with `LESSONS.md`, and `calibration.json`, and commits them. A game appears only from three plays on; until then its accumulator stays private.
- **Readers**: verification's human model reads `calibration.json` (people against the bot per kind of step, boss fights by attempt and difficulty); the gallery's reference cards read `index.json`; the pipeline's brief and skeleton stages receive the lessons that bear on the game being made as a block in their context (`packages/pipeline/src/lessons.ts`). Each treats an empty file as no data, and with no lessons every model request is byte-identical.

### `@gen/server`: API and jobs

`handleApi(request)` is a framework-agnostic handler on web-standard `Request` and `Response`, so the same code runs inside Next.js locally, in the API Lambda, and in a small Node dev server. Dependencies are built from the environment on first use: storage adapter (`STORAGE=local|aws`), pipeline (`PIPELINE=real|fake|auto`), job launcher (in process locally, async Lambda invoke on AWS) and limits. `runJob` runs the pipeline for one job and never throws, so an async Lambda invoke is never retried into a second paid run.

Routes: `GET /api/health`; `POST /api/jobs`; `GET /api/jobs/:id`; `POST /api/jobs/:id/start` (also accepted as `/answers`); `POST /api/jobs/:id/shots`; `GET /api/games?limit=n`; `GET /api/games/:id` (with the game's revisions when the edit token is presented); `POST /api/games/:id/publish`; `POST /api/games/:id/revise` (a revision job: the creator's change, proved by the bots and published as the next version, at most three per game); and, with local storage only, `GET /api/files/<key>` to serve stored files and the library without a CDN; `POST /api/telemetry` (anonymous play telemetry from the player, open to players, validated, size- and rate-limited.

### `apps/web`: the site

Next.js App Router. Pages: `/` (create: prompt, then onboarding questions), `/make/[id]` (the design sheet, with intake's notice above it when the prompt asked for a kind of game the engine cannot make yet; the progress screen, which lists what the build cut or simplified (`Job.changes`) before the game opens; and the hidden `ShotTaker` that renders draft screenshots), `/g/[id]` (play, share image; the creator's browser says the game is in the gallery), `/gallery` (every finished game). `app/api/[...path]/route.ts` serves the API in process unless an API origin is configured, in which case `next.config.ts` rewrites `/api/*` to the API Lambda. The browser remembers its jobs and edit tokens in `localStorage`, so only the creator's browser sees the creator's notes and can publish an old draft.

## How the player is told what to do

A game is only playable if the player can always answer three questions: what is my goal, what do I do next, and where. Three layers make sure of it, and none of them trusts model prose for the answer.

1. **The simulation writes the instructions.** `packages/sim/src/guide/` composes every quest's `instruction` and `target` (`QuestView`), and a next-step `guide` (`SimState.guide`), from the spec's names and the built world: "Open the chest in the Pinewood to get the Ember Boots", with the reason "The way to the Frozen Stair needs a dash" and a target point. When the way is blocked it works backwards through closed exits, locked doors and missing items to the first thing the player can actually do. Control hints are engine-written too, with tokens (`{jump}`, `{interact}`) that the HUD replaces with the glyphs of the device in use. A verification test proves the guide is truthful: a bot that only follows `state.guide` wins both reference games. The death screen's line is the engine's too (`SimState.deathText`, `guide/death.ts`): what knocked the player down, where, and one tip for that kind of attack; the model's lose text is used only for a fall to the boss it names or in that boss's region.
2. **The HUD shows them.** The objective tracker shows the instruction and a highlighted "Next" step with its reason; a waypoint marker sits on the target, or an edge arrow with a label and distance points to it; the title screen and a briefing card at the start state the goal (`spec.text.goal`) and the first step; the "What now?" panel (H, Tab, left stick click, or the "?" button) repeats goal, next step and controls at any time.
3. **Model-written text is held to plain language.** Goal, intro, dialogue, titles, banners and item text follow the writing skills in `skills/` (loaded into each stage's prompt). `plainTextIssues` in `@gen/verify` checks the result (the goal names what winning needs, a quest giver names the target and the place, shopkeepers name what they sell, no filler or riddles). The pipeline's text pass (`packages/pipeline/src/text/`) then shows a small model only the first two minutes of the game and asks it for the goal, the first step and the place; if its answers do not match the spec, or checks fail, one rewrite call fixes the failing lines, and anything still failing is rebuilt from code templates. After repair, the text is read again against the game that ships (`text/stale.ts`, `text/final.ts`): lines naming what was cut, promising what the player can no longer get, or describing stages that changed are dropped or rebuilt from the final stages.

## Open worlds

A spec with `open` describes one seamless world instead of a chain of separate regions. The full design is in [OPENWORLD.md](OPENWORLD.md); this is how it sits in the packages.

| Layer | Where | What it does |
|---|---|---|
| Contracts | `packages/spec` (`spec.ts`, `world.ts`, `sim.ts`, `tuning.ts`, `content.ts`) | `spec.open`, tables for vehicles, factions, pedestrians, blocks and recipes, `Quest.mission`, `Area.open` (districts, roads, points of interest, buildings, block layer), `SimState.open`, `SaveGame`, tuning blocks (`OPEN`, `VEHICLE`, `WANTED`, `BLOCKS`, `MISSION`, `OPEN_FAIR` and others), `CONTENT_LIMITS`. All additive and optional. |
| World | `packages/worldgen/src/open/` | Every `top_open` region becomes a district of one area (id `"open"`, 192 to 320 tiles per side): district layout, terrain and water, seals with one crossing per gated district, a road graph, lots and buildings, points of interest with interiors (`int_<poi>`), resource blocks, spawns and decor. Exact arithmetic only, so every browser builds the world the bots verified. `checkOpenWorld` proves reachability, crossings and supply. |
| Simulation | `packages/sim/src/open/` | Systems registered through one seam (`systems.ts`, `register.ts`): `core` (streaming entities by chunk, clock, saves, safety), `vehicles` (driving, traffic, pedestrians), `crime` (wanted level, police, factions, arsenal, money), `survival` (mining, crafting, building, night), `missions` (offer, stages, timers, fail conditions, retry and abandon, ten mission objectives). The guide writes mission instructions and targets as for any quest. |
| Verification | `packages/verify/src/open/`, `src/dynamic/open/` | Static checks and the solver understand tools, vehicles, recipes and mission chains. `missionPlan` puts the bot at the start of each story mission by injection; the open-world bot walks and drives the road graph, fights with guns, gathers, crafts and builds. Boss fights are auto-balanced as in regional games. On the first seed of a game with a wanted level the bot also tries to lose three and five stars from the first mission's start, and the share of moving traffic around it is counted (warnings when either fails); the acceptance run drills Retry on every failable story stage. |
| Pipeline | `packages/pipeline/src/stages/open*.ts`, `compile/open/`, `skills/` | Intake detects an open-world request and its family; authoring sections for districts, missions and tables compile into the spec, with code repairs (sources for needed items, placing items for built blocks, fair timers). The open-world ladder simplifies or cuts failing missions and keeps districts and the story chain. Nine design skills are loaded into the stage prompts. |
| Player | `packages/runtime/src/render3d/open/`, `render2d/open/`, `ui/open/`, `player/saves.ts` | A streamed 3D world with an orbit camera, buildings that cut away, day and night, directional vehicle sprites; a 2D top-down fallback; the open-world HUD (minimap with route, map screen, mission cards, wanted meter, weapon wheel, inventory, crafting, build bar); one browser save per game (it loads only into the same game content; a controls-only version keeps it). |
| Mature flow | `packages/pipeline` (intake, prompts), `packages/server`, `apps/web` | Intake lists the mature themes in a prompt; the creator may confirm they are 18 or older; a confirmed job is written plainly, an unconfirmed one toned down. `CONTENT_LIMITS` are checked on every game's text. The play page shows a content notice. |

Why one area and not many: a seamless world needs one coordinate space for roads, vehicles, pursuit and the minimap. The simulation keeps a single collision grid for it but only keeps entities near the player alive, so cost follows what is on screen, not the size of the map.

## Seams

There are three seams that let packages be developed and replaced independently.

1. **The contracts in `@gen/spec`.** The spec, world, sim API and asset formats are the only things packages share. Changes are additive only, because published bundles are immutable and must keep loading.
2. **The pipeline host** (`PipelineHost` in `packages/spec/src/pipeline.ts`). The pipeline asks its host for configuration (`env`), the library manifest, a place to put generated images, a progress sink and client screenshots. The server's `JobHost`, the CLI in `packages/pipeline/scripts/gen.ts` and the smoke script each implement it. The server reaches the pipeline only through `packages/server/src/pipeline/index.ts`, which also supplies the fixture pipeline (`PIPELINE=fake`).
3. **The runtime contracts** (`packages/runtime/src/contracts.ts`). Renderer, input, audio and HUD each implement one interface. The 3D renderers (the diorama for regional top-view games and the open-world renderer) implement the same `Renderer` interface, which is why the player shell can fall back from 3D to 2D on a weak device.

## Request lifecycle in production

```
browser ──► Vercel (Next.js, apps/web)
              │  /api/* rewritten (build-time, from infra/outputs.json)
              ▼
            API Lambda (function URL, 1 GB, 30 s) ── handleApi
              │  reads and writes ───────────────► DynamoDB table (jobs, games, counters, screenshots)
              │  invokes asynchronously ─────────► worker Lambda (3008 MB, 600 s, no retries) ── runJob
              │                                      │ writes bundles and per-game images ─► S3 bucket
              ▼                                      ▼
            browser fetches bundles, library art, title cards ◄── CloudFront (CDN over the bucket)
```

- **Intake** runs inside the API request (`POST /api/jobs`), so the player sees questions immediately. Its model call is capped at 30 seconds by its own deadline.
- **The worker** loads the job, runs `runPipeline` with a `JobHost`, writes progress to the job record after every stage, and finally writes the draft bundle and a game record. The pipeline's own deadline is 170 seconds; the Lambda limit is 600.
- **Screenshots**: when the pipeline reaches the visual check, `JobHost.requestShots` writes a draft bundle, sets the job to `needs_shots` with its URL, and polls storage for up to `SHOTS_WAIT_MS` (25 s by default) while the creator's browser renders it off screen and uploads up to three small WebP or JPEG images. As soon as the browser has loaded the draft it posts `POST /api/jobs/:id/shots/started` (no body); with that mark stored beside the shots, the wait stretches to `SHOTS_SLOW_WAIT_MS` (90 s by default) from the request, so a slow device (software WebGL, a background tab) still gets its screenshots in. Both defaults are `SHOTS_LIMITS` in `@gen/spec`; the browser gives up a little after the slow wait, and the pipeline waits at most 100 s (`stages/visual.ts`). If nothing arrives, the check is skipped, never failed. Each finished build logs `[visual] ran` or `[visual] skipped: <reason>` (`jobs/run.ts`).
- **Revisions**: `POST /api/games/:id/revise` checks the request (token, limits, budget, the per-game lock, the content check) inside the API request and launches the worker with a revision job; the worker runs `runRevision` on the game's current bundle and publishes a proved result as the next version through `publishVersion`. Any other outcome leaves the game as it was.
- **Polling**: the progress screen polls `GET /api/jobs/:id`. A running job with no update for 12 minutes is reported as failed.
- **Publishing** is automatic: when the pipeline returns, `runJob` calls `publishVersion` (`packages/server/src/publish.ts`) before it marks the job done. It writes the bundle to `games/<id>/v<n>/`, claims the version with a conditional write on the game record (the item's `ver` attribute), marks the game published (DynamoDB index `gsi1`), which puts it in the gallery, and stores the game's reference card. A failed job never reaches it, so it makes no game. Revisions and other new versions go through the same function. `POST /api/games/:id/publish` remains for drafts made before this change (version 0, unpublished): only a holder of the edit token, returned once when the job starts, can publish one.

## Where state lives

| State | Production | Local (`STORAGE=local`) |
|---|---|---|
| Jobs (status, stages, reveal, cost, intake state) | DynamoDB `job#<id>`, 30-day TTL | `.data/db/jobs/<id>.json` |
| Games (record, draft keys, edit token hash, version `ver`) | DynamoDB `game#<id>` | `.data/db/games/` |
| Reference cards of published games | DynamoDB `pk="refs"`, `sk=<gameId>` | `.data/db/refs/<gameId>.json` |
| Per-IP daily job counters, daily spend counter, daily telemetry counters (per sender by a salted hash that changes daily, per sender and game, and global), revision attempts and locks (`revtry#`, `revlock#`) | DynamoDB `ctr#...` with TTL | `.data/db/counters/` |
| Client screenshots, waiting for the visual check | DynamoDB `shots#<jobId>`, 1-day TTL | `.data/db/shots/` |
| Build records of finished and failed jobs (operator-only: the game as written, the report, the ladder; `jobs/record.ts`) | DynamoDB `pk="build#<jobId>"`, `sk="build"`, 30-day TTL (not the bucket: the CDN serves every bucket key) | `.data/db/builds/<jobId>.json` |
| Draft bundles `games/<id>/draft/<hash>/bundle.json` | S3 via CloudFront | `.data/files/`, served at `/api/files/` |
| Published bundles `games/<id>/v<n>/bundle.json` | S3 via CloudFront | same |
| Per-game images `games/<id>/a/<hash>-<name>` | S3 via CloudFront | same |
| Library art and `manifest.json` | S3 `lib/`, synced by the deploy | `library/` in the repo, served at `/api/files/lib/` |
| Raw play telemetry (one validated batch per record, nothing about the sender) | DynamoDB `tel#<UTC day>`, 90-day TTL; never in S3 | `.data/telemetry/<day>/` (outside `files/`, not served) |
| Which jobs and games this browser made, edit tokens | browser `localStorage` | same |
| Game play state | in memory in the browser; nothing is saved between visits except volume settings | same |
| Aggregates of play (per game, lessons, calibration) | files under `telemetry/` in the repository, committed by the `telemetry-export` workflow; accumulators of games with fewer than three plays in DynamoDB `telacc#<game>` | `telemetry/` (or `TELEMETRY_DIR`), `.data/db/telpending/` |

Every bundle and asset key is immutable (content-addressed or versioned) and cached for a year; only `lib/manifest.json` is short-lived.

## How assets reach the screen

1. Generators and the spec name art by **slot key**, never by asset id: `enemy:moss_crab`, `prop:forest:tall`, `terrain:cave:ground`, `backdrop:snow:far` (`packages/spec/src/slots.ts`).
2. The pipeline's asset stage resolves every slot the game uses against `library/manifest.json`: world slots offline by biome and role, with several alternates; entity slots offline by tags, then refined by a small model choosing from a shortlist and setting hue shifts. Where the library fits poorly, it may generate a custom sprite within the per-game image cap. The result is `ResolvedAssets`: slot to asset id (plus alternates, hue, tint, scale or an absolute URL), with the manifest entries embedded so the browser needs no second fetch.
3. The runtime loads textures from `ResolvedAssets.base` (the CDN's `lib/` prefix) plus each asset's `file`, picks among alternates by a hash of world position so placement is stable, bakes hue rotations, and draws a placeholder for anything missing or still loading, so a frame never waits on the network.

## Key design decisions

**A spec and one runtime, not code per game.** Generated code is hard to verify, slow to debug and inconsistent in feel. A spec in a closed vocabulary can be validated, repaired by code, played by bots and rendered by an engine whose controls, camera and feedback were tuned once by hand. The cost is expressiveness, which grows by adding vocabulary; custom behaviours (small interpreted state machines in the spec) are the sandboxed escape hatch.

**Simulation separate from rendering.** The sim has no DOM or renderer imports and no clock. This lets verification play every game headless in Node many times faster than real time, makes replays and save states trivial, and allows a second renderer over the same simulation.

**Tiers, not numbers.** Models are poor at balance numbers and good at intent. They write tiers 1 to 5; `tuning.ts` turns tiers into values, region difficulty and the difficulty setting scale them, and auto-balance adjusts them from measured bot fights. Retuning the engine retunes every game.

**Flat authoring schemas compiled in code.** Models do not write `GameSpec` directly. They fill flat authoring sections with enums and sentinels (`packages/pipeline/src/authoring/schemas.ts`), and `compile()` turns them into the canonical spec: defaults, clamps, id slugging, reference remapping, view fixes and lock-and-key ordering all happen in deterministic code. Strict structured output keeps responses parseable, but measurement showed Claude's strict decoding compiles schemas of about 60 nodes and rejects ones of about 70 (`packages/pipeline/smoke-results/_probe.json`). That limit is why the skeleton is written as four parallel parts (fighters, people, regions, logic) and the brief as a core call plus an extras call. When a provider still rejects a schema, the router loosens large enums to described strings, then falls back to instructed JSON with validation and one corrective retry.

**Library-first assets.** Generating art per game is slow (10 to 40 seconds per image), costly and inconsistent. A library of 1,875 assets in one painted storybook style, matched by tags and roles and varied by hue rotation, makes most games need only the title card image. See [ASSETS.md](ASSETS.md).

**Client-side screenshots for the visual check.** Rendering a WebGL game on a Lambda would need a headless GPU stack. The creator's browser already has the real renderer, so it renders the draft off screen and uploads three small images. The check is optional by design: if the browser does not answer within the wait, the pipeline ships without it.

**Code-first repair and graceful degradation.** Most problems are fixed by code (compile repairs, verify's fix passes, the repair ladder's code rungs: other world seeds, simpler layouts, counts the world holds, softer bosses). Models are asked to repair only the authoring sections an issue points at, and their replies are merged by id. If the game still does not pass, a simplification ladder cuts optional content, opens gates, simplifies layouts and, only at the end, reduces the game to its spine (start region, final region and boss), playing each step until the bot wins; what a cut leaves behind (a shop row twice, a side quest counting chests that went) is tidied before each step is played, the text is then made consistent with what remains, and the creator is shown in plain lines what was cut or simplified (`Job.changes`). See [PIPELINE.md](PIPELINE.md#compile-and-repair).

**Determinism end to end.** Worldgen and the sim use seeded RNGs only, so the world the bots verified is the world the browser builds, and a failing playtest can be reproduced exactly from `(spec, seed)`.
