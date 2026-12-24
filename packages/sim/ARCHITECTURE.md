# @gen/sim architecture

The simulation that plays every `GameSpec` against a `BuiltWorld`. It implements
`Sim` from `@gen/spec/sim.ts`: fixed 60 Hz, deterministic, headless, no DOM, no
`Date`, no `Math.random`.

```ts
import { createSim } from "@gen/sim";
import { asciiWorld, run } from "@gen/sim/testing";
```

## Data model

- **`GameData`** (`src/data.ts`) is the whole mutable state in one plain-data
  tree: the `SimState` read model (including `state.entities`), player
  controller state (`pl`), weapon slots, timers, per-area memory, quests, rule
  bookkeeping, RNG state. `save()` is `JSON.stringify(g.d)`; `load()` parses it
  and rebuilds caches. Never store functions or object references to other
  entities in it: refer to entities by id.
- **Entities** (`src/entity.ts`) are plain objects that structurally satisfy
  `EntityView`. `state.entities` is the live list. Every entity is created by
  `makeEntity` with all fields initialised (one hidden class). Extra internal
  fields: `team`, `alive`, `active`, `gone`, physics (`gravity`, `mask`,
  `grounded`, `wall`, `groundRef`, `hits`), combat (`dmg` contact damage,
  `invulnT`, `stunT`, `staggerT`, `spawnT`, `kbResist`, `armor`, status timers),
  `tellTime`, `armedT`, `shotSpeed`, and four bags: `ai` (archetype state),
  `proj`, `zone`, `obj`, `boss`, `beh`.
- **Derived caches** on `Game` (not saved): `grid` (mutable copy of the area's
  tiles), `spatial` (uniform hash, rebuilt each tick), `roomGrid`, `byId`,
  `platforms`, `mods` (upgrade totals), `wstats` (resolved weapon stats), `env`
  (side jump envelope).
- **Random numbers**: `g.rand()` only (mulberry32 over `g.d.rng`).
- **Units**: tiles and seconds. `g.dt` is the scaled tick length (0 during
  hit-stop, below `1/60` in slow motion); timers in seconds use `g.dt`.
- **Positions**: side view `(x, y)` is the bottom centre of the box (feet);
  top view it is the centre of the footprint. `centerY(g, e)` gives the body
  centre in both.

## Per-tick order (`Game.step`)

1. `tick++`, the open-world `modes` hook (open worlds only), then `handleModes` (`src/modes.ts`): title, intro, dialogue,
   level-up, shop, transition (area loads happen here, never mid-world-tick),
   dead/respawn, won/lost. UI commands are consumed here.
2. If mode is `playing`, `worldTick`:
   1. `capturePresses` (input buffers: jump, dash, interact, each weapon slot).
   2. Hit-stop: if `d.hitstop > 0`, decrement and return (`timeScale = 0`).
   3. Slow motion scales `dt`.
   4. `updateRooms` (player room, activation, ambush wake-ups, seal/unseal,
      arena clamp, boss-done timer), `spatial.rebuild`.
   5. Platforms (`updatePlatform`), which carry their riders.
   6. Player controller (`player/controller.ts` -> `side.ts` / `top.ts`).
   7. Weapons (`combat/weapons.ts`), then `interactPass` (Interactable flag and
      the Interact button).
   8. Every other active entity in list order: tells advance, then by kind:
      `updateEnemy` (ai/kernel), `updateBoss` (boss/machine),
      `updateProjectile`, `updateZone`, `updateObject` (objects, pickups);
      then status effects (`tickStatus`).
   9. `contactDamage` (hostile bodies vs the player, and stomp).
   10. `logicTick`: quick item, exits, landmarks, polled rule triggers, waves,
       quest timers and objectives, level-up drafts, win and lose.
   11. Camera target and bounds; compact removed entities.
3. `prevButtons = buttons`; `syncViews` (player view, cooldowns, flags,
   quest views, then `refreshGuide`, see Wayfinding).

Events are pushed with `g.emit` and returned by `drainEvents()`.

## Systems and files

| Area | Files |
|---|---|
| Kernel | `game.ts`, `data.ts`, `entity.ts`, `area.ts`, `rooms.ts`, `spawn.ts`, `stats.ts`, `feel.ts`, `rng.ts`, `world/grid.ts`, `world/collide.ts`, `world/spatial.ts` |
| Player | `player/controller.ts`, `player/side.ts`, `player/top.ts`, `player/common.ts` |
| Combat | `combat/damage.ts` (pipeline, contact, kill), `combat/elements.ts`, `combat/weapons.ts`, `combat/aim.ts`, `combat/projectiles.ts`, `combat/zones.ts` |
| Enemies | `ai/kernel.ts`, `ai/registry.ts`, `ai/helpers.ts`, `ai/archetypes/*.ts` |
| Bosses | `boss/machine.ts`, `boss/registry.ts`, `boss/helpers.ts`, `boss/movement.ts`, `boss/patterns/*.ts` |
| World | `objects/index.ts` (every OBJECT_TYPES id), `logic/gates.ts`, `logic/items.ts` |
| Logic | `logic/index.ts` (rules: triggers, conditions, actions; logicTick), `logic/quests.ts`, `logic/dialogue.ts`, `logic/shop.ts`, `logic/progression.ts`, `logic/waves.ts` (with `logic/roster.ts`: which enemies each wave may field), `logic/defend.ts` (defend stages draw attackers; the timer runs only under attack), `logic/behaviors.ts`, `modes.ts`, `inject.ts` |
| Wayfinding | `guide/index.ts` (refresh, quest instructions, the guide, no-progress hint), `guide/plan.ts` (the planner), `guide/places.ts` (liveness, routes, exits, door flood), `guide/knowledge.ts` (static index), `guide/names.ts`, `guide/words.ts`, `guide/hints.ts` |
| Open world | `open/systems.ts` (seam), `open/impls.ts`, `open/register.ts`, `open/core/*` (S1: streaming, districts, clock, ambient, map, respawn, saves); other systems in `open/<system>/` |
| Testing | `testing.ts` (`@gen/sim/testing`): `asciiWorld`, `asciiArea`, `run`, `until`, `tap`, `input`, `stateHash` |
| Parity | `parity/*.test.ts`: the reference behaviours of shipped games (docs/feedback/research/mechanics-reference.md) as assertions, one file per mechanic family, each with its thresholds in an exported table at the top |

Every vocabulary id is implemented through a table keyed by id, which the
coverage test (`coverage.test.ts`) checks against `vocab.ts`:
`ABILITY_IMPLS`-equivalents live in the controllers (see the coverage test),
`WEAPON_IMPLS`, `AIM_IMPLS`, `ELEMENT_IMPLS`, `OBJECT_IMPLS`,
`OBJECTIVE_IMPLS`, `TRIGGER_IMPLS`, `COND_IMPLS`, `ACTION_IMPLS`, `GATE_IMPLS`,
`ITEM_KIND_IMPLS`, `UPGRADE_STAT_IMPLS`, `ARCHETYPES`, `BOSS_PATTERN_IMPLS`,
`BOSS_MOVES`.

## Open-world seam

Open-world systems (docs/OPENWORLD.md) never edit the kernel. `src/open/systems.ts`
defines `OpenSystem` hooks that `game.ts` and `area.ts` call only when
`spec.open` is set: `load` (after an area loads, also after `load()`),
`prePlayer` (return true to skip the on-foot controller and interact pass, for
driving), `entity` (kinds the core does not update: `vehicle`, `ped`), `world`
(after contact damage, before `logicTick`), `sync` (fill `state.open`), `ui`
(consume UI commands) and `inject`. Each system keeps plain data under
`g.d.ow[<id>]` (`owData`), registers itself from its own `register.ts`
(imported by `src/open/register.ts`), adds ids to the core `*_IMPLS` tables
with `Object.assign`, and fills its table in `src/open/impls.ts` for the new
vocabulary tables, which `coverage.test.ts` already checks. An area with an
`open` block spawns nothing on load: the core system streams its spawns by
distance. A `modes` hook runs every step before the core mode handler, whatever
the mode, for the open-world modes the core does not run (`sleep`, `menu`,
`offer`, `failed`) and for reacting to a mode first (a death before the respawn).

## Open-world core (S1, `src/open/core/`)

The core is the system with id `"core"` and order 0, so in every hook it runs
before the others: they see this tick's clock, district and streamed world, and
can add to `state.open` after the core has reset it. Its saved data is
`g.d.ow.core` (`CoreData` in `data.ts`, versioned by `CORE_VERSION` with
`migrateCore`; a save from a newer core is refused). Everything else it keeps is
a cache rebuilt by its `load` hook. Other systems import from
`src/open/core/index.ts` only.

Per tick (`world` hook, playing only): respawn bookkeeping, the clock, the
district under the player, a streaming pass every `OPEN.streamEvery` ticks
(spawns in and out, exploration, discovery), the ambient enemy spawner every
`OPEN.ambientEvery` ticks, the periodic save point. `modes`: death handling in
mode `dead`, the sleep in mode `sleep`. `ui`: `menu` (mode `menu`, the world
frozen; `close` or `menu: ""` leaves it) and `waypoint`. `sync`: `state.open`
region, clock, menu, waypoint, explored, money (from the currency item; S3 may
overwrite) and the core's markers. `inject`: `hour`, `explore`, and a streaming
pass after `pos` or `area`.

How another system plugs in:

| Need | Use |
|---|---|
| Register | `registerOpenSystem({ id, order, ...hooks })` from the system's own `register.ts`, imported by one line in `src/open/register.ts`. Orders: core 0, vehicles 10, crime 20, survival 30, missions 40, ambient 50. |
| Saved data | `owData(g, "<id>", init)` (`systems.ts`): plain JSON under `g.d.ow[<id>]`. Caches go in a `WeakMap<Game, ...>` rebuilt in your `load` hook (it runs after every area load and after `Sim.load()` with `fromSave` true). Anything that changes behaviour (timers, counters) must be in saved data, or a loaded game diverges. |
| World spawns of a new kind | `registerSpawnKind("vehicle", (g, sp) => Entity \| null)`: the core streams them like any spawn (in within `OPEN.activeRadius`, out beyond `OPEN.despawnRadius`, never twice, never after `gone`). |
| Keep an entity live | `pin(e, owner)` / `unpin(e)` / `isPinned(e)` (stored in `e.ai.owPin`, so saved). `ensureLive(g, uid, owner)` brings a world spawn in now at any distance and pins it; `liveSpawn(g, uid)` finds it. |
| Your own entities | Traffic, pursuers, mission spawns: yours to create and remove; the core never removes them (it removes only streamed spawns and its ambient enemies). Keep under the cap with `room(g)` (slots left below `SPAWN_CAP` = `OPEN.maxEntities - OPEN.streamReserve`). At the cap, nearer world spawns replace the furthest streamed or ambient-core entities. |
| Fair spawn points | `ringPoint(g, min, max)` (seeded), `walkable(g, x, y, flying)`, then `hostileSpawnOk(g, x, y)` for anything hostile (distance, within `hostileClear(g)` (the view radius plus `OPEN_FAIR.hostileEdge`, past every camera's view), on screen (`onScreen`: within `OPEN_FAIR.view`, a radius of 28 tiles on foot and 66 while driving, what the 3D orbit camera shows), safe circles and districts, `OPEN_FAIR.safeRadius` of safehouses, homes, clinics and beds, respawn grace, light after dark, registered vetoes) or `spawnOk` for harmless things (off screen). `registerSpawnVeto(fn)` adds a rule (S4: placed lights and beds). Every spawn ring, despawn distance and streaming radius goes through `reach(g, r)`, which adds `view.drive - view.foot` while the player drives, so a ring that is off screen on foot stays off screen at speed (`core/view.test.ts`). |
| District | `currentRegion(g)` (district under the player, or the area's region elsewhere), `difficultyAt(g, x, y)`, `scaleToDistrict(g, e)` for enemies you spawn (stats by the district's difficulty). `reach`, `clear` and `in_region` already read districts; `enter_region` fires on every district change. |
| Clock | `core(g).hour`, `.day`, `.phase`; `advanceClock(g, hours)` (fires hour and phase signals), `setHour`, `sleepBlocker`, `startSleep`, `dayLength`. |
| Respawn | `core(g).respawns` (count) and `core(g).respawnAt` (play time): compare with your own last-seen count in your `world` hook to react (S3: clear wanted; S5: fail a timed or escort stage). `respawnGrace(g)` is the seconds of grace left. |
| Save points | `emitSave(g)` (S5 on mission completion); the label comes from `saveLabel(g)`. |
| Markers | Push `MapMarker`s into `g.state.open!.markers` from your `sync` hook (the core clears and refills the list each sync before yours runs). |
| Map | `exploreAround(g, x, y, r)`, `isExplored(g, chunk)`, `markPoint(g, id)`. |
| POI services | `POI_KIND_IMPLS` entries are `PoiKindImpl` (`respawn`, `safe`, `reveal`, `services`); `poiKind(kind)` merges a system's entry over the core's, so S3 can replace `armory` and `garage` with its own fields. |

Object types `safehouse` and `bed` (`objects.ts`) heal, set the respawn point
and save, and in the evening or at night (`CLOCK.sleepFrom` to
`CLOCK.sleepUntil`) with no enemy within `CLOCK.sleepClear` put the player to
sleep until `CLOCK.wake`. Death (`respawn.ts`): the nearest of the home,
discovered safehouses and clinics, and used beds becomes the checkpoint;
`ECONOMY.deathCost` percent of the currency is taken.

Tests use `openTestWorld(spec, seed, opts)` (`src/open/core/testworld.ts`), a
hand-built world with the shape the sim needs, until the real generator (W1)
lands. `src/open/core/perf-open.ts` measures the tick cost in plain Node.

## Vehicles and ambient life (S2, `src/open/vehicles/`)

The system with id `"vehicles"` and order 10. Saved data is `g.d.ow.vehicles`
(`VehData` in `data.ts`: who the player drives, the enter or exit lock, the
dynamic vehicle records, pass timers). Everything a vehicle, a car in traffic or a
pedestrian knows is on its entity (`e.ai`, saved with the entity list); the road
net and vehicle stats are caches. Other systems import from
`src/open/vehicles/index.ts` only.

**Entities.** `kind: "vehicle"`, `ref` the spec vehicle id, `dir` the heading
(radians, x right, y down), `vx, vy` world velocity, `w = h` a square collider
(`VehStats.size`, between the drawn width and length; the drawn size is
`VEHICLE.kind[kind].w x h`). `e.ai`: `vk` kind, `drv` ("" / "player" / "ai"),
`crew` ("ped:<id>" and "enemy:<id>" entries; not live until they get out), `c` AI
orders, `amb` ("traffic" for ambient), `dv` dynamic record id, `spd` signed forward
speed, `slip` sideways speed, `wreckT` burn seconds left (-1 none). Flags:
`Driving` (someone at the wheel; on the player: in a vehicle), `Owned`, `Siren`,
`Wrecking`, `Hostile` (an enemy crew). Pedestrians are `kind: "ped"` (ref = spec
ped id, `e.ai.amb = "ped"`).

**Driving model** (`drive.ts`, shared by the player, AI drivers and bots). Input is
a world direction, a magnitude and a handbrake (`DriveInput`). In a vehicle the
sim reads `InputFrame.moveX/moveY` as "where I want to go" (the input layer has
already rotated them by the camera yaw), so keyboard, stick and touch all drive with
no separate throttle; Dash is the handbrake (a gallop on mounts), Jump the horn
(toggles the siren on vehicles with one), Interact gets out. `steer(g, v, input)`
turns the heading toward the direction at `turnRateAt(stats, speedShare)` (a pivot
share at a standstill, peaking at `VEHICLE.turnPeakShare` of top speed, then falling
to `turnAtTop` of the peak at top speed, so a car is nimble in town and calm at
speed; the handbrake skips that fall-off and turns `handbrakeYaw` times faster),
accelerates toward `top * magnitude` with front-loaded thrust (`thrustAt`: strong off
the line, tapering near the top, `thrustPeak`/`thrustExp`/`thrustFloor`), slows by
itself for stick angles past 20 degrees (up to `VEHICLE.cornerSlow`), brakes and then
reverses (`VEHICLE.reverse` of top) when the stick is more than `VEHICLE.reverseAngle`
behind, and removes `grip` (handling tier times the kind's `slide`) of the sideways
velocity per second, a quarter of it with the handbrake or while spinning. With the
stick let go the player's vehicle rolls (`DriveInput.roll`: drag `rollDrag` of the
kind's `coast`, strong at speed and `rollFloor` of it near a stop, about 4.5 s from a
car's top speed); easing off with the stick still pushed, AI drivers and driverless
vehicles keep the full `coast`, so traffic and route timing are unchanged.
`integrate(g, v)` sweeps the collider against the tiles the kind may not enter
(`kinds.ts`: wheels stop at water, Low tiles, pits and hazards; mounts hop Low; boats
need water; hover crosses water) and returns the wall impact speed (the speed into the
wall). A contact on one axis under `VEHICLE.glanceAngle` between the velocity and the
wall is a glance: the speed into the wall is removed, the speed along it loses only
`glanceFriction` times that, and the heading swings `glanceAlign` of the way along the
wall each tick of contact (when it points within 60 degrees of the wall's line), so a
car scraping a wall slides along it instead of grinding nose-in. Steeper hits and
corners stop the car with a 0.2 bounce as before. A spin (`v.ai.spin`, rad/s, saved)
from an off-centre vehicle hit turns the heading each tick and decays by `spinDamp`
per second; AI drivers steer out of it with their normal steering.

Per kind (sedan-like tiers 3/3/3 unless noted; numbers from `VEHICLE`):

| Kind | Feel |
|---|---|
| car | steady: 2.2 s to top, grip 6/s, mild understeer at speed |
| fast_car | 1.25x speed, 1.8 s to top, grip x0.7: it slides, the handbrake drifts |
| heavy | 0.75x speed, 3.4 s to top, turn x0.75, mass 2.6: ploughs, shoves cars aside |
| bike | 1.1x speed, 1.6 s, turn x1.15, grip x1.35, light: nimble; a crash over `throwSpeed` throws the rider |
| mount | 0.7x speed, 1.2 s, turns on the spot, stops fast, Dash gallops x1.3, hops Low, never hurts anyone |
| cart | 0.5x speed, slow and steady |
| boat | water only, glides (coast x0.35), slides (grip x0.45) |
| hover | land and water, light and slidey |

**Getting in and out** (`player.ts`). Interact within `VEHICLE.enterRange` of a
vehicle's collider edge, moving slower than `enterMaxSpeed`, when no NPC or object
at least as near is offered: a `VEHICLE.enterTime` lock, then driving. The prompt
marks only what the press goes to (`prompt` in `system.ts`): with a car and a person
both in reach, `Flag.Interactable` is on the nearer one alone, so the prompt never
promises a talk and opens a car door. Vehicles the player does not own need the
`hotwire` ability; a crew is thrown out (`unloadCrew`) and listeners hear `theft`,
once per vehicle (`ai.taken`: getting back into a car already taken is no new
theft). A pursuit car the player takes leaves the chase (`owPur` cleared, no
siren or `Pursuing` flag).
Getting out picks the left door, the right, behind, ahead, then the nearest
standable tile (`exitSpot`), so nobody is trapped; a boat far from shore refuses
unless it burns (then the rider lands on the nearest shore). Death, an area change,
an explosion or a position injection gets the player out at once.
Doors are for walkers: `checkExits` (logic/index.ts) does not take an exit while the
player has the `Driving` flag, of any vehicle kind; it says to get out (or off) and
holds the exit guard until the player leaves the doorway, so a rider who stops on a
doorstep and gets off goes in only by stepping off and back on. The guide's
`step:enter` line tells a rider to get off first.

**Words** (`guide/ride.ts`, over `VEHICLE_WORDS` in `@gen/spec`): every line the sim
writes about vehicles (mission instructions and fails, how lines, side jobs, the
driving lesson, vehicle hints and toasts) takes its verbs from the vehicle it is about,
or, when it names none, from the one the player is in, else from what the game has: a
car is driven and got into, a mount or bike ridden and got on, a boat sailed
(`gameVehicleWords` says how a game with mixed kinds is read). The pipeline's stage
template and the HUD prompt use the same table.

**Contacts** (`collide.ts`, in the `world` hook after everyone moved). Vehicle pairs
separate and exchange momentum by mass; each takes `crashDamage` per tile/s of
closing speed over `crashSpeed`, scaled by the other's mass. The impulse also spins
each vehicle by its lever about the centre: the contact point (between the faces,
mid-overlap across them) measured along the vehicle's drawn length and width, over
the moment of inertia of its drawn box, times `VEHICLE.spinGain` (capped at
`spinMax`): a side tap on a car's rear quarter turns it round, a centred hit turns no
one, a van turns far less than a car. The player's vehicle takes damage and spin only
from the part of the closing speed its own motion brought, unless the other vehicle
is the player's or inside an armed ram window: ramming a parked car hurts the
player's car, traffic driving into a still player does nothing to them. Walkers are shoved out
(a wedged walker stops the vehicle instead); above `ramSpeed` they take `ramDamage`
per tile/s. Fairness in code: an AI vehicle hurts the player (on foot or the
vehicle they drive) only inside the `e.armedT` window that a completed ram telegraph
opens; mounts never hurt; NPCs are only shoved. Player shots hit vehicles (not their
own) and pedestrians. Damage stages (`@gen/spec` `destruction.ts`, `damageStage`)
are derived from hit points and flags: intact, dented, smoking (`damageTop` lowers
the top speed), burning, wreck; `syncStage` fires one `destruct` event per change
(`e.ai.stg` is the stage last announced and exists only once a vehicle was damaged,
so an untouched world's state is unchanged; `e.ai.cause` is what did the last
damage). At 0 hp a vehicle burns for `wreckDelay` with a circle telegraph of the
blast, its crew bails out, then it explodes: `explodeDamagePct` of the player's
health and `explodeDamage` to others, scaled by `blastShare` (full in the core,
`explodeEdge` at the rim), a push outward on vehicles near it, and the shorter
`chainDelay` fuse on a vehicle the blast finishes off. The entity then stays as a
burnt wreck (`husk`: `Flag.Wrecked`, `wreckT` 0, `huskT` counting up, `alive`, no
crew, orders or owner): `wrecking(v)` is still true for it, so everything that
refuses a burning vehicle (getting in, damage, AI driving, mission targets)
refuses a wreck; contacts treat it as a lighter body (`bodyMass`). It left the
books at the blast (a world spawn's uid joins `gone`, a dynamic record is dropped)
and `tickHusk` removes the entity after `wreckLinger` once out of the player's
view, with a `destruct` event of stage `gone`.

**AI drivers** (`ai.ts`; orders in `e.ai.c`). `park(v)`, `joinTraffic(g, v)`,
`pursue(v, targetId, ram)`, `driveTo(g, v, x, y, share)` (then `arrived(v)`),
`flee(v, fromId)`. Pursuit drives straight at the target when it is within 20 tiles
and in sight, otherwise along a road route re-planned every second, and holds
`pursueGap` behind. With `ram`, a hostile pursuer lined up within `ramRange` starts
a "line" telegraph of at least `OPEN_FAIR.ramTell` (and honks) during which it does
not speed up, then has `ramWindow` seconds to hit, then `ramCooldown`. Stuck drivers
reverse after `stuckReverse` seconds and are reset to the nearest road node after
`stuckReset` (off screen; twice that on screen). On a route, only a new nearest
approach to the next point counts as headway: a car that reverses off a kerb and
drives back into it moves all the time and is still stuck. Route drivers (a tail
target, a fleeing car) count a sharp corner's point reached only near it and brake
for it rather than running wide; off their leg by more than a lane they aim a
little ahead of the nearest point of the leg; and they keep a tile's gap behind
the player's car or the player on foot in their way and, after
`AMBIENT.passAfter` with the player standing still, pull out level and pass on
the side with room (`giveway.test.ts`, `corner.test.ts`). Pursuers still ram
after their telegraph. `kerbSpot` parks a given vehicle on the nearest lane long
enough to park on, facing along it (a pier's spur is passed over for the street
it leaves from), else facing the nearest lane.

**Traffic and pedestrians** (`ambient.ts`, `peds.ts`). Every `AMBIENT.every` ticks,
ambient entities beyond `AMBIENT.despawn` and off screen go; then up to
`AMBIENT.tries` cars and pedestrians are added in the ring `ringMin..ringMax`, off
screen (`spawnOk`), within `room(g)`, up to `AMBIENT.cars[tier]` and
`AMBIENT.peds[tier]` of the district the player is in (the spawn point's district
must have some too). Cars follow the right-hand lane (`laneOffset`) at
`VEHICLE.trafficSpeed`, choose turns by `g.rand()`, slow for corners, stop for
anything in a ray `AMBIENT.ray` ahead, honk after `honkAfter` seconds, and overtake a
still non-walker (a parked car) after `passAfter` when the other lane is clear.
Blocked for `giveUp` seconds (a gridlock, a car parked across a busy lane), an ambient
car out of sight is marked `gaveUp` and replaced at the next pass (it no longer counts
toward the cap); a car in sight turns round in forward and reverse moves (`turnMax`
at most, then the stuck watch resets it). Turns never pick a dead end while there is
another way, and a car at the end of one turns round at once.
Pedestrians walk sidewalks (`sidewalkOffset`), run from shots, hits, deaths,
explosions and crashes within `fleeRadius`, and sidestep a vehicle that would reach
them within `dodgeWarn` seconds.

**Dynamic vehicles** (`dyn.ts`). Vehicles that must persist out of sight: a world
spawn the player drives (its uid joins `gone`), traffic the player takes, owned,
given and mission vehicles. Records stream like spawns (live within
`OPEN.activeRadius`, stored beyond `OPEN.despawnRadius`, always live when pinned)
and keep position, damage, flags and orders.

How other systems use it:

| Need | Use |
|---|---|
| A vehicle with a driver (S3 pursuers, S5 chases) | `roadSpawnPoint(g, min, max, ["street", "avenue"], size)` for an off-screen lane point, then `spawnVehicle(g, ref, x, y, { dir, crew: ["enemy:<id>"], keep?, pin? })`; an enemy crew makes it hostile. `spawnAt(g, ref, landmark, n, enemyId)` is the `spawn_vehicle` action (kept, pinned, pursuing with rams). |
| Orders | `pursue(v, g.player.id, ram)`, `driveTo(g, v, x, y)` / `arrived(v)`, `flee(v, id)`, `joinTraffic`, `park`; `setFlag(v, Flag.Siren / Flag.Pursuing, on)` is S3's to set. |
| Crew out | `unloadCrew(g, v)` (enemies spawn district-scaled beside it; returns them). |
| Who drives what | `playerVehicle(g)`, `isDriving(g)`, `inVehicle(g, idOrKind)`, `ownsVehicle(g, idOrKind)`, `v.ai.drv`, `v.ai.crew`. |
| Give or take | `giveVehicle(g, ref, landmarkOrPoint?, key)` (owned, parked at a kerb; same key replaces), `enterVehicle(g, v, instant)`, `exitVehicle(g, force)`, `removeVehicle(g, v)`, `pinDyn(g, v.ai.dv, owner)`; `vdata(g).lastSpawned` lists the entity ids the last give or spawn action made. |
| Damage | `damageVehicle(g, v, amount, sourceId, cause?)`, `wrecked(v)`, `damageTop(v)`, `wreck(g, v, sourceId)`; `hurtPed(g, ped, amount, sourceId, dirX, dirY)`. |
| Witnesses | `pedsNear(g, x, y, r)`; `panicAround(g, x, y)`. |
| Reacting | `addVehicleListener({ theft, ran, damaged, wrecked, pedKilled, driver })`: S3 turns thefts, run-over pedestrians and wrecked law cars into crimes. |
| Bots | `forwardSpeed(v)` / `playerSpeed(g)`, `v.dir`, `statsOf(g, v)` (top, acc, turn, grip, size), `turnRateAt`, `obstacleAhead(g, v, len)`; road graph: `roadNet(g)`, `nearestEdge`, `nearestNode`, `nodePath`, `routePoints`, `lanePoint`. The driving model is deterministic and identical for bots and players. |

Activity: entities beyond `FEEL.activeRange` are normally frozen and left out of the
spatial hash. The seam hook `active(g, e)` (`open/systems.ts`, called from
`updateRooms`) keeps vehicles and pedestrians active out to `AMBIENT.despawn`, and
pinned, burning, player-driven and ordered AI vehicles (pursuers, routes, flight) at
any distance. A world spawn whose collider touches what its kind cannot sit on (a
boat moored by a pier) is moved to the nearest free spot within 4 tiles.

Tests use `vehicleWorld` / `vehicleGame` (`testkit.ts`): the core's test world
plus a lake with water lanes, a hedge of Low tiles, optional parked spawns, and
ambient life off unless asked for.

## Crime, factions, arsenal, money (S3, `src/open/crime/`)

The system with id `"crime"` and order 20. Saved data `g.d.ow.crime` (`CrimeData`,
`CRIME_VERSION`, `migrateCrime`): heat, stars, the search centre, the escape timer,
witnesses, reputation, the wheel, magazines and reloads, the money tracker. Per-entity
state is in the entity's `ai` bag (`owFac`, `owPur`, `owPat`, `owNeu`, `owProv`, `owHit`,
`owHx`/`owHy`). Other systems import from `src/open/crime/index.ts` only.

It needs no hooks in the combat code: it reads each step's events once (`hit` events whose
source is on the player's team, `object` breaks, `money`), in its `world` hook (while killed
entities are still indexed) and in `sync` for events emitted later in the step.

| File | What |
|---|---|
| `wanted.ts` | Heat per crime (`WANTED.heat[kind] * heatMul[heat]`) when a law member sees it within `WANTED.sight` with line of sight, or after `WANTED.reportDelay` when a `ped` within `witnessRadius` saw it and still sees the player (thefts: alive is enough); `reportKnownCrime` (heat at once, a minimum of stars) for a vehicle tagged `ai.owAlarm`, which missions set on a stage's steal target when the mission text names the law (`missions/alarm.ts`); one star per 1.0 heat up to `open.wanted.max`, at most one star per crime and per `WANTED.riseGap` (the rest waits for the law to keep seeing the player); heat below a star cools by `WANTED.cool`. While any law member sees the player the search centre follows them and the escape resets; unseen and outside `searchRadius[stars]` it counts to `escape[stars]` and drops a star. In an interior the escape counts as outside. No heat during `WANTED.respawnGrace`; a respawn (`core(g).respawns` moved) clears everything. |
| `pursuit.ts` | The law faction's rank for the level (highest `stars` at or below it): foot units up to `WANTED.foot[stars]`, one per `WANTED.spawnEvery`, `spawnMin..spawnMax` away and beyond `OPEN_FAIR.view + hostileEdge` (`pursuitRing`: the far corner of every camera), off screen, outside safe zones, not in the grace. Unlike other hostiles they ignore light after dark: pursuit answers the player's crime, and street lights cover 68 to 85% of a generated city's road tiles, so the light rule would leave a night chase nowhere to start. Pursuers are ordinary enemies of the rank's archetype tagged `owPur` with `Flag.Pursuing`, so tells and projectile caps apply. Pursuers stay active beyond the room range through the crime system's `active` hook, so they close in from the spawn ring. At zero stars `WANTED.patrols` law members walk a beat (neutral witnesses); when the level clears pursuers go back to a beat and leave once off screen. Spawns never land ahead of a running player. Pursuit cars are kept on the same cadence through `registerPursuitCars` (see `vehicles.ts`), one per `WANTED.carEvery`; foot pursuers and cars get map markers. While an arrest is possible (`registerArrestFirst`, from the city system) law pursuers who see the player walk up instead of attacking (the kernel gate in `factions.ts`). |
| `vehicles.ts` | With S2's vehicle system: thefts it reports (`addVehicleListener`) are `theft` crimes (a carjacking also assault); pursuit cars from `WANTED.cars[stars]`: the rank's `vehicle` with a crew of two of its enemy, siren on, spawned with `roadSpawnPoint` off screen and never ahead of the player, driving S2's `pursue` AI with rams (telegraphed there); a crew stopped within 9 tiles gets out and pursues on foot (crews thrown out of wrecks are adopted too); crewed pursuit cars see like law members; at zero stars the cars switch sirens off, join traffic and leave out of sight. Hostile shots at a driving player hit the vehicle (`shotAtDriver` in `vehicles/collide.ts`, through `registerDriverShield` in `combat/projectiles.ts`); the shooter's telegraphs and speed cap are unchanged. While driving, the primary button fires the vehicle's mounted weapon, or the current gun as a drive-by (melee does nothing). Pedestrians the player hurts are assault (from a vehicle: `vehicle`), killed ones murder; damaging a law vehicle is `law`. |
| `factions.ts` | Reputation -100..100 from `FACTION.start[attitude]`; `FACTION_KIND_IMPLS` decides hostility (law: while wanted; gang, guild: reputation below `FACTION.hostileBelow`; raiders: always; crew: never). `classify` sets team and `Flag.Hostile`/`Flag.Neutral` each tick for members (non-members are untouched); foes a defeat stage spawned (`owFoe`) and members posted in a special region whose faction is not friendly (`stronghold`: an area that is neither the open world nor a building of a district) are hostile whatever the kind says. A hit by the player provokes the member and its faction within `FACTION.alertRadius` (the law forgives when the level clears), costs `FACTION.assault` once per member and `FACTION.kill` on a kill. The kernel gate `enemyGate`: neutral members wander near their post; a pursuer that cannot see the player walks to the search centre. Rival gang fights are not implemented (cut list item 2). |
| `arsenal.ts` | With `open.arsenal`: the wheel (starts with the primary; weapon items join it, `ARSENAL.maxWeapons`), Next, Prev and `select_weapon`; magazines `ARSENAL.mag[mag]`; the ammo item in the inventory counts every round held (the magazine is a share of it, a shot takes one unit), reloads `ARSENAL.reload[speed]` (the Reload button or automatic when dry; switching cancels), first magazine free, ammo pickups and purchases `ARSENAL.pickup[n]` rounds each (start items and injections count rounds). Guns that load the same item share its rounds: each magazine is its own share, and the reserve is what no magazine holds. A dry gun hands the primary button to the first melee on the wheel (else a melee secondary). `ARSENAL_AMMO` is the `AmmoHook` the weapon code asks before each shot. |
| `economy.ts` | `giveMoney`, `takeMoney`, `rewardMoney(tier)` (`ECONOMY.reward`), unannounced changes (shops, currency pickups) announced as `money` once per step; members felled in a district with a `turf` drop `ECONOMY.drop[toughness]`; the `garage` object and POI service: `ECONOMY.price[ECONOMY.garage]` clears the wanted level and (through `registerGarageVehicles`, for S2) repairs the vehicle. |
| `logic.ts` | Triggers `wanted_changed` (exact n, 0 = cleared), `crime` (ref = kind), `rep_reached` (polled: reputation moved from its start to n or past it); conditions `wanted`, `rep`; actions `add_wanted` (clamped to max), `clear_wanted`, `add_rep` (tiers), `give_money` (tiers); gate `rep`. |

Two seams in core files, owned by S3: `setEnemyGate` in `ai/kernel.ts` (one gate, after
stun handling, asked only when `spec.open` is set) and `setAmmoHook` in
`combat/weapons.ts` (asked only for weapons with `ammo`; without the arsenal it allows
every shot, so weapons never run dry). While `state.open.build` is set (S4's build mode)
no weapon fires and the arsenal ignores Next, Prev and Reload. `combat/weapons.ts` also implements
melee held repeats at its own pace in open worlds (regional melee stays tap-only), `ranged_auto` (hold to fire at `ARSENAL.autoRate[speed]`, each shot jittered within the
weapon's spread) and `ranged_spray` (a cone of `reach + 1.5` tiles, the weapon's spread or
44 degrees, one pulse per auto period, half damage per pulse, stopped by walls).

Helpers for other packages (`src/open/crime/index.ts`):

| Who | Use |
|---|---|
| S5 missions | `addWanted(g, n)` for scripted chases, `stars(g)` and `wantedView(g)` for the `escape` objective (done when `stars(g) < n`; the HUD's search circle is `state.open.wanted.search`) and the `wanted` fail condition; `lawSeesPlayer(g)`, `lawMembers(g)` and `sees(g, e, x, y)` for `escape` with a faction ref and `spotted`; `rewardMoney(g, tier)` for mission pay; `addRep(g, faction, tiers)` for mission `rep`. |
| S2 vehicles | Wired in `vehicles.ts`: thefts through the vehicle listener, hits on pedestrians and law cars through `hit` events, pursuit cars, and the garage drive-in (a car driven within 3 tiles of a garage object is repaired and the wanted level cleared, once per visit, through `registerGarageVehicles`; a car tagged `ai.owDelivered` by a passing mission within the last 10 seconds rolls in as the hand-over, uncharged). |
| Bots | `state.open.wanted` (level, searching, search circle, escape fill), `state.open.arsenal`, `crime(g)` for tests. |
| Injection | `wanted` sets the level with the search centre at the player; `rep` sets reputation; `items` set rounds directly. |

## City depth (C1, `src/open/city/`)

Side jobs, property, selling, armour and arrests (docs/OPENWORLD.md, "Side jobs, property and the law's arrests"). The OpenSystem `city` (order 25) keeps everything in `g.d.ow.city` (`data.ts`, versioned): the running job and its step, job totals (the `job` objective counts from them), owned property and banked income, worn armour, arrest bookkeeping, and the events read since the last world tick (`events.ts`: read at every view sync too, because the world tick does not run during hit-stop and a consumer may drain events after any step). Each job kind is a module in `kinds.ts` (`JOB_KIND_IMPLS`) with `begin`, `tick`, `say` and `offer`; `jobs.ts` runs starting, the vehicle, paying, ending and the step's target; `places.ts` chooses fares, doors and target spots with `g.rand()` in reachable districts and out of sight (`spawnOk`, `hostileSpawnOk`). `combat/damage.ts` has one seam for it, `setPlayerHurtHook`: worn armour soaks the damage, then a lethal hit at one or two stars becomes an arrest (`busted.ts`), carried out next step through the core's `respawn`. Everything but `shop_sell` is off unless the game has jobs, properties or armour items (`usesCity`). The guide's `job` and `buy` describers are in `guide.ts`; `sell.ts` is pure over the spec so the runtime's Sell tab uses it too.

## Missions (S5, `src/open/missions/`)

The system with id `"missions"` (order 40). Saved data is `g.d.ow.missions`
(`MissionData` in `data.ts`, versioned): the active mission (at most one), the
offer on the card, the failed stage, a stage record per active quest (where it
began, the vehicle the player was in, seconds played, timer length, counters,
race checkpoints, the escort's start), passes per mission, the giver whose
dialogue must end first, declined givers and the places the player stands at.

- **Seam hooks** (`open/systems.ts`): `stage(g, q)` runs inside `beginStage`
  (logic/quests.ts) after a stage's counters reset and before its first progress
  check; `signal(g, type, ref, n)` runs from `questSignal` for every signal.
  Missions use them to run a stage's `begin` actions before anything describes
  it, and to count `crafted`, `block_placed` and `vehicle_wrecked`, see the
  `interact` with a giver and the `dialogue_ended` of their talk.
- **Offers** (`offers.ts`): available = inactive (or done and `repeat`),
  `requires` all open, no mission active. Givers show a `MapMarker` (icon = the
  mission kind, label "Rook: Wheels of Your Own"); interacting (after their
  dialogue) or walking onto an `at` landmark opens mode `offer` with
  `state.open.offer` (the first instruction is composed by the guide). UI
  `accept`, `decline` (or `close`). A declined giver behaves as usual (shop,
  dialogue) until the player walks 12 tiles away. A mission offered at a place
  opens once per visit, and the visit is counted per mission (`near` holds
  `place:quest`, set only when the offer opens): a mission that becomes
  available while the player already stands on its place, because the one before
  it ended there, is offered on the spot. The card's reward is `missionTotal`
  (the mission's tier pay plus any `give_money` among its rewards, which a
  published game may still carry; both are paid, so the card and the passed line
  show the sum). `offerTiming` gives the first timed step and the clock that step
  will arm, measured from where the step before it ends (its destination, else
  the guide's target for it) or from the door of the building the player stands
  in; `offerFails` lists what fails any step in plain words, the clock apart.
  `cards.test.ts` holds every mission of both reference games to its card.
- **Stages** (`stages.ts`): begin actions run when the player is in the area
  their landmarks belong to (else they wait, `pending`; on a retry whose begin
  actions name no place, the area the stage began in), and never during an area
  transition. The begin actions' own area wins over the retry's start area, so a
  stage accepted inside a giver's building with an outdoor begin action no longer
  sends the player back and forth (`runBegin`). A timed stage's clock runs only
  outdoors or in the area its target is in (`clockReady`); inside the giver's
  building it holds at its full length, measured from the building's door, until
  the player is out (`armClock`); every entity they create
  (except NPCs) is tagged `e.ai.owMission` / `owStage` and pinned. If the player
  leaves that area and comes back the tagged spawns are recreated. A defeat stage
  also takes over the enemies of its kind that an earlier stage of the mission
  sent (`claimFoes`: marksmen posted on a roof in the stage that sends the player
  up, defeated in the stage after): they become its foes (`owFoe`, hostile
  whatever their faction thinks of the player), and when none is left as it
  begins or as the player comes back to their area, that earlier spawn is made
  again, as many as the stage still asks for. The timer is
  `missionTimer(road route, expected speed, tier)`: the road-graph route to the
  objective's target (a tour of the targets for destroy, the checkpoints for a
  race) at the top speed of the fastest vehicle the stage provides or the player
  has, else walking. Fail conditions (`fails.ts`, `MISSION_FAIL_IMPLS`) are
  checked every playing tick, and fail the stage only once they have been false
  during it ("armed", in the stage counters): one already true when the stage
  begins (a chase target out of reach, stars already held, starting outside the
  area, an ally already down) would otherwise fail it on its first tick and on
  every retry. `target_escapes` arms only while a live target is within
  `MISSION.chaseEscape`; begin actions running again (a retry, or back in their
  area) re-arm everything. A chased vehicle holds where it was spawned until the
  player comes within `MISSION.chaseStart`, then drives for its destination at
  most `MISSION.chaseShare` of the top speed of the player's vehicle (on foot,
  of the fastest common traffic car); in another area it is out of sight, never
  caught. An item a pending stage will place at a landmark elsewhere is a guide
  item source ("Go to Patch Garage for the Pay Tin"). A respawn (`core(g).respawns` changed) fails a
  timed or escort stage. Failing sets mode `failed`, `state.open.failed`, emits
  `mission` failed and signals `mission_failed`. `retry` removes the stage's
  tagged entities, puts the player back where the stage began (area transition
  if needed, and the vehicle they were in through `Injection.vehicle`; at the
  wheel the vehicle is moved back too), forgets the stage's vehicles stored out of
  sight (`dropStoredSpawns` in `connect.ts`: failed inside a building, the
  stage's van would otherwise come back beside the one the retry makes), resets the counters and runs the begin actions again.
  `Injection.failQuest` fails the named quest's stage at once (the bot's retry
  drill). `abandon` removes the quest's
  tagged entities and puts the mission back on the map from its first stage.
  Completion pays `ECONOMY.reward[tier]` in the currency, applies `rep` through
  S3's `add_rep` when it exists, emits `mission` passed and `save`. A vehicle
  the player delivered in (`markDelivered`) that stands by a door once they get
  out is moved to the kerb, clear of every door of the area (`park.ts`).
- **Objectives** (`objectives.ts`, `escort.ts`, `race.ts`): progress from
  counters in the stage record. gather counts the survival system's gathered
  items during the stage;
  craft counts `crafted` signals (n, or the recipe's count when 0); build counts
  `block_placed` within `BLOCKS.homeRadius` of the home or `to`; destroy counts
  broken matching objects plus `vehicle_wrecked`; race checkpoints are `race_gate`
  objects spaced along the road route; the escort follows with `steer`, waits
  beyond `MISSION.escortWait`, rides along when the player drives, and takes
  contact and shot damage (health `MISSION.escortHp` times the player's).
- **The stage rule** (`acts.ts`): a mission stage asks for its act after it
  begins. Each mission stage record gets the mark `c.since`; with it, `talk`
  counts only an `interact` with the person during the stage (`c.talked`) and
  `reach` holds only while the player is in the district or at the landmark
  (`atLandmark` in `logic/index.ts`, the test that marks a landmark seen). An
  escape from the law named as a faction also needs the stars under the bound.
  Regional quests, quests without `mission` and records saved without the mark
  keep `g.d.talked` and `g.d.landmarksSeen`. The full table is in
  docs/OPENWORLD.md, "What counts in a mission stage".
- **Dependencies** (`deps.ts`): one function each for what S2 and S3 provide:
  `vehicle`, `wrecked`, `driveTo` (connected to the vehicle system in
  `connect.ts`: `playerVehicle`, `wrecking`, route orders for chase targets),
  `wanted` (state.open.wanted until S3 lands), `seenBy` (enemies of the faction
  with line of sight). `setMissionDeps` replaces entries (S3 when it lands, tests
  with fakes). Survival is read directly: `gathered` from `survival/api.ts`, and
  its `crafted` and `block_placed` signals.
- **Mission table** (`table.ts`): every stage of every mission reached as a
  player would, with instruction, target, fails and timer; the fixture test uses
  it, and it works on any built world (`missionTable(spec, seed, world)`).
- **Views** (`system.ts` sync): `QuestView.kind`, `timeLeft`, `fails` (plain
  words, the implicit ones included), `state.open.offer`, `failed`, offer and
  race markers.

### The guide's registry and the open world

`guide/registry.ts` lets systems extend the planner without editing it:
`OBJECTIVE_GUIDES` (per objective type a describer returning the plan, and an
optional targeter overriding the target), `GATE_GUIDES` (gate kinds the core does
not know), `ITEM_SOURCES` (tried after shops), `QUEST_STARTERS` and
`ROUTE_GUIDES`. Missions register the ten new objectives
(`open/missions/describe.ts`) and the mission starter (talk to the giver, after
working back through `requires`). `guide/open.ts` registers the open-world
additions: gated district crossings from the spec's district graph (a sealed
district counts as open once visited or once its seal block is mined), `tool`
gates ("Break the Ironroot Seal at Delve Mouth with a Stone Pick. You need a
Stone Pick."), `rep` and `vehicle` gates, and mining, crafting (inputs, then the
station) and mission pay as item sources. A station the player holds is put down
at home when home is within `BLOCKS.stationWalk` tiles, and "here" when it is
farther (a furnace needed two districts out is not carried home first). Every
function returns nothing for games without `spec.open`.

Open-world differences in the core guide (only when the area or spec is open):
places are the district under a point (`Ctx.where(area, at)`), a building's name
and district inside an interior; spawns of the streamed open area that are not
live count as present unless gone; landmarks read as map names ("Pier Four");
exits read as buildings ("Leave Juno's Loft.", "Its entrance is in the Glass
Mile."); the guide follows the active mission, else works toward the finale
mission; and the door flood is skipped on the open area (its shut ways are the
district crossings), which removes the guide's largest cost there.

## Survival (S4, `src/open/survival/`)

The system with id `"survival"` and order 30: the block layer, mining, tools,
crafting, build mode, placed objects and storage. Every hook is a no-op unless the
game has `blocks` or `recipes`. Saved data is `g.d.ow.survival` (`SurvivalData` in
`data.ts`, versioned by `SURVIVAL_VERSION`); caches are rebuilt by its `load` hook.

- **Block layer.** `OpenArea.block` gives each tile of the open area a block index
  (0 none). The index space is `blockIds(spec, world.blocks)`: `BuiltWorld.blocks`
  first, then spec blocks it does not list, in spec order (W1 lists `["", ...spec
  blocks]`, so the two agree). Mining and placing are edits: flat triples
  `[cell, tile, block]` in `SurvivalData.edits`, oldest change first, shown as
  `state.open.edits.cells` while in the open area, with `edits.rev` bumped on every
  change so renderers rebuild only the affected chunk. Interiors have no blocks.
  Beyond `BLOCKS.maxEdits` the oldest mined natural block (tree, plant, rock, ore,
  soil) grows back out of sight; seals and anything built never do.
  `Sim.blockAt(x, y)` answers through the `blockAt` seam hook.
- **Mining** needs no button: the `world` hook looks at each new player swing once
  (it marks `swing.hits` with -1, so a loaded game does not count it again) and lands
  one hit on the block the swing covers, preferring the one most in front, then the
  nearest, then the one already being mined and the one under the pointer, within
  `BLOCKS.reach`. Hits needed: `blockHits(hardness, tier, toolTier, rightTool)` with
  the best tool of the block's kind held (any other tool counts as hands). Too low a
  tier refuses with a plain hint ("You need a Stone Pick to break the Ironroot Seal.",
  at most once per `BLOCKS.refuseEvery`); progress is forgotten after
  `BLOCKS.forget` seconds. A mined block clears its tile, gives its drops (the
  `pickup` event starts at the block), emits `block` (hit with progress, mined) and
  fires `block_mined`. Outside build mode swings never take down what the player built.
  A primary weapon that does not swing (a bow, a gun) would leave its owner unable
  to mine at all, so Attack with a block in front of the player and the pointer on
  or near it is a bare-hands swing instead of a shot (`setHandHook` in
  `combat/weapons.ts`, answered by `handAtBlock`): no damage, no ammo, the weapon's
  shortest swing time. With the pointer aimed past the block it is a shot as before.
- **Crafting.** UI `craft` crafts up to n times; every input held, the recipe known
  (`known` or learned via `unlock_recipe`, a blueprint or `Injection.recipes`), and for
  a station recipe a block of that station id within `BLOCKS.stationReach`. Interact
  at a station with nothing else to use opens the craft menu. `state.open.recipes`:
  known recipes in spec order (`can` = all inputs held, `near` = station in reach).
- **Build mode.** UI `build` with a block item (or "" to leave). Target:
  `InputFrame.cursor`, else the cell in front. Attack places (repeats every
  `BLOCKS.placeCooldown` onto new cells while held), Secondary takes blocks down
  (anything), Next and Prev change the block; weapons do not fire (the `prePlayer`
  hook clears their buffers). `state.open.build` carries `ok` and `why`: "Too far.",
  "Something is in the way.", "You are standing there.", "You cannot build on water.",
  "Keep roads and doors clear.", "You would be stuck.", "You have no Plank Walls
  left.", "You can only build outdoors.". Roads, POI doors, exits and anchors are
  never built on, and a solid block that would leave the player's tile with no
  walkable neighbour is refused, so the player can neither wall themselves in nor
  block a way.
- **Placed objects.** A block with `object` gets an object entity (uid `blk:<cell>`)
  streamed in and out by distance and removed when the block is mined. Beds use the
  core's bed. Storage keeps contents by cell; interacting opens the inventory menu
  with `state.open.storage`; UI `storage` moves items; taking the box down gives
  them back. The spawn veto keeps hostiles out of `BLOCKS.lightRadius` of light
  blocks at night and `OPEN_FAIR.safeRadius` of placed beds always.

What missions (S5), bots (V2) and tests call, all from `open/survival/api.ts`:

| Need | Use |
|---|---|
| Gather counter | `gathered(g, item)`: items gathered from world blocks, ever (placed blocks taken back do not count). Store it at stage start, compare. |
| Craft counter | `crafted(g, item)`: items made by crafting, ever. Trigger `crafted` (ref item, n made). |
| Build counter | `placeSeq(g)` at stage start, then `placedSince(g, seq, block, { x, y, r })` (block "" = any; r defaults to `BLOCKS.homeRadius`; the last 1,024 placements). `homePoint(g)` is the home POI. Also `placedCount`, `minedCount`. |
| Nearest source of an item | `nearestSource(g, item, maxR?, minableOnly?)`: cell, x, y, block, `minable`, `why`. |
| Can I craft it, what is missing | `recipeStatus(g, id)`: `can`, `known`, `missing` [{item, n}], `station`, `near`, `why`; `recipesFor(g, item)`; `findRecipe`. |
| Craft | the `craft` UI command; `craft(g, id, n)` directly in tests. |
| Find a station | `nearestStation(g, blockId)`; `stationsNear(g)`. |
| Place a block | build mode by input, or `placeCheck(g, item, x, y)` / `placeBlock(g, item, x, y)`. |
| Mine | swings by input; `hitCell(g, cell)` in tests; `mineCheck(g, block)` gives hits and the refusal; `bestTool(g, kind)`, `toolFor(g, block)`. |
| Block at a tile | `Sim.blockAt(x, y)`; `blockAtCell(g, cell)`, `isPlaced`. |

`ladder-script.ts` is a scripted player (inputs only) that the acceptance test uses
to go from nothing to an iron pick on the survival fixture; `testlayer.ts` adds a
block layer and tool-gate seals to `openTestWorld` for tests.

## Collision

`moveBody(grid, platforms, e, dx, dy, cornerCorrection)` sweeps in sub-steps of
at most 0.45 tiles (no tunnelling at 30 tiles/s), resolving X then Y, and
returns `HIT_L|HIT_R|HIT_U|HIT_D`. What blocks depends on the entity's `mask`
(`world/grid.ts`): `MASK.player`, `MASK.walker` (avoids hazards and pits),
`MASK.flyer`, `MASK.projectile`. Tile semantics:

- Solid, Breakable: block all (Breakable breaks via `breakTile`).
- OneWay and ladder tops: side view, hold movers with `M.OneWay` that were above
  them last sub-step, unless `dropT > 0`.
- Hazard: never blocks the player; touching it costs `FEEL.hazardDamagePct` (times `hazard.damage` of the balance, `hazardDamage` in `stats.ts`) of
  max health and returns the player to the last safe ground. Walkers avoid it.
- Water: blocks unless the mask has `PassWater` (swim, flyers, projectiles).
- Pit: top view; the player falls in (hazard return) unless dashing; walkers avoid it.
- Low: blocks walking, not flyers or projectiles.

Doors, breakable objects, push blocks and ladder objects write into
`g.grid.tiles`; `restore()` re-applies these after a load. A push block
slides after `FEEL.pushHold` seconds of walking into it. In the top view a
block that no sequence of pushes can bring onto a pressure plate any more
(shoved into a corner) slides back to its start cell once the player is
`FEEL.pushResetDistance` tiles away, and a block left off a plate is back at
its start when the player re-enters the area; worldgen places every block
where it can reach a plate (`worldgen/src/top/push.ts`). Moving and falling
platforms are one-way-from-above solids in `g.platforms`; riders carry
`groundRef`.

## Feel

Numbers from `tuning.ts` are used as is (`SIDE`, `TOP`, tier tables, `FAIR`).
Everything else lives in `feel.ts` (`FEEL`): buffers, combo window, lunge,
arcs, hit-stop and shake amounts, spawn grace, stagger, perfect block window.
`g.hitstop(ticks)`, `g.shake(tiles)`, `g.slowMo(scale, seconds)` emit the
matching events. Top-view aim in the `facing` and `twin_stick` modes has a soft
lock (`softLock` in `combat/aim.ts`): an attack aimed within `FEEL.aimAssistDeg`
of a hostile in sight and in range goes to the one nearest the aim line, unless
the aim line already meets something the attack can hit (an enemy, a hittable
object such as a pylon, a vehicle, a passer-by). Side view keeps its eight-way
aim, `auto` already locks, and the chase and first-person cameras use
`CAMERA.assist` (`lookAim`). In the top view (regional games only) a body pushing straight
into a corner it only clips, by up to `FEEL.cornerSlide`, slides round it
instead of snagging (`world/collide.ts`). Shake amounts are tiles of maximum camera displacement.

Movement forgiveness, side view (`player/side.ts`, numbers in `SIDE`): coyote time and the jump
buffer; apex hang (lower gravity near the top while jump is held) and a heavier fall; a ceiling
corner the head clips by up to `cornerCorrection` is slid round; a dash that clips a ledge's lip by up
to `dashLedgeSnap` pops onto it (`snapOntoLedge`); the same step-up for a fall a few pixels short of a
ledge (`ledgeSnap`) is implemented but set to 0 until the verify bot drops through one-way platforms to
reach a boss below it; a wall jump fires up to `wallJumpReach` off the wall. None
of these change `sideEnvelope`: they only add reach on top of what the generator assumes. Top view
(`player/top.ts`, `TOP`): dodge cooldown `TOP.dashCooldown`; in regional games a hit's knockback keeps
its speed for `TOP.knockbackHold` so it carries the player about a body width clear.

Parity tests (`src/parity/`) drive the controllers with scripted input and hold each measured
behaviour to a range in `parity/reference.ts`, taken from
`docs/feedback/research/mechanics-reference.md`; behaviours that would change `sideEnvelope`, shorten
the dodge or move what the bots plan with are `it.todo`s that state the measured value.

## Fairness (enforced in code)

- `startTell` (`ai/helpers.ts`) raises every telegraph to `FAIR.minTell`, and
  for enemies to their `ENEMY_TELL_TIME` (stored as `e.tellTime`). The
  telegraph is pushed to `e.telegraphs` and its `t` advances 0..1 every tick
  (the kernel calls `advanceTells`).
- `endTell(e, tg, window)` removes it and opens a delivery window `e.armedT`.
  `enemyShot` and `strike` refuse to fire outside that window (one console
  warning per archetype). So an attack cannot exist without a completed tell.
- Enemy projectile speed is capped by `fairShotSpeed` (`FAIR.maxProjectileSpeedRatio`).
- Bosses: `FAIR.minRecovery` after every attack (machine), `FAIR.maxMinions`
  via `spawnMinion`, phase transitions clear the boss's projectiles, and during
  the intro and a phase transition the boss's body does no contact damage.
- Side view, a grounded boss tall for the player's jump (`boss/helpers.ts`): its body harms only within
  `harmBand` above its feet (`FAIR.sideBodyClear` of the jump height, so a floor jump clears a charge) and
  within `harmHalfWidth` of its middle (`FAIR.sideBodyCross`, so a running floor jump crosses it).
  `contactDamage` applies both; the charge and dash_combo warnings show the band (`chargeBand`). Both are
  Infinity for any other boss. Proof: `boss/charge-clear.test.ts`, `boss/dodge-tall.test.ts` (the smallest
  kit, walk and one jump at the lowest tiers, against bosses at 2 and 2.5 times the size).
- Side view, against a player with neither a dash nor a double jump, the boss `fan` leaves one gap of the
  player's height plus `FAIR.sideFanGap` where its shots cross the player's locked spot, at a full jump's
  height (`fanGap`, `boss/patterns/fan.ts`); a tall grounded boss with `sweep_melee` or `shield_phase` that
  stalks stops out of their reach plus `FAIR.sideStalkClear` while the player is cornered (`stalkClear`,
  `cornered`, `boss/movement.ts`).
- These side-view floors are fairness fixes that change stored games: fights of published games that the
  fixes touch get easier without being re-verified (the republish check re-measures them). Which games:
  `packages/verify/scripts/floor-inventory.ts`, its table in `docs/feedback/streams/g-difficulty.md`. Only
  the charge and dash_combo warnings show the harm band; nothing shows the harmful width yet.
- Side-view `bomb_lob` marks only spots an arc under the shot-speed cap reaches (`lobReachX`), so every bomb
  lands on its mark (`boss/bomb-marks.test.ts`).
- A side-view boss with a room of its own sleeps until the player enters that room, from simulation
  version 4 (`SIM_BOSS_ROOM`). Before that, and for a boss without a room, coming within
  `FEEL.bossWakeRange` wakes it, also through a floor.
- A boss's body is not an attack (the boss body rule, simulation version 2: a game whose
  `spec.meta.sim >= SIM_BOSS_BODY`, read by `bodyRule(g)` in `boss/helpers.ts`; a stored game has no
  `meta.sim` and keeps the old rule, and nothing global switches it; the pipeline writes `SIM_VERSION`
  into every new game): in such a game the body deals
  contact damage only while a pattern marked `body: true` in `boss/registry.ts`
  strikes (today `charge` and `dash_combo`, through `bodyStrike` once the tell
  has run). Idle, stalking, recovering, in a transition, intro or dormant it is
  harmless and passable; `updateBoss` zeroes `e.dmg` after every tick outside a
  body strike. Without it: the old rule (contact damage in every state but dormant and
  intro). Harmless also in a body attack's wind-up (until its tell has run)
  and in its stun and slow-down. With the rule on, the warning covers every
  place the strike can hurt (`dashLine` in `boss/helpers.ts`): the line runs
  from the body's rear edge (the body is armed at rest on the tick the tell
  ends) to where its front stops (for `charge` the line's length plus the extra
  tile its dash runs, or the wall ahead, `chargeTravel`), as wide as the body
  across it (side view: the harm band). The dash itself is unchanged. With the
  rule off the old line is drawn bit for bit (from the centre; `charge` to where
  the centre is aimed, so its front half and the extra tile run past the drawn
  end), so stored games and recorded runs do not move. Ordinary enemies and minions keep their
  contact damage: a boss is fought at close range for a minute or more, an enemy
  for seconds, so an untelegraphed body costs far more in a boss fight. The body
  was never solid (contact damage does not block or push) and is not now.
- Enemies spawn with `spawnT = FEEL.enemySpawnTime`: no contact damage, no damage taken.

## What a guard sees

`guard` (`ai/archetypes/guard.ts`) holds a post and fights inside its zone (`guardRange`, 3 to 6 tiles).
Up to simulation version 3 it notices anyone in the zone with a clear line, wherever it faces, and never
turns. From version 4 (`SIM_GUARD_VIEW`, regional games, both views; `ai/looks.ts` is the pure geometry,
`ai/sight.ts` the state), with every number in `GUARD_VIEW` (`packages/spec/src/tuning.ts`):

- It notices the player inside a cone of `half` radians each side of where it looks, in its zone, with a
  clear line; or within `near` tiles whatever way it looks (it hears you); or when it was hurt in the last
  `startleTicks`. Once it has noticed, it closes in, warns, strikes, recovers and gives up as before.
- At its post it looks one way for `hold` seconds, turns at `turn` radians a second, and looks the next way.
  The ways are read once from the world (`lookDirs`): up to `looks` directions a quarter turn apart with at
  least `open` tiles of floor, longest first. A post with one way out glances `sway` to each side of it, so
  the way itself is free between turns. Side view: left and right. The start of the rhythm comes from the
  entity id; there is no random draw and no clock. Walking back to its post, it looks where it walks.
- `EntityView.sight` carries the direction, half angle, range, hearing radius, alert state and
  `GUARD_VIEW.rays` + 1 ray lengths, each cut by walls and by the edge of its zone, so what is drawn is what
  is seen. Absent on every other entity and in every game before version 4.
- A wave guard, and a guard whose custom behaviour is running, keep the old rule and show no view.

## How to add an enemy archetype

1. Create `src/ai/archetypes/<id>.ts` exporting `const <id>: Archetype`:

   ```ts
   import { setAnim } from "../../entity";
   import type { Archetype } from "../registry";
   import { aimAtPlayer, canSee, centerY, endTell, enemyShot, halt, startTell, steer, tellReady, walkSide } from "../helpers";

   export const lobber: Archetype = {
     init(e, g) {
       e.ai.st = "idle";          // "idle" is the state the kernel resets to on stagger/stun
     },
     update(e, g) {
       e.ai.cd -= g.dt;            // e.ai.cd is pre-seeded with a random share of the cooldown
       if (e.ai.st === "tell") {
         halt(e, g);
         const tg = e.telegraphs[0];
         if (!tg) return void (e.ai.st = "idle");
         if (!tellReady(tg)) return;
         endTell(e, tg, 0.2);      // opens the delivery window
         enemyShot(e, g, aimAtPlayer(e), { kind: "lob", lobX: e.ai.tx, lobY: e.ai.ty, blast: 1.2 });
         e.ai.cd = e.ai.cooldown;
         e.ai.st = "idle";
         return setAnim(e, "attack");
       }
       if (canSee(e, e.ai.aggro) && e.ai.cd <= 0) {
         e.ai.tx = g.player.x; e.ai.ty = g.player.y;
         e.ai.st = "tell";
         startTell(e, g, "lobber", "circle", e.ai.tx, e.ai.ty, 1.2, 0, 0, e.tellTime);
       }
       // ...movement: set e.vx / e.vy and an anim
     },
   };
   ```

2. Register it in `ARCHETYPES` in `src/ai/registry.ts`.
3. In `src/coverage.test.ts`, the archetype's `it.todo` becomes an `it` once it is
   in the registry (the test lists `ARCHETYPES_DONE`; add the id there).
4. Add a behaviour test next to it (see `ai/ai.test.ts`): both views, tell
   before any attack (`tell` event then `shoot`/`player_hurt` at least
   `FAIR.minTell` later), telegraph visible the whole time.

What the kernel gives you (`ai/kernel.ts`), so do not redo it:
- Spawn grace, stun and stagger (your `update` is not called; telegraphs are
  cleared and `e.ai.st = "idle"`; optional `interrupt(e, g)` hook).
- `sense` before `update`: `e.ai.pdx`, `pdy` (to player centre), `pdist`, `see` (LOS, refreshed every 6 ticks).
- Gravity (side walkers), collision, chill slow, `e.hits` (HIT_* bits of the last move), `e.grounded`.
- Contact damage from `e.dmg` (set `e.dmg = 0` to make a body harmless, e.g. while hidden; `Flag.Hidden` also disables it and makes the entity unhittable).
- Death bookkeeping (drops, XP, kill counts, triggers); add `onDeath(e, g)` for splitting etc.

Fields set at spawn from tiers (`spawn.ts`): `e.hp`, `e.dmg`, `e.tellTime`,
`e.shotSpeed`, `e.kbResist`, `e.heavy`, `e.atkElement`, `e.ai.speed`,
`e.ai.aggro`, `e.ai.cooldown`, `e.ai.cd`, `e.ai.xp`. The enemy's spec entry is
`g.spec.enemies.find((x) => x.id === e.ref)` (`minion` for spawner/splitter).

Helpers in `ai/helpers.ts`: `walkSide` (wall-, ledge- and floor-hazard-aware,
returns `WALK_OK|WALK_WALL|WALK_LEDGE`), `hop`, `steer` (straight when clear,
budgeted A* otherwise; works for top view and side-view flyers), `wander`,
`halt`, `startTell` / `tellReady` / `endTell` / `clearTells` / `holdArmed`,
`enemyShot` (any `ShotOpts`: `kind: "lob"|"bomb"|"bullet"`, `linger`, `blast`,
`homing`...), `strike` (instant melee shape vs the player), `friction`.
Size by archetype is in `spawn.ts` `enemySize` (brute and spawner are big,
swarm is tiny). Use `spawnEnemy(g, ref, x, y, true)` to create minions (cap them yourself, e.g. 4 alive).

## How to add a boss pattern

1. Create `src/boss/patterns/<id>.ts` exporting a `BossPatternModule`:

   ```ts
   import type { BossPatternModule } from "../registry";
   import { centerY, endTell, enemyShot, halt, sense, tellReady } from "../../ai/helpers";
   import { atkDamage, bossTellStart } from "../helpers";

   export const ring: BossPatternModule = {
     start(b, atk, g) {
       b.boss!.pat = { n: 0, off: 0 };                       // pattern state: plain data only
       bossTellStart(g, b, atk, "ring", b.x, centerY(g, b), 2, 0.4, 0);
       halt(b, g);
     },
     update(b, atk, g) {
       const p = b.boss!.pat;
       const tg = b.telegraphs[0];
       if (tg && !tellReady(tg)) return false;
       if (tg) endTell(b, tg, 0.2);
       // fire, maybe re-tell for the next volley (each volley needs its own tell)
       return true;                                          // finished: the machine recovers >= FAIR.minRecovery
     },
     end(b) { /* optional cleanup; also runs on phase change */ },
   };
   ```

2. Register it in `BOSS_PATTERN_IMPLS` in `src/boss/registry.ts`.
3. In `src/coverage.test.ts`, add the id to `PATTERNS_DONE` so its `it.todo` turns on.
4. Test both views as in `boss/boss.test.ts`.

Rules the machine enforces around your pattern (`boss/machine.ts`):
- `start` is only called in the `idle` state after recovery; `update` runs each
  tick until it returns true; then `end`, telegraphs cleared, contact damage
  back at rest (`restContact(g, b)`: 0 under the body rule, `bodyRule(g)`, else
  `b.boss.contact`), recovery `max(FAIR.minRecovery, FEEL.bossBaseRecovery)`.
- Phase changes interrupt you (call `end`, clear telegraphs and boss shots).
- If the body itself is your attack, mark the module `body: true`, raise the
  body's damage with `bodyStrike(g, b, atk)` only after `tellReady`, make the
  tell cover the body's whole path from its rear edge to where its front stops
  (`dashLine`), and return it to `restContact(b)` when the strike
  ends. Any other pattern hurts through `strike`, shots and zones only.
- Optional `canStart(b, atk, g)` to veto (e.g. summon at the minion cap).
- `passive: true` patterns (like `enrage`) implement `apply(b, atk, g)` and are
  applied when their phase begins (and on fight start); they never enter the
  rotation. `applyPassives` resets `b.boss.enraged = false` and `b.speedMul = 1`
  first, so `apply` should set them.

Helpers (`boss/helpers.ts`): `atkDamage(g, b, atk)` (BOSS_DAMAGE by power,
region difficulty, difficulty setting, balance), `atkTell(b, atk, mul)` and
`bossTellStart(...)` (BOSS_TELL_TIME by speed, shortened when enraged, never
below `FAIR.minTell`), `spawnMinion(g, b, ref, x, y)` (capped at
`FAIR.maxMinions`), `minionCount`, `bossSpeed`, `bossDef`. Boss state bag
`b.boss`: `st`, `t`, `phase` (0-based), `atk`, `pat`, `minions`, `invuln`,
`arena` (rect), `enraged`, `contact`, `homeX/homeY`. For "shield until pylons
die", spawn pylon objects with `spawnFrom` / `spawnObject` and props
`{ hostile: true }` in their `obj` bag (see `objects/index.ts` pylon) and set
`b.boss.invuln` until they are gone; `Flag.Shielded` blocks non-arcane damage.
Movement between attacks is `BOSS_MOVES[boss.movement]`.

Views and events: `state.boss.phase` and the `boss` event's `phase` are
1-based; `boss_phase` triggers receive the 1-based phase number, including
phase 1 when the fight starts.

## Logic summary

- Triggers arrive via `g.signal(type, ref, n)`; polled ones in `logicTick`.
  Rule chains are re-entrant up to depth 8. Area changes are deferred to the
  transition mode.
- Quests re-evaluate on every signal and every tick, so a stage whose objective
  is already satisfied completes as soon as it becomes active. `collect`
  counts what is held when evaluated, plus what was gained and used up on the
  spot (armour that is worn, a heart, a blueprint: `GameData.gained`, written by
  `giveItem` for items that never enter the inventory), plus copies already
  handed in for a later `deliver` stage of the same quest and item (a player
  may hand over early what a later stage asks for: `tryDeliver`); once a stage
  completes it never reverts. A conversation's `advance_quest` (a node's or a
  choice's `do`) completes only the stage that was current when the
  conversation opened (noted in `GameData.dialogue.at` before talking and
  hand-ins run; a quest started in the conversation counts from stage 0), so a
  greeting from the person a talk stage names passes that stage once, and it
  never completes a `defeat`, `survive`, `defend` or `clear` stage. Rules,
  stage `then` lists and rewards run `advance_quest` unchanged. `activate` counts uses by object id and by type
  (`g.d.used`). Every object the player can use counts: a switch, plate or
  torch as before, and also a chest opened, a sign read, a door unlocked with
  its key, a portal taken, a campfire rested at, a checkpoint touched (it has
  no use handler: the touch is its use) and a breakable broken (`countUse` in
  `objects/index.ts`, called before the handler so its own `interact` signal
  already sees the count). A gated door opens as soon as its gate is met,
  wherever the player stands, so it may already stand open when a stage asks
  for it: walking up to it then counts once (the key is kept). The how line
  of an `activate` step follows the object's type: a press beside most, "Walk
  onto it" for a checkpoint or a plate, "Walk up to it" for a gated door,
  blows for a breakable or a pylon. A repeated `activate` stage on the same
  object counts from its own start.
- `deliver` counts the hand-ins of its own stage (`QuestData.got`, by stage
  index), so two "bring one Strongbox to Marta" stages need two items.
- `survive` in a game with waves counts waves cleared during the stage, never
  seconds; once no wave is left anywhere it is met, so it cannot hold a quest.
  `defend` time counts only while a hostile enemy is near the target; guarding
  it draws attackers from the region's mix, and a pylon that would fall is
  restored and the stage restarted with a toast that says what to do
  (`logic/defend.ts`). Wave rosters (`logic/roster.ts`) ramp the toughness
  ceiling from the mix's lowest tier in wave 1 to its highest in the last;
  wave 1 has no brute and no ranged enemy that outranges the starting weapon
  while the mix has anything else. Ranged wave enemies hunt the player
  (`ai/kernel.ts`), and in night, dark and eerie regions wave enemies carry a
  small light. While the player is shut in a sealed room or an arena lock
  (not a boss fight), `SimState.sealFoes` lists the foes keeping them there
  (`rooms.ts`), for the HUD's last-foes markers.
- Death and time-up text (`guide/death.ts`): a fall sets `SimState.deathText`
  (`deathLine`: what knocked the player down, where, and what to try, naming a
  dash or a fight only to a player who has it now; the
  game's lose text only for a fall in the region of the boss it names, or of
  the final boss when it names none, or to that boss), cleared on respawn. A
  run lost to `lose.timeLimit` ends with `timeUpLine`: the lose text when it
  names no boss or enemy, else "Time ran out" and what to do.
- Checkpoints: arriving in a regional area sets the checkpoint there (not in a
  boss arena), so a fall comes back in the same area; a respawn always sets the
  exit guard.
- Dialogue: Interact talks to a person in reach from any side, no facing
  needed; with two in reach, to the one the next step is about, else the
  nearer. In open worlds Interact prefers the guide's target, then people,
  then objects, and signs last, weighting distance so something much nearer
  still wins (`objects/index.ts`). First `starts` entry whose conditions hold; node `do` runs on
  entering a node; choices carry `enabled`. Jump, Attack or Interact also
  advance a node without choices. An NPC with a shop opens it after its dialogue.
- Title: any button or `{type:"start"}` moves to intro (if `text.intro` has
  lines) or straight to playing. Intro: `dialogue_advance` / a button shows the
  next line, `start` or `close` begins play.
- Behaviours (`logic/behaviors.ts`): interpreted with a 24-step budget per
  tick and 4 transition hops; any error disables the behaviour (warning once)
  and the archetype takes over.

## Wayfinding

The engine, not the model, tells the player what to do. Everything here reads
names from the spec and positions from the built world; nothing is invented,
and no spec id ever reaches a sentence.

- **Knowledge** (`guide/knowledge.ts`), built once per Game from (spec, world)
  and never saved: spawns by ref, which spawns hand out which item (pickups,
  chests, breakables), which objects set which flag, every action that gives an
  item, grants an ability, sets a flag or starts a quest (with where it runs:
  a dialogue node or choice, a quest stage or reward, a rule), shops, drops,
  and each area's door cells.
- **Planner** (`guide/plan.ts`) turns a want into a `Plan` (one imperative
  sentence plus the spot to go to). In instruction mode it describes the quest
  stage itself (a regional side quest's delivery first names where to get an item
  the player holds none of, a person who gives it before a chest, because no guide
  step ever says it for a side quest); in guide mode it also works back through what is in the way:
  a closed exit on the route (any gate kind), a locked door between the player
  and the spot (a 0-1 flood over the area's open cells that counts doors
  crossed, so side view finds doors without proving jumps), a gated chest or
  altar, an item the stage needs first. Items come from loose pickups, item
  spots, dialogue that can still reach its giving node now (conditions are
  evaluated without consuming random numbers), shops (and the currency for
  them), quests, boss and enemy drops, and rules (by trigger). Abilities from
  ability items and grant actions; flags from switches, plates (with a push
  block), torches, dialogue, quests and rules. Depth is capped at 6 and a
  visiting set stops cycles. The quest whose stage is being planned is never a
  source for what that stage needs, and neither is a mission that waits on it
  (`Planner.within`): money a mission asks for is not said to come from that
  mission's pay. The innermost reason wins. A step's own words (a fight, a
  survive, a foe-drop source) are written before the way is checked, so a
  detour keeps its own text, reason and how line, with the stage itself in
  `after`; a how line is shown only when it fits the step's words (`howFits`
  in `guide/how.ts`: a fight never gets the mining line), and the escort's how
  line names the person escorted. For a defeat step `hunt()` points at a foe the player
  can reach now (the nearest live foe with no shut way between, then the
  nearest placed one in reach, then the nearest at all) and works back through
  a seal only when every foe is shut away. When none of the foes asked for can
  be walked to now (`canWalk`, `world/reach.ts`: a bounded flood over the live
  grid, where shut doors are solid, cached per grid and redone only when a tile
  changes or the player leaves what it reached), a `clear` door held shut by
  other foes is the step ("Defeat the enemies here", the reason says the door
  opens then). In a game with waves a survive step
  names the wave region and points at the wave room until a wave runs. When a
  shut way cannot be opened the step is dropped and the next source is tried; with nothing at
  all the guide falls back to the stage's own instruction.
- **Plates and blocks** (from simulation version 4, `SIM_PLATE_BLOCK`). A plate's
  flag is set while anything stands on it, so the flag alone does not say the
  way will stay open. `Ctx.blockFor` (`guide/places.ts`) picks the nearest block
  that pushes can bring to the plate and that does not lie on another plate
  (`blockReaches` in `objects/index.ts`, the same search that sends a stuck block
  home). While there is one, the step is "Push the block northwest onto ..."
  with the marker on the block, and a flag held down without a block counts as
  not set for the guide (`Ctx.loose`, read by `Ctx.gateOpen`, `doorState` and
  `setFlag`). The plate and the door themselves work as before. A plate no block
  can reach is "Stand on ...", marked itself, and done when its flag is set; its
  door shuts behind the player who steps off, so the guide can go back and forth
  there: such a plate must not be the only way to anything.
- **Two rules of a regional game** from simulation version 4: a switch the
  generator placed to open a door stays on (`SIM_SWITCH_STAYS`, `staysOn` in
  `src/objects/index.ts`), and a `defeat` stage that asks for more of a foe than
  are left counts the ones beaten before it (`SIM_DEFEAT_LEFT`,
  `src/logic/foes-left.ts`).
- **An altar used once** (from simulation version 4, `SIM_ALTAR_AGAIN`) is still a
  target while an active quest wants more delivered to it (`takesMore` in
  `guide/places.ts`): the altar takes every delivery, also after its own use.
- **What can be got** (from simulation version 4, `SIM_GUIDE_REACH`; regional
  games). `Planner.copies` keeps only the loose copies, chests and crates the
  player can get to now: `guide/reach.ts` floods the area from the player (another
  area from where they arrive) through doors, locked ones included, since the
  planner works back through those. Blocks are walls unless
  `playerBreaks` (`combat/weapons.ts`: each weapon kind says what it `leaves`)
  says otherwise, water and pits unless the player swims or dashes, and a pickup
  counts as reached from as far as it flies to the player (`pickupPull`). When
  nothing is left the search runs again with water and pits open, because an
  ability may still come; an item walled in by blocks is never marked, and the
  item's other sources follow. The flood is kept per area and redone when a tile
  breaks, the player's means change or they stand outside what it reached.
- **What can be walked to in an open world** (`SIM_GUIDE_REACH` too).
  `guide/walk.ts` floods the live grid from the player; `reachableBlock`
  (`guide/open.ts`) takes the nearest block beside that ground, else one behind
  blocks the player can cut. With none, the step names what opens the way (the
  tool, the seal, the crossing) and has no marker on the far side.
- **Who takes Interact** (from version 4, `SIM_STEP_PRESS`). What the guide's
  target points at (`target.entity`) takes the press when in reach, before
  anything nearer; before that version only people did in regional games, and in
  an open world a nearer vehicle still won.
- **Pickups with a gate** (from simulation version 4, `SIM_PICKUP_GATE`; regional
  games and open worlds). The item carries its object's gate (`obj.gate`), is
  neither taken nor drawn to the player while the gate is shut, and emits a
  `locked` hint once per approach (`takeNeed` in `guide/names.ts`). A key is used
  up as by a chest. `Planner.copies` prefers copies that can be taken now; else
  `freePickup` plans what meets the gate, and for a `clear` gate the foes that
  hold it. When nothing known meets it, the item's other sources follow.
- **Refresh** (`guide/index.ts`): `refreshGuide` runs at the end of every step.
  Per tick it only moves entity targets and counts the no-progress timer. It
  recomputes instructions, quest targets and the guide when `d.guideDirty` is
  set (any non-cosmetic event, any signal, quest progress, an injection, a
  followed entity gone) or every 30 ticks. `guideDirty`, `guideT`, `nag`,
  `hintQ` and `hintT` live in GameData, so a loaded save continues exactly.
  The guide is null on the title and intro screens and after the end.
- **Night** (`guide/night.ts`, open worlds with dangerous nights): from the
  dusk warning (`open/core/night.ts`: early enough to walk to the nearest
  shelter, at most `CLOCK.warnMax` ahead) until the player reaches the shelter
  it names (that shelter, not a lamp on the way), the guide sends them there
  before the mission step, then offers a bed near it; once there the evening is
  marked (`safeNight`) and the step stands for the rest of the night.
- **Targets** are always in the current area: the spot when it is here, else
  the first exit of the shortest open route (any route when none is open),
  labelled "the way to <region>".
- **Hints** (`guide/hints.ts`) are engine-written with control tokens: the
  opening lessons (move, and jump in side view, then starting abilities) are
  queued `HINT_GAP` seconds apart; the first enemy or boss brings the primary
  weapon lesson and queues the secondary and special ones; something usable,
  a new ability, a new weapon, a first consumable and low health with one in
  the bag show at once; a locked door or exit says what it needs (hint about
  "locked"); 45 seconds without getting closer to the guide's target (outside
  boss fights and away from it) restates the guide once per step (about
  "guide"). `spec.text.hints` is no longer read; the rule `hint` action still
  shows its own text.
- Quest events carry the new instruction; region banners carry the region's
  name with its intro line as `sub` when that says something else.
