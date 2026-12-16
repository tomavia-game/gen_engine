# Inspect: Saltbound

|  |  |
|---|---|
| kind | top-view regional (top_town, top_dungeon) |
| view / render / camera | top / 2d / (default) |
| genre (sheet) | dungeon_crawler |
| open family / size | - |
| seed (play page) | 371268831 |
| difficulty / minutes | standard / 15 |
| mature / themes | false / - |
| game / job | qvjzuvrpgpvj3tvi / h6wphp3yy2ges5bh |
| cost | $1.02 |
| shipped balance | {"blot_crawler.damage":1.25,"quill_spitter.damage":1.25,"the_great_blot.damage":0.77} |
| tagline | Wade a sunken library, free its trapped archivists, and beat the ink spirit drowning it. |
| goal | Free Fenn, Lune and Corvin, then defeat the Great Blot in the Blot Cellar. |

Prompt: A top-down dungeon game in a great library that sank under the sea long ago. I play a young bookbinder who wades through half-flooded reading rooms and stacks, fights ink creatures that crawl out of ruined books, pushes shelves and blocks to open the way, frees the trapped archivists one by one, and at the bottom faces the spirit of spilled ink that keeps the library under water.

What the build changed:

- The boss "The Great Blot" was made easier to make the game playable: it has less health and its attacks are softer.

## At a glance

- Verify now, static: ok; 0 errors, 5 warnings, 0 code fixes it would apply.
- Verify now, full: ok; 0 errors, 6 warnings; 3/4 playtests won; balance found {"blot_crawler.damage":1.25,"quill_spitter.damage":1.25,"the_great_blot.damage":0.77} (shipped {"blot_crawler.damage":1.25,"quill_spitter.damage":1.25,"the_great_blot.damage":0.77}).
- Plain-text issues: 0.
- World check: ok.
- Assets: 149 slots, 3 generated, 0 missing, 0 flagged (none).

## Verify, static only

2008 ms. 

| severity | code | fixed | path | message | hint |
|---|---|---|---|---|---|
| warn | flag.never_set |  | rules[3].if[0] | Flag "chose_forgive" is checked here but nothing ever sets it. | Add { do: "set_flag", ref: "chose_forgive" } to the dialogue choice, rule or quest stage that should set it, or give a switch flag "chose_forgive". |
| warn | flag.unused |  | dialogues[4].nodes[1].choices[0].do[0] | Flag "chose_forgive_corvin" is set but nothing reads it, so it has no effect. | Use it in a dialogue start or choice condition, a gate or a rule, or remove the set_flag. |
| warn | flag.unused |  | dialogues[4].nodes[1].choices[1].do[0] | Flag "chose_blame_corvin" is set but nothing reads it, so it has no effect. | Use it in a dialogue start or choice condition, a gate or a rule, or remove the set_flag. |
| warn | flag.unused |  | rules[4].do[0] | Flag "chose_blame" is set but nothing reads it, so it has no effect. | Use it in a dialogue start or choice condition, a gate or a rule, or remove the set_flag. |
| warn | rule.never_fires |  | rules[3] | Rule forgive_corvin_heal never fires in any order of play: rule forgive_corvin_heal must fire (on boss_phase the_great_blot). | Check its trigger (boss_phase the_great_blot) and conditions. |
| info | verify.playtests_skipped |  |  | No playtest stage ran, so ok reflects static checks only. |  |

## Verify, full (re-run now)

17269 ms. Plays with the spec's own numbers and auto-balances again (VerifyOptions takes no balance). 

| seed | skill | outcome | seconds | deaths | quests done | stuck |
|---|---|---|---|---|---|---|
| 371268831 | mid | won | 408.4 | 6 | free_archivists |  |
| 371268831 | mid | won | 386.2 | 6 | free_archivists |  |
| 371268831 | mid | softlock | 100.8 | 0 |  | blot_cellar 23.8,47.1: free_archivists stage 6: Defeat The Great Blot at Blot Pool: defeat the_great_blot: no progress for 90s |
| 371268831 | mid | won | 648.3 | 10 | free_archivists |  |

