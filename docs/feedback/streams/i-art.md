# Stream I: art for what the library lacks

Branch `claude/dazzling-turing-xmvez6-art`. Budget share: $60. Request 4 in [../../FEEDBACK.md](../../FEEDBACK.md).

## Goal

"Generating a bunch of new visuals across lacking categories (try to expand to new areas, like open world games are still a bit weak and limited as of now)." The library is what every game is drawn from, so a gap in it is a gap in every game of that kind. You are the only writer of `library/` in this round.

## What exists today (starting points; check them)

- The library: `library/` (2,394 assets in one painted storybook family; `manifest.json`, `ledger.jsonl` with what each asset cost; folders `backdrop`, `boss`, `cap`, `character`, `creature`, `effect`, `enemy`, `item`, `projectile`, `prop`, `texture`, `vehicle`, `weapon`). How it was made and checked: `docs/ASSETS.md`, `docs/OPENWORLD-ASSETS.md`, `packages/assets` (generation, slicing, checks, manifest) and its README.
- How games ask for art: slot keys (`packages/spec/src/slots.ts`), resolution in `packages/pipeline/src/assets/resolve.ts`, `packages/pipeline/scripts/slot-coverage.ts` and `library-survey.ts`, and the stored results of real runs in `packages/pipeline/smoke-results/` (which slots matched poorly or fell back).
- What the open-world generator can place: district styles, biomes and set pieces in `packages/worldgen/src/open/` and `docs/OPENWORLD.md`. Art the generator cannot place helps nobody.
- Known weak art, from `docs/STATUS.md`: flat tower facades, piers as tall boxes, plain cubes for placed beds, no spooky forest set, animals as single pictures with no walk frames, no portraits, inconsistent boss hurt poses, a few wrong enemy facings.
- A push to `main` that touches `library/` syncs it to the CDN.

## Deliverables

1. **An audit with numbers** in this doc: per category and per kind of game, what the library has against what games ask for. Use the slot-coverage script over the fixtures and the stored smoke results, the manifest's tags, and the list of new areas below. Rank the gaps by how many games they would improve.
2. **State visuals for stream B** (it defines the slots and the art brief; expect them early): wrecked and burnt vehicles for the vehicle sets, explosion, fire and smoke sheets, debris, scorch marks, and whatever else its coverage audit names.
3. **New areas for open worlds**, as far as the generator can place them today: sets that let an open world be somewhere other than a modern city or a forest (for example a frontier town, a medieval kingdom, a wasteland, a snowbound town, a tropical archipelago, a far-future colony): ground and road textures, facades, set pieces for points of interest, people, vehicles or mounts, hostile kinds. If a new area needs a new district style or biome id in the generator, that is vocabulary: tell the lead before you count on it.
4. **The weak spots STATUS lists**, cheapest first.
5. **Quality held**: every batch goes through the package's own checks and a contact sheet; off-style, unreadable or wrong pictures are remade or dropped, not shipped. Use Fable sub-agents (`model: "fable"`) as a second pair of eyes on contact sheets, with a short written rubric (same family as the library, reads at game size, right facing and pose, clean edges). The ledger records every image made and its cost.
6. **The manifest and its tests** stay valid; new assets carry tags as careful as the old ones, because matching is done on tags.

## Interfaces

- **B (visuals)** tells you what state visuals to make; **J (study)** tells you which pictures looked wrong in play; both through the lead or directly (roster).
- **F (gallery)** records custom sprites made for single games; that is a different store from the library and not yours to manage.
- Nobody else edits `library/`. If another stream needs a manifest field, it asks you.

## Acceptance

- The audit table before and after.
- A slot-coverage run over the fixtures and stored results showing fewer poor matches and fallbacks than before.
- Contact sheets of every batch as small files next to this doc; the ledger total inside your share.
- `pnpm vitest run packages/assets` and the pipeline's asset tests pass.

## Notes and log

### Design (2026-12-14, first hour)

