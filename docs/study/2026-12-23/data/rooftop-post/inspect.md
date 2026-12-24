# Inspect: Rooftop Express

|  |  |
|---|---|
| kind | side-view regional (side_linear, side_vertical) |
| view / render / camera | side / 2d / (default) |
| genre (sheet) | - |
| open family / size | - |
| seed (play page) | 9153 |
| difficulty / minutes | tough / 8 |
| mature / themes | false / - |
| game / job | - / - |
| cost | - |
| shipped balance | {} |
| tagline | Run and leap across seaside rooftops to deliver 1 Letters before the Post Office closes. |
| goal | Bring the Letter to Bell Mailbox in the Clock Tower to finish your route. |

## At a glance

- Verify now, static: ok; 0 errors, 17 warnings, 0 code fixes it would apply.
- Verify now, full: ok; 0 errors, 18 warnings; 2/2 playtests won; balance found {} (shipped {}).
- Plain-text issues: 0.
- World check: ok.
- Assets: 109 slots, 0 generated, 0 missing, 1 flagged (poor match 1).

## Verify, static only

308 ms. 

| severity | code | fixed | path | message | hint |
|---|---|---|---|---|---|
| warn | enemy.unused |  | enemies[0] | Enemy nosy_gull never appears: no region mix, minion slot or spawn names it. | Add it to a region's enemies or delete it. |
| warn | enemy.unused |  | enemies[1] | Enemy sprinkler_spout never appears: no region mix, minion slot or spawn names it. | Add it to a region's enemies or delete it. |
| warn | enemy.unused |  | enemies[2] | Enemy rolling_melon never appears: no region mix, minion slot or spawn names it. | Add it to a region's enemies or delete it. |
| warn | enemy.unused |  | enemies[3] | Enemy sock_puff never appears: no region mix, minion slot or spawn names it. | Add it to a region's enemies or delete it. |
| warn | enemy.unused |  | enemies[4] | Enemy bell_gull never appears: no region mix, minion slot or spawn names it. | Add it to a region's enemies or delete it. |
| warn | flag.unused |  | objects[7].flag | Flag "letter3_delivered" is set but nothing reads it, so it has no effect. | Use it in a dialogue start or choice condition, a gate or a rule, or remove the set_flag. |
| warn | flag.unused |  | objects[10].flag | Flag "letter5_delivered" is set but nothing reads it, so it has no effect. | Use it in a dialogue start or choice condition, a gate or a rule, or remove the set_flag. |
| warn | item.unobtainable |  | items[6] | Nothing gives the player cool_lemonade: no treasure beat, chest, drop, shop, start item or give_item names it. | Name it in a treasure or secret beat ref, a drop, a shop or a give_item action, or delete it. |
| warn | text.promise_unkept |  | dialogues[1].nodes[0].text | "Dearie, drop my Letter in the Bakery Mailbox and take my Quick Laces to dash." Nana Bun hands over Quick Laces, but nothing of Nana Bun's gives it. | Check it: the line may mean something else. If it is false: drop the sentence, or make the game do what it says. |
| warn | text.promise_unkept |  | items[4].desc | "Keeper Ola gives it to you on Lighthouse Pier." names "Keeper Ola" as where Tower Key comes from, but it does not come from there. | Check it: the line may mean something else. If it is false: drop the sentence, or make the game do what it says. |
| warn | text.promise_unkept |  | regions[0].intro | "Watch for Nosy Gulls." names Nosy Gull, but no Nosy Gull appears anywhere in the game. | Drop the sentence, or make the game do what it says. |
| warn | text.promise_unkept |  | regions[2].intro | "Watch for Sock Puffs." names Sock Puff, but no Sock Puff appears anywhere in the game. | Drop the sentence, or make the game do what it says. |
| warn | text.promise_unkept |  | regions[4].intro | "Watch for Bell Gulls." names Bell Gull, but no Bell Gull appears anywhere in the game. | Drop the sentence, or make the game do what it says. |
| warn | text.promise_unkept |  | dialogues[2].nodes[0].text | "Sprinkler Spouts fire on a beat, so wait for the gap, then dash." names Sprinkler Spout, but no Sprinkler Spout appears anywhere in the game. | Drop the sentence, or make the game do what it says. |
| warn | text.promise_unkept |  | dialogues[4].nodes[0].text | "Watch for Bell Gulls." names Bell Gull, but no Bell Gull appears anywhere in the game. | Drop the sentence, or make the game do what it says. |
| warn | text.promise_unkept |  | dialogues[4].nodes[1].text | "Bell Gulls swoop fast, so jump early." names Bell Gull, but no Bell Gull appears anywhere in the game. | Drop the sentence, or make the game do what it says. |
| warn | text.promise_unkept |  | lose.text | "Respawn at a checkpoint and time your jumps around the Bell Gulls." names Bell Gull, but no Bell Gull appears anywhere in the game. | Drop the sentence, or make the game do what it says. |
| info | verify.playtests_skipped |  |  | No playtest stage ran, so ok reflects static checks only. |  |

