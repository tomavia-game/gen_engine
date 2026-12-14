# gen_engine

gen_engine turns a one- or two-sentence idea into a small game that plays in the browser. A person types a prompt, answers two or three quick questions, waits about two and a half minutes, and gets a side-view or top-down action game with a title card, characters, regions, quests, dialogue and a boss, or an open world: one seamless 3D map with districts, missions from givers, vehicles or crafting, and a final goal. Language models never write game code. They write a compact JSON game spec in a fixed vocabulary; engine code in this repository validates the spec, generates its levels, plays it with bots to prove it can be finished, and runs it in the browser with a library of 1,875 hand-painted sprites.

The project is a pnpm monorepo of TypeScript packages consumed as source. The web app runs on Vercel; the API, the generation worker, storage and the CDN run on AWS.

## How it works

```
prompt
  │
  ├─ 1 intake        OpenAI moderation + small model (Claude Haiku 5.5)
  │                  safety verdict, design axes, 2-3 onboarding questions
  │                  ── the player answers ──
  ├─ 2 brief         top model (Claude Opus 5.5): loop, fantasy, twist, cast, regions, boss
  │                  └─ title card image starts here (OpenAI image model)
  ├─ 3 skeleton      mid model (Claude Sonnet 5.5), four parallel parts:
  │                  fighters, people, regions, logic
  ├─ 4 fill          in parallel: narrative and rules (Sonnet), encounters (Sonnet),
  │                  tables (Haiku), asset matching (Haiku), optional custom sprites
  ├─ compile         code: flat authoring sections -> canonical GameSpec
  ├─ text pass       plain-language checks; a small model reads the first two minutes and must
  │                  name the goal, the first step and the place; failing lines are rewritten
  ├─ 5 verify        code: static checks, progression solver, bot playtests,
  │                  state injection, auto-balance
  ├─ repair          code first; then at most two Sonnet rounds; then degrade
  ├─ visual check    the creator's browser renders three screenshots; Haiku judges them
  └─ 6 publish       code: immutable bundle on the CDN, share link, listed in the gallery
                                │
GameBundle { spec, assets, balance }
                                │
browser: worldgen(spec, seed) -> BuiltWorld -> sim (60 Hz, deterministic)
         -> 2D renderer (PixiJS) or 3D (three.js: diorama, open world) + HUD (React) + input + synthesised audio
```

The player is always told what to do: the simulation writes each objective's instruction, a next-step guide and a target from the real world, and the HUD shows them with a waypoint, a goal briefing and a "What now?" panel. Model-written text follows the writing skills in [`skills/`](skills/).

Details: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) and [docs/PIPELINE.md](docs/PIPELINE.md).

### Open worlds

A prompt that asks for an open world (or for a city to roam, a world to survive in) gets a game with `spec.open`: every region becomes a district of one seamless map with roads, points of interest, building interiors and a border, generated from `(spec, seed)`. Two sandbox families share one core:

- **City sandbox:** vehicles to drive and steal, traffic and pedestrians, police with a five-rank wanted level, factions, guns with ammo, money and shops.
- **Survival sandbox:** trees, rock and ore to gather, recipes and stations, blocks to build with, tool tiers that open sealed districts, day and night.
- **Core with any theme:** districts, missions, mounts or vehicles, day and night and saving, for a fantasy kingdom, an archipelago or a colony.

Missions are offered by givers, state what to do, where, for what reward, with what time limit and what fails them before the player accepts, and can be retried (also when taken indoors) or abandoned; a story chain leads to a finale. The player sees a minimap with a route, a map screen, mission cards, and in a city a wanted meter and weapon wheel, in a survival world an inventory, crafting and a build bar. Open worlds render in 3D with an orbit camera (2D top-down when WebGL2 is missing or the device is slow) and save to the browser. The pipeline plays every story mission with a bot before a game ships.

Themes such as violence, guns, crime, police, drugs, gore and strong language are written plainly once the creator ticks "I am 18 or older"; four limits always hold (no sexual content, nothing that sexualises minors, no targeting of real people, no real-world harm instructions). Games are original: the structure of well-known genres, never the names, characters, maps or missions of an existing game.

The design, the contracts and the state of each part: [docs/OPENWORLD.md](docs/OPENWORLD.md).

## Quickstart

Requirements: Node 22 or later and pnpm 10 (`corepack enable` gives you the pinned version).

```bash
pnpm install
pnpm test                 # vitest across every package (about 10 minutes; see the memory note below)
pnpm typecheck            # tsc per package, two at a time
```

### Run the web app locally with the fixture pipeline

No keys needed. The API runs inside Next.js, data is written to `.data/` at the repo root, and the fixture pipeline returns one of the two hand-written regional reference games (side or top view, from the first onboarding answer) with simulated progress.

```bash
PIPELINE=fake pnpm dev    # http://localhost:3000
```

`pnpm --filter @gen/web dev:mock` goes further and replaces `@gen/server` with an in-memory mock of the API inside the Next.js process (`apps/web/lib/mockApi.ts`), which is useful for UI work only.

### Run the web app locally with the real pipeline

`PIPELINE` defaults to `auto`, which selects the real pipeline. It needs keys in the environment:

```bash
ANTHROPIC_API_KEY=... OPENAI_API_KEY=... pnpm dev
```

