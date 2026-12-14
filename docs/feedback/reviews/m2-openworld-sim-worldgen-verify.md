# Review of hand-in 4e1b43db ("open worlds"), part 1 (sim, worldgen, spec, runtime ui, verify)

Base a93d2e8e. Line numbers are in the hand-in's files (`git show 4e1b43db:<path>`). Read only; nothing was run.

## MAJOR

### M1. Islands: a boat (or hover vehicle) sails round every bridge gate
`packages/worldgen/src/open/islands.ts` 89-101 (channel), 263 and 355 (`canSwim` / `wallLockedShores`).

**What is wrong.** The channel is one connected body of `Tile.Water`. It runs between every pair of districts and round the world's edge. The sim's boat kind blocks only on non-water (`sim/src/open/vehicles/kinds.ts:43`, `blocks: (t) => t !== Tile.Water`). The `S.Barrier` surface exists only inside worldgen and never reaches the sim. A boat in the channel can therefore reach the shore of every island, and a boat lets its rider off on any shore (`vehicles/crew.ts`). Locked islands get a wall along their shore only when the player can swim (`if (canSwim) wallLockedShores(g)`), and that wall is never built for boats. A `vehicle` gate (the `"channel"` crossing kind) is a promise that the player gets a boat or hover vehicle. In such a game every key, flag, quest, rep or tool gate on every other island can be skipped by sailing round it.

**Case.** `open_saltmarrow` with `open.layout = "islands"`, as the hand-in's own probe and `verify/src/dynamic/open/islands.test.ts` build it. The fixture has a `harbor_skiff` (kind boat) in `harbor_row`. If the skiff's water joins the channel (or a boat-gated crossing puts one there), any sealed island is reachable from the water.

**To confirm.**
1. Build `buildWorld(saltmarrow islands, 1)`.
2. Flood the Water tiles from the skiff's spawn, or from any channel tile.
3. List the locked districts whose `Tile.Empty` shore borders that water.
4. Check whether `checkWorld`'s "gates tight" check models boats. Its `check/open.ts` mentions boats only for spawn placement.

The pipeline can choose islands (`authoring/open.ts:53`), so generated games can ship with this. The fix is the same shore wall for boats and hover vehicles, or keeping boats off `island` tiles outside a vehicle crossing.

### M2. `open.ending_unreachable` (error) can fire on a sound game: dialogue starts the check cannot judge are skipped
`packages/verify/src/open/endings.ts` 152-160 (`holdsDuring`) and 163-164 (`talkReaches`).

**What is wrong.** To find which start a talk stage opens on, `talkReaches` takes the first start whose conditions `holdsDuring` judges true. `holdsDuring` returns false in three cases:
- a `flag` test with op `is`, even when the flag is set by a stage action or reward of an earlier mission;
- every other test: `act`, `has_item`, `in_region`, `rep`, `hour` and so on;
- `quest` with op `is` or `not`. Compile normalises quest ops to inactive, active or done, so this third case matters only for hand-written specs.

The start the sim actually opens on can therefore be skipped. The check then follows a later start, usually the unconditional greeting, which has no choices. It concludes the choice is never met and fails a good game with an error.

**Case.**
- NPC dialogue starts: `[{ if: [{test:"flag", ref:"saw_ledger", op:"is"}], node:"deal" }, { if: [], node:"hello" }]`.
- `saw_ledger` is set by a `then` action of story mission m3.
- The `deal` node's choices set `ledger_gulls` / `ledger_press`, which the endings read.
- m5 has a talk stage with that NPC.

The sim opens on `deal`. The check reads `hello`, finds no choices and reports `open.ending_unreachable` on every ending that reads those flags. The same happens for a start gated on `act ge 2`, which story games are likely to write.

**To confirm.** Add that start to `marrow_talk` in `open_saltmarrow` and set `saw_ledger` in an m3 `then`, then run `staticCheck`.

