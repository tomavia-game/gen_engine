# Inspect: Fog and Rye

|  |  |
|---|---|
| kind | open world (city) |
| view / render / camera | top / 3d / overhead |
| genre (sheet) | city_sandbox |
| open family / size | city / S |
| seed (play page) | 735423814 |
| difficulty / minutes | tough / 30 |
| mature / themes | true / violence, guns, crime, police, gore, language |
| game / job | 4i84b8mgvg9kd665 / v68c3j2nter745s9 |
| cost | $2.20 |
| shipped balance | {"victor_krall.hp":1.34,"victor_krall.damage":0.32} |
| tagline | Steal trucks, run liquor past the police and take your docks back from Victor Krall. |
| goal | Defeat Victor Krall in Krall Cannery and take back your docks. |

Prompt: A crime sandbox in a foggy 1930s harbour town. I am a bootlegger just out of prison: steal trucks, run crates of liquor past the police, shoot it out with the rival gang that took my docks, buy back my old warehouse, and finally kill the gang boss in his cannery. Gritty, violent, strong language.

What the build changed:

- "The Bookkeeper" was made simpler to be playable: Catch the Black Roadster before it reaches Doyle Warehouse in Pier Row; Defeat the Krall Gunmen guarding the wreck; Escape the Harbour Police.

## At a glance

- Verify now, static: ok; 0 errors, 8 warnings, 0 code fixes it would apply.
- Verify now, full: ok; 0 errors, 9 warnings; 10/10 playtests won; balance found {"victor_krall.hp":1.67,"victor_krall.damage":0.24} (shipped {"victor_krall.hp":1.34,"victor_krall.damage":0.32}).
- Plain-text issues: 1 (text.cut_off).
- World check: ok.
- Mission plan: a winning path; 10 missions on it.
- Assets: 207 slots, 2 generated, 1 missing, 9 flagged (poor match 4, figure: not the species or sex the look tags say 3, shared 3, missing 1).

## Verify, static only

10748 ms. 

| severity | code | fixed | path | message | hint |
|---|---|---|---|---|---|
| warn | dialogue.unreachable_node |  | dialogues[0].nodes[3] | Node truck_active of maggie_talk is never reached from a start or another node. | Link to "truck_active" from a node's next or a choice, add it as a start, or delete it. |
| warn | flag.unused |  | quests[1].rewards[0] | Flag "rosa_buyer" is set but nothing reads it, so it has no effect. | Use it in a dialogue start or choice condition, a gate or a rule, or remove the set_flag. |
| warn | flag.unused |  | quests[2].rewards[1] | Flag "act1_done" is set but nothing reads it, so it has no effect. | Use it in a dialogue start or choice condition, a gate or a rule, or remove the set_flag. |
| warn | flag.unused |  | quests[6].rewards[2] | Flag "warehouse_bought" is set but nothing reads it, so it has no effect. | Use it in a dialogue start or choice condition, a gate or a rule, or remove the set_flag. |
| warn | flag.unused |  | quests[10].rewards[1] | Flag "cannery_open" is set but nothing reads it, so it has no effect. | Use it in a dialogue start or choice condition, a gate or a rule, or remove the set_flag. |
| warn | item.unobtainable |  | items[13] | Nothing gives the player sneak_boots: no treasure beat, chest, drop, shop, start item or give_item names it. | Name it in a treasure or secret beat ref, a drop, a shop or a give_item action, or delete it. |
| warn | item.unobtainable |  | items[14] | Nothing gives the player warehouse_deed: no treasure beat, chest, drop, shop, start item or give_item names it. | Name it in a treasure or secret beat ref, a drop, a shop or a give_item action, or delete it. |
| warn | text.cut_off |  | dialogues[0].nodes[9].choices[0].text | The choice "Give it to Sal (his crew fights beside you in the Cannery, he takes half the" ends mid-phrase. | Finish the sentence, or end it before the last phrase. |
| info | verify.playtests_skipped |  |  | No playtest stage ran, so ok reflects static checks only. |  |

## Verify, full (re-run now)

44539 ms. Plays with the spec's own numbers and auto-balances again (VerifyOptions takes no balance). 

| seed | skill | outcome | seconds | deaths | quests done | stuck |
|---|---|---|---|---|---|---|
| 735423814 | mid | won | 15.9 | 0 | kralls_beer_truck |  |
| 735423814 | mid | won | 52.4 | 0 | hot_crates |  |
| 735423814 | mid | won | 20.4 | 0 | ikes_back_room |  |
| 735423814 | mid | won | 41 | 0 | guns_on_the_pier |  |
| 735423814 | mid | won | 60 | 0 | the_bookkeeper |  |
| 735423814 | mid | won | 29.1 | 0 | doyle_warehouse |  |
| 735423814 | mid | won | 139.2 | 0 | smoke_at_the_depot |  |
| 735423814 | mid | won | 11.6 | 0 | sals_price |  |
| 735423814 | mid | won | 71.8 | 0 | top_of_the_smokestack |  |
| 735423814 | mid | won | 204.2 | 0 | king_of_the_cannery |  |

| severity | code | fixed | path | message | hint |
|---|---|---|---|---|---|
| warn | dialogue.unreachable_node |  | dialogues[0].nodes[3] | Node truck_active of maggie_talk is never reached from a start or another node. | Link to "truck_active" from a node's next or a choice, add it as a start, or delete it. |
| warn | flag.unused |  | quests[1].rewards[0] | Flag "rosa_buyer" is set but nothing reads it, so it has no effect. | Use it in a dialogue start or choice condition, a gate or a rule, or remove the set_flag. |
| warn | flag.unused |  | quests[2].rewards[1] | Flag "act1_done" is set but nothing reads it, so it has no effect. | Use it in a dialogue start or choice condition, a gate or a rule, or remove the set_flag. |
| warn | flag.unused |  | quests[6].rewards[2] | Flag "warehouse_bought" is set but nothing reads it, so it has no effect. | Use it in a dialogue start or choice condition, a gate or a rule, or remove the set_flag. |
| warn | flag.unused |  | quests[10].rewards[1] | Flag "cannery_open" is set but nothing reads it, so it has no effect. | Use it in a dialogue start or choice condition, a gate or a rule, or remove the set_flag. |
| warn | item.unobtainable |  | items[13] | Nothing gives the player sneak_boots: no treasure beat, chest, drop, shop, start item or give_item names it. | Name it in a treasure or secret beat ref, a drop, a shop or a give_item action, or delete it. |
| warn | item.unobtainable |  | items[14] | Nothing gives the player warehouse_deed: no treasure beat, chest, drop, shop, start item or give_item names it. | Name it in a treasure or secret beat ref, a drop, a shop or a give_item action, or delete it. |
| warn | text.cut_off |  | dialogues[0].nodes[9].choices[0].text | The choice "Give it to Sal (his crew fights beside you in the Cannery, he takes half the" ends mid-phrase. | Finish the sentence, or end it before the last phrase. |
| warn | playtest.open_stage_unplayed |  | quests[2].stages[0] | Mission "Ike's Back Room" (ikes_back_room), stage 1 "Reach Ike's Pawn in Fishtown" (reach ikes_pawn) passed in the moment it began (seed 735423814): the player never plays it. | Drop the stage, or ask for something the player has not done yet: a talk that is not to the mission's own giver right after taking it, a place the mission has not just been at, a pursuit that is on when the stage begins. |
| info | balance.applied |  |  | Auto-balance multipliers (open-world bosses): victor_krall.hp x1.67, victor_krall.damage x0.24. |  |

## Plain-text issues

| code | path | message | hint |
|---|---|---|---|
| text.cut_off | dialogues[0].nodes[9].choices[0].text | The choice "Give it to Sal (his crew fights beside you in the Cannery, he takes half the" ends mid-phrase. | Finish the sentence, or end it before the last phrase. |

## World

buildWorld(spec, 735423814): 22 areas. Checker: ok.

|  |  |
|---|---|
| size | 192 x 192 |
| districts | 4 |
| pois | 18 |
| poiKinds | {"safehouse":1,"hangout":2,"armory":1,"job":3,"property":4,"dock":1,"tower":2,"station":1,"ruin":1,"landmark":1,"lair":1} |
| buildings | 149 |
| roads | 160 |
| interiors | 21 |
| climbs | 10 |
| secrets | 36 |

