# Inspect: Fog and Rye

|  |  |
|---|---|
| kind | open world (city) |
| view / render / camera | top / 3d / overhead |
| genre (sheet) | city_sandbox |
| open family / size | city / S |
| seed (play page) | 1511842571 |
| difficulty / minutes | tough / 30 |
| mature / themes | true / violence, guns, crime, police, gore, language |
| game / job | rpcrzhsdpczbrktn / uzptxxbh496mccvr |
| cost | $2.60 |
| shipped balance | {"silas_crane.hp":0.68,"silas_crane.damage":0.5} |
| tagline | Run liquor past the police, shoot out with the Crane Gang, and take your docks back. |
| goal | Defeat Silas Crane in Crane Cannery and take back your harbour. |

Prompt: A crime sandbox in a foggy 1930s harbour town. I am a bootlegger just out of prison: steal trucks, run crates of liquor past the police, shoot it out with the rival gang that took my docks, buy back my old warehouse, and finally kill the gang boss in his cannery. Gritty, violent, strong language.

What the build changed:

- "The Foghorn Tower" was made simpler to be playable: Reach the Foghorn Tower in Gull Wharf; Talk to Nell Vance at the Foghorn Tower; Defeat the Crane Bruisers at the Foghorn Tower.
- "Bottle Cap Hunt" was made simpler to be playable: Find 3 hidden stashes around town; Bring 3 Brass Bottle Caps to Iggy Sloane at Iggy's Pawn Shop.

## At a glance

- Verify now, static: ok; 0 errors, 4 warnings, 0 code fixes it would apply.
- Verify now, full: ok; 0 errors, 5 warnings; 10/10 playtests won; balance found {"silas_crane.hp":0.68,"silas_crane.damage":0.5} (shipped {"silas_crane.hp":0.68,"silas_crane.damage":0.5}).
- Plain-text issues: 0.
- World check: ok.
- Mission plan: a winning path; 10 missions on it.
- Assets: 204 slots, 1 generated, 0 missing, 5 flagged (poor match 2, shared 2, kind 2).

## Verify, static only

3081 ms. 

| severity | code | fixed | path | message | hint |
|---|---|---|---|---|---|
| warn | dialogue.unreachable_node |  | dialogues[0].nodes[2] | Node after_truck of ma_dolan_talk is never reached from a start or another node. | Link to "after_truck" from a node's next or a choice, add it as a start, or delete it. |
| warn | flag.unused |  | quests[5].rewards[0] | Flag "hunting_rifle_for_sale" is set but nothing reads it, so it has no effect. | Use it in a dialogue start or choice condition, a gate or a rule, or remove the set_flag. |
| warn | flag.unused |  | quests[10].rewards[1] | Flag "stills_burned" is set but nothing reads it, so it has no effect. | Use it in a dialogue start or choice condition, a gate or a rule, or remove the set_flag. |
| warn | city.property_invalid |  | properties[0].at | Property tavern_cellar is at lamp_tavern, a safehouse landmark; places for sale are landmarks of poi kind property. | Set poi: "property" on landmark lamp_tavern. |
| info | verify.playtests_skipped |  |  | No playtest stage ran, so ok reflects static checks only. |  |

## Verify, full (re-run now)

38795 ms. Plays with the spec's own numbers and auto-balances again (VerifyOptions takes no balance). 

| seed | skill | outcome | seconds | deaths | quests done | stuck |
|---|---|---|---|---|---|---|
| 1511842571 | mid | won | 25.4 | 0 | borrowed_truck |  |
| 1511842571 | mid | won | 30.8 | 0 | rye_to_pier_six |  |
| 1511842571 | mid | won | 30.6 | 0 | the_foghorn_tower |  |
| 1511842571 | mid | won | 13.2 | 0 | pier_six_shootout |  |
| 1511842571 | mid | won | 24.7 | 0 | the_captains_price |  |
| 1511842571 | mid | won | 101.7 | 0 | runner_on_bank_hill |  |
| 1511842571 | mid | won | 162.7 | 0 | harlan_warehouse |  |
| 1511842571 | mid | won | 101.4 | 0 | tail_the_bookkeeper |  |
| 1511842571 | mid | won | 44 | 0 | burn_the_stills |  |
| 1511842571 | mid | won | 258.6 | 0 | king_of_the_cannery |  |

| severity | code | fixed | path | message | hint |
|---|---|---|---|---|---|
| warn | dialogue.unreachable_node |  | dialogues[0].nodes[2] | Node after_truck of ma_dolan_talk is never reached from a start or another node. | Link to "after_truck" from a node's next or a choice, add it as a start, or delete it. |
| warn | flag.unused |  | quests[5].rewards[0] | Flag "hunting_rifle_for_sale" is set but nothing reads it, so it has no effect. | Use it in a dialogue start or choice condition, a gate or a rule, or remove the set_flag. |
| warn | flag.unused |  | quests[10].rewards[1] | Flag "stills_burned" is set but nothing reads it, so it has no effect. | Use it in a dialogue start or choice condition, a gate or a rule, or remove the set_flag. |
| warn | city.property_invalid |  | properties[0].at | Property tavern_cellar is at lamp_tavern, a safehouse landmark; places for sale are landmarks of poi kind property. | Set poi: "property" on landmark lamp_tavern. |
| warn | playtest.open_stage_unplayed |  | quests[12].stages[1] | Mission "King of the Cannery" (king_of_the_cannery), stage 2 "Defeat Silas Crane in Crane's Office" (defeat silas_crane) passed in the moment it began (seed 1511842571): the player never plays it. | Drop the stage, or ask for something the player has not done yet: a talk that is not to the mission's own giver right after taking it, a place the mission has not just been at, a pursuit that is on when the stage begins. |
| info | balance.applied |  |  | Auto-balance multipliers (open-world bosses): silas_crane.hp x0.68, silas_crane.damage x0.5. |  |

## Plain-text issues

_(none)_

## World

buildWorld(spec, 1511842571): 30 areas. Checker: ok.

|  |  |
|---|---|
| size | 192 x 192 |
| districts | 4 |
| pois | 16 |
| poiKinds | {"safehouse":1,"armory":1,"garage":1,"job":3,"dock":1,"property":2,"tower":1,"station":1,"landmark":2,"clinic":1,"ruin":1,"race_start":1} |
| buildings | 175 |
| roads | 150 |
| interiors | 29 |
| climbs | 25 |
| secrets | 44 |

| area | region | view | size | rooms | spawns |
|---|---|---|---|---|---|
| open | tallow_row | top | 192x192 | 0 | object 16, npc 3, vehicle 18, enemy 14 |
| int_lamp_tavern | tallow_row | top | 14x10 | 0 | npc 1, object 2 |
| int_iggys_pawn_shop | tallow_row | top | 18x12 | 0 | npc 1 |
| int_harlan_warehouse | gull_wharf | top | 14x10 | 0 | object 1 |
| int_bank_hill_station | bank_hill | top | 18x12 | 0 | npc 1 |
| int_grand_hotel | bank_hill | top | 16x12 | 0 | npc 1 |
| int_b123 | bank_hill | top | 14x11 | 0 |  |
| int_b107 | bank_hill | top | 14x13 | 0 |  |
| int_b28 | tallow_row | top | 12x9 | 0 |  |
| int_b86 | tallow_row | top | 13x9 | 0 |  |
| int_b64 | tallow_row | top | 14x9 | 0 |  |
| int_b112 | bank_hill | top | 20x14 | 0 |  |
| int_b50 | tallow_row | top | 12x9 | 0 |  |
| int_b87 | tallow_row | top | 12x9 | 0 |  |
| int_b43 | tallow_row | top | 14x9 | 0 |  |
| int_b58 | tallow_row | top | 12x9 | 0 |  |
| int_b131 | bank_hill | top | 13x10 | 0 |  |
| int_b30 | tallow_row | top | 12x9 | 0 |  |
| int_b34 | tallow_row | top | 12x9 | 0 |  |
| int_b85 | tallow_row | top | 12x9 | 0 |  |
| int_b37 | tallow_row | top | 14x9 | 0 |  |
| int_b160 | cannery_flats | top | 28x18 | 0 |  |
| int_b143 | bank_hill | top | 14x10 | 0 |  |
| int_b45 | tallow_row | top | 12x9 | 0 |  |
| int_b69 | tallow_row | top | 12x9 | 0 |  |
| int_b119 | bank_hill | top | 19x10 | 0 |  |
| int_b9 | tallow_row | top | 12x9 | 0 |  |
| int_b124 | bank_hill | top | 16x12 | 0 |  |
| int_b90 | tallow_row | top | 12x9 | 0 |  |
| crane_cannery | crane_cannery | top | 73x43 | 7 | npc 1, enemy 8, object 7, boss 1 |

