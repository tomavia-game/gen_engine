# Inspect: Canyon Heat

|  |  |
|---|---|
| kind | open world (city) |
| view / render / camera | top / 3d / chase |
| genre (sheet) | city_sandbox |
| open family / size | city / L |
| seed (play page) | 554479978 |
| difficulty / minutes | standard / 40 |
| mature / themes | false / - |
| game / job | jcmhmwi48p4qmgms / fbrd5dnhubzdehgs |
| cost | $2.46 |
| shipped balance | {} |
| tagline | Win street races across a desert city, lose the Highway Patrol, and take the Canyon Cup. |
| goal | Win the Canyon Cup: reach the Cup Canyon and beat Rook Calloway in the race there. |

Prompt: A street racing game with no weapons and no fighting. I am a new driver in a desert canyon town. Win five street races against rival drivers on different routes, earn money to buy faster cars between races, lose the highway patrol when they chase me for speeding, and win the Canyon Cup at the end.

What the build changed:

- The stealth step in "Follow Fitz" became a walk to the Smelter Gate: the playtest could not follow unseen.
- The step "Choose to cover for Fitz or tell Tess" in "Follow Fitz" was removed.
- The step "Drive to Rim Overlook in Red Rock Rim" in "Scout the Rim Road" was removed.
- The way to "Red Rock Rim" no longer waits for a switch or a choice: it opens when you finish "Follow Fitz".
- "Follow Fitz" no longer fails if you are seen.
- "Mill Run" lost its time limit.
- "Scout the Rim Road" lost its time limit.
- You now need 1, not 3, in "Hood Ornament Hunt".

## At a glance

- Verify now, static: ok; 0 errors, 12 warnings, 0 code fixes it would apply.
- Verify now, full: ok; 0 errors, 16 warnings; 14/14 playtests won; balance found {} (shipped {}).
- Plain-text issues: 0.
- World check: 2 issues (seal).
- Mission plan: a winning path; 11 missions on it.
- Assets: 205 slots, 1 generated, 0 missing, 6 flagged (shared 6).

## Verify, static only

697 ms. 

| severity | code | fixed | path | message | hint |
|---|---|---|---|---|---|
| warn | region.layout_beats |  | regions[5].beats | cup_canyon is a top_arena region but none of its beats suit that layout. | Add one of: waves, boss, miniboss, ambush. |
| warn | dialogue.unreachable_node |  | dialogues[0].nodes[2] | Node heat_active of dee_varga_talk is never reached from a start or another node. | Link to "heat_active" from a node's next or a choice, add it as a start, or delete it. |
| warn | dialogue.unreachable_node |  | dialogues[0].nodes[3] | Node hill_offer of dee_varga_talk is never reached from a start or another node. | Link to "hill_offer" from a node's next or a choice, add it as a start, or delete it. |
| warn | dialogue.unreachable_node |  | dialogues[0].nodes[4] | Node hill2 of dee_varga_talk is never reached from a start or another node. | Link to "hill2" from a node's next or a choice, add it as a start, or delete it. |
| warn | flag.never_set |  | rules[4].if[0] | Flag "chose_keep_proof" is checked here but nothing ever sets it. | Add { do: "set_flag", ref: "chose_keep_proof" } to the dialogue choice, rule or quest stage that should set it, or give a switch flag "chose_keep_proof". |
| warn | flag.unused |  | quests[6].rewards[0] | Flag "yard_gate_open" is set but nothing reads it, so it has no effect. | Use it in a dialogue start or choice condition, a gate or a rule, or remove the set_flag. |
| warn | flag.unused |  | quests[7].rewards[0] | Flag "rim_road_open" is set but nothing reads it, so it has no effect. | Use it in a dialogue start or choice condition, a gate or a rule, or remove the set_flag. |
| warn | flag.unused |  | quests[9].rewards[1] | Flag "rim_scouted" is set but nothing reads it, so it has no effect. | Use it in a dialogue start or choice condition, a gate or a rule, or remove the set_flag. |
| warn | flag.unused |  | quests[10].rewards[1] | Flag "cup_road_open" is set but nothing reads it, so it has no effect. | Use it in a dialogue start or choice condition, a gate or a rule, or remove the set_flag. |
| warn | flag.unused |  | quests[11].rewards[0] | Flag "cup_ready" is set but nothing reads it, so it has no effect. | Use it in a dialogue start or choice condition, a gate or a rule, or remove the set_flag. |
| warn | city.property_invalid |  | properties[0].at | Property garage_loft is at dees_garage, a safehouse landmark; places for sale are landmarks of poi kind property. | Set poi: "property" on landmark dees_garage. |
| warn | rule.never_fires |  | rules[4] | Rule proof_choice_cash never fires in any order of play: rule proof_choice_cash must fire (on quest_done the_proof). | Check its trigger (quest_done the_proof) and conditions. |
| info | verify.playtests_skipped |  |  | No playtest stage ran, so ok reflects static checks only. |  |

## Verify, full (re-run now)

11862 ms. Plays with the spec's own numbers and auto-balances again (VerifyOptions takes no balance). 

| seed | skill | outcome | seconds | deaths | quests done | stuck |
|---|---|---|---|---|---|---|
| 554479978 | mid | won | 18.8 | 0 | first_heat |  |
| 554479978 | mid | won | 27.5 | 0 | hill_tour |  |
| 554479978 | mid | won | 74.5 | 0 | sirens_on_the_hill |  |
| 554479978 | mid | won | 80.6 | 0 | night_lights |  |
| 554479978 | mid | won | 12.1 | 0 | lot_day |  |
| 554479978 | mid | won | 53.8 | 0 | follow_fitz |  |
| 554479978 | mid | won | 124.5 | 0 | mill_run |  |
| 554479978 | mid | won | 89.2 | 0 | rim_scout |  |
| 554479978 | mid | won | 141.1 | 0 | switchback |  |
| 554479978 | mid | won | 95.8 | 0 | the_proof |  |
| 554479978 | mid | won | 40.4 | 0 | the_canyon_cup |  |
| 554479978 | mid | won | 16.3 | 0 | a1_hood_ornament_hunt |  |
| 554479978 | mid | won | 65.7 | 0 | a2_night_cab |  |
| 554479978 | mid | won | 23.7 | 0 | a3_juniper_loop |  |

| severity | code | fixed | path | message | hint |
|---|---|---|---|---|---|
| warn | region.layout_beats |  | regions[5].beats | cup_canyon is a top_arena region but none of its beats suit that layout. | Add one of: waves, boss, miniboss, ambush. |
| warn | dialogue.unreachable_node |  | dialogues[0].nodes[2] | Node heat_active of dee_varga_talk is never reached from a start or another node. | Link to "heat_active" from a node's next or a choice, add it as a start, or delete it. |
| warn | dialogue.unreachable_node |  | dialogues[0].nodes[3] | Node hill_offer of dee_varga_talk is never reached from a start or another node. | Link to "hill_offer" from a node's next or a choice, add it as a start, or delete it. |
| warn | dialogue.unreachable_node |  | dialogues[0].nodes[4] | Node hill2 of dee_varga_talk is never reached from a start or another node. | Link to "hill2" from a node's next or a choice, add it as a start, or delete it. |
| warn | flag.never_set |  | rules[4].if[0] | Flag "chose_keep_proof" is checked here but nothing ever sets it. | Add { do: "set_flag", ref: "chose_keep_proof" } to the dialogue choice, rule or quest stage that should set it, or give a switch flag "chose_keep_proof". |
| warn | flag.unused |  | quests[6].rewards[0] | Flag "yard_gate_open" is set but nothing reads it, so it has no effect. | Use it in a dialogue start or choice condition, a gate or a rule, or remove the set_flag. |
| warn | flag.unused |  | quests[7].rewards[0] | Flag "rim_road_open" is set but nothing reads it, so it has no effect. | Use it in a dialogue start or choice condition, a gate or a rule, or remove the set_flag. |
| warn | flag.unused |  | quests[9].rewards[1] | Flag "rim_scouted" is set but nothing reads it, so it has no effect. | Use it in a dialogue start or choice condition, a gate or a rule, or remove the set_flag. |
| warn | flag.unused |  | quests[10].rewards[1] | Flag "cup_road_open" is set but nothing reads it, so it has no effect. | Use it in a dialogue start or choice condition, a gate or a rule, or remove the set_flag. |
| warn | flag.unused |  | quests[11].rewards[0] | Flag "cup_ready" is set but nothing reads it, so it has no effect. | Use it in a dialogue start or choice condition, a gate or a rule, or remove the set_flag. |
| warn | city.property_invalid |  | properties[0].at | Property garage_loft is at dees_garage, a safehouse landmark; places for sale are landmarks of poi kind property. | Set poi: "property" on landmark dees_garage. |
| warn | rule.never_fires |  | rules[4] | Rule proof_choice_cash never fires in any order of play: rule proof_choice_cash must fire (on quest_done the_proof). | Check its trigger (quest_done the_proof) and conditions. |
| warn | world.check |  | regions[0] | The world check flags seal in open: slag_mill_yards reachable with its gates closed at 144,65. | Usually a generator limit; if a playtest also stalls there, simplify the beats of open near that spot. |
| warn | world.check |  | regions[0] | The world check flags seal in open: red_rock_rim reachable with its gates closed at 233,120. | Usually a generator limit; if a playtest also stalls there, simplify the beats of open near that spot. |
| warn | playtest.open_stage_unplayed |  | quests[6].stages[2] | Mission "Follow Fitz" (follow_fitz), stage 3 "Reach Rook's Workshop without being seen" (reach rooks_workshop) passed in the moment it began (seed 554479978): the player never plays it. | Drop the stage, or ask for something the player has not done yet: a talk that is not to the mission's own giver right after taking it, a place the mission has not just been at, a pursuit that is on when the stage begins. |
| warn | playtest.open_stage_unplayed |  | quests[13].stages[3] | Mission "The Canyon Cup" (the_canyon_cup), stage 4 "Reach the Cup Canyon before Rook" (reach cup_canyon) passed in the moment it began (seed 554479978): the player never plays it. | Drop the stage, or ask for something the player has not done yet: a talk that is not to the mission's own giver right after taking it, a place the mission has not just been at, a pursuit that is on when the stage begins. |