| area | region | view | size | rooms | spawns |
|---|---|---|---|---|---|
| open | fishtown | top | 192x192 | 0 | object 7, npc 3, vehicle 19, enemy 19 |
| int_doyle_flat | fishtown | top | 14x10 | 0 | npc 1, object 1 |
| int_blue_anchor_bar | fishtown | top | 18x13 | 0 | npc 1, object 1 |
| int_ikes_pawn | fishtown | top | 18x12 | 0 | npc 1, object 1 |
| int_doyle_warehouse | pier_row | top | 14x10 | 0 | npc 1, object 3 |
| int_velvet_room | bank_row | top | 18x13 | 0 | npc 1, object 1 |
| int_tar_yards_depot | tar_yards | top | 14x10 | 0 | object 3 |
| int_b32 | fishtown | top | 12x9 | 0 |  |
| int_b16 | fishtown | top | 12x9 | 0 |  |
| int_b99 | bank_row | top | 14x12 | 0 |  |
| int_b74 | bank_row | top | 12x10 | 0 |  |
| int_b93 | bank_row | top | 22x10 | 0 |  |
| int_b75 | bank_row | top | 14x12 | 0 |  |
| int_b107 | bank_row | top | 17x12 | 0 |  |
| int_b106 | bank_row | top | 21x10 | 0 |  |
| int_b15 | fishtown | top | 14x9 | 0 |  |
| int_b119 | bank_row | top | 12x14 | 0 |  |
| int_b25 | fishtown | top | 12x10 | 0 |  |
| int_b6 | fishtown | top | 14x9 | 0 |  |
| int_b103 | bank_row | top | 20x11 | 0 |  |
| int_b81 | bank_row | top | 17x11 | 0 |  |
| krall_cannery | krall_cannery | top | 73x43 | 7 | npc 1, enemy 8, object 7, boss 1 |

Open-world reach: 17037 tiles reachable with every gate closed, 22345 with gates opened.

## Districts

| region | layout / biome | difficulty | connections (gate) | enemies (weight) | boss | landmarks | district |
|---|---|---|---|---|---|---|---|
| Fishtown (fishtown) START | top_open / city | 2 | pier_row | patrolman 3, krall_gunman 1 night |  | blue_anchor_bar, ikes_pawn, doyle_flat, night_fares, doyle_flat_cellar | oldtown, density 3, traffic 2, peds 3 |
| Pier Row (pier_row) | top_open / harbor | 4 | fishtown, bank_row | krall_gunman 3, krall_bruiser 2, patrolman 1 day |  | doyle_warehouse, moreno_boathouse, pier_nine_crane, krall_bounty_board, boathouse_loft | harbor, density 3, traffic 2, peds 1, turf krall_outfit |
| Bank Row (bank_row) | top_open / downtown | 5 | pier_row, tar_yards [flag doyle_warehouse_bought] | patrolman 2, detective 2.5, riot_squad 1.5 night |  | velvet_room, harbour_police_station, clock_tower, rye_parcel_run, clocktower_rooms | downtown, density 5, traffic 4, peds 4 |
| Tar Yards (tar_yards) | top_open / factory | 6 | bank_row, krall_cannery [key cannery_key] | yard_watchman 3, krall_gunman 2 night, krall_bruiser 1.5 |  | tar_yards_depot, smokestack_ladder | industrial, density 3, traffic 2, peds 1, turf krall_outfit |
| Krall Cannery (krall_cannery) | top_dungeon / factory | 8 | tar_yards | krall_gunman 3, krall_bomber 2, krall_bruiser 2, riot_squad 0.5 | victor_krall | gutting_floor, krall_office |  |

## Missions and quests

Mission plan: won (paced, incomplete); order: kralls_beer_truck > hot_crates > ikes_back_room > guns_on_the_pier > the_bookkeeper > doyle_warehouse > smoke_at_the_depot > sals_price > top_of_the_smokestack > king_of_the_cannery.

### Krall's Beer Truck (kralls_beer_truck)

story mission, act 1, from Maggie Doyle, reward tier 1, rep krall_outfit -1. Steal Krall's Beer Truck near the Blue Anchor Bar and drive it back to Maggie Doyle. She pays you and gives you a Revolver.

| # | objective | stage text (model) | engine instruction | target | timer | fail |
|---|---|---|---|---|---|---|
| 1 | steal beer_truck -> doyle_flat | Steal the Beer Truck near the Blue Anchor Bar | Steal the Beer Truck at the Night Fares in Fishtown. | the Beer Truck (open 114,38) |  | vehicle_wrecked |
| 2 | drive  -> blue_anchor_bar | Bring the Beer Truck to Maggie at the Blue Anchor Bar | Drive to Blue Anchor Bar in Fishtown. Get in a vehicle first. | Blue Anchor Bar (open 117,33) |  | vehicle_wrecked |

### Hot Crates (hot_crates)

story mission, act 1, from Maggie Doyle, reward tier 2, requires quest kralls_beer_truck, rep harbour_police -1. Collect 4 Liquor Crates in Fishtown and drive them to Rosa Vance at the Velvet Room in Bank Row. Lose the police on the way. Rosa becomes a buyer and pays you.

| # | objective | stage text (model) | engine instruction | target | timer | fail |
|---|---|---|---|---|---|---|
| 1 | collect liquor_crate x4 | Collect 4 Liquor Crates at the Blue Anchor Bar | Collect 4 Liquor Crates (0 of 4). Collect 4 more Liquor Crates. 1 is in Fishtown. | the Liquor Crate (open 117,33) |  |  |
| 2 | deliver liquor_crate -> rosa_vance x4 | Bring the Liquor Crates to Rosa at the Velvet Room | Bring 4 Liquor Crates to Rosa Vance in the Velvet Room in Bank Row (0 of 4). | the Velvet Room (open 136,78) | 2 | time_out |
| 3 | escape | Escape the Harbour Police | Lose the Harbour Police: get out of sight and leave the search circle. |  |  |  |
| 4 | talk rosa_vance | Talk to Rosa Vance at the Velvet Room | Talk to Rosa Vance in the Velvet Room in Bank Row. | the Velvet Room (open 136,78) |  |  |

### Ike's Back Room (ikes_back_room)

story mission, act 1, from Ike Lunt, reward tier 1, requires quest hot_crates. Go to Ike's Pawn in Fishtown and buy the Drum Machine Gun with your crate money. Ike tells you about Lou Gatto's shotgun men.

| # | objective | stage text (model) | engine instruction | target | timer | fail |
|---|---|---|---|---|---|---|
| 1 | reach ikes_pawn | Reach Ike's Pawn in Fishtown | Reach Ike's Pawn in Fishtown. | Ike's Pawn (open 112,49) |  |  |
| 2 | talk ike_lunt | Talk to Ike Lunt at Ike's Pawn | Talk to Ike Lunt in Ike's Pawn in Fishtown. | Ike's Pawn (open 112,49) |  |  |
| 3 | defeat krall_gunman x3 | Defeat 3 Krall Gunmen near Ike's Pawn | Defeat 3 Krall Gunmen in Fishtown (0 of 3). | a Krall Gunman (open 110,48) |  |  |
| 4 | reach blue_anchor_bar | Reach the Blue Anchor Bar | Reach Blue Anchor Bar in Fishtown. | Blue Anchor Bar (open 117,32) |  |  |

### Flask Hunt (a1_flask_hunt)

side mission, act 1, from place ikes_pawn, reward tier 2, requires quest kralls_beer_truck. Find 3 hidden Silver Flasks around Fishtown. Pays cash.

| # | objective | stage text (model) | engine instruction | target | timer | fail |
|---|---|---|---|---|---|---|
| 1 | discover secret x3 | Find 3 hidden stashes in Fishtown | Search the hidden stash in Fishtown (0 of 3). Its entrance is in Fishtown. | the way to Fishtown (open 98,40) |  |  |
| 2 | talk ike_lunt | Talk to Ike Lunt at Ike's Pawn | Talk to Ike Lunt in Ike's Pawn in Fishtown. | Ike's Pawn (open 112,49) |  |  |

### Guns on the Pier (guns_on_the_pier)

story mission, act 2, from Sal Moreno, reward tier 3, requires quest ikes_back_room, rep moreno_crew +3, krall_outfit -2. Meet Sal Moreno at the Moreno Boathouse, then clear the Krall Gunmen and Bruisers around the Pier Nine Crane. Sal joins you as a companion and the Moreno Crew trusts you.

| # | objective | stage text (model) | engine instruction | target | timer | fail |
|---|---|---|---|---|---|---|
| 1 | talk sal_moreno | Talk to Sal Moreno at the Moreno Boathouse | Talk to Sal Moreno at the Moreno Boathouse in Pier Row. | Sal Moreno (open 20,49) |  |  |
| 2 | reach pier_nine_crane | Reach the Pier Nine Crane in Pier Row | Reach Pier Nine Crane in Pier Row. | Pier Nine Crane (open 13,87) |  |  |
| 3 | defeat krall_gunman x4 | Defeat 4 Krall Gunmen at the Pier Nine Crane | Defeat 4 Krall Gunmen in Pier Row (0 of 4). | a Krall Gunman (open 14,86) |  |  |
| 4 | defeat krall_bruiser x2 | Defeat 2 Krall Bruisers at the Pier Nine Crane | Defeat 2 Krall Bruisers in Pier Row (0 of 2). | a Krall Bruiser (open 13,87) |  |  |

