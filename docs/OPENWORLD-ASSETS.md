# Open-world art: the shopping list

What the art tooling's operator generates for open-world games, in the library's one painted storybook style (`STYLE_BIBLE` in `packages/assets/src/style.ts`). Design context: [OPENWORLD.md](OPENWORLD.md). Tooling and review workflow: [ASSETS.md](ASSETS.md). Owner of this list and the tooling changes: work package A1.

The existing library and its conventions stay as they are: no existing file is regenerated or renamed, new job ids never collide with old ones, every new entry has `tags`, `roles`, `biomes`, pivots and `tiles` like today, and hue rotation is still the main source of variety (car paint, outfits).

## Tooling changes first (A1, in `packages/assets`)

1. **A `dirs` job type** for vehicles and mounts: one 1536x1024 image, a 3 x 2 grid of the same vehicle. Reading order: (1) facing the viewer (heading south), (2) facing down-right (south-east), (3) facing right, side view (east), (4) facing up-right, rear three-quarter (north-east), (5) facing away (north); bottom row (6) straight top-down view facing right. All five angled views are seen from above and behind at about 50 degrees, as the 3D camera sees them. Slicing writes `frames.dir` (cells 1 to 5, pivot bottom-centre) and `frames.top` (cell 6, pivot centre) and sets `dirs: 5`, `facing: "none"`, `kind: "vehicle"`. A check rejects the attempt when the five angled cells' heights differ by more than 30% or a cell is empty. Add `dirPrompt()` to `style.ts`.
2. **A wreck job**: one sheet with burnt-out versions of a car, a truck and a bike (`frames.wreck` on three generic entries, roles `wreck` and the size class); the renderer uses them for every wrecked vehicle of that class.
3. **Taxonomy files**: `taxonomy/vehicles.ts`, `taxonomy/modern.ts` (modern heroes, NPCs, enemies, bosses), `taxonomy/openworld.ts` (blocks, plants, stations, tools, materials, firearms, ammo, money, POI set pieces, interior furniture), `taxonomy/biomes_e.ts` (the three city biomes). Register groups `vehicles`, `modern`, `ow_items`, `ow_blocks`, `ow_props`, `ow_textures`, `biome:downtown`, `biome:suburbs`, `biome:harbor`.
4. **Slot resolution** for the new slot keys in `packages/pipeline/src/assets/offline.ts` (table below), and `slot-coverage` support for them.
5. **Enable** `downtown`, `suburbs` and `harbor` in `vocab.ts` once their sets pass review (the asset test then requires every decor category for them).

## The list

Counts are images (jobs). Cost estimate at the ledger's rates: about $0.065 per 1536x1024 medium image on `gpt-image-2.6-sunburst`, about $0.03 per 1024 texture or icon sheet on `gpt-image-2.6-flare`, plus 30% for rejected attempts. Total about 190 images, **$11 to $16**, which leaves most of the remaining budget.

### 1. Vehicles and mounts: 30 images (`vehicles`, sunburst, `dirs` type)

One `dirs` sheet per vehicle; traffic variety comes from hue rotation of the paint. `tiles` is the vehicle's length in tiles (`VEHICLE.kind[...].w` in tuning). Roles: the `VEHICLE_KINDS` id plus theme words.

| Kind role | Vehicles (one image each) |
|---|---|
| `car` | compact hatchback; four-door family sedan; taxi with roof sign; police cruiser with light bar; boxy station wagon; ambulance (car-sized van) |
| `fast_car` | low sports coupe with stripe; muscle car; open-top roadster |
| `heavy` | delivery van; box truck; city bus; armoured police van; pickup truck; garbage truck |
| `bike` | motor scooter; street motorbike; dirt bike |
| `boat` | wooden rowboat; motor speedboat; small sailboat; small pirate sloop |
| `mount` | brown riding horse with saddle; grey riding horse; giant riding lizard |
| `cart` | covered horse-drawn wagon |
| `hover` | hover-bike; hover-car; six-wheeled moon rover (role `car`, theme scifi) |
| wreck (one sheet) | burnt car, burnt truck, burnt bike |

