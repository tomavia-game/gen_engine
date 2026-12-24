# Inspect: The Lantern Girl

|  |  |
|---|---|
| kind | top-view regional (top_overworld, top_dungeon) |
| view / render / camera | top / 2d / (default) |
| genre (sheet) | stealth_puzzle |
| open family / size | - |
| seed (play page) | 1025527966 |
| difficulty / minutes | standard / 14 |
| mature / themes | false / - |
| game / job | g27hhkah6dq2dmqn / 99drg7h9wcthrfcw |
| cost | $1.22 |
| shipped balance | {"night_guard.damage":0.35} |
| tagline | Sneak through a night museum, open the vault, and bring your grandmother's painting home. |
| goal | Find The Lantern Girl in the Lower Vault, then talk to Curator Ines in the Glass Roof and choose. |

Prompt: A stealth heist at night in a grand museum. I am a retired thief stealing back a painting that was taken from my family. Sneak past guards with torches, cameras and laser beams, find key cards, open the vault, and get out through the roof. I never fight anyone. At the end I choose to keep the painting or give it to the public.

What the build changed:

- You asked for "Security Cameras sweep beams on a rhythm you must time"; the game has no enemy of that kind.
- The way to "Glass Roof" no longer needs the The Lantern Girl: it was opened to make the game playable.
- "Grand Galleries" was made simpler to make the game playable: it lost its maze.
- "Lower Vault" was made simpler to make the game playable: it lost its maze.
- "Steal back The Lantern Girl" lost a step to make the game playable: "Choose the fate of The Lantern Girl".
- You asked for no fighting: the Floor Polisher and three other creatures that could hurt you were taken out.
- Guards can still hurt you if they catch you: sneaking past them is the game.
- "Night Guard" hits softer than written (much less damage each hit): the playtest found it too hard for the difficulty you chose.

## At a glance

- Verify now, static: NOT ok; 1 errors, 11 warnings, 0 code fixes it would apply.
- Verify now, full: NOT ok; 2 errors, 14 warnings; 3/3 playtests won; balance found {"night_guard.damage":0.35} (shipped {"night_guard.damage":0.35}).
- Plain-text issues: 0.
- World check: ok.
- Assets: 147 slots, 5 generated, 0 missing, 2 flagged (poor match 2).

## Verify, static only

282 ms. 

| severity | code | fixed | path | message | hint |
|---|---|---|---|---|---|
| error | checklist.fail |  | brief.checklist[2] | Brief requirement "Security Cameras sweep beams on a rhythm you must time." is not met: 0 turret enemys (need 1). | Change the game so that uses_archetype turret holds, or revise the requirement. |
| warn | enemy.unused |  | enemies[1] | Enemy security_camera never appears: no region mix, minion slot or spawn names it. | Add it to a region's enemies or delete it. |
| warn | enemy.unused |  | enemies[2] | Enemy floor_polisher never appears: no region mix, minion slot or spawn names it. | Add it to a region's enemies or delete it. |
| warn | enemy.unused |  | enemies[3] | Enemy motion_sensor never appears: no region mix, minion slot or spawn names it. | Add it to a region's enemies or delete it. |
| warn | enemy.unused |  | enemies[4] | Enemy roof_spotlight never appears: no region mix, minion slot or spawn names it. | Add it to a region's enemies or delete it. |
| warn | flag.unused |  | quests[0].stages[6].then[0] | Flag "main_heist_s7_done" is set but nothing reads it, so it has no effect. | Use it in a dialogue start or choice condition, a gate or a rule, or remove the set_flag. |
| warn | flag.unused |  | dialogues[2].nodes[1].choices[0].do[0] | Flag "chose_keep_painting" is set but nothing reads it, so it has no effect. | Use it in a dialogue start or choice condition, a gate or a rule, or remove the set_flag. |
| warn | flag.unused |  | objects[12].flag | Flag "torch_lit_1" is set but nothing reads it, so it has no effect. | Use it in a dialogue start or choice condition, a gate or a rule, or remove the set_flag. |
| warn | flag.unused |  | objects[13].flag | Flag "torch_lit_2" is set but nothing reads it, so it has no effect. | Use it in a dialogue start or choice condition, a gate or a rule, or remove the set_flag. |
| warn | flag.unused |  | objects[14].flag | Flag "torch_lit_3" is set but nothing reads it, so it has no effect. | Use it in a dialogue start or choice condition, a gate or a rule, or remove the set_flag. |
| warn | progress.teach_order |  | regions[2].beats[1] | The teach beat for light in lower_vault can be reached before the player has light. | Put the light source (treasure beat or grant) before this teach beat in lower_vault. |
| warn | text.promise_unkept |  | meta.synopsis | "Use Sprint and Dash to slip past Night Guards and Security Cameras, collect Key Cards to open each gallery, and light th" names Security Camera, but no Security Camera appears anywhere in the game. | Drop the sentence, or make the game do what it says. |
| info | verify.playtests_skipped |  |  | No playtest stage ran, so ok reflects static checks only. |  |

