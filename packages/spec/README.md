# @gen/spec

The contracts every other package shares: the vocabulary, the `GameSpec` schema, the generated world format, the simulation API, the asset manifest and slot keys, tuning tables, the verification report, the HTTP API types and the pipeline host seam. It has no runtime logic beyond zod parsing and small pure helpers, and depends only on `zod`.

## Entry points

- `@gen/spec`: everything (`src/index.ts` re-exports each file).
- `@gen/spec/fixtures`: `FIXTURES`, the two hand-written reference games (`side_emberwake`, `top_lanternfox`), parsed.
- `@gen/spec/<file>` for a single file, for example `@gen/spec/vocab`.

| File | Holds |
|---|---|
| `vocab.ts` | Every id a model may write, its prompt description, views and `enabled` flag; `available()`, `describe()` |
| `spec.ts` | `GameSpec` and its parts; `parseSpec` |
| `tuning.ts` | Tier tables, `SIDE` and `TOP` movement constants, `FAIR` floors, difficulty multipliers, XP, `sideEnvelope` |
| `world.ts` | `BuiltWorld`, `Area`, `Tile`, spawns, decor, exits |
| `sim.ts` | `Sim`, `InputFrame`, `Button`, `SimState`, `SimEvent`, `Injection`, `TICK_HZ` |
| `assets.ts`, `slots.ts` | `Asset`, `AssetManifest`, `ResolvedAssets`; `slot` key builders, `DECOR_CATEGORIES` |
| `verify.ts` | `Issue`, `PlaytestResult`, `VerifyReport`, `Verify` |
| `api.ts` | `Job`, `StageStatus`, `GameRecord`, `GameBundle`, `Shot` |
| `pipeline.ts` | `PipelineHost`, `RunIntake`, `RunPipeline` |

## Commands

```bash
pnpm --filter @gen/spec typecheck
pnpm vitest run packages/spec
```

## Rules

- Changes are additive only. Never rename or remove a field: published game bundles are immutable JSON and must keep loading. Call out any change here in your report.
- A new vocabulary id must be implemented by `@gen/sim` (its coverage test checks) or carry `enabled: false`.
- Keep the fixtures valid and meaningful: every package tests against them.

See [docs/SPEC.md](../../docs/SPEC.md) for a guide to the spec and how to add a mechanic.

## Generator versions

`spec.meta.gen` is the version of the generator and of the play rules a game was proven with. It is optional and absent means 1: every game stored before the field existed. The browser rebuilds the world from `(spec, seed)`, so a published game keeps the world and the behaviour the bots verified only if the code keeps doing for it what it did then.

The rule: a change in `@gen/worldgen` or `@gen/sim` that would alter a stored game's built world, or how a stored game plays, either goes behind the next generator version or is proven on every stored game by name (the fixtures, the study bundles, the replay set). A fix that only makes a broken thing work, and that no stored game reaches, needs neither; say which case it is in the commit.

| Version | Constant | What it switches on | Where |
|---|---|---|---|
| 2 | `GEN_ARENA_PYLONS` | A pylon a defend stage names is placed inside the arena room of a `top_arena` | `packages/worldgen/src/top/arena.ts` |
| 2 | `GEN_SIEGE` | During an active defend stage, wave enemies nearer the defended object than the player go for it | `packages/sim/src/logic/defend.ts` |

`GEN_VERSION` is the newest number. Who writes the field:

- Compile writes the lowest version a new game needs and nothing when it needs none (`packages/pipeline/src/compile/gen.ts`), so other compiled specs and the recorded identity hashes do not move.
- Re-verifying or republishing a stored game never writes it.
- An edit that changes the published spec in place (`packages/pipeline/src/revise/direct.ts`: names, lines, looks, tiers) keeps what the game has, so the world stays as verified.
- An edit that would decompile and compile the game again is refused for a stored game that compile would now give a newer version: the rebuilt spec differs from the stored one (`meta.gen` is a difference), `rebuildsToItself` in `packages/pipeline/src/revise/run.ts` fails, and the creator is told the game was made by an older engine and offered the in-place edits. No code moves a stored game to a newer version or writes a "levels were rebuilt" line; today the only stored games this refuses are regional ones with a defend stage on an object.

To add a version: raise `GEN_VERSION`, add a named constant for the feature, read `(spec.meta.gen ?? 1) >= THAT_CONSTANT` at the one place the behaviour changes, teach `settleGenVersion` when a new game needs it, and add a test that a stored game without the field builds or plays exactly as before (a recorded world hash is the usual proof).