Open-world reach: 17411 tiles reachable with every gate closed, 22861 with gates opened.

## Districts

| region | layout / biome | difficulty | connections (gate) | enemies (weight) | boss | landmarks | district |
|---|---|---|---|---|---|---|---|
| Tallow Row (tallow_row) START | top_open / city | 2 | gull_wharf | patrolman 3 |  | lamp_tavern, iggys_pawn_shop, back_alley_garage, night_fares | oldtown, density 3, traffic 2, peds 3 |
| Gull Wharf (gull_wharf) | top_open / harbor | 3 | tallow_row, bank_hill | crane_torpedo 3, crane_bruiser 2, patrolman 1 night |  | pier_six, harlan_warehouse, foghorn_tower, crate_run | harbor, density 3, traffic 2, peds 2, turf crane_gang |
| Bank Hill (bank_hill) | top_open / downtown | 4 | gull_wharf, cannery_flats [flag warehouse_bought] | patrolman 2, riot_cop 3, squad_marksman 2 night |  | bank_hill_station, union_bank, grand_hotel, crane_bounty, grand_hotel_suite | downtown, density 5, traffic 4, peds 4 |
| Cannery Flats (cannery_flats) | top_open / factory | 6 | bank_hill, crane_cannery [key cannery_key] | bottle_boy 3, crane_torpedo 3, crane_bruiser 2, riot_cop 1 night |  | crane_stills, rail_yard, cannery_gate | industrial, density 3, traffic 2, peds 1, turf crane_gang |
| Crane Cannery (crane_cannery) | top_dungeon / factory | 8 | cannery_flats | cannery_guard 4, crane_torpedo 2, crane_bruiser 1 | silas_crane | gutting_floor, cranes_office |  |

## Missions and quests

Mission plan: won (paced); order: borrowed_truck > rye_to_pier_six > the_foghorn_tower > pier_six_shootout > the_captains_price > runner_on_bank_hill > harlan_warehouse > tail_the_bookkeeper > burn_the_stills > king_of_the_cannery.

### Borrowed Truck (borrowed_truck)

story mission, act 1, from Ma Dolan, reward tier 1, rep harbour_police -1. Steal the Liquor Truck beside the Lamp Tavern and bring it to the Back Alley Garage with one star on you. Ma Dolan pays you and hands over a Revolver.

| # | objective | stage text (model) | engine instruction | target | timer | fail |
|---|---|---|---|---|---|---|
| 1 | steal liquor_truck -> back_alley_garage | Steal the Liquor Truck at the Lamp Tavern | Steal the Liquor Truck at Lamp Tavern in Tallow Row. | the Liquor Truck (open 65,142) |  | vehicle_wrecked |
| 2 | escape | Escape the Harbour Police | Lose the Harbour Police: get out of sight and leave the search circle. |  |  |  |
| 3 | talk ma_dolan | Talk to Ma Dolan at the Lamp Tavern | Talk to Ma Dolan in Lamp Tavern in Tallow Row. | Lamp Tavern (open 69,144) |  |  |

### Rye to Pier Six (rye_to_pier_six)

story mission, act 1, from Ma Dolan, reward tier 2, requires quest borrowed_truck, rep crane_gang -1. Haul 3 Liquor Crates to Pier Six in Gull Wharf and lose the police in the Foghorn's fog. You earn cash and credit at Iggy's Pawn Shop.

| # | objective | stage text (model) | engine instruction | target | timer | fail |
|---|---|---|---|---|---|---|
| 1 | collect liquor_crate x3 | Collect 3 Liquor Crates at the Lamp Tavern | Collect 3 Liquor Crates (0 of 3). Collect 3 more Liquor Crates. 1 is in Tallow Row. | the Liquor Crate (open 69,144) |  |  |
| 2 | defeat crane_torpedo x2 | Defeat the Crane Torpedoes at Pier Six | Defeat 2 Crane Torpedos on the Gull Wharf (0 of 2). | a Crane Torpedo (open 24,59) |  |  |
| 3 | escape | Escape the Harbour Police | Lose the Harbour Police: get out of sight and leave the search circle. |  |  |  |

### The Foghorn Tower (the_foghorn_tower)

story mission, act 1, from Nell Vance, reward tier 2, requires quest rye_to_pier_six, rep vance_dockers +2. Go to Nell Vance at the Foghorn Tower in Gull Wharf and beat the Crane Bruisers. The view opens the harbour map and wins you the dockers' goodwill.

| # | objective | stage text (model) | engine instruction | target | timer | fail |
|---|---|---|---|---|---|---|
| 1 | reach foghorn_tower | Reach the Foghorn Tower in Gull Wharf | Reach the Foghorn Tower on the Gull Wharf. | the Foghorn Tower (open 13,78) |  |  |
| 2 | talk nell_vance | Talk to Nell Vance at the Foghorn Tower | Talk to Nell Vance at Pier Six on the Gull Wharf. | Nell Vance (open 25,58) |  |  |
| 3 | defeat crane_bruiser x2 | Defeat the Crane Bruisers at the Foghorn Tower | Defeat 2 Crane Bruisers on the Gull Wharf (0 of 2). | a Crane Bruiser (open 14,78) |  |  |

### Bottle Cap Hunt (a1_bottle_cap_hunt)

activity mission, act 1, from Iggy Sloane, reward tier 2, repeatable, requires quest borrowed_truck. Find 3 hidden stashes around town, then bring the Brass Bottle Caps to Iggy Sloane at Iggy's Pawn Shop. Iggy pays cash for them.

| # | objective | stage text (model) | engine instruction | target | timer | fail |
|---|---|---|---|---|---|---|
| 1 | discover secret x3 | Find 3 hidden stashes around town | Search the hidden stash in Tallow Row (0 of 3). | the hidden stash (open 79,127) |  |  |
| 2 | deliver brass_bottle_caps -> iggy_sloane x3 | Bring 3 Brass Bottle Caps to Iggy Sloane at Iggy's Pawn Shop | Bring 3 Brass Bottle Caps to Iggy Sloane in Iggy's Pawn Shop in Tallow Row (0 of 3). | Iggy's Pawn Shop (open 46,144) |  |  |

### Pier Six Shootout (pier_six_shootout)

story mission, act 2, from Nell Vance, reward tier 2, requires quest the_foghorn_tower, rep vance_dockers +2, crane_gang -2. Gun down Knox Varga's Crane Torpedoes and Crane Bruisers on Pier Six in Gull Wharf. Nell Vance gives you the Submachine Gun and the dockers' goodwill.

| # | objective | stage text (model) | engine instruction | target | timer | fail |
|---|---|---|---|---|---|---|
| 1 | defeat crane_torpedo x4 | Defeat 4 Crane Torpedoes on Pier Six | Defeat 4 Crane Torpedos on the Gull Wharf (0 of 4). | a Crane Torpedo (open 26,61) |  |  |
| 2 | defeat crane_bruiser x2 | Defeat 2 Crane Bruisers on the Gull Wharf | Defeat 2 Crane Bruisers on the Gull Wharf (0 of 2). | a Crane Bruiser (open 24,59) |  |  |

### The Captain's Price (the_captains_price)

story mission, act 2, from Captain Shaw, reward tier 2, requires quest pier_six_shootout, rep harbour_police +1. Reach the Grand Hotel in Bank Hill, then talk to Lefty Moss at the Grand Hotel.

| # | objective | stage text (model) | engine instruction | target | timer | fail |
|---|---|---|---|---|---|---|
| 1 | reach grand_hotel | Reach the Grand Hotel in Bank Hill | Reach the Grand Hotel in Bank Hill. | the Grand Hotel (open 115,89) |  |  |
| 2 | talk lefty_moss | Talk to Lefty Moss at the Grand Hotel | Talk to Lefty Moss in the Grand Hotel in Bank Hill. | the Grand Hotel (open 115,89) |  |  |

### Runner on Bank Hill (runner_on_bank_hill)

story mission, act 2, from Lefty Moss, reward tier 3, requires quest the_captains_price, rep crane_gang -2, harbour_police -1. Chase the Crane runner from the Union Bank to Bank Hill Station, beat the Riot Cops and take the Crane Ledger. You get cash and a Leather Coat.

