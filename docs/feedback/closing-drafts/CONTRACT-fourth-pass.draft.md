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
| `VEHICLE.minOverSprint` (545) | 1.5 | `packages/sim/src/open/vehicles/top.ts`, `stats.ts` | None: every stored open world with land vehicles | A slow vehicle the player drives tops out at no less than 1.5 times the sprint speed (boats exempt; traffic, AI drivers and mission timers keep tier speed) |
| `VEHICLE.doorClear` (550) | 2 | `packages/sim/src/open/vehicles/api.ts` | None | A vehicle a mission or job gives is parked at least 2 tiles from a doorway where the lanes allow |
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

---

### Notes for the lead (not for the file)

- Read in full: the diff of every code file under `packages/spec/src`, and the existing `docs/feedback/CONTRACT.md`. Tests (`sentences.test.ts`, `visuals.test.ts`, `words.test.ts`) only by their names in the stat; their content was not read.
- Not read: the sim, worldgen and runtime changes outside the readers listed above (for example the rest of `packages/sim/src/guide/plan.ts`, `objects/index.ts`, the worldgen islands code, browser save data). A sim behaviour change that does not go through a `@gen/spec` constant (for example the `discover` `"collectible"` counting fix, the arsenal top-up rule, `defendFalls` returning early when the game is won or lost) is only noted where I came across it, not inventoried.
- Not established: whether the open-world acceptance run and the replay gate were run on 1f67d29f itself (F1, F2); how many stored open worlds use races, chases, `spawn_enemy` near the player or `open.arsenal`; whether any stored open world uses `discover` with ref `"collectible"` (its stage now needs the collectible, not any stash).
- Rollback item 6: the new export keeps its exact position privately and writes `cursor.key` `""`; I did not establish what the old export (5a3f79c2, `packages/telemetry/src/aggregate/export.ts:309-322`) does with the new `state.json`, so a double fold of one day on a rollback of the export workflow is possible, not proven.
- `packages/pipeline/src/elements/identity.test.ts` changed by two lines (recorded hashes re-recorded); I did not check which prompt change caused it (the `discover` description and the hidden `object_destroyed` trigger are candidates).
- The deprecated keys noted in the second pass (`vehicle.damaged`, `vehicle.critical` in `packages/runtime/src/presentation/coverage.ts`) were not rechecked.