| severity | code | fixed | path | message | hint |
|---|---|---|---|---|---|
| warn | flag.never_set |  | rules[3].if[0] | Flag "chose_forgive" is checked here but nothing ever sets it. | Add { do: "set_flag", ref: "chose_forgive" } to the dialogue choice, rule or quest stage that should set it, or give a switch flag "chose_forgive". |
| warn | flag.unused |  | dialogues[4].nodes[1].choices[0].do[0] | Flag "chose_forgive_corvin" is set but nothing reads it, so it has no effect. | Use it in a dialogue start or choice condition, a gate or a rule, or remove the set_flag. |
| warn | flag.unused |  | dialogues[4].nodes[1].choices[1].do[0] | Flag "chose_blame_corvin" is set but nothing reads it, so it has no effect. | Use it in a dialogue start or choice condition, a gate or a rule, or remove the set_flag. |
| warn | flag.unused |  | rules[4].do[0] | Flag "chose_blame" is set but nothing reads it, so it has no effect. | Use it in a dialogue start or choice condition, a gate or a rule, or remove the set_flag. |
| warn | rule.never_fires |  | rules[3] | Rule forgive_corvin_heal never fires in any order of play: rule forgive_corvin_heal must fire (on boss_phase the_great_blot). | Check its trigger (boss_phase the_great_blot) and conditions. |
| warn | playtest.opening_hard |  | regions[2] | In its first 180s the low-skill bot fell 1 time in sunken_shelves (seed 371268831): a first-time player meets a fight there they cannot yet take. | Lower sunken_shelves's difficulty or thin its enemy mix, keep its shooters within reach of the starting weapon, or move it later on the path. |
| info | playtest.region_trivial |  | regions[1] | salt_reading_rooms cost the mid-skill bot almost nothing (0% health in 77s). | Raise salt_reading_rooms's difficulty or add a gauntlet or ambush beat if it should threaten the player. |
| info | balance.applied |  |  | Auto-balance multipliers: blot_crawler.damage x1.25, quill_spitter.damage x1.25. |  |
| info | human.balanced |  | bosses[0] | For the average profile the_great_blot was outside its time window (won by 100% of seeds, usual try 2, 71.5s); now health x1, damage x0.77: won by 100%, usual try 1, 65.3s. |  |

## Plain-text issues

_(none)_

## World

buildWorld(spec, 371268831): 4 areas. Checker: ok.

| area | region | view | size | rooms | spawns |
|---|---|---|---|---|---|
| gull_landing | gull_landing | top | 56x43 | 0 | npc 2, object 4 |
| salt_reading_rooms | salt_reading_rooms | top | 91x57 | 11 | object 16, npc 1, enemy 6, pickup 1 |
| sunken_shelves | sunken_shelves | top | 91x57 | 12 | object 14, npc 1, pickup 1, enemy 7 |
| blot_cellar | blot_cellar | top | 109x71 | 12 | enemy 8, object 15, npc 1, boss 1 |

## Regions

| region | layout / biome | difficulty | connections (gate) | enemies (weight) | boss | landmarks | beats |
|---|---|---|---|---|---|---|---|
| Gull Landing (gull_landing) START | top_town / village | 1 | salt_reading_rooms |  |  | sables_lamp, odos_bindery, library_stair | intro > npc > landmark > shop > landmark > rest > landmark > exit |
| Salt Reading Rooms (salt_reading_rooms) | top_dungeon / library | 3 | gull_landing, sunken_shelves [flag fenn_freed] | blot_crawler 4, quill_spitter 2 |  | fenns_cell, fallen_shelf_hall | intro > npc > teach > combat_room > puzzle > treasure > key_door > landmark > combat_room > secret > rest > exit |
| Sunken Shelves (sunken_shelves) | top_dungeon / underwater | 5 | salt_reading_rooms, blot_cellar [ability swim] | blot_crawler 2, quill_spitter 2, drip_lurker 3, ink_pot 1 |  | lunes_alcove, kelp_stacks | intro > npc > maze > combat_room > treasure > treasure > key_door > landmark > teach > puzzle > treasure > teach > rest > landmark > exit |
| Blot Cellar (blot_cellar) | top_dungeon / crypt | 8 | sunken_shelves | spine_guard 3, smudge 2, quill_spitter 2, drip_lurker 1 | the_great_blot | corvins_desk, blot_pool | intro > combat_room > puzzle > treasure > key_door > landmark > npc > choice > miniboss > rest > landmark > boss |

## Quests

### Talk to Sable at Gull Landing (meet_sable)

side quest, starts by itself. Sable knows how to enter the drowned library.

| # | objective | stage text (model) | engine instruction | target | timer | fail |
|---|---|---|---|---|---|---|
| 1 | talk sable | Talk to Sable at Sable's Lamp | Talk to Sable at Sable's Lamp in Gull Landing. | Sable (gull_landing 29,36) |  |  |

### Free the Three Archivists (free_archivists)

main quest, starts by itself. Each freed archivist lights a lamp that drains the water.