### 2. Modern characters: 42 images (`modern`, sunburst, existing `poses` type)

Same pose sheets as today (heroes: idle, walk, walk, jump, attack, hurt; NPCs: talking and waving; enemies: idle, walk, walk, tell, attack, hurt; bosses: the four boss poses). Adults only, plain modern clothes, no logos or brands, no real person's likeness. Roles add `modern` and, for pedestrians, `civilian`.

| Group | Entries |
|---|---|
| Heroes (6) | courier woman in a bomber jacket and cap; getaway driver in a leather jacket and gloves; retired detective in a trench coat; hacker in a hoodie with a laptop bag; ex-boxer in a tracksuit; frontier ranger in a duster coat |
| NPCs and pedestrians (14) | old mechanic in overalls; arms dealer in a leather vest; harbour captain in a peacoat; nervous dockworker in a hi-vis vest; office worker with coffee; tourist with a camera; jogger; street food vendor; bartender; doctor in scrubs; clerk in a green visor; elderly neighbour with a cane; businesswoman with a phone; delivery rider with a backpack |
| Enemies (16) | patrol officer with a baton; officer aiming a pistol; riot officer with a clear shield; police marksman; armoured tactical officer; suited gang enforcer with knuckle dusters; gang shooter in sunglasses; dock gang bruiser with a hook; biker gang member with a chain; corporate security guard; wasteland raider with a pipe; mercenary with a rifle; shadow imp (night); gloom wolf with glowing eyes (night); bog wisp; ash hound with smouldering fur |
| Bosses (6) | crime boss in a mirrored gown with a cane; corrupt police chief in a long coat; gang warlord in an armoured vest; executive in a walking mech suit; hollow bronze armour king with a glowing chest; giant cave worm |

### 3. Firearms, ammo, money, effects: 6 images (`ow_items`)

| Job | Layout | Entries |
|---|---|---|
| Held guns A (sunburst, existing weapon layout, pivot at grip) | 3 x 2 | pistol, revolver, machine pistol, shotgun, assault rifle, sniper rifle |
| Held guns B | 3 x 2 | rocket launcher, flamethrower, taser, baseball bat, crowbar, police baton |
| Gun icons (flare, item sheet) | 4 x 3 | the twelve weapons above as inventory icons |
| Ammo and money icons | 4 x 4 | pistol ammo box, machine pistol magazine, shotgun shells, rifle magazine, sniper rounds, rockets, fuel canister, firebomb bottle with rag, roll of banknotes, stack of banknotes, credit chip, gold bar, car keys on a red ring, car keys on a plain ring, keycard, wrench |
| Vehicle and street icons | 4 x 3 | jerrycan, repair kit, spray can, parking ticket, siren light, tyre, steering wheel, satchel of cash, phone, map, lockpick, badge |
| Effects (sunburst) | 3 x 3 | bullet tracer, shotgun pellet spread, rocket with flame, flame burst, muzzle flash, tyre smoke puff, flashing siren glow, spark shower, stylised red paint splash (used only by mature games with `look.gore`; never realistic) |

Roles: guns `gun` plus the weapon kind they fit (`ranged_shot`, `ranged_auto`, `ranged_spray`, `thrown_bomb`, `melee_swing`); ammo `ammo`; money `currency`; car keys `vehicle`.

### 4. City biome sets: 45 images (`biome:downtown`, `biome:suburbs`, `biome:harbor`)

A full biome set each, through the existing `biomeJobs` (`taxonomy/biomes_e.ts` with the same `BiomeArt` shape): six prop sheets covering all twelve decor categories (about 32 props), ground, wall, floor and path textures, a cap strip, a platform strip and three backdrops. Content to ask for:

- **downtown**: glass towers and brick walk-ups as structures, traffic lights, street lamps, hydrants, newsstands, bus stops, billboards, parking meters, planters with trees, dumpsters, vending machines, cafe tables, neon shop signs (as light props).
- **suburbs**: houses with porches, garages, picket fences, mailboxes, hedges, garden gnomes, lawn chairs, basketball hoop, barbecue grill, trampoline, palm and maple trees, kerbside bins.
- **harbor**: cranes, stacked containers, warehouses, bollards, coiled ropes, fish crates, buoys, lighthouse, pier lamps, forklifts, oil drums, gulls on posts.