## Verify, full (re-run now)

15660 ms. Plays with the spec's own numbers and auto-balances again (VerifyOptions takes no balance). 

| seed | skill | outcome | seconds | deaths | quests done | stuck |
|---|---|---|---|---|---|---|
| 9153 | mid | won | 290 | 0 | side_stamps, main_route |  |
| 9153 | high | won | 365.4 | 0 | side_stamps, main_route |  |

| severity | code | fixed | path | message | hint |
|---|---|---|---|---|---|
| warn | enemy.unused |  | enemies[0] | Enemy nosy_gull never appears: no region mix, minion slot or spawn names it. | Add it to a region's enemies or delete it. |
| warn | enemy.unused |  | enemies[1] | Enemy sprinkler_spout never appears: no region mix, minion slot or spawn names it. | Add it to a region's enemies or delete it. |
| warn | enemy.unused |  | enemies[2] | Enemy rolling_melon never appears: no region mix, minion slot or spawn names it. | Add it to a region's enemies or delete it. |
| warn | enemy.unused |  | enemies[3] | Enemy sock_puff never appears: no region mix, minion slot or spawn names it. | Add it to a region's enemies or delete it. |
| warn | enemy.unused |  | enemies[4] | Enemy bell_gull never appears: no region mix, minion slot or spawn names it. | Add it to a region's enemies or delete it. |
| warn | flag.unused |  | objects[7].flag | Flag "letter3_delivered" is set but nothing reads it, so it has no effect. | Use it in a dialogue start or choice condition, a gate or a rule, or remove the set_flag. |
| warn | flag.unused |  | objects[10].flag | Flag "letter5_delivered" is set but nothing reads it, so it has no effect. | Use it in a dialogue start or choice condition, a gate or a rule, or remove the set_flag. |
| warn | item.unobtainable |  | items[6] | Nothing gives the player cool_lemonade: no treasure beat, chest, drop, shop, start item or give_item names it. | Name it in a treasure or secret beat ref, a drop, a shop or a give_item action, or delete it. |
| warn | text.promise_unkept |  | dialogues[1].nodes[0].text | "Dearie, drop my Letter in the Bakery Mailbox and take my Quick Laces to dash." Nana Bun hands over Quick Laces, but nothing of Nana Bun's gives it. | Check it: the line may mean something else. If it is false: drop the sentence, or make the game do what it says. |
| warn | text.promise_unkept |  | items[4].desc | "Keeper Ola gives it to you on Lighthouse Pier." names "Keeper Ola" as where Tower Key comes from, but it does not come from there. | Check it: the line may mean something else. If it is false: drop the sentence, or make the game do what it says. |
| warn | text.promise_unkept |  | regions[0].intro | "Watch for Nosy Gulls." names Nosy Gull, but no Nosy Gull appears anywhere in the game. | Drop the sentence, or make the game do what it says. |
| warn | text.promise_unkept |  | regions[2].intro | "Watch for Sock Puffs." names Sock Puff, but no Sock Puff appears anywhere in the game. | Drop the sentence, or make the game do what it says. |
| warn | text.promise_unkept |  | regions[4].intro | "Watch for Bell Gulls." names Bell Gull, but no Bell Gull appears anywhere in the game. | Drop the sentence, or make the game do what it says. |
| warn | text.promise_unkept |  | dialogues[2].nodes[0].text | "Sprinkler Spouts fire on a beat, so wait for the gap, then dash." names Sprinkler Spout, but no Sprinkler Spout appears anywhere in the game. | Drop the sentence, or make the game do what it says. |
| warn | text.promise_unkept |  | dialogues[4].nodes[0].text | "Watch for Bell Gulls." names Bell Gull, but no Bell Gull appears anywhere in the game. | Drop the sentence, or make the game do what it says. |
| warn | text.promise_unkept |  | dialogues[4].nodes[1].text | "Bell Gulls swoop fast, so jump early." names Bell Gull, but no Bell Gull appears anywhere in the game. | Drop the sentence, or make the game do what it says. |
| warn | text.promise_unkept |  | lose.text | "Respawn at a checkpoint and time your jumps around the Bell Gulls." names Bell Gull, but no Bell Gull appears anywhere in the game. | Drop the sentence, or make the game do what it says. |
| warn | inject.gate_leaks |  | regions[0] | The ability gate (dash) door door_market in harbor_roofs let the player through without dash; the way on stays locked at the exit beyond it, which checks the same gate, and the player can get back. | Close the way around the door at region harbor_roofs at x 187.5, y 22.0, or move the door to a chokepoint. |
| info | inject.budget |  |  | 9 of 14 injection checks were not run for lack of time (kinds: gated door 2, quest stage 7). | Nothing to change in the game: run the checks again on a less busy machine to see them. |