| # | objective | stage text (model) | engine instruction | target | timer | fail |
|---|---|---|---|---|---|---|
| 1 | reach union_bank | Reach the Union Bank in Bank Hill | Reach Union Bank in Bank Hill. | Union Bank (open 123,84) |  |  |
| 2 | chase courier_motorcycle -> bank_hill_station | Chase the Crane Runner to Bank Hill Station | Wreck the Courier Motorcycle before it reaches the Bank Hill Station in Bank Hill. | the Courier Motorcycle (open 120,87) | 3 | target_escapes courier_motorcycle, time_out |
| 3 | defeat riot_cop x3 | Defeat 3 Riot Cops at Bank Hill Station | Defeat 3 Riot Cops in Bank Hill (0 of 3). | a Riot Cop (open 109,108) |  |  |
| 4 | escape | Escape the Harbour Police | Lose the Harbour Police: get out of sight and leave the search circle. |  |  |  |

### Harlan Warehouse (harlan_warehouse)

story mission, act 2, from Nell Vance, reward tier 2, requires quest runner_on_bank_hill, rep vance_dockers +2. Reach the Harlan Warehouse on the Gull Wharf, buy the Tavern Cellar at Lamp Tavern in Tallow Row, then talk to Nell Vance at the Pier Six. This opens Cannery Flats and Nell joins you.

| # | objective | stage text (model) | engine instruction | target | timer | fail |
|---|---|---|---|---|---|---|
| 1 | reach harlan_warehouse | Reach the Harlan Warehouse in Gull Wharf | Reach Harlan Warehouse on the Gull Wharf. | Harlan Warehouse (open 49,83) |  |  |
| 2 | buy tavern_cellar | Buy the Harlan Warehouse in Gull Wharf | Earn 400 more dollars with Night Fares at Night Fares in Tallow Row. | Night Fares (open 91,134) |  |  |
| 3 | talk nell_vance | Talk to Nell Vance at Pier Six | Talk to Nell Vance at Pier Six on the Gull Wharf. | Nell Vance (open 25,58) |  |  |

### Bounty Board (a2_bounty_board)

activity mission, act 2, from Nell Vance, reward tier 2, repeatable, requires quest pier_six_shootout, rep vance_dockers +1. Hunt Crane Torpedoes on Gull Wharf for Nell's dockers. You get paid in Dollars.

| # | objective | stage text (model) | engine instruction | target | timer | fail |
|---|---|---|---|---|---|---|
| 1 | defeat crane_torpedo x4 | Defeat 4 Crane Torpedoes on Gull Wharf | Defeat 4 Crane Torpedos on the Gull Wharf (0 of 4). | a Crane Torpedo (open 25,60) |  |  |
| 2 | talk nell_vance | Talk to Nell Vance at Gull Wharf | Talk to Nell Vance at Pier Six on the Gull Wharf. | Nell Vance (open 25,58) |  |  |

### Tail the Bookkeeper (tail_the_bookkeeper)

story mission, act 3, from Nell Vance, reward tier 3, requires quest harlan_warehouse, rep crane_gang -1. Follow Otis Pike through Cannery Flats to the Rail Yard without being seen, then free Ma Dolan. She gives you Molotovs.

| # | objective | stage text (model) | engine instruction | target | timer | fail |
|---|---|---|---|---|---|---|
| 1 | reach cannery_flats | Reach Cannery Flats and find Otis Pike | Reach the Cannery Flats. | the Cannery Flats (open 100,140) |  |  |
| 2 | tail otis_pike -> rail_yard | Follow Otis Pike to the Rail Yard without being seen | Follow Otis Pike to Rail Yard in the Cannery Flats without being seen. | Otis Pike (open 139,113) |  | spotted crane_gang |
| 3 | defeat crane_torpedo x3 | Defeat 3 Crane Torpedos at Rail Yard in the Cannery Flats | Defeat 3 Crane Torpedos on the Gull Wharf (0 of 3). | a Crane Torpedo (open 41,90) |  |  |
| 4 | talk ma_dolan | Talk to Ma Dolan in the Rail Yard | Talk to Ma Dolan in Lamp Tavern in Tallow Row. | Lamp Tavern (open 69,144) |  |  |
| 5 | talk nell_vance | Talk to Nell Vance at Pier Six | Talk to Nell Vance at Pier Six on the Gull Wharf. | Nell Vance (open 25,58) |  |  |

### Burn the Stills (burn_the_stills)

story mission, act 3, from Ma Dolan, reward tier 4, requires quest tail_the_bookkeeper, rep crane_gang -2. Reach the Crane Stills in the Cannery Flats, defeat 3 Bottle Boys in the Cannery Flats, then destroy 4 Crane Stills at the Crane Stills in the Cannery Flats. The key opens Crane Cannery.

| # | objective | stage text (model) | engine instruction | target | timer | fail |
|---|---|---|---|---|---|---|
| 1 | reach crane_stills | Reach the Crane Stills in Cannery Flats | Reach the Crane Stills in the Cannery Flats. | the Crane Stills (open 143,177) |  |  |
| 2 | defeat bottle_boy x3 | Defeat the Bottle Boys at the Crane Stills | Defeat 3 Bottle Boys in the Cannery Flats (0 of 3). | a Bottle Boy (open 142,177) |  |  |
| 3 | destroy still_target x4 | Burn the 4 Crane Stills before time runs out | Smash 4 Crane Stills at the Crane Stills in the Cannery Flats (0 of 4). | the Crane Still (open 133,172) | 3 | time_out |

### Crane Payroll (a3_crane_payroll)

activity mission, act 3, from place rail_yard, reward tier 3, repeatable, requires quest tail_the_bookkeeper, rep crane_gang -1. Rob the Crane cash truck crossing Cannery Flats and bring it to the Rail Yard. You keep the cash.

| # | objective | stage text (model) | engine instruction | target | timer | fail |
|---|---|---|---|---|---|---|
| 1 | steal liquor_truck -> rail_yard | Steal the Crane Cash Truck in Cannery Flats | Steal the Liquor Truck at the Crane Stills in the Cannery Flats. | the Liquor Truck (open 146,174) | 3 | time_out |
| 2 | escape crane_gang | Escape the Crane Gang | Get out of sight of the Crane Gang. |  |  |  |

### King of the Cannery (king_of_the_cannery)

finale mission, act 3, from place cannery_gate, reward tier 5, requires quest burn_the_stills, rep crane_gang -3. Clear the enemies in Crane Cannery, then defeat Silas Crane in Crane Cannery.

| # | objective | stage text (model) | engine instruction | target | timer | fail |
|---|---|---|---|---|---|---|
| 1 | clear crane_cannery | Clear the Cannery Guards on the Gutting Floor | Defeat every enemy in Crane Cannery. Its entrance is in the Cannery Flats. | the way to Crane Cannery (open 142,177) |  |  |
| 2 | defeat silas_crane | Defeat Silas Crane in Crane's Office | Defeat Silas Crane in Crane Cannery. Its entrance is in the Cannery Flats. | the way to Crane Cannery (open 142,177) |  |  |

## Bosses

| boss | title | region | toughness | movement | phases: attacks |
|---|---|---|---|---|---|
| Silas Crane (silas_crane) | King of the Cannery | crane_cannery | 3 | patrol | 1 (to 66%): aimed_burst p2s2, summon p2s2, sweep_melee p3s1; 2 (to 33%): fan p2s2, dash_combo p2s2, shield_phase p2s2; 3 (to 0%): laser_sweep p3s2, aimed_burst p3s3, enrage p3s3 |

## Enemies

| enemy | archetype | toughness / speed / power | element | faction | regions |
|---|---|---|---|---|---|
| Patrolman (patrolman) | chaser | 2 / 3 / 2 | none | harbour_police | tallow_row, gull_wharf, bank_hill |
| Crane Torpedo (crane_torpedo) | shooter | 2 / 3 / 3 | none | crane_gang | gull_wharf, cannery_flats, crane_cannery |
| Crane Bruiser (crane_bruiser) | charger | 3 / 3 / 3 | none | crane_gang | gull_wharf, cannery_flats, crane_cannery |
| Riot Cop (riot_cop) | shielded | 4 / 2 / 3 | none | harbour_police | bank_hill, cannery_flats |
| Squad Marksman (squad_marksman) | sniper | 2 / 2 / 4 | none | harbour_police | bank_hill |
| Bottle Boy (bottle_boy) | lobber | 2 / 3 / 3 | fire | crane_gang | cannery_flats |
| Cannery Guard (cannery_guard) | guard | 4 / 3 / 4 | none | crane_gang | crane_cannery |

## People

