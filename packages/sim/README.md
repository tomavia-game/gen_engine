# @gen/sim

The deterministic simulation that plays every game spec against a generated world. It implements `Sim` from `@gen/spec`: fixed ticks, a seeded RNG, plain-data state, no DOM. The browser player, the playtest bots and the tests all drive it the same way, which is why bots play games headless in Node far faster than real time.

It also writes the text that tells players what to do: every quest instruction, target, next step and control hint is composed in code from the spec's names and the built world (`src/guide/`).

Internals, the tick order, fairness and how to add an archetype or a boss pattern: [ARCHITECTURE.md](ARCHITECTURE.md).

## Entry points

- `@gen/sim` (`src/index.ts`): `createSim`, `Game`, `ARCHETYPES`, `BOSS_PATTERN_IMPLS`.
- `@gen/sim/testing` (`src/testing.ts`): `asciiWorld`, `asciiArea`, `run`, `until`, `tap`, `input`, `stateHash`.

## Commands

```bash
pnpm --filter @gen/sim typecheck
pnpm vitest run packages/sim
pnpm --filter @gen/sim perf
```

## Rules

- **Determinism.** Random numbers come from `g.rand()` only. Never read the clock, never call `Math.random`, never import DOM or renderer code.
- **Every enabled vocabulary id has an implementation**; `src/coverage.test.ts` checks every table.
- **Numbers** come from `packages/spec/src/tuning.ts` (tiers) or `src/feel.ts` (`FEEL`, the engine's own constants).
- **Handling** (`src/handling/`, [docs/FEEL.md](../../docs/FEEL.md)) is read only with `spec.feel`: an open world through `Game.handling`, a side-view or top-view game through `src/handling/flat.ts`. Without the field nothing in that folder runs. The numbers are in `packages/spec/src/feel.ts` and `packages/spec/src/feel2d.ts`.
- **Every enemy and boss attack** goes through `startTell` and `endTell`.
- **Engine sentences** use only spec names and world positions, never a spec id.
- **A rule every game reads** ships switched on only when no stored game loses a playtest; otherwise it goes behind the next simulation version ([docs/SPEC.md](../../docs/SPEC.md#versions)). Words the test player reads count as play (`packages/verify/README.md`).
- **People who remember** (`npc.memory`, `src/regard/`) and **places that change for good** (`spec.scars`, `src/scars/`) plug in through `src/mechanics/systems.ts`. A person the main story needs always does their part, however they feel, and never leaves. Once a place has changed, `game.world` is a copy that holds the changed area: read the area from `sim.world`, never from the world the game was built with.
- **Open-world systems** plug in through `src/open/systems.ts` and never edit the kernel.