### 5. Road, facade and roof textures: 30 images (`ow_textures`, flare, existing `texture` type; facades as `strip`)

Slot keys `terrain:<biome>:road|marking|sidewalk|facade|roof`. For each of `downtown`, `suburbs`, `harbor` and the existing `city` (old town): road surface (`xy`), lane marking strip (`x`, white and yellow dashes on transparent), sidewalk pavers (`xy`), one facade (`x`, exactly one storey tall with windows and a ledge, lit-window variant not needed: the renderer lights windows by a hash), one roof (`xy`). Plus six extra facades as alternates (glass office, brick apartments, shop fronts with awnings, warehouse corrugated metal, stucco house, timber frame) and four natural road surfaces (dirt road, cobbled lane, gravel track, plank boardwalk) for the wilds and fantasy towns.

### 6. Blocks, plants, stations, placeables: 25 images (`ow_blocks`)

- **Block textures** (flare, `texture`, `xy`, top view, 20): stone, cobblestone, dirt, sand, clay, snow, wooden planks, log bark, brick, glass, iron plate, coal ore, iron ore, copper ore, gold ore, crystal ore, glowing sunstone ore, black ashstone, root-laced seal stone, mossy stone. Roles `block` plus the material. The 3D renderer draws them on cubes (darker sides), the 2D renderer as tiles.
- **Plants** (sunburst sheet 3 x 2): tall pale grass clump, berry bush, cotton plant, wheat crop, mushroom cluster, reeds. Roles `block`, `plant`. Trees are not generated: tree blocks resolve to each biome's existing `tall` tree props.
- **Stations and placeables** (sunburst, existing `sheet` and `states` types, 4 images): workbench, anvil on a stump, sawhorse, alchemy table, loom, bed with a quilt, storage crate, standing lantern post, wooden door; furnace, forge and cooking pot each as an off/on `states` pair (lit ones carry `light`). Roles `block`, `station` or `built`, and `object` plus the object type for bed and storage.

### 7. Tools and materials: 6 images (`ow_items`)

- **Tool icons** (flare, 2 sheets of 4 x 3): axe, pick, shovel and sword in wood, stone, iron, crystal and sunsteel (tiers 1 to 5; 20 icons). Roles `tool`, the tool kind, and `tier1` to `tier5`.
- **Held tools** (sunburst, existing vertical weapon layout, 2 sheets of 3 x 2): pick and axe in the five tiers, pivot at the grip. Roles `tool`, `melee_swing`.
- **Material icons** (flare, 2 sheets of 4 x 3): log, plank, stick, fibre bundle, stone chunk, coal, iron ore, iron ingot, copper ingot, gold ingot, crystal shard, sunstone, clay ball, brick, glass pane, rope, cloth, leather, bone, seed pouch, key of iron and sunstone, blueprint scroll, gear, oil flask. Roles `material` (blueprint `blueprint`).
- Block items have no icon of their own: the HUD draws a small cube from the block's texture, or the prop for stations and placeables.

### 8. Point-of-interest set pieces: 8 images (`ow_props`, sunburst, structures 2 x 1)

Garage with a roll-up door; clinic with a red cross; police station with blue lamps; pawn shop with barred windows; diner with a neon sign; gas station; brick safehouse walk-up with a fire escape; race start arch with chequered banner; pier with a crane; red and white lighthouse; camp of tents around a fire; cave mouth with timber shoring; ruined watchtower; black spire gate; workshop shed; log cabin home. Roles `poi`, the `POI_KINDS` id, `structure`.

### 9. Modern interior furniture: 1 image (`ow_props`, sunburst, 3 x 3)

Sofa, television on a stand, shop counter with a till, gun rack wall, garage tool wall, hospital bed, office desk with a computer, lockers, fridge. Roles `furniture`, `wall` as fits, `modern`.

### Not generated

