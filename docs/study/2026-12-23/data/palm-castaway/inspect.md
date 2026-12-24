# Inspect: Raft Home

|  |  |
|---|---|
| kind | open world (survival) |
| view / render / camera | top / 3d / first |
| genre (sheet) | - |
| open family / size | survival / M |
| seed (play page) | 1234 |
| difficulty / minutes | standard / 30 |
| mature / themes | false / - |
| game / job | - / - |
| cost | - |
| shipped balance | {"magmaw.hp":0.76,"magmaw.damage":0.28} |
| tagline | Gather wood and stone, craft tools, break the seals and sail home from the volcano. |
| goal | Defeat Magmaw in the Fire Crater, then bring 3 Raft Parts to Raft Dock. |

## At a glance

- Verify now, static: ok; 0 errors, 13 warnings, 0 code fixes it would apply.
- Verify now, full: ok; 0 errors, 17 warnings; 13/13 playtests won; balance found {"magmaw.hp":0.76,"magmaw.damage":0.28} (shipped {"magmaw.hp":0.76,"magmaw.damage":0.28}).
- Plain-text issues: 0.
- World check: 1 issues (seal).
- Mission plan: a winning path; 10 missions on it.
- Assets: 211 slots, 0 generated, 0 missing, 9 flagged (figure: not the species or sex the look tags say 2, shared 2, kind 5, poor match 3).

## Verify, static only

2037 ms. 

| severity | code | fixed | path | message | hint |
|---|---|---|---|---|---|
| warn | dialogue.unreachable_node |  | dialogues[0].nodes[1] | Node tools_active of captain_rosa_talk is never reached from a start or another node. | Link to "tools_active" from a node's next or a choice, add it as a start, or delete it. |
| warn | dialogue.unreachable_node |  | dialogues[0].nodes[2] | Node roof_offer of captain_rosa_talk is never reached from a start or another node. | Link to "roof_offer" from a node's next or a choice, add it as a start, or delete it. |
| warn | dialogue.unreachable_node |  | dialogues[0].nodes[3] | Node roof_active of captain_rosa_talk is never reached from a start or another node. | Link to "roof_active" from a node's next or a choice, add it as a start, or delete it. |
| warn | flag.unused |  | quests[3].rewards[1] | Flag "vine_seal_ready" is set but nothing reads it, so it has no effect. | Use it in a dialogue start or choice condition, a gate or a rule, or remove the set_flag. |
| warn | flag.unused |  | quests[5].rewards[2] | Flag "vine_temple_open" is set but nothing reads it, so it has no effect. | Use it in a dialogue start or choice condition, a gate or a rule, or remove the set_flag. |
| warn | flag.unused |  | quests[6].rewards[0] | Flag "nell_saved" is set but nothing reads it, so it has no effect. | Use it in a dialogue start or choice condition, a gate or a rule, or remove the set_flag. |
| warn | flag.unused |  | quests[7].rewards[1] | Flag "iron_pick_ready" is set but nothing reads it, so it has no effect. | Use it in a dialogue start or choice condition, a gate or a rule, or remove the set_flag. |
| warn | flag.unused |  | quests[9].rewards[0] | Flag "ash_slopes_open" is set but nothing reads it, so it has no effect. | Use it in a dialogue start or choice condition, a gate or a rule, or remove the set_flag. |
| warn | flag.unused |  | quests[10].rewards[1] | Flag "crater_gate_open" is set but nothing reads it, so it has no effect. | Use it in a dialogue start or choice condition, a gate or a rule, or remove the set_flag. |
| warn | flag.unused |  | objects[6].flag | Flag "temple_lit" is set but nothing reads it, so it has no effect. | Use it in a dialogue start or choice condition, a gate or a rule, or remove the set_flag. |
| warn | wild.food |  | creatures[1].food | Creature jungle_hen is tamed with taro, but nothing gives taro. | Make taro drop from a natural block, an animal or a crop, add a recipe for it, or give some at the start. |
| warn | item.unobtainable |  | items[14] | Nothing gives the player wood: no treasure beat, chest, drop, shop, start item or give_item names it. | Name it in a treasure or secret beat ref, a drop, a shop or a give_item action, or delete it. |
| warn | item.unobtainable |  | items[36] | Nothing gives the player taro: no treasure beat, chest, drop, shop, start item or give_item names it. | Name it in a treasure or secret beat ref, a drop, a shop or a give_item action, or delete it. |
| info | verify.playtests_skipped |  |  | No playtest stage ran, so ok reflects static checks only. |  |

## Verify, full (re-run now)

120681 ms. Plays with the spec's own numbers and auto-balances again (VerifyOptions takes no balance). 

| seed | skill | outcome | seconds | deaths | quests done | stuck |
|---|---|---|---|---|---|---|
| 1234 | mid | won | 17 | 0 | tools_from_driftwood |  |
| 1234 | mid | won | 69.4 | 0 | roof_before_dark |  |
| 1234 | mid | won | 26.4 | 0 | supper_at_tamos_hut |  |
| 1234 | mid | won | 31.5 | 0 | stone_for_a_pick |  |
| 1234 | mid | won | 193.7 | 0 | break_the_vine_seal |  |
| 1234 | mid | won | 93.5 | 0 | nell_in_the_dark |  |
| 1234 | mid | won | 191.9 | 0 | the_iron_vein |  |
| 1234 | mid | won | 111.4 | 0 | break_the_basalt |  |
| 1234 | mid | won | 162 | 0 | key_of_sunstone |  |
| 1234 | mid | won | 372.9 | 0 | the_sail_of_magmaw |  |
| 1234 | mid | won | 31 | 0 | a1_lagoon_fishing |  |
| 1234 | mid | won | 34.9 | 0 | a2_turtle_friend |  |
| 1234 | mid | won | 6.2 | 0 | a3_lagoon_stashes |  |

| severity | code | fixed | path | message | hint |
|---|---|---|---|---|---|
| warn | dialogue.unreachable_node |  | dialogues[0].nodes[1] | Node tools_active of captain_rosa_talk is never reached from a start or another node. | Link to "tools_active" from a node's next or a choice, add it as a start, or delete it. |
| warn | dialogue.unreachable_node |  | dialogues[0].nodes[2] | Node roof_offer of captain_rosa_talk is never reached from a start or another node. | Link to "roof_offer" from a node's next or a choice, add it as a start, or delete it. |
| warn | dialogue.unreachable_node |  | dialogues[0].nodes[3] | Node roof_active of captain_rosa_talk is never reached from a start or another node. | Link to "roof_active" from a node's next or a choice, add it as a start, or delete it. |
| warn | flag.unused |  | quests[3].rewards[1] | Flag "vine_seal_ready" is set but nothing reads it, so it has no effect. | Use it in a dialogue start or choice condition, a gate or a rule, or remove the set_flag. |
| warn | flag.unused |  | quests[5].rewards[2] | Flag "vine_temple_open" is set but nothing reads it, so it has no effect. | Use it in a dialogue start or choice condition, a gate or a rule, or remove the set_flag. |
| warn | flag.unused |  | quests[6].rewards[0] | Flag "nell_saved" is set but nothing reads it, so it has no effect. | Use it in a dialogue start or choice condition, a gate or a rule, or remove the set_flag. |
| warn | flag.unused |  | quests[7].rewards[1] | Flag "iron_pick_ready" is set but nothing reads it, so it has no effect. | Use it in a dialogue start or choice condition, a gate or a rule, or remove the set_flag. |
| warn | flag.unused |  | quests[9].rewards[0] | Flag "ash_slopes_open" is set but nothing reads it, so it has no effect. | Use it in a dialogue start or choice condition, a gate or a rule, or remove the set_flag. |
| warn | flag.unused |  | quests[10].rewards[1] | Flag "crater_gate_open" is set but nothing reads it, so it has no effect. | Use it in a dialogue start or choice condition, a gate or a rule, or remove the set_flag. |
| warn | flag.unused |  | objects[6].flag | Flag "temple_lit" is set but nothing reads it, so it has no effect. | Use it in a dialogue start or choice condition, a gate or a rule, or remove the set_flag. |
| warn | wild.food |  | creatures[1].food | Creature jungle_hen is tamed with taro, but nothing gives taro. | Make taro drop from a natural block, an animal or a crop, add a recipe for it, or give some at the start. |
| warn | item.unobtainable |  | items[14] | Nothing gives the player wood: no treasure beat, chest, drop, shop, start item or give_item names it. | Name it in a treasure or secret beat ref, a drop, a shop or a give_item action, or delete it. |
| warn | item.unobtainable |  | items[36] | Nothing gives the player taro: no treasure beat, chest, drop, shop, start item or give_item names it. | Name it in a treasure or secret beat ref, a drop, a shop or a give_item action, or delete it. |
| warn | world.check |  | regions[0] | The world check flags seal in open: ash_slopes reachable with its gates closed at 201,119. | Usually a generator limit; if a playtest also stalls there, simplify the beats of open near that spot. |
| warn | playtest.open_stage_unplayed |  | quests[2].stages[3] | Mission "Supper at Tamo's Hut" (supper_at_tamos_hut), stage 4 "Collect 1 Cooked Fish or cooked meat at a campfire" (collect cooked_fish) passed in the moment it began (seed 1234): the player never plays it. | Drop the stage, or ask for something the player has not done yet: a talk that is not to the mission's own giver right after taking it, a place the mission has not just been at, a pursuit that is on when the stage begins. |
| warn | playtest.open_stage_unplayed |  | quests[3].stages[3] | Mission "Stone for a Pick" (stone_for_a_pick), stage 4 "Find the Raft Part at the Rock Quarry" (collect raft_part) passed in the moment it began (seed 1234): the player never plays it. | Drop the stage, or ask for something the player has not done yet: a talk that is not to the mission's own giver right after taking it, a place the mission has not just been at, a pursuit that is on when the stage begins. |
| warn | playtest.open_stage_unplayed |  | quests[10].stages[3] | Mission "Key of Sunstone" (key_of_sunstone), stage 4 "Find the Raft Part at Sunstone Ridge" (collect raft_part) passed in the moment it began (seed 1234): the player never plays it. | Drop the stage, or ask for something the player has not done yet: a talk that is not to the mission's own giver right after taking it, a place the mission has not just been at, a pursuit that is on when the stage begins. |
| info | balance.applied |  |  | Auto-balance multipliers (open-world bosses): magmaw.hp x1.8, magmaw.damage x0.58. |  |
| info | human.balanced |  | bosses[0] | For our test player (average skill) (standard) Magmaw was hard (usual try 5); now health x0.76, damage x0.28: ok, usual try 1. |  |

