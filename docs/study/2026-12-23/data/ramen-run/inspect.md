# Inspect: Lantern Broth

|  |  |
|---|---|
| kind | top-view regional (top_town, top_overworld, top_dungeon) |
| view / render / camera | top / 2d / (default) |
| genre (sheet) | cozy_exploration |
| open family / size | - |
| seed (play page) | 1575145724 |
| difficulty / minutes | relaxed / 15 |
| mature / themes | false / - |
| game / job | iipb5bdgcp8g4t6h / bpzz55t6xshpycvn |
| cost | $1.24 |
| shipped balance | {} |
| tagline | Gather ingredients, cook ramen bowls and win over the critic at the harbour festival. |
| goal | Talk to Madame Saffron at Critic's Table in Lantern Square after cooking her bowl. |

Prompt: A cosy cooking game with no fighting. I run a tiny ramen stall in a harbour town. Each day I gather noodles, eggs, seaweed and fresh fish from the market, the farm and the pier, cook the bowls people ask for, earn coins to buy a better pot and stove, and at last cook for the food critic at the lantern festival.

What the build changed:

- "Tide Caves" was made simpler to make the game playable: it is easier to get through.
- You asked for no fighting: the Grumpy Goat and three other creatures that could hurt you were taken out.
- The game is shorter than asked: about 3 minutes for a first play, against the 15 minutes you chose.

## At a glance

- Verify now, static: ok; 0 errors, 17 warnings, 0 code fixes it would apply.
- Verify now, full: ok; 0 errors, 20 warnings; 2/2 playtests won; balance found {} (shipped {}).
- Plain-text issues: 0.
- World check: ok.
- Assets: 152 slots, 6 generated, 0 missing, 0 flagged (none).

## Verify, static only

475 ms. 

| severity | code | fixed | path | message | hint |
|---|---|---|---|---|---|
| warn | enemy.unused |  | enemies[0] | Enemy grumpy_goat never appears: no region mix, minion slot or spawn names it. | Add it to a region's enemies or delete it. |
| warn | enemy.unused |  | enemies[1] | Enemy pinch_crab never appears: no region mix, minion slot or spawn names it. | Add it to a region's enemies or delete it. |
| warn | enemy.unused |  | enemies[2] | Enemy gull_pest never appears: no region mix, minion slot or spawn names it. | Add it to a region's enemies or delete it. |
| warn | enemy.unused |  | enemies[3] | Enemy puddle_frog never appears: no region mix, minion slot or spawn names it. | Add it to a region's enemies or delete it. |
| warn | flag.unused |  | dialogues[0].nodes[4].choices[0].do[0] | Flag "chose_old_recipe" is set but nothing reads it, so it has no effect. | Use it in a dialogue start or choice condition, a gate or a rule, or remove the set_flag. |
| warn | flag.unused |  | dialogues[0].nodes[4].choices[1].do[0] | Flag "chose_new_recipe" is set but nothing reads it, so it has no effect. | Use it in a dialogue start or choice condition, a gate or a rule, or remove the set_flag. |
| warn | flag.unused |  | objects[2].flag | Flag "lantern_one_lit" is set but nothing reads it, so it has no effect. | Use it in a dialogue start or choice condition, a gate or a rule, or remove the set_flag. |
| warn | flag.unused |  | objects[3].flag | Flag "lantern_two_lit" is set but nothing reads it, so it has no effect. | Use it in a dialogue start or choice condition, a gate or a rule, or remove the set_flag. |
| warn | flag.unused |  | objects[4].flag | Flag "lantern_three_lit" is set but nothing reads it, so it has no effect. | Use it in a dialogue start or choice condition, a gate or a rule, or remove the set_flag. |
| warn | item.key_unused |  | items[9] | Key iron_stove opens nothing: no gate names it. | Gate a connection or door with { kind: "key", ref: "iron_stove" }, or change its kind. |
| warn | progress.teach_order |  | regions[3].beats[1] | The teach beat for light in tide_caves can be reached before the player has light. | Put the light source (treasure beat or grant) before this teach beat in tide_caves. |
| warn | text.promise_unkept |  | dialogues[2].nodes[2].text | "Take this Paper Lantern." Farmer Juno hands over Paper Lantern, but nothing of Farmer Juno's gives it (find it in a chest in Clover Farm). | Drop the sentence, or make the game do what it says. |
| warn | text.promise_unkept |  | dialogues[3].nodes[0].text | "Take my Swim Ring to reach them." Captain Wren hands over Swim Ring, but nothing of Captain Wren's gives it (find it in a chest in Gull Pier). | Check it: the line may mean something else. If it is false: drop the sentence, or make the game do what it says. |
| warn | text.promise_unkept |  | regions[2].intro | "Watch for Gull Pests." names Gull Pest, but no Gull Pest appears anywhere in the game. | Drop the sentence, or make the game do what it says. |
| warn | text.promise_unkept |  | dialogues[2].nodes[1].text | "Watch for Grumpy Goats, cook." names Grumpy Goat, but no Grumpy Goat appears anywhere in the game. | Drop the sentence, or make the game do what it says. |
| warn | text.promise_unkept |  | dialogues[3].nodes[0].text | "Gull Pests swoop here, so sprint past them." names Gull Pest, but no Gull Pest appears anywhere in the game. | Drop the sentence, or make the game do what it says. |
| warn | text.promise_unkept |  | dialogues[3].nodes[1].text | "Swim there and sprint past the Gull Pests." names Gull Pest, but no Gull Pest appears anywhere in the game. | Drop the sentence, or make the game do what it says. |
| info | verify.playtests_skipped |  |  | No playtest stage ran, so ok reflects static checks only. |  |

