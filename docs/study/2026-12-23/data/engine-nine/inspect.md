# Inspect: Engine Nine

|  |  |
|---|---|
| kind | open world (city) |
| view / render / camera | top / 3d / chase |
| genre (sheet) | - |
| open family / size | city / M |
| seed (play page) | 9153 |
| difficulty / minutes | standard / 40 |
| mature / themes | false / - |
| game / job | - / - |
| cost | - |
| shipped balance | {"vex.hp":0.72,"vex.damage":0.1} |
| tagline | Drive Engine Nine across the city, spray down fire creatures and rescue people before the roofs fall. |
| goal | Defeat Vex in Harbor Refinery and stop the fires burning across the city. |

## At a glance

- Verify now, static: ok; 0 errors, 7 warnings, 0 code fixes it would apply.
- Verify now, full: ok; 0 errors, 9 warnings; 14/14 playtests won; balance found {"vex.damage":0.1} (shipped {"vex.hp":0.72,"vex.damage":0.1}).
- Plain-text issues: 0.
- World check: ok.
- Mission plan: a winning path; 10 missions on it.
- Assets: 207 slots, 0 generated, 0 missing, 9 flagged (poor match 4, shared 4, kind 3).

## Verify, static only

2776 ms. 

| severity | code | fixed | path | message | hint |
|---|---|---|---|---|---|
| warn | dialogue.unreachable_node |  | dialogues[0].nodes[1] | Node repeat_bakery of captain_rosa_talk is never reached from a start or another node. | Link to "repeat_bakery" from a node's next or a choice, add it as a start, or delete it. |
| warn | dialogue.unreachable_node |  | dialogues[0].nodes[2] | Node roof of captain_rosa_talk is never reached from a start or another node. | Link to "roof" from a node's next or a choice, add it as a start, or delete it. |
| warn | dialogue.unreachable_node |  | dialogues[0].nodes[3] | Node ladder of captain_rosa_talk is never reached from a start or another node. | Link to "ladder" from a node's next or a choice, add it as a start, or delete it. |
| warn | flag.unused |  | quests[0].rewards[0] | Flag "shop_open" is set but nothing reads it, so it has no effect. | Use it in a dialogue start or choice condition, a gate or a rule, or remove the set_flag. |
| warn | flag.unused |  | quests[3].rewards[0] | Flag "glass_mile_known" is set but nothing reads it, so it has no effect. | Use it in a dialogue start or choice condition, a gate or a rule, or remove the set_flag. |
| warn | flag.unused |  | quests[11].rewards[1] | Flag "refinery_open" is set but nothing reads it, so it has no effect. | Use it in a dialogue start or choice condition, a gate or a rule, or remove the set_flag. |
| warn | item.unobtainable |  | items[12] | Nothing gives the player max_hp_badge: no treasure beat, chest, drop, shop, start item or give_item names it. | Name it in a treasure or secret beat ref, a drop, a shop or a give_item action, or delete it. |
| info | verify.playtests_skipped |  |  | No playtest stage ran, so ok reflects static checks only. |  |

## Verify, full (re-run now)

189751 ms. Plays with the spec's own numbers and auto-balances again (VerifyOptions takes no balance). 

| seed | skill | outcome | seconds | deaths | quests done | stuck |
|---|---|---|---|---|---|---|
| 9153 | mid | won | 35.3 | 0 | bakery_blaze |  |
| 9153 | mid | won | 73.8 | 0 | roof_at_maple_school |  |
| 9153 | mid | won | 39.8 | 0 | flares_at_the_diner |  |
| 9153 | mid | won | 61 | 0 | the_lookout |  |
| 9153 | mid | won | 92 | 1 | van_chase |  |
| 9153 | mid | won | 34.2 | 0 | tanks_for_city_hall |  |
| 9153 | mid | won | 115.7 | 0 | sky_tower_inferno |  |
| 9153 | mid | won | 252.4 | 0 | drums_on_the_piers |  |
| 9153 | mid | won | 51.8 | 0 | pier_six_hideout |  |
| 9153 | mid | won | 284.8 | 1 | refinery_blaze |  |
| 9153 | mid | won | 3.9 | 0 | a1_pips_bread_run |  |
| 9153 | mid | won | 17.7 | 0 | a1_brass_badge_hunt |  |
| 9153 | mid | won | 18.4 | 0 | a2_plaza_sprint |  |
| 9153 | mid | won | 28.3 | 0 | a3_pier_patrol |  |

| severity | code | fixed | path | message | hint |
|---|---|---|---|---|---|
| warn | dialogue.unreachable_node |  | dialogues[0].nodes[1] | Node repeat_bakery of captain_rosa_talk is never reached from a start or another node. | Link to "repeat_bakery" from a node's next or a choice, add it as a start, or delete it. |
| warn | dialogue.unreachable_node |  | dialogues[0].nodes[2] | Node roof of captain_rosa_talk is never reached from a start or another node. | Link to "roof" from a node's next or a choice, add it as a start, or delete it. |
| warn | dialogue.unreachable_node |  | dialogues[0].nodes[3] | Node ladder of captain_rosa_talk is never reached from a start or another node. | Link to "ladder" from a node's next or a choice, add it as a start, or delete it. |
| warn | flag.unused |  | quests[0].rewards[0] | Flag "shop_open" is set but nothing reads it, so it has no effect. | Use it in a dialogue start or choice condition, a gate or a rule, or remove the set_flag. |
| warn | flag.unused |  | quests[3].rewards[0] | Flag "glass_mile_known" is set but nothing reads it, so it has no effect. | Use it in a dialogue start or choice condition, a gate or a rule, or remove the set_flag. |
| warn | flag.unused |  | quests[11].rewards[1] | Flag "refinery_open" is set but nothing reads it, so it has no effect. | Use it in a dialogue start or choice condition, a gate or a rule, or remove the set_flag. |
| warn | item.unobtainable |  | items[12] | Nothing gives the player max_hp_badge: no treasure beat, chest, drop, shop, start item or give_item names it. | Name it in a treasure or secret beat ref, a drop, a shop or a give_item action, or delete it. |
| warn | playtest.open_stage_unplayed |  | quests[7].stages[0] | Mission "Tanks for City Hall" (tanks_for_city_hall), stage 1 "Collect 4 Water Tanks at Benny's Gear Shop" (collect water_tank) passed in the moment it began (seed 9153): the player never plays it. | Drop the stage, or ask for something the player has not done yet: a talk that is not to the mission's own giver right after taking it, a place the mission has not just been at, a pursuit that is on when the stage begins. |
| warn | playtest.open_stage_unplayed |  | quests[11].stages[2] | Mission "Pier Six Hideout" (pier_six_hideout), stage 3 "Collect the Burnt Note from Vex's desk at Pier Six" (collect burnt_note) passed in the moment it began (seed 9153): the player never plays it. | Drop the stage, or ask for something the player has not done yet: a talk that is not to the mission's own giver right after taking it, a place the mission has not just been at, a pursuit that is on when the stage begins. |
| info | human.balanced |  | bosses[0] | For our test player (average skill) (standard) Vex was hard (usual try 5); now health x1, damage x0.1: unproven, usual try 5. |  |
| info | human.unproven |  | bosses[0] | Vex was too hard in our last test, so we made it easier again; we ran out of time to test that version. (At health x1 and damage x0.11 it won 0% of 2 seeds within 4 tries; the search used all its 4 rounds; it ships at health x1 and damage x0.1, untested.) |  |

## Plain-text issues

_(none)_

## World

buildWorld(spec, 9153): 55 areas. Checker: ok.

|  |  |
|---|---|
| size | 256 x 256 |
| districts | 4 |
| pois | 15 |
| poiKinds | {"safehouse":1,"shop":1,"landmark":2,"hangout":2,"tower":2,"job":3,"clinic":1,"race_start":1,"dock":1,"lair":1} |
| buildings | 385 |
| roads | 250 |
| interiors | 54 |
| climbs | 0 |
| secrets | 75 |