## Plain-text issues

_(none)_

## World

buildWorld(spec, 1234): 4 areas. Checker: issues below.

|  |  |
|---|---|
| size | 256 x 256 |
| districts | 4 |
| pois | 10 |
| poiKinds | {"home":1,"fishing":1,"dock":1,"shop":1,"landmark":2,"workshop":1,"tower":1,"ruin":1,"cave":1} |
| buildings | 122 |
| roads | 233 |
| interiors | 3 |
| climbs | 0 |
| secrets | 31 |

| area | region | view | size | rooms | spawns |
|---|---|---|---|---|---|
| open | wreck_beach | top | 256x256 | 0 | object 12, npc 6 |
| int_tamos_hut | palm_jungle | top | 16x12 | 0 | npc 1, object 1 |
| int_iron_vein_hall | vine_temple | top | 14x10 | 0 | object 1 |
| fire_crater | fire_crater | top | 49x56 | 1 | npc 1, object 1, boss 1 |

World checker issues:

| area | kind | what |
|---|---|---|
| open | seal | ash_slopes reachable with its gates closed at 201,119 |

Open-world reach: 26281 tiles reachable with every gate closed, 47248 with gates opened.

Block supply against estimated demand:

| item | supply | demand |
|---|---|---|
| coal | 730 | 16 |
| coconut | 2734 | 4 |
| fibre | 5686 | 11 |
| iron_ore | 50 | 18 |
| log | 7167 | 26 |
| stone | 2764 | 27 |
| sunstone | 131 | 9 |

## Districts

| region | layout / biome | difficulty | connections (gate) | enemies (weight) | boss | landmarks | district |
|---|---|---|---|---|---|---|---|
| Wreck Beach (wreck_beach) START | top_open / beach | 1 | palm_jungle | night_crab 3 night |  | driftwood_camp, lagoon_pier, raft_dock | shore, density 1, traffic 0, peds 0, safe |
| Palm Jungle (palm_jungle) | top_open / jungle | 2 | wreck_beach, vine_temple [tool pick x2] | wild_boar 3 day, fruit_bat 2 night, night_crab 1 night |  | tamos_hut, boar_wallow, rock_quarry | wilds, density 2, traffic 0, peds 0 |
| Vine Temple (vine_temple) | top_open / temple | 4 | palm_jungle, ash_slopes [tool pick x3] | vine_snapper 3, stone_guardian 2, fruit_bat 1 night |  | temple_steps, iron_vein_hall | oldtown, density 3, traffic 0, peds 0 |
| Ash Slopes (ash_slopes) | top_open / volcano | 6 | vine_temple, fire_crater [key crater_key] | lava_toad 3, wild_boar 1.5 day, stone_guardian 1.5, fruit_bat 1.5 night |  | sunstone_ridge, crater_gate | wasteland, density 2, traffic 0, peds 0 |
| Fire Crater (fire_crater) | top_arena / volcano | 8 | ash_slopes | stone_guardian 3, lava_toad 1.5, wild_boar 1.5 | magmaw | lava_ring |  |

## Missions and quests

Mission plan: won (paced); order: tools_from_driftwood > roof_before_dark > supper_at_tamos_hut > stone_for_a_pick > break_the_vine_seal > nell_in_the_dark > the_iron_vein > break_the_basalt > key_of_sunstone > the_sail_of_magmaw.

### Tools from Driftwood (tools_from_driftwood)

story mission, act 1, from Captain Rosa, reward tier 1. Gather wood and stone on Wreck Beach and craft a workbench and the Stone Axe. Captain Rosa shows you how, and the axe lets you chop trees.

| # | objective | stage text (model) | engine instruction | target | timer | fail |
|---|---|---|---|---|---|---|
| 1 | gather log x4 | Gather 4 Logs on Wreck Beach | Chop 4 Logs on Wreck Beach. | a Palm Tree (open 72,80) |  |  |
| 2 | gather stone x2 | Gather 2 Stones in the Palm Jungle | Mine 2 Stone on the Ash Slopes. | a Gray Stone (open 126,80) |  |  |

### Roof Before Dark (roof_before_dark)

story mission, act 1, from Captain Rosa, reward tier 1, requires quest tools_from_driftwood. Build a shelter, a bed and a campfire at Driftwood Camp, then hold off the Night Crabs. You get a safe place to sleep.

| # | objective | stage text (model) | engine instruction | target | timer | fail |
|---|---|---|---|---|---|---|
| 1 | build  -> driftwood_camp x6 | Build 6 shelter blocks at Driftwood Camp | Place 6 blocks at Driftwood Camp. | Driftwood Camp (open 73,93) |  |  |
| 2 | craft campfire_item | Craft a Campfire at your workbench | Make a Campfire. You need 3 more Stone. |  |  |  |
| 3 | survive  x40 | Survive the night at Driftwood Camp for 40 seconds | Survive for 40 seconds. |  |  |  |
| 4 | defeat night_crab x4 | Defeat 4 Night Crabs at Driftwood Camp | Defeat 4 Night Crabs on Wreck Beach (0 of 4). | a Night Crab (open 103,93) |  |  |

### Supper at Tamo's Hut (supper_at_tamos_hut)

story mission, act 1, from Captain Rosa, reward tier 2, requires quest roof_before_dark. Walk to Tamo's Hut in Palm Jungle, hunt a Wild Boar at Boar Wallow and cook the meat. Tamo opens his shop and you get the Throwing Spear.

| # | objective | stage text (model) | engine instruction | target | timer | fail |
|---|---|---|---|---|---|---|
| 1 | reach tamos_hut | Reach Tamo's Hut in Palm Jungle | Reach Tamo's Hut in the Palm Jungle. | Tamo's Hut (open 94,158) |  |  |
| 2 | talk tamo | Talk to Tamo at Tamo's Hut | Talk to Tamo in Tamo's Hut in the Palm Jungle. | Tamo's Hut (open 94,158) |  |  |
| 3 | defeat wild_boar | Defeat a Wild Boar at Boar Wallow | Defeat a Wild Boar. |  |  |  |
| 4 | collect cooked_fish | Collect 1 Cooked Fish or cooked meat at a campfire | Open Tamo's Supply Chest in Tamo's Hut in the Palm Jungle to get Shells. | Tamo's Hut (open 94,158) |  |  |

### Stone for a Pick (stone_for_a_pick)

story mission, act 1, from Tamo, reward tier 2, requires quest supper_at_tamos_hut. Mine stone at the Rock Quarry in Palm Jungle, craft the Stone Pick and find the first Raft Part. Tamo pays you and the vine seal is next.