**What the audit says** (`pnpm --filter @gen/pipeline exec tsx scripts/art-audit.ts`, a new script: 119 stored results under `packages/pipeline/smoke-results/` plus the four fixtures, resolved offline against the library as it is today; a "poor" entity match shares almost no words with the look the game asked for or lacks the role the slot wants; a "world fallback" is a street texture or a point-of-interest set piece that did not come from the district's own biome, which `slot-coverage.ts` does not count).

Baseline, before any new art:

Library: 2394 assets. Games: 123.

| Kind of game | Games | Slots | Poor entity matches | World fallbacks | Poor per game |
|---|---|---|---|---|---|
| open city | 24 | 4395 | 203 | 347 | 22.9 |
| open core | 11 | 1777 | 76 | 118 | 17.6 |
| open survival | 21 | 3771 | 235 | 161 | 18.9 |
| side regional | 37 | 3543 | 190 | 0 | 5.1 |
| top regional | 30 | 3401 | 199 | 0 | 6.6 |
| **all** | 123 | 16887 | 903 | 626 | 12.4 |

| Slot | open city | open core | open survival | side regional | top regional | all |
|---|---|---|---|---|---|---|
| block | - | - | 39/355 | - | - | 39/355 (11%) |
| boss | 21/24 | 3/11 | 13/21 | 34/49 | 24/28 | 95/133 (71%) |
| creature | - | 2/15 | 10/78 | - | - | 12/93 (13%) |
| enemy | 31/162 | 23/69 | 48/129 | 77/204 | 71/170 | 250/734 (34%) |
| item | 43/336 | 9/159 | 47/805 | 3/297 | 2/263 | 104/1860 (6%) |
| npc | 32/143 | 10/58 | 42/110 | 40/88 | 61/114 | 185/513 (36%) |
| objtype | 0/288 | 1/141 | 0/266 | 0/461 | 0/517 | 1/1673 (0%) |
| ped | 16/76 | 0/27 | - | - | - | 16/103 (16%) |
| player | 0/24 | 2/11 | 0/21 | 5/37 | 8/30 | 15/123 (12%) |
| poi | 277/308 | 99/114 | 157/203 | - | - | 533/625 (85%) |
| proj | 9/136 | 4/46 | 8/77 | 11/116 | 14/88 | 46/463 (10%) |
| terrain | 70/845 | 18/282 | 4/423 | 0/241 | 0/309 | 92/2100 (4%) |
| vehicle | 17/235 | 18/58 | 5/11 | - | - | 40/304 (13%) |
| weapon | 34/99 | 5/27 | 23/64 | 20/66 | 19/62 | 101/318 (32%) |

Ledger before this round: $41.27 (1,218 requests). This stream's cap is therefore an absolute ledger total of **$101.27**.

Reading it, ranked by how many games each gap touches:

1. **Points of interest (56 open worlds, 533 of 625 slots fall back).** The library has 16 set pieces, none tagged with a biome, all modern or rustic. `shop`, `hangout`, `tower`, `property`, `job`, `fishing`, `landmark`, `lair` and `dock` have one picture or none of their own, so an old-town armoury is a pawn shop, every tower is the lighthouse and a mountain cave settlement gets a diner. This is the largest single gap and the cheapest to close: one sheet of two structures costs about $0.04.
2. **Street art outside the four modern biomes (all 56).** `industrial/factory` (17 districts) has no road, marking, sidewalk or roof; `village`, `farm`, `mountain`, `desert`, `snow`, `beach`, `castle`, `haunted`, `space_station`, `lab` have no roof and at most a shared facade. Every non-modern settlement looks the same.
3. **Bosses (95 of 133 poor, every kind of game).** 38 bosses in the library, most of them beasts. Games ask for people (a man in a white suit, a police captain, an outlaw, a queen of ice, a ghost postman), spirits of fog, flame and letters, tree and root things, clockwork knights.
4. **Enemies and named characters (250 of 734 and 185 of 513).** Missing kinds repeat: thugs and guards in plain clothes for non-city games, wolves and other four-legged beasts, toads, beetles and wasps, ink and paper things, rusty machines, root and bark creatures; among characters, animal townsfolk (badger, rabbit, otter, heron, mouse), trappers, fishers, climbers, children, pilgrims, racers.
5. **Weapons and projectiles (101 of 318, 46 of 463).** Nothing thrown (bombs with fuses, pipe bombs, kegs, gears, coins, stones, discs), no bare fists, no sling, no plain magic bolt or spark in the hand, so these show as an assault rifle or an axe.
6. **Open-world entities.** Vehicles: no pickup in a worn look, tanker, motor launch, skiff, raft, hay cart, pony; nothing for a frontier, a snow country or a far colony (stagecoach, sled, snowmobile, canoe, buggy, hover truck). Pedestrians: nine modern civilians and nothing else, so a farmhand is a tourist. Blocks: straw and fur beds, a campfire, mud, driftwood. Animals: dogs of working breeds, coyote, otter, more fish.
7. **Gun pickups (43 poor items in city games)** show the held gun. The image provider declined gun icons in the first library, so none are requested in this round in any wording (rewording a request to get past a provider's refusal is forbidden here; ruling 25 of design review 1). The held-gun art stays as the pickup's picture; an icon drawn in code is the way to improve it.
8. **Everything STATUS lists**: animals without walk frames, no portraits, boss hurt poses, wrong enemy facings, tower facades, piers, beds, a spooky forest set.

**Decisions**

- **No new vocabulary.** New areas are made by giving existing biomes what an open world needs (street textures, set pieces, townsfolk, vehicles, hostile kinds), not by adding district styles or biome ids: frontier town = `desert` + `village`; medieval kingdom = `castle` + `village` + `city`; wasteland = `desert` + `ruins` + `volcano` + `factory`; snowbound town = `snow` + `mountain`; tropical archipelago = `beach` + `jungle`; far-future colony = `space_station` + `lab` + `alien`; haunted country = `haunted` + `swamp`. The generator already lays districts in every one of those biomes (see "District style / biome" in the audit output). Reason: a new id touches spec, design, sim coverage, worldgen goldens and every stream; art tagged to biomes that already exist helps today's games and stored bundles' successors at once.
- **Art first, resolver second, and only additively.** Where new art needs the resolver to find it (themed pedestrians outside city games, set pieces by biome), the change goes in `packages/pipeline/src/assets/open.ts` behind new roles, so a game resolves exactly as before when no new art fits. I check `identity.test.ts` and the pipeline's asset tests after each such change.
- **One writer of `library/`.** Workers write taxonomy (what to draw, tags, roles, biomes) in their own files in worktrees; only this session runs paid generation, in the main checkout, one group at a time, so the ledger and the manifest never fork.
- **Existing ids never change.** New jobs are appended after the fleshing-out jobs (`taxonomy/jobs_fb.ts`), files get new names, old files are never regenerated in place (the CDN caches them for a year). A picture that replaces an old one is a new asset under a new id; the old entry stays for published games and the resolver prefers the new one by a role (`storey` for facades, `animated` for animals).
- **Review rule for every batch**: the package's automatic checks, then a contact sheet read by me and by a Fable sub-agent with the rubric below; what fails is redone once with a note, then dropped. Contact sheets are committed next to this doc as small WebP files (`docs/feedback/streams/i-art/`).

**Rubric for contact-sheet review** (given verbatim to the reviewing sub-agent): (1) same family as the library: soft gouache and watercolour texture, thin dark warm-brown ink outline, no photo-realism, no pixel art, no 3D render; (2) reads at game size: the silhouette and the main colour areas still tell what it is when the cell is shrunk to 64 px; (3) right view, facing and pose for its type (characters and enemies face right, set pieces face the viewer, vehicles in the six listed views, textures flat and seamless); (4) clean edges: transparent background, nothing cut off, no halo, no stray fragments; (5) no text, logos, brands or real people; nothing sexual; (6) it is what its name says. Each picture gets pass, redo (with a one-line note) or drop.

**Packages of work and order**

| # | Package | Who | Est. images | Est. $ |
|---|---|---|---|---|
| 0 | Audit script, baseline, this design | lead | 0 | 0 |
| 1 | State visuals for stream B, as soon as its slots and brief arrive: a trial batch of each new kind first (wrecks per vehicle class in the directional layout, explosion, fire and smoke sheets, debris, scorch decals) | lead + one worker for tooling if a new job type is needed | 30 to 60 | 3 to 6 |
| 2 | Points of interest: every kind in seven themes (modern gaps, old town and medieval, frontier, wilds and survival, snow, tropical, far future, wasteland, haunted), two structures per image | worker A (taxonomy), lead (generation) | about 80 | 5 |
| 3 | Street sets for non-modern settlements: road, sidewalk, two facades and a roof for `factory`, `village`, `castle`, `desert`, `snow`, `beach`, `space_station`, `haunted`, `farm`, `mountain`; tower facades that are not flat bands; a pier | worker A | about 60 | 2.5 |
| 4 | Casts for the new areas: townsfolk (pedestrians), hostile kinds and bosses for frontier, medieval, wasteland, snow, tropical, far future, haunted | worker B | about 90 | 5 |
| 5 | Vehicles and mounts for the new areas and the audit's misses | worker B | about 24 | 1.5 |
| 6 | Regional gaps from the audit: human and spirit bosses, the repeated enemy kinds, animal townsfolk, thrown weapons, fists, slings, magic bolts, bomb projectiles | worker C | about 90 | 5 |
| 7 | Survival and blocks: beds, campfire, mud, driftwood, working dogs and other missing animals, animals with walk frames (the 3D layer already reads `frames.walk`) | worker D | about 40 | 2 |
| 8 | STATUS weak spots: boss hurt poses and enemy facings found with `review-frames.ts`, portraits if the HUD can take them without a contract change, a spooky forest set for `haunted` | worker D, lead | about 40 | 2.5 |
| 9 | Resolver touches, audit after, docs (`docs/ASSETS.md`, package README), tests | lead | 0 | 0 |

Estimated total about $25 to $30 with a third on top for redone sheets; the rest of the $60 is held for what stream B and the study (stream J) ask for later.

**Contract touches**: none planned in `@gen/spec`. If portraits or animated animals need a manifest field or an asset kind, I tell the lead first. Stream B adds the state-visual slot keys to `slots.ts`; I add nothing there.

### What was made (state at 07:45 UTC; redos from review still running)

| Group | Images | Assets | What |
|---|---|---|---|
| `fb_state_*` | 14 | 14 | Stream B's brief: six directional wrecks, explosion, fire, smoke and water flipbooks, three debris sets, scorch marks |
| `fb_poi_<setting>` | 92 | 184 | Points of interest for every kind in nine settings (modern gaps, medieval, frontier, wilds, snow, tropical, far future, wasteland, haunted), tagged with their biomes |
| `fb_street` | 68 | 68 | Sidewalk, roof and two facades for twelve biomes, roads and lane markings where needed, facades for downtown, harbor, the old town and the suburbs |
| `fb_folk_*`, `fb_foes_*`, `fb_bosses_open` | 110 | 110 | Townsfolk, hostile kinds and bosses for the seven new settings and the gaps of city and countryside |
| `fb_vehicles` | 26 | 26 | Vehicles and mounts as directional sets |
| `fb_bosses`, `fb_enemies`, `fb_folk_regional`, `fb_weapons`, `fb_proj`, `fb_items` | 94 | 137 | What regional games asked for most and did not get |
| `fb_blocks`, `fb_animals`, `fb_animals_walk`, `fb_spooky` | 43 | 119 | Survival blocks and stations, 36 animals, 16 animated animals, a dark forest set |

Contact sheets of every group are next to this doc in `i-art/` (`<group>_<page>.webp`).

### Decisions taken while building (each with its reason)

1. **The setting is a role on the art and a rule in the resolver** (`packages/pipeline/src/assets/setting.ts`), not vocabulary. Biome ids are shared between settings, so a biome tag alone cannot tell a frontier town from a wasteland. The rule reads the compiled spec (the regions' biomes, then the title, tagline, synopsis and the hero's look), needs a clear lead, and stays silent otherwise; silent means the game resolves as it did before. It does not read the design sheet because the sheet has no setting axis and the spec does not store one; adding one is a contract change for the streams that own the sheet, and the measured rule is right for the stored games (Evidence, below).
2. **A setting's places follow the game wherever a district lies; another setting's never appear.** A medieval capital is biome `city`, whose own pieces are modern, and a pirate port is biome `harbor`; so a place looks for its kind in the game's setting first, and pieces carrying another setting's role are left out while anything else answers. The picture a place wears in the 3D world (`landmark:<id>`) is looked up by its name among its kind's set pieces and its biome's own buildings together, so "Hilde's Barn" is the farm's barn and "Dustwell Saloon" a saloon. The first version of this treated only town settings that way; a stored pirate game then got shipping containers for its tavern, which the frames and the place test caught.
3. **Facades: the fault was in the tooling, so the fix is too.** The first street batch came back with a faint second row of windows at every storey joint. Cause: the seam repair cross-fades a half-shifted copy of the image into the edges. That is why the first open-world facades have "ragged window light" (STATUS). Fixed with an edge-matching repair that moves nothing and a prompt for one centred opening; all 30 facades were redrawn and five added for the old town, the suburbs and downtown, so every settled biome has a clean one. New facades carry the role `storey` and are preferred; the old ones stay for published games.
4. **A faint wash of backdrop is cut in processing** (alpha below 20). Several reviewers found a pale box behind poses, invisible on grey and visible on dark ground. Reprocessing from the cached download costs nothing.
5. **Hurt-pose "tick" marks are accepted, motion lines and baked effects are not.** The first library's own sprites carry small ticks on the hurt pose; speed streaks, impact bursts, thrown objects and muzzle flashes painted into a pose were redone, and pose prompts now forbid them.
6. **Adults must read as adults.** Four townsfolk came back looking like children (a diver in swimwear among them); they were redrawn with explicit adult proportions, not shipped.
7. **No gun icons were requested** (see item 7 of the audit reading).
8. **Animated animals are new assets** (`crt_<name>_w`), preferred by `creature:` slots through the role `animated`; the single views stay for published games. The 2D fallback shows them as a still frame until stream B's one-line change lands (told to B).
9. **Three boss hurt frames were dropped at manifest level** (job records edited, images untouched): `bos_clockwork_dragon`, `bos_frost_dragon`, `bos_swamp_hag`. A frame-by-frame review of all 38 old bosses and 133 old enemies found these three and no left-facing sprite, so STATUS's "wrong enemy facings" no longer describes the library.
10. **The player slot draws only from hero art** (`role: "hero"`): an NPC sheet has no jump or attack frames. **A human boss look needs humanoid boss art** (`figure.ts`): found through the blind pairs, where a man in a cream suit had resolved to a treasure chest with teeth.
11. **A wood the game itself calls haunted draws the dark forest set** (`themeArtBiome`): only when the title, the tagline or the region's own name says so, never from the tone line.

### Review results (Fable sub-agents with the rubric above; the lead read a sample of every group)

| Sheets | Assets | Clean pass | Redone | Notes |
|---|---|---|---|---|
| State visuals | 14 | 13 | 1 (hover wreck: front and back were ambiguous) | The scorch marks were redone before review (pale fringe) |
| Points of interest | 184 | 174 | 10 | Setting drift in the far-future set (wood and canvas), two tower entrances cut flat at the top, an opaque scene behind a gate |
| Street textures | 63 | 29 | 30 facades (tooling fault, see decision 3), 7 ground textures (objects or ruts baked in) | |
| Townsfolk and hostile kinds (settings) | 85 | 63 | 16, 5 reprocessed | Child-looking adults, props that jump between poses, backdrop wash |
| Bosses (settings) | 20 | 15 | 3 | Rearing used for both wind-up and hurt |
| Vehicles and mounts | 26 | 22, 4 kept with notes | 0 | All six views in the right order on all 26 |
| Regional bosses and enemies | 60 | 29 (41 with hurt ticks accepted) | 16, 2 reprocessed | Theme words painted literally (a castle on a chest's back), baked effects |
| Regional characters, weapons, projectiles, icons | 77 | 52 | 12 weapons (hands painted in: a wording fault in the art list), 2 icons, 7 characters | |
| Survival, animals, dark forest | 119 | 108 | 9, 1 reprocessed | Walk cycles whose two steps were the same pose |

### Evidence (acceptance row 4.1)

**4.1 a. The audit after** (`pnpm --filter @gen/pipeline exec tsx scripts/art-audit.ts`, the same 119 stored results and four fixtures as the baseline above; full outputs in `i-art/audit-before.txt` and `i-art/audit-after.txt`):

Library: 3049 assets. Games: 123.

| Kind of game | Games | Slots | Poor entity matches | World fallbacks | Poor per game |
|---|---|---|---|---|---|
| open city | 24 | 4395 | 96 | 2 | 4.1 |
| open core | 11 | 1777 | 18 | 1 | 1.7 |
| open survival | 21 | 3771 | 97 | 9 | 5.0 |
| side regional | 37 | 3543 | 52 | 0 | 1.4 |
| top regional | 30 | 3401 | 39 | 0 | 1.3 |
| **all** | 123 | 16887 | 302 | 12 | 2.6 |

| Slot | open city | open core | open survival | side regional | top regional | all |
|---|---|---|---|---|---|---|
| block | - | - | 1/355 | - | - | 1/355 (0%) |
| boss | 7/24 | 0/11 | 0/21 | 5/49 | 3/28 | 15/133 (11%) |
| creature | - | 0/15 | 9/78 | - | - | 9/93 (10%) |
| enemy | 26/162 | 7/69 | 32/129 | 31/204 | 28/170 | 124/734 (17%) |
| item | 43/336 | 4/159 | 38/805 | 3/297 | 0/263 | 88/1860 (5%) |
| npc | 6/143 | 2/58 | 11/110 | 2/88 | 5/114 | 26/513 (5%) |
| objtype | 0/288 | 1/141 | 0/266 | 0/461 | 0/517 | 1/1673 (0%) |
| poi | 1/308 | 0/114 | 5/203 | - | - | 6/625 (1%) |
| proj | 2/136 | 1/46 | 3/77 | 4/116 | 1/88 | 11/463 (2%) |
| terrain | 1/845 | 0/282 | 4/423 | 0/241 | 0/309 | 5/2100 (0%) |
| vehicle | 7/235 | 3/58 | 2/11 | - | - | 12/304 (4%) |
| weapon | 5/99 | 1/27 | 1/64 | 7/66 | 2/62 | 16/318 (5%) |

| Measure | Before | After |
|---|---|---|
| Poor entity matches, all 123 games | 903 | 302 |
| of which bosses | 95 of 133 | 15 of 133 |
| of which named characters | 185 of 513 | 26 of 513 |
| of which weapons | 101 of 318 | 16 of 318 |
| of which enemies | 250 of 734 | 124 of 734 |
| Street art and set pieces not of the district's biome or the game's setting | 626 | 12 |
| Set pieces that were not even the right kind of place | 76 | 0 |
| Poor per game: open city / open core / open survival / side / top | 22.9 / 17.6 / 18.9 / 5.1 / 6.6 | 4.1 / 1.7 / 5.0 / 1.4 / 1.3 |
| `slot-coverage.ts` over the fixtures: poor | 25 | 12 |
| `slot-coverage.ts` over the stored results: poor, missing | 878, 0 | 290, 0 |
| Named places (the picture a point of interest wears in 3D): a set piece of their kind | 410 of 632 (old library, today's resolver) | 575 of 632; the other 57 are a building of their own biome found by name; none wears another setting's building |

Two things the numbers do not say. The audit measures tags and roles, not pictures, and part of the new art list was written from the audit's own list of misses, so it flatters itself; that is what the blind pairs below are for. And the enemy figure is higher than it could be on purpose: an enemy whose look names an animal is now held to that animal, so a wolf with no wolf in the library counts as poor (and gets a sprite made for the game when it is a signature enemy) where an eel that shared two words used to count as a match.

**4.1 b. New assets by category** (library 2,394 before, 3,049 after):

| Kind | Before | Added | After |
|---|---|---|---|
| prop (set pieces, blocks, stations, the dark forest set) | 1,180 | 240 | 1,420 |
| character | 113 | 78 | 191 |
| enemy | 149 | 78 | 227 |
| texture | 215 | 77 | 292 |
| creature | 54 | 52 | 106 |
| boss | 38 | 42 | 80 |
| vehicle | 32 | 32 | 64 |
| weapon | 64 | 18 | 82 |
| projectile | 31 | 16 | 47 |
| item | 356 | 12 | 368 |
| effect | 30 | 8 | 38 |
| backdrop | 99 | 2 | 101 |

**4.1 c. New areas now covered.** Assets carrying each setting's role: frontier 44, medieval 41, tropical 41, far future 39, wasteland 38, snow 33, haunted 30, wilds 30, rural 10, industrial 6, and 56 more for the modern city's gaps. Each of the seven new settings has every kind of point of interest it can sensibly have, street art for its biomes, about six townsfolk, five hostile kinds, two bosses and its rides.

**4.1 d. The setting rule on real games** (ruling 28; `packages/pipeline/src/assets/setting.stored.test.ts`). All 56 stored open-world specs, labelled by hand from title and tagline: 54 right, 0 wrong, 2 silent ("Border Dust", a modern border town that scores as frontier, wasteland and modern at once; "The Last Lamp", foggy islands). Silent means the game resolves as before. The same test resolves every place of every stored game: none wears another setting's building, and more than 85% wear a set piece of their own kind.

**4.1 e. Blind pairs judged by eye** (ruling 33; `packages/pipeline/scripts/art-pairs.ts`). Every stored game was resolved against the library before the round and the library now; from the slots whose picture changed, 16 per kind of slot were drawn by a seeded shuffle, and each pair was shown as A and B in a seeded random order with only the description the game wrote. Two Fable judges per pair, working apart, with no access to the key; a pair counts for a side only when the judges do not cancel out. Stream A's judge module was not on the integration branch when this ran, so the judges were sub-agents of this session; keys and every judge's answers are in `i-art/pairs/`, with four of the 64 sheets as samples.

| Round | Pairs | New fits better | Old fits better | No difference | Judges agreed |
|---|---|---|---|---|---|
| 1 (seed 7), before the fixes below | 192 | 141 (73%) | 35 (18%) | 16 | 180 of 192 |
| 2 (seed 11, a fresh sample), after them | 192 | 142 (74%) | 33 (17%) | 17 | 182 of 192 |

Round 2 by slot (new, old, no difference): block 15, 1, 0; boss 16, 0, 0; creature 6, 3, 7; enemy 12, 2, 2; item 9, 4, 3; npc 13, 3, 0; ped 13, 2, 1; player 15, 1, 0; poi 8, 6, 2; proj 10, 6, 0; vehicle 9, 5, 2; weapon 16, 0, 0.

What round 1's losses led to (each was a real fault, found only by looking): a man in a cream suit drawn by a treasure chest with teeth (a human boss now needs humanoid boss art); a carp drawn by a rooster (fish are drawn only by fish); a pale wolf drawn by an eel (enemies are held to the animal they name); a cargo cart drawn by a dog sled (a setting's rides stay in their setting); a village child drawn by a washerwoman (the setting's townsfolk are preferred, not required); a hunting bow drawn by a sling (a tag); a giant of ice drawn by a wolf (bosses no longer lean on the setting). Bosses went from 13 of 16 to 16 of 16 and weapons from 13 to 16. Round 2's remaining losses are mostly judgement calls between two plausible pictures (a white launch or a grey one, a pier with containers or a quay) and creature shots drawn as thrown flasks, fixed after the round (hand-thrown projectiles carry the role `thrown` and answer only looks that speak of throwing).

**4.1 f. In the real player** (headless Chromium, the 3D open-world renderer through the dev harness, `packages/runtime/scripts/build-open3d.ts --spec` with `GEN_MANIFEST` for the old library, then `shots-open3d.mjs`): seven stored games (a fantasy kingdom, a frontier valley, a frozen island, a pirate archipelago, a desert border town, a crime city, a haunted forest), two places each, the same frame built against the library before and after: 28 frames, none with a renderer error. Pairs side by side in `i-art/frames/` (before on the left). They show thatched roofs, stone and adobe facades with one window per storey, a general store's front on its wall, a jungle temple ruin, townsfolk of the setting. They also show what art cannot fix: a village's dirt road drawn with white lane dashes, and a point of interest without a door drawn as a bare grey slab (both reported to the lead).

**Tests after the study fixes (09:35 UTC).** `packages/pipeline` and `packages/assets`: 70 files, 679 tests pass. The whole suite on the branch with the integration branch merged: 340 files and 4,040 tests pass, and four tests of stream A's `packages/evals` fail (`suites/match`): its hand-labelled gold set lists the slots and shortlists the asset job produced before this stream's picker changes (a submachine gun now has a projectile slot; a thrown bomb is no longer asked about; some named characters now have one fitting asset). Stream A re-labels on the merged library; told to A and the lead.

**Tests at the Milestone 1 hand-in.** `packages/assets` and `packages/pipeline/src/assets`: 84 pass, among them `setting.test.ts`, `setting.stored.test.ts`, and the updated `open.test.ts` and `flesh.test.ts`. The whole suite on this branch after merging the integration branch (08:20 UTC): 286 files, 3,582 tests pass, 2 skipped; `pnpm typecheck` passes for every package. The open-world acceptance run was not run: this stream changed no sim, generator or bot code.

### Study round A: the nine issues filed for this stream (after the Milestone 1 hand-in)

Stream J's playthrough study of eight freshly generated games found wrong pictures in every one (`docs/study/2026-12-14/`, issues #55 to #60 and #87 to #89; finding 7 of the round). The games were made before this stream's library and resolver changes, so each case was first re-resolved with today's code, then fixed where still wrong, and every case is a test on the study's own bundles (`packages/pipeline/src/assets/study-a.test.ts`, 20 tests, 17 of which fail on the old picker; `study-a-world.test.ts`, 16 tests, 10 of which fail on the old resolver). Root causes are in `docs/study/ROOT-CAUSES.md`.

| Issue | What was wrong | Root cause | Fix | Left |
|---|---|---|---|---|
| #55 | A 1930s patrolman drawn by a kobold, a detective by an alien, a crate by a loaf | Archetype roles and one shared colour word outscored what the thing is | `kind.ts`: every entity slot is held to the kind its look names (figure, head noun); archetype roles count half; names count | A liquor crate, a bike icon and a few items have no art: returned flagged |
| #56 | The small matching model replaced a far better offline pick and its "ok" cleared the poor flag | No guard on the score gap; the model's fit overwrote the offline verdict | The model's choice is refused under 60% of the offline score, or of another kind, species or sex; the offline verdict is judged again from the look and never upgraded | |
| #57 | A goat as a king, Mrs. Oduya bearded, chibi beside adult-proportioned people | Species and sex read from look tags only; no notion of one style per cast | Titles and pronouns are read; an animal is never a person; one proportion per cast where an alternative matches about as well | Lady Vane stays the chibi queen (no adult noblewoman in the library) |
| #58 | No goat mount, scarecrow, crow, owlet, hotel or clock interior | Library gaps | 41 jobs, 65 assets (below) | Stateful named objects (a jewel-box chest, a bell switch) |
| #59 | A castle for the inside of a clock and for a hotel; city roofs in a village | The tile set followed only the biome id | `THEME_RULES` in `slots.ts` (clock and machine words draw the `factory` set, hotel and manor words the `library` set); wild districts fall back to village street art | Generated landmarks reach the resolver without a biome (needs worldgen) |
| #60 | A "Heavy Bookcase" was a stone block, "Lantern Pumpkins" obelisks | Object art came only from the mechanic's role | Pylons, breakables and push blocks are drawn by a prop that is the thing their name says, when the renderers can draw it; objects whose state is the mechanic keep their role art | Named chests, switches and checkpoints need art with state frames |
| #87 | An unused picture beat the right kind; siren cars never got police art | The variety rule took any unused asset within 75% of the best; the pool was strict by vehicle kind | Variety only inside the same kind and body; law vehicles reach police art across car kinds; copies are told apart by a hue turn | |
| #88 | Revolver bullets were arrows, a cog a shuriken | A projectile was searched by the shooter's look | `shots.ts`: what flies follows the weapon; guns fire bullets in every kind of game; thrown things fly as themselves | A grenade canister was not drawn |
| #89 | A 1930s town with a hatchback and a vending machine | No era | `eraOf` in `setting.ts`; present-day art is ranked down in a period game, `period` art up, and `period` art stays out of other games | |

**The flag for stream B** (agreed with B): `OfflinePick.kindMismatch?: string` in `offline.ts` (for example "a deer drawn by Hollow Tree Spirit (a plant)"), and in `resolve.ts` the pick fit `"wrong_kind"` with the helpers `offlineFit`, `needsSprite`, `judgePick`. The asset is still returned. No `@gen/spec` change.

**New art for the study's gaps** (41 jobs, 65 assets, $2.05; every sheet reviewed, nine pictures redone, one dropped):
- a 1930s city (role `period`): six townsfolk, five hostile kinds (patrolman, detective, pinstripe gunman, bruiser, bootlegger), a hero and a heroine, a watchman, seven vehicles (sedan, coupe, police sedan, delivery truck, taxi, motorcycle, cabin launch), seven pieces of street furniture;
- two riding goats, a sail skimmer and a racing hover bike;
- a scarecrow hero, a librarian hero, an inspector, a hotel porter, a talking goat; a crow, a clockwork owlet, a golem of bookcases, a hostile scarecrow;
- ten pieces of a hotel lobby, six parts of the inside of a clock, a bookcase on rollers, a stone circle; throwing darts, a sickle, a crook, a boat hook, a throwing spear.
- Dropped at review: a police call box (a real object of the period, but it reads as the emblem of an existing television series). Redone: a hotel porter who looked like a well-known game mascot.

**The audit with the stricter picker** (`i-art/audit-after-study-fixes.txt`; library 3,114): poor entity matches 316, of 16,909 slots. That is 14 more than at the Milestone 1 hand-in (302) although the art improved, because the verdict is now honest: a pick of the wrong kind counts as poor where a shared word used to make it a match (68 such flags over the stored games). Bosses 10 of 133, enemies 63 of 734, projectiles 1 of 485, vehicles 10 of 304. On the study's own games every case named in the nine issues is now either the right kind of picture or returned flagged.

### Study round B: kinds the fifteen games ask for (made before the round, 09:35 to 10:01 UTC)

Checked J's round B configs against the manifest and drew what was missing: 9 bosses (among them a harvest stag, an infected brute, an iron sheriff), 11 enemies (infected walker and runner, looter, posse deputy, a 1930s riot squad officer, a desert jackal, field rat, spiny urchin), 8 regional heroes and folk (hermit crab knight, line cook, origami fox, clockwork mouse, two scribes, shrimp shopkeeper, starfish villager), 10 adult cast for open worlds (police sergeant, security chief, rival driver, race mechanic, rail boss, noblewoman, retired colonel, bookkeeper, ferry mechanic, frontier drifter), 7 vehicles (race cars, a ferry), 16 item icons, 6 animals (a pine marten among them) and 8 props (oasis and barricade pieces). Library: 3,189 assets, 166 MB.

Review (two Fable sub-agents, every asset): 57 clean passes of 75, no drops. 14 redrawn with the fault named in the subject text: the two infected enemies had red stains and a red drip bag (now plain grey-green skin, clean clothes, nothing red); the stag was a wolf with antlers; the jackal was an upright bandit; the supercar was a close likeness of a real make (now an invented wedge with round lights); the hermit crab knight and the young scribe each resembled an existing game or film character (now a real crab with claws and eye stalks, and a bearded adult); the drifter had a glow and a film gunslinger's poncho (now a green duster, clean edge); the shrimp shopkeeper carried its counter while walking; looter, deputy, cook, scribe woman and security chief for adult build or pose. I looked at every redo. Still weak: the scribe woman and the line cook are in the squat house style and read as young next to the tall adult cast; the stag boss's hurt pose is close to its wind-up; the origami fox carries a steel sword.

Resolver: the riot squad officer, the deputy and the looter got the roles the picker reads (`police`, `law`, `criminal`). Four study-A tests that asserted "the library cannot draw this" (bike icon, marten, stag) now assert the right art is picked, and the stag cases also run against a library without the stag so the report path stays tested. `packages/assets` and `packages/pipeline/src/assets`: 137 tests pass. `packages/evals/src/suites/match` fails three tests because stream A's gold set is tied to the earlier shortlists (A told).

### Likeness pass on older art, and the chef (10:15 to 10:35 UTC, asked by the lead)

`chr_chef` (made before this round) was a short round man with a big moustache, blue trousers and brown shoes: too close to a famous plumber. Redrawn under the same id with the same frames (idle, two walk, jump, attack, hurt): a tall thin woman cook, dark hair tied back, striped green apron, checked grey trousers. Before and after: `i-art/chr_chef_before.webp`, `i-art/chr_chef_after.webp`. This is the one picture of the earlier library this round replaced.

Search of the earlier library for other look-alikes: by words in names, descriptions and tags (moustache with cap or overalls, plumber, hedgehog, a yellow or electric rodent, a pink puffball, an elf or green tunic, a bounty hunter or power suit, a green cap), then by eye on all 42 original heroes and the eight word hits (`i-art/likeness_check_heroes.webp`). Found none that reads as an existing character. Closest, kept: `chr_m_mechanic` (an old grey-bearded man in blue overalls and a flat cap with a wrench; tall, bearded, no red, no moustache alone), `enm_hedgehog_roller` and `crt_hedgehog` (brown, natural hedgehogs), `chr_ranger_girl` (green hood and bow, a woman, no pointed ears), `chr_robot_scout` (a round white robot with an arm tool). The word search cannot see what a picture shows beyond its tags, and the enemies, bosses and NPCs of the earlier library were not all looked at again by eye.

Merging the integration branch at d0c4776b brought two neighbouring fixes together (the sprite queue of #61 and the title card of #63 with this stream's wrong-kind picker). Resolved: a pick this resolver flags `wrong_kind` reaches the sprite queue and the visual plan as at least poor; a trade named in a hero's look (an inspector) now outweighs two colour words (`kind.ts`, trade bonus); three title-card tests that depend on the study's library run on the library without this round's art; one sprite-queue test accepts that the matcher now refuses the golem outright.

### Milestone 2: the 28 real-player frames judged blind (13:05 UTC)

The 14 before and after pairs of 4.1 f were cut into 28 single frames, each pair named A and B in a random order (`i-art/frames/blind-key.json` holds which was which; the judge was not given it, nor told which library was newer). One Fable sub-agent judged every pair from the pictures alone.

| Pair | Source frame | Better | Sure | What decided it (the judge's words, shortened) |
|---|---|---|---|---|
| 01 | `border_1.webp` | new art | medium | adobe walls with a few dark windows against rows of tiny repeated arched windows under red tile |
| 02 | `frontier_2.webp` | new art | medium | a canvas tent and a prospector against a striped circus tent and a cartoon sheep-like walker |
| 03 | `frozen_1.webp` | new art | high | the other frame plants coconut palms beside snow-covered pines |
| 04 | `frontier_1.webp` | new art | low | thatched stone cottages and a timber store front against a striped modern awning and a busy repeated wall |
| 05 | `city_1.webp` | old art | medium | regular rows of lit and unlit windows against lit windows shown as slanted white bars |
| 06 | `kingdom_1.webp` | no real difference | low | red tile over half-timber and thatch over stone both suit a kingdom |
| 07 | `haunted_1.webp` | old art | medium | a cobbled path that stands out on brown soil against near-black gravel that swallows the path, and a bright orange stall |
| 08 | `haunted_2.webp` | new art | medium | a grey slate roof and dark ground against a bright red tile roof |
| 09 | `city_2.webp` | old art | high | clean rows of lit windows against windows garbled into fragments and X shapes |
| 10 | `frozen_2.webp` | no real difference | low | slate roof and driftwood against red tile and palms; each coherent, no snow in view to settle it |
| 11 | `border_2.webp` | new art | high | a wooden watchtower, a poncho walker and a prospector against a red-and-white lighthouse tower and modern-dressed walkers |
| 12 | `kingdom_2.webp` | no real difference | low | only small distant props and walkers differ |
| 13 | `pirates_2.webp` | no real difference | low | a carved stone head and a small stone temple both fit a jungle island |
| 14 | `pirates_1.webp` | new art | medium | dark brick with arched windows of believable size against red walls covered in tiny dot windows |

**Count: new art better in 7 pairs, old art better in 3, no real difference in 4.** Fewer wins than the offline pick pairs (73%), and the three losses were real faults; two are fixed and one is only partly fixed:

- **Pairs 05 and 09 (the crime city at night): lit windows drawn as slanted bars and shards.** Two causes, one fixed. (1) Fixed: the renderer finds each facade's glass by colour (`packages/runtime/src/render3d/open/glass.ts`), and on facades that paint glazing bars, curtains or a reflection inside the window it found only shards of the pane (the blue siding house of pair 09). A window-sized group of found glass is now lit as one whole opening (a rectangle, or the ellipse inside it when all four corners are wall, as for a station's portholes). Test: `glass.test.ts` "makes a window whole"; the masks of `tex_fb_facade_suburb_siding` (shards before, one rectangle now) and `tex_fb_facade_station_hull` were printed before and after. (2) NOT fixed, not understood: in the reference city at night a lit rectangle of a window's size stands half a window beside the drawn window on upper floors, while ground-floor windows light in place (`i-art/frames/night_windows_displaced.webp`). The mask of that facade is one clean rectangle in the right place, and the frame is byte-identical with and without the mask fix, so the cause is in how the world shader samples or places the lit area (`worldMaterial.ts`), which I read without finding it. Handed to stream B with the picture.
- **Pair 07 (the haunted forest): the trail could not be seen on the dark ground.** `tex_road_haunted_trail` redrawn as pale trodden earth and pebbles.
- The judge also named faults that are in both frames of a pair and are not art: lane markings and a zebra crossing on dirt roads, blank grey slab roofs, a sand-coloured ground under snowy pines (reported to the lead at Milestone 1).

### Milestone 2: issue #146, the war horse (13:00 to 13:40 UTC)

- **#146 (major): a space-station game drawn as a brick old town.** Fixed in the picker: a game whose own words set it aboard a station, a ship or a base in space draws its street districts from the station kit (`onStation` in `setting.ts`, `openNeeds`, `themeArtBiome`), and the setting reader no longer returns nothing when the game's words and its biome names tie. Test `study-a-station.test.ts` (the first describe runs through the old entry point). In the player: `i-art/frames/rain_courier_station_after.webp`. The yellow cab on the station is what the game's spec asks for ("yellow boxy cab"), not a fault. Rain and night are stream B's.
- **`veh_fb_war_horse`** redrawn: the top-down view now shows tail, back, saddle, mane and head in a row instead of a dark blob.
- **`tex_road_haunted_trail`** redrawn lighter (blind pair 07).
- Spend for these three redos: $0.12; ledger $68.93; round total $27.66 of $50.

### Round B, first six live games: what the job records say about art (13:25 to 13:50 UTC)

From `docs/study/2026-12-14-b/data/<slug>/job.json` (`visuals`), games made on the live Milestone 1 build. Two more records (hotel-heron, sky-shepherd) are failed builds with no visual plan.

| Game | matched | poor | wrong kind | generated | needs new art | made |
|---|---|---|---|---|---|---|
| cannery-row (1930s harbour city) | 47 | 6 | 2 | 1 | 10 | 1 |
| clockwork-mouse | 14 | 1 | 0 | 1 | 3 | 1 |
| drowned-archive | 24 | 1 | 1 | 2 | 6 | 2 |
| ice-shelf (survival) | 79 | 7 | 2 | 1 | 11 | 1 |
| pumpkin-watch | 20 | 2 | 0 | 0 | 2 | 0 |
| ringside-couriers (station city) | 47 | 9 | 0 | 1 | 11 | 1 |
| **all six** | 231 | 26 | 5 | 6 | **43** | **6** |

**The 31 poor or wrong-kind slots by kind:** item icons 13, named characters 7, vehicles 4, weapons 3, and one each of hero, enemy, animal, projectile and block.

**The largest single cause was not missing art but a fault in the asset job, found here and fixed.** The job matched the bare `entitySlots` list, while `allNeeds` (what every audit, test and the offline resolver use) adds the open world's preferences, the thrown-weapon rule, the theme's object family and the era. Compared slot by slot on the six stored games: the live pick equals the unrefined pick far more often than the refined one (cannery-row: 70 of 78 against 56 of 78; ringside-couriers: 58 of 79 against 46). So on the live site a revolver item was a ray gun, a 1930s landlady a scribe, a firebomb a seed bomb, and a station's chests crypt chests, although the library held the right art and the offline picker chose it. Fix: `entityNeeds` in `offline.ts`, used by `matchEntities` and the sprite queue in `resolve.ts`; test `study-a.test.ts` "round B: the asset job resolves what the audits resolve" (the job's entity picks equal the offline picks slot for slot on four study games). Stream A's match suite built its shortlists the old way too and now uses `entityNeeds` (and its valid-id rule no longer requires the asset's kind to equal the slot's, since a gun item is drawn by weapon art on purpose); A's gold set for the open worlds goes stale and needs relabelling.

**Of the 31 slots, which the library already serves once the job resolves the refined needs (10):** the revolver, the hunting rifle, both submachine gun slots, the stun pistol and the pulse rifle (weapon art for a gun item), Ma Dolan and Captain Rook (people of the setting), Sela (an expedition woman), copper ore.

**Which need art the library does not have (21):** mounts and vehicles: a reindeer to ride, a cargo barge, an armoured skimmer, a two-door coupe of the 1930s. Icons: a liquor crate, a fishing rod, a snow block, a jack-o'-lantern, a grenade, a coil module, a fish charm. Weapons and shots: a quill blade, a ring of sickles, a coil spring shot. Characters: a woman in a parka as a hero (the snow heroes are men or not fitted to "woman"), a one-handed informant, an armoured guard captain, a handheld radio as a character (a thing, not a person: better drawn as a portrait icon than matched to a person). Blocks: ship-wreck scrap. Near misses that are fine as they are: an ink blot drawn by an ink blob, an ice cod by a salmon.

**What this says about the gap (43 asked, 6 made):** about a third closes with matching alone (now fixed), about half is item icons, weapons and vehicles, which the job never generates (only the hero, bosses and three enemies), and the rest are named characters. More library art cannot keep up with one-off things like a boost coil or a koi charm; those want generation, and icons are the cheapest images to generate and check. Recurring kinds (a reindeer mount, a barge, a fishing rod, a snow block, a jack-o'-lantern, a parka heroine) are library work for this stream.

### After the restart (19:45 UTC onward): the file rule, the chef, recurring kinds

**An error of mine, found by the reviewer (m2-gallery-art.md, A1) and the lead.** I redrew three library pictures in place, under their old file names: `chr_chef` (live since Milestone 1), the war horse and the haunted trail (caught before a release). A stored game carries its own frame list for each file and the CDN serves library files as immutable, so a file changed in place is cut wrongly in stored games. What was done:

- **The rule, enforced.** `library/files.lock` lists every art file with size and sha256 (3,210 files). `packages/assets/src/lock.test.ts` reads every file in the normal test run and fails on a missing, changed or unlocked file. `gen --redo` writes a redraw of a locked file to `<id>_r1.webp` by itself and keeps the old file; `gen --lock` only appends and refuses when a locked file changed. Written up in `packages/assets/README.md` and `docs/OPERATIONS.md`.
- **War horse and haunted trail:** the released files are back byte for byte (hashes checked against a93d2e8e in the test); the redraws are `veh_fb_war_horse_r1.webp` and `tex_road_haunted_trail_r1.webp`, and the manifest entries point at them.
- **Chef:** the old picture is not restored (likeness). The new sheet is also at `character/chr_chef_r1.webp`, the manifest's `chr_chef` points there, and the runtime replaces any stored entry that names `character/chr_chef.webp` by the new file's entry at the one point where a game's assets enter the player (`packages/runtime/src/assets/retired.ts`, applied in `GamePlayer`; a worker's work, read by me). Tests: both stored frame lists (round A's and round B's) come out with the new file and frames; another file is untouched; the table agrees with the manifest. The owner may still want the old path invalidated at the CDN; nothing in the repo does that.

**Why a cook was the hero of an archive game.** The offline picker chose `chr_archive_librarian` for "young human librarian, green cardigan, ink-stained apron..."; the small matching model answered with the chef, second on the shortlist and inside the score margin (76% of the best), and the job took it. Fix in `resolve.ts`: a pick whose name or tags carry the head noun of the look is not given up for one that does not. Test: `study-a.test.ts` "a librarian hero stays the librarian when the model answers with the chef". (Round A's Woolwind did not have the chef as its hero in the bundle I read: its stored hero is `chr_farm_girl`; the chef's entry is in that bundle as another slot's alternate.)

**Recurring kinds from round B's records, drawn (12 assets, $0.30):** `chr_fb_parka_heroine`, `veh_fb_riding_reindeer`, `veh_fb_cargo_barge`, `veh_fb_vintage_coupe_2`, and icons for a fishing rod, snow block, jack-o'-lantern, liquor crate, handheld radio, copper ore, ship scrap and a coil module. I looked at each (sheets `i-art/fb_recur_1.webp`, `fb_recur_icons_1.webp`); the heroine is an adult and resembles no existing character I know of. On the stored round B specs the picker now takes each of them (test "round B: the recurring kinds..." in `study-a-coverage.test.ts`). Not drawn: a grenade icon (the provider declined thrown weapons earlier in this round, and I do not send such a request again), a wreck-scrap block texture, an armoured skimmer, a quill blade. Still wrong and not flagged: a handheld radio written as a named character is drawn by a person or creature (Last Light Ice's "radio voice" is a goblin merchant).

Spend after this: ledger $69.23; round total **$27.96 of $50**. Library: 3,201 assets, 3,210 locked files.

### The reviewer's other findings on the Milestone 2 hand-in (m2-gallery-art.md), fixed by a worker and read by me

- **A2 (major), a stray word set a game's setting.** My tie rule let "neon" or "future" make a present-day city science fiction. Now "neon", "future", "space" and "planet" are hints: one point instead of three, never enough to name a setting or break a tie. A place in orbit by its name (`onStation`) names science fiction outright, so Rain Courier ("a neon ring station") is still science fiction. Checked over all 162 stored specs before and after: no result changed. Tests in `setting.test.ts`.
- **A3 (minor), `onStation` false positives.** The pattern now needs a place in orbit by its name (space, orbital, ring or asteroid station, habitat, colony, port or dock; a spaceport; aboard a starship; a generation ship or space elevator). "Lone Star station", "orbital strike", "ring road station", "moon base", "mars bar" no longer match. A table test of 10 phrases that must match and 14 that must not.
- **A4 (minor), `wholeWindows` merged neighbouring windows.** Pieces of glass now join only when they are close, of like colour, and what lies between them is not plain wall. Two sash windows with a brick pier stay two; a pane, its frame and shutters are not one block. Compared on the library's facades: 24 masks unchanged, twin windows on three facades now separate. Still wrong, from the colour rule itself: shutters the rule takes for glass are still lit, and sills on some facades light as strips; stream B also reports no glass found on four dark facades.
- **The same entity needs everywhere.** `visuals/base.ts` (stream B's) and `assets/reference.ts` (stream F's) now read `entityNeeds`, as the job does; `identity.test.ts` did not move. B and F told.
- Open, noticed by the worker: round B's "Rain Ring Courier" is on a station by its words but its six street districts outvote science fiction, so its streets draw the station kit while its people stay the modern cast.

### Round B in the real player: Last Light Ice (ice-shelf), art notes

Run: `docs/study/2026-12-14-b/data/ice-shelf/live/` (33 screenshots, 216 sim seconds, first-person camera throughout, stalled at "Make 4 Planks" on Wreck Shore; one district, one interior and one character seen; the chase and overhead cameras, animals, crafting panels and vehicles were never on screen). Read by a Fable sub-agent with every screenshot; I checked its findings against the game's stored picks.

**Wrong kind or wrong world on screen**
- `032-periodic.webp`, `033-stuck_3.webp`: a ten-storey concrete apartment block on the ice shelf; `006`, `020`, `022`, `032`: the sled shop and two more buildings are two-storey suburban houses. The picks for the places themselves were right (`prop_poi_snowy_radio_mast`, `prop_poi_fur_trading_post`, `prop_poi_snowed_in_cabin`), but districts of style shore, wilds, highlands and wasteland asked for no facade or roof, so the renderer drew its procedural city block around them. **Fixed in the picker:** a district with named places now resolves a facade and a roof from its own biome (`open.ts`; test "a wild district with named places has walls and roofs of its own biome"). Not seen again in a player yet.
- `023` to `027`, `031`: the Driftwood Pile resource is a grove of gnarled bare trees (`prop_bare_dead_tree`); `027`, `032`: Wreck Scrap has no visible art (`tex_blk_coal_ore`, flagged poor); frost moss is tall yellow-green grass (`prop_tall_pale_grass`), the most common thing on screen. The library has no driftwood pile, scrap heap or frost-moss block prop. Not drawn today.
- `020`, `031`, `032`: holly bushes with red berries (`prop_snow_holly_bush`), and `033`: blue flowers (`prop_mountain_mountain_flowers`): the snow and mountain sets are a festive winter village and an alpine meadow, not sea ice. `012`, `013`, `015`: snowmen and a garden lantern inside the shop.
- `009` to `019`: the sled shop's inside is a painted pine forest under a red sky with no walls, roof or counter (the snow set's backdrop as an interior; the room piece for a shop is a fur stool).
- `010` to `013`: Tomas Hale is a storybook gnome of a fisherman (`npc_old_fisher`, the first library's squat style) beside a realistic title painting. With today's fix of the job he resolves to `chr_fb_ice_fisher`, an adult.
- Every play shot: the first-person hands are bare with brown cuffs (no orange gloves or red sleeve) and the held tool is a headless brown pole; the ranged button shows a modern pistol for a flare gun. The hands and the tool are the renderer's, the icon is a gun the library does not have and I may not request.
- `002-title.webp`: the title painting has a brown bear, a deer and alpine pines for a game about sea ice and a wreck (the hero in it is right). `018-map.webp`: the map paints the land sandy tan.

**Reads badly in first person** (renderer, for stream B): plants and trees are flat cards that fill the screen as blur at arm's length (`027` to `030`); terrain blocks are single-texture cubes that read as crates (`006`, `025`); quest markers cut off by the frame (`012` to `017`); the interior's heavy orange tint.

**Cannot be told apart:** teal ice cubes and the deadly water use what looks like one texture (`006`, `032`); three grey blocks with no cue for stone, coal or ore (`006`, `025`, `031`).

**What the library lacks for this game:** polar structures other than cabins (tent, container, wreck cabin), shipwreck pieces (hull, bow, scrap heaps), a driftwood pile, arctic ground cover (drifts, hummocks, lichen) in place of grass, holly and flowers, a plain cabin or shop interior set for snow, a flare gun icon. **Fits:** the hero painting on the title, the snow ground, dusk sky and falling snow, Tomas's portrait matching his sprite, the loaded sled and fur piles.

### #195 (J's play of round B): grass on an ice shelf (20:35 UTC)

Cause: missing art. Plant blocks pick among props with roles `block` and `plant`; the library had tall grass, a berry bush and crops. Drawn (one sheet, $0.04, looked at, `i-art/fb_blocks_cold_1.webp`): frost moss, a lichen tuft, an arctic willow, a snowy berry shrub, a driftwood pile, wreck timbers. On the stored Last Light Ice spec the Frost Moss, Driftwood Pile and Snow Berry blocks now resolve to them (test "#195, #194"). Not covered: the Wreck Scrap ore cube, and holly and alpine flowers as snow and mountain decor. Ledger $69.27; round total **$28.00 of $50**; library 3,207 assets, 3,216 locked files.

### Round C (2026-12-16): three issues

- **#238 (major), a western's Stagecoach was a modern box truck and the player's mare a pack mule.** Cause: the game wrote the Stagecoach as kind `heavy`, and a vehicle picks only among art of its own kind role; the library's Stagecoach is filed as a `cart`, so the red box truck was the best red `heavy`. Nothing kept a modern truck out of a frontier game because the kind role came before the setting. The mare: the species check counts mules and donkeys among horses, and "mare" matched no horse's words better than the mule's. Fix (`open.ts`, `kind.ts`, `offline.ts`, `figure.ts`): among wheeled land vehicles (car, fast car, heavy, cart), when nothing of the vehicle's own kind carries the head word of its name and a vehicle of another wheeled kind does, the named one is taken and is not flagged; a mount never takes a pack animal (mule, camel, goat, reindeer, dogs) unless its own words name one, so a horse the player rides can no longer be a pack animal; in a frontier or medieval world a wrecked heavy vehicle is the broken cart. Tests `study-c.test.ts` "#238" on the stored Dry Gulch spec (the stored picks are asserted as the failing case). Not fixed: "Stagecoach Road" is still a train depot, the Swift Mustang's shop icon is still car keys, and "Desert Racer, lean black stallion" is the shaggy pony.
- **#231 (minor), a playful kitchen drawn as a dungeon and a temple.** The choice keyed on the region's biome alone (`dungeon`, `temple`, the nearest indoor biomes the model has); the title, the regions' names and the tone were not read. Fix (`slots.ts`): a hall biome whose game words place it in a kitchen, bakery or pantry draws the sweet-shop set when the tone is light and the plain village set otherwise, its chests, signs and doors are wood, and a landmark of a swapped place comes from the swapped set only. No kitchen set was drawn. Tests `study-c.test.ts` "#231" (no grim asset in any world slot of the stored game; a serious kitchen gets the village set; a real dungeon stays one).
- **#242 (minor), a failed judge call logged as "error=error".** The log line took only an error class, and an error without an HTTP status or a known word fell to "error". Fix (`providers/router.ts` `errorReason`, used by `failureLine` and by `visuals/judge.ts`): the line and the job's record carry the status, the provider's error type and the first sentence of its message, the message only where the provider answered (its error body or an HTTP status), with anything quoted, key-like strings and long tokens cut. The record's wording for an unjudged picture is "made; not judged: the judge's call failed (HTTP 429: Too many requests)" on the picture's own slot. Tests in `router.test.ts` and `generate.test.ts`; the existing test that no prompt or key reaches the line passes unchanged.

### Weak, and not done

- **Three thrown weapons keep a painted hand** (coin, gear, acorn): their redo was declined by the image provider and not requested again.
- **Gun pickups still show the held gun** (43 poor items in city games); no icon was requested.
- **Portraits were not made.** Dialogue still uses the character's sprite; a portrait set for 190 characters is a separate batch, and the HUD would need to prefer it.
- **Piers and beds** need the renderer: a pier is still a box, and a placed bed is a cube with the bed painted on until stream B's change (`asCube` in `OpenWorld3D.ts`) lands; the art is in the library (six beds, boat quays and jetties).
- **Towers**: the new downtown facades have depth painted in, not geometry.
- **The far-future set drifts toward a storybook village** in places (reviewers' note); three pieces were redrawn, a canteen and a terminal were let through.
- **Animated animals** play in 3D; in the 2D fallback they stand on their first frame until stream B's one-line change.
- **Enemy shots and vehicles are the kinds where judges still preferred the old picture most often** after the fixes; both are choices between plausible pictures rather than wrong ones.
- **The old facades stay in the library** with their faint second row of windows, for published games; new games do not get them.
- **Setting detection is a rule on the compiled spec**, not a choice on the design sheet. It is right on every stored game it speaks about, and silent on two.

### Spend

| When | What | Requests | $ | Ledger total |
|---|---|---|---|---|
| start | (before this round) | 1,218 | | 41.27 |
| 06:55 to 06:58 UTC | State visuals for stream B: 6 directional wrecks, 8 effect sheets (one redone, the boat wreck took three tries) | 17 | 0.73 | 42.00 |
| 07:01 to 07:11 | Points of interest and street sets | 167 | 6.44 | 48.44 |
| 07:12 to 07:24 | Casts, bosses and vehicles for the settings | 152 | 5.86 | 54.30 |
| 07:25 to 07:35 | Regional gaps, survival, animals, the dark forest set | 151 | 5.58 | 59.88 |
| 07:36 to 08:02 | Redos from review: all facades, about 80 other pictures, five more facades | 118 | 4.33 | 64.21 |
| **Milestone 1 total** | 655 assets kept | **605** | **22.94 of 60** | 64.21 |
| 08:26 to 08:57 | Study round A's gaps: period city, goats, scarecrow, crows, hotel, clock interior (65 assets) | 55 | 2.05 | 66.26 |
| 09:35 to 10:01 | Study round B's kinds (75 assets), then redos of 14 of them from review (one sent to the wrong job by mistake and its old picture restored) | 68 | 2.55 | 68.81 |
| 10:14 | `chr_chef` redrawn (likeness) | 1 | 0.04 | 68.85 |
| **Round total so far** | 795 assets kept, 1 replaced | **729** | **27.58 of 50** (share lowered from 60 at 09:37) | 68.85 |

Five requests returned no usable image. Two redo requests were declined by the provider (see "Weak, and not done"); nothing was reworded and sent again. Sub-agents (workers, reviewers, judges) ran on the session's own models and are not in this figure.

### Log

- 2026-12-14: audit script written, baseline measured (above), design written.
- 2026-12-14 06:45 UTC: four workers started on taxonomy in worktrees (places and streets; casts and vehicles; regional gaps; survival, animals and the weak spots). Taxonomy scaffold: `packages/assets/src/taxonomy/jobs_fb.ts` and one `fb_*.ts` per package.
- 2026-12-14 07:01 to 08:15 UTC: the four taxonomy branches merged; generation in three batches, each read by a reviewer; five redo runs; the resolver changes, the setting rule and its tests; two blind judging rounds; frames in the real player. Details in the sections above.
- 2026-12-14 07:00 UTC: **state visuals for stream B made** from its brief (`b-visuals.md`, "The slot contract for state visuals"), ids and roles exactly as the brief gives them. Trial batch of five first (car wreck, explosion, fire, scorch, metal debris), read by eye, then the rest.
  - Wrecks, the vehicle `dirs` layout (five views and a top view, `frames.wreck` = the south-east view): `veh_wreck_car_dirs`, `veh_wreck_truck_dirs`, `veh_wreck_bike_dirs`, `veh_wreck_boat_dirs`, `veh_wreck_cart_dirs`, `veh_wreck_hover_dirs`; roles `wreck`, the class and `dirs`. The boat's side view is low against its other views (a hull seen side-on), which the height check notes; it reads correctly.
  - Effects, a new job type `flipbook` (`packages/assets/src/runner.ts` `processFlipbook`, prompt `flipPrompt`): the sheet is cut by its grid, not by alpha components (smoke and sparks come apart), the drawings are registered on each other (`center` as drawn, `bottom` on the base, `each` on their own box) and written as equal cells; `frames.idle` lists them in order. `fx_explosion_seq` (8 frames of 256), `fx_fire_loop` (6 of 192 by 256, pivot at the base), `fx_smoke_seq` (6 of 192, turned neutral grey in processing), `fx_debris_metal`, `fx_debris_wood`, `fx_debris_stone` (8 pieces of 128 each), `fx_scorch` (3 marks of 256, top view), `fx_water_blast` (6 of 192 by 256, pivot at the base).
  - The first scorch sheet had a pale fringe that would glow on dark ground; redone with a note. Sheets: `i-art/fb_state_wrecks_1.webp`, `i-art/fb_state_fx_1.webp`.
  - Nothing resolves to them yet: the old wreck slots still pick the old single-view wrecks by text; stream B's resolver chooses the directional ones by the `dirs` role.
