# Play data: The Lantern Girl (g27hhkah6dq2dmqn)

**Automated play only.** No person has played this version yet: everything here comes from 1 session of scripted play, so nothing is marked serious. 0 won.

- Game `g27hhkah6dq2dmqn`, version 1, top view
- Play page: https://gen-engine-ten.vercel.app/g/g27hhkah6dq2dmqn
- Data of 2026-12-24
- 5 findings, 0 serious, worst first

Stages and spec paths count from 0. Tiles are `x,y` in the area's grid. A play is one browser session. The reproduce commands find the published game by its id; add `--bundle <bundle.json>`, `--data <local data folder>` or `--base <site>` to name another source.

## 1. 1 of 1 session were knocked down 3 times or more on 'Find the Red Key Card in the Grand Galleries' (quest main_heist, stage 2)

Finding `deaths:main_heist:2`.

**Evidence**

- Knock-downs on this objective, per session: median 6, most 6.
- Knocked down by: an unknown cause 6 (6 around tile 13,47).
- The place with the most knock-downs: 6 of 6 around tile 13,47 in `grand_galleries` (Grand Galleries).
- Afterwards 1 got past this objective and 0 ended the play there.

**Where**

- Quest `main_heist`, stage 2, objective `collect`: 'Find the Red Key Card in the Grand Galleries' (`spec.quests[0].stages[2]`)
- Area `grand_galleries`, tile 13,47, region `grand_galleries`
- About `red_key_card` (`spec.items[1]`)

**Likely cause: unclear from the numbers**

- No single source stands out: the mix of enemies, the player's weapon and health, or the space may be at fault.

**Read**

- the game's bundle: `spec.quests[0].stages[2]`, `spec.items[1]` and `spec.regions[1]`
- packages/worldgen/src/top/dungeon.ts: the generator of this region's layout (`top_dungeon`)
- packages/spec/src/tuning.ts: what a tier means in health, damage and time
- packages/sim/src/combat/damage.ts: how a hit becomes damage
- packages/sim/src/ai: how enemies move and attack
- packages/verify/src/dynamic/balance.ts: the balance pass that scales damage
- packages/verify/src/fairness.ts: the static fairness checks

**Reproduce** (from the repository root)

```bash
pnpm --filter @gen/telemetry repro g27hhkah6dq2dmqn --quest main_heist --stage 2 --area grand_galleries --at 13,47
pnpm --filter @gen/telemetry repro g27hhkah6dq2dmqn --quest main_heist --stage 2
```

**A fix must prove**

- The reproduce command ends with exit code 0: the bot finishes stage 2 of `main_heist` from tile 13,47 (it needed 114 seconds when the game was proved). It is knocked down less often than before; compare the knock-downs and the health lost it prints before and after.
- A test next to the fix fails on the old behaviour and passes on the new one.
- A republish never makes a published number harder (`neverHarder` in `packages/pipeline/src/rebalance.ts`).
- A change that would alter how stored games build or play sits behind `spec.meta.gen` or `spec.meta.sim` (`CLAUDE.md`).
- After a change to the simulation, the generator, the checks or the bots: `scripts/replay-gate.sh` (see `CLAUDE.md`, "Checks before a release") shows no stored game changed, or every changed line is explained.

**Traces** (in `telemetry/traces/g27hhkah6dq2dmqn.json`): `a9ddaabfa864`

## 2. 1 of 1 session were knocked down 3 times or more on 'Reach the Vault Door in the Lower Vault' (quest main_heist, stage 4)

Finding `deaths:main_heist:4`.

**Evidence**

- Knock-downs on this objective, per session: median 4, most 4.
- Knocked down by: an unknown cause 4 (4 around tile 60,37).
- The place with the most knock-downs: 4 of 4 around tile 60,37 in `lower_vault` (Lower Vault).
- Afterwards 0 got past this objective and 1 ended the play there.

**Where**

- Quest `main_heist`, stage 4, objective `reach`: 'Reach the Vault Door in the Lower Vault' (`spec.quests[0].stages[4]`)
- Area `lower_vault`, tile 60,37, region `lower_vault`
- About `vault_door` (`spec.regions[2].landmarks[0]`)

**Likely cause: unclear from the numbers**

- No single source stands out: the mix of enemies, the player's weapon and health, or the space may be at fault.