### The Bookkeeper (the_bookkeeper)

story mission, act 2, from Wren Pike, reward tier 3, requires quest guns_on_the_pier, rep krall_outfit -2. Wren Pike says Krall's bookkeeper is running his books to Lou Gatto. Catch him on the way from Bank Row to Pier Row and take the Krall Ledger. You get proof against Krall.

| # | objective | stage text (model) | engine instruction | target | timer | fail |
|---|---|---|---|---|---|---|
| 1 | chase black_roadster -> doyle_warehouse | Catch the Black Roadster before it reaches Doyle Warehouse in Pier Row | Wreck the Black Roadster before it reaches Doyle Warehouse in Pier Row. | the Black Roadster (open 91,97) |  |  |
| 2 | defeat krall_gunman x3 | Defeat the Krall Gunmen guarding the wreck | Defeat 3 Krall Gunmen in Pier Row (0 of 3). | a Krall Gunman (open 55,65) |  |  |
| 3 | escape | Escape the Harbour Police | Lose the Harbour Police: get out of sight and leave the search circle. |  |  |  |

### Doyle Warehouse (doyle_warehouse)

story mission, act 2, from Maggie Doyle, reward tier 2, requires quest the_bookkeeper, rep moreno_crew +1. Buy back the Doyle Warehouse in Pier Row at the city auction. It becomes your safehouse and opens the Tar Yards.

| # | objective | stage text (model) | engine instruction | target | timer | fail |
|---|---|---|---|---|---|---|
| 1 | reach doyle_warehouse | Reach the Doyle Warehouse in Pier Row | Reach Doyle Warehouse in Pier Row. | Doyle Warehouse (open 55,65) |  |  |
| 2 | buy doyle_warehouse | Buy the Doyle Warehouse in Pier Row | Earn 400 more dollars with Night Fares at Night Fares in Fishtown. | Night Fares (open 117,40) |  |  |

### Pier Row Bounty (a2_pier_row_bounty)

side mission, act 2, from Sal Moreno, reward tier 2, requires quest guns_on_the_pier, rep moreno_crew +2. Sal pays you cash to put down 3 Krall Bruisers on Pier Row.

| # | objective | stage text (model) | engine instruction | target | timer | fail |
|---|---|---|---|---|---|---|
| 1 | defeat krall_bruiser x3 | Defeat 3 Krall Bruisers in Pier Row | Defeat 3 Krall Bruisers in Pier Row (0 of 3). | a Krall Bruiser (open 20,50) |  |  |
| 2 | talk sal_moreno | Talk to Sal Moreno at the Moreno Boathouse | Talk to Sal Moreno at the Moreno Boathouse in Pier Row. | Sal Moreno (open 20,49) |  |  |

### Smoke at the Depot (smoke_at_the_depot)

story mission, act 3, from Tommy Shea, reward tier 3, requires quest doyle_warehouse, rep krall_outfit -2. Sneak past the Yard Watchmen into the Tar Yards Depot, free Tommy Shea, then burn Krall's stash. You get the sneak skill and Tommy's thanks.

| # | objective | stage text (model) | engine instruction | target | timer | fail |
|---|---|---|---|---|---|---|
| 1 | reach tar_yards | Reach the Tar Yards Depot in the Tar Yards | Reach the Tar Yards. | the Tar Yards (open 76,108) |  |  |
| 2 | talk tommy_shea | Find Tommy Shea in the Depot without being seen | Talk to Tommy Shea in Doyle Flat in Fishtown. | Doyle Flat (open 92,32) |  | spotted harbour_police |
| 3 | destroy krall_stash x3 | Burn the Krall Stash at the Tar Yards Depot | Smash 3 Krall Stashes in Doyle Warehouse in Pier Row (0 of 3). | Doyle Warehouse (open 55,65) |  |  |
| 4 | escape krall_outfit | Escape the Krall Outfit gunmen | Get out of sight of the Krall Outfit. |  |  |  |

### Sal's Price (sals_price)

story mission, act 3, from Sal Moreno, reward tier 2, requires quest smoke_at_the_depot, rep moreno_crew +1. Drive to Moreno Boathouse in Pier Row, talk to Sal Moreno at the Moreno Boathouse, then talk to Sal Moreno at the Moreno Boathouse. Your choice decides who stands with you at the Cannery.

| # | objective | stage text (model) | engine instruction | target | timer | fail |
|---|---|---|---|---|---|---|
| 1 | drive  -> moreno_boathouse | Drive to the Moreno Boathouse in Pier Row | Drive to the Moreno Boathouse in Pier Row. Get in a vehicle first. | the Moreno Boathouse (open 20,50) |  |  |
| 2 | talk sal_moreno | Talk to Sal Moreno at the Moreno Boathouse | Talk to Sal Moreno at the Moreno Boathouse in Pier Row. | Sal Moreno (open 20,49) |  |  |
| 3 | talk sal_moreno | Talk to Sal Moreno at the Moreno Boathouse | Talk to Sal Moreno at the Moreno Boathouse in Pier Row. | Sal Moreno (open 20,49) |  |  |

### Top of the Smokestack (top_of_the_smokestack)

story mission, act 3, from Tommy Shea, reward tier 3, requires quest sals_price, rep krall_outfit -3. Climb the Smokestack Ladder in the Tar Yards and kill Lou Gatto to take the Cannery Key. The key opens the Krall Cannery.

| # | objective | stage text (model) | engine instruction | target | timer | fail |
|---|---|---|---|---|---|---|
| 1 | reach smokestack_ladder | Reach the Smokestack Ladder in the Tar Yards | Reach Smokestack Ladder in the Tar Yards. | Smokestack Ladder (open 23,188) |  |  |
| 2 | defeat krall_gunman x4 | Clear the Krall Gunmen around the Smokestack | Defeat 4 Krall Gunmen in Pier Row (0 of 4). | a Krall Gunman (open 35,42) |  |  |
| 3 | defeat krall_bruiser | Defeat the Krall Bruiser in Pier Row | Defeat a Krall Bruiser in Pier Row. | a Krall Bruiser (open 37,42) |  |  |
| 4 | collect cannery_key | Collect the Cannery Key from Lou Gatto | Pick up the Cannery Key in the Tar Yards. | the Cannery Key (open 23,188) |  |  |

### Bank Row Sprint (a3_bank_row_sprint)

activity mission, act 3, from place clock_tower, reward tier 2, repeatable, requires quest smoke_at_the_depot. Race the Black Roadster from the Clock Tower through Bank Row in 6 checkpoints before time runs out. Pays cash every win.

| # | objective | stage text (model) | engine instruction | target | timer | fail |
|---|---|---|---|---|---|---|
| 1 | race clock_tower -> velvet_room x6 | Race to the Velvet Room in Bank Row | Race to checkpoint 1 of 6. | checkpoint 1 (open 103,96) | 3 | time_out |

### King of the Cannery (king_of_the_cannery)

finale mission, act 3, from Maggie Doyle, reward tier 5, requires quest top_of_the_smokestack, rep krall_outfit -3. Open the Krall Cannery with the Cannery Key, fight to the Gutting Floor and kill Victor Krall. This ends the war for the docks.

| # | objective | stage text (model) | engine instruction | target | timer | fail |
|---|---|---|---|---|---|---|
| 1 | reach krall_cannery | Reach the Krall Cannery gate | Reach Krall Cannery. Its entrance is in the Tar Yards. | the way to Krall Cannery (open 71,179) |  |  |
| 2 | clear krall_cannery | Clear the Krall Gunmen in the Krall Cannery | Defeat every enemy in Krall Cannery. Its entrance is in the Tar Yards. | the way to Krall Cannery (open 71,179) |  |  |
| 3 | reach gutting_floor | Reach the Gutting Floor in the Krall Cannery | Reach the Gutting Floor in the west of Krall Cannery. Its entrance is in the Tar Yards. | the way to Krall Cannery (open 71,179) |  |  |
| 4 | defeat victor_krall | Defeat Victor Krall on the Gutting Floor | Defeat Victor Krall in Krall Cannery. Its entrance is in the Tar Yards. | the way to Krall Cannery (open 71,179) |  |  |

## Bosses

| boss | title | region | toughness | movement | phases: attacks |
|---|---|---|---|---|---|
| Victor Krall (victor_krall) | King of the Cannery | krall_cannery | 2 | stalk | 1 (to 66%): aimed_burst p2s2, summon p2s2, sweep_melee p3s1; 2 (to 33%): fan p2s2, dash_combo p3s2, shield_phase p2s2; 3 (to 0%): laser_sweep p3s2, aimed_burst p3s3, enrage p3s3 |