Map and HUD icons (drawn in code as SVG); minimap and map imagery (rendered from the world); lane lines on roads in 2D (drawn from the marking texture); portraits (none exist today either).

### As generated (A1)

Everything above was generated and reviewed, with these differences:

- **Declined by the image provider, not made**: held guns B (rocket launcher, flamethrower, taser) and the gun inventory icons, in the original and in a plainer wording. The melee part of the icon sheet (bat, crowbar, baton) was made on its own. Held guns A went through in a plainer wording.
- **Facades** are seamless `xy` textures (one storey per tile, repeated along the wall and once per floor), not transparent strips, so a 3D wall has no holes.
- **Wrecks** are reached through the slot keys `vehicle:_wreck_car`, `vehicle:_wreck_heavy`, `vehicle:_wreck_bike`.
- **Added**: generic looks for the open-world object types that had none (`safehouse` door, `garage` bay, `race_gate`), roles `object` plus the type, so those types can be enabled.
- Held tools are drawn in one sheet per tool kind (picks on a three by two grid).

Details for renderers (frame order, pivots, sizes): "Open-world art" in [ASSETS.md](ASSETS.md).

## How the new art maps to slots

| Slot key | Resolves to | Matching |
|---|---|---|
| `vehicle:<id>` | kind `vehicle` | tags of the spec look, role = the vehicle's kind; alternates of the same role; hue from the look or a seeded paint hue per traffic copy |
| `ped:<id>` | kind `character` with role `npc` | tags; prefer `modern` and `civilian` when the game is a city |
| `enemy:`, `boss:`, `npc:` | as today | the modern entries join the search pool |
| `weapon:<id>` | kind `weapon` | for guns, role `gun` and the weapon kind |
| `item:<id>` | kind `item` | item kind role (`tool`, `material`, `ammo`, `currency`, `vehicle`), tool tier tags |
| `block:<id>` | tree: the biome's `tall` tree props; plant, light, station, placeables: props with roles `block` and the block kind; rock, ore, soil, built, seal: textures with role `block` | tags of the block's look |
| `poi:<kind>:<biome>` | props with roles `poi` and the kind | biome preferred, otherwise any, hue-shifted toward the district palette |
| `terrain:<biome>:road`, `marking`, `sidewalk`, `facade`, `roof` | textures with that role | the biome's own, else `city`'s, else the biome's `path` (road) or `wall` (facade) |

## Running it

```bash
# 1. Dry run each group: job count and cost
NODE_USE_ENV_PROXY=1 pnpm --filter @gen/assets gen -- --only vehicles --dry-run
# 2. Generate in this order (each group can be reviewed while the next runs)
NODE_USE_ENV_PROXY=1 pnpm --filter @gen/assets gen -- --only vehicles --concurrency 4
NODE_USE_ENV_PROXY=1 pnpm --filter @gen/assets gen -- --only modern --concurrency 4
NODE_USE_ENV_PROXY=1 pnpm --filter @gen/assets gen -- --only biome:downtown,biome:suburbs,biome:harbor
NODE_USE_ENV_PROXY=1 pnpm --filter @gen/assets gen -- --only ow_textures,ow_blocks,ow_items,ow_props
# 3. Review: contact sheets per group, frame montages for directional sets
pnpm --filter @gen/assets gen -- --only vehicles --contact
pnpm --filter @gen/assets exec tsx scripts/review-frames.ts vehicle dir /tmp/review
# 4. Redo what fails review (wrong facing, inconsistent views, text or logos in the image)
NODE_USE_ENV_PROXY=1 pnpm --filter @gen/assets gen -- --redo veh_police_cruiser --note "all five views the same car, light bar on the roof"
# 5. Manifest, tests, commit files + manifest + _jobs + ledger, ask the lead for a deploy
pnpm --filter @gen/assets gen -- --manifest && pnpm vitest run packages/assets
```

Review rules beyond the automatic checks: every directional sheet shows the same vehicle in all six cells, facing as listed; no readable text, logos or brand shapes anywhere; modern characters read as adults; nothing gory (the paint splash is the only red effect); colours sit with the existing library on a side-by-side contact sheet with a forest and a village set.