## Plain-text issues

_(none)_

## World

buildWorld(spec, 554479978): 53 areas. Checker: issues below.

|  |  |
|---|---|
| size | 320 x 320 |
| districts | 5 |
| pois | 15 |
| poiKinds | {"safehouse":1,"garage":1,"tower":3,"job":2,"race_start":2,"landmark":2,"hangout":1,"station":1,"property":1,"workshop":1} |
| buildings | 503 |
| roads | 353 |
| interiors | 52 |
| climbs | 95 |
| secrets | 97 |

| area | region | view | size | rooms | spawns |
|---|---|---|---|---|---|
| open | saltpan_quarter | top | 320x320 | 0 | object 11, npc 7, vehicle 18, enemy 15 |
| int_dees_garage | saltpan_quarter | top | 14x10 | 0 | npc 1, object 3 |
| int_tesss_diner | neon_strip | top | 18x13 | 0 | npc 1, object 1 |
| int_rooks_workshop | slag_mill_yards | top | 16x12 | 0 | npc 1, object 2 |
| int_b443 | slag_mill_yards | top | 18x17 | 0 |  |
| int_b305 | neon_strip | top | 14x12 | 0 |  |
| int_b213 | juniper_heights | top | 13x9 | 0 |  |
| int_b119 | saltpan_quarter | top | 12x10 | 0 |  |
| int_b84 | saltpan_quarter | top | 14x9 | 0 |  |
| int_b66 | saltpan_quarter | top | 12x9 | 0 |  |
| int_b158 | saltpan_quarter | top | 12x9 | 0 |  |
| int_b47 | saltpan_quarter | top | 12x9 | 0 |  |
| int_b70 | saltpan_quarter | top | 12x9 | 0 |  |
| int_b373 | neon_strip | top | 17x12 | 0 |  |
| int_b100 | saltpan_quarter | top | 12x9 | 0 |  |
| int_b61 | saltpan_quarter | top | 12x9 | 0 |  |
| int_b40 | saltpan_quarter | top | 15x10 | 0 |  |
| int_b393 | neon_strip | top | 16x10 | 0 |  |
| int_b107 | saltpan_quarter | top | 12x9 | 0 |  |
| int_b360 | neon_strip | top | 15x12 | 0 |  |
| int_b436 | neon_strip | top | 12x14 | 0 |  |
| int_b148 | saltpan_quarter | top | 12x9 | 0 |  |
| int_b293 | juniper_heights | top | 12x9 | 0 |  |
| int_b475 | slag_mill_yards | top | 28x15 | 0 |  |
| int_b480 | slag_mill_yards | top | 16x16 | 0 |  |
| int_b5 | saltpan_quarter | top | 12x9 | 0 |  |
| int_b193 | juniper_heights | top | 13x10 | 0 |  |
| int_b12 | saltpan_quarter | top | 12x9 | 0 |  |
| int_b357 | neon_strip | top | 14x12 | 0 |  |
| int_b312 | neon_strip | top | 13x14 | 0 |  |
| int_b465 | slag_mill_yards | top | 24x17 | 0 |  |
| int_b431 | neon_strip | top | 14x10 | 0 |  |
| int_b344 | neon_strip | top | 13x11 | 0 |  |
| int_b402 | neon_strip | top | 13x10 | 0 |  |
| int_b170 | saltpan_quarter | top | 12x10 | 0 |  |
| int_b361 | neon_strip | top | 13x10 | 0 |  |
| int_b333 | neon_strip | top | 13x11 | 0 |  |
| int_b181 | saltpan_quarter | top | 12x9 | 0 |  |
| int_b352 | neon_strip | top | 12x10 | 0 |  |
| int_b368 | neon_strip | top | 17x11 | 0 |  |
| int_b85 | saltpan_quarter | top | 12x9 | 0 |  |
| int_b59 | saltpan_quarter | top | 15x9 | 0 |  |
| int_b377 | neon_strip | top | 21x10 | 0 |  |
| int_b185 | saltpan_quarter | top | 12x9 | 0 |  |
| int_b380 | neon_strip | top | 14x11 | 0 |  |
| int_b215 | juniper_heights | top | 12x10 | 0 |  |
| int_b145 | saltpan_quarter | top | 12x9 | 0 |  |
| int_b82 | saltpan_quarter | top | 12x9 | 0 |  |
| int_b273 | juniper_heights | top | 13x9 | 0 |  |
| int_b60 | saltpan_quarter | top | 12x9 | 0 |  |
| int_b469 | slag_mill_yards | top | 28x15 | 0 |  |
| int_b67 | saltpan_quarter | top | 12x9 | 0 |  |
| cup_canyon | cup_canyon | top | 74x74 | 1 | object 3, enemy 31 |

World checker issues:

| area | kind | what |
|---|---|---|
| open | seal | slag_mill_yards reachable with its gates closed at 144,65 |
| open | seal | red_rock_rim reachable with its gates closed at 233,120 |

Open-world reach: 43076 tiles reachable with every gate closed, 70092 with gates opened.

## Districts

| region | layout / biome | difficulty | connections (gate) | enemies (weight) | boss | landmarks | district |
|---|---|---|---|---|---|---|---|
| Saltpan Quarter (saltpan_quarter) START | top_open / city | 1 | juniper_heights |  |  | dees_garage, guss_car_lot, old_water_tower, parcel_run | oldtown, density 2, traffic 2, peds 2 |
| Juniper Heights (juniper_heights) | top_open / suburbs | 3 | saltpan_quarter, neon_strip | patrol_officer 3 |  | cul_de_sac_start, juniper_park_fountain | residential, density 2, traffic 2, peds 2 |
| Neon Strip (neon_strip) | top_open / downtown | 4 | juniper_heights, slag_mill_yards [key yard_gate_card] | patrol_interceptor 3 night, patrol_officer 2 |  | tesss_diner, patrol_station, glass_tower, cab_rank, diner_flat | downtown, density 4, traffic 4, peds 4 |
| Slag Mill Yards (slag_mill_yards) | top_open / factory | 6 | neon_strip, red_rock_rim [quest follow_fitz] | yard_watchman 4 night, patrol_officer 1.5, patrol_interceptor 1 |  | smelter_gate, rooks_workshop | industrial, density 3, traffic 2, peds 1, turf rim_racers |
| Red Rock Rim (red_rock_rim) | top_open / mountain | 7 | slag_mill_yards, cup_canyon [key cup_entry_pass] | roadblock_trooper 3, patrol_spotter 2 night, patrol_interceptor 1.5 |  | rim_overlook, switchback_start | highlands, density 1, traffic 1, peds 0, turf rim_racers |
| Cup Canyon (cup_canyon) | top_arena / desert | 8 | red_rock_rim | patrol_interceptor 3, patrol_spotter 2, roadblock_trooper 2 |  | cup_finish_arch, canyon_grandstand |  |

## Missions and quests

Mission plan: won (paced); order: first_heat > hill_tour > sirens_on_the_hill > night_lights > lot_day > follow_fitz > mill_run > rim_scout > switchback > the_proof > the_canyon_cup.

### First Heat (first_heat)

story mission, act 1, from Dee Varga, reward tier 2, rep street_racing_club +1. Race Pip Moreno from Dee's Garage to the Old Water Tower in Saltpan Quarter. Dee pays you prize Cash.

| # | objective | stage text (model) | engine instruction | target | timer | fail |
|---|---|---|---|---|---|---|
| 1 | drive  -> old_water_tower | Drive the Rust Runner to the Old Water Tower | Drive to the Old Water Tower in the Saltpan Quarter. Get in a vehicle first. | the Old Water Tower (open 200,200) |  |  |
| 2 | race dees_garage -> old_water_tower x4 | Race Pip Moreno to the Old Water Tower | Race to checkpoint 1 of 4. | checkpoint 1 (open 181,182) | 3 | time_out |
| 3 | talk dee_varga | Talk to Dee Varga at Dee's Garage | Talk to Dee Varga in Dee's Garage in the Saltpan Quarter. | Dee's Garage (open 181,200) |  |  |

### Hill Tour (hill_tour)

story mission, act 1, from Dee Varga, reward tier 1, requires quest first_heat. Drive to Juniper Park Fountain in Juniper Heights and meet Marisol Cruz and Lolo Baez. You learn the hill route.