| # | objective | stage text (model) | engine instruction | target | timer | fail |
|---|---|---|---|---|---|---|
| 1 | reach fenns_cell | Free Fenn in Fenn's Cell | Reach Fenn's Cell in the northwest of the Salt Reading Rooms. Take the north exit from Gull Landing. | the way to the Salt Reading Rooms (gull_landing 31,1) |  |  |
| 2 | talk fenn | Talk to Fenn in Fenn's Cell | Talk to Fenn in the Salt Reading Rooms. Take the north exit from Gull Landing. | the way to the Salt Reading Rooms (gull_landing 31,1) |  |  |
| 3 | reach lunes_alcove | Free Lune in Lune's Alcove | Reach Lune's Alcove in the northeast of the Sunken Shelves. Take the north exit from Gull Landing. | the way to the Sunken Shelves (gull_landing 31,1) |  |  |
| 4 | talk lune | Talk to Lune in Lune's Alcove | Talk to Lune in the Sunken Shelves. Take the north exit from Gull Landing. | the way to the Sunken Shelves (gull_landing 31,1) |  |  |
| 5 | talk corvin | Talk to Corvin at Corvin's Desk | Talk to Corvin in the Blot Cellar. Take the north exit from Gull Landing. | the way to the Blot Cellar (gull_landing 31,1) |  |  |
| 6 | defeat the_great_blot | Defeat The Great Blot at Blot Pool | Defeat the Great Blot in the Blot Cellar. Take the north exit from Gull Landing. | the way to the Blot Cellar (gull_landing 31,1) |  |  |

### Find 3 Gilt Leaf for Odo (lost_leaves)

side quest, starts by itself. Odo needs Gilt Leaf to restock his Bindery.

| # | objective | stage text (model) | engine instruction | target | timer | fail |
|---|---|---|---|---|---|---|
| 1 | deliver gilt_leaf -> odo x3 | Bring 3 Gilt Leaf to Odo at Odo's Bindery | Bring 3 Gilt Leaves to Odo in Gull Landing (0 of 3). | Odo (gull_landing 41,32) |  |  |

## Bosses

| boss | title | region | toughness | movement | phases: attacks |
|---|---|---|---|---|---|
| The Great Blot (the_great_blot) | Spirit of Spilled Ink | blot_cellar | 1 | stalk | 1 (to 67%): sweep_melee p1s1, aimed_burst p1s1; 2 (to 33%): ring p1s1, aimed_burst p1s1; 3 (to 0%): slam p1s1, bomb_lob p1s1, dash_combo p1s1, enrage p1s1 |

## Enemies

| enemy | archetype | toughness / speed / power | element | faction | regions |
|---|---|---|---|---|---|
| Blot Crawler (blot_crawler) | chaser | 1 / 3 / 2 | none |  | salt_reading_rooms, sunken_shelves |
| Quill Spitter (quill_spitter) | shooter | 2 / 2 / 2 | none |  | salt_reading_rooms, sunken_shelves, blot_cellar |
| Drip Lurker (drip_lurker) | ambusher | 3 / 4 / 3 | none |  | sunken_shelves, blot_cellar |
| Ink Pot (ink_pot) | spawner | 3 / 1 / 2 | none |  | sunken_shelves |
| Spine Guard (spine_guard) | shielded | 4 / 2 / 4 | none |  | blot_cellar |
| Smudge (smudge) | splitter | 1 / 2 / 1 | none |  | blot_cellar |

## People

| npc | role | region | dialogue | shop | gives missions |
|---|---|---|---|---|---|
| Sable (sable) | mentor and quest giver | Gull Landing | sable_talk |  |  |
| Odo (odo) | shopkeeper | Gull Landing | odo_talk | steel_needle_pickup 40, waxed_thread 30, tea_flask 10, armor_apron 35 |  |
| Fenn (fenn) | trapped archivist | Salt Reading Rooms | fenn_talk |  |  |
| Lune (lune) | trapped archivist | Sunken Shelves | lune_talk |  |  |
| Corvin (corvin) | mystery | Blot Cellar | corvin_talk |  |  |

## Assets

149 slots, 3 generated, 0 missing, 0 flagged (none). Library manifest: library/manifest.json of this checkout. "text" is the pipeline's relevance of the asset to the slot's look tags (below 2 counts as poor); "best" the library's best by text alone.

### Flagged slots

_(none)_

### Other entity slots

