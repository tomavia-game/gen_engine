# Inspect: Shellbound

|  |  |
|---|---|
| kind | side-view regional (side_linear, side_hub, side_arena) |
| view / render / camera | side / 2d / (default) |
| genre (sheet) | metroidvania_lite |
| open family / size | - |
| seed (play page) | 1306962515 |
| difficulty / minutes | relaxed / 25 |
| mature / themes | false / - |
| game / job | x4xz2hjzcj79wbbg / wxiaghbqqydwg9r4 |
| cost | $1.12 |
| shipped balance | {"reef_eelet.damage":1.25,"puff_puffer.damage":1.25,"barnacle_spitter.damage":1.25,"shellback_crab.damage":1.25,"old_clacker.damage":0.77} |
| tagline | Pinch, toss and swap shells to reach far islands and wake the sleeping Lighthouse Whale. |
| goal | Defeat the Tangle Eel in Lighthouse Rock and wake the Lighthouse Whale. |

Prompt: A side-view adventure in one connected world of tide pools and sea caves. I am a hermit crab knight who finds new shells that give new moves: a spiral shell to dash, a conch to double jump, a nautilus to swim against currents. Old paths open as I find each shell. Help the tide-pool villagers, find the three Pearl Lanterns and wake the sleeping Lighthouse Whale at the end.

What the build changed:

- You asked for "You collect 3 Pearl Lanterns and bring them to the Lantern Altar"; no quest asks you to deliver something, because the playtest could not finish the game with it.
- A quest was cut to make the game playable: "Find 5 Tide Stars for Granny Kelpie".
- The way to "Echo Caves" no longer needs the dash: it was opened to make the game playable.
- The way to "Sunken Reef" no longer needs the swim: it was opened to make the game playable.
- "Tidewhistle Village" was made simpler to make the game playable: it is now one straight run instead of paths that branch from a hub.
- "Spiral Shallows" was made simpler to make the game playable: it lost 2 treasures.
- "Echo Caves" was made simpler to make the game playable: it lost a treasure and is now one straight run instead of a climb.
- "Sunken Reef" was made simpler to make the game playable: it lost its ambush and its treasure and is easier to get through.

## At a glance

- Verify now, static: NOT ok; 1 errors, 8 warnings, 0 code fixes it would apply.
- Verify now, full: NOT ok; 2 errors, 8 warnings; 4/4 playtests won; balance found {"reef_eelet.damage":1.25,"puff_puffer.damage":1.25,"barnacle_spitter.damage":1.25,"shellback_crab.damage":1.25,"old_clacker.damage":0.77} (shipped {"reef_eelet.damage":1.25,"puff_puffer.damage":1.25,"barnacle_spitter.damage":1.25,"shellback_crab.damage":1.25,"old_clacker.damage":0.77}).
- Plain-text issues: 0.
- World check: ok.
- Assets: 136 slots, 4 generated, 0 missing, 0 flagged (none).

## Verify, static only

119 ms. 

| severity | code | fixed | path | message | hint |
|---|---|---|---|---|---|
| error | checklist.fail |  | brief.checklist[5] | Brief requirement "You collect 3 Pearl Lanterns and bring them to the Lantern Altar." is not met: 0 deliver objectives (need 1). | Change the game so that has_objective deliver (n 1) holds, or revise the requirement. |
| warn | flag.unused |  | dialogues[0].nodes[1].choices[1].do[0] | Flag "chose_swift_charm" is set but nothing reads it, so it has no effect. | Use it in a dialogue start or choice condition, a gate or a rule, or remove the set_flag. |
| warn | flag.unused |  | rules[0].do[1] | Flag "dash_learned" is set but nothing reads it, so it has no effect. | Use it in a dialogue start or choice condition, a gate or a rule, or remove the set_flag. |
| warn | flag.unused |  | objects[11].flag | Flag "lanterns_placed" is set but nothing reads it, so it has no effect. | Use it in a dialogue start or choice condition, a gate or a rule, or remove the set_flag. |
| warn | item.unobtainable |  | items[8] | Nothing gives the player swift_charm: no treasure beat, chest, drop, shop, start item or give_item names it. | Name it in a treasure or secret beat ref, a drop, a shop or a give_item action, or delete it. |
| warn | item.unobtainable |  | items[9] | Nothing gives the player sea_snack: no treasure beat, chest, drop, shop, start item or give_item names it. | Name it in a treasure or secret beat ref, a drop, a shop or a give_item action, or delete it. |
| warn | progress.teach_order |  | regions[1].beats[5] | The teach beat for dash in spiral_shallows can be reached before the player has dash. | Put the dash source (treasure beat or grant) before this teach beat in spiral_shallows. |
| warn | progress.teach_order |  | regions[2].beats[3] | The teach beat for double_jump in echo_caves can be reached before the player has double_jump. | Put the double_jump source (treasure beat or grant) before this teach beat in echo_caves. |
| warn | progress.teach_order |  | regions[3].beats[1] | The teach beat for swim in sunken_reef can be reached before the player has swim. | Put the swim source (treasure beat or grant) before this teach beat in sunken_reef. |
| info | verify.playtests_skipped |  |  | No playtest stage ran, so ok reflects static checks only. |  |

