# Play data: Red Maple Pass (p3ujdcwhd7pjtvrf)

**Automated play only.** No person has played this version yet: everything here comes from 1 session of scripted play, so nothing is marked serious. 0 won.

- Game `p3ujdcwhd7pjtvrf`, version 1, top view
- Play page: https://gen-engine-ten.vercel.app/g/p3ujdcwhd7pjtvrf
- Data of 2026-12-24
- 7 findings, 0 serious, worst first

Stages and spec paths count from 0. Tiles are `x,y` in the area's grid. A play is one browser session. The reproduce commands find the published game by its id; add `--bundle <bundle.json>`, `--data <local data folder>` or `--base <site>` to name another source.

## 1. 1 of 1 session were knocked down 3 times or more on 'Reach the Moon Courtyard in Kuroda Castle' (quest free_the_bridges, stage 3)

Finding `deaths:free_the_bridges:3`.

**Evidence**

- Knock-downs on this objective, per session: median 7, most 7.
- Knocked down by: Shield Bearer (enemy `shield_bearer`) 5 (5 around tile 46,9), Pot Thrower (enemy `pot_thrower`) 1, Spear Rusher (enemy `spear_rusher`) 1.
- Shield Bearer has tiers (1 to 5) toughness 4, speed 2, power 4; Kuroda Castle has difficulty 7 (1 to 10). Written at `spec.enemies[5]`.
- The place with the most knock-downs: 5 of 7 around tile 46,9 in `kuroda_castle` (Kuroda Castle).
- Afterwards 1 got past this objective and 0 ended the play there.

**Where**

- Quest `free_the_bridges`, stage 3, objective `reach`: 'Reach the Moon Courtyard in Kuroda Castle' (`spec.quests[0].stages[3]`)
- Area `kuroda_castle`, tile 46,9, region `kuroda_castle`
- About `shield_bearer` (`spec.enemies[5]`)

**Likely cause: this game's content (or the generator or pipeline that made it)**

- One source stands out, so its tiers are the first suspect.
- Shield Bearer (enemy) has a tier of 4 out of 5.
- It stands in Kuroda Castle, whose difficulty is 7 out of 10. An enemy far above its region is the usual content fault.

**Read**

- the game's bundle: `spec.quests[0].stages[3]`, `spec.enemies[5]` and `spec.regions[2]`
- packages/worldgen/src/top/dungeon.ts: the generator of this region's layout (`top_dungeon`)
- packages/spec/src/tuning.ts: what a tier means in health, damage and time
- packages/sim/src/combat/damage.ts: how a hit becomes damage
- packages/sim/src/ai: how enemies move and attack
- packages/verify/src/dynamic/balance.ts: the balance pass that scales damage
- packages/verify/src/fairness.ts: the static fairness checks

**Reproduce** (from the repository root)

```bash
pnpm --filter @gen/telemetry repro p3ujdcwhd7pjtvrf --quest free_the_bridges --stage 3 --area kuroda_castle --at 46,9
pnpm --filter @gen/telemetry repro p3ujdcwhd7pjtvrf --quest free_the_bridges --stage 3
```

**A fix must prove**

- The reproduce command ends with exit code 0: the bot finishes stage 3 of `free_the_bridges` from tile 46,9 (it needed 102 seconds when the game was proved). It is knocked down less often than before; compare the knock-downs and the health lost it prints before and after.
- A test next to the fix fails on the old behaviour and passes on the new one.
- If the cause is this game's content: a check in `packages/verify` or a rule in `packages/pipeline` now refuses a game with this fault, with a test. A published game's JSON is never edited by hand; the game itself is mended by a republish or its creator's edit.
- A republish never makes a published number harder (`neverHarder` in `packages/pipeline/src/rebalance.ts`).
- A change that would alter how stored games build or play sits behind `spec.meta.gen` or `spec.meta.sim` (`CLAUDE.md`).
- After a change to the simulation, the generator, the checks or the bots: `scripts/replay-gate.sh` (see `CLAUDE.md`, "Checks before a release") shows no stored game changed, or every changed line is explained.

