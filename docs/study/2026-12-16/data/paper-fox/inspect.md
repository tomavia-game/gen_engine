# Inspect: Fox Fold

|  |  |
|---|---|
| kind | top-view regional (top_chambers) |
| view / render / camera | top / 2d / (default) |
| genre (sheet) | roguelite_chambers |
| open family / size | - |
| seed (play page) | 1392889390 |
| difficulty / minutes | standard / 12 |
| mature / themes | false / - |
| game / job | 3pfqqjq8su849r2u / uxny8i9ys24c2xh8 |
| cost | $1.11 |
| shipped balance | {"crumple_pup.damage":1.25,"ink_blot.damage":1.25} |
| tagline | Fold your paper fox through three mansion floors and jam The Shredder. |
| goal | Defeat The Shredder in Shred Hall to jam it and save the paper mansion. |

Prompt: A game of short runs. I am an origami fox folding my way through a paper mansion, room after room. Every room has paper cranes, ink blots and scissors traps; after each room I choose one of three folds that change how I attack or move. If I fall I start a new run with a different chain of rooms. The Shredder waits in the last room.

What the build changed:

- The boss "The Shredder" was made easier to make the game playable: it has less health and its attacks are softer.
- "Defeat the Shredder in Shred Hall" lost a step to make the game playable: "Clear the Ink Study rooms".

## At a glance

- Verify now, static: ok; 0 errors, 1 warnings, 0 code fixes it would apply.
- Verify now, full: NOT ok; 1 errors, 3 warnings; 2/3 playtests won; balance found {"crumple_pup.damage":1.25,"ink_blot.damage":1.25} (shipped {"crumple_pup.damage":1.25,"ink_blot.damage":1.25}).
- Plain-text issues: 0.
- World check: ok.
- Assets: 108 slots, 7 generated, 0 missing, 3 flagged (shared 2, kind 1).

## Verify, static only

68 ms. 

| severity | code | fixed | path | message | hint |
|---|---|---|---|---|---|
| warn | ref.npc_elsewhere |  | regions[2].beats[7].ref | Beat places crease in shred_hall, but the NPC's region is ink_study. | Set npcs.crease.region to shred_hall or move the beat to ink_study. |
| info | verify.playtests_skipped |  |  | No playtest stage ran, so ok reflects static checks only. |  |

## Verify, full (re-run now)

3499 ms. Plays with the spec's own numbers and auto-balances again (VerifyOptions takes no balance). 

| seed | skill | outcome | seconds | deaths | quests done | stuck |
|---|---|---|---|---|---|---|
| 1392889390 | mid | won | 290.1 | 0 | stop_the_shredder |  |
| 1392889390 | mid | won | 290.1 | 0 | stop_the_shredder |  |
| 1392889390 | mid | lost | 146.4 | 1 |  |  |

| severity | code | fixed | path | message | hint |
|---|---|---|---|---|---|
| error | inject.quest_stage |  | quests[0].stages[4] | From the situation where it begins, stage 5 of stop_the_shredder ("Reach the Shredder Pit in Shred Hall") did not complete: time; the player ended at region shred_hall (combat_room beat) at x 61.6, y 33.3. | Make the stage's target reachable from where the previous stage leaves the player. |
| warn | ref.npc_elsewhere |  | regions[2].beats[7].ref | Beat places crease in shred_hall, but the NPC's region is ink_study. | Set npcs.crease.region to shred_hall or move the beat to ink_study. |
| warn | playtest.permadeath_harsh |  | lose.death | Permadeath is on, and the mid-skill bot lost 86% of its health in ink_study (seed 1392889390); a first-time player would likely lose the whole run there. | Use death: "respawn", or lower ink_study's difficulty. |
| warn | human.stuck |  |  | Playing the whole game, the average profile gave up. |  |
| info | playtest.region_trivial |  | regions[0] | folded_foyer cost the mid-skill bot almost nothing (0% health in 53s). | Raise folded_foyer's difficulty or add a gauntlet or ambush beat if it should threaten the player. |
| info | balance.applied |  |  | Auto-balance multipliers: crumple_pup.damage x1.25, ink_blot.damage x1.25. |  |

