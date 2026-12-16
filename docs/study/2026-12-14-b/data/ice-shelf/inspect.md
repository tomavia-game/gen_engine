# Inspect: Last Light Ice

|  |  |
|---|---|
| kind | open world (survival) |
| view / render / camera | top / 3d / first |
| genre (sheet) | survival_sandbox |
| open family / size | survival / M |
| seed (play page) | 744819327 |
| difficulty / minutes | standard / 30 |
| mature / themes | false / - |
| game / job | aga5muf6ksydf9gb / ddw7mumvp6f99e34 |
| cost | $1.42 |
| shipped balance | {"night_bear.hp":1.5} |
| tagline | Gather scrap, craft tools and fight through the ice to raise the Radio Mast before the long night. |
| goal | Defeat the Night Bear at Storm Peak, then talk to Radio Voice at the Radio Mast. |

Prompt: A survival game on an arctic ice shelf. My research ship has sunk and I am alone. Gather driftwood, ice and scrap from the wreck, craft tools, build a shelter that keeps me warm at night, fish through the ice and hunt for food, and finally repair the radio mast on the far ridge to call for rescue before the long night comes.

What the build changed:

- "Crack the Ice Wall" was made simpler to be playable: Gather 4 Scrap Metal from Wreck Scrap; Make the Salvage Pick at the Workbench; Reach the Ice Wall Gate in Crevasse Hills; Defeat 3 Tusk Chargers at the Ice Wall Gate.
- "Into Coil Cave" was made simpler to be playable: Talk to Gus at the Ice Wall Gate; Defeat 2 Snow Lurkers on the path to Coil Cave; Reach Coil Cave in Crevasse Hills; Talk to Mika in Coil Cave; Defeat 2 Ice Stalkers in Coil Cave.
- "Forge a New Coil" was made simpler to be playable: Escort Mika to Camp Clearing; Mine 6 Copper Ore in Crevasse Hills; Mine 4 Iron Ore in Crevasse Hills; Make the Mast Coil at the Scrap Furnace; Talk to Mika at Camp Clearing.
- The way to "Mast Ridge" no longer needs the Mast Coil: it was opened to make the game playable.
- The way to "Storm Peak" no longer waits for a switch or a choice: it was opened to make the game playable.

## At a glance

- Verify now, static: ok; 0 errors, 14 warnings, 0 code fixes it would apply.
- Verify now, full: ok; 0 errors, 25 warnings; 10/10 playtests won; balance found {"night_bear.hp":1.5} (shipped {"night_bear.hp":1.5}).
- Plain-text issues: 1 (text.no_verb).
- World check: 1 issues (seal).
- Mission plan: a winning path; 10 missions on it.
- Assets: 173 slots, 1 generated, 0 missing, 1 flagged (poor match 1).

## Verify, static only

1713 ms. 

| severity | code | fixed | path | message | hint |
|---|---|---|---|---|---|
| warn | dialogue.unreachable_node |  | dialogues[0].nodes[2] | Node scrap_active of tomas_hale_talk is never reached from a start or another node. | Link to "scrap_active" from a node's next or a choice, add it as a start, or delete it. |
| warn | dialogue.unreachable_node |  | dialogues[0].nodes[3] | Node walls_offer of tomas_hale_talk is never reached from a start or another node. | Link to "walls_offer" from a node's next or a choice, add it as a start, or delete it. |
| warn | dialogue.unreachable_node |  | dialogues[0].nodes[4] | Node walls_active of tomas_hale_talk is never reached from a start or another node. | Link to "walls_active" from a node's next or a choice, add it as a start, or delete it. |
| warn | dialogue.unreachable_node |  | dialogues[0].nodes[5] | Node holes_offer of tomas_hale_talk is never reached from a start or another node. | Link to "holes_offer" from a node's next or a choice, add it as a start, or delete it. |
| warn | flag.unused |  | quests[1].rewards[0] | Flag "home_secured" is set but nothing reads it, so it has no effect. | Use it in a dialogue start or choice condition, a gate or a rule, or remove the set_flag. |
| warn | flag.unused |  | quests[3].rewards[0] | Flag "heard_radio" is set but nothing reads it, so it has no effect. | Use it in a dialogue start or choice condition, a gate or a rule, or remove the set_flag. |
| warn | flag.unused |  | quests[5].rewards[0] | Flag "pip_tamed" is set but nothing reads it, so it has no effect. | Use it in a dialogue start or choice condition, a gate or a rule, or remove the set_flag. |
| warn | flag.unused |  | quests[6].rewards[1] | Flag "ice_wall_open" is set but nothing reads it, so it has no effect. | Use it in a dialogue start or choice condition, a gate or a rule, or remove the set_flag. |
| warn | flag.unused |  | quests[7].rewards[0] | Flag "coil_cave_done" is set but nothing reads it, so it has no effect. | Use it in a dialogue start or choice condition, a gate or a rule, or remove the set_flag. |
| warn | flag.unused |  | quests[9].rewards[1] | Flag "mast_ridge_open" is set but nothing reads it, so it has no effect. | Use it in a dialogue start or choice condition, a gate or a rule, or remove the set_flag. |
| warn | flag.unused |  | quests[10].rewards[0] | Flag "mast_repaired" is set but nothing reads it, so it has no effect. | Use it in a dialogue start or choice condition, a gate or a rule, or remove the set_flag. |
| warn | flag.unused |  | quests[10].rewards[1] | Flag "storm_peak_open" is set but nothing reads it, so it has no effect. | Use it in a dialogue start or choice condition, a gate or a rule, or remove the set_flag. |
| warn | flag.unused |  | dialogues[2].nodes[3].choices[1].do[0] | Flag "chose_leave_brann" is set but nothing reads it, so it has no effect. | Use it in a dialogue start or choice condition, a gate or a rule, or remove the set_flag. |
| warn | text.no_verb |  | quests[5].stages[1].text | Stage line "Tame an animal" does not start with a verb. | Start with a verb and name the target. |
| info | verify.playtests_skipped |  |  | No playtest stage ran, so ok reflects static checks only. |  |

## Verify, full (re-run now)

37804 ms. Plays with the spec's own numbers and auto-balances again (VerifyOptions takes no balance). 

| seed | skill | outcome | seconds | deaths | quests done | stuck |
|---|---|---|---|---|---|---|
| 744819327 | mid | won | 17.6 | 0 | scrap_and_driftwood |  |
| 744819327 | mid | won | 68.6 | 0 | walls_before_dark |  |
| 744819327 | mid | won | 71.6 | 0 | holes_in_the_ice |  |
| 744819327 | mid | won | 83.4 | 0 | the_frozen_wreck |  |
| 744819327 | mid | won | 46.8 | 0 | a_friend_for_fish |  |
| 744819327 | mid | won | 55.5 | 0 | crack_the_ice_wall |  |
| 744819327 | mid | won | 36.2 | 0 | into_coil_cave |  |
| 744819327 | mid | won | 177.9 | 0 | forge_a_new_coil |  |
| 744819327 | mid | won | 86 | 0 | raise_the_mast |  |
| 744819327 | mid | won | 306 | 0 | call_before_dark |  |