## Plain-text issues

_(none)_

## World

buildWorld(spec, 9153): 5 areas. Checker: ok.

| area | region | view | size | rooms | spawns |
|---|---|---|---|---|---|
| harbor_roofs | harbor_roofs | side | 214x40 | 0 | object 10, npc 2, pickup 2 |
| market_awnings | market_awnings | side | 266x40 | 0 | pickup 7, object 12, npc 1 |
| laundry_lanes | laundry_lanes | side | 34x135 | 0 | pickup 22, object 6 |
| lighthouse_pier | lighthouse_pier | side | 233x40 | 0 | pickup 6, npc 2, object 10 |
| clock_tower | clock_tower | side | 34x190 | 0 | pickup 29, object 13 |

## Regions

| region | layout / biome | difficulty | connections (gate) | enemies (weight) | boss | landmarks | beats |
|---|---|---|---|---|---|---|---|
| Harbor Roofs (harbor_roofs) START | side_linear / village | 2 | market_awnings [ability dash] |  |  | post_office_roof, bakery_mailbox | intro > landmark > npc > teach > platforming > rest > hazards > treasure > npc > treasure > teach > landmark > exit |
| Market Awnings (market_awnings) | side_linear / city | 4 | laundry_lanes [ability double_jump] |  |  | fruit_stall_mailbox, big_awning | intro > teach > platforming > rest > moving_platforms > hazards > rest > landmark > treasure > npc > treasure > teach > landmark > exit |
| Laundry Lanes (laundry_lanes) | side_vertical / city | 6 | lighthouse_pier [ability glide] |  |  | washline_mailbox | intro > teach > vertical > rest > moving_platforms > hazards > rest > treasure > vertical > landmark > exit |
| Lighthouse Pier (lighthouse_pier) | side_linear / beach | 5 | clock_tower [key tower_key] |  |  | laundry_boat, lighthouse_mailbox | intro > landmark > npc > treasure > teach > platforming > rest > treasure > hazards > npc > treasure > landmark > exit |
| Clock Tower (clock_tower) | side_vertical / city | 8 |  |  |  | tower_door, bell_mailbox | intro > landmark > vertical > hazards > rest > moving_platforms > treasure > hazards > rest > vertical > platforming > landmark |

## Quests

### Deliver 5 Letters in Saltbay (main_route)

main quest, starts by itself. The Post Office closes at the bell, and your bike is gone, so you run.