## Enemies

| enemy | archetype | toughness / speed / power | element | faction | regions |
|---|---|---|---|---|---|
| Patrolman (patrolman) | chaser | 2 / 3 / 2 | none | harbour_police | fishtown, pier_row, bank_row |
| Krall Gunman (krall_gunman) | shooter | 2 / 3 / 3 | none | krall_outfit | fishtown, pier_row, tar_yards, krall_cannery |
| Krall Bruiser (krall_bruiser) | charger | 4 / 3 / 4 | none | krall_outfit | pier_row, tar_yards, krall_cannery |
| Detective (detective) | shooter | 3 / 3 / 4 | none | harbour_police | bank_row |
| Riot Squad (riot_squad) | shielded | 4 / 2 / 3 | none | harbour_police | bank_row, krall_cannery |
| Yard Watchman (yard_watchman) | guard | 3 / 3 / 3 | none |  | tar_yards |
| Krall Bomber (krall_bomber) | lobber | 3 / 2 / 4 | fire | krall_outfit | krall_cannery |

## People

| npc | role | region | dialogue | shop | gives missions |
|---|---|---|---|---|---|
| Maggie Doyle (maggie_doyle) | main quest giver | Fishtown | maggie_talk |  | kralls_beer_truck, hot_crates, doyle_warehouse, king_of_the_cannery |
| Sal Moreno (sal_moreno) | ally gang giver and companion | Pier Row | sal_talk |  | guns_on_the_pier, a2_pier_row_bounty, sals_price |
| Ike Lunt (ike_lunt) | shopkeeper | Fishtown | ike_talk | revolver_ammo 20, bandages 20, fire_bottle_item 60, steel_vest 60, drum_machine_gun_item 150, drum_ammo 60 | ikes_back_room |
| Victor Krall (victor_krall) | rival and final boss | Krall Cannery | krall_talk |  |  |
| Tommy Shea (tommy_shea) | ally, can be lost or saved | Fishtown | tommy_talk |  | smoke_at_the_depot, top_of_the_smokestack |
| Wren Pike (wren_pike) | informant | Bank Row | wren_pike_talk |  | the_bookkeeper |
| Rosa Vance (rosa_vance) | buyer at the Velvet Room | Bank Row | rosa_vance_talk |  |  |
| Captain Boyle (captain_boyle) | crooked police captain | Bank Row | captain_boyle_talk |  |  |
| Lou Gatto (lou_gatto) | boss's lieutenant | Pier Row | lou_gatto_talk |  |  |

## Assets

207 slots, 2 generated, 1 missing, 9 flagged (poor match 4, figure: not the species or sex the look tags say 3, shared 3, missing 1). Library manifest: library/manifest.json of this checkout. "text" is the pipeline's relevance of the asset to the slot's look tags (below 2 counts as poor); "best" the library's best by text alone.

### Flagged slots

| slot | for | asset | source | hue | text | best | flags |
|---|---|---|---|---|---|---|---|
| enemy:patrolman | Patrolman | enm_kobold_miner (Kobold Miner) | library |  | 1.3 | enm_fb_beat_patrolman 10.7 | poor match (library has enm_fb_beat_patrolman at 10.7) |
| enemy:detective | Detective | enm_alien_grunt (Alien Grunt) | library |  | 0 | enm_fb_plainclothes_detective 18.6 | poor match (library has enm_fb_plainclothes_detective at 18.6) |
| boss:victor_krall | Victor Krall | bos_m_hollow_king (Hollow Bronze King) | library |  | 0.2 | bos_boiler_engine 5.9 | poor match (library has bos_boiler_engine at 5.9); figure: not the species or sex the look tags say |
| npc:sal_moreno | Sal Moreno | chr_m_office_worker (Office Worker) | library |  | 5.8 | chr_fb_fedora_clerk 10.6 | shared with ped:dock_worker, ped:city_clerk |
| npc:rosa_vance | Rosa Vance | chr_m_arms_dealer (Arms Dealer) | library |  | 3.5 | chr_fb_lounge_singer 9 | figure: not the species or sex the look tags say |
| npc:lou_gatto | Lou Gatto | chr_m_businesswoman (Businesswoman) | library |  | 1 | chr_fb_rail_boss 12.4 | poor match (library has chr_fb_rail_boss at 12.4); figure: not the species or sex the look tags say |
| proj:drum_machine_gun | proj:drum_machine_gun |  | none |  |  |  | missing |
| ped:dock_worker | dock_worker | chr_m_office_worker (Office Worker) | library |  | 6.2 | chr_fb_dock_hand 19.9 | shared with npc:sal_moreno, ped:city_clerk |
| ped:city_clerk | city_clerk | chr_m_office_worker (Office Worker) | library |  | 8.8 | chr_fb_fedora_clerk 13.4 | shared with npc:sal_moreno, ped:dock_worker |

### Other entity slots

| slot | for | asset | source | hue | text |
|---|---|---|---|---|---|
| player | Eddie Doyle | chr_m_driver (Getaway Driver) | library |  | 3.8 |
| enemy:krall_gunman | Krall Gunman | enm_m_officer_pistol (Officer With Pistol) | library |  | 9.6 |
| enemy:krall_bruiser | Krall Bruiser | gen:enemy:krall_bruiser (huge dockhand, bare arms, dirty vest, flat cap, iron pipe) | generated |  |  |
| enemy:riot_squad | Riot Squad | enm_shield_bot (Shield Bot) | library |  | 2 |
| enemy:yard_watchman | Yard Watchman | enm_tribal_mask (Mask Warrior) | library |  | 2 |
| enemy:krall_bomber | Krall Bomber | gen:enemy:krall_bomber (thug in stained apron, bottle of burning rag in hand, red ar) | generated |  |  |
| npc:maggie_doyle | Maggie Doyle | chr_m_clerk (Clerk) | library |  | 4.2 |
| npc:ike_lunt | Ike Lunt | chr_m_bartender (Bartender) | library |  | 5.1 |
| npc:victor_krall | Victor Krall | npc_mechanic (Mechanic) | library |  |  |
| npc:tommy_shea | Tommy Shea | chr_m_mechanic (Old Mechanic) | library |  | 6.7 |
| npc:wren_pike | Wren Pike | chr_m_neighbour (Elderly Neighbour) | library |  | 2.3 |
| npc:captain_boyle | Captain Boyle | chr_m_captain (Harbour Captain) | library |  | 10.7 |
| item:dollars | Dollars | itm_banknote_roll (Banknote Roll) | library |  | 17.3 |
| item:liquor_crate | Liquor Crate | itm_rye_loaf (Rye Loaf) | library |  | 6.4 |
| item:krall_ledger | Krall Ledger | itm_magic_tome (Magic Tome) | library |  | 3.4 |
| item:cannery_key | Cannery Key | itm_boss_key (Boss Key) | library |  | 10.6 |
| item:bandages | Bandages | itm_bandage_roll (Bandage Roll) | library |  | 14.8 |
| item:steel_vest | Steel Vest | itm_ballistic_vest (Ballistic Vest) | library |  | 9.4 |
| item:silver_flasks | Silver Flasks | itm_silver_star (Silver Star) | library |  | 5.7 |
| item:torn_ledger_page | Torn Ledger Page | itm_torn_page (Torn Page) | library |  | 12.7 |
| item:revolver_item | Revolver | itm_wooden_sword_2 (Wooden Sword) | library |  | 4.1 |
| item:fire_bottle_item | Fire Bottle | itm_firebomb (Firebomb) | library |  | 19.4 |
| item:drum_machine_gun_item | Drum Machine Gun | itm_machine_pistol_magazine (Machine Pistol Magazine) | library |  | 15.6 |
| item:revolver_ammo | Revolver Rounds | itm_pistol_ammo (Pistol Ammo) | library |  | 12.6 |
| item:drum_ammo | Drum Magazine | itm_sniper_rounds (Sniper Rounds) | library |  | 7.5 |
| item:sneak_boots | Soft-Sole Boots | itm_iron_boots (Iron Boots) | library |  | 5.8 |
| item:warehouse_deed | Doyle Warehouse Deed | itm_sealed_letter (Sealed Letter) | library |  | 8.9 |
| item:maggies_receipt | Maggie's Receipt | itm_folded_note (Folded Note) | library |  | 15.1 |
| item:boyles_envelope | Boyle's Envelope | itm_wax_letter (Wax Letter) | library |  | 13.5 |
| item:silver_flask | Silver Flask | itm_oil_flask (Oil Flask) | library |  | 6.5 |
| weapon:brass_knuckles | Brass Knuckles | wpn_dagger (Dagger) | library |  | 2.2 |
| weapon:revolver | Revolver | wpn_revolver (Revolver) | library |  | 11.5 |
| weapon:fire_bottle | Fire Bottle | wpn_fire_staff (Fire Staff) | library |  | 3.5 |
| weapon:drum_machine_gun | Drum Machine Gun | wpn_machine_pistol (Machine Pistol) | library |  | 5.7 |
| vehicle:rattler_coupe | Rattler Coupe | veh_hatchback (Compact Hatchback) | library | 84 | 2.6 |
| vehicle:beer_truck | Beer Truck | veh_box_truck (Box Truck) | library |  | 4.2 |
| vehicle:delivery_motorcycle | Delivery Motorcycle | veh_motorbike (Street Motorbike) | library |  | 3.8 |
| vehicle:black_roadster | Black Roadster | veh_roadster (Roadster) | library |  | 7.1 |
| vehicle:police_sedan | Police Sedan | veh_police_cruiser (Police Cruiser) | library |  | 7.9 |
| vehicle:harbour_launch | Harbour Launch | veh_pirate_sloop (Sloop) | library |  | 3.1 |
| vehicle:_wreck_car | _wreck_car | veh_wreck_car (Burnt Car) | library |  |  |
| vehicle:_wreck_heavy | _wreck_heavy | veh_wreck_truck (Burnt Truck) | library |  |  |
| vehicle:_wreck_bike | _wreck_bike | veh_wreck_bike (Burnt Bike) | library |  |  |
| ped:night_lady | night_lady | chr_m_food_vendor (Food Vendor) | library |  | 2 |