## Verify, full (re-run now)

12816 ms. Plays with the spec's own numbers and auto-balances again (VerifyOptions takes no balance). 

| seed | skill | outcome | seconds | deaths | quests done | stuck |
|---|---|---|---|---|---|---|
| 1306962515 | mid | won | 463.5 | 0 | light_the_whale |  |
| 1306962515 | mid | won | 463.5 | 0 | light_the_whale |  |
| 1306962515 | mid | won | 291.2 | 0 | light_the_whale |  |
| 1306962515 | low | won | 816 | 1 | light_the_whale |  |

| severity | code | fixed | path | message | hint |
|---|---|---|---|---|---|
| error | checklist.fail |  | brief.checklist[5] | Brief requirement "You collect 3 Pearl Lanterns and bring them to the Lantern Altar." is not met: 0 deliver objectives (need 1). | Change the game so that has_objective deliver (n 1) holds, or revise the requirement. |
| error | inject.quest_stage |  | quests[0].stages[4] | From the situation where it begins, stage 5 of light_the_whale ("Find 3 Pearl Lanterns") did not complete: time; the player ended at region spiral_shallows at x 154.7, y 24.0. | Make the stage's target reachable from where the previous stage leaves the player. |
| warn | flag.unused |  | dialogues[0].nodes[1].choices[1].do[0] | Flag "chose_swift_charm" is set but nothing reads it, so it has no effect. | Use it in a dialogue start or choice condition, a gate or a rule, or remove the set_flag. |
| warn | flag.unused |  | rules[0].do[1] | Flag "dash_learned" is set but nothing reads it, so it has no effect. | Use it in a dialogue start or choice condition, a gate or a rule, or remove the set_flag. |
| warn | flag.unused |  | objects[11].flag | Flag "lanterns_placed" is set but nothing reads it, so it has no effect. | Use it in a dialogue start or choice condition, a gate or a rule, or remove the set_flag. |
| warn | item.unobtainable |  | items[8] | Nothing gives the player swift_charm: no treasure beat, chest, drop, shop, start item or give_item names it. | Name it in a treasure or secret beat ref, a drop, a shop or a give_item action, or delete it. |
| warn | item.unobtainable |  | items[9] | Nothing gives the player sea_snack: no treasure beat, chest, drop, shop, start item or give_item names it. | Name it in a treasure or secret beat ref, a drop, a shop or a give_item action, or delete it. |
| warn | progress.teach_order |  | regions[1].beats[5] | The teach beat for dash in spiral_shallows can be reached before the player has dash. | Put the dash source (treasure beat or grant) before this teach beat in spiral_shallows. |
| warn | progress.teach_order |  | regions[2].beats[3] | The teach beat for double_jump in echo_caves can be reached before the player has double_jump. | Put the double_jump source (treasure beat or grant) before this teach beat in echo_caves. |
| warn | progress.teach_order |  | regions[3].beats[1] | The teach beat for swim in sunken_reef can be reached before the player has swim. | Put the swim source (treasure beat or grant) before this teach beat in sunken_reef. |
| info | playtest.region_trivial |  | regions[3] | sunken_reef cost the mid-skill bot almost nothing (0% health in 95s). | Raise sunken_reef's difficulty or add a gauntlet or ambush beat if it should threaten the player. |
| info | balance.applied |  |  | Auto-balance multipliers: reef_eelet.damage x1.25, puff_puffer.damage x1.25, barnacle_spitter.damage x1.25, shellback_crab.damage x1.25. |  |
| info | human.balanced |  | bosses[0] | For the newcomer profile old_clacker was outside its time window (won by 100% of seeds, usual try 2, 43.6s); now health x1, damage x0.77: won by 100%, usual try 1, 50.5s. |  |

## Plain-text issues

_(none)_

## World

buildWorld(spec, 1306962515): 5 areas. Checker: ok.

| area | region | view | size | rooms | spawns |
|---|---|---|---|---|---|
| tidewhistle_village | tidewhistle_village | side | 246x40 | 0 | npc 2, object 7, pickup 7 |
| spiral_shallows | spiral_shallows | side | 260x40 | 0 | pickup 10, enemy 5, object 6 |
| echo_caves | echo_caves | side | 202x40 | 1 | enemy 8, pickup 4, npc 1, object 11, boss 1 |
| sunken_reef | sunken_reef | side | 88x43 | 0 | object 8, pickup 9, enemy 5 |
| lighthouse_rock | lighthouse_rock | side | 114x32 | 1 | npc 1, object 4, boss 1 |

## Regions