## Verify, full (re-run now)

5673 ms. Plays with the spec's own numbers and auto-balances again (VerifyOptions takes no balance). 

| seed | skill | outcome | seconds | deaths | quests done | stuck |
|---|---|---|---|---|---|---|
| 1025527966 | mid | won | 241 | 7 | main_heist |  |
| 1025527966 | mid | won | 198.8 | 5 | main_heist |  |
| 1025527966 | mid | won | 312.4 | 1 | main_heist |  |

| severity | code | fixed | path | message | hint |
|---|---|---|---|---|---|
| error | checklist.fail |  | brief.checklist[2] | Brief requirement "Security Cameras sweep beams on a rhythm you must time." is not met: 0 turret enemys (need 1). | Change the game so that uses_archetype turret holds, or revise the requirement. |
| error | inject.quest_stage |  | quests[0].stages[2] | From the situation where it begins, stage 3 of main_heist ("Find the Red Key Card in the Grand Galleries") did not complete: time; the player ended at region grand_galleries (hazards beat) at x 12.4, y 48.5. | Make the stage's target reachable from where the previous stage leaves the player. |
| warn | enemy.unused |  | enemies[1] | Enemy security_camera never appears: no region mix, minion slot or spawn names it. | Add it to a region's enemies or delete it. |
| warn | enemy.unused |  | enemies[2] | Enemy floor_polisher never appears: no region mix, minion slot or spawn names it. | Add it to a region's enemies or delete it. |
| warn | enemy.unused |  | enemies[3] | Enemy motion_sensor never appears: no region mix, minion slot or spawn names it. | Add it to a region's enemies or delete it. |
| warn | enemy.unused |  | enemies[4] | Enemy roof_spotlight never appears: no region mix, minion slot or spawn names it. | Add it to a region's enemies or delete it. |
| warn | flag.unused |  | quests[0].stages[6].then[0] | Flag "main_heist_s7_done" is set but nothing reads it, so it has no effect. | Use it in a dialogue start or choice condition, a gate or a rule, or remove the set_flag. |
| warn | flag.unused |  | dialogues[2].nodes[1].choices[0].do[0] | Flag "chose_keep_painting" is set but nothing reads it, so it has no effect. | Use it in a dialogue start or choice condition, a gate or a rule, or remove the set_flag. |
| warn | flag.unused |  | objects[12].flag | Flag "torch_lit_1" is set but nothing reads it, so it has no effect. | Use it in a dialogue start or choice condition, a gate or a rule, or remove the set_flag. |
| warn | flag.unused |  | objects[13].flag | Flag "torch_lit_2" is set but nothing reads it, so it has no effect. | Use it in a dialogue start or choice condition, a gate or a rule, or remove the set_flag. |
| warn | flag.unused |  | objects[14].flag | Flag "torch_lit_3" is set but nothing reads it, so it has no effect. | Use it in a dialogue start or choice condition, a gate or a rule, or remove the set_flag. |
| warn | progress.teach_order |  | regions[2].beats[1] | The teach beat for light in lower_vault can be reached before the player has light. | Put the light source (treasure beat or grant) before this teach beat in lower_vault. |
| warn | text.promise_unkept |  | meta.synopsis | "Use Sprint and Dash to slip past Night Guards and Security Cameras, collect Key Cards to open each gallery, and light th" names Security Camera, but no Security Camera appears anywhere in the game. | Drop the sentence, or make the game do what it says. |
| warn | playtest.region_hard |  | regions[1] | grand_galleries cost the mid-skill bot 6 deaths and 700% of its health in 158s. | Lower grand_galleries's difficulty or thin its enemy mix; auto-balance scales the enemy damage there. |
| warn | playtest.region_hard |  | regions[2] | lower_vault cost the mid-skill bot 1 deaths and 60% of its health in 56s. | Lower lower_vault's difficulty or thin its enemy mix; auto-balance scales the enemy damage there. |
| warn | playtest.opening_hard |  | regions[1] | In its first 157s the low-skill bot fell 2 times in grand_galleries (seed 1025527966): a first-time player meets a fight there they cannot yet take. | Lower grand_galleries's difficulty or thin its enemy mix, keep its shooters within reach of the starting weapon, or move it later on the path. |
| info | balance.applied |  |  | Auto-balance multipliers: night_guard.damage x0.35. |  |

## Plain-text issues

_(none)_

## World

