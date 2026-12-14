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

### #58: Library gaps: no goat mount, scarecrow, crow, hotel interior, owlet
- **Seen in:** sky-shepherd, pumpkin-watch, hotel-heron, clockwork-mouse, round A; severity major; area assets
- **Symptom:** the sky-goats the hero rides were horses, the scarecrow hero a farm girl, the night crows a parrot, the hotel's desk, safe and fireplace library furniture and doors, the owlets a gargoyle.
- **Root cause:** the pictures did not exist, and nothing compared the library with the kinds prompts ask for.
- **Fix:** art drawn, reviewed and added to `library/` (goat mounts and a talking goat, a sail skimmer, a scarecrow hero, crows, a hotel set of desk, wall safe, fireplace, guest room door, a clockwork owlet and a brass owl boss, bell props); taxonomy in `packages/assets/src/taxonomy/fb_study.ts`, `fb_regional_data.ts`, `fb_cast_data.ts`.
- **Check:** `packages/pipeline/src/assets/study-a-coverage.test.ts`, describe "#58: the library covers the kinds the study's prompts asked for" (13 tests over the four study bundles). Each resolves the slot twice: on the library without the round's art the pick is flagged poor (so the check fails on the old library), and on today's library the pick carries the kind's word and is not poor.
- **Round C:**

### #129: A building landmark is drawn as a fire hydrant two storeys tall
- **Seen in:** cannery-row (Fog and Rye), round A real-player pass; severity minor; area pipeline
- **Symptom:** Doyle Flat, a two-storey brick flat at the start, was `prop_city_fire_hydrant`, stood up at landmark height beside the car.
- **Root cause:** a named place's landmark was picked from every prop of the district's set by shared words, street furniture included, and the library had almost no building-scale art for named places; the open world draws whatever the slot holds at landmark size.
- **Fix:** already in the Milestone 1 art and picker (before this issue was filed): 184 point-of-interest buildings by setting, and `landmark:<id>` slots of a point of interest pick only from them (`pool` in `packages/pipeline/src/assets/open.ts`; block and object art left out in `offline.ts`). Doyle Flat now resolves to `prop_poi_brick_row_house`. The renderer's size rule was not changed.
- **Check:** `packages/pipeline/src/assets/study-a-coverage.test.ts`, describe "#129": in Fog and Rye every landmark whose words name a building (flat, bar, shop, station, warehouse, tower, depot, boathouse) gets art three tiles or taller, and Doyle Flat a house, never the hydrant. The stored game's `assets.json` is the failing case.
- **Not covered:** two indoor landmarks of the same game still get small props (`gutting_floor` a steam vent, `krall_office` a pendant lamp; both flagged poor). A second test case that resolved the game on the library without this round's art ran for 200 s and was dropped unexplained.
- **Round C:**

### #87: Vehicles: an unused picture beats the right kind; siren cars never get police art
- **Seen in:** ringside-couriers, round A; severity minor; area pipeline
- **Symptom:** the second hover-bike drawn as a hover car, the cargo truck as a pickup, both law cars as a muscle car and a sports coupe, a dock skiff as a pirate sloop, a cab as a hatchback.
- **Root cause:** `resolveNeeds` preferred an asset unused in the vehicle group if it scored within 75% of the best, whatever kind it was; `openNeeds` (`open.ts`) built the strict pool from the kind role only, so a `fast_car` with a siren never reached `veh_police_cruiser` (role `car`), and the `avoid` filter for other settings kept the only skiff out of a modern harbour.
- **Fix:** variety never trades the kind: an unused asset replaces the best only when it is the same kind, the same body and archetype family, and its look words score at least 75% as well; otherwise vehicles share the asset and a hue turn (or the paint) tells them apart. Law vehicles look for police art of their kind, then of any car kind (`LAW_CARS`), and must have it (`kindMismatch` otherwise); civilian vehicles never take police art; the head noun of the name and look ranks within the kind (cab: taxi, cargo truck: box truck) and the right kind comes before the setting filter. Commit `73dd45f`.
- **Check:** `study-a.test.ts`, describe "#87" ("Rain Courier's vehicles", "a law vehicle of kind fast_car reaches the police car", "a goat mount ... is reported") and `kind.test.ts` "a law vehicle needs police art"; each fails on the old code.
### #35: [L] A greeting carrying advance_quest passes two stages: bosses and waves skipped, won in a minute
- **Seen in:** drowned-archive, pumpkin-watch, hotel-heron, round A; severity blocker; area pipeline (with the sim and the solver)
- **Symptom:** Talking to the person a "Talk to" stage names completed that stage and the next: The Drowned Archive was won in 76 s without the Golem or the Ink Warden, Straw Sentinel's mentor skipped "Survive 5 waves", Pearls in the Snow never showed "Find the Torn Glove".
- **Root cause:** Models write `advance_quest` on the first node of the conversation of the person their own talk stage names (30 of 34 stored regional games with a talk stage), reading the vocabulary line as "how a talk stage completes". The sim completes the talk stage when the conversation opens (`interactNpc` in `packages/sim/src/logic/dialogue.ts` adds to `talked`, then `tryDeliver`/`updateQuests` pass it) and the node's action (`advance_quest -> completeStage`, `logic/index.ts`) then completed the next stage. Compile (`compile/logic.ts`) only checked the action's ref was a quest, and the solver (`verify/src/solver/search.ts`) let any conversation's `advance_quest` complete any current stage, so the skip was a legal winning route and no check saw it.
- **Fix:** this commit (704c1626 sim, 328b8643 solver, d35c5277 compile and verify): a conversation notes the stage of every active quest when it opens, before talking and hand-ins run; an `advance_quest` in its nodes or choices completes that stage only while it is still current (a quest started in the conversation counts from stage 0), and never a defeat, survive, defend or clear stage. Rules, stage `then` lists and rewards are unchanged. The solver walks conversations the same way. Compile removes an `advance_quest` in the conversation of a person a talk stage of the same quest names (`compile/spent.ts`); verify warns `quest.action_spent` on stored specs that still carry one (`verify/src/spent.ts`).
- **Check:** `packages/sim/src/logic/conversation.test.ts` ("a conversation's advance_quest passes the stage current when it opened, once"), `packages/verify/src/solver/conversation.test.ts` ("talking to someone again never passes a boss stage"; "stored games: talking to the first person advances exactly one stage" over the three bundles), `packages/pipeline/src/compile/spent.test.ts` (compiled without the action; `quest.action_spent` on the stored form). All fail on the old code.
- **Round C:**