Suggested direction: treat flags set by non-choice actions of missions in `done` as holding. Treat a start the check cannot judge as "unknown": skip the check for that talk, or count it as met, rather than falling through to the next start.

### M3. `open.key_early` (error) fires on `items` gates and on objects shut by anything but a later-mission quest gate
`packages/verify/src/open/keys.ts` 472 (`add`) and 481-487.

**What is wrong.**
- **`items` gates.** `items` is "Needs n of item ref (not consumed)" (`spec/src/vocab.ts:463`): a count of an item that is meant to come from several places. Any items gate whose item a story mission also gives, and that also lies in a chest, is sold, or drops from an enemy, is flagged as an early source.
  - Case: a gate needs 5 Sky Feathers, mission m2 rewards 1, and four chests hold the rest. That is an error, and the hint ("Leave the mission as its only source") would make the gate impossible to open.
- **Objects that are not early.** An object counts as early unless its own gate is `quest` on that mission or a later one. All of these are still flagged:
  - a chest gated by a `flag` the mission sets;
  - a chest standing inside a district sealed until that mission;
  - a chest inside the very district that the key opens.
- **Sources the check misses.** Block drops, creature drops and recipes are not looked at. This only causes misses, not false errors.

The only test is a `key` gate with an ungated chest (`open/mutations.test.ts`, "keys: a chest holds the key ..."). There is no test for an `items` gate and none for a sealed or flag-gated holder.

**To confirm.** Copy that mutation case, change the gate to `{ kind: "items", ref: <material>, n: 3 }`, and give the material to a chest and a mission reward.

## MINOR

### m1. A chase fails at once when its waiting target is hurt by anything while the player is far off
`packages/sim/src/open/missions/objectives.ts` 453 and `fails.ts` 82.

**What is wrong.** `s.c.go` is now set by `e.hp < e.maxHp` at any distance. For the chased ref, `target_escapes` is now armed by `s.c.go` alone. Before, arming needed the player within `chaseStart`.

**Case.** A waiting (held) target is scraped by traffic, hit by police fire or hit by an ambient foe while the player is more than `MISSION.chaseEscape` (70) tiles away. It sets off, the fail arms in the same tick, and "X got away" fires before the player ever saw it.

**Unsure.** I could not tell how often a held vehicle takes damage.

**To check.** Spawn the chase, hold the player 80 tiles off, call `damageVehicle(target, 1)` and see whether the stage fails. The fix: require the player within `chaseEscape` (or the player as the damage source) for a damage start.

### m2. The hunt rule can bring a burst of foes well over the district cap
`packages/sim/src/open/core/ambient.ts` 205-219.

**What is wrong.** `missing` is computed once per ambient tick and never refreshed inside the tick's loop. While it is true, every one of the `OPEN.ambientTries` (4) tries picks the hunted kind, whatever the caps. The comment promises "one more of them".

**Case.** A district of difficulty 1 (cap 2) and a stage "Defeat 1 Rock Snapper". Up to 4 snappers can appear in one ambient tick where 2 was the most before. Every spawn still passes `hostileSpawnOk`, so the floors hold, but the difficulty spikes.

**Test gap.** `ambient-hunt.test.ts` checks which kind appears, not how many. Clearing `missing` after the first hunted spawn would match the comment.

### m3. Race routes change in every stored open-world game, with no opt-in
`packages/sim/src/open/missions/race.ts` 45-119.

**What is wrong.** `raceMinRoute` (240 to 560 tiles by reward tier) applies to every race objective. Published games' races become longer, run through other places and may add laps. The bots never verified those games with these routes.
- `roadPath` ignores gates, so a checkpoint spaced along a leg can fall on a road that passes through a third district. If that district is sealed at that point of the story, the checkpoint cannot be reached. This is unlikely, because waypoints are in the start and finish districts, but it is possible.
- **Cost.** `raceRoute` runs a full O(n²) Dijkstra (`roads.ts`) for each leg, for each candidate place, for up to 4 rounds: hundreds of runs in the single tick a race stage begins or is retried. That may be a visible hitch in the browser.