Without `ANTHROPIC_API_KEY` the pipeline runs every text stage on OpenAI stand-in models and records a note in the job's cost. In the shared build workspace the OpenAI key is injected by a network proxy; set `NODE_USE_ENV_PROXY=1` so Node's `fetch` uses it (see [AGENTS.md](AGENTS.md)).

To generate one game from the command line without the web app:

```bash
NODE_USE_ENV_PROXY=1 pnpm --filter @gen/pipeline gen "a lighthouse keeper's cat who hunts storm sprites" --no-images
```

Output goes to `packages/pipeline/out/<slug>/` (bundle, report, per-call cost and timings).

### SubQ Savant, a second set of text models

With `SUBQ_API_KEY` set the site shows a switch, "Write it with SubQ Savant", and a job made with it runs every text stage on SubQ's `subq-savant-1.4`, a small low-cost model (images and moderation stay on OpenAI). Measured on 2026-12-03: a game costs $0.03 to $0.09 of text and takes two to five times as long; see [docs/STATUS.md](docs/STATUS.md) for the runs and what is weak. From the command line:

```bash
NODE_USE_ENV_PROXY=1 pnpm --filter @gen/pipeline gen "a top-down dungeon crawler about a knight clearing a haunted crypt" --savant --no-images
```

Savant jobs also draw on a library of enemy behaviours that Savant wrote and the engine proved ([docs/ELEMENTS.md](docs/ELEMENTS.md)).

### Run just the API

```bash
PIPELINE=fake pnpm --filter @gen/server dev        # http://localhost:8787
curl -s localhost:8787/api/health
curl -s localhost:8787/api/jobs -H 'content-type: application/json' -d '{"prompt":"a fox who delivers letters"}'
```

## Repository layout

```
packages/spec      contracts: vocabulary, GameSpec, BuiltWorld, Sim API, asset manifest, tuning, HTTP API, pipeline host, fixtures
packages/design    palettes, genre recipes, onboarding axes, pattern cards from reference games, protected names
packages/sim       deterministic simulation (no DOM, no Date, no Math.random); open-world systems in src/open
packages/worldgen  seeded level generators for nine layouts and the seamless open world, plus geometry and world checkers
packages/verify    static checks, progression solver, playtest bots, state injection, auto-balance, per-mission open-world playtests
packages/runtime   browser player: PixiJS renderer, three.js renderers, React HUD, input, synthesised audio, browser saves
packages/assets    art library tooling: generation, slicing, quality checks, manifest
packages/pipeline  model stages, prompts, authoring schemas, compile, repair, asset resolution
packages/server    HTTP API handler, job runner, storage adapters (local, AWS), Lambda entry points
apps/web           Next.js app (Vercel): create, progress, play, gallery
infra/             CloudFormation stack, deploy script, deploy request file, stack outputs
library/           the generated art (WebP) plus manifest.json and the spend ledger
skills/            agent skills (SKILL.md): writing rules for game text and open-world design rules, loaded by pipeline stages and by coding agents
scripts/           deploy-vercel.sh, heavy.sh (machine-wide gate for tests when several agents work at once)
docs/              architecture, spec guide, pipeline, assets, operations, status
```

Each package has its own README with entry points, commands and gotchas.

## Deployment

- **AWS** (region `us-east-2`): one CloudFormation stack, `infra/stack.yaml`, deployed by GitHub Actions. Pushes to `main` that touch `packages/`, `infra/` or `library/` deploy automatically; pushing a change to `infra/deploy-request` redeploys the current commit. The deployed, non-secret endpoints are in [`infra/outputs.json`](infra/outputs.json).
- **Vercel**: project `gen-engine`, root directory `apps/web`, deployed with `scripts/deploy-vercel.sh` from a clean export of the current commit. At build time the app reads `infra/outputs.json` and rewrites `/api/*` to the API Lambda.

How to deploy, check health, read logs and roll back: [docs/OPERATIONS.md](docs/OPERATIONS.md).

## Documentation

| Document | For |
|---|---|
| [AGENTS.md](AGENTS.md) | The working agreement for coding agents and contributors. Read first. |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | The system as built, its seams and the reasons behind the main decisions. |
| [docs/SPEC.md](docs/SPEC.md) | The game spec and vocabularies, and how to add a mechanic end to end. |
| [docs/PIPELINE.md](docs/PIPELINE.md) | Model stages, routing, compile and repair, deadline, cost, smoke runs. |
| [docs/ASSETS.md](docs/ASSETS.md) | The art library, slot resolution and how to generate more art. |
| [docs/OPERATIONS.md](docs/OPERATIONS.md) | Deploying and operating the AWS stack and the web app. |
| [docs/OPENWORLD.md](docs/OPENWORLD.md) | Open worlds: the design, the contracts in `@gen/spec`, each system and its status. Art in [docs/OPENWORLD-ASSETS.md](docs/OPENWORLD-ASSETS.md). |
| [docs/STATUS.md](docs/STATUS.md) | What works, what is weak, and what to do next. |
| [docs/PLAN.md](docs/PLAN.md) | The original build plan, kept as a historical record. |
| [docs/design/reference-games.md](docs/design/reference-games.md) | Where the design pattern cards come from. |
| [packages/sim/ARCHITECTURE.md](packages/sim/ARCHITECTURE.md) | Simulation internals and how to add enemies and boss patterns. |