| npc | role | region | dialogue | shop | gives missions |
|---|---|---|---|---|---|
| Ma Dolan (ma_dolan) | main quest giver | Tallow Row | ma_dolan_talk |  | borrowed_truck, rye_to_pier_six, burn_the_stills |
| Nell Vance (nell_vance) | second giver and ally | Gull Wharf | nell_vance_talk |  | the_foghorn_tower, pier_six_shootout, harlan_warehouse, a2_bounty_board, tail_the_bookkeeper |
| Iggy Sloane (iggy_sloane) | shopkeeper | Tallow Row | iggy_sloane_talk | revolver_item 60, submachine_gun_item 150, drum_magazine 20, hunting_rifle_item 400, leather_coat 60, bandages 20, revolver_rounds 20, rifle_rounds 20 | a1_bottle_cap_hunt |
| Silas Crane (silas_crane) | rival and final boss | Crane Cannery | silas_crane_talk |  |  |
| Captain Shaw (captain_shaw) | corrupt police captain | Bank Hill | captain_shaw_talk |  | the_captains_price |
| Knox Varga (knox_varga) | boss's lieutenant | Gull Wharf | knox_varga_talk |  |  |
| Lefty Moss (lefty_moss) | informant | Bank Hill | lefty_moss_talk | bandages 20, drum_magazine 60 | runner_on_bank_hill |
| Otis Pike (otis_pike) | Crane bookkeeper | Cannery Flats | otis_pike_talk |  |  |

## Assets

204 slots, 1 generated, 0 missing, 5 flagged (poor match 2, shared 2, kind 2). Library manifest: library/manifest.json of this checkout. "text" is the pipeline's relevance of the asset to the slot's look tags (below 2 counts as poor); "best" the library's best by text alone.

### Flagged slots

| slot | for | asset | source | hue | text | best | flags |
|---|---|---|---|---|---|---|---|
| enemy:crane_bruiser | Crane Bruiser | enm_fb_masked_bruiser (Masked Bruiser) | library |  | 1.3 | enm_fb_gang_bruiser 8.4 | poor match (library has enm_fb_gang_bruiser at 8.4) |
| boss:silas_crane | Silas Crane | bos_fb_white_suit_boss (White Suit Boss) | library |  | 4.2 | bos_fb_white_suit_boss 4.2 | shared with npc:silas_crane |
| npc:silas_crane | Silas Crane | bos_fb_white_suit_boss (White Suit Boss) | library |  |  |  | kind: boss asset for a character slot; shared with boss:silas_crane |
| portrait:silas_crane | portrait of Silas Crane | bos_fb_white_suit_boss (White Suit Boss) | library |  |  |  | kind: boss asset for a character slot |
| item:revolver_item | Revolver | itm_ray_gun (Ray Gun) | library |  | 0 | itm_soup_ladle 5.8 | poor match (library has itm_soup_ladle at 5.8) |

### Other entity slots

| slot | for | asset | source | hue | text |
|---|---|---|---|---|---|
| player | Cal Rourke | chr_fb_frontier_drifter (Frontier Drifter) | library |  | 12.6 |
| enemy:patrolman | Patrolman | enm_m_patrol_officer (Patrol Officer) | library |  | 16 |
| enemy:crane_torpedo | Crane Torpedo | enm_m_gang_shooter (Gang Shooter) | library |  | 4.2 |
| enemy:riot_cop | Riot Cop | enm_m_riot_officer (Riot Officer) | library |  | 16.4 |
| enemy:squad_marksman | Squad Marksman | enm_m_marksman (Police Marksman) | library |  | 11.8 |
| enemy:bottle_boy | Bottle Boy | enm_fb_street_thug (Street Thug) | library |  | 5.7 |
| enemy:cannery_guard | Cannery Guard | gen:enemy:cannery_guard (burly guard, brown work coat, sawn-off shotgun, bowler hat, ) | generated |  |  |
| npc:ma_dolan | Ma Dolan | npc_scribe_woman (Scribe Woman) | library |  | 7.3 |
| npc:nell_vance | Nell Vance | chr_fb_race_mechanic (Race Mechanic) | library |  | 2.5 |
| npc:iggy_sloane | Iggy Sloane | chr_m_clerk (Clerk) | library |  | 4.4 |
| npc:captain_shaw | Captain Shaw | chr_fb_police_sergeant (Police Sergeant) | library |  | 16.4 |
| npc:knox_varga | Knox Varga | chr_fb_rail_boss (Rail Boss) | library |  | 12.5 |
| npc:lefty_moss | Lefty Moss | chr_fb_dock_hand (Dock Hand) | library |  | 7.4 |
| npc:otis_pike | Otis Pike | chr_fb_wanderer (Wanderer) | library |  | 4.3 |
| item:dollars | Dollars | itm_banknote_stack (Banknote Stack) | library |  | 9.7 |
| item:liquor_crate | Liquor Crate | itm_crate_of_bottles (Crate Of Bottles) | library |  | 19.3 |
| item:crane_ledger | Crane Ledger | itm_account_ledger (Account Ledger) | library |  | 25.9 |
| item:cannery_key | Cannery Key | itm_iron_key (Iron Key) | library |  | 10.1 |
| item:bandages | Bandages | itm_bandage_roll (Bandage Roll) | library |  | 14.8 |
| item:leather_coat | Leather Coat | itm_warm_coat (Warm Coat) | library |  | 11.9 |
| item:brass_bottle_caps | Brass Bottle Caps | itm_bottle_cap (Bottle Cap) | library | 33 | 15.7 |
| item:drum_magazine | Drum Magazine | itm_machine_pistol_magazine (Machine Pistol Magazine) | library |  | 7.5 |
| item:submachine_gun_item | Submachine Gun | itm_ray_gun (Ray Gun) | library |  | 6.9 |
| item:hunting_rifle_item | Hunting Rifle | itm_sniper_rounds (Sniper Rounds) | library |  | 7.4 |
| item:rifle_rounds | Rifle Rounds | itm_sniper_rounds (Sniper Rounds) | library |  | 11.9 |
| item:revolver_rounds | Revolver Rounds | itm_pistol_ammo (Pistol Ammo) | library |  | 13.1 |
| item:molotov_item | Molotov | itm_firebomb (Firebomb) | library |  | 9.6 |
| item:torn_payoff_slip | Torn Payoff Slip | itm_folded_note (Folded Note) | library |  | 15.1 |
| item:iggys_receipt | Iggy's Receipt | itm_folded_note (Folded Note) | library |  | 15.1 |
| item:pikes_pocket_book | Pike's Pocket Book | itm_journal (Journal) | library |  | 7.8 |
| weapon:brass_knuckles | Brass Knuckles | wpn_wrapped_fist (Wrapped Fist) | library |  | 8.4 |
| weapon:revolver | Revolver | wpn_revolver (Revolver) | library |  | 12.1 |
| weapon:submachine_gun | Submachine Gun | wpn_revolver (Revolver) | library |  | 2.9 |
| weapon:hunting_rifle | Hunting Rifle | wpn_sniper_rifle (Sniper Rifle) | library |  | 6.7 |
| weapon:molotov | Molotov | wpn_seed_bomb (Seed Bomb) | library |  | 3 |
| vehicle:rusty_coupe | Rusty Coupe | veh_fb_vintage_sedan (Vintage Sedan) | library |  | 2.3 |
| vehicle:delivery_sedan | Delivery Sedan | veh_fb_vintage_sedan (Vintage Sedan) | library |  | 10.4 |
| vehicle:liquor_truck | Liquor Truck | veh_fb_vintage_delivery_truck (Vintage Delivery Truck) | library |  | 6.2 |
| vehicle:roadster | Roadster | veh_roadster (Roadster) | library |  | 8 |
| vehicle:police_cruiser | Police Cruiser | veh_fb_vintage_police_sedan (Vintage Police Sedan) | library |  | 10.3 |
| vehicle:courier_motorcycle | Courier Motorcycle | veh_fb_vintage_motorcycle (Vintage Motorcycle) | library |  | 5.8 |
| vehicle:harbour_launch | Harbour Launch | veh_fb_cabin_launch (Cabin Launch) | library |  | 13.9 |
| vehicle:_wreck_car | _wreck_car | veh_wreck_car_dirs (Burnt Car Hulk) | library |  |  |
| vehicle:_wreck_heavy | _wreck_heavy | veh_wreck_truck_dirs (Burnt Truck Hulk) | library |  |  |
| vehicle:_wreck_bike | _wreck_bike | veh_wreck_bike_dirs (Burnt Bike Hulk) | library |  |  |
| ped:dock_worker | dock_worker | chr_fb_flat_cap_docker (Dockside Worker) | library |  | 16.7 |
| ped:office_clerk | office_clerk | chr_fb_fedora_clerk (Clerk in a Fedora) | library |  | 12.9 |
| ped:tavern_woman | tavern_woman | chr_fb_cloche_shopper (Woman in a Cloche Hat) | library |  | 9.9 |