**To check.** Time `beginRace` on the city fixture. Check that the timer still fits the longest tier-5 route on an S-size world.

### m4. `isSkyFloor` / the `:sky` channel is consumed by nothing
`packages/spec/src/slots.ts` (doc comment) and `worldgen/src/open/islands.ts` header.

**What is wrong.** The contract says the sky material "tells ... the simulation that nothing floats or is fished there" and tells a renderer to draw a void. Nothing in `packages/sim` or `packages/runtime` reads `isSkyFloor` or `:sky`, so a sky_islands channel is plain water to the sim:
- a swimmer swims in the sky;
- boats sail it;
- fishing works there.

The 3D and 2D renderers lie outside my part, but neither references the material. Either implement the contract or soften the comment.

### m5. `open-acceptance.ts` reads `islands` as the seed list when no seeds are given
`packages/verify/scripts/open-acceptance.ts` 24-30.

`tsx scripts/open-acceptance.ts open_saltmarrow islands` makes `seedArg = "islands"`, so `seeds = [NaN]`. This is the probe only.

### m6. Untested new behaviour
- `parkAt` on a stage retry (`missions/park.ts`, `stages.ts` 327-334). No test puts the stage start on a doorway and retries.
- The bot changes:
  - the sealed-room foe step (`bot.ts` 859-865);
  - `lawShy` and `insteadOf` (`drive.ts`);
  - the director's switch to another vehicle (`director.ts` 43-48).

  Only the chase and remount behaviours have tests.
- The new path in `finaleSeal` that chooses a gate already written on a way the world does not build (`by: "written"`) has one test. A written key gate that `neededLater` rejects has no test.
- `open.key_early` for shops and drops: the message has an empty path. No test covers it.

## NOTE
- **Islands, gated crossing with an empty span.** `islands.ts` 296-322: if `wet(0)` is false, `s0` starts at -1 without checking `wet(-1)`. If the span comes out empty:
  - `rows` is empty;
  - a `"bridge"` crossing builds its door from `Math.min()` of no cells (Infinity, NaN size);
  - a `"seal"` crossing builds no wall, so the gate leaks.

  This is unlikely, because the crossing edge is a shared border and is always channel, but nothing guards it.