**Read**

- the game's bundle: `spec.quests[0].stages[4]`, `spec.regions[2].landmarks[0]` and `spec.regions[2]`
- packages/worldgen/src/top/dungeon.ts: the generator of this region's layout (`top_dungeon`)
- packages/spec/src/tuning.ts: what a tier means in health, damage and time
- packages/sim/src/combat/damage.ts: how a hit becomes damage
- packages/sim/src/ai: how enemies move and attack
- packages/verify/src/dynamic/balance.ts: the balance pass that scales damage
- packages/verify/src/fairness.ts: the static fairness checks

**Reproduce** (from the repository root)

```bash
pnpm --filter @gen/telemetry repro g27hhkah6dq2dmqn --quest main_heist --stage 4 --area lower_vault --at 60,37
pnpm --filter @gen/telemetry repro g27hhkah6dq2dmqn --quest main_heist --stage 4
```

**A fix must prove**

- The reproduce command ends with exit code 0: the bot finishes stage 4 of `main_heist` from tile 60,37 (it needed 88 seconds when the game was proved). It is knocked down less often than before; compare the knock-downs and the health lost it prints before and after.
- A test next to the fix fails on the old behaviour and passes on the new one.
- A republish never makes a published number harder (`neverHarder` in `packages/pipeline/src/rebalance.ts`).
- A change that would alter how stored games build or play sits behind `spec.meta.gen` or `spec.meta.sim` (`CLAUDE.md`).
- After a change to the simulation, the generator, the checks or the bots: `scripts/replay-gate.sh` (see `CLAUDE.md`, "Checks before a release") shows no stored game changed, or every changed line is explained.

**Traces** (in `telemetry/traces/g27hhkah6dq2dmqn.json`): `a9ddaabfa864`

## 3. 1 of 1 session ended without a win on 'Reach the Vault Door in the Lower Vault' (quest main_heist, stage 4)

Finding `quit:main_heist:4`.

**Evidence**

- The same objective has another finding (`deaths:main_heist:4`). Fix that first, since it is the likely reason people left.
- How they ended: the data stops without a goodbye 1.
- They had played 19.2 minutes (median), the last 18.1 minutes on this objective.
- In the last minute, by session: nothing of note 1.
- They ended around tile 61,37 in `lower_vault` (Lower Vault).

**Where**

- Quest `main_heist`, stage 4, objective `reach`: 'Reach the Vault Door in the Lower Vault' (`spec.quests[0].stages[4]`)
- Area `lower_vault`, tile 61,37, region `lower_vault`
- About `vault_door` (`spec.regions[2].landmarks[0]`)

**Likely cause: unclear from the numbers**

- Read `deaths:main_heist:4`: people most likely left because of it.
- No single source stands out: the mix of enemies, the player's weapon and health, or the space may be at fault.

**Read**

- the game's bundle: `spec.quests[0].stages[4]`, `spec.regions[2].landmarks[0]` and `spec.regions[2]`

**Reproduce** (from the repository root)

```bash
pnpm --filter @gen/telemetry repro g27hhkah6dq2dmqn --quest main_heist --stage 4 --area lower_vault --at 61,37
pnpm --filter @gen/telemetry repro g27hhkah6dq2dmqn --quest main_heist --stage 4
```

**A fix must prove**

- What `deaths:main_heist:4` asks for: no proof of its own.

**Traces** (in `telemetry/traces/g27hhkah6dq2dmqn.json`): `a9ddaabfa864`

## 4. 1 of 1 session ran choppy or loaded very slowly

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

**Traces** (in `telemetry/traces/g27hhkah6dq2dmqn.json`): `a9ddaabfa864`

## 5. 1 of 1 session have gaps in their data

Finding `transport`.

**Evidence**

- 5 batches never arrived and the page gave up on 0 batches. This is a note about the data, not about the game: these sessions may hold more than is shown.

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

**Traces** (in `telemetry/traces/g27hhkah6dq2dmqn.json`): `a9ddaabfa864`

## About the data

- 1 session of 1 has gaps in the data, so more may have happened than is shown.
- 1 session came from a page without the newer measures (damage by source, vehicles, weapons, loading).

How to go from this brief to a proved fix: `skills/play-data/SKILL.md`.