| severity | code | fixed | path | message | hint |
|---|---|---|---|---|---|
| warn | dialogue.unreachable_node |  | dialogues[0].nodes[2] | Node scrap_active of tomas_hale_talk is never reached from a start or another node. | Link to "scrap_active" from a node's next or a choice, add it as a start, or delete it. |
| warn | dialogue.unreachable_node |  | dialogues[0].nodes[3] | Node walls_offer of tomas_hale_talk is never reached from a start or another node. | Link to "walls_offer" from a node's next or a choice, add it as a start, or delete it. |
| warn | dialogue.unreachable_node |  | dialogues[0].nodes[4] | Node walls_active of tomas_hale_talk is never reached from a start or another node. | Link to "walls_active" from a node's next or a choice, add it as a start, or delete it. |
| warn | dialogue.unreachable_node |  | dialogues[0].nodes[5] | Node holes_offer of tomas_hale_talk is never reached from a start or another node. | Link to "holes_offer" from a node's next or a choice, add it as a start, or delete it. |
| warn | flag.unused |  | quests[1].rewards[0] | Flag "home_secured" is set but nothing reads it, so it has no effect. | Use it in a dialogue start or choice condition, a gate or a rule, or remove the set_flag. |
| warn | flag.unused |  | quests[3].rewards[0] | Flag "heard_radio" is set but nothing reads it, so it has no effect. | Use it in a dialogue start or choice condition, a gate or a rule, or remove the set_flag. |
| warn | flag.unused |  | quests[5].rewards[0] | Flag "pip_tamed" is set but nothing reads it, so it has no effect. | Use it in a dialogue start or choice condition, a gate or a rule, or remove the set_flag. |
| warn | flag.unused |  | quests[6].rewards[1] | Flag "ice_wall_open" is set but nothing reads it, so it has no effect. | Use it in a dialogue start or choice condition, a gate or a rule, or remove the set_flag. |
| warn | flag.unused |  | quests[7].rewards[0] | Flag "coil_cave_done" is set but nothing reads it, so it has no effect. | Use it in a dialogue start or choice condition, a gate or a rule, or remove the set_flag. |
| warn | flag.unused |  | quests[9].rewards[1] | Flag "mast_ridge_open" is set but nothing reads it, so it has no effect. | Use it in a dialogue start or choice condition, a gate or a rule, or remove the set_flag. |
| warn | flag.unused |  | quests[10].rewards[0] | Flag "mast_repaired" is set but nothing reads it, so it has no effect. | Use it in a dialogue start or choice condition, a gate or a rule, or remove the set_flag. |
| warn | flag.unused |  | quests[10].rewards[1] | Flag "storm_peak_open" is set but nothing reads it, so it has no effect. | Use it in a dialogue start or choice condition, a gate or a rule, or remove the set_flag. |
| warn | flag.unused |  | dialogues[2].nodes[3].choices[1].do[0] | Flag "chose_leave_brann" is set but nothing reads it, so it has no effect. | Use it in a dialogue start or choice condition, a gate or a rule, or remove the set_flag. |
| warn | text.no_verb |  | quests[5].stages[1].text | Stage line "Tame an animal" does not start with a verb. | Start with a verb and name the target. |
| warn | world.check |  | regions[0] | The world check flags seal in open: mast_ridge reachable with its gates closed at 111,194. | Usually a generator limit; if a playtest also stalls there, simplify the beats of open near that spot. |
| warn | world.shop_unaffordable |  | npcs[0].shop[0].price | tomas_hale sells seal_meat for 20 credits, but the player never holds more than 0 credits in this world, and nothing drops more. | Lower the price to 0 or less, or give an enemy a credits drop. |
| warn | world.shop_unaffordable |  | npcs[0].shop[1].price | tomas_hale sells driftwood for 20 credits, but the player never holds more than 0 credits in this world, and nothing drops more. | Lower the price to 0 or less, or give an enemy a credits drop. |
| warn | world.shop_unaffordable |  | npcs[0].shop[2].price | tomas_hale sells flare_ammo for 20 credits, but the player never holds more than 0 credits in this world, and nothing drops more. | Lower the price to 0 or less, or give an enemy a credits drop. |
| warn | world.shop_unaffordable |  | npcs[0].shop[3].price | tomas_hale sells warm_parka_liner for 60 credits, but the player never holds more than 0 credits in this world, and nothing drops more. | Lower the price to 0 or less, or give an enemy a credits drop. |
| warn | world.shop_unaffordable |  | npcs[0].shop[4].price | tomas_hale sells fish_rod for 60 credits, but the player never holds more than 0 credits in this world, and nothing drops more. | Lower the price to 0 or less, or give an enemy a credits drop. |
| warn | world.shop_unaffordable |  | npcs[0].shop[5].price | tomas_hale sells fire_bomb_item for 150 credits, but the player never holds more than 0 credits in this world, and nothing drops more. | Lower the price to 0 or less, or give an enemy a credits drop. |
| warn | world.shop_unaffordable |  | npcs[0].shop[6].price | tomas_hale sells heal_tea for 60 credits, but the player never holds more than 0 credits in this world, and nothing drops more. | Lower the price to 0 or less, or give an enemy a credits drop. |
| warn | world.shop_unaffordable |  | npcs[4].shop[0].price | sela sells raw_fish for 20 credits, but the player never holds more than 0 credits in this world, and nothing drops more. | Lower the price to 0 or less, or give an enemy a credits drop. |
| warn | world.shop_unaffordable |  | npcs[4].shop[1].price | sela sells fish_rod for 60 credits, but the player never holds more than 0 credits in this world, and nothing drops more. | Lower the price to 0 or less, or give an enemy a credits drop. |
| warn | playtest.open_stage_unplayed |  | quests[3].stages[2] | Mission "The Frozen Wreck" (the_frozen_wreck), stage 3 "Collect 2 Seal Meat near the Frozen Wreck" (collect seal_meat) passed in the moment it began (seed 744819327): the player never plays it. | Drop the stage, or ask for something the player has not done yet: a talk that is not to the mission's own giver right after taking it, a place the mission has not just been at, a pursuit that is on when the stage begins. |
| info | balance.applied |  |  | Auto-balance multipliers (open-world bosses): night_bear.hp x1.5. |  |

## Plain-text issues

| code | path | message | hint |
|---|---|---|---|
| text.no_verb | quests[5].stages[1].text | Stage line "Tame an animal" does not start with a verb. | Start with a verb and name the target. |

## World

buildWorld(spec, 744819327): 5 areas. Checker: issues below.

|  |  |
|---|---|
| size | 256 x 256 |
| districts | 4 |
| pois | 9 |
| poiKinds | {"home":1,"ruin":2,"shop":1,"fishing":1,"landmark":1,"cave":1,"tower":1,"lair":1} |
| buildings | 4 |
| roads | 215 |
| interiors | 4 |
| climbs | 0 |
| secrets | 31 |

| area | region | view | size | rooms | spawns |
|---|---|---|---|---|---|
| open | wreck_shore | top | 256x256 | 0 | object 15, npc 5 |
| int_sunken_ship_bow | wreck_shore | top | 14x10 | 0 | object 1 |
| int_tomass_sled_shop | wreck_shore | top | 16x12 | 0 | npc 1, object 1 |
| int_frozen_wreck | drift_fields | top | 14x10 | 0 | npc 1, object 1 |
| storm_peak | storm_peak | top | 49x56 | 1 | object 3, boss 1 |

World checker issues:

| area | kind | what |
|---|---|---|
| open | seal | mast_ridge reachable with its gates closed at 111,194 |

Open-world reach: 20835 tiles reachable with every gate closed, 47966 with gates opened.

Block supply against estimated demand:

| item | supply | demand |
|---|---|---|
| copper_ore | 440 | 20 |
| driftwood | 2160 | 49 |
| ice_chunk | 3020 | 12 |
| iron_ore | 388 | 20 |
| plant_fibre | 2180 | 17 |
| scrap_metal | 940 | 18 |
| snow_berries | 436 | 1 |

## Districts

| region | layout / biome | difficulty | connections (gate) | enemies (weight) | boss | landmarks | district |
|---|---|---|---|---|---|---|---|
| Wreck Shore (wreck_shore) START | top_open / snow | 1 | drift_fields | frost_wisp 2 night |  | camp_clearing, sunken_ship_bow, tomass_sled_shop | shore, density 2, traffic 0, peds 0, safe |
| Drift Fields (drift_fields) | top_open / snow | 3 | wreck_shore, crevasse_hills [tool pick x2] | ice_stalker 3, frost_wisp 2 night |  | fishing_holes, frozen_wreck | wilds, density 2, traffic 0, peds 0 |
| Crevasse Hills (crevasse_hills) | top_open / mountain | 5 | drift_fields, mast_ridge [quest forge_a_new_coil] | tusk_charger 3, snow_lurker 2, ice_stalker 2 night |  | ice_wall_gate, coil_cave | highlands, density 3, traffic 0, peds 0 |
| Mast Ridge (mast_ridge) | top_open / mountain | 7 | crevasse_hills, storm_peak [quest raise_the_mast] | ice_spitter 3, snow_lurker 2, tusk_charger 2, frost_wisp 2 night |  | radio_mast | wasteland, density 1, traffic 0, peds 0 |
| Storm Peak (storm_peak) | top_arena / snow | 8 | mast_ridge | tusk_charger 3, snow_lurker 1.5, ice_spitter 1.5 | night_bear | beacon_hollow |  |

## Missions and quests

Mission plan: won (paced); order: scrap_and_driftwood > walls_before_dark > holes_in_the_ice > the_frozen_wreck > a_friend_for_fish > crack_the_ice_wall > into_coil_cave > forge_a_new_coil > raise_the_mast > call_before_dark.

### Scrap and Driftwood (scrap_and_driftwood)

story mission, act 1, from Tomas Hale, reward tier 1. Gather driftwood and scrap at the Sunken Ship Bow, then build a Workbench at Camp Clearing. Tomas gives you the Ice Axe.

| # | objective | stage text (model) | engine instruction | target | timer | fail |
|---|---|---|---|---|---|---|
| 1 | gather driftwood x4 | Gather 4 Driftwood at the Sunken Ship Bow | Chop 4 Driftwood on Wreck Shore. | a Driftwood Pile (open 93,32) |  |  |
| 2 | gather scrap_metal x3 | Gather 3 Scrap Metal at the Sunken Ship Bow | Mine 3 Scrap Metal on Wreck Shore. | a Wreck Scrap (open 108,49) |  |  |
| 3 | build workbench -> camp_clearing | Build a Workbench at Camp Clearing | Place the Workbench at Camp Clearing. | Camp Clearing (open 106,60) |  |  |

### Walls Before Dark (walls_before_dark)

story mission, act 1, from Tomas Hale, reward tier 1, requires quest scrap_and_driftwood. Gather 6 Driftwoods on Wreck Shore. Build Plank Walls, Torches and a bed at Camp Clearing before night. Home becomes a safe place to sleep and Frost Wisps stay away.

