# Inspect: Hollow Orbit

|  |  |
|---|---|
| kind | side-view regional (side_hub, side_vertical, side_arena) |
| view / render / camera | side / 2d / (default) |
| genre (sheet) | - |
| open family / size | - |
| seed (play page) | 9153 |
| difficulty / minutes | standard / 25 |
| mature / themes | false / - |
| game / job | - / - |
| cost | - |
| shipped balance | {"crawler.damage":1.25,"drifter.damage":1.25,"shellback.damage":0.5,"lurker.damage":0.5,"husk.damage":0.5,"guard_turret.damage":0.5} |
| tagline | Walk into a dead space station, power it deck by deck, and destroy the Hive Heart. |
| goal | Defeat the Hive Heart in Reactor Core and shut down Station Kestrel's reactor. |

## At a glance

- Verify now, static: ok; 0 errors, 6 warnings, 0 code fixes it would apply.
- Verify now, full: ok; 0 errors, 9 warnings; 2/4 playtests won; balance found {"crawler.damage":1.25,"drifter.damage":1.25,"shellback.damage":0.5,"lurker.damage":0.5,"husk.damage":0.5,"guard_turret.damage":0.5} (shipped {"crawler.damage":1.25,"drifter.damage":1.25,"shellback.damage":0.5,"lurker.damage":0.5,"husk.damage":0.5,"guard_turret.damage":0.5}).
- Plain-text issues: 0.
- World check: ok.
- Assets: 144 slots, 0 generated, 0 missing, 3 flagged (poor match 3).

## Verify, static only

674 ms. 

| severity | code | fixed | path | message | hint |
|---|---|---|---|---|---|
| warn | flag.never_set |  | rules[3].if[0] | Flag "chose_refuse" is checked here but nothing ever sets it. | Add { do: "set_flag", ref: "chose_refuse" } to the dialogue choice, rule or quest stage that should set it, or give a switch flag "chose_refuse". |
| warn | flag.unused |  | dialogues[2].nodes[2].choices[0].do[0] | Flag "chose_save_sample" is set but nothing reads it, so it has no effect. | Use it in a dialogue start or choice condition, a gate or a rule, or remove the set_flag. |
| warn | flag.unused |  | dialogues[2].nodes[2].choices[1].do[0] | Flag "chose_destroy_sample" is set but nothing reads it, so it has no effect. | Use it in a dialogue start or choice condition, a gate or a rule, or remove the set_flag. |
| warn | rule.never_fires |  | rules[3] | Rule hive_enter_core_rule never fires in any order of play: rule hive_enter_core_rule must fire (on enter_region reactor_core). | Check its trigger (enter_region reactor_core) and conditions. |
| warn | progress.teach_order |  | regions[2].beats[1] | The teach beat for wall_jump in cargo_shaft can be reached before the player has wall_jump. | Put the wall_jump source (treasure beat or grant) before this teach beat in cargo_shaft. |
| warn | text.promise_unkept |  | items[9].desc | "Dr. Hale gives it to you if you agree to save a Hive sample." says Dr. Hale gives Cutter Overcharge, which is true, but the player already starts with it. | Check it: the line may mean something else. If it is false: drop the sentence, or make the game do what it says. |
| info | verify.playtests_skipped |  |  | No playtest stage ran, so ok reflects static checks only. |  |

## Verify, full (re-run now)

80771 ms. Plays with the spec's own numbers and auto-balances again (VerifyOptions takes no balance). 

| seed | skill | outcome | seconds | deaths | quests done | stuck |
|---|---|---|---|---|---|---|
| 9153 | mid | won | 558.2 | 1 | silence_of_kestrel |  |
| 9153 | mid | won | 557.4 | 0 | silence_of_kestrel |  |
| 9153 | mid | softlock | 226.5 | 0 |  | docking_ring 91.8,39: silence_of_kestrel stage 3: Find the Jetpack in the Cargo Shaft: collect 1 jetpack: open the chest with jetpack: no progress for 90s; no jump route from the ledge at x 51-110, y 39 to 94.5,0.5 within the jump envelope (max climb 3.6, max gap 9.8); 1 tested hops failed |
| 9153 | mid | softlock | 655.5 | 4 |  | docking_ring 91.8,39: silence_of_kestrel stage 3: Find the Jetpack in the Cargo Shaft: collect 1 jetpack: open the chest with jetpack: no progress for 90s; no jump route from the ledge at x 51-110, y 39 to 94.5,0.5 within the jump envelope (max climb 3.6, max gap 9.8); 1 tested hops failed |