- **Islands, road bites from both sides.** `mendRoadBites` paves up to 3 channel tiles per road edge, but the channel can be 6 wide (`hw` = 3). Two bites from opposite shores could meet and join two islands. `open.islands_joined` would then fail the build, so this costs a rebuild, not a bad ship. The worldgen probe test covers seeds 1 to 5 only.
- **Fair spawns fallback.** `spawns.ts` falls back to the core action (foes within 2.5 tiles of the place, maybe beside the player) when no fair spot is found. This is documented, but it means the floor is not guaranteed.
- **`open.companion_early`** counts only story missions as meetings. A companion met in a side mission (a talk) and later the giver of a story mission is flagged.
- **New error codes and older games.** `city.job_unnamed`, `open.key_early`, `open.faction_shared_member`, `open.companion_early` and `open.ending_unreachable` are errors on shapes that passed before. Stored games still parse, because the spec change is additive. Any re-verification of an older game, such as an edit or repair run, can now fail on them. The pipeline has repairs in `open-repair.ts` (the other reader's part).
- **`npcDead` and bosses.** `npcDead` treats an NPC whose id equals a downed boss's id as dead (`story/calls.ts`). That is intended for the boss who is also an NPC, but it would also silence an unrelated NPC that happens to share an id with a boss.

## Contract (packages/spec)
All the changes are additive and optional:
- `OpenWorld.layout` is optional with no default;
- `slot.terrain` gains a `"sky"` part;
- `isSkyFloor` is a new export;
- `MISSION.raceMinRoute`, `raceWaypoints`, `chaseRams`, `chaseRamSpeed`, `chaseRamGap` and `OPEN_FAIR.missionSpawnReach` are new keys;
- the `discover` description gains the `collectible` ref, with no schema change;
- `QueuedCall.stage/tick` and `TailData.bx/by/bt` are optional sim save fields.

No field was renamed or removed, and a stored game parses as before.

## Determinism
- **worldgen/src/open.** `islands.ts` and `ways.ts` use only integer noise, + - * /, `Math.sqrt`, `Math.floor`, `Math.ceil`, `Math.min` and `Math.max`. All are exact; `ceil` is not in the hygiene allow-list comment but is not banned.
- **`specialDoors` refactor.** It now iterates `specialDoorWays` (spec order of the `top_open` regions). That is the same order as the old `g.districts` loop, which is built from the same filtered list, so land worlds are unchanged.
- **packages/sim.** No `Math.random` and no clock. `fairSpots` uses a fixed flood order. The wrapper no longer draws `g.rand()` the way the core action did. That is still deterministic, but the random sequence of open games that use `spawn_enemy` shifts.

## Fairness floors
- Mission `spawn_enemy` foes now honour the view and minimum-distance floor where a spot exists. Safe zones and respawn grace are skipped for them, as they were before.
- Ambient hunt spawns still pass `hostileSpawnOk`.
- Nothing weakens FAIR or OPEN_FAIR, apart from the fallback noted above, which keeps the old behaviour.

## Guide text
- `discover` of `collectible` has an instruction, a target and a how-to line.
- `clear` with spared bosses keeps its text.
- `npcWhere` for a moved NPC names where they stand now.
- The job place name is no longer said twice.
- The chase how-to line says to keep up in a vehicle. Nothing tells a player who walks up on foot that the target waits for them to be in a vehicle, so the instruction "Wreck the X" stays while nothing happens (minor UX).

## Read and found sound
- verify/src/open/cast.ts (apart from the NOTE above)
- verify/src/open/finale.ts
- verify/src/open/explore.ts
- verify/src/open/missions.ts (`winDisagrees`, checked against sim `logic/index.ts` win-by-main-quests)
- verify/src/open/city.ts
- verify/src/open/stageplace.ts (a warning only)
- verify/src/open/story.ts, index.ts, story.cases.ts, mutations.test.ts
- verify/src/codes.ts, verify/src/index.ts
- verify/src/dynamic/world.ts
- verify/src/dynamic/open/playtest.ts (`judgeWin`, derived side starts appended after the plan on the first seed only)
- verify/src/dynamic/open/sides.ts, chase.ts, drive.ts, director.ts, bot.ts (no cheating found: reads positions, health, velocity and doorways a player sees)
- worldgen/src/check/islands.ts, open/ways.ts, pois.ts, finish.ts, gen.ts, index.ts, lots.ts, seals.ts, preview.ts
- sim/src/logic/quests.ts (`clearSpares`, `sparedFoe`)
- sim/src/open/core/district.ts
- sim/src/guide/plan.ts
- sim/src/open/explore/*
- sim/src/open/city/guide.ts, todo.ts
- sim/src/open/missions/connect.ts, describe.ts, park.ts, ram.ts, register.ts, spawns.ts, stages.ts, system.ts
- sim/src/open/story/calls.ts, data.ts, tail.ts
- spec/src/slots.ts, spec.ts, tuning.ts, vocab.ts
- runtime/src/ui/open/markers.ts, MapScreen.tsx, open.test.ts
- sim/src/combat/look.test.ts (golden re-recorded with a stated reason)

## Not read
- **Test files I only skimmed.** I read their test names and setup, not every assertion: worldgen/src/open/islands.test.ts, verify/src/dynamic/open/islands.test.ts, chase.test.ts, remount.test.ts, sim/src/open/missions/finale.test.ts, missions.test.ts (new cases), moved-npc.test.ts, ambient-hunt.test.ts.
- **The pipeline.** I did not read packages/pipeline (the other reader's part), so whether its repairs for the new codes are sound is unchecked.