| area | region | view | size | rooms | spawns |
|---|---|---|---|---|---|
| open | lantern_row | top | 256x256 | 0 | object 10, npc 5, vehicle 18, enemy 9 |
| int_bennys_gear_shop | lantern_row | top | 16x12 | 0 | npc 1 |
| int_maple_school | maple_heights | top | 14x10 | 0 | object 1 |
| int_corner_diner | maple_heights | top | 18x13 | 0 | npc 1 |
| int_sky_tower | glass_mile | top | 14x14 | 0 |  |
| int_dockmasters_office | gull_docks | top | 18x13 | 0 | npc 1 |
| int_b298 | glass_mile | top | 19x13 | 0 |  |
| int_b258 | glass_mile | top | 20x11 | 0 |  |
| int_b144 | lantern_row | top | 12x9 | 0 |  |
| int_b203 | maple_heights | top | 12x9 | 0 |  |
| int_b127 | lantern_row | top | 12x9 | 0 |  |
| int_b375 | gull_docks | top | 15x12 | 0 |  |
| int_b210 | maple_heights | top | 13x9 | 0 |  |
| int_b64 | lantern_row | top | 13x9 | 0 |  |
| int_b155 | lantern_row | top | 12x9 | 0 |  |
| int_b41 | lantern_row | top | 12x9 | 0 |  |
| int_b372 | gull_docks | top | 22x12 | 0 |  |
| int_b132 | lantern_row | top | 15x9 | 0 |  |
| int_b248 | maple_heights | top | 12x11 | 0 |  |
| int_b209 | maple_heights | top | 12x9 | 0 |  |
| int_b341 | glass_mile | top | 13x14 | 0 |  |
| int_b9 | lantern_row | top | 14x9 | 0 |  |
| int_b109 | lantern_row | top | 12x9 | 0 |  |
| int_b287 | glass_mile | top | 14x11 | 0 |  |
| int_b1 | lantern_row | top | 12x9 | 0 |  |
| int_b251 | glass_mile | top | 15x12 | 0 |  |
| int_b193 | maple_heights | top | 12x9 | 0 |  |
| int_b157 | lantern_row | top | 14x9 | 0 |  |
| int_b150 | lantern_row | top | 12x9 | 0 |  |
| int_b126 | lantern_row | top | 12x9 | 0 |  |
| int_b5 | lantern_row | top | 12x9 | 0 |  |
| int_b302 | glass_mile | top | 15x12 | 0 |  |
| int_b228 | maple_heights | top | 12x10 | 0 |  |
| int_b6 | lantern_row | top | 12x9 | 0 |  |
| int_b73 | lantern_row | top | 12x9 | 0 |  |
| int_b246 | maple_heights | top | 12x10 | 0 |  |
| int_b68 | lantern_row | top | 12x9 | 0 |  |
| int_b225 | maple_heights | top | 12x10 | 0 |  |
| int_b242 | maple_heights | top | 12x14 | 0 |  |
| int_b128 | lantern_row | top | 12x9 | 0 |  |
| int_b336 | glass_mile | top | 12x14 | 0 |  |
| int_b237 | maple_heights | top | 12x11 | 0 |  |
| int_b230 | maple_heights | top | 12x10 | 0 |  |
| int_b40 | lantern_row | top | 12x9 | 0 |  |
| int_b24 | lantern_row | top | 12x9 | 0 |  |
| int_b37 | lantern_row | top | 12x10 | 0 |  |
| int_b120 | lantern_row | top | 12x9 | 0 |  |
| int_b224 | maple_heights | top | 12x9 | 0 |  |
| int_b175 | lantern_row | top | 12x10 | 0 |  |
| int_b241 | maple_heights | top | 12x9 | 0 |  |
| int_b30 | lantern_row | top | 12x9 | 0 |  |
| int_b263 | glass_mile | top | 13x10 | 0 |  |
| int_b103 | lantern_row | top | 12x10 | 0 |  |
| int_b195 | maple_heights | top | 12x9 | 0 |  |
| harbor_refinery | harbor_refinery | top | 73x43 | 7 | npc 1, enemy 7, object 10, boss 1 |

Open-world reach: 32666 tiles reachable with every gate closed, 40654 with gates opened.

## Districts

| region | layout / biome | difficulty | connections (gate) | enemies (weight) | boss | landmarks | district |
|---|---|---|---|---|---|---|---|
| Lantern Row (lantern_row) START | top_open / city | 2 | maple_heights | ember_imp 4, blaze_nest 1.5 |  | firehouse_nine, bennys_gear_shop, old_bakery | oldtown, density 3, traffic 2, peds 3, safe |
| Maple Heights (maple_heights) | top_open / suburbs | 3 | lantern_row, glass_mile | ember_imp 3, flare_tosser 2.5, blaze_nest 1.5 night |  | maple_school, corner_diner, water_tower, patrol_request | residential, density 2, traffic 2, peds 2 |
| Glass Mile (glass_mile) | top_open / downtown | 5 | maple_heights, gull_docks [flag docks_open] | spark_swarm 3, flare_tosser 2.5, ember_imp 2, blaze_nest 1.5 night |  | sky_tower, city_hall, race_start_plaza, cab_rank | downtown, density 5, traffic 4, peds 4 |
| Gull Docks (gull_docks) | top_open / harbor | 6 | glass_mile, harbor_refinery [key refinery_pass] | fuel_drum 3.5, flare_tosser 2, spark_swarm 2 night, blaze_nest 1.5 |  | pier_six, dockmasters_office, refinery_gate, pier_depot | harbor, density 3, traffic 2, peds 1, turf vexs_crew |
| Harbor Refinery (harbor_refinery) | top_dungeon / factory | 8 | gull_docks | furnace_brute 2, fuel_drum 3, ember_imp 2.5, blaze_nest 2 | vex | pump_room, top_deck |  |

## Missions and quests

Mission plan: won (paced); order: bakery_blaze > roof_at_maple_school > flares_at_the_diner > the_lookout > van_chase > tanks_for_city_hall > sky_tower_inferno > drums_on_the_piers > pier_six_hideout > refinery_blaze.

### Bakery Blaze (bakery_blaze)

story mission, act 1, from Captain Rosa, reward tier 1, rep firehouse_nine_crew +1. Drive to the Old Bakery in Lantern Row. Drive Engine Nine to the Old Bakery in Lantern Row, soak the Blaze Nest and carry Pip out. Captain Rosa pays you and Benny's Gear Shop opens.

| # | objective | stage text (model) | engine instruction | target | timer | fail |
|---|---|---|---|---|---|---|
| 1 | drive  -> old_bakery | Drive Engine Nine to the Old Bakery | Drive to the Old Bakery in Lantern Row. Get in a vehicle first. | the Old Bakery (open 195,57) |  |  |
| 2 | defeat blaze_nest | Defeat the Blaze Nest in Lantern Row | Defeat a Blaze Nest in Lantern Row. | a Blaze Nest (open 201,57) |  |  |
| 3 | escort pip -> firehouse_nine | Carry Pip out to Firehouse Nine | Go back for Pip. | Pip (open 195,57) | 3 | time_out, npc_dies pip |
| 4 | talk captain_rosa | Talk to Captain Rosa at Firehouse Nine | Talk to Captain Rosa at Firehouse Nine in Lantern Row. | Captain Rosa (open 172,64) |  |  |

### Roof at Maple School (roof_at_maple_school)

story mission, act 1, from Captain Rosa, reward tier 2, requires quest bakery_blaze, rep firehouse_nine_crew +1. Talk to Captain Rosa at Firehouse Nine in Lantern Row. She gives you the Ladder Kit, then you drive to Maple School.

| # | objective | stage text (model) | engine instruction | target | timer | fail |
|---|---|---|---|---|---|---|
| 1 | talk captain_rosa | Talk to Captain Rosa for the Ladder Kit | Talk to Captain Rosa at Firehouse Nine in Lantern Row. | Captain Rosa (open 172,64) |  |  |
| 2 | drive  -> maple_school | Drive Engine Nine to Maple School | Drive to Maple School in Maple Heights. Get in a vehicle first. | Maple School (open 213,118) | 2 | time_out |
| 3 | defeat ember_imp x4 | Clear the Ember Imps at Maple School | Defeat 4 Ember Imps in Maple Heights (0 of 4). | an Ember Imp (open 213,117) |  |  |
| 4 | escort milo -> corner_diner | Carry the kids to the Corner Diner | Take Milo to Corner Diner in Maple Heights. | Corner Diner (open 185,139) | 3 | npc_dies milo, time_out |

### Flares at the Diner (flares_at_the_diner)

story mission, act 1, from Captain Rosa, reward tier 2, requires quest roof_at_maple_school, rep vexs_crew -2, city_patrol +1. Flare Tossers are burning the Corner Diner in Maple Heights. Defeat 3 of them, then defeat the Blaze Nest in Lantern Row.

| # | objective | stage text (model) | engine instruction | target | timer | fail |
|---|---|---|---|---|---|---|
| 1 | defeat flare_tosser x3 | Defeat 3 Flare Tossers at the Corner Diner | Defeat 3 Flare Tossers in Maple Heights (0 of 3). | a Flare Tosser (open 187,137) |  |  |
| 2 | defeat blaze_nest | Defeat the Blaze Nest in Lantern Row | Defeat a Blaze Nest in Maple Heights. | a Blaze Nest (open 185,139) |  |  |
| 3 | defeat blaze_nest | Defeat the Blaze Nest in Lantern Row | Defeat a Blaze Nest in Maple Heights. | a Blaze Nest (open 185,139) |  |  |

### The Lookout (the_lookout)