## Plain-text issues

_(none)_

## World

buildWorld(spec, 1392889390): 3 areas. Checker: ok.

| area | region | view | size | rooms | spawns |
|---|---|---|---|---|---|
| folded_foyer | folded_foyer | top | 98x70 | 11 | object 20, npc 1, enemy 11 |
| ink_study | ink_study | top | 98x70 | 11 | object 20, enemy 19, npc 1 |
| shred_hall | shred_hall | top | 98x70 | 11 | enemy 22, object 18, npc 1, boss 1 |

## Regions

| region | layout / biome | difficulty | connections (gate) | enemies (weight) | boss | landmarks | beats |
|---|---|---|---|---|---|---|---|
| Folded Foyer (folded_foyer) START | top_chambers / castle | 2 | ink_study [clear] | crumple_pup 4, ink_blot 2 |  | paper_door, pleats_perch | intro > npc > combat_room > treasure > combat_room > choice > combat_room > rest > miniboss > exit |
| Ink Study (ink_study) | top_chambers / library | 5 | shred_hall [clear], folded_foyer | ink_blot 2, paper_crane 3, rubber_stamp 2.5, inkwell 1.5 |  | creases_stall, big_inkwell | intro > combat_room > choice > combat_room > shop > landmark > combat_room > treasure > rest > miniboss > exit |
| Shred Hall (shred_hall) | top_chambers / factory | 8 | ink_study | scissor_snapper 3, stapler_brute 2, confetti_swarm 2.5, rubber_stamp 1.5 | the_shredder | snip_corridor, shredder_pit | intro > combat_room > choice > combat_room > treasure > landmark > combat_room > shop > rest > boss |

## Quests

### Defeat the Shredder in Shred Hall (stop_the_shredder)

main quest, starts by itself. The Shredder is eating the paper mansion, and only Kit can stop it.

| # | objective | stage text (model) | engine instruction | target | timer | fail |
|---|---|---|---|---|---|---|
| 1 | talk old_pleat | Talk to Old Pleat at Pleat's Perch | Talk to Old Pleat at Pleat's Perch in Folded Foyer. | Old Pleat (folded_foyer 13,57) |  |  |
| 2 | clear folded_foyer | Clear the Folded Foyer rooms | Defeat every enemy in Folded Foyer (11 left). | a Crumple Pup (folded_foyer 14,38) |  |  |
| 3 | reach creases_stall | Reach Crease's Stall in the Ink Study | Reach Crease's Stall in the east of Ink Study. Take the north exit from Folded Foyer. | the way to Ink Study (folded_foyer 36,1) |  |  |
| 4 | reach big_inkwell | Reach the Big Inkwell in the Ink Study | Reach the Big Inkwell in Ink Study. Take the north exit from Folded Foyer. | the way to Ink Study (folded_foyer 36,1) |  |  |
| 5 | reach shredder_pit | Reach the Shredder Pit in Shred Hall | Reach the Shredder Pit in Shred Hall. Take the north exit from Folded Foyer. | the way to Shred Hall (folded_foyer 36,1) |  |  |
| 6 | defeat the_shredder | Defeat The Shredder in Shred Hall | Defeat the Shredder in Shred Hall. Take the north exit from Folded Foyer. | the way to Shred Hall (folded_foyer 36,1) |  |  |

## Bosses

| boss | title | region | toughness | movement | phases: attacks |
|---|---|---|---|---|---|
| The Shredder (the_shredder) | Eater of Every Page | shred_hall | 1 | stalk | 1 (to 67%): charge p1s1, fan p1s1, sweep_melee p1s1; 2 (to 33%): ring p1s1, leap p1s1; 3 (to 0%): dash_combo p1s1, spiral p1s1, enrage p1s1, fan p1s1 |

