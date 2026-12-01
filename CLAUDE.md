# Working in this repo (same content as AGENTS.md)

gen_engine turns a prompt into a playable browser game. Models write a compact game spec; hand-built engine code validates it and plays it. Read `docs/PLAN.md` for the full picture before changing anything structural.

## Layout

```
packages/spec      contracts: vocab, GameSpec, BuiltWorld, Sim API, asset manifest, tuning, fixtures
packages/design    palettes, pattern cards from reference games, protected names
packages/sim       deterministic simulation (no DOM, no Date, no Math.random)
packages/worldgen  seeded level generators
packages/verify    static checks, playtest bots, state injection, auto-balance
packages/runtime   browser player: renderers, UI, input, audio
packages/assets    asset library tooling
packages/pipeline  LLM stages, prompts, compile, repair
packages/server    API handler, job runner, storage adapters, Lambda entry points
apps/web           Next.js app (Vercel)
infra/             CloudFormation and deploy scripts
library/           generated art plus manifest.json
docs/              plan, architecture, spec guide
```

## Commands

```bash
pnpm install
pnpm test                         # vitest, all packages
pnpm --filter @gen/sim typecheck  # typecheck one package
pnpm typecheck                    # typecheck everything
pnpm dev                          # web app in local mode
```

Packages are consumed as TypeScript source (no build step). Use relative imports inside a package and `@gen/<name>` across packages. Add a workspace dependency with `"@gen/spec": "workspace:*"`.

## Rules that keep the system sound

- `@gen/spec` is the contract. If you need a change there, make the smallest additive change, keep fixtures and tests passing, and call it out in your final report. Do not rename or remove existing fields.
- Every id in `vocab.ts` that is not `enabled: false` must be implemented by the sim. If you cannot implement one, set `enabled: false` rather than leaving it half done.
- The sim is deterministic: same spec, world, seed and inputs give the same result. Use the sim's seeded RNG. Never read the clock.
- Models write tiers and intent. Numbers live in `tuning.ts`. Do not push raw balance numbers into prompts or specs.
- Generated geometry must respect `sideEnvelope`. Required jumps stay within about 80% of what the player can do at that point.
- Every enemy and boss attack shows a telegraph for at least `FAIR.minTell` seconds.
- Game text never contains names of existing games, characters or franchises.
- No secrets in the repo. OpenAI and Vercel keys are injected by the workspace proxy; pass the placeholder `proxy-injected` where an SDK insists on a key. Node's fetch needs `NODE_USE_ENV_PROXY=1` in this workspace.

## Style

- TypeScript strict, ES modules, no default exports for library code.
- Comments explain why and the contract, not what the next line does.
- Tests sit next to the code as `*.test.ts`. A feature is not done until a test or a headless playtest exercises it.
- Keep files focused. Prefer several small modules to one large one.

## Git

- Branch `v1` is the integration branch. Feature work happens on `v1-<area>` branches in separate worktrees and is merged into `v1`.
- Commit in logical stages with clear messages. End commit messages with the attribution lines the session specifies.
- Do not push from a feature worktree; the lead integrates and pushes.