| # | objective | stage text (model) | engine instruction | target | timer | fail |
|---|---|---|---|---|---|---|
| 1 | reach rock_quarry | Reach the Rock Quarry in Palm Jungle | Reach Rock Quarry in the Palm Jungle. | Rock Quarry (open 118,153) |  |  |
| 2 | gather stone x4 | Gather 4 stone at the Rock Quarry | Mine 4 Stone on the Ash Slopes. | a Gray Stone (open 126,80) |  |  |
| 3 | craft stone_pick | Craft the Stone Pick at your workbench | Make a Stone Pick at a Workbench. You need 2 more Planks. | Driftwood Camp (open 73,93) |  |  |
| 4 | collect raft_part | Find the Raft Part at the Rock Quarry | Pick up the Raft Part in the Palm Jungle. | the Raft Part (open 118,153) |  |  |

### Lagoon Fishing (a1_lagoon_fishing)

activity mission, act 1, from place lagoon_pier, reward tier 1, repeatable, requires quest tools_from_driftwood. Catch fish at Lagoon Pier on Wreck Beach. You get Cooked Fish and Shells every time.

| # | objective | stage text (model) | engine instruction | target | timer | fail |
|---|---|---|---|---|---|---|
| 1 | collect cooked_fish x2 | Collect 2 Cooked Fish at Lagoon Pier | Collect 2 Cooked Fish (0 of 2). Open Tamo's Supply Chest in Tamo's Hut in the Palm Jungle to get Shells. | Tamo's Hut (open 94,158) |  |  |

### Break the Vine Seal (break_the_vine_seal)

story mission, act 2, from Tamo, reward tier 2, requires quest stone_for_a_pick. Break the Vine Seal at Temple Steps with the Stone Pick. Tamo gives you the Fire Torch so you can see inside the Vine Temple.

| # | objective | stage text (model) | engine instruction | target | timer | fail |
|---|---|---|---|---|---|---|
| 1 | reach temple_steps | Reach Temple Steps in Vine Temple | Reach the Temple Steps in the Vine Temple. | the Temple Steps (open 157,134) |  |  |
| 2 | reach palm_jungle | Reach the Palm Jungle | Reach the Palm Jungle. | the Palm Jungle (open 92,148) |  |  |
| 3 | choice seat_decided | Tell Tamo your choice | Talk to Tamo in Tamo's Hut in the Palm Jungle and make your choice. | Tamo's Hut (open 94,158) |  |  |

### Nell in the Dark (nell_in_the_dark)

story mission, act 2, from Captain Rosa, reward tier 2, requires quest break_the_vine_seal. Talk to Nell at the Temple Steps, defeat 2 Vine Snappers in the Vine Temple, then take Nell to Driftwood Camp on Wreck Beach. Nell becomes a friend at camp.

| # | objective | stage text (model) | engine instruction | target | timer | fail |
|---|---|---|---|---|---|---|
| 1 | talk nell | Find Nell in the Vine Temple | Talk to Nell at the Temple Steps in the Vine Temple. | Nell (open 157,133) |  |  |
| 2 | defeat vine_snapper x2 | Defeat 2 Vine Snappers at Temple Steps | Defeat 2 Vine Snappers in the Vine Temple (0 of 2). | a Vine Snapper (open 156,132) |  |  |
| 3 | escort nell -> driftwood_camp | Lead Nell to Driftwood Camp | Go back for Nell. | Nell (open 157,133) |  | npc_dies nell |

### The Iron Vein (the_iron_vein)

story mission, act 2, from Nell, reward tier 3, requires quest nell_in_the_dark. Reach the Iron Vein Hall in the Vine Temple. Beat the Stone Guardian, mine Iron Ore and make the Iron Pick.

| # | objective | stage text (model) | engine instruction | target | timer | fail |
|---|---|---|---|---|---|---|
| 1 | reach iron_vein_hall | Reach Iron Vein Hall in Vine Temple | Reach Iron Vein Hall in the Vine Temple. | Iron Vein Hall (open 162,134) |  |  |
| 2 | defeat stone_guardian | Defeat the Stone Guardian in Iron Vein Hall | Defeat a Stone Guardian in the Vine Temple. | a Stone Guardian (open 161,132) |  |  |
| 3 | gather iron_ore x3 | Gather 3 Iron Ore in Iron Vein Hall | Mine 3 Iron Ore in the Vine Temple. | the Vine Temple (open 212,164) |  |  |
| 4 | craft iron_pick | Craft the Iron Pick at your workbench | Make an Iron Pick at an Anvil. You need 3 more Iron Ingots. | Driftwood Camp (open 73,93) |  |  |
| 5 | collect raft_part x2 | Collect the second Raft Part | Collect 2 Raft Parts (0 of 2). 1 is on the Ash Slopes. | the Raft Part (open 129,68) |  |  |

### Turtle Friend (a2_turtle_friend)

side mission, act 2, from Old Shell, reward tier 1, requires quest break_the_vine_seal. Feed fish to Old Shell at Lagoon Pier to tame him. He carries you across the lagoon, and you earn Shells.

| # | objective | stage text (model) | engine instruction | target | timer | fail |
|---|---|---|---|---|---|---|
| 1 | tame sea_turtle | Tame the Sea Turtle | Tame a Sea Turtle on Wreck Beach: feed it Cooked Fish 2 times. | Wreck Beach (open 60,92) |  |  |

### Break the Basalt (break_the_basalt)

story mission, act 3, from Captain Rosa, reward tier 3, requires quest the_iron_vein. Break the Basalt Seal with the Iron Pick and climb to Ember at Ash Slopes. Ember opens the way to Sunstone Ridge.

| # | objective | stage text (model) | engine instruction | target | timer | fail |
|---|---|---|---|---|---|---|
| 1 | reach vine_temple | Reach the Vine Temple | Reach the Vine Temple. | the Vine Temple (open 140,132) |  |  |
| 2 | reach sunstone_ridge | Reach Sunstone Ridge in Ash Slopes | Reach Sunstone Ridge on the Ash Slopes. | Sunstone Ridge (open 130,72) |  |  |
| 3 | talk ember | Talk to Ember at Sunstone Ridge | Talk to Ember at Sunstone Ridge on the Ash Slopes. | Ember (open 130,71) |  |  |

### Key of Sunstone (key_of_sunstone)

story mission, act 3, from Ember, reward tier 4, requires quest break_the_basalt. Mine Sunstone on Sunstone Ridge, craft the Crater Key and take the third Raft Part. The key opens the Crater Gate.

| # | objective | stage text (model) | engine instruction | target | timer | fail |
|---|---|---|---|---|---|---|
| 1 | gather sunstone x3 | Mine 3 Sunstone Ore at Sunstone Ridge | Mine 3 Sunstone on the Ash Slopes. | a Sunstone Ore (open 133,31) |  |  |
| 2 | defeat lava_toad x3 | Defeat 3 Lava Toads on Sunstone Ridge | Defeat 3 Lava Toads on the Ash Slopes (0 of 3). | a Lava Toad (open 128,73) |  |  |
| 3 | craft crater_key | Craft the Crater Key | Make the Crater Key at an Anvil. You need 3 more Sunstone. | Driftwood Camp (open 73,93) |  |  |
| 4 | collect raft_part | Find the Raft Part at Sunstone Ridge | Pick up the Raft Part on the Ash Slopes. | the Raft Part (open 130,72) |  |  |
| 5 | reach crater_gate | Reach the Crater Gate in Ash Slopes | Reach the Crater Gate on the Ash Slopes. | the Crater Gate (open 109,24) |  |  |

### Lagoon Stashes (a3_lagoon_stashes)

side mission, act 3, from Ike, reward tier 2, requires quest break_the_basalt. Ike gives you the Swim Fins. Swim the lagoon to find 2 hidden stashes and earn Shells.

| # | objective | stage text (model) | engine instruction | target | timer | fail |
|---|---|---|---|---|---|---|
| 1 | talk ike | Talk to Ike at Lagoon Pier | Talk to Ike at the Lagoon Pier on Wreck Beach. | Ike (open 53,104) |  |  |
| 2 | discover secret x2 | Swim to find 2 hidden stashes in the lagoon | Pick up the Gold Shells on Wreck Beach (0 of 2). | the Gold Shells (open 63,103) |  |  |

### The Sail of Magmaw (the_sail_of_magmaw)

finale mission, act 3, from place crater_gate, reward tier 5, requires quest key_of_sunstone. Reach the Lava Ring in the Fire Crater, defeat Magmaw in the Fire Crater, then talk to Dax at the Boar Wallow. Reach the Lava Ring in the Fire Crater and defeat Magmaw.

| # | objective | stage text (model) | engine instruction | target | timer | fail |
|---|---|---|---|---|---|---|
| 1 | reach lava_ring | Reach the Lava Ring in Fire Crater | Reach Lava Ring in the south of the Fire Crater. Its entrance is on the Ash Slopes. | the way to the Fire Crater (open 109,23) |  |  |
| 2 | defeat magmaw | Defeat Magmaw at the Lava Ring | Defeat Magmaw in the Fire Crater. Its entrance is on the Ash Slopes. | the way to the Fire Crater (open 109,23) |  |  |
| 3 | talk dax | Talk to Dax at the Boar Wallow | Talk to Dax at Boar Wallow in the Palm Jungle. | Dax (open 49,173) |  |  |