| # | objective | stage text (model) | engine instruction | target | timer | fail |
|---|---|---|---|---|---|---|
| 1 | gather driftwood x6 | Gather 6 Driftwood near Camp Clearing | Chop 6 Driftwood on Wreck Shore. | a Driftwood Pile (open 93,32) |  |  |
| 2 | build plank_wall -> camp_clearing x4 | Build 4 Plank Walls at Camp Clearing | Place 4 Plank Walls at Camp Clearing. | Camp Clearing (open 106,60) |  |  |
| 3 | build torch -> camp_clearing x2 | Build 2 Torches at Camp Clearing | Place 2 Torches at Camp Clearing. | Camp Clearing (open 106,60) |  |  |
| 4 | survive  x40 | Survive the first night at Camp Clearing | Survive for 40 seconds. |  |  |  |

### Holes in the Ice (holes_in_the_ice)

story mission, act 1, from Tomas Hale, reward tier 2, requires quest walls_before_dark. Reach the Fishing Holes in the Drift Fields, find 3 Seal Meat at Tomas's Sled Shop, then talk to Tomas Hale at Tomas's Sled Shop. Then decide whether to share with Tomas.

| # | objective | stage text (model) | engine instruction | target | timer | fail |
|---|---|---|---|---|---|---|
| 1 | reach fishing_holes | Reach the Fishing Holes in Drift Fields | Reach the Fishing Holes in the Drift Fields. | the Fishing Holes (open 173,81) |  |  |
| 2 | defeat ice_stalker x2 | Defeat 2 Ice Stalkers near the Fishing Holes | Defeat 2 Ice Stalkers in the Drift Fields (0 of 2). | an Ice Stalker (open 173,79) |  |  |
| 3 | collect seal_meat x3 | Collect 3 Seal Meat from the Drift Fields | Collect 3 Seal Meat (0 of 3). Collect 3 more Seal Meat. 0 are in the Drift Fields. | a Seal Meat (open 173,81) |  |  |
| 4 | talk tomas_hale | Talk to Tomas Hale at Tomas's Sled Shop | Talk to Tomas Hale in Tomas's Sled Shop on Wreck Shore. | Tomas's Sled Shop (open 91,38) |  |  |

### The Frozen Wreck (the_frozen_wreck)

story mission, act 1, from Tomas Hale, reward tier 2, requires quest holes_in_the_ice. Hunt seals near the Frozen Wreck with the Flare Gun, cook Seal Meat at camp and meet Brann. You get cooked food and the radio news.

| # | objective | stage text (model) | engine instruction | target | timer | fail |
|---|---|---|---|---|---|---|
| 1 | reach frozen_wreck | Reach the Frozen Wreck in Drift Fields | Reach the Frozen Wreck in the Drift Fields. | the Frozen Wreck (open 188,26) |  |  |
| 2 | talk brann | Talk to Brann at the Frozen Wreck | Talk to Brann in the Frozen Wreck in the Drift Fields. | the Frozen Wreck (open 188,26) |  |  |
| 3 | collect seal_meat x2 | Collect 2 Seal Meat near the Frozen Wreck | Collect 2 Seal Meat (0 of 2). Collect 2 more Seal Meat. 0 are in the Drift Fields. | a Seal Meat (open 188,27) |  |  |
| 4 | reach camp_clearing | Reach Camp Clearing to cook your Seal Meat | Reach Camp Clearing on Wreck Shore. | Camp Clearing (open 106,60) |  |  |
| 5 | talk tomas_hale | Talk to Tomas Hale at Tomas's Sled Shop | Talk to Tomas Hale in Tomas's Sled Shop on Wreck Shore. | Tomas's Sled Shop (open 91,38) |  |  |

### Lost Journal Pages (a1_lost_journal_pages)

side mission, act 1, from place sunken_ship_bow, reward tier 1, requires quest scrap_and_driftwood. Find 2 hidden Old Journal Pages off the paths of Wreck Shore. You read what happened to the crew.

| # | objective | stage text (model) | engine instruction | target | timer | fail |
|---|---|---|---|---|---|---|
| 1 | discover secret x2 | Find 2 hidden stashes around Wreck Shore | Search the hidden stash on Wreck Shore (0 of 2). | the hidden stash (open 115,45) |  |  |
| 2 | reach camp_clearing | Reach Camp Clearing to read the pages | Reach Camp Clearing on Wreck Shore. | Camp Clearing (open 106,60) |  |  |

### A Friend for Fish (a_friend_for_fish)

story mission, act 2, from Sela, reward tier 2, requires quest the_frozen_wreck. Sela asks you to feed fish to Pip the fox in Drift Fields. Pip then follows you and growls at hidden danger.

| # | objective | stage text (model) | engine instruction | target | timer | fail |
|---|---|---|---|---|---|---|
| 1 | reach frozen_wreck | Reach the Frozen Wreck in Drift Fields | Reach the Frozen Wreck in the Drift Fields. | the Frozen Wreck (open 188,26) |  |  |
| 2 | tame | Tame an animal | Tame a Musk Ox in the Drift Fields: feed it Snow Berries 2 times. | the Drift Fields (open 212,92) |  |  |
| 3 | talk sela | Talk to Sela at the Fishing Holes | Talk to Sela at the Fishing Holes in the Drift Fields. | Sela (open 174,80) |  |  |

### Crack the Ice Wall (crack_the_ice_wall)

story mission, act 2, from Tomas Hale, reward tier 3, requires quest a_friend_for_fish. Gather 4 Scrap Metals on Wreck Shore, then defeat 3 Tusk Chargers in the Crevasse Hills. Craft the Salvage Pick from wreck scrap and break the Ice Wall at the Ice Wall Gate. Tusk Chargers attack.

| # | objective | stage text (model) | engine instruction | target | timer | fail |
|---|---|---|---|---|---|---|
| 1 | gather scrap_metal x4 | Gather 4 Scrap Metal from Wreck Scrap | Mine 4 Scrap Metal on Wreck Shore. | a Wreck Scrap (open 108,49) |  |  |
| 2 | craft salvage_pick | Make the Salvage Pick at the Workbench | Make a Salvage Pick at a Workbench. You need 3 more Planks. | Camp Clearing (open 106,60) |  |  |
| 3 | reach ice_wall_gate | Reach the Ice Wall Gate in Crevasse Hills | Reach the Ice Wall Gate in the Crevasse Hills. | the Ice Wall Gate (open 197,134) |  |  |
| 4 | defeat tusk_charger x3 | Defeat 3 Tusk Chargers at the Ice Wall Gate | Defeat 3 Tusk Chargers in the Crevasse Hills (0 of 3). | a Tusk Charger (open 197,132) |  |  |

### Into Coil Cave (into_coil_cave)

story mission, act 2, from Gus, reward tier 3, requires quest crack_the_ice_wall. Talk to Gus at the Ice Wall Gate. Then defeat 2 Snow Lurkers in the Crevasse Hills and reach Mika in Coil Cave.

| # | objective | stage text (model) | engine instruction | target | timer | fail |
|---|---|---|---|---|---|---|
| 1 | talk gus | Talk to Gus at the Ice Wall Gate | Talk to Gus at the Ice Wall Gate in the Crevasse Hills. | Gus (open 199,133) |  |  |
| 2 | defeat snow_lurker x2 | Defeat 2 Snow Lurkers on the path to Coil Cave | Defeat 2 Snow Lurkers in the Crevasse Hills (0 of 2). | a Snow Lurker (open 120,196) |  |  |
| 3 | reach coil_cave | Reach Coil Cave in Crevasse Hills | Reach Coil Cave in the Crevasse Hills. | Coil Cave (open 118,197) |  |  |
| 4 | talk mika | Talk to Mika in Coil Cave | Talk to Mika at Coil Cave in the Crevasse Hills. | Mika (open 121,195) |  |  |
| 5 | defeat ice_stalker x2 | Defeat 2 Ice Stalkers in Coil Cave | Defeat 2 Ice Stalkers in the Crevasse Hills (0 of 2). | an Ice Stalker (open 118,195) |  |  |

### Stalker Watch (a2_stalker_watch)

activity mission, act 2, from Sela, reward tier 2, repeatable, requires quest a_friend_for_fish. Drive off Ice Stalkers from Sela's Fishing Holes in Drift Fields. Sela pays you in Credits.

| # | objective | stage text (model) | engine instruction | target | timer | fail |
|---|---|---|---|---|---|---|
| 1 | defeat ice_stalker x3 | Defeat 3 Ice Stalkers at the Fishing Holes | Defeat 3 Ice Stalkers in the Drift Fields (0 of 3). | an Ice Stalker (open 173,79) |  |  |
| 2 | talk sela | Talk to Sela at the Fishing Holes | Talk to Sela at the Fishing Holes in the Drift Fields. | Sela (open 174,80) |  |  |

### Forge a New Coil (forge_a_new_coil)

story mission, act 3, from Mika, reward tier 3, requires quest into_coil_cave. Lead Mika back to Camp Clearing, mine ore in Crevasse Hills and craft the Mast Coil at the Scrap Furnace. Mika pays you and teaches you the Fire Bomb recipe.