### World slots (151 unflagged)

| slot | asset | alts |
|---|---|---|
| portrait:player | chr_fb_frontier_drifter (Frontier Drifter) | 0 |
| proj:crane_torpedo | prj_bullet_tracer (Bullet Tracer) | 3 |
| proj:squad_marksman | prj_bullet_tracer (Bullet Tracer) | 3 |
| proj:bottle_boy | prj_fire_flask_shot (Fire Flask Shot) | 3 |
| proj:silas_crane | prj_bullet_tracer (Bullet Tracer) | 3 |
| portrait:ma_dolan | npc_scribe_woman (Scribe Woman) | 0 |
| portrait:nell_vance | chr_fb_race_mechanic (Race Mechanic) | 0 |
| portrait:iggy_sloane | chr_m_clerk (Clerk) | 0 |
| portrait:captain_shaw | chr_fb_police_sergeant (Police Sergeant) | 0 |
| portrait:knox_varga | chr_fb_rail_boss (Rail Boss) | 0 |
| portrait:lefty_moss | chr_fb_dock_hand (Dock Hand) | 0 |
| portrait:otis_pike | chr_fb_wanderer (Wanderer) | 0 |
| proj:revolver | prj_bullet_tracer (Bullet Tracer) | 3 |
| proj:submachine_gun | prj_bullet_tracer (Bullet Tracer) | 3 |
| proj:hunting_rifle | prj_bullet_tracer (Bullet Tracer) | 3 |
| proj:molotov | prj_fire_flask_shot (Fire Flask Shot) | 3 |
| object:safehouse_tallow | prop_poi_brick_row_house (Brick Row House) | 1 |
| objtype:safehouse:city | prop_safehouse_door (Safehouse Door) | 1 |
| object:garage_tallow | prop_garage_bay (Garage Bay) | 2 |
| objtype:garage:city | prop_garage_bay (Garage Bay) | 2 |
| object:sign_tallow | prop_city_street_sign (Street Sign) | 2 |
| objtype:sign:city | obj_sign_tech (Metal Sign) | 2 |
| object:cap_stash_wharf | obj_chest_tech (Metal Chest) | 2 |
| objtype:chest:harbor | obj_chest_crypt (Bone Chest) | 2 |
| object:sign_wharf | prop_harbor_dock_sign (Dock Sign) | 1 |
| objtype:sign:harbor | prop_harbor_dock_sign (Dock Sign) | 1 |
| object:pylon_wharf | prop_poi_warehouse_loft (Warehouse Loft) | 1 |
| objtype:safehouse:harbor | prop_safehouse_door (Safehouse Door) | 1 |
| object:still_target_a | obj_breakable_tech (Metal Breakable) | 0 |
| objtype:breakable:factory | obj_breakable_tech (Metal Breakable) | 0 |
| object:still_target_b | obj_breakable_tech (Metal Breakable) | 0 |
| object:still_target_c | obj_breakable_tech (Metal Breakable) | 0 |
| object:door_cannery | obj_door_tech (Metal Door) | 0 |
| objtype:door:factory | obj_door_tech (Metal Door) | 0 |
| object:portal_cannery | obj_portal_tech (Metal Portal) | 0 |
| objtype:portal:factory | obj_portal_tech (Metal Portal) | 0 |
| object:checkpoint_cannery | obj_checkpoint_tech (Metal Checkpoint) | 0 |
| objtype:checkpoint:factory | obj_checkpoint_tech (Metal Checkpoint) | 0 |
| object:still_target_d | obj_breakable_tech (Metal Breakable) | 0 |
| poi:safehouse:city | prop_poi_brick_row_house (Brick Row House) | 0 |
| landmark:lamp_tavern | prop_poi_brick_row_house (Brick Row House) | 11 |
| poi:armory:city | prop_poi_gun_shop (Gun Shop) | 0 |
| landmark:iggys_pawn_shop | prop_poi_gun_shop (Gun Shop) | 9 |
| poi:garage:city | prop_poi_body_shop (Body Shop) | 0 |
| landmark:back_alley_garage | prop_poi_body_shop (Body Shop) | 10 |
| poi:job:city | prop_poi_courier_depot (Courier Depot) | 1 |
| landmark:night_fares | prop_poi_courier_depot (Courier Depot) | 9 |
| terrain:city:road | tex_city_road (City Road) | 0 |
| terrain:city:marking | tex_city_marking (City Lane Marking) | 0 |
| terrain:city:sidewalk | tex_city_sidewalk (City Sidewalk) | 0 |
| terrain:city:facade | tex_fb_facade_old_town_brick (Old Town Brick Facade) | 5 |
| terrain:city:roof | tex_city_roof (City Roof) | 0 |
| poi:dock:harbor | prop_poi_dockmaster_hut (Dockmaster Hut) | 1 |
| landmark:pier_six | prop_poi_dockmaster_hut (Dockmaster Hut) | 9 |
| poi:property:harbor | prop_poi_warehouse_lot (Warehouse Lot) | 0 |
| landmark:harlan_warehouse | prop_poi_warehouse_lot (Warehouse Lot) | 9 |
| poi:tower:harbor | prop_poi_radio_tower (Radio Tower) | 0 |
| landmark:foghorn_tower | prop_poi_radio_tower (Radio Tower) | 11 |
| poi:job:harbor | prop_poi_dockmaster_hut (Dockmaster Hut) | 0 |
| landmark:crate_run | prop_poi_dockmaster_hut (Dockmaster Hut) | 9 |
| terrain:harbor:road | tex_harbor_road (Harbor Road) | 1 |
| terrain:harbor:marking | tex_harbor_marking (Harbor Lane Marking) | 0 |
| terrain:harbor:sidewalk | tex_harbor_sidewalk (Harbor Sidewalk) | 0 |
| terrain:harbor:facade | tex_fb_facade_harbor_brick_warehouse (Harbor Brick Warehouse Facade) | 3 |
| terrain:harbor:roof | tex_harbor_roof (Harbor Roof) | 0 |
| poi:station:downtown | prop_poi_precinct_house (Precinct House) | 0 |
| landmark:bank_hill_station | prop_poi_precinct_house (Precinct House) | 8 |
| poi:landmark:downtown | prop_poi_bronze_statue (Bronze Statue) | 11 |
| landmark:union_bank | prop_poi_bronze_statue (Bronze Statue) | 8 |
| poi:clinic:downtown | prop_poi_hospital_wing (Hospital Wing) | 0 |
| landmark:grand_hotel | prop_poi_hospital_wing (Hospital Wing) | 8 |
| poi:job:downtown | prop_poi_courier_depot (Courier Depot) | 1 |
| landmark:crane_bounty | prop_poi_courier_depot (Courier Depot) | 9 |
| poi:property:downtown | prop_poi_apartment_block (Apartment Block) | 0 |
| landmark:grand_hotel_suite | prop_poi_apartment_block (Apartment Block) | 9 |
| terrain:downtown:road | tex_downtown_road (Downtown Road) | 0 |
| terrain:downtown:marking | tex_downtown_marking (Downtown Lane Marking) | 0 |
| terrain:downtown:sidewalk | tex_downtown_sidewalk (Downtown Sidewalk) | 0 |
| terrain:downtown:facade | tex_fb_facade_downtown_office (Downtown Office Facade) | 8 |
| terrain:downtown:roof | tex_downtown_roof (Downtown Roof) | 0 |
| poi:ruin:factory | prop_poi_derelict_factory (Derelict Factory) | 0 |
| landmark:crane_stills | prop_poi_derelict_factory (Derelict Factory) | 7 |
| poi:race_start:factory | prop_poi_start_gantry (Start Gantry) | 0 |
| landmark:rail_yard | prop_poi_start_gantry (Start Gantry) | 7 |
| poi:landmark:factory | prop_giant_clock_face (Giant Clock Face) | 11 |
| landmark:cannery_gate | prop_giant_clock_face (Giant Clock Face) | 5 |
| terrain:factory:road | tex_fb_factory_road (Factory Road) | 0 |
| terrain:factory:marking | tex_fb_factory_marking (Factory Lane Marking) | 0 |
| terrain:factory:sidewalk | tex_fb_factory_sidewalk (Factory Sidewalk) | 0 |
| terrain:factory:facade | tex_fb_facade_factory_brick (Factory Brick Facade) | 2 |
| terrain:factory:roof | tex_fb_factory_roof (Factory Roof) | 0 |
| backdrop:city:far | bg_city_far (City Far Layer) | 0 |
| backdrop:city:mid | bg_city_mid (City Mid Layer) | 0 |
| backdrop:city:near | bg_city_near (City Near Layer) | 0 |
| backdrop:downtown:far | bg_downtown_far (Downtown Far Layer) | 0 |
| backdrop:downtown:mid | bg_downtown_mid (Downtown Mid Layer) | 0 |
| backdrop:downtown:near | bg_downtown_near (Downtown Near Layer) | 0 |
| backdrop:factory:far | bg_factory_far (Factory Far Layer) | 0 |
| backdrop:factory:mid | bg_factory_mid (Factory Mid Layer) | 0 |
| backdrop:factory:near | bg_factory_near (Factory Near Layer) | 0 |
| backdrop:harbor:far | bg_harbor_far (Harbor Far Layer) | 0 |
| backdrop:harbor:mid | bg_harbor_mid (Harbor Mid Layer) | 0 |
| backdrop:harbor:near | bg_harbor_near (Harbor Near Layer) | 0 |
| landmark:cranes_office | prop_factory_pendant_lamp (Pendant Lamp) | 11 |
| landmark:gutting_floor | prop_factory_steam_vent (Steam Vent) | 0 |
| objtype:chest:city | obj_chest_tech (Metal Chest) | 0 |
| objtype:door:city | obj_door_tech (Metal Door) | 1 |
| prop:city:container | prop_handcart_of_crates (Handcart Of Crates) | 5 |
| prop:city:furniture | prop_iron_bench (Iron Bench) | 4 |
| prop:city:furniture:home | prop_sofa (Sofa) | 3 |
| prop:city:light | prop_gas_street_lamp (Gas Street Lamp) | 4 |
| prop:city:sign | prop_hanging_shop_sign (Hanging Shop Sign) | 2 |
| prop:city:structure | prop_newspaper_stand (Newspaper Stand) | 11 |
| prop:city:wall | prop_city_poster_wall (Poster Wall) | 3 |
| prop:downtown:container | prop_handcart_of_crates (Handcart Of Crates) | 5 |
| prop:downtown:furniture | prop_iron_bench (Iron Bench) | 4 |
| prop:downtown:furniture:clinic | prop_hospital_bed (Hospital Bed) | 0 |
| prop:downtown:furniture:station | prop_lockers (Lockers) | 1 |
| prop:downtown:light | prop_gas_street_lamp (Gas Street Lamp) | 4 |
| prop:downtown:sign | prop_hanging_shop_sign (Hanging Shop Sign) | 2 |
| prop:downtown:structure | prop_newspaper_stand (Newspaper Stand) | 11 |
| prop:downtown:wall | prop_tool_wall (Tool Wall) | 3 |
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
| prop:harbor:container | prop_handcart_of_crates (Handcart Of Crates) | 5 |
| prop:harbor:furniture | prop_iron_bench (Iron Bench) | 4 |
| prop:harbor:light | prop_gas_street_lamp (Gas Street Lamp) | 4 |
| prop:harbor:sign | prop_hanging_shop_sign (Hanging Shop Sign) | 2 |
| prop:meadow:tall | prop_meadow_blossom_tree (Blossom Tree) | 2 |
| terrain:city:floor | tex_city_floor (City Floor) | 0 |
| terrain:city:path | tex_city_path (City Path) | 0 |
| terrain:city:wall | tex_city_wall (City Wall) | 6 |
| terrain:downtown:floor | tex_downtown_floor (Downtown Floor) | 0 |
| terrain:downtown:path | tex_downtown_path (Downtown Path) | 0 |
| terrain:downtown:wall | tex_downtown_wall (Downtown Wall) | 9 |
| terrain:factory:floor | tex_factory_floor (Factory Floor) | 0 |
| terrain:factory:path | tex_factory_path (Factory Path) | 0 |
| terrain:factory:wall | tex_factory_wall (Factory Wall) | 3 |
| terrain:harbor:floor | tex_harbor_floor (Harbor Floor) | 0 |
| terrain:harbor:path | tex_harbor_path (Harbor Path) | 0 |
| terrain:harbor:platform | plat_harbor (Harbor Platform) | 0 |
| terrain:harbor:wall | tex_harbor_wall (Harbor Wall) | 4 |
| terrain:meadow:floor | tex_meadow_floor (Meadow Floor) | 0 |

