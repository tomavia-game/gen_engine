# Assets

Every game draws from one shared library of painted sprites, textures and backdrops in a single storybook style. Games reference art by slot; the pipeline resolves slots to library assets; the browser loads them from the CDN. Per-game images are the exception: the title card, and a custom sprite only where the library has nothing suitable.

## The library

`library/` is committed to the repo (about 90 MB) and synced to S3 under `lib/` by every AWS deploy (`infra/deploy.sh`), so the CDN serves it at `<cdnBase>/lib/<file>`.

```
library/
  manifest.json        the catalogue: one entry per asset (3,338 entries: 396 of them open-world art, 123 from the fleshing-out round, 813 from the feedback round, 124 for ancient Egypt and old Japan)
  ledger.jsonl         every image request made while generating the library, with its cost
  _jobs/<job>.json     one record per generation job: attempt used, problems found, assets produced
  _spike/              output of the first image-generation test; not referenced by games, not synced
  backdrop/ boss/ cap/ character/ creature/ effect/ enemy/ item/ projectile/ prop/<biome>/ prop/objects/ texture/ vehicle/ weapon/
```

The table below is the library before the feedback round; "Feedback-round art" further down lists what that round added, and "Art of a culture" what came after it (3,338 assets in all: 1,543 props, 412 items, 294 textures, 256 enemies, 232 characters, 114 creatures, 104 backdrops, 90 bosses, 88 vehicles, 87 weapons, 47 projectiles, 38 effects, 33 caps).

| Kind | Count | Notes |
|---|---|---|
| prop | 1,029 | Scenery and interactables: about 32 per biome for 30 biomes, plus 69 generic objects (doors, chests, switches...) |
| item | 221 | Pickups and inventory icons |
| texture | 150 | Seamless terrain: ground, wall, floor, path and platform per biome |
| enemy | 133 | Animated strips: idle, walk (2 frames), tell, attack, hurt |
| character | 93 | Heroes and NPCs, animated |
| backdrop | 90 | Far, mid and near parallax layers per biome |
| weapon | 45 | Held weapons, pivoted at the grip |
| boss | 32 | Animated: idle, tell, attack, hurt |
| cap | 30 | Top-edge strips (grass fringe, snow) per biome |
| projectile | 28 | |
| effect | 24 | |
| creature | 54 | Animals for `spec.creatures`, one side view each (fleshing-out round, below) |

There are no portrait assets: dialogue portraits use the character's own sprite.

### Manifest entries

The `Asset` type is in `packages/spec/src/assets.ts`. The fields that matter when using or extending the library:

- `id`, `kind`, `name`, `desc`, `tags` (lower case, what it is, biome, mood, colours, role), `biomes`: used by search and by the matching model.
- `file`: path relative to the library root, also the CDN key. Animated assets are one horizontal strip per file.
- `frames`: rectangles by animation name. Static assets have a single `idle` frame. Each frame has a **pivot** (`px`, `py`) in pixels: upright things pivot at bottom centre (the feet), hanging props at top centre, held weapons at the grip, and items, effects and projectiles at the centre (`defaultPivot` in `packages/assets/src/process.ts`).
- `tiles`: intended drawn height in tiles at scale 1.
- `facing`: which way the drawn sprite faces in the file (`right` for characters, enemies, bosses and projectiles; `front` for props; `none` for textures, items and backdrops). The renderer flips by the entity's facing.
- `hue`, `hueShare`, `colors`: dominant hue and palette, used for recolouring and matching.
- `tile`: `xy` for seamless textures, `x` for strips and backdrops that tile horizontally.
- `light`: radius and colour for emissive props (184 assets).
- `roles`: hints for generators and matching, for example `tall`, `bush`, `rock`, `small`, `structure`, `light`, `container`, `hanging`, `wall`, `furniture`, `water`, `sign` (the decor categories in `packages/spec/src/slots.ts`), and for creatures their archetype fit (`walker`, `charger`, `flying`, `hopper`...).
- `source`: model, sheet and batch, for tracing.

### Conventions

- **Animation names** (`AnimName`): `idle`, `walk`, `jump`, `attack`, `hurt`, `tell`, `dead`, `cast`, and for objects `open`, `closed`, `on`, `off`. The sim's animation states (`Anim` in `sim.ts`) are mapped onto these; anything missing is animated procedurally (squash and stretch, bob, lean, swing arcs).
- **Style.** Every prompt starts with the style bible in `packages/assets/src/style.ts` ("Hand-painted storybook 2D game art: soft gouache and watercolor texture... thin dark warm-brown ink outline..."). Per-game sprites in the pipeline use the same text.
- **Immutable files.** The CDN caches library files for a year. A changed image needs a new file name; only `manifest.json` is replaced in place (60-second cache).

