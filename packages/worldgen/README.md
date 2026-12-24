# @gen/worldgen

Seeded level generators. `buildWorld(spec, seed)` turns each spec region into one playable `Area` (collision grid, materials, rooms, spawns, decor, anchors, exits) using the generator for its layout. Geometry never comes from a model. Deterministic: same spec and seed, same world, which matters because the browser rebuilds the world that verification played.

## Entry point

`@gen/worldgen` (`src/index.ts`):

- `buildWorld`, `GENERATORS`: the layouts (`side_linear`, `side_vertical`, `side_hub`, `side_arena`, `top_dungeon`, `top_overworld`, `top_arena`, `top_chambers`, `top_town`, `top_interior`); `top_open` districts of open-world games build together (below), and fall back to `top_overworld` in a game without `spec.open`.
- `checkOpenWorld`, `renderOpenPpm`: the open-world check and map preview.
- `planWorld`: region order, abilities on entry to each region, exits and arrivals.
- `checkWorld`, `checkArea`: reachability, jump-envelope and spawn checks on a built world.
- `progress`: the check's progression search, with options. `without: item` plays on as if the item were never picked up; `blocksHold` treats breakable blocks as walls (top view); `before: { quest, stage }` plays on as if that step had not paid yet; `onGround` counts a thing as reached only from the ground it stands on, not through a slab (side view).
- `paidMoves` (`src/paid.ts`), `paymentFaults` (`src/check/paid.ts`): the moves quest steps pay, and the steps whose payer or goods cannot be reached without the payment. From version 3 (`GEN_PAID_MOVES`) `planWorld` counts such a move after its payer's beat (`side_linear`, `side_vertical`) and in every region that cannot be entered without it; `buildWorld` proves each payment with `paymentFaults` and builds again without the ones that fail.
- `singleItems`, `copiesOf` (`src/single.ts`): the key items a game needs once, and where the built world holds them. An item counts as single when a gate, a collect or a deliver stage needs it, its kind is key, quest, ability or weapon, its locks, altars and deliveries use up at most one, and no gate or collect stage asks for two. From generator version 3 (`GEN_ONE_COPY`) `buildWorld` leaves one copy of each in a top-view regional game: the written object where it stands when `progress` without the item collects it, else the written object, when it has no gate of its own, moved to the place the generator chose before the gate, else the generated chest alone (a gate such as `clear` belongs to the room it was written for). `provenPlates` makes that search count a pressure plate only when a block reaches it (`platesReached` in `top/push.ts`). When the search reaches no copy in time, both stay and verify reports it.
- `startBreaksBlocks`, `everBreaksBlocks` (`src/breaking.ts`): whether the hero's starting kit, or any weapon the game can give, breaks `Tile.Breakable`. From version 3 (`GEN_OPEN_SECRETS`) a hero who starts without such a weapon finds secrets behind bushes (`top_overworld`) or hangings (`top_dungeon`) that can be walked through.
- `listSlots`: the art slot keys a world uses.
- `renderAscii`, `renderPpm`: previews.
- `jumper`, `canJump`, `SAFE`: the jump physics shared with the checks.
- `@gen/worldgen/synthetic`: `syntheticSpec`, test specs per layout.

Layout code: `src/side/` (chunk tables per beat, linear, vertical, hub, arena) and `src/top/` (rooms, dungeon, overworld, arena, chambers, town, decor).

**Hubs** (`side/hub.ts`). From generator version `GEN_SECRET_HOLLOW` a secret is a hollow in a thickened side wall that has no doorway: its own chamber first, else the nearest one that has such a wall and no fight; with none, a crate holds the item. A step two tiles before the breakable face lets a ranged hero break the upper half from the step and the lower half from the floor. Before that version the face stood at the chamber's edge even where a doorway was.

Rooms that seal have their own doors from `GEN_SHUT_ROOMS`: one in every doorway and a hatch over every ladder, bound to the room so the sim shuts them when the fight starts. A chamber with a fight never merges into a wide hall. From `GEN_OWN_SHAFT` the ladder to a roof exit keeps clear of every other ladder shaft.

**Exits and gates in side view** (`side/linear.ts`, the exits of `side/hub.ts`). From generator version `GEN_OWN_GATES`, in a stage with several ways on, the right edge is a free exit when there is one; every other exit is a doorway on a ledge above the path that carries its own gate, or, when the spec has a door object with that gate, a raised room behind that door. A locked door whose key, ability or flag the player cannot have by then is a raised room with a chest beside the path, never a door across it. The player comes back to the foot of the exit they took. Exits that share one key stay together behind one door. In a hub, a gated roof exit carries its gate itself instead of a door on the floor of the goal room. Before that version every gate of every exit stood in a row on the ground line, before all exits.

