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

## Fourth pass: the Milestone 1 tree (5a3f79c2) to the Milestone 2 tree (1f67d29f)

An independent read of `git diff origin/main..1f67d29f -- packages/spec/src` (2026-12-14): 17 files, 669 lines added and 55 removed. Code files: `api.ts`, `human.ts`, `pipeline.ts`, `reference.ts`, `sentences.ts`, `sim.ts`, `slots.ts`, `spec.ts`, `telemetry.ts`, `tuning.ts`, `verify.ts`, `visuals.ts`, `vocab.ts`, `words.ts`. Tests (read for intent only): `sentences.test.ts`, `visuals.test.ts`, `words.test.ts`. `index.ts`, `world.ts`, `assets.ts`, `content.ts`, `controls.ts`, `destruction.ts`, `revision.ts` and the four fixture games did not change (`git diff --stat origin/main..1f67d29f -- packages/spec/src/fixtures` is empty). Under `telemetry/` only `README.md` changed.

**Shape: additive for every stored record, with one deliberate removal inside the accepted exception.** No exported name, schema field, enum member, union member, vocabulary id or slot key was removed or renamed. No schema was made stricter: the one bound that moved, `Quest.stages`, was widened (8 to `QUEST_STAGES_MAX`, 16). The only removals are eleven keys of `HUMAN_OPEN` in `tuning.ts`, which only `@gen/verify` read and no stored record holds (Table C); that is the exception the lead accepted. Every published `GameSpec`, `GameRecord`, `Job`, verify report, reference card, telemetry batch and committed telemetry file that parsed on 5a3f79c2 parses on 1f67d29f. In the other direction (a rollback) several records written by 1f67d29f would not load or would play differently on 5a3f79c2; they are listed under "What a rollback must know".

**Meaning: no existing number that a stored game plays with changed, but new numbers that the simulation and the runtime read change play for games that already exist, with no switch.** The two existing values that changed (Table A) are `HUMAN_OPEN` keys, read by verification only. Of the new constants (Table B), the side-view boss floors in `FAIR` change the boss fights of stored regional side-view games, and nine open-world constants change stored open worlds (spacing from people, vehicle top speed, race length, chase rams, where mission foes appear, a free first magazine). All of them make a game easier or fairer than the one the bots proved, none harder; stream G's decision to ship the floors with no switch is recorded in `docs/feedback/streams/g-difficulty.md` ("Sim floors for tall bosses"). The lead has not ruled on them as part of this contract, so they are listed as findings. Changes to world generation that would move a stored world are behind `spec.meta.gen` (absent means 1) or behind the opt-in `open.layout`.

### Table A: existing constants whose value changed

| Constant | Before | After | Readers at 1f67d29f | What changes |
|---|---|---|---|---|
| `HUMAN_OPEN.budgetMs` | 20000 | 25000 | `packages/verify/src/dynamic/open/human.ts` (and verify tests) | Verification only. It is now the nominal cost of the open-world human pass; the clock aborts at `budgetMs * HUMAN_OPEN.abortFactor`. No stored game plays differently |
| `HUMAN_OPEN.steer.rounds` | 3 | 4 | `packages/verify/src/dynamic/open/human.ts:405` | Verification only: one more steering round per open-world boss. No stored game plays differently |

Both are inside the accepted `HUMAN_OPEN` exception. No sim, worldgen or runtime file reads either (`git grep -n "HUMAN_OPEN" 1f67d29f -- packages` outside tests finds only `packages/verify/src/dynamic/open/human.ts`).

Two defaults of verification changed without a constant changing: `HumanOptions.open` (the open-world human pass) now runs unless set to `false` (it was off unless set), and the default of `HumanOptions.fightSeconds` grows with the number of bosses (`max(HUMAN_FIGHT_SECONDS, bosses x HUMAN_BOSS_SECONDS)`, capped at `HUMAN_FIGHT_CAP`). Both change only the verification of new games and republish checks.

### Table B: new constants the simulation, the world generator or the runtime read for games that already exist

