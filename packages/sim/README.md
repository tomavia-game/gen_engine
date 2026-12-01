# @gen/sim

The deterministic simulation that plays every game spec against a generated world. It implements `Sim` from `@gen/spec`: fixed 60 Hz ticks, seeded RNG, plain-data state, no DOM, no `Date`, no `Math.random`. The browser player, the playtest bots and the tests all drive it the same way, which is why bots can play games headless in Node many times faster than real time.

## Entry points

- `@gen/sim` (`src/index.ts`): `createSim(options)`, `Game`, `ARCHETYPES`, `BOSS_PATTERN_IMPLS`.
- `@gen/sim/testing` (`src/testing.ts`): `asciiWorld`, `asciiArea`, `run`, `until`, `tap`, `input`, `stateHash` for tests.

The sim also writes the text that tells players what to do: each quest stage's `instruction` and `target`, the `guide` (the next actionable step, worked back through locks), quest and region events, and tutorial hints with control tokens. All of it is composed in code from the spec's names and the built world (`src/guide/`), never taken from model prose. See "Wayfinding" in ARCHITECTURE.md.

Open-world games (`spec.open`) add systems under `src/open/`, plugged in through the seam in `src/open/systems.ts`. The core (`src/open/core/`) streams the one large open area by distance, tracks the district under the player, runs the clock, day and night and sleep, spawns ambient enemies fairly, keeps the map, markers and discovery, handles death and respawn, and says when to save. Games without `spec.open` never reach any of it. Its contract for the other open-world systems is in ARCHITECTURE.md, "Open-world core". Vehicles, traffic and pedestrians (`src/open/vehicles/`) are described in ARCHITECTURE.md, "Vehicles and ambient life".

Internals, the per-tick order, collision, fairness rules and step-by-step guides for adding an enemy archetype or a boss pattern: [ARCHITECTURE.md](ARCHITECTURE.md).

## Commands

```bash
pnpm --filter @gen/sim typecheck
pnpm vitest run packages/sim
pnpm --filter @gen/sim perf        # performance script
node --import tsx packages/sim/src/open/core/perf-open.ts   # open-world tick cost (from the repo root)
```

## Rules

- Every enabled vocabulary id must have an implementation; `src/coverage.test.ts` checks every table against `@gen/spec/vocab.ts`.
- Random numbers come from `g.rand()` only. Never read the clock.
- Numbers come from `@gen/spec/tuning.ts` (tiers) or `src/feel.ts`; do not inline new constants.
- Player-facing sentences the engine writes use only spec names and world positions, through `src/guide/words.ts` and `names.ts`. Never put a spec id in one.
- Every enemy and boss attack goes through `startTell` and `endTell`, which enforce `FAIR.minTell`.