story mission, act 1, from Captain Rosa, reward tier 2, requires quest flares_at_the_diner, rep firehouse_nine_crew +1. Follow Dot from the Corner Diner to the Water Tower and talk to her. You choose to bring her to Firehouse Nine or turn her in to City Hall.

| # | objective | stage text (model) | engine instruction | target | timer | fail |
|---|---|---|---|---|---|---|
| 1 | talk dot | Talk to Dot at the Corner Diner | Talk to Dot in Corner Diner in Maple Heights. | Corner Diner (open 185,139) |  |  |
| 2 | reach water_tower | Reach Water Tower | Reach the Water Tower in Maple Heights. | the Water Tower (open 210,137) |  |  |
| 3 | talk dot | Talk to Dot at the Corner Diner | Talk to Dot in Corner Diner in Maple Heights. | Corner Diner (open 185,139) |  |  |
| 4 | talk captain_rosa | Talk to Captain Rosa at Firehouse Nine | Talk to Captain Rosa at Firehouse Nine in Lantern Row. | Captain Rosa (open 172,64) |  |  |

### Pip's Bread Run (a1_pips_bread_run)

activity mission, act 1, from Pip, reward tier 1, repeatable, requires quest bakery_blaze. Drive fresh bread from the Old Bakery to Firehouse Nine. Pip pays you Coins each run.

| # | objective | stage text (model) | engine instruction | target | timer | fail |
|---|---|---|---|---|---|---|
| 1 | drive  -> firehouse_nine | Drive the Bread to Firehouse Nine | Drive to Firehouse Nine in Lantern Row. Get in a vehicle first. | Firehouse Nine (open 172,64) | 2 | time_out |

### Brass Badge Hunt (a1_brass_badge_hunt)

side mission, act 1, from place firehouse_nine, reward tier 1, requires quest bakery_blaze. Find 3 hidden Brass Badges around the city. Each find helps you earn a max health upgrade.

| # | objective | stage text (model) | engine instruction | target | timer | fail |
|---|---|---|---|---|---|---|
| 1 | discover secret x3 | Find 3 hidden Brass Badges in the city | Search the hidden stash in Lantern Row (0 of 3). Its entrance is in Lantern Row. | the way to Lantern Row (open 182,64) |  |  |

### Van Chase (van_chase)

story mission, act 2, from Captain Rosa, reward tier 3, requires quest the_lookout, rep firehouse_nine_crew +1. Vex's Van is near Maple School in Maple Heights. Catch it before it reaches City Hall in Glass Mile. You get Coins and a Burnt Note.

| # | objective | stage text (model) | engine instruction | target | timer | fail |
|---|---|---|---|---|---|---|
| 1 | chase vexs_van -> city_hall | Chase Vex's Van through Glass Mile | Wreck Vex's Van before it reaches City Hall in the Glass Mile. | Vex's Van (open 210,123) | 3 | target_escapes vexs_van, time_out |
| 2 | defeat flare_tosser x3 | Defeat the 3 Flare Tossers near City Hall | Defeat 3 Flare Tossers in the Glass Mile (0 of 3). | a Flare Tosser (open 120,125) |  |  |
| 3 | collect burnt_note | Collect the Burnt Note at City Hall | Pick up a Burnt Note in the Glass Mile. | a Burnt Note (open 120,125) |  |  |

### Tanks for City Hall (tanks_for_city_hall)

story mission, act 2, from Benny, reward tier 2, requires quest van_chase, rep firehouse_nine_crew +1. Drive a load of Water Tanks from Benny's Gear Shop to City Hall. Benny gives you the Heat Coat to block fireballs.

| # | objective | stage text (model) | engine instruction | target | timer | fail |
|---|---|---|---|---|---|---|
| 1 | collect water_tank x4 | Collect 4 Water Tanks at Benny's Gear Shop | Collect 4 Water Tanks (3 of 4). Pick up a Water Tank in Lantern Row. | a Water Tank (open 149,57) |  |  |
| 2 | drive  -> city_hall | Drive Engine Nine to City Hall | Drive to City Hall in the Glass Mile. Get in a vehicle first. | City Hall (open 120,125) | 2 | time_out |
| 3 | deliver water_tank -> mayor_june x4 | Bring the Water Tanks to Mayor June at City Hall | Bring 4 Water Tanks to Mayor June at City Hall in the Glass Mile (0 of 4). | Mayor June (open 120,124) |  |  |

### Sky Tower Inferno (sky_tower_inferno)

story mission, act 2, from Captain Rosa, reward tier 4, requires quest tanks_for_city_hall, rep firehouse_nine_crew +2. Drive to the Sky Tower in the Glass Mile, reach the City Hall in the Glass Mile, then talk to Captain Rosa at the Firehouse Nine. This opens the road to Gull Docks.

| # | objective | stage text (model) | engine instruction | target | timer | fail |
|---|---|---|---|---|---|---|
| 1 | drive  -> sky_tower | Reach Sky Tower in Glass Mile | Drive to the Sky Tower in the Glass Mile. Get in a vehicle first. | the Sky Tower (open 120,117) | 2 | time_out |
| 2 | defeat spark_swarm x4 | Clear the Spark Swarms in Sky Tower | Defeat 4 Spark Swarms in the Glass Mile (0 of 4). | a Spark Swarm (open 121,116) |  |  |
| 3 | reach city_hall | Go to City Hall | Reach City Hall in the Glass Mile. | City Hall (open 120,125) | 3 | time_out |
| 4 | talk captain_rosa | Talk to Captain Rosa at Firehouse Nine | Talk to Captain Rosa at Firehouse Nine in Lantern Row. | Captain Rosa (open 172,64) |  |  |

### Plaza Sprint (a2_plaza_sprint)

activity mission, act 2, from place race_start_plaza, reward tier 2, repeatable, requires quest van_chase. Race the Red Racer from Race Start Plaza through 6 checkpoints in Glass Mile. Pays coins every win.

| # | objective | stage text (model) | engine instruction | target | timer | fail |
|---|---|---|---|---|---|---|
| 1 | race race_start_plaza -> city_hall x6 | Race through 6 checkpoints to City Hall | Race to checkpoint 1 of 6. | checkpoint 1 (open 124,142) | 3 | time_out |

### Drums on the Piers (drums_on_the_piers)

story mission, act 3, from Dockmaster Ike, reward tier 3, requires quest sky_tower_inferno, rep firehouse_nine_crew +2. Drive Engine Nine to Gull Docks and put out the burning Fuel Drums before they reach the ships. Dockmaster Ike gives you coins and the dock workers trust you.

| # | objective | stage text (model) | engine instruction | target | timer | fail |
|---|---|---|---|---|---|---|
| 1 | defeat fuel_drum x4 | Defeat 4 Fuel Drums on the piers of Gull Docks | Defeat 4 Fuel Drums at the Gull Docks (0 of 4). | a Fuel Drum (open 58,20) |  |  |
| 2 | clear gull_docks | Clear the Flare Tossers at Gull Docks | Defeat every enemy at the Gull Docks. | a Fuel Drum (open 75,108) |  |  |
| 3 | talk dockmaster_ike | Talk to Dockmaster Ike at the Dockmaster's Office | Talk to Dockmaster Ike in Dockmaster's Office at the Gull Docks. | Dockmaster's Office (open 107,55) |  |  |

### Pier Six Hideout (pier_six_hideout)

story mission, act 3, from Dockmaster Ike, reward tier 4, requires quest drums_on_the_piers, rep vexs_crew -2. Search Vex's hideout at Pier Six for the refinery plan. Dockmaster Ike gives you the Refinery Pass.

| # | objective | stage text (model) | engine instruction | target | timer | fail |
|---|---|---|---|---|---|---|
| 1 | reach pier_six | Reach Pier Six in Gull Docks | Reach Pier Six at the Gull Docks. | Pier Six (open 58,18) |  |  |
| 2 | defeat ember_imp x4 | Defeat 4 Ember Imps at Pier Six | Defeat 4 Ember Imps at the Gull Docks (0 of 4). | an Ember Imp (open 58,20) |  |  |
| 3 | collect burnt_note | Collect the Burnt Note from Vex's desk at Pier Six | Pick up a Burnt Note at the Gull Docks. | a Burnt Note (open 58,18) |  |  |
| 4 | deliver burnt_note -> dockmaster_ike | Bring the Burnt Note to Dockmaster Ike | Bring a Burnt Note to Dockmaster Ike in Dockmaster's Office at the Gull Docks. | Dockmaster's Office (open 107,55) |  |  |

### Pier Patrol (a3_pier_patrol)

activity mission, act 3, from place dockmasters_office, reward tier 2, repeatable, requires quest drums_on_the_piers, rep vexs_crew -1. Soak Fuel Drums along the Gull Docks piers. Pays coins every time.