## Enemies

| enemy | archetype | toughness / speed / power | element | faction | regions |
|---|---|---|---|---|---|
| Crumple Pup (crumple_pup) | chaser | 1 / 3 / 1 | none |  | folded_foyer |
| Ink Blot (ink_blot) | hopper | 2 / 2 / 2 | poison |  | folded_foyer, ink_study |
| Paper Crane (paper_crane) | flyer | 2 / 3 / 2 | none |  | ink_study |
| Rubber Stamp (rubber_stamp) | lobber | 3 / 2 / 3 | none |  | ink_study, shred_hall |
| Inkwell (inkwell) | spawner | 3 / 1 / 2 | poison |  | ink_study |
| Scissor Snapper (scissor_snapper) | charger | 3 / 4 / 4 | none |  | shred_hall |
| Stapler Brute (stapler_brute) | brute | 4 / 1 / 4 | none |  | shred_hall |
| Confetti Swarm (confetti_swarm) | swarm | 1 / 4 / 1 | none |  | shred_hall |

## People

| npc | role | region | dialogue | shop | gives missions |
|---|---|---|---|---|---|
| Crease (crease) | shopkeeper | Ink Study | crease_talk | tape_patch 8, glue_pot 20, ink_bomb 30 |  |
| Old Pleat (old_pleat) | mentor | Folded Foyer | old_pleat_talk |  |  |

## Assets

108 slots, 7 generated, 0 missing, 3 flagged (shared 2, kind 1). Library manifest: library/manifest.json of this checkout. "text" is the pipeline's relevance of the asset to the slot's look tags (below 2 counts as poor); "best" the library's best by text alone.

### Flagged slots

| slot | for | asset | source | hue | text | best | flags |
|---|---|---|---|---|---|---|---|
| enemy:paper_crane | Paper Crane | enm_paper_crane (Paper Crane) | library |  | 29.6 | enm_paper_crane 29.6 | shared with enemy:confetti_swarm |
| enemy:confetti_swarm | Confetti Swarm | enm_paper_crane (Paper Crane) | library |  | 2.3 | enm_aphid 2.9 | shared with enemy:paper_crane |
| weapon:ink_bomb | Ink Bomb | itm_fuse_bomb (Fuse Bomb) | library |  |  |  | kind: item asset for a weapon slot |

### Other entity slots

| slot | for | asset | source | hue | text |
|---|---|---|---|---|---|
| player | Kit | chr_origami_fox (Origami Fox) | library |  | 23.6 |
| enemy:crumple_pup | Crumple Pup | enm_fb_war_hound (War Hound) | library |  | 6.1 |
| enemy:ink_blot | Ink Blot | enm_ink_blob (Ink Blob) | library |  | 24.8 |
| enemy:rubber_stamp | Rubber Stamp | enm_kobold_clerk (Kobold Clerk) | library |  | 12.8 |
| enemy:inkwell | Inkwell | enm_inkpot (Inkpot Creature) | library |  | 21.3 |
| enemy:scissor_snapper | Scissor Snapper | gen:enemy:scissor_snapper (big silver scissors with red handles, snapping blades, angry) | generated |  |  |
| enemy:stapler_brute | Stapler Brute | gen:enemy:stapler_brute (hulking grey metal stapler with a jaw-like top, steel staple) | generated |  |  |
| boss:the_shredder | The Shredder | bos_boiler_engine (Boiler Engine) | library |  | 3.7 |
| npc:crease | Crease | npc_frog_sage (Frog Sage) | library |  | 2.4 |
| npc:old_pleat | Old Pleat | gen:npc:old_pleat (tall creaky white paper crane, wrinkled folds, faded blue in) | generated |  |  |
| item:paper_scraps | Paper Scraps | itm_ticket (Ticket) | library |  | 2.6 |
| item:tape_patch | Tape Patch | gen:item:tape_patch (Tape Patch short strip of clear sticky tape with yellow edge) | generated |  |  |
| item:glue_pot | Glue Pot | itm_fire_pot (Fire Pot) | library |  | 12.6 |
| item:ink_bomb | Ink Bomb | itm_fuse_bomb (Fuse Bomb) | library |  | 15.9 |
| item:gold_foil | Gold Foil | itm_level_up_star (Level Up Star) | library |  | 6.5 |
| weapon:paper_darts | Paper Darts | gen:weapon:paper_darts (Paper Darts small white folded paper darts with sharp crease) | generated |  |  |
| weapon:big_crane_shot | Big Crane Shot | gen:weapon:big_crane_shot (Big Crane Shot large folded white paper crane gliding forwar) | generated |  |  |

