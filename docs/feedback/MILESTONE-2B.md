# Milestone 2b: a simulation version per game, and the first fixes from round C

Started 2026-12-16 by the lead, after Milestone 2 went live (`docs/feedback/MILESTONE-2.md`). This page is filled as the work lands; a line that says "pending" has not been checked yet.

## Why it exists

The owner named one boss as close to unbeatable for a person (Bit Bounce). The study found the cause in every side-view game: a boss's body hurt on touch at all times, so a person learning the controls lost health by standing near it, while the bot never did. The rule that answers it (a body hurts only while a body attack strikes) was built for Milestone 2 as one switch for every game. With it on, two stored games lost a playtest, so it shipped off (`docs/feedback/CONTRACT.md`, the rule that follows from F2).

Milestone 2b gives the rule to every new game without touching a stored one.

## What it holds

| Part | Where | State |
|---|---|---|
| `spec.meta.sim` (absent means 1), `SIM_VERSION` 2, `SIM_BOSS_BODY` 2 | `packages/spec/src/spec.ts` | merged (`6b1c4adb`) |
| The body rule read from the game, the global switch removed | `packages/sim/src/boss/helpers.ts` (`bodyRule`), `machine.ts`, four patterns | merged |
| Compile writes the current version into a new game; decompile, repair and revision keep the stored one | `packages/pipeline/src/compile/sim.ts` | merged |
| The bot reads a boss's line that starts behind its centre as the boss's own charge, in version-2 games only | `packages/verify/src/dynamic/combat.ts` (`rearStart`) | merged |
| Balance never fails a game the bot won as played (it steps the numbers back) | `packages/verify/src/dynamic/balance.ts` (`stepBack`) | merged (`4554d6a0`) |
| The shut-room guide step in open worlds (issue #135) | `packages/sim/src/guide/index.ts` | merged (`88a847db`), with a test |
| Republish one named published game onto the current simulation version | stream G | pending |
| Round C's blockers and majors | streams K, A, L, I, D | pending |

## Gates

| Gate | Tree | Result |
|---|---|---|
| Typecheck of spec, sim, verify, pipeline, runtime, evals | the worker's tree | passed |
| Vitest: spec, sim, verify, pipeline | the worker's tree | spec 94, sim 1647, verify 935 with one count to re-record (done in `e28c6cea`), pipeline 1548 with one test fixed afterwards |
| Open-world acceptance run | the worker's tree | 2 of 2 |
| The eight published games replayed | `e28c6cea` | identical to the shipped tree: the same outcomes and the same 13 condition lines |
| The published games re-verified (numbers never higher) | `e28c6cea` | pending |
| Replay gate over every stored game | `e28c6cea` | pending |
| CI (the whole suite and every typecheck) | the integration head | pending |

## Release order

The same as Milestone 2: main after a fetch and an ancestry check, the AWS deploy, `/api/health`, the republish check in a push of its own (all games, nothing marked), every annotation read, then the site. A rollback goes site first (`docs/feedback/CONTRACT.md`, fifth pass, says why this one matters more than usual).

## After the release

1. Bring Bit Bounce onto simulation version 2 with the named republish option, only if the build proves it with numbers no higher than the published ones.
2. Play its boss on the live site with the scripted player and read `meta.sim` in a newly made game.