**Traces** (in `telemetry/traces/p3ujdcwhd7pjtvrf.json`): `0ecd2c49b914`

## 2. 1 of 1 session were knocked down 3 times or more on 'Defeat Kuroda in the Moon Courtyard' (quest free_the_bridges, stage 4)

Finding `deaths:free_the_bridges:4`.

**Evidence**

- Knock-downs on this objective, per session: median 47, most 47.
- Knocked down by: Kuroda (boss `kuroda`) 47 (47 around tile 81,24).
- Kuroda has tiers (1 to 5) toughness 2, power 3, speed 3; Kuroda Castle has difficulty 7 (1 to 10). Written at `spec.bosses[0]`.
- The place with the most knock-downs: 47 of 47 around tile 81,24 in `kuroda_castle` (Kuroda Castle).
- Afterwards 0 got past this objective and 1 ended the play there.

**Where**

- Quest `free_the_bridges`, stage 4, objective `defeat`: 'Defeat Kuroda in the Moon Courtyard' (`spec.quests[0].stages[4]`)
- Area `kuroda_castle`, tile 81,24, region `kuroda_castle`
- About `kuroda` (`spec.bosses[0]`)

**Likely cause: unclear from the numbers**

- No single source stands out: the mix of enemies, the player's weapon and health, or the space may be at fault.

**Read**

- the game's bundle: `spec.quests[0].stages[4]`, `spec.bosses[0]` and `spec.regions[2]`
- packages/worldgen/src/top/dungeon.ts: the generator of this region's layout (`top_dungeon`)
- packages/spec/src/tuning.ts: what a tier means in health, damage and time
- packages/sim/src/combat/damage.ts: how a hit becomes damage
- packages/sim/src/ai: how enemies move and attack
- packages/verify/src/dynamic/balance.ts: the balance pass that scales damage
- packages/verify/src/fairness.ts: the static fairness checks

**Reproduce** (from the repository root)

```bash
pnpm --filter @gen/telemetry repro p3ujdcwhd7pjtvrf --quest free_the_bridges --stage 4 --area kuroda_castle --at 81,24
pnpm --filter @gen/telemetry repro p3ujdcwhd7pjtvrf --quest free_the_bridges --stage 4
```

**A fix must prove**

- The reproduce command ends with exit code 0: the bot finishes stage 4 of `free_the_bridges` from tile 81,24 (it needed 208 seconds when the game was proved). It is knocked down less often than before; compare the knock-downs and the health lost it prints before and after.
- A test next to the fix fails on the old behaviour and passes on the new one.
- A republish never makes a published number harder (`neverHarder` in `packages/pipeline/src/rebalance.ts`).
- A change that would alter how stored games build or play sits behind `spec.meta.gen` or `spec.meta.sim` (`CLAUDE.md`).
- After a change to the simulation, the generator, the checks or the bots: `scripts/replay-gate.sh` (see `CLAUDE.md`, "Checks before a release") shows no stored game changed, or every changed line is explained.

**Traces** (in `telemetry/traces/p3ujdcwhd7pjtvrf.json`): `0ecd2c49b914`

## 3. 1 of 1 session did not beat Kuroda after 3 attempts, or left the fight

Finding `boss:kuroda`.

**Evidence**

- Attempts per session: median 47, most 47. 0 of 1 left the last fight.
- The best attempts left the boss at 81% health (median) and reached phase 1. A fight lasted 7.56 seconds.
- When the game was proved, the simulated player needed 2 attempts and 49.1 seconds.
- 0 of 1 sessions that fought it won.
- Kuroda has tiers (1 to 5) toughness 2, power 3, speed 3; Kuroda Castle has difficulty 7 (1 to 10). Written at `spec.bosses[0]`.
- Knock-downs were around tile 81,24 in `kuroda_castle` (Kuroda Castle).

**Where**

- Quest `free_the_bridges`, stage 4, objective `defeat`: 'Defeat Kuroda in the Moon Courtyard' (`spec.quests[0].stages[4]`)
- Area `kuroda_castle`, tile 81,24, region `kuroda_castle`
- About `kuroda` (`spec.bosses[0]`)