### #36: The ending depends on whether I accuse the right guest
- **Seen in:** hotel-heron, round A; severity blocker; area pipeline
- **Symptom:** In Pearls in the Snow every accusation in Mr. Bram's conversation (Finch, Vane, Bram) wins with "Mr. Finch is caught"; the wrong-answer line plays in the same tick as the win, and the labels say which answer is right ("(the pearls go back to Mrs. Hale)").
- **Root cause:** The model tied the win to "a choice was made": every option sets `accused`, the main quest's last stage is `choice accused`, and the outcome flags `chose_finch` / `chose_wrong_guest` are read by nothing. Regional games have no ending system, so a deciding choice can only be built with `lose` on the wrong options, which nothing in compile (`packages/pipeline/src/compile/compile.ts`) produced or required. Nothing stopped it: verify had only `flag.unused` (a warning), the checklist's `has_choice` passes on any choice, the solver branches on every option but every branch won, and the bot picks the first option. The labels follow the "choice with visible consequence" pattern card literally.
- **Fix:** `packages/verify/src/choices.ts` (verify error `choice.decides_nothing`, warning `choice.label_spoils`); `packages/pipeline/src/compile/deciding.ts` (compile repair, also the `deciding` static code rung `decidingFix` in `stages/repair.ts`): when code can tell which option is right (an option already losing, an outcome flag or the line an option leads to naming a bad outcome, or the win text naming whom only one option picks) the wrong options get a `lose` with the game's own wrong-outcome line and stop setting the stage's flag, and bracketed consequences leave the labels; otherwise the spec is left alone and the error's hint asks the model repair for the `lose`. `packages/verify/src/dynamic/choices.ts` adds a `choices` dynamic stage that plays every option from the main run's situation. Commits on branch `l-w2` (see the stream log).
- **Check:** `packages/verify/src/choices.test.ts` ("fires on the stored hotel-heron game"), the mutation case "a final choice that decides nothing" in `packages/verify/src/mutations.test.ts`, `packages/verify/src/dynamic/choices.test.ts` (all three accusations win in the sim before; the probe stage catches a flag read only by a toast), `packages/pipeline/src/compile/deciding.test.ts` (after the repair the sim wins on Finch and loses on Vane and Bram). `scripts/replay.ts docs/study/2026-12-14/bundles/hotel-heron.json` now FAILs with `choice.decides_nothing`; `--ladder` repairs it and passes.
- **Round C:**

