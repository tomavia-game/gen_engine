# Root causes of the study's issues

One entry per GitHub issue of the playthrough study that began on 2026-12-14 (label `study-2026-12-14`), written by the stream that fixed it. Stream J owns this file's shape and checks every entry in round C by replaying the game that showed the defect. The games and their docs are in [2026-12-14/](2026-12-14/); the harness is described in [README.md](README.md).

An entry is complete only when all six lines are filled. "Check" must be something a machine runs that **fails on the old behaviour**: a test (file and name), a verify code, or a compile repair with its test. A fix without one is not done.

## Shape of an entry

```
### #<issue number>: <the issue's title>
- **Seen in:** <game slug(s)>, round <A|B>; severity <blocker|major|minor|polish>; area <package>
- **Symptom:** what the player saw, in one or two sentences.
- **Root cause:** the real cause in the code or the prompt, with file and function. Not the nearest symptom: say why the thing that should have stopped it (a verify check, a bot, a compile repair, a test) did not.
- **Fix:** what changed, with the commit.
- **Check:** the test, verify code or repair that now fails on the old behaviour, and where it lives.
- **Round C:** <filled by stream J: the replay or the regenerated game, and whether the defect is gone>
```

Group entries under the area headings below, in issue order. An issue that stays open gets an entry too, with "Fix: none" and the reason.

## pipeline