| # | objective | stage text (model) | engine instruction | target | timer | fail |
|---|---|---|---|---|---|---|
| 1 | escort mika -> camp_clearing | Escort Mika to Camp Clearing | Go back for Mika. | Mika (open 121,195) |  | npc_dies mika |
| 2 | gather copper_ore x6 | Mine 6 Copper Ore in Crevasse Hills | Mine 6 Copper Ore in the Crevasse Hills. | the Crevasse Hills (open 180,188) |  |  |
| 3 | gather iron_ore x4 | Mine 4 Iron Ore in Crevasse Hills | Mine 4 Iron Ore in the Crevasse Hills. | the Crevasse Hills (open 180,188) |  |  |
| 4 | craft mast_coil | Make the Mast Coil at the Scrap Furnace | Make the Mast Coil at a Scrap Furnace. You need 3 more Copper Ingots. | Camp Clearing (open 106,60) |  |  |
| 5 | talk mika | Talk to Mika at Camp Clearing | Talk to Mika at Coil Cave in the Crevasse Hills. | Mika (open 121,195) |  |  |

### Raise the Mast (raise_the_mast)

story mission, act 3, from Radio Voice, reward tier 4, requires quest forge_a_new_coil. Defeat 3 Ice Spitters on Mast Ridge, then talk to Radio Voice at the Radio Mast. This opens the way to Storm Peak.

| # | objective | stage text (model) | engine instruction | target | timer | fail |
|---|---|---|---|---|---|---|
| 1 | defeat ice_spitter x3 | Defeat 3 Ice Spitters on Mast Ridge | Defeat 3 Ice Spitters. |  |  |  |
| 2 | reach radio_mast | Reach the Radio Mast on Mast Ridge | Reach Radio Mast on Mast Ridge. | Radio Mast (open 73,127) |  |  |
| 3 | talk radio_voice | Talk to Radio Voice at the Radio Mast | Talk to Radio Voice at Radio Mast on Mast Ridge. | Radio Voice (open 73,126) |  |  |

### Ridge Stash (a3_ridge_stash)

side mission, act 3, from place radio_mast, reward tier 2, requires quest forge_a_new_coil. Find Brann's hidden supply cache on Mast Ridge. You get Fire Bombs and Seal Meat.

| # | objective | stage text (model) | engine instruction | target | timer | fail |
|---|---|---|---|---|---|---|
| 1 | discover secret | Find 1 hidden stash on Mast Ridge | Search the hidden stash on Wreck Shore. | the hidden stash (open 115,45) |  |  |
| 2 | collect seal_meat x2 | Collect 2 Seal Meat from the cache | Collect 2 Seal Meat (0 of 2). Collect 2 more Seal Meat. 0 are on Mast Ridge. | a Seal Meat (open 73,127) |  |  |

### Call Before Dark (call_before_dark)

finale mission, act 3, from Radio Voice, reward tier 5, requires quest raise_the_mast. Defeat the Night Bear at Beacon Hollow on Storm Peak, then send the rescue call.

| # | objective | stage text (model) | engine instruction | target | timer | fail |
|---|---|---|---|---|---|---|
| 1 | reach beacon_hollow | Reach Beacon Hollow on Storm Peak | Reach Beacon Hollow in the south of Storm Peak. Its entrance is on Mast Ridge. | the way to Storm Peak (open 10,99) |  |  |
| 2 | defeat night_bear | Defeat the Night Bear at Beacon Hollow | Defeat the Night Bear at Storm Peak. Its entrance is on Mast Ridge. | the way to Storm Peak (open 10,99) |  |  |
| 3 | talk radio_voice | Talk to Radio Voice to send the rescue call | Talk to Radio Voice at Radio Mast on Mast Ridge. | Radio Voice (open 73,126) |  |  |

## Bosses

| boss | title | region | toughness | movement | phases: attacks |
|---|---|---|---|---|---|
| Night Bear (night_bear) | Lord of the Long Night | storm_peak | 2 | stalk | 1 (to 66%): slam p2s1, sweep_melee p2s2, summon p1s1; 2 (to 33%): charge p2s2, ring p2s2, rain p2s2; 3 (to 0%): leap p3s2, spikes p3s2, enrage p3s3, charge p3s3 |

## Enemies

| enemy | archetype | toughness / speed / power | element | faction | regions |
|---|---|---|---|---|---|
| Frost Wisp (frost_wisp) | flyer | 1 / 3 / 1 | ice |  | wreck_shore, drift_fields, mast_ridge |
| Ice Stalker (ice_stalker) | chaser | 2 / 4 / 2 | ice |  | drift_fields, crevasse_hills |
| Tusk Charger (tusk_charger) | charger | 4 / 3 / 4 | none |  | crevasse_hills, mast_ridge, storm_peak |
| Snow Lurker (snow_lurker) | ambusher | 3 / 4 / 3 | none |  | crevasse_hills, mast_ridge, storm_peak |
| Ice Spitter (ice_spitter) | lobber | 3 / 2 / 4 | ice |  | mast_ridge, storm_peak |

## People

| npc | role | region | dialogue | shop | gives missions |
|---|---|---|---|---|---|
| Tomas Hale (tomas_hale) | shopkeeper and guide | Wreck Shore | tomas_hale_talk | seal_meat 20, driftwood 20, flare_ammo 20, warm_parka_liner 60, fish_rod 60, fire_bomb_item 150, heal_tea 60 | scrap_and_driftwood, walls_before_dark, holes_in_the_ice, the_frozen_wreck, crack_the_ice_wall |
| Pip (pip) | tameable companion | Drift Fields | pip_talk |  |  |
| Radio Voice (radio_voice) | mystery caller | Mast Ridge | radio_voice_talk |  | raise_the_mast, call_before_dark |
| Brann (brann) | rival | Drift Fields | brann_talk |  |  |
| Sela (sela) | ice fisher, giver of act 2 | Drift Fields | sela_talk | raw_fish 20, fish_rod 60 | a_friend_for_fish, a2_stalker_watch |
| Gus (gus) | informant | Crevasse Hills | gus_talk |  | into_coil_cave |
| Mika (mika) | ship's mechanic, the one you can lose or save | Crevasse Hills | mika_talk |  | forge_a_new_coil |

## Assets

173 slots, 1 generated, 0 missing, 1 flagged (poor match 1). Library manifest: library/manifest.json of this checkout. "text" is the pipeline's relevance of the asset to the slot's look tags (below 2 counts as poor); "best" the library's best by text alone.

### Flagged slots

| slot | for | asset | source | hue | text | best | flags |
|---|---|---|---|---|---|---|---|
| player | Dr. Ines Vale | chr_space_cadet (Space Cadet) | library |  | 1.7 | chr_snow_scout 15.1 | poor match (library has chr_snow_scout at 15.1) |

### Other entity slots

