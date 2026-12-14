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

- Closed at the second pass: the two derivations of vehicle damage are one. `vehicleVisualState`, `VehicleVisualState` and `VEHICLE_VISUAL` keep their names and now give the simulation's stages and thresholds (`damageStage`, `VEHICLE.stage`: 0.6 and 0.3), and a wreck is read from `Flag.Wrecked`.
- `telemetry.ts` parses every event with `.strict()`: a field added to an event later is rejected by a server on this version, so a new field needs a new `TELEMETRY_VERSION`, not a silent addition.
- The endpoint list in the header of `api.ts` does not name `POST /api/games/:id/controls` (it is described on `SaveControlsRequest`).

## Second pass: 5f7e558c to 36696539

An independent read of `git diff 5f7e558c 36696539 -- packages/spec` (2026-12-14, 10:35 UTC), the tree with the second tips of the controls, visuals, difficulty, open-world, revise, art and telemetry streams. Nine files changed: `api.ts`, `controls.ts`, `controls.test.ts`, `human.ts`, `pipeline.ts`, `revision.ts`, `verify.ts`, `visuals.ts` and `visuals.test.ts`. `tuning.ts`, `vocab.ts`, `spec.ts`, `sim.ts`, `destruction.ts`, `content.ts`, `index.ts` and the fixtures did not change.

**Shape: additive.** Every new field on a stored record is optional: `Job.visuals`, `PipelineOutput.visuals`, `PlaytestResult.from` and `profile`, `HumanBossResult.eased` and `judged`, `HumanOptions.clockMs`, and the new `VisualCoverage` fields (`base`, `stateImages`, `needsNewArt`, `madeNewArt`). `SaveControlsRequest.editToken` is now optional in the request type, because the server reads the token from the `x-edit-token` header only. New exports: `DRAWN_FX` and `drawnFx` (the one list of the painted effects a renderer draws), `PAINTED_ROAD_STYLES`, 27 new rows of `VISUAL_STATES`, `ControlContext`, `CONTROL_CONTEXTS`, `shareContext`, `mayHoldTogether`.

| Change | Stored data affected | Ruling |
|---|---|---|
| Get out, Handbrake, Horn, Place and Mine have their own rows and default keys instead of following Talk and use, Dash, Jump, Attack and Second weapon | `spec.controls` and a player's own overrides saved by a build of this round that rebound a followed row | The keys change for such a set: with Talk and use moved to O, Get out used to move with it and now stays on E. `main` (`f6758bc6`) has no `controls.ts`, so no published game carries a set and no player has stored overrides; the sets made by this round's flows are test data |
| `vehicleVisualState`, `VehicleVisualState` and `VEHICLE_VISUAL` are aliases of `damageStage` and `VEHICLE.stage` | None: `visuals.ts` is not on `main`, and the coverage report was stored nowhere before this range | Names kept; the values and thresholds are the simulation's (0.6 and 0.3, were 0.5 and 0.25) |
| The state rows `vehicle.damaged` and `vehicle.critical` are `vehicle.dented` and `vehicle.smoking` | None | Two dead keys for the old ids remain in `packages/runtime/src/presentation/coverage.ts`; they break nothing and go at the next change there |
| A clash between two actions is counted only when they share a context (on foot, in a vehicle, building) | None | Accepts more sets and rejects none that passed |

## Third pass: 36696539 to the Milestone 1 tree

Read by the lead at each merge (`git diff 36696539 <head> -- packages/spec`), and by the independent reader of code review 5, part g. Only the regional stream's follow-up changed the package; the mechanics, open-world, difficulty and visuals follow-ups did not touch it.

**Shape: additive.** A new file `sentences.ts` (pure string helpers shared by the pipeline's text pass, compile and verify's text checks: `splitSentences`, `firstSentence`, `clipText`, `endsCutOff`), exported from the index. `words.ts`: `bossInSentence(name, hint?)` gains an optional second argument and there is a new `bossIsPerson`. `tuning.ts`: a new constant `PACE` (how long a person takes against the mid bot, and the share of the asked length below which a game is reported as short). No schema, field, enum value or existing export changed; the fixtures did not change.

**Behaviour that changes for games already stored**, because the engine writes its instructions at play time from the spec's names:

| Change | What a player of an old game sees | Ruling |
|---|---|---|
| A possessive whose owner is an office takes "the" ("the Warden's Vault", "the Governor's Spire"); more words count as titles ("Inspector", "Governor") and as place nouns | Some instructions read better; a few read worse ("in the Frostfang Hold") | Accepted for Milestone 1; the worse cases are listed in code review 5, g6, for Milestone 2 |
| The plural of a name that ends in a label drops the label ("Relay Mast A" gives "Relay Masts") | "Collect 3 Relay Masts"; but "Vitamin C" gives "Vitamins" and "Plan B" gives "Plans" | Accepted for Milestone 1; g6 |
| A boss that is also one of the game's characters is written as a person ("Defeat Victor Krall") | Right for a named person; wrong for a descriptive boss that shares its name with a character ("Defeat Hollow King") | Accepted for Milestone 1; g6 |

The sentence clip in `sentences.ts` had a fault found by the reader (a short first sentence replaced the whole instruction). Its fix arrived with the regional stream's `29f60cb9` and is behaviour inside this round's new file, not a change to a stored contract: `clipText` keeps whole sentences only when they fill at least `MIN_SENTENCE_SHARE` (0.6) of the limit, a new optional `longest` in its options keeps whichever result has more of the words (used for the creator's own words that go into prompts), and `endsCutOff` now treats a line that ends on a full stop as finished unless its last word can never end a sentence (an article, a bare preposition, an abbreviated title). Nothing else in `packages/spec` changed between the third pass's first reading and the final Milestone 1 tree (read again at `0a140cb0`: the open-world, controls, difficulty, art and revise follow-ups did not touch the package).

Announced for Milestone 2 by the open-world stream, not in this tree: `OpenWorld.layout` (`land` or `islands`, optional), `sky` as a part of a terrain slot key, three chase constants in `MISSION`, `OPEN_FAIR.missionSpawnReach`, and optional counters in the simulation's save data. All additive; they are read against this file when they arrive.

**On the tree that goes to `main`** (`065061ef` and the documents on top of it): `git diff 0a140cb0 -- packages/spec` is empty. The ten code files that changed after the third pass are the guide's shut-door step, the win repair, the boss injection, the play page's notice card and its flow, and two recordings; none is a contract. The audit above therefore stands for the pushed tree without a fourth pass.
