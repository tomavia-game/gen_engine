# Open worlds

The design for open-world games in gen_engine: one seamless world with clear missions and a final goal, in two sandbox families (city and survival) over one shared core. It is built and merged; the body describes the design, [Status](#status) says what each work package delivered and measured, and [As built](#as-built) lists where the build differs. It was written so that the work packages at the end could be built in parallel, which is why it names owners (W1, S1 and so on) throughout. The contracts it describes are already in `packages/spec` (listed in [Contracts](#contracts-in-packagesspec)); the two reference games are `packages/spec/src/fixtures/open_saltmarrow.ts` (city) and `open_sundered_vale.ts` (survival). Art is in [OPENWORLD-ASSETS.md](OPENWORLD-ASSETS.md).

Read first: [ARCHITECTURE.md](ARCHITECTURE.md), [SPEC.md](SPEC.md), `packages/sim/ARCHITECTURE.md`.

## Contents

1. [Boundary](#boundary)
2. [What the player experiences](#what-the-player-experiences)
3. [The world](#the-world)
4. [Simulation seams](#simulation-seams)
5. [Systems](#systems)
6. [Generation](#generation)
7. [Verification](#verification)
8. [Rendering, input and HUD](#rendering-input-and-hud)
9. [Art](#art)
10. [Mature content](#mature-content)
11. [Contracts in packages/spec](#contracts-in-packagesspec)
12. [Work packages](#work-packages)
13. [Risks and what to cut](#risks-and-what-to-cut)
14. [Decisions taken](#decisions-taken)

## Boundary

We emulate structure and mechanics that many games share: a seamless world, missions from givers, vehicles, a wanted level, gathering, crafting, building, a final goal. We never recreate a specific game. No name, character, map, mission, art or look of a real game appears in specs, prompts, fixtures, skills or any document a model reads. Pattern cards may cite reference games only in their internal `learnedFrom` field, as today. The protected-names list and `renameProtected` apply to every new text field (mission descriptions, district names, vehicle and faction names).

Every open-world code path is behind `spec.open`. A game without it parses, builds, plays and verifies exactly as before; the new fields on existing schemas are optional (not defaulted), so stored bundles and code that builds specs keep their shape.

## What the player experiences

### City sandbox: the first ten minutes

The reference is `open_saltmarrow` ("Saltmarrow After Dark").

1. **0:00** Title card, goal sentence ("Run Rook's six jobs across Saltmarrow, break the Nightjar Syndicate and defeat Madame Orrin..."), two intro lines. Play starts on foot outside the player's safehouse in the Old Quarter at dusk, a scooter parked beside it. The minimap shows the streets around; a gold mission marker pulses one block away at Rook's Garage. The guide line reads "Talk to Rook at Rook's Garage" with an on-screen waypoint.
2. **0:20** Walking teaches movement and sprint; pedestrians walk the sidewalks, a few cars pass. A hint offers `{interact}` to ride the scooter: the vehicle hint explains steering.
3. **1:00** At the marker the offer card opens: title "Wheels of Your Own", giver Rook, the description (what, where), the first step written by the engine ("Steal the courier van parked at Pier Four in Harbor Row"), the reward in chits plus "a pistol". Accept.
4. **1:30** The GPS route draws on the minimap to Pier Four. Driving there crosses into Harbor Row (district banner). Taking the van is theft: the Harbor Watch sees it, one star lights, the wanted hint explains how to lose them.
5. **3:00** One cruiser gives chase with siren. The player drives out of sight; stars flash, the search circle shows on the minimap; leaving it clears the star.
6. **4:30** Delivering the van to the garage completes the mission: "Mission passed", reward, the pistol joins the weapon wheel. Two new markers appear: Rook's next job and the Harbor Sprint activity; Benny's Courier Rounds unlock too.
7. **5:00 to 10:00** The player chooses: the next story job (pick up a crate, lose two stars, deliver), a race for money, or exploring. Dix's armory sells ammo and shotguns; the map screen shows discovered places, mission markers and the locked bridge to the Cinder Yards.

### City sandbox: across the game

Six story missions in the first design, ten in the reference game since the wave 2 fleshing out (R2), in three acts, each opening something: a weapon, a faction's goodwill, a district (the Cinder Yards bridge after The Witness), the tower (after Cut the Wires). Missions mix objective types so no two play alike: steal, escape, a side job and a purchase (A Place of Your Own), chase, a tail on foot (Follow the Money), a stealth delivery that fails if the Syndicate sees you (The Bribe File), escort, destroy under a timer, a choice at Gull Hall then a car tail to Pier Four and a fight there (The Ledger's Price), then a finale boss. Between them the city is a toy box: traffic to steal from, a wanted system that escalates through five ranks, two gangs whose hostility follows the player's choices, three repeatable activities that pay into weapons and cars. Length about 40 minutes; one save slot continues it.

### Survival sandbox: the first ten minutes

The reference is `open_sundered_vale` ("The Sundered Vale").

1. **0:00** Morning in Fennick's Clearing, a meadow district. Bramble the scarecrow stands at the home marker; the guide says "Talk to Bramble at Fennick's Clearing". Trees, grass and berry bushes surround the clearing.
2. **0:30** Bramble offers "First Light". Stage one: "Chop 3 oak logs" with a waypoint on the nearest oak. Hitting a tree shows a crack overlay and a progress ring; it falls and drops logs.
3. **2:00** "Make 8 planks": the crafting screen opens with `{craft}`; the planks recipe is highlighted as craftable. "Make a workbench", then "Place the workbench at your clearing" enters build mode with a ghost block that is green where it can go and red where it cannot (and why: "Too far", "Something is in the way").
4. **4:00** "Make a wooden pick at the workbench". The pick is used automatically on rock. The clock in the corner shows the afternoon; at 19:00 a hint warns that night is coming.
5. **5:00** "A Roof Before Dark": ten plank walls and a bed. If night falls first, gloomlings spawn outside light; torches and the clearing are safe. Sleeping in the bed skips to dawn and saves.
6. **10:00** "Stone and Fire" sends the player into Stonebarrow Hills to mine rock with the wooden pick; the map shows the Delve Mouth, sealed with a root-laced wall that a stone pick will break.

### Survival sandbox: across the game

A ladder of three tool tiers where each tier is also a key: wood mines stone, the stone pick breaks the Ironroot Seal into the Deepdelve (iron), the iron pick breaks the Ashstone Seal into the Ashfields (sunstone), the Sunkey crafted from sunstone and iron opens the Ember Spire and its boss. Nights get more dangerous as the player ventures further; the home base with its bed, torches and stations is the anchor. One side activity (light the clearing) unlocks an optional sword recipe. Since the wave 2 fleshing out (R2) the Vale also has hunger and warmth, a campfire to cook on, deer to hunt, a goat to tame for milk (Fire and Food, and the side mission A Goat for the Clearing), a fox pup and a pony to tame, wheat to grow, trout to fish, notes and sun coins hidden in the ruins, Ottoline as a medic companion after Into the Deepdelve, and three acts with calls and three endings. About 45 minutes.

### The core with any theme

`family: "core"` uses only the shared core: districts, points of interest, missions from givers, day and night, mounts or vehicles, saving. A fantasy kingdom with horses and a dragon at the end, a pirate archipelago with boats, a science fiction colony with hover-bikes. Themes come from biomes, vehicles' looks and text; the systems are the same.

### What "clear objectives" means on screen

The text-and-wayfinding work on the `fixing_text` branch already makes the engine compose each objective's instruction, a next-step guide and control hints, with a waypoint on the target (`QuestView.instruction`, `QuestView.target`, `GuideView`, `SimState.guide`). Open worlds keep that contract and add:

- **One active mission at a time** in the mission panel: title, the engine-written instruction for the current stage, a timer when there is one, the fail conditions in plain words (`QuestView.fails`), race progress.
- **The guide always names a place.** When the target is in another district, the instruction says so ("Drive to Pier Four in Harbor Row"); when it is behind a gate, the guide works back to what opens it ("Break the Ironroot Seal at Delve Mouth with a stone pick. You need a stone pick: make one at your workbench").
- **The waypoint is a world point and a route.** `ObjectiveTarget` stays a point in the current area; the HUD draws the road route to it on the minimap and an on-screen marker. Inside an interior, the target is the door out ("Leave the building").
- **Mission markers are always on the map** with an icon per kind (story, side, activity, finale) and the giver's name; the offer card states what, where and the reward before the player accepts.
- **Results are explicit.** "Mission passed" with the reward; "Mission failed: Ines was killed" with Retry (from the stage start) and Abandon.
- **How, how many and what next** (K1). `GuideView.how` says how to do the step with the control drawn for the device ("Walk up to Rook and press {interact}", "Hit it with {attack} until it breaks"); `GuideView.progress` is the live count ("1 of 3"); `GuideView.after` is the next line (the next stage, "That finishes Lights Out.", or in free roam the offered mission's first step). Every how line comes from `HOW_GUIDES` (`sim/src/guide/how.ts`), keyed by objective type, `gate:<kind>` or `step:<what>`, with an entry for every objective and gate kind; its verb is the verb the interact prompt shows (a giver reads "Talk to", a vehicle "Get in the <name>").
- **Long chains never lose the thread.** The guide starts from the tracked mission, else from the first unfinished mission of the story chain, so a chain of any length guides to its next mission rather than falling back to the win text.
- **Free roam.** `OpenView.todo` lists what there is to do now, nearest first (missions on offer by kind, shops selling something useful and affordable); `UiCommand` `track` chooses which offered mission the guide points at. Other systems add entries with `registerTodoSource` (`sim/src/open/tutorial/todo.ts`).
- **The first minutes teach the controls.** The tutorial system (`sim/src/open/tutorial/`, order 60) shows one lesson at a time in `OpenView.tutorial` (move, look, interact with the guide's person, the map, then driving and the wanted level, or gathering, crafting and building), each ended by doing it or after `LESSON_MAX` seconds so it never stalls, with a `lesson` event; `Injection.noTutorial` skips it. It also writes the plain reasons: who took you down and what it cost after a respawn, why night is dangerous and what keeps you safe, how to lose the law and when you have.
- **Offers do not hide the next step.** A giver's dialogue plays once per opening, then the offer card opens directly; a declined giver offers again on the next visit; a giver asked during another mission says when they will have work.

Every new objective type has an instruction template and a target rule (in [Missions](#missions)), so the composer can describe and locate all of them.

**Checks that keep the text honest** (K1). `packages/verify/src/open/consistency.ts` reports a giver's dialogue that promises a step, destination or quest item their missions do not have (`open.dialogue_promise`), a block that drops a tool or weapon (`open.drop_tool`), a collect, deliver or gather count the world cannot supply (`open.count_unmet`) and a choice objective whose flag no dialogue choice sets (`open.choice_unset`); each has a pure fix helper (`fixFor`, `applyFix`). The comprehension check in the text pass does not hand the tester the guide line: it asks about the opening from the title, intro, marker label and first conversation, and about every story mission (at most eight, in one call) from its marker, offer card and the giver's words at that point.

## The world

### Shape and scale

An open-world game has one seamless **open area** plus small separate areas for interiors and special regions.

- **Districts.** Every spec region with layout `top_open` is a district of the open area. A district keeps everything a region has (biome, palette, difficulty, enemy mix, landmarks, connections and gates, intro banner) and adds `district` settings: style, density, traffic and pedestrian tiers, water, safety and turf faction. Existing region-based logic keeps working: `reach` and `clear` objectives, the `enter_region` trigger and the `in_region` condition all use the district under the player.
- **Other regions** of an open-world game (`top_interior`, `top_dungeon`, `top_arena`) are separate small areas entered through a door in the district they connect to: a tower, a cave mouth, a bunker.
- **Size.** `open.size` S, M, L gives 192, 256 or 320 tiles per side (`OPEN.size`). On foot at about 6 tiles per second an M world takes about 45 seconds to cross; a car at 16 takes about 16. That is deliberately compact: a dense world that a 30 to 45 minute browser game can fill, not an empty one.
- **Coordinates** are those of `world.ts`: tiles, x right, y down (south). The 3D renderer maps (x, y) to the ground plane and adds height.

The open area is an ordinary `Area` with `layout: "top_open"` and an `open: OpenArea` block (`packages/spec/src/world.ts`):

| Field | What |
|---|---|
| `chunk` | 32: streaming, decor and renderer meshes are grouped by 32 x 32 tile chunks |
| `districts`, `districtMap`, `districtCell` | District info and an 8 x 8 tile cell map of which district each cell belongs to; `districtAt(area, x, y)` |
| `roads` | Road graph: nodes and edges (street, avenue, path, water lane) with widths |
| `pois` | Points of interest: every landmark, with kind, position, district, door and interior |
| `buildings` | Footprints with floors and facade and roof slots, for the 3D renderer |
| `block` | Block layer: per tile, 0 or an index into `BuiltWorld.blocks` |
| `elev` | Visual ground height per tile; the sim ignores it |
| `chunkSpawns`, `chunkDecor` | Indexes of spawns and decor per chunk |
| `safe` | Safe circles (home, towns) where nothing hostile spawns |

Interior areas carry `parent` (the open area's id) so the map and the guide know where they are.

### Generation from (spec, seed)

`buildWorld` routes every `top_open` region of a spec into one call of the open-world generator (W1, `packages/worldgen/src/open/`), which writes the open area with id `"open"` (its `regionId` is the start district). Other regions use their layout's generator as today; a region connected from a district gets a door there. Steps, each with its own forked RNG (`rng.fork("districts")` and so on):

1. **Size and border.** N = `OPEN.size[size]`. A 4-tile outer ring of impassable terrain (sea, cliffs or dense forest by the edge districts' biome) bounds the world.
2. **District layout.** Build the connection graph of districts. Place seeds by a seeded force-directed layout (200 iterations, connected districts attract, all repel, start district pulled toward the centre), weights by size (S 1, M 1.6, L 2.4). Assign each 8 x 8 cell to a district by a power diagram (min of distance squared minus weight), then adjust weights for 8 rounds until each district's share is within 10% of its target. Make each district contiguous (orphan cells join their largest neighbour). Check that every spec connection is between adjacent districts; if not, retry with the next seed fork (up to 8), then fall back to a road corridor through the district between them.
3. **Terrain.** Elevation is fractal value noise from integer hashing (3 octaves), scaled by style (flat for downtown, rolling for wilds, high for highlands). Where neighbouring heights differ by more than `OPEN.maxStep`, the tile becomes a Solid cliff. Water per district: `river` is a noise-perturbed polyline across the district 3 to 5 tiles wide; `lake` a thresholded noise blob; `coast` water along the district's map edge. Ground materials come from the district's biome (`terrain:<biome>:floor`, `path`).
4. **Seals.** A district with a gated incoming connection is sealed along its whole border: river, cliff or wall by biome, with exactly one crossing at the border with the gated neighbour. The crossing matches the gate: a door object for key, flag, quest, boss and rep gates (a lifting bridge for flags over water); a wall of seal blocks three thick for `tool` gates, using the spec's seal block whose `tool` and `tier` match the gate (W1 creates a default seal block when the spec has none); a water channel for `vehicle` gates (boat or hover). Ungated neighbours are open to each other along roads and open ground.
5. **Roads.** Arterials connect district centres along connections and to crossings, routed by A* over a cost grid (slope and water expensive, cliffs blocked; water crossings become bridges). Urban styles (downtown, residential, industrial, harbor, oldtown, village) are subdivided by a seeded binary space partition of the district's bounding box, clipped to its cells: block sizes by style and density (downtown 16 to 20 tiles, residential 22 to 28, oldtown irregular with narrower streets), street and avenue widths from `OPEN.road`, a sidewalk ring. Natural styles get paths: a minimum spanning tree over points of interest and crossings plus 20% extra edges, carved 2 wide. The road graph is extracted from the carved centrelines (nodes at junctions and bends).
6. **Lots and buildings.** City blocks are cut into lots along their frontage; each lot gets a building inset by sidewalk and yard (yards by style), floors by style (downtown 4 to 12, oldtown 2 to 4, residential 1 to 2, industrial 1 to 3 with large footprints). Footprints are Solid tiles; each becomes a `Building` with facade and roof slots. Lower density turns some blocks into parks and plazas.
7. **Points of interest.** Each landmark of a district gets a site: in towns a building on an arterial (its door faces the street), in the wilds a clearing beside a path (radius 6, kept free of blocks). `poi` kind decides services and icon. Landmarks with `interior: true` get a small interior area generated by `top_interior` (room shell, furniture decor by POI kind: a clinic's beds and a bar's tables along the side walls, a shop's counter, a station's lockers and a workshop's benches on the back wall, a safehouse's home pieces, each a room-piece slot `prop:<biome>:furniture:<place>`; the door back as a gap in the bottom wall with no door card, which the 3D view's cut-away would stand in the room); anchors `door:<poi>` in the open area and `from:open` inside. The `open.home` landmark is where play starts and gets a safe circle. The `start` anchor is set after spawns and decor (`start.ts`): a tile 3 to 5 steps from the home door (gates closed), open on three sides, clear of the entrance, every spawn and standing decor, off the road when it can be, nearest the first mission's giver, so the player does not start facing the door they came out of or on top of the giver.
8. **Blocks** (games with blocks). For each block with `abundance > 0`, scatter it on free natural ground of its districts at `BLOCKS.density[abundance]`: trees by Poisson-disc (minimum spacing 1.5) modulated by a forest noise field, rock and ore in clusters (3 to 8, ore near cliffs and high ground), plants scattered. Roads, POI clearings and crossings stay clear. Solid blocks set Solid tiles; plants and lights leave the tile walkable. Then a supply pass guarantees at least three times the items that recipes and objectives need (V1's static estimate), adding clusters near the district centre where short.
9. **Spawns.** NPCs at their landmarks; authored objects; parked vehicles along streets (half of `AMBIENT.cars[traffic]` per district, of the vehicles allowed there) and the `startVehicle` at home, `owned`; faction camps in turf districts (groups of 3 to 5 members, `faction` prop) and raider camps in the wilds. Ambient enemies, traffic and pedestrians are not spawns: the sim creates them near the player.
10. **Decor** per chunk within a budget (60 per chunk): street lights every 8 tiles along roads (with `light`), signs, benches, hydrants by style; natural scatter by biome between blocks. Emitted once into `decor` with `chunkDecor` indexes; the renderers' decor planners keep thinning as today.
11. **Check** (`checkOpenWorld`, W1): see [World check](#world-check).

Costs on an M world (65,536 tiles): noise and materials linear, the power diagram on 1,024 cells, a few dozen A* searches, Poisson sampling linear. The target is under 300 ms in Node and under `OPEN.genBudgetMs` (1.5 s) on a mid-range phone; W1's test asserts the Node figure for both fixtures.

**Determinism across browsers.** The world the bots verified in Node must be the world Safari and Chrome build. JavaScript's `Math.sin`, `cos`, `exp`, `pow` and `log` are not guaranteed to return the same bits in every engine. Everything in world generation that decides a tile, a spawn or a building uses integer hashing, `+ - * /`, `Math.sqrt` (correctly rounded everywhere), `Math.floor` and polynomial smoothing only. W1 adds a lint-style test that fails if `src/open/` calls a transcendental `Math` function, and golden hashes of both fixtures' worlds so any change is deliberate.

### Streaming in the simulation

The sim keeps one collision grid for the whole open area (a typed copy of `tiles`, about 100 KB to 400 KB) but only **live entities near the player** (S1, `packages/sim/src/open/core/`):

- On loading the open area, `loadArea` spawns nothing (the core skips spawns for areas with `open`) and calls the open systems' `load` hook. Every 15 ticks the core computes the chunks within `OPEN.activeRadius` (48 tiles) of the player and instantiates their spawns that are not gone and not live; entities further than `OPEN.despawnRadius` (64) are stored and removed. The hysteresis band stops flicker.
- What is stored: killed or collected spawns are in the area memory's `gone` list as today; objects keep their state in `objs`; vehicles the player moved or owns are kept in the vehicle system's data as dynamic spawns and streamed the same way; mission entities (spawned by a stage's begin actions) and escorts are pinned live until their stage ends.
- Ambient spawners (enemies by district and time, traffic, pedestrians, pursuers) run within the same radius and stop before `OPEN.maxEntities` (220).
- The spatial hash and the room grid are sized for the open area once; there are no rooms in the open area. Interiors are ordinary small areas: entering one is an area transition through the existing `transition` mode, so the world outside is unloaded and rebuilt from memory on return.
- Budget: an open-world tick should cost at most 0.3 ms in Node with 220 live entities (about 3,300 ticks per second), which is what makes bot verification affordable (see [Verification](#verification)).

### Streaming in the renderers

Both renderers build terrain per chunk. R1 (3D) keeps chunks within a draw radius (96 tiles on high quality, 64 on low), builds at most one chunk per frame within a 3 ms slice, and disposes chunks beyond the radius plus one (LRU of about 40). Distance fog hides the edge. R2 (2D) caches each chunk's ground, roads and static blocks into a render texture and draws only what the viewport shows. Both rebuild only the affected chunk when `state.open.edits.rev` changes.

### Memory and time budgets

| Item | Budget |
|---|---|
| World generation, M, phone | under 1.5 s (Node under 300 ms) |
| World arrays, M | under 4 MB (tiles, materials, floor, block, elev, district map) |
| Live entities | at most 220 |
| Sim tick, Node | at most 0.3 ms |
| 3D frame, mid-range phone | 16.6 ms at low quality: under 120 draw calls, under 150k triangles, at most 8 dynamic lights |
| Textures, 3D | under 96 MB on low quality, mipmapped, chunk textures shared through atlases |
| Save in local storage | under 1 MB per game (edits capped by `BLOCKS.maxEdits`) |

## Simulation seams

The simulation work is split across five packages (S1 to S5). To keep them out of each other's files, this branch adds a seam (`packages/sim/src/open/`):

- **`systems.ts`**: `OpenSystem` with hooks `load`, `prePlayer` (return true to skip the on-foot controller and interact pass, for driving), `entity` (update kinds the core does not know: `vehicle`, `ped`), `world` (after movement and contact damage, before rules and quests), `sync` (fill `state.open`), `ui` (consume UI commands) and `inject`. `registerOpenSystem` keeps them ordered: core 0, vehicles 10, crime 20, survival 30, missions 40, ambient 50. Saved data lives under `g.d.ow[<system id>]` (`owData`). The core calls the hooks only when `spec.open` is set.
- **`impls.ts`**: implementation tables for the new vocabulary tables (`VEHICLE_KIND_IMPLS`, `FACTION_KIND_IMPLS`, `POI_KIND_IMPLS`, `BLOCK_KIND_IMPLS`, `TOOL_KIND_IMPLS`, `MISSION_FAIL_IMPLS`), already checked by `coverage.test.ts`.
- **`register.ts`**: one import line per system. New ids in existing tables (objectives, triggers, conditions, actions, gates, item kinds, object types, weapon kinds) are added to the core tables with `Object.assign(OBJECTIVE_IMPLS, {...})` from each system's own `register.ts`. Nobody edits `logic/index.ts`, `logic/quests.ts`, `objects/index.ts`, `game.ts` or `area.ts` for registration.

Each system then lives in its own folder: `open/core`, `open/vehicles` (with ambient traffic and pedestrians), `open/crime` (wanted, factions, arsenal, money), `open/survival`, `open/missions`.

## Systems

Each system lists its data in the spec, its rules in the sim, what it shows (state and events), its tuning table and its fairness rules. Tiers and small counts are in specs; numbers are in `packages/spec/src/tuning.ts`.

### Clock, day and night, spawning (S1)

- **Data.** `open.clock`: `dayLength` tier, `startHour`, `nights` (0 calm to 5 deadly), `sleep`. Region enemy mixes gain `when: "day" | "night" | "any"`. District `safe`; POI safe circles.
- **Rules.** The clock advances with play time (`CLOCK.dayLength` seconds per day). Phases: dawn 5, day 7, dusk 18, night 20. Lighting follows the phase in districts (interiors keep their own). Ambient enemies spawn per district from its mix and `when`, density from difficulty, in a ring 30 to 46 tiles from the player, outside safe circles and lit radii; night-only enemies are capped by `CLOCK.nightCap[nights]` and despawn at dawn out of sight. Sleeping (bed or safehouse, no enemy within 12 tiles) enters mode `sleep`, runs the clock to 07:00 over `CLOCK.sleepSeconds`, heals, sets the respawn point and emits `save`.
- **State and events.** `state.open.clock` (hour, day, phase, sun 0..1); `clock` event on phase change; triggers `time_of_day`, `night_began`, `day_began`; conditions `hour`, `night`; action `set_time`.
- **Fairness.** A dusk warning before a dangerous night (hint and HUD clock pulse): at least `CLOCK.duskWarning` seconds ahead, and early enough to walk back to the nearest shelter (home, a bed or a placed light; `core/night.ts`, at most `CLOCK.warnMax`). It names that shelter, and from then until the player gets there (before dark, that shelter, not a lamp on the way) the guide sends them there before the mission step, then offers a bed near it; once there, the step stands again for the rest of the night (`guide/night.ts`). Nothing hostile spawns within `OPEN_FAIR.minSpawnDistance`, on screen, or within `hostileClear` (the view radius plus `OPEN_FAIR.hostileEdge`, past the overhead camera's far corner on a phone held sideways, so out of sight in all three cameras; `core/safety.ts`), nor within `OPEN_FAIR.safeRadius` of a safehouse, bed or home, nor for `OPEN_FAIR.respawnGrace` after a respawn.

### Map, minimap, discovery, markers (S1, drawn by U1)

- **Data.** Landmarks with `poi`; `open.map` (`explore` or `full`); actions `mark`, `unmark`.
- **Rules.** Chunks within view are marked explored (a bitset, base64 in `state.open.explored`); points of interest within `OPEN.discoverRadius` are discovered (`discover` event, toast); reaching a `tower` reveals `OPEN.towerReveal` around it. Markers are composed each sync: available missions at their giver (icon by mission kind), the active objective's target (pinned), the waypoint (pinned), discovered POIs, owned vehicles, the home, pursuers when wanted, race checkpoints. A route is not in the sim: the HUD computes it over `OpenArea.roads` with A* (cheap, a few hundred nodes).
- **State.** `state.open.markers`, `waypoint`, `explored`; `UiCommand` `waypoint`.

### Vehicles and mounts (S2)

- **Data.** `vehicles[]`: kind (`VEHICLE_KINDS`: car, fast_car, heavy, bike, mount, cart, boat, hover), look, `speed`, `handling`, `toughness` tiers, seats, mounted `weapon`, `siren`, `traffic` commonness, `regions`, `price` tier. `open.startVehicle`. Item kind `vehicle` (ownership). Ability `hotwire` (take vehicles you do not own). Gate kind `vehicle`. Spawns of kind `vehicle`.
- **Rules.** A vehicle is an entity of kind `vehicle`. Interact within `VEHICLE.enterRange` gets in (a short animation lock), Interact again gets out to the nearest free side. With a person or object also in reach the nearer one takes the press, and only that one shows the prompt. Taking a vehicle with a driver ejects them (a crime, `theft`), and needs `hotwire` unless owned. Taking a car is one theft: getting back into a car the player already took is not another. A pursuit car the player takes leaves the chase (no siren, not counted or marked as a pursuer). A vehicle a mission or job gives is parked at the kerb of the nearest lane long enough to park on, facing along it, so a van given at the end of a pier waits on the street the pier leaves from (`kerbSpot`). Driving is **direction steering**: the stick (already camera-relative, see [Input](#input)) says where to go; the vehicle turns toward it at `VEHICLE.turnRate[handling]` scaled by speed, accelerates by stick magnitude toward `topSpeed[speed] * kind.speed`, reverses when the stick points more than 135 degrees behind; Dash is a handbrake that cuts grip for drifts; sideways velocity decays by `grip[handling]`. Collision uses the core `moveBody` sweep with a square collider of the vehicle's width (rotated boxes are not needed at these speeds; streets are at least 4 wide). Movement masks by kind: boats only on Water, hover on both, mounts hop `Low` tiles and never ram. Impacts above `crashSpeed` damage the vehicle; hitting walkers above `ramSpeed` damages them. At 0 hp a vehicle burns for `VEHICLE.wreckDelay` seconds (`Flag.Wrecking`, fire telegraph) then explodes. The player drives with weapons: Attack fires the mounted weapon if any, otherwise the current arsenal gun sideways toward the aim (drive-by), handled by S3 using the vehicle state.
- **State and events.** `state.open.vehicle` (`VehicleView`); `Flag.Driving` on the player and the vehicle; `Flag.Owned`, `Flag.Siren`; events `vehicle` (enter, exit, wreck, horn, siren, skid) and `crash`; triggers `vehicle_entered`, `vehicle_wrecked`; condition `in_vehicle`; actions `give_vehicle`, `spawn_vehicle`.
- **Tuning.** `VEHICLE`.
- **Fairness.** Wreck delay well above `FAIR.minTell`; exiting is always possible while burning; enemy vehicles telegraph a ram (headlight flash, horn, a line telegraph) at least `OPEN_FAIR.ramTell` before accelerating at the player; mission vehicles that get stuck are reset to the nearest road node after 5 seconds without progress (rocking back and forth against a wall is not progress: only coming nearer the next point of the route than before is). Cars on a route (a tail target, a fleeing chase car) brake for a sharp corner and count its point reached only near it, so they do not run wide into buildings or water; knocked off their leg by more than a lane they aim a little ahead of the nearest point of the leg instead of cutting across the inside corner; and they keep a tile's gap behind the player's car or the player on foot in their way and, after `AMBIENT.passAfter` with the player standing still, pull out and pass on the side with room. Pursuers still ram, after their announced telegraph.

### Traffic and pedestrians (S2)

- **Data.** District `traffic` and `peds` tiers; `peds[]` looks with regions; vehicles' `traffic` commonness.
- **Rules.** Traffic spawns on road edges in the ring around the player up to `AMBIENT.cars[traffic]`, follows the road graph at `VEHICLE.trafficSpeed` of its top speed in the right-hand lane offset, picks turns at nodes by a seeded choice, stops for obstacles ahead (a ray of 4 tiles), honks after 2 seconds blocked, gives up after `AMBIENT.giveUp` seconds (turns round in view, is replaced out of sight, and stops counting toward the cap), avoids dead ends, and despawns beyond `AMBIENT.despawn` out of sight. Pedestrians (`ped` entities) wander sidewalks and paths between nodes, flee from violence within `AMBIENT.fleeRadius`, and act as witnesses for crimes. Neither is ever needed for progress; both never spawn on screen.
- **Tuning.** `AMBIENT`.

### Life: bystanders, barks, companions, street events (L1)

- **Data.** `open.life` (`talk`, `rob`, `events` tier, `eventKinds`, `companions` with npc, role, weapon and `after`); `Ped.lines` and `Ped.nerve`; `Npc.barks` (conditions and a line). Without `open.life` and without barks nothing below runs, draws a random number or adds saved data.
- **Bystanders.** The pedestrian the player faces within `LIFE.talkReach` is `state.open.nearby` with engine-written acts; Interact does the first, the `act` command any. Talking stops them and shows one of their lines (engine small talk without lines) for `LIFE.saySeconds`. They answer the player's standing: at two stars they recognise the player and back off (callers phone it in); in the turf of a faction hostile to the player they refuse; in a friendly one they sometimes say so. The player's melee hits them as the assault the crime system already knows. Their `nerve` (or `LIFE.fightBack` when unwritten) decides what they do about a hit, a shot or a hold-up: run, fight back with a telegraphed punch, or phone the law, who learn of the crime after `WANTED.reportDelay` whether or not the caller still sees the player. Shots fired near them make those in front cower; a wreck sends them running. Robbing (`rob`) is a theft the witnesses report and pays `LIFE.robMoney` after `LIFE.robSeconds` held up close.
- **Barks.** A named character within `LIFE.barkRange` and in line of sight says the first bark whose conditions hold, at most every `LIFE.barkEvery` seconds, turning to the player. The world does not tick during dialogue, menus and cutscenes, so no bark interrupts one.
- **Companions.** `recruit` makes the NPC's own entity follow (flag `Ally`, neutral team: the player cannot hurt them, they commit no crime the player is blamed for). They catch up, ride in the player's vehicle while seats are free, fight hostiles to the player, go down at 0 health and get up after `LIFE.downSeconds` out of combat (or when helped), and regroup out of sight beyond `LIFE.regroup`. Roles: fighter, medic (heals the player out of combat), gunner (also shoots from the passenger seat). Orders through `act`: "wait", "follow", "dismiss". With `Companion.after` done, facing them offers "Ask X to come along". Condition `has_companion`. Saved in `ow.life`.
- **Street events.** One at a time from `eventKinds`, every `LIFE.eventEvery[events]` seconds after `LIFE.eventQuiet`, at least `LIFE.eventMin` tiles away and out of sight, never in a safe place or during an escort, tail, chase, race or timed stage; ends after `LIFE.eventSeconds`. Kinds: mugging (stop the thief), ambush (fight off or escape), supply_drop (reach the crate before rivals), trader (buys one thing no shop sells), stranded (take someone to a named place). Each has a card, a pinned marker, `world_event` events and a reward; never needed for progress. Action `world_event`, injection `worldEvent`.
- **State and events.** `state.open.nearby`, `.companions`, `.event`; `EntityView.say`; events `say`, `companion`, `world_event`.
- **Tuning.** `LIFE`.
- **Fairness.** Event hostiles pass `hostileSpawnOk`, have no faction (stopping them is no crime or reputation cost) and are announced by the card the moment the event starts; a bystander's punch has a `FAIR.minTell` telegraph.

### Wanted level and factions (S3)

- **Data.** `factions[]` (kind from `FACTION_KINDS`: law, gang, crew, raiders, guild), members (enemy ids), vehicles, turf districts, starting attitude, law `ranks` per star, rivals. `open.wanted`: law faction, max stars, heat tier. Enemy and NPC `faction`. District `turf`. Mission `rep` rewards.
- **Rules.** Crimes (`CRIMES`: assault, theft, vandalism, murder, vehicle, trespass, and attacking the law) add heat `WANTED.heat[crime] * heatMul[heat]` when seen by a law member, or after `WANTED.reportDelay` by a pedestrian witness within `witnessRadius` who still sees the player (a car theft is reported whatever the witness sees by then: nobody drives out of sight in three seconds). A mission's steal target whose mission text names the law faction (or the police) is watched: taking it is known at once and is at least one star. One star per 1.0 heat, up to `max`, rising at most one star per crime and per `WANTED.riseGap` seconds (heat beyond the next star waits and raises it a star at a time only while the law still sees the player; escaping clears it), so every star between shows. Each star level spawns the faction's rank for that star (the highest rank at or below the level): foot units up to `WANTED.foot[stars]`, cars with crews up to `WANTED.cars[stars]` (one per `WANTED.carEvery`, sirens on, on the map), spawned `WANTED.spawnMin..spawnMax` tiles away and past every camera's far corner (`OPEN_FAIR.hostileEdge` beyond the view), driving pursuit AI along roads. While any pursuer sees the player the escape timer resets; out of sight and out of the search circle (`searchRadius[stars]` around the last seen point), it counts to `WANTED.escape[stars]` and drops one star. A garage clears the wanted level for a price. Law members ignore the player at 0 stars.
  Reputation per faction runs -100 to 100: start from attitude (hostile -50, neutral 0, friendly 50), change by `FACTION.assault` and `kill` and by mission rewards in tiers (`repTier`). Attitude: hostile below -30, friendly above 30. The AI kernel gets one gate: an enemy whose faction is not hostile is drawn `Flag.Neutral`, wanders or guards its post and skips its archetype until provoked (hit, or its faction turns hostile). Two exceptions make the people a mission sends the player to fight actually fight: foes a defeat stage spawns are hostile whatever their faction thinks, and members posted in a special region (the boss's tower, a dungeon: an area of its own, not a district or a building of one) are hostile unless their faction is friendly, so a tower of the law's officers does not stand idle at zero stars. Rival factions attack each other on sight in turf districts.
- **State and events.** `state.open.wanted`, `state.open.rep`; `Flag.Pursuing`; events `wanted`, `crime`, `rep`; triggers `wanted_changed`, `crime`, `rep_reached`; conditions `wanted`, `rep`; actions `add_wanted`, `clear_wanted`, `add_rep`; gate `rep`.
- **Tuning.** `WANTED`, `FACTION`.
- **Fairness.** No heat for `WANTED.respawnGrace` after respawning; pursuers spawn off screen; enforcers use ordinary archetypes, so every shot has a telegraph and projectile speed caps apply; mission stages that add wanted levels as a scripted chase (`add_wanted` in begin actions) never exceed `max`.

### Weapons, ammo and the arsenal (S3)

- **Data.** `open.arsenal`; weapon `ammo` (item id) and `mag` tier; weapon kinds `ranged_auto` (hold to fire), `ranged_spray` (cone while held); item kind `ammo` (ref weapon, n pickup tier).
- **Rules.** With `open.arsenal`, picking up a weapon item adds it to the wheel (at most `ARSENAL.maxWeapons`) instead of replacing the primary; the primary button fires the current wheel weapon; secondary and special keep their slots (for example a melee and a thrown bomb). `Next` and `Prev` cycle; the HUD wheel sends `select_weapon`. A weapon with `ammo` has a magazine (`ARSENAL.mag[mag]`) refilled from the reserve on `Reload` or when empty (`ARSENAL.reload[speed]` seconds); ammo pickups add `ARSENAL.pickup[n]` rounds. An empty gun falls back to the melee secondary so the player is never weaponless. `ranged_auto` fires `ARSENAL.autoRate[speed]` shots per second while held.
- **State and events.** `state.open.arsenal`; `weapon` event (switch, reload, reloaded, empty, pickup).
- **Tuning.** `ARSENAL`.
- **Fairness.** Shops always stock ammo for every gun they sell; enemies with guns drop matching ammo with some chance; missions that need a gun give one (compile checks). Each gun has one ammo item: compile merges ammo items that name the same gun into the one the player can buy (`compile/open/ammo.ts`), and a gun a mission hands out whose rounds nothing else gives comes with them. Verify fails `open.ammo_split` (two ammo items for one gun) and `open.ammo_unsourced` (a gun the player can get whose ammo nothing gives, or only a later mission gives).

### Economy and shops (S3)

- **Data.** `progression.currency`; NPC shops (prices are written as tiers in authoring and compiled to `ECONOMY.price`); vehicle `price`; item kind `vehicle` sold at garages; mission `reward` tier; `open.deathCost`.
- **Rules.** Missions pay `ECONOMY.reward[tier]` on completion; enemies drop `ECONOMY.drop[toughness]` in turf districts; falling costs `ECONOMY.deathCost[deathCost]` percent. Garage objects repair the vehicle driven in and clear wanted for `price[2]`; driving in with the vehicle a mission just finished in is the hand-over, not a service: no repair, no charge, until the player leaves. Buying a vehicle item parks the vehicle outside, owned.
- **State and events.** `state.open.money`, `money` event, action `give_money`.
- **Fairness.** Anything on the critical path is affordable from story rewards alone (V1 checks).

### Side jobs, property and the law's arrests (C1, `packages/sim/src/open/city/`)

- **Data.** `spec.jobs` (kind taxi, courier, vigilante, bounty or rampage; its vehicle, its place, a landmark of POI kind `job`; the faction it works for or against; the target enemy; pay as a tier), `spec.properties` (a landmark of POI kind `property`, price and income tiers, `safehouse`, a parked `vehicle`), item kind `armor` (`n` is its tier). Objectives `job` (n fares, deliveries or targets of a job) and `buy`, triggers `job_done` and `property_bought`, condition `owns`, action `give_property`.
- **Side jobs.** Standing within `JOBS.offerRange` of a job's place (or sitting in its vehicle, for a job without one) offers it; the `job` command starts and stops it. A driving job gives its vehicle at the kerb of its place. Each step has an engine-written instruction and target: a taxi fare waits at a kerb out of sight and rides `JOBS.routeMin` to `routeMax` tiles by road; a courier loads `JOBS.courierLoad` parcels at the depot and delivers each to a marked door; vigilante and bounty targets appear `JOBS.targetMin` (bounty `bountyMin` to `bountyMax`) tiles away, hostile, in reachable districts; a rampage keeps `JOBS.rampageAlive` members of a faction coming for `JOBS.rampageSeconds`. Timed steps use `missionTimer` on the road route plus `JOBS.slackPer100`. Each one done pays `JOBS.pay[pay]` times `1 + JOBS.streak` per earlier one in the run and fires `job_done`. Jobs send the player only into districts reachable now; a crossing that either district lists with a gate counts as closed both ways until the gate opens (`reachableDistricts`). A run ends on Stop, a failed step, `JOBS.outSeconds` out of the vehicle, a fall, an arrest, or taking a mission (missions and jobs never run together, except a stage that asks for this job or for a purchase).
- **Property.** At a door within `PROPERTY.near` the place is offered for `PROPERTY.price[price]`; `buy_property` takes the money. Owned: a respawn point and a spawn veto when `safehouse`, every visit heals and makes a save point, the vehicle is parked outside, and `PROPERTY.income[income]` is banked each in-game day up to `PROPERTY.holdDays` days and paid on the next visit.
- **Selling.** `shop_sell` sells to the open shop at `PROPERTY.sellShare` of its price there (else of the cheapest shop price, else of `ECONOMY.reward[1]`); never quest items, keys, the currency, ownership items, weapons, ammo, armour or the last tool of a tool kind (`sellOffers`, shared with the HUD's Sell tab).
- **Armour.** Worn when picked up or bought: `PROPERTY.armor[n]` of max health in points that take damage first and never regenerate; lost on a fall or an arrest.
- **Busted.** At 1 to `PROPERTY.bustMaxStars` stars a player on foot is arrested instead of falling when the law's hit would drop them, or when an enforcer stands within `PROPERTY.bustRange` for `PROPERTY.bustSeconds` while they do not attack. Until the player attacks someone (for `PROPERTY.bustSeconds` after an attack), law pursuers who see a player on foot at those levels walk up to make the arrest instead of shooting. The arrest costs `PROPERTY.bustedShare` of the death cost, keeps every item, ends the job, clears the wanted level and wakes the player at the nearest station or respawn point through the core's respawn (with its grace). Above that, or in a vehicle, the law fights as before.
- **State and events.** `state.open.job` (offer or running: instruction, target, clock, tally), `state.open.properties`, `PlayerView.armor`, map markers for places for sale, owned places and job places; events `job`, `property`, `sell`, `busted`.
- **Off unless used.** A game without jobs, properties or armour items creates no city data, views or arrests; selling works in every open world.
- **Checks.** `city.job_invalid`, `city.property_invalid`, `city.buy_unaffordable` (`packages/verify/src/open/city.ts`); the bot's skills start jobs where they are offered and buy property once the money is there.

### Resources, blocks and tools (S4)

- **Data.** `blocks[]`: kind (`BLOCK_KINDS`: tree, plant, rock, ore, soil, built, station, light, seal), look, `tool`, `tier`, `hardness`, drops, placing `item`, natural regions and `abundance`, `solid`, `light`, optional `object` (a placed bed or storage is that object). Item kinds `tool` (ref tool kind, n tier), `block` (ref block id), `material`. Gate kind `tool`.
- **Rules.** Mining needs no new button: S4 watches the player's melee swing (`g.d.pl.swing`) each tick from its `world` hook and, if the swing's shape covers a block tile within `BLOCKS.reach`, applies one hit. Holding Attack keeps swinging at the weapon's own rate (melee repeats while held in open worlds only; regional melee stays tap-for-combo). Hits needed: `blockHits(hardness, tier, toolTier, rightTool)`; the best tool held of the right kind is used automatically; too low a tier shows "Needs a stone pick" once. A mined block clears the tile (Solid to Empty), drops its items as pickups that fly to the player, fires `block_mined`, and is recorded as an edit. Edits are per area, capped at `BLOCKS.maxEdits` (beyond it the oldest mined natural blocks grow back out of sight). A player whose first weapon does not swing (a bow or a gun) mines with bare hands: Attack with a block in front and the pointer on or near it is a hand swing instead of a shot (`handAtBlock`), so a game that hands out a hunting bow first can still fell its first tree.
- **State and events.** `state.open.edits` (flat triples and a revision); `block` event (hit with progress, mined, placed); `Sim.blockAt`.
- **Tuning.** `BLOCKS`.

### Crafting (S4)

- **Data.** `recipes[]`: output item and count, up to four inputs with counts, `station` (a block id of kind station, or none), `known`. Item kind `blueprint` and action `unlock_recipe` teach unknown recipes.
- **Rules.** `UiCommand` `craft` takes the inputs and gives the output if every input is held and, for a station recipe, a placed station block is within `BLOCKS.stationReach`. Crafting is instant (the HUD animates it). The crafting menu (`menu: "craft"`) freezes the world.
- **State and events.** `state.open.recipes` (each with `can`, `station`, `near`); `craft` event; trigger `crafted`; condition `knows_recipe`; objective `craft`.

### Building and mining (S4)

- **Rules.** `UiCommand` `build` with a block item enters build mode (`build` with "" leaves it). The target cell is `InputFrame.cursor` (mouse or touch point, set by the input layer) or the cell in front of the player; it must be within `BLOCKS.reach`, empty, not under an entity, and not in a road or a POI door. Attack places (`BLOCKS.placeCooldown`), Secondary mines. Placing a solid block sets Solid; placing a block with `object` also creates that object; `block_placed` fires. Build objectives count placements within `BLOCKS.homeRadius` of the home POI (or of the objective's `to` landmark) during the stage.
- **State.** `state.open.build` (item, block, cell, ok, why).
- **Fairness.** The player can never wall themselves in: a placement that would leave the player's tile with no walkable neighbour is refused ("You would be stuck").

### Needs, food, animals, crops and fishing (V1)

- **Rules.** Optional and off unless the spec uses them (`packages/sim/src/open/wild/`). `open.needs` sets hunger and warmth tiers: they drain over time (warmth only at night or in a cold biome, and refills by a lit light block), warn when low and starve health down to a floor, never to death. Items of kind `food` are eaten (the `eat` command, the quick slot) for their tier; cooking is a recipe at a station. `spec.creatures` lists animals: `prey` (hunted for drops, flees), `herd`, `pet` and `steed` (tamed by feeding their `food`; a herd animal gives its `gives` item each day, a pet follows and fights, a steed becomes its mount `vehicle`), and `fish` (caught with a tool of kind `rod` facing water; a POI of kind `fishing` bites sooner). An item of kind `seed` plants its `ref` crop block, which grows by `Block.grow` from the game clock and is harvested with interact. Objective `tame`, trigger `tamed`.
- **State.** `state.open.needs` (needs, the interact prompt with its engine-written label, the fishing line, nearby crops); events `need`, `eat`, `tame`, `fish`, `grown`. Numbers are in `NEEDS` and `CREATURES` in `tuning.ts`.
- **Checks and bot.** Static codes `wild.ref`, `wild.food`, `wild.unused`; the solver sees animals, fish and grown crops as item sources; the bot hunts, tames and fishes (it makes a rod, walks to a shore in a district the fish lives in, casts and reels in on the bite), but does not grow crops.

### Missions (S5)

A mission is a `Quest` with `mission` metadata. Missions replace dialogue-started quests as the main structure of an open-world game; dialogue still works for character.

- **Data.** `Quest.mission`: kind (story, side, activity, finale), `giver` NPC or `at` landmark, `requires` gates (usually earlier missions), money `reward` tier, `rep` changes, `repeat`. `QuestStage` adds `begin` actions (run on stage start and on retry), `timer` tier, `fail` conditions (`MISSION_FAILS`). Objective types added: escape, chase, race, escort, steal, destroy, gather, craft, build, drive (all existing ones still work).
- **Offer.** While a mission's requirements hold and it is inactive (or repeatable and done), its giver shows a marker. Interacting with the giver (after their dialogue if they have one) opens the offer card (mode `offer`, `state.open.offer`) with the description, the engine's first instruction, the reward (everything the mission pays: its tier plus any `give_money` reward), the time limit of its first timed step and what fails it. The card's time is the clock that step really arms: measured from where the step before it ends (its destination, else where the guide sends the player for it), with a target inside a building reached at its door (`cards.test.ts` holds every mission of both reference games to its card's clock and pay). `accept` starts it; `decline` closes. At most one mission is active; others wait. A mission offered at a place (`at`) opens once per visit, counted per mission: one that becomes available while the player stands on its place (the mission before it ended there) is offered on the spot.
- **Stages.** On stage start: run `begin` actions; entities they spawn are tagged with the quest and stage (pinned live). The timer, when set, is `missionTimer(route length, expected speed, tier)` where the route is the road-graph distance from the player to the target and the expected speed is that of the fastest vehicle the stage provides or the player owns (walking speed otherwise). Fail conditions are checked every tick; dying during an active timed or escort stage also fails it.
- **Failure and retry.** A failed stage enters mode `failed` with the reason (`state.open.failed`); `retry` removes the stage's tagged entities, restores the player to where the stage began (position, the vehicle they had), re-runs `begin` and restarts the timer; `abandon` (also in the pause menu) resets the mission to available. Retry is always offered: a mission never softlocks, also when it was taken indoors: begin actions wait until the player is in the area they spawn into and out of any transition, a retry drops the stage's stored outdoor spawns, and a timed step's clock starts at the building's door. The open bot drills this (`drill`: fail every failable story stage once, retry, finish).
- **Completion.** Rewards: money tier, `rep`, the quest's reward actions; `mission` event passed with the amount; the next missions become available. A vehicle delivered by a steal or drive stage that stands by a door is moved to the kerb once the player gets out.

#### What counts in a mission stage

A mission stage asks for its act after it begins (stream K, study round A finding 1: whole missions finished on accept, stealth stages never happened, because `talk` and `reach` read whole-game memory). The rule holds for quests with `mission` metadata in a game with `spec.open` (`packages/sim/src/open/missions/acts.ts`); regional quests and open-world quests without `mission` keep the old memory. Each stage record carries the mark `c.since` from its begin; a record saved before the rule has no mark and its stage plays to the old rule, and a mission stage whose record is not made yet (a stage set by state injection) counts nothing until the mission system makes it.

| Objective | Progress made before the stage began | Rule in a mission stage |
|---|---|---|
| talk | does not count | a conversation with that person that starts after the stage began (`interact` signal; `c.talked`) |
| reach | does not count | the player is in the district or region, or at the landmark (the test that marks a landmark seen), while the stage is active; being there when it begins counts |
| escape | does not count | the pursuit is over: wanted level under the bound; with a faction named, none of its members sees the player, and when that faction is the law the stars must be under the bound too; never in the tick the stage begins |
| collect | counts | what is held (plus what was gained and used up on the spot) is state |
| choice | counts | a choice already made stays made |
| clear | counts | a district cleared stays cleared |
| defeat of a boss | counts | a dead boss stays dead |
| buy | counts | property owned is state |
| destroy | counts | objects already broken stay broken; wrecked vehicles count from the stage's start |
| activate | counts | uses of the object so far (a one-use switch cannot be used again); a repeat of an object an earlier stage of the same quest used counts from the stage's start |
| defeat of enemies, deliver, survive, defend, discover, tame, job | from the stage's start | counted from a base taken when it begins, or per stage (unchanged) |
| chase, race, escort, steal, drive, gather, craft, build, tail | from the stage's start | counters in the stage record, which a retry resets (unchanged) |

The guide is unchanged by the rule: a talk stage points at the person and a reach stage at the place, whether or not the player met them before. The open bot follows it, so it walks back to the person or the place. Two guards keep such stages from shipping unplayed: compile merges a stage that repeats the one before it (same objective, ref and destination, for kinds where a repeat asks for nothing new: talk, reach, escape, drive, choice, clear, buy, a collect of no more, a boss) and drops a first stage that only talks to the mission's own giver or reaches the place it is taken at (`compile/open/missions.ts`); the open playtest reports a story or finale stage that began and passed within one step as `playtest.open_stage_unplayed` (error), and the repair ladder drops that stage (`dropUnplayed` in `stages/open-ladder.ts`), moving its begin and completion actions to the stage it passed with.

Every new objective type is describable and locatable:

| Objective | Instruction (engine-written) | Target |
|---|---|---|
| escape | "Lose the Harbor Watch: get out of sight and leave the search circle" | none; the HUD shows the search circle |
| chase | "Catch the Syndicate Runner before it reaches Lighthouse Point" | the target entity (live) |
| race | "Race to checkpoint 3 of 6" | the next checkpoint |
| escort | "Take Ines Larkspur to Gull Hall" (if she is far: "Go back for Ines") | the destination, or the escort when too far |
| steal | "Steal the Courier Van at Pier Four", then "Drive the Courier Van to Rook's Garage" | the vehicle, then the destination |
| destroy | "Smash the relay boxes in the Relay Yard (1 of 3)" | the nearest remaining one |
| gather | "Mine 14 stone (6 so far)" | the nearest known block that drops it, or its district |
| craft | "Make a stone pick at a workbench" (with the missing input: "You need 2 more stone") | the nearest station of that kind, or none when craftable anywhere |
| build | "Place 10 plank walls at your clearing (4 so far)" | the home POI or the `to` landmark |
| drive | "Drive to Palm Gazebo"; on foot the step before it is "Get on the Scooter at ..." (the nearest ride the player owns or may take, with the reason "The drive to Palm Gazebo needs a vehicle") | the destination; on foot, the ride |

Instruction composition belongs to the composer on `fixing_text` (`logic/quests.ts`). S5 registers describers and targeters for the new types through a table that composer exposes (agreed with its owner; see [Collisions](#where-two-packages-would-touch-the-same-file)).

### Story: acts, calls, endings, stealth and tails (M1)

The story system (`packages/sim/src/open/story/`) sits on top of missions and is inert when a game uses none of it.

- **Acts.** `open.story.acts` lists the acts; `Mission.act` puts a mission in one. The current act is the lowest act that still has an unfinished story mission or finale. When it rises the act banner shows its title and intro (`OpenView.act`), the `act` event is emitted and the trigger `act_began` fires; condition `act` compares against it. Missions of a later act are held back (no offer card, no marker) until the earlier acts are done.
- **Calls.** Action `call` (ref = NPC, text = what they say, shown as written) queues a phone or radio call (`OpenView.call`, the `call` event). Time on screen is `STORY.callBase` plus `callPerChar` per character, with `callGap` between calls; calls wait while a dialogue, menu or cutscene has the screen; `call_dismiss` puts one away. A call from someone dead or unknown is dropped, and a call in a stage's `begin` is not repeated on a retry.
- **Endings.** `open.story.endings` are tried in order on winning: the one chosen by `set_ending`, else the first whose conditions hold. It replaces the win text, its title shows as a banner, and its id is kept (flag `ending:<id>`).
- **Stealth.** Ability `sneak` (`Button.Sneak`, flag `Sneaking`): slower movement and a shorter notice distance. Watchers see in a cone (`STORY.sight`, `sightCone`) blocked by walls; their notice fills over `noticeFill` and drains over `noticeDrain` (`OpenView.stealth`, the `stealth` event). The mission fail `spotted` triggers when the meter fills. `playerHidden(g)` is exported for other systems.
- **Tail.** Objective `tail` (ref = NPC, to = landmark): the target walks the road route, or drives it when the stage's `begin` spawns a vehicle. Too close fails as spotted, behind the far edge for `lostSeconds` fails as lost, and the target's arrival completes it. A target car notices only a car behind it that follows it (moving its way faster than `STORY.tailFollow`), so a car it meets head on or one parked in its way is not a tail; it gives way to the player's car or the player on foot in front of it, and after `AMBIENT.passAfter` with them standing still it pulls round them, as traffic does. A target on foot walks round a car parked on its route. Instruction: "Follow Ines Larkspur to Gull Hall in Harbor Row without being seen" ("Drop back from ..." when too close, "Catch up with ..." when falling behind); the target is the live entity.

### Death and respawn (S1)

With `lose.death: "respawn"` an open-world death respawns at the nearest unlocked safehouse, bed or clinic (or home), costs `ECONOMY.deathCost` percent of money, clears wanted, keeps items and tools, and fails any active timed or escort stage (retry offered). The death screen says what knocked the player down, where and what to try (`SimState.deathText`, written by `guide/death.ts`; being run down, an animal and a fall each have their own line). Permadeath is not offered for open worlds (compile forces respawn).

### Saving (S1 for the sim side, U1 for the browser)

- The sim already serialises everything (`save()` is `JSON.stringify(g.d)`, including `g.d.ow`). S1 makes `load()` rebuild open-world caches through the `load` hook and adds a save version bump path.
- The sim emits `save` at safehouses, beds, mission completion and every 120 seconds of play; the runtime writes a `SaveGame` (`packages/spec/src/sim.ts`) to local storage under `gen:save:<game id>`, one slot plus one backup, refusing to load if `specHash` or `seed` differ. The play page offers Continue when a save exists (`GameRecord.open`), and New Game asks before overwriting.

### Interiors (W1, S1)

Interiors are small areas (at most 30 x 22 tiles) generated from a POI kind (shop counter, armory racks, safehouse bed and safehouse object, garage bay) or from a `top_interior` region. Entering is a door transition (the door trigger reaches a little into the street and half a cell to each side, so walking into the facade at the door goes in); time keeps running; the wanted level persists and pursuers wait outside (they despawn after the escape timer if the player stays in). The map inside shows the parent world with the building marked. People stand on the customer side of a counter, in line with the door, and interactive objects stand more than two cells from any person (`GIVER_GAP`), indoors and at places outdoors. In open worlds Interact prefers the guide's target, then people, then objects, and signs last, weighting the distance so something much nearer still wins.

## Generation

### What the models write

Open-world authoring stays under the measured strict-decoding limit of about 60 schema nodes per call by adding sections rather than growing existing ones. Estimates below count object, array and leaf nodes as the probe does.

| Section | Stage and model | Contents | Nodes (estimate) |
|---|---|---|---|
| `brief` (existing) | brief, top | unchanged, plus one field `open`: family, or "" for a regional game | +2 |
| `briefOpen` (new) | brief extras, top, parallel with existing extras | world size, home landmark name, final goal sentence, traversal (vehicle kinds), sandbox notes, per region: district style, density, traffic, peds, water, safe, turf faction name | about 40 |
| `regions` part (existing) | skeleton | unchanged schema; `top_open` appears in the layout enum once enabled | 0 |
| `sandbox` part (new, city or both) | skeleton, mid, parallel | vehicles (name, kind, speed, handling, toughness, traffic, price tier, look tags), factions (name, kind, member names, turf, attitude, rank per star), pedestrian looks | about 50 |
| `crafting` part (new, survival or both) | skeleton, mid, parallel | blocks (name, kind, tool, tier, hardness, drop name, abundance, regions), recipes (output, count, inputs, station), tool items | about 55 |
| `missions` part (new, replaces quests in `logic` for open worlds) | skeleton, mid, parallel | per mission: title, desc, kind, giver, at, requires (mission title), reward tier, repeat, stages (text, objective type, ref, to, n, timer tier, fail kind, fail ref, one begin action) | about 45 |
| `logic` part (existing) | skeleton | objects, win, lose (quests move to `missions` for open worlds) | smaller than today |

Encounters, tables, narrative and rules stages are unchanged; rules may use the new triggers and actions once enabled. Repair maps issue paths under `vehicles`, `factions`, `blocks`, `recipes` and `quests[].mission` to the new sections.

### What compile fills in

`compile()` (P1) keeps doing defaults, clamps, slugs and reference remaps, and adds:

- `open` from `briefOpen`; `meta.render = "3d"` for open worlds; `lose.death = "respawn"`.
- A home landmark (`poi: "home"` for survival, `"safehouse"` for city) in the start district when none is named, and `open.home` pointing at it.
- District settings defaults by biome when missing (city biome to downtown or oldtown, forest to wilds...).
- Mission requirements: story missions without `requires` chain to the previous story mission; activities require the first story mission; the finale requires the last story mission.
- Timers only on route objectives (race, drive, reach, deliver, steal, escort, chase); `time_out` fail added when a timer is set.
- Begin actions that objectives need: `spawn_vehicle` for chase and steal targets, `give_vehicle` for races when the player owns no fast vehicle.
- The law faction's ranks from its members sorted by toughness when missing; `open.wanted.faction` set to the first law faction.
- One payout per mission: its money is its `reward` tier, shown on the offer card, so a `give_money` among its rewards is dropped (a fine stays).
- A first stage that only talks to the mission's own giver, or only reaches the place the mission is taken at, is dropped (taking the offer was that talk, and the player is there), and a stage that repeats the stage before it is merged into it (see [What counts in a mission stage](#what-counts-in-a-mission-stage)).
- A district the story says a mission opens (a mission sets a flag and its text says the district opens) is sealed behind that flag on its connection from the neighbour nearest the start, when nothing that can come before the mission needs it (`sealPromised`); a promise that cannot be kept so, or whose gate a repair rung opens, is dropped from the text after the ladder (`dropUnkeptPromises`; verify warns `open.gate_promise`).
- Shop prices from tiers (`ECONOMY.price`); ammo for every sold gun; one ammo item per gun, and a source for the ammo of every gun the player can get (`compile/open/ammo.ts`).
- Survival closure: a station block and its recipe for every station a recipe names; a tool item for every tool gate tier; seal blocks for every tool gate; abundance raised where V1's supply estimate is short.
- The tool ladder lined up tier by tier once the seals are final (`alignToolLadder`, `compile/open/tiers.ts`, issue #34): the ladder is played forward from bare hands, district by district (tool gates open with the tools held), and for the lowest needed tool still out of reach each material its recipe chain lacks is mended with the smallest change that keeps the ladder: a block that grows only past a closed seal also grows in the district in front of it, and a block in reach that the tools held cannot mine goes one tier lower; then the ladder is played again. Tiers are never flattened wholesale. The same play, without changes, is the pipeline's early verdict on the skeleton and crafting (`ladderNote`, a job note written before dialogue and text are paid for).
- An open world is won by finishing its finale: a `win` action a model wrote on a mission stage before the finale's last one (or on any other mission) goes (`finaleOnlyWins`), since it ended the game before the boss stage compile appends (the ice-shelf game of study round A); a deliver stage aimed at an object other than an altar (only people and altars take items in the sim) goes to the altar that takes the item, else to the mission's giver (`settleStages`).
- View fixes: open-world vocabulary in a side-view game is remapped or dropped as today.

### Genre recipes, onboarding and pattern cards (P1, `packages/design`)

- Genre recipes: `city_sandbox`, `survival_sandbox`, `open_adventure` (the core with any theme). Each with a region plan of 4 to 6 districts plus 1 or 2 special regions, typical vehicle and faction sets, mission mixes, and length.
- Onboarding: the `structure` axis gains "A big open world" implying the three genres; intake reads the family from the prompt (city words, survival words) and asks only when unclear: "What fills the world?" (city streets and crime / wilds to gather and build / adventure in a land of your choosing).
- About 12 new pattern cards, written in vocabulary and validated by the existing tests, for example: the first mission next door; each story mission opens a place; escalating heat with a clear way out; rest between chases; vehicles that match distance; the tool tier is the key; home is the anchor; night pressure with a light answer; activities that pay into the next purchase; rival gangs as a choice; a finale that uses every system. Reference games appear only in `learnedFrom`.

### Skills for the generating agents

A loader for `skills/<name>/SKILL.md` is being built on the `fixing_text` branch; P1 writes these, using its format (a front-matter name and description, then the body). Each skill says when it applies (which stage), what it decides, rules in engine vocabulary, a checklist, and abstract examples without real game names.

| Skill | Used by | Teaches |
|---|---|---|
| `openworld-layout` | brief, briefOpen, regions | How many districts for the length, contrasting styles and biomes, one sealed district per act, where the home goes, landmark density (2 to 4 per district), special regions for the finale |
| `mission-design` | missions | One verb per stage, two to four stages, objective choice by fantasy, timers only on routes, fail conditions the player can see coming, plain text: what, where, what you get |
| `mission-chains` | missions, brief | Five to seven story missions, each opening a place, a weapon or a faction; difficulty ramp across districts; a quiet mission after a hard one; a finale that uses the systems the player learned |
| `sandbox-systems` | sandbox, rules | Making systems meet: traffic as a resource, witnesses, gang turf and rivals, reputation that changes who shoots at you, garages as a pressure valve |
| `survival-loop` | crafting, missions | The gather-craft-build ladder, three tool tiers as keys, recipe counts and abundance that make each tier take minutes not hours, stations at home, night as pressure with light as the answer |
| `traversal-vehicles` | sandbox, briefOpen | Vehicle kinds by theme (horses, boats, hover-bikes), distances worth driving, races and chases, mounts in fantasy worlds |
| `openworld-onboarding` | missions, tables | The first ten minutes: one marker next door, teach driving and the wanted level inside the first mission, the map before the second, never two new systems at once |
| `side-activities` | missions | Races, timed deliveries, turf fights, collections; repeatable rewards that feed purchases; one activity per district at most |
| `mature-themes` | every stage when `mature` | Writing crime, guns, police, drugs and strong language straight and with craft, the four fixed limits word for word, no glorified cruelty toward bystanders in text, consequences that feel real |

### Mature content in prompts

See [Mature content](#mature-content).

## Verification

### Static checks (V1)

New codes in `packages/verify/src/codes.ts` (V1 owns the open-world section):

- **References**: vehicle, faction, block, recipe, POI and mission references; `refSites` in `refs.ts` gains every new reference field, so fixes, reports and renames keep working.
- **Districts**: every `top_open` region has district settings; districts plus special regions form one connected graph from the start; each sealed district has exactly the gates the generator can build.
- **Missions**: a giver or place for each mission, reachable before its requirements are met; requirements acyclic; one finale; stage refs valid for the objective type; timers only on route objectives; fail conditions consistent (`npc_dies` names an escort or ally).
- **Survival**: the recipe graph is closed (every input comes from a reachable block, a drop or another recipe); stations are placeable; every tool gate tier is craftable from what the tier below can mine; supply estimate (abundance x free tiles x density) at least three times demand (warning, and compile's fix).
- **Economy**: critical-path purchases are affordable from story rewards before them.
- **Wanted**: ranks cover 1 to `max` stars.
- **Text**: protected names in every new text field; the content limits (see [Mature content](#mature-content)).

### Progression solver (V1)

The abstract model in `solver/model.ts` treats districts as regions and their connections and gates as today, and adds:

- **Tool tier** as a resource per tool kind (the highest tier held); a `tool` gate is met when it is at least `n`.
- **Mining sources**: in a reached district, every natural block whose tier is at most the tool tier is a source of its drops; natural resources count as renewable (abundance is checked separately), so the search does not explode on quantities.
- **Crafting** as an action available when inputs are obtainable and the station's block item is obtainable; it produces the output.
- **Missions** as quests gated by `requires`; each objective is satisfiable when its means exist: escape (always, with a wanted system), race and drive (a vehicle is reachable: traffic, parked, owned or given), chase (a vehicle or a ranged weapon), escort (the NPC is reachable), steal (the vehicle spawns or is reachable), destroy (the player can deal damage), gather (a source block is minable), craft (the recipe is), build (the block item is obtainable).
- **Rep gates** met when mission rewards on the path reach the threshold; **vehicle gates** when a vehicle of that kind is obtainable.

The solver's winning path is also what the per-mission playtests inject (below). The plan comes from the paced search (one mission at a time). There a boss named by a mission's defeat stage can be beaten only while that mission is taken, so a boss room that stands open before the finale does not let the plan win without the last missions; and when the ordinary search runs out of states, what the paced search reached is not reported as unreachable.

### World check (W1)

`checkOpenWorld` on the built world: flood fill from the start with gates closed reaches every POI, NPC and spawn of the start's unlocked districts; opening each gate in solver order reaches the rest; with a sealed district's crossing closed, no tile inside is reachable (the seal is tight); the road graph is connected and every POI door is within 3 tiles of a road or path node; every interior door has its anchors; no Solid tile under a spawn; parked vehicles on roads; supply counts of natural blocks per item; generation time.

### Playtest bots (V2)

The bot gains skills in `packages/verify/src/dynamic/open/`, using the same body and brain split as today:

- **Long-range navigation**: road-graph A* between nodes, local grid A* (the existing `nav-top`) inside a 64-tile window around the bot; re-plans when blocked.
- **Driving**: enter the nearest vehicle when the target is more than 48 tiles away by road; steer toward a look-ahead point 6 tiles along the route; brake when the next turn is sharper than 50 degrees; reverse for one second when stuck; get out within 6 tiles of a target that needs feet.
- **Escaping pursuit**: drive away from the search centre along roads, preferring turns that break line of sight, until outside the circle; use a garage when it is nearer and affordable.
- **Gathering**: nearest block that drops the needed item (from the block layer and edits) within 64 tiles, else go to the district with the most; stand adjacent; attack until mined; collect drops.
- **Crafting**: plan a recipe tree for the target; craft when inputs are held; go to the station, or place one at home if the recipe needs one that does not exist.
- **Building**: place block items on free cells in a ring around home within `homeRadius`, never on its own escape cells.
- **Missions**: accept offers in the solver's order; race through checkpoints; chase and ram or shoot; escort at the escort's pace; steal and deliver; retry a failed stage once with a different route.
- **Nights**: sleep when a bed exists and nights are dangerous; otherwise stay in light.
- **Unplayed stages**: the bot watches the quest it plays after every step; a stage never seen active (it began and passed within one step) is listed on the run (`OpenRunResult.unplayed`, `unplayed.ts`) and reported for story missions and the finale as `playtest.open_stage_unplayed`.
- **Retry drill** (`OpenBotOptions.drill`): once a failable story stage is under way (its clock running, its begin actions run where they belong), fail it on purpose (`Injection.failQuest`), press Retry and finish. A drilled failure does not use up `maxRetries`.

### Proving completable within the time budget

Open worlds are too long for one full playthrough inside the pipeline's verify window, so dynamic verification is split:

1. **Per-mission playtests.** For each story mission and the finale, inject the state the solver's winning path predicts at its start (items, tools, flags, quests done, money, position at the giver, hour 10) and play it to completion with a cap of 240 simulated seconds (360 for the finale). Activities and side missions get one run each when time allows, otherwise a static check only.
2. **Survival ladder run** (games with blocks). One run from a fresh start until the last tool tier a tool gate asks for is crafted, cap 1,800 simulated seconds; gathering and crafting are the content and must be proven with real physics. With no tool gate there is no ladder, and a ladder that runs out blocks only when a missing tool opens a gate on the way to the finale (else a warning).
3. **Full chain** in CI acceptance tests on the fixtures only (not on the request path). The acceptance run (`open.acceptance.test.ts`, `scripts/open-acceptance.ts`) also has a drill pass: every story mission of both reference games on seeds 1 to 5, each from its planned start rather than chained, with every failable stage failed once and retried; the mission must still pass, and the city's timed, chase, escort and wreck stages must all have been drilled. On the city it also requires the escape probes (three and five stars lost from the first story mission's start) to succeed and at least half of the driven traffic near the player to be moving on every seed (`playtest.open_escape_failed`, `playtest.open_traffic_stalled` in the pipeline's verify, as warnings). Seeds 6 to 10 pass as well but are not part of the required run.

At 3,300 ticks per second, the six city missions cost about 30 seconds of CPU spread over three workers, and the survival ladder about 35 seconds. The regional balance stage skips open worlds; their bosses are balanced inside the playtest stage from their per-mission runs (`dynamic/open/balance.ts`): the bot saves the sim as each boss appears, the regional steering (fights of 40 to 120 s costing 30 to 70 percent of the player's health) measures from that save with the open bot, the boss missions are finished again with the multipliers, later seeds play with them, and they ship in `GameBundle.balance`. A save loaded into a sim with other multipliers takes that sim's boss health (keeping its fraction) and contact damage, and a boss's damage multiplier also scales the minions it summons, so both multipliers act on every measurement. A mission the bot finished is never lost to balance: when the run with the multipliers fails, the bosses of that mission keep the spec's numbers and the first run stands. When time is short the pipeline drops activity runs first, then the ladder run in favour of per-tier injected runs; a ladder chain cut short without failing (no winning plan, or missions skipped for time) gives no ladder verdict.

**As measured (G2).** A full open-world `verify()` on seed 1: city 35 s wall, 25 s CPU (world 1.7 s, playtests and balancing 33 s); survival 26 s wall, 20 s CPU, both inside `OPEN_BUDGET_MS` (60 s). The story missions are chained (each continues from the end of the one before), so they cannot be spread over workers without giving up the chain; only balancing and side missions could be, and they are a small share, so the runs stay sequential on one worker. A replayed generated game's ladder takes 20 to 165 s (one to six full runs).

**Mission starts.** `missionPlan` injects what a playthrough would hold at each mission's start: finite items, one of each renewable tool, station, vehicle item, key or gated item, renewable items the path was handed (rewarded ammo), ammo as rounds where the game has an arsenal, and the seals of tool crossings into districts already reached (`Injection.seals`). Injected weapon items join the arsenal wheel. Runs are still chained when the previous mission passed, so world edits and leftovers carry over as for a player.

**What passes, and what the pipeline does on failure** (docs/PIPELINE.md, "Compile and repair"). An open world ships only when every story mission and the finale were won by the bot on the final spec with no blocking error; no playtests is never a pass. The open-world ladder acts on the failing missions (another seed; soften the stage; a simpler objective that keeps the fantasy; drop a stage nothing later needs; cut a failing side mission; cut a story mission from the middle of the chain and reconnect it) and never cuts districts, the home or the finale.

## Rendering, input and HUD

### 3D renderer (R1, `packages/runtime/src/render3d`)

- **Large worlds**: chunked terrain meshes (ground with elevation, cliffs, water, roads with a marking texture along edges, sidewalks), merged per chunk and built lazily within the draw radius; buildings extruded from `buildings` with facade textures tiled per floor and a roof cap, windows lit at night through a facade shader hash; blocks as instanced cubes per block type per chunk (rock, ore, soil, built, seal) or instanced billboards (tree, plant, light, station props); decor billboards per chunk.
- **Vehicles**: directional billboards: the frame is chosen from the vehicle's heading relative to the camera yaw in 8 sectors (5 drawn, 3 mirrored, see `Asset.dirs`), with a contact shadow, a bob for mounts, headlights and tail lights at night, and a flashing light colour while `Flag.Siren`. The player is hidden while `Flag.Driving`.
- **Day and night**: sun direction and colour from `clock.sun`, hemisphere ambient by phase, street lights and windows emissive at night, at most 8 dynamic point lights (nearest headlights and lamps).
- **Camera**: third-person orbit. On foot the yaw follows player input (right stick, mouse drag, or Z and X keys) and recentres slowly behind the movement; in a vehicle it trails the heading with lag and pulls back with speed. `Renderer.view()` returns the yaw (contract added in `runtime/src/contracts.ts`). Pitch 50 degrees on foot, 40 in vehicles. Buildings between the camera and the player are cut away to a low rim rather than pulling the camera in (`render3d/open/cutaway.ts`), and the start heading is the clearest of eight.
- **Chase and first-person cameras (F1)**: `spec.meta.camera` picks the starting camera from `CAMERA_MODES` (`overhead`, `chase`, `first`); the player can change it in the pause menu or with Y, remembered per game on the device (`gx.camera:<save key>`). Chase stands behind the shoulder (high behind a vehicle) and pulls in before a wall; first person is at eye height or in the seat with hands and the held item drawn in code. Mouse look with pointer lock, the right stick or a touch drag turn and tilt it; the input layer fills `InputFrame.look` with the heading, so the player faces, aims, attacks and interacts where the camera looks and mines or builds on the cell under the crosshair; bots never set `look`. In these cameras fog matches the draw radius, entities fade in over `CAMERA.fadeBand` at the edge of `OPEN_FAIR.view` (spawn rules unchanged), cards stay upright and choose a front, back or side frame, telegraphs add an upright warning, there is no cutaway or tilt-shift, and interiors get room-height walls and a ceiling. A 3D layer from another package reads `extras.view()` (`pitch`, `mode`) to know which camera draws: see `render3d/open/extras.ts`.
- **Build placement**: a ghost block at the cursor cell (ray to the ground plane at the cell's height), green or red by `BuildView.ok`, with a crack overlay on blocks being mined.
- **Performance**: low quality halves draw radius, drops shadows and post-processing, caps device pixel ratio at 1.5.

### 2D fallback (R2, `packages/runtime/src/render2d`)

Top-down, north-up (yaw 0). Chunk render textures for ground, roads and static blocks; buildings as roofs with a short facade strip on their south side; vehicles from the `top` frame rotated by heading; trees and stations as upright props; night by the existing lighting pass driven by `clock.sun` with light holes for lamps and headlights. The player shell picks 2D when WebGL2 is missing, the device reports little memory, or the first 120 frames of 3D average over 30 ms (a notice offers to switch back).

### Input (R2, `packages/runtime/src/input`)

- **Camera-relative movement**: the input layer rotates `moveX/moveY` and stick aim by `renderer.view().yaw` before they reach the sim. The sim stays in world coordinates.
- **New buttons**: `Next`, `Prev`, `Reload`; `InputFrame.cursor` from the pointer (ground ray) or the cell in front for touch.
- **Proposed bindings**: keyboard R reload, mouse wheel next and previous, Tab held for the weapon wheel, M map, C craft and inventory, B build mode, Z and X turn the camera; gamepad bumpers next and previous (hold the right bumper for the wheel), Back for the map, right stick turns the camera unless aim mode is twin stick; touch: a driving layout (one steering stick, a brake button, a get-out button, a horn) and a build layout (place and mine buttons, tap a cell to target).
- **Audio** (R2): sounds for the new events (engine loop by speed, siren, gunshots by weapon kind, reload, mining hits by block kind, crafting, cash, mission passed and failed jingles, night ambience), removing the stubs in `audio/sfx/mapping.ts`.

### HUD (U1, `packages/runtime/src/ui/open/`)

One `<OpenHud>` mounted from `PlayHud.tsx` when `state.open` exists, reading the HUD store as today:

- **Minimap**: circular, 160 px, turns with the camera yaw (north-up in 2D), roads and buildings from `HudProps.world` rendered once to an offscreen canvas per chunk, fog over unexplored chunks, markers with edge clamping for pinned ones, the route to the target or waypoint, the search circle when wanted.
- **Map screen** (`menu: "map"`): pan and zoom, district names, legend, mission list, tap or click to set a waypoint.
- **Mission cards**: the offer card, the active mission panel (instruction, timer, fails, race progress), passed and failed banners with Retry and Abandon.
- **Wanted meter**: stars, flashing while searching, the escape fill.
- **Weapons**: current weapon, magazine and reserve, reload ring; the radial wheel while held.
- **Inventory and crafting** (`menu: "inventory"` and `"craft"`): item grid with counts; recipes grouped by station, craftable ones first, "Needs a furnace nearby", craft 1 or 5.
- **Build bar**: a hotbar of block items, the ghost's reason when it cannot place.
- **Clock and money**: time and day with a sun or moon, the dusk warning pulse; money with a rising +n.
- **Vehicle gauge**: speed and health while driving.
- **Saves**: a small "Saved" toast; Continue and New Game on the title screen.
- **Clarity** (K1, `ui/open/flesh/ClarityHud.tsx`, `render3d/open/flesh/clarity.ts`): the mission panel shows the step's How line, an "n of m" count when it has no bar of its own and a "Then" line; a lesson card low in the middle ("Tip 2/6") that never takes input; the free-roam list with Track buttons in the "What now?" panel and on the map screen. In the 3D world: a light beacon with a pulsing ring and a pin over the guide's target (following a moving target), chevrons on the ground along the road route that crawl toward it, and badges over mission givers near the player, coloured by mission kind.

## Art

The library keeps its single painted storybook style and conventions; open worlds need modern people, vehicles as directional sets, firearms, city pieces, road and facade textures, blocks, ore and plant resources, tools, stations and placeables. The exact list, sizes, job layouts and slot mapping are in [OPENWORLD-ASSETS.md](OPENWORLD-ASSETS.md). Contract changes for art: asset kind `vehicle`, animation names `dir`, `top` and `wreck`, the optional `Asset.dirs`, and slot keys `vehicle:<id>`, `ped:<id>`, `block:<id>`, `poi:<kind>:<biome>` and the terrain parts `road`, `marking`, `sidewalk`, `facade`, `roof`. Three new biomes (`downtown`, `suburbs`, `harbor`) start disabled until their sets exist.

## Mature content

When a prompt involves violence, guns, crime, police, drugs, gore or strong language, the person creating the game can confirm they are 18 or older; once confirmed, our own filters for those themes are lifted and models are told to write them straight. Only creators confirm; players of a shared link do not. Four limits hold regardless, stated once in `packages/spec/src/content.ts` (`CONTENT_LIMITS`) and quoted verbatim everywhere they are enforced:

1. No sexual content.
2. Nothing that sexualises minors.
3. No targeting of real people.
4. No real-world harm instructions in game text.

The model providers' own safety systems still apply. Nothing in this design rephrases, splits or retries a request to get around a provider's refusal; a refusal is a stage failure handled by the existing defaults and degradation.

End to end (M1 unless noted):

1. **Detection at intake.** The intake schema gains `mature`: the `MATURE_THEMES` present in the prompt (the model judges; a small keyword list in code is a backup for obvious words). Intake refuses only for the four limits, hateful or harassing content, and self-harm promotion. Moderation categories that always refuse: sexual, sexual/minors, hate, harassment, self-harm. `illicit` and `violence` no longer refuse on their own (they are themes); a request for actual instructions is still refused by the model's verdict under limit 4. `IntakeOutput.mature` carries the themes.
2. **Job.** The server stores `job.mature = { themes, confirmed: false }` when themes are present.
3. **Confirmation in the web app.** On the questions step, when `job.mature.themes` is not empty: a notice listing the themes in plain words and an unticked checkbox "I am 18 or older and want these themes written plainly". Leaving it unticked makes the game anyway, toned down as today. `POST /api/jobs/:id/start` takes `mature: true` (`StartJobRequest`); the server accepts it only when themes were detected, records `confirmed` and the time on the job, and passes `PipelineInput.mature`.
4. **Prompts.** With `mature`, every stage's system prompt gets a mature block (one cached variant per view): the creator is an adult who asked for these themes; write them plainly (real kinds of guns without brand names, police and crime as they are, drugs as story elements without method, strong language in dialogue where characters would use it); then `CONTENT_LIMITS_PROMPT`. Without it, the existing tone-down instruction stays. The `mature-themes` skill loads.
5. **Images.** Title cards and custom sprites for mature games may show guns, police and confrontation in the painted storybook style; never blood, gore, nudity or a real person's likeness. If the image provider refuses, use one softer scene description written for the same game, then the library fallback.
6. **Spec and record.** Compile sets `meta.mature` and `meta.themes`; `look.gore` only when the creator asked for gore and confirmed (blood-red hit particles, no dismemberment). `GameRecord.mature` and `themes` are set at publish. The play page shows a content notice ("Contains: violence, guns, crime") with a Play button before the title screen; the gallery shows a Mature tag.
7. **Verification of the limits** (V1 with M1): a code check on all text (a term list for sexual content; patterns for instructions such as quantities with chemical or weapon-assembly verbs) raises `text.limit` errors; for mature games a small-model content review reads every text field once and returns violations with paths; repair rewrites or strips them. A game never ships with a limit violation.

## Contracts in packages/spec

All additive. Fields added to existing schemas are optional; new vocabulary starts `enabled: false`.

| File | Additions |
|---|---|
| `vocab.ts` | Ability `hotwire`; weapon kinds `ranged_auto`, `ranged_spray`; biomes `downtown`, `suburbs`, `harbor`; layouts `top_open`, `top_interior`; object types `safehouse`, `bed`, `storage`, `garage`, `race_gate`; objectives `escape`, `chase`, `race`, `escort`, `steal`, `destroy`, `gather`, `craft`, `build`, `drive`; 12 triggers, 6 conditions, 11 actions, gate kinds `tool`, `rep`, `vehicle`; item kinds `tool`, `block`, `material`, `ammo`, `vehicle`, `blueprint`. New tables `OPEN_FAMILIES`, `VEHICLE_KINDS`, `FACTION_KINDS`, `POI_KINDS`, `DISTRICT_STYLES`, `BLOCK_KINDS`, `TOOL_KINDS`, `MISSION_FAILS`, and lists `MISSION_KINDS`, `CRIMES`, `MATURE_THEMES` |
| `spec.ts` | `open` (`OpenWorld`); tables `vehicles`, `factions`, `peds`, `blocks`, `recipes`; `Region.district`; enemy mix `when`; `Landmark.poi`, `interior`; `Quest.mission`; `QuestStage.begin`, `timer`, `fail`; `Weapon.ammo`, `mag`; `Enemy.faction`, `Npc.faction`; `Look.gore`; `meta.mature`, `meta.themes`; helpers `isOpenWorld`, `openTables` |
| `world.ts` | `Area.open` (`OpenArea`: districts, district map, roads, POIs, buildings, block layer, elevation, chunk indexes, safe circles), `Area.parent`, spawn kind `vehicle` and props `owned`, `faction`, `BuiltWorld.blocks`, helpers `chunkIndex`, `districtAt` |
| `sim.ts` | Buttons `Next`, `Prev`, `Reload`; `InputFrame.cursor`; UI commands `menu`, `select_weapon`, `craft`, `build`, `waypoint`, `accept`, `decline`, `retry`, `abandon`, `storage`; entity kinds `vehicle`, `ped`; flags `Driving`, `Siren`, `Pursuing`, `Neutral`, `Owned`, `Wrecking`; modes `menu`, `offer`, `failed`, `sleep`; `QuestView.kind`, `timeLeft`, `fails`; `SimState.open` (`OpenView` and its parts); 14 events; injection fields; `Sim.blockAt`; `SaveGame` |
| `tuning.ts` | `OPEN`, `CLOCK`, `VEHICLE`, `AMBIENT`, `WANTED`, `FACTION`, `ARSENAL`, `ECONOMY`, `BLOCKS`, `MISSION`, `OPEN_FAIR`; `missionTimer`, `blockHits`. First guesses; each block names its owning package |
| `slots.ts`, `assets.ts` | Slot keys `vehicle`, `ped`, `block`, `poi`, terrain parts; asset kind `vehicle`, animations `dir`, `top`, `wreck`, `Asset.dirs` |
| `api.ts`, `pipeline.ts` | `MatureInfo`, `CreateJobRequest`, `StartJobRequest.mature`, `Job.mature`, `GameRecord.mature`, `themes`, `open`; `IntakeOutput.mature`, `PipelineInput.mature` |
| `content.ts` | `CONTENT_LIMITS`, `CONTENT_LIMITS_PROMPT` |
| `fixtures/` | `open_saltmarrow` (city), `open_sundered_vale` (survival), exported as `OPEN_FIXTURES`; `open.test.ts` pins their consistency |

Stubs outside the spec, each commented with the package that replaces it: the open-world seam in `packages/sim/src/open/` and its hook calls in `game.ts` and `area.ts`; coverage rows in `sim/src/coverage.test.ts`; silent sounds for the new events in `runtime/src/audio/sfx/mapping.ts` and its test; `Renderer.view` and `HudProps.world`, `view` in `runtime/src/contracts.ts`; a `vehicle` uid prefix in `worldgen/src/canvas.ts`; empty item lists for the new item kinds in `assets/src/taxonomy/items.ts` and a size for `vehicle` in `assets/src/process.ts`; default branches for the new gate kinds and conditions in `verify/src/solver/search.ts`, `solver/explain.ts`, `progress.ts` and `pipeline/src/compile/solver.ts`.

## Work packages

Fourteen packages, sized so nine people can run them with a few doubling up. Each enables the vocabulary ids it implements (deleting `enabled: false` on its own lines), keeps every existing test green, and adds tests that use the fixtures.

| Id | Package | Owns | Depends on | Acceptance |
|---|---|---|---|---|
| **W1** | World generation | `worldgen/src/open/**`, `worldgen/src/build.ts` (routing), `worldgen/src/check/open.ts`, `top_interior` generator, `DISTRICT_STYLES` coverage test in worldgen, preview support for big maps | contracts | Both fixtures build in under 300 ms in Node; `checkOpenWorld` passes on seeds 1 to 20; golden world hashes; no transcendental `Math` in `src/open`; previews (PNG) of both fixtures; `top_open`, `top_interior` enabled |
| **S1** | Sim open core | `sim/src/open/core/**`: streaming, district tracking (`reach`, `clear`, `enter_region`, `in_region` by district), clock and lighting, ambient enemy spawner, discovery and markers, safehouse, respawn and death cost, `save` events, save and load of `ow`, injection fields, POI services table | contracts, W1 for real worlds (uses a hand-built `asciiWorld` with an `open` block until then) | Determinism (same inputs, same state hash) over 10,000 ticks on both fixtures; streaming keeps live entities under the cap while driving across the map; spawn fairness tests; save, load and continue equal; tick under 0.3 ms with 220 entities |
| **S2** | Vehicles and ambient life | `sim/src/open/vehicles/**`: vehicle entity, enter and exit, driving model per kind, collisions and ramming, wrecks, `hotwire`, traffic on the road graph, pedestrians, `give_vehicle`, `spawn_vehicle`, vehicle triggers and conditions, pursuit driving AI used by S3 and S5 | S1 | Drive each kind on a test road; ram tells at least `OPEN_FAIR.ramTell`; traffic never spawns on screen; boats stay on water; deterministic replays |
| **S3** | Crime, factions, arsenal, money | `sim/src/open/crime/**`, the neutral-faction gate in `ai/kernel.ts`, ammo and `ranged_auto`, `ranged_spray` in `combat/weapons.ts`, arsenal, garage, money, `rep` gate, wanted and rep triggers, conditions, actions | S1, S2 (pursuit cars) | Heat and stars by crime and witness; escape by line of sight and search circle; ranks per star; neutral gangs turn hostile when provoked; arsenal switching, reload, empty fallback; city fixture: steal, escape, buy a gun |
| **S4** | Survival | `sim/src/open/survival/**`: block layer and edits, mining from the swing, tools, crafting, stations, build mode, placed objects (`bed`, `storage`), `tool` gate, item kinds `tool`, `block`, `material`, `blueprint`, survival objectives' counters, `Sim.blockAt` | S1 | Mine every block kind with the right and wrong tool; tier floors; craft and place; cannot wall oneself in; edits survive save and load; survival fixture: wood to iron by scripted input |
| **S5** | Missions | `sim/src/open/missions/**`: offers and givers, stage begin, timers, fail conditions, retry and abandon, rewards, all new objectives (counters from S4 for gather, craft, build), describers and targeters for the composer, `race_gate`, mission triggers and actions | S1; S2, S3, S4 for the objectives that need them (stubs until they land) | Every new objective completes and fails in a scripted test; retry restores the stage; instructions and targets non-empty for every stage of both fixtures |
| **V1** | Static verification and solver | `verify/src/open/**` static checks, `solver/model.ts`, `search.ts`, `explain.ts` additions, `refs.ts` sites, the open-world section of `codes.ts`, the content-limit text check | contracts (can start at once) | Both fixtures pass statically; mutations (remove a recipe input, seal a district with no tool, unreachable giver) each produce the right error with a repairable message |
| **V2** | Bots and playtests | `verify/src/dynamic/open/**`, per-mission playtest orchestration in `dynamic/playtest.ts` (one entry point) | S1 to S5 as they land, V1 (winning path) | The bot wins every story mission of the city fixture by injection and the survival ladder from scratch on seeds 1 to 3 within the caps; total CPU under 70 s |
| **R1** | 3D open world | `runtime/src/render3d/open/**`, chunk streaming, buildings, roads, blocks, vehicles, day and night, orbit camera and `view()`, build ghost; renderer choice in `player/deps.ts` | W1 (a world), S1 state (mocked from fixtures until then) | Both fixtures render in the dev harness at 60 fps on desktop and 30+ fps at low quality with software GL; draw calls and memory under budget in perf mode; screenshots in `shots` |
| **R2** | 2D fallback, input, audio | `runtime/src/render2d/open/**`, `runtime/src/input/**` (camera-relative transform, new buttons and bindings, touch layouts), `audio/sfx/mapping.ts` and sounds | W1, S1 | 2D renders both fixtures; input tests for rotation; every event has a sound (stubs removed from `SILENT`) |
| **U1** | HUD and saves | `runtime/src/ui/open/**`, the one mount line in `ui/play/PlayHud.tsx`, `player/saves.ts` with one line in the shell, Continue on the title screen, dev-ui mock states for open worlds | contracts (mocks), S1 for live state | dev-ui flows for each screen; save, reload page, continue |
| **P1** | Pipeline and design | `pipeline/src/authoring/**` (except the intake schema), `compile/**`, `prompts/stages.ts`, `stages/design.ts`, `stages/fill.ts`, repair mapping, `design/src/**` (genres, onboarding, cards), `skills/**` | contracts, V1 (static checks to repair against) | `compile(decompile(fixture))` round trips both fixtures; offline pipeline run with fake models produces a valid open-world spec; schema probe under the node limit for every new section; smoke run with two open-world prompts |
| **M1** | Mature content | `pipeline/src/authoring/intake.ts` (moved out of `schemas.ts` in M1's first commit), `stages/intake.ts`, `prompts/mature.ts`, the content review stage, `server/src/**` (start validation, job and record fields), `apps/web` (notice and checkbox, content notice, gallery tag) | contracts | Intake tests for detection and the four refusals; API tests for `mature` accepted only with themes; web flow test; a mature smoke prompt produces `meta.mature` |
| **A1** | Art | `assets/src/taxonomy/**` additions, `style.ts` prompt templates for directional sheets, library files, `manifest.json`, ledger; slot resolution for the new slots in `pipeline/src/assets/offline.ts`; enabling the three new biomes | contracts | Everything in OPENWORLD-ASSETS.md generated and reviewed; `slot-coverage` shows every slot of both fixtures resolved; under the budget in the asset list |

### Order

```
day 0   contracts (this branch) ────────────────────────────────────────────────────────
phase 1 W1 ─┬─ S1 ─┬─ S2 ─┬─ S3 ─┐                       A1 (all phases)  M1 (independent)
            │      ├─ S4 ─┼──────┼─ S5 ─┐                 P1 (starts with V1)
            │      └──────┘      │      │                 V1 (starts at once)
            ├─ R1 ─┐  (mocks until S1)  │                 U1 (mocks, then S1)
            └─ R2 ─┘                    └─ V2 (as S2 to S5 land) ─ fixtures join FIXTURES
```

1. **At once, in parallel**: W1, S1, V1, P1, M1, A1, and U1, R1, R2 against mocked states and an early W1 world (W1 should push a districts-and-roads-only version within its first day so renderers have something real).
2. **When S1's streaming and clock land**: S2, S4 and S5 in parallel (S5 stubs the objectives that need S2, S3, S4 until they land); S3 after S2's vehicle entity exists (pursuit cars), or in parallel with a foot-only first cut.
3. **V2** follows S2 to S5 objective by objective.
4. **Integration**: the lead merges in the order W1, S1, then any; when V2 wins both fixtures, they move from `OPEN_FIXTURES` into `FIXTURES` and the city prompt and survival prompt join the smoke set.

### Where two packages would touch the same file

| File | Who | How it is avoided |
|---|---|---|
| `packages/spec/**` | everyone | Frozen after this branch. A package that needs a field asks the lead for a small additive change on `v1`; nobody edits spec on a feature branch. Exception: removing `enabled: false` from one's own vocabulary lines (line-local) and changing numbers in one's own tuning block. |
| `sim/src/game.ts`, `area.ts` | S1 to S5, and `fixing_text-sim` | The seam is already wired. Open-world packages do not edit these files. |
| `sim/src/logic/index.ts`, `quests.ts`, `gates.ts`, `items.ts`, `objects/index.ts` | S1 to S5 | Registration by `Object.assign` from each package's `register.ts`. |
| `sim/src/logic/quests.ts` instruction composer | S5 and `fixing_text-sim` | S5 asks the composer's owner for a describer and targeter table keyed by objective type (or adds it as the first change after `fixing_text` merges); S5 only adds entries. |
| `sim/src/combat/weapons.ts` | S3 (ammo, auto), S4 (mining) | Only S3 edits it. S4 detects mining from its `world` hook by reading the swing state, not inside the weapon code. |
| `sim/src/ai/kernel.ts` | S3 (neutral gate), S2 (driving enemies) | Only S3 edits it (one gate). S2's driving AI is a vehicle-side system that moves the crew with the vehicle. |
| `sim/src/open/register.ts`, `coverage.test.ts` | S1 to S5 | One import line each in a slot written in the file; coverage rows already exist. |
| `runtime/src/contracts.ts` | R1, U1 | The fields they need (`Renderer.view`, `HudProps.world`, `HudProps.view`) are already added. |
| `runtime/src/player/*` shell | R1 (renderer choice), R2 (input transform), U1 (saves) | Each puts its logic in its own module (`player/deps.ts` for R1, `input/camera.ts` for R2, `player/saves.ts` for U1) and adds one call line in the shell. |
| `runtime/src/ui/play/PlayHud.tsx` | U1 and `fixing_text-ui` | U1 adds one mount line after `fixing_text` merges. |
| `runtime/src/audio/sfx/mapping.ts` | R2 | Only R2. |
| `pipeline/src/authoring/schemas.ts`, prompts | P1, M1 | M1's first commit moves the intake schema to `authoring/intake.ts`; M1 owns intake and `prompts/mature.ts`; P1 owns the rest. |
| `pipeline/src/assets/offline.ts` | A1 | Only A1 (P1 stays out of `assets/`). |
| `verify/src/codes.ts` | V1, V2 | Append-only, each in its own commented section. |
| `verify/src/dynamic/playtest.ts` | V2 | Only V2, one entry point for open worlds. |
| `docs/` | everyone | Each package updates its package README and the status table below; the lead edits this document's body. |

### Status

| Package | State |
|---|---|
| Contracts and fixtures | done on `openworld-arch` |
| W1 | done on `openworld-w1`: both fixtures build (districts, terrain, seals, roads, lots and buildings, POIs, interiors, blocks and supply, spawns, decor, road graph) and pass `checkOpenWorld` on seeds 1 to 20; `top_open`, `top_interior` and every district style enabled; golden hashes, determinism lint and timing tests in `packages/worldgen/src/open/`. Conventions for doors, crossings, roads and vehicles in `packages/worldgen/README.md` |
| S1 | core done on `openworld-s1` (`packages/sim/src/open/core`): streaming with a hard cap, districts, clock and sleep, ambient enemies, map and markers, respawn and death cost, save points, injection. Tested on a hand-built world (`openTestWorld`); to re-check on W1's worlds. `safehouse` and `bed` enabled at integration. Hooks for S2 to S5 in `packages/sim/ARCHITECTURE.md`, "Open-world core" |
| V1 | done on `openworld-v1`: `open.*` codes and `text.limit`, open reference sites, solver (tools, mining, crafting, missions, money, rep, vehicles), mission plan for V2 (`missionPlan`), supply estimate (`supplyEstimate`); both fixtures pass statically with the open vocabulary enabled. See `packages/verify/README.md` |
| S5 | done on `openworld-s5` (`packages/sim/src/open/missions`): offers and givers, stage begin actions, timers from road routes, all nine fail conditions, retry and abandon, rewards and save points, the ten new objectives, `race_gate`, `mission_failed`, `fail_quest`; the guide's registry (`guide/registry.ts`) with describers and targeters for every new objective and open-world guide additions (district crossings, `tool`, `rep`, `vehicle` gates, mining, crafting and mission pay as item sources). Connected to S2 (vehicles, wrecks, chase routes) and S4 (gather, craft, build counters); the wanted level (S3) is read from `state.open.wanted` behind `setMissionDeps` until S3 lands, and `add_rep` is used when it exists. Every stage of both fixtures checked on `openTestWorld` and on W1 worlds (seeds 1, 2). See `packages/sim/ARCHITECTURE.md`, "Missions" |
| R2 | done on `openworld-r2`: open binding profile with camera-relative movement and aim, driving by keys and triggers as heading-relative world vectors (a stick points where to go), new buttons on keyboard, mouse wheel, pad and touch, touch layouts (foot, drive, build) and the controls list as data for U1 (`packages/runtime/README.md`, "Open worlds"); a sound for every open-world event plus engine, siren and night loops; the 2D renderer with chunk render textures, streamed props, vehicles and clock lighting. Built against a hand-built world (`render2d/open/mock.ts`) and mocked state; to re-check on W1's worlds and the live sim. Contract: `Renderer.turnCamera` in `runtime/src/contracts.ts` |
| U1 | done on `openworld-u1`: `runtime/src/ui/open/` (mission panel with instruction, timer, fails and race progress; minimap with route, markers and search circle; map screen with a where-to-go list and click-to-waypoint; offer, failed, sleep; items and crafting by station; build bar; weapon wheel; wanted, clock with dusk warning, money, vehicle and weapon gauges; the input layer's touch layouts and controls list; open-world hint tokens), `player/saves.ts` (slot and backup, refused for another spec or seed, Continue and New game). Checked against the live S1 core on its test world (`live.test.ts`); offers, failures, weapons, vehicles, crafting and build mode only against mock states (`dev-ui/openMocks.ts`) until S2 to S5 land. Contracts: `HudProps.saves` (`SaveAccess`), `GamePlayerProps.gameId`, `version`. Polish on `openworld-r4`: inside an interior the minimap shows the room, its way out in gold with an arrow and "Way out" (the route chip names it) and the mission panel says the player is inside and where the door is; locked crossings carry a padlock on the minimap and map (legend "Locked crossing"); an on-screen waypoint under a HUD panel moves beside it; a star gained pops in and the wanted advice has a backdrop; a dusk notice when nights are dangerous |
| P1 | done on `openworld-p1`: three genre recipes, the "A big open world" answer, 12 cards, 8 skills, the four open sections (42 to 48 nodes; probe with Claude pending), compile and decompile (both fixtures round-trip), stages behind `PIPELINE_OPEN_WORLD=1` until `top_open` is enabled, repair mapping (code prefixes to re-check against V1's codes). Deviation: the family comes from the axes, so the brief has no `open` field; brief_open runs before the open parts (not alongside them) so they share one name plan. |
| M1 | done on `openworld-m1`: intake detection and refusals, the prompt hook and `mature-themes` skill, the content review, job confirmation and record fields, the checkbox, content notice and gallery tag. Image refusals fall back to the library (no softer retry; see docs/PIPELINE.md "Mature content"). Spec: `MatureInfo.confirmedAt` |
| S2 | done on `openworld-s2` (`packages/sim/src/open/vehicles`): vehicle entity with a direction-steering handling model per kind (all eight kinds), getting in and out, hotwire and thefts, crashes, wrecks and explosions, ram telegraphs, AI drivers (traffic, pursue with rams, route, flee, stuck reset), dynamic vehicles that persist out of sight, ambient traffic and pedestrians (dodge, flee, witnesses), `give_vehicle`, `spawn_vehicle`, vehicle triggers, `in_vehicle`, gate and item kind `vehicle`. Tested on the core's hand-built world plus a lake and a hedge; to re-check on W1's worlds. Helpers for S3, S5 and bots in `packages/sim/ARCHITECTURE.md`, "Vehicles and ambient life" |
| R1 | first cut on `openworld-r1` (`packages/runtime/src/render3d/open`): chunk streaming (96/64 tiles), one texture array with procedural fallbacks and role-checked art, terrain with elevation, water, cliffs, buildings with night windows, lane paint, blocks and edits, day and night from the clock, vehicles (directional billboards when art exists, low-poly models until then), orbit camera and `view()`, build ghost and cracks; renderer choice in `player/deps.ts`. Built against a stand-in world (`runtime/dev/openMock.ts`) and scripted state (`dev/openState.ts`); the S1 sim also runs on that world (`harnessOpen.html?sim=1`). To re-check on W1's worlds, S2's vehicles and A1's art. See `packages/runtime/README.md`. Second pass on `openworld-r3`, on W1's real worlds (both fixtures, seeds 1 and 2) with the real sim and the full player shell (`scripts/open-shell.mjs`): cutaway of buildings between camera and player and a start heading chosen to show the player; POI buildings wear their set piece on the door wall; hipped roofs on low buildings outside the centre; street lamps by role; window masks per facade (no sparkle); facade art at twice the horizontal resolution; pedestrians and vehicles batched per texture (city at low quality with 204 live entities: 60 draw calls, 23k triangles, 33 MB of textures, 3.2 ms renderer CPU per frame in headless Chromium; high: 185 calls, 63k, 62 MB, 9.2 ms; vale low: 46, 37k, 16 MB, 3.2 ms; high: 167, 105k, 37 MB, 13.6 ms). Camera turning wired end to end (Z, X, right stick, right-button drag); "up" walks away from the camera at every heading tested. The shell falls back to 2D after 120 slow frames without losing the game and offers Back to 3D; Graphics: 3D or 2D in the pause menu. Ground the camera shows (radius for the sim's on-screen rules): on foot 27 tiles at 16:9, 31 on a phone sideways, 28 upright; driving 68, 76, 63. See `packages/runtime/README.md`, "Open worlds in 3D". Third pass on `openworld-r4` (release polish, both games played beat by beat through the shell with `open-shell.mjs --beats`): no sky through the ground (a chunk's culling box now covers the buildings reaching into its neighbours, tested on generated cities); a cut-away building shows a plank floor, a pale cap along the cut and darker inner walls; water has depth from the shore (shallow and see-through with lapping foam by the bank, deep and dark in open water) and drifting streaks; night windows by facade kind (punched windows per bay, towers and curtain walls lit floor by floor in panes with dark glass between, homes and shops whose art shows no glass light a rhythm of their own, works and sheds stay dark) and slightly darker nights; locked crossings read as barriers (a raised lifting bridge with striped leaves, open water in its gap and blinking lamps; a padlock beacon over every locked door, bridge and seal wall, gone when it opens); mining shows chips, a shake and a progress ring; POI storefronts open with the see-through hole so the player and the giver stay visible; the red build ghost reads red |
| A1 | done on `openworld-a1`: 193 jobs, 396 assets, $9.25 (28 vehicles and mounts as directional sets plus wrecks, 42 modern characters, guns, ammo, money, tools, materials, effects, 20 block textures, street textures for four biomes, the downtown, suburbs and harbor sets, enabled, POI set pieces, stations, furniture). Every slot of both reference games resolves (`slot-coverage --fixtures`). Not made: held rocket launcher, flamethrower and taser, and gun inventory icons (declined by the image provider). |
| S4 | done on `openworld-s4` (`packages/sim/src/open/survival`): block layer and edits (capped, natural regrowth out of sight), mining from the swing with the best tool held and plain refusals, crafting with stations and what is missing, build mode with ghost reasons, no-trap and keep-clear placement, placed beds and storage, light and bed spawn veto, `Sim.blockAt` (seam hook `blockAt`), tool gate. Acceptance: a scripted player (`ladder-script.ts`) goes wood to iron pick by input on the survival fixture, breaking the Ironroot Seal on the way: 204 s of play on the test world in the test suite, and 108 to 219 s on W1's real worlds for seeds 1 to 12 (checked by a script, not a committed test: sim cannot import worldgen). Enabled: block and tool kinds, `crafted`, item kind `material`, object `bed`. Item kinds `tool`, `block`, `blueprint`, object `storage`, gate `tool`, `block_mined`, `block_placed`, `knows_recipe`, `unlock_recipe` enabled at integration. Helpers for S5 and bots in `packages/sim/ARCHITECTURE.md`, "Survival" |
| S3 | done on `openworld-s3` (`packages/sim/src/open/crime`): heat by crime and witness, stars, line of sight, the search circle and the escape, foot pursuers by rank and law patrols, neutral factions and provocation, reputation, the arsenal (wheel, magazines, reloads, melee fallback), `ranged_auto` and `ranged_spray`, money and drops, the garage, the S3 triggers, conditions, actions and `rep` gate. With S2 merged: car thefts are crimes, pursuit cars with crews by rank from two stars, drive-bys, the garage drive-in (repair and lose the stars). Rival gang fights cut (cut list item 2). Item kind `ammo` and object type `garage` enabled. Tested on `openTestWorld`. Helpers for S2, S5 and the bots in `packages/sim/ARCHITECTURE.md`, "Crime, factions, arsenal, money" |
| V2 | done on `openworld-v2` (`packages/verify/src/dynamic/open`, one entry line in `dynamic/playtest.ts`, V2 codes in `codes.ts`): the open-world bot (regional body, own loop for offer, failed, menu and sleep modes), road-graph routes plus window A* on the live collision, driving (boarding, steering along car routes, reversing, dismounting), escaping pursuit (away from pursuers, garages), gathering, recipe trees, stations and building at home, seal breakthrough, arming and shopping before bosses, following `state.guide` first; per-mission runs from `missionPlan` (story and finale first, chained from the previous mission when it passed), the survival ladder from the chain, issues for repair, a 60 s budget. Seeds 1 to 3: every story mission of both fixtures passes except city `m3_runner` (the sim fails it on the first tick: the runner spawns farther than `MISSION.chaseEscape`); the ladder reaches the iron pick at 166 to 297 simulated s; both finales are lost to the boss (no auto-balance for open worlds; reported on the boss). CPU 7 to 25 s per fixture and seed on one worker. Fixtures stayed in `OPEN_FIXTURES` until the finales were won (G2). See `packages/verify/README.md`, "Open-world playtests" |
| Integration (I1) | done on `openworld-i1`: every implemented open-world id enabled (only `neon`, not open-world, stays disabled); ordinary games are authored and compiled without the open-world vocabulary (`regionalAvailable` in `@gen/design`), so compile drops it like any view mismatch; open worlds are generated by default (`PIPELINE_OPEN_WORLD=0` switches them off). Both reference games pass static verification with no errors, warnings or fixes, build and pass `checkOpenWorldAll` on seeds 1 to 5, play 10,000 ticks of scripted input on the generated world with nothing in the sim's log, and describe and locate every mission stage (`packages/verify/src/open/integration.test.ts`). Loose ends closed: tool, rep and vehicle gates say what opens them; every control token the sim writes is known to the open HUD; what the player sees is a radius (`OPEN_FAIR.view`, 28 tiles on foot, 66 driving) and every spawn ring and streaming radius grows with it while driving; boats moored on open water; guns sharing an ammo item share its rounds; hostile shots at a driver hit the vehicle; mission markers say who and what. Tick cost measured on the generated worlds (`packages/verify/scripts/perf-open.ts`) |
| G1 | on `openworld-g1`: chase targets wait to be approached and run at a catchable speed, fail conditions arm only once false, injected weapons join the wheel, seals count as open only when broken through, vehicles shoved onto blocked tiles can drive out; mission starts carry keys, handed-over ammo (as rounds) and broken seals; open-world auto-balance from saved boss fights (`GameBundle.balance`); chase skill, doors and crowded interiors, seals on coarse district maps, survival work from inside buildings; the open-world repair ladder and verdict in the pipeline (no unproven game ships), compile fixes for destroy counts, route ends and escorts. Seeds 1 to 3: the survival game wins every story mission and the finale; the city wins its finale on seeds 2 and 3 only, and `m1_wheels` (seed 2) and `m5_relays` (seed 3) still fail. Fixtures stay in `OPEN_FIXTURES` |
| G2 | on `openworld-g2`: the city is proven. Both reference games win every story mission and the finale on seeds 1 to 3 (`GEN_OPEN_ACCEPTANCE=1`), with boss multipliers city hp 0.43 to 0.51 and damage 0.13 to 0.37, survival hp 0.89 to 1.02 and damage 0.30 to 0.46 (the measured fight lands in the window on five of the six seeds; on city seed 3 the balanced fight was won faster and cheaper than the window, one sample per measurement), and both are in `FIXTURES` (`REGIONAL_FIXTURES` names the regional ones). The city finale was lost for four reasons, none of them the bot's courage: medkits were kind `heal` (used up at the counter, so the bot fought with none), the bot fought guns with the melee rhythm (no shots during tells, a step back after every shot, rounds spent on the tower's guards), a shield pylon stood inside a pillar so the shield never fell, and auto-balance could not act (the health multiplier never reached a boss loaded from a save, and summoned gunmen ignored the damage multiplier). Fixed in the fixture (carried medkits, thugs instead of gunmen in her summon), the sim (pylons on free cells in the line of fire, minions take the boss's damage multiplier, loads rebalance bosses) and the bot (`gunner`: stand off, fire through tells, keep rounds for the boss, carry heals). City missions: heavy vans no longer reversed while gathering speed or turning, parked vehicles steered round or moved, chases prefer cars, a chase's escape arms only once the chase began. Generated worlds: road edges priced by what is walkable along them (bridges dry, rivers wet), push-block puzzles, doors that never lead to two places (worldgen), stations made first with shared inputs. Compile: built blocks get placing items, carried shop heals, timed destroys keep targets together, the main chain's items can be had. Ladder: navigation faults never cut missions or soften bosses, way-openers are never lost. Real-model run B replayed: fantasy kingdom passes first time; survival forest passes after a seed, simplifying stages of Forge the Iron Pick and finally cutting it from the chain (6 of 7 story missions and the finale kept); crime city fails honestly: after another seed, softened timers, two dropped escape stages and its chase made a drive, the walk to the finale's giver got stuck in the Cedar Flats, a navigation fault the ladder rightly does not answer by cutting missions. Stand-in generations: 3 of 5 pass (survival island first time; pirate archipelago and red-planet colony with their drive stages dropped because the bot does not sail or need hover rides; two cities fail honestly) |
| G3 | on `openworld-g2` (follow-up): the five real-model games of run C all pass on replay (`replay.ts --ladder`), both generated survival games keeping their build stage. Root causes: build stages written without a block (the sim counts any built block, the bot needed a named one: bot); a survive stage at home softlocking at exactly its 60 s (bot progress); ambushers never shown and foes out of sight after a respawn (bot); four-chore survival missions against a flat 240 s cap (cap now grows with survival work stages); a door left at a region entrance after its gate was opened (bot opens doors); the station-first crafting and detour headway of the island's tool-gate route (bot). The fantasy kingdom's flag and key were set in authoring (m4 sets the flag, m5 collects the key); its stall at Goldfield Farms was a road route that walked out past its start and back (bot). New: compile repairs gates nothing opens (`openOrphanGates`), turns choice stages no dialogue offers into talks, drops a first stage that talks to the mission's own giver; static check `open.plan_unsourced` (a planned start may hold only what real play provides; the sim sets flags only from switches, plates, altars, torches and campfires); open-world world counts treat crafted and mined items as renewable; ladder rungs `open` (gates on the way of a navigation fault) and the sure path (way to the finale opened, unproven missions between cut, a lost boss softened; two seeds) |
| G5 | on `openworld-g2` (after merging G4): both reference games win every story mission and the finale on seeds 1 to 5 (`GEN_OPEN_ACCEPTANCE=1` now runs five seeds), boss multipliers in the window on nine of the ten. Root causes after G4: a parked car taking the press meant for a giver was boarded, but not the one in the way, and could not be driven off (stick across the heading: bot); a road route out to a junction and back flipped the walker's aim between its two legs (bot); a car nosed into a pond on a corner cut, and a car parked between two blocks routed through a building (bot); a shot did nothing to a breakable object, whose cell is solid (sim: a person with a gun could not smash the relay boxes); a crewed car the escort mission sent kept ramming the player at the next giver after the mission was won (sim: it now drives off); the vale's boss was balanced from an entry at 30% health (balancing measures from a healthier retry; the bot rests before a boss when hurt). Generated worlds: compile repairs stages V1 would reject at the stage (`settleStages`: impossible fail conditions dropped, a yield for a gather nothing yields, dead craft and choice stages dropped), the sure path strips what blocking static errors point at before cutting, and the survival ladder is only the tools a gate asks for and blocks only for a gate on the way to the finale. All twelve stored real-model results of runs C and D pass on replay; the desert border town keeps all six story missions (only a key gate opened), the frozen island all seven (one craft stage dropped). Stand-in generations: 2 of 4 pass (harbor city, swamp survival); a desert town failed on its finale's place being unreachable on foot, a frozen island on a finale stage V1 calls unreachable |
| G6 | on `openworld-g2`: all seven real-model games of run E pass on replay with five districts each (`replay.ts --ladder`). Compile breaks circular tool requirements (`breakToolCycles`: a natural block the first tool of its own kind needs is mined by hand; the haunted forest now passes first time), and the sure path does the same for a loop that survives compile. A last rung, the finale comes home, for a finale still unproven on a navigation fault: offered by the first giver, its fight entered from the start district, played with `finaleFromHome` (a chained finale stuck on the way is played from its planned start at home, in the job notes). The fantasy kingdom of run E had no sure-path attempt because the sure path had nothing to change (no gates, no lost boss, every remaining story mission proven); the new rung runs then. The pirate archipelago's finale was stuck because two of the player's own sloops stood on dry land at Rosa's Tavern's door, not because the bot does not sail: worldgen parked the start boat on the street (now moored at the pier nearest home) and give_vehicle put the rewarded sloop where it was asked for with no water within 24 tiles (now the nearest water lane); the bot also walks up to a hidden ambusher that keeps a dungeon room sealed |

### As built

Where the build differs from the design above:

- **Spawn fairness** is a radius, not a screen box: `OPEN_FAIR.view` (foot 28, drive 66 tiles) matches the 3D orbit camera. While driving, ambient rings, despawn distances and the streaming radii all grow by the difference (`reach` in `sim/src/open/core/safety.ts`), so a driving player has 66 to 84 tiles of quiet ring and the world streams in at 86. Pursuers spawn 30 to 46 tiles away on foot.
- **Pursuers ignore the light rule** after dark (street lights cover 68 to 85% of a generated city's road tiles); every other hostile keeps it.
- **Vocabulary.** Open-world ids are enabled in `@gen/spec` but meant only for open worlds: `@gen/design`'s `regionalAvailable` keeps them out of every other game's schemas, prompts, design data and compile.
- **Open shops** stock up to eight items (an armory sells three guns, their ammo and a melee weapon).

## Risks and what to cut

The three biggest risks:

1. **Proving open worlds completable in time.** Driving, escaping and long survival ladders are much harder for a bot than today's regions, and the verify window is fixed. Mitigation: per-mission injected playtests, the solver's winning path as the bot's plan, generous caps, a sim tick budget measured early (S1's first deliverable), and the rule that a mission which the bot cannot finish is removed by repair's degrade step rather than shipped untested.
2. **Performance on phones.** A big 3D world, 200 live entities and second-scale world generation on a mid-range phone. Mitigation: chunk streaming in sim and renderers, hard caps, a measured perf mode from day one in R1, and the 2D fallback chosen automatically.
3. **Determinism across browsers and saves.** A world generator that differs by a bit in Safari silently makes the verified game differ from the played one, and saves can break when systems change. Mitigation: integer-only noise, the transcendental-`Math` ban with a test, golden world hashes, save versioning with a refusal message rather than a broken load.

Also watch: scope creep inside each system (every system here has a much larger real-world version); modern city art in the storybook style drifting from the rest of the library (A1 reviews against existing contact sheets); text quality in long mission chains.

If time runs short, cut in this order. Each step leaves a coherent product:

1. The `both` family (a game is city or survival or core, never both).
2. Rival gang wars, turf fights between factions, `rep` gates (reputation still decides hostility).
3. Boats, hover vehicles and carts (cars, fast cars, heavy vehicles, bikes and mounts remain), and `vehicle` gates.
4. Pedestrians as witnesses (crimes are seen only by the law); then pedestrians entirely (traffic stays).
5. Storage boxes, blueprints and unknown recipes.
6. `ranged_spray`, `ranged_auto` (single-shot guns remain).
7. Side activities beyond races.
8. The orbiting camera (keep the fixed-heading diorama camera; camera-relative input is then the identity).
9. The survival ladder run from scratch in verification (per-tier injected runs instead).

Never cut: missions with explicit text and waypoints, the map and minimap, saving, day and night, verification of the main chain, the 2D fallback, the four content limits.

## Decisions taken

The six questions this design put to the owner, and what was built:

1. **Mature games in the gallery** are listed with a Mature tag, and their play page shows a content notice before play. The owner chose that only creators confirm their age.
2. **World scale**: M is 256 tiles a side, as designed. Generated games use five districts.
3. **Pipeline time**: the 170-second deadline stays, but open worlds always play their missions, with up to 60 seconds of grace for the repair ladder. Measured with Claude: see [STATUS.md](STATUS.md).
4. **Art**: the open-world set cost $9.25 (396 assets), inside the estimate.
5. **Saves** are in the browser only (`localStorage`, one slot per game; a save loads only into the same game content, so a version that differs only in its controls keeps it and a revised game starts fresh). Accounts and cloud saves are not built.
6. **3D by default** (the owner's choice), with the automatic fall back to 2D on devices without WebGL2 or with slow frames, and a Graphics setting in the pause menu.