## Bosses

| boss | title | region | toughness | movement | phases: attacks |
|---|---|---|---|---|---|
| Magmaw (magmaw) | Tusk of the Mountain | fire_crater | 2 | stalk | 1 (to 66%): slam p3s2, charge p2s2, summon p1s2; 2 (to 33%): rain p2s2, sweep_melee p3s2, ring p2s3; 3 (to 0%): leap p3s3, spikes p2s3, enrage p3s3, charge p3s3 |

## Enemies

| enemy | archetype | toughness / speed / power | element | faction | regions |
|---|---|---|---|---|---|
| Night Crab (night_crab) | swarm | 1 / 3 / 1 | none |  | wreck_beach, palm_jungle |
| Wild Boar (wild_boar) | charger | 2 / 3 / 2 | none |  | palm_jungle, ash_slopes, fire_crater |
| Fruit Bat (fruit_bat) | flyer | 1 / 4 / 2 | none |  | palm_jungle, vine_temple, ash_slopes |
| Vine Snapper (vine_snapper) | ambusher | 2 / 4 / 3 | poison |  | vine_temple |
| Stone Guardian (stone_guardian) | guard | 3 / 2 / 3 | none |  | vine_temple, ash_slopes, fire_crater |
| Lava Toad (lava_toad) | lobber | 3 / 2 / 4 | fire |  | ash_slopes, fire_crater |

## People

| npc | role | region | dialogue | shop | gives missions |
|---|---|---|---|---|---|
| Captain Rosa (captain_rosa) | Mentor and main quest giver | Wreck Beach | captain_rosa_talk |  | tools_from_driftwood, roof_before_dark, supper_at_tamos_hut, nell_in_the_dark, break_the_basalt |
| Tamo (tamo) | Shopkeeper and side giver | Palm Jungle | tamo_talk | cooked_fish 20, coconut 20, iron_armor 60, coconut_bomb 150 | stone_for_a_pick, break_the_vine_seal |
| Old Shell (old_shell) | Tamed companion | Wreck Beach | old_shell_talk |  | a2_turtle_friend |
| Dax (dax) | Rival | Palm Jungle | dax_talk |  |  |
| Nell (nell) | Ship's cook, can be saved | Vine Temple | nell_talk |  | the_iron_vein |
| Ike (ike) | Informant | Wreck Beach | ike_talk |  | a3_lagoon_stashes |
| Ember (ember) | Act three giver | Ash Slopes | ember_talk |  | key_of_sunstone |
| Magmaw (magmaw) | Final boss | Fire Crater | magmaw_talk |  |  |

## Assets

211 slots, 0 generated, 0 missing, 9 flagged (figure: not the species or sex the look tags say 2, shared 2, kind 5, poor match 3). Library manifest: library/manifest.json of this checkout. "text" is the pipeline's relevance of the asset to the slot's look tags (below 2 counts as poor); "best" the library's best by text alone.

### Flagged slots

| slot | for | asset | source | hue | text | best | flags |
|---|---|---|---|---|---|---|---|
| boss:magmaw | Magmaw | bos_lava_titan (Lava Titan) | library |  | 7.4 | bos_lava_titan 7.4 | figure: not the species or sex the look tags say; shared with npc:magmaw |
| npc:old_shell | Old Shell | crt_turtle (Turtle) | library |  |  |  | kind: creature asset for a character slot |
| portrait:old_shell | portrait of Old Shell | crt_turtle (Turtle) | library |  |  |  | kind: creature asset for a character slot |
| npc:dax | Dax | npc_pirate (Old Pirate) | library |  | 0 | chr_fb_dock_porter 5.2 | poor match (library has chr_fb_dock_porter at 5.2) |
| npc:magmaw | Magmaw | bos_lava_titan (Lava Titan) | library |  |  |  | kind: boss asset for a character slot; figure: not the species or sex the look tags say; shared with boss:magmaw |
| portrait:magmaw | portrait of Magmaw | bos_lava_titan (Lava Titan) | library |  |  |  | kind: boss asset for a character slot |
| item:workbench_item | Workbench | itm_brick (Brick) | library |  | 0 | itm_wooden_axe 8.7 | poor match (library has itm_wooden_axe at 8.7) |
| weapon:coconut_bomb | Coconut Bomb | itm_fuse_bomb (Fuse Bomb) | library |  |  |  | kind: item asset for a weapon slot |
| vehicle:sea_turtle_mount | Sea Turtle | veh_riding_lizard (Riding Lizard) | library | 94 | 1.9 | veh_fb_street_racer 4.4 | poor match (library has veh_fb_street_racer at 4.4) |

### Other entity slots

| slot | for | asset | source | hue | text |
|---|---|---|---|---|---|
| player | Kai | chr_hermit_crab_knight (Hermit Crab Knight) | library |  | 4.8 |
| enemy:night_crab | Night Crab | enm_fb_barnacle_crab (Barnacle Crab) | library |  | 13.1 |
| enemy:wild_boar | Wild Boar | enm_rime_boar (Rime Boar) | library |  | 5.5 |
| enemy:fruit_bat | Fruit Bat | enm_forest_bat (Leaf Bat) | library |  | 5 |
| enemy:vine_snapper | Vine Snapper | enm_flower_turret (Snap Flower) | library |  | 2.8 |
| enemy:stone_guardian | Stone Guardian | enm_stone_statue (Stone Statue) | library |  | 23.4 |
| enemy:lava_toad | Lava Toad | enm_lava_toad (Lava Toad) | library |  | 16.5 |
| npc:captain_rosa | Captain Rosa | chr_pirate_captain (Pirate Girl) | library |  | 7.1 |
| npc:tamo | Tamo | chr_fb_island_elder (Island Elder) | library |  | 5.1 |
| npc:nell | Nell | npc_healer (Healer) | library |  | 5.4 |
| npc:ike | Ike | npc_raincoat_boy (Raincoat Boy) | library |  | 13 |
| npc:ember | Ember | npc_blacksmith (Blacksmith) | library |  | 3.6 |
| item:stone_pick | Stone Pick | itm_stone_pick (Stone Pick) | library |  | 16.1 |
| item:iron_pick | Iron Pick | itm_iron_pick (Iron Pick) | library |  | 14.1 |
| item:fire_torch | Fire Torch | itm_torch_stick (Torch Stick) | library |  | 11.1 |
| item:swim_fins | Swim Fins | itm_swim_flippers (Swim Flippers) | library |  | 12 |
| item:crater_key | Crater Key | itm_sunkey (Sunkey) | library |  | 10.9 |
| item:raft_part | Raft Part | itm_fibre_bundle (Fibre Bundle) | library |  | 11 |
| item:shells | Shells | itm_spiral_shell (Spiral Shell) | library |  | 20.2 |
| item:cooked_fish | Cooked Fish | itm_grilled_fish (Grilled Fish) | library |  | 18.9 |
| item:gold_shells | Gold Shells | itm_seashell (Seashell) | library |  | 5.3 |
| item:coconut | Coconut | itm_potatoes (Potatoes) | library |  | 3.7 |
| item:iron_armor | Iron Armor | itm_leather_armour (Leather Armour) | library |  | 8 |
| item:coconut_bomb | Coconut Bomb | itm_round_bomb (Round Bomb) | library |  | 13.4 |
| item:sail | Sail | itm_torn_page (Torn Page) | library |  | 7.5 |
| item:sunstone | Sunstone | itm_sunstone (Sunstone) | library |  | 18.7 |
| item:wood | Wood | itm_log (Log) | library |  | 16.7 |
| item:stone | Stone | itm_stone_chunk (Stone Chunk) | library |  | 25 |
| item:iron_ore | Iron Ore | itm_iron_ore (Iron Ore) | library |  | 11.9 |
| item:boar_meat | Boar Meat | itm_raw_meat (Raw Meat) | library |  | 18.4 |
| item:stash_note | Rosa's Note | itm_folded_note (Folded Note) | library |  | 13.2 |
| item:log | Log | itm_log (Log) | library |  | 13 |
| item:plank | Plank | itm_plank (Plank) | library |  | 16.5 |
| item:fibre | Fibre | itm_fibre_bundle (Fibre Bundle) | library |  | 17.7 |
| item:coal | Coal | itm_coal (Coal) | library |  | 25.2 |
| item:iron_ingot | Iron Ingot | itm_iron_ingot (Iron Ingot) | library |  | 19.8 |
| item:taro_root | Taro Root | itm_clay_ball (Clay Ball) | library |  | 3.7 |
| item:raw_fish | Raw Fish | itm_raw_fish (Raw Fish) | library |  | 25.8 |
| item:spear_item | Throwing Spear | itm_spear (Spear) | library |  | 8.6 |
| item:fishing_rod | Fishing Rod | itm_fishing_rod (Fishing Rod) | library |  | 22.1 |
| item:campfire_item | Campfire | itm_lost_ring (Lost Ring) | library |  | 9.9 |
| item:furnace_item | Furnace | itm_stone_chunk (Stone Chunk) | library |  | 6.6 |
| item:anvil_item | Anvil | itm_iron_ingot (Iron Ingot) | library |  | 7.2 |
| item:palm_bed_item | Palm Bed | itm_golden_leaf (Golden Leaf) | library |  | 6.6 |
| item:torch_item | Torch Item | itm_torch_stick (Torch Stick) | library |  | 16 |
| item:raw_boar_meat | Raw Boar Meat | itm_raw_meat (Raw Meat) | library |  | 18.8 |
| item:roast_boar | Roast Boar | itm_roast_leg (Roast Leg) | library |  | 11 |
| item:taro | Taro | itm_vegetables (Vegetables) | library |  | 4 |
| item:baked_taro | Baked Taro | itm_rye_loaf (Rye Loaf) | library |  | 5.3 |
| item:egg | Egg | itm_eggs (Eggs) | library |  | 8.6 |
| item:fried_egg | Fried Egg | itm_fried_egg (Fried Egg) | library |  | 15.6 |
| item:boar_hide | Boar Hide | itm_leather (Leather) | library |  | 9.5 |
| item:rosas_log | Rosas Log | itm_folded_note (Folded Note) | library |  | 16.7 |
| item:torn_recipe | Torn Recipe | itm_folded_note (Folded Note) | library |  | 16.7 |
| item:daxs_map | Daxs Map | itm_map_scrap (Map Scrap) | library |  | 12.1 |
| item:wood_axe | Wood Axe | itm_wooden_axe (Wooden Axe) | library |  | 11.1 |
| item:wood_pick | Wood Pick | itm_wooden_pick (Wooden Pick) | library |  | 10.9 |
| item:plank_wall_item | Plank Wall | itm_plank (Plank) | library |  | 14.3 |
| weapon:stone_axe | Stone Axe | wpn_held_stone_axe (Held Stone Axe) | library |  | 12 |
| weapon:throwing_spear | Throwing Spear | wpn_throwing_spear (Throwing Spear) | library |  | 7.2 |
| creature:wild_boar | Wild Boar | crt_wild_boar (Wild Boar) | library |  | 24.9 |
| creature:jungle_hen | Jungle Hen | crt_hen_w (Hen) | library |  | 3.6 |
| creature:beach_crab_pup | Beach Crab Pup | crt_hermit_crab (Hermit Crab) | library |  | 17.7 |
| creature:sea_turtle | Sea Turtle | crt_turtle (Turtle) | library |  | 18.7 |
| creature:lagoon_snapper | Lagoon Snapper | crt_reef_fish (Reef Fish) | library |  | 5.7 |
| creature:reef_grouper | Reef Grouper | crt_reef_fish (Reef Fish) | library |  | 14.1 |