### World slots (88 unflagged)

| slot | asset | alts |
|---|---|---|
| portrait:player | chr_origami_fox (Origami Fox) | 0 |
| proj:rubber_stamp | prj_ink_blob (Ink Blob) | 3 |
| proj:the_shredder | prj_rock (Rock) | 3 |
| portrait:crease | npc_frog_sage (Frog Sage) | 0 |
| portrait:old_pleat | gen:npc:old_pleat (tall creaky white paper crane, wrinkled folds, faded blue in) | 0 |
| proj:paper_darts | prj_paper_dart (Paper Dart) | 3 |
| proj:big_crane_shot | prj_rock (Rock) | 3 |
| proj:ink_bomb | prj_poison_glob (Poison Glob) | 3 |
| object:paper_door_portal | obj_portal_wood (Wood Portal) | 0 |
| objtype:portal:castle | obj_portal_wood (Wood Portal) | 0 |
| object:pleat_sign | obj_sign_wood (Wood Sign) | 2 |
| objtype:sign:castle | obj_sign_wood (Wood Sign) | 2 |
| object:foyer_chest | obj_chest_wood (Wood Chest) | 0 |
| objtype:chest:castle | obj_chest_wood (Wood Chest) | 0 |
| object:foyer_rest | obj_checkpoint_wood (Wood Checkpoint) | 0 |
| objtype:checkpoint:castle | obj_checkpoint_wood (Wood Checkpoint) | 0 |
| object:study_portal | obj_portal_wood (Wood Portal) | 0 |
| objtype:portal:library | obj_portal_wood (Wood Portal) | 0 |
| object:study_chest | obj_chest_wood (Wood Chest) | 0 |
| objtype:chest:library | obj_chest_wood (Wood Chest) | 0 |
| object:study_sign | obj_sign_wood (Wood Sign) | 2 |
| objtype:sign:library | obj_sign_wood (Wood Sign) | 2 |
| object:study_rest | obj_checkpoint_wood (Wood Checkpoint) | 0 |
| objtype:checkpoint:library | obj_checkpoint_wood (Wood Checkpoint) | 0 |
| object:hall_sign | obj_sign_tech (Metal Sign) | 2 |
| objtype:sign:factory | obj_sign_tech (Metal Sign) | 2 |
| object:hall_chest | obj_chest_tech (Metal Chest) | 0 |
| objtype:chest:factory | obj_chest_tech (Metal Chest) | 0 |
| object:hall_rest | obj_checkpoint_tech (Metal Checkpoint) | 0 |
| objtype:checkpoint:factory | obj_checkpoint_tech (Metal Checkpoint) | 0 |
| backdrop:castle:far | bg_library_far (Library Far Layer) | 0 |
| backdrop:castle:mid | bg_library_mid (Library Mid Layer) | 0 |
| backdrop:castle:near | bg_library_near (Library Near Layer) | 0 |
| backdrop:factory:far | bg_factory_far (Factory Far Layer) | 0 |
| backdrop:factory:mid | bg_factory_mid (Factory Mid Layer) | 0 |
| backdrop:factory:near | bg_factory_near (Factory Near Layer) | 0 |
| backdrop:library:far | bg_library_far (Library Far Layer) | 0 |
| backdrop:library:mid | bg_library_mid (Library Mid Layer) | 0 |
| backdrop:library:near | bg_library_near (Library Near Layer) | 0 |
| landmark:big_inkwell | prop_library_giant_inkwell (Giant Inkwell) | 0 |
| landmark:creases_stall | prop_hotel_reception_desk (Hotel Reception Desk) | 11 |
| landmark:paper_door | prop_guest_room_door (Guest Room Door) | 1 |
| landmark:pleats_perch | prop_hotel_fireplace (Hotel Fireplace) | 11 |
| landmark:shredder_pit | prop_factory_blast_furnace (Blast Furnace) | 11 |
| landmark:snip_corridor | prop_poi_surplus_store (Surplus Store) | 11 |
| objtype:door:castle | obj_door_wood (Wood Door) | 0 |
| objtype:door:factory | obj_door_tech (Metal Door) | 0 |
| objtype:door:library | obj_door_wood (Wood Door) | 0 |
| prop:castle:container | prop_library_book_crate (Book Crate) | 2 |
| prop:castle:furniture | prop_dining_table (Dining Table) | 4 |
| prop:castle:hanging | prop_library_green_lamp (Green Lamp) | 1 |
| prop:castle:light | prop_hotel_fireplace (Hotel Fireplace) | 3 |
| prop:castle:rock | prop_library_big_tome (Big Tome) | 2 |
| prop:castle:sign | prop_library_section_sign (Section Sign) | 1 |
| prop:castle:small | prop_hat_stand (Hat Stand) | 4 |
| prop:castle:structure | prop_guest_room_door (Guest Room Door) | 8 |
| prop:castle:tall | prop_grandfather_clock (Grandfather Clock) | 3 |
| prop:castle:wall | prop_library_framed_map (Framed Map) | 1 |
| prop:castle:water | prop_library_fishbowl (Fishbowl) | 1 |
| prop:factory:container | prop_factory_coal_hopper (Coal Hopper) | 2 |
| prop:factory:furniture | prop_factory_control_desk (Control Desk) | 1 |
| prop:factory:hanging | prop_factory_crane_hook (Crane Hook) | 1 |
| prop:factory:light | prop_factory_furnace_window (Furnace Window) | 2 |
| prop:factory:rock | prop_factory_ingot_stack (Ingot Stack) | 2 |
| prop:factory:sign | prop_factory_danger_sign (Danger Sign) | 1 |
| prop:factory:small | prop_factory_nuts_and_bolts (Nuts And Bolts) | 4 |
| prop:factory:structure | prop_poi_derelict_factory (Derelict Factory) | 11 |
| prop:factory:tall | prop_factory_crane_tower (Crane Tower) | 4 |
| prop:factory:wall | prop_factory_gauge_panel (Gauge Panel) | 1 |
| prop:library:container | prop_library_book_crate (Book Crate) | 2 |
| prop:library:furniture | prop_library_lectern (Lectern) | 4 |
| prop:library:hanging | prop_library_green_lamp (Green Lamp) | 1 |
| prop:library:light | prop_library_banker_lamp (Banker Lamp) | 3 |
| prop:library:rock | prop_library_big_tome (Big Tome) | 2 |
| prop:library:sign | prop_library_section_sign (Section Sign) | 1 |
| prop:library:small | prop_library_loose_pages (Loose Pages) | 4 |
| prop:library:structure | prop_library_archive_door (Archive Door) | 8 |
| prop:library:tall | prop_library_tall_bookshelf (Tall Bookshelf) | 3 |
| prop:library:wall | prop_library_framed_map (Framed Map) | 1 |
| terrain:castle:floor | tex_library_floor (Library Floor) | 0 |
| terrain:castle:path | tex_library_path (Library Path) | 0 |
| terrain:castle:wall | tex_library_wall (Library Wall) | 0 |
| terrain:factory:floor | tex_factory_floor (Factory Floor) | 0 |
| terrain:factory:path | tex_factory_path (Factory Path) | 0 |
| terrain:factory:wall | tex_factory_wall (Factory Wall) | 3 |
| terrain:library:floor | tex_library_floor (Library Floor) | 0 |
| terrain:library:path | tex_library_path (Library Path) | 0 |
| terrain:library:wall | tex_library_wall (Library Wall) | 0 |