buildWorld(spec, 1025527966): 4 areas. Checker: ok.

| area | region | view | size | rooms | spawns |
|---|---|---|---|---|---|
| sculpture_garden | sculpture_garden | top | 84x64 | 0 | object 8, npc 1, enemy 3, pickup 1 |
| grand_galleries | grand_galleries | top | 91x57 | 9 | object 13, npc 1, enemy 1 |
| lower_vault | lower_vault | top | 91x57 | 10 | object 18 |
| glass_roof | glass_roof | top | 84x64 | 0 | object 7, enemy 4, npc 1 |

## Regions

| region | layout / biome | difficulty | connections (gate) | enemies (weight) | boss | landmarks | beats |
|---|---|---|---|---|---|---|---|
| Sculpture Garden (sculpture_garden) START | top_overworld / meadow | 2 | grand_galleries [key blue_key_card] | night_guard 3 |  | ivy_wall, fountain_of_swans, service_door | intro > npc > teach > puzzle > maze > landmark > treasure > secret > rest > key_door > exit |
| Grand Galleries (grand_galleries) | top_dungeon / castle | 4 | sculpture_garden, lower_vault [key red_key_card] | night_guard 1 |  | portrait_hall, holliss_desk, lantern_case | intro > landmark > puzzle > hazards > npc > treasure > rest > landmark > key_door > exit |
| Lower Vault (lower_vault) | top_dungeon / dungeon | 6 | grand_galleries, glass_roof |  |  | vault_door, easel_room | intro > teach > hazards > puzzle > rest > puzzle > treasure > treasure > key_door > landmark > exit |
| Glass Roof (glass_roof) | top_overworld / city | 7 | lower_vault | night_guard 1.5 |  | skylight_hatch, clock_tower_ledge, rope_line | intro > hazards > puzzle > landmark > hazards > rest > landmark > npc > choice > exit |

## Quests

### Steal back The Lantern Girl (main_heist)

main quest, starts by itself. Your grandmother's painting hangs in the museum and you want it home.

| # | objective | stage text (model) | engine instruction | target | timer | fail |
|---|---|---|---|---|---|---|
| 1 | collect blue_key_card | Find the Blue Key Card at the Fountain of Swans | Open the Swan Chest in the Sculpture Garden to get the Blue Key Card. | the Swan Chest (sculpture_garden 56,42) |  |  |
| 2 | talk pip | Talk to Pip at the Ivy Wall | Talk to Pip at the Ivy Wall in the Sculpture Garden. | Pip (sculpture_garden 26,55) |  |  |
| 3 | collect red_key_card | Find the Red Key Card in the Grand Galleries | Open the chest in the Grand Galleries to get the Red Key Card. Take the northeast exit from the Sculpture Garden. | the way to the Grand Galleries (sculpture_garden 66,9) |  |  |
| 4 | talk hollis | Talk to Hollis at Hollis's Desk | Talk to Hollis at Hollis's Desk in the Grand Galleries. Take the northeast exit from the Sculpture Garden. | the way to the Grand Galleries (sculpture_garden 66,9) |  |  |
| 5 | reach vault_door | Reach the Vault Door in the Lower Vault | Reach the Vault Door in the northwest of the Lower Vault. Take the northeast exit from the Sculpture Garden. | the way to the Lower Vault (sculpture_garden 66,9) |  |  |
| 6 | collect the_lantern_girl | Take The Lantern Girl from the Easel Room | Pick up the Lantern Girl in the Lower Vault. Take the northeast exit from the Sculpture Garden. | the way to the Lower Vault (sculpture_garden 66,9) |  |  |
| 7 | reach rope_line | Reach the Rope Line on the Glass Roof | Reach the Rope Line in the northwest of the Glass Roof. Take the northeast exit from the Sculpture Garden. | the way to the Glass Roof (sculpture_garden 66,9) |  |  |
| 8 | choice chose_give_painting | Give The Lantern Girl to Curator Ines at the Rope Line | Talk to Curator Ines at the Rope Line in the Glass Roof and choose "Give The Lantern Girl to Curator Ines". Take the northeast exit from the Sculpture Garden. | the way to the Glass Roof (sculpture_garden 66,9) |  |  |

### Return Hollis's Pocket Watch (side_watch)

side quest, starts by itself. Hollis lost his watch and may open a shortcut for you.

| # | objective | stage text (model) | engine instruction | target | timer | fail |
|---|---|---|---|---|---|---|
| 1 | collect pocket_watch | Find the Pocket Watch in the Grand Galleries | Open the Watch Drawer in the Grand Galleries to get the Pocket Watch. Take the northeast exit from the Sculpture Garden. | the way to the Grand Galleries (sculpture_garden 66,9) |  |  |
| 2 | deliver pocket_watch -> hollis | Bring the Pocket Watch to Hollis | Bring the Pocket Watch to Hollis at Hollis's Desk in the Grand Galleries. Take the northeast exit from the Sculpture Garden. | the way to the Grand Galleries (sculpture_garden 66,9) |  |  |