### World slots (136 unflagged)

| slot | asset | alts |
|---|---|---|
| portrait:player | chr_hermit_crab_knight (Hermit Crab Knight) | 0 |
| proj:lava_toad | prj_lava_ball (Lava Ball) | 3 |
| proj:magmaw | prj_lava_ball (Lava Ball) | 3 |
| portrait:captain_rosa | chr_pirate_captain (Pirate Girl) | 0 |
| portrait:tamo | chr_fb_island_elder (Island Elder) | 0 |
| portrait:dax | npc_pirate (Old Pirate) | 0 |
| portrait:nell | npc_healer (Healer) | 0 |
| portrait:ike | npc_raincoat_boy (Raincoat Boy) | 0 |
| portrait:ember | npc_blacksmith (Blacksmith) | 0 |
| proj:throwing_spear | prj_fire_arrow (Fire Arrow) | 3 |
| proj:coconut_bomb | prj_fuse_bomb_shot (Fuse Bomb Shot) | 3 |
| object:home_bed | prop_straw_bed (Straw Bed) | 7 |
| objtype:bed:beach | prop_cosy_cabin_bed (Cosy Cabin Bed) | 7 |
| object:camp_fire | obj_campfire_wood (Wood Campfire) | 0 |
| objtype:campfire:beach | obj_campfire_wood (Wood Campfire) | 0 |
| object:pier_sign | obj_sign_wood (Wood Sign) | 2 |
| objtype:sign:beach | obj_sign_wood (Wood Sign) | 2 |
| object:shop_chest | obj_chest_wood (Wood Chest) | 0 |
| objtype:chest:jungle | obj_chest_wood (Wood Chest) | 0 |
| object:jungle_part | obj_chest_wood (Wood Chest) | 0 |
| object:vine_seal_door | obj_door_wood (Wood Door) | 0 |
| objtype:door:temple | obj_door_wood (Wood Door) | 0 |
| object:temple_torch | obj_torch_wood (Wood Torch) | 0 |
| objtype:torch:temple | obj_torch_wood (Wood Torch) | 0 |
| object:temple_part | obj_chest_wood (Wood Chest) | 0 |
| objtype:chest:temple | obj_chest_wood (Wood Chest) | 0 |
| object:basalt_seal_door | obj_door_crypt (Bone Door) | 0 |
| objtype:door:volcano | obj_door_crypt (Bone Door) | 0 |
| object:slopes_part | obj_chest_crypt (Bone Chest) | 0 |
| objtype:chest:volcano | obj_chest_crypt (Bone Chest) | 0 |
| object:crater_door | obj_door_crypt (Bone Door) | 0 |
| object:crater_portal | obj_portal_crypt (Bone Portal) | 0 |
| objtype:portal:volcano | obj_portal_crypt (Bone Portal) | 0 |
| block:palm_tree | prop_date_palm (Date Palm) | 3 |
| block:jungle_tree | prop_jungle_kapok_tree (Kapok Tree) | 2 |
| block:coconut_bush | prop_berry_bush (Berry Bush) | 3 |
| block:fern | prop_kale_crop (Kale Crop) | 3 |
| block:sand | tex_blk_sand (Sand Block) | 3 |
| block:gray_stone | tex_blk_mossy_stone (Mossy Stone Block) | 3 |
| block:coal_seam | tex_blk_coal_ore (Coal Ore Block) | 3 |
| block:iron_ore | tex_blk_iron_ore (Iron Ore Block) | 3 |
| block:sunstone_ore | tex_blk_sunstone_ore (Sunstone Ore Block) | 3 |
| block:vine_seal | tex_blk_root_seal_stone (Root Seal Stone Block) | 3 |
| block:basalt_seal | tex_blk_ashstone (Ashstone Block) | 3 |
| block:taro_crop | prop_cabbage_crop (Cabbage Crop) | 3 |
| block:plank_wall | tex_blk_planks (Planks Block) | 3 |
| block:workbench | prop_workbench (Workbench) | 3 |
| block:campfire | prop_campfire (Campfire) | 3 |
| block:furnace | prop_furnace (Furnace) | 3 |
| block:anvil | prop_anvil (Anvil) | 3 |
| block:palm_bed | prop_leaf_bed (Leaf Bed) | 3 |
| block:torch | prop_beach_tiki_torch (Tiki Torch) | 3 |
| poi:home:beach | prop_poi_bamboo_hut (Bamboo Hut) | 1 |
| landmark:driftwood_camp | prop_poi_bamboo_hut (Bamboo Hut) | 9 |
| poi:fishing:beach | prop_poi_bait_shop (Bait Shop) | 1 |
| landmark:lagoon_pier | prop_poi_bait_shop (Bait Shop) | 7 |
| poi:dock:beach | prop_poi_wooden_jetty (Wooden Jetty) | 0 |
| landmark:raft_dock | prop_poi_wooden_jetty (Wooden Jetty) | 7 |
| terrain:beach:road | tex_fb_beach_road (Beach Road) | 2 |
| terrain:beach:facade | tex_fb_facade_beach_bamboo (Beach Bamboo Facade) | 3 |
| terrain:beach:roof | tex_fb_beach_roof (Beach Roof) | 0 |
| poi:shop:jungle | prop_poi_spear_and_net_hut (Spear And Net Hut) | 0 |
| landmark:tamos_hut | prop_poi_spear_and_net_hut (Spear And Net Hut) | 9 |
| poi:landmark:jungle | prop_poi_carved_posts (Carved Posts) | 11 |
| landmark:boar_wallow | prop_poi_carved_posts (Carved Posts) | 4 |
| poi:workshop:jungle | prop_poi_boat_shed (Boat Shed) | 0 |
| landmark:rock_quarry | prop_poi_boat_shed (Boat Shed) | 5 |
| terrain:jungle:road | tex_road_dirt_road (Dirt Road) | 0 |
| terrain:jungle:facade | tex_fb_facade_jungle_stilt (Jungle Stilt Facade) | 1 |
| terrain:jungle:roof | tex_fb_jungle_roof (Jungle Roof) | 0 |
| poi:tower:temple | prop_poi_bamboo_lookout (Bamboo Lookout) | 0 |
| landmark:temple_steps | prop_poi_bamboo_lookout (Bamboo Lookout) | 6 |
| poi:ruin:temple | prop_poi_shipwreck (Shipwreck) | 0 |
| landmark:iron_vein_hall | prop_poi_shipwreck (Shipwreck) | 5 |
| terrain:temple:road | tex_road_cobbled_lane (Cobbled Lane) | 0 |
| terrain:temple:marking | tex_city_marking (City Lane Marking) | 6 |
| terrain:temple:sidewalk | tex_temple_floor (Temple Floor) | 0 |
| terrain:temple:facade | tex_temple_wall (Temple Wall) | 0 |
| terrain:temple:roof | tex_fb_village_roof (Village Roof) | 0 |
| poi:landmark:volcano | prop_poi_basalt_cave_mouth (Basalt Cave Mouth) | 6 |
| landmark:sunstone_ridge | prop_volcano_fire_temple (Fire Temple) | 3 |
| poi:cave:volcano | prop_poi_sea_cave (Sea Cave) | 0 |
| landmark:crater_gate | prop_poi_basalt_cave_mouth (Basalt Cave Mouth) | 6 |
| terrain:volcano:road | tex_road_gravel_track (Gravel Track) | 0 |
| terrain:volcano:facade | tex_volcano_wall (Volcano Wall) | 0 |
| terrain:volcano:roof | tex_fb_village_roof (Village Roof) | 0 |
| backdrop:beach:far | bg_beach_far (Beach Far Layer) | 0 |
| backdrop:beach:mid | bg_beach_mid (Beach Mid Layer) | 0 |
| backdrop:beach:near | bg_beach_near (Beach Near Layer) | 0 |
| backdrop:jungle:far | bg_jungle_far (Jungle Far Layer) | 0 |
| backdrop:jungle:mid | bg_jungle_mid (Jungle Mid Layer) | 0 |
| backdrop:jungle:near | bg_jungle_near (Jungle Near Layer) | 0 |
| backdrop:temple:far | bg_temple_far (Temple Far Layer) | 0 |
| backdrop:temple:mid | bg_temple_mid (Temple Mid Layer) | 0 |
| backdrop:temple:near | bg_temple_near (Temple Near Layer) | 0 |
| backdrop:volcano:far | bg_volcano_far (Volcano Far Layer) | 0 |
| backdrop:volcano:mid | bg_volcano_mid (Volcano Mid Layer) | 0 |
| backdrop:volcano:near | bg_volcano_near (Volcano Near Layer) | 0 |
| landmark:lava_ring | prop_poi_basalt_cave_mouth (Basalt Cave Mouth) | 0 |
| objtype:chest:beach | obj_chest_wood (Wood Chest) | 0 |
| objtype:door:beach | obj_door_wood (Wood Door) | 0 |
| prop:beach:bush | prop_beach_beach_grass (Beach Grass) | 2 |
| prop:beach:light | prop_beach_beach_lantern (Beach Lantern) | 2 |
| prop:beach:small | prop_beach_crab (Crab) | 2 |
| prop:beach:water | prop_beach_seaweed (Seaweed) | 2 |
| prop:jungle:bush | prop_jungle_bird_of_paradise (Bird Of Paradise) | 2 |
| prop:jungle:container | prop_jungle_bamboo_crate (Bamboo Crate) | 2 |
| prop:jungle:furniture:shop | prop_jungle_bamboo_table (Bamboo Table) | 1 |
| prop:jungle:light | prop_jungle_glow_vine (Glow Vine) | 2 |
| prop:jungle:small | prop_jungle_jungle_flowers (Jungle Flowers) | 2 |
| prop:jungle:water | prop_jungle_water_lilies (Water Lilies) | 1 |
| prop:meadow:tall | prop_meadow_blossom_tree (Blossom Tree) | 2 |
| prop:temple:container | prop_temple_fruit_offering (Fruit Offering) | 2 |
| prop:temple:furniture | prop_temple_prayer_cushions (Prayer Cushions) | 1 |
| prop:temple:light | prop_temple_candle_stand (Candle Stand) | 2 |
| prop:temple:sign | prop_temple_prayer_plaque (Prayer Plaque) | 1 |
| prop:temple:structure | prop_temple_temple_gate (Temple Gate) | 3 |
| prop:volcano:bush | prop_volcano_ember_bush (Ember Bush) | 2 |
| prop:volcano:light | prop_volcano_fire_brazier (Fire Brazier) | 2 |
| prop:volcano:rock | prop_volcano_obsidian_rock (Obsidian Rock) | 2 |
| prop:volcano:sign | prop_volcano_danger_sign (Danger Sign) | 1 |
| prop:volcano:small | prop_volcano_embers (Embers) | 2 |
| prop:volcano:tall | prop_volcano_basalt_column (Basalt Column) | 2 |
| terrain:beach:floor | tex_beach_floor (Beach Floor) | 0 |
| terrain:beach:path | tex_beach_path (Beach Path) | 0 |
| terrain:beach:wall | tex_beach_wall (Beach Wall) | 4 |
| terrain:jungle:floor | tex_jungle_floor (Jungle Floor) | 0 |
| terrain:jungle:path | tex_jungle_path (Jungle Path) | 0 |
| terrain:jungle:wall | tex_jungle_wall (Jungle Wall) | 2 |
| terrain:meadow:floor | tex_meadow_floor (Meadow Floor) | 0 |
| terrain:temple:floor | tex_temple_floor (Temple Floor) | 0 |
| terrain:temple:path | tex_temple_path (Temple Path) | 0 |
| terrain:temple:wall | tex_temple_wall (Temple Wall) | 0 |
| terrain:volcano:floor | tex_volcano_floor (Volcano Floor) | 0 |
| terrain:volcano:path | tex_volcano_path (Volcano Path) | 0 |
| terrain:volcano:wall | tex_volcano_wall (Volcano Wall) | 0 |