Bundle slots the need list does not name (1): titlecard

## Player-facing text

Every string the model wrote, roughly in the order a player meets them (the pipeline's text dump). The engine's own instructions are in the stage tables above.

```
Tagline: Fold your paper fox through three mansion floors and jam The Shredder.
Synopsis: You are Kit, a small origami fox who fires Paper Darts and refolds stronger after every cleared room. Roll past ink splashes, snip traps and beat the foes in Folded Foyer, Ink Study and Shred Hall. Then defeat The Shredder before it eats the mansion.
Goal: Defeat The Shredder in Shred Hall to jam it and save the paper mansion.

## Intro
- The Shredder is eating the mansion, page by page. Defeat The Shredder in Shred Hall.
- Start in Folded Foyer. Talk to Old Pleat at Pleat's Perch.
- Clear each room to pick a Fold that makes you stronger.

## Quests
* Defeat the Shredder in Shred Hall (main) (starts by itself): The Shredder is eating the paper mansion, and only Kit can stop it.
    1. Talk to Old Pleat at Pleat's Perch    [talk old_pleat]
    2. Clear the Folded Foyer rooms    [clear folded_foyer]
    3. Reach Crease's Stall in the Ink Study    [reach creases_stall]
    4. Reach the Big Inkwell in the Ink Study    [reach big_inkwell]
    5. Reach the Shredder Pit in Shred Hall    [reach shredder_pit]
    6. Defeat The Shredder in Shred Hall    [defeat the_shredder]

## Regions
* Banner: Folded Foyer: talk to Old Pleat, then beat the Crumple Pups and Ink Blots.
    sign: Clear each room to open the next. Pick a Fold after every fight. Roll to dodge ink.
* Banner: Ink Study: Crease sells Tape Patches and Ink Bombs. Destroy the Inkwells first.
    sign: Crease sells Tape Patches and the Ink Bomb. Pay with Paper Scraps. Pop each Inkwell first.
* Banner: Shred Hall: Scissor Snappers charge you before the Shredder Pit.
    sign: The Shredder is ahead in the Shredder Pit. Dodge its charge by rolling sideways.

## Conversations
### Crease (shopkeeper, Ink Study) sells: Tape Patch 8, Glue Pot 20, Ink Bomb 30
  entry [flag met_crease is] -> repeat
  entry [default] -> first
  first: Crease: Fox, I sell Tape Patches, Glue Pots and Ink Bombs. A Patch heals you. A Glue Pot fully heals you. An Ink Bomb blasts crowds. Pay in Paper Scraps.
  second: Crease: Clear Ink Study, then go on to Shred Hall. Stop the Shredder, fox. I do not want to be eaten.
  repeat: Crease: Buy something, fox. Patches heal, Glue Pots heal fully, Ink Bombs blast crowds. Then clear Ink Study and go to Shred Hall.
### Old Pleat (mentor, Folded Foyer)
  entry [quest stop_the_shredder done] -> after
  entry [flag met_pleat is] -> repeat
  entry [default] -> first
  first: Old Pleat: Welcome, little Kit. Clear the enemies in Folded Foyer. Each cleared room lets you pick a new Fold. Then you can face the Shredder in Shred Hall.
  tip: Old Pleat: The Shredder charges in a straight line, little Kit. Roll sideways when it rushes, then fire your Paper Darts.
  repeat: Old Pleat: Clear the enemies in Folded Foyer, little Kit. Then beat the Crumple Pup King to open the way to Ink Study.
  after: Old Pleat: The Shredder waits in Shred Hall, little Kit. Roll away from its charge. Thank you for saving the mansion.

## Items
- Paper Scraps (currency): Currency. Spend it at Crease's Stall in Ink Study on patches and Ink Bombs.
- Tape Patch (heal): Heals part of your health. Use it when you are low.
- Glue Pot (consumable): Full heal from your quick slot. Buy it at Crease's Stall in Ink Study.
- Ink Bomb (weapon): Lobbed ink blast that hits crowds. Buy it at Crease's Stall in Ink Study.
- Gold Foil (upgrade): Adds max health. Found in the chest in Folded Foyer.

## Upgrades
- Twin Fold: Shoot 1 extra dart each shot.
- Sharp Tip Fold: Darts pass through 1 more enemy.
- Quick Flick Fold: You shoot faster.
- Heavy Card Fold: Your attacks hit harder.
- Wide Wing Fold: Bigger blasts and shots.
- Sticky Glue Fold: Heal a little when you defeat an enemy.
- Light Paper Fold: You run faster.
- Swift Roll Fold: Your dash is ready sooner.
- Sharp Crease Fold: More chance for double damage.
- Gold Foil Fold: You get more max health.
- Lucky Scrap Fold: Enemies drop better items.

## Bosses
* The Shredder, Eater of Every Page
    intro: I am the Shredder, Eater of Every Page! Stay out of my path, little fox. I will shred you next!
    phase 1 (charge, fan, sweep_melee): I charge in a straight line. Roll sideways when I rev up!
    phase 2 (ring, leap): Confetti, eat them! My rings have gaps. Slip through the gaps!
    phase 3 (dash_combo, spiral, enrage, fan): No more careful chewing! I shred faster now!
    defeat: My gears jam and I stop. The mansion unfolds safe again. Well done, Kit.

## Toasts, banners and hints from rules and quests
- [rule boss_phase the_shredder] banner: The Shredder summons Confetti. Keep rolling.
- [rule boss_phase the_shredder] banner: The Shredder is enraged: it dashes faster.
- [rule enter_region shred_hall] toast: Reach the Shredder Pit and beat the Shredder.
- [rule enemy_defeated crumple_pup] toast: A Crumple Pup dropped Paper Scraps. Spend them at Crease's Stall.
- [stop_the_shredder stage 2] toast: The Paper Door is open. Go to the Ink Study.
- [stop_the_shredder stage 4] toast: Clear the last rooms of the Ink Study to open Shred Hall.
- [stop_the_shredder rewards] win: You jammed the Shredder. The mansion unfolds safe again.

## Endings
Win: You defeated The Shredder in Shred Hall. The paper mansion is safe and unfolded again.
Lose: The Shredder ate you in Shred Hall. Roll away from its charge and fire back between its attacks.

## What the comprehension tester saw
Title screen: "Fox Fold" - Fold your paper fox through three mansion floors and jam The Shredder.

Goal shown on the title screen: Defeat The Shredder in Shred Hall to jam it and save the paper mansion.

Opening lines:
- The Shredder is eating the mansion, page by page. Defeat The Shredder in Shred Hall.
- Start in Folded Foyer. Talk to Old Pleat at Pleat's Perch.
- Clear each room to pick a Fold that makes you stronger.

Quest log: "Defeat the Shredder in Shred Hall"
- step 1: Talk to Old Pleat at Pleat's Perch
- step 2: Clear the Folded Foyer rooms

Your first conversation (with Old Pleat):
Old Pleat: Welcome, little Kit. Clear the enemies in Folded Foyer. Each cleared room lets you pick a new Fold. Then you can face the Shredder in Shred Hall.
Old Pleat: The Shredder charges in a straight line, little Kit. Roll sideways when it rushes, then fire your Paper Darts.

```