| slot | for | asset | source | hue | text |
|---|---|---|---|---|---|
| enemy:frost_wisp | Frost Wisp | enm_flame_wisp (Flame Wisp) | library |  | 16.8 |
| enemy:ice_stalker | Ice Stalker | enm_fb_snow_wolf (Snow Wolf) | library |  | 18.7 |
| enemy:tusk_charger | Tusk Charger | enm_rime_boar (Rime Boar) | library |  | 7.2 |
| enemy:snow_lurker | Snow Lurker | enm_snowball_critter (Snowball Critter) | library |  | 11.3 |
| enemy:ice_spitter | Ice Spitter | enm_ice_troll (Ice Troll) | library |  | 10.8 |
| boss:night_bear | Night Bear | gen:boss:night_bear (huge white bear with black eyes, icy spikes on its back, fro) | generated |  |  |
| npc:tomas_hale | Tomas Hale | npc_old_fisher (Old Fisher) | library |  | 8 |
| npc:pip | Pip | chr_origami_fox (Origami Fox) | library |  | 6.8 |
| npc:radio_voice | Radio Voice | npc_goblin_merchant (Goblin Merchant) | library |  | 3.5 |
| npc:brann | Brann | chr_fb_trapper (Trapper) | library |  | 8 |
| npc:sela | Sela | chr_fb_climber (Climber) | library |  | 8.2 |
| npc:gus | Gus | npc_parka_climber (Parka Climber) | library |  | 7.3 |
| npc:mika | Mika | chr_fb_race_mechanic (Race Mechanic) | library |  | 4.1 |
| item:scrap_metal | Scrap Metal | itm_iron_ingot (Iron Ingot) | library |  | 5.7 |
| item:driftwood | Driftwood | itm_log (Log) | library |  | 12.6 |
| item:ice_chunk | Ice Chunk | itm_crystal_shard_2 (Crystal Shard) | library |  | 4.7 |
| item:salvage_pick | Salvage Pick | itm_iron_pick (Iron Pick) | library |  | 9.4 |
| item:fish_rod | Fish Rod | itm_grappling_hook (Grappling Hook) | library |  | 7.4 |
| item:seal_meat | Seal Meat | itm_raw_meat (Raw Meat) | library |  | 8 |
| item:raw_fish | Raw Fish | itm_raw_fish (Raw Fish) | library |  | 17.8 |
| item:heal_tea | Hot Tea | itm_tea_cup (Tea Cup) | library |  | 13 |
| item:warm_parka_liner | Fur Liner | itm_warm_coat (Warm Coat) | library |  | 6.7 |
| item:flare_ammo | Flares | itm_flare_canister (Flare Canister) | library |  | 11.4 |
| item:fire_bomb_item | Fire Bomb | itm_firebomb (Firebomb) | library |  | 15.9 |
| item:mast_coil | Mast Coil | itm_rope_coil (Rope Coil) | library |  | 6.5 |
| item:old_journal_page | Old Journal Page | itm_journal_page (Journal Page) | library |  | 23.7 |
| item:credits | Credits | itm_credit_chip (Credit Chip) | library |  | 7.5 |
| item:plank | Plank | itm_plank (Plank) | library |  | 11.2 |
| item:plant_fibre | Plant Fibre | itm_fibre_bundle (Fibre Bundle) | library |  | 13.4 |
| item:snow_block | Snow Block | itm_brick (Brick) | library |  | 4.9 |
| item:iron_ore | Iron Ore | itm_iron_ore (Iron Ore) | library |  | 15.2 |
| item:iron_ingot | Iron Ingot | itm_iron_ingot (Iron Ingot) | library |  | 24.1 |
| item:copper_ore | Copper Ore | itm_iron_ore (Iron Ore) | library |  | 10 |
| item:copper_ingot | Copper Ingot | itm_copper_ingot (Copper Ingot) | library |  | 27.5 |
| item:torch_item | Torch | itm_torch_stick (Torch Stick) | library |  | 15.8 |
| item:snow_berries | Snow Berries | itm_berries (Berries) | library |  | 7.1 |
| item:cooked_fish | Cooked Fish | itm_grilled_fish (Grilled Fish) | library |  | 23 |
| item:iron_pick | Iron Pick | itm_iron_pick (Iron Pick) | library |  | 10.5 |
| item:workbench_item | Workbench | itm_plank (Plank) | library |  | 9.1 |
| item:furnace_item | Scrap Furnace | itm_brick (Brick) | library |  | 8.4 |
| item:campfire_item | Campfire | itm_lost_ring (Lost Ring) | library |  | 9.8 |
| item:fur_bed_item | Fur Bed | itm_plank (Plank) | library |  | 9.1 |
| item:roast_seal_meat | Roast Seal Meat | itm_roast_leg (Roast Leg) | library |  | 12.3 |
| item:hare_meat | Hare Meat | itm_raw_meat (Raw Meat) | library |  | 17.7 |
| item:roast_hare | Roast Hare | itm_roast_leg (Roast Leg) | library |  | 19.8 |
| item:raw_arctic_char | Raw Arctic Char | itm_raw_fish (Raw Fish) | library |  | 17.8 |
| item:grilled_arctic_char | Grilled Arctic Char | itm_grilled_fish (Grilled Fish) | library |  | 17.7 |
| item:raw_ice_cod | Raw Ice Cod | itm_raw_fish (Raw Fish) | library |  | 15.5 |
| item:baked_ice_cod | Baked Ice Cod | itm_grilled_fish (Grilled Fish) | library |  | 6.9 |
| item:berry_stew | Berry Stew | itm_stew (Stew) | library |  | 10 |
| item:seal_hide | Seal Hide | itm_leather (Leather) | library |  | 9.5 |
| item:musk_wool | Musk Wool | itm_warm_coat (Warm Coat) | library |  | 9.5 |
| item:torn_ship_log | Torn Ship Log | itm_torn_page (Torn Page) | library |  | 14.4 |
| item:tomass_scribble | Tomass Scribble | itm_folded_note (Folded Note) | library |  | 16.5 |
| item:fishers_card | Fishers Card | itm_folded_note (Folded Note) | library |  | 16.5 |
| item:mikas_page | Mikas Page | itm_torn_page (Torn Page) | library |  | 16.4 |
| item:plank_wall_item | Plank Wall | itm_plank (Plank) | library |  | 11.2 |
| weapon:ice_axe | Ice Axe | wpn_held_crystal_axe (Held Crystal Axe) | library |  | 8.1 |
| weapon:flare_gun | Flare Gun | wpn_pistol (Pistol) | library |  | 5.1 |
| weapon:fire_bomb | Fire Bomb | wpn_seed_bomb (Seed Bomb) | library |  | 6.7 |
| vehicle:wild_reindeer_mount | Wild Reindeer | veh_grey_horse (Grey Horse) | library |  | 4.2 |
| creature:ringed_seal | Ringed Seal | crt_seal (Seal) | library |  | 18.5 |
| creature:snow_hare | Snow Hare | crt_snow_hare_w (Snow Hare) | library |  | 16.3 |
| creature:musk_ox | Musk Ox | crt_musk_ox (Musk Ox) | library |  | 29 |
| creature:arctic_fox | Arctic Fox | crt_arctic_fox (Arctic Fox) | library |  | 23 |
| creature:wild_reindeer | Wild Reindeer | crt_reindeer (Reindeer) | library |  | 14.4 |
| creature:arctic_char | Arctic Char | crt_trout (Trout) | library |  | 13.3 |
| creature:ice_cod | Ice Cod | crt_salmon (Salmon) | library |  | 4.7 |

### World slots (104 unflagged)