Bundle slots the need list does not name (3): fx:explosion, fx:fire, fx:smoke

## Player-facing text

Every string the model wrote, roughly in the order a player meets them (the pipeline's text dump). The engine's own instructions are in the stage tables above.

```
Tagline: Gather wood and stone, craft tools, break the seals and sail home from the volcano.
Synopsis: You are Kai, a castaway whose ship sank near a sunny island. Gather materials, craft tools and build a shelter before night, then break the seals that block the Vine Temple and Ash Slopes. Defeat Magmaw in the Fire Crater to take the Sail, and bring 3 Raft Parts to Raft Dock.
Goal: Defeat Magmaw in the Fire Crater, then bring 3 Raft Parts to Raft Dock.

## Intro
- Start in Wreck Beach. Talk to Captain Rosa at the Driftwood Camp.
- Keep your fire lit, because Night Crabs come out after dark.

## Quests
* Tools from Driftwood (main): Gather wood and stone on Wreck Beach and craft a workbench and the Stone Axe. Captain Rosa shows you how, and the axe lets you chop trees.
    1. Gather 4 Logs on Wreck Beach    [gather log x4]
    2. Gather 2 Stones in the Palm Jungle    [gather stone x2]
* Roof Before Dark (main): Build a shelter, a bed and a campfire at Driftwood Camp, then hold off the Night Crabs. You get a safe place to sleep.
    1. Build 6 shelter blocks at Driftwood Camp    [build  -> driftwood_camp x6]
    2. Craft a Campfire at your workbench    [craft campfire_item]
    3. Survive the night at Driftwood Camp for 40 seconds    [survive  x40]
    4. Defeat 4 Night Crabs at Driftwood Camp    [defeat night_crab x4]
* Supper at Tamo's Hut (main): Walk to Tamo's Hut in Palm Jungle, hunt a Wild Boar at Boar Wallow and cook the meat. Tamo opens his shop and you get the Throwing Spear.
    1. Reach Tamo's Hut in Palm Jungle    [reach tamos_hut]
    2. Talk to Tamo at Tamo's Hut    [talk tamo]
    3. Defeat a Wild Boar at Boar Wallow    [defeat wild_boar]
    4. Collect 1 Cooked Fish or cooked meat at a campfire    [collect cooked_fish]
* Stone for a Pick (main): Mine stone at the Rock Quarry in Palm Jungle, craft the Stone Pick and find the first Raft Part. Tamo pays you and the vine seal is next.
    1. Reach the Rock Quarry in Palm Jungle    [reach rock_quarry]
    2. Gather 4 stone at the Rock Quarry    [gather stone x4]
    3. Craft the Stone Pick at your workbench    [craft stone_pick]
    4. Find the Raft Part at the Rock Quarry    [collect raft_part]
* Lagoon Fishing: Catch fish at Lagoon Pier on Wreck Beach. You get Cooked Fish and Shells every time.
    1. Collect 2 Cooked Fish at Lagoon Pier    [collect cooked_fish x2]
* Break the Vine Seal (main): Break the Vine Seal at Temple Steps with the Stone Pick. Tamo gives you the Fire Torch so you can see inside the Vine Temple.
    1. Reach Temple Steps in Vine Temple    [reach temple_steps]
    2. Reach the Palm Jungle    [reach palm_jungle]
    3. Tell Tamo your choice    [choice seat_decided]
* Nell in the Dark (main): Talk to Nell at the Temple Steps, defeat 2 Vine Snappers in the Vine Temple, then take Nell to Driftwood Camp on Wreck Beach. Nell becomes a friend at camp.
    1. Find Nell in the Vine Temple    [talk nell]
    2. Defeat 2 Vine Snappers at Temple Steps    [defeat vine_snapper x2]
    3. Lead Nell to Driftwood Camp    [escort nell -> driftwood_camp]
* The Iron Vein (main): Reach the Iron Vein Hall in the Vine Temple. Beat the Stone Guardian, mine Iron Ore and make the Iron Pick.
    1. Reach Iron Vein Hall in Vine Temple    [reach iron_vein_hall]
    2. Defeat the Stone Guardian in Iron Vein Hall    [defeat stone_guardian]
    3. Gather 3 Iron Ore in Iron Vein Hall    [gather iron_ore x3]
    4. Craft the Iron Pick at your workbench    [craft iron_pick]
    5. Collect the second Raft Part    [collect raft_part x2]
* Turtle Friend: Feed fish to Old Shell at Lagoon Pier to tame him. He carries you across the lagoon, and you earn Shells.
    1. Tame the Sea Turtle    [tame sea_turtle]
* Break the Basalt (main): Break the Basalt Seal with the Iron Pick and climb to Ember at Ash Slopes. Ember opens the way to Sunstone Ridge.
    1. Reach the Vine Temple    [reach vine_temple]
    2. Reach Sunstone Ridge in Ash Slopes    [reach sunstone_ridge]
    3. Talk to Ember at Sunstone Ridge    [talk ember]
* Key of Sunstone (main): Mine Sunstone on Sunstone Ridge, craft the Crater Key and take the third Raft Part. The key opens the Crater Gate.
    1. Mine 3 Sunstone Ore at Sunstone Ridge    [gather sunstone x3]
    2. Defeat 3 Lava Toads on Sunstone Ridge    [defeat lava_toad x3]
    3. Craft the Crater Key    [craft crater_key]
    4. Find the Raft Part at Sunstone Ridge    [collect raft_part]
    5. Reach the Crater Gate in Ash Slopes    [reach crater_gate]
* Lagoon Stashes: Ike gives you the Swim Fins. Swim the lagoon to find 2 hidden stashes and earn Shells.
    1. Talk to Ike at Lagoon Pier    [talk ike]
    2. Swim to find 2 hidden stashes in the lagoon    [discover secret x2]
* The Sail of Magmaw (main): Reach the Lava Ring in the Fire Crater, defeat Magmaw in the Fire Crater, then talk to Dax at the Boar Wallow. Reach the Lava Ring in the Fire Crater and defeat Magmaw.
    1. Reach the Lava Ring in Fire Crater    [reach lava_ring]
    2. Defeat Magmaw at the Lava Ring    [defeat magmaw]
    3. Talk to Dax at the Boar Wallow    [talk dax]

## Regions
* Banner: Wreck Beach: talk to Captain Rosa at Driftwood Camp.
    sign: East: Palm Jungle. Fish here with a rod. Get home before night: Night Crabs hate fire.
* Banner: Palm Jungle: Wild Boars charge here. Tamo sells gear.
* Banner: Vine Temple: find Nell and watch for Vine Snappers.
* Banner: Ash Slopes: Lava Toads spit fire. Talk to Ember.
* Banner: Fire Crater: defeat Magmaw to take the last Raft Part.

## Conversations
### Captain Rosa (Mentor and main quest giver, Wreck Beach)
  entry [quest break_the_basalt active] -> basalt_active
  entry [quest the_iron_vein done] -> basalt_offer
  entry [quest nell_in_the_dark active] -> nell_active
  entry [quest break_the_vine_seal done] -> nell_offer
  entry [quest supper_at_tamos_hut active] -> supper_active
  entry [quest roof_before_dark done] -> supper_offer
  entry [default] -> tools_offer
  tools_offer: Captain Rosa: Gather 4 Logs on Wreck Beach, deckhand. You get Planks for a Workbench and an axe. My leg stops me, so you chop.
  tools_active: Captain Rosa: Gather 4 Logs on Wreck Beach. Then stone for tools. Palm trees are all around.
  roof_offer: Captain Rosa: Build 6 blocks at Driftwood Camp on Wreck Beach, then craft a Campfire. Night Crabs hate firelight. I'd call it a hotel.
  roof_active: Captain Rosa: Build 6 blocks at Driftwood Camp on Wreck Beach and light a Campfire before dark.
  supper_offer: Captain Rosa: Reach Tamo's Hut in the Palm Jungle. He trades for Shells and knows the island. Mind the boar.
  supper_active: Captain Rosa: Reach Tamo's Hut in the Palm Jungle, east of the beach. Talk to Tamo there.
  nell_offer: Captain Rosa: Talk to Nell at the Temple Steps in the Vine Temple. Our cook is trapped inside. Bring her back to camp. Dax left her.
  nell_active: Captain Rosa: Talk to Nell at the Temple Steps, then bring her back to Driftwood Camp. Light your Fire Torch.
  basalt_offer: Captain Rosa: Reach the Vine Temple's far door and go on to Ash Slopes. Your Iron Pick breaks the Basalt Seal. Ember lives there.
  basalt_active: Captain Rosa: Reach the Vine Temple, then break the Basalt Seal with your Iron Pick. Ember waits beyond.
### Tamo (Shopkeeper and side giver, Palm Jungle) sells: Cooked Fish 20, Coconut 20, Iron Armor 60, Coconut Bomb 150
  entry [quest break_the_vine_seal active & flag seat_decided not] -> seat
  entry [quest break_the_vine_seal active] -> seal_active
  entry [quest stone_for_a_pick done] -> seal_offer
  entry [quest stone_for_a_pick active] -> stone_active
  entry [quest supper_at_tamos_hut done] -> stone_offer
  entry [quest supper_at_tamos_hut active] -> supper_talk
  entry [default] -> shop
  supper_talk: Tamo: Welcome, friend! Defeat the Wild Boar in the Fire Crater. Then cook Boar Meat and bring me Cooked Fish. Joking about the crater! The boar is in the Palm Jungle.
  shop: Tamo: I sell Cooked Fish and Coconuts to fill hunger, Iron Armor to soak hits, and Coconut Bombs to blast foes. All for Shells!
  stone_offer: Tamo: Reach the Rock Quarry in the Palm Jungle, mine Stone and craft a Stone Pick. You get a Raft Part. Fair deal, friend!
  stone_active: Tamo: The Rock Quarry is in the Palm Jungle. Mine Stone and craft the Stone Pick at a Workbench.
  seal_offer: Tamo: Reach the Temple Steps in the Vine Temple. Your Stone Pick breaks the Vine Seal. Then come back and tell me.
  seat: Tamo: One more thing, friend. I want a seat on your raft, but the sea scares me. What do you say?
      > "Take Tamo on the raft" {set_flag chose_take_tamo, set_flag seat_decided}
      > "Refuse Tamo and take his Iron Armor" {give_item iron_armor, set_flag seat_decided}
  took: Tamo: You mean it? Friend, there is a seat for me! I'll cheer all the way home.
  refused: Tamo: I understand. Take the Iron Armor, free. I'll stay and keep the hut.
  seal_active: Tamo: Reach the Temple Steps in the Vine Temple with your Stone Pick. Then come back and talk to me.
### Old Shell (Tamed companion, Wreck Beach)
  entry [quest a2_turtle_friend done] -> done
  entry [quest a2_turtle_friend active] -> active
  entry [default] -> offer
  offer: Old Shell: Tame a Sea Turtle on Wreck Beach: feed it Cooked Fish. Then it carries you over the lagoon. Fish, small one.
  active: Old Shell: Tame a Sea Turtle on Wreck Beach: feed it Cooked Fish. I wait here, small one.
  done: Old Shell: We swim now, small one. Climb on and cross the lagoon.
### Dax (Rival, Palm Jungle)
  entry [quest the_sail_of_magmaw active] -> sail
  entry [default] -> meet
  meet: Dax: Look, the deckhand. The raft will be mine. Keep collecting parts for me.
  sail: Dax: Bring 3 Raft Parts to Raft Dock, deckhand. Magmaw ate my plan. You can finish yours.
### Nell (Ship's cook, can be saved, Vine Temple)
  entry [quest the_iron_vein done] -> n_done
  entry [quest the_iron_vein active] -> n_vein_active
  entry [quest nell_in_the_dark active] -> n_snap
  entry [default] -> n_first
  n_first: Nell: You found me, Kai! Defeat 2 Vine Snappers in the Vine Temple so we can leave. Dax left me here.
  n_snap: Nell: Defeat 2 Vine Snappers in the Vine Temple first. Then take me to Driftwood Camp.
  n_offer: Nell: Then reach the Iron Vein Hall in the Vine Temple. Mine 3 Iron Ore there and make the Iron Pick at the Anvil.
  n_vein_active: Nell: Reach the Iron Vein Hall in the Vine Temple, then beat the Stone Guardian. Mine Iron Ore and craft the Iron Pick.
  n_done: Nell: You have the Iron Pick. Now go to the Ash Slopes. Ember waits there, and the next Raft Part too.
### Ike (Informant, Wreck Beach)
  entry [quest a3_lagoon_stashes done] -> i_done
  entry [quest a3_lagoon_stashes active] -> i_active
  entry [default] -> i_first
  i_first: Ike: Hey boss. Find 2 hidden stashes in a building or on a roof. You get shells and my thanks.
  i_more: Ike: Bring me some fish after. I get lonely on Lagoon Pier. Dax's camp is quiet today.
  i_active: Ike: Still looking? Find 2 hidden stashes in a building or on a roof.
  i_done: Ike: Both stashes found. Nice work, boss. Share a fish with me sometime?
### Ember (Act three giver, Ash Slopes)
  entry [quest key_of_sunstone done] -> e_done
  entry [quest key_of_sunstone active] -> e_active
  entry [default] -> e_first
  e_first: Ember: Gather 3 Sunstones on the Ash Slopes, castaway. I teach you the Crater Key and you get a Raft Part.
  e_more: Ember: Lava Toads guard the ridge. Move when they mark the ground. End Magmaw. The slopes burn too long.
  e_active: Ember: Gather 3 Sunstones on the Ash Slopes. Then beat a Lava Toad and craft the Key at an anvil.
  e_done: Ember: You have the Crater Key. Go to the Crater Gate. End Magmaw.
### Magmaw (Final boss, Fire Crater)
  entry [quest the_sail_of_magmaw active] -> m_again
  entry [default] -> m_first
  m_first: Magmaw: I wait in the Fire Crater. Come and try. I will burn you.
  m_again: Magmaw: You came back. The Sail is mine. My tusks will end you.

## Items
- Stone Pick (tool): Pick tier 2. Breaks the Vine Seal so you can enter the Vine Temple.
- Iron Pick (tool): Pick tier 3. Breaks the Basalt Seal so you can enter the Ash Slopes.
- Fire Torch (ability): Gives you light to see inside the dark Vine Temple. Find it there.
- Swim Fins (ability): Lets you swim to lagoon stashes and Turtle Isle.
- Crater Key (key): Opens the Crater Gate on the Ash Slopes. Craft it at the Anvil from Sunstone and Iron Ingots.
- Raft Part (quest): Bring 3 to Raft Dock to build your raft. Magmaw guards the last one.
- Shells (currency): Spend them at Tamo's Hut on Cooked Fish, Iron Armor and Coconut Bombs.
- Cooked Fish (food): Fills your hunger and heals you a little. Cook Raw Fish at a Campfire.
- Gold Shells (collectible): Find them all Gold Shells to earn the Coconut Bomb recipe from Tamo.
- Coconut (food): (no description)
- Iron Armor (armor): (no description)
- Coconut Bomb (consumable): (no description)
- Sail (quest): (no description)
- Sunstone (material): (no description)
- Wood (material): (no description)
- Stone (material): (no description)
- Iron Ore (material): (no description)
- Boar Meat (food): (no description)
- Rosa's Note (note): (no description)
- Log (material): (no description)
- Plank (material): (no description)
- Fibre (material): (no description)
- Coal (material): (no description)
- Iron Ingot (material): (no description)
- Taro Root (material): (no description)
- Raw Fish (food): (no description)
- Throwing Spear (material): (no description)
- Fishing Rod (tool): (no description)
- Workbench (block): (no description)
- Campfire (block): (no description)
- Furnace (block): (no description)
- Anvil (block): (no description)
- Palm Bed (block): (no description)
- Torch Item (block): (no description)
- Raw Boar Meat (food): (no description)
- Roast Boar (food): (no description)
- Taro (food): (no description)
- Baked Taro (food): (no description)
- Egg (food): (no description)
- Fried Egg (food): (no description)
- Boar Hide (material): (no description)
- Rosas Log (note): Day 1. The Sail tore on the volcano. Find 3 Raft Parts, then take the Sail from Magmaw in the Fire Crater.
- Torn Recipe (note): Nell the cook hid in the Vine Temple. Bring a Fire Torch to see in the dark halls and find her.
- Daxs Map (note): Dax marked Sunstone Ridge in Ash Slopes. Mine Sunstone there and craft the Crater Key.
- Wood Axe (tool): Mines Palm Tree and Jungle Tree.
- Wood Pick (tool): Mines Gray Stone and Coal Seam.
- Plank Wall (block): (no description)

## Upgrades
- Tough Skin: Gain more max health.
- Sharp Edge: Deal more damage.

## Bosses
* Magmaw, Tusk of the Mountain
    intro: I am Magmaw, Tusk of the Mountain! I broke your sail and I will break you. Watch the shadows on the ground!
    phase 1 (slam, charge, summon): My hammer-fall shakes the ground. Dash over the waves when I rise!
    phase 2 (rain, sweep_melee, ring): Red circles show where fire falls. Step out of them and hit me.
    phase 3 (leap, spikes, enrage, charge): I will not stop! Run from my leap shadow and keep throwing spears!
    defeat: The lava cools and Magmaw falls. The Sail is yours. Take it to the Raft Dock and sail home!

## Toasts, banners and hints from rules and quests
- [rule item_collected fire_torch] toast: You got the Fire Torch. Your light shows the dark halls.
- [rule boss_phase magmaw] banner: Magmaw is enraged: it moves and attacks faster.
- [rule boss_defeated magmaw] banner: You got the Sail. Go to the Raft Dock and sail home.
- [stone_for_a_pick rewards] call: You have a Stone Pick now. Come see me about the Vine Seal.
- [break_the_vine_seal rewards] call: The Fire Torch is yours. Nell the cook may be lost inside the temple.
- [nell_in_the_dark rewards] call: Good work, Kai. Nell is safe at camp. She knows where the iron is.
- [the_iron_vein rewards] call: Dax raided the Raft Dock and took your parts. He is heading for Ash Slopes.
- [break_the_basalt rewards] call: Come to Sunstone Ridge. I will show you how to make the Crater Key.
- [key_of_sunstone rewards] call: Dax went through the Crater Gate ahead of you. Be ready for Magmaw.
- [the_sail_of_magmaw rewards] win: You defeated Magmaw in the Fire Crater and took the Sail. You brought the 3 Raft Parts to Raft Dock and sailed home.

## Endings
Win: You defeated Magmaw in the Fire Crater and took the Sail. You brought the 3 Raft Parts to Raft Dock and sailed home.
Lose: Magmaw knocked you down in the Fire Crater. Dash out of its charge and hit it when it stops, then try again.

## What the comprehension tester saw
Title screen: "Raft Home" - Gather wood and stone, craft tools, break the seals and sail home from the volcano.

Goal shown on the title screen: Defeat Magmaw in the Fire Crater, then bring 3 Raft Parts to Raft Dock.

Opening lines:
- Start in Wreck Beach. Talk to Captain Rosa at the Driftwood Camp.
- Keep your fire lit, because Night Crabs come out after dark.

Quest log: (empty)

Map: a mission marker labelled "Captain Rosa: Tools from Driftwood".

Your first conversation (with Captain Rosa):
Captain Rosa: Gather 4 Logs on Wreck Beach, deckhand. You get Planks for a Workbench and an axe. My leg stops me, so you chop.

```