| # | objective | stage text (model) | engine instruction | target | timer | fail |
|---|---|---|---|---|---|---|
| 1 | drive  -> juniper_park_fountain | Drive to Juniper Park Fountain in Juniper Heights | Drive to Juniper Park Fountain in Juniper Heights. Get in a vehicle first. | Juniper Park Fountain (open 123,255) |  |  |
| 2 | talk lolo_baez | Talk to Lolo Baez at Juniper Park Fountain | Talk to Lolo Baez at Juniper Park Fountain in Juniper Heights. | Lolo Baez (open 123,255) |  |  |
| 3 | talk marisol_cruz | Talk to Marisol Cruz at the Cul-de-Sac Start | Talk to Marisol Cruz at Cul-de-Sac Start in Juniper Heights. | Marisol Cruz (open 103,200) |  |  |

### Sirens on the Hill (sirens_on_the_hill)

story mission, act 1, from Marisol Cruz, reward tier 3, requires quest hill_tour, rep street_racing_club +1, highway_patrol -1. Race Marisol Cruz from Cul-de-Sac Start, lose the Highway Patrol halfway, then finish. You win race two and Cash.

| # | objective | stage text (model) | engine instruction | target | timer | fail |
|---|---|---|---|---|---|---|
| 1 | race cul_de_sac_start -> juniper_park_fountain x4 | Race Marisol to Juniper Park Fountain | Race to checkpoint 1 of 4. | checkpoint 1 (open 129,246) | 3 | time_out |
| 2 | escape | Lose the Highway Patrol | Lose the Highway Patrol: get out of sight and leave the search circle. |  |  | wanted 3 |
| 3 | drive  -> juniper_park_fountain | Drive to Juniper Park Fountain to finish the race | Drive to Juniper Park Fountain in Juniper Heights. Get in a vehicle first. | Juniper Park Fountain (open 123,255) | 3 | time_out |
| 4 | talk marisol_cruz | Talk to Marisol Cruz at the Cul-de-Sac Start | Talk to Marisol Cruz at Cul-de-Sac Start in Juniper Heights. | Marisol Cruz (open 103,200) |  |  |

### Hood Ornament Hunt (a1_hood_ornament_hunt)

side mission, act 1, from Dee Varga, reward tier 2, requires quest first_heat. Find Chrome Hood Ornaments hidden around town and bring them to Dee at Dee's Garage. Dee pays Cash for the set.

| # | objective | stage text (model) | engine instruction | target | timer | fail |
|---|---|---|---|---|---|---|
| 1 | discover collectible | Find a Chrome Hood Ornaments | Pick up the Chrome Hood Ornaments in the Saltpan Quarter. | the Chrome Hood Ornaments (open 181,231) |  |  |
| 2 | talk dee_varga | Talk to Dee Varga at Dee's Garage | Talk to Dee Varga in Dee's Garage in the Saltpan Quarter. | Dee's Garage (open 181,200) |  |  |

### Night Lights (night_lights)

story mission, act 2, from Tess Ramos, reward tier 3, requires quest sirens_on_the_hill, rep street_racing_club +2. Talk to Tess Ramos at Tess's Diner in Neon Strip. Win her night race to the Glass Tower, then lose the Highway Patrol. Tess pays you Cash.

| # | objective | stage text (model) | engine instruction | target | timer | fail |
|---|---|---|---|---|---|---|
| 1 | talk tess_ramos | Talk to Tess Ramos at Tess's Diner | Talk to Tess Ramos in Tess's Diner in Neon Strip. | Tess's Diner (open 148,137) |  |  |
| 2 | race tesss_diner -> glass_tower x6 | Race from Tess's Diner to Glass Tower | Race to checkpoint 1 of 6. | checkpoint 1 (open 124,165) | 3 | time_out |
| 3 | escape | Lose the Highway Patrol near the Patrol Station | Lose the Highway Patrol: get out of sight and leave the search circle. |  |  |  |
| 4 | drive  -> tesss_diner | Drive back to Tess's Diner | Drive to Tess's Diner in Neon Strip. Get in a vehicle first. | Tess's Diner (open 148,138) |  |  |

### Lot Day (lot_day)

story mission, act 2, from Gus Ortega, reward tier 1, requires quest night_lights, rep street_racing_club +1. Buy the Dune Dart at Gus's Car Lot in Saltpan Quarter with your winnings. Gus also sells Cold Sodas.

| # | objective | stage text (model) | engine instruction | target | timer | fail |
|---|---|---|---|---|---|---|
| 1 | collect dune_dart | Buy the Dune Dart at Gus's Car Lot | Talk to Dee Varga in Dee's Garage in the Saltpan Quarter. | Dee's Garage (open 181,200) |  |  |

### Follow Fitz (follow_fitz)

story mission, act 2, from Tess Ramos, reward tier 2, requires quest lot_day, rep street_racing_club +1. Tail Fitz Harlan to Smelter Gate, then sneak to Rook's Workshop in Slag Mill Yards and take the Yard Gate Card. You earn Cash.

| # | objective | stage text (model) | engine instruction | target | timer | fail |
|---|---|---|---|---|---|---|
| 1 | reach smelter_gate | Reach the Smelter Gate in the Slag Mill Yards | Reach the Smelter Gate in the Slag Mill Yards. | the Smelter Gate (open 150,69) |  |  |
| 2 | talk fitz_harlan | Talk to Fitz Harlan at Rook's Workshop | Talk to Fitz Harlan in Rook's Workshop in the Slag Mill Yards. | Rook's Workshop (open 192,104) |  |  |
| 3 | reach rooks_workshop | Reach Rook's Workshop without being seen | Reach Rook's Workshop in the Slag Mill Yards. | Rook's Workshop (open 192,104) |  | spotted rim_racers |

### Mill Run (mill_run)

story mission, act 2, from Dee Varga, reward tier 4, requires quest follow_fitz, rep street_racing_club +2. Race through the smelter lanes of Slag Mill Yards to Rook's Workshop and lose the patrol. Winning opens the road to Red Rock Rim. Dee pays you.

| # | objective | stage text (model) | engine instruction | target | timer | fail |
|---|---|---|---|---|---|---|
| 1 | race smelter_gate -> rooks_workshop x6 | Race to Rook's Workshop in the Slag Mill Yards | Race to checkpoint 1 of 6. | checkpoint 1 (open 183,99) |  |  |
| 2 | escape | Lose the Highway Patrol in Slag Mill Yards | Lose the Highway Patrol: get out of sight and leave the search circle. |  |  |  |
| 3 | drive  -> smelter_gate | Drive back to Smelter Gate | Drive to the Smelter Gate in the Slag Mill Yards. Get in a vehicle first. | the Smelter Gate (open 150,69) |  |  |

### Night Cab (a2_night_cab)

activity mission, act 2, from place tesss_diner, reward tier 2, repeatable, requires quest night_lights. Drive 2 fares from the Cab Rank around the Neon Strip, then return to Tess's Diner. You earn Cash each time.

| # | objective | stage text (model) | engine instruction | target | timer | fail |
|---|---|---|---|---|---|---|
| 1 | job night_fares x2 | Finish 2 runs for Night Fares | Go to Cab Rank in Neon Strip to start Night Fares (0 of 2). | Cab Rank (open 112,168) |  |  |
| 2 | drive  -> tesss_diner | Drive back to Tess's Diner | Drive to Tess's Diner in Neon Strip. Get in a vehicle first. | Tess's Diner (open 148,138) |  |  |

### Scout the Rim Road (rim_scout)

story mission, act 3, from Dee Varga, reward tier 2, requires quest follow_fitz, rep street_racing_club +1. Find the Torn Route Map in Slag Mill Yards and bring it to Dee Varga at Dee's Garage. It opens the road to Red Rock Rim. Dee pays you.

| # | objective | stage text (model) | engine instruction | target | timer | fail |
|---|---|---|---|---|---|---|
| 1 | talk dee_varga | Talk to Dee Varga at Dee's Garage | Talk to Dee Varga in Dee's Garage in the Saltpan Quarter. | Dee's Garage (open 181,200) |  |  |
| 2 | collect torn_route_map | Find the Torn Route Map at Smelter Gate | Pick up a Torn Route Map in the Slag Mill Yards. | a Torn Route Map (open 150,69) |  |  |
| 3 | deliver torn_route_map -> dee_varga | Bring the Torn Route Map to Dee Varga at Dee's Garage | Bring a Torn Route Map to Dee Varga in Dee's Garage in the Saltpan Quarter. | Dee's Garage (open 181,200) |  |  |

### Beat Kit on Switchback (switchback)

story mission, act 3, from Kit Arno, reward tier 3, requires quest rim_scout, rep rim_racers +1. Race Kit Arno from Switchback Start past roadblocks and spotters, lose the patrol, and win the Cup Entry Pass for Cup Canyon.

| # | objective | stage text (model) | engine instruction | target | timer | fail |
|---|---|---|---|---|---|---|
| 1 | race switchback_start -> rim_overlook x6 | Race Kit through 6 gates to Rim Overlook | Race to checkpoint 1 of 6. | checkpoint 1 (open 239,184) | 3 | time_out |
| 2 | escape | Lose the Highway Patrol on the Rim | Lose the Highway Patrol: get out of sight and leave the search circle. |  |  |  |
| 3 | drive  -> rim_overlook | Drive to Rim Overlook in Red Rock Rim | Drive to Rim Overlook in Red Rock Rim. Get in a vehicle first. | Rim Overlook (open 232,163) | 3 | time_out |