| # | objective | stage text (model) | engine instruction | target | timer | fail |
|---|---|---|---|---|---|---|
| 1 | talk postmaster_pim | Talk to Postmaster Pim on the Post Office Roof | Talk to Postmaster Pim on the Harbor Roofs. | Postmaster Pim (harbor_roofs 32,28) |  |  |
| 2 | deliver letter -> mailbox_bakery | Bring a Letter to the Bakery Mailbox in Harbor Roofs | Place the Letter on the Bakery Mailbox on the Harbor Roofs. | the Bakery Mailbox (harbor_roofs 169,25) |  |  |
| 3 | deliver letter -> mailbox_fruit | Bring a Letter to the Fruit Stall Mailbox in Market Awnings | Place the Letter on the Fruit Stall Mailbox in the Market Awnings. Take the exit at the right end of the Harbor Roofs. | the way to the Market Awnings (harbor_roofs 214,20) |  |  |
| 4 | deliver letter -> mailbox_washline | Bring a Letter to the Washline Mailbox in Laundry Lanes | Place the Letter on the Washline Mailbox in the Laundry Lanes. Take the exit at the right end of the Harbor Roofs. | the way to the Laundry Lanes (harbor_roofs 214,20) |  |  |
| 5 | deliver letter -> mailbox_lighthouse | Bring a Letter to the Lighthouse Mailbox on Lighthouse Pier | Place the Letter on the Lighthouse Mailbox on the Lighthouse Pier. Take the exit at the right end of the Harbor Roofs. | the way to the Lighthouse Pier (harbor_roofs 214,20) |  |  |
| 6 | reach tower_door | Reach the Tower Door in the Clock Tower | Reach the Tower Door at the bottom of the Clock Tower. Take the exit at the right end of the Harbor Roofs. | the way to the Clock Tower (harbor_roofs 214,20) |  |  |
| 7 | deliver letter -> mailbox_bell | Bring the last Letter to the Bell Mailbox in the Clock Tower | Place the Letter on the Bell Mailbox in the Clock Tower. Take the exit at the right end of the Harbor Roofs. | the way to the Clock Tower (harbor_roofs 214,20) |  |  |

### Find 5 Stamps on the Rooftops (side_stamps)

side quest, starts by itself. Hidden Stamps make your dash recharge faster.

| # | objective | stage text (model) | engine instruction | target | timer | fail |
|---|---|---|---|---|---|---|
| 1 | collect stamp x5 | Collect 5 Stamps hidden in secret nooks | Collect 5 Stamps (0 of 5). 3 are on the Harbor Roofs. | a Stamp (harbor_roofs 62,16) |  |  |

## Bosses

_(none)_

## Enemies

| enemy | archetype | toughness / speed / power | element | faction | regions |
|---|---|---|---|---|---|
| Nosy Gull (nosy_gull) | flyer | 1 / 2 / 2 | none |  |  |
| Sprinkler Spout (sprinkler_spout) | turret | 3 / 2 / 2 | none |  |  |
| Rolling Melon (rolling_melon) | walker | 1 / 3 / 2 | none |  |  |
| Sock Puff (sock_puff) | swarm | 1 / 3 / 2 | none |  |  |
| Bell Gull (bell_gull) | flyer | 2 / 4 / 3 | none |  |  |

## People

| npc | role | region | dialogue | shop | gives missions |
|---|---|---|---|---|---|
| Postmaster Pim (postmaster_pim) | quest giver | Harbor Roofs | dlg_pim |  |  |
| Nana Bun (nana_bun) | first customer | Harbor Roofs | dlg_nana |  |  |
| Rook (rook) | second customer | Market Awnings | dlg_rook |  |  |
| Mops (mops) | third customer | Lighthouse Pier | dlg_mops |  |  |
| Keeper Ola (keeper_ola) | fourth customer | Lighthouse Pier | dlg_ola |  |  |

## Assets

109 slots, 0 generated, 0 missing, 1 flagged (poor match 1). Library manifest: library/manifest.json of this checkout. "text" is the pipeline's relevance of the asset to the slot's look tags (below 2 counts as poor); "best" the library's best by text alone.

### Flagged slots

| slot | for | asset | source | hue | text | best | flags |
|---|---|---|---|---|---|---|---|
| item:sail_jacket | Sail Jacket | itm_glider_cape (Glider Cape) | library |  | 1.9 | itm_star_fruit 5.2 | poor match (library has itm_star_fruit at 5.2) |

### Other entity slots

