# Open worlds

A game with `spec.open` is one seamless world with missions from givers and a final goal. Two sandbox families sit on one shared core: **city** (vehicles, traffic, police and a wanted level, factions, guns, money) and **survival** (gathering, crafting, building, day and night). `family: "core"` uses the shared core alone, with any theme. The reference games are `packages/spec/src/fixtures/open_saltmarrow.ts` (city) and `open_sundered_vale.ts` (survival).

The optional systems on top (exploration, people who react, hunger and animals, side jobs and property, a story in acts, three cameras) are in [FLESHOUT.md](FLESHOUT.md). How the pipeline writes and proves an open world is in [PIPELINE.md](PIPELINE.md#open-worlds). The spec fields are in [SPEC.md](SPEC.md#open-worlds).

## Boundary

- Every open-world code path is behind `spec.open`. A game without it parses, builds, plays and verifies exactly as before. Open-world code lives in `open/` folders of each package.
- We build structure many games share (a seamless world, missions, vehicles, a wanted level, crafting). No name, character, map, mission or look of an existing game appears in specs, prompts, fixtures or skills.

## The world

- **Districts.** Every region with layout `top_open` is a district of one area with id `"open"`. A district keeps everything a region has and adds `district` settings (style, density, traffic and pedestrian tiers, water, safety, turf faction). Region logic keeps working: `reach`, `clear`, `enter_region` and `in_region` use the district under the player.
- **Other regions** (`top_interior`, `top_dungeon`, `top_arena`) are separate small areas entered through a door in the district they connect to. They carry `parent` so the map and the guide know where they are.
- **Layout.** `open.layout` is `land` (one continuous ground) or `islands` (each district its own island, every connection a bridge).
- **Size.** `open.size` picks the side length from `OPEN.size`. Worlds are deliberately compact: dense enough to fill a short browser game.

The open area is an ordinary `Area` with an `OpenArea` block (`packages/spec/src/world.ts`):

| Field | What |
|---|---|
| `districts`, `districtMap`, `districtCell` | District info and a coarse cell map of which district owns each cell (`districtAt`) |
| `roads` | Road graph: nodes and edges with widths |
| `pois` | Every landmark with kind, position, district, door and interior |
| `buildings` | Footprints with floors, facade and roof slots; a door and interior when enterable |
| `block` | Per tile, 0 or an index into `BuiltWorld.blocks` |
| `elev` | Visual ground height; the sim ignores it |
| `chunk`, `chunkSpawns`, `chunkDecor` | Chunk size and per-chunk indexes for streaming |
| `safe` | Circles where nothing hostile spawns |
| `climbs`, `secrets` | Exploration, only with `open.explore` |

### Generation

`buildWorld` sends every `top_open` region into one call of the generator in `packages/worldgen/src/open/` (`gen.ts`). Each step has its own forked RNG:

1. **Districts** (`districts.ts`): a seeded layout places districts so connected ones are adjacent; each is made contiguous.
2. **Terrain** (`terrain.ts`, `noise.ts`): elevation from integer-hash noise, cliffs where the step is too high, water by district setting.
3. **Seals** (`seals.ts`): a district behind a gated connection is sealed along its whole border with exactly one crossing, shaped by the gate: a door, a wall of seal blocks for a `tool` gate, a channel for a `vehicle` gate. With `islands` (`islands.ts`) channels replace seals and every connection gets a bridge.
4. **Roads** (`roads.ts`, `graph.ts`): arterials between districts, a street grid in urban styles, paths in natural ones.
5. **Lots and buildings** (`lots.ts`), then **points of interest** (`pois.ts`) with interiors (`interior.ts`).
6. **Blocks** (`blocks.ts`, `demand.ts`): natural blocks by abundance, then a supply pass so recipes and objectives can be met.
7. **Spawns** (`spawns.ts`) and **decor** (`decor.ts`). Ambient enemies, traffic and pedestrians are not spawns: the sim creates them near the player.
8. **Exploration** (`explore.ts` and its two helpers) runs last on its own fork and only with `open.explore`.

**The generator is exact across browsers.** The world the bots verified in Node must be the world a browser builds, and `Math.sin`, `pow` and the like may differ between engines. Everything here uses integer hashing, `+ - * /`, `Math.sqrt` and `Math.floor` only. `hygiene.test.ts` fails on anything else, and golden hashes of both reference worlds make any change deliberate.

`checkOpenWorld` (`packages/worldgen/src/check/open.ts`) proves the built world: every place, person and spawn is reachable with gates opened in order, every seal is tight, the road graph is connected and every door is near a road.

## The simulation

Open-world systems plug into the core through one seam, `packages/sim/src/open/`:

- `systems.ts`: `OpenSystem` with hooks (`load`, `prePlayer`, `entity`, `world`, `sync`, `ui`, `inject`, `stage`, `signal`). `registerOpenSystem` keeps them in `order`. Saved data lives under `owData`. The core calls the hooks only when `spec.open` is set.
- `impls.ts`: implementation tables for the open-world vocabularies, checked by `packages/sim/src/coverage.test.ts`.
- `register.ts`: one import per system. Each system adds its ids to the core tables from its own `register.ts`; nobody edits the core for registration.

| System (in order) | Folder | Owns |
|---|---|---|
| core | `core/` | Streaming, clock and night, map and discovery, ambient enemies, respawn, saving |
| vehicles | `vehicles/` | Vehicles and mounts, traffic, pedestrians |
| explore | `explore/` | Roofs, climbing, secrets, notes |
| crime | `crime/` | Wanted level, factions and reputation, the arsenal, money and shops |
| city | `city/` | Side jobs, property, armour, arrests |
| survival | `survival/` | Blocks, tools, mining, crafting, building |
| wild | `wild/` | Hunger and warmth, food, animals, crops, fishing |
| missions | `missions/` | Offers, stages, fails, retry, rewards |
| story | `story/` | Acts, calls, endings, stealth, tails |
| life | `life/` | Bystanders, barks, companions, street events |
| tutorial | `tutorial/` | First-minute lessons, the to-do list |

**Streaming.** The sim keeps one collision grid for the whole area but only entities near the player are live: spawns inside `OPEN.activeRadius` are created, those beyond `OPEN.despawnRadius` are stored and removed, and ambient spawners stop at `OPEN.maxEntities`. Mission entities are pinned live until their stage ends. An interior is an ordinary small area entered through a transition.

**Tuning** is in `packages/spec/src/tuning.ts`, one table per system: `OPEN`, `CLOCK`, `VEHICLE`, `AMBIENT`, `WANTED`, `FACTION`, `ARSENAL`, `ECONOMY`, `BLOCKS`, `MISSION`. State reaches the HUD through `state.open` (`OpenView` in `packages/spec/src/sim.ts`).

### Rules worth knowing

- **Clock.** Night enemies come only at night and leave at dawn. A dusk warning names the nearest shelter early enough to walk there, and the guide sends the player to it before the mission step.
- **Vehicles.** A vehicle is an entity; Interact gets in and out, and with a person also in reach the nearer one takes the press. Taking a vehicle with a driver is a theft and needs `hotwire` unless owned. A land vehicle is never slower than `VEHICLE.minOverSprint` times the sprint. A mission vehicle that gets stuck is reset to the road.
- **Wanted.** Crimes add heat only when a law member or a witness sees them. Stars decide which law ranks pursue. Escaping is leaving the search circle unseen; a garage clears it for a price.
- **Factions.** Reputation moves with assaults, kills and mission rewards. A member of a faction that is not hostile is neutral until provoked, except the people a mission sends the player to fight.
- **Arsenal.** With `open.arsenal` weapons collect in a wheel. Each gun has exactly one ammo item, every shop that sells a gun sells its ammo, and a mission that needs a gun gives one (compile and verify hold all three).
- **Economy.** Anything on the story path is affordable from story rewards alone.
- **Survival.** Mining is the melee swing landing on a block; the best tool of the right kind is used automatically, and each tool tier opens the next. Crafting is instant and needs a station nearby when the recipe names one. A placement that would wall the player in is refused.
- **Respawn.** A fall respawns at the nearest safe place, costs a share of money, clears the wanted level, keeps items and fails any timed or escort stage with Retry on offer. The death screen says what happened and what to try.
- **Saving.** The sim emits `save` at safe places, on mission completion and on a timer; the runtime writes one slot and a backup per game and refuses a save whose spec hash or seed differs.

- **Handling.** With `spec.feel` the player's movement on foot, stances, sights, spread, recoil, reloads and the weight of a hit follow the game's handling model (`packages/sim/src/handling/`, [FEEL.md](FEEL.md)); without it they are as they always were. The fairness floors and the mission timers are computed from the model's own walking speed, and nothing a mission needs may require a hop, a slide or a climb over, because the bot makes none on purpose.

### Fairness

`OPEN_FAIR` sits on top of `FAIR`: nothing hostile appears inside what any camera can see or near a safe place (`hostileSpawnOk` in `core/safety.ts`), a vehicle ram is announced `OPEN_FAIR.ramTell` ahead, and a respawn gives a grace period without heat. Enforcers use ordinary archetypes, so every shot has a telegraph.

## Missions

A mission is a `Quest` with `mission` metadata: kind (story, side, activity, finale), a giver or a place, `requires`, a reward tier, reputation changes. A stage adds `begin` actions, a `timer` tier and `fail` conditions (`MISSION_FAILS`).

- **Offer.** A mission whose requirements hold shows a marker at its giver. The offer card states what, where, the reward, the time limit and what fails it, all written by the engine.
- **Stages.** `begin` actions run at stage start and on retry; what they spawn is tagged and pinned live. Foes sent to a place the player can see appear at the nearest walkable tiles outside every camera's view.
- **Failure.** A failed stage shows the reason with Retry (back to where the stage began) and Abandon. Retry is always offered: a mission never softlocks.
- **An escape stage is passed only alive and free.** A knockout or an arrest fails it with Retry.
- **Foes wait at their place.** Foes of a later stage stand there, neutral and still, while the player is far away; their stage wakes them (`packages/sim/src/open/missions/post.ts`). A place the player never was far from gets the placement above.
- **The law holds only people no story mission asks the player to beat** (`settleLawFoes`; `open.law_foe`).
- **A clear stage that names its foes asks for those** (`settleDistrictClears` in `packages/pipeline/src/compile/open/clears.ts`), and a clear before a boss's own stage counts neither the boss nor what he calls.

**What counts in a mission stage** (`packages/sim/src/open/missions/acts.ts`). A stage asks for its act after it begins:

| Objective | Before the stage began |
|---|---|
| `talk`, `reach`, `escape` | Does not count. Being at the place when a `reach` stage begins counts. |
| `collect`, `choice`, `clear`, `buy`, a boss `defeat`, `destroy` of objects | Counts: it is state. |
| `defeat` of enemies, `deliver`, `survive`, `defend`, `discover`, `tame`, `job` | Counted from a base taken when the stage begins. |
| `chase`, `race`, `escort`, `steal`, `drive`, `gather`, `craft`, `build`, `tail` | Counters in the stage record, reset by a retry. |

Compile merges or rewrites stages that would pass unplayed, and the bot reports any stage it never saw active (`playtest.open_stage_unplayed`).

**The engine writes every instruction.** Each objective type, fail condition and gate kind has an instruction, a target and a how-to line (`registerHow`) in `packages/sim/src/guide/`. The guide always names a place, works back through gates to what opens them, and starts from the tracked mission or the next unfinished story mission. A new mission objective, fail condition or gate kind needs:

1. its instruction, target and how-to line in the guide;
2. a simpler form the ladder can fall back to (`simplify` in `packages/pipeline/src/stages/open-ladder.ts`);
3. a bot skill in `packages/verify/src/dynamic/open/`.

Without all three the pipeline cannot prove games that use it.

## Verification

- **Static checks** (`packages/verify/src/open/`): references, districts and their gates, missions (a reachable giver, acyclic requirements, one finale), the recipe graph and tool ladder, supply, the economy, wanted ranks, and promises a giver's dialogue makes that the missions do not keep (`consistency.ts`).
- **Solver** (`packages/verify/src/open/model.ts`, `plan.ts`): districts as regions, tool tiers as resources, mining and crafting as sources, missions as quests gated by `requires`. Its winning path is the plan the playtests follow.
- **Bots** (`packages/verify/src/dynamic/open/`): road navigation, driving, escaping pursuit, gathering, crafting, building, missions, stealth, nights, and the retry drill (fail a stage on purpose, press Retry, finish).
- **Proof within the time budget.** A full playthrough is too long for the request path, so each story mission and the finale is played from the state the solver's plan predicts at its start, and a survival game also runs its tool ladder from a fresh start. No playtests is never a pass.
- **A generated open world ships only when the bots proved it.** The open ladder simplifies or cuts failing missions, keeps the districts and the story chain, and fails the job when it cannot. `PIPELINE_OPEN_WORLD=0` switches open worlds off.

The acceptance run plays every story mission and the finale of both reference games on several seeds, then again with every failable stage failed once and retried. It is off in the normal suite; run it after changing the open-world sim, generator or bot:

```bash
GEN_OPEN_ACCEPTANCE=1 scripts/heavy.sh pnpm vitest run packages/verify/src/dynamic/open/open.acceptance.test.ts
```

The reference games carry no simulation version, so add `GEN_ACCEPT_SIM=<version>` to prove the rules a new game gets. After a change to handling in the sim, to a model's row or to the bot, add `GEN_ACCEPT_FEEL=1`: both reference games under every handling model, on the current simulation version.

## The player

- **3D** (`packages/runtime/src/render3d/open/`): terrain, buildings and blocks built per chunk inside a draw radius with fog at the edge; vehicles as directional sprites; day and night from the clock; the camera rig in `rig.ts`.
- **2D fallback** (`packages/runtime/src/render2d/open/`): top-down chunks, used when WebGL2 is missing.
- **Input**: movement is rotated by the camera's yaw before it reaches the sim, which stays in world coordinates.
- **Handling**: the camera (`render3d/open/feelCam.ts`), the held weapon in first person (`render3d/feelHands.ts`) and the look (`input/feelLook.ts`) read the game's handling model, in all three cameras.
- **HUD** (`packages/runtime/src/ui/open/`): minimap and map screen, mission cards, wanted meter, weapon wheel, inventory and crafting, build bar, clock and money, vehicle gauge. Where each sits and how it is drawn is the game's HUD kit ([HUD.md](HUD.md)); which lessons, hints and event lines are shown, and when, is the message director's decision (`packages/runtime/src/ui/director.ts`).

## Mature content

Violence, guns, crime, police, drugs, gore and strong language are written plainly once the creator confirms they are 18 or older (`job.mature.confirmed`); without it they are toned down. Four limits hold for every game, stated once in `packages/spec/src/content.ts` (`CONTENT_LIMITS`): no sexual content, nothing that sexualises minors, no targeting of real people, no real-world harm instructions. Nothing rephrases, splits or retries a request to get past a provider's refusal.