### Tess's Proof (the_proof)

story mission, act 3, from Tess Ramos, reward tier 2, requires quest switchback, rep street_racing_club +1. Talk to Tess Ramos at Tess's Diner in Neon Strip. She has proof that Rook rigs the Cup. Then reach the Canyon Grandstand in Cup Canyon.

| # | objective | stage text (model) | engine instruction | target | timer | fail |
|---|---|---|---|---|---|---|
| 1 | talk tess_ramos | Choose what to do with Tess's proof | Talk to Tess Ramos in Tess's Diner in Neon Strip. | Tess's Diner (open 148,137) |  |  |
| 2 | reach canyon_grandstand | Reach Canyon Grandstand in Cup Canyon | Reach Canyon Grandstand in the south of the Cup Canyon. Its entrance is in Red Rock Rim. | the way to the Cup Canyon (open 232,162) |  |  |

### Juniper Loop (a3_juniper_loop)

activity mission, act 3, from place cul_de_sac_start, reward tier 2, repeatable, requires quest rim_scout. Race again from Cul-de-Sac Start through 5 gates to Juniper Park Fountain. Pays Cash every win.

| # | objective | stage text (model) | engine instruction | target | timer | fail |
|---|---|---|---|---|---|---|
| 1 | race cul_de_sac_start -> juniper_park_fountain x5 | Race to Juniper Park Fountain through 5 gates | Race to checkpoint 1 of 5. | checkpoint 1 (open 123,255) | 3 | time_out |

### The Canyon Cup (the_canyon_cup)

finale mission, act 3, from place canyon_grandstand, reward tier 5, requires quest the_proof, rep street_racing_club +3. Talk to Rook Calloway at Rim Overlook in Red Rock Rim. Then race him into Cup Canyon, lose the patrol, and reach the Cup Canyon first.

| # | objective | stage text (model) | engine instruction | target | timer | fail |
|---|---|---|---|---|---|---|
| 1 | talk rook_calloway | Talk to Rook Calloway at the Rim Overlook | Talk to Rook Calloway at Rim Overlook in Red Rock Rim. | Rook Calloway (open 233,162) |  |  |
| 2 | reach cup_canyon | Race Rook through 8 gates in Cup Canyon | Reach the Cup Canyon. Its entrance is in Red Rock Rim. | the way to the Cup Canyon (open 232,162) |  |  |
| 3 | escape | Lose the Highway Patrol in Cup Canyon | Lose the Highway Patrol: get out of sight and leave the search circle. |  |  |  |
| 4 | reach cup_canyon | Reach the Cup Canyon before Rook | Reach the Cup Canyon. Its entrance is in Red Rock Rim. | the way to the Cup Canyon (open 232,162) |  |  |

## Bosses

_(none)_

## Enemies

| enemy | archetype | toughness / speed / power | element | faction | regions |
|---|---|---|---|---|---|
| Patrol Officer (patrol_officer) | chaser | 2 / 3 / 1 | none | highway_patrol | juniper_heights, neon_strip, slag_mill_yards |
| Patrol Interceptor (patrol_interceptor) | charger | 3 / 4 / 1 | none | highway_patrol | neon_strip, slag_mill_yards, red_rock_rim, cup_canyon |
| Yard Watchman (yard_watchman) | guard | 3 / 2 / 1 | none | rim_racers | slag_mill_yards |
| Roadblock Trooper (roadblock_trooper) | guard | 3 / 2 / 2 | none | highway_patrol | red_rock_rim, cup_canyon |
| Patrol Spotter (patrol_spotter) | sniper | 2 / 1 / 1 | none | highway_patrol | red_rock_rim, cup_canyon |

## People

| npc | role | region | dialogue | shop | gives missions |
|---|---|---|---|---|---|
| Dee Varga (dee_varga) | mentor and main giver | Saltpan Quarter | dee_varga_talk |  | first_heat, hill_tour, a1_hood_ornament_hunt, mill_run, rim_scout |
| Gus Ortega (gus_ortega) | shopkeeper | Saltpan Quarter | gus_ortega_talk | cold_soda 20, dune_dart 20, padded_racing_vest 150 | lot_day |
| Tess Ramos (tess_ramos) | second giver | Neon Strip | tess_ramos_talk |  | night_lights, follow_fitz, the_proof |
| Rook Calloway (rook_calloway) | rival | Red Rock Rim | rook_calloway_talk |  |  |
| Pip Moreno (pip_moreno) | first rival driver | Saltpan Quarter | pip_talk |  |  |
| Marisol Cruz (marisol_cruz) | rival driver | Juniper Heights | marisol_cruz_talk |  | sirens_on_the_hill |
| Lolo Baez (lolo_baez) | informant | Juniper Heights | lolo_talk |  |  |
| Fitz Harlan (fitz_harlan) | Rook's mechanic, can be saved | Slag Mill Yards | fitz_talk |  |  |
| Ada Ross (ada_ross) | patrol sergeant | Neon Strip | ada_talk |  |  |
| Kit Arno (kit_arno) | rival driver | Red Rock Rim | kit_talk |  | switchback |

## Assets

205 slots, 1 generated, 0 missing, 6 flagged (shared 6). Library manifest: library/manifest.json of this checkout. "text" is the pipeline's relevance of the asset to the slot's look tags (below 2 counts as poor); "best" the library's best by text alone.

### Flagged slots

| slot | for | asset | source | hue | text | best | flags |
|---|---|---|---|---|---|---|---|
| enemy:patrol_officer | Patrol Officer | enm_m_patrol_officer (Patrol Officer) | library |  | 17.5 | enm_m_patrol_officer 17.5 | shared with enemy:patrol_interceptor |
| enemy:patrol_interceptor | Patrol Interceptor | enm_m_patrol_officer (Patrol Officer) | library |  | 18.6 | enm_m_patrol_officer 18.6 | shared with enemy:patrol_officer |
| npc:dee_varga | Dee Varga | chr_fb_race_mechanic (Race Mechanic) | library |  | 10.1 | chr_m_mechanic 13.3 | shared with ped:ped_mechanic |
| npc:lolo_baez | Lolo Baez | chr_m_dockworker (Dockworker) | library |  | 6.4 | chr_m_dockworker 6.4 | shared with ped:ped_night_out |
| ped:ped_mechanic | ped_mechanic | chr_fb_race_mechanic (Race Mechanic) | library |  | 15.2 | chr_fb_race_mechanic 15.2 | shared with npc:dee_varga |
| ped:ped_night_out | ped_night_out | chr_m_dockworker (Dockworker) | library |  | 5.2 | chr_m_dockworker 5.2 | shared with npc:lolo_baez |

### Other entity slots

| slot | for | asset | source | hue | text |
|---|---|---|---|---|---|
| player | Remy Sol | chr_m_driver (Getaway Driver) | library |  | 7.5 |
| enemy:yard_watchman | Yard Watchman | gen:enemy:yard_watchman (night guard in grey coveralls, yellow hard hat, big flashlig) | generated |  |  |
| enemy:roadblock_trooper | Roadblock Trooper | enm_posse_deputy (Posse Deputy) | library |  | 6.1 |
| enemy:patrol_spotter | Patrol Spotter | enm_m_patrol_officer (Patrol Officer) | library | -120 | 3.1 |
| npc:gus_ortega | Gus Ortega | chr_m_clerk (Clerk) | library |  | 6.8 |
| npc:tess_ramos | Tess Ramos | chr_fb_club_goer (Club Goer) | library |  | 9.6 |
| npc:rook_calloway | Rook Calloway | chr_fb_rival_driver (Rival Driver) | library |  | 5.7 |
| npc:pip_moreno | Pip Moreno | chr_fb_night_clubber (Night Clubber) | library |  | 5.2 |
| npc:marisol_cruz | Marisol Cruz | chr_fb_ranch_hand (Ranch Hand) | library |  | 6.4 |
| npc:fitz_harlan | Fitz Harlan | chr_m_mechanic (Old Mechanic) | library |  | 3.2 |
| npc:ada_ross | Ada Ross | chr_fb_security_chief (Security Chief) | library |  | 9.8 |
| npc:kit_arno | Kit Arno | chr_fb_trapper (Trapper) | library |  | 6.6 |
| item:cash | Cash | itm_banknote_stack (Banknote Stack) | library |  | 7.2 |
| item:rust_runner | Rust Runner | itm_car_keys_red (Car Keys Red) | library |  | 6.1 |
| item:dune_dart | Dune Dart | itm_car_keys_plain (Car Keys Plain) | library |  | 5.1 |
| item:yard_gate_card | Yard Gate Card | itm_trading_card (Trading Card) | library |  | 5.6 |
| item:cup_entry_pass | Cup Entry Pass | itm_ticket (Ticket) | library |  | 6.5 |
| item:cold_soda | Cold Soda | itm_soda_cup (Soda Cup) | library |  | 9.1 |
| item:chrome_hood_ornaments | Chrome Hood Ornaments | itm_badge (Badge) | library |  | 8.5 |
| item:torn_route_map | Torn Route Map | itm_map_scrap (Map Scrap) | library |  | 11.6 |
| item:padded_racing_vest | Padded Racing Vest | itm_padded_vest (Padded Vest) | library |  | 16 |
| item:greasy_receipt | Greasy Receipt | itm_folded_note (Folded Note) | library |  | 16.6 |
| item:patrol_radio_log | Patrol Radio Log | itm_folded_note (Folded Note) | library |  | 15.2 |
| vehicle:rust_runner | Rust Runner | veh_fb_rust_pickup (Rust Pickup) | library |  | 9.6 |
| vehicle:dune_dart | Dune Dart | veh_fb_dune_buggy (Dune Buggy) | library |  | 10.8 |
| vehicle:town_hatchback | Town Hatchback | veh_hatchback (Compact Hatchback) | library | 139 | 6.6 |
| vehicle:gravel_hauler | Gravel Hauler | veh_pickup (Pickup Truck) | library |  | 6.4 |
| vehicle:patrol_cruiser | Patrol Cruiser | veh_police_cruiser (Police Cruiser) | library |  | 11.7 |
| vehicle:sand_scooter | Sand Scooter | veh_scooter (Motor Scooter) | library |  | 10.4 |
| vehicle:_wreck_car | _wreck_car | veh_wreck_car_dirs (Burnt Car Hulk) | library |  |  |
| vehicle:_wreck_heavy | _wreck_heavy | veh_wreck_truck_dirs (Burnt Truck Hulk) | library |  |  |
| vehicle:_wreck_bike | _wreck_bike | veh_wreck_bike_dirs (Burnt Bike Hulk) | library |  |  |
| ped:ped_shopper | ped_shopper | chr_m_tourist (Tourist) | library |  | 4.7 |