| # | objective | stage text (model) | engine instruction | target | timer | fail |
|---|---|---|---|---|---|---|
| 1 | defeat fuel_drum x3 | Defeat 3 Fuel Drums on the Gull Docks piers | Defeat 3 Fuel Drums at the Gull Docks (0 of 3). | a Fuel Drum (open 58,20) |  |  |
| 2 | talk dockmaster_ike | Talk to Dockmaster Ike at the Dockmaster's Office | Talk to Dockmaster Ike in Dockmaster's Office at the Gull Docks. | Dockmaster's Office (open 107,55) |  |  |

### Refinery Blaze (refinery_blaze)

finale mission, act 3, from Captain Rosa, reward tier 5, requires quest pier_six_hideout, rep firehouse_nine_crew +3. Use the Refinery Pass to enter the Harbor Refinery and beat Vex on the Top Deck. Save the city and earn the gold helmet.

| # | objective | stage text (model) | engine instruction | target | timer | fail |
|---|---|---|---|---|---|---|
| 1 | drive  -> refinery_gate | Drive Engine Nine to the Refinery Gate | Drive to the Refinery Gate at the Gull Docks. Get in a vehicle first. | the Refinery Gate (open 94,56) | 2 | time_out |
| 2 | clear harbor_refinery | Clear the enemies in Harbor Refinery | Defeat every enemy in Harbor Refinery. Its entrance is at the Gull Docks. | the way to Harbor Refinery (open 94,55) |  |  |
| 3 | reach top_deck | Reach the Top Deck of the Harbor Refinery | Reach the Top Deck in the east of Harbor Refinery. Its entrance is at the Gull Docks. | the way to Harbor Refinery (open 94,55) |  |  |
| 4 | defeat vex | Defeat Vex on the Top Deck | Defeat Vex in Harbor Refinery. Its entrance is at the Gull Docks. | the way to Harbor Refinery (open 94,55) |  |  |

## Bosses

| boss | title | region | toughness | movement | phases: attacks |
|---|---|---|---|---|---|
| Vex (vex) | The Matchmaker | harbor_refinery | 2 | patrol | 1 (to 66%): aimed_burst p2s2, summon p2s2, bomb_lob p3s1; 2 (to 33%): fan p2s2, dash_combo p2s3, shield_phase p2s2; 3 (to 0%): laser_sweep p3s2, rain p3s2, enrage p3s3 |

## Enemies

| enemy | archetype | toughness / speed / power | element | faction | regions |
|---|---|---|---|---|---|
| Ember Imp (ember_imp) | chaser | 1 / 3 / 1 | fire | city_patrol | lantern_row, maple_heights, glass_mile, harbor_refinery |
| Blaze Nest (blaze_nest) | spawner | 2 / 1 / 1 | fire |  | lantern_row, maple_heights, glass_mile, gull_docks, harbor_refinery |
| Flare Tosser (flare_tosser) | lobber | 2 / 2 / 2 | fire | city_patrol | maple_heights, glass_mile, gull_docks |
| Spark Swarm (spark_swarm) | swarm | 1 / 4 / 1 | electric |  | glass_mile, gull_docks |
| Fuel Drum (fuel_drum) | exploder | 2 / 3 / 3 | fire | vexs_crew | gull_docks, harbor_refinery |
| Furnace Brute (furnace_brute) | brute | 4 / 1 / 4 | fire | vexs_crew | harbor_refinery |

## People

| npc | role | region | dialogue | shop | gives missions |
|---|---|---|---|---|---|
| Captain Rosa (captain_rosa) | Chief of Firehouse Nine and main quest giver | Lantern Row | captain_rosa_talk |  | bakery_blaze, roof_at_maple_school, flares_at_the_diner, the_lookout, van_chase, sky_tower_inferno, refinery_blaze |
| Benny (benny) | Gear shopkeeper | Lantern Row | benny_talk | water_tank 20, first_aid_kit 20, heat_coat 60, foam_grenade 150, water_cannon 150, red_racer 400, padded_fire_vest 150 | tanks_for_city_hall |
| Dockmaster Ike (dockmaster_ike) | Harbor boss and second quest giver | Gull Docks | dockmaster_ike_talk |  | drums_on_the_piers, pier_six_hideout |
| Vex (vex) | Rival arsonist | Harbor Refinery | vex_talk |  |  |
| Dot (dot) | Vex's lookout and choice character | Maple Heights | dot_talk |  |  |
| Milo (milo) | Rookie ally | Lantern Row | milo_talk |  |  |
| Pip (pip) | Baker | Lantern Row | pip_talk | bread_loaf 20 | a1_pips_bread_run |
| Nell (nell) | Taxi driver and informant | Glass Mile | nell_talk |  |  |
| Mayor June (mayor_june) | Civic leader | Glass Mile | mayor_june_talk |  |  |

## Assets

207 slots, 0 generated, 0 missing, 9 flagged (poor match 4, shared 4, kind 3). Library manifest: library/manifest.json of this checkout. "text" is the pipeline's relevance of the asset to the slot's look tags (below 2 counts as poor); "best" the library's best by text alone.

### Flagged slots

| slot | for | asset | source | hue | text | best | flags |
|---|---|---|---|---|---|---|---|
| enemy:blaze_nest | Blaze Nest | enm_burrow_mound (Burrow Mound) | library |  | 0 | enm_ember_knight 15.3 | poor match (library has enm_ember_knight at 15.3) |
| enemy:spark_swarm | Spark Swarm | enm_bee_soldier (Bee Soldier) | library |  | 1.3 | enm_m_dock_bruiser 4.4 | poor match (library has enm_m_dock_bruiser at 4.4) |
| enemy:fuel_drum | Fuel Drum | enm_baby_dragon (Baby Dragon) | library |  | 1 | enm_fb_street_thug 5.3 | poor match (library has enm_fb_street_thug at 5.3) |
| boss:vex | Vex | bos_goblin_auditor (Goblin Auditor) | library |  | 2.6 | bos_fb_junk_colossus 4.7 | shared with npc:vex |
| npc:vex | Vex | bos_goblin_auditor (Goblin Auditor) | library |  |  |  | kind: boss asset for a character slot; shared with boss:vex |
| portrait:vex | portrait of Vex | bos_goblin_auditor (Goblin Auditor) | library |  |  |  | kind: boss asset for a character slot |
| npc:mayor_june | Mayor June | chr_fb_club_goer (Club Goer) | library |  | 7.3 | chr_fb_club_goer 7.3 | shared with ped:shopper |
| weapon:foam_grenade | Foam Grenade | itm_flare_canister (Flare Canister) | library |  |  |  | kind: item asset for a weapon slot |
| ped:shopper | shopper | chr_fb_club_goer (Club Goer) | library |  | 1 | chr_fb_club_goer 1 | poor match (nothing in the library fits better); shared with npc:mayor_june |

### Other entity slots