| slot | asset | alts |
|---|---|---|
| portrait:player | chr_little_viking (Little Viking) | 0 |
| proj:ice_spitter | prj_ice_shard (Ice Shard) | 3 |
| proj:night_bear | prj_ice_shard (Ice Shard) | 3 |
| portrait:tomas_hale | npc_old_fisher (Old Fisher) | 0 |
| portrait:pip | chr_origami_fox (Origami Fox) | 0 |
| portrait:radio_voice | npc_goblin_merchant (Goblin Merchant) | 0 |
| portrait:brann | chr_fb_trapper (Trapper) | 0 |
| portrait:sela | chr_fb_climber (Climber) | 0 |
| portrait:gus | npc_parka_climber (Parka Climber) | 0 |
| portrait:mika | chr_fb_race_mechanic (Race Mechanic) | 0 |
| proj:flare_gun | prj_bullet_tracer (Bullet Tracer) | 3 |
| proj:fire_bomb | prj_fire_flask_shot (Fire Flask Shot) | 3 |
| object:camp_bed | prop_fur_bed (Fur Bed) | 7 |
| objtype:bed:snow | prop_cosy_cabin_bed (Cosy Cabin Bed) | 7 |
| object:camp_safehouse | prop_poi_snowed_in_cabin (Snowed-In Cabin) | 0 |
| objtype:safehouse:snow | prop_poi_snowed_in_cabin (Snowed-In Cabin) | 0 |
| object:camp_fire | obj_campfire_wood (Wood Campfire) | 0 |
| objtype:campfire:snow | obj_campfire_wood (Wood Campfire) | 0 |
| object:camp_storage | prop_storage_crate (Storage Crate) | 1 |
| objtype:storage:snow | prop_storage_crate (Storage Crate) | 1 |
| object:bow_scrap_chest | obj_chest_wood (Wood Chest) | 0 |
| objtype:chest:snow | obj_chest_wood (Wood Chest) | 0 |
| object:shore_sign | obj_sign_wood (Wood Sign) | 2 |
| objtype:sign:snow | obj_sign_wood (Wood Sign) | 2 |
| object:fishing_torch | obj_torch_wood (Wood Torch) | 0 |
| objtype:torch:snow | obj_torch_wood (Wood Torch) | 0 |
| object:frozen_wreck_chest | obj_chest_wood (Wood Chest) | 0 |
| object:ice_wall_seal | obj_door_wood (Wood Door) | 0 |
| objtype:door:mountain | obj_door_wood (Wood Door) | 0 |
| object:hills_sign | obj_sign_wood (Wood Sign) | 2 |
| objtype:sign:mountain | obj_sign_wood (Wood Sign) | 2 |
| object:coil_cave_chest | obj_chest_wood (Wood Chest) | 0 |
| objtype:chest:mountain | obj_chest_wood (Wood Chest) | 0 |
| object:ridge_door | obj_door_wood (Wood Door) | 0 |
| object:mast_portal | obj_portal_wood (Wood Portal) | 0 |
| objtype:portal:mountain | obj_portal_wood (Wood Portal) | 0 |
| object:mast_relay_a | obj_breakable_wood (Wood Breakable) | 0 |
| objtype:breakable:mountain | obj_breakable_wood (Wood Breakable) | 0 |
| object:mast_relay_b | obj_breakable_wood (Wood Breakable) | 0 |
| object:peak_pylon | prop_jungle_totem_marker (Totem Marker) | 0 |
| objtype:pylon:snow | obj_pylon_wood (Wood Pylon) | 0 |
| block:driftwood_pile | prop_bare_dead_tree (Bare Dead Tree) | 3 |
| block:frost_moss | prop_tall_pale_grass (Tall Pale Grass) | 3 |
| block:packed_snow | tex_blk_snow (Snow Block) | 3 |
| block:blue_ice | tex_blk_ice (Ice Block) | 3 |
| block:wreck_scrap | tex_blk_coal_ore (Coal Ore Block) | 3 |
| block:iron_vein | tex_blk_iron_ore (Iron Ore Block) | 3 |
| block:coil_ore | tex_blk_copper_ore (Copper Ore Block) | 3 |
| block:ice_wall | tex_blk_root_seal_stone (Root Seal Stone Block) | 3 |
| block:deep_ice_wall | tex_blk_ashstone (Ashstone Block) | 3 |
| block:torch | prop_snow_torch (Torch) | 3 |
| block:plank_wall | tex_blk_planks (Planks Block) | 3 |
| block:workbench | prop_workbench (Workbench) | 3 |
| block:furnace | prop_furnace (Furnace) | 3 |
| block:campfire | prop_campfire (Campfire) | 3 |
| block:fur_bed | prop_fur_bed (Fur Bed) | 3 |
| block:snow_berry | prop_berry_bush (Berry Bush) | 3 |
| poi:home:snow | prop_poi_snowed_in_cabin (Snowed-In Cabin) | 0 |
| landmark:camp_clearing | prop_poi_snowed_in_cabin (Snowed-In Cabin) | 6 |
| poi:ruin:snow | prop_poi_frozen_ruin (Frozen Ruin) | 0 |
| landmark:sunken_ship_bow | prop_poi_frozen_ruin (Frozen Ruin) | 5 |
| poi:shop:snow | prop_poi_fur_trading_post (Fur Trading Post) | 0 |
| landmark:tomass_sled_shop | prop_poi_fur_trading_post (Fur Trading Post) | 8 |
| terrain:snow:road | tex_fb_snow_road (Snow Road) | 1 |
| poi:fishing:snow | prop_poi_ice_fishing_hut (Ice Fishing Hut) | 0 |
| landmark:fishing_holes | prop_poi_ice_fishing_hut (Ice Fishing Hut) | 4 |
| landmark:frozen_wreck | prop_poi_frozen_ruin (Frozen Ruin) | 5 |
| poi:landmark:mountain | prop_poi_ice_gate (Ice Gate) | 11 |
| landmark:ice_wall_gate | prop_mountain_rope_bridge_anchor (Rope Bridge Anchor) | 4 |
| poi:cave:mountain | prop_poi_ice_cave (Ice Cave) | 0 |
| landmark:coil_cave | prop_poi_granite_cave_mouth (Granite Cave Mouth) | 6 |
| terrain:mountain:road | tex_road_gravel_track (Gravel Track) | 0 |
| poi:tower:mountain | prop_poi_snowy_radio_mast (Snowy Radio Mast) | 0 |
| landmark:radio_mast | prop_poi_snowy_radio_mast (Snowy Radio Mast) | 7 |
| backdrop:snow:far | bg_snow_far (Snow Far Layer) | 0 |
| backdrop:snow:mid | bg_snow_mid (Snow Mid Layer) | 0 |
| backdrop:snow:near | bg_snow_near (Snow Near Layer) | 0 |
| landmark:beacon_hollow | prop_poi_snowy_radio_mast (Snowy Radio Mast) | 11 |
| landmark:poi_1 | prop_black_spire_gate (Black Spire Gate) | 11 |
| objtype:checkpoint:snow | obj_checkpoint_wood (Wood Checkpoint) | 0 |
| objtype:door:snow | obj_door_wood (Wood Door) | 0 |
| prop:mountain:bush | prop_mountain_alpine_shrub (Alpine Shrub) | 2 |
| prop:mountain:light | prop_mountain_beacon_post (Beacon Post) | 2 |
| prop:mountain:rock | prop_mountain_cracked_rock (Cracked Rock) | 2 |
| prop:mountain:small | prop_mountain_mountain_flowers (Mountain Flowers) | 2 |
| prop:mountain:tall | prop_mountain_mountain_pine (Mountain Pine) | 2 |
| prop:snow:bush | prop_snow_holly_bush (Holly Bush) | 2 |
| prop:snow:container | prop_snow_firewood_pile (Firewood Pile) | 2 |
| prop:snow:furniture | prop_snow_fur_stool (Fur Stool) | 1 |
| prop:snow:furniture:shop | prop_snow_fur_stool (Fur Stool) | 1 |
| prop:snow:light | prop_snow_snow_lantern (Snow Lantern) | 2 |
| prop:snow:rock | prop_snow_snow_boulder (Snow Boulder) | 2 |
| prop:snow:sign | prop_snow_ice_marker (Ice Marker) | 1 |
| prop:snow:small | prop_snow_snow_tufts (Snow Tufts) | 2 |
| prop:snow:tall | prop_snow_frosted_birch (Frosted Birch) | 2 |
| prop:snow:water | prop_snow_frozen_pond_edge (Frozen Pond Edge) | 1 |
| terrain:mountain:floor | tex_mountain_floor (Mountain Floor) | 0 |
| terrain:mountain:path | tex_mountain_path (Mountain Path) | 0 |
| terrain:mountain:roof | tex_fb_mountain_roof (Mountain Roof) | 0 |
| terrain:mountain:wall | tex_mountain_wall (Mountain Wall) | 2 |
| terrain:snow:floor | tex_snow_floor (Snow Floor) | 0 |
| terrain:snow:path | tex_snow_path (Snow Path) | 0 |
| terrain:snow:roof | tex_fb_snow_roof (Snow Roof) | 0 |
| terrain:snow:wall | tex_snow_wall (Snow Wall) | 2 |

Bundle slots the need list does not name (2): titlecard, fx:explosion

## Player-facing text