### #38: A precision platformer about a climb ships as one flat boss arena
- **Seen in:** clockwork-mouse, round A; severity blocker; area pipeline
- **Symptom:** a "climb up a giant clock" precision platformer (four places with jumps, hazards, moving platforms and a vertical shaft) shipped as one flat 130 x 32 boss arena with no jump, hazard or moving part; the creator was told only that three places were cut.
- **Root cause:** the regional ladder's last rungs in `packages/pipeline/src/stages/fixes.ts` were genre-blind: `bareRegionsFix` and `spineFix` filtered every region's beats to a fixed `ESSENTIAL` set (intro, npc, shop, landmark, treasure, boss, exit, rest, waves) that holds none of a platformer's beats, and `spineFix(true)` ("single") kept only the final boss's region. `verdict` (and `verifyAndRepair` in `stages/repair.ts`) accepted any rung the mid bot won, and nothing compared what shipped with the genre and structure that were authored, so the checklist lines the cut broke (`min_regions`, `uses_layout`) were reported as non-blocking misses. Why the ladder ran that far on this game: after the first seed only boss-class faults were left (`inject.boss_phase` even with the player invulnerable, clockwork-mouse-02, G's #53), which no rung that cuts places can fix.
- **Fix:** `stages/core.ts` (new) derives the core of the request from the genre recipe (`@gen/design`) and the authored skeleton: the recipe's challenge beats the game was written with (platforming, hazards, gauntlet, combat_room, waves, moving_platforms, vertical) and, for a game written with two or more places whose genre is not a single-arena one, at least two places. `trim`, `bare`, `spine` and `last_resort` keep the simplest core beat in each region that had one; `single` is not offered when the core needs more than the final place. A rung whose result lost the core (`structure.core_lost`) is not played; when no rung that keeps it passes, the job fails with a plain reason (`PipelineError`, `detail.code` `structure.core_lost`, `detail.tried`; `Job.failure.codes` starts with `structure.core_lost`), naming the boss when the fight is what still failed. `creatorChanges` now says when a kept place lost its jumps, hazards or climbs. Callers that pass no core get today's result. Commits on branch `l-w3` (see the stream log).
- **Check:** `packages/pipeline/src/stages/core.test.ts` (five of its tests fail on the old code: bare keeps one core beat per region, spine keeps a core beat in the start region, single refused, the plain sentence on `Job.changes`, and "when only the single flat arena would pass, the job fails with a plain reason and structure.core_lost" with a fake verifier); "without a core every rung gives exactly today's result" holds the default. Replay: `pnpm tsx scripts/replay.ts --ladder --genre precision_platformer ../../docs/study/2026-12-14/data/clockwork-mouse/repro/recon-full.json` now fails with the plain reason instead of shipping `clock_face` alone.
- **Round C:**


### #33: Finishing the finale does not win: Woolwind then asks for a boss fight
- **Seen in:** sky-shepherd, round A; severity blocker; area pipeline (with verify)
- **Symptom:** the last mission ended, the game went on, and the guide asked for a boss fight the mission never mentioned; the bot lost it. A "no fighting" game could not be won without fighting.
- **Root cause:** `compileWith` in `packages/pipeline/src/compile/compile.ts` ("win and lose") pointed an open world's win at its finale only when the model had written kind `quest`; a model-written `boss` (or `flag`) win was kept even though the finale never fought that boss. Nothing stopped it because no static check tied `spec.win` to the finale, and `playMission` (`packages/verify/src/dynamic/open/playtest.ts`) counted "finale quest done" as the mission passing without ever reading `state.mode`.
- **Fix:** `ce3952a`. Compile: an open world is won by finishing its finale; a boss win is kept only when defeating that boss is the finale's last stage; a game with combat `none` gets no boss stage added. Verify: `open.win_not_finale` (error). Playtest: a finale passes only when the game is won after it. Repair: `winFix` before any model round.
- **Check:** `packages/verify/src/dynamic/open/win.test.ts` ("a win the finale does not bring about": outcome was `done` before); `packages/verify/src/open/mutations.test.ts` (three `win:` cases, code `open.win_not_finale`); `packages/pipeline/src/compile/open.test.ts` ("an open world's win is its finale whatever kind was written"); `packages/pipeline/src/stages/open-ladder.test.ts` ("the win follows the finale"). On the shipped bundle: `staticCheck` now reports `open.win_not_finale`, and `winFix` turns the win into the finale quest.
- **Round C:**

### #34: An arctic survival world fails to build; the stand-in passes only by flattening the tool ladder
- **Seen in:** ice-shelf, round A; severity blocker; area pipeline (with sim and the bot)
- **Symptom:** the live job failed after 583 s; the same prompt on stand-in models passed only after every tool tier was set to 0, a mission was cut and the mast repair that ends the story became a bird fight.
- **Root cause:** not the tool ladder (it was consistent: each pick was craftable below its seal). The models gave the finale's stage 4 a `win` action in `then`; compile then appended the boss stage after it ("main quest never asked for the final boss", `compile.ts`), so the win ended the game before the stage the solver had to reach: `win.unreachable`. The error names no block, and `stripStatic` (`packages/pipeline/src/stages/open-ladder.ts`) fell through to "every natural block" and flattened all four tiers, which cured nothing; the plain finale hid the fault. Three more faults then cost missions: a delivery to a door (the sim takes items only at people and altars, while verify accepted any usable object), a fish whose only lake lay beyond the bot's shore search, and a bed written `hidden: true` that the night guide sent the player to although it takes no press.
- **Fix:** `170db22` (`finaleOnlyWins`: a win action never comes before the finale's last stage; deliveries go to the altar that takes the item or to the giver; verify reports a delivery to a non-altar object), `61c434d` (`compile/open/tiers.ts`: the ladder is played forward and lined up one change at a time; `stripStatic` lowers only what a missing tool's chain lacks or one named block by one tier, never everything), `d0cbbae` (hidden beds are not offered; the bot looks for water across the map).
- **Check:** `packages/pipeline/src/compile/open/stages.test.ts` (the finale win action, the delivery), `packages/pipeline/src/compile/open/tiers.test.ts` (a ladder authored out of line compiles winnable with every tier kept; fails with the alignment off), `packages/pipeline/src/stages/open-ladder.test.ts` (an unreachable win unrelated to tools changes no tier), `packages/sim/src/open/core/night.test.ts` (the hidden bed), verify `mutations.test.ts` (delivery to a door). Replayed offline from the stored stand-in run: `replay.ts --ladder` passes on the first full run in 44.5 s with all four tiers, all five regions and all eleven missions (before: six full runs, no tiers, a mission and the mast repair lost).
- **Round C:**

### #45: A build that cannot be proven spends ten minutes and the whole model budget before it fails
- **Seen in:** ice-shelf, round A; severity major; area pipeline
- **Symptom:** the last model call ended four and a half minutes before the failure; $2.12 for no game.
- **Root cause:** verification runs only on the complete spec (`runPipelineDetailed`, `packages/pipeline/src/run.ts`); nothing looks at the tool ladder when districts, blocks, tools, recipes and seals first exist (the preview compile after the skeleton and crafting stages).
- **Fix:** part, `61c434d`: the job now carries a note from that preview ("tool ladder before the fill: whole" or what is out of reach), at no model cost, and compile mends the ladder there. Not done: re-asking the crafting stage or failing early when the preview's solver finds no win (it adds a prompt path; measured saving on this game about a quarter of the spend and four minutes). Stays open for that part.
- **Check:** `packages/pipeline/src/compile/open/tiers.test.ts` (`ladderNote`).
- **Round C:**

### #46: ensureTargets puts targets in the wrong place or copies one: stashes at home, "3 Relay Mast As"
- **Seen in:** cannery-row, ringside-couriers, round A; severity major; area pipeline
- **Symptom:** "Burn the Krall Stash at the Tar Yards Depot" sent the player to their own warehouse in another district; "Destroy 3 Relay Mast As" while masts B and C stood beside it and did not count.
- **Root cause:** `ensureTargets` in `packages/pipeline/src/compile/open/missions.ts`: with no target written it created breakables at a fallback (the first district after the start, its first landmark) and ignored the mission's own places and breakables already standing there; it counted only `ref` and `ref_*`, so a lettered ref (`relay_box_a`) got copies of A instead of its siblings. Verify only checks that destroy targets exist and can be reached, not where they are.
- **Fix:** `31c2077`. A lettered ref becomes its family stem; new targets go where the mission is (`missionPlace`: the stage's place, a landmark its line names, its begin actions, the other stages, the giver); breakables the stage names that already stand there become the targets.
- **Check:** `packages/pipeline/src/compile/open.test.ts`, three tests ending "(#46)". All three fail on the round's base code (run against commit `35da3d6`).
- **Round C:**

### #78: A mission opens with a timed "Drive to the Signal Tower" given at the Signal Tower
- **Seen in:** ringside-couriers, round A; severity minor; area pipeline
- **Symptom:** the first stage asked the player to go where they already stood to take the mission.
- **Root cause:** nothing in compile compared a first travel stage with the place the mission is offered at.
- **Fix:** `4a4f4ac` (`dropRouteToGiver` in `compile/open/sense.ts`) and `10cfcfa`, `ee68769` (the same for a first reach; a call the dropped stage made rides along with the new first stage).
- **Check:** `packages/pipeline/src/compile/open.test.ts`, "a first stage that goes where the mission is offered is dropped (#78)" and "a first stage that reaches the place the mission is taken at is dropped (the player is there)". Both fail on base code.
- **Round C:**

### #79: Two places called "Drip Loft" 33 tiles apart: bought at one, lived in at the other
- **Seen in:** ringside-couriers, round A; severity minor; area pipeline
- **Symptom:** the home and the place to buy had the same name and stood apart.
- **Root cause:** `placeFor` in `packages/pipeline/src/compile/open/flesh/build.ts` refuses the home as a place to buy, so it made a second landmark of the same name (the id got `_2`); nothing checks landmark names for duplicates.
- **Fix:** `2e2eae3`. A place to buy that is the home is the home; a same-named landmark in the district is reused; `settlePlaceNames` renames what is left.
- **Check:** `packages/pipeline/src/compile/open.test.ts`, "a place to buy that is the home is bought at the home's door; two places never share a name (#79)". Fails on base code.
- **Round C:**

### #83: A collect stage asks for the currency the player holds by the hundred, so it passes at once
- **Seen in:** sky-shepherd, round A; severity minor; area pipeline
- **Symptom:** "Find 3 Wool Tufts" in a game paid in Wool Tufts passed the moment it began.
- **Root cause:** the sim's collect counts what is held (right for a quest item, wrong for money), and compile accepted a collect of the currency or of a starting item the player can never lose.
- **Fix:** `7caa382` (`settleHeldCollects`): such a stage is dropped; a mission left with nothing becomes a talk with its giver; a reward a stage already gave is not given twice. Not done: a collect counted from when the stage begins for items the player may have used up (a sim rule; with the stage rule of #39 such a stage is at least reported as unplayed and dropped by the ladder).
- **Check:** `packages/pipeline/src/compile/open.test.ts`, "a collect stage of the currency, or of a starting item never lost, is dropped; a reward a stage gave is not given twice (#83)". Fails on base code.
- **Round C:**

### #84: "Ring the 3 Calm Bells" is one bell pressed three times; the other two bells are never needed
- **Seen in:** sky-shepherd, round A; severity minor; area pipeline
- **Symptom:** one bell pressed three times finished the stage.
- **Root cause:** an activate stage with n above 1 counts uses of the one object it names; verify's twin rule skips reusable switches and only pairs objects with the same name, and the bells were named First, Second and Third.
- **Fix:** `089b1b4` (`splitSiblingActivates`): one stage per lettered sibling, in order.
- **Check:** `packages/pipeline/src/compile/open.test.ts`, "an activate stage asking for n uses of one of a lettered family asks for each sibling once (#84)". Fails on base code.
- **Round C:**

### #111: The shop sells "Static Grenade" and "Static Grenades" as two different things
- **Seen in:** ringside-couriers, round A; severity polish; area pipeline
- **Symptom:** a weapon and its ammo, named alike, side by side in the shop.
- **Root cause:** nothing compares item names; the model named the ammo after its weapon in the plural.
- **Fix:** `8631d09` (`settleItemNames`): items of one kind whose names differ only by a plural ending are merged; ammo named like its weapon is renamed.
- **Check:** `packages/pipeline/src/compile/open/ammo.test.ts`, "ammo named like its weapon gets a name of its own; one item written twice in singular and plural is one". Fails on base code.
- **Round C:**

### #41: Promised seals are not built: the final area is open from the start, keys and bells open nothing
- **Seen in:** ringside-couriers (and the idle keys of sky-shepherd and cannery-row), round A; severity major; area pipeline (with verify)
- **Symptom:** the Governor's Spire stood open from the first minute, the Spire Keycard opened nothing, and a fresh game was won in 130 s without a mission (the win was a flag a lever in the Spire set).
- **Root cause:** nothing in compile seals a special region. `sealPromised` (`packages/pipeline/src/compile/open/seals.ts`) only seals open districts, and only when a mission's description says it opens one; the model gave the Spire a keycard and an `spire_open` flag and no gate on the connection, and compile kept that. Verify reported `item.key_unused` and `flag.unused` as warnings, which never block, and no check asked whether the place the story ends in can be entered before the story. The win, a flag set outside the finale, made the open door fatal (see #33).
- **Fix:** `74efd52` (and `ce3952a` for the win). `finaleSeal` in `packages/verify/src/open/finale.ts` decides which gate belongs on the way into the special region the finale ends in (the idle key a story mission hands out or has the player craft, else the idle flag a story mission sets for the place, else the mission before the finale) and when the place is open on purpose (another mission needs it). Verify: `open.finale_open` and `open.key_opens_nothing` (errors). Compile: `sealFinale` applies it; a key that still opens nothing becomes a plain story item. Repair: `gateFix` before any model round.
- **Check:** `packages/verify/src/open/mutations.test.ts` ("the finale's region with its gate gone", city and survival; "a key no gate names"); `packages/pipeline/src/stages/open-ladder.test.ts` ("gates that gate", three cases). On the shipped bundle: `open.finale_open` is reported and `gateFix` shuts the way from Neon Mile into the Governor's Spire behind `spire_keycard`; the solver still finds the win.
### #48: Job.changes says what a mission is now, not what was lost; some cuts are not listed
- **Seen in:** ringside-couriers, sky-shepherd, clockwork-mouse, drowned-archive, pumpkin-watch, round A; severity major; area pipeline
- **Symptom:** the creator's change list was empty for The Drowned Archive although the ladder removed every lock and the puzzle, empty for Straw Sentinel although its boss was renamed, and silent in Tick Tock Climb about three characters, both beetles, every jump and hazard section and the boss's softening.
- **Root cause:** `creatorChanges` (`packages/pipeline/src/stages/changes.ts`) compared only checklist results, regions, quests and mission stages between the game as written and the game that ships; it never looked at gates, locked doors, puzzles and other beats, layouts, characters, bosses, enemy behaviours, weapons or the steps of non-mission quests, so the ladder steps open, trim, plain, layouts, softer, bare and spine changed those without a line. The protected-names pass ran inside `build()` (`stages/repair.ts`) before the "authored" spec was taken, so the rename was invisible to the comparison and only counted as an info issue. `changes.ts` had tests only for the cases it named.
- **Fix:** `stages/changes-lost.ts` adds, from the two specs: each opened lock ("The way to "X" no longer needs the Brass Key: it was opened to make the game playable.", one line per lock, door objects and key-door beats on the same way folded in, many locks as one line); per place, the parts it lost, a simpler layout and a smaller size; characters, bosses and enemies cut; a boss made easier (health, attacks, fight stages); enemies that lost their own moves; a weapon added to a game written without fighting; hidden things shown; quest steps lost or counts lowered (non-mission quests). `build()` records the names the protected-names pass changed (`Built.names`, `namedRenames`), and the list says "The boss now called "Y" was renamed, because the name first written for it belongs to an existing game." without printing the protected name. Not changed here: the mission-stage sentence (what a mission lost rather than its new stages, and the "caught or grown" note on a collect-then-deliver mission) is stream K's, and the checklist line "Cut to make the game playable: No fighting: ..." still reads as a double negative. Commit "pipeline: the creator's change list names locks opened, parts of places, cast, fights and renames (#48)".
- **Check:** `packages/pipeline/src/stages/changes.test.ts`, "the creator's change list names what the ladder took (issue #48)": the open step's line per lock (regional key and ability gates, open-world tool and flag gates), many locks as one line, a rename line that does not repeat the protected name, trim and layouts per place, a softer boss, plain enemies and an added weapon, the spine's characters and lost quest steps, and no lines for an untouched game. Every case fails on the old `changes.ts` (no line).
- **Round C:**

### #112: The progress list shows "Writing, casting and painting" running during playtesting and packaging
- **Seen in:** cannery-row, sky-shepherd, clockwork-mouse, round A; severity polish; area pipeline
- **Symptom:** while the game was playtested, repaired and packaged, the progress screen's first running stage stayed "Writing, casting and painting: Checking the game's text"; verify never got a duration.
- **Root cause:** `runPipelineDetailed` (`packages/pipeline/src/run.ts`) marked `fill` done at 72, then set it back to `running` at 74 for the text pass and never closed it; `verifyAndRepair` (`stages/repair.ts`) set `verify` and `repair` running and nothing set them done, so only the job runner's close at publish ended them. No test looked at the order of stage states over a run.
- **Fix:** `run.ts` marks `fill` done when the text pass ends, before verification, and closes `verify` and `repair` (when they ran) once playtests and repairs are over, from a per-run record of each stage's last status (`Run.stageStatus`). The server's fake pipeline and the web mock already ran their stages in order. Commit "pipeline: close the fill stage after the text pass, and verify and repair before packaging (#112)".
- **Check:** `packages/pipeline/src/run.test.ts`, "closes the fill before verification and leaves no stage running at the end (issue #112)": fill's last `done` comes after its last `running` and before the first `verify` update, every stage's last status is `done`, verify and repair end before publish starts. Fails on the old `run.ts` (fill running after its done).
- **Round C:**

## verify

### (no issue number: replay gate) The open-world bot softlocks in a room that opens when it is clear, and in a special region it strayed into
- **Seen in:** stored games `flesh-b/make_gta.json` and `flesh-c/make_gta.json` seed 9153 (finale), `flesh-d/make_minecraft.json` seed 9153 ("Bring Nell Home", chained); found by stream C's replay gate runs; area verify (with sim's guide)
- **Symptom:** the gate's verdict on these games flipped with any small timing change: the bot stood in a room whose door opens when the room is clear, one enemy that was no objective target still alive in it, and reported "no walkable path" to the guards next door; in the other game it walked into the finale's den while hunting and stood there.
- **Root cause:** `OpenBot`'s hunt goal (`packages/verify/src/dynamic/open/bot.ts`) only fought the refs the stage names; the guide (`Planner.hunt`, `packages/sim/src/guide/plan.ts`) pointed through the wall at a wanted foe and never said the door opens on clear, so a person was as stuck as the bot. The director's fallback (`director.ts`) went "back outside" only from `int_` interiors, not from a special region. The den was open at all because its key opened nothing (#41).
- **Fix:** `c9ad54a` (the hunt sweeps whatever is hostile after finding no way to its targets), `3e8d6a2` (a strayed hunt goes back out), and `d37d701` ("Defeat the enemies here." with the reason "The door opens when the enemies nearby are defeated.").
- **Check:** `packages/verify/src/dynamic/open/sweep.test.ts` (the stored finale: softlock at 57 s before, done now), `packages/sim/src/guide/guide.test.ts` ("a door held shut by enemies that are not the ones asked for").
- **Round C:**

## sim

### #39: "Talk to" and "Reach" stages pass the tick they begin if the person was ever met or the place seen
- **Seen in:** ringside-couriers, cannery-row, sky-shepherd, round A; severity major; area sim (with verify and pipeline)
- **Symptom:** whole missions finished the moment they were accepted; stealth stages never happened; a crew choice that decides the ending was never offered.
- **Root cause:** `OBJECTIVE_IMPLS.talk` read `g.d.talked` and `reach` read `g.d.landmarksSeen` (`packages/sim/src/logic/quests.ts`; the district wrapper in `open/core/district.ts` did the same): whole-game memory, evaluated by `beginStage` the moment a stage begins. Right for a regional quest, wrong for missions that return to the same givers and places. Nothing caught it because the bot counts a stage that passes by itself as passed and no check looked for a stage that was never active.
- **Fix:** `56153c0` (`packages/sim/src/open/missions/acts.ts`: in a quest with `mission` in an open world, a talk counts a conversation during the stage and a reach holds while the player is there; a save from before the rule keeps the old rule for the stage in progress), `47e96ef` and `39747f7` (verify: `playtest.open_stage_unplayed`, error, for a story stage that passed in the moment it began; the acceptance run checks none did on both reference games), `389dcf6`, `10cfcfa`, `ee68769` (compile merges a stage that repeats the one before and drops a first stage that goes where the mission is taken; the ladder drops an unplayed stage and keeps its actions). Regional quests are unchanged. The table of what counts per objective kind is in `docs/OPENWORLD.md`, Missions.
- **Check:** `packages/sim/src/open/missions/acts.test.ts` (nine tests; the six for talk, two talks in a row, an old save, reach of a place seen, standing there at the start and the law escape fail on the old code); `packages/verify/src/dynamic/open/unplayed.test.ts`; `packages/verify/src/dynamic/open/open.acceptance.test.ts` (no unplayed stage on either reference game, seeds 1 to 5); `packages/pipeline/src/compile/open.test.ts` "a stage that repeats the one before it (same objective and place) is merged into it" (fails on base code). On the shipped bundles: two_crews_one_route's talks and smoke_at_the_depot's talk with Tommy are now played; the stages that still cannot be acts are reported by name.
- **Round C:**

### #71: "Escape the Spire Security" passes 0.1 s after it begins with 3 wanted stars still on
- **Seen in:** ringside-couriers, round A; severity minor; area sim
- **Symptom:** the escape stage ended at once with the stars still on; the next mission then waited a minute for them to go.
- **Root cause:** `escaped()` in `packages/sim/src/open/missions/objectives.ts`: with a faction named it was only "not seen by it this tick".
- **Fix:** `56153c0`. In a mission, an escape from the law (the wanted system's faction, or a faction of kind law) also needs the stars under the stage's bound, and never passes in the tick it begins; an escape from a gang stays "out of its sight", as its line says.
- **Check:** `packages/sim/src/open/missions/acts.test.ts`, the law-escape test (fails on the old code).
- **Round C:**

### #37: [L] Searching rooms before being asked softlocks: an early clue makes a find stage impossible
- **Seen in:** hotel-heron, round A; severity blocker; area sim
- **Symptom:** A player who picked up the Fake Pearl before its stage and then talked to Mrs. Hale heard "Delivered Fake Pearl."; later "Find the Fake Pearl" could never complete and the guide had no target.
- **Root cause:** `tryDeliver`/`deliveryWanted` in `packages/sim/src/logic/quests.ts` take a quest item for any later deliver stage of an active quest (on purpose), while `OBJECTIVE_IMPLS.collect` counted only what is held plus `gained`, so an item handed in early could never count toward the find stage before it. No test or bot played quest items out of order: the bot follows the guide, which never sends it to a chest before its stage, and the solver models hand-ins only for the current stage.
- **Fix:** this commit (704c1626): a collect stage's progress also counts what was already handed in for a later deliver stage of the same quest and item (`handedInLater`, `q.got[i]` for i after the stage); the guide (`guide/plan.ts`) subtracts those copies so it does not ask for them again. Early hand-ins stay allowed.
- **Check:** `packages/sim/src/logic/conversation.test.ts` ("an early hand-in counts toward the find stage before it"), `packages/verify/src/solver/conversation.test.ts` ("hotel-heron: the find and bring stages pass when the quest reaches them", stuck at stage 3 on the old code).
- **Round C:**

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

### #47: A failed job says only "Something went wrong"; a cut game keeps no build record
- **Seen in:** clockwork-mouse, ice-shelf, round A; severity major; area server
- **Symptom:** the arctic job failed after ten minutes with the generic sentence and no reason, ladder record or verify report; Tick Tock Climb shipped cut to one boss arena and nothing of the game as written or of the ladder's runs was kept, so why the places were cut could not be found out.
- **Root cause:** `runJob` (`packages/server/src/jobs/run.ts`) kept only `out.bundle`, `out.cost` and `out.changes` of a finished run and only a generic message of a failed one; `runPipeline` (`packages/pipeline/src/run.ts`) dropped the `debug` that `runPipelineDetailed` returns (notes, sections, ladder), and the `detail` a `PipelineError` carries (notes, ladder, issues, sections) was only logged. No contract field carried a build record and no test asked for one to be stored. (The failure reason on the job, `Job.failure`, was added earlier by the stream lead.)
- **Fix:** additive `PipelineOutput.record?: BuildRecord` in `@gen/spec` (`pipeline.ts`); `runPipeline` fills it from the run (`buildRecordOf`: report, repair rounds and ladder, notes, timings, cost breakdown, text counts, the authored sections). The server keeps one record per job, finished or failed (`jobs/record.ts`): the pipeline's record, or a typed read of the error's `detail` (`failureDetail`), plus the job's failure, changes, cost and seconds, capped at 350 KB by dropping the largest parts first, never failing the job. It is stored with the job records (`Storage.putBuildRecord`: local `db/builds/<jobId>.json`, a DynamoDB item `build#<jobId>` on AWS), not in the bucket, because the CDN serves every bucket key. `docs/OPERATIONS.md` says where it is and how to read it. Commit "server, pipeline, spec: keep a build record for every finished or failed job (#47)".
- **Check:** `packages/server/src/jobs/record.test.ts`, "the build record (issue #47)": a finished job and a failed job (fake pipeline "unplayable", a `PipelineError` with detail) each leave a record with the report or the ladder, issues and the game as written; a crash leaves the failure; the record is not reachable through `/api/files/` and not under `files/`; the cap holds. `packages/server/src/storage/aws.test.ts` (the record is a table item) and `packages/pipeline/src/run.test.ts`, "hands the host a build record ... (issue #47)". All fail before the change (no `getBuildRecord`, no `record`).
- **Round C:**

### #113: While the plan is written the progress screen shows 5% and every stage pending
- **Seen in:** ringside-couriers, round A; severity polish; area server
- **Symptom:** for 112 s while the plan was written, and 85 s while it was revised, the progress screen showed 5% with every stage pending and no note.
- **Root cause:** the real plan writer (`runPlanDetailed`, `packages/pipeline/src/plan.ts`) never called `host.progress`, and the server's `planPhase` (`packages/server/src/jobs/run.ts`) wrote nothing to the job's stages before it; only the build (`run.ts`) set `brief` running. The server's fake pipeline and the web mock did report "Writing the plan", so every test and the local site looked right: no test ran the plan phase with a plan writer that reports nothing.
- **Fix:** `planPhase` sets the design stage running at 8% with "Writing the plan" or "Revising the plan with your change" before it calls the pipeline; `runPlanDetailed` reports the same notes, "Writing the story" for an open world's bible, and "Plan ready" when done; the fake and the mock use the same revision note. The web's stage list already shows a running stage's note. Commit "server, pipeline: show the design stage running with a note while the plan is written (#113)".
- **Check:** `packages/server/src/review.test.ts`, "while the plan is written or revised the design stage runs with a note, even when the pipeline reports nothing (issue #113)" (a plan writer that reports nothing and waits; the job must show `brief: running` with the note; fails on the old `planPhase`, the job stays at 5%); `packages/pipeline/src/plan.test.ts`, "shows the design stage running with a plain note while the plan is written and revised (issue #113)".
- **Round C:**