### World slots (154 unflagged)

| slot | asset | alts |
|---|---|---|
| portrait:player | chr_m_driver (Getaway Driver) | 0 |
| proj:krall_gunman | prj_black_bomb (Black Bomb) | 3 |
| proj:detective | prj_candy_shot (Candy Shot) | 3 |
| proj:krall_bomber | prj_fireball (Fireball) | 3 |
| proj:victor_krall | prj_laser_bolt (Laser Bolt) | 3 |
| portrait:maggie_doyle | chr_m_clerk (Clerk) | 0 |
| portrait:sal_moreno | chr_m_office_worker (Office Worker) | 0 |
| portrait:ike_lunt | chr_m_bartender (Bartender) | 0 |
| portrait:victor_krall | npc_mechanic (Mechanic) | 0 |
| portrait:tommy_shea | chr_m_mechanic (Old Mechanic) | 0 |
| portrait:wren_pike | chr_m_neighbour (Elderly Neighbour) | 0 |
| portrait:rosa_vance | chr_m_arms_dealer (Arms Dealer) | 0 |
| portrait:captain_boyle | chr_m_captain (Harbour Captain) | 0 |
| portrait:lou_gatto | chr_m_businesswoman (Businesswoman) | 0 |
| proj:revolver | prj_wooden_arrow (Wooden Arrow) | 3 |
| proj:fire_bottle | prj_rocket (Rocket) | 3 |
| object:safehouse_doyle_flat | prop_safehouse_door (Safehouse Door) | 0 |
| objtype:safehouse:city | prop_safehouse_door (Safehouse Door) | 0 |
| object:garage_fishtown | prop_garage_bay (Garage Bay) | 1 |
| objtype:garage:city | prop_garage_bay (Garage Bay) | 1 |
| object:sign_fishtown | prop_city_street_sign (Street Sign) | 2 |
| objtype:sign:city | obj_sign_tech (Metal Sign) | 2 |
| object:flask_chest_pier | obj_chest_crypt (Bone Chest) | 2 |
| objtype:chest:harbor | obj_chest_crypt (Bone Chest) | 2 |
| object:flask_pickup_clock | obj_pickup_crypt (Bone Pickup) | 2 |
| objtype:pickup:downtown | obj_pickup_crypt (Bone Pickup) | 2 |
| object:ledger_page_pickup | obj_pickup_crypt (Bone Pickup) | 2 |
| object:relay_box_a | obj_breakable_tech (Metal Breakable) | 0 |
| objtype:breakable:factory | obj_breakable_tech (Metal Breakable) | 0 |
| object:relay_box_b | obj_breakable_tech (Metal Breakable) | 0 |
| object:cannery_key_chest | obj_chest_tech (Metal Chest) | 0 |
| objtype:chest:factory | obj_chest_tech (Metal Chest) | 0 |
| object:cannery_door | obj_door_tech (Metal Door) | 0 |
| objtype:door:factory | obj_door_tech (Metal Door) | 0 |
| object:cannery_portal | obj_portal_tech (Metal Portal) | 0 |
| objtype:portal:factory | obj_portal_tech (Metal Portal) | 0 |
| object:cannery_checkpoint | obj_checkpoint_tech (Metal Checkpoint) | 0 |
| objtype:checkpoint:factory | obj_checkpoint_tech (Metal Checkpoint) | 0 |
| objtype:breakable:harbor | obj_breakable_crypt (Bone Breakable) | 2 |
| poi:hangout:city | prop_diner (Diner) | 0 |
| landmark:blue_anchor_bar | prop_city_shop_window (Shop Window) | 11 |
| poi:armory:city | prop_pawn_shop (Pawn Shop) | 0 |
| landmark:ikes_pawn | prop_city_shopfront (Shopfront) | 11 |
| poi:safehouse:city | prop_safehouse_walk_up (Safehouse Walk-Up) | 1 |
| landmark:doyle_flat | prop_city_fire_hydrant (Fire Hydrant) | 11 |
| poi:job:city | prop_city_clock_tower (Clock Tower) | 3 |
| landmark:night_fares | obj_sign_tech (Metal Sign) | 11 |
| poi:property:city | prop_city_clock_tower (Clock Tower) | 3 |
| landmark:doyle_flat_cellar | obj_sign_tech (Metal Sign) | 11 |
| terrain:city:road | tex_city_road (City Road) | 0 |
| terrain:city:marking | tex_city_marking (City Lane Marking) | 0 |
| terrain:city:sidewalk | tex_city_sidewalk (City Sidewalk) | 0 |
| terrain:city:facade | tex_city_facade (City Facade) | 2 |
| terrain:city:roof | tex_city_roof (City Roof) | 0 |
| poi:property:harbor | prop_harbor_stacked_containers (Stacked Containers) | 3 |
| landmark:doyle_warehouse | prop_harbor_warehouse (Warehouse) | 11 |
| poi:dock:harbor | prop_crane_pier (Crane Pier) | 0 |
| landmark:moreno_boathouse | prop_harbor_stacked_containers (Stacked Containers) | 11 |
| poi:tower:harbor | prop_lighthouse (Lighthouse) | 1 |
| landmark:pier_nine_crane | prop_harbor_stacked_containers (Stacked Containers) | 11 |
| poi:job:harbor | prop_harbor_harbor_office (Harbor Office) | 3 |
| landmark:krall_bounty_board | prop_harbor_dock_sign (Dock Sign) | 11 |
| landmark:boathouse_loft | prop_harbor_dock_sign (Dock Sign) | 11 |
| terrain:harbor:road | tex_harbor_road (Harbor Road) | 1 |
| terrain:harbor:marking | tex_harbor_marking (Harbor Lane Marking) | 0 |
| terrain:harbor:sidewalk | tex_harbor_sidewalk (Harbor Sidewalk) | 0 |
| terrain:harbor:facade | tex_harbor_facade (Harbor Facade) | 1 |
| terrain:harbor:roof | tex_harbor_roof (Harbor Roof) | 0 |
| poi:hangout:downtown | prop_diner (Diner) | 0 |
| landmark:velvet_room | prop_safehouse_door (Safehouse Door) | 11 |
| poi:station:downtown | prop_police_station (Police Station) | 0 |
| landmark:harbour_police_station | prop_safehouse_door (Safehouse Door) | 11 |
| poi:tower:downtown | prop_lighthouse (Lighthouse) | 1 |
| landmark:clock_tower | prop_downtown_brick_walk_up (Brick Walk-Up) | 11 |
| poi:job:downtown | prop_downtown_brick_walk_up (Brick Walk-Up) | 3 |
| landmark:rye_parcel_run | prop_downtown_street_sign (Street Sign) | 11 |
| poi:property:downtown | prop_downtown_brick_walk_up (Brick Walk-Up) | 3 |
| landmark:clocktower_rooms | prop_downtown_street_sign (Street Sign) | 11 |
| terrain:downtown:road | tex_downtown_road (Downtown Road) | 0 |
| terrain:downtown:marking | tex_downtown_marking (Downtown Lane Marking) | 0 |
| terrain:downtown:sidewalk | tex_downtown_sidewalk (Downtown Sidewalk) | 0 |
| terrain:downtown:facade | tex_downtown_facade (Downtown Facade) | 3 |
| terrain:downtown:roof | tex_downtown_roof (Downtown Roof) | 0 |
| poi:ruin:factory | prop_ruined_watchtower (Ruined Watchtower) | 0 |
| landmark:tar_yards_depot | prop_factory_blast_furnace (Blast Furnace) | 11 |
| poi:landmark:factory | prop_factory_water_tower (Water Tower) | 3 |
| landmark:smokestack_ladder | prop_factory_smokestack (Smokestack) | 11 |
| terrain:factory:road | tex_factory_path (Factory Path) | 0 |
| terrain:factory:marking | tex_city_marking (City Lane Marking) | 3 |
| terrain:factory:sidewalk | tex_factory_floor (Factory Floor) | 0 |
| terrain:factory:facade | tex_facade_warehouse_metal (Warehouse Metal Facade) | 0 |
| terrain:factory:roof | tex_city_roof (City Roof) | 3 |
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
| landmark:gutting_floor | prop_factory_conveyor_belt (Conveyor Belt) | 11 |
| landmark:krall_office | prop_factory_pendant_lamp (Pendant Lamp) | 11 |
| landmark:poi_1 | prop_black_spire_gate (Black Spire Gate) | 11 |
| objtype:chest:city | obj_chest_tech (Metal Chest) | 0 |
| objtype:door:city | obj_door_tech (Metal Door) | 1 |
| prop:city:container | prop_city_cardboard_boxes (Cardboard Boxes) | 2 |
| prop:city:furniture | prop_city_cafe_table (Cafe Table) | 3 |
| prop:city:furniture:hangout | prop_city_cafe_table (Cafe Table) | 1 |
| prop:city:furniture:home | prop_fridge (Fridge) | 3 |
| prop:city:light | prop_city_gas_lamp (Gas Lamp) | 2 |
| prop:city:sign | prop_city_street_sign (Street Sign) | 2 |
| prop:city:structure | prop_city_clock_tower (Clock Tower) | 3 |
| prop:city:wall | prop_city_poster_wall (Poster Wall) | 3 |
| prop:downtown:container | prop_downtown_cardboard_boxes (Cardboard Boxes) | 2 |
| prop:downtown:furniture | prop_downtown_cafe_table (Cafe Table) | 3 |
| prop:downtown:furniture:hangout | prop_downtown_cafe_table (Cafe Table) | 1 |
| prop:downtown:light | prop_downtown_lit_vending_machine (Lit Vending Machine) | 2 |
| prop:downtown:sign | prop_downtown_street_sign (Street Sign) | 1 |
| prop:downtown:structure | prop_downtown_brick_walk_up (Brick Walk-Up) | 3 |
| prop:downtown:wall | prop_tool_wall (Tool Wall) | 3 |
| prop:factory:container | prop_factory_coal_hopper (Coal Hopper) | 2 |
| prop:factory:furniture | prop_factory_control_desk (Control Desk) | 1 |
| prop:factory:hanging | prop_factory_crane_hook (Crane Hook) | 1 |
| prop:factory:light | prop_factory_furnace_window (Furnace Window) | 2 |
| prop:factory:rock | prop_factory_ingot_stack (Ingot Stack) | 2 |
| prop:factory:sign | prop_factory_danger_sign (Danger Sign) | 2 |
| prop:factory:small | prop_factory_nuts_and_bolts (Nuts And Bolts) | 2 |
| prop:factory:structure | prop_factory_blast_furnace (Blast Furnace) | 3 |
| prop:factory:tall | prop_factory_crane_tower (Crane Tower) | 2 |
| prop:factory:wall | prop_factory_gauge_panel (Gauge Panel) | 1 |
| prop:harbor:container | prop_harbor_barrels (Barrels) | 2 |
| prop:harbor:furniture | prop_harbor_dock_bench (Dock Bench) | 3 |
| prop:harbor:light | prop_harbor_harbor_lamp (Harbor Lamp) | 2 |
| prop:harbor:sign | prop_harbor_dock_sign (Dock Sign) | 1 |
| prop:meadow:tall | prop_meadow_blossom_tree (Blossom Tree) | 2 |
| terrain:city:floor | tex_city_floor (City Floor) | 0 |
| terrain:city:path | tex_city_path (City Path) | 0 |
| terrain:city:platform | plat_city (City Platform) | 0 |
| terrain:city:wall | tex_city_wall (City Wall) | 3 |
| terrain:downtown:floor | tex_downtown_floor (Downtown Floor) | 0 |
| terrain:downtown:path | tex_downtown_path (Downtown Path) | 0 |
| terrain:downtown:wall | tex_downtown_wall (Downtown Wall) | 4 |
| terrain:factory:floor | tex_factory_floor (Factory Floor) | 0 |
| terrain:factory:path | tex_factory_path (Factory Path) | 0 |
| terrain:factory:wall | tex_factory_wall (Factory Wall) | 1 |
| terrain:harbor:floor | tex_harbor_floor (Harbor Floor) | 0 |
| terrain:harbor:path | tex_harbor_path (Harbor Path) | 0 |
| terrain:harbor:platform | plat_harbor (Harbor Platform) | 0 |
| terrain:harbor:wall | tex_harbor_wall (Harbor Wall) | 2 |
| terrain:meadow:floor | tex_meadow_floor (Meadow Floor) | 0 |

