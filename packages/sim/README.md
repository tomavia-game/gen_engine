# @gen/sim

The deterministic simulation that plays every game spec against a generated world. It implements `Sim` from `@gen/spec`: fixed 60 Hz ticks, seeded RNG, plain-data state, no DOM, no `Date`, no `Math.random`. The browser player, the playtest bots and the tests all drive it the same way, which is why bots can play games headless in Node many times faster than real time.

## Entry points

- `@gen/sim` (`src/index.ts`): `createSim(options)`, `Game`, `ARCHETYPES`, `BOSS_PATTERN_IMPLS`.
- `@gen/sim/testing` (`src/testing.ts`): `asciiWorld`, `asciiArea`, `run`, `until`, `tap`, `input`, `stateHash` for tests.

Internals, the per-tick order, collision, fairness rules and step-by-step guides for adding an enemy archetype or a boss pattern: [ARCHITECTURE.md](ARCHITECTURE.md).

## Commands

```bash
pnpm --filter @gen/sim typecheck
pnpm vitest run packages/sim
pnpm --filter @gen/sim perf        # performance script
```

## Rules

- Every enabled vocabulary id must have an implementation; `src/coverage.test.ts` checks every table against `@gen/spec/vocab.ts`.
- Random numbers come from `g.rand()` only. Never read the clock.
- Numbers come from `@gen/spec/tuning.ts` (tiers) or `src/feel.ts`; do not inline new constants.
- Every enemy and boss attack goes through `startTell` and `endTell`, which enforce `FAIR.minTell`.