| slot | for | asset | source | hue | text |
|---|---|---|---|---|---|
| player | Sam Reyes | chr_m_courier (Courier) | library |  | 5.8 |
| enemy:ember_imp | Ember Imp | enm_winged_imp (Winged Imp) | library |  | 2.1 |
| enemy:flare_tosser | Flare Tosser | enm_lava_toad (Lava Toad) | library |  | 2.6 |
| enemy:furnace_brute | Furnace Brute | enm_steam_giant (Steam Giant) | library |  | 16.6 |
| npc:captain_rosa | Captain Rosa | chr_fb_security_chief (Security Chief) | library |  | 15.2 |
| npc:benny | Benny | chr_m_food_vendor (Food Vendor) | library |  | 3.4 |
| npc:dockmaster_ike | Dockmaster Ike | chr_m_captain (Harbour Captain) | library |  | 10.5 |
| npc:dot | Dot | chr_m_dockworker (Dockworker) | library |  | 8.9 |
| npc:milo | Milo | npc_scribe (Young Scribe) | library |  | 7.1 |
| npc:pip | Pip | npc_baker (Baker) | library |  | 7.2 |
| npc:nell | Nell | chr_fb_race_mechanic (Race Mechanic) | library |  | 7.4 |
| item:coins | Coins | itm_gold_coin (Gold Coin) | library |  | 10.7 |
| item:water_tank | Water Tank | itm_water_bottle (Water Bottle) | library |  | 11.5 |
| item:ladder_kit | Ladder Kit | itm_repair_kit_2 (Repair Kit) | library |  | 7 |
| item:heat_coat | Heat Coat | itm_warm_coat (Warm Coat) | library |  | 13.4 |
| item:first_aid_kit | First Aid Kit | itm_health_pack (Health Pack) | library |  | 13.5 |
| item:refinery_pass | Refinery Pass | itm_trading_card (Trading Card) | library |  | 6.5 |
| item:brass_badges | Brass Badges | itm_badge (Badge) | library |  | 11.2 |
| item:burnt_note | Burnt Note | itm_journal_page (Journal Page) | library |  | 5.3 |
| item:water_cannon | Water Cannon | itm_water_bottle (Water Bottle) | library |  | 11.5 |
| item:foam_grenade | Foam Grenade | itm_flare_canister (Flare Canister) | library |  | 6.6 |
| item:red_racer | Red Racer | itm_car_keys_red (Car Keys Red) | library |  | 2.9 |
| item:bread_loaf | Fresh Bread | itm_rye_loaf (Rye Loaf) | library |  | 17.8 |
| item:max_hp_badge | Hero Badge | itm_badge (Badge) | library |  | 13.9 |
| item:padded_fire_vest | Padded Fire Vest | itm_padded_vest (Padded Vest) | library |  | 17.3 |
| item:rosas_old_log | Rosa's Old Log | itm_folded_note (Folded Note) | library |  | 14.1 |
| item:cab_receipt | Cab Receipt | itm_folded_note (Folded Note) | library |  | 16.7 |
| weapon:fire_hose | Fire Hose | wpn_water_wand (Water Wand) | library |  | 7.8 |
| weapon:fire_axe | Fire Axe | wpn_held_sunsteel_axe (Held Sunsteel Axe) | library |  | 5.8 |
| weapon:water_cannon | Water Cannon | wpn_cannon_arm (Cannon Arm) | library |  | 5.2 |
| vehicle:engine_nine | Engine Nine | veh_fb_fuel_tanker (Fuel Tanker) | library |  | 2.6 |
| vehicle:red_racer | Red Racer | veh_fb_street_racer (Street Racer) | library | -68 | 7.6 |
| vehicle:city_hatchback | City Hatchback | veh_hatchback (Compact Hatchback) | library | 179 | 8.4 |
| vehicle:courier_scooter | Courier Scooter | veh_scooter (Motor Scooter) | library |  | 11 |
| vehicle:vexs_van | Vex's Van | veh_delivery_van (Delivery Van) | library |  | 9 |
| vehicle:patrol_cruiser | Patrol Cruiser | veh_police_cruiser (Police Cruiser) | library |  | 13.6 |
| vehicle:harbor_launch | Harbor Launch | veh_fb_motor_launch (Motor Launch) | library |  | 12.7 |
| vehicle:_wreck_heavy | _wreck_heavy | veh_wreck_truck_dirs (Burnt Truck Hulk) | library |  |  |
| vehicle:_wreck_car | _wreck_car | veh_wreck_car_dirs (Burnt Car Hulk) | library |  |  |
| vehicle:_wreck_bike | _wreck_bike | veh_wreck_bike_dirs (Burnt Bike Hulk) | library |  |  |
| vehicle:_wreck_boat | _wreck_boat | veh_wreck_boat_dirs (Burnt Boat Hulk) | library |  |  |
| ped:office_worker | office_worker | chr_m_office_worker (Office Worker) | library |  | 31.2 |

### World slots (156 unflagged)

