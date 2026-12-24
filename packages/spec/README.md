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
| 3 | `GEN_SECRET_HOLLOW` | A `side_hub` secret is a hollow behind a breakable wall on a side of a chamber that has no doorway, with a step in front so a level shot reaches both halves (#311) | `packages/worldgen/src/side/hub.ts` |
| 3 | `GEN_OWN_GATES` | In side view a gate stands only before the exit it belongs to: the free ways out of a stage or a hub's goal room come without passing another way's gate, and a locked door the player cannot open yet stands beside the path (#313) | `packages/worldgen/src/side/linear.ts`, `packages/worldgen/src/side/hub.ts` (exits) |
| 3 | `GEN_OWN_SPOT` | What a hub or a linear stage places for the player to use (switches, chests, checkpoints, signs, people, spec objects) stands out of reach of every other such thing (#314) | `packages/worldgen/src/side/kit.ts` (`ownSpots`), read by `hub.ts` and `linear.ts` |
| 3 | `GEN_SHUT_ROOMS` | A hub room that seals (boss, waves, ambush) has a door of its own in every doorway and a hatch over every ladder, open until the fight starts | `packages/worldgen/src/side/hub.ts` (`shutRooms`) |
| 3 | `GEN_OWN_SHAFT` | The ladder to a hub's roof exit stands on floor with no other ladder shaft beside it | `packages/worldgen/src/side/hub.ts` (`ownShaft`) |

`GEN_VERSION` is the newest number. Who writes the field:

- Compile writes the lowest version a new game needs and nothing when it needs none (`packages/pipeline/src/compile/gen.ts`), so other compiled specs and the recorded identity hashes do not move. A side-view game needs 3 when it has a `side_hub`, a gated way next to another way, or a locked door that belongs to no exit; `GEN_OWN_SPOT` asks for no version by itself, so a plain linear game stays as it was.
- Re-verifying or republishing a stored game never writes it.
- An edit that changes the published spec in place (`packages/pipeline/src/revise/direct.ts`: names, lines, looks, tiers) keeps what the game has, so the world stays as verified.
- An edit that decompiles and compiles the game again (`packages/pipeline/src/revise/run.ts`) keeps the stored version: the revision's keep list (`revise/keep.ts`) puts the stored value back, absent included, so the levels stay as verified and the edited game is proven at that version. No code moves a stored game to a newer version. (Open after round C: an edit that itself adds the first defend stage on an object keeps version 1 today; it should move that game to version 2, since its levels are new and proven again.)

To add a version: raise `GEN_VERSION`, add a named constant for the feature, read `(spec.meta.gen ?? 1) >= THAT_CONSTANT` at the one place the behaviour changes, teach `settleGenVersion` when a new game needs it, and add a test that a stored game without the field builds or plays exactly as before (a recorded world hash is the usual proof).

## Simulation versions

`spec.meta.sim` is the twin of `meta.gen` for rules of play that every new game should have: the version of the simulation rules the game is played, balanced and proven with. It is optional and absent means 1, the rules every game stored before the field existed was verified with. A sim rule that would change how a stored game plays is switched on by this number, never by a global switch.

| Version | Constant | What it switches on | Where |
|---|---|---|---|
| 2 | `SIM_BOSS_BODY` | A boss's body is not an attack: it hurts only while a pattern marked `body` strikes, after its tell, and a body dash's line covers it from its rear edge | `packages/sim/src/boss/helpers.ts` (`bodyRule`), read by `machine.ts` and the `charge` and `dash_combo` patterns; the bot reads the line in `packages/verify/src/dynamic/combat.ts` (`rearStart`) |
| 3 | `SIM_ROOM_CLEARED` | A regional game signals `room_cleared` when the player clears a room that shut its doors, once per room in a game; compile gives a game of runs through `top_chambers` with upgrades the repeatable rule `upgrade_after_room` (room cleared, offer the draft), so the choice comes after every cleared room as well as on each level-up (#221). `SIM_VERSION` is still 2: new games get it once the version is raised | `packages/sim/src/rooms.ts` (the unseal loop), `packages/pipeline/src/compile/rooms.ts`; `text.draft_promise` (`packages/verify/src/loop-promises.ts`, `offersAfterRoom`) keeps a room promise in such a game |
| 3 | `SIM_ESCAPE_ALIVE` | An escape stage passes only when the player loses the law alive and free: a knockout or an arrest during it fails the stage (Retry), and the retry puts back the stars it began with (#211). Written into new games once `SIM_VERSION` is raised to 3 | `packages/sim/src/open/missions/escape.ts` (`escapeAlive`), read by `objectives.ts`, `fails.ts`, `stages.ts` and `city/busted.ts`; the bot's drill counts the escape as failable (`packages/verify/src/dynamic/open/bot.ts`, `failable`) |
| 4 | `SIM_BOSS_ROOM` | A side-view boss that has a room wakes when the player enters it, not at a distance through a floor or a wall | `packages/sim/src/boss/machine.ts` (the dormant state) |

`SIM_VERSION` is the newest number. Who writes the field:

- Compile writes `SIM_VERSION` into every new game, regional and open world (`packages/pipeline/src/compile/sim.ts`), so the bots balance and prove it under the rules it is played with.
- A rebuild of a stored game (a revision that decompiles and compiles again) keeps the stored version: `decompile` and `sectionsOf` carry it (`Authoring.sim`, `Sections.sim`), so absent stays absent.
- Re-verifying, republishing and in-place edits never write it.
