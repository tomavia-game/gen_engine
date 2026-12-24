# Play data: The Scribe and the Sun (3vtkf3v6r7q2ia2n)

**Automated play only.** No person has played this version yet: everything here comes from 2 sessions of scripted play, so nothing is marked serious. 2 won.

- Game `3vtkf3v6r7q2ia2n`, version 1, top view
- Play page: https://gen-engine-ten.vercel.app/g/3vtkf3v6r7q2ia2n
- Data of 2026-12-24
- 3 findings, 0 serious, worst first

Stages and spec paths count from 0. Tiles are `x,y` in the area's grid. A play is one browser session. The reproduce commands find the published game by its id; add `--bundle <bundle.json>`, `--data <local data folder>` or `--base <site>` to name another source.

## 1. 2 of 2 sessions ran choppy or loaded very slowly

Finding `performance`.

**Evidence**

- desktop in 2d: frames slideshow, loading not recorded (2 sessions).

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

**Traces** (in `telemetry/traces/3vtkf3v6r7q2ia2n.json`): `32552f9125c6`, `ac9d0cf4e90c`

## 2. 2 of 2 sessions have gaps in their data

Finding `transport`.

**Evidence**

- 4 batches never arrived and the page gave up on 0 batches. This is a note about the data, not about the game: these sessions may hold more than is shown.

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

**Traces** (in `telemetry/traces/3vtkf3v6r7q2ia2n.json`): `32552f9125c6`, `ac9d0cf4e90c`

## 3. 1 of 2 sessions were knocked down 3 times or more on 'Collect 7 Golden Scarabs' (quest find_scarabs, stage 4)

Finding `deaths:find_scarabs:4`.

**Evidence**

- Knock-downs on this objective, per session: median 4, most 4.
- Knocked down by: an unknown cause 4 (4 around tile 56,35).
- The place with the most knock-downs: 4 of 4 around tile 56,35 in `dark_tombs` (Dark Tombs).
- Afterwards 0 got past this objective and 0 ended the play there; 1 went on without finishing it.

**Where**

- Quest `find_scarabs`, stage 4, objective `collect`: 'Collect 7 Golden Scarabs' (`spec.quests[0].stages[4]`)
- Area `dark_tombs`, tile 56,35, region `dark_tombs`
- About `golden_scarab` (`spec.items[0]`)

**Likely cause: unclear from the numbers**

- No single source stands out: the mix of enemies, the player's weapon and health, or the space may be at fault.

**Read**

- the game's bundle: `spec.quests[0].stages[4]`, `spec.items[0]` and `spec.regions[2]`
- packages/worldgen/src/top/dungeon.ts: the generator of this region's layout (`top_dungeon`)
- packages/spec/src/tuning.ts: what a tier means in health, damage and time
- packages/sim/src/combat/damage.ts: how a hit becomes damage
- packages/sim/src/ai: how enemies move and attack
- packages/verify/src/dynamic/balance.ts: the balance pass that scales damage
- packages/verify/src/fairness.ts: the static fairness checks

**Reproduce** (from the repository root)

```bash
pnpm --filter @gen/telemetry repro 3vtkf3v6r7q2ia2n --quest find_scarabs --stage 4 --area dark_tombs --at 56,35
pnpm --filter @gen/telemetry repro 3vtkf3v6r7q2ia2n --quest find_scarabs --stage 4
```

**A fix must prove**

- The reproduce command ends with exit code 0: the bot finishes stage 4 of `find_scarabs` from tile 56,35 (it needed 113 seconds when the game was proved). It is knocked down less often than before; compare the knock-downs and the health lost it prints before and after.
- A test next to the fix fails on the old behaviour and passes on the new one.
- A republish never makes a published number harder (`neverHarder` in `packages/pipeline/src/rebalance.ts`).
- A change that would alter how stored games build or play sits behind `spec.meta.gen` or `spec.meta.sim` (`CLAUDE.md`).
- After a change to the simulation, the generator, the checks or the bots: `scripts/replay-gate.sh` (see `CLAUDE.md`, "Checks before a release") shows no stored game changed, or every changed line is explained.

**Traces** (in `telemetry/traces/3vtkf3v6r7q2ia2n.json`): `32552f9125c6`

## About the data

- 2 sessions of 2 have gaps in the data, so more may have happened than is shown.
- 2 sessions came from a page without the newer measures (damage by source, vehicles, weapons, loading).

How to go from this brief to a proved fix: `skills/play-data/SKILL.md`.