| slot | asset | alts |
|---|---|---|
| portrait:player | chr_m_courier (Courier) | 0 |
| proj:flare_tosser | prj_fireball (Fireball) | 3 |
| proj:vex | prj_fireball (Fireball) | 3 |
| portrait:captain_rosa | chr_fb_security_chief (Security Chief) | 0 |
| portrait:benny | chr_m_food_vendor (Food Vendor) | 0 |
| portrait:dockmaster_ike | chr_m_captain (Harbour Captain) | 0 |
| portrait:dot | chr_m_dockworker (Dockworker) | 0 |
| portrait:milo | npc_scribe (Young Scribe) | 0 |
| portrait:pip | npc_baker (Baker) | 0 |
| portrait:nell | chr_fb_race_mechanic (Race Mechanic) | 0 |
| portrait:mayor_june | chr_fb_club_goer (Club Goer) | 0 |
| proj:water_cannon | prj_ice_shard (Ice Shard) | 3 |
| proj:foam_grenade | prj_ice_shard (Ice Shard) | 3 |
| object:safehouse_firehouse | prop_poi_brick_row_house (Brick Row House) | 1 |
| objtype:safehouse:city | prop_safehouse_door (Safehouse Door) | 1 |
| object:garage_firehouse | prop_garage_bay (Garage Bay) | 2 |
| objtype:garage:city | prop_garage_bay (Garage Bay) | 2 |
| object:sign_lantern | prop_city_street_sign (Street Sign) | 2 |
| objtype:sign:city | obj_sign_tech (Metal Sign) | 2 |
| object:fire_target_a | obj_breakable_crypt (Bone Breakable) | 2 |
| objtype:breakable:harbor | obj_breakable_crypt (Bone Breakable) | 2 |
| object:fire_target_b | obj_breakable_tech (Metal Breakable) | 0 |
| objtype:breakable:factory | obj_breakable_tech (Metal Breakable) | 0 |
| object:chest_ladder | obj_chest_tech (Metal Chest) | 2 |
| objtype:chest:suburbs | obj_chest_crypt (Bone Chest) | 2 |
| object:sign_docks | prop_harbor_dock_sign (Dock Sign) | 1 |
| objtype:sign:harbor | prop_harbor_dock_sign (Dock Sign) | 1 |
| object:door_refinery | prop_safehouse_door (Safehouse Door) | 0 |
| objtype:door:harbor | prop_safehouse_door (Safehouse Door) | 0 |
| object:portal_refinery | obj_portal_crypt (Bone Portal) | 2 |
| objtype:portal:harbor | obj_portal_crypt (Bone Portal) | 2 |
| object:checkpoint_pump | obj_checkpoint_tech (Metal Checkpoint) | 0 |
| objtype:checkpoint:factory | obj_checkpoint_tech (Metal Checkpoint) | 0 |
| object:flame_jet_a | obj_flame_jet_tech (Metal Flame Jet) | 0 |
| objtype:flame_jet:factory | obj_flame_jet_tech (Metal Flame Jet) | 0 |
| object:pylon_nest_a | prop_standing_bell (Standing Bell) | 0 |
| objtype:pylon:factory | obj_pylon_tech (Metal Pylon) | 0 |
| poi:safehouse:city | prop_poi_brick_row_house (Brick Row House) | 0 |
| landmark:firehouse_nine | prop_poi_brick_row_house (Brick Row House) | 10 |
| poi:shop:city | prop_poi_sidewalk_cafe (Sidewalk Cafe) | 4 |
| landmark:bennys_gear_shop | prop_poi_sidewalk_cafe (Sidewalk Cafe) | 11 |
| poi:landmark:city | prop_poi_brick_row_house (Brick Row House) | 11 |
| landmark:old_bakery | prop_poi_bronze_statue (Bronze Statue) | 7 |
| terrain:city:road | tex_city_road (City Road) | 0 |
| terrain:city:marking | tex_city_marking (City Lane Marking) | 0 |
| terrain:city:sidewalk | tex_city_sidewalk (City Sidewalk) | 0 |
| terrain:city:facade | tex_fb_facade_old_town_brick (Old Town Brick Facade) | 5 |
| terrain:city:roof | tex_city_roof (City Roof) | 0 |
| poi:landmark:suburbs | prop_poi_plaza_fountain (Plaza Fountain) | 11 |
| landmark:maple_school | prop_poi_plaza_fountain (Plaza Fountain) | 6 |
| poi:hangout:suburbs | prop_poi_sidewalk_cafe (Sidewalk Cafe) | 0 |
| landmark:corner_diner | prop_diner (Diner) | 10 |
| poi:tower:suburbs | prop_poi_radio_tower (Radio Tower) | 0 |
| landmark:water_tower | prop_poi_radio_tower (Radio Tower) | 10 |
| poi:job:suburbs | prop_poi_courier_depot (Courier Depot) | 0 |
| landmark:patrol_request | prop_poi_courier_depot (Courier Depot) | 8 |
| terrain:suburbs:road | tex_suburbs_road (Suburbs Road) | 0 |
| terrain:suburbs:marking | tex_suburbs_marking (Suburbs Lane Marking) | 0 |
| terrain:suburbs:sidewalk | tex_suburbs_sidewalk (Suburbs Sidewalk) | 0 |
| terrain:suburbs:facade | tex_fb_facade_suburb_siding (Suburb Siding Facade) | 3 |
| terrain:suburbs:roof | tex_suburbs_roof (Suburbs Roof) | 0 |
| poi:tower:downtown | prop_poi_office_tower_entrance (Office Tower Entrance) | 2 |
| landmark:sky_tower | prop_poi_office_tower_entrance (Office Tower Entrance) | 10 |
| poi:clinic:downtown | prop_poi_hospital_wing (Hospital Wing) | 0 |
| landmark:city_hall | prop_poi_hospital_wing (Hospital Wing) | 7 |
| poi:race_start:downtown | prop_poi_start_gantry (Start Gantry) | 0 |
| landmark:race_start_plaza | prop_poi_start_gantry (Start Gantry) | 7 |
| poi:job:downtown | prop_poi_taxi_rank (Taxi Rank) | 1 |
| landmark:cab_rank | prop_poi_taxi_rank (Taxi Rank) | 8 |
| terrain:downtown:road | tex_downtown_road (Downtown Road) | 0 |
| terrain:downtown:marking | tex_downtown_marking (Downtown Lane Marking) | 0 |
| terrain:downtown:sidewalk | tex_downtown_sidewalk (Downtown Sidewalk) | 0 |
| terrain:downtown:facade | tex_fb_facade_downtown_office (Downtown Office Facade) | 8 |
| terrain:downtown:roof | tex_downtown_roof (Downtown Roof) | 0 |
| poi:dock:harbor | prop_poi_dockmaster_hut (Dockmaster Hut) | 1 |
| landmark:pier_six | prop_crane_pier (Crane Pier) | 8 |
| poi:hangout:harbor | prop_poi_dockside_tavern (Dockside Tavern) | 0 |
| landmark:dockmasters_office | prop_harbor_harbor_office (Harbor Office) | 10 |
| poi:lair:harbor | prop_poi_mansion_gate (Mansion Gate) | 1 |
| landmark:refinery_gate | prop_black_spire_gate (Black Spire Gate) | 8 |
| poi:job:harbor | prop_poi_dockmaster_hut (Dockmaster Hut) | 0 |
| landmark:pier_depot | prop_poi_courier_depot (Courier Depot) | 8 |
| terrain:harbor:road | tex_harbor_road (Harbor Road) | 1 |
| terrain:harbor:marking | tex_harbor_marking (Harbor Lane Marking) | 0 |
| terrain:harbor:sidewalk | tex_harbor_sidewalk (Harbor Sidewalk) | 0 |
| terrain:harbor:facade | tex_fb_facade_harbor_brick_warehouse (Harbor Brick Warehouse Facade) | 3 |
| terrain:harbor:roof | tex_harbor_roof (Harbor Roof) | 0 |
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
| backdrop:suburbs:far | bg_suburbs_far (Suburbs Far Layer) | 0 |
| backdrop:suburbs:mid | bg_suburbs_mid (Suburbs Mid Layer) | 0 |
| backdrop:suburbs:near | bg_suburbs_near (Suburbs Near Layer) | 0 |
| landmark:pump_room | prop_poi_fuel_depot (Fuel Depot) | 0 |
| landmark:top_deck | prop_factory_chalk_board (Chalk Board) | 1 |
| objtype:chest:city | obj_chest_tech (Metal Chest) | 0 |
| objtype:door:city | obj_door_tech (Metal Door) | 1 |
| objtype:door:factory | obj_door_tech (Metal Door) | 0 |
| prop:city:container | prop_city_cardboard_boxes (Cardboard Boxes) | 3 |
| prop:city:furniture | prop_city_cafe_table (Cafe Table) | 3 |
| prop:city:furniture:shop | prop_shop_counter (Shop Counter) | 0 |
| prop:city:light | prop_city_gas_lamp (Gas Lamp) | 3 |
| prop:city:sign | prop_city_street_sign (Street Sign) | 1 |
| prop:city:structure | prop_city_clock_tower (Clock Tower) | 11 |
| prop:city:wall | prop_city_poster_wall (Poster Wall) | 3 |
| prop:downtown:container | prop_downtown_cardboard_boxes (Cardboard Boxes) | 3 |
| prop:downtown:furniture | prop_downtown_cafe_table (Cafe Table) | 3 |
| prop:downtown:light | prop_downtown_lit_vending_machine (Lit Vending Machine) | 3 |
| prop:downtown:sign | prop_downtown_street_sign (Street Sign) | 1 |
| prop:downtown:wall | prop_tool_wall (Tool Wall) | 3 |
| prop:factory:container | prop_factory_coal_hopper (Coal Hopper) | 2 |
| prop:factory:furniture | prop_factory_control_desk (Control Desk) | 1 |
| prop:factory:light | prop_factory_furnace_window (Furnace Window) | 2 |
| prop:factory:rock | prop_factory_ingot_stack (Ingot Stack) | 2 |
| prop:factory:sign | prop_factory_danger_sign (Danger Sign) | 1 |
| prop:factory:small | prop_factory_nuts_and_bolts (Nuts And Bolts) | 4 |
| prop:factory:structure | prop_poi_derelict_factory (Derelict Factory) | 11 |
| prop:factory:tall | prop_factory_crane_tower (Crane Tower) | 4 |
| prop:factory:wall | prop_factory_gauge_panel (Gauge Panel) | 1 |
| prop:harbor:container | prop_harbor_barrels (Barrels) | 3 |
| prop:harbor:furniture | prop_harbor_dock_bench (Dock Bench) | 3 |
| prop:harbor:furniture:hangout | prop_harbor_net_table (Net Table) | 1 |
| prop:harbor:light | prop_harbor_harbor_lamp (Harbor Lamp) | 3 |
| prop:harbor:sign | prop_harbor_dock_sign (Dock Sign) | 1 |
| prop:meadow:tall | prop_meadow_blossom_tree (Blossom Tree) | 2 |
| prop:suburbs:container | prop_suburbs_flower_pots (Flower Pots) | 3 |
| prop:suburbs:furniture | prop_suburbs_lawn_chair (Lawn Chair) | 3 |
| prop:suburbs:furniture:hangout | prop_suburbs_picnic_table (Picnic Table) | 1 |
| prop:suburbs:light | prop_suburbs_garden_lights (Garden Lights) | 3 |
| prop:suburbs:sign | prop_suburbs_street_name_sign (Street Name Sign) | 1 |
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
| terrain:suburbs:floor | tex_suburbs_floor (Suburbs Floor) | 0 |
| terrain:suburbs:path | tex_suburbs_path (Suburbs Path) | 0 |
| terrain:suburbs:wall | tex_suburbs_wall (Suburbs Wall) | 4 |

Bundle slots the need list does not name (5): fx:explosion, fx:fire, fx:smoke, fx:debris_metal, fx:scorch

## Player-facing text

