# What the feedback round changed in `@gen/spec`

`packages/spec` is the contract between every package and between the pipeline and stored games. The rule (`CLAUDE.md`): the smallest additive change, never a renamed or removed field, because published games are immutable JSON that must keep loading.

This file is the record of every change the round made there, against `main` before the round (`f6758bc6`). It comes from an independent read of the whole diff (2026-12-14, on the tree with every stream's first freeze hand-in) and is brought up to date at each merge. The audit is repeated on the final tree before each push to `main`.

## Verdict

**Shape: additive.** No export, field, enum member, vocabulary id, slot key or fixture was removed or renamed. No schema was made stricter and no default changed. `vocab.ts`, `world.ts`, `assets.ts`, the four fixture games and `content.ts` (the four content limits) are untouched. Every stored `GameSpec` and record that parsed before parses now.

**Meaning: four existing numbers changed on purpose, and new numbers are read by the simulation for games that already exist.** A stored game keeps its JSON but plays with today's numbers, so these are listed with their reason and their proof.

## Existing numbers that changed

All four are stream C's, from its comparison with reference games (`docs/feedback/streams/c-mechanics.md`, "Parity"). Each makes a stored game easier or kinder than the game the bots proved, never harder, which is why they are accepted for games that are already published.

| Constant | Before | After | What a player notices |
|---|---|---|---|
| `CLOCK.duskWarning` | 30 | 60 | Night is announced a minute ahead instead of half a minute |
| `WANTED.escape[5]` | 30 | 28 | Five stars clear in 90 s out of sight (was 92) |
| `BLOCKS.power` tiers 3 to 5 | 3.4, 4.6, 6 | 3.6, 5.4, 8.1 | Each tool tier mines at least 1.5 times faster than the one below |
| `NEEDS.hungerSeconds` | 900, 720, 560, 420, 300 | 1200, 960, 780, 600, 480 | A full stomach lasts 8 to 20 minutes (was 5 to 15) |

Proof: the open-world acceptance run (both reference games, seeds 1 to 5, with the drill pass and the wanted probes) and the replay gate over every stored game.

## New numbers the simulation reads

| Where | What | State for Milestone 1 |
|---|---|---|
| `VEHICLE` (handling: `thrust*`, `roll*`, `turn*`, `handbrakeYaw`, `glance*`, `spin*`) | Driving that coasts, glances off walls and pays for crashes | On. Every open world with vehicles drives differently. Proof as above |
| `VEHICLE` (destruction: `stage`, `smokingTop`, `burningTop`, `explode*`, `chainDelay`, `wreck*`), `destruction.ts`, `Flag.Wrecked`, the `destruct` event | A vehicle is damaged in stages (intact, dented, smoking, burning, wreck), explodes with falloff and chains, and leaves a husk | On. This is the fix for the car that was only rotated when it blew up |
| `SIDE.dashLedgeSnap`, `SIDE.ledgeSnap`, `SIDE.wallJumpReach`, `TOP.knockbackHold`; in the simulation `FEEL.aimAssistDeg`, `FEEL.bossCalm`; in the runtime `MOTION.overheadFollow` | On-foot feel in regional games and the overhead camera follow | **Off** (0, the old reach of 0.06, false). With them on, eight recorded playthroughs changed and one stored boss fight could not be won, so the rule for Milestone 1 is that a regional game plays on foot exactly as before. Each goes on in Milestone 2, one at a time, with the bots taught it first. The built values are in the parity tests under `packages/sim/src/parity/` |
| `PACE` | The warning `pace.short` when a game is much shorter than asked | Regional stream; arrives with its final tip |
| `HUMAN`, `HUMAN_PASS`, `HUMAN_SEEDS`, `HUMAN_BUDGET_MS`, `HUMAN_FIGHT_SECONDS`, `HUMAN_OPEN`, `HUMAN_CALIBRATION`, `HUMAN_FALLS_PER_10MIN`, `REVISION_BALANCE` | The human stage of verification and what a revision may change in balance | New checks; they change no stored game's play |

## Additive changes, by file

- `index.ts`: exports for `destruction`, `revision`, `human`, `reference`, `visuals`, `controls`, `telemetry`, `vehicle-words`. The file merges with the union driver (`.gitattributes`), which once left a line twice; nothing was removed.
- `spec.ts`: `GameSpec.controls` (`ControlsSpec.optional().catch(undefined)`): a stored game without it parses as before, and a malformed value is dropped instead of failing the parse.
- `api.ts`: `SHOTS_LIMITS`; `ApiHealth.telemetry`; `StartJobRequest.controls`; `SaveControlsRequest`; `JobFailure` (with `told`: the job's error line is a sentence the engine wrote for this game); on `Job`: `reuse`, `failure`, `revision`, `playtest`; on `GameRecord`: `model`, `contentVersion`, `revisions`, `difficulty`; `GameBundle.human`.
- `pipeline.ts`: optional `PipelineHost.loadReferences`, `saveReference`, `playData`; `PipelineInput.controls`; `PipelineOutput.reference`, `reuse`, `record`; `BuildRecord`; the environment keys `PIPELINE_REFERENCES` and `PIPELINE_TELEMETRY`.
- `verify.ts`: `VerifyReport.human`, `VerifyOptions.human`.
- `sim.ts`: `Flag.Wrecked` (the next free bit); optional fields on the `explosion` and `crash` events; the `destruct` event. No code switches exhaustively over `SimEvent`.
- `slots.ts`: `slot.state`, `slot.wreck`, `slot.fx`.
- New files: `controls.ts`, `destruction.ts`, `human.ts`, `reference.ts`, `revision.ts`, `telemetry.ts`, `visuals.ts`, `vehicle-words.ts`. None of their types existed before the round, so no stored record predates them. `revision.ts` changed again inside the round (the edit count: every prompt that starts work counts, a fault on our side is given back) before anything of it was deployed.

## Open

- **Two derivations of vehicle damage.** `destruction.ts` (`damageStage`, `VEHICLE.stage`, the wreck by `Flag.Wrecked`) and the older `visuals.ts` (`vehicleVisualState`, `VEHICLE_VISUAL`, the wreck by the dead animation) disagree on thresholds and on what a wreck is. The ruling of 06:55 UTC stands: one derivation, the simulation's. The visuals stream's final tip keys its states to the simulation's stage names; checked at its merge.
- `telemetry.ts` parses every event with `.strict()`: a field added to an event later is rejected by a server on this version, so a new field needs a new `TELEMETRY_VERSION`, not a silent addition.
- The endpoint list in the header of `api.ts` does not name `POST /api/games/:id/controls` (it is described on `SaveControlsRequest`).