Bundle slots the need list does not name (1): titlecard

## Player-facing text

Every string the model wrote, roughly in the order a player meets them (the pipeline's text dump). The engine's own instructions are in the stage tables above.

```
Tagline: Steal trucks, run liquor past the police and take your docks back from Victor Krall.
Synopsis: You are Eddie Doyle, out of prison after five years and back in Fishtown to reclaim the docks Victor Krall took from you. Steal trucks, run Liquor Crates through fog and police, and fight Krall Outfit gunmen in Pier Row and the Tar Yards. Then break into Krall Cannery and face Victor Krall on the Gutting Floor.
Goal: Defeat Victor Krall in Krall Cannery and take back your docks.

## Intro
- Victor Krall took your docks while you were inside. Defeat Victor Krall in Krall Cannery to get them back.
- Start in Fishtown. Talk to Maggie Doyle at the Blue Anchor Bar. She has your first job.
- Krall's men own the piers now, and the police take his envelopes.

## Quests
* Krall's Beer Truck (main): Steal Krall's Beer Truck near the Blue Anchor Bar and drive it back to Maggie Doyle. She pays you and gives you a Revolver.
    1. Steal the Beer Truck near the Blue Anchor Bar    [steal beer_truck -> doyle_flat]
    2. Bring the Beer Truck to Maggie at the Blue Anchor Bar    [drive  -> blue_anchor_bar]
* Hot Crates (main): Collect 4 Liquor Crates in Fishtown and drive them to Rosa Vance at the Velvet Room in Bank Row. Lose the police on the way. Rosa becomes a buyer and pays you.
    1. Collect 4 Liquor Crates at the Blue Anchor Bar    [collect liquor_crate x4]
    2. Bring the Liquor Crates to Rosa at the Velvet Room    [deliver liquor_crate -> rosa_vance x4]
    3. Escape the Harbour Police    [escape ]
    4. Talk to Rosa Vance at the Velvet Room    [talk rosa_vance]
* Ike's Back Room (main): Go to Ike's Pawn in Fishtown and buy the Drum Machine Gun with your crate money. Ike tells you about Lou Gatto's shotgun men.
    1. Reach Ike's Pawn in Fishtown    [reach ikes_pawn]
    2. Talk to Ike Lunt at Ike's Pawn    [talk ike_lunt]
    3. Defeat 3 Krall Gunmen near Ike's Pawn    [defeat krall_gunman x3]
    4. Reach the Blue Anchor Bar    [reach blue_anchor_bar]
* Flask Hunt: Find 3 hidden Silver Flasks around Fishtown. Pays cash.
    1. Find 3 hidden stashes in Fishtown    [discover secret x3]
    2. Talk to Ike Lunt at Ike's Pawn    [talk ike_lunt]
* Guns on the Pier (main): Meet Sal Moreno at the Moreno Boathouse, then clear the Krall Gunmen and Bruisers around the Pier Nine Crane. Sal joins you as a companion and the Moreno Crew trusts you.
    1. Talk to Sal Moreno at the Moreno Boathouse    [talk sal_moreno]
    2. Reach the Pier Nine Crane in Pier Row    [reach pier_nine_crane]
    3. Defeat 4 Krall Gunmen at the Pier Nine Crane    [defeat krall_gunman x4]
    4. Defeat 2 Krall Bruisers at the Pier Nine Crane    [defeat krall_bruiser x2]
* The Bookkeeper (main): Wren Pike says Krall's bookkeeper is running his books to Lou Gatto. Catch him on the way from Bank Row to Pier Row and take the Krall Ledger. You get proof against Krall.
    1. Catch the Black Roadster before it reaches Doyle Warehouse in Pier Row    [chase black_roadster -> doyle_warehouse]
    2. Defeat the Krall Gunmen guarding the wreck    [defeat krall_gunman x3]
    3. Escape the Harbour Police    [escape ]
* Doyle Warehouse (main): Buy back the Doyle Warehouse in Pier Row at the city auction. It becomes your safehouse and opens the Tar Yards.
    1. Reach the Doyle Warehouse in Pier Row    [reach doyle_warehouse]
    2. Buy the Doyle Warehouse in Pier Row    [buy doyle_warehouse]
* Pier Row Bounty: Sal pays you cash to put down 3 Krall Bruisers on Pier Row.
    1. Defeat 3 Krall Bruisers in Pier Row    [defeat krall_bruiser x3]
    2. Talk to Sal Moreno at the Moreno Boathouse    [talk sal_moreno]
* Smoke at the Depot (main): Sneak past the Yard Watchmen into the Tar Yards Depot, free Tommy Shea, then burn Krall's stash. You get the sneak skill and Tommy's thanks.
    1. Reach the Tar Yards Depot in the Tar Yards    [reach tar_yards]
    2. Find Tommy Shea in the Depot without being seen    [talk tommy_shea]
    3. Burn the Krall Stash at the Tar Yards Depot    [destroy krall_stash x3]
    4. Escape the Krall Outfit gunmen    [escape krall_outfit]
* Sal's Price (main): Drive to Moreno Boathouse in Pier Row, talk to Sal Moreno at the Moreno Boathouse, then talk to Sal Moreno at the Moreno Boathouse. Your choice decides who stands with you at the Cannery.
    1. Drive to the Moreno Boathouse in Pier Row    [drive  -> moreno_boathouse]
    2. Talk to Sal Moreno at the Moreno Boathouse    [talk sal_moreno]
    3. Talk to Sal Moreno at the Moreno Boathouse    [talk sal_moreno]
* Top of the Smokestack (main): Climb the Smokestack Ladder in the Tar Yards and kill Lou Gatto to take the Cannery Key. The key opens the Krall Cannery.
    1. Reach the Smokestack Ladder in the Tar Yards    [reach smokestack_ladder]
    2. Clear the Krall Gunmen around the Smokestack    [defeat krall_gunman x4]
    3. Defeat the Krall Bruiser in Pier Row    [defeat krall_bruiser]
    4. Collect the Cannery Key from Lou Gatto    [collect cannery_key]
* Bank Row Sprint: Race the Black Roadster from the Clock Tower through Bank Row in 6 checkpoints before time runs out. Pays cash every win.
    1. Race to the Velvet Room in Bank Row    [race clock_tower -> velvet_room x6]
* King of the Cannery (main): Open the Krall Cannery with the Cannery Key, fight to the Gutting Floor and kill Victor Krall. This ends the war for the docks.
    1. Reach the Krall Cannery gate    [reach krall_cannery]
    2. Clear the Krall Gunmen in the Krall Cannery    [clear krall_cannery]
    3. Reach the Gutting Floor in the Krall Cannery    [reach gutting_floor]
    4. Defeat Victor Krall on the Gutting Floor    [defeat victor_krall]

## Regions
* Banner: Fishtown: Maggie Doyle waits at the Blue Anchor Bar with a job.
    sign: East: Pier Row. Bank Row is north. The Tar Yards stay shut until you buy back the Doyle Warehouse.
* Banner: Pier Row: Krall Gunmen and Bruisers hold the docks Lou Gatto took from you.
* Banner: Bank Row: Run Liquor Crates to Rosa Vance past Captain Boyle's police.
* Banner: Tar Yards: Yard Watchmen guard the Tar Yards Depot. Sneak past them.
* Banner: Krall Cannery: Victor Krall waits on the Gutting Floor with his gunmen.

## Conversations
### Maggie Doyle (main quest giver, Fishtown)
  entry [quest king_of_the_cannery active] -> finale_active
  entry [quest top_of_the_smokestack done] -> finale_offer
  entry [quest doyle_warehouse active] -> wh_active
  entry [quest the_bookkeeper done] -> wh_offer
  entry [quest hot_crates active] -> crates_active
  entry [quest kralls_beer_truck done] -> crates_offer
  entry [default] -> first
  first: Maggie Doyle: Steal the Beer Truck and drive it to Doyle Flat in Fishtown. It's Krall's. Do it and I'll give you a Revolver. You'll need it.
  first2: Eddie Doyle: Krall's truck. Fine. Anything you want to tell me, Maggie?
  first3: Maggie Doyle: No. Go steal the truck, Eddie.
  truck_active: Maggie Doyle: Steal the Beer Truck and drive it to Doyle Flat in Fishtown. Then bring it to the Blue Anchor Bar. I get the Revolver ready.
  crates_offer: Maggie Doyle: Find 4 Liquor Crates near the Blue Anchor Bar. You get cash. Don't ask why I need it.
  crates_active: Maggie Doyle: Collect 4 Liquor Crates near the Blue Anchor Bar. Lose the Harbour Police after. Keep your head down.
  wh_offer: Maggie Doyle: Reach the Doyle Warehouse in Pier Row, then buy it back from Lou Gatto. That opens the Tar Yards. It's yours, Eddie. Take it.
  wh_active: Maggie Doyle: Reach the Doyle Warehouse in Pier Row and buy it back. Bring enough Dollars. Lou won't haggle.
  finale_offer: Maggie Doyle: Reach Krall Cannery. Fight through the floors and kill Victor Krall on the Gutting Floor. He took everything from us. End him.
  ledger_q: Maggie Doyle: Reach the Doyle Warehouse in Pier Row and buy it with your Dollars. Then we go after Victor Krall. I'm tired of waiting.
      > "Give it to Sal (his crew fights beside you in the Cannery, he takes half the" {set_flag chose_give_ledger}
      > "Keep it (Maggie buys you a Steel Vest, the docks stay yours)" {set_flag chose_keep_ledger, give_item steel_vest}
  gave: Maggie Doyle: Sal's crew rides with you. Watch him, Eddie. He smiles too much.
  kept: Maggie Doyle: Here, a Steel Vest. It soaks bullets. Now go kill him.
  finale_active: Maggie Doyle: Reach Krall Cannery through the Tar Yards gate, then kill Krall on the Gutting Floor. Come back alive.
### Sal Moreno (ally gang giver and companion, Pier Row)
  entry [quest sals_price active] -> price_active
  entry [quest smoke_at_the_depot done] -> price_offer
  entry [quest guns_on_the_pier done] -> bounty_offer
  entry [quest guns_on_the_pier active] -> guns_active
  entry [default] -> first
  first: Sal Moreno: Talk to Sal Moreno at the Moreno Boathouse. That's me, friend. Help me clear Pier Row of Krall's men and the Moreno crew backs you.
  guns_active: Sal Moreno: Reach the Pier Nine Crane in Pier Row. Krall's gunmen wait there. Shoot them and the Bruisers. I'll watch, nicely.
  bounty_offer: Sal Moreno: Defeat 3 Krall Bruisers in Krall Cannery. I pay in Dollars. They wind up before they charge, so step aside.
  price_offer: Sal Moreno: Drive to Moreno Boathouse in Pier Row. We settle what I'm owed for helping you. Friends keep accounts, Doyle.
  price_active: Sal Moreno: Talk to Sal Moreno at the Moreno Boathouse. I'm waiting with my price.
### Ike Lunt (shopkeeper, Fishtown) sells: Revolver Rounds 20, Bandages 20, Fire Bottle 60, Steel Vest 60, Drum Machine Gun 150, Drum Magazine 60
  entry [quest ikes_back_room active] -> back_active
  entry [quest hot_crates done] -> back_offer
  entry [default] -> shop
  back_offer: Ike Lunt: Reach Ike's Pawn in Fishtown, the back room. I'll talk guns there and pay you for the help.
  back_active: Ike Lunt: Talk to me at Ike's Pawn, then defeat 3 Krall Gunmen. They carry shotguns. Shoot first, from range.
  shop: Ike Lunt: Price first. Revolver Rounds reload your Revolver. Bandages heal you. Fire Bottle burns groups. Steel Vest soaks bullets.
  shop2: Ike Lunt: The Drum Machine Gun is a new weapon that fires fast. Drum Magazines feed it. Pay cash, Mr. Doyle.
### Victor Krall (rival and final boss, Krall Cannery)
  entry [quest king_of_the_cannery active] -> after
  entry [default] -> first
  first: Victor Krall: Victor Krall waits here in Krall Cannery. Be ready, convict. My Bruisers wind up before they charge. Step aside, if you can.
  after: Victor Krall: Come up to the Gutting Floor, convict. Bring the whole harbour if you like.
### Tommy Shea (ally, can be lost or saved, Fishtown)
  entry [quest smoke_at_the_depot active] -> smoke_active
  entry [quest top_of_the_smokestack active] -> stack_active
  entry [quest sals_price done] -> stack_offer
  entry [default] -> first
  first: Tommy Shea: Reach the Tar Yards, boss. Krall took me there. Get me out and I'll drive for you again. I'm sorry I ran.
  smoke_active: Tommy Shea: Destroy 3 Krall Stashes at Doyle Warehouse in Pier Row. Stay unseen in the Depot. I'll wait for you.
  stack_offer: Tommy Shea: Reach the Smokestack Ladder in the Tar Yards. The Cannery Key is at the top. It opens Krall's gate. I'll keep the engine running.
  stack_active: Tommy Shea: Reach the Smokestack Ladder in the Tar Yards and take the Cannery Key. Guards are on the way up.
### Wren Pike (informant, Bank Row)
  entry [quest the_bookkeeper done] -> done
  entry [quest the_bookkeeper active] -> active
  entry [default] -> first
  first: Wren Pike: Catch the Black Roadster before it reaches Doyle Warehouse in Pier Row. Krall's bookkeeper rides in it. Do it and I pay you with a ledger tip.
  first2: Wren Pike: Boyle talks loud over my shoes, mister. I sell what I hear. Tips cost money, but this one is free.
  active: Wren Pike: The Black Roadster is still running to Doyle Warehouse in Pier Row. Catch it before it gets there, mister.
  done: Wren Pike: You got the bookkeeper. Good. Maggie wants a word about Doyle Warehouse. My whispers are still for sale.
### Rosa Vance (buyer at the Velvet Room, Bank Row)
  entry [quest hot_crates done] -> done
  entry [default] -> first
  first: Rosa Vance: Bring me clean crates with no police behind you. I pay on time, Mr. Doyle. Krall charges too much.
  done: Rosa Vance: Head on to the Tar Yards next. Krall keeps his stash there. Lose any police first, Mr. Doyle.
  repeat: Rosa Vance: The Tar Yards is past Bank Row. Buy back the Doyle Warehouse in Pier Row and the way opens.
### Captain Boyle (crooked police captain, Bank Row)
  entry [quest doyle_warehouse done] -> later
  entry [default] -> first
  first: Captain Boyle: Head on to the Tar Yards next, if you're dumb enough. I'd rather you went back in a cell, jailbird.
  first2: Captain Boyle: Krall's envelopes pay for this station. Touch his business and my men will put you down.
  later: Captain Boyle: The Tar Yards are open to you now. Go on, Doyle. There's a price on your head.
### Lou Gatto (boss's lieutenant, Pier Row)
  entry [quest guns_on_the_pier done] -> later
  entry [default] -> first
  first: Lou Gatto: Head on to Bank Row next, Doyle. Maybe the cops get you before I do. The girl's debt is still mine.
  later: Lou Gatto: Bank Row is the way on, Doyle. My men will be behind you. You killed good boys on this pier.

## Items
- Dollars (currency): Spend at Ike's Pawn on guns, armor and bandages. You also need them to buy the Doyle Warehouse.
- Liquor Crate (quest): Cargo for the run. Bring 4 Liquor Crates to Rosa Vance at the Velvet Room in Bank Row.
- Krall Ledger (quest): Proof of Krall's deals. Give it to Sal Moreno for his crew's help in Krall Cannery, or keep it.
- Cannery Key (key): Opens the gate of Krall Cannery. Found in the Tar Yards.
- Bandages (consumable): Restores your health when you pick it up. Buy more at Ike's Pawn.
- Steel Vest (armor): Soaks bullets until it wears out. Buy it at Ike's Pawn.
- Silver Flasks (collectible): Find all 10 hidden flasks for a big cash reward.
- Torn Ledger Page (note): Krall's cash and booze go to the Tar Yards Depot every Friday. Lou Gatto signs for it.
- Revolver (weapon): Your ranged gun. Shoot Krall Gunmen and police from a distance. Maggie gives it to you.
- Fire Bottle (weapon): Thrown bomb. Burn enemies behind cover or break a Riot Squad shield line.
- Drum Machine Gun (weapon): Fast automatic gun. Buy it at Ike's Pawn for close fights.
- Revolver Rounds (ammo): Rounds for the Revolver. Buy them at Ike's Pawn.
- Drum Magazine (ammo): Magazine for the Drum Machine Gun. Buy it at Ike's Pawn.
- Soft-Sole Boots (ability): Lets you sneak past guards quietly. You need them in the Tar Yards.
- Doyle Warehouse Deed (quest): Proof you own the Doyle Warehouse in Pier Row. Owning it opens the Tar Yards.
- Maggie's Receipt (note): Paid Lou Gatto another week. Eddie must not know how deep I owe. Maggie.
- Boyle's Envelope (note): Captain Boyle, same as always. Krall wants Doyle back inside by spring. V.K.
- Silver Flask (collectible): One Silver Flask. Find all 10 for the big cash reward.

## Upgrades
- Tough Hide: You can take more hits before you fall.
- Hard Knocks: Bullets and blows hurt you less.

## Bosses
* Victor Krall, King of the Cannery
    intro: You should have stayed in prison, Doyle. Now you die on my killing floor.
    phase 1 (aimed_burst, summon, sweep_melee): Watch my hook! It swings wide in a circle. Back away, then hit me after it misses.
    phase 2 (fan, dash_combo, shield_phase): Boys, cover me! Shoot his gunmen down and I come out again.
    phase 3 (laser_sweep, aimed_burst, enrage): The machine gun sweeps in a line. Run sideways, not back, and use the crates for cover!
    defeat: The fog is gone and so is Krall. The Cannery is yours, Eddie. The docks are yours again.

## Toasts, banners and hints from rules and quests
- [rule timer] toast: The Fog Horn blows. Fog rolls in and the police lose one star.
- [rule timer] toast: The fog thins. The police can see you again.
- [rule flag_set chose_keep_ledger] toast: Maggie bought you a Steel Vest. It soaks bullets until it wears out.
- [rule boss_phase victor_krall] banner: Krall grabs his machine gun. Stay behind cover.
- [kralls_beer_truck rewards] call: Good work, Eddie. Come back when you're ready to run crates to Rosa.
- [hot_crates rewards] call: Heard you made a run. Come by Ike's Pawn with your cash.
- [ikes_back_room rewards] call: Lou Gatto will be paying Maggie a visit, Doyle. Hope she's got my money.
- [guns_on_the_pier rewards] call: You bled on my pier, Doyle. Enjoy it. Lou will bring me your hat.
- [the_bookkeeper rewards] call: Wren says you have Krall's book. Come to the Doyle Warehouse sale. It goes to auction soon.
- [doyle_warehouse rewards] call: Buy all the bricks you like, Doyle. There's a price on your head now.
- [smoke_at_the_depot rewards] call: You burned my stash, Doyle. I'll burn everything you love.
- [sals_price rewards] call: Whatever you chose, Eddie, finish it. Lou Gatto is at the Smokestack.
- [top_of_the_smokestack rewards] call: Lou was a fool. Come to the Cannery. I'm waiting.
- [king_of_the_cannery rewards] win: You defeated Victor Krall in Krall Cannery and took your docks back. Fishtown is yours again.

## Endings
Win: You defeated Victor Krall in Krall Cannery and took your docks back. Fishtown is yours again.
Lose: Victor Krall's gunmen dropped you in Krall Cannery. Keep Bandages ready and step aside when a Krall Bruiser winds up.

## What the comprehension tester saw
Title screen: "Fog and Rye" - Steal trucks, run liquor past the police and take your docks back from Victor Krall.

Goal shown on the title screen: Defeat Victor Krall in Krall Cannery and take back your docks.

Opening lines:
- Victor Krall took your docks while you were inside. Defeat Victor Krall in Krall Cannery to get them back.
- Start in Fishtown. Talk to Maggie Doyle at the Blue Anchor Bar. She has your first job.
- Krall's men own the piers now, and the police take his envelopes.

Quest log: (empty)

Map: a mission marker labelled "Maggie Doyle: Krall's Beer Truck".

Your first conversation (with Maggie Doyle):
Maggie Doyle: Steal the Beer Truck and drive it to Doyle Flat in Fishtown. It's Krall's. Do it and I'll give you a Revolver. You'll need it.
You: Krall's truck. Fine. Anything you want to tell me, Maggie?
Maggie Doyle: No. Go steal the truck, Eddie.

```