| Constant (tuning.ts line at 1f67d29f) | Value | Reader | Switch | What a player of a stored game notices |
|---|---|---|---|---|
| `FAIR.sideBodyTall` (159), `FAIR.sideBodyClear` (160) | 0.8, 0.5 | `packages/sim/src/boss/helpers.ts` (`bodyBand`, `harmBand`), applied in `packages/sim/src/combat/damage.ts` | None: on for every stored side-view game | A grounded side-view boss taller than 0.8 of the player's jump harms on contact only within half a jump height of its feet; a floor jump clears its body and its charge |
| `FAIR.sideBodyCross` (167) | 0.8 | `helpers.ts` (`bodyHalfWidth`), `combat/damage.ts:228` | None | The same boss harms only near its middle, so a running floor jump crosses it |
| `FAIR.sideFanGap` (175) | 0.7 | `packages/sim/src/boss/patterns/fan.ts` | None; applies only in side view to a player with neither dash nor double jump (`fanGap`) | A fan volley leaves one gap a jump goes through |
| `FAIR.sideStalkClear` (181) | 0.4 | `packages/sim/src/boss/movement.ts` (`stalkClear`) | None; tall grounded bosses with `sweep_melee` or `shield_phase`, only when the player is cornered | Such a boss stops out of reach of its own strike when it walks the player into a corner |
| `TOP.npcSpace` (101) | 0 | `packages/sim/src/player/space.ts` | Regional games: 0, off | Nothing |
| `TOP.npcSpaceOpen` (102), `TOP.npcPush` (103) | 0.95, 4 | `packages/sim/src/player/space.ts` | None: on for every stored open world | While a conversation is open the player is eased back to 0.95 tiles from the person spoken to |
| `VEHICLE.minOverSprint` (545) | 1.5 at `1f67d29f`; **0 (off) on the tree that ships**, see the rulings | `packages/sim/src/open/vehicles/top.ts`, `stats.ts` | None: every stored open world with land vehicles | A slow vehicle the player drives tops out at no less than 1.5 times the sprint speed (boats exempt; traffic, AI drivers and mission timers keep tier speed) |
| `VEHICLE.doorClear` (550) | 2 at `1f67d29f`; **0 (off) on the tree that ships**, see the rulings | `packages/sim/src/open/vehicles/api.ts` | None | A vehicle a mission or job gives is parked at least 2 tiles from a doorway where the lanes allow |
| `MISSION.raceMinRoute` (862), `MISSION.raceWaypoints` (864) | 240..560 by reward tier, 4 | `packages/sim/src/open/missions/race.ts` | None: every stored race mission | A short race is routed through more places or laps to reach the minimum length; the stage clock follows the route (`stageTimer` in `missions/stages.ts` sums the road distance between gates), so it is longer, not tighter |
| `MISSION.chaseRams`, `chaseRamSpeed`, `chaseRamGap` (880 to 882) | 5, 1.5, 0.6 | `packages/sim/src/open/missions/ram.ts` | None: every stored chase | Five rams wreck a chased vehicle whatever its toughness |
| `OPEN_FAIR.missionSpawnReach` (921) | 24 | `packages/sim/src/open/missions/spawns.ts` | None: every stored mission with `spawn_enemy` near the player | Mission foes sent to a place in sight appear out of every camera's view instead of at the place |
| `THROWN_WEAPON_KINDS` (1262) | `["thrown_bomb", "boomerang"]` | `packages/sim/src/open/crime/arsenal.ts`, `packages/runtime/src/ui/open/ammo.ts` | Only games with `open.arsenal` | A gun's first magazine is free and a gun pickup for a gun held tops the magazine up (#130); thrown weapons count carried ammo as before |
| `GEN_ARENA_PYLONS`, `GEN_SIEGE` (spec.ts) | 2, 2 | `packages/worldgen/src/top/arena.ts:122`, `packages/sim/src/logic/defend.ts:155` | `spec.meta.gen`; absent means 1 | Nothing: stored games have no `meta.gen` and keep the old placement and attacker targeting |
| `isSkyFloor` (slots.ts) | helper | `packages/sim/src/world/sky.ts`, `packages/runtime/src/assets/skyFloor.ts`, `render2d/open/classify.ts` | Only worlds carrying a `terrain:<biome>:sky` material, which only `open.layout: "islands"` produces | Nothing for stored games |
| `DRAWN_FX.open` gains `fire`, `smoke` (visuals.ts) | list | `packages/runtime/src/render2d/open/index.ts:174`, `render3d/open/OpenWorld3D.ts` | None | A stored open world whose bundle holds `fx:fire` or `fx:smoke` art now has it loaded by the renderer |

Verification-only new constants (no stored game plays differently): `HUMAN_ADDS`, `HUMAN_STEER`, `HUMAN_SHOP`, `HUMAN_WAVES`, `HUMAN_BOSS_SECONDS`, `HUMAN_FIGHT_CAP`, `HUMAN_OPEN.fightSeconds`, `replaySeconds`, `abortFactor` (readers under `packages/verify/src/dynamic/`), and `QUEST_STAGES_MAX` (also read by `packages/pipeline/src/compile/questioning.ts`). `GEN_VERSION` is read by no package outside `@gen/spec`.

`FEEL.*`, `SIDE.dashLedgeSnap`, `SIDE.ledgeSnap`, `SIDE.wallJumpReach`, `TOP.knockbackHold` and `MOTION.overheadFollow` did not change: the on-foot feel switches that Milestone 1 shipped off are still off.

### Table C: removed constants and keys

All are keys of the `as const` object `HUMAN_OPEN` in `packages/spec/src/tuning.ts`. They are code constants, not fields of any schema: no zod schema, `GameSpec`, `GameBundle`, `Job`, `GameRecord` or `VerifyReport` type holds them, and the open-world human report records results, not these settings. On 5a3f79c2 the only reader was `packages/verify/src/dynamic/open/human.ts` (and `human.acceptance.test.ts:48` for `overBudget`).

| Key | Value on 5a3f79c2 | Read on 5a3f79c2 at | Replaced by |
|---|---|---|---|
| `overBudget` | 1.25 | `open/human.ts:636`, `human.acceptance.test.ts:48` | `abortFactor` (8) |
| `bossShare` | 0.8 | `open/human.ts:354` | simulated-second purse `fightSeconds` |
| `minBossMs` | 1500 | `open/human.ts:359`, `:366` | the purse |
| `minReplayMs` | 2500 | `open/human.ts:445` | `replaySeconds` |
| `steer.seeds` | 2 | `open/human.ts:395` | regional steering (`steerHumanBoss`) |
| `steer.hardDamage` | 0.7 | `open/human.ts:159` | regional steering |
| `steer.trivialDamage` | 1.3 | `open/human.ts:159` | regional steering |
| `steer.secondsAt` | 0.35 | `open/human.ts:154` | regional steering |
| `steer.hpStep` | [0.5, 2] | `open/human.ts:156` | regional steering |
| `steer.hp` | [0.15, 6] | `open/human.ts` (through `s = HUMAN_OPEN.steer`) | `HUMAN_STEER.hp`, same value |
| `steer.damage` | [0.1, 4] | as above | `HUMAN_STEER.damage`, same value |