| region | layout / biome | difficulty | connections (gate) | enemies (weight) | boss | landmarks | beats |
|---|---|---|---|---|---|---|---|
| Tidewhistle Village (tidewhistle_village) START | side_linear / village | 1 | spiral_shallows, echo_caves, sunken_reef |  |  | grannys_tide_pool, pips_stall, the_far_lighthouse_view | intro > npc > platforming > shop > treasure > rest > landmark > treasure > treasure > exit |
| Spiral Shallows (spiral_shallows) | side_linear / beach | 3 | tidewhistle_village | pebble_snail 2, urchin_hopper 3, gull_diver 2 |  | spiral_shell_rock, first_lantern_pool | intro > platforming > gauntlet > rest > landmark > teach > hazards > landmark > treasure > exit |
| Echo Caves (echo_caves) | side_linear / crystal_cave | 4 | tidewhistle_village, sunken_reef [boss old_clacker] | barnacle_spitter 3, shellback_crab 3, urchin_hopper 1.5 | old_clacker | singing_conch_ledge, clackers_den | intro > npc > vertical > teach > landmark > gauntlet > rest > treasure > landmark > treasure > boss > exit |
| Sunken Reef (sunken_reef) | side_hub / underwater | 4 | tidewhistle_village, lighthouse_rock [items pearl_lantern x3], echo_caves | reef_eelet 3, puff_puffer 3, barnacle_spitter 1.5, shellback_crab 1 |  | old_wreck, current_gate | intro > teach > landmark > gauntlet > rest > secret > landmark > exit |
| Lighthouse Rock (lighthouse_rock) | side_arena / beach | 7 | sunken_reef | gull_diver 2.5, puff_puffer 2, reef_eelet 2, shellback_crab 1.5 | tangle_eel | lantern_altar, sleeping_whale | intro > npc > landmark > rest > landmark > boss |

## Quests

### Wake the Lighthouse Whale (light_the_whale)

main quest, starts by itself. The coast is dark until the Whale wakes and lights the sea.

| # | objective | stage text (model) | engine instruction | target | timer | fail |
|---|---|---|---|---|---|---|
| 1 | talk granny_kelpie | Talk to Granny Kelpie in Tidewhistle Village | Talk to Granny Kelpie at Granny's Tide Pool in Tidewhistle Village. | Granny Kelpie (tidewhistle_village 42,18) |  |  |
| 2 | collect spiral_shell | Find the Spiral Shell in Spiral Shallows | Open the Spiral Shell Chest in the Spiral Shallows to get the Spiral Shell. Take the exit at the right end of Tidewhistle Village. | the way to the Spiral Shallows (tidewhistle_village 234,20) |  |  |
| 3 | defeat old_clacker | Defeat Old Clacker in Echo Caves | Defeat Old Clacker in the Echo Caves. Take the exit at the right end of Tidewhistle Village. | the way to the Echo Caves (tidewhistle_village 239,20) |  |  |
| 4 | collect nautilus_shell | Find the Nautilus Shell in Echo Caves | Open the Nautilus Shell Chest in the Echo Caves to get the Nautilus Shell. Take the exit at the right end of Tidewhistle Village. | the way to the Echo Caves (tidewhistle_village 239,20) |  |  |
| 5 | collect pearl_lantern x3 | Find 3 Pearl Lanterns | Collect 3 Pearl Lanterns (0 of 3). 1 is in the Echo Caves. Take the exit at the right end of Tidewhistle Village. | the way to the Echo Caves (tidewhistle_village 239,20) |  |  |
| 6 | activate altar_lanterns | Use the Lantern Altar | Use the Lantern Altar in Lighthouse Rock. Take the exit at the right end of Tidewhistle Village. | the way to Lighthouse Rock (tidewhistle_village 246,22) |  |  |
| 7 | defeat tangle_eel | Defeat the Tangle Eel at Lighthouse Rock | Defeat the Tangle Eel in Lighthouse Rock. Take the exit at the right end of Tidewhistle Village. | the way to Lighthouse Rock (tidewhistle_village 246,22) |  |  |

## Bosses

| boss | title | region | toughness | movement | phases: attacks |
|---|---|---|---|---|---|
| Old Clacker (old_clacker) | Grump of the Echo Caves | echo_caves | 2 | stalk | 1 (to 50%): charge p2s2, slam p2s1; 2 (to 0%): sweep_melee p2s2, summon p2s2, charge p2s3 |
| Tangle Eel (tangle_eel) | Coil Around the Whale | lighthouse_rock | 2 | hover | 1 (to 66%): charge p2s2, dash_combo p2s2; 2 (to 33%): slam p2s2, wall p2s2; 3 (to 0%): rain p3s2, summon p2s2, dash_combo p3s3 |

## Enemies