| slot | for | asset | source | hue | text |
|---|---|---|---|---|---|
| player | Zip | chr_m_courier (Courier) | library | 10 | 3.5 |
| enemy:nosy_gull | Nosy Gull | enm_harbor_gull (Harbor Gull) | library |  | 9.2 |
| enemy:sprinkler_spout | Sprinkler Spout | enm_leaky_pipe (Leaky Pipe) | library |  | 14.2 |
| enemy:rolling_melon | Rolling Melon | enm_moss_slime (Moss Slime) | library |  | 4 |
| enemy:sock_puff | Sock Puff | enm_bee_soldier (Bee Soldier) | library |  | 4.9 |
| enemy:bell_gull | Bell Gull | enm_seagull (Seagull) | library |  | 5.1 |
| npc:postmaster_pim | Postmaster Pim | npc_hotel_porter (Hotel Porter) | library | 180 | 8.6 |
| npc:nana_bun | Nana Bun | chr_fb_elder_colonist (Elder Colonist) | library |  | 3.1 |
| npc:rook | Rook | chr_m_arms_dealer (Arms Dealer) | library |  | 9.5 |
| npc:mops | Mops | chr_fb_washerwoman (Washerwoman) | library |  | 4.5 |
| npc:keeper_ola | Keeper Ola | npc_fisherman (Fisherman) | library |  | 7.6 |
| item:letter | Letter | itm_wax_letter (Wax Letter) | library |  | 21 |
| item:quick_laces | Quick Laces | itm_orange (Orange) | library |  | 7.9 |
| item:spring_sneakers | Spring Sneakers | itm_spring_shoes (Spring Shoes) | library | 96 | 8.6 |
| item:tower_key | Tower Key | itm_gear_key (Gear Key) | library |  | 5.8 |
| item:stamp | Stamp | itm_stamp (Stamp) | library | -63 | 11.3 |
| item:cool_lemonade | Cool Lemonade | itm_cake_slice (Cake Slice) | library |  | 6.6 |

### World slots (91 unflagged)

