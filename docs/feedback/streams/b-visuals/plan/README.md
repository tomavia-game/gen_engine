# The visual plan: base art, wrong kinds and state images (evidence)

Stream B, 2026-12-14. The plan's design and rule are in `docs/PIPELINE.md` ("The visual plan") and in the
header of `packages/pipeline/src/visuals/stateImages.ts`.

## 1. The study's round A bundles, checked offline

`pnpm --filter @gen/pipeline exec tsx scripts/visual-plan.ts --bundle cannery.json --bundle ringside.json --bundle sky.json`
over the shipped bundles of the study (`docs/study/2026-12-14/` on the study branch; fetched from the CDN, read as data).
Full output: `study-round-a.txt`. A stored bundle has no job, so "poor" is recomputed the way the offline picker scores
it (the job's matching model may have called some of them a fit) and "why no image" is an inference.

| Game | Base slots ok / poor / wrong kind / made / none | Needs new art |
|---|---|---|
| Cannery Row (`4i84b8mgvg9kd665`, city) | 32 / 8 / 13 / 2 / 0 | 21 |
| Ringside Couriers (`ubc7ijqbagif6md2`, city) | 32 / 11 / 9 / 1 / 0 | 20 |
| Sky Shepherd (`mzx2mip3axz69yff`, core) | 37 / 9 / 11 / 0 / 0 | 20 |

The old plan said "missing 0, generated 0" for all three. What the study saw drawn wrong, against the check:

| Study finding | Slot, asset | Plan says |
|---|---|---|
| cannery-06 patrolman is a kobold | `enemy:patrolman` `enm_kobold_miner` | wrong_kind: a person drawn as a monster |
| cannery-06 gangster is a police officer | `enemy:krall_gunman` `enm_m_officer_pistol` | wrong_kind: a gangster drawn as a police officer |
| cannery-06 detective is an alien | `enemy:detective` `enm_alien_grunt` | wrong_kind: a person drawn as a monster |
| cannery-06 riot squad is a robot | `enemy:riot_squad` `enm_shield_bot` | wrong_kind: a person drawn as a machine |
| cannery-06 yard watchman is a tribal mask | `enemy:yard_watchman` `enm_tribal_mask` | wrong_kind: a person drawn as a monster |
| cannery-06 Victor Krall (boss) is a molten golem | `boss:victor_krall` `bos_m_hollow_king` | wrong_kind: a person drawn as a machine |
| cannery-06 Victor Krall has two pictures | `npc:victor_krall` `npc_mechanic` | wrong_kind (reported as "a fantasy figure in a modern setting"; the two-looks check also holds) |
| cannery-06 Lou Gatto is a businesswoman | `npc:lou_gatto` `chr_m_businesswoman` | wrong_kind: a man drawn as a woman |
| cannery-07 revolver item is a wooden sword | `item:revolver_item` | wrong_kind: a gun drawn as a blade |
| cannery-07 liquor crate is a rye loaf | `item:liquor_crate` | wrong_kind: a crate drawn as a food |
| cannery-07 fire bottle weapon is a fire staff; brass knuckles a dagger | `weapon:fire_bottle`, `weapon:brass_knuckles` | wrong_kind |
| cannery-08 harbour launch is a pirate sloop | `vehicle:harbour_launch` | wrong_kind: a fantasy figure in a modern setting |
| ringside-16 Comet hover-bike is a bubble car | `vehicle:comet` `veh_hover_car` | wrong_kind: a bike drawn as a car |
| ringside-16 Cargo Hauler is a pickup | `vehicle:cargo_hauler` `veh_pickup` | wrong_kind: a cargo truck drawn as a pickup |
| ringside-16 police cruisers are civilian sports cars | `vehicle:patrol_cruiser`, `vehicle:interceptor` | wrong_kind: a law vehicle drawn without police markings |
| ringside-16 Dock Skiff is a pirate sloop | `vehicle:dock_skiff` | wrong_kind: a fantasy figure in a modern setting |
| ringside-17 Comet Bike item is a crystal shard; Dart Pistol a golden sword; static grenade weapon a blaster | `item:comet_bike`, `item:dart_pistol`, `weapon:static_grenade` | wrong_kind |
| sky-16 sky-goats are horses | `vehicle:bramble`, `vehicle:cloudhorn` | wrong_kind: a goat ridden, drawn as a horse |
| sky-16 Barley (a sky-goat) is an old king | `npc:barley` `npc_king` | wrong_kind: a goat drawn as a person |
| sky-16 Rumble has two looks | `npc:rumble` `npc_ghost_lady` | wrong_kind: one character with two looks |
| sky-16 Thistle Hopper is an alien blob | `enemy:thistle_hopper` | wrong_kind: a space figure in a game with no space |
| sky-16 Cliff Quail is a manta; Pine Marten a bear cub | `creature:cliff_quail`, `creature:pine_marten` | wrong_kind: a bird drawn as a fish; a weasel drawn as a bear |
| sky-01 shepherd's crook is a sword; sky-16 lamb bell, wind chime | `weapon:shepherds_crook`, `item:lamb_bell`, `item:wind_chime` | wrong_kind |

Still missed: the Krall Ledger as a magic tome and the drum magazine as sniper rounds (same object class); the three
storm enemies sharing one cloud (a variety problem, not a kind); Rumble the boss as a shadow lord (both "spirit"; the
two-looks flag sits on the NPC); 1930s period (modern cars in a 1930s town, cannery-08: the check knows modern versus
fantasy, not decades); world slots (Home Fold as a laser gate, POIs, roofs: the base report covers entity slots only).
Fixture false positives found and fixed while tuning (a gull tattoo, a statue knight); left as judged flags: the
saltmarrow driver drawn as a toad and the guard as a shield bot (true), and sundered vale's scarecrow drawn as a robot
helper (debatable).

**What would be generated for the study games** (the stack's cap of 6 images, the counts each game really used).
By default now (issue #61, `assets/spend.ts`), the early pass spends the whole allowance on the hero, bosses and three
signature enemies whose pick is poor or the wrong kind, most central first; with `PIPELINE_STATE_IMAGES=1` what is
left then goes to named characters, people and animals (`visuals/act.ts`), then to the poses of the sprites made.

- Cannery Row, 3 left. Default: `boss:victor_krall` (golem to a man in a white suit), `enemy:krall_gunman` and
  `enemy:patrolman` (the 1930s police): 3 images, about $0.13, allowance used up. The detective, riot squad and
  watchman stay wrong (not signature enemies, and no image left), and so do Lou Gatto and the NPC Victor Krall.
- Ringside, 4 left. Default: `enemy:patrol_drone` (poor), 1 image, $0.044; with the switch also `npc:governor_calder`,
  `npc:vesh`, `ped:ped_rain_commuter`. The hover-bike (`vehicle:comet`) is reported wrong_kind but **never generated**:
  a vehicle needs five directional views and a top view, which one image cannot give. It spends nothing. Same for the
  police cruisers, cargo hauler and skiff: these need library art (stream I) or a vehicle-sheet generator.
- Sky Shepherd, 5 left. Default: `boss:rumble`, `enemy:storm_wisp`, `enemy:thistle_hopper`, `enemy:gust_sprite`
  (4 images, about $0.18); with the switch also `npc:barley`. The goat mounts are not generated (vehicles).

Stored bundles have no job, so "poor" here is the offline picker's flag; in a job the queue reads the job's own picks.

**Why allowances went unused** (cannery used 3 of 6, ringside 2, sky-shepherd 1): the asset stage generates only for
the hero, bosses and three signature enemies (`genPriority` > 0), and only when the pick's fit is `poor` or `none`;
the matching model's `fit` replaces the offline picker's poor flag (`resolve.ts matchEntities`), so a golem it calls
"ok" is kept; nothing judges kind; NPCs, people, animals, items and vehicles have priority 0. The cap and the deadline
were not the cause in these games.

## 2. The real job

Prompt: "a side-scrolling platformer where you play a little lamplighter made of dripping candle wax with moth wings,
who climbs a paper lantern festival tower to stop a giant origami crane folded from old newspapers". Local CLI
(`gen.ts`, OpenAI stand-ins for the text models), `PIPELINE_STATE_IMAGES=1 MAX_IMAGES_PER_GAME=12 MAX_USD_PER_GAME=1.1`.

Four runs of this prompt were needed; each one taught something:

| Run | Cost | Images | What happened |
|---|---|---|---|
| 1 | $0.8642 | 6 | Rule fired (9 states earned) but every one `deadline`: the plan acted only at the end of the job, 145 s into 170 s. Moved the poses to right after the early sprites. |
| 2 | $0.8688 | 6 | The provider refused the hero's sprite (safety system) and the plan's base spend asked for it again: fixed, a refused sprite is never asked again. Poses waited behind the base sprites: now they run alongside. |
| 3 | $1.0410 | 9 | The edit call failed: the image model rejects `input_fidelity` (400). Removed. |
| 4 | $1.0590 | 10 | **3 state images made**: `player.hurt`, `enemy.hurt paste_pot`, `enemy.tell parcel_ram`. |

Spent in all: **$3.83** (with $0.0008 intake each).

Run 4's report (`run-visuals.json`): reachable 48, matched 28, derived 17, **generated 3**, missing 0. Base: matched 9,
poor 9, wrong kind 1, generated 6 (hero, 4 enemies, 1 NPC), none 0. `needsNewArt` 17, `madeNewArt` 9. Poor base
matches listed in the report: `npc:pip` as `chr_mouse_knight` (its sprite call timed out), the Glow Flea weapon as a
star wand (wrong kind: a bell drawn as a staff), the Wax Pea as a bubble gun, the Wick Whip as a star wand, the Flea
Bell as a trident, the Skate Soles and Wing Comb as fairy wings, the Wax Button as a cheese wedge, the crane's and
paste pot's projectiles as a laser bolt and a wooden arrow. Six earned states were not made: four `deadline` (the
poses of the two enemies the plan's own base spend made, which waited for a slow NPC sprite that then timed out) and
`enemy.hurt parcel_ram` aborted by the deadline.

Each state image cost about $0.048 (an edit: $0.044 output plus its input image) and took 17 to 23 s, alongside the
fill stages. The frames (in the bundle as `frames.hurt` / `frames.tell` of the sprite's own asset, written beside the
idle pose):

- `player-states.webp`: idle, then hurt. Usable: the same wax girl, cap, wings and dress, recoiling with eyes shut.
- `enemy_parcel_ram-states.webp`: idle, then tell. Usable: the same parcel ram, head lowered, frowning, front hoof up.
- `enemy_paste_pot-states.webp`: idle, then hurt. Half usable: the same jar, but the edit gave it arms and legs the
  idle sprite does not have, and small hit marks; in play it flashes for a fraction of a second, so it reads as a hit,
  but the body changes shape.

## 3. What turning the switch on by default would cost

Base sprites by kind are already on by default (issue #61). The switch adds named characters, people and animals,
and the poses. It spends only the job's existing allowance (6 images on the stack), so no more than today's cap: about $0.05 per
image left unused today, 2 to 5 per game (about $0.10 to $0.25), and nothing in wall time when the early sprites
finish in time (the poses run alongside the fill stages). Recommended on by default after the runtime check below and
one regional and one open-world job on the stack.