**Likely cause: unclear from the numbers**

- No single source stands out: the mix of enemies, the player's weapon and health, or the space may be at fault.

**Read**

- the game's bundle: `spec.quests[0].stages[4]`, `spec.bosses[0]` and `spec.regions[2]`
- packages/sim/src/boss: how a boss moves, attacks and changes phase
- packages/spec/src/tuning.ts: what a tier means in health, damage and time
- packages/verify/src/dynamic/human/stage.ts: the check that a simulated player can win the fight (`judgeBoss`)
- packages/verify/src/dynamic/balance.ts: the balance pass that sets the boss's health and damage

**Reproduce** (from the repository root)

```bash
pnpm --filter @gen/telemetry repro p3ujdcwhd7pjtvrf --quest free_the_bridges --stage 4 --area kuroda_castle --at 81,24
pnpm --filter @gen/telemetry repro p3ujdcwhd7pjtvrf --quest free_the_bridges --stage 4
```

**A fix must prove**

- The reproduce command ends with exit code 0: the bot finishes stage 4 of `free_the_bridges` from tile 81,24 (it needed 208 seconds when the game was proved). It is knocked down less often than before; compare the knock-downs and the health lost it prints before and after.
- A test next to the fix fails on the old behaviour and passes on the new one.
- A republish never makes a published number harder (`neverHarder` in `packages/pipeline/src/rebalance.ts`).
- A change that would alter how stored games build or play sits behind `spec.meta.gen` or `spec.meta.sim` (`CLAUDE.md`).
- After a change to the simulation, the generator, the checks or the bots: `scripts/replay-gate.sh` (see `CLAUDE.md`, "Checks before a release") shows no stored game changed, or every changed line is explained.

**Traces** (in `telemetry/traces/p3ujdcwhd7pjtvrf.json`): `0ecd2c49b914`

## 4. 1 of 1 session ended without a win on 'Defeat Kuroda in the Moon Courtyard' (quest free_the_bridges, stage 4)

Finding `quit:free_the_bridges:4`.

**Evidence**

- The same objective has another finding (`deaths:free_the_bridges:4` and `boss:kuroda`). Fix that first, since it is the likely reason people left.
- How they ended: the data stops without a goodbye 1.
- They had played 19.6 minutes (median), the last 17.4 minutes on this objective.
- In the last minute, by session: a knock-down 1.
- They ended around tile 82,23 in `kuroda_castle` (Kuroda Castle).

**Where**

- Quest `free_the_bridges`, stage 4, objective `defeat`: 'Defeat Kuroda in the Moon Courtyard' (`spec.quests[0].stages[4]`)
- Area `kuroda_castle`, tile 82,23, region `kuroda_castle`
- About `kuroda` (`spec.bosses[0]`)

**Likely cause: unclear from the numbers**

- Read `deaths:free_the_bridges:4`: people most likely left because of it.
- No single source stands out: the mix of enemies, the player's weapon and health, or the space may be at fault.

**Read**

- the game's bundle: `spec.quests[0].stages[4]`, `spec.bosses[0]` and `spec.regions[2]`

**Reproduce** (from the repository root)

```bash
pnpm --filter @gen/telemetry repro p3ujdcwhd7pjtvrf --quest free_the_bridges --stage 4 --area kuroda_castle --at 82,23
pnpm --filter @gen/telemetry repro p3ujdcwhd7pjtvrf --quest free_the_bridges --stage 4
```

**A fix must prove**

- What `deaths:free_the_bridges:4` asks for: no proof of its own.

**Traces** (in `telemetry/traces/p3ujdcwhd7pjtvrf.json`): `0ecd2c49b914`

## 5. 1 of 1 session took 3 times the bot's time or more for 'Find 3 Bridge Seals in Maple Pass' (quest free_the_bridges, stage 2)

Finding `slow:free_the_bridges:2`.

**Evidence**