Every string the model wrote, roughly in the order a player meets them (the pipeline's text dump). The engine's own instructions are in the stage tables above.

```
Tagline: Gather scrap, craft tools and fight through the ice to raise the Radio Mast before the long night.
Synopsis: You are Dr. Ines Vale, a polar researcher stranded on the ice after your ship sank. Gather Driftwood and Scrap Metal, craft tools and a Salvage Pick, and fish and hunt for food while you push across the Drift Fields and Crevasse Hills. Repair the Radio Mast on Mast Ridge, then defeat the Night Bear at Storm Peak.
Goal: Defeat the Night Bear at Storm Peak, then talk to Radio Voice at the Radio Mast.

## Intro
- Start in Wreck Shore. Talk to Tomas Hale at Tomas's Sled Shop.
- Each night gets longer and colder, so keep torches and your bed at Camp Clearing.

## Quests
* Scrap and Driftwood (main): Gather driftwood and scrap at the Sunken Ship Bow, then build a Workbench at Camp Clearing. Tomas gives you the Ice Axe.
    1. Gather 4 Driftwood at the Sunken Ship Bow    [gather driftwood x4]
    2. Gather 3 Scrap Metal at the Sunken Ship Bow    [gather scrap_metal x3]
    3. Build a Workbench at Camp Clearing    [build workbench -> camp_clearing]
* Walls Before Dark (main): Gather 6 Driftwoods on Wreck Shore. Build Plank Walls, Torches and a bed at Camp Clearing before night. Home becomes a safe place to sleep and Frost Wisps stay away.
    1. Gather 6 Driftwood near Camp Clearing    [gather driftwood x6]
    2. Build 4 Plank Walls at Camp Clearing    [build plank_wall -> camp_clearing x4]
    3. Build 2 Torches at Camp Clearing    [build torch -> camp_clearing x2]
    4. Survive the first night at Camp Clearing    [survive  x40]
* Holes in the Ice (main): Reach the Fishing Holes in the Drift Fields, find 3 Seal Meat at Tomas's Sled Shop, then talk to Tomas Hale at Tomas's Sled Shop. Then decide whether to share with Tomas.
    1. Reach the Fishing Holes in Drift Fields    [reach fishing_holes]
    2. Defeat 2 Ice Stalkers near the Fishing Holes    [defeat ice_stalker x2]
    3. Collect 3 Seal Meat from the Drift Fields    [collect seal_meat x3]
    4. Talk to Tomas Hale at Tomas's Sled Shop    [talk tomas_hale]
* The Frozen Wreck (main): Hunt seals near the Frozen Wreck with the Flare Gun, cook Seal Meat at camp and meet Brann. You get cooked food and the radio news.
    1. Reach the Frozen Wreck in Drift Fields    [reach frozen_wreck]
    2. Talk to Brann at the Frozen Wreck    [talk brann]
    3. Collect 2 Seal Meat near the Frozen Wreck    [collect seal_meat x2]
    4. Reach Camp Clearing to cook your Seal Meat    [reach camp_clearing]
    5. Talk to Tomas Hale at Tomas's Sled Shop    [talk tomas_hale]
* Lost Journal Pages: Find 2 hidden Old Journal Pages off the paths of Wreck Shore. You read what happened to the crew.
    1. Find 2 hidden stashes around Wreck Shore    [discover secret x2]
    2. Reach Camp Clearing to read the pages    [reach camp_clearing]
* A Friend for Fish (main): Sela asks you to feed fish to Pip the fox in Drift Fields. Pip then follows you and growls at hidden danger.
    1. Reach the Frozen Wreck in Drift Fields    [reach frozen_wreck]
    2. Tame an animal    [tame ]
    3. Talk to Sela at the Fishing Holes    [talk sela]
* Crack the Ice Wall (main): Gather 4 Scrap Metals on Wreck Shore, then defeat 3 Tusk Chargers in the Crevasse Hills. Craft the Salvage Pick from wreck scrap and break the Ice Wall at the Ice Wall Gate. Tusk Chargers attack.
    1. Gather 4 Scrap Metal from Wreck Scrap    [gather scrap_metal x4]
    2. Make the Salvage Pick at the Workbench    [craft salvage_pick]
    3. Reach the Ice Wall Gate in Crevasse Hills    [reach ice_wall_gate]
    4. Defeat 3 Tusk Chargers at the Ice Wall Gate    [defeat tusk_charger x3]
* Into Coil Cave (main): Talk to Gus at the Ice Wall Gate. Then defeat 2 Snow Lurkers in the Crevasse Hills and reach Mika in Coil Cave.
    1. Talk to Gus at the Ice Wall Gate    [talk gus]
    2. Defeat 2 Snow Lurkers on the path to Coil Cave    [defeat snow_lurker x2]
    3. Reach Coil Cave in Crevasse Hills    [reach coil_cave]
    4. Talk to Mika in Coil Cave    [talk mika]
    5. Defeat 2 Ice Stalkers in Coil Cave    [defeat ice_stalker x2]
* Stalker Watch: Drive off Ice Stalkers from Sela's Fishing Holes in Drift Fields. Sela pays you in Credits.
    1. Defeat 3 Ice Stalkers at the Fishing Holes    [defeat ice_stalker x3]
    2. Talk to Sela at the Fishing Holes    [talk sela]
* Forge a New Coil (main): Lead Mika back to Camp Clearing, mine ore in Crevasse Hills and craft the Mast Coil at the Scrap Furnace. Mika pays you and teaches you the Fire Bomb recipe.
    1. Escort Mika to Camp Clearing    [escort mika -> camp_clearing]
    2. Mine 6 Copper Ore in Crevasse Hills    [gather copper_ore x6]
    3. Mine 4 Iron Ore in Crevasse Hills    [gather iron_ore x4]
    4. Make the Mast Coil at the Scrap Furnace    [craft mast_coil]
    5. Talk to Mika at Camp Clearing    [talk mika]
* Raise the Mast (main): Defeat 3 Ice Spitters on Mast Ridge, then talk to Radio Voice at the Radio Mast. This opens the way to Storm Peak.
    1. Defeat 3 Ice Spitters on Mast Ridge    [defeat ice_spitter x3]
    2. Reach the Radio Mast on Mast Ridge    [reach radio_mast]
    3. Talk to Radio Voice at the Radio Mast    [talk radio_voice]
* Ridge Stash: Find Brann's hidden supply cache on Mast Ridge. You get Fire Bombs and Seal Meat.
    1. Find 1 hidden stash on Mast Ridge    [discover secret]
    2. Collect 2 Seal Meat from the cache    [collect seal_meat x2]
* Call Before Dark (main): Defeat the Night Bear at Beacon Hollow on Storm Peak, then send the rescue call.
    1. Reach Beacon Hollow on Storm Peak    [reach beacon_hollow]
    2. Defeat the Night Bear at Beacon Hollow    [defeat night_bear]
    3. Talk to Radio Voice to send the rescue call    [talk radio_voice]

## Regions
* Banner: Wreck Shore: Gather Driftwood and Scrap Metal, then talk to Tomas Hale.
    sign: East: Drift Fields. Build a bed and torches at Camp Clearing before night.
* Banner: Drift Fields: Sela fishes here. Ice Stalkers hunt at night.
* Banner: Crevasse Hills: Tusk Chargers guard the ore. The Mast Coil is in Coil Cave.
    sign: The Ice Wall needs the Salvage Pick. Coil Cave is past it. Watch for Tusk Chargers.
* Banner: Mast Ridge: Ice Spitters lob snowballs. Repair the Radio Mast here.
* Banner: Storm Peak: The Night Bear waits. Beat it to call for rescue.

## Conversations
### Tomas Hale (shopkeeper and guide, Wreck Shore) sells: Seal Meat 20, Driftwood 20, Flares 20, Fur Liner 60, Fish Rod 60, Fire Bomb 150, Hot Tea 60
  entry [quest crack_the_ice_wall done] -> crack_done
  entry [quest crack_the_ice_wall active] -> crack_active
  entry [quest a_friend_for_fish done] -> crack_offer
  entry [quest the_frozen_wreck active] -> wreck_active
  entry [quest holes_in_the_ice done] -> wreck_offer
  entry [quest holes_in_the_ice active] -> holes_active
  entry [default] -> first
  first: Tomas Hale: Gather 4 Driftwoods on Wreck Shore, then 2 more for a Workbench. You get a Workbench to craft tools. Quick, Doctor. Dark comes fast.
  shop: Tomas Hale: I sell Seal Meat and Fish Rod, Flares for your Flare Gun, Fur Liner for warmth, Hot Tea to heal, Driftwood, and a Fire Bomb to throw.
  scrap_active: Tomas Hale: Gather 4 Driftwoods on Wreck Shore, then build the Workbench at Camp Clearing. Don't wander off.
  walls_offer: Tomas Hale: Gather 6 Driftwoods on Wreck Shore. Build Plank Walls and a Torch at Camp Clearing. Torches keep Frost Wisps away tonight.
  walls_active: Tomas Hale: Finish the walls and Torch at Camp Clearing, then sleep by the fire. Frost Wisps hate light.
  holes_offer: Tomas Hale: Reach the Fishing Holes in the Drift Fields. Fish and hunt there for Seal Meat. Bring me some and I will cook with you.
  holes_active: Tomas Hale: The Fishing Holes are east in the Drift Fields. Ice Stalkers hunt there, so keep your axe ready.
  wreck_offer: Tomas Hale: Do you have a catch to share? Then Reach the Frozen Wreck in the Drift Fields. Brann is there. You get his news and more Seal Meat.
  share: Tomas Hale: Will you share some of your fish with me?
      > "Share your fish (Tomas sells cheaper gear)" {set_flag chose_share_fish}
      > "Keep it all (you get extra food, Tomas turns cold)" {give_item seal_meat}
  shared: Tomas Hale: Good. Thank you, Doctor. My prices drop for you. Watch Brann, he smiles before he steals.
  kept: Tomas Hale: Your catch, your choice. Be careful, Doctor. Cold nights get long alone.
  wreck_active: Tomas Hale: The Frozen Wreck is in the Drift Fields. Talk to Brann there. Do not trust a word.
  crack_offer: Tomas Hale: Gather 4 Scrap Metals on Wreck Shore. Craft a Salvage Pick. It breaks the Ice Wall into Crevasse Hills. Mast parts are beyond it.
  crack_active: Tomas Hale: Scrap Metal is on Wreck Shore. Craft the Salvage Pick at the Workbench, then break the Ice Wall. Mind the Tusk Chargers.
  crack_done: Tomas Hale: The Crevasse Hills are open. Buy Flares and Hot Tea here first, Doctor. Gus waits at the Ice Wall Gate.
### Pip (tameable companion, Drift Fields)
  entry [quest a_friend_for_fish done] -> p_done
  entry [default] -> p_first
  p_first: Pip: Pip yips and points its nose toward the hills. Head on to the Crevasse Hills next. Feed Pip a fish and it will follow you.
  p_done: Pip: Pip chirps and tugs your sleeve. Head on to the Crevasse Hills next. You need the Salvage Pick for the ice wall.
### Radio Voice (mystery caller, Mast Ridge)
  entry [quest call_before_dark done] -> done
  entry [quest call_before_dark active] -> finale_active
  entry [quest raise_the_mast done] -> finale_offer
  entry [quest raise_the_mast active] -> mast_active
  entry [default] -> mast_offer
  mast_offer: Radio Voice: Come in, Researcher. Defeat 3 Ice Spitters on Mast Ridge, then talk to me at the Radio Mast. Over.
  mast_active: Radio Voice: Researcher, defeat 3 Ice Spitters at Storm Peak. They lob ice from far, so keep moving. Over.
  finale_offer: Radio Voice: Reach the Beacon Hollow at Storm Peak. The call goes out from there. Beware the Night Bear. Over.
  finale_active: Radio Voice: Beacon Hollow, Storm Peak. The Night Bear slams then sweeps, so dodge after each slam. Over.
  done: Radio Voice: Rescue is on the way, Researcher. Stay warm. Over.
### Brann (rival, Drift Fields)
  entry [quest raise_the_mast done] -> after_beaten
  entry [quest the_frozen_wreck active] -> wreck_next
  entry [default] -> first
  first: Brann: Princess of the Ice. Every scrap out here is mine. Walk on.
  wreck_next: Brann: Find 2 Seal Meat at Tomas's Sled Shop. Tell old Tomas I say hello. He knows why I smile.
  after_beaten: Brann: You beat me at the mast. Name me on the rescue call, Princess, and I give back Mika's coil parts.
  pick: Brann: Well? Will you take me off the ice?
      > "Add him to the call (he returns Mika's coil parts)" {set_flag chose_bring_brann}
      > "Leave him on the ice (he slinks away)" {set_flag chose_leave_brann}
  yes: Brann: Wise, Princess. Here are the parts. I will keep my word this once.
  no: Brann: Cold, Princess. Very cold. The ice remembers.
### Sela (ice fisher, giver of act 2, Drift Fields) sells: Raw Fish 20, Fish Rod 60
  entry [quest a2_stalker_watch done] -> watch_done
  entry [quest a2_stalker_watch active] -> watch_active
  entry [quest a_friend_for_fish active] -> friend_active
  entry [quest a_friend_for_fish done] -> watch_offer
  entry [default] -> first
  first: Sela: Reach the Frozen Wreck in the Drift Fields. Pip the fox waits there. Feed it fish and it will follow you. Fish is warm company, friend.
  shop: Sela: I sell Raw Fish to feed Pip or cook, and a Fish Rod to catch your own at the Fishing Holes.
  friend_active: Sela: Pip is at the Frozen Wreck. Feed it Raw Fish and then come back to me, friend.
  watch_offer: Sela: Defeat 3 Ice Stalkers near the Fishing Holes. You get Credits and safe fishing. They scare me, friend.
  watch_active: Sela: Defeat 3 Ice Stalkers. They run straight at you, so step aside and strike from behind.
  watch_done: Sela: The Fishing Holes are quiet. Buy Raw Fish or a Fish Rod any time, friend.
### Gus (informant, Crevasse Hills)
  entry [quest into_coil_cave done] -> g_done
  entry [quest into_coil_cave active] -> g_active
  entry [default] -> g_first
  g_first: Gus: I am Gus, at the Ice Wall Gate. Defeat 2 Snow Lurkers in the Crevasse Hills, then find Mika in Coil Cave. Keep it quiet, miss.
  g_first2: Gus: Defeat 2 Snow Lurkers in the Crevasse Hills. Then reach Coil Cave and talk to Mika. Brann must never know I talked.
  g_active: Gus: Defeat 2 Snow Lurkers in the Crevasse Hills. Then find Mika in Coil Cave. Keep it quiet, miss.
  g_done: Gus: You got Mika out of Coil Cave. Thank you, miss. I am leaving Brann soon.
### Mika (ship's mechanic, the one you can lose or save, Crevasse Hills)
  entry [quest forge_a_new_coil done] -> m_done
  entry [quest forge_a_new_coil active] -> m_forge
  entry [quest into_coil_cave active] -> m_cave
  entry [default] -> m_first
  m_first: Mika: Doc! Take me to Camp Clearing on Wreck Shore. Then bring 4 Scrap Metal and we craft the Mast Coil. My arms are cold.
  m_cave: Mika: Joke first, Doc: Brann stole my coil parts. Now the serious part: Escape the pursuit, then come find me at my map marker.
  m_cave2: Mika: Once we are safe, I will ask you to Take Mika to Camp Clearing on Wreck Shore. We forge a new Mast Coil there.
  m_forge: Mika: Defeat 2 Ice Stalkers in the Drift Fields. Current step: Take Mika to Camp Clearing on Wreck Shore. Then we gather scrap and forge the coil. Stay close, Doc.
  m_done: Mika: The new Mast Coil works, Doc. Go to the Radio Voice on Mast Ridge and raise the mast.

## Items
- Scrap Metal (material): Craft tools, the Furnace and Mast Coil parts. Gather it from Wreck Scrap.
- Driftwood (material): Craft the Workbench, Torches, Planks and Campfire. Gather it from Driftwood Piles.
- Ice Chunk (material): Used to build the Scrap Furnace and Campfire. Mine it from Blue Ice.
- Salvage Pick (tool): Mines ice and opens the Ice Wall seal into Crevasse Hills.
- Fish Rod (tool): Catch fish through the ice holes in the Drift Fields.
- Seal Meat (food): Food that fills your hunger. Cook it at a Campfire for more.
- Raw Fish (food): Food from the Fishing Holes. Cook it at a Campfire before eating.
- Hot Tea (consumable): Restores your health. Buy it from Tomas's Sled Shop.
- Fur Liner (armor): Armour that soaks hits. Buy it from Tomas's Sled Shop.
- Flares (ammo): Ammo for the Flare Gun. Buy it from Tomas's Sled Shop.
- Fire Bomb (weapon): A thrown bomb that does heavy damage. Craft it at the Scrap Furnace.
- Mast Coil (quest): Repairs the Radio Mast. Craft it at the Scrap Furnace to reach Mast Ridge.
- Old Journal Page (collectible): Hidden page found off the paths in the Drift Fields. Collect them all.
- Credits (currency): Spend it at Tomas's Sled Shop on gear.
- Plank (material): (no description)
- Plant Fibre (material): (no description)
- Snow Block (material): (no description)
- Iron Ore (material): (no description)
- Iron Ingot (material): (no description)
- Copper Ore (material): (no description)
- Copper Ingot (material): (no description)
- Torch (block): (no description)
- Snow Berries (food): (no description)
- Cooked Fish (material): (no description)
- Iron Pick (tool): (no description)
- Workbench (block): (no description)
- Scrap Furnace (block): (no description)
- Campfire (block): (no description)
- Fur Bed (block): (no description)
- Roast Seal Meat (food): (no description)
- Hare Meat (food): (no description)
- Roast Hare (food): (no description)
- Raw Arctic Char (food): (no description)
- Grilled Arctic Char (food): (no description)
- Raw Ice Cod (food): (no description)
- Baked Ice Cod (food): (no description)
- Berry Stew (food): (no description)
- Seal Hide (material): (no description)
- Musk Wool (material): (no description)
- Torn Ship Log (note): The Mast Coil was in Coil Cave in Crevasse Hills. Break the Ice Wall with a Salvage Pick to get in.
- Tomass Scribble (note): Brann took my coil parts and sailed off. Watch him near Drift Fields. Do not trust him with scrap.
- Fishers Card (note): Ice Stalkers hunt at night near the Fishing Holes. Keep a Torch lit and fish by day.
- Mikas Page (note): Mika hid in Coil Cave. Bring her out alive and she will help you fix the Radio Mast.
- Plank Wall (block): (no description)

## Upgrades
- Thick Blood: You have more health.
- Sharp Axe: Your attacks hit harder.
- Snow Boots: You move faster on the ice.
- Warm Hands: You attack faster.
- Fire Warmth: You slowly heal over time.
- Scrap Eyes: Pickups fly to you from farther away.

## Bosses
* Night Bear, Lord of the Long Night
    intro: I am the Night Bear. My paw shakes the ground. Jump or dash away when I rise up!
    phase 1 (slam, sweep_melee, summon): Watch my shadow. When I rise, dash away from the slam!
    phase 2 (charge, ring, rain): The storm is mine. Run sideways when I charge in a line!
    phase 3 (leap, spikes, enrage, charge): The long night never ends. Leave the marked ground before the spikes rise!
    defeat: The Night Bear falls and the storm calms. Light the Beacon in Beacon Hollow to call for rescue.

## Toasts, banners and hints from rules and quests
- [rule night_began] toast: Night falls. Place Torches and sleep in your Fur Bed.
- [rule day_began] toast: Morning comes. Gather scrap and driftwood.
- [rule quest_started raise_the_mast] banner: The long night begins. Repair the Radio Mast.
- [rule boss_phase night_bear] banner: The Night Bear is enraged. Dodge its leaps and spikes.
- [rule flag_set chose_share_fish] toast: Tomas is thankful. He gave you 2 Hot Tea.
- [scrap_and_driftwood rewards] call: Good work. Build walls and a bed before dark. Come see me.
- [walls_before_dark rewards] call: You lived. Take this Fish Rod and try the Drift Fields.
- [holes_in_the_ice rewards] call: Thanks, Ines. Take the Flare Gun. Seals live near the Frozen Wreck.
- [the_frozen_wreck rewards] call: Brann heard the radio too. We need a way past the Ice Wall.
- [a_friend_for_fish rewards] call: A fox on your side? Good. Now the Ice Wall. Come see me.
- [crack_the_ice_wall rewards] call: You got through. Come to the Ice Wall Gate when you can. I have news about Brann.
- [into_coil_cave rewards] call: Brann took my coil parts. Meet me at Camp Clearing and we will make a new coil.
- [forge_a_new_coil rewards] call: I hear your signal. Climb Mast Ridge and fit the coil to the Radio Mast.
- [raise_the_mast rewards] call: The mast works, but the call must go out from Beacon Hollow on Storm Peak.
- [call_before_dark rewards] win: You defeated the Night Bear at Storm Peak and reached Radio Voice at the Radio Mast. Rescue is on its way.

## Endings
Win: You defeated the Night Bear at Storm Peak and reached Radio Voice at the Radio Mast. Rescue is on its way.
Lose: The Night Bear knocked you down on Storm Peak. Stay near your Campfire to heal and watch for its slam, then try again.

## What the comprehension tester saw
Title screen: "Last Light Ice" - Gather scrap, craft tools and fight through the ice to raise the Radio Mast before the long night.

Goal shown on the title screen: Defeat the Night Bear at Storm Peak, then talk to Radio Voice at the Radio Mast.

Opening lines:
- Start in Wreck Shore. Talk to Tomas Hale at Tomas's Sled Shop.
- Each night gets longer and colder, so keep torches and your bed at Camp Clearing.

Quest log: (empty)

Map: a mission marker labelled "Tomas Hale: Scrap and Driftwood".

Your first conversation (with Tomas Hale):
Tomas Hale: Gather 4 Driftwoods on Wreck Shore, then 2 more for a Workbench. You get a Workbench to craft tools. Quick, Doctor. Dark comes fast.
Tomas Hale: I sell Seal Meat and Fish Rod, Flares for your Flare Gun, Fur Liner for warmth, Hot Tea to heal, Driftwood, and a Fire Bomb to throw.

```