## Verify, full (re-run now)

3109 ms. Plays with the spec's own numbers and auto-balances again (VerifyOptions takes no balance). 

| seed | skill | outcome | seconds | deaths | quests done | stuck |
|---|---|---|---|---|---|---|
| 1575145724 | mid | won | 94.6 | 0 | main_lantern_broth |  |
| 1575145724 | low | won | 316.7 | 0 | main_lantern_broth |  |

| severity | code | fixed | path | message | hint |
|---|---|---|---|---|---|
| warn | enemy.unused |  | enemies[0] | Enemy grumpy_goat never appears: no region mix, minion slot or spawn names it. | Add it to a region's enemies or delete it. |
| warn | enemy.unused |  | enemies[1] | Enemy pinch_crab never appears: no region mix, minion slot or spawn names it. | Add it to a region's enemies or delete it. |
| warn | enemy.unused |  | enemies[2] | Enemy gull_pest never appears: no region mix, minion slot or spawn names it. | Add it to a region's enemies or delete it. |
| warn | enemy.unused |  | enemies[3] | Enemy puddle_frog never appears: no region mix, minion slot or spawn names it. | Add it to a region's enemies or delete it. |
| warn | flag.unused |  | dialogues[0].nodes[4].choices[0].do[0] | Flag "chose_old_recipe" is set but nothing reads it, so it has no effect. | Use it in a dialogue start or choice condition, a gate or a rule, or remove the set_flag. |
| warn | flag.unused |  | dialogues[0].nodes[4].choices[1].do[0] | Flag "chose_new_recipe" is set but nothing reads it, so it has no effect. | Use it in a dialogue start or choice condition, a gate or a rule, or remove the set_flag. |
| warn | flag.unused |  | objects[2].flag | Flag "lantern_one_lit" is set but nothing reads it, so it has no effect. | Use it in a dialogue start or choice condition, a gate or a rule, or remove the set_flag. |
| warn | flag.unused |  | objects[3].flag | Flag "lantern_two_lit" is set but nothing reads it, so it has no effect. | Use it in a dialogue start or choice condition, a gate or a rule, or remove the set_flag. |
| warn | flag.unused |  | objects[4].flag | Flag "lantern_three_lit" is set but nothing reads it, so it has no effect. | Use it in a dialogue start or choice condition, a gate or a rule, or remove the set_flag. |
| warn | item.key_unused |  | items[9] | Key iron_stove opens nothing: no gate names it. | Gate a connection or door with { kind: "key", ref: "iron_stove" }, or change its kind. |
| warn | progress.teach_order |  | regions[3].beats[1] | The teach beat for light in tide_caves can be reached before the player has light. | Put the light source (treasure beat or grant) before this teach beat in tide_caves. |
| warn | text.promise_unkept |  | dialogues[2].nodes[2].text | "Take this Paper Lantern." Farmer Juno hands over Paper Lantern, but nothing of Farmer Juno's gives it (find it in a chest in Clover Farm). | Drop the sentence, or make the game do what it says. |
| warn | text.promise_unkept |  | dialogues[3].nodes[0].text | "Take my Swim Ring to reach them." Captain Wren hands over Swim Ring, but nothing of Captain Wren's gives it (find it in a chest in Gull Pier). | Check it: the line may mean something else. If it is false: drop the sentence, or make the game do what it says. |
| warn | text.promise_unkept |  | regions[2].intro | "Watch for Gull Pests." names Gull Pest, but no Gull Pest appears anywhere in the game. | Drop the sentence, or make the game do what it says. |
| warn | text.promise_unkept |  | dialogues[2].nodes[1].text | "Watch for Grumpy Goats, cook." names Grumpy Goat, but no Grumpy Goat appears anywhere in the game. | Drop the sentence, or make the game do what it says. |
| warn | text.promise_unkept |  | dialogues[3].nodes[0].text | "Gull Pests swoop here, so sprint past them." names Gull Pest, but no Gull Pest appears anywhere in the game. | Drop the sentence, or make the game do what it says. |
| warn | text.promise_unkept |  | dialogues[3].nodes[1].text | "Swim there and sprint past the Gull Pests." names Gull Pest, but no Gull Pest appears anywhere in the game. | Drop the sentence, or make the game do what it says. |
| warn | world.shop_unaffordable |  | npcs[1].shop[2].price | mabel sells iron_stove for 30 coins, but the player never holds more than 12 coins in this world, and nothing drops more. | Lower the price to 12 or less, or give an enemy a coins drop. |
| warn | human.shop_named |  | npcs[1].shop[1].price | big_basket is named in the brief and costs 10 coins at mabel, but the newcomer profile took in only 2 coins in the whole playthrough (a relaxed game prices it at most 60% of that), so the purchase the game promises is out of reach. | Lower big_basket's price to 1 or less, or pay more coins before in the whole playthrough. |
| warn | human.shop_named |  | npcs[1].shop[2].price | iron_stove is named in the brief and costs 30 coins at mabel, but the newcomer profile took in only 2 coins in the whole playthrough (a relaxed game prices it at most 60% of that), so the purchase the game promises is out of reach. | Lower iron_stove's price to 1 or less, or pay more coins before in the whole playthrough. |