Bundle slots the need list does not name (5): titlecard, fx:explosion, fx:debris_metal, fx:scorch, vehicle:_wreck_boat

## Player-facing text

Every string the model wrote, roughly in the order a player meets them (the pipeline's text dump). The engine's own instructions are in the stage tables above.

```
Tagline: Run liquor past the police, shoot out with the Crane Gang, and take your docks back.
Synopsis: You are Cal Rourke, a bootlegger back from five years in prison. Steal trucks, haul Liquor Crates to Pier Six, and win gunfights against the Crane Gang across the harbour. Use the Foghorn's fog to lose the police, then storm Crane Cannery and defeat Silas Crane.
Goal: Defeat Silas Crane in Crane Cannery and take back your harbour.

## Intro
- The Crane Gang took your docks while you were inside. Defeat Silas Crane in Crane Cannery to take them back.
- Start in Tallow Row. Talk to Ma Dolan at the Lamp Tavern. She has your first job.
- Crane framed you and sent you up the river. Now the harbour is his.

## Quests
* Borrowed Truck (main): Steal the Liquor Truck beside the Lamp Tavern and bring it to the Back Alley Garage with one star on you. Ma Dolan pays you and hands over a Revolver.
    1. Steal the Liquor Truck at the Lamp Tavern    [steal liquor_truck -> back_alley_garage]
    2. Escape the Harbour Police    [escape ]
    3. Talk to Ma Dolan at the Lamp Tavern    [talk ma_dolan]
* Rye to Pier Six (main): Haul 3 Liquor Crates to Pier Six in Gull Wharf and lose the police in the Foghorn's fog. You earn cash and credit at Iggy's Pawn Shop.
    1. Collect 3 Liquor Crates at the Lamp Tavern    [collect liquor_crate x3]
    2. Defeat the Crane Torpedoes at Pier Six    [defeat crane_torpedo x2]
    3. Escape the Harbour Police    [escape ]
* The Foghorn Tower (main): Go to Nell Vance at the Foghorn Tower in Gull Wharf and beat the Crane Bruisers. The view opens the harbour map and wins you the dockers' goodwill.
    1. Reach the Foghorn Tower in Gull Wharf    [reach foghorn_tower]
    2. Talk to Nell Vance at the Foghorn Tower    [talk nell_vance]
    3. Defeat the Crane Bruisers at the Foghorn Tower    [defeat crane_bruiser x2]
* Bottle Cap Hunt: Find 3 hidden stashes around town, then bring the Brass Bottle Caps to Iggy Sloane at Iggy's Pawn Shop. Iggy pays cash for them.
    1. Find 3 hidden stashes around town    [discover secret x3]
    2. Bring 3 Brass Bottle Caps to Iggy Sloane at Iggy's Pawn Shop    [deliver brass_bottle_caps -> iggy_sloane x3]
* Pier Six Shootout (main): Gun down Knox Varga's Crane Torpedoes and Crane Bruisers on Pier Six in Gull Wharf. Nell Vance gives you the Submachine Gun and the dockers' goodwill.
    1. Defeat 4 Crane Torpedoes on Pier Six    [defeat crane_torpedo x4]
    2. Defeat 2 Crane Bruisers on the Gull Wharf    [defeat crane_bruiser x2]
* The Captain's Price (main): Reach the Grand Hotel in Bank Hill, then talk to Lefty Moss at the Grand Hotel.
    1. Reach the Grand Hotel in Bank Hill    [reach grand_hotel]
    2. Talk to Lefty Moss at the Grand Hotel    [talk lefty_moss]
* Runner on Bank Hill (main): Chase the Crane runner from the Union Bank to Bank Hill Station, beat the Riot Cops and take the Crane Ledger. You get cash and a Leather Coat.
    1. Reach the Union Bank in Bank Hill    [reach union_bank]
    2. Chase the Crane Runner to Bank Hill Station    [chase courier_motorcycle -> bank_hill_station]
    3. Defeat 3 Riot Cops at Bank Hill Station    [defeat riot_cop x3]
    4. Escape the Harbour Police    [escape ]
* Harlan Warehouse (main): Reach the Harlan Warehouse on the Gull Wharf, buy the Tavern Cellar at Lamp Tavern in Tallow Row, then talk to Nell Vance at the Pier Six. This opens Cannery Flats and Nell joins you.
    1. Reach the Harlan Warehouse in Gull Wharf    [reach harlan_warehouse]
    2. Buy the Harlan Warehouse in Gull Wharf    [buy tavern_cellar]
    3. Talk to Nell Vance at Pier Six    [talk nell_vance]
* Bounty Board: Hunt Crane Torpedoes on Gull Wharf for Nell's dockers. You get paid in Dollars.
    1. Defeat 4 Crane Torpedoes on Gull Wharf    [defeat crane_torpedo x4]
    2. Talk to Nell Vance at Gull Wharf    [talk nell_vance]
* Tail the Bookkeeper (main): Follow Otis Pike through Cannery Flats to the Rail Yard without being seen, then free Ma Dolan. She gives you Molotovs.
    1. Reach Cannery Flats and find Otis Pike    [reach cannery_flats]
    2. Follow Otis Pike to the Rail Yard without being seen    [tail otis_pike -> rail_yard]
    3. Defeat 3 Crane Torpedos at Rail Yard in the Cannery Flats    [defeat crane_torpedo x3]
    4. Talk to Ma Dolan in the Rail Yard    [talk ma_dolan]
    5. Talk to Nell Vance at Pier Six    [talk nell_vance]
* Burn the Stills (main): Reach the Crane Stills in the Cannery Flats, defeat 3 Bottle Boys in the Cannery Flats, then destroy 4 Crane Stills at the Crane Stills in the Cannery Flats. The key opens Crane Cannery.
    1. Reach the Crane Stills in Cannery Flats    [reach crane_stills]
    2. Defeat the Bottle Boys at the Crane Stills    [defeat bottle_boy x3]
    3. Burn the 4 Crane Stills before time runs out    [destroy still_target x4]
* Crane Payroll: Rob the Crane cash truck crossing Cannery Flats and bring it to the Rail Yard. You keep the cash.
    1. Steal the Crane Cash Truck in Cannery Flats    [steal liquor_truck -> rail_yard]
    2. Escape the Crane Gang    [escape crane_gang]
* King of the Cannery (main): Clear the enemies in Crane Cannery, then defeat Silas Crane in Crane Cannery.
    1. Clear the Cannery Guards on the Gutting Floor    [clear crane_cannery]
    2. Defeat Silas Crane in Crane's Office    [defeat silas_crane]

## Regions
* Banner: Tallow Row: Ma Dolan waits at the Lamp Tavern with your first job.
    sign: Lamp Tavern: Ma Dolan has work. Iggy's Pawn Shop sells guns and coats. Gull Wharf is east.
* Banner: Gull Wharf: Knox Varga's Crane Torpedoes and Bruisers hold the piers.
    sign: Pier Six: deliver Liquor Crates here. Crane Gang men watch the piers. Fog hides you from the police.
* Banner: Bank Hill: Riot Cops and Squad Marksmen watch the streets.
* Banner: Cannery Flats: Bottle Boys throw fire bottles near the Crane Stills.
* Banner: Crane Cannery: Silas Crane waits in his office above the Gutting Floor.

## Conversations
### Ma Dolan (main quest giver, Tallow Row)
  entry [quest burn_the_stills done & flag chose_forgive_ma not & flag chose_send_ma_away not] -> forgive_intro
  entry [quest burn_the_stills active] -> stills_active
  entry [quest tail_the_bookkeeper active] -> tail_next
  entry [quest rye_to_pier_six active] -> pier_active
  entry [quest borrowed_truck active] -> truck_active
  entry [quest rye_to_pier_six done] -> after_pier
  entry [default] -> first
  first: Ma Dolan: Steal the Liquor Truck and drive it to Back Alley Garage in Tallow Row. I'll pay you in Dollars. You're broke, kid, and I'm tired of watching.
  truck_active: Ma Dolan: The Liquor Truck is still out there. Steal it and drive it to Back Alley Garage in Tallow Row.
  after_truck: Ma Dolan: Find 3 Liquor Crates, then run them to Pier Six on Gull Wharf. You get Dollars for it. Watch for the cops, Cal.
  pier_active: Ma Dolan: You still need to find 3 Liquor Crates. Take them to Pier Six and lose the cops after.
  after_pier: Ma Dolan: Good run. Talk to Nell Vance at Pier Six on the Gull Wharf. She needs a gun hand. Don't keep her waiting.
  tail_next: Ma Dolan: Talk to Nell Vance at the Pier Six. She has the next move. Silas has people watching, so keep your head down.
  stills_active: Ma Dolan: Reach the Crane Stills in the Cannery Flats and burn them all. That breaks Silas's money. Go, and come back alive.
  forgive_intro: Ma Dolan: Reach the Crane Stills in the Cannery Flats and burn them. First I have to say it: I sold you to Silas, five years ago. I needed the money.
  forgive_choice: Ma Dolan: I won't ask you to like it. What do you want from me?
      > "Forgive her (she waits at Harlan Warehouse with Bandages)" {set_flag chose_forgive_ma}
      > "Tell her to leave town tonight (she is gone for good)" {set_flag chose_send_ma_away}
  forgive_yes: Ma Dolan: Then I'll be at the Harlan Warehouse with Bandages. Go burn those stills, Cal.
  forgive_no: Ma Dolan: Fair. I'll pack tonight. Go burn those stills, Cal.
### Nell Vance (second giver and ally, Gull Wharf)
  entry [quest runner_on_bank_hill done & flag chose_ledger_to_nell not & flag chose_ledger_to_shaw not & has_item crane_ledger ge 1] -> ledger_choice
  entry [quest harlan_warehouse done] -> tail_offer
  entry [quest runner_on_bank_hill done] -> warehouse_offer
  entry [quest pier_six_shootout done] -> bounty_offer
  entry [quest the_foghorn_tower done] -> shootout_offer
  entry [quest the_foghorn_tower active] -> tower_next
  entry [default] -> first
  first: Nell Vance: Reach the Foghorn Tower on the Gull Wharf. Meet me there. I'll tell you how to hurt Crane, and I'll back you. Don't be late, Rourke.
  tower_next: Nell Vance: Defeat 2 Crane Bruisers in Crane Cannery. They charge in a straight line, so step aside and shoot them in the back.
  shootout_offer: Nell Vance: Reach the Pier Six on the Gull Wharf. Knox Varga's crew holds it. Clear it and my dockers will work for you. Damn Crane.
  bounty_offer: Nell Vance: Defeat 4 Crane Torpedos for the Bounty Board. You get Dollars for each job. Torpedos fire after a tell, so duck then.
  warehouse_offer: Nell Vance: Reach the Harlan Warehouse on the Gull Wharf. Buy it back and I join your fights. It also opens Cannery Flats.
  tail_offer: Nell Vance: Defeat 2 Crane Bruisers on the Gull Wharf. They guard Crane's cargo, and they hit hard up close. Shoot from range. I'll cover you.
  ledger_choice: Nell Vance: Crane's Bruisers are down, Rourke. Good. Next, we hit Crane's men on the Gull Wharf together. My dockers are with you.
      > "Give it to Nell (her dockers join the finale, she runs the wharf)" {set_flag chose_ledger_to_nell, take_item crane_ledger}
      > "Keep it for Captain Shaw (he clears your wanted level)" {set_flag chose_ledger_to_shaw}
  gave_nell: Nell Vance: Good. My dockers will be there when you hit the cannery. Next: Harlan Warehouse.
  gave_shaw: Nell Vance: Shaw. Fine. Don't expect me to like it, Rourke.
### Iggy Sloane (shopkeeper, Tallow Row) sells: Revolver 60, Submachine Gun 150, Drum Magazine 20, Hunting Rifle 400, Leather Coat 60, Bandages 20, Revolver Rounds 20, Rifle Rounds 20
  entry [quest a1_bottle_cap_hunt active] -> caps_active
  entry [default] -> first
  first: Iggy Sloane: Mr. Rourke, find 3 hidden stashes in a building or on a roof for the Bottle Cap Hunt. I pay Dollars for the full set of Brass Bottle Caps.
  shop: Iggy Sloane: I sell Revolver, Submachine Gun, Hunting Rifle and Drum Magazine. Rounds feed the guns. Leather Coat soaks bullets, Bandages heal you. Pay in Dollars.
  caps_active: Iggy Sloane: Keep looking for the hidden stashes, Mr. Rourke. Buy a Leather Coat or Bandages first, it's rough out there.
### Silas Crane (rival and final boss, Crane Cannery)
  entry [quest burn_the_stills done] -> after
  entry [default] -> first
  first: Silas Crane: Silas Crane waits here in Crane Cannery. Be ready, Calvin. Crane Bruisers charge in straight lines, so step aside and hit them from behind.
  after: Silas Crane: My Crane Bruisers still charge in straight lines, my old friend. Silas Crane waits here in Crane Cannery. Come and finish it.
### Captain Shaw (corrupt police captain, Bank Hill)
  entry [quest the_captains_price done] -> shaw_done
  entry [quest the_captains_price active] -> shaw_active
  entry [default] -> shaw_first
  shaw_first: Captain Shaw: Reach the Grand Hotel in Bank Hill. Lefty Moss waits there with a tip on a Crane runner. Do it and I'll look kindly on your file, Rourke.
  shaw_first2: Captain Shaw: Go to the Grand Hotel in Bank Hill and talk to Lefty Moss. He has something for you. Keep my name out of it.
  shaw_active: Captain Shaw: Reach the Grand Hotel in Bank Hill and talk to Lefty Moss. Don't make me wait, convict.
  shaw_done: Captain Shaw: Lefty's tip is good. Now talk to Nell Vance at Pier Six. Keep your head down, and stay out of my station.
### Knox Varga (boss's lieutenant, Gull Wharf)
  entry [quest pier_six_shootout done] -> knox_done
  entry [default] -> knox_first
  knox_first: Knox Varga: Head on to Bank Hill next. Nothing for you on my pier, jailbird. Silas hears every word, and I'll be the one who keeps Pier Six.
  knox_done: Knox Varga: Head on to Bank Hill next. You won this pier, so go before I settle it. I'll bury you myself.
### Lefty Moss (informant, Bank Hill) sells: Bandages 20, Drum Magazine 60
  entry [quest runner_on_bank_hill done] -> lefty_done
  entry [quest runner_on_bank_hill active] -> lefty_active
  entry [default] -> lefty_first
  lefty_first: Lefty Moss: Reach the Union Bank in Bank Hill. A Crane runner rides out of there on a motorcycle with the Crane Ledger. Catch him and it's yours. Cash first, friend.
  lefty_shop: Lefty Moss: I also sell Bandages, which heal you fast in a pinch, and Drum Magazines, which reload the Submachine Gun. And if you see Shaw, you never met me.
  lefty_active: Lefty Moss: Reach the Union Bank in Bank Hill, then chase the runner on the motorcycle. Bandages and Drum Magazines are still for sale.
  lefty_done: Lefty Moss: You got the runner, so now buy a ticket for me someday. Bandages and Drum Magazines are still for sale. Keep my name out of it.
### Otis Pike (Crane bookkeeper, Cannery Flats)
  entry [quest tail_the_bookkeeper done] -> otis_done
  entry [default] -> otis_first
  otis_first: Otis Pike: Head on to Crane Cannery next. You need the Cannery Key to get through. I carry it, sir, but please don't take it by force.
  otis_warn: Otis Pike: Mind the Crane Bruiser inside. He charges in a straight line, so step aside and hit him from behind.
  otis_done: Otis Pike: Head on to Crane Cannery next, sir. You need the Cannery Key to get through. Watch for the Crane Bruiser and sidestep his charge.

## Items
- Dollars (currency): Spend at Iggy's Pawn Shop on guns, ammo and a Leather Coat. Earned from runs and jobs.
- Liquor Crate (quest): Cargo for smuggling runs. Deliver it to Pier Six on the Gull Wharf.
- Crane Ledger (quest): Proof of Crane payoffs. Give it to Captain Shaw to clear your wanted level, or to Nell Vance to win the dockers.
- Cannery Key (key): Opens the gate to Crane Cannery. Found in Cannery Flats.
- Bandages (consumable): Restores your health right away. Buy them at Iggy's Pawn Shop or from Lefty Moss.
- Leather Coat (armor): Soaks up bullet damage until it is worn through. Buy it at Iggy's Pawn Shop.
- Brass Bottle Caps (collectible): Find all 10 across the districts and bring the full set to Iggy Sloane for a payout.
- Drum Magazine (ammo): Reloads the Submachine Gun. Buy it at Iggy's Pawn Shop or from Lefty Moss.
- Revolver (weapon): Your main gun for close and medium fights. Buy one at Iggy's Pawn Shop.
- Submachine Gun (weapon): Fires fast bursts for close fights. Reload it with a Drum Magazine. Buy it at Iggy's Pawn Shop.
- Hunting Rifle (weapon): Long gun that fires one charged shot from range. Buy it and Rifle Rounds at Iggy's Pawn Shop.
- Rifle Rounds (ammo): Ammo for the Hunting Rifle. Buy it at Iggy's Pawn Shop.
- Revolver Rounds (ammo): Ammo for the Revolver. Buy it at Iggy's Pawn Shop.
- Molotov (weapon): Throw it to set an area on fire and flush enemies out of cover.
- Torn Payoff Slip (note): Paid to Capt. Shaw, Bank Hill Station, every Friday. Signed O. Pike. Crane's money buys the law.
- Iggy's Receipt (note): Knox Varga takes a cut from Iggy's Pawn Shop each week. Iggy is scared and will not say no.
- Pike's Pocket Book (note): Otis Pike keeps the Cannery Key on him at Cannery Flats. Ma Dolan's payoff is written on page nine.

## Upgrades
- Tough Hide: You have more health.
- Thick Skin: You take less damage from hits.

## Bosses
* Silas Crane, King of the Cannery
    intro: Cal, you did five years for me. Now you die for me. Boys, get him!
    phase 1 (aimed_burst, summon, sweep_melee): My boys shoot where you stand. Keep moving and the bullets miss you!
    phase 2 (fan, dash_combo, shield_phase): Hide behind my shield, will I? Kill my men and it drops!
    phase 3 (laser_sweep, aimed_burst, enrage): See the red beam? Run sideways out of it, Cal, or it burns you down!
    defeat: The Cannery is yours, Cal. The fog lifts and the docks are yours again.

## Toasts, banners and hints from rules and quests
- [rule timer] toast: The Foghorn blows. Fog hides you from the police.
- [rule timer] toast: The fog lifts. The police can see you again.
- [rule timer] toast: The fog hides you. Your wanted level drops by 1.
- [borrowed_truck rewards] call: Take the Revolver. Iggy sells ammo. Come back, I have more work.
- [rye_to_pier_six rewards] call: Heard you ran Pier Six. I'll give you credit, just keep the cops off my door.
- [the_foghorn_tower rewards] call: Crane's got Knox Varga holding Pier Six. Come see me when you're armed.
- [pier_six_shootout rewards] call: Good work. Go see Captain Shaw at Bank Hill Station. He knows who has the Ledger.
- [the_captains_price rewards] call: The runner works out of the Union Bank. Fast bike. Don't miss him, friend.
- [runner_on_bank_hill rewards] call: You got the Ledger. Come to Harlan Warehouse in Gull Wharf.
- [harlan_warehouse rewards] call: Cannery Flats is open now. Find Otis Pike, Silas's bookkeeper.
- [tail_the_bookkeeper rewards] call: I sold you out, Cal. I'll burn for it. The stills are next, and Otis carries the key.
- [burn_the_stills rewards] call: The stills are burning and you have the key. Rest, buy what you need, then end Silas Crane.
- [king_of_the_cannery rewards] win: You defeated Silas Crane in Crane's Office and took back the harbour. Tallow Row and the docks are yours again.

## Endings
Win: You defeated Silas Crane in Crane's Office and took back the harbour. Tallow Row and the docks are yours again.
Lose: Silas Crane's gunmen cut you down in Crane Cannery. Buy Bandages at Iggy's Pawn Shop, keep moving between cover, and try again.

## What the comprehension tester saw
Title screen: "Fog and Rye" - Run liquor past the police, shoot out with the Crane Gang, and take your docks back.

Goal shown on the title screen: Defeat Silas Crane in Crane Cannery and take back your harbour.

Opening lines:
- The Crane Gang took your docks while you were inside. Defeat Silas Crane in Crane Cannery to take them back.
- Start in Tallow Row. Talk to Ma Dolan at the Lamp Tavern. She has your first job.
- Crane framed you and sent you up the river. Now the harbour is his.

Quest log: (empty)

Map: a mission marker labelled "Ma Dolan: Borrowed Truck".

Your first conversation (with Ma Dolan):
Ma Dolan: Steal the Liquor Truck and drive it to Back Alley Garage in Tallow Row. I'll pay you in Dollars. You're broke, kid, and I'm tired of watching.

```