| slot | asset | alts |
|---|---|---|
| portrait:player | chr_m_courier (Courier) | 0 |
| proj:sprinkler_spout | prj_rock (Rock) | 3 |
| portrait:postmaster_pim | npc_hotel_porter (Hotel Porter) | 0 |
| portrait:nana_bun | chr_fb_elder_colonist (Elder Colonist) | 0 |
| portrait:rook | chr_m_arms_dealer (Arms Dealer) | 0 |
| portrait:mops | chr_fb_washerwoman (Washerwoman) | 0 |
| portrait:keeper_ola | npc_fisherman (Fisherman) | 0 |
| object:sign_start | prop_village_village_signpost (Village Signpost) | 2 |
| objtype:sign:village | obj_sign_wood (Wood Sign) | 2 |
| object:cp_harbor | obj_checkpoint_wood (Wood Checkpoint) | 0 |
| objtype:checkpoint:village | obj_checkpoint_wood (Wood Checkpoint) | 0 |
| object:mailbox_bakery | obj_altar_wood (Wood Altar) | 0 |
| objtype:altar:village | obj_altar_wood (Wood Altar) | 0 |
| object:door_market | obj_door_wood (Wood Door) | 0 |
| objtype:door:village | obj_door_wood (Wood Door) | 0 |
| object:mailbox_fruit | obj_altar_tech (Metal Altar) | 0 |
| objtype:altar:city | obj_altar_tech (Metal Altar) | 0 |
| object:cp_market | obj_checkpoint_tech (Metal Checkpoint) | 0 |
| objtype:checkpoint:city | obj_checkpoint_tech (Metal Checkpoint) | 0 |
| object:stamp_market | obj_pickup_tech (Metal Pickup) | 0 |
| objtype:pickup:city | obj_pickup_tech (Metal Pickup) | 0 |
| object:mailbox_washline | obj_altar_tech (Metal Altar) | 0 |
| object:mailbox_lighthouse | obj_altar_wood (Wood Altar) | 0 |
| objtype:altar:beach | obj_altar_wood (Wood Altar) | 0 |
| object:door_tower | prop_safehouse_door (Safehouse Door) | 1 |
| objtype:door:city | obj_door_tech (Metal Door) | 1 |
| object:mailbox_bell | obj_altar_tech (Metal Altar) | 0 |
| backdrop:beach:far | bg_beach_far (Beach Far Layer) | 0 |
| backdrop:beach:mid | bg_beach_mid (Beach Mid Layer) | 0 |
| backdrop:beach:near | bg_beach_near (Beach Near Layer) | 0 |
| backdrop:city:far | bg_city_far (City Far Layer) | 0 |
| backdrop:city:mid | bg_city_mid (City Mid Layer) | 0 |
| backdrop:city:near | bg_city_near (City Near Layer) | 0 |
| backdrop:village:far | bg_village_far (Village Far Layer) | 0 |
| backdrop:village:mid | bg_village_mid (Village Mid Layer) | 0 |
| backdrop:village:near | bg_village_near (Village Near Layer) | 0 |
| cap:beach | cap_beach (Beach Cap) | 0 |
| cap:city | cap_city (City Cap) | 0 |
| cap:village | cap_village (Village Cap) | 0 |
| landmark:bakery_mailbox | prop_village_bakery (Bakery) | 0 |
| landmark:bell_mailbox | prop_suburbs_mailbox (Mailbox) | 0 |
| landmark:big_awning | prop_city_shopfront (Shopfront) | 0 |
| landmark:fruit_stall_mailbox | prop_suburbs_mailbox (Mailbox) | 0 |
| landmark:laundry_boat | prop_beach_wrecked_boat (Wrecked Boat) | 0 |
| landmark:lighthouse_mailbox | prop_beach_lighthouse (Lighthouse) | 0 |
| landmark:post_office_roof | prop_poi_town_well (Town Well) | 1 |
| landmark:tower_door | prop_library_archive_door (Archive Door) | 1 |
| landmark:washline_mailbox | prop_suburbs_mailbox (Mailbox) | 0 |
| objtype:checkpoint:beach | obj_checkpoint_wood (Wood Checkpoint) | 0 |
| objtype:chest:beach | obj_chest_wood (Wood Chest) | 0 |
| objtype:chest:city | obj_chest_tech (Metal Chest) | 0 |
| objtype:chest:village | obj_chest_wood (Wood Chest) | 0 |
| objtype:door:beach | obj_door_wood (Wood Door) | 0 |
| objtype:falling_platform:city | obj_falling_platform_tech (Metal Falling Platform) | 0 |
| objtype:flame_jet:beach | obj_flame_jet_wood (Wood Flame Jet) | 0 |
| objtype:moving_platform:city | obj_moving_platform_tech (Metal Moving Platform) | 0 |
| objtype:saw:city | obj_saw_tech (Metal Saw) | 0 |
| objtype:saw:village | obj_saw_wood (Wood Saw) | 0 |
| objtype:sign:beach | obj_sign_wood (Wood Sign) | 2 |
| objtype:sign:city | obj_sign_tech (Metal Sign) | 2 |
| prop:beach:bush | prop_beach_beach_grass (Beach Grass) | 2 |
| prop:beach:hanging | prop_beach_fishing_net (Fishing Net) | 1 |
| prop:beach:light | prop_beach_beach_lantern (Beach Lantern) | 2 |
| prop:beach:rock | prop_beach_tide_rock (Tide Rock) | 2 |
| prop:beach:sign | prop_beach_beach_sign (Beach Sign) | 1 |
| prop:beach:small | prop_beach_crab (Crab) | 2 |
| prop:beach:structure | prop_beach_beach_hut (Beach Hut) | 11 |
| prop:beach:tall | prop_beach_tall_palm_pair (Tall Palm Pair) | 3 |
| prop:city:bush | prop_city_flower_cart (Flower Cart) | 2 |
| prop:city:container | prop_city_cardboard_boxes (Cardboard Boxes) | 3 |
| prop:city:hanging | prop_city_hanging_shop_sign (Hanging Shop Sign) | 1 |
| prop:city:light | prop_city_gas_lamp (Gas Lamp) | 3 |
| prop:city:rock | prop_city_fire_hydrant (Fire Hydrant) | 2 |
| prop:city:sign | prop_city_street_sign (Street Sign) | 1 |
| prop:city:small | prop_city_glass_bottles (Glass Bottles) | 2 |
| prop:city:structure | prop_city_clock_tower (Clock Tower) | 11 |
| prop:city:tall | prop_city_city_tree (City Tree) | 2 |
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
| terrain:city:ground | tex_city_ground (City Ground) | 0 |
| terrain:city:platform | plat_city (City Platform) | 0 |
| terrain:village:ground | tex_village_ground (Village Ground) | 0 |
| terrain:village:platform | plat_village (Village Platform) | 0 |