- These people needed 71.4 seconds (median); the bot needed 20.6 seconds, so 3.47 times as long.
- This game shows few words (text density `lean`): the line that says where to go and the how-to line come up only after 25 seconds without progress. A trace holds the guide's target, not the words that were on the screen.

**Where**

- Quest `free_the_bridges`, stage 2, objective `collect`: 'Find 3 Bridge Seals in Maple Pass' (`spec.quests[0].stages[2]`)
- Area `maple_pass`, tile 33,28, region `maple_pass`
- About `bridge_seal` (`spec.items[1]`)

**Likely cause: unclear from the numbers**

- The bot knows the way and people do not: the instruction, the marker or the layout's readability is the first suspect.

**Read**

- the game's bundle: `spec.quests[0].stages[2]`, `spec.items[1]` and `spec.regions[1]`
- packages/sim/src/guide/plan.ts: the guide's instruction and target for `collect` (`Planner.objective`)
- packages/sim/src/logic/quests.ts: when `collect` counts as done (`OBJECTIVE_IMPLS.collect`)
- packages/sim/src/logic/items.ts: how items are given and counted
- packages/sim/src/guide/index.ts: how the guide picks the step and its target (`computeGuide`, `stageTarget`)
- packages/sim/src/guide/places.ts: where the guide finds things, the way between areas and the target it shows on the way (`Ctx`)
- packages/sim/src/guide/how.ts: the how-to line under the instruction
- packages/runtime/src/ui/director.ts: which words reach the screen and when (`Director`; the waits are `MESSAGE_POLICY` in `packages/spec/src/textStyle.ts`)
- packages/verify/src/dynamic/inject.ts: the check that plays each main stage from where it begins (`checkStages`)

**Reproduce** (from the repository root)

```bash
pnpm --filter @gen/telemetry repro p3ujdcwhd7pjtvrf --quest free_the_bridges --stage 2 --area maple_pass --at 33,28
pnpm --filter @gen/telemetry repro p3ujdcwhd7pjtvrf --quest free_the_bridges --stage 2
```

**A fix must prove**

- The reproduce command's second run, which follows only the guide on the screen, finishes the stage in about the time of the first.
- A test next to the fix fails on the old behaviour and passes on the new one.
- A change that would alter how stored games build or play sits behind `spec.meta.gen` or `spec.meta.sim` (`CLAUDE.md`).
- After a change to the simulation, the generator, the checks or the bots: `scripts/replay-gate.sh` (see `CLAUDE.md`, "Checks before a release") shows no stored game changed, or every changed line is explained.

**Traces** (in `telemetry/traces/p3ujdcwhd7pjtvrf.json`): `0ecd2c49b914`

## 6. 1 of 1 session ran choppy or loaded very slowly

Finding `performance`.

**Evidence**

- desktop in 2d: frames slideshow, loading not recorded (1 session).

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

**Traces** (in `telemetry/traces/p3ujdcwhd7pjtvrf.json`): `0ecd2c49b914`

## 7. 1 of 1 session have gaps in their data

Finding `transport`.

**Evidence**

- 6 batches never arrived and the page gave up on 0 batches. This is a note about the data, not about the game: these sessions may hold more than is shown.

**Likely cause: the engine**

- Faults, frame rates and lost data come from the player, the renderer or the network path, not from a game's content.

**Read**

- packages/runtime/src/telemetry: how the page records and sends a play
- packages/server/src/telemetry.ts: the route that stores a batch

**Reproduce** (from the repository root)

```bash
scripts/heavy.sh --browser node apps/web/scripts/telemetry-e2e.mjs
```

**A fix must prove**

- The end-to-end script shows every batch of a play arriving, also when one request is lost.

**Traces** (in `telemetry/traces/p3ujdcwhd7pjtvrf.json`): `0ecd2c49b914`

## About the data

- 1 session of 1 has gaps in the data, so more may have happened than is shown.
- 1 session came from a page without the newer measures (damage by source, vehicles, weapons, loading).

How to go from this brief to a proved fix: `skills/play-data/SKILL.md`.