## Bosses

_(none)_

## Enemies

| enemy | archetype | toughness / speed / power | element | faction | regions |
|---|---|---|---|---|---|
| Night Guard (night_guard) | guard | 3 / 3 / 1 | none |  | sculpture_garden, grand_galleries, glass_roof |
| Security Camera (security_camera) | turret | 2 / 2 / 2 | none |  |  |
| Floor Polisher (floor_polisher) | walker | 3 / 2 / 2 | none |  |  |
| Motion Sensor (motion_sensor) | ambusher | 3 / 3 / 3 | electric |  |  |
| Roof Spotlight (roof_spotlight) | turret | 3 / 2 / 3 | none |  |  |

## People

| npc | role | region | dialogue | shop | gives missions |
|---|---|---|---|---|---|
| Pip (pip) | mentor | Sculpture Garden | pip_talk |  |  |
| Hollis (hollis) | quest giver | Grand Galleries | hollis_talk |  |  |
| Curator Ines (curator_ines) | mystery | Glass Roof | ines_talk |  |  |

## Assets

147 slots, 5 generated, 0 missing, 2 flagged (poor match 2). Library manifest: library/manifest.json of this checkout. "text" is the pipeline's relevance of the asset to the slot's look tags (below 2 counts as poor); "best" the library's best by text alone.

### Flagged slots

| slot | for | asset | source | hue | text | best | flags |
|---|---|---|---|---|---|---|---|
| enemy:night_guard | Night Guard | enm_castle_guard (Castle Guard) | library |  | 1.2 | enm_goblin_scout 6.8 | poor match (library has enm_goblin_scout at 6.8) |
| enemy:motion_sensor | Motion Sensor | enm_strongbox_mimic (Strongbox Mimic) | library |  | 1.3 | enm_winged_imp 5.9 | poor match (library has enm_winged_imp at 5.9) |

### Other entity slots

| slot | for | asset | source | hue | text |
|---|---|---|---|---|---|
| player | Margo Vale | chr_m_detective (Retired Detective) | library |  | 2.9 |
| enemy:security_camera | Security Camera | gen:enemy:security_camera (grey wall camera on a bracket, sweeping red beam, small red ) | generated |  |  |
| enemy:floor_polisher | Floor Polisher | enm_roller_bot (Roller Bot) | library |  | 4.6 |
| enemy:roof_spotlight | Roof Spotlight | gen:enemy:roof_spotlight (tall rooftop lamp on a tripod, thin white beam, bright flash) | generated |  |  |
| npc:pip | Pip | gen:npc:pip (teenage boy, messy brown hair, big headphones, green hoodie,) | generated |  |  |
| npc:hollis | Hollis | npc_inspector (Police Inspector) | library |  | 4.7 |
| npc:curator_ines | Curator Ines | npc_scribe_woman (Scribe Woman) | library |  | 8.4 |
| item:blue_key_card | Blue Key Card | itm_hover_key_card (Hover Key Card) | library | -150 | 10 |
| item:red_key_card | Red Key Card | itm_hover_key_card (Hover Key Card) | library | -180 | 10 |
| item:gold_key_card | Gold Key Card | itm_hover_key_card (Hover Key Card) | library |  | 12 |
| item:vault_lantern | Vault Lantern | itm_lantern_charm (Lantern Charm) | library |  | 5.1 |
| item:pocket_watch | Pocket Watch | gen:item:pocket_watch (Pocket Watch round silver pocket watch, chain, cracked glass) | generated |  |  |
| item:the_lantern_girl | The Lantern Girl | itm_photo_frame (Photo Frame) | library |  | 8.9 |
| item:sketch_page | Sketch Page | itm_journal_page (Journal Page) | library |  | 12 |
| item:thermos_tea | Thermos Tea | itm_tea_cup (Tea Cup) | library |  | 7.4 |

### World slots (130 unflagged)