| slot | for | asset | source | hue | text |
|---|---|---|---|---|---|
| player | Nell Thimble | chr_sky_pilot (Sky Pilot) | library |  | 2.6 |
| enemy:blot_crawler | Blot Crawler | gen:enemy:blot_crawler (low crawling puddle of black ink, white dot eyes, dripping e) | generated |  |  |
| enemy:quill_spitter | Quill Spitter | enm_black_crow (Black Crow) | library |  | 4.9 |
| enemy:drip_lurker | Drip Lurker | enm_moray_eel (Moray Eel) | library |  | 20.6 |
| enemy:ink_pot | Ink Pot | enm_inkpot (Inkpot Creature) | library |  | 4.3 |
| enemy:spine_guard | Spine Guard | enm_fb_rogue_guard (Rogue Guard) | library |  | 3 |
| enemy:smudge | Smudge | enm_ink_blob (Ink Blob) | library |  | 9.7 |
| boss:the_great_blot | The Great Blot | bos_ink_warden (Ink Warden) | library |  | 4.3 |
| npc:sable | Sable | npc_hermit_woman (Hermit Woman) | library |  | 13.2 |
| npc:odo | Odo | chr_fb_general_trader (General Store Trader) | library |  | 6.2 |
| npc:fenn | Fenn | npc_scribe (Young Scribe) | library |  | 11.9 |
| npc:lune | Lune | npc_mermaid (Mermaid) | library |  | 8.4 |
| npc:corvin | Corvin | npc_wizard_elder (Old Wizard) | library |  | 2.9 |
| item:gilt_leaf | Gilt Leaf | itm_gold_coin (Gold Coin) | library |  | 10.6 |
| item:brass_key | Brass Key | itm_gear_key (Gear Key) | library |  | 10.8 |
| item:copper_key | Copper Key | itm_iron_key (Iron Key) | library | 10 | 6.7 |
| item:black_key | Black Key | itm_boss_key (Boss Key) | library |  | 6.3 |
| item:cork_vest | Cork Vest | itm_padded_vest (Padded Vest) | library |  | 7 |
| item:cover_board | Cover Board | itm_account_ledger (Account Ledger) | library |  | 13.5 |
| item:tea_flask | Tea Flask | itm_fire_flask (Fire Flask) | library |  | 9.4 |
| item:waxed_thread | Waxed Thread | itm_rolling_pin (Rolling Pin) | library |  | 2.2 |
| item:steel_needle_pickup | Steel Needle | itm_short_sword (Short Sword) | library |  | 3 |
| item:armor_apron | Armour Apron | itm_leather_armour (Leather Armour) | library |  | 9.4 |
| item:loose_page | Loose Page | itm_journal_page (Journal Page) | library |  | 20.2 |
| item:heart_ribbon | Heart Ribbon | itm_red_heart (Red Heart) | library |  | 8.8 |
| weapon:binding_needle | Binding Needle | gen:weapon:binding_needle (Binding Needle long thin silver sewing needle with a teal th) | generated |  |  |
| weapon:bone_folder | Bone Folder | gen:weapon:bone_folder (Bone Folder flat ivory bookbinder's folding tool, smooth cre) | generated |  |  |
| weapon:steel_needle | Steel Needle | wpn_steel_shortsword (Steel Shortsword) | library |  | 3.5 |

### World slots (121 unflagged)

| slot | asset | alts |
|---|---|---|
| portrait:player | chr_sky_pilot (Sky Pilot) | 0 |
| proj:quill_spitter | prj_ink_blob (Ink Blob) | 3 |
| proj:the_great_blot | prj_ink_blob (Ink Blob) | 3 |
| portrait:sable | npc_hermit_woman (Hermit Woman) | 0 |
| portrait:odo | chr_fb_general_trader (General Store Trader) | 0 |
| portrait:fenn | npc_scribe (Young Scribe) | 0 |
| portrait:lune | npc_mermaid (Mermaid) | 0 |
| portrait:corvin | npc_wizard_elder (Old Wizard) | 0 |
| object:sable_lamp_post | obj_campfire_wood (Wood Campfire) | 0 |
| objtype:campfire:village | obj_campfire_wood (Wood Campfire) | 0 |
| object:landing_sign | prop_village_village_signpost (Village Signpost) | 2 |
| objtype:sign:village | obj_sign_wood (Wood Sign) | 2 |
| object:stair_portal | obj_portal_wood (Wood Portal) | 0 |
| objtype:portal:village | obj_portal_wood (Wood Portal) | 0 |
| object:fenn_door | obj_door_wood (Wood Door) | 0 |
| objtype:door:library | obj_door_wood (Wood Door) | 0 |
| object:brass_key_chest | obj_chest_wood (Wood Chest) | 0 |
| objtype:chest:library | obj_chest_wood (Wood Chest) | 0 |
| object:shelf_plate | obj_pressure_plate_wood (Wood Pressure Plate) | 0 |
| objtype:pressure_plate:library | obj_pressure_plate_wood (Wood Pressure Plate) | 0 |
| object:heavy_shelf | prop_autumn_woods_mushroom_stump (Mushroom Stump) | 0 |
| objtype:push_block:library | obj_push_block_wood (Wood Push Block) | 1 |
| object:fenn_lamp | obj_torch_wood (Wood Torch) | 0 |
| objtype:torch:library | obj_torch_wood (Wood Torch) | 0 |
| object:lune_door | obj_door_tech (Metal Door) | 0 |
| objtype:door:underwater | obj_door_tech (Metal Door) | 0 |
| object:copper_key_chest | obj_chest_tech (Metal Chest) | 0 |
| objtype:chest:underwater | obj_chest_tech (Metal Chest) | 0 |
| object:lune_lamp | obj_torch_tech (Metal Torch) | 0 |
| objtype:torch:underwater | obj_torch_tech (Metal Torch) | 0 |
| object:cover_board_chest | obj_chest_tech (Metal Chest) | 0 |
| object:blot_door | obj_door_crypt (Bone Door) | 0 |
| objtype:door:crypt | obj_door_crypt (Bone Door) | 0 |
| object:black_key_chest | obj_chest_crypt (Bone Chest) | 0 |
| objtype:chest:crypt | obj_chest_crypt (Bone Chest) | 0 |
| object:blot_pylon | prop_standing_bell (Standing Bell) | 0 |
| objtype:pylon:crypt | obj_pylon_crypt (Bone Pylon) | 0 |
| backdrop:crypt:far | bg_crypt_far (Crypt Far Layer) | 0 |
| backdrop:crypt:mid | bg_crypt_mid (Crypt Mid Layer) | 0 |
| backdrop:crypt:near | bg_crypt_near (Crypt Near Layer) | 0 |
| backdrop:library:far | bg_library_far (Library Far Layer) | 0 |
| backdrop:library:mid | bg_library_mid (Library Mid Layer) | 0 |
| backdrop:library:near | bg_library_near (Library Near Layer) | 0 |
| backdrop:underwater:far | bg_underwater_far (Underwater Far Layer) | 0 |
| backdrop:underwater:mid | bg_underwater_mid (Underwater Mid Layer) | 0 |
| backdrop:underwater:near | bg_underwater_near (Underwater Near Layer) | 0 |
| backdrop:village:far | bg_village_far (Village Far Layer) | 0 |
| backdrop:village:mid | bg_village_mid (Village Mid Layer) | 0 |
| backdrop:village:near | bg_village_near (Village Near Layer) | 0 |
| landmark:blot_pool | prop_crypt_murky_pool (Murky Pool) | 0 |
| landmark:corvins_desk | prop_crypt_tomb_shrine (Tomb Shrine) | 11 |
| landmark:fallen_shelf_hall | prop_hotel_reception_desk (Hotel Reception Desk) | 11 |
| landmark:fenns_cell | prop_hotel_reception_desk (Hotel Reception Desk) | 11 |
| landmark:kelp_stacks | prop_underwater_giant_kelp (Giant Kelp) | 11 |
| landmark:library_stair | prop_poi_cellar_stair (Cellar Stair) | 11 |
| landmark:lunes_alcove | prop_underwater_mer_shrine (Mer Shrine) | 11 |
| landmark:odos_bindery | prop_village_market_stall (Market Stall) | 11 |
| landmark:sables_lamp | prop_village_lamp_tree (Lamp Tree) | 3 |
| objtype:checkpoint:crypt | obj_checkpoint_crypt (Bone Checkpoint) | 0 |
| objtype:checkpoint:library | obj_checkpoint_wood (Wood Checkpoint) | 0 |
| objtype:checkpoint:underwater | obj_checkpoint_tech (Metal Checkpoint) | 0 |
| objtype:checkpoint:village | obj_checkpoint_wood (Wood Checkpoint) | 0 |
| objtype:door:village | obj_door_wood (Wood Door) | 0 |
| objtype:sign:crypt | obj_sign_crypt (Bone Sign) | 2 |
| objtype:sign:library | obj_sign_wood (Wood Sign) | 2 |
| objtype:sign:underwater | obj_sign_tech (Metal Sign) | 2 |
| objtype:switch:crypt | obj_switch_crypt (Bone Switch) | 0 |
| objtype:switch:underwater | obj_switch_tech (Metal Switch) | 0 |
| prop:crypt:bush | prop_crypt_bone_cluster (Bone Cluster) | 2 |
| prop:crypt:container | prop_crypt_bone_box (Bone Box) | 2 |
| prop:crypt:furniture | prop_crypt_offering_table (Offering Table) | 1 |
| prop:crypt:hanging | prop_crypt_hanging_censer (Hanging Censer) | 1 |
| prop:crypt:light | prop_crypt_ghost_lamp (Ghost Lamp) | 2 |
| prop:crypt:rock | prop_crypt_coffin (Coffin) | 2 |
| prop:crypt:sign | prop_crypt_gravestone (Gravestone) | 1 |
| prop:crypt:small | prop_crypt_candle_stubs (Candle Stubs) | 2 |
| prop:crypt:structure | prop_crypt_crypt_gate (Crypt Gate) | 7 |
| prop:crypt:tall | prop_crypt_angel_statue (Angel Statue) | 2 |
| prop:crypt:wall | prop_crypt_crypt_plaque (Crypt Plaque) | 1 |
| prop:crypt:water | prop_crypt_drip_stones (Drip Stones) | 1 |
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
| prop:library:water | prop_library_fishbowl (Fishbowl) | 1 |
| prop:underwater:bush | prop_underwater_brain_coral (Brain Coral) | 2 |
| prop:underwater:container | prop_underwater_amphora (Amphora) | 2 |
| prop:underwater:furniture | prop_underwater_coral_chair (Coral Chair) | 1 |
| prop:underwater:light | prop_underwater_anglerfish_lamp (Anglerfish Lamp) | 2 |
| prop:underwater:rock | prop_underwater_barnacle_rock (Barnacle Rock) | 2 |
| prop:underwater:sign | prop_underwater_buoy_marker (Buoy Marker) | 1 |
| prop:underwater:small | prop_underwater_sea_urchin (Sea Urchin) | 2 |
| prop:underwater:structure | prop_underwater_mer_shrine (Mer Shrine) | 3 |
| prop:underwater:tall | prop_underwater_coral_tower (Coral Tower) | 2 |
| prop:village:bush | prop_village_cottage_hedge (Cottage Hedge) | 2 |
| prop:village:container | prop_village_apple_barrel (Apple Barrel) | 2 |
| prop:village:furniture | prop_village_market_bench (Market Bench) | 1 |
| prop:village:light | prop_village_candle_window_lamp (Candle Window Lamp) | 2 |
| prop:village:sign | prop_village_village_signpost (Village Signpost) | 1 |
| prop:village:small | prop_village_bucket (Bucket) | 2 |
| prop:village:structure | prop_village_village_tavern (Village Tavern) | 11 |
| prop:village:tall | prop_village_village_oak (Village Oak) | 2 |
| prop:village:water | prop_village_village_well (Village Well) | 1 |
| terrain:crypt:floor | tex_crypt_floor (Crypt Floor) | 0 |
| terrain:crypt:path | tex_crypt_path (Crypt Path) | 0 |
| terrain:crypt:wall | tex_crypt_wall (Crypt Wall) | 0 |
| terrain:library:floor | tex_library_floor (Library Floor) | 0 |
| terrain:library:path | tex_library_path (Library Path) | 0 |
| terrain:library:wall | tex_library_wall (Library Wall) | 0 |
| terrain:underwater:floor | tex_underwater_floor (Underwater Floor) | 0 |
| terrain:underwater:path | tex_underwater_path (Underwater Path) | 0 |
| terrain:underwater:wall | tex_underwater_wall (Underwater Wall) | 0 |
| terrain:village:floor | tex_village_floor (Village Floor) | 0 |
| terrain:village:path | tex_village_path (Village Path) | 0 |
| terrain:village:wall | tex_village_wall (Village Wall) | 3 |

Bundle slots the need list does not name (1): titlecard

## Player-facing text

Every string the model wrote, roughly in the order a player meets them (the pipeline's text dump). The engine's own instructions are in the stage tables above.

```
Tagline: Wade a sunken library, free its trapped archivists, and beat the ink spirit drowning it.
Synopsis: You are Nell Thimble, a young bookbinder from Gull Landing. Dive into the flooded Salt Reading Rooms and Sunken Shelves, free Fenn, Lune and Corvin, then descend to the Blot Cellar. Stab ink creatures, push shelves onto plates to open doors, and defeat The Great Blot.
Goal: Free Fenn, Lune and Corvin, then defeat the Great Blot in the Blot Cellar.

## Intro
- The Great Blot is flooding the library. Free 3 archivists, then defeat it in the Blot Cellar.
- Start in Gull Landing: talk to Sable at Sable's Lamp. Then reach Fenn's Cell in the Salt Reading Rooms.
- Each archivist you free lights a lamp and drains the water.

## Quests
* Talk to Sable at Gull Landing (starts by itself): Sable knows how to enter the drowned library.
    1. Talk to Sable at Sable's Lamp    [talk sable]
* Free the Three Archivists (main) (starts by itself): Each freed archivist lights a lamp that drains the water.
    1. Free Fenn in Fenn's Cell    [reach fenns_cell]
    2. Talk to Fenn in Fenn's Cell    [talk fenn]
    3. Free Lune in Lune's Alcove    [reach lunes_alcove]
    4. Talk to Lune in Lune's Alcove    [talk lune]
    5. Talk to Corvin at Corvin's Desk    [talk corvin]
    6. Defeat The Great Blot at Blot Pool    [defeat the_great_blot]
* Find 3 Gilt Leaf for Odo (starts by itself): Odo needs Gilt Leaf to restock his Bindery.
    1. Bring 3 Gilt Leaf to Odo at Odo's Bindery    [deliver gilt_leaf -> odo x3]

## Regions
* Banner: Gull Landing: talk to Sable at Sable's Lamp. Odo sells gear.
    sign: Stairs down: Salt Reading Rooms. Odo's Bindery sells gear for Gilt Leaf.
* Banner: Salt Reading Rooms
* Banner: Sunken Shelves: Drip Lurkers hide in the water. Free Lune for the Cork Vest.
* Banner: Blot Cellar: Spine Guards and Smudges block the way to The Great Blot.

## Conversations
### Sable (mentor and quest giver, Gull Landing)
  entry [quest free_archivists done] -> after
  entry [flag met_sable is] -> repeat
  entry [default] -> first
  first: Sable: Nell, free Fenn, Lune and Corvin, then defeat the Great Blot. First, reach Fenn's Cell in the Salt Reading Rooms. Back up and stab Blot Crawlers.
  second: Sable: Take the Library Stair to the Salt Reading Rooms and reach Fenn's Cell. Each freed archivist lights a lamp that drains the water.
  repeat: Sable: Reach Fenn's Cell in the Salt Reading Rooms first. Stab Blot Crawlers as they close in. Odo sells gear for Gilt Leaf.
  after: Sable: The library is free of ink, Nell. Thank you, little binder. The water is gone and the sun is back.
### Odo (shopkeeper, Gull Landing) sells: Steel Needle 40, Waxed Thread 30, Tea Flask 10, Armour Apron 35
  entry [flag met_odo is] -> repeat
  entry [default] -> first
  first: Odo: Welcome to Odo's Bindery! The Steel Needle is a stronger weapon. Waxed Thread makes you attack faster. Tea Flask heals you. Armour Apron makes you tougher. Pay in Gilt Leaf.
  repeat: Odo: Still need gear, Nell? Steel Needle is a new weapon. Waxed Thread speeds your attacks. Tea Flask heals. Armour Apron toughens you. Then go to the Salt Reading Rooms.
### Fenn (trapped archivist, Salt Reading Rooms)
  entry [flag fenn_freed is] -> repeat
  entry [default] -> first
  first: Fenn: Nell, you need the Brass Key from the chest in this hall to open my cell. Careful, Quill Spitters shoot from behind shelves. Step out of their line.
  repeat: Fenn: Thank you, rescuer! Next, reach Lune's Alcove in the Sunken Shelves. My lamp is lit and opens the way. Quill Spitters hide behind shelves, so dodge sideways.
### Lune (trapped archivist, Sunken Shelves)
  entry [flag lune_freed is] -> repeat
  entry [default] -> first
  first: Lune: Bookbinder, the Copper Key from the chest here opens my door. Drip Lurkers hide in dark water, so use your light to spot them. Hurry, I hate waiting.
  repeat: Lune: Free at last. Take this Cork Vest so you can swim. Then talk to Corvin at Corvin's Desk in the Blot Cellar. Try not to sink, bookbinder.
      {give_item cork_vest}
### Corvin (mystery, Blot Cellar)
  entry [flag corvin_decided is] -> after
  entry [default] -> first
  first: Corvin: Young binder, defeat the Great Blot in the Blot Cellar. I spilled the ink that woke it. I am sorry.
  ask: Corvin: What will you do about my mistake?
      > "Forgive Corvin" {set_flag chose_forgive_corvin, set_flag corvin_decided}
      > "Blame Corvin and take his Gilt Leaf" {set_flag chose_blame_corvin, set_flag corvin_decided, give_item gilt_leaf}
  forgive: Corvin: Thank you. In the fight with the Great Blot, I will heal you once.
  blame: Corvin: That is fair. Take my Gilt Leaf. Now defeat the Great Blot at Blot Pool.
  after: Corvin: Defeat the Great Blot in the Blot Cellar. Its pool is past this desk. Block its shots, then stab.

## Items
- Gilt Leaf (currency): Spend it at Odo's Bindery in Gull Landing to buy gear. Archivists and breakables drop it.
- Brass Key (key): Opens Fenn's Cell door in the Salt Reading Rooms.
- Copper Key (key): Opens Lune's Alcove door in the Sunken Shelves.
- Black Key (key): Opens the Blot Pool door in the Blot Cellar.
- Cork Vest (ability): Lets you swim across deep water in the Sunken Shelves and beyond.
- Cover Board (ability): Lets you block and reflect ink shots. Found in the Sunken Shelves.
- Tea Flask (heal): Restores your health right away. Buy it from Odo.
- Waxed Thread (upgrade): Shop upgrade from Odo. Makes your attacks faster.
- Steel Needle (weapon): A stronger thrusting weapon. Buy it from Odo.
- Armour Apron (upgrade): Armour from Odo. Soaks up hits so you take less damage.
- Loose Page (collectible): A collectible page. Find them in the library for a small reward.
- Heart Ribbon (upgrade): Shop upgrade from Odo. Gives you more health.

## Upgrades
- Waxed Thread: You attack faster.
- Armour Apron: You take less damage.
- Sturdy Binding: Your maximum health goes up.
- Sharp Point: Your needle hits harder.
- Lucky Page: Enemies drop more Gilt Leaf and items.

## Bosses
* The Great Blot, Spirit of Spilled Ink
    intro: I am the Great Blot. The library is mine. When my arm sweeps wide, step back out of its reach!
    phase 1 (sweep_melee, aimed_burst): Dodge sideways when I fire my blots. Stab me after the volley ends!
    phase 2 (ring, aimed_burst): Smash my ink bottles to break my shield. Then I am open again!
    phase 3 (slam, bomb_lob, dash_combo, enrage): I rise and slam down. Dash away when my shadow grows!
    defeat: The ink drains away. The water falls and the library rises into daylight.

## Toasts, banners and hints from rules and quests
- [rule flag_set fenn_freed] toast: Fenn's Reading Lamp is lit. The water drains. Go to Sunken Shelves.
- [rule flag_set lune_freed] toast: Lune's Reading Lamp is lit. The Cover Board Chest is now visible.
- [rule boss_phase the_great_blot] banner: The Great Blot is shielded. Smash the ink pylon.
- [rule boss_phase the_great_blot] toast: Corvin heals you. Finish the Great Blot.
- [rule dialogue_ended corvin_talk] toast: You take Corvin's Gilt Leaf. Go to Blot Pool.
- [meet_sable rewards] give_item: Sable gave you a Tea Flask.
- [free_archivists stage 1] toast: Fenn is free. The way to Sunken Shelves is open.
- [lost_leaves rewards] give_item: Odo gave you Waxed Thread.

## Endings
Win: You defeated The Great Blot and drained the Blot Cellar. The Salt Reading Rooms, Sunken Shelves and Gull Landing are dry again.
Lose: The Great Blot overwhelmed you in the Blot Cellar. Block its sweep with the Cover Board and stab its back when it stops, then try again.

## What the comprehension tester saw
Title screen: "Saltbound" - Wade a sunken library, free its trapped archivists, and beat the ink spirit drowning it.

Goal shown on the title screen: Free Fenn, Lune and Corvin, then defeat the Great Blot in the Blot Cellar.

Opening lines:
- The Great Blot is flooding the library. Free 3 archivists, then defeat it in the Blot Cellar.
- Start in Gull Landing: talk to Sable at Sable's Lamp. Then reach Fenn's Cell in the Salt Reading Rooms.
- Each archivist you free lights a lamp and drains the water.

Quest log: "Free the Three Archivists"
- step 1: Free Fenn in Fenn's Cell
- step 2: Talk to Fenn in Fenn's Cell

Your first conversation (with Sable):
Sable: Nell, free Fenn, Lune and Corvin, then defeat the Great Blot. First, reach Fenn's Cell in the Salt Reading Rooms. Back up and stab Blot Crawlers.
Sable: Take the Library Stair to the Salt Reading Rooms and reach Fenn's Cell. Each freed archivist lights a lamp that drains the water.

```