## Plain-text issues

_(none)_

## World

buildWorld(spec, 1575145724): 5 areas. Checker: ok.

| area | region | view | size | rooms | spawns |
|---|---|---|---|---|---|
| kettle_harbour | kettle_harbour | top | 70x54 | 0 | npc 2, object 12 |
| clover_farm | clover_farm | top | 84x64 | 1 | npc 1, object 7 |
| gull_pier | gull_pier | top | 84x64 | 0 | npc 1, object 5 |
| lantern_square | lantern_square | top | 70x54 | 0 | object 5, npc 1 |
| tide_caves | tide_caves | top | 91x57 | 9 | object 10 |

## Regions

| region | layout / biome | difficulty | connections (gate) | enemies (weight) | boss | landmarks | beats |
|---|---|---|---|---|---|---|---|
| Kettle Harbour (kettle_harbour) START | top_town / village | 1 | clover_farm, gull_pier, lantern_square [items lantern_charm x5], tide_caves |  |  | ramen_stall, mabels_market_stall, harbour_road | intro > npc > landmark > shop > treasure > treasure > landmark > rest > treasure > exit |
| Clover Farm (clover_farm) | top_overworld / farm | 2 | kettle_harbour, gull_pier |  |  | red_barn, hen_yard | intro > npc > landmark > ambush > puzzle > landmark > treasure > teach > treasure > rest > treasure > exit |
| Gull Pier (gull_pier) | top_overworld / beach | 3 | kettle_harbour, tide_caves, clover_farm |  |  | wrens_boat, kelp_beds | intro > npc > landmark > treasure > teach > landmark > treasure > rest > exit |
| Tide Caves (tide_caves) | top_dungeon / cave | 4 | gull_pier, kettle_harbour |  |  | glow_pool, silver_fish_spring | intro > teach > landmark > hazards > puzzle > treasure > rest > treasure > landmark > exit |
| Lantern Square (lantern_square) | top_town / city | 4 | kettle_harbour |  |  | festival_stage, critics_table | intro > hazards > landmark > choice > rest > npc > landmark |

## Quests

### Cook for Madame Saffron (main_lantern_broth)

main quest, starts by itself. The food critic judges the Lantern Festival tonight, and your stall needs to impress her.

| # | objective | stage text (model) | engine instruction | target | timer | fail |
|---|---|---|---|---|---|---|
| 1 | talk grandpa_taro | Talk to Grandpa Taro at the Ramen Stall | Talk to Grandpa Taro at the Ramen Stall in the Kettle Harbour. | Grandpa Taro (kettle_harbour 36,44) |  |  |
| 2 | deliver fresh_noodles -> grandpa_taro | Bring Fresh Noodles to Grandpa Taro | Bring the Fresh Noodles to Grandpa Taro at the Ramen Stall in the Kettle Harbour. | Grandpa Taro (kettle_harbour 36,44) |  |  |
| 3 | collect farm_egg x3 | Find 3 Farm Eggs at Clover Farm | Collect 3 Farm Eggs (0 of 3). 1 is in the Kettle Harbour. | the Farm Egg (kettle_harbour 59,35) |  |  |
| 4 | collect sea_kelp | Find Sea Kelp at Gull Pier | Pick up the Sea Kelp on the Gull Pier. Take the north exit from the Kettle Harbour. | the way to the Gull Pier (kettle_harbour 34,1) |  |  |
| 5 | collect silver_fish | Find the Silver Fish in the Tide Caves | Pick up the Silver Fish in the Tide Caves. Take the north exit from the Kettle Harbour. | the way to the Tide Caves (kettle_harbour 46,1) |  |  |
| 6 | reach critics_table | Reach the Critic's Table in Lantern Square | Reach Critic's Table in Lantern Square. Take the north exit from the Kettle Harbour. | the way to Lantern Square (kettle_harbour 40,1) |  |  |
| 7 | talk madame_saffron | Talk to Madame Saffron at Critic's Table | Talk to Madame Saffron in Lantern Square. Take the north exit from the Kettle Harbour. | the way to Lantern Square (kettle_harbour 40,1) |  |  |

### Find Farmer Juno's Eggs (side_eggs)

side quest. Juno lost her eggs in the hay and needs help finding them.

| # | objective | stage text (model) | engine instruction | target | timer | fail |
|---|---|---|---|---|---|---|
| 1 | talk farmer_juno | Talk to Farmer Juno at Clover Farm | Talk to Farmer Juno in Clover Farm. Take the north exit from the Kettle Harbour. | the way to Clover Farm (kettle_harbour 28,1) |  |  |
| 2 | collect farm_egg x3 | Find 3 Farm Eggs at Clover Farm | Collect 3 Farm Eggs (0 of 3). 1 is in the Kettle Harbour. | the Farm Egg (kettle_harbour 59,35) |  |  |