None of the removed names is read anywhere at 1f67d29f. This is the accepted exception.

### Removed or changed non-comment lines, one by one

| File | Line on 5a3f79c2 | Replaced by | Class |
|---|---|---|---|
| `spec.ts` | `stages: z.array(QuestStage).min(1).max(8)` | `.max(QUEST_STAGES_MAX)` (16) | Widened |
| `sim.ts` | `player_hurt` without `src` | `src?: number` | Additive optional field (in-memory event, never stored) |
| `slots.ts` | `slot.terrain` part union | adds `"sky"` | Widened |
| `vocab.ts` | `discover.desc` | names `'collectible'` as a ref | Prompt text; the sim now counts only the game's collectible for that ref (`packages/sim/src/open/explore/guide.ts`, issue #128) |
| `telemetry.ts` | `stage_done` strict object | adds `read: Dur.optional()` | Additive optional field inside `.strict()` (see Findings) |
| `telemetry.ts` | `EMPTY_CALIBRATION` | adds `readingByDifficulty: {}` | Value of a constant, matching the new defaulted field |
| `tuning.ts` | `HUMAN_OPEN.budgetMs: 20_000`, `steer.rounds: 3`, eleven keys | Tables A and C | Value change and removal (accepted exception) |
| `visuals.ts` | `DRAWN_FX.open` | adds `fire`, `smoke` | Widened list |
| `visuals.ts` | `VisualCoverage.items[]` | adds `name?` | Additive optional field |
| `visuals.ts` | `VisualStateImage.how` | adds `"rejected"` | Widened union |
| `words.ts` | `PLACE_NOUNS` with `"hold"` | without it | Behaviour change of a helper: "Frostfang Hold" is no longer written "the Frostfang Hold" |
| `words.ts` | `bossIsPerson` return | a boss whose name ends in a title word ("Hollow King") stays a title even when a character shares it | Behaviour change of a helper |
| `words.ts` | `plural(name)` and its label rule | `plural(name, siblings = [])`; a trailing label is dropped only when a sibling name exists | Signature widened (optional argument); behaviour change: called without siblings (as `packages/sim/src/guide/names.ts:60` does) "Relay Mast A" pluralises to "Relay Mast As", not "Relay Masts" |
| `sentences.ts` | the initial rule in `endsSentence` | `isInitial`: a capital after a capitalised word inside a sentence ends it ("Light Beacon A. Then ...") | Behaviour change of a helper |