## Player-facing text

Every string the model wrote, roughly in the order a player meets them (the pipeline's text dump). The engine's own instructions are in the stage tables above.

```
Tagline: Run and leap across seaside rooftops to deliver 1 Letters before the Post Office closes.
Synopsis: You are Zip, a bike messenger whose bike was stolen, so you deliver mail on foot across the rooftops of Saltbay. Wall jump between chimneys, then earn dash, double jump and glide from grateful customers to reach each new street. Finish by climbing the Clock Tower and dropping the last Letter in the Bell Mailbox before the bell rings.
Goal: Bring the Letter to Bell Mailbox in the Clock Tower to finish your route.

## Intro
- Deliver all 1 Letters across Saltbay before the Post Office closes at the bell.
- Start in Harbor Roofs. Talk to Postmaster Pim at the Post Office Roof.
- Each delivery gives you a new move, and the next street needs it.

## Quests
* Deliver 5 Letters in Saltbay (main) (starts by itself): The Post Office closes at the bell, and your bike is gone, so you run.
    1. Talk to Postmaster Pim on the Post Office Roof    [talk postmaster_pim]
    2. Bring a Letter to the Bakery Mailbox in Harbor Roofs    [deliver letter -> mailbox_bakery]
    3. Bring a Letter to the Fruit Stall Mailbox in Market Awnings    [deliver letter -> mailbox_fruit]
    4. Bring a Letter to the Washline Mailbox in Laundry Lanes    [deliver letter -> mailbox_washline]
    5. Bring a Letter to the Lighthouse Mailbox on Lighthouse Pier    [deliver letter -> mailbox_lighthouse]
    6. Reach the Tower Door in the Clock Tower    [reach tower_door]
    7. Bring the last Letter to the Bell Mailbox in the Clock Tower    [deliver letter -> mailbox_bell]
* Find 5 Stamps on the Rooftops (starts by itself): Hidden Stamps make your dash recharge faster.
    1. Collect 5 Stamps hidden in secret nooks    [collect stamp x5]

## Regions
* Banner: Harbor Roofs: Postmaster Pim is here. Watch for Nosy Gulls.
    sign: East: Market Awnings. Deliver the Letter to Nana Bun first to get Quick Laces.
* Banner: Market Awnings
* Banner: Laundry Lanes: climb the washing lines. Watch for Sock Puffs.
* Banner: Lighthouse Pier
* Banner: Clock Tower: the Tower Door is here. Watch for Bell Gulls.

## Conversations
### Postmaster Pim (quest giver, Harbor Roofs)
  entry [quest main_route done] -> after
  entry [flag met_pim is] -> repeat
  entry [default] -> first
  first: Postmaster Pim: Zip, my speedy friend, bring the Letter to Bakery Mailbox. Nana Bun is waiting. The Post Office closes at the bell!
      {give_item letter}
  first2: Postmaster Pim: You have 1 Letters in total. Tick tock, go go go!
      {advance_quest main_route}
  repeat: Postmaster Pim: Zip, my speedy friend, deliver all 1 Letters before the bell. Start with the Bakery Mailbox on the Harbor Roofs.
  after: Postmaster Pim: All 1 Letters delivered, Zip, my speedy friend! The Post Office is saved, right on time.
### Nana Bun (first customer, Harbor Roofs)
  entry [flag letter1_delivered is] -> after
  entry [default] -> first
  first: Nana Bun: Dearie, drop my Letter in the Bakery Mailbox and take my Quick Laces to dash. Then head on to the Market Awnings next. Easy as pie, well, bun!
  after: Nana Bun: Dearie, use the Quick Laces to dash. Head on to the Market Awnings next. You're a real hot cross bun!
### Rook (second customer, Market Awnings)
  entry [flag letter2_delivered is] -> after
  entry [default] -> first
  first: Rook: Kid, put my Letter in the Fruit Stall Mailbox. Sprinkler Spouts fire on a beat, so wait for the gap, then dash. Show-offs stay dry!
  after: Rook: Kid, the Spring Sneakers give you a double jump. Head on to the Laundry Lanes next. Fly high!
### Mops (third customer, Lighthouse Pier)
  entry [flag letter4_delivered is] -> after
  entry [default] -> first
  first: Mops: Sweetie, wear my Sail Jacket to glide over the sea. Head on to the Clock Tower next. You need the Tower Key to get through. Keeper Ola has it!
  second: Mops: I saw who took your bike, sweetie. It was a gull gang. I'm not hung up on it, but they went toward the Clock Tower.
  after: Mops: Sweetie, head on to the Clock Tower next. You need the Tower Key to get through. Keep your chin up, no wrinkles!
### Keeper Ola (fourth customer, Lighthouse Pier)
  entry [has_item tower_key ge 1] -> after
  entry [default] -> first
  first: Keeper Ola: Young Zip, put my Letter in the Lighthouse Mailbox. Then head on to the Clock Tower next. You need the Tower Key to get through. Watch for Bell Gulls.
  after: Keeper Ola: Young Zip, head on to the Clock Tower next. You need the Tower Key to get through. Bell Gulls swoop fast, so jump early.

## Items
- Letter (quest): Bring it to the matching mailbox to finish a delivery. You need all 1 to win. Zip has to keep it safe.
- Quick Laces (ability): Gives you dash. Use it to cross wide gaps in Market Awnings. Nana Bun never laces them, dearie.
- Spring Sneakers (ability): Gives you double jump. Use it to climb the tall washing lines of Laundry Lanes. Rook swears they bounce.
- Sail Jacket (ability): Gives you glide. Hold jump in the air to float between the pier posts on Lighthouse Pier.
- Tower Key (key): Opens the Tower Door in the Clock Tower. Keeper Ola gives it to you on Lighthouse Pier.
- Stamp (collectible): Hidden in side spots. Collect 5 Stamps to shorten your dash cooldown.
- Cool Lemonade (heal): Heals you a little. Drink it when your health is low.

## Upgrades
- Quick Feet: Your dash is ready again sooner.

## Bosses

## Toasts, banners and hints from rules and quests
- [rule game_start] toast: Talk to Postmaster Pim on the Post Office Roof.
- [main_route stage 1] toast: You have 5 Letters. Go east to Nana Bun.
- [main_route stage 2] toast: You learned Dash. Market Awnings is open.
- [main_route stage 3] toast: You learned Double Jump. Climb Laundry Lanes.
- [main_route stage 4] toast: You learned Glide. Go to Lighthouse Pier.
- [main_route stage 5] toast: You got the Tower Key. Open the Tower Door.
- [main_route rewards] win: All 5 Letters are delivered before the bell. Saltbay thanks Zip.
- [side_stamps rewards] toast: 5 Stamps found. Dash recharges faster.

## Endings
Win: You delivered all 1 Letters and dropped the last one in the Bell Mailbox. Postmaster Pim made the bell with seconds to spare.
Lose: You fell off the Clock Tower before the bell. Respawn at a checkpoint and time your jumps around the Bell Gulls.

## What the comprehension tester saw
Title screen: "Rooftop Express" - Run and leap across seaside rooftops to deliver 1 Letters before the Post Office closes.

Goal shown on the title screen: Bring the Letter to Bell Mailbox in the Clock Tower to finish your route.

Opening lines:
- Deliver all 1 Letters across Saltbay before the Post Office closes at the bell.
- Start in Harbor Roofs. Talk to Postmaster Pim at the Post Office Roof.
- Each delivery gives you a new move, and the next street needs it.

Quest log: "Deliver 5 Letters in Saltbay"
- step 1: Talk to Postmaster Pim on the Post Office Roof
- step 2: Bring a Letter to the Bakery Mailbox in Harbor Roofs

Your first conversation (with Postmaster Pim):
Postmaster Pim: Zip, my speedy friend, bring the Letter to Bakery Mailbox. Nana Bun is waiting. The Post Office closes at the bell!
Postmaster Pim: You have 1 Letters in total. Tick tock, go go go!

```

