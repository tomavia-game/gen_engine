# @gen/verify

Proves a game spec sound before it ships. `verify(spec, options)` runs named stages in order and returns a possibly fixed spec and a `VerifyReport` (issues with stable codes, playtest results, balance multipliers, checklist results).

1. `static`: code-first fixes, then reference, view, structure, dialogue, fairness, quest, rule, text and win/lose checks, and a progression solver that proves the win is reachable without dead ends.
2. `checklist`: the design brief's requirement checklist.
3. `world`: builds the world for each seed and counts the real copies of every item in progression order (`src/dynamic/count.ts`) against item gates, collect and deliver stages and shop prices. A small shortfall is lowered in the spec and the world together (`world.count_lowered`), a large one is an error (`world.count_short`), and a count met only by holding a delivery back or picking one dialogue choice is a warning (`world.count_fragile`). The generator's own `checkWorld` findings are reported as `world.check`, less those a count shortfall already explains.
4. `playtest`: a goal-directed bot plays the whole game with the real sim on a freshly built world. In side view it jumps, wall-jumps, dashes, double-jumps, climbs ladders, swims up water columns and ground-pounds through weak floors; when no route exists it plans again with each ability the game can grant and fetches that ability first; it leaves a foe it cannot bring lower for 8 s, and clears a sealed room before a boss beyond its walls.
5. `inject`: boss phases, gates and quest stages checked from injected situations.
6. `balance`: measures boss fights and region damage with the mid-skill bot and derives `SimOptions.balance` multipliers.

Dynamic stages (3 to 6) are skipped with `staticOnly`; balance also with `noBalance`. A stage that throws becomes a `verify.stage_failed` issue and never aborts verification.

## Entry points

`@gen/verify` (`src/index.ts`): `verify`, `createVerify`, `defaultStages`, `staticCheck`, `runStatic`, `DYNAMIC_STAGES`, `registerDynamicStage`, `CODES` (every issue code with severity and description), `checkText`, `evaluateChecklist`, `refSites`, `buildModel`, `search`. Open worlds: `missionPlan`, `supplyEstimate`, `contentLimitHits`, `checkOpen` (see below).

| Folder or file | Holds |
|---|---|
| `src/static.ts` and the check modules beside it | Fix and check passes |
| `src/solver/` | Abstract progression model and search |
| `src/dynamic/` | Bot (`bot.ts`, `brain.ts`, `combat.ts`, `nav-side.ts`, `nav-top.ts`), the playtest, inject and balance stages |
| `src/codes.ts` | Issue codes |

## Open worlds (V1)

`src/open/` holds the open-world static checks (docs/OPENWORLD.md, "Static checks" and "Progression solver"). Every path is behind `spec.open`; a game without it gets exactly the issues it got before, plus `open.outside_open` if it carries open-world data.

| File | Holds |
|---|---|
| `open/index.ts` | The passes `checkOpen` (before the search), `checkOpenProgress` (after it) and the re-exports |
| `open/districts.ts` | Districts, start, home, special regions, seals (`open.seal_*`: only gates the generator can build) |
| `open/missions.ts` | Givers, requirement loops, the finale, stage refs per objective type, timers, fail conditions |
| `open/survival.ts` | Recipe inputs, stations, the tool ladder (`ladderItems`) |
| `open/supply.ts` | `supplyEstimate(spec)`: pure, world-free abundance x free tiles x density against demand (W1 calls or mirrors it) |
| `open/economy.ts` | Main-chain purchases against story money |
| `open/plan.ts` | `missionPlan(spec)`: for each mission on the winning path, the state at its start and a ready `Injection` (V2) |
| `open/limits.ts` | `contentLimitHits(text)` and the `text.limit` pass (every game) |
| `open/model.ts`, `open/refs.ts`, `open/presence.ts` | The open part of the solver model, reference sites, enemies and sources the older checks count |

Solver assumptions are documented at the top of `open/model.ts`. The open fixtures use vocabulary that is still `enabled: false`; tests switch it on with `enableOpenVocab()` (`open/testkit.ts`).

## Commands

```bash
pnpm --filter @gen/verify typecheck
pnpm vitest run packages/verify
pnpm --filter @gen/verify playtest side_emberwake --seed 1 --log      # one playthrough with the bot's decision log
pnpm --filter @gen/verify playtest path/to/spec.json --verify          # the whole verify() pipeline
pnpm --filter @gen/verify exec tsx scripts/acceptance.ts side_emberwake 1,2,3   # full verification on several seeds
```

## Stale names

`goneNames(authored, final)` and `staleNameIssues(final, gone)` (in `src/text.ts`, code `text.stale_name`) find player-facing lines that name something the authored game had and the final game lost. They are not part of `verify()` (it sees one spec); the pipeline runs them after structural repair and rewrites what they find.

## Gotchas

- Vitest's module transform slows the bots several fold, so the acceptance and performance tests run `scripts/acceptance.ts` in a child process.
- Only the dynamic stages import `@gen/sim` and `@gen/worldgen`; the static layer stays usable without them.
- Issue messages are written for a repair model: they name the place, the objective and the reason, and cite spec paths that the pipeline's repair stage uses to choose what to rewrite.
