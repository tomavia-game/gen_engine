# gen_engine

gen_engine turns a one- or two-sentence idea into a game that plays in the browser: a side-view or top-down action game with characters, regions, quests and a boss, or an open world with districts, missions, vehicles or crafting and a final goal. Language models never write game code. They write a compact JSON game spec in a fixed vocabulary; engine code here validates the spec, generates its levels, plays it with bots to prove it can be finished, and runs it in the browser with a library of painted sprites.

A pnpm monorepo of TypeScript packages consumed as source. The site runs on Vercel; the API, the generation worker, storage and the CDN run on AWS.

## How it works

```
prompt
  ├─ intake      moderation and a small model: is it allowed, what kind of game, the design sheet's defaults
  │              ── the creator fills in the design sheet ──
  ├─ brief       top model: the loop, the cast, the regions, the boss (the title card image starts here)
  ├─ skeleton    mid model, parallel parts: fighters, people, regions, logic
  ├─ fill        in parallel: narrative and rules, encounters, tables, art matching
  ├─ compile     code: flat authoring sections -> GameSpec
  ├─ text pass   code and a small model: plain-language checks, failing lines rewritten or rebuilt
  ├─ verify      code: static checks, progression solver, bot playtests, auto-balance, a simulated human
  ├─ repair      code first, then models on the failing sections, then cut optional content
  ├─ visual      the creator's browser renders screenshots; a vision model judges them
  └─ publish     an immutable bundle on the CDN, listed in the gallery

browser: buildWorld(spec, seed) -> sim (60 Hz, deterministic) -> PixiJS or three.js renderer, React HUD, input, synthesised audio
```

Start with [docs/README.md](docs/README.md), which lists every page. [AGENTS.md](AGENTS.md) is the working agreement for anyone changing the code.

## Quickstart

Node 22 or later and pnpm 10 (`corepack enable` gives the pinned version).

```bash
pnpm install
pnpm test                 # vitest, every package
pnpm typecheck            # tsc per package, two at a time
PIPELINE=fake pnpm dev    # the site on http://localhost:3000, API in process, no model calls
```

With `PIPELINE=fake` the fixture pipeline returns one of the hand-written reference games with simulated progress, and data goes to `.data/` at the repo root. Without it the real pipeline runs and needs model keys in the environment (`ANTHROPIC_API_KEY`, `OPENAI_API_KEY`); with no Anthropic key every text stage runs on OpenAI stand-in models. `SUBQ_API_KEY` adds the "Write it with SubQ Savant" switch to the site.

One game from the command line, written to `packages/pipeline/out/<slug>/`:

```bash
pnpm --filter @gen/pipeline gen "a lighthouse keeper's cat who hunts storm sprites" --no-images
```

The API alone:

```bash
PIPELINE=fake pnpm --filter @gen/server dev        # http://localhost:8787
curl -s localhost:8787/api/health
```

## Layout

```
packages/spec       contracts: vocabulary, GameSpec, BuiltWorld, Sim API, tuning, API types, fixtures
packages/design     palettes, genre recipes, the design sheet, pattern cards, gameplay elements, voices, HUD kit choice, protected names
packages/sim        deterministic simulation; open-world systems in src/open
packages/worldgen   seeded level generators and world checkers
packages/verify     static checks, solver, playtest bots, state injection, auto-balance, the human model
packages/pipeline   model stages, prompts, authoring schemas, compile, repair, art matching, revisions, variant sets
packages/runtime    browser player: renderers, HUD kits, the message director, input, audio, saves, the play recorder
packages/assets     art library tooling
packages/telemetry  play recording, aggregation, traces, briefs for coding agents
packages/server     HTTP API, job runner, storage adapters, Lambda entry points
packages/evals      model evals on the engine's own jobs
apps/web            the Next.js site
infra/              CloudFormation stack, deploy script, request files
library/            the generated art, manifest.json, the spend ledger
skills/             writing and design skills loaded by pipeline stages and by coding agents
telemetry/, evals/  committed results, written by workflows
variants/           one game in several versions, for the owner to compare
scripts/            gates and checks (heavy.sh, flows.sh, replay-gate.sh, comments.mjs, docs-check.mjs)
```

## Deployment

A push to `main` that touches `packages/`, `infra/` or `library/` deploys the AWS stack (`infra/stack.yaml`) through GitHub Actions. The site is deployed with `scripts/deploy-vercel.sh`. The API goes first. [docs/OPERATIONS.md](docs/OPERATIONS.md) has the steps, the checks and the rollback.
