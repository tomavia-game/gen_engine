# Play data: Emberwake (v9aa35oubwmvcgp3)

**Automated play only.** No person has played this version yet: everything here comes from 2 sessions of scripted play, so nothing is marked serious. 0 won.

- Game `v9aa35oubwmvcgp3`, version 1, side view
- Play page: https://gen-engine-ten.vercel.app/g/v9aa35oubwmvcgp3
- Data of 2026-12-24
- 3 findings, 0 serious, worst first

Stages and spec paths count from 0. Tiles are `x,y` in the area's grid. A play is one browser session. The reproduce commands find the published game by its id; add `--bundle <bundle.json>`, `--data <local data folder>` or `--base <site>` to name another source.

## 1. 2 of 2 sessions ended without a win on 'Find a way up the Frozen Stair' (quest wake_the_flame, stage 0)

Finding `quit:wake_the_flame:0`.

**Evidence**

- How they ended: the data stops without a goodbye 1, the page was closed 1.
- They had played 32.8 seconds (median), the last 35 seconds on this objective.
- In the last minute, by session: a stall 1, nothing of note 1.
- They ended around tile 3,28 in `pinewood` (The Pinewood).

**Where**

- Quest `wake_the_flame`, stage 0, objective `reach`: 'Find a way up the Frozen Stair' (`spec.quests[0].stages[0]`)
- Area `pinewood`, tile 3,28, region `pinewood`
- About `frozen_stair` (`spec.regions[1]`)

**Likely cause: unclear from the numbers**

- The numbers alone do not say why.

**Read**

- the game's bundle: `spec.quests[0].stages[0]`, `spec.regions[1]` and `spec.regions[0]`
- packages/sim/src/guide/plan.ts: the guide's instruction and target for `reach` (`Planner.objective`)
- packages/sim/src/logic/quests.ts: when `reach` counts as done (`OBJECTIVE_IMPLS.reach`)
- packages/sim/src/logic/index.ts: when a landmark counts as reached (`atLandmark`, `LANDMARK_NEAR`)
- packages/worldgen/src/side/linear.ts: the generator of this region's layout (`side_linear`)
- packages/sim/src/guide/index.ts: how the guide picks the step and its target (`computeGuide`, `stageTarget`)
- packages/sim/src/guide/places.ts: where the guide finds things, the way between areas and the target it shows on the way (`Ctx`)
- packages/sim/src/guide/how.ts: the how-to line under the instruction
- packages/verify/src/dynamic/inject.ts: the check that plays each main stage from where it begins (`checkStages`)

**Reproduce** (from the repository root)

```bash
pnpm --filter @gen/telemetry repro v9aa35oubwmvcgp3 --quest wake_the_flame --stage 0 --area pinewood --at 3,28
pnpm --filter @gen/telemetry repro v9aa35oubwmvcgp3 --quest wake_the_flame --stage 0
```

**A fix must prove**

- The reproduce command ends with exit code 0: the bot finishes stage 0 of `wake_the_flame` from tile 3,28 (it needed 81.7 seconds when the game was proved).
- The same command's second run, which follows only the guide on the screen, finishes the stage too (where the command can try it): a bot that knows the world can pass where the guide misleads people.
- A test next to the fix fails on the old behaviour and passes on the new one.
- A change that would alter how stored games build or play sits behind `spec.meta.gen` or `spec.meta.sim` (`CLAUDE.md`).
- After a change to the simulation, the generator, the checks or the bots: `scripts/replay-gate.sh` (see `CLAUDE.md`, "Checks before a release") shows no stored game changed, or every changed line is explained.
- If the cause is this game's content: a check in `packages/verify` or a rule in `packages/pipeline` now refuses a game with this fault, with a test. A published game's JSON is never edited by hand; the game itself is mended by a republish or its creator's edit.

**Traces** (in `telemetry/traces/v9aa35oubwmvcgp3.json`): `9b1fb970e4ea`, `f1c21447b979`

## 2. 2 of 2 sessions ran choppy or loaded very slowly

Finding `performance`.

**Evidence**

- desktop in 2d: frames slideshow, loading fast (2 sessions).

**Likely cause: the engine**

- Faults, frame rates and lost data come from the player, the renderer or the network path, not from a game's content.

**Read**

- packages/runtime/src/player/controller.ts: the renderer choice and the slow-frame fallback
- packages/runtime/src/render2d: the 2D renderer

**Reproduce**

No command: this needs a browser or a person, on the play page.

**A fix must prove**

- Frame times at the same place are measured before and after on the same machine, and are lower after.
- `scripts/flows.sh` passes after a change to the player (`CLAUDE.md`).

**Traces** (in `telemetry/traces/v9aa35oubwmvcgp3.json`): `9b1fb970e4ea`, `f1c21447b979`

## 3. 1 of 2 sessions ended in the first minute of play, or never began

Finding `first_minute`.

**Evidence**

- 0 never began play; 1 left within 60 seconds of play.
- Loading: fast 1. Device: desktop 1.
- The objective on screen for most of those that began: 'Find a way up the Frozen Stair' (quest wake_the_flame, stage 0).

**Where**

- Quest `wake_the_flame`, stage 0, objective `reach`: 'Find a way up the Frozen Stair' (`spec.quests[0].stages[0]`)
- Region `frozen_stair`
- About `frozen_stair` (`spec.regions[1]`)

**Likely cause: unclear from the numbers**

- The numbers alone do not say why.

**Read**

- the game's bundle: `spec.quests[0].stages[0]` and `spec.regions[1]`
- packages/runtime/src/player/controller.ts: loading, starting and the renderer choice
- packages/runtime/src/ui/screens: the title and intro screens
- packages/verify/src/dynamic/opening.ts: the check of a game's opening

**Reproduce** (from the repository root)

```bash
pnpm --filter @gen/telemetry repro v9aa35oubwmvcgp3 --quest wake_the_flame --stage 0
```

**A fix must prove**

- The game opens from the play page to its first objective in a browser, on the device class named in the evidence.
- A test next to the fix fails on the old behaviour and passes on the new one.
- `scripts/flows.sh` passes after a change to the site or the player (`CLAUDE.md`).

**Traces** (in `telemetry/traces/v9aa35oubwmvcgp3.json`): `9b1fb970e4ea`

## About the data

- 1 session stopped sending without a goodbye; when exactly the play ended is not known.

How to go from this brief to a proved fix: `skills/play-data/SKILL.md`.