## How slots resolve

1. **Slot keys.** Specs and generators ask for art by slot key (`packages/spec/src/slots.ts`): entity slots such as `enemy:moss_crab` or `npc:old_keeper`, and world slots such as `prop:forest:tall`, `objtype:chest:cave`, `terrain:snow:ground`, `cap:snow`, `backdrop:snow:far`.
2. **Offline resolution** (`packages/pipeline/src/assets/offline.ts`). Every slot gets a pick without any model: world slots by kind, biome and role, with every other asset of the same biome and role as alternates; entity slots by searching the look tags (`packages/assets/src/search.ts`) and reranking by suitability (a flyer gets a flying creature, a brute something heavy, a boss an asset whose roles name its attack patterns). Every entity slot is held to the kind of thing its look names before anything else counts (`kind.ts`, issues #55, #57, #87): the figure of the hero, named characters, bosses, enemies, passers-by, animals and mounts (`figure.ts`: the species of the head noun, so an "archivist spirit" is a spirit and a "hedgehog shopkeeper" a hedgehog; the sex from the look, the titles of the name such as "Mrs." or "Dr.", and the pronouns of the character's own text); the head noun of the look and of an object's name (a crate, a revolver, a cloud, a cop, a taxi); a vehicle's kind role, police art for a law vehicle (any car kind's, so a `fast_car` interceptor reaches the police cruiser) and never police art for a civilian one. Inside the kind the look's words lead: archetype roles count half, and the look's own nouns in an asset's name count ("White Suit Boss" for a man in a white suit, "Box Truck" for a cargo truck, "Doctor" for Dr. Pell); the right kind comes before the setting (a modern dock's skiff is the skiff drawn for the tropics). When nothing in the library is that kind, the best pick is still returned, flagged `kindMismatch` with a short reason ("a scarecrow drawn by Farm Girl (a person)") and poor, so it gets a custom sprite when it has priority. Grouped slots (enemies, items, vehicles, NPCs) take an unused asset only when it is the same kind, the same body and archetype family, and still a good text match; otherwise they share the asset, told apart by a hue turn (three storm clouds stay clouds, two hover-bikes stay hover-bikes). The hero and the named characters never share an asset while a fitting one is free, and a reused one gets a hue turn. The cast keeps one proportion: the first library's people are chibi (tag `chibi`, batches `heroes` and `npcs`), the modern and feedback-round casts adult (tag `adult`, role `modern` or a setting role); the hero's art sets which, and a named character of the other proportion gives way to an alternative of the hero's that matches about as well. Generic furniture leaves out pieces made for one kind of place (a hospital bed, a shop counter); an interior's room pieces (`prop:<biome>:furniture:<place>`) draw only furniture of that kind of room, else the biome's plain furniture; and a regional game whose words are modern, neon or science fiction draws its `city` biome from the modern `downtown` set. The title card is told to draw the library hero the game will show.
   - **What flies and what is held** (`shots.ts`, #88). A projectile is searched by what flies, never by the look of the creature that shoots: a gun (by weapon kind and gun words) fires a bullet or a shotgun's pellets in every kind of game, and so does an enemy or boss whose look carries a gun (and, in a city open world, any shooter whose look and element name nothing else); a thrown thing flies as itself (a cog toss is the gear shot, a fire bottle a burning flask); a launcher shoots what its look says it hurls, else what such a launcher shoots (a bow an arrow); a creature's look gives only the nouns of what it spits (ink, venom, a bottle in its hand), else its element's shot, else its place's (a station's turret fires laser bolts). A thrown bomb is held as its item icon; any other thrown weapon as the thrown-weapon art its words find, never a gun. `ranged_auto` weapons have a projectile slot.
   - **Objects by what they are called** (#60). An object of a type whose one look is all a player sees (`pylon`, `breakable`, `push_block`) is drawn by a prop that is the thing its name says ("Lantern Pumpkin", "Apple Crate"), from anywhere in the library, when that prop stands on the ground (pivot at the base), is at most 2.5 tiles tall and, for a push block (stretched to its collider), about square. Types whose state is the mechanic (chests, doors, switches, plates, checkpoints, torches, laser gates) keep their role art, which has the `open`/`closed` or `on`/`off` frames. A regional landmark is the thing its name says from its place's own set when there is one ("Front Desk": the reading desk), else from another plain outdoor or indoor set (#309: a meadow's "Fountain of Swans" is a castle or street fountain; never from a set with a mood of its own such as the crypt or the sweet shop, and never where a theme or a culture chose the set). When neither has it, the place's best pick stays if it is of the same kind (`sights.ts`, one table of words: a plain building for a house, shop, library or post; a jetty or wharf for a pier or slip; a gate for a door), or if it shares a word with the landmark's look; a den, nest or chamber in a cave takes a cave mouth. Buildings with a trade of their own (a clinic, a sheriff's office, a wizard's tower) never stand in for a plain one. In a game with a culture a building takes that culture's own building first, then a neutral one of the place. Otherwise the place's own plain sign is drawn (role `sign`), so no unrelated building is. Its alternates follow the same rule, because the browser draws them too. Such a landmark is `poor` in the visual plan. Landmarks and decor never draw an object's mechanic picture.
   - **The set a place draws from** (`THEME_RULES` in `slots.ts`, #59): one line per rule, first match wins, on the title, the tagline and the names of the regions of that biome. The inside of a clock or a machine (in a castle, dungeon, temple, ruins, crypt or library region) draws the `factory` set; a hotel, manor, inn or museum (in a castle, temple or ruins region) the `library` set, and its cellars' objects the wood family (`themeObjectFamily`); a wood the game calls haunted the `haunted` set; a modern or neon regional game's `city` the `downtown` set. A game of ancient Egypt draws its halls, towns and fields from `desert`, one of old Japan or East Asia its villages, castles and towns from `temple` (whose props and backdrops are East Asian; the ground, floor and wall textures stay the place's own): `CULTURE_ART`, before the other rules. Street art a wild district asks for comes from the village before any other biome's.
   - **Era** (`eraOf`, `presentDay` in `setting.ts`, #89). A game whose words (the tone line included) name a period before today (1930s, prohibition, noir, gaslight, Victorian) ranks plainly present-day art down (the modern traffic set except what is tagged `retro`, vending machines, neon, traffic lights, televisions; and anything of the far future or the wasteland) and art carrying the role `period` up. The setting is unchanged: a 1930s city is still a modern-family city for its people and places.
   - **Culture and age** (`culture.ts`, #298, #317, #55). `cultureOf` reads `egyptian` or `east_asian` from the title, tagline, synopsis, hero look and region names: one sure word (Egyptian, samurai) or two hints (pyramid and scarab), and never in a game whose words are of the present day or later. `originsOf` reads where a picture belongs: its roles first (`egyptian`, `east_asian`, `frontier`, `western`, `medieval`, `haunted`, `tropical`, `wasteland`, `scifi`, `modern`, `period`), then words of its name, tags and description, then its set (a prop or backdrop only in `temple` is East Asian; art only in the modern town and station sets is modern). A picture with none of these is neutral, and plain armour, robes and furniture are. In a game with a culture, foreign pictures leave every pool in which a neutral or fitting one remains, so neither the picker, its alternates nor the model's shortlist holds them; fitting ones rank up, and lead when the look names the culture. A look that itself names the other culture keeps its art. A foreign picture that had to stay is flagged as the wrong kind. Art with the role `egyptian` or `east_asian` is closed to every game without a culture (`ofSetting`), unless the slot's own look says a sure word of it (a visiting samurai), so a desert or a village elsewhere draws from the same pools as before that art was made. The title card reads the culture from the brief, so its hero is the hero of the game. Without a culture, a regional game whose own words name its age (`otherAges` in `setting.ts`) ranks people, enemies and bosses of another age down, as open worlds do. When most of what a game of a culture shows is not of it, the creator reads one line in `Job.changes` (`thinArtNote`).
   - **Animals.** A named character whose look is a plain animal (no clothes, tools or shop) is drawn from the `creature` art of its species before a dressed animal person.
3. **Model refinement** (`packages/pipeline/src/assets/resolve.ts`). The small model chooses among each entity slot's shortlist in one call and may set hue rotations. A choice is refused when it scores under 60% of the offline pick (`MODEL_MARGIN`), when it is another kind than the look names while the offline pick is of it, and, for the hero, a named character or a boss, when it is another species or sex than the look tags say or, for a character, an asset another named character already has (issue #56); portraits follow their character. The model's fit never clears an offline flag: what is drawn is judged again from the look, and a pick of the wrong kind has fit `wrong_kind` (with the `kindMismatch` reason), which, like `poor`, marks a priority slot for a custom sprite. The hero is first pinned to the character the title card drew while that character still fits the hero's look tags (`pinTitleHero`); a named character that held that asset moves to its next candidate that fits its own look and no other character has (`handOver`), and if it has none the hero stays as picked. If the model fails or time is short, the offline picks stand.
4. **Custom sprites.** For priority slots whose pick is poor, unresolved or the wrong kind of thing (hero, then the final boss, then other bosses, then signature enemies; `assets/spend.ts`, issue #61), the pipeline may generate a sprite within the per-game image and spend caps, process it like library art and store it with the game (`games/<id>/a/...`). These are not added back to the library. A custom sprite is one still image with an `idle` frame only (`processSprite`), where library characters, enemies and bosses carry `walk`, `hurt`, `tell` and `attack` frames.
5. **The visual plan's base report** (docs/PIPELINE.md, "The visual plan") classes every entity slot as it ended up: matched, poor, wrong_kind (a different kind of thing than the spec says: a cop drawn as a kobold, a hover-bike as a car), generated, reused or none, with why no image replaced it. With `PIPELINE_STATE_IMAGES=1` it spends the remaining allowance on the most prominent wrong-kind and poor slots, then on the poses a custom sprite lacks (the hero's hurt pose, a custom boss's hurt and wind-up), made as an edit of the sprite and written as extra frames of the same asset (`<slot>-states.webp`).
6. **Result.** `ResolvedAssets` maps each slot key to an asset id, up to four alternates, optional hue, tint and scale, or an absolute URL for a per-game image. It embeds the manifest entries it uses, so the browser needs no second fetch.
7. **In the browser** (`packages/runtime/src/assets/`). Props and landmarks vary among alternates by a hash of their world position, so a forest has varied trees that stay put between runs; terrain, caps, backdrops and entities use the primary. Hue rotations are baked into textures once. A room piece (`prop:<biome>:furniture:<place>`) that a bundle does not resolve, as in a game built before room pieces existed, draws its category's slot (`slotEntry` in `slots.ts`). Anything unresolved, unloaded or failed draws a placeholder, so a frame never waits.
8. **Decor planning** (`packages/runtime/src/render2d/decorPlan.ts`). Generators emit more decor than a scene can carry; the renderer decides what is drawn: structures and landmarks first, then lights, then tall scenery, then filler, a few per 6 by 6 tile cell, keeping paths clear and avoiding repeats of distinctive props. In a regional top-view area, container decor (a crate, barrel or pot) standing on walkable ground is left out, in 2D and in the diorama (`readsAsLoot`): it would read as something to smash open that never breaks. Containers on walls, hedges or water stay, and the open world's streets keep their dressing.

## Generating more art

Tooling is in `packages/assets`. Generation needs an OpenAI key (in the build workspace the proxy injects it, hence `NODE_USE_ENV_PROXY=1`).

```bash
# What would run and what it would cost, without requests
NODE_USE_ENV_PROXY=1 pnpm --filter @gen/assets gen -- --only biome:forest --dry-run

# Generate a group (heroes, npcs, enemies, bosses, items, weapons, fx, objects, biome:<id>, biome) or job ids
NODE_USE_ENV_PROXY=1 pnpm --filter @gen/assets gen -- --only enemies --concurrency 4

# Reject a result and regenerate it, with extra prompt text
NODE_USE_ENV_PROXY=1 pnpm --filter @gen/assets gen -- --redo enm_acorn_beetle --note "facing right, side view"

# Re-slice and re-encode from cached downloads (no cost), rebuild the manifest, write contact sheets
pnpm --filter @gen/assets gen -- --reprocess forest_tall
pnpm --filter @gen/assets gen -- --manifest
pnpm --filter @gen/assets gen -- --only bosses --contact

# Review one animation frame of every asset of a kind as montages
pnpm --filter @gen/assets exec tsx scripts/review-frames.ts boss hurt /tmp/review
```

What a run does (`packages/assets/src/runner.ts`): for each job in the taxonomy (`src/taxonomy/`), build the prompt from the style bible and the job's entries, request the image, cache the raw download under `.cache/assets-work/`, slice sheets into sprites by alpha components (`src/slice.ts`), trim, set pivots, check seams of textures and repair the tiling axis (`src/seams.ts`), measure hue and colours, encode WebP, and write library files plus a job record in `library/_jobs/`. A job with a record is finished, so reruns skip it. Then `manifest.json` is rebuilt from the records.

**Quality control.** Automatic checks reject an attempt when a sheet has the wrong number of sprites or rows, a sprite is cut off by the image edge, sprites touch each other, or the background is not transparent. A rejected attempt is regenerated up to twice and never reused. Then review by eye with contact sheets (`--contact`) and frame montages (`review-frames.ts`), and send bad results back with `--redo`. Checks cannot judge pose consistency or facing; that is what the review is for.

**Budget ledger.** Every image request is appended to `library/ledger.jsonl` with its token usage and cost. Before each request the client checks the ledger total plus in-flight estimates against the cap (`--cap`, default $110), so a run can never overspend across restarts. It also rate-limits requests per model per minute.

To add a new kind of art, add jobs to the taxonomy (`src/taxonomy/jobs.ts` and the per-group files), run with `--dry-run`, generate, review, commit the new files, `manifest.json`, `_jobs/` records and the ledger, and request a deploy so the CDN gets them.

## Open-world art

Added by work package A1 ([OPENWORLD-ASSETS.md](OPENWORLD-ASSETS.md) is the shopping list). Taxonomy in `taxonomy/vehicles.ts`, `modern.ts`, `openworld.ts`, `biomes_e.ts`, turned into jobs by `taxonomy/jobs_ow.ts` after every older job, so no existing id changed. Groups: `vehicles`, `modern`, `ow_items`, `ow_blocks`, `ow_props`, `ow_textures`, `biome:downtown`, `biome:suburbs`, `biome:harbor`.

**Directional sheets** (`dirs` job type, `dirPrompt` in `style.ts`): one 1536x1024 image per vehicle or mount, a three by two grid of the same vehicle. What the renderers need to know:

- `frames.dir` holds five frames in this order: **S** (facing the viewer), **SE** (front toward the lower right), **E** (side view, front at the right), **NE** (rear three-quarter, front toward the upper right), **N** (facing away). All five are drawn from above at about 50 degrees, as the 3D camera sees them. West-facing views are the mirrors of E, SE and NE. Pivot: bottom centre.
- `frames.top` is one straight-down view with the front pointing **east** (to the right); rotate it by the heading. Pivot: centre.
- `frames.idle` repeats `dir[0]`; `dirs` is 5; `facing` is `"none"`.
- All six frames share one scale, as drawn, so a renderer scales them all by the same factor. `tiles` is the vehicle's **length** in tiles (`VEHICLE.kind[kind].w` in tuning), which the E frame's width and the top frame's width correspond to.
- Vehicles with roof lights (police, ambulance) carry `light` and the role `siren`.
- The automatic check rejects a sheet with an empty or misplaced cell, or angled views whose heights differ by more than 30% of the tallest (45% for the side view, which is naturally lower). Review with `review-frames.ts vehicle dirs <out>`, which puts all six views of each vehicle on one row.

**Wrecks**: three generic entries (`veh_wreck_car`, `veh_wreck_truck`, `veh_wreck_bike`, roles `wreck` plus `car`, `heavy` or `bike`) with `frames.wreck` (and `idle`), drawn front three-quarter from above, pivot bottom centre. Open-world games resolve them under the slot keys `vehicle:_wreck_car`, `vehicle:_wreck_heavy` and `vehicle:_wreck_bike` (spec ids cannot start with `_`); `fast_car` and `hover` use the car wreck, `cart` the heavy one.

**Street textures**: `terrain:<biome>:road|sidewalk|roof` are seamless top-view `xy` textures; `marking` is a thin `x` strip of lane dashes to tile along a road's centre line; `facade` is a seamless `xy` front elevation **one storey tall per tile**, repeated along the wall and once per floor. Downtown, suburbs, harbor and the old town (`city`) have their own; six alternate facades and four natural roads (dirt, cobbles, gravel, boardwalk, with biome lists) cover other places.

**Blocks**: 20 top-view block textures (`tex_blk_*`, roles `block` plus the block kind and material) for rock, ore, soil, built and seal blocks, drawn on cubes in 3D and as tiles in 2D; plants, stations and placeables are upright props with role `block` (furnace, forge and cooking pot have `off` and `on`). Trees use each biome's tall tree props.

**Slots** (`packages/pipeline/src/assets/open.ts`, used by `offline.ts`): `vehicle:<id>` by kind role, never a wreck, with a hue rotation toward the first colour word of the look; `ped:<id>` from modern civilians in city games; `block:<id>` by block kind; `poi:<kind>:<biome>` from set pieces with roles `poi` and the kind; street terrain from the biome's own, else the old town's for the city biomes, else the biome's path, floor or wall. Generic objects in the city biomes take the tech family (wood in the suburbs). In open-world games guns prefer gun art, ammo, tools and money their kind and tier, and city games prefer the modern cast. `pnpm --filter @gen/pipeline exec tsx scripts/slot-coverage.ts --fixtures open_saltmarrow open_sundered_vale -v` lists every pick.

## State visuals (wrecks, effects, states)

Slot keys for how a mechanic leaves something on screen (`packages/spec/src/slots.ts`, `visuals.ts`; design and art brief in `docs/feedback/streams/b-visuals.md`). All are optional: a bundle without them draws the runtime's stand-in.

| Key | Meaning | Resolved from |
|---|---|---|
| `<base>#<state>` (`slot.state`) | A state of something another slot draws: `vehicle:cargo_van#wreck`, `objtype:breakable:forest#broken`, `enemy:moss_crab#hurt` | Not resolved from the library; the visual plan counts it when present (generated when its asset is `gen:`). The plan's own state images are not written here: a pose of a custom sprite goes into that sprite's asset as a frame (`frames.hurt`, `frames.tell`), which every renderer already reads |
| `vehicle:_wreck_<cls>` (`slot.wreck`) | The wreck of a size class: `car`, `heavy`, `bike`, `boat`, `cart`, `hover` (`WRECK_CLASS_OF` maps vehicle kinds; mounts have none) | Vehicle art with roles `wreck` + the class and `dirs: 5` (`frames.dir`, `frames.top`, `frames.wreck`), role `dirs` first. The legacy single views (`veh_wreck_car`, `veh_wreck_truck`, `veh_wreck_bike`) stay under the car, heavy and bike keys when no directional art exists |
| `fx:<name>` (`slot.fx`) | A game-wide effect: `explosion`, `fire`, `smoke`, `debris_metal`, `debris_wood`, `debris_stone`, `scorch`, `water_blast` | Effect art with roles `effect` plus: `explosion` + `flipbook`; `fire` + `flipbook` + `loop`; `smoke` + `flipbook`; `debris` + `metal`, `wood` or `stone`; `scorch` + `decal`; `splash` + `flipbook`. Flipbooks use `frames.idle` as the frame sequence |

`resolveStateSlots` (`packages/pipeline/src/assets/states.ts`) adds these after every other slot, only for effects and classes the game's mechanics reach (`reachableStates`); the visual plan (docs/PIPELINE.md, "The visual plan") then reports which states are covered by art.

## Fleshing-out art (animals, food, seeds, armour, notes, crops)

Added by work package A2 of [FLESHOUT.md](FLESHOUT.md). Taxonomy in `taxonomy/flesh.ts`, jobs in `taxonomy/jobs_flesh.ts`, appended after the open-world jobs. Groups: `flesh_items`, `flesh_blocks`, `flesh_animals`.

- **Item icons** (64): 28 food (raw and cooked meat and fish, bread, grain, milk, eggs, fruit, vegetables, stew, canned food, street food, drinks, one alien fruit), 8 seeds (pouches, packets, a sack, a seed potato, a glowing seed), 8 armour pieces (padded, ballistic, leather, plate, chainmail, two helmets, a sci-fi plate; roles `tier1` to `tier5`), 8 notes (letter, torn page, journal, photograph, tape, data chip, map scrap, folded note) and 8 collectibles for open worlds. Each carries its item kind as a role.
- **Crops** (9): upright plant props with roles `block`, `crop`, `plant` and the crop's word (carrot, potato, corn, pumpkin, cabbage, tomato, berries, seedlings, an alien glow crop); the older wheat crop prop has the same roles.
- **Animals** (54): asset kind `creature` (an additive value of `AssetKind`), files under `creature/`. One side view per file, facing right (`facing: "right"`), pivot at the feet, `tiles` the animal's height. Roles: `animal`, `creature`, the creature kinds it suits (`prey`, `herd`, `pet`, `steed`, `fish`) and words such as `mammal`, `bird`, `fantasy`, `alien`; `biomes` lists where it belongs. Wild, farm, companion and riding animals, fish and birds, cold, desert, jungle and town animals, and twelve fantasy and science fiction ones.

**Slots** (`packages/pipeline/src/assets/open.ts`): `creature:<id>` ranks every animal by the creature's name and look tags, with its kind as the first preference and its first region's biome as a bonus, and keeps three runners-up as alternates. In open worlds, items of kind food, seed, armor, note and collectible resolve only from icons with their kind's role (armour also prefers its tier). `block:<id>` of kind `crop` resolves to crop props.

## Feedback-round art (2026-12-14): new areas, state visuals, regional gaps

Added by stream I of the feedback round; the audit, the decisions, the review notes and the contact sheets are in [feedback/streams/i-art.md](feedback/streams/i-art.md). Taxonomy in `taxonomy/fb_*.ts`, jobs appended by `taxonomy/jobs_fb.ts` after every older job; every group name starts with `fb_`.

- **State visuals** (`fb_state_*`, for the visual-state table in `packages/spec/src/visuals.ts`): six **directional wrecks**, one per size class (`veh_wreck_<car|truck|bike|boat|cart|hover>_dirs`, roles `wreck`, the class and `dirs`), in the vehicle layout (`frames.dir` five views, `frames.top`, and `frames.wreck` = the south-east view); and **effect flipbooks** whose `frames.idle` is the sequence, all cells equal: `fx_explosion_seq` (8 frames), `fx_fire_loop` (6, pivot at the base), `fx_smoke_seq` (6, neutral grey for tinting), `fx_water_blast` (6), three debris sets of eight pieces (`fx_debris_metal|wood|stone`) and `fx_scorch` (three top-down burn marks). The older single-view wrecks stay for published games.
- **Settings for open worlds.** No new biome or district style: existing biomes got what a town needs, and every themed piece carries its setting as a role: `frontier`, `medieval`, `wasteland`, `snow`, `tropical`, `scifi`, `haunted`, `modern`, plus `wilds`, `industrial` and `rural`. Biome ids are shared between settings (`desert` is a frontier town and a wasteland, `city` a modern old town and a medieval capital), so the resolver reads the game's setting (`packages/pipeline/src/assets/setting.ts`, from the regions' biomes and the game's words) and prefers that role; with no clear setting everything resolves as before.
  - **Points of interest** (`fb_poi_<setting>`, 184 set pieces, two per image): every `POI_KINDS` id in each setting where it makes sense, tagged with the biomes it belongs to. `poi:<kind>:<biome>` looks for the setting's piece in the biome, then (town settings) the setting's piece anywhere, then as before. Landmarks made as sights (statues, fountains, great trees; roles `poi`, `landmark`) come before any building of the biome.
  - **Street sets** (`fb_street`): sidewalk, roof and two facades for `factory`, `village`, `castle`, `desert`, `snow`, `beach`, `space_station`, `haunted`, `farm`, `mountain`, `jungle` and `lab`; a road of their own where the shared natural roads look wrong; lane markings for `factory`, `space_station` and `lab`; six more facades for `downtown` and `harbor`. New facades carry the role `storey` and are preferred (see "Facades" below).
  - **Casts** (`fb_folk_<setting>`, `fb_foes_<setting>`, `fb_bosses_open`): about six townsfolk (roles `npc`, `civilian`, the setting), five hostile kinds and two bosses per setting, and the modern and countryside gaps (commuters, club goers, farmhands, human bosses in suits and coats, wolves, a bear). Pedestrians of a themed world come from its townsfolk; a city-family game in a frontier or medieval setting no longer prefers the modern cast.
  - **Vehicles and mounts** (`fb_vehicles`, 26 directional sets): worn pickup, tanker, tow truck, tractor, launch, trawler, skiff, raft, punt, outrigger, hay cart, rickshaw, stagecoach, pony, war horse, armoured horse, camel, mule, dog sled, snowmobile, dune buggy, war rig, scrap bike, hover truck, colony crawler, riding bird.
- **Regional gaps** (`fb_bosses`, `fb_enemies`, `fb_folk_regional`, `fb_weapons`, `fb_proj`, `fb_items`): the archetypes that side-view and top-view games asked for most and did not get: spirit, tree, clockwork and giant-animal bosses; toads, beetles, moths, ink and paper things, pipes and boilers, roots, statues, frost critters, imps; animal townsfolk, goblins, fishers, children, ghosts; thrown weapons (bombs with fuses, pots, kegs, coins, gears, stones), slings, orbs, fists; their projectiles; bomb icons.
- **Survival** (`fb_blocks`): six beds, campfire, brazier and torch post as off/on pairs, a chest, eight stations, seven block textures, nine tree-like blocks with biomes (cactus, bamboo, driftwood, giant mushroom...), six crops. **Animals** (`fb_animals`, 36 more single views) and **animated animals** (`fb_animals_walk`, 16 strips of `idle` and two `walk` frames under new ids `crt_<name>_w`, role `animated`, preferred by `creature:` slots; the 3D layer plays them).
- **A dark forest set for `haunted`** (`fb_spooky`): trees, hanging moss, ground pieces, lights, two set pieces, a floor and a trail texture and two backdrops. A wood (`forest`, `autumn_woods`) that the game's title, tagline or region name calls haunted, spooky, cursed, ghostly or eerie draws from the `haunted` set (`themeArtBiome`).

**Flipbook jobs** (`type: "flipbook"`, `processFlipbook` in `runner.ts`, prompt `flipPrompt`): the sheet is cut by its grid, not by alpha components (smoke and sparks come apart into many pieces); frames are registered on each other by `flip.anchor` (`center` as drawn in the cell, `bottom` on the base of each drawing, `each` on its own box) and written as equal cells.

**Facades.** The usual seam repair cross-fades a half-shifted copy of the image into the edges, which is right for ground but leaves a faint second row of windows at every storey joint of a facade (the "ragged window light" of the first open-world facades). Facade jobs now use `seam: "match"` (`matchEdges` in `seams.ts`: the edges are made to meet by a colour ramp, nothing is moved) and a prompt that asks for one centred opening with plain wall all round. Facades made this way carry the role `storey`, and `terrain:<biome>:facade` prefers them; the older facades stay in the library for published games.

**Other tooling changes.** Alpha below 20 is cleared before slicing (the image model sometimes leaves a wash of its backdrop that shows as a pale box); pose prompts forbid motion and emphasis marks and ask for held things to stay put; a directional sheet's `alias` adds `frames.wreck`; `scripts/batch-sheets.ts` writes review sheets as small WebP files; `packages/pipeline/scripts/art-audit.ts` measures the library against the stored games (poor entity matches, and street art or set pieces that are not of the district's biome or the game's setting).

**Three boss `hurt` frames were dropped** (`bos_clockwork_dragon`, `bos_frost_dragon`, `bos_swamp_hag`: they read as a second wind-up); those bosses flinch with the idle frame and the procedural lean. A review of every enemy and boss frame found no left-facing sprite.

## Art of a culture

Added on 2026-12-23 for the two settings the library lacked (#298, #317). Taxonomy and jobs in `taxonomy/cultures.ts`, appended after every older job; group names start with `cul_egy_` or `cul_jpn_`. Every piece carries its culture as a role, which is what the picker reads ("Culture and age" above).

- **Ancient Egypt** (role `egyptian`, 60 pictures; props list `desert`, tomb pieces also `crypt`): a painted column hall, gates, a pyramid and its door, a sphinx, a glyph wall, shrines and a tomb, columns, an obelisk, statues, palms and papyrus, jars, furniture and lamps; three doors, two chests, a torch, a lever and a checkpoint with both states; a child scribe (hero), an old scholar, a girl painter and a sandstone keeper; a jackal statue, a stone mask and a painted eye as enemies; a cat and an ibis; eight items; one backdrop of three layers.
- **Old Japan** (role `east_asian`, 64 pictures; props list `temple` plus `village`, `castle` or `autumn_woods`): thatched and tiled houses, a forge, a cellar, a tea stall, a torii shrine, a castle gate, wall, keep and courtyard, three bridges, maples, pines and bamboo, lanterns, a well, room furniture; a chest, a gate door, a lever and a checkpoint with both states; an elder, a smith, a woman in a kimono and a young man; six bandits and guards and a bandit lord (boss); eight items; a castle floor and wall texture. Its backdrops are the older `temple` ones.

Not drawn: Egyptian floor and wall textures, a pickup object for either culture, Japanese backdrops.

A house is drawn about 3.3 tiles tall here, not 5: it is wide, and a wide landmark at 1.6 times its size covers the people beside it, which makes the renderer fade it.

## What it cost

The library was generated on 2026-12-01 in about one hour (04:36 to 05:37 UTC): 966 image requests, $31.48 in total ($25.43 on `gpt-image-2.6-sunburst` for characters, creatures, props and sheets; $6.05 on `gpt-image-2.6-flare` for textures and icons), against an owner budget of about $120. A medium-quality 1024 image costs about $0.045. The ledger records 136 requests that did not return a usable image.

The open-world art (A1) was added the same day (10:22 to 10:57 UTC): 238 requests, $9.25, for 193 jobs and 396 assets. Vehicles, bosses and wrecks used `high` quality, which on these models costs about the same as `medium` ($0.04 per 1536x1024). The image provider declined two sheets (held rocket launcher, flamethrower and taser; the gun inventory icons) in their original and in a plainer wording; they were dropped, so gun pickups have no icon of their own (the melee icons exist).

The fleshing-out art (A2) was added on 2026-12-03: 14 requests, $0.54, every sheet accepted on its first attempt (ledger total $40.73 before, $41.27 after).

The feedback round's art (2026-12-14) took 605 requests and $22.94 (ledger $41.27 before, $64.21 after) for 655 assets, review redos included; five requests returned no usable image. Two redo requests (a sheet of thrown weapons and a sheet of slings) were declined by the image provider and were not sent again.

The art of ancient Egypt and old Japan (2026-12-23) took 66 requests and $2.39 (ledger $69.44 before, $71.83 after) for 124 assets, redraws included.

## Known issues

- Four-legged bosses tend to rear up in both the wind-up and the hurt pose, so the two can read alike at game size.
- The first open-world facades (`tex_<biome>_facade`, `tex_facade_*`) have a faint ghost row of windows from the old seam repair; new games get the `storey` facades instead.
- The `neon` treatment is disabled because edge glow on painted art was too noisy; the art was not made for it.