### Help Captain Wren at Gull Pier (side_pier)

side quest, starts by itself. Wren wants kelp for his boat ropes and will lend you his Swim Ring.

| # | objective | stage text (model) | engine instruction | target | timer | fail |
|---|---|---|---|---|---|---|
| 1 | talk captain_wren | Talk to Captain Wren at Gull Pier | Talk to Captain Wren on the Gull Pier. Take the north exit from the Kettle Harbour. | the way to the Gull Pier (kettle_harbour 34,1) |  |  |
| 2 | collect sea_kelp | Find Sea Kelp at the Kelp Beds | Pick up the Sea Kelp on the Gull Pier. Take the north exit from the Kettle Harbour. | the way to the Gull Pier (kettle_harbour 34,1) |  |  |

## Bosses

_(none)_

## Enemies

| enemy | archetype | toughness / speed / power | element | faction | regions |
|---|---|---|---|---|---|
| Grumpy Goat (grumpy_goat) | charger | 1 / 2 / 1 | none |  |  |
| Pinch Crab (pinch_crab) | walker | 1 / 2 / 1 | none |  |  |
| Gull Pest (gull_pest) | flyer | 1 / 3 / 1 | none |  |  |
| Puddle Frog (puddle_frog) | hopper | 1 / 2 / 1 | none |  |  |

## People

| npc | role | region | dialogue | shop | gives missions |
|---|---|---|---|---|---|
| Grandpa Taro (grandpa_taro) | mentor | Kettle Harbour | grandpa_taro_talk |  |  |
| Mabel (mabel) | shopkeeper | Kettle Harbour | mabel_talk | fresh_noodles 2, big_basket 10, iron_stove 30 |  |
| Farmer Juno (farmer_juno) | quest giver | Clover Farm | farmer_juno_talk |  |  |
| Captain Wren (captain_wren) | quest giver | Gull Pier | captain_wren_talk |  |  |
| Madame Saffron (madame_saffron) | mystery | Lantern Square | madame_saffron_talk |  |  |

## Assets

152 slots, 6 generated, 0 missing, 0 flagged (none). Library manifest: library/manifest.json of this checkout. "text" is the pipeline's relevance of the asset to the slot's look tags (below 2 counts as poor); "best" the library's best by text alone.

### Flagged slots

_(none)_

### Other entity slots

