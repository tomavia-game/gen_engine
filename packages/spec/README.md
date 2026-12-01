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