**Spots.** From `GEN_OWN_SPOT`, `side/hub.ts` and the hosts of `side/linear.ts` ask `SideKit.nearestOwn` where a switch, chest, checkpoint, sign, person or spec object goes: the ground nearest the wanted place that is three tiles from every other such thing (two when the room is full), not in a door, a hollow or behind a closet's door.

Two passes hold across layouts. `src/density.ts`: a region with an enemy mix gets at least `RAMP.topPer1000` enemies per 1,000 walkable tiles (top view) or one per `RAMP.sideTilesPerEnemy` tiles of stage (side view); `top_overworld` and `side_linear` top up to it along the route (`top/fill.ts`, `side/fill.ts`), away from calm places and arrivals. `src/top/push.ts`: in a top-view area with a pressure plate, a push block that no sequence of pushes brings onto a plate is moved to the nearest cell of its room from which one does (`settlePushBlocks`, run by `buildWorld`); dungeon plates go on a cell a block can be pushed onto (two clear cells in a line beside it).

### Puzzles outside a dungeon (`src/top/pen.ts`)

From generator version 3 (`GEN_PUZZLE_OUTSIDE`) a `puzzle` beat of `top_overworld` or `top_town` builds a pen: a 6 by 4 fence with a chest inside, a two-tile gate in its south side, and before it a yard with a pressure plate, a push block and a sign that says what to do. The parts:

- **Place.** `buildPens` runs after everything else is placed. It takes the free ground nearest the beat's spot that the arrival reaches with every door shut: no road, door, thing, anchor, sealed room or picture in it, and no foe within six tiles (two when there is no such place). The outermost ring of the ground stays open and only boulders wholly inside it are cleared, so a pen can cut nothing off and join nothing. A town keeps a plot free of houses for it (`reservePlots`).
- **Reward.** `penReward`: an upgrade, consumable, collectible, coins or healing item that no gate and no quest needs. It is always an extra chest, so the story, the guide and the bots never have to enter. Coins only when no needed item is for sale.
- **The lever inside** opens the same gate. A creature standing on the plate can let the player in and shut the gate again when it leaves.
- **No room, or no such reward:** no pen and no sign. `puzzlesOf` counts, per area, the flags that a lever, plate or torch the player reaches sets and a gate reads; verify compares it with the beats (`world.puzzle_missing`, a warning).

### The stairs on of a dungeon (`src/top/ways.ts`)

From generator version 3 (`GEN_OWN_STAIRS`) `stairsColumn` puts the exit of the last room in wall that no corridor uses, nearest the middle of the room. `crossedWays` finds an exit that leaves one tile of room or less on the only way from an arrival to another exit; `checkWorld` reports it as an `exit` issue from that version on.

### Places of an arena fight (`src/fight.ts`, `src/hosts.ts`)

From generator version 3 (`GEN_FIGHT_PLACES`) `fightPlaces` names the landmarks of an arena region that a rule of the fight (`FIGHT_TRIGGERS`) spawns foes or items at. `planHosts` takes them off the calm beats: in a `top_arena` a place that sends foes stands near the rim, every other at the middle; in a `side_arena` they stand at the back of the arena. A person of that place stays in the yard, where the player can talk before the fight, and is not reported as `away`.

### People in a regional top view (`src/top/people.ts`, `src/hosts.ts`)

From generator version 3 (`GEN_PEOPLE_SEEN`, `GEN_PEOPLE_AT`; stored games build as before):

- **Where they stand.** `planHosts` puts a person at the beat of the landmark their `at` names, also when both have beats. The exception is a key door, a gated door, a puzzle (its room seals the way on) or a boss between the two beats, on the way to the landmark: the person stays before it, since the story may need them first. `checkWorld` then reports `away` (more than `BESIDE` tiles from the landmark; a warning, `world.check`).
- **Seen.** `hiddenPeople` compares each person's body (1.6 by 0.85 tiles) with every mid and front decor and every object whose foot line is level with theirs or south of it, which is how the renderer sorts. Half the body covered is hidden. Asset choice is not known here, so a picture counts at its category's size: `DECOR_SIZE` holds the tallest height in the library and a width nine pictures in ten do not exceed; `people.test.ts` holds the table to `library/manifest.json`. Walls and the trees the renderer plants on them are not counted.
- **How the generator keeps to it.** In a town a person gets the nearest lot whose door is in view (in practice a house north of its street), a landmark's picture replaces the lot's house, and a shop's stall stands clear of the shopkeeper. Then `showPeople`, the last placement step of every regional top layout, removes loose dressing (a brazier, a sign, a bush) that stands on a person's tile or hides them, and walks a person hidden by a building or an object to the nearest open cell in view on the same side of every door.
- **The check.** `checkWorld` reports `hidden` for games at version 3 and later; verify makes it the error `world.person_hidden`.