| slot | asset | alts |
|---|---|---|
| portrait:player | chr_m_detective (Retired Detective) | 0 |
| proj:security_camera | prj_rock (Rock) | 3 |
| proj:roof_spotlight | prj_rock (Rock) | 3 |
| portrait:pip | gen:npc:pip (teenage boy, messy brown hair, big headphones, green hoodie,) | 0 |
| portrait:hollis | npc_inspector (Police Inspector) | 0 |
| portrait:curator_ines | npc_scribe_woman (Scribe Woman) | 0 |
| object:sign_garden | prop_meadow_meadow_sign (Meadow Sign) | 2 |
| objtype:sign:meadow | obj_sign_wood (Wood Sign) | 2 |
| object:chest_blue_card | obj_chest_wood (Wood Chest) | 0 |
| objtype:chest:meadow | obj_chest_wood (Wood Chest) | 0 |
| object:pickup_page_garden | obj_pickup_wood (Wood Pickup) | 0 |
| objtype:pickup:meadow | obj_pickup_wood (Wood Pickup) | 0 |
| object:door_service | obj_door_wood (Wood Door) | 0 |
| objtype:door:meadow | obj_door_wood (Wood Door) | 0 |
| object:checkpoint_garden | obj_checkpoint_wood (Wood Checkpoint) | 0 |
| objtype:checkpoint:meadow | obj_checkpoint_wood (Wood Checkpoint) | 0 |
| object:plate_statue | obj_pressure_plate_wood (Wood Pressure Plate) | 0 |
| objtype:pressure_plate:castle | obj_pressure_plate_wood (Wood Pressure Plate) | 0 |
| object:block_statue | prop_ruins_statue_head (Statue Head) | 1 |
| objtype:push_block:castle | obj_push_block_wood (Wood Push Block) | 1 |
| object:laser_gallery | obj_laser_gate_wood (Wood Laser Gate) | 0 |
| objtype:laser_gate:castle | obj_laser_gate_wood (Wood Laser Gate) | 0 |
| object:chest_pocket_watch | obj_chest_wood (Wood Chest) | 0 |
| objtype:chest:castle | obj_chest_wood (Wood Chest) | 0 |
| object:chest_red_card | obj_chest_wood (Wood Chest) | 0 |
| object:pickup_lantern | obj_pickup_wood (Wood Pickup) | 0 |
| objtype:pickup:castle | obj_pickup_wood (Wood Pickup) | 0 |
| object:door_stairs | obj_door_wood (Wood Door) | 0 |
| objtype:door:castle | obj_door_wood (Wood Door) | 0 |
| object:torch_one | obj_torch_wood (Wood Torch) | 0 |
| objtype:torch:dungeon | obj_torch_wood (Wood Torch) | 0 |
| object:torch_two | obj_torch_wood (Wood Torch) | 0 |
| object:torch_three | obj_torch_wood (Wood Torch) | 0 |
| object:chest_gold_card | obj_chest_wood (Wood Chest) | 0 |
| objtype:chest:dungeon | obj_chest_wood (Wood Chest) | 0 |
| object:door_vault | obj_door_wood (Wood Door) | 0 |
| objtype:door:dungeon | obj_door_wood (Wood Door) | 0 |
| object:pickup_painting | obj_pickup_wood (Wood Pickup) | 0 |
| objtype:pickup:dungeon | obj_pickup_wood (Wood Pickup) | 0 |
| object:portal_roof | obj_portal_wood (Wood Portal) | 0 |
| objtype:portal:dungeon | obj_portal_wood (Wood Portal) | 0 |
| object:altar_rope | obj_altar_tech (Metal Altar) | 0 |
| objtype:altar:city | obj_altar_tech (Metal Altar) | 0 |
| backdrop:castle:far | bg_library_far (Library Far Layer) | 0 |
| backdrop:castle:mid | bg_library_mid (Library Mid Layer) | 0 |
| backdrop:castle:near | bg_library_near (Library Near Layer) | 0 |
| backdrop:city:far | bg_city_far (City Far Layer) | 0 |
| backdrop:city:mid | bg_city_mid (City Mid Layer) | 0 |
| backdrop:city:near | bg_city_near (City Near Layer) | 0 |
| backdrop:dungeon:far | bg_dungeon_far (Dungeon Far Layer) | 0 |
| backdrop:dungeon:mid | bg_dungeon_mid (Dungeon Mid Layer) | 0 |
| backdrop:dungeon:near | bg_dungeon_near (Dungeon Near Layer) | 0 |
| backdrop:meadow:far | bg_meadow_far (Meadow Far Layer) | 0 |
| backdrop:meadow:mid | bg_meadow_mid (Meadow Mid Layer) | 0 |
| backdrop:meadow:near | bg_meadow_near (Meadow Near Layer) | 0 |
| landmark:clock_tower_ledge | prop_city_clock_tower (Clock Tower) | 11 |
| landmark:easel_room | prop_dungeon_guard_post (Guard Post) | 11 |
| landmark:fountain_of_swans | prop_meadow_gazebo (Gazebo) | 11 |
| landmark:holliss_desk | prop_hotel_reception_desk (Hotel Reception Desk) | 2 |
| landmark:ivy_wall | prop_meadow_low_stone_wall (Low Stone Wall) | 2 |
| landmark:lantern_case | prop_guest_room_door (Guest Room Door) | 11 |
| landmark:portrait_hall | prop_hotel_reception_desk (Hotel Reception Desk) | 11 |
| landmark:rope_line | prop_poi_nightclub (Nightclub) | 11 |
| landmark:service_door | prop_poi_lean_to_camp (Lean-To Camp) | 11 |
| landmark:skylight_hatch | prop_poi_hospital_wing (Hospital Wing) | 11 |
| landmark:vault_door | prop_dungeon_cell_bars (Cell Bars) | 11 |
| objtype:checkpoint:castle | obj_checkpoint_wood (Wood Checkpoint) | 0 |
| objtype:checkpoint:city | obj_checkpoint_tech (Metal Checkpoint) | 0 |
| objtype:checkpoint:dungeon | obj_checkpoint_wood (Wood Checkpoint) | 0 |
| objtype:chest:city | obj_chest_tech (Metal Chest) | 0 |
| objtype:flame_jet:castle | obj_flame_jet_wood (Wood Flame Jet) | 0 |
| objtype:flame_jet:city | obj_flame_jet_tech (Metal Flame Jet) | 0 |
| objtype:flame_jet:dungeon | obj_flame_jet_wood (Wood Flame Jet) | 0 |
| objtype:pressure_plate:dungeon | obj_pressure_plate_wood (Wood Pressure Plate) | 0 |
| objtype:push_block:dungeon | obj_push_block_wood (Wood Push Block) | 1 |
| objtype:sign:castle | obj_sign_wood (Wood Sign) | 2 |
| objtype:sign:city | obj_sign_tech (Metal Sign) | 2 |
| objtype:sign:dungeon | obj_sign_wood (Wood Sign) | 0 |
| objtype:switch:castle | obj_switch_wood (Wood Switch) | 0 |
| objtype:switch:dungeon | obj_switch_wood (Wood Switch) | 0 |
| prop:castle:container | prop_library_book_crate (Book Crate) | 2 |
| prop:castle:furniture | prop_dining_table (Dining Table) | 4 |
| prop:castle:hanging | prop_library_green_lamp (Green Lamp) | 1 |
| prop:castle:light | prop_hotel_fireplace (Hotel Fireplace) | 3 |
| prop:castle:rock | prop_library_big_tome (Big Tome) | 2 |
| prop:castle:sign | prop_library_section_sign (Section Sign) | 1 |
| prop:castle:small | prop_hat_stand (Hat Stand) | 4 |
| prop:castle:structure | prop_hotel_fireplace (Hotel Fireplace) | 8 |
| prop:castle:tall | prop_grandfather_clock (Grandfather Clock) | 3 |
| prop:castle:wall | prop_library_framed_map (Framed Map) | 1 |
| prop:city:bush | prop_city_flower_cart (Flower Cart) | 2 |
| prop:city:container | prop_city_cardboard_boxes (Cardboard Boxes) | 3 |
| prop:city:light | prop_city_gas_lamp (Gas Lamp) | 3 |
| prop:city:rock | prop_city_fire_hydrant (Fire Hydrant) | 2 |
| prop:city:sign | prop_city_street_sign (Street Sign) | 1 |
| prop:city:small | prop_city_glass_bottles (Glass Bottles) | 2 |
| prop:city:tall | prop_city_city_tree (City Tree) | 2 |
| prop:city:water | prop_city_rain_puddle (Rain Puddle) | 1 |
| prop:dungeon:container | prop_dungeon_dungeon_barrel (Dungeon Barrel) | 2 |
| prop:dungeon:furniture | prop_dungeon_jailer_table (Jailer Table) | 1 |
| prop:dungeon:hanging | prop_dungeon_hanging_chains (Hanging Chains) | 1 |
| prop:dungeon:light | prop_dungeon_candle_stub (Candle Stub) | 2 |
| prop:dungeon:rock | prop_dungeon_brick_rubble (Brick Rubble) | 2 |
| prop:dungeon:sign | prop_dungeon_cell_plaque (Cell Plaque) | 1 |
| prop:dungeon:small | prop_dungeon_bones (Bones) | 2 |
| prop:dungeon:structure | prop_dungeon_cell_bars (Cell Bars) | 3 |
| prop:dungeon:tall | prop_dungeon_dungeon_pillar (Dungeon Pillar) | 2 |
| prop:dungeon:wall | prop_dungeon_wall_shackles (Wall Shackles) | 1 |
| prop:dungeon:water | prop_dungeon_dripping_puddle (Dripping Puddle) | 1 |
| prop:meadow:bush | prop_meadow_lavender_bush (Lavender Bush) | 2 |
| prop:meadow:container | prop_meadow_flower_pot (Flower Pot) | 2 |
| prop:meadow:light | prop_meadow_candle_lantern (Candle Lantern) | 2 |
| prop:meadow:rock | prop_meadow_field_stone (Field Stone) | 2 |
| prop:meadow:sign | prop_meadow_meadow_sign (Meadow Sign) | 1 |
| prop:meadow:small | prop_meadow_clover_patch (Clover Patch) | 2 |
| prop:meadow:structure | prop_meadow_beehive_stand (Beehive Stand) | 11 |
| prop:meadow:tall | prop_meadow_blossom_tree (Blossom Tree) | 2 |
| prop:meadow:water | prop_meadow_pond_reeds (Pond Reeds) | 1 |
| terrain:castle:floor | tex_library_floor (Library Floor) | 0 |
| terrain:castle:path | tex_library_path (Library Path) | 0 |
| terrain:castle:wall | tex_library_wall (Library Wall) | 0 |
| terrain:city:floor | tex_city_floor (City Floor) | 0 |
| terrain:city:path | tex_city_path (City Path) | 0 |
| terrain:city:wall | tex_city_wall (City Wall) | 6 |
| terrain:dungeon:floor | tex_dungeon_floor (Dungeon Floor) | 0 |
| terrain:dungeon:path | tex_dungeon_path (Dungeon Path) | 0 |
| terrain:dungeon:wall | tex_dungeon_wall (Dungeon Wall) | 0 |
| terrain:meadow:floor | tex_meadow_floor (Meadow Floor) | 0 |
| terrain:meadow:path | tex_meadow_path (Meadow Path) | 0 |
| terrain:meadow:wall | tex_meadow_wall (Meadow Wall) | 0 |