| enemy | archetype | toughness / speed / power | element | faction | regions |
|---|---|---|---|---|---|
| Pebble Snail (pebble_snail) | walker | 1 / 1 / 1 | none |  | spiral_shallows |
| Urchin Hopper (urchin_hopper) | hopper | 2 / 2 / 2 | none |  | spiral_shallows, echo_caves |
| Gull Diver (gull_diver) | flyer | 2 / 3 / 2 | none |  | spiral_shallows, lighthouse_rock |
| Barnacle Spitter (barnacle_spitter) | turret | 2 / 1 / 2 | none |  | echo_caves, sunken_reef |
| Shellback Crab (shellback_crab) | shielded | 3 / 2 / 3 | none |  | echo_caves, sunken_reef, lighthouse_rock |
| Reef Eelet (reef_eelet) | ambusher | 2 / 3 / 3 | none |  | sunken_reef, lighthouse_rock |
| Puff Puffer (puff_puffer) | exploder | 1 / 2 / 3 | none |  | sunken_reef, lighthouse_rock |

## People

| npc | role | region | dialogue | shop | gives missions |
|---|---|---|---|---|---|
| Granny Kelpie (granny_kelpie) | mentor and quest giver | Tidewhistle Village | granny_kelpie_talk |  |  |
| Pip (pip) | shopkeeper | Tidewhistle Village | pip_talk | kelp_cake 5, heart_shell 30 |  |
| Coral (coral) | wandering friend | Echo Caves | coral_talk |  |  |
| Wilma (wilma) | lighthouse keeper | Lighthouse Rock | wilma_talk |  |  |

## Assets

136 slots, 4 generated, 0 missing, 0 flagged (none). Library manifest: library/manifest.json of this checkout. "text" is the pipeline's relevance of the asset to the slot's look tags (below 2 counts as poor); "best" the library's best by text alone.

### Flagged slots

_(none)_

### Other entity slots

| slot | for | asset | source | hue | text |
|---|---|---|---|---|---|
| player | Sir Pinch | chr_hermit_crab_knight (Hermit Crab Knight) | library |  | 9.5 |
| enemy:pebble_snail | Pebble Snail | enm_shell_snail (Shell Snail) | library |  | 7.2 |
| enemy:urchin_hopper | Urchin Hopper | gen:enemy:urchin_hopper (round purple sea urchin with sharp spines, tiny feet) | generated |  |  |
| enemy:gull_diver | Gull Diver | enm_harbor_gull (Harbor Gull) | library |  | 19.5 |
| enemy:barnacle_spitter | Barnacle Spitter | enm_giant_clam (Giant Clam) | library |  | 2 |
| enemy:shellback_crab | Shellback Crab | enm_barnacle_crab (Barnacle Crab) | library | -10 | 13.6 |
| enemy:reef_eelet | Reef Eelet | enm_moray_eel (Moray Eel) | library | 25 | 13 |
| enemy:puff_puffer | Puff Puffer | enm_pufferfish (Pufferfish) | library |  | 12.8 |
| boss:old_clacker | Old Clacker | bos_crab_king (Crab King) | library |  | 4.1 |
| boss:tangle_eel | Tangle Eel | bos_mist_serpent (Mist Serpent) | library | -20 | 10.5 |
| npc:granny_kelpie | Granny Kelpie | chr_turtle_guard (Turtle Guard) | library |  | 3.6 |
| npc:pip | Pip | npc_baker (Baker) | library |  | 3.4 |
| npc:coral | Coral | gen:npc:coral (young pale pink seahorse, curled tail, tiny yellow fins, bri) | generated |  |  |
| npc:wilma | Wilma | npc_seagull (Seagull) | library |  | 11.3 |
| item:spiral_shell | Spiral Shell | itm_spiral_shell (Spiral Shell) | library |  | 18.3 |
| item:conch_shell | Conch Shell | itm_conch_shell (Conch Shell) | library |  | 18.6 |
| item:nautilus_shell | Nautilus Shell | itm_nautilus_shell (Nautilus Shell) | library |  | 16 |
| item:pearl_lantern | Pearl Lantern | itm_lantern_relic (Lantern Relic) | library |  | 8.4 |
| item:sea_glass | Sea Glass | itm_glass_pane (Glass Pane) | library |  | 5.1 |
| item:kelp_cake | Kelp Cake | itm_cake_slice (Cake Slice) | library |  | 7.9 |
| item:tide_star | Tide Star | itm_gold_star (Gold Star) | library |  | 4.4 |
| item:heart_shell | Heart Shell | itm_conch_shell (Conch Shell) | library |  | 8.8 |
| item:swift_charm | Swift Charm | itm_glass_pane (Glass Pane) | library |  | 6.1 |
| item:sea_snack | Sea Snack | itm_conch_shell (Conch Shell) | library |  | 7.9 |
| weapon:claw_pinch | Claw Pinch | wpn_paw_claws (Paw Claws) | library |  | 8.4 |
| weapon:shell_toss | Shell Toss | gen:weapon:shell_toss (Shell Toss small spiral seashell, pink and cream, spinning i) | generated |  |  |

### World slots (110 unflagged)