| severity | code | fixed | path | message | hint |
|---|---|---|---|---|---|
| warn | flag.never_set |  | rules[3].if[0] | Flag "chose_refuse" is checked here but nothing ever sets it. | Add { do: "set_flag", ref: "chose_refuse" } to the dialogue choice, rule or quest stage that should set it, or give a switch flag "chose_refuse". |
| warn | flag.unused |  | dialogues[2].nodes[2].choices[0].do[0] | Flag "chose_save_sample" is set but nothing reads it, so it has no effect. | Use it in a dialogue start or choice condition, a gate or a rule, or remove the set_flag. |
| warn | flag.unused |  | dialogues[2].nodes[2].choices[1].do[0] | Flag "chose_destroy_sample" is set but nothing reads it, so it has no effect. | Use it in a dialogue start or choice condition, a gate or a rule, or remove the set_flag. |
| warn | rule.never_fires |  | rules[3] | Rule hive_enter_core_rule never fires in any order of play: rule hive_enter_core_rule must fire (on enter_region reactor_core). | Check its trigger (enter_region reactor_core) and conditions. |
| warn | progress.teach_order |  | regions[2].beats[1] | The teach beat for wall_jump in cargo_shaft can be reached before the player has wall_jump. | Put the wall_jump source (treasure beat or grant) before this teach beat in cargo_shaft. |
| warn | text.promise_unkept |  | items[9].desc | "Dr. Hale gives it to you if you agree to save a Hive sample." says Dr. Hale gives Cutter Overcharge, which is true, but the player already starts with it. | Check it: the line may mean something else. If it is false: drop the sentence, or make the game do what it says. |
| warn | playtest.region_hard |  | regions[3] | research_lab cost the mid-skill bot 1 deaths and 203% of its health in 165s. | Lower research_lab's difficulty or thin its enemy mix; auto-balance scales the enemy damage there. |
| warn | human.region_hard |  | regions[1] | hydroponics_deck cost the average profile 3 falls outside its boss fight in one playthrough (the limit for a balanced game is 1); its enemies keep their numbers, because they did not cause it. | Lower hydroponics_deck's difficulty or thin its enemy mix. |
| warn | human.stuck |  | regions[0] | Playing the whole game, the average profile did not finish (softlock at region docking_ring at x 91.8, y 39.0 on "silence_of_kestrel stage 3: Find the Jetpack in the Cargo Shaft: collect 1 jetpack: open the chest with jetpack": no progress for 90s; no jump route from the ledge at x 51-110, y 39 to … |  |
| info | playtest.region_trivial |  | regions[0] | docking_ring cost the mid-skill bot almost nothing (0% health in 61s). | Raise docking_ring's difficulty or add a gauntlet or ambush beat if it should threaten the player. |
| info | inject.budget |  |  | 17 of 19 injection checks were not run for lack of time (kinds: boss phase 3, gated door 7, gated exit 1, quest stage 6). | Nothing to change in the game: run the checks again on a less busy machine to see them. |
| info | balance.applied |  |  | Auto-balance multipliers: crawler.damage x1.25, drifter.damage x1.25, shellback.damage x0.5, lurker.damage x0.5, husk.damage x0.5, guard_turret.damage x0.5. |  |
| info | human.balanced |  | bosses[0] | For the average profile vine_warden was hard (won by 0% of seeds, usual try 5, 0s); now health x1, damage x0.15: won by 100%, usual try 2, 77.8s. |  |
| info | human.balanced |  | bosses[1] | For the average profile hive_heart was hard (won by 0% of seeds, usual try 5, 0s); now health x0.4, damage x0.7: won by 100%, usual try 1, 104.4s. |  |
| info | balance.stepped_back |  |  | The mid-skill bot did not finish with the numbers of the human stage, though it won the game as played; set vine_warden.damage x1, hive_heart.hp x1, hive_heart.damage x1 back: the game ships at the numbers it was won with. The average profile was not measured again at these numbers. |  |

## Plain-text issues

_(none)_

## World

buildWorld(spec, 9153): 5 areas. Checker: ok.

| area | region | view | size | rooms | spawns |
|---|---|---|---|---|---|
| docking_ring | docking_ring | side | 110x43 | 0 | object 11, npc 2, pickup 10, enemy 4 |
| hydroponics_deck | hydroponics_deck | side | 110x43 | 2 | object 15, enemy 11, pickup 14, boss 1 |
| cargo_shaft | cargo_shaft | side | 34x154 | 0 | pickup 22, enemy 2, object 8 |
| research_lab | research_lab | side | 110x43 | 1 | object 15, pickup 5, enemy 11, npc 1 |
| reactor_core | reactor_core | side | 206x32 | 1 | object 6, enemy 2, boss 1 |

## Regions

| region | layout / biome | difficulty | connections (gate) | enemies (weight) | boss | landmarks | beats |
|---|---|---|---|---|---|---|---|
| Docking Ring (docking_ring) START | side_hub / space_station | 2 | hydroponics_deck, cargo_shaft [key blue_access_card] | crawler 4, drifter 2 |  | airlock_bay, bolts_workshop, command_deck | intro > landmark > npc > teach > platforming > secret > shop > rest > treasure > landmark > treasure > exit |
| Hydroponics Deck (hydroponics_deck) | side_hub / alien | 4 | docking_ring | lurker 3, spore_pod 1.5, crawler 2, drifter 2 | vine_warden | grow_tanks, wardens_nest | intro > landmark > gauntlet > ambush > rest > treasure > landmark > treasure > boss |
| Cargo Shaft (cargo_shaft) | side_vertical / factory | 5 | docking_ring, research_lab [ability double_jump] | guard_turret 3, lurker 2, drifter 2 |  | crane_platform, jetpack_locker | intro > teach > vertical > hazards > rest > landmark > vertical > secret > landmark > treasure > teach > treasure > exit |
| Research Lab (research_lab) | side_hub / lab | 7 | cargo_shaft, reactor_core [key red_access_card] | husk 2, shellback 3, lurker 2, guard_turret 1.5 |  | specimen_vault, hales_office | intro > teach > gauntlet > landmark > rest > npc > ambush > secret > landmark > treasure > treasure > exit |
| Reactor Core (reactor_core) | side_arena / space_station | 8 | research_lab | blinker 3, shellback 2, husk 1.5, drifter 2 | hive_heart | core_bridge, hive_chamber | intro > rest > landmark > treasure > teach > platforming > landmark > boss |

## Quests

### Destroy the Hive Heart (silence_of_kestrel)

main quest, starts by itself. Station Kestrel went silent and the Hive Heart in the Reactor Core is the cause.

| # | objective | stage text (model) | engine instruction | target | timer | fail |
|---|---|---|---|---|---|---|
| 1 | talk chief_ida_mosk | Talk to Chief Ida Mosk in the Docking Ring | Talk to Chief Ida Mosk in Docking Ring. | Chief Ida Mosk (docking_ring 33,25) |  |  |
| 2 | defeat vine_warden | Defeat the Vine Warden in the Hydroponics Deck | Defeat the Vine Warden on the Hydroponics Deck. Take the exit at the bottom right of Docking Ring. | the way to the Hydroponics Deck (docking_ring 110,37) |  |  |
| 3 | collect jetpack | Find the Jetpack in the Cargo Shaft | Open the Jetpack Locker in Cargo Shaft to get the Jetpack. Take the exit at the top right of Docking Ring. | the way to Cargo Shaft (docking_ring 95,1) |  |  |
| 4 | collect red_access_card | Find the Red Access Card in the Research Lab | Open the Red Card Chest in the Research Lab to get the Red Access Card. Take the exit at the top right of Docking Ring. | the way to the Research Lab (docking_ring 95,1) |  |  |
| 5 | reach core_bridge | Reach the Core Bridge in the Reactor Core | Reach the Core Bridge at the west end of Reactor Core. Take the exit at the top right of Docking Ring. | the way to Reactor Core (docking_ring 95,1) |  |  |
| 6 | defeat hive_heart | Defeat the Hive Heart in the Hive Chamber | Defeat the Hive Heart in Reactor Core. Take the exit at the top right of Docking Ring. | the way to Reactor Core (docking_ring 95,1) |  |  |

### Find the Crew Logs (crew_logs)

side quest, starts by itself. The logs explain what happened on Station Kestrel.

| # | objective | stage text (model) | engine instruction | target | timer | fail |
|---|---|---|---|---|---|---|
| 1 | collect crew_log x5 | Collect 5 Crew Logs across Station Kestrel | Collect 5 Crew Logs (0 of 5). 3 are in Docking Ring. | a Crew Log (docking_ring 2,13) |  |  |

## Bosses

| boss | title | region | toughness | movement | phases: attacks |
|---|---|---|---|---|---|
| Vine Warden (vine_warden) | Guard of the Grow Tanks | hydroponics_deck | 2 | stalk | 1 (to 50%): charge p3s2, fan p2s2, summon p2s2; 2 (to 0%): enrage p2s3, leap p3s2, aimed_burst p2s3 |
| Hive Heart (hive_heart) | Keeper of the Silent Core | reactor_core | 1 | hover | 1 (to 67%): spiral p1s1, aimed_burst p1s1; 2 (to 33%): laser_sweep p1s1, wall p1s1; 3 (to 0%): enrage p1s1, spikes p1s1, rain p1s2 |

## Enemies

| enemy | archetype | toughness / speed / power | element | faction | regions |
|---|---|---|---|---|---|
| Crawler (crawler) | walker | 1 / 2 / 1 | none |  | docking_ring, hydroponics_deck |
| Drifter (drifter) | flyer | 1 / 2 / 1 | poison |  | docking_ring, hydroponics_deck, cargo_shaft, reactor_core |
| Lurker (lurker) | ambusher | 2 / 3 / 2 | none |  | hydroponics_deck, cargo_shaft, research_lab |
| Spore Pod (spore_pod) | spawner | 2 / 1 / 1 | poison |  | hydroponics_deck |
| Guard Turret (guard_turret) | turret | 2 / 1 / 2 | none |  | cargo_shaft, research_lab |
| Husk (husk) | brute | 4 / 1 / 4 | none |  | research_lab, reactor_core |
| Shellback (shellback) | shielded | 3 / 2 / 3 | none |  | research_lab, reactor_core |
| Blinker (blinker) | teleporter | 3 / 4 / 4 | arcane |  | reactor_core |

## People

| npc | role | region | dialogue | shop | gives missions |
|---|---|---|---|---|---|
| Chief Ida Mosk (chief_ida_mosk) | mentor | Docking Ring | chief_ida_mosk_talk |  |  |
| Bolt (bolt) | shopkeeper | Docking Ring | bolt_talk | med_gel 10, hull_plate 60 |  |
| Dr. Hale (dr_hale) | mystery | Research Lab | dr_hale_talk |  |  |

## Assets

144 slots, 0 generated, 0 missing, 3 flagged (poor match 3). Library manifest: library/manifest.json of this checkout. "text" is the pipeline's relevance of the asset to the slot's look tags (below 2 counts as poor); "best" the library's best by text alone.

### Flagged slots

| slot | for | asset | source | hue | text | best | flags |
|---|---|---|---|---|---|---|---|
| player | Ren Vasko | chr_fb_ferry_mechanic (Ferry Mechanic) | library |  | 0 | chr_alien_kid 3.4 | poor match (library has chr_alien_kid at 3.4) |
| enemy:guard_turret | Guard Turret | enm_alien_eyestalk (Eyestalk) | library |  | 1.2 | enm_fb_rust_drone 10.7 | poor match (library has enm_fb_rust_drone at 10.7) |
| enemy:blinker | Blinker | enm_shadow_imp (Shadow Imp) | library |  | 1.7 | enm_laser_eye 3.9 | poor match (library has enm_laser_eye at 3.9) |

### Other entity slots

| slot | for | asset | source | hue | text |
|---|---|---|---|---|---|
| enemy:crawler | Crawler | enm_snowball_critter (Snowball Critter) | library |  | 3.6 |
| enemy:drifter | Drifter | enm_jelly_slime (Jelly Slime) | library |  | 3.3 |
| enemy:lurker | Lurker | enm_moray_eel (Moray Eel) | library |  | 4.2 |
| enemy:spore_pod | Spore Pod | enm_seed_pod (Seed Pod) | library |  | 7.2 |
| enemy:husk | Husk | enm_steam_giant (Steam Giant) | library |  | 13.8 |
| enemy:shellback | Shellback | enm_shield_bot (Shield Bot) | library |  | 5.7 |
| boss:vine_warden | Vine Warden | bos_tree_spirit (Hollow Tree Spirit) | library |  | 3.2 |
| boss:hive_heart | Hive Heart | bos_ai_core (Rogue AI Core) | library |  | 9.6 |
| npc:chief_ida_mosk | Chief Ida Mosk | chr_fb_station_medic (Station Medic) | library |  | 8.5 |
| npc:bolt | Bolt | chr_robot_scout (Robot Scout) | library |  | 7.6 |
| npc:dr_hale | Dr. Hale | chr_fb_colony_tech (Colony Technician) | library |  | 11.4 |
| item:magnet_boots | Magnet Boots | itm_iron_boots (Iron Boots) | library |  | 8.1 |
| item:jetpack | Jetpack | itm_silver_bell (Silver Bell) | library |  | 4.5 |
| item:jetpack_fins | Jetpack Fins | itm_fairy_wings (Fairy Wings) | library |  | 8.9 |
| item:blue_access_card | Blue Access Card | itm_hover_key_card (Hover Key Card) | library |  | 7.7 |
| item:red_access_card | Red Access Card | itm_hover_key_card (Hover Key Card) | library |  | 7.7 |
| item:crew_log | Crew Log | itm_data_chip (Data Chip) | library |  | 9.2 |
| item:scrap | Scrap | itm_gear_token (Gear Token) | library |  | 7.5 |
| item:med_gel | Med Gel | itm_green_apple (Green Apple) | library |  | 3.5 |
| item:hull_plate | Hull Plate | itm_leather_armour (Leather Armour) | library |  | 7 |
| item:cutter_overcharge | Cutter Overcharge | itm_coil_module (Coil Module) | library |  | 6.7 |
| weapon:plasma_cutter | Plasma Cutter | wpn_spark_orb (Spark Orb) | library |  | 4.9 |
| weapon:cutter_overcharge | Cutter Overcharge | wpn_throwing_coin (Throwing Coin) | library |  | 2.9 |

### World slots (118 unflagged)

| slot | asset | alts |
|---|---|---|
| portrait:player | chr_fb_ferry_mechanic (Ferry Mechanic) | 0 |
| proj:guard_turret | prj_plasma_shot (Plasma Shot) | 3 |
| proj:vine_warden | prj_plasma_shot (Plasma Shot) | 3 |
| proj:hive_heart | prj_laser_bolt (Laser Bolt) | 3 |
| portrait:chief_ida_mosk | chr_fb_station_medic (Station Medic) | 0 |
| portrait:bolt | chr_robot_scout (Robot Scout) | 0 |
| portrait:dr_hale | chr_fb_colony_tech (Colony Technician) | 0 |
| proj:plasma_cutter | prj_plasma_shot (Plasma Shot) | 3 |
| proj:cutter_overcharge | prj_lightning_orb (Lightning Orb) | 3 |
| object:airlock_checkpoint | obj_checkpoint_tech (Metal Checkpoint) | 0 |
| objtype:checkpoint:space_station | obj_checkpoint_tech (Metal Checkpoint) | 0 |
| object:docking_sign | prop_space_station_sector_sign (Sector Sign) | 2 |
| objtype:sign:space_station | obj_sign_tech (Metal Sign) | 2 |
| object:hydro_power_switch | obj_switch_tech (Metal Switch) | 0 |
| objtype:switch:alien | obj_switch_tech (Metal Switch) | 0 |
| object:hydro_laser_gate | obj_laser_gate_tech (Metal Laser Gate) | 0 |
| objtype:laser_gate:alien | obj_laser_gate_tech (Metal Laser Gate) | 0 |
| object:boots_chest | obj_chest_tech (Metal Chest) | 0 |
| objtype:chest:alien | obj_chest_tech (Metal Chest) | 0 |
| object:blue_card_chest | obj_chest_tech (Metal Chest) | 0 |
| object:blue_door | obj_door_tech (Metal Door) | 0 |
| objtype:door:space_station | obj_door_tech (Metal Door) | 0 |
| object:bolt_hull_plate | obj_chest_tech (Metal Chest) | 0 |
| objtype:chest:space_station | obj_chest_tech (Metal Chest) | 0 |
| object:jetpack_chest | obj_chest_tech (Metal Chest) | 0 |
| objtype:chest:factory | obj_chest_tech (Metal Chest) | 0 |
| object:cargo_checkpoint | obj_checkpoint_tech (Metal Checkpoint) | 0 |
| objtype:checkpoint:factory | obj_checkpoint_tech (Metal Checkpoint) | 0 |
| object:fins_chest | obj_chest_tech (Metal Chest) | 0 |
| objtype:chest:lab | obj_chest_tech (Metal Chest) | 0 |
| object:red_card_chest | obj_chest_tech (Metal Chest) | 0 |
| object:reactor_door | obj_door_tech (Metal Door) | 0 |
| objtype:door:lab | obj_door_tech (Metal Door) | 0 |
| object:core_portal | obj_portal_tech (Metal Portal) | 0 |
| objtype:portal:lab | obj_portal_tech (Metal Portal) | 0 |
| object:core_checkpoint | obj_checkpoint_tech (Metal Checkpoint) | 0 |
| backdrop:alien:far | bg_alien_far (Alien Far Layer) | 0 |
| backdrop:alien:mid | bg_alien_mid (Alien Mid Layer) | 0 |
| backdrop:alien:near | bg_alien_near (Alien Near Layer) | 0 |
| backdrop:factory:far | bg_space_station_far (Space Station Far Layer) | 0 |
| backdrop:factory:mid | bg_space_station_mid (Space Station Mid Layer) | 0 |
| backdrop:factory:near | bg_space_station_near (Space Station Near Layer) | 0 |
| backdrop:lab:far | bg_lab_far (Lab Far Layer) | 0 |
| backdrop:lab:mid | bg_lab_mid (Lab Mid Layer) | 0 |
| backdrop:lab:near | bg_lab_near (Lab Near Layer) | 0 |
| backdrop:space_station:far | bg_space_station_far (Space Station Far Layer) | 0 |
| backdrop:space_station:mid | bg_space_station_mid (Space Station Mid Layer) | 0 |
| backdrop:space_station:near | bg_space_station_near (Space Station Near Layer) | 0 |
| cap:alien | cap_alien (Alien Cap) | 0 |
| cap:factory | cap_space_station (Space Station Cap) | 0 |
| cap:lab | cap_lab (Lab Cap) | 0 |
| cap:space_station | cap_space_station (Space Station Cap) | 0 |
| landmark:airlock_bay | prop_poi_med_bay (Med Bay) | 2 |
| landmark:bolts_workshop | prop_poi_fabricator_bay (Fabricator Bay) | 0 |
| landmark:command_deck | prop_space_station_viewport (Viewport) | 0 |
| landmark:core_bridge | prop_poi_reactor_door (Reactor Door) | 0 |
| landmark:crane_platform | prop_poi_fabricator_bay (Fabricator Bay) | 0 |
| landmark:grow_tanks | prop_alien_glyph_post (Glyph Post) | 1 |
| landmark:hales_office | prop_lab_monitor_stand (Monitor Stand) | 0 |
| landmark:hive_chamber | prop_poi_reactor_door (Reactor Door) | 0 |
| landmark:jetpack_locker | prop_space_station_locker (Locker) | 0 |
| landmark:specimen_vault | prop_lab_hazard_sign (Hazard Sign) | 0 |
| landmark:wardens_nest | prop_alien_glow_pod (Glow Pod) | 0 |
| objtype:checkpoint:alien | obj_checkpoint_tech (Metal Checkpoint) | 0 |
| objtype:checkpoint:lab | obj_checkpoint_tech (Metal Checkpoint) | 0 |
| objtype:door:alien | obj_door_tech (Metal Door) | 0 |
| objtype:saw:factory | obj_saw_tech (Metal Saw) | 0 |
| objtype:switch:lab | obj_switch_tech (Metal Switch) | 0 |
| objtype:switch:space_station | obj_switch_tech (Metal Switch) | 0 |
| prop:alien:bush | prop_alien_eye_bush (Eye Bush) | 2 |
| prop:alien:container | prop_alien_crystal_cache (Crystal Cache) | 2 |
| prop:alien:hanging | prop_alien_glowing_tendrils (Glowing Tendrils) | 1 |
| prop:alien:light | prop_alien_light_orb_plant (Light Orb Plant) | 2 |
| prop:alien:rock | prop_alien_floating_rock (Floating Rock) | 2 |
| prop:alien:sign | prop_alien_beacon_stone (Beacon Stone) | 1 |
| prop:alien:small | prop_alien_alien_sprouts (Alien Sprouts) | 2 |
| prop:alien:structure | prop_alien_alien_dome (Alien Dome) | 11 |
| prop:alien:tall | prop_alien_bulb_tree (Bulb Tree) | 2 |
| prop:factory:bush | prop_space_station_hydroponic_plant (Hydroponic Plant) | 2 |
| prop:factory:container | prop_space_station_cargo_pod (Cargo Pod) | 2 |
| prop:factory:furniture | prop_space_station_bunk (Bunk) | 1 |
| prop:factory:hanging | prop_space_station_hanging_light (Hanging Light) | 1 |
| prop:factory:light | prop_space_station_floor_light (Floor Light) | 2 |
| prop:factory:rock | prop_space_station_cargo_crate (Cargo Crate) | 2 |
| prop:factory:sign | prop_space_station_sector_sign (Sector Sign) | 1 |
| prop:factory:small | prop_space_station_data_chip (Data Chip) | 2 |
| prop:factory:tall | prop_space_station_antenna_mast (Antenna Mast) | 2 |
| prop:factory:wall | prop_space_station_control_panel (Control Panel) | 1 |
| prop:lab:bush | prop_lab_cable_coil (Cable Coil) | 2 |
| prop:lab:container | prop_lab_chemical_drum (Chemical Drum) | 2 |
| prop:lab:furniture | prop_lab_lab_desk (Lab Desk) | 1 |
| prop:lab:light | prop_lab_lab_floor_lamp (Lab Floor Lamp) | 2 |
| prop:lab:rock | prop_lab_cooling_unit (Cooling Unit) | 2 |
| prop:lab:sign | prop_lab_hazard_sign (Hazard Sign) | 1 |
| prop:lab:small | prop_lab_beakers (Beakers) | 2 |
| prop:lab:tall | prop_lab_server_rack (Server Rack) | 2 |
| prop:lab:wall | prop_lab_wall_screen (Wall Screen) | 1 |
| prop:space_station:bush | prop_space_station_hydroponic_plant (Hydroponic Plant) | 2 |
| prop:space_station:container | prop_space_station_cargo_pod (Cargo Pod) | 2 |
| prop:space_station:furniture | prop_space_station_bunk (Bunk) | 1 |
| prop:space_station:hanging | prop_space_station_hanging_light (Hanging Light) | 1 |
| prop:space_station:light | prop_space_station_floor_light (Floor Light) | 2 |
| prop:space_station:rock | prop_space_station_cargo_crate (Cargo Crate) | 2 |
| prop:space_station:sign | prop_space_station_sector_sign (Sector Sign) | 1 |
| prop:space_station:small | prop_space_station_data_chip (Data Chip) | 2 |
| prop:space_station:tall | prop_space_station_antenna_mast (Antenna Mast) | 2 |
| prop:space_station:wall | prop_space_station_control_panel (Control Panel) | 1 |
| terrain:alien:ground | tex_alien_ground (Alien Ground) | 0 |
| terrain:alien:platform | plat_alien (Alien Platform) | 0 |
| terrain:factory:ground | tex_space_station_ground (Space Station Ground) | 0 |
| terrain:factory:platform | plat_space_station (Space Station Platform) | 0 |
| terrain:factory:wall | tex_space_station_wall (Space Station Wall) | 2 |
| terrain:lab:ground | tex_lab_ground (Lab Ground) | 0 |
| terrain:lab:platform | plat_lab (Lab Platform) | 0 |
| terrain:lab:wall | tex_lab_wall (Lab Wall) | 2 |
| terrain:space_station:ground | tex_space_station_ground (Space Station Ground) | 0 |
| terrain:space_station:platform | plat_space_station (Space Station Platform) | 0 |
| terrain:space_station:wall | tex_space_station_wall (Space Station Wall) | 2 |

## Player-facing text

Every string the model wrote, roughly in the order a player meets them (the pipeline's text dump). The engine's own instructions are in the stage tables above.

```
Tagline: Walk into a dead space station, power it deck by deck, and destroy the Hive Heart.
Synopsis: You are Ren Vasko, a station engineer sent alone to find out why Station Kestrel went silent. Light your torch, shoot creatures with the Plasma Cutter, and collect gear that opens the doors and shafts you passed earlier. Power each deck back on, beat the Vine Warden, and destroy the Hive Heart at the reactor before it spreads.
Goal: Defeat the Hive Heart in Reactor Core and shut down Station Kestrel's reactor.

## Intro
- Defeat the Hive Heart in Reactor Core to stop the Hive.
- First, talk to Chief Ida Mosk at the Command Deck in Docking Ring.
- Station Kestrel has gone silent, and the Hive is growing through its decks.

## Quests
* Destroy the Hive Heart (main) (starts by itself): Station Kestrel went silent and the Hive Heart in the Reactor Core is the cause.
    1. Talk to Chief Ida Mosk in the Docking Ring    [talk chief_ida_mosk]
    2. Defeat the Vine Warden in the Hydroponics Deck    [defeat vine_warden]
    3. Find the Jetpack in the Cargo Shaft    [collect jetpack]
    4. Find the Red Access Card in the Research Lab    [collect red_access_card]
    5. Reach the Core Bridge in the Reactor Core    [reach core_bridge]
    6. Defeat the Hive Heart in the Hive Chamber    [defeat hive_heart]
* Find the Crew Logs (starts by itself): The logs explain what happened on Station Kestrel.
    1. Collect 5 Crew Logs across Station Kestrel    [collect crew_log x5]

## Regions
* Banner: Docking Ring: talk to Chief Ida Mosk at the Command Deck. Crawlers patrol here.
    sign: East: Hydroponics Deck. Blue doors need the Blue Access Card. Tall shafts need Magnet Boots.
* Banner: Hydroponics Deck
* Banner: Cargo Shaft: Guard Turrets fire as you climb. Find the Jetpack at the top.
* Banner: Research Lab: Dr. Hale has the Red Access Card. Watch for Husks and Shellbacks.
* Banner: Reactor Core: the Hive Heart is here. Blinkers teleport next to you.

## Conversations
### Chief Ida Mosk (mentor, Docking Ring)
  entry [quest silence_of_kestrel done] -> ida_done
  entry [quest silence_of_kestrel active & flag met_ida is] -> ida_repeat
  entry [default] -> ida_first
  ida_first: Chief Ida Mosk: Engineer, defeat the Vine Warden on the Hydroponics Deck. It guards the Magnet Boots you need to climb. Switch the deck power on there.
  ida_two: Chief Ida Mosk: Power wakes the Hive, so be ready to fight. After that, go on to the Reactor Core and shut down the Hive Heart. I should have stayed with the crew.
  ida_repeat: Chief Ida Mosk: Engineer, the step is the same: defeat the Vine Warden on the Hydroponics Deck. Take the Magnet Boots from it. Then keep moving toward the Reactor Core.
  ida_done: Chief Ida Mosk: The Hive Heart is gone. Well done, Engineer. Station Kestrel is quiet again, and I can finally call home.
### Bolt (shopkeeper, Docking Ring) sells: Med Gel 10, Hull Plate 60
  entry [flag met_bolt is] -> bolt_repeat
  entry [default] -> bolt_first
  bolt_first: Bolt: Welcome to Bolt's Workshop, Boss! Med Gel heals you. A Hull Plate gives you more max health for good. Pay in Scrap!
  bolt_two: Bolt: Collect Scrap from fallen creatures and crates, then come back. Business is slow today, but I know it will pick up!
  bolt_repeat: Bolt: Back again, Boss! Med Gel heals you, and a Hull Plate adds max health. Pay in Scrap. Chief Ida Mosk has your next job: the Vine Warden.
### Dr. Hale (mystery, Research Lab)
  entry [flag hale_choice_made is] -> hale_after
  entry [default] -> hale_first
  hale_first: Dr. Hale: Engineer, head on to the Reactor Core next. You need the Red Access Card from Hale's Office to get through. I brought the Hive aboard. It was my mistake.
  hale_two: Dr. Hale: Husks slam the floor with shockwaves. Jump over them with the Jetpack, then shoot. Please, save a Hive sample before you destroy the Heart.
  hale_choice: Dr. Hale: Will you save a sample for my research?
      > "Agree to save the Hive sample" {set_flag chose_save_sample, set_flag hale_choice_made, give_item cutter_overcharge}
      > "Refuse to save the Hive sample" {set_flag chose_destroy_sample, set_flag hale_choice_made}
  hale_yes: Dr. Hale: Thank you, Engineer. Take the Cutter Overcharge. Hold fire to charge a strong shot. Use it on the Hive Heart.
  hale_no: Dr. Hale: I understand. Without the Hive's pull, the Hive Heart can no longer summon helpers. Find the Red Access Card in Hale's Office and go on.
  hale_after: Dr. Hale: Engineer, the Red Access Card opens the Reactor Core door. Beware the Husks: jump their shockwaves and shoot. Good luck.

## Items
- Magnet Boots (ability): Lets you wall jump up metal shafts. Use it to climb the Cargo Shaft. It is taken from the Vine Warden's chest.
- Jetpack (ability): Lets you double jump to reach high ledges. Find it in the Jetpack Locker at the top of the Cargo Shaft.
- Jetpack Fins (ability): Lets you glide over long reactor gaps. Use it on the Core Bridge in Reactor Core.
- Blue Access Card (key): Opens blue doors, including the way into the Cargo Shaft. Found in the Hydroponics Deck.
- Red Access Card (key): Opens the Reactor Core door. Found in the Research Lab, where Dr. Hale waits.
- Crew Log (collectible): Find all 5 Crew Logs to learn what happened on Kestrel. They are hidden across every deck.
- Scrap (currency): Currency. Spend it at Bolt's Workshop in Docking Ring on Med Gel and Hull Plates.
- Med Gel (heal): Restores your health. Buy it from Bolt for Scrap, and use it between fights.
- Hull Plate (upgrade): Adds permanent extra max health. Some are hidden behind ability gates; Bolt also sells one.
- Cutter Overcharge (weapon): A stronger charged shot for the Plasma Cutter. Dr. Hale gives it to you if you agree to save a Hive sample.

## Upgrades
- Hull Plate: Increases your maximum health.
- Cutter Tuning: Your shots hit harder.
- Thruster Coolant: You can dash again sooner.
- Armor Lining: You take less damage.

## Bosses
* Vine Warden, Guard of the Grow Tanks
    intro: You woke the Hive, Ren Vasko. I charge in straight lines. Dash sideways when I lower my head!
    phase 1 (charge, fan, summon): Shots come in a fan. Stand in a gap or dash through it.
    phase 2 (enrage, leap, aimed_burst): I am faster now. Watch my shadow and move before I land.
    defeat: The Vine Warden falls. The Magnet Boots are free. Use them to climb metal shafts.
* Hive Heart, Keeper of the Silent Core
    intro: The Hive Heart pulses in the Hive Chamber. Dash, jump and glide to dodge its shots. Shoot it when it opens.
    phase 1 (spiral, aimed_burst): Spinning streams of shots come at you. Move with the spin and keep a gap beside you.
    phase 2 (laser_sweep, wall): I am shielded. Destroy my Drifters to break the shield. Jump over the wall of shots at the gap.
    phase 3 (enrage, spikes, rain): Spikes rise after a glow. Step off the glowing floor. Keep moving under the rain.
    defeat: The Hive Heart bursts into dust. The reactor is quiet. Station Kestrel is yours, Ren.

## Toasts, banners and hints from rules and quests
- [rule flag_set hydro_power_on] banner: Power is on. The Hive wakes. Lurkers attack.
- [rule boss_phase vine_warden] banner: The Vine Warden is enraged. Keep dashing.
- [rule boss_phase hive_heart] banner: The Hive Heart is shielded. Dodge the lasers and wait.
- [rule enter_region reactor_core] toast: The Hive Heart cannot call minions. Fight it head on.
- [rule boss_defeated hive_heart] banner: The Hive Heart is destroyed. Station Kestrel is safe.
- [silence_of_kestrel stage 4] toast: The Core Hatch is open. Go to the Reactor Core.
- [silence_of_kestrel rewards] win: The Hive Heart is silent. Station Kestrel is safe.

## Endings
Win: You defeated the Hive Heart in Reactor Core and silenced Station Kestrel. Chief Ida Mosk can finally rest.
Lose: The Hive Heart overwhelmed you in Reactor Core. Dash out of its spiral attacks, and use Med Gel when your health runs low.

## What the comprehension tester saw
Title screen: "Hollow Orbit" - Walk into a dead space station, power it deck by deck, and destroy the Hive Heart.

Goal shown on the title screen: Defeat the Hive Heart in Reactor Core and shut down Station Kestrel's reactor.

Opening lines:
- Defeat the Hive Heart in Reactor Core to stop the Hive.
- First, talk to Chief Ida Mosk at the Command Deck in Docking Ring.
- Station Kestrel has gone silent, and the Hive is growing through its decks.

Quest log: "Destroy the Hive Heart"
- step 1: Talk to Chief Ida Mosk in the Docking Ring
- step 2: Defeat the Vine Warden in the Hydroponics Deck

Your first conversation (with Chief Ida Mosk):
Chief Ida Mosk: Engineer, defeat the Vine Warden on the Hydroponics Deck. It guards the Magnet Boots you need to climb. Switch the deck power on there.
Chief Ida Mosk: Power wakes the Hive, so be ready to fight. After that, go on to the Reactor Core and shut down the Hive Heart. I should have stayed with the crew.

```