Bundle slots the need list does not name (1): titlecard

## Player-facing text

Every string the model wrote, roughly in the order a player meets them (the pipeline's text dump). The engine's own instructions are in the stage tables above.

```
Tagline: Sneak through a night museum, open the vault, and bring your grandmother's painting home.
Synopsis: You are Margo Vale, a retired thief in her sixties pulling one last quiet job. Use Sprint and Dash to slip past Night Guards and Security Cameras, collect Key Cards to open each gallery, and light the dark Lower Vault with your Vault Lantern. Then reach the Glass Roof and decide where the painting belongs.
Goal: Find The Lantern Girl in the Lower Vault, then talk to Curator Ines in the Glass Roof and choose.

## Intro
- Steal back The Lantern Girl from the museum. Find it in the Lower Vault, then talk to Curator Ines on the Glass Roof.
- Start in Sculpture Garden. Find the Blue Key Card under the Fountain of Swans.
- Your grandmother painted it, and it hangs somewhere you cannot reach yet.

## Quests
* Steal back The Lantern Girl (main) (starts by itself): Your grandmother's painting hangs in the museum and you want it home.
    1. Find the Blue Key Card at the Fountain of Swans    [collect blue_key_card]
    2. Talk to Pip at the Ivy Wall    [talk pip]
    3. Find the Red Key Card in the Grand Galleries    [collect red_key_card]
    4. Talk to Hollis at Hollis's Desk    [talk hollis]
    5. Reach the Vault Door in the Lower Vault    [reach vault_door]
    6. Take The Lantern Girl from the Easel Room    [collect the_lantern_girl]
    7. Reach the Rope Line on the Glass Roof    [reach rope_line]
    8. Give The Lantern Girl to Curator Ines at the Rope Line    [choice chose_give_painting]
* Return Hollis's Pocket Watch (starts by itself): Hollis lost his watch and may open a shortcut for you.
    1. Find the Pocket Watch in the Grand Galleries    [collect pocket_watch]
    2. Bring the Pocket Watch to Hollis    [deliver pocket_watch -> hollis]

## Regions
* Banner: Sculpture Garden: find the Blue Key Card to open the Service Door.
    sign: Night Guards stay near their posts. Watch the torch light and slip past. The Service Door needs the Blue Key Card.
* Banner: Grand Galleries
* Banner: Lower Vault
* Banner: Glass Roof

## Conversations
### Pip (mentor, Sculpture Garden)
  entry [quest main_heist done] -> pip_after
  entry [has_item red_key_card ge 1] -> pip_repeat
  entry [default] -> pip_first
  pip_first: Pip: Gran, find the Red Key Card in the Grand Galleries. Open the Service Door with the Blue Key Card first. Okay okay, I'm calm.
  pip_2: Pip: Watch each Night Guard's torch. Sprint past when the light turns away. Stay safe, Gran.
  pip_repeat: Pip: Gran, take the Red Key Card to the stairs in the Grand Galleries. Talk to Hollis there. He can help.
  pip_after: Pip: You did it, Gran! Get home safe. Whatever you decide about the painting, I'm proud of you.
### Hollis (quest giver, Grand Galleries)
  entry [quest side_watch done] -> hollis_done
  entry [has_item pocket_watch ge 1] -> hollis_has_watch
  entry [default] -> hollis_first
  hollis_first: Hollis: Miss Vale, reach the Vault Door in the Lower Vault. You need the Red Key Card for the stairs. Also, I lost my Pocket Watch. Find it in a chest here.
  hollis_2: Hollis: Bring it back and I'll open a shortcut. I knew your grandmother. Good woman.
  hollis_has_watch: Hollis: My Pocket Watch! Thank you, Miss Vale. The shortcut is open. Now reach the Vault Door in the Lower Vault.
      {open door_stairs, toast  "Hollis opens a shortcut."}
  hollis_done: Hollis: Reach the Vault Door in the Lower Vault, Miss Vale. Light 3 Torches there. Your grandmother would be glad.
### Curator Ines (mystery, Glass Roof)
  entry [default] -> ines_first
  ines_first: Curator Ines: You have come a long way, Ms. Vale. The Glass Roof is the last stop. This painting was taken unfairly from your family.
  ines_choice: Curator Ines: I would like it to hang here with your family's name on it. But the choice is yours. What will you do with The Lantern Girl?
      > "Keep The Lantern Girl for my family" {set_flag chose_keep_painting, set_flag painting_choice_made}
      > "Give The Lantern Girl to Curator Ines" {set_flag chose_give_painting, set_flag painting_choice_made}
  ines_keep: Curator Ines: I understand, Ms. Vale. Take it home. It belongs on your wall tonight.
  ines_give: Curator Ines: Thank you, Ms. Vale. Everyone will see it, and your grandmother's name will be beside it.

## Items
- Blue Key Card (key): Opens the Service Door into the Grand Galleries. Every Key Card you take raises the alarm.
- Red Key Card (key): Opens the stairs down to the Lower Vault. Find it in the Grand Galleries.
- Gold Key Card (key): Opens the Vault Door around the painting in the Lower Vault.
- Vault Lantern (ability): Lights the dark Lower Vault so you can see. Find it in the Grand Galleries.
- Pocket Watch (quest): Hollis's lost watch. Return it to Hollis at his Desk for a shortcut.
- The Lantern Girl (quest): Your family's painting. Carry it to the Rope Line on the Glass Roof.
- Sketch Page (collectible): Grandmother's drawings. Find all 5 pages to learn her story.
- Thermos Tea (heal): Restores one heart. Drink it when you are hurt.

## Upgrades
- Quick Feet: You move faster.
- Fast Recovery: Your dash is ready sooner.

## Bosses

## Toasts, banners and hints from rules and quests
- [rule item_collected blue_key_card] toast: Alarm level 1. Guards move faster. Go to the Service Door.
- [rule item_collected red_key_card] toast: Alarm level 2. The museum is faster. Find the stairs down.
- [rule item_collected gold_key_card] toast: Alarm level 3. Open the Vault Door and take the painting.
- [rule item_collected the_lantern_girl] banner: You have The Lantern Girl. Climb to the Glass Roof.
- [rule flag_set painting_choice_made] toast: You made your choice about The Lantern Girl. The alarm is quiet now.
- [side_watch rewards] toast: Hollis opened a shortcut for you.

## Endings
Win: You found The Lantern Girl and reached the Rope Line. Curator Ines heard your choice, and your grandmother's painting is going where you decided.
Lose: A guard or camera spotted you in the light. Wait for the torch or red beam to pass, then slip through the gap.

## What the comprehension tester saw
Title screen: "The Lantern Girl" - Sneak through a night museum, open the vault, and bring your grandmother's painting home.

Goal shown on the title screen: Find The Lantern Girl in the Lower Vault, then talk to Curator Ines in the Glass Roof and choose.

Opening lines:
- Steal back The Lantern Girl from the museum. Find it in the Lower Vault, then talk to Curator Ines on the Glass Roof.
- Start in Sculpture Garden. Find the Blue Key Card under the Fountain of Swans.
- Your grandmother painted it, and it hangs somewhere you cannot reach yet.

Quest log: "Steal back The Lantern Girl"
- step 1: Find the Blue Key Card at the Fountain of Swans
- step 2: Talk to Pip at the Ivy Wall

Your first conversation (with Pip):
Pip: Gran, find the Red Key Card in the Grand Galleries. Open the Service Door with the Blue Key Card first. Okay okay, I'm calm.
Pip: Watch each Night Guard's torch. Sprint past when the light turns away. Stay safe, Gran.

```