| slot | asset | alts |
|---|---|---|
| portrait:player | chr_hermit_crab_knight (Hermit Crab Knight) | 0 |
| proj:barnacle_spitter | prj_water_bubble (Water Bubble) | 3 |
| proj:tangle_eel | prj_water_bubble (Water Bubble) | 3 |
| portrait:granny_kelpie | chr_turtle_guard (Turtle Guard) | 0 |
| portrait:pip | npc_baker (Baker) | 0 |
| portrait:coral | gen:npc:coral (young pale pink seahorse, curled tail, tiny yellow fins, bri) | 0 |
| portrait:wilma | npc_seagull (Seagull) | 0 |
| proj:shell_toss | prj_paper_dart (Paper Dart) | 3 |
| object:sign_village | prop_village_village_signpost (Village Signpost) | 2 |
| objtype:sign:village | obj_sign_wood (Wood Sign) | 2 |
| object:chest_spiral_shell | obj_chest_wood (Wood Chest) | 0 |
| objtype:chest:beach | obj_chest_wood (Wood Chest) | 0 |
| object:chest_lantern_one | obj_chest_wood (Wood Chest) | 0 |
| object:door_driftwood_wall | obj_door_wood (Wood Door) | 0 |
| objtype:door:village | obj_door_wood (Wood Door) | 0 |
| object:chest_village_star | obj_chest_wood (Wood Chest) | 0 |
| objtype:chest:village | obj_chest_wood (Wood Chest) | 0 |
| object:checkpoint_caves | obj_checkpoint_crypt (Bone Checkpoint) | 0 |
| objtype:checkpoint:crystal_cave | obj_checkpoint_crypt (Bone Checkpoint) | 0 |
| object:chest_conch_shell | obj_chest_crypt (Bone Chest) | 0 |
| objtype:chest:crystal_cave | obj_chest_crypt (Bone Chest) | 0 |
| object:chest_nautilus_shell | obj_chest_crypt (Bone Chest) | 0 |
| object:chest_lantern_two | obj_chest_crypt (Bone Chest) | 0 |
| object:portal_reef | obj_portal_tech (Metal Portal) | 0 |
| objtype:portal:underwater | obj_portal_tech (Metal Portal) | 0 |
| object:chest_lantern_three | obj_chest_tech (Metal Chest) | 0 |
| objtype:chest:underwater | obj_chest_tech (Metal Chest) | 0 |
| object:altar_lanterns | obj_altar_wood (Wood Altar) | 0 |
| objtype:altar:beach | obj_altar_wood (Wood Altar) | 0 |
| backdrop:beach:far | bg_beach_far (Beach Far Layer) | 0 |
| backdrop:beach:mid | bg_beach_mid (Beach Mid Layer) | 0 |
| backdrop:beach:near | bg_beach_near (Beach Near Layer) | 0 |
| backdrop:crystal_cave:far | bg_crystal_cave_far (Crystal Cave Far Layer) | 0 |
| backdrop:crystal_cave:mid | bg_crystal_cave_mid (Crystal Cave Mid Layer) | 0 |
| backdrop:crystal_cave:near | bg_crystal_cave_near (Crystal Cave Near Layer) | 0 |
| backdrop:underwater:far | bg_underwater_far (Underwater Far Layer) | 0 |
| backdrop:underwater:mid | bg_underwater_mid (Underwater Mid Layer) | 0 |
| backdrop:underwater:near | bg_underwater_near (Underwater Near Layer) | 0 |
| backdrop:village:far | bg_village_far (Village Far Layer) | 0 |
| backdrop:village:mid | bg_village_mid (Village Mid Layer) | 0 |
| backdrop:village:near | bg_village_near (Village Near Layer) | 0 |
| cap:beach | cap_beach (Beach Cap) | 0 |
| cap:crystal_cave | cap_crystal_cave (Crystal Cave Cap) | 0 |
| cap:underwater | cap_underwater (Underwater Cap) | 0 |
| cap:village | cap_village (Village Cap) | 0 |
| landmark:clackers_den | prop_poi_crystal_cave_mouth (Crystal Cave Mouth) | 11 |
| landmark:current_gate | prop_underwater_sunken_arch (Sunken Arch) | 11 |
| landmark:first_lantern_pool | prop_beach_tide_pool (Tide Pool) | 0 |
| landmark:grannys_tide_pool | prop_poi_healers_hut (Healer'S Hut) | 11 |
| landmark:lantern_altar | prop_stone_well_2 (Stone Well) | 11 |
| landmark:old_wreck | prop_underwater_sunken_arch (Sunken Arch) | 11 |
| landmark:pips_stall | prop_village_market_stall (Market Stall) | 0 |
| landmark:singing_conch_ledge | prop_crystal_cave_giant_geode (Giant Geode) | 11 |
| landmark:sleeping_whale | prop_poi_field_hospital_tent (Field Hospital Tent) | 11 |
| landmark:spiral_shell_rock | prop_beach_tide_rock (Tide Rock) | 3 |
| landmark:the_far_lighthouse_view | prop_poi_market_stall (Market Stall) | 11 |
| objtype:checkpoint:beach | obj_checkpoint_wood (Wood Checkpoint) | 0 |
| objtype:checkpoint:underwater | obj_checkpoint_tech (Metal Checkpoint) | 0 |
| objtype:checkpoint:village | obj_checkpoint_wood (Wood Checkpoint) | 0 |
| objtype:door:beach | obj_door_wood (Wood Door) | 0 |
| objtype:door:crystal_cave | obj_door_crypt (Bone Door) | 0 |
| objtype:door:underwater | obj_door_tech (Metal Door) | 0 |
| objtype:saw:beach | obj_saw_wood (Wood Saw) | 0 |
| objtype:sign:beach | obj_sign_wood (Wood Sign) | 2 |
| objtype:sign:crystal_cave | obj_sign_crypt (Bone Sign) | 2 |
| objtype:switch:underwater | obj_switch_tech (Metal Switch) | 0 |
| prop:beach:bush | prop_beach_beach_grass (Beach Grass) | 2 |
| prop:beach:container | prop_beach_barrel (Barrel) | 2 |
| prop:beach:hanging | prop_beach_fishing_net (Fishing Net) | 1 |
| prop:beach:light | prop_beach_beach_lantern (Beach Lantern) | 2 |
| prop:beach:rock | prop_beach_tide_rock (Tide Rock) | 2 |
| prop:beach:sign | prop_beach_beach_sign (Beach Sign) | 1 |
| prop:beach:small | prop_beach_crab (Crab) | 2 |
| prop:beach:structure | prop_beach_beach_hut (Beach Hut) | 11 |
| prop:beach:tall | prop_beach_tall_palm_pair (Tall Palm Pair) | 3 |
| prop:beach:wall | prop_mud_brick_wall (Mud-Brick Wall) | 2 |
| prop:crystal_cave:bush | prop_crystal_cave_crystal_cluster (Crystal Cluster) | 2 |
| prop:crystal_cave:furniture | prop_crystal_cave_crystal_table (Crystal Table) | 1 |
| prop:crystal_cave:hanging | prop_crystal_cave_crystal_stalactites (Crystal Stalactites) | 1 |
| prop:crystal_cave:light | prop_crystal_cave_crystal_lamp (Crystal Lamp) | 2 |
| prop:crystal_cave:rock | prop_crystal_cave_crystal_boulder (Crystal Boulder) | 2 |
| prop:crystal_cave:sign | prop_crystal_cave_crystal_marker (Crystal Marker) | 1 |
| prop:crystal_cave:small | prop_crystal_cave_crystal_shards (Crystal Shards) | 2 |
| prop:crystal_cave:tall | prop_crystal_cave_crystal_tree (Crystal Tree) | 2 |
| prop:crystal_cave:wall | prop_crystal_cave_crystal_vein (Crystal Vein) | 1 |
| prop:underwater:bush | prop_underwater_brain_coral (Brain Coral) | 2 |
| prop:underwater:container | prop_underwater_amphora (Amphora) | 2 |
| prop:underwater:light | prop_underwater_anglerfish_lamp (Anglerfish Lamp) | 2 |
| prop:underwater:sign | prop_underwater_buoy_marker (Buoy Marker) | 1 |
| prop:underwater:small | prop_underwater_sea_urchin (Sea Urchin) | 2 |
| prop:underwater:structure | prop_underwater_mer_shrine (Mer Shrine) | 3 |
| prop:underwater:tall | prop_underwater_coral_tower (Coral Tower) | 2 |
| prop:village:bush | prop_village_cottage_hedge (Cottage Hedge) | 2 |
| prop:village:container | prop_village_apple_barrel (Apple Barrel) | 2 |
| prop:village:hanging | prop_village_hanging_flower_basket (Hanging Flower Basket) | 1 |
| prop:village:light | prop_village_candle_window_lamp (Candle Window Lamp) | 2 |
| prop:village:rock | prop_village_hay_cart (Hay Cart) | 2 |
| prop:village:sign | prop_village_village_signpost (Village Signpost) | 1 |
| prop:village:small | prop_village_bucket (Bucket) | 2 |
| prop:village:structure | prop_village_village_tavern (Village Tavern) | 11 |
| prop:village:tall | prop_village_village_oak (Village Oak) | 2 |
| terrain:beach:ground | tex_beach_ground (Beach Ground) | 0 |
| terrain:beach:platform | plat_beach (Beach Platform) | 0 |
| terrain:crystal_cave:ground | tex_crystal_cave_ground (Crystal Cave Ground) | 0 |
| terrain:crystal_cave:platform | plat_crystal_cave (Crystal Cave Platform) | 0 |
| terrain:underwater:ground | tex_underwater_ground (Underwater Ground) | 0 |
| terrain:underwater:platform | plat_underwater (Underwater Platform) | 0 |
| terrain:underwater:wall | tex_underwater_wall (Underwater Wall) | 0 |
| terrain:village:ground | tex_village_ground (Village Ground) | 0 |
| terrain:village:platform | plat_village (Village Platform) | 0 |

Bundle slots the need list does not name (1): titlecard

## Player-facing text

Every string the model wrote, roughly in the order a player meets them (the pipeline's text dump). The engine's own instructions are in the stage tables above.

```
Tagline: Pinch, toss and swap shells to reach far islands and wake the sleeping Lighthouse Whale.
Synopsis: You are Sir Pinch, a tiny hermit crab knight who promised to wake the Lighthouse Whale. Swap shells to gain dash, double jump and swim, then open old paths through the village, caves and reef. Defeat Old Clacker, place 3 Pearl Lanterns and beat the Tangle Eel on Lighthouse Rock.
Goal: Defeat the Tangle Eel in Lighthouse Rock and wake the Lighthouse Whale.

## Intro
- The Lighthouse Whale is asleep and the coast is dark. Defeat the Tangle Eel in Lighthouse Rock and wake the Whale.
- Start in Tidewhistle Village. Talk to Granny Kelpie at Granny's Tide Pool.
- Without the Whale's light, the sea stays dark every night.

## Quests
* Wake the Lighthouse Whale (main) (starts by itself): The coast is dark until the Whale wakes and lights the sea.
    1. Talk to Granny Kelpie in Tidewhistle Village    [talk granny_kelpie]
    2. Find the Spiral Shell in Spiral Shallows    [collect spiral_shell]
    3. Defeat Old Clacker in Echo Caves    [defeat old_clacker]
    4. Find the Nautilus Shell in Echo Caves    [collect nautilus_shell]
    5. Find 3 Pearl Lanterns    [collect pearl_lantern x3]
    6. Use the Lantern Altar    [activate altar_lanterns]
    7. Defeat the Tangle Eel at Lighthouse Rock    [defeat tangle_eel]

## Regions
* Banner: Tidewhistle Village: talk to Granny Kelpie, or buy Kelp Cakes from Pip.
    sign: East: Spiral Shallows. Find 3 Pearl Lanterns to open Lighthouse Rock.
* Banner: Spiral Shallows: Find the Spiral Shell here to learn dash.
* Banner: Echo Caves: beat Old Clacker at Clacker's Den to win the Nautilus Shell.
* Banner: Sunken Reef: swim the currents and watch for Reef Eelets and Puff Puffers.
* Banner: Lighthouse Rock: beat the Tangle Eel to wake the Lighthouse Whale.

## Conversations
### Granny Kelpie (mentor and quest giver, Tidewhistle Village)
  entry [quest light_the_whale done] -> after
  entry [flag met_granny not] -> first
  entry [default] -> repeat
  first: Granny Kelpie: Find the Spiral Shell in the Spiral Shallows, little knight. Then find 3 Pearl Lanterns to wake the Lighthouse Whale.
      {advance_quest light_the_whale}
  gift: Granny Kelpie: Take one gift before you go. I once sang the Whale to sleep, and I miss its light.
      > "Take the Heart Shell" {set_flag chose_heart_shell, grant_upgrade heart_shell_up}
      > "Go on." {set_flag chose_swift_charm, grant_upgrade swift_charm_up}
  thanks: Granny Kelpie: Good choice. The Spiral Shallows are east of the village. Be safe.
  repeat: Granny Kelpie: Find the Spiral Shell in the Spiral Shallows, little knight.
  after: Granny Kelpie: The Whale is awake and the coast glows. Thank you, little knight.
### Pip (shopkeeper, Tidewhistle Village) sells: Kelp Cake 5, Heart Shell 30
  entry [flag met_pip not] -> first
  entry [default] -> repeat
  first: Pip: Boss, I sell Kelp Cakes and Heart Shells for Sea Glass! A Kelp Cake heals you in a pinch. A Heart Shell adds one heart.
  joke: Pip: Deep water? Not scared. I just like dry feet.
  repeat: Pip: Boss, Kelp Cakes heal you and Heart Shells add a heart. Pay in Sea Glass. Your next step is the Spiral Shallows.
### Coral (wandering friend, Echo Caves)
  entry [flag met_coral is] -> after
  entry [default] -> first
  first: Coral: Sir Pinch, Shellback Crabs have big front shells! Dash behind them to pinch. Head on to the Sunken Reef next; defeat Old Clacker to get through.
  after: Coral: Sir Pinch, Old Clacker blocks the way to the Sunken Reef. Dash through his charge and jump his shockwaves. Shellback Crabs: dash behind them.
### Wilma (lighthouse keeper, Lighthouse Rock)
  entry [flag met_wilma is] -> after
  entry [default] -> first
  first: Wilma: The Tangle Eel waits here in Lighthouse Rock, wrapped around the Whale. Place the 3 Pearl Lanterns at the Lantern Altar, crab. Be ready.
  hopper: Wilma: Urchin Hoppers bounce here too. Pinch them from the side, not from above. They are spiky, like my mood.
  after: Wilma: Put the 3 Pearl Lanterns on the Lantern Altar, then beat the Tangle Eel. Pinch Urchin Hoppers from the side, crab.

## Items
- Spiral Shell (ability): Grants dash. Use it to break through Driftwood Walls and reach paths you already saw. Found in Spiral Shallows.
- Conch Shell (ability): Grants double jump. Use it to reach high ledges in Echo Caves and back in Tidewhistle Village.
- Nautilus Shell (ability): Grants swim. Use it to cross deep water and currents in the Sunken Reef. Won at Clacker's Den.
- Pearl Lantern (quest): Quest item. Find 3 and place them on the Lantern Altar in Lighthouse Rock to open the way to the Whale.
- Sea Glass (currency): Currency. Spend it at Pip's Stall in Tidewhistle Village on Kelp Cakes and the Heart Shell.
- Kelp Cake (consumable): Eat it to heal. Buy it from Pip for Sea Glass.
- Tide Star (collectible): Find all 8 Tide Stars and bring them to Granny Kelpie for a reward. Some hide behind shell paths.
- Heart Shell (upgrade): Adds one heart of max health. Buy it from Pip for Sea Glass, or find it in Tidewhistle Village and the Sunken Reef.
- Swift Charm (upgrade): Upgrade that makes your dash faster. Granny Kelpie can offer it as an alternative to the Heart Shell.
- Sea Snack (heal): Heals you. Found in the caves and reef.

## Upgrades
- Heart Shell: Adds one heart of max health.
- Swift Charm: Your dash is ready sooner.
- Sharp Claw: Your pinch and toss do more damage.
- Thick Shell: You take less damage.

## Bosses
* Old Clacker, Grump of the Echo Caves
    intro: I am Old Clacker, and this is my den! Dash through my charge. Jump over my shockwaves!
    phase 1 (charge, slam): My claws shake the floor. Jump when I rise up!
    phase 2 (sweep_melee, summon, charge): Crabs, help me! Dash behind a Shellback Crab to pinch it.
    defeat: You win, little knight. The Nautilus Shell is yours now. Use it to swim.
* Tangle Eel, Coil Around the Whale
    intro: I am the Tangle Eel. I will not let go of the Whale! Dash through my charge.
    phase 1 (charge, dash_combo): I dash in quick bursts. Dash through each one!
    phase 2 (slam, wall): My waves cross the sand. Double jump over them!
    phase 3 (rain, summon, dash_combo): Eelets, come out! Keep moving and toss your shell at them.
    defeat: The Tangle Eel lets go. The Lighthouse Whale is free and the sea lights up.

## Toasts, banners and hints from rules and quests
- [rule item_collected spiral_shell] toast: You learned Dash. Go back to the Driftwood Wall in Tidewhistle Village.
- [rule item_collected conch_shell] toast: You learned Double Jump. Jump again in the air to reach high ledges.
- [rule item_collected nautilus_shell] toast: You learned Swim. Dive into deep water to reach Sunken Reef.
- [rule boss_phase old_clacker] banner: Old Clacker calls Shellback Crabs. Dash behind them to pinch.
- [rule flag_set chose_heart_shell] toast: Granny Kelpie gave you a Heart Shell. You have one more heart.
- [light_the_whale stage 2] toast: You can dash. Dash through Driftwood Walls.
- [light_the_whale stage 4] toast: You can swim. Go to Sunken Reef.
- [light_the_whale rewards] win: The Whale wakes and the sea glows with light.

## Endings
Win: You defeated the Tangle Eel on Lighthouse Rock. The Lighthouse Whale wakes and the sea glows again.
Lose: The Tangle Eel knocked you out. Dodge its charges with a dash, then jump its waves, and try again.

## What the comprehension tester saw
Title screen: "Shellbound" - Pinch, toss and swap shells to reach far islands and wake the sleeping Lighthouse Whale.

Goal shown on the title screen: Defeat the Tangle Eel in Lighthouse Rock and wake the Lighthouse Whale.

Opening lines:
- The Lighthouse Whale is asleep and the coast is dark. Defeat the Tangle Eel in Lighthouse Rock and wake the Whale.
- Start in Tidewhistle Village. Talk to Granny Kelpie at Granny's Tide Pool.
- Without the Whale's light, the sea stays dark every night.

Quest log: "Wake the Lighthouse Whale"
- step 1: Talk to Granny Kelpie in Tidewhistle Village
- step 2: Find the Spiral Shell in Spiral Shallows

Your first conversation (with Granny Kelpie):
Granny Kelpie: Find the Spiral Shell in the Spiral Shallows, little knight. Then find 3 Pearl Lanterns to wake the Lighthouse Whale.
Granny Kelpie: Take one gift before you go. I once sang the Whale to sleep, and I miss its light.
(Your choices: "Take the Heart Shell" / "Go on.")
Granny Kelpie: Good choice. The Spiral Shallows are east of the village. Be safe.

```