### World slots (166 unflagged)

| slot | asset | alts |
|---|---|---|
| portrait:player | chr_m_driver (Getaway Driver) | 0 |
| proj:patrol_spotter | prj_bullet_tracer (Bullet Tracer) | 3 |
| portrait:dee_varga | chr_fb_race_mechanic (Race Mechanic) | 0 |
| portrait:gus_ortega | chr_m_clerk (Clerk) | 0 |
| portrait:tess_ramos | chr_fb_club_goer (Club Goer) | 0 |
| portrait:rook_calloway | chr_fb_rival_driver (Rival Driver) | 0 |
| portrait:pip_moreno | chr_fb_night_clubber (Night Clubber) | 0 |
| portrait:marisol_cruz | chr_fb_ranch_hand (Ranch Hand) | 0 |
| portrait:lolo_baez | chr_m_dockworker (Dockworker) | 0 |
| portrait:fitz_harlan | chr_m_mechanic (Old Mechanic) | 0 |
| portrait:ada_ross | chr_fb_security_chief (Security Chief) | 0 |
| portrait:kit_arno | chr_fb_trapper (Trapper) | 0 |
| object:home_safehouse | prop_poi_brick_row_house (Brick Row House) | 1 |
| objtype:safehouse:city | prop_safehouse_door (Safehouse Door) | 1 |
| object:dees_garage_bay | prop_garage_bay (Garage Bay) | 2 |
| objtype:garage:city | prop_garage_bay (Garage Bay) | 2 |
| object:start_car_pickup | obj_pickup_tech (Metal Pickup) | 0 |
| objtype:pickup:city | obj_pickup_tech (Metal Pickup) | 0 |
| object:road_sign_start | prop_city_street_sign (Street Sign) | 2 |
| objtype:sign:city | obj_sign_tech (Metal Sign) | 2 |
| object:hood_ornament_a | obj_pickup_tech (Metal Pickup) | 0 |
| object:hood_ornament_b | obj_pickup_crypt (Bone Pickup) | 2 |
| objtype:pickup:suburbs | obj_pickup_crypt (Bone Pickup) | 2 |
| object:route_map_note | obj_pickup_tech (Metal Pickup) | 0 |
| objtype:pickup:factory | obj_pickup_tech (Metal Pickup) | 0 |
| object:patrol_garage | prop_garage_bay (Garage Bay) | 2 |
| objtype:garage:downtown | prop_garage_bay (Garage Bay) | 2 |
| object:yard_gate_door | obj_door_tech (Metal Door) | 0 |
| objtype:door:factory | obj_door_tech (Metal Door) | 0 |
| object:yard_card_chest | obj_chest_tech (Metal Chest) | 0 |
| objtype:chest:factory | obj_chest_tech (Metal Chest) | 0 |
| object:cup_pass_chest | obj_chest_wood (Wood Chest) | 0 |
| objtype:chest:mountain | obj_chest_wood (Wood Chest) | 0 |
| object:cup_canyon_portal | obj_portal_wood (Wood Portal) | 0 |
| objtype:portal:mountain | obj_portal_wood (Wood Portal) | 0 |
| object:cup_gate_a | prop_race_gate (Race Gate) | 0 |
| objtype:race_gate:desert | prop_race_gate (Race Gate) | 0 |
| object:cup_finish_gate | prop_race_gate (Race Gate) | 0 |
| poi:safehouse:city | prop_poi_brick_row_house (Brick Row House) | 0 |
| landmark:dees_garage | prop_poi_brick_row_house (Brick Row House) | 10 |
| poi:garage:city | prop_poi_body_shop (Body Shop) | 0 |
| landmark:guss_car_lot | prop_poi_body_shop (Body Shop) | 9 |
| poi:tower:city | prop_poi_office_tower_entrance (Office Tower Entrance) | 2 |
| landmark:old_water_tower | prop_poi_office_tower_entrance (Office Tower Entrance) | 10 |
| poi:job:city | prop_poi_courier_depot (Courier Depot) | 1 |
| landmark:parcel_run | prop_poi_courier_depot (Courier Depot) | 8 |
| terrain:city:road | tex_city_road (City Road) | 0 |
| terrain:city:marking | tex_city_marking (City Lane Marking) | 0 |
| terrain:city:sidewalk | tex_city_sidewalk (City Sidewalk) | 0 |
| terrain:city:facade | tex_fb_facade_old_town_brick (Old Town Brick Facade) | 5 |
| terrain:city:roof | tex_city_roof (City Roof) | 0 |
| poi:race_start:suburbs | prop_poi_start_gantry (Start Gantry) | 0 |
| landmark:cul_de_sac_start | prop_poi_start_gantry (Start Gantry) | 7 |
| poi:landmark:suburbs | prop_poi_plaza_fountain (Plaza Fountain) | 11 |
| landmark:juniper_park_fountain | prop_poi_plaza_fountain (Plaza Fountain) | 6 |
| terrain:suburbs:road | tex_suburbs_road (Suburbs Road) | 0 |
| terrain:suburbs:marking | tex_suburbs_marking (Suburbs Lane Marking) | 0 |
| terrain:suburbs:sidewalk | tex_suburbs_sidewalk (Suburbs Sidewalk) | 0 |
| terrain:suburbs:facade | tex_fb_facade_suburb_siding (Suburb Siding Facade) | 3 |
| terrain:suburbs:roof | tex_suburbs_roof (Suburbs Roof) | 0 |
| poi:hangout:downtown | prop_poi_corner_bar (Corner Bar) | 2 |
| landmark:tesss_diner | prop_diner (Diner) | 10 |
| poi:station:downtown | prop_poi_precinct_house (Precinct House) | 0 |
| landmark:patrol_station | prop_poi_precinct_house (Precinct House) | 7 |
| poi:tower:downtown | prop_poi_office_tower_entrance (Office Tower Entrance) | 2 |
| landmark:glass_tower | prop_poi_office_tower_entrance (Office Tower Entrance) | 10 |
| poi:job:downtown | prop_poi_taxi_rank (Taxi Rank) | 1 |
| landmark:cab_rank | prop_poi_taxi_rank (Taxi Rank) | 8 |
| poi:property:downtown | prop_poi_apartment_block (Apartment Block) | 0 |
| landmark:diner_flat | prop_poi_apartment_block (Apartment Block) | 8 |
| terrain:downtown:road | tex_downtown_road (Downtown Road) | 0 |
| terrain:downtown:marking | tex_downtown_marking (Downtown Lane Marking) | 0 |
| terrain:downtown:sidewalk | tex_downtown_sidewalk (Downtown Sidewalk) | 0 |
| terrain:downtown:facade | tex_fb_facade_downtown_office (Downtown Office Facade) | 8 |
| terrain:downtown:roof | tex_downtown_roof (Downtown Roof) | 0 |
| poi:landmark:factory | prop_giant_clock_face (Giant Clock Face) | 11 |
| landmark:smelter_gate | prop_giant_clock_face (Giant Clock Face) | 5 |
| poi:workshop:factory | prop_poi_maker_garage (Maker Garage) | 0 |
| landmark:rooks_workshop | prop_poi_maker_garage (Maker Garage) | 8 |
| terrain:factory:road | tex_fb_factory_road (Factory Road) | 0 |
| terrain:factory:marking | tex_fb_factory_marking (Factory Lane Marking) | 0 |
| terrain:factory:sidewalk | tex_fb_factory_sidewalk (Factory Sidewalk) | 0 |
| terrain:factory:facade | tex_fb_facade_factory_brick (Factory Brick Facade) | 2 |
| terrain:factory:roof | tex_fb_factory_roof (Factory Roof) | 0 |
| poi:tower:mountain | prop_poi_radio_tower (Radio Tower) | 2 |
| landmark:rim_overlook | prop_poi_stone_beacon_tower (Stone Beacon Tower) | 9 |
| poi:race_start:mountain | prop_poi_start_gantry (Start Gantry) | 0 |
| landmark:switchback_start | prop_race_start_arch (Race Start Arch) | 5 |
| terrain:mountain:road | tex_road_gravel_track (Gravel Track) | 0 |
| terrain:mountain:facade | tex_fb_facade_mountain_stone (Mountain Stone Facade) | 1 |
| terrain:mountain:roof | tex_fb_mountain_roof (Mountain Roof) | 0 |
| backdrop:city:far | bg_city_far (City Far Layer) | 0 |
| backdrop:city:mid | bg_city_mid (City Mid Layer) | 0 |
| backdrop:city:near | bg_city_near (City Near Layer) | 0 |
| backdrop:desert:far | bg_desert_far (Desert Far Layer) | 0 |
| backdrop:desert:mid | bg_desert_mid (Desert Mid Layer) | 0 |
| backdrop:desert:near | bg_desert_near (Desert Near Layer) | 0 |
| backdrop:downtown:far | bg_downtown_far (Downtown Far Layer) | 0 |
| backdrop:downtown:mid | bg_downtown_mid (Downtown Mid Layer) | 0 |
| backdrop:downtown:near | bg_downtown_near (Downtown Near Layer) | 0 |
| backdrop:factory:far | bg_factory_far (Factory Far Layer) | 0 |
| backdrop:factory:mid | bg_factory_mid (Factory Mid Layer) | 0 |
| backdrop:factory:near | bg_factory_near (Factory Near Layer) | 0 |
| backdrop:suburbs:far | bg_suburbs_far (Suburbs Far Layer) | 0 |
| backdrop:suburbs:mid | bg_suburbs_mid (Suburbs Mid Layer) | 0 |
| backdrop:suburbs:near | bg_suburbs_near (Suburbs Near Layer) | 0 |
| landmark:canyon_grandstand | prop_poi_outlaw_hideout (Outlaw Hideout) | 11 |
| landmark:cup_finish_arch | prop_desert_sandstone_ruin (Sandstone Ruin) | 0 |
| objtype:chest:city | obj_chest_tech (Metal Chest) | 0 |
| objtype:door:city | obj_door_tech (Metal Door) | 1 |
| objtype:door:desert | obj_door_wood (Wood Door) | 0 |
| prop:city:container | prop_city_cardboard_boxes (Cardboard Boxes) | 3 |
| prop:city:furniture | prop_city_cafe_table (Cafe Table) | 3 |
| prop:city:furniture:home | prop_fridge (Fridge) | 3 |
| prop:city:light | prop_city_gas_lamp (Gas Lamp) | 3 |
| prop:city:sign | prop_city_street_sign (Street Sign) | 1 |
| prop:city:structure | prop_city_clock_tower (Clock Tower) | 11 |
| prop:city:wall | prop_city_poster_wall (Poster Wall) | 3 |
| prop:desert:bush | prop_desert_agave (Agave) | 2 |
| prop:desert:container | prop_desert_clay_urn (Clay Urn) | 2 |
| prop:desert:light | prop_desert_brass_lamp (Brass Lamp) | 2 |
| prop:desert:rock | prop_desert_ox_skull_rock (Ox Skull Rock) | 2 |
| prop:desert:sign | prop_desert_desert_signpost (Desert Signpost) | 1 |
| prop:desert:small | prop_desert_desert_flowers (Desert Flowers) | 2 |
| prop:desert:tall | prop_desert_date_palm (Date Palm) | 3 |
| prop:downtown:container | prop_downtown_cardboard_boxes (Cardboard Boxes) | 3 |
| prop:downtown:furniture | prop_downtown_cafe_table (Cafe Table) | 3 |
| prop:downtown:furniture:hangout | prop_downtown_cafe_table (Cafe Table) | 1 |
| prop:downtown:light | prop_downtown_lit_vending_machine (Lit Vending Machine) | 3 |
| prop:downtown:sign | prop_downtown_street_sign (Street Sign) | 1 |
| prop:downtown:structure | prop_downtown_brick_walk_up (Brick Walk-Up) | 11 |
| prop:downtown:wall | prop_tool_wall (Tool Wall) | 3 |
| prop:factory:container | prop_factory_coal_hopper (Coal Hopper) | 2 |
| prop:factory:furniture | prop_factory_control_desk (Control Desk) | 1 |
| prop:factory:furniture:workshop | prop_factory_workbench (Workbench) | 1 |
| prop:factory:light | prop_factory_furnace_window (Furnace Window) | 2 |
| prop:factory:sign | prop_factory_danger_sign (Danger Sign) | 1 |
| prop:meadow:tall | prop_meadow_blossom_tree (Blossom Tree) | 2 |
| prop:mountain:bush | prop_mountain_alpine_shrub (Alpine Shrub) | 4 |
| prop:mountain:container | prop_mountain_backpack (Backpack) | 2 |
| prop:mountain:light | prop_mountain_beacon_post (Beacon Post) | 2 |
| prop:mountain:rock | prop_mountain_cracked_rock (Cracked Rock) | 2 |
| prop:mountain:small | prop_mountain_mountain_flowers (Mountain Flowers) | 2 |
| prop:mountain:tall | prop_mountain_mountain_pine (Mountain Pine) | 2 |
| prop:suburbs:container | prop_suburbs_flower_pots (Flower Pots) | 3 |
| prop:suburbs:furniture | prop_suburbs_lawn_chair (Lawn Chair) | 3 |
| prop:suburbs:light | prop_suburbs_garden_lights (Garden Lights) | 3 |
| prop:suburbs:sign | prop_suburbs_street_name_sign (Street Name Sign) | 1 |
| terrain:city:floor | tex_city_floor (City Floor) | 0 |
| terrain:city:path | tex_city_path (City Path) | 0 |
| terrain:city:wall | tex_city_wall (City Wall) | 6 |
| terrain:desert:floor | tex_desert_floor (Desert Floor) | 0 |
| terrain:desert:path | tex_desert_path (Desert Path) | 0 |
| terrain:desert:wall | tex_desert_wall (Desert Wall) | 3 |
| terrain:downtown:floor | tex_downtown_floor (Downtown Floor) | 0 |
| terrain:downtown:wall | tex_downtown_wall (Downtown Wall) | 9 |
| terrain:factory:floor | tex_factory_floor (Factory Floor) | 0 |
| terrain:factory:path | tex_factory_path (Factory Path) | 0 |
| terrain:factory:wall | tex_factory_wall (Factory Wall) | 3 |
| terrain:meadow:floor | tex_meadow_floor (Meadow Floor) | 0 |
| terrain:mountain:floor | tex_mountain_floor (Mountain Floor) | 0 |
| terrain:mountain:path | tex_mountain_path (Mountain Path) | 0 |
| terrain:mountain:wall | tex_mountain_wall (Mountain Wall) | 2 |
| terrain:suburbs:floor | tex_suburbs_floor (Suburbs Floor) | 0 |
| terrain:suburbs:path | tex_suburbs_path (Suburbs Path) | 0 |
| terrain:suburbs:wall | tex_suburbs_wall (Suburbs Wall) | 4 |