| slot | for | asset | source | hue | text |
|---|---|---|---|---|---|
| player | Suki | chr_chef (Chef Hero) | library |  | 6.5 |
| enemy:grumpy_goat | Grumpy Goat | gen:enemy:grumpy_goat (small round goat, cream fur, brown curved horns, grumpy frow) | generated |  |  |
| enemy:pinch_crab | Pinch Crab | enm_barnacle_crab (Barnacle Crab) | library | -5 | 11 |
| enemy:gull_pest | Gull Pest | enm_harbor_gull (Harbor Gull) | library |  | 12.3 |
| enemy:puddle_frog | Puddle Frog | gen:enemy:puddle_frog (small teal frog, glowing yellow spots, wet shiny skin, big e) | generated |  |  |
| npc:grandpa_taro | Grandpa Taro | npc_old_ranger (Old Ranger) | library |  | 6.6 |
| npc:mabel | Mabel | chr_fb_market_woman (Market Woman) | library |  | 13.5 |
| npc:farmer_juno | Farmer Juno | gen:npc:farmer_juno (tall tanned woman, straw hat, overalls, hay in hair, pitchfo) | generated |  |  |
| npc:captain_wren | Captain Wren | gen:npc:captain_wren (old sailor, white beard, yellow raincoat, captain's cap, bra) | generated |  |  |
| npc:madame_saffron | Madame Saffron | chr_fb_elder_colonist (Elder Colonist) | library |  | 4.3 |
| item:coins | Coins | itm_gold_coin (Gold Coin) | library |  | 12.3 |
| item:fresh_noodles | Fresh Noodles | itm_wrapped_sandwich (Wrapped Sandwich) | library |  | 10.7 |
| item:farm_egg | Farm Egg | itm_dragon_egg (Dragon Egg) | library |  | 10.5 |
| item:sea_kelp | Sea Kelp | itm_pearl_necklace (Pearl Necklace) | library |  | 3.2 |
| item:silver_fish | Silver Fish | itm_raw_fish (Raw Fish) | library |  | 10.4 |
| item:lantern_charm | Lantern Charm | itm_lantern_charm (Lantern Charm) | library |  | 11.1 |
| item:big_basket | Big Basket | itm_conch_shell (Conch Shell) | library |  | 3.7 |
| item:swim_ring | Swim Ring | itm_swim_flippers (Swim Flippers) | library |  | 7.4 |
| item:paper_lantern | Paper Lantern | itm_lantern_charm (Lantern Charm) | library |  | 8.3 |
| item:iron_stove | Iron Stove | itm_iron_key (Iron Key) | library |  | 6.1 |
| item:rice_cracker | Rice Cracker | itm_rice_ball (Rice Ball) | library |  | 14 |

### World slots (131 unflagged)

| slot | asset | alts |
|---|---|---|
| portrait:player | chr_chef (Chef Hero) | 0 |
| portrait:grandpa_taro | npc_old_ranger (Old Ranger) | 0 |
| portrait:mabel | chr_fb_market_woman (Market Woman) | 0 |
| portrait:farmer_juno | gen:npc:farmer_juno (tall tanned woman, straw hat, overalls, hay in hair, pitchfo) | 0 |
| portrait:captain_wren | gen:npc:captain_wren (old sailor, white beard, yellow raincoat, captain's cap, bra) | 0 |
| portrait:madame_saffron | chr_fb_elder_colonist (Elder Colonist) | 0 |
| object:ramen_stall_checkpoint | obj_checkpoint_wood (Wood Checkpoint) | 0 |
| objtype:checkpoint:village | obj_checkpoint_wood (Wood Checkpoint) | 0 |
| object:harbour_sign | prop_village_village_signpost (Village Signpost) | 2 |
| objtype:sign:village | obj_sign_wood (Wood Sign) | 2 |
| object:lantern_one | obj_torch_wood (Wood Torch) | 0 |
| objtype:torch:village | obj_torch_wood (Wood Torch) | 0 |
| object:lantern_two | obj_torch_wood (Wood Torch) | 0 |
| object:lantern_three | obj_torch_wood (Wood Torch) | 0 |
| object:harbour_charm_chest | obj_chest_wood (Wood Chest) | 0 |
| objtype:chest:village | obj_chest_wood (Wood Chest) | 0 |
| object:hay_charm_pickup | obj_pickup_wood (Wood Pickup) | 0 |
| objtype:pickup:farm | obj_pickup_wood (Wood Pickup) | 0 |
| object:hen_egg_chest | obj_chest_wood (Wood Chest) | 0 |
| objtype:chest:farm | obj_chest_wood (Wood Chest) | 0 |
| object:pier_charm_chest | obj_chest_wood (Wood Chest) | 0 |
| objtype:chest:beach | obj_chest_wood (Wood Chest) | 0 |
| object:kelp_pickup | obj_pickup_wood (Wood Pickup) | 0 |
| objtype:pickup:beach | obj_pickup_wood (Wood Pickup) | 0 |
| object:cave_charm_chest | obj_chest_wood (Wood Chest) | 0 |
| objtype:chest:cave | obj_chest_wood (Wood Chest) | 0 |
| object:fish_spring_pickup | obj_pickup_wood (Wood Pickup) | 0 |
| objtype:pickup:cave | obj_pickup_wood (Wood Pickup) | 0 |
| object:critic_charm_pickup | obj_pickup_tech (Metal Pickup) | 0 |
| objtype:pickup:city | obj_pickup_tech (Metal Pickup) | 0 |
| object:square_gate | obj_door_wood (Wood Door) | 0 |
| objtype:door:village | obj_door_wood (Wood Door) | 0 |
| object:harbour_noodle_crate | obj_chest_wood (Wood Chest) | 0 |
| backdrop:beach:far | bg_beach_far (Beach Far Layer) | 0 |
| backdrop:beach:mid | bg_beach_mid (Beach Mid Layer) | 0 |
| backdrop:beach:near | bg_beach_near (Beach Near Layer) | 0 |
| backdrop:cave:far | bg_cave_far (Cave Far Layer) | 0 |
| backdrop:cave:mid | bg_cave_mid (Cave Mid Layer) | 0 |
| backdrop:cave:near | bg_cave_near (Cave Near Layer) | 0 |
| backdrop:city:far | bg_city_far (City Far Layer) | 0 |
| backdrop:city:mid | bg_city_mid (City Mid Layer) | 0 |
| backdrop:city:near | bg_city_near (City Near Layer) | 0 |
| backdrop:farm:far | bg_farm_far (Farm Far Layer) | 0 |
| backdrop:farm:mid | bg_farm_mid (Farm Mid Layer) | 0 |
| backdrop:farm:near | bg_farm_near (Farm Near Layer) | 0 |
| backdrop:village:far | bg_village_far (Village Far Layer) | 0 |
| backdrop:village:mid | bg_village_mid (Village Mid Layer) | 0 |
| backdrop:village:near | bg_village_near (Village Near Layer) | 0 |
| landmark:critics_table | prop_city_cafe_table (Cafe Table) | 0 |
| landmark:festival_stage | prop_city_shop_lantern (Shop Lantern) | 11 |
| landmark:glow_pool | prop_cave_cave_pool_edge (Cave Pool Edge) | 0 |
| landmark:harbour_road | prop_poi_river_wharf (River Wharf) | 11 |
| landmark:hen_yard | prop_farm_chicken_coop (Chicken Coop) | 11 |
| landmark:kelp_beds | prop_poi_stilt_house (Stilt House) | 11 |
| landmark:mabels_market_stall | prop_village_market_stall (Market Stall) | 0 |
| landmark:ramen_stall | prop_village_market_stall (Market Stall) | 0 |
| landmark:red_barn | prop_farm_red_barn (Red Barn) | 1 |
| landmark:silver_fish_spring | prop_cave_mining_lantern (Mining Lantern) | 11 |
| landmark:wrens_boat | prop_beach_wrecked_boat (Wrecked Boat) | 0 |
| objtype:checkpoint:beach | obj_checkpoint_wood (Wood Checkpoint) | 0 |
| objtype:checkpoint:cave | obj_checkpoint_wood (Wood Checkpoint) | 0 |
| objtype:checkpoint:city | obj_checkpoint_tech (Metal Checkpoint) | 0 |
| objtype:checkpoint:farm | obj_checkpoint_wood (Wood Checkpoint) | 0 |
| objtype:chest:city | obj_chest_tech (Metal Chest) | 0 |
| objtype:door:beach | obj_door_wood (Wood Door) | 0 |
| objtype:door:cave | obj_door_wood (Wood Door) | 0 |
| objtype:door:city | obj_door_tech (Metal Door) | 1 |
| objtype:flame_jet:cave | obj_flame_jet_wood (Wood Flame Jet) | 0 |
| objtype:flame_jet:city | obj_flame_jet_tech (Metal Flame Jet) | 0 |
| objtype:pressure_plate:cave | obj_pressure_plate_wood (Wood Pressure Plate) | 0 |
| objtype:push_block:cave | obj_push_block_wood (Wood Push Block) | 0 |
| objtype:sign:cave | obj_sign_wood (Wood Sign) | 2 |
| objtype:sign:farm | obj_sign_wood (Wood Sign) | 2 |
| prop:beach:bush | prop_beach_beach_grass (Beach Grass) | 2 |
| prop:beach:container | prop_beach_barrel (Barrel) | 2 |
| prop:beach:light | prop_beach_beach_lantern (Beach Lantern) | 2 |
| prop:beach:rock | prop_beach_tide_rock (Tide Rock) | 2 |
| prop:beach:sign | prop_beach_beach_sign (Beach Sign) | 1 |
| prop:beach:small | prop_beach_crab (Crab) | 2 |
| prop:beach:structure | prop_beach_beach_hut (Beach Hut) | 11 |
| prop:beach:tall | prop_beach_tall_palm_pair (Tall Palm Pair) | 3 |
| prop:beach:water | prop_beach_seaweed (Seaweed) | 2 |
| prop:cave:container | prop_cave_ore_crate (Ore Crate) | 2 |
| prop:cave:furniture | prop_cave_miner_bench (Miner Bench) | 1 |
| prop:cave:light | prop_cave_glow_crystal (Glow Crystal) | 2 |
| prop:cave:rock | prop_cave_cave_boulder (Cave Boulder) | 2 |
| prop:cave:sign | prop_cave_mine_sign (Mine Sign) | 1 |
| prop:cave:small | prop_cave_bones (Bones) | 2 |
| prop:cave:structure | prop_cave_cave_shrine (Cave Shrine) | 7 |
| prop:cave:tall | prop_cave_giant_mushroom (Giant Mushroom) | 2 |
| prop:cave:wall | prop_cave_cave_painting (Cave Painting) | 1 |
| prop:city:bush | prop_city_flower_cart (Flower Cart) | 2 |
| prop:city:container | prop_city_cardboard_boxes (Cardboard Boxes) | 3 |
| prop:city:furniture | prop_city_cafe_table (Cafe Table) | 3 |
| prop:city:light | prop_city_gas_lamp (Gas Lamp) | 3 |
| prop:city:rock | prop_city_fire_hydrant (Fire Hydrant) | 2 |
| prop:city:small | prop_city_glass_bottles (Glass Bottles) | 2 |
| prop:city:structure | prop_city_clock_tower (Clock Tower) | 11 |
| prop:city:water | prop_city_rain_puddle (Rain Puddle) | 1 |
| prop:farm:bush | prop_farm_cabbage_row (Cabbage Row) | 2 |
| prop:farm:container | prop_farm_apple_crate (Apple Crate) | 2 |
| prop:farm:light | prop_farm_barn_lantern (Barn Lantern) | 2 |
| prop:farm:rock | prop_farm_hay_bale (Hay Bale) | 2 |
| prop:farm:sign | prop_farm_farm_sign (Farm Sign) | 1 |
| prop:farm:small | prop_farm_carrots (Carrots) | 2 |
| prop:farm:tall | prop_farm_apple_tree (Apple Tree) | 2 |
| prop:farm:water | prop_farm_pond_reeds (Pond Reeds) | 1 |
| prop:village:bush | prop_village_cottage_hedge (Cottage Hedge) | 2 |
| prop:village:container | prop_village_apple_barrel (Apple Barrel) | 2 |
| prop:village:furniture | prop_village_market_bench (Market Bench) | 1 |
| prop:village:light | prop_village_candle_window_lamp (Candle Window Lamp) | 2 |
| prop:village:sign | prop_village_village_signpost (Village Signpost) | 1 |
| prop:village:small | prop_village_bucket (Bucket) | 2 |
| prop:village:structure | prop_village_village_tavern (Village Tavern) | 11 |
| prop:village:tall | prop_village_village_oak (Village Oak) | 2 |
| prop:village:water | prop_village_village_well (Village Well) | 1 |
| terrain:beach:floor | tex_beach_floor (Beach Floor) | 0 |
| terrain:beach:path | tex_beach_path (Beach Path) | 0 |
| terrain:beach:wall | tex_beach_wall (Beach Wall) | 4 |
| terrain:cave:floor | tex_cave_floor (Cave Floor) | 0 |
| terrain:cave:path | tex_cave_path (Cave Path) | 0 |
| terrain:cave:wall | tex_cave_wall (Cave Wall) | 0 |
| terrain:city:floor | tex_city_floor (City Floor) | 0 |
| terrain:city:path | tex_city_path (City Path) | 0 |
| terrain:city:wall | tex_city_wall (City Wall) | 6 |
| terrain:farm:floor | tex_farm_floor (Farm Floor) | 0 |
| terrain:farm:path | tex_farm_path (Farm Path) | 0 |
| terrain:farm:wall | tex_farm_wall (Farm Wall) | 3 |
| terrain:village:floor | tex_village_floor (Village Floor) | 0 |
| terrain:village:path | tex_village_path (Village Path) | 0 |
| terrain:village:wall | tex_village_wall (Village Wall) | 3 |

Bundle slots the need list does not name (1): titlecard

## Player-facing text

Every string the model wrote, roughly in the order a player meets them (the pipeline's text dump). The engine's own instructions are in the stage tables above.

```
Tagline: Gather ingredients, cook ramen bowls and win over the critic at the harbour festival.
Synopsis: You are Suki, a young cook who has taken over Grandpa Taro's ramen stall in Kettle Harbour. Serve bowls for regulars, gather noodles, eggs, kelp and Silver Fish across the harbour, then carry the festival bowl to Madame Saffron in Lantern Square.
Goal: Talk to Madame Saffron at Critic's Table in Lantern Square after cooking her bowl.

## Intro
- Cook the bowl Madame Saffron wants and talk to her at Critic's Table in Lantern Square.
- Start in Kettle Harbour. Talk to Grandpa Taro at the Ramen Stall.
- Each bowl you serve lights a lantern on Harbour Road for the festival tonight.

## Quests
* Cook for Madame Saffron (main) (starts by itself): The food critic judges the Lantern Festival tonight, and your stall needs to impress her.
    1. Talk to Grandpa Taro at the Ramen Stall    [talk grandpa_taro]
    2. Bring Fresh Noodles to Grandpa Taro    [deliver fresh_noodles -> grandpa_taro]
    3. Find 3 Farm Eggs at Clover Farm    [collect farm_egg x3]
    4. Find Sea Kelp at Gull Pier    [collect sea_kelp]
    5. Find the Silver Fish in the Tide Caves    [collect silver_fish]
    6. Reach the Critic's Table in Lantern Square    [reach critics_table]
    7. Talk to Madame Saffron at Critic's Table    [talk madame_saffron]
* Find Farmer Juno's Eggs: Juno lost her eggs in the hay and needs help finding them.
    1. Talk to Farmer Juno at Clover Farm    [talk farmer_juno]
    2. Find 3 Farm Eggs at Clover Farm    [collect farm_egg x3]
* Help Captain Wren at Gull Pier (starts by itself): Wren wants kelp for his boat ropes and will lend you his Swim Ring.
    1. Talk to Captain Wren at Gull Pier    [talk captain_wren]
    2. Find Sea Kelp at the Kelp Beds    [collect sea_kelp]

## Regions
* Banner: Kettle Harbour: talk to Grandpa Taro and buy gear at Mabel's Market Stall.
    sign: East: Clover Farm for eggs. South: Gull Pier for kelp. Lantern Square needs the Iron Stove and 5 Lantern Charms.
* Banner: Clover Farm: Farmer Juno is at the Red Barn. She needs her Farm Eggs.
* Banner: Gull Pier: Captain Wren has the Swim Ring. Watch for Gull Pests.
* Banner: Tide Caves: carry the Paper Lantern. Catch the Silver Fish at the Silver Fish
* Banner: Lantern Square: Madame Saffron waits at Critic's Table.

## Conversations
### Grandpa Taro (mentor, Kettle Harbour)
  entry [quest main_lantern_broth done] -> after
  entry [flag taro_met is] -> repeat
  entry [default] -> first
  first: Grandpa Taro: Bring the Fresh Noodles to Grandpa Taro at the Ramen Stall. Buy them from Mabel. Madame Saffron judges the festival tonight, little ladle.
  ask: Suki: I will get the noodles from Mabel's Market Stall.
  repeat: Grandpa Taro: Bring the Fresh Noodles to Grandpa Taro at the Ramen Stall. Mabel sells them at her market stall. Take your time, little ladle.
  after: Grandpa Taro: You did it, little ladle. Walk through Lantern Square to Madame Saffron. Serve her the bowl while it is hot.
  choose: Grandpa Taro: Which recipe will you cook for her?
      > "Cook Taro's old recipe" {set_flag chose_old_recipe}
      > "Cook your own new recipe" {set_flag chose_new_recipe}
  old: Grandpa Taro: My old recipe, after all these years. Thank you, little ladle.
  new: Grandpa Taro: Your own recipe, then. I am proud of you, little ladle.
### Mabel (shopkeeper, Kettle Harbour) sells: Fresh Noodles 2, Big Basket 10, Iron Stove 30
  entry [flag mabel_met not] -> first
  entry [default] -> repeat
  first: Mabel: Dear cook, I sell Fresh Noodles for every bowl. The Big Basket pulls items to you. The Iron Stove costs 30 Coins and opens the festival gate.
  repeat: Mabel: Dear cook, you need Fresh Noodles for each bowl. Save 30 Coins for the Iron Stove. The Big Basket helps you gather.
### Farmer Juno (quest giver, Clover Farm)
  entry [quest side_eggs done] -> done
  entry [quest side_eggs active] -> repeat
  entry [default] -> first
  first: Farmer Juno: Find 3 Farm Eggs in the Kettle Harbour area for me. They are hidden in hay at Clover Farm. My hens are upset, cook.
      {start_quest side_eggs}
  repeat: Farmer Juno: Keep looking for the 3 Farm Eggs in the hay at Clover Farm. Watch for Grumpy Goats, cook.
  done: Farmer Juno: Thank you, cook. Take this Paper Lantern. It lets you see in the dark Tide Caves.
### Captain Wren (quest giver, Gull Pier)
  entry [quest side_pier active] -> repeat
  entry [default] -> first
  first: Captain Wren: Find the Sea Kelp at the Kelp Beds, young cook. Take my Swim Ring to reach them. Gull Pests swoop here, so sprint past them.
      {start_quest side_pier}
  repeat: Captain Wren: The Sea Kelp is at the Kelp Beds, young cook. Swim there and sprint past the Gull Pests. Mind the tide.
### Madame Saffron (mystery, Lantern Square)
  entry [flag saffron_met is] -> repeat
  entry [default] -> first
  first: Madame Saffron: You have come a long way, young lady. Bring your bowl to the Critic's Table. I am curious to taste it.
  repeat: Madame Saffron: The Critic's Table is waiting, young lady. Serve me your bowl while it is hot.

## Items
- Coins (currency): Earned from bowls. Spend them at Mabel's Market Stall on noodles, the Big Basket and the Iron Stove.
- Fresh Noodles (quest): Bought at Mabel's Market Stall. Every bowl you cook needs them.
- Farm Egg (quest): Found at Clover Farm. Needed for egg bowls and for Farmer Juno's lost eggs.
- Sea Kelp (quest): Gathered at the Kelp Beds on Gull Pier. Bring it back to the Ramen Stall for the bowl.
- Silver Fish (quest): Caught at the Silver Fish Spring in the Tide Caves. Needed for Madame Saffron's bowl.
- Lantern Charm (collectible): Hidden treasure. Find 5 Lantern Charms to open the gate to Lantern Square.
- Big Basket (ability): Lets ingredients fly to you. Buy it at Mabel's Market Stall for 20 Coins.
- Swim Ring (ability): Lets you swim. Use it to reach the Kelp Beds off Gull Pier.
- Paper Lantern (ability): Lets you see in the dark. Carry it into the Tide Caves.
- Iron Stove (key): Buy for 30 Coins at Mabel's Market Stall. Needed to cook the festival bowl.
- Rice Cracker (heal): Heals you a little when your health is low. Eat it to recover.

## Upgrades
- Quick Feet: You walk faster.
- Wide Reach: Pickups fly to you from farther away.

## Bosses

## Toasts, banners and hints from rules and quests
- [rule quest_stage main_lantern_broth] toast: A second lantern glows. Find Sea Kelp at Gull Pier.
- [rule quest_stage main_lantern_broth] toast: Night falls and 3 lanterns glow. Catch the Silver Fish in Tide Caves.
- [main_lantern_broth stage 2] toast: You served a bowl. A lantern is lit on Harbour Road.
- [main_lantern_broth rewards] toast: Madame Saffron loved your bowl. The festival glows.

## Endings
Win: You cooked the festival bowl and talked to Madame Saffron at Critic's Table. Lantern Square glows for the whole harbour.
Lose: Madame Saffron left before you reached her table. Serve enough bowls to light the Harbour Road lanterns, then hurry to Critic's Table.

## What the comprehension tester saw
Title screen: "Lantern Broth" - Gather ingredients, cook ramen bowls and win over the critic at the harbour festival.

Goal shown on the title screen: Talk to Madame Saffron at Critic's Table in Lantern Square after cooking her bowl.

Opening lines:
- Cook the bowl Madame Saffron wants and talk to her at Critic's Table in Lantern Square.
- Start in Kettle Harbour. Talk to Grandpa Taro at the Ramen Stall.
- Each bowl you serve lights a lantern on Harbour Road for the festival tonight.

Quest log: "Cook for Madame Saffron"
- step 1: Talk to Grandpa Taro at the Ramen Stall
- step 2: Bring Fresh Noodles to Grandpa Taro

Your first conversation (with Grandpa Taro):
Grandpa Taro: Bring the Fresh Noodles to Grandpa Taro at the Ramen Stall. Buy them from Mabel. Madame Saffron judges the festival tonight, little ladle.
You: I will get the noodles from Mabel's Market Stall.

```