These three helper changes are the code review 5, g6 items that the third pass deferred to Milestone 2. They change engine-written instructions of stored games at play time (the sim's guide calls `bossIsPerson`, `plural` and the place-name helpers), in the direction g6 asked for.

### Additive changes, by file

- `spec.ts`: `QUEST_STAGES_MAX` (16); `OpenWorld.layout` (`"land" | "islands"`, optional, no default); `GameSpec.meta.gen` (int, min 1, optional; absent means 1); `GEN_VERSION` (2), `GEN_ARENA_PYLONS` (2), `GEN_SIEGE` (2). The pipeline writes `meta.gen` only when a defended pylon or object needs it (`packages/pipeline/src/compile/gen.ts`).
- `vocab.ts`: `VocabEntry.prompt?` (false: implemented and allowed in specs, not listed in prompts); the trigger `object_destroyed` with `prompt: false`. It is enabled (no `enabled` key), implemented (`TRIGGER_IMPLS.object_destroyed` in `packages/sim/src/logic/index.ts:57`, fired by `objects/index.ts:941` and `logic/defend.ts:116` in regional games), therefore covered by `packages/sim/src/coverage.test.ts`, and kept out of prompts by `describeRegional`/`describeOpen` (`packages/design/src/open.ts:112`) and the authoring schema (`packages/pipeline/src/authoring/schemas.ts:202`). The id already existed in `MISSION_FAILS`; it is new only in `TRIGGERS`. No id was removed and no `enabled` was set to false.
- `slots.ts`: `"sky"` as a terrain part; `isSkyFloor`.
- `sim.ts`: `SimState.deathTitle?`; `player_hurt.src?`. Neither is stored.
- `api.ts`: `GameCheck` (`version`, `at`, `verdict`, `codes?`); `GameRecord.check?`.
- `pipeline.ts`: `BuildRecord.references?` (`ReferenceCheckSummary`).
- `reference.ts`: `ReferenceCard.keywords`' comment and `subject?` (`"request" | "text" | "look"`; absent reads as request); `ReuseNote.library?` (`"unreadable"`); `ReferenceCheckSummary`; `referenceCheckNote`, `LIBRARY_UNREAD_LINE`, `libraryUnreadReuse`, `libraryUnreadNote`. `REFERENCE_CARD_VERSION` stays 1. Cards are TypeScript interfaces read without a schema, so an old card without `subject` and a new card with it both load on either build.
- `verify.ts`: `VerifyReport.kept?`, `VerifyReport.retuned?`; `Retune`; `KeepBalance`; `VerifyOptions.known?`, `VerifyOptions.keep?`.
- `human.ts`: `TEST_PLAYER`, `TEST_PLAYER_NOTE`; `HumanBossResult.addsShare?` and `.from?` (`"run" | "injected"`). `HumanOptions.fightSeconds` and `.open` keep their names and types; their defaults changed (Table A, last paragraph).
- `telemetry.ts`: `stage_done.read?`; `AutomatedLeftOut` (exported schema and type); `automatedLeftOut?` on `Calibration`, `TelemetryIndex` and `Lessons`; `Calibration.steps[].readS?` (nullable); `Calibration.readingByDifficulty` (`.default({})`); `GameSummary.missions?` and `auto.missions?` (rows of the unexported `MissionRow` and `MissionStageRow`); `GameSummary.releases?`. `generatedAt` is still `z.string().nullable()` and `cursor.key` still a string; only what the export writes into them changed (a UTC day; `""`). `TELEMETRY_VERSION` stays 1.
- `tuning.ts`: Table B; `HUMAN_ADDS`, `HUMAN_STEER`, `HUMAN_SHOP`, `HUMAN_WAVES`, `HUMAN_BOSS_SECONDS`, `HUMAN_FIGHT_CAP`; `HUMAN_OPEN.fightSeconds`, `replaySeconds`, `abortFactor`.
- `visuals.ts`: `VISUAL_STATE_WORDS` (read by the web app only); `VisualBaseOutcome`; `VisualBaseItem.outcome?`, `.name?`, `.checked?`; `VisualBaseCoverage.judged?`, `.made?`; `VisualStateImage.rejected?`; the `how` value `"rejected"`; `items[].name?`.
- `words.ts`, `sentences.ts`: no new export; behaviour as in the table above.

**Stored data on 1f67d29f.** Every changed schema only adds optional or defaulted fields or widens a bound, so a Milestone 1 `GameSpec` (`parseSpec`), the committed files under `telemetry/` at 5a3f79c2 (`parseCalibration`, `parseTelemetryIndex`, `parseLessons`, `parseGameSummary`), a `GameRecord`, `Job`, `VerifyReport`, `BuildRecord` and reference card (interfaces, no schema), and a telemetry batch from a tab still open on the Milestone 1 site (no `read`, which is optional) all load. The two reference worlds' golden hashes did not change (the worldgen diff only adds hash tests).

### What a rollback must know

Records written by 1f67d29f that 5a3f79c2 would refuse or play differently. The runtime plays `bundle.spec` without `parseSpec`, so "refused" applies where the server or pipeline parses (the telemetry export's `publishedSpec`, a revision or republish).

1. **A quest with more than 8 stages** (compile's `questioning.ts` adds question and clue stages up to 16): `parseSpec` throws on 5a3f79c2. The game still plays in the browser, but the old telemetry export treats its batches as having no published spec, and a revision of it fails to parse.
2. **A rule `on: "object_destroyed"`** (compile's `guard.ts`, the defend lose rule): `parseSpec` throws on 5a3f79c2 (`enumOf(TRIGGERS)` has no such id). In the browser the old sim has no trigger for it, so the rule never fires and a lost pylon restarts the stage instead of ending the game.
3. **`meta.gen: 2`**: ignored by the old generator and sim, so the world is built as generator 1 (defended pylons not placed in the arena) and attackers do not go for the pylon. The game played is not the one the bots proved.
4. **`open.layout: "islands"`**: ignored by the old generator, which builds one continuous land world. The world, and every mission position in it, differs from the one the bots proved; this is the largest rollback risk for any game made with it.
5. **Telemetry batches carrying `stage_done.read`**: refused with 400 by the old API (strict schema); already-stored raw batches with `read` fail the old export's `parseDoc` and are skipped silently. The release order (API before site, site before API on a rollback: `docs/feedback/MILESTONE-2.md` item 1, `docs/TELEMETRY.md` "Release order") and the player's resend without newer fields (`withoutNewerFields`, `packages/runtime/src/telemetry/transport.ts`) cover live sessions, except a closing-page beacon.
6. **Committed telemetry files** written by the new export parse on 5a3f79c2 (unknown keys are stripped). The new export's position is private and the committed cursor key is `""`; an old export that recovers its cursor from these files would start from the beginning of that day. Whether it then folds a day's batches twice was not established (see the notes).
7. Fields that 5a3f79c2 ignores without harm: `GameRecord.check`, `BuildRecord.references`, `VerifyReport.kept` and `retuned`, `ReferenceCard.subject`, `ReuseNote.library`, the new `VisualCoverage` fields, `HumanBossResult.addsShare` and `from`, `terrain:<biome>:sky` slot keys (only in islands worlds; the old renderer would draw water).

### Findings

**F1. New side-view boss floors change the fights of stored regional games, with no switch.** `packages/spec/src/tuning.ts:159-181` (`FAIR.sideBodyTall`, `sideBodyClear`, `sideBodyCross`, `sideFanGap`, `sideStalkClear`), read by `packages/sim/src/boss/helpers.ts`, `combat/damage.ts`, `boss/patterns/fan.ts`, `boss/movement.ts`. Play of a published side-view game changes for tall grounded bosses, fan volleys against a player with neither dash nor double jump, and cornered stalks; stream G's inventory (`packages/verify/scripts/floor-inventory.ts`, table in `docs/feedback/streams/g-difficulty.md`) counts 37 of 53 stored side-view bosses as touched. Every change lowers what can hit the player. Stream G recorded the decision to ship them on (g-difficulty.md, "Sim floors for tall bosses") and the replay gate found no stored game turned from PASS to FAIL by a floor, but the gate was not run again after `7de976b7`. It is not part of the lead's `HUMAN_OPEN` exception, so it needs the lead's ruling in this file, as the four parity numbers of Milestone 1 had. Certain.

**F2. New open-world constants change stored open worlds, with no switch.** `tuning.ts:102-103` (`TOP.npcSpaceOpen`, `npcPush`), `:545` (`VEHICLE.minOverSprint`), `:550` (`VEHICLE.doorClear`), `:862-864` (`MISSION.raceMinRoute`, `raceWaypoints`), `:880-882` (`MISSION.chaseRams`, `chaseRamSpeed`, `chaseRamGap`), `:921` (`OPEN_FAIR.missionSpawnReach`), `:1262` (`THROWN_WEAPON_KINDS`, with the free first magazine in `arsenal.ts`). Each is read by `@gen/sim` for every stored open world that has the feature (Table B). Races become longer with a matching clock, chases and slow vehicles easier, mission foes appear out of view, a gun starts loaded. The same class of change as Milestone 1's `VEHICLE` handling rows, which the first pass recorded as accepted with the acceptance run as proof; for these, whether the open-world acceptance run was made on 1f67d29f was not established here. Needs the lead's ruling. Certain that play changes; the size of each change was not measured.

**F3. `stage_done` gained `read` inside a `.strict()` event without a new `TELEMETRY_VERSION`.** `packages/spec/src/telemetry.ts:139`. This file's own open note says a field added to a strict event needs a new version. A newer site sending `read` to an older API gets 400 for the whole batch; an older site sending no `read` to a newer API is accepted. Mitigated by the release order and by the player's resend without newer fields (rollback item 5); the beacon path is not covered (`docs/feedback/reviews/m2-telemetry-tip2.md`, m6). No stored record fails on 1f67d29f. Certain; low impact if the release order is kept.


### Rulings (the lead, 2026-12-15)

The pass above was written by an independent reader on 2026-12-14 and checked by the lead before it was placed here. Its tables describe the tree `1f67d29f`; the two rows of Table B that changed afterwards are marked, and the section after these rulings lists what changed between that tree and the one that ships.

- **The `HUMAN_OPEN` exception stands.** The keys of `HUMAN_OPEN` are settings of verification. No stored record holds them and one file read them. The rule "never rename or remove a field" is about what published games, records and other packages hold; a tuning key read by one verify file is not that. Removing eleven keys and changing two is accepted.
- **F1 is accepted, and the floors ship on.** Every one of them lowers what can hit the player, and they answer what the study found: a person could not get past a tall side-view boss that the bot passed. Proof: the replay gate on `b00393eb` (all ten streams merged) turned no regional line from PASS to FAIL (37 unchanged, 1 fixed, 0 broken, 0 missing against the table after the regional merge), and a republish keeps the lower of the stored and the fresh numbers (R1). What is accepted with it: a stored side-view boss is easier in play than the fight the bots measured.
- **F2: two of the constants ship off, the rest ship on.** The same gate run found two stored open worlds that had lost a bot mission ("The Starglass Key" in the frozen island game of `smoke-results/flesh-b`, seed 24991; "Nell's Way Out" in round A's courier city, seed 1321390350). A bisect put both on the merge of the mechanics tip, and switching one constant at a time showed the vehicle speed floor losing the first and the doorway parking losing the second; the talk spacing changed neither. Both rules now ship at 0, which is the behaviour before the rule (`VEHICLE.minOverSprint`, `VEHICLE.doorClear`; commit `9f125ad8`). On the tree with that commit both games win every mission again (the lead's replays, 2026-12-15). The other constants of F2 stay on: with them on, the gate and the open-world acceptance run lose no stored mission.
- **The rule that follows from F2.** A new constant that the simulation reads for games that already exist ships on only when the replay gate's compare line, run with it on, shows no stored game losing a playtest. Otherwise it ships at its off value, stays built and tested, and is switched on later with a measurement. `tuning.ts` says so beside both vehicle constants.
- **F3 is accepted.** The release order (the API before the site) and the player's resend without newer fields cover it. One batch can be lost from a tab that was open across the deploy and closes before its next send. A new `TELEMETRY_VERSION` waits for the first change an old API must be able to refuse.
- **The identity hashes of the default path.** Two `requests` hashes were re-recorded, by three deliberate prompt commits (`c80691fb`, `ff5da439`, `5cab4481`: the wording of a choice's label). Both `spec` hashes are unchanged: the compiled default games are the same.

### After the audit: from `1f67d29f` to the tree that ships

`git diff 1f67d29f..<the Milestone 2 tree> -- packages/spec/src` touches three files.

- `tuning.ts`: `VEHICLE.minOverSprint` 1.5 to 0 and `VEHICLE.doorClear` 2 to 0 (the ruling on F2). A stored open world drives and parks exactly as on the Milestone 1 tree.
- `revision.ts`: one value changed. `REVISION_COUNTED` is now `["published"]` (it was published, unproven and unchanged), so `revisionCounts` is true only for a published edit: an edit that is not published gives its slot back. This is the lead's reading of the owner's "max 3 edit prompts per game": three published edits, with attempts bounded apart (`jobsPerGame`, nine). Stored history entries written under the old rule that did not publish are taken off the count when it is read (`editsUsed`, `packages/server/src/revise/end.ts`). Additive: `REVISION_NEVER_CUT`, `REVISION_LIMITS.changeLinesMax`, `capChangeLines`, `RevisionInfo.attempts?` and `.attemptLimit?`, `JobRevision.counted?`, `RevisionOutput.worked?`, `.preexisting?`, `.uncounted?` and `.record?`.
- `pipeline.ts`: `BuildRecord.revision?` (operator-only, like the rest of the record).

Outside `@gen/spec`: `@gen/verify` gained the info code `inject.budget` (reported, never part of a verdict), and the stack gained one parameter, `MaxRevisionsPerIpPerDay` (default 12).

**A rollback of this part.** The Milestone 1 API counts unproven and unchanged edits again, so after a rollback a creator can be shown fewer edits left than before it; no record fails to load (the new fields are optional and the old build ignores them).

## Fifth pass: the Milestone 2 tree (fd345f89) to the Milestone 2b tree

Written by the lead on 2026-12-16 from the diff `git diff fd345f89..<the Milestone 2b tree> -- packages/spec/src`. Three files change: `spec.ts` (the simulation version), and `vocab.ts` and `tuning.ts` (round C's regional fixes, at the end of this pass).

**Shape: additive.** `spec.ts` gains one optional field and two constants:

- `GameSpec.meta.sim` (int, min 1, optional; absent means 1): the version of the simulation's rules the game was proved under. It is the twin of `meta.gen`, which does the same for the generator.
- `SIM_VERSION` (2): the version the pipeline writes into every new game (`packages/pipeline/src/compile/sim.ts`, `settleSimVersion`).
- `SIM_BOSS_BODY` (2): the first version in which a boss's body hurts only while a body attack strikes. The one reader is `bodyRule(g)` in `packages/sim/src/boss/helpers.ts`.

No field, export, enum member or vocabulary id was removed or renamed, no schema was made stricter, and the fixtures did not change. Every stored game parses as before.

**Meaning: no stored game plays differently.** A stored game has no `meta.sim`, so it reads as version 1 and its boss bodies behave as on the Milestone 2 tree. A revision and the republish check keep the version a game holds: an absent version stays absent. A game moves to a newer version only through the named republish option, which proves the game under the newer rules first and publishes only when the bots and the simulated players pass with numbers no higher than the published ones.

**Why a version and not a constant.** The body rule was first built as one switch for every game (`FEEL.bossBodyInAttackOnly`). With it on, two stored games lost a playtest in the replay gate, so by the rule that follows from F2 it could not ship on. A version read from the game lets every new game have the rule and leaves every stored game as the bots proved it. The global switch is removed; nothing stored read it.

**What still ships off:** `VEHICLE.minOverSprint`, `VEHICLE.doorClear` and `FEEL.bossCalm`. A later simulation version can carry them once each is measured.

**A rollback of this part.** The Milestone 2 build ignores `meta.sim`, so a game made on the 2b build and played on the older build has the old body rule: its boss's body hurts on touch at all times, which is harder than the game the bots proved. A rollback must therefore go site first and must not be left in place for games made after the release; those games are listed by `meta.sim` in their bundles.

**The identity hashes of the default path.** Both compiled-spec hashes were re-recorded (`side_emberwake`, `top_lanternfox`), because a new game now carries `meta.sim: 2`. The prompt and schema hashes are unchanged: no model reads or writes the version.

### Round C's regional fixes in the same tree

**Shape: additive.**

- `vocab.ts`: one new action, `offer_upgrade` ("Open the choice of three upgrades, as a level-up does"), marked `prompt: false`: no model is told of it and no prompt changes. Compile writes it into a boss rush, once after each boss but the last (`packages/pipeline/src/compile/bossrush.ts`); the simulation implements it (`packages/sim/src/logic/index.ts`), so the coverage test holds.
- `tuning.ts`: `UPGRADE_TIER_PCT` and `UPGRADE_TIER_STATS`. Compile reads a percent upgrade's amount of 1 to 5 as a tier (5% to 25%) for the ten stats whose real steps are 5% or more. A model that wrote "1" for more health meant the first tier, and the game gave one hit point of a hundred.

**Meaning for stored games.** Neither is read by the simulation for a game that already exists: the action is in a game only when compile wrote it, and the tier table is read by compile. A stored game plays as before. A stored game that is edited is compiled again, so an upgrade it holds with an amount of 1 to 5 on one of the ten stats becomes 5% to 25%: stronger for the player, never weaker.

**A rollback of this part.** A boss rush made on the 2b build holds `offer_upgrade` in its rules. The Milestone 2 build does not know the action, so that game would not load there. Like the simulation version, this makes a rollback after new games exist a last resort: site first, and the games made since are found by the action in their rules.

Outside `@gen/spec`, verification gained four codes: `human.run_lost` (an error: a one-life run the test player could not finish even with the place eased), `human.run_eased` (information), and two from the regional stream's text checks (`packages/verify/src/codes.ts`).

### Round C's open-world fixes in the same tree

**Shape: nothing in `@gen/spec` changed.** The open-world stream's fixes are in the simulation (a quest's wave no longer counts as cleared while its wave is still running in that region; a steal stage's timer covers the walk to the vehicle and the ride), in compile (faction sides are settled so a mission's own giver is never the enemy) and in verification.

Verification gained one code, `open.source_loop` (an error, `packages/verify/src/open/held.ts`): a story stage asks for an item whose every source is closed at that point of the story, because it is mined or made only with itself, or is handed out only by a later mission. Compile closes such a loop before the bots play (`packages/pipeline/src/compile/open/closure.ts`), and the ladder can hand the item over when the stage begins.

**Meaning for stored games.** The two simulation changes are read by every game, so they went through the replay gate: every stored game plays to the same result, and the western's finale, which stuck on the frozen wave, now finishes. The new error holds for a stored game only when it is checked again (a republish check or an edit); none of the fifteen published games trips it.

### The tool ladder's skipped tier (stream K, issue #196)

**Shape: nothing in `@gen/spec` changed.** Verification gained one code, `open.tool_tier_skipped` (a warning since `c2cc2715`; first written as an error, `packages/verify/src/open/survival.ts`): a crafted tool can be made without anything the tier below it mines, so that tier is skipped and the seal the tool keys is open from the start. It is one of the stored settles (`STORED_SETTLES`, `KNOWN_IN_STORED`): a stored game that has it is verified with it as a warning, and the republish and edit paths mend it in code first (`toolTierFix`, `packages/pipeline/src/compile/open/rungs.ts`).

### Stream E: what was asked against what was made (2026-12-16, issues #200 and #207)

**Shape: additive.** `revision.ts`: `REVISION_NEVER_CUT.notDone` (3), the bound of the "Not done: <part of the request>: <reason>." lines a change list carries first (`packages/pipeline/src/revise/asked.ts`). `REVISION_LIMITS.changeLinesMax` is computed from that table and moves from 26 to 29. It is a bound no stored record holds: the server (`capChanges`) and the web keep a stored list up to it.

**Meaning for stored data.** None. A history entry written before keeps its lines; one written after has at most 29.

**A rollback.** A server or page of before keeps 26 lines of a list. A list longer than that is only possible with more than 25 never-folded lines, and its last lines are ordinary ones or the "And N more changes." line.

## Wave 4 (16 December 2026): simulation version 3, balance windows by difficulty, a job's visual check

**Shape: additive.** Nothing was renamed or removed. A stored game parses, builds and plays as before.

- `spec.ts`: `SIM_VERSION` is now 3. Five named constants beside `SIM_BOSS_BODY`: `SIM_DRIVE_FLOOR` (3), `SIM_BOSS_CALM` (3), `SIM_STEP_VEHICLE` (3), `SIM_ESCAPE_ALIVE` (3: an open-world escape stage is passed only alive and free) and `SIM_DOOR_CLEAR` (3; it was 4 for two hours, see below).
- `tuning.ts`: `VEHICLE.minOverSprint` (1.5) and `VEHICLE.doorClear` (2) hold their real values; the version a game holds decides whether they are read. `FEEL.bossCalm` is gone from `@gen/sim` (it was a switch inside the simulation, not part of the contract). `BALANCE_WINDOW`, by difficulty: the time and health windows the balance pass aims a boss at, and the share of a run a region may take. The standard row is the window every game had before.
- `api.ts`: `Job.visualCheck?: { ran: boolean; skipped?: "late" | "none" | "behind" | "model" }`, so a finished job can say whether its pictures were checked and, when not, why.
- Outside `@gen/spec`: the evals record's metric definition gained an optional `judgedBy` (`packages/evals/src/record.ts`).

**Meaning for stored games.** A stored game has `meta.sim` absent, 1 or 2 and plays by those rules: no floor on vehicle speed, the nearest thing takes the Interact press, and the boss rules it was proved with. A new game is compiled with `meta.sim: 3`. An edit keeps the version its game holds. A stored game moves to version 3 only through the named republish option, which proves it first; its note then says "Every land vehicle you drive is now faster than running, and the vehicle your next step names is the one the Interact key takes", and only when the game has vehicles.

**Doorway parking: held, then released the same day.** Twenty stored study games were replayed at version 2 and at version 3 (`packages/pipeline/scripts/replay.ts --sim N`). No game that passes at 2 fails at 3. One game that fails at both also loses a stealth escort when its given vehicle parks clear of the doorway. A rule that can cost a mission does not ship until the cause is known, so its constant sat one version up. The mechanics stream then traced the loss to the bot (with the rule the story chain reached the escort 22.9 s sooner, when a patrol stood on the bot's straight line), the open-world stream taught the bot to wait a patrol out, and the constant came down to 3 before any game was made at version 3. The checks table of `docs/feedback/WAVE-4.md` holds the replay at versions 2 and 3 that decided it.

**A rollback of this part.** The Milestone 3 build knows versions 1 and 2. A game made at version 3 and played on that build has no speed floor and the old Interact rule: slower vehicles than the bots drove, which can make a timed drive harder than the one proved. As with version 2, a rollback after new games exist is a last resort, and the site goes back first.

**The identity hashes of the default path.** Both compiled-spec hashes were re-recorded for the version number alone: with `meta.sim` removed the compiled specs give the first recorded values, and the prompt and schema hashes did not move.

**The balance window and stored games.** `BALANCE_WINDOW.standard` equals the old constants, so a stored standard game balances as before. A stored relaxed or tough game is balanced against its own row the next time it is checked; the republish check never ships a harder number (`neverHarder`), and four re-targeted versions that failed verification in the difficulty stream's table are being traced before the release (`docs/feedback/streams/g-wave4.md`).

**New verification codes of this wave (outside `@gen/spec`).** `open.district_waves` (an error with a stored repair: a district whose region waves would start in every building; 13 stored games carry it and pass with the repair, which the republish check applies), `open.tool_tier_skipped` (a warning: a tool ladder that skips a tier; mended for new games only), `open.vehicle_given_before_sale` (a warning). A run stuck in a boss fight it keeps losing is `playtest.lost` at that boss and no longer `playtest.softlock`. The mechanics detectors gained three kinds (`set`, `absent`, `dead`); six kinds now repair the text of the game that ships.

**The escape rule and stored games.** A stored game plays escapes as before (a knockout or an arrest still ends the pursuit and passes the stage, the fault of #211). A new game has the rule; a stored game gets it only through the named republish option, and its note then says so, also when the game has a wanted level and no vehicles.

**The regional stream's part of wave 4 (additive).**

- `runs.ts` (new): `RUNS_MAX` (4), `RUNS_DEFAULT` (3), `runSeed`, `runCount`, `runWorldSeed`. `GameSpec.meta.runs` (int 2 to 4, optional): a run-based regional game has that many run worlds, each built from `runSeed(meta.seed, r)` and each played whole by the bots before the game ships. Run 0 is `meta.seed`'s world, so a game without the field, and every stored game, has the one world it always had.
- `spec.ts`: `SIM_DEFEND` (3) and `SIM_ROOM_CLEARED` (3), two more rules of simulation version 3. `tuning.ts`: `DEFEND_TARGET_HP` by region tier (read only from `SIM_DEFEND`; before it every pylon had 40).
- `vocab.ts`: trigger `room_cleared` (`prompt: false`, written by compile only, signalled only from `SIM_ROOM_CLEARED`).
- `verify.ts`: `PlaytestResult.run`. A new note, `verify.runs_skipped`.

**Meaning for stored games.** None plays differently: the defend rules, the room signal and the run worlds are read only for a game compiled at version 3 or carrying `meta.runs`, and no stored game is either. The Milestone 3 build, given such a game, would play run 0's world only, with the old pylons and no choice after a room: a rollback after new games exist is a last resort for this part too.

## Round F: crashes of our own test player (23 December 2026, issue #293)

**Shape: additive.** `verify.ts`: `EngineCrash` and `VerifyReport.crashes?`, present only when a playtest or a verification stage threw. `pipeline.ts`: `BuildRecord.crashes?`. `api.ts`: `JobFailure.kind` may be `"engine"` (the test player or the simulation crashed, so the game was never judged). A site that does not know the kind shows the server's own sentence. No stored game holds any of these.

**Facts to teach (#297, additive).** `spec.ts`: the checklist check `fact_per_region`; the brief's authoring schema does not offer it, code adds it. `tuning.ts`: `FACTS.startSecond`. No stored game holds the check and none plays differently. The player reads a stored game without parsing it, so an older site plays such a game and shows its facts; what parses a spec (edits, the republish check, the telemetry export) refuses it on an older build, because the list of checks is closed.

**Something to make (#321, additive).** `spec.ts`: the checklist check `makes_item`; its `ref` is a verb and a thing ("cook ramen bowl"). The brief's authoring schema does not offer it, code adds it. No stored game holds the check and none plays differently; what parses a spec on an older build refuses a game that holds it, as with `fact_per_region`.

**Something to read (#336, additive).** `spec.ts`: the checklist check `text_per_item`; its `ref` is the thing that is read ("crew log"). The brief's authoring schema does not offer it, code adds it. No stored game holds the check and none plays differently; an older build that parses a spec refuses a game that holds it.

**A used altar in the guide (#346, additive).** `spec.ts`: `SIM_ALTAR_AGAIN` (4), one more rule of simulation version 4. A stored game at an older version keeps the guide it was proved with.

**An altar a stage asks for again (#39, additive).** `spec.ts`: `SIM_ACTIVATE_FRESH` (4). In an open world an `activate` stage on an altar counts from its own start, and a used altar can be used again while a stage asks for it. A game stored at version 3 or lower plays as before.

## Round F: a giver's openings and the ending a choice picks (24 December 2026, issues #138 and #40)

**Shape: nothing in `@gen/spec` changed.** `OPEN_CAPS.starts` in `packages/pipeline/src/compile/compile.ts`, the number of conditional openings compile keeps per conversation, went from 6 to 40 and now holds for regional games too (they had 4). No stored record holds the number, and the spec sets no limit on `Dialogue.starts`, so an older player reads a new game's conversations. A stored game changes only when it is edited: openings compile added itself are no longer cut again on the way.

Verification gained the error `open.ending_overridden`. Stored games may have it (`STORED_SETTLES` in `packages/pipeline/src/stages/repair.ts`): an edit or a republish check removes the `set_ending`, and the creator reads "The choice you make in the story now decides which ending you see." Until then a stored game plays as before; the simulation did not change.

**Switches that stay on, and foes already beaten (additive).** `spec.ts`: `SIM_SWITCH_STAYS` and `SIM_DEFEAT_LEFT` (both 4), two more rules of simulation version 4, regional games only. A stored game at an older version plays as it was proved.

**Paths as wide as the vehicle (additive).** `spec.ts`: `GEN_PATH_WIDTH` (3), a rule of generator version 3 for open worlds with a land vehicle (`packages/spec/README.md`, "Generator versions"). It is the first version an open world can hold; the other rules of version 3 then also apply to the regional places of such a game. Stored games have no `meta.gen` or keep theirs, and build as before.