Bundle slots the need list does not name (6): titlecard, fx:explosion, fx:fire, fx:smoke, fx:debris_metal, fx:scorch

## Player-facing text

Every string the model wrote, roughly in the order a player meets them (the pipeline's text dump). The engine's own instructions are in the stage tables above.

```
Tagline: Win street races across a desert city, lose the Highway Patrol, and take the Canyon Cup.
Synopsis: You are Remy Sol, a broke new driver in Saltpan Quarter with one rusty car. Win street races for Cash, buy the Dune Dart, and hit every checkpoint in order. When the Highway Patrol joins a race, escape them before the finish counts. Then beat Rook Calloway in the Cup Canyon.
Goal: Win the Canyon Cup: reach the Cup Canyon and beat Rook Calloway in the race there.

## Intro
- Win the Canyon Cup by beating Rook Calloway in the Cup Canyon.
- Start in Saltpan Quarter. Talk to Dee Varga at Dee's Garage.
- Rook has won the Cup by cheating, and Dee wants him beaten fairly.

## Quests
* First Heat (main): Race Pip Moreno from Dee's Garage to the Old Water Tower in Saltpan Quarter. Dee pays you prize Cash.
    1. Drive the Rust Runner to the Old Water Tower    [drive  -> old_water_tower]
    2. Race Pip Moreno to the Old Water Tower    [race dees_garage -> old_water_tower x4]
    3. Talk to Dee Varga at Dee's Garage    [talk dee_varga]
* Hill Tour (main): Drive to Juniper Park Fountain in Juniper Heights and meet Marisol Cruz and Lolo Baez. You learn the hill route.
    1. Drive to Juniper Park Fountain in Juniper Heights    [drive  -> juniper_park_fountain]
    2. Talk to Lolo Baez at Juniper Park Fountain    [talk lolo_baez]
    3. Talk to Marisol Cruz at the Cul-de-Sac Start    [talk marisol_cruz]
* Sirens on the Hill (main): Race Marisol Cruz from Cul-de-Sac Start, lose the Highway Patrol halfway, then finish. You win race two and Cash.
    1. Race Marisol to Juniper Park Fountain    [race cul_de_sac_start -> juniper_park_fountain x4]
    2. Lose the Highway Patrol    [escape ]
    3. Drive to Juniper Park Fountain to finish the race    [drive  -> juniper_park_fountain]
    4. Talk to Marisol Cruz at the Cul-de-Sac Start    [talk marisol_cruz]
* Hood Ornament Hunt: Find Chrome Hood Ornaments hidden around town and bring them to Dee at Dee's Garage. Dee pays Cash for the set.
    1. Find a Chrome Hood Ornaments    [discover collectible]
    2. Talk to Dee Varga at Dee's Garage    [talk dee_varga]
* Night Lights (main): Talk to Tess Ramos at Tess's Diner in Neon Strip. Win her night race to the Glass Tower, then lose the Highway Patrol. Tess pays you Cash.
    1. Talk to Tess Ramos at Tess's Diner    [talk tess_ramos]
    2. Race from Tess's Diner to Glass Tower    [race tesss_diner -> glass_tower x6]
    3. Lose the Highway Patrol near the Patrol Station    [escape ]
    4. Drive back to Tess's Diner    [drive  -> tesss_diner]
* Lot Day (main): Buy the Dune Dart at Gus's Car Lot in Saltpan Quarter with your winnings. Gus also sells Cold Sodas.
    1. Buy the Dune Dart at Gus's Car Lot    [collect dune_dart]
* Follow Fitz (main): Tail Fitz Harlan to Smelter Gate, then sneak to Rook's Workshop in Slag Mill Yards and take the Yard Gate Card. You earn Cash.
    1. Reach the Smelter Gate in the Slag Mill Yards    [reach smelter_gate]
    2. Talk to Fitz Harlan at Rook's Workshop    [talk fitz_harlan]
    3. Reach Rook's Workshop without being seen    [reach rooks_workshop]
* Mill Run (main): Race through the smelter lanes of Slag Mill Yards to Rook's Workshop and lose the patrol. Winning opens the road to Red Rock Rim. Dee pays you.
    1. Race to Rook's Workshop in the Slag Mill Yards    [race smelter_gate -> rooks_workshop x6]
    2. Lose the Highway Patrol in Slag Mill Yards    [escape ]
    3. Drive back to Smelter Gate    [drive  -> smelter_gate]
* Night Cab: Drive 2 fares from the Cab Rank around the Neon Strip, then return to Tess's Diner. You earn Cash each time.
    1. Finish 2 runs for Night Fares    [job night_fares x2]
    2. Drive back to Tess's Diner    [drive  -> tesss_diner]
* Scout the Rim Road (main): Find the Torn Route Map in Slag Mill Yards and bring it to Dee Varga at Dee's Garage. It opens the road to Red Rock Rim. Dee pays you.
    1. Talk to Dee Varga at Dee's Garage    [talk dee_varga]
    2. Find the Torn Route Map at Smelter Gate    [collect torn_route_map]
    3. Bring the Torn Route Map to Dee Varga at Dee's Garage    [deliver torn_route_map -> dee_varga]
* Beat Kit on Switchback (main): Race Kit Arno from Switchback Start past roadblocks and spotters, lose the patrol, and win the Cup Entry Pass for Cup Canyon.
    1. Race Kit through 6 gates to Rim Overlook    [race switchback_start -> rim_overlook x6]
    2. Lose the Highway Patrol on the Rim    [escape ]
    3. Drive to Rim Overlook in Red Rock Rim    [drive  -> rim_overlook]
* Tess's Proof (main): Talk to Tess Ramos at Tess's Diner in Neon Strip. She has proof that Rook rigs the Cup. Then reach the Canyon Grandstand in Cup Canyon.
    1. Choose what to do with Tess's proof    [talk tess_ramos]
    2. Reach Canyon Grandstand in Cup Canyon    [reach canyon_grandstand]
* Juniper Loop: Race again from Cul-de-Sac Start through 5 gates to Juniper Park Fountain. Pays Cash every win.
    1. Race to Juniper Park Fountain through 5 gates    [race cul_de_sac_start -> juniper_park_fountain x5]
* The Canyon Cup (main): Talk to Rook Calloway at Rim Overlook in Red Rock Rim. Then race him into Cup Canyon, lose the patrol, and reach the Cup Canyon first.
    1. Talk to Rook Calloway at the Rim Overlook    [talk rook_calloway]
    2. Race Rook through 8 gates in Cup Canyon    [reach cup_canyon]
    3. Lose the Highway Patrol in Cup Canyon    [escape ]
    4. Reach the Cup Canyon before Rook    [reach cup_canyon]

## Regions
* Banner: Saltpan Quarter: Dee Varga waits at Dee's Garage with your first race.
    sign: Talk to Dee Varga at Dee's Garage to start. Gus's Car Lot sells faster cars.
* Banner: Juniper Heights: Marisol Cruz races you here, and the patrol is watching.
* Banner: Neon Strip: Tess Ramos runs a night race through busy traffic.
* Banner: Slag Mill Yards: Yard Watchmen guard the lanes. Fitz Harlan works here.
* Banner: Red Rock Rim: Kit Arno races the cliff road. Watch for Patrol Spotters.
* Banner: Cup Canyon: race Rook Calloway to the Cup Finish Arch.

## Conversations
### Dee Varga (mentor and main giver, Saltpan Quarter)
  entry [quest the_canyon_cup done] -> cup_done
  entry [quest rim_scout active] -> scout_active
  entry [quest mill_run done] -> scout_offer
  entry [quest mill_run active] -> mill_active
  entry [quest follow_fitz done] -> mill_offer
  entry [quest hill_tour active] -> hill_active
  entry [default] -> first
  first: Dee Varga: Drive to the Old Water Tower in the Saltpan Quarter. Win the race there for Cash. Do it clean, rookie.
  first2: Dee Varga: After the race, come back and talk to me at Dee's Garage. I'll tell you where to drive next.
  heat_active: Dee Varga: Drive to the Old Water Tower in the Saltpan Quarter and race back. Hit every checkpoint.
  hill_offer: Dee Varga: Drive to Juniper Park Fountain in Juniper Heights. Talk to Lolo and Marisol there. Marisol runs those hills.
  hill2: Dee Varga: Bring it to me at Dee's Garage. I'll check it over.
  hill_active: Dee Varga: Drive to Juniper Park Fountain in Juniper Heights. Lolo and Marisol are waiting. Keep it civil.
  mill_offer: Dee Varga: Race to Rook's Workshop in the Slag Mill Yards. Win it and the Rim road opens. Fitz rigged those lanes, so watch the turns.
  mill_active: Dee Varga: Race to Rook's Workshop in the Slag Mill Yards. Then lose the patrol on the way out.
  scout_offer: Dee Varga: Find the Torn Route Map and bring it to me. It shows Rook's shortcut.
  scout_active: Dee Varga: Find the Torn Route Map in Red Rock Rim.
  cup_done: Dee Varga: You beat Rook clean. That Cup should have been mine, but this is better. Thank you, rookie.
### Gus Ortega (shopkeeper, Saltpan Quarter) sells: Cold Soda 20, Dune Dart 20, Padded Racing Vest 150
  entry [quest lot_day active] -> active
  entry [quest lot_day done] -> after
  entry [default] -> first
  first: Gus Ortega: Find the Dune Dart at Gus's Car Lot, champ! It is a fast car, and you can buy it with race Cash.
  shop: Gus Ortega: I also sell Cold Soda, which heals you after a crash, and the Padded Racing Vest, which soaks up hits. Fair prices!
  active: Gus Ortega: The Dune Dart is waiting at Gus's Car Lot, champ. Bring Cash. Cold Soda and Vests are here too.
  after: Gus Ortega: Cold Soda heals you, and the Vest soaks hits. Stay off the roads past the Patrol Station, champ.
### Tess Ramos (second giver, Neon Strip)
  entry [quest the_proof active] -> proof_choice
  entry [quest switchback done] -> proof_offer
  entry [quest follow_fitz active] -> fitz_active
  entry [quest lot_day done] -> fitz_offer
  entry [quest night_lights active] -> lights_active
  entry [default] -> first
  first: Tess Ramos: Win my night race to the Glass Tower in Neon Strip, then lose the Highway Patrol near the Patrol Station. Then come back to Tess's Diner for Cash, hon.
  lights_active: Tess Ramos: Race to the Glass Tower in Neon Strip. Then shake the patrol and come back to my diner, hon.
  fitz_offer: Tess Ramos: Follow Fitz Harlan to the Smelter Gate in the Slag Mill Yards without being seen. Do it and you get the Yard Gate Card.
  fitz_active: Tess Ramos: Reach Rook's Workshop in the Slag Mill Yards, hon. Fitz is waiting there for your word.
  fitz_choice: Tess Ramos: So, Fitz helped Rook. What do you say about him?
      > "Cover for Fitz" {set_flag chose_cover_fitz}
      > "Tell Tess that Fitz helped Rook"
  fitz_c: Tess Ramos: Fine, hon. Fitz stays out of it. He can work at Dee's Garage.
  fitz_t: Tess Ramos: I will remember that. Fitz will have to find his own way out.
  proof_offer: Tess Ramos: I have proof that Rook rigs the Cup. Take it to the Canyon Grandstand in Cup Canyon, hon. You decide what to do with it.
  proof_choice: Tess Ramos: Here is my proof against Rook. Choose what to do with it. Then reach the Canyon Grandstand in the Cup Canyon.
      > "Give the proof to Sergeant Ada Ross" {set_flag chose_give_proof}
      > "Keep the proof for a bigger Cup prize"
  proof_g: Tess Ramos: Good call. Fewer patrol cars in the Cup, and Rook loses his old titles.
  proof_k: Tess Ramos: Your call, hon. The Cup prize will be bigger, but the patrol will be thick.
### Rook Calloway (rival, Red Rock Rim)
  entry [quest the_canyon_cup done] -> done
  entry [quest the_canyon_cup active] -> active
  entry [default] -> first
  first: Rook Calloway: Reach the Cup Canyon, newbie. I will race you there. Try not to cry in front of the crowd.
  active: Rook Calloway: Reach the Cup Canyon, newbie. The gates are waiting. So is the patrol.
  done: Rook Calloway: You won fair. I hate that. Enjoy the trophy.
### Pip Moreno (first rival driver, Saltpan Quarter)
  entry [quest first_heat done] -> after
  entry [default] -> first
  first: Pip Moreno: Remy, head on to Juniper Heights next. Marisol Cruz races there. Dee has the details on the race first. I want a rematch later!
  after: Pip Moreno: Remy, Juniper Heights is next, so head on there. Watch for patrol cars. Rook plays dirty, and I will tell Dee what I see.
### Marisol Cruz (rival driver, Juniper Heights)
  entry [quest sirens_on_the_hill done] -> done
  entry [quest sirens_on_the_hill active] -> active
  entry [default] -> first
  first: Marisol Cruz: Race to Juniper Park Fountain in Juniper Heights, outsider. Beat me and you get Cash. Keep the patrol out of my streets.
  active: Marisol Cruz: Race to Juniper Park Fountain in Juniper Heights. If sirens come, lose them before the finish.
  done: Marisol Cruz: Rook called the patrol on us both. Watch your back, Remy.
### Lolo Baez (informant, Juniper Heights)
  entry [quest sirens_on_the_hill done] -> after
  entry [default] -> first
  first: Lolo Baez: Talk to Marisol Cruz at the Cul-de-Sac Start, driver! I hear the patrol radio all day. Patrol cars wait near the park, so stay sharp!
  ask: Lolo Baez: Also, one day can I ride in a real race car? Just once?
  after: Lolo Baez: Driver! Patrol cars gather around Neon Strip now. Radio says so. Still want that ride someday!
### Fitz Harlan (Rook's mechanic, can be saved, Slag Mill Yards)
  entry [flag chose_cover_fitz is] -> after
  entry [quest follow_fitz done] -> told
  entry [default] -> first
  first: Fitz Harlan: Talk to Tess Ramos at Tess's Diner, friend. I rig roads for Rook. I hate it, but I need this job.
  choose: Fitz Harlan: Please, keep my name out of it. What will you do?
      > "Cover for Fitz with Tess" {set_flag chose_cover_fitz}
      > "Tell Tess that Fitz helped Rook"
  cover: Fitz Harlan: Thank you, friend. I will quit Rook and work at Dee's Garage.
  tell: Fitz Harlan: I understand. Tell Tess I will answer for it.
  told: Fitz Harlan: Talk to Tess Ramos at Tess's Diner, friend. Rook is watching the yard.
  after: Fitz Harlan: I work for Dee now, friend. Rook never checks the garage. Come by for repairs anytime.
### Ada Ross (patrol sergeant, Neon Strip)
  entry [quest night_lights done] -> later
  entry [default] -> first
  first: Ada Ross: I will stop you, driver. Highway Patrol will catch you if you race on my Strip. Turn back while you can.
  later: Ada Ross: I will stop you, driver. You slipped past us once. My Patrol Interceptors will block you next time.
### Kit Arno (rival driver, Red Rock Rim)
  entry [quest switchback done] -> done
  entry [quest switchback active] -> active
  entry [default] -> first
  first: Kit Arno: Race to Rim Overlook in Red Rock Rim, Sol. Beat me on Switchback and you earn the Cup Entry Pass. One last clean race, I say.
  more: Kit Arno: Roadblocks and spotters watch the road, so expect patrol trouble. I owe Rook a favour I want to drop.
  active: Kit Arno: Race to Rim Overlook in Red Rock Rim, Sol. Start at Switchback Start. Spotters add a star when their light pins you.
  done: Kit Arno: Nice driving, Sol. You earned that pass. Win the Cup for the cliff road.

## Items
- Cash (currency): Race winnings. Spend it at Gus's Car Lot on cars, Cold Sodas and garage repairs.
- Rust Runner (vehicle): Your slow starting car, parked at Dee's Garage. Drive it to your first races.
- Dune Dart (vehicle): A fast car sold at Gus's Car Lot for the later races. Buy it with Cash.
- Yard Gate Card (key): Opens the gate into Slag Mill Yards. Found in the chest there after you sneak past the watchmen.
- Cup Entry Pass (key): Opens the road into Cup Canyon for the final race. Won from the chest on Red Rock Rim.
- Cold Soda (consumable): Restores health after a hard crash. Buy it at Gus's Car Lot.
- Chrome Hood Ornaments (collectible): A hidden set of 10. Bring a full set to Dee Varga for Cash.
- Torn Route Map (note): A shortcut on Red Rock Rim skips the switchbacks. Rook Calloway marked it with his own initials.
- Padded Racing Vest (armor): Armour for your driver. Sold at Gus's Car Lot and softens hard crashes.
- Greasy Receipt (note): Fitz Harlan bought rigged timing gear for Rook's Workshop. Dee Varga should see this.
- Patrol Radio Log (note): Someone called in Remy Sol and Marisol Cruz before each race. The caller used Rook's code.

## Upgrades
- Tough Frame: Take less damage from crashes.
- Steady Nerves: More health to survive hard crashes.

## Bosses

## Toasts, banners and hints from rules and quests
- [rule quest_stage sirens_on_the_hill] banner: The Highway Patrol spotted you. Lose them.
- [rule quest_stage night_lights] toast: Patrol cars are after you. Break line of sight.
- [rule quest_stage mill_run] toast: Rook called the patrol. Lose them before the finish.
- [rule quest_done switchback] toast: Cup Canyon is open. Talk to Tess Ramos.
- [rule quest_done the_proof] toast: You kept the proof. Tess paid you a big prize.
- [first_heat rewards] call: Nice driving. Next, see the Juniper Heights route. Learn it before you race there.
- [hill_tour rewards] call: You know the hills now. Come to Cul-de-Sac Start when you want a real race.
- [sirens_on_the_hill rewards] call: Two races won. Come back to Dee's Garage. Something is wrong.
- [night_lights rewards] call: Great race. Now see Gus Ortega at Gus's Car Lot and spend that Cash on a faster car.
- [lot_day rewards] call: Nice car. Fitz Harlan, Rook's mechanic, just left the diner. Come and follow him.
- [follow_fitz rewards] call: You have the Yard Gate Card. Come to Dee's Garage when you are ready for race four.
- [mill_run rewards] call: The road to Red Rock Rim is open now, rookie. Come see me at Dee's Garage.
- [rim_scout rewards] call: Good map. The Rim road is open now. Kit Arno at Switchback Start will race you next.
- [switchback rewards] call: You won the Cup Entry Pass. Go see Tess Ramos on the Neon Strip. She has something to show you.
- [the_proof rewards] call: So you have a pass. See you at the start line, newbie.
- [the_canyon_cup rewards] win: You beat Rook Calloway in the Canyon Cup at the Cup Canyon. Dee Varga has her clean race, and the Highway Patrol cannot catch you now.
- [the_canyon_cup rewards] call: You beat Rook fair and square. I am proud of you.

## Endings
Win: You beat Rook Calloway in the Canyon Cup at the Cup Canyon. Dee Varga has her clean race, and the Highway Patrol cannot catch you now.
Lose: The Highway Patrol caught you before the finish. Lose them quickly after the sirens start, then try the race again.

## What the comprehension tester saw
Title screen: "Canyon Heat" - Win street races across a desert city, lose the Highway Patrol, and take the Canyon Cup.

Goal shown on the title screen: Win the Canyon Cup: reach the Cup Canyon and beat Rook Calloway in the race there.

Opening lines:
- Win the Canyon Cup by beating Rook Calloway in the Cup Canyon.
- Start in Saltpan Quarter. Talk to Dee Varga at Dee's Garage.
- Rook has won the Cup by cheating, and Dee wants him beaten fairly.

Quest log: (empty)

Map: a mission marker labelled "Dee Varga: First Heat".

Your first conversation (with Dee Varga):
Dee Varga: Drive to the Old Water Tower in the Saltpan Quarter. Win the race there for Cash. Do it clean, rookie.
Dee Varga: After the race, come back and talk to me at Dee's Garage. I'll tell you where to drive next.

```

