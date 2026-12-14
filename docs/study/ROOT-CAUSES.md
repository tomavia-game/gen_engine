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
### #55: The picker lets role and one shared word beat the look tags: kobold police, a loaf for a crate
- **Seen in:** ringside-couriers, cannery-row, sky-shepherd, clockwork-mouse, hotel-heron, drowned-archive, pumpkin-watch, round A; severity major; area pipeline
- **Symptom:** cast, enemies and items drawn as other things while better pictures sat in the shortlists: a 1930s patrolman as a kobold miner, a detective as a green alien, a boss in a white suit as a molten golem, a revolver as a wooden sword, a liquor crate as a rye loaf, storm clouds as a wolf and a bird.
- **Root cause:** `rankPool` (`packages/pipeline/src/assets/offline.ts`) ranks by text relevance plus role bonuses (+4 for the first preferred role), and `resolveNeeds` held only the cast's species (`figure.ts`) and animal enemies to their look; nothing read what the look says the thing is (its head noun), so an archetype role or one shared word ("rye", "straw hat", "chaser") decided, and the group rule then swapped the best pick for any unused asset within 75% of it, whatever it was. The "poor" flag (text under 2) is informational and many wrong picks scored above it, so nothing reported them.
- **Fix:** `kind.ts` (new) reads what each entity slot asks for: the figure (species, sex, age) of every body, the head noun of the look and of an object's name against kinds of object and person (crate, revolver, cloud, cop, taxi...), the vehicle kind role. `resolveNeeds` ranks only assets of that kind while any exists (`ofKind`); inside the kind the look's words lead (archetype roles count half, the look's nouns in the asset's name count); a pick of another kind is returned flagged `kindMismatch` and poor. `figure.ts` knows trades, titles and many more species, and reads a creature after a trade ("archivist spirit"). Commits `73dd45f`, `de7a488` on the stream-I worker branch.
- **Check:** `packages/pipeline/src/assets/study-a.test.ts`, describe "#55" (seven tests over the study's own bundles: police are police, the white-suited boss, item kinds, the inspector and the glove, the golem, the crow and the scarecrow flag, the owlet, Rain Courier's icons, Woolwind's clouds); `kind.test.ts`. All but the golem test fail on the picker before the change (the golem was already fixed earlier the same day).
- **Round C:**

### #56: The small asset-match model overrules a much better offline match and clears the poor-match flag
- **Seen in:** cannery-row, sky-shepherd, round A; severity major; area pipeline
- **Symptom:** Woolwind's thistle hopper drawn as a purple space blob although the moss slime scored 11.2 against 1.3; the model rated the molten golem "ok" for a man in a white suit, which cleared the poor flag, so no sprite was made with an image left in the allowance.
- **Root cause:** `AssetJob.matchEntities` (`packages/pipeline/src/assets/resolve.ts`) took the model's choice from the shortlist whatever the score gap and replaced the offline fit with the model's (`fit: mp.fit`); only species and sex of the cast were checked, and `generateSprites` reads that fit.
- **Fix:** the model's choice is refused when it scores under 60% of the offline pick (`MODEL_MARGIN`), when it is another kind than the look names while the offline pick is of it, or another species or sex; what is drawn is judged again from the look (`judgePick`), so the model's "ok" never clears an offline poor or wrong-kind flag. Picks carry the new fit `wrong_kind` with the `kindMismatch` reason, and `needsSprite` treats it like poor. `reference.ts` never lets a proven asset of another kind take a slot. Commit `a2e3b12`.
- **Check:** `study-a.test.ts`, describe "#56", with a stubbed match model (`FakeModels` answers): "never takes a shortlisted asset that scores far below the offline pick" and "the model's "ok" keeps a wrong-kind slot flagged, so its sprite is still made" fail on the old code.
- **Round C:**

### #57: Wrong species, sex or style: a goat as a king, Mrs. Oduya bearded, chibi beside realistic
- **Seen in:** ringside-couriers, cannery-row, sky-shepherd, hotel-heron, drowned-archive, round A; severity major; area pipeline
- **Symptom:** a sky-goat drawn as a crowned king, Mrs. Oduya as a bearded fisherman, human scribes as a frog and a squirrel, Pell ("he") and Dr. Pell as the librarian woman, Pim ("her") as an old bearded man, a debt collector as a businesswoman; chibi and adult-proportioned people in one cast.
- **Root cause:** `figure.ts` read species and sex only from words it knew in the look tags ("scribe", "jeweller", "goat", "lamb" were unknown; "Mrs.", "Dr." and pronouns were not read), and catalogue names such as "Scholar Dragon" or "Badger Postmistress" read as people; a slot with no species word could take any asset, and nothing compared proportions across a cast.
- **Fix:** `figure.ts`: trades, more species, an age check, catalogue names read creature-first, women's dress and hair cues the library uses (a bun, a gown); `slots.ts` gives each named character the titles of its name (`titleWords`) and the sex its own text gives it (`pronounSex`: its bible, and sentences that name it alone); `kind.ts` `styleOf` tells the first library's chibi people (tag `chibi`, batches `heroes` and `npcs`) from the adult casts (tag `adult`, role `modern` or a setting role), and `resolveNeeds` keeps the hero's proportion where an alternative of it matches about as well. A character the library cannot draw (a sky-goat) is flagged `kindMismatch`, never given a person. Commits `73dd45f`, `de7a488`.
- **Check:** `study-a.test.ts`, describe "#57" (titles and pronouns, animal versus person, sex, one proportion per cast) and `kind.test.ts` "figure"; each fails on the old code.
- **Round C:**

### #87: Vehicles: an unused picture beats the right kind; siren cars never get police art
- **Seen in:** ringside-couriers, round A; severity minor; area pipeline
- **Symptom:** the second hover-bike drawn as a hover car, the cargo truck as a pickup, both law cars as a muscle car and a sports coupe, a dock skiff as a pirate sloop, a cab as a hatchback.
- **Root cause:** `resolveNeeds` preferred an asset unused in the vehicle group if it scored within 75% of the best, whatever kind it was; `openNeeds` (`open.ts`) built the strict pool from the kind role only, so a `fast_car` with a siren never reached `veh_police_cruiser` (role `car`), and the `avoid` filter for other settings kept the only skiff out of a modern harbour.
- **Fix:** variety never trades the kind: an unused asset replaces the best only when it is the same kind, the same body and archetype family, and its look words score at least 75% as well; otherwise vehicles share the asset and a hue turn (or the paint) tells them apart. Law vehicles look for police art of their kind, then of any car kind (`LAW_CARS`), and must have it (`kindMismatch` otherwise); civilian vehicles never take police art; the head noun of the name and look ranks within the kind (cab: taxi, cargo truck: box truck) and the right kind comes before the setting filter. Commit `73dd45f`.
- **Check:** `study-a.test.ts`, describe "#87" ("Rain Courier's vehicles", "a law vehicle of kind fast_car reaches the police car", "a goat mount ... is reported") and `kind.test.ts` "a law vehicle needs police art"; each fails on the old code.
### #33: Finishing the finale does not win: Woolwind then asks for a boss fight
- **Seen in:** sky-shepherd, round A; severity blocker; area pipeline (with verify)
- **Symptom:** the last mission ended, the game went on, and the guide asked for a boss fight the mission never mentioned; the bot lost it. A "no fighting" game could not be won without fighting.
- **Root cause:** `compileWith` in `packages/pipeline/src/compile/compile.ts` ("win and lose") pointed an open world's win at its finale only when the model had written kind `quest`; a model-written `boss` (or `flag`) win was kept even though the finale never fought that boss. Nothing stopped it because no static check tied `spec.win` to the finale, and `playMission` (`packages/verify/src/dynamic/open/playtest.ts`) counted "finale quest done" as the mission passing without ever reading `state.mode`.
- **Fix:** `ce3952a`. Compile: an open world is won by finishing its finale; a boss win is kept only when defeating that boss is the finale's last stage; a game with combat `none` gets no boss stage added. Verify: `open.win_not_finale` (error). Playtest: a finale passes only when the game is won after it. Repair: `winFix` before any model round.
- **Check:** `packages/verify/src/dynamic/open/win.test.ts` ("a win the finale does not bring about": outcome was `done` before); `packages/verify/src/open/mutations.test.ts` (three `win:` cases, code `open.win_not_finale`); `packages/pipeline/src/compile/open.test.ts` ("an open world's win is its finale whatever kind was written"); `packages/pipeline/src/stages/open-ladder.test.ts` ("the win follows the finale"). On the shipped bundle: `staticCheck` now reports `open.win_not_finale`, and `winFix` turns the win into the finale quest.
- **Round C:**

### #41: Promised seals are not built: the final area is open from the start, keys and bells open nothing
- **Seen in:** ringside-couriers (and the idle keys of sky-shepherd and cannery-row), round A; severity major; area pipeline (with verify)
- **Symptom:** the Governor's Spire stood open from the first minute, the Spire Keycard opened nothing, and a fresh game was won in 130 s without a mission (the win was a flag a lever in the Spire set).
- **Root cause:** nothing in compile seals a special region. `sealPromised` (`packages/pipeline/src/compile/open/seals.ts`) only seals open districts, and only when a mission's description says it opens one; the model gave the Spire a keycard and an `spire_open` flag and no gate on the connection, and compile kept that. Verify reported `item.key_unused` and `flag.unused` as warnings, which never block, and no check asked whether the place the story ends in can be entered before the story. The win, a flag set outside the finale, made the open door fatal (see #33).
- **Fix:** `74efd52` (and `ce3952a` for the win). `finaleSeal` in `packages/verify/src/open/finale.ts` decides which gate belongs on the way into the special region the finale ends in (the idle key a story mission hands out or has the player craft, else the idle flag a story mission sets for the place, else the mission before the finale) and when the place is open on purpose (another mission needs it). Verify: `open.finale_open` and `open.key_opens_nothing` (errors). Compile: `sealFinale` applies it; a key that still opens nothing becomes a plain story item. Repair: `gateFix` before any model round.
- **Check:** `packages/verify/src/open/mutations.test.ts` ("the finale's region with its gate gone", city and survival; "a key no gate names"); `packages/pipeline/src/stages/open-ladder.test.ts` ("gates that gate", three cases). On the shipped bundle: `open.finale_open` is reported and `gateFix` shuts the way from Neon Mile into the Governor's Spire behind `spire_keycard`; the solver still finds the win.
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