### #59: The tile set follows the wrong biome: a castle for a clock and a hotel, city props on a farm
- **Seen in:** clockwork-mouse, hotel-heron, sky-shepherd, round A; severity major; area pipeline
- **Symptom:** the inside of a grandfather clock was an outdoor castle (battlements, banners, a cannon, a knight's helmet); a hotel lobby was battlement walls, cannons and helmets, its cellar a bone chest, portal and pressure plate; Woolwind's fields and woods had city roofs and pavement.
- **Root cause:** every world slot drew from the biome id the model chose, and the only theme rules (`themeArtBiome` in `packages/pipeline/src/assets/slots.ts`) were haunted woods and a neon city: no rule read that a `castle` region named "Clock Face" is a machine or that a game about hotel guests is indoors. Landmarks ranked mechanic art (`obj_*`) as scenery, so "Cake Shelf" became a pressure plate. Open-world street terrain for a biome with none of its own fell through to whatever roof ranked first, the city's. Nothing compared the art set with the game's words, so no check could fail.
- **Fix:** `THEME_RULES` (one line per rule) and `themeObjectFamily` in `slots.ts`: clock and machine words draw the `factory` set, hotel and manor words the `library` set and wood objects in their cellars (`refineObjectFamily` in `open.ts`); street parts fall back to the `village` set before any other (`openNeeds`, `refineWorldNeeds`); landmarks and decor leave out object art and a named landmark is the thing from its place's set (`rank` in `offline.ts`). Commit `00a7b0e`.
- **Check:** `packages/pipeline/src/assets/study-a-world.test.ts` > "#59": Tick Tock Climb's castle slots carry the `factory` biome and no landmark is a battlement wall; Pearls in the Snow draws the library backdrop, no castle cannon or helmet, no object art as a landmark or prop, no crypt-family object in the cellar; Woolwind has no city or downtown terrain and no modern set piece; the rules stay silent on every fixture. All fail on the old resolver.
- **Round C:**

### #60: Object art comes only from the mechanic's role: a bookcase is a stone block, pumpkins obelisks
- **Seen in:** drowned-archive, pumpkin-watch, round A; severity major; area pipeline
- **Symptom:** Straw Sentinel's Lantern Pumpkins (pylons) were stone obelisks with a blue crystal; The Drowned Archive's Heavy Bookcase (push block) a stone block.
- **Root cause:** an `object:<id>` slot ranked only assets with the object's role (`role: o.type` in `entitySlots`), so no prop could ever stand in for a named object, however plainly the library had the thing.
- **Fix:** objects of a type whose one look is all a player sees (`NAMEABLE` in `slots.ts`: pylon, breakable, push block) carry the nouns of their name (`headNouns` in `shots.ts`); `rank` in `offline.ts` draws them from props that are that thing and that the renderers can draw there (`standsInFor`: ground pivot, object-sized, about square for a push block, which is stretched to its collider), the name's words first. Stateful objects (chest, door, switch, plate, checkpoint, torch, laser gate) keep their role art: no plain prop has their `open`/`closed` or `on`/`off` frames. The bookcase stays a push block: the library's bookcases are a 5-tile building and a 0.4-wide shelf that a square collider would squash (shopping list). Commit `00a7b0e`.
- **Check:** `study-a-world.test.ts` > "#60": the three lantern pumpkins resolve to a standing pumpkin prop and the apple crate to an apple crate (fails on the old resolver); the bookcase is never a squashed shelf; every stateful object keeps frames beyond `idle`.
- **Round C:**

### #88: Projectiles use the shooter's tags: revolver bullets are arrows, a cog is a shuriken
- **Seen in:** cannery-row, clockwork-mouse, ringside-couriers, round A; severity minor; area pipeline
- **Symptom:** Fog and Rye's revolver shot wooden arrows, its gunman black bombs, the detective candy, Krall's machine gun laser bolts, the fire bottle a rocket; Tick Tock Climb's cog toss was held as a cannon arm and flew as a shuriken; Rain Courier's grenade was held as a ray gun.
- **Root cause:** projectile needs were searched with `"${element} projectile ${look}"` where the look was the shooter's (`entitySlots` in `slots.ts`), so a wooden-gripped revolver found the wooden arrow; only open worlds turned guns into bullets (`refineForOpenWorld`); a held weapon was ranked by its kind's role, and the held-weapon art has nothing thrown but bombs.
- **Fix:** `packages/pipeline/src/assets/shots.ts`: `weaponShot` (guns fire bullets or pellets in every game; thrown things fly as themselves; launchers shoot what their look hurls), `creatureShot` (gun words in a look give bullets; otherwise only the nouns of what it spits, then its element's shot, then its place's; in city open worlds a plain shooter fires bullets); `refineThrown` in `open.ts` holds every thrown weapon as thrown or item art, never a gun; `ranged_auto` weapons get a projectile slot. Commit `00a7b0e`.
- **Check:** `study-a-world.test.ts` > "#88": the revolver, gunman, detective (pellets), Krall and the drum machine gun resolve to gun shots; the fire bottle flies as a flask; a projectile need's text never holds the shooter's words; the cog toss is `prj_gear_shot` held as a cog; the grenade is not held as gun art; a revolver in a regional game fires a bullet. All but the grenade and bottle cases (fixed earlier today) fail on the old resolver.
- **Round C:**

## verify

## sim

## worldgen

## runtime

## assets

### #89: A 1930s town gets modern cars and a vending machine: no era axis, no period art
- **Seen in:** cannery-row, round A; severity minor; area assets
- **Symptom:** a foggy 1930s harbour drew a compact hatchback, a box truck, a light-bar police cruiser and a lit vending machine for a street light.
- **Root cause:** nothing in the resolver read an era: art sets were chosen by biome and setting only (`themeArtBiome`, `settingOf`), and the library has no period art to prefer.
- **Fix (picker half):** `eraOf(spec)` and `presentDay(asset)` in `packages/pipeline/src/assets/setting.ts`; `rank` in `offline.ts` ranks present-day art (the `modern` traffic set except `retro`, and props by what they show: vending, neon, traffic lights, televisions; plus far-future and wasteland art) down by more than a shared word and art with the role `period` up, in period games only. The hatchback is now a station wagon, the vending machine a street lamp; the box truck, the police cruiser and the motorbike stay until period art exists (stream lead: the period set). Commit `00a7b0e`.
- **Check:** `study-a-world.test.ts` > "#89": `eraOf` names Fog and Rye and no other study game or fixture; its street light and coupe are not present-day (fails on the old resolver); an asset tagged `period` wins the beer truck in Fog and Rye and nowhere in Rain Courier.
- **Round C:**

## web

## server