Every string the model wrote, roughly in the order a player meets them (the pipeline's text dump). The engine's own instructions are in the stage tables above.

```
Tagline: Drive Engine Nine across the city, spray down fire creatures and rescue people before the roofs fall.
Synopsis: You are Sam Reyes, a young firefighter at Firehouse Nine who wants to earn the gold helmet. Drive Engine Nine through Lantern Row, Maple Heights, Glass Mile and Gull Docks, spraying Blaze Nests before they spawn more Ember Imps and carrying people out before the roof collapses. Then chase Vex to the Top Deck of the Harbor Refinery and beat the arsonist.
Goal: Defeat Vex in Harbor Refinery and stop the fires burning across the city.

## Intro
- Vex is starting fires all over the city. Defeat Vex in Harbor Refinery to stop them.
- Start in Lantern Row. Talk to Captain Rosa at the Firehouse Nine.
- Every fire you put out keeps someone from being trapped.

## Quests
* Bakery Blaze (main): Drive to the Old Bakery in Lantern Row. Drive Engine Nine to the Old Bakery in Lantern Row, soak the Blaze Nest and carry Pip out. Captain Rosa pays you and Benny's Gear Shop opens.
    1. Drive Engine Nine to the Old Bakery    [drive  -> old_bakery]
    2. Defeat the Blaze Nest in Lantern Row    [defeat blaze_nest]
    3. Carry Pip out to Firehouse Nine    [escort pip -> firehouse_nine]
    4. Talk to Captain Rosa at Firehouse Nine    [talk captain_rosa]
* Roof at Maple School (main): Talk to Captain Rosa at Firehouse Nine in Lantern Row. She gives you the Ladder Kit, then you drive to Maple School.
    1. Talk to Captain Rosa for the Ladder Kit    [talk captain_rosa]
    2. Drive Engine Nine to Maple School    [drive  -> maple_school]
    3. Clear the Ember Imps at Maple School    [defeat ember_imp x4]
    4. Carry the kids to the Corner Diner    [escort milo -> corner_diner]
* Flares at the Diner (main): Flare Tossers are burning the Corner Diner in Maple Heights. Defeat 3 of them, then defeat the Blaze Nest in Lantern Row.
    1. Defeat 3 Flare Tossers at the Corner Diner    [defeat flare_tosser x3]
    2. Defeat the Blaze Nest in Lantern Row    [defeat blaze_nest]
    3. Defeat the Blaze Nest in Lantern Row    [defeat blaze_nest]
* The Lookout (main): Follow Dot from the Corner Diner to the Water Tower and talk to her. You choose to bring her to Firehouse Nine or turn her in to City Hall.
    1. Talk to Dot at the Corner Diner    [talk dot]
    2. Reach Water Tower    [reach water_tower]
    3. Talk to Dot at the Corner Diner    [talk dot]
    4. Talk to Captain Rosa at Firehouse Nine    [talk captain_rosa]
* Pip's Bread Run: Drive fresh bread from the Old Bakery to Firehouse Nine. Pip pays you Coins each run.
    1. Drive the Bread to Firehouse Nine    [drive  -> firehouse_nine]
* Brass Badge Hunt: Find 3 hidden Brass Badges around the city. Each find helps you earn a max health upgrade.
    1. Find 3 hidden Brass Badges in the city    [discover secret x3]
* Van Chase (main): Vex's Van is near Maple School in Maple Heights. Catch it before it reaches City Hall in Glass Mile. You get Coins and a Burnt Note.
    1. Chase Vex's Van through Glass Mile    [chase vexs_van -> city_hall]
    2. Defeat the 3 Flare Tossers near City Hall    [defeat flare_tosser x3]
    3. Collect the Burnt Note at City Hall    [collect burnt_note]
* Tanks for City Hall (main): Drive a load of Water Tanks from Benny's Gear Shop to City Hall. Benny gives you the Heat Coat to block fireballs.
    1. Collect 4 Water Tanks at Benny's Gear Shop    [collect water_tank x4]
    2. Drive Engine Nine to City Hall    [drive  -> city_hall]
    3. Bring the Water Tanks to Mayor June at City Hall    [deliver water_tank -> mayor_june x4]
* Sky Tower Inferno (main): Drive to the Sky Tower in the Glass Mile, reach the City Hall in the Glass Mile, then talk to Captain Rosa at the Firehouse Nine. This opens the road to Gull Docks.
    1. Reach Sky Tower in Glass Mile    [drive  -> sky_tower]
    2. Clear the Spark Swarms in Sky Tower    [defeat spark_swarm x4]
    3. Go to City Hall    [reach city_hall]
    4. Talk to Captain Rosa at Firehouse Nine    [talk captain_rosa]
* Plaza Sprint: Race the Red Racer from Race Start Plaza through 6 checkpoints in Glass Mile. Pays coins every win.
    1. Race through 6 checkpoints to City Hall    [race race_start_plaza -> city_hall x6]
* Drums on the Piers (main): Drive Engine Nine to Gull Docks and put out the burning Fuel Drums before they reach the ships. Dockmaster Ike gives you coins and the dock workers trust you.
    1. Defeat 4 Fuel Drums on the piers of Gull Docks    [defeat fuel_drum x4]
    2. Clear the Flare Tossers at Gull Docks    [clear gull_docks]
    3. Talk to Dockmaster Ike at the Dockmaster's Office    [talk dockmaster_ike]
* Pier Six Hideout (main): Search Vex's hideout at Pier Six for the refinery plan. Dockmaster Ike gives you the Refinery Pass.
    1. Reach Pier Six in Gull Docks    [reach pier_six]
    2. Defeat 4 Ember Imps at Pier Six    [defeat ember_imp x4]
    3. Collect the Burnt Note from Vex's desk at Pier Six    [collect burnt_note]
    4. Bring the Burnt Note to Dockmaster Ike    [deliver burnt_note -> dockmaster_ike]
* Pier Patrol: Soak Fuel Drums along the Gull Docks piers. Pays coins every time.
    1. Defeat 3 Fuel Drums on the Gull Docks piers    [defeat fuel_drum x3]
    2. Talk to Dockmaster Ike at the Dockmaster's Office    [talk dockmaster_ike]
* Refinery Blaze (main): Use the Refinery Pass to enter the Harbor Refinery and beat Vex on the Top Deck. Save the city and earn the gold helmet.
    1. Drive Engine Nine to the Refinery Gate    [drive  -> refinery_gate]
    2. Clear the enemies in Harbor Refinery    [clear harbor_refinery]
    3. Reach the Top Deck of the Harbor Refinery    [reach top_deck]
    4. Defeat Vex on the Top Deck    [defeat vex]

## Regions
* Banner: Lantern Row
    sign: Old Bakery is on fire. Drive Engine Nine there and spray the Blaze Nest.
* Banner: Maple Heights: Flare Tossers burn houses. Find Dot at Maple School.
* Banner: Glass Mile: Spark Swarms fill Sky Tower. Nell knows about Vex.
* Banner: Gull Docks: Fuel Drums sit on the piers. Vex's hideout is Pier Six.
    sign: The Refinery is ahead. The gate needs the Refinery Pass from Dockmaster Ike.
* Banner: Harbor Refinery: Furnace Brutes guard it. Vex waits on the Top Deck.

## Conversations
### Captain Rosa (Chief of Firehouse Nine and main quest giver, Lantern Row)
  entry [quest refinery_blaze done] -> finale_done
  entry [quest pier_six_hideout done] -> finale
  entry [quest tanks_for_city_hall done] -> sky
  entry [quest the_lookout done] -> van
  entry [quest flares_at_the_diner done] -> lookout
  entry [quest roof_at_maple_school done] -> flares
  entry [default] -> bakery
  bakery: Captain Rosa: Talk to me first at Firehouse Nine, Sam. I give you the Ladder Kit to climb roofs. Then drive to Maple School in Maple Heights. Move, Rookie.
  repeat_bakery: Captain Rosa: Still the same job: drive to the Old Bakery in Lantern Row and soak the Blaze Nest.
  roof: Captain Rosa: Drive to Maple School in Maple Heights. Kids are on the roof. Save them and I'll give you a Ladder Kit.
  ladder: Captain Rosa: Here is your Ladder Kit, Rookie. Now drive to Maple School in Maple Heights and reach the roof.
      {give_item ladder_kit}
  flares: Captain Rosa: Flare Tossers are burning the Corner Diner in Maple Heights. Defeat 3 of them, then defeat the Blaze Nest in Lantern Row. You get Coins.
  lookout: Captain Rosa: Talk to Dot at the Corner Diner. She knows where Vex strikes next. Be kind, Rookie. You get Coins.
  van: Captain Rosa: Vex's Van is near Maple School in Maple Heights. Catch it before it reaches City Hall in Glass Mile. Find the Burnt Note. You earn Coins.
  sky: Captain Rosa: Drive to the Sky Tower in the Glass Mile. Beat the Spark Swarms. That opens the road to Gull Docks.
  finale: Captain Rosa: Drive to the Refinery Gate in Gull Docks. Clear Harbor Refinery, reach the Top Deck and defeat Vex. Come back safe, Rookie.
  finale_done: Captain Rosa: You did it, Sam. The gold helmet is yours. Firehouse Nine is proud.
### Benny (Gear shopkeeper, Lantern Row) sells: Water Tank 20, First Aid Kit 20, Heat Coat 60, Foam Grenade 150, Water Cannon 150, Red Racer 400, Padded Fire Vest 150
  entry [quest tanks_for_city_hall done] -> after
  entry [quest tanks_for_city_hall active] -> repeat
  entry [default] -> first
  first: Benny: Friend, find 4 Water Tanks at Benny's Gear Shop and bring them to City Hall. Coins are your pay.
  shop: Benny: Cheap: Water Tank refills your hose, First Aid Kit heals. Pricey: Heat Coat blocks fireballs, Foam Grenade, Water Cannon, Red Racer is fast, Padded Fire Vest soaks hits.
  repeat: Benny: Friend, gather the 4 Water Tanks here, then take them to City Hall.
  after: Benny: Thanks for the City Hall run, friend. Water Tanks, Heat Coat, Red Racer: all in stock.
### Dockmaster Ike (Harbor boss and second quest giver, Gull Docks)
  entry [quest pier_six_hideout done] -> done
  entry [quest pier_six_hideout active] -> six_repeat
  entry [quest drums_on_the_piers done] -> six
  entry [quest drums_on_the_piers active] -> drums_repeat
  entry [default] -> drums
  drums: Dockmaster Ike: Defeat 4 Fuel Drums on the piers, firefighter. Then clear the docks. I will pay you in Coins. My harbor is burning.
  drums_repeat: Dockmaster Ike: Defeat the Fuel Drums, firefighter, then clear the docks. Come back to me.
  six: Dockmaster Ike: Reach the Pier Six at the Gull Docks, firefighter. Vex hides there. Bring me what you find and you get the Refinery Pass.
  six_repeat: Dockmaster Ike: Go to Pier Six, firefighter. Find the Burnt Note and bring it to me.
  done: Dockmaster Ike: The Refinery Pass is yours, firefighter. The Refinery Gate is ready. Stop Vex.
### Vex (Rival arsonist, Harbor Refinery)
  entry [quest sky_tower_inferno done] -> later
  entry [default] -> first
  first: Vex: Little Hero! I wait in Harbor Refinery. Come and try. The whole city will watch you fail.
  later: Vex: Sky Tower was my warm-up, Little Hero. I am still waiting in Harbor Refinery. Bring your tiny hose.
### Dot (Vex's lookout and choice character, Maple Heights)
  entry [flag chose_hire_dot is] -> after_hire
  entry [flag chose_turn_in_dot is] -> after_turnin
  entry [quest the_lookout active & in_region maple_heights is & flag dot_met is] -> at_tower
  entry [quest the_lookout active] -> first
  entry [default] -> plain
  first: Dot: I'm sorry, Firefighter Sam. Reach the Water Tower in Maple Heights. I'll tell you what Vex plans next. I was Vex's lookout.
  at_tower: Dot: Firefighter Sam, Vex will burn Glass Mile next. I'm sorry I helped. What should happen to me?
  pick: Sam Reyes: Choose what happens to Dot.
      > "Bring Dot to Firehouse Nine to join the crew" {set_flag chose_hire_dot}
      > "Turn Dot in at City Hall for Coins" {set_flag chose_turn_in_dot, give_item coins}
  hired: Dot: Thank you, Firefighter Sam. Talk to Captain Rosa at the Firehouse Nine. I'll warn you in the big fight.
  turned: Dot: I'm sorry, Firefighter Sam. You got Coins for gear. Talk to Captain Rosa at the Firehouse Nine.
  after_hire: Dot: I'm sorry about before, Firefighter Sam. I'm on your side now. Watch for fireballs near Vex.
  after_turnin: Dot: I'm sorry, Firefighter Sam. I won't be there to warn you. Stay safe at the Refinery.
  plain: Dot: I'm sorry, Firefighter Sam. I only know Vex wants Glass Mile to burn.
### Milo (Rookie ally, Lantern Row)
  entry [quest the_lookout done] -> late
  entry [quest bakery_blaze done] -> mid
  entry [default] -> first
  first: Milo: Boss! Talk to Captain Rosa at the Firehouse Nine for your first job. I want to ride along on Engine Nine someday!
  mid: Milo: Head on to Maple Heights next, Boss. A school roof is burning there. Take me with you? Thanks a lot!
  late: Milo: Head on to Glass Mile next, Boss. Vex is heading downtown. I'll guard the firehouse. Thanks a lot!
### Pip (Baker, Lantern Row) sells: Fresh Bread 20
  entry [quest a1_pips_bread_run done] -> after
  entry [quest a1_pips_bread_run active] -> repeat
  entry [default] -> first
  first: Pip: Drive to Firehouse Nine in Lantern Row with my bread, my hero. You get Coins, and the crew eats well.
  shop: Pip: I sell Fresh Bread. It fills you up and heals a little. Bring me hungry firefighters!
  repeat: Pip: The bread still needs a ride to Firehouse Nine in Lantern Row, my hero.
  after: Pip: The crew loved the bread, my hero! Buy a Fresh Bread loaf any time.
### Nell (Taxi driver and informant, Glass Mile)
  entry [quest sky_tower_inferno done] -> late
  entry [default] -> first
  first: Nell: Hon, I saw Dot riding in Vex's van. Vex is hiding near the docks. Head on to the Gull Docks next, once Sky Tower is safe.
  late: Nell: Head on to the Gull Docks next, hon. Talk to Dockmaster Ike. Vex's fires need to leave my routes!
### Mayor June (Civic leader, Glass Mile)
  entry [quest sky_tower_inferno done] -> late
  entry [default] -> first
  first: Mayor June: Firefighter Reyes, Sky Tower is the heart of our city. Please protect it. I trust Captain Rosa, and she trusts you.
  late: Mayor June: Head on to the Gull Docks next, Firefighter Reyes. Dockmaster Ike waits there. The gold helmet will be yours when Vex is stopped.

## Items
- Coins (currency): Earned from rescues and side jobs. Spend them at Benny's Gear Shop.
- Water Tank (ammo): Refills your Fire Hose and Water Cannon. Buy them at Benny's Gear Shop.
- Ladder Kit (ability): Lets you climb to reach people trapped on rooftops.
- Heat Coat (ability): Lets you block and reflect fireballs. Buy it at Benny's Gear Shop.
- First Aid Kit (consumable): Restores your health right away.
- Refinery Pass (key): Opens the Refinery Gate in Gull Docks so you can enter Harbor Refinery.
- Brass Badges (collectible): Hidden around the city.
- Burnt Note (note): Vex wrote: the harbor will burn last. Meet me at Pier Six in Gull Docks.
- Water Cannon (weapon): A stronger spray that charges up. Buy it at Benny's Gear Shop.
- Foam Grenade (weapon): Thrown bomb that smothers fire in one area. Buy it at Benny's Gear Shop.
- Red Racer (vehicle): The fastest engine in town. Buy it at Benny's Gear Shop for Coins.
- Fresh Bread (food): Fills you a little. Pip bakes it fresh every morning.
- Hero Badge (upgrade): Raises your maximum health. Earned by finding all Brass Badges.
- Padded Fire Vest (armor): Soaks up hits while you fight. Buy it at Benny's Gear Shop.
- Rosa's Old Log (note): Captain Rosa's first engine was lost in a fire Vex started. She never talks about it.
- Cab Receipt (note): Nell's receipt: a fare called Dot rode in a heavy van from Maple Heights to Gull Docks.

## Upgrades
- Hero Badge: Find all Brass Badges to gain more health.
- Turnout Gear: Take less damage from fire.

## Bosses
* Vex, The Matchmaker
    intro: I'm Vex, and tonight the whole city watches the Refinery burn. Dodge my fireballs by running sideways!
    phase 1 (aimed_burst, summon, bomb_lob): Fireballs fly straight at you. Keep moving sideways and they miss. Soak my Ember Imps!
    phase 2 (fan, dash_combo, shield_phase): My Blaze Nests make me safe. Soak all 3 to break my shield!
    phase 3 (laser_sweep, rain, enrage): The flame beam sweeps the floor. Run the other way, or block with your Heat Coat!
    defeat: My fire is out and the Refinery is safe. Firehouse Nine wins, Sam Reyes.

## Toasts, banners and hints from rules and quests
- [rule quest_done sky_tower_inferno] banner: Sky Tower is safe. The road to Gull Docks is open.
- [rule enter_region harbor_refinery] banner: Harbor Refinery: find Vex on the Top Deck.
- [rule boss_phase vex] banner: Vex is shielded. Soak the Blaze Nest pylons to break it.
- [bakery_blaze rewards] call: Nice work, Sam. My shop is open. Come buy Water Tanks and better gear.
- [roof_at_maple_school rewards] call: Brave work on that roof. Vex's crew is near the Corner Diner. Go see.
- [flares_at_the_diner rewards] call: Good work. A Flare Tosser dropped a clue. Look for Dot at the Corner Diner.
- [the_lookout rewards] call: Dot talked, did she? Glass Mile is next, Sam. Bring your best hose.
- [van_chase rewards] call: Good driving. Pier Six is on that note. Go see Benny, he has gear for you.
- [tanks_for_city_hall rewards] call: Thank you, Sam. Sky Tower is smoking. Captain Rosa needs you there.
- [sky_tower_inferno rewards] call: Gull Docks is open. Dockmaster Ike is waiting for you there.
- [drums_on_the_piers rewards] call: The piers are safe. Come back when you're ready. I know where Vex hides: Pier Six.
- [pier_six_hideout rewards] call: Take the Refinery Pass. The Refinery Gate is open, and it's on fire.
- [refinery_blaze rewards] win: You defeated Vex on the Top Deck of Harbor Refinery and stopped the fires. Firehouse Nine is proud of you, Sam.
- [refinery_blaze rewards] call: The fire is out. Come to City Hall for your gold helmet.

## Endings
Win: You defeated Vex on the Top Deck of Harbor Refinery and stopped the fires. Firehouse Nine is proud of you, Sam.
Lose: Vex's fire overwhelmed you in Harbor Refinery. Soak the Blaze Nests first, then fight Vex, and try again.

## What the comprehension tester saw
Title screen: "Engine Nine" - Drive Engine Nine across the city, spray down fire creatures and rescue people before the roofs fall.

Goal shown on the title screen: Defeat Vex in Harbor Refinery and stop the fires burning across the city.

Opening lines:
- Vex is starting fires all over the city. Defeat Vex in Harbor Refinery to stop them.
- Start in Lantern Row. Talk to Captain Rosa at the Firehouse Nine.
- Every fire you put out keeps someone from being trapped.

Quest log: (empty)

Map: a mission marker labelled "Captain Rosa: Bakery Blaze".

Your first conversation (with Captain Rosa):
Captain Rosa: Talk to me first at Firehouse Nine, Sam. I give you the Ladder Kit to climb roofs. Then drive to Maple School in Maple Heights. Move, Rookie.

```