Open worlds (`GEN_ROOM_PEOPLE`, version 3): the same check covers the rooms (`int_*`) and special regions, which are drawn by a fixed camera from the south. In a garage and in a room without a counter the people stand in front of the piece in the middle (`buildPoiInterior`), and `showPeople` runs on the special regions. The open area itself is not checked: its camera turns, a building's landmark is a flat front on its wall, and a building in the way of the player is cut away, so a size table seen from the south says nothing about it.

## Commands

```bash
pnpm --filter @gen/worldgen typecheck
pnpm vitest run packages/worldgen
pnpm --filter @gen/worldgen preview side_emberwake 1 /tmp/wg   # PNG per area (needs ImageMagick `convert`) and the check report
pnpm --filter @gen/worldgen exec tsx scripts/stress.ts 40 side_hub   # many synthetic specs per layout
```

## Open worlds (`src/open/`, docs/OPENWORLD.md package W1)

When `spec.open` is set, every `top_open` region becomes a district of one seamless area with id `"open"` (`buildOpenWorld`); its `regionId` is the start district. Other regions build with their own layout as usual; their exits into a district lead to `"open"`, and they carry `parent: "open"`. Steps, each on its own forked RNG: district layout (`districts.ts`), terrain (`terrain.ts`), seals (`seals.ts`), urban streets, arterials and paths (`roads.ts`, `astar.ts`, `stitch.ts`), piers, lots and buildings (`lots.ts`), points of interest and their doors (`pois.ts`, `need.ts`), scenic waypoints (`scenic.ts`), trees and blocks with the supply pass (`blocks.ts`, `demand.ts`), interiors (`interior.ts`), spawns (`spawns.ts`), decor (`decor.ts`), the road graph (`graph.ts`), elevation, materials and the `OpenArea` block (`finish.ts`).

Conventions the sim, renderers and bots rely on:

- **Districts**: `OpenArea.districtMap` (8 x 8 tile cells) is authoritative; `districtAt` reads it. A sealed district's barrier lies entirely inside its own cells.
- **Crossings**: a district behind a gate is sealed along its whole border (water, cliff or wall, surface kind "barrier") with one crossing per connected neighbour, on the road between their centres. Key, flag, quest, boss and rep gates: a `door` object spawn (`props.gate`, `w`, `h`) covering the gap (three rows deep when it is a lifting bridge over water). Tool gates: a wall of seal blocks three thick (`OpenArea.block` and Solid tiles), using the spec's seal block with that tool and tier, or a default id `seal_<tool>_<tier>` appended to `BuiltWorld.blocks` when the spec has none. Vehicle gates: a water channel.
- **Doors into buildings**: a POI building with an interior or a special region behind it has its entrance cell inside the footprint, walkable, with an `Exit` on it whose trigger reaches `DOOR_REACH` toward the street and half a cell to each side (`doorTrigger` in `pois.ts`), so walking into the facade at the door goes in. `Poi.door` (and the landmark's anchor) is the tile centre in front of it. Interiors: exit `toAnchor: "from:open"`, anchor `door:<poi id>` in the open area where the player comes back out; area id `int_<poi id>`, at most 30 x 22. Special regions: exit `toAnchor: "from:<district id>"`, anchor `from:<region id>` in front of the door; a gated connection adds a `door` object on the entrance cell (key gates live only on the door, like every layout).
- **Roads**: `OpenArea.roads` is one connected graph (street and avenue for traffic, path for feet, water lanes through vehicle channels); every POI door is a node. Tiles carry the same roads (floor `terrain:<biome>:road`, `sidewalk`, `path`), bridges over water are road floor on walkable tiles. From generator version 3 (`GEN_PATH_WIDTH`) `widenPaths` clears cliffs and natural water beside every road line so that the widest land vehicle of the game passes; barriers, crossings and their gates are never touched.
- **Vehicles**: parked `vehicle` spawns stand on road tiles along straight streets with `props.dir` in radians (x right, y down, 0 = east) and the curb on their right; the start vehicle has `props.owned` and stands near the home door; boats float beside piers.
- **Interiors** (`interior.ts`): a POI interior is furnished by its kind with room-piece slots (`slot.prop(biome, "furniture", place)`): a clinic's beds and a hangout's tables along the side walls, a shop's counter, a station's lockers and a workshop's benches on the back wall, a safehouse's home pieces; other counters and racks use the biome's plain slots. People in a shop, armory, clinic, station, hangout or workshop stand on the customer side of the counter, in line with the door.
- **Spawns**: NPCs at their landmark's door (inside its interior when it has one), authored objects more than `GIVER_GAP` cells from every person (indoors and at places outdoors, so Interact by a giver talks to the giver), camps of 3 to 5 faction members (`props.faction`) in turf districts, district bosses and treasure beats near their district's places. `chunkSpawns` and `chunkDecor` index everything per 32-tile chunk.
- **Islands** (`spec.open.layout: "islands"`, `islands.ts`, in place of the seal step; docs/OPENWORLD.md step 4a): each district its own island in a noisy channel 6 to 10 tiles wide (water with the barrier surface), every connection a bridge with its gate on the gated half of the span (gate door = lifting bridge, seal wall, or open water for a vehicle gate), the car network joined across the bridges. The channel's floor is `terrain:<biome>:sky` when a district is `sky_islands`. `buildOpenWorld` returns the channel mask (`channel`) for tests and tools. `islands.test.ts`: separation with every bridge blocked, reachability and gates, determinism and a golden hash.
- **Elevation**: `OpenArea.elev` is visual only; walkable neighbours differ by at most `OPEN.maxStep`.
- **Exploration** (docs/FLESHOUT.md X1; only when `spec.open.explore` is set, after everything else, on the `explore` fork of the RNG, so worlds without it are byte for byte unchanged): `explore.ts` with `explore-rooms.ts` and `explore-roofs.ts`.
  - *Enterable buildings*: a share (`EXPLORE.interiors`, at most `maxInteriors`) of ordinary, non-POI buildings whose lot front is reached open ground gets its door cell opened (an `Exit` to `int_b<k>` with the same `doorTrigger`, anchors `door:b<k>` and `to:int_b<k>` at the front, `Building.door` and `.interior`). The room comes from a template by district style (warehouse, shop, flat, cabin), sized from the footprint, with an exit back to `door:b<k>` and `EXPLORE.lootRolls` containers (by district danger) at wall spots reachable from the door; each container is a `Secret` of kind `stash` in that area. Nothing story-critical is placed inside.
  - *Roofs*: a share (`EXPLORE.roofs`) of non-POI buildings with a flat roof (the renderer's rule: more than two storeys or a flat-roofed biome), at most `maxRoofFloors` storeys and 3 x 3, gets `walkRoof` and a `Climb` on a wall whose outside tile is reached open ground off gates, crossings, water and doors: `ladder` (downtown, industrial, harbor), `pipe` (old town, residential) or `vines` (elsewhere); `x, y` is the foot outside, `to` the roof tile inside. Flat neighbours within `roofGap` tiles and `roofStep` storeys of a chosen roof become walkable too (reached by jumping). Zip lines (`kind: "zipline"`, at most one per roof) run one way from a taller roof to a lower one `zipMin` to `zipMax` tiles away over nothing as tall as the lower end; `building` is the roof they land on.
  - *Secrets*: `stashesPerDistrict` stashes per district on reached open ground at least two tiles from any road, path or sidewalk (some on roofs, `level: 1`), the collectible spread over districts on roofs, in rooms and on the ground, and every `note` item once (preferring rooms). Never in a safe circle, on a gate, an exit or a kept tile. Stashes hold a loot roll (35% money, else `explore.loot` weighted most common first).
  - `explore.test.ts`: deterministic, the world check passes, every door wired both ways and reached from the start, every climb foot reached and every climb ending on a walkable flat roof, zip lines downhill, secrets placed as above.

`checkOpenWorld` (`src/check/open.ts`) checks the open area: everything in the start's unlocked districts reachable with the gates shut, everything after opening the gates the player reaches, each sealed district tight, the road graph connected with every door near a node, interiors wired both ways, spawns on open ground and vehicles on roads, and natural block supply against the demand estimate. `checkWorld` routes open worlds to it and checks the other areas with the progression search.

Determinism across browsers: nothing in `src/open/` uses transcendental `Math` functions, `**`, the clock or `Math.random` (`hygiene.test.ts`); golden world hashes in `open.test.ts` pin the output.

```bash
pnpm --filter @gen/worldgen exec tsx scripts/preview-open.ts all 1,2,3 /tmp/ow   # map PNGs of both fixtures, interiors, check report, timings
pnpm --filter @gen/worldgen exec tsx scripts/preview-open.ts all 1 /tmp/ow 3 islands   # the same, built with open.layout = islands (sky channels pale blue)
```

## Rules and gotchas

- Use the seeded `Rng` in `src/rng.ts`, never `Math.random`.
- Side-view required jumps stay within about 80% of `sideEnvelope` for the abilities the player holds at that point (`planWorld` computes them).
- A key or ability is placed before the gate that needs it.
- Decor is visual only. Generators currently emit about three times more than the renderer draws; the runtime's decor planner thins it.
- `WG_TRACE=1` makes `side_linear` print the chunk it picks for each beat.
