# Inspect: Dust and Iron

|  |  |
|---|---|
| kind | open world (city) |
| view / render / camera | top / 3d / first |
| genre (sheet) | city_sandbox |
| open family / size | city / M |
| seed (play page) | 135083790 |
| difficulty / minutes | standard / 35 |
| mature / themes | false / - |
| game / job | rm3y3y9rpufpfi6p / cfevradhvvsdzv5c |
| cost | $2.37 |
| shipped balance | {"cornelius_vane.hp":0.51,"cornelius_vane.damage":0.25} |
| tagline | Ride, rob and outrun the posse across the frontier, then face Cornelius Vane at the bridge. |
| goal | Defeat Cornelius Vane on the Trestle Bridge and stop his land grab. |

Prompt: An open-world western. I am a drifter who rides into the frontier town of Dry Gulch: ride and steal horses and stagecoaches, take jobs from the saloon keeper and the rail boss, get a bounty on my head when I break the law and lose the sheriff's posse in the canyons, buy the old stable, and finally face the rail baron at the trestle bridge.

What the build changed:

- The stealth step in "The Courier's Trail" became a walk to Rattler Camp: the playtest could not follow unseen.
- The way to "Trestle Bridge" no longer needs the Trestle Key: it was opened to make the game playable.
- "Horseshoe Dash" lost its time limit.
- "Wagon Fire" lost its time limit.
- You now need 1, not 3, in "Tin Star Hunt".

## At a glance

- Verify now, static: ok; 0 errors, 7 warnings, 0 code fixes it would apply.
- Verify now, full: NOT ok; 1 errors, 7 warnings; 12/13 playtests won; balance found {} (shipped {"cornelius_vane.hp":0.51,"cornelius_vane.damage":0.25}).
- Plain-text issues: 0.
- World check: ok.
- Mission plan: a winning path; 10 missions on it.
- Assets: 198 slots, 8 generated, 0 missing, 8 flagged (poor match 3, shared 2, kind 4).

## Verify, static only

546 ms. 

| severity | code | fixed | path | message | hint |
|---|---|---|---|---|---|
| warn | flag.unused |  | quests[1].rewards[0] | Flag "red_canyons_open" is set but nothing reads it, so it has no effect. | Use it in a dialogue start or choice condition, a gate or a rule, or remove the set_flag. |
| warn | flag.unused |  | quests[2].rewards[3] | Flag "railhead_open" is set but nothing reads it, so it has no effect. | Use it in a dialogue start or choice condition, a gate or a rule, or remove the set_flag. |
| warn | flag.unused |  | quests[6].rewards[0] | Flag "witness_ride_done" is set but nothing reads it, so it has no effect. | Use it in a dialogue start or choice condition, a gate or a rule, or remove the set_flag. |
| warn | flag.unused |  | quests[10].rewards[1] | Flag "trestle_open" is set but nothing reads it, so it has no effect. | Use it in a dialogue start or choice condition, a gate or a rule, or remove the set_flag. |
| warn | item.unobtainable |  | items[11] | Nothing gives the player sneak_boots: no treasure beat, chest, drop, shop, start item or give_item names it. | Name it in a treasure or secret beat ref, a drop, a shop or a give_item action, or delete it. |
| warn | item.unobtainable |  | items[12] | Nothing gives the player old_stable_deed: no treasure beat, chest, drop, shop, start item or give_item names it. | Name it in a treasure or secret beat ref, a drop, a shop or a give_item action, or delete it. |
| warn | text.promise_unkept |  | quests[3].desc | "You learn to sneak." promises sneak, but the player starts with it. | Drop the sentence, or make the game do what it says. |
| info | verify.playtests_skipped |  |  | No playtest stage ran, so ok reflects static checks only. |  |

## Verify, full (re-run now)

16302 ms. Plays with the spec's own numbers and auto-balances again (VerifyOptions takes no balance). 

| seed | skill | outcome | seconds | deaths | quests done | stuck |
|---|---|---|---|---|---|---|
| 135083790 | mid | won | 17.9 | 0 | borrowed_horse |  |
| 135083790 | mid | won | 97.5 | 0 | stagecoach_road_job |  |
| 135083790 | mid | won | 28 | 0 | powder_for_pike |  |
| 135083790 | mid | won | 130 | 0 | the_couriers_trail |  |
| 135083790 | mid | won | 47.4 | 0 | a_roof_of_your_own |  |
| 135083790 | mid | won | 41.6 | 0 | witness_ride |  |
| 135083790 | mid | won | 34.2 | 0 | who_holds_the_ledger |  |
| 135083790 | mid | won | 118.7 | 0 | wagon_fire |  |
| 135083790 | mid | won | 132.8 | 1 | get_sam_out |  |
| 135083790 | mid | softlock | 133.7 | 0 |  | trestle_bridge 63.3,33.8: showdown_at_the_high_span stage 2 (Clear the Iron Guards on the Trestle Bridge): Defeat every enemy on the Trestle Bridge.: no progress for 60s; last route problem: guide: Defeat every enemy on the Trestle Bridge (1 left).: no headway for 20s at 46.3,34.5 |
| 135083790 | mid | won | 55 | 0 | a1_horseshoe_dash |  |
| 135083790 | mid | won | 49.4 | 0 | a2_rattler_bounty |  |
| 135083790 | mid | won | 51.5 | 0 | a3_tin_star_hunt |  |

| severity | code | fixed | path | message | hint |
|---|---|---|---|---|---|
| error | playtest.open_mission_stuck |  | quests[12].stages[1] | Mission "Showdown at the High Span" (showdown_at_the_high_span, finale, seed 135083790) is stuck at Trestle Bridge (trestle_bridge at x 63.3, y 33.8) on showdown_at_the_high_span stage 2 (Clear the Iron Guards on the Trestle Bridge): Defeat every enemy on the Trestle Bridge.: no progress for 60s; l… | Make sure what this stage needs is reachable from where it starts: its target place in an open district, the vehicle or item it names spawned there, any crossing it needs already open. |
| warn | flag.unused |  | quests[1].rewards[0] | Flag "red_canyons_open" is set but nothing reads it, so it has no effect. | Use it in a dialogue start or choice condition, a gate or a rule, or remove the set_flag. |
| warn | flag.unused |  | quests[2].rewards[3] | Flag "railhead_open" is set but nothing reads it, so it has no effect. | Use it in a dialogue start or choice condition, a gate or a rule, or remove the set_flag. |
| warn | flag.unused |  | quests[6].rewards[0] | Flag "witness_ride_done" is set but nothing reads it, so it has no effect. | Use it in a dialogue start or choice condition, a gate or a rule, or remove the set_flag. |
| warn | flag.unused |  | quests[10].rewards[1] | Flag "trestle_open" is set but nothing reads it, so it has no effect. | Use it in a dialogue start or choice condition, a gate or a rule, or remove the set_flag. |
| warn | item.unobtainable |  | items[11] | Nothing gives the player sneak_boots: no treasure beat, chest, drop, shop, start item or give_item names it. | Name it in a treasure or secret beat ref, a drop, a shop or a give_item action, or delete it. |
| warn | item.unobtainable |  | items[12] | Nothing gives the player old_stable_deed: no treasure beat, chest, drop, shop, start item or give_item names it. | Name it in a treasure or secret beat ref, a drop, a shop or a give_item action, or delete it. |
| warn | text.promise_unkept |  | quests[3].desc | "You learn to sneak." promises sneak, but the player starts with it. | Drop the sentence, or make the game do what it says. |
| info | human.unproven |  |  | The human pass did not run: the mid bot did not finish showdown_at_the_high_span. |  |

## Plain-text issues

_(none)_

## World

buildWorld(spec, 135083790): 53 areas. Checker: ok.

|  |  |
|---|---|
| size | 256 x 256 |
| districts | 4 |
| pois | 16 |
| poiKinds | {"safehouse":1,"armory":1,"property":2,"lair":1,"landmark":2,"race_start":1,"tower":2,"camp":1,"ruin":1,"job":3,"hangout":1} |
| buildings | 245 |
| roads | 218 |
| interiors | 52 |
| climbs | 34 |
| secrets | 76 |

| area | region | view | size | rooms | spawns |
|---|---|---|---|---|---|
| open | dry_gulch | top | 256x256 | 0 | object 13, npc 7, vehicle 8, enemy 18 |
| int_rosas_saloon | dry_gulch | top | 14x10 | 0 | npc 1, object 1 |
| int_pikes_gunsmith | dry_gulch | top | 18x12 | 0 | npc 1, object 1 |
| int_powder_shed | railhead_yards | top | 14x10 | 0 | object 3 |
| int_b124 | dry_gulch | top | 12x9 | 0 |  |
| int_b151 | dry_gulch | top | 12x9 | 0 |  |
| int_b179 | railhead_yards | top | 29x16 | 0 |  |
| int_b122 | dry_gulch | top | 12x13 | 0 |  |
| int_b24 | dry_gulch | top | 12x10 | 0 |  |
| int_b176 | dry_gulch | top | 12x9 | 0 |  |
| int_b146 | dry_gulch | top | 12x9 | 0 |  |
| int_b5 | dry_gulch | top | 14x9 | 0 |  |
| int_b33 | dry_gulch | top | 13x9 | 0 |  |
| int_b149 | dry_gulch | top | 12x9 | 0 |  |
| int_b166 | dry_gulch | top | 12x9 | 0 |  |
| int_b48 | dry_gulch | top | 13x9 | 0 |  |
| int_b61 | dry_gulch | top | 12x9 | 0 |  |
| int_b184 | railhead_yards | top | 16x18 | 0 |  |
| int_b226 | railhead_yards | top | 28x18 | 0 |  |
| int_b80 | dry_gulch | top | 15x10 | 0 |  |
| int_b116 | dry_gulch | top | 12x10 | 0 |  |
| int_b60 | dry_gulch | top | 12x9 | 0 |  |
| int_b242 | railhead_yards | top | 19x15 | 0 |  |
| int_b118 | dry_gulch | top | 12x9 | 0 |  |
| int_b130 | dry_gulch | top | 12x10 | 0 |  |
| int_b156 | dry_gulch | top | 12x9 | 0 |  |
| int_b197 | railhead_yards | top | 19x15 | 0 |  |
| int_b153 | dry_gulch | top | 12x9 | 0 |  |
| int_b39 | dry_gulch | top | 12x10 | 0 |  |
| int_b34 | dry_gulch | top | 12x9 | 0 |  |
| int_b171 | dry_gulch | top | 12x9 | 0 |  |
| int_b172 | dry_gulch | top | 12x9 | 0 |  |
| int_b155 | dry_gulch | top | 12x9 | 0 |  |
| int_b83 | dry_gulch | top | 12x9 | 0 |  |
| int_b42 | dry_gulch | top | 12x10 | 0 |  |
| int_b23 | dry_gulch | top | 12x9 | 0 |  |
| int_b134 | dry_gulch | top | 12x9 | 0 |  |
| int_b49 | dry_gulch | top | 12x9 | 0 |  |
| int_b227 | railhead_yards | top | 29x16 | 0 |  |
| int_b109 | dry_gulch | top | 12x9 | 0 |  |
| int_b79 | dry_gulch | top | 12x9 | 0 |  |
| int_b139 | dry_gulch | top | 12x9 | 0 |  |
| int_b140 | dry_gulch | top | 12x9 | 0 |  |
| int_b160 | dry_gulch | top | 12x9 | 0 |  |
| int_b46 | dry_gulch | top | 12x10 | 0 |  |
| int_b123 | dry_gulch | top | 12x9 | 0 |  |
| int_b163 | dry_gulch | top | 14x9 | 0 |  |
| int_b94 | dry_gulch | top | 12x9 | 0 |  |
| int_b127 | dry_gulch | top | 12x10 | 0 |  |
| int_b64 | dry_gulch | top | 12x9 | 0 |  |
| int_b128 | dry_gulch | top | 12x10 | 0 |  |
| int_b137 | dry_gulch | top | 12x9 | 0 |  |
| trestle_bridge | trestle_bridge | top | 73x43 | 7 | npc 1, object 7, enemy 7, boss 1 |

Open-world reach: 50186 tiles reachable with every gate closed, 50187 with gates opened.

## Districts

| region | layout / biome | difficulty | connections (gate) | enemies (weight) | boss | landmarks | district |
|---|---|---|---|---|---|---|---|
| Dry Gulch (dry_gulch) START | top_open / village | 2 | mesa_ranches, trestle_bridge [quest get_sam_out] | posse_deputy 3, posse_rifleman 1 |  | rosas_saloon, pikes_gunsmith, old_stable | oldtown, density 2, traffic 2, peds 3 |
| Mesa Ranches (mesa_ranches) | top_open / farm | 3 | dry_gulch, red_canyons | bandit_gunner 3, posse_deputy 2, posse_rifleman 1 night |  | stagecoach_road, horseshoe_corral, windmill_lookout, windmill_cabin | farmland, density 1, traffic 1, peds 1 |
| Red Canyons (red_canyons) | top_open / desert | 4 | mesa_ranches, railhead_yards | rattler_bandit 3, bandit_gunner 2, posse_rifleman 1 day, posse_deputy 1 night |  | rattler_camp, echo_pass, bone_arch, bounty_board | wasteland, density 1, traffic 0, peds 0, turf rattler_gang |
| Railhead Yards (railhead_yards) | top_open / factory | 6 | red_canyons | dynamite_tosser 3, iron_guard 2, bandit_gunner 1 |  | mabels_depot, water_tower, powder_shed, rail_parcel_run | industrial, density 3, traffic 2, peds 2, turf iron_road_company |
| Trestle Bridge (trestle_bridge) | top_dungeon / mountain | 8 | dry_gulch | iron_guard 3, dynamite_tosser 2, posse_rifleman 2 | cornelius_vane | guard_post, high_span |  |

## Missions and quests

Mission plan: won (paced); order: borrowed_horse > stagecoach_road_job > powder_for_pike > the_couriers_trail > a_roof_of_your_own > witness_ride > who_holds_the_ledger > wagon_fire > get_sam_out > showdown_at_the_high_span.

### Borrowed Horse (borrowed_horse)

story mission, act 1, from Rosa Quill, reward tier 1, rep sheriffs_posse -1. Steal a horse from the Old Stable yard in Dry Gulch and ride it to Rosa's Saloon. Rosa pays you and gives you the Dart Revolver.

| # | objective | stage text (model) | engine instruction | target | timer | fail |
|---|---|---|---|---|---|---|
| 1 | steal ranch_horse -> rosas_saloon | Steal the Ranch Horse at the Old Stable | Steal the Ranch Horse at the Old Stable in Dry Gulch. | the Ranch Horse (open 212,70) | 3 | time_out |
| 2 | escape | Lose the Posse Deputy around Dry Gulch | Lose Sheriff's Posse: get out of sight and leave the search circle. |  |  |  |
| 3 | talk rosa_quill | Talk to Rosa Quill at Rosa's Saloon | Talk to Rosa Quill in Rosa's Saloon in Dry Gulch. | Rosa's Saloon (open 196,64) |  |  |

### Stagecoach Road Job (stagecoach_road_job)

story mission, act 1, from Rosa Quill, reward tier 2, requires quest borrowed_horse, rep sheriffs_posse -1. Rob the Strongbox from the Stagecoach on Stagecoach Road in Mesa Ranches, then lose the posse in the Red Canyons. Mesa Ranches and the Red Canyons open up, and Rosa pays you.

| # | objective | stage text (model) | engine instruction | target | timer | fail |
|---|---|---|---|---|---|---|
| 1 | reach stagecoach_road | Reach Stagecoach Road in Mesa Ranches | Reach Stagecoach Road in the Mesa Ranches. | Stagecoach Road (open 223,127) |  |  |
| 2 | defeat bandit_gunner x3 | Defeat 3 Bandit Gunners guarding the Stagecoach | Defeat 3 Bandit Gunners in the Mesa Ranches (0 of 3). | a Bandit Gunner (open 223,128) |  |  |
| 3 | collect strongbox | Take the Strongbox from the Stagecoach | Pick up the Strongbox in the Mesa Ranches. | the Strongbox (open 223,127) |  |  |
| 4 | escape | Lose the posse in the Red Canyons | Lose Sheriff's Posse: get out of sight and leave the search circle. |  |  |  |
| 5 | deliver strongbox -> rosa_quill | Bring the Strongbox to Rosa Quill at Rosa's Saloon | Bring the Strongbox to Rosa Quill in Rosa's Saloon in Dry Gulch. | Rosa's Saloon (open 196,64) |  |  |

### Powder for Pike (powder_for_pike)

story mission, act 1, from Otis Pike, reward tier 2, requires quest stagecoach_road_job. Haul Otis Pike's powder cart from Pike's Gunsmith to Horseshoe Corral. Otis then sells you Dust Bombs and the Leather Vest.

| # | objective | stage text (model) | engine instruction | target | timer | fail |
|---|---|---|---|---|---|---|
| 1 | drive  -> horseshoe_corral | Drive the Supply Wagon to Horseshoe Corral | Ride to Horseshoe Corral in the Mesa Ranches. Get on a mount first. | Horseshoe Corral (open 184,142) | 2 | time_out |
| 2 | talk lu_fenn | Talk to Lu Fenn at Horseshoe Corral | Talk to Lu Fenn at Horseshoe Corral in the Mesa Ranches. | Lu Fenn (open 184,141) |  |  |

### The Courier's Trail (the_couriers_trail)

story mission, act 1, from Jody Reed, reward tier 3, requires quest powder_for_pike, rep rattler_gang -1. Talk to Jody Reed at the Windmill Lookout, defeat 3 Rattler Bandits in the Red Canyons, then find the Rail Ledger. Talk to Jody Reed at the Windmill Lookout. You learn to sneak.

| # | objective | stage text (model) | engine instruction | target | timer | fail |
|---|---|---|---|---|---|---|
| 1 | talk jody_reed | Talk to Jody Reed at Windmill Lookout | Talk to Jody Reed at Windmill Lookout in the Mesa Ranches. | Jody Reed (open 241,117) |  |  |
| 2 | reach rattler_camp | Reach the Rattler Camp in the Red Canyons | Reach Rattler Camp in the Red Canyons. | Rattler Camp (open 121,151) |  |  |
| 3 | defeat rattler_bandit x3 | Defeat 3 Rattler Bandits at Rattler Camp | Defeat 3 Rattler Bandits in the Red Canyons (0 of 3). | a Rattler Bandit (open 121,151) |  |  |
| 4 | collect rail_ledger | Take the Rail Ledger from Rattler Camp | Pick up the Rail Ledger in the Red Canyons. | the Rail Ledger (open 121,151) |  |  |

### Horseshoe Dash (a1_horseshoe_dash)

activity mission, act 1, from Lu Fenn, reward tier 1, repeatable, requires quest borrowed_horse. Race a borrowed Desert Racer from Horseshoe Corral through 5 checkpoints to Windmill Lookout. Pays Silver Dollars every win.

| # | objective | stage text (model) | engine instruction | target | timer | fail |
|---|---|---|---|---|---|---|
| 1 | race horseshoe_corral -> windmill_lookout x5 | Race to Windmill Lookout in the Mesa Ranches | Race to checkpoint 1 of 5. | checkpoint 1 (open 235,128) |  |  |

### A Roof of Your Own (a_roof_of_your_own)

story mission, act 2, from Rosa Quill, reward tier 2, requires quest the_couriers_trail, rep sheriffs_posse -1. Vane doubled your bounty. Buy the Old Stable in Dry Gulch, then lose the posse inside it. You get a safehouse that clears your bounty.

| # | objective | stage text (model) | engine instruction | target | timer | fail |
|---|---|---|---|---|---|---|
| 1 | buy old_stable | Buy the Old Stable in Dry Gulch | Earn 400 more silver dollars with Bounty Board in the Red Canyons. | Bounty Board (open 103,166) |  |  |
| 2 | drive  -> old_stable | Ride to the Old Stable in Dry Gulch | Ride to the Old Stable in Dry Gulch. Get on a mount first. | the Old Stable (open 215,72) |  |  |
| 3 | escape | Lose the Sheriff's Posse | Lose Sheriff's Posse: get out of sight and leave the search circle. |  |  |  |

### Witness Ride (witness_ride)

story mission, act 2, from Rosa Quill, reward tier 3, requires quest a_roof_of_your_own, rep rattler_gang -1. Talk to Mabel Hatch at Mabel's Depot in Railhead Yards. Take her to Echo Pass in the Red Canyons and beat the bandits there.

| # | objective | stage text (model) | engine instruction | target | timer | fail |
|---|---|---|---|---|---|---|
| 1 | talk mabel_hatch | Talk to Mabel Hatch at Mabel's Depot | Talk to Mabel Hatch at Mabel's Depot in the Railhead Yards. | Mabel Hatch (open 105,71) |  |  |
| 2 | escort mabel_hatch -> echo_pass | Escort Mabel Hatch to Echo Pass | Go back for Mabel Hatch. | Mabel Hatch (open 105,71) | 3 | npc_dies mabel_hatch, time_out |
| 3 | defeat rattler_bandit x3 | Defeat 3 Rattler Bandits at Echo Pass | Defeat 3 Rattler Bandits in the Red Canyons (0 of 3). | a Rattler Bandit (open 100,142) |  |  |
| 4 | talk mabel_hatch | Talk to Mabel Hatch at Mabel's Depot | Talk to Mabel Hatch at Mabel's Depot in the Railhead Yards. | Mabel Hatch (open 105,71) |  |  |

### Who Holds the Ledger (who_holds_the_ledger)

story mission, act 2, from Sheriff Amos Brand, reward tier 3, requires quest witness_ride. Meet Sheriff Brand at Rosa's Saloon and choose who gets the Rail Ledger. Brand clears your name; Rosa pays you Silver Dollars.

| # | objective | stage text (model) | engine instruction | target | timer | fail |
|---|---|---|---|---|---|---|
| 1 | drive  -> rosas_saloon | Ride to Rosa's Saloon in Dry Gulch | Ride to Rosa's Saloon in Dry Gulch. Get on a mount first. | Rosa's Saloon (open 196,65) |  |  |
| 2 | talk sheriff_amos_brand | Talk to Sheriff Amos Brand at Rosa's Saloon | Talk to Sheriff Amos Brand in Dry Gulch. | Sheriff Amos Brand (open 184,72) |  |  |
| 3 | talk sheriff_amos_brand | Talk to Sheriff Amos Brand in Dry Gulch | Talk to Sheriff Amos Brand in Dry Gulch. | Sheriff Amos Brand (open 184,72) |  |  |
| 4 | talk rosa_quill | Talk to Rosa Quill at Rosa's Saloon | Talk to Rosa Quill in Rosa's Saloon in Dry Gulch. | Rosa's Saloon (open 196,64) |  |  |

### Rattler Bounty (a2_rattler_bounty)

activity mission, act 2, from place echo_pass, reward tier 2, repeatable, requires quest witness_ride, rep rattler_gang -1. Beat 4 Rattler Bandits around Echo Pass in Red Canyons for the bounty board. Pays Silver Dollars every time.

| # | objective | stage text (model) | engine instruction | target | timer | fail |
|---|---|---|---|---|---|---|
| 1 | defeat rattler_bandit x4 | Defeat 4 Rattler Bandits at Echo Pass | Defeat 4 Rattler Bandits in the Red Canyons (0 of 4). | a Rattler Bandit (open 100,142) |  |  |
| 2 | reach bone_arch | Reach Bone Arch in Red Canyons | Reach Bone Arch in the Red Canyons. | Bone Arch (open 127,169) |  |  |

### Wagon Fire (wagon_fire)

story mission, act 3, from Mabel Hatch, reward tier 3, requires quest who_holds_the_ledger, rep iron_road_company -2. Blow up 3 Supply Wagons in Railhead Yards. Mabel Hatch's rail crews turn to your side and she pays you.

| # | objective | stage text (model) | engine instruction | target | timer | fail |
|---|---|---|---|---|---|---|
| 1 | destroy supply_wagon x3 | Destroy 3 Supply Wagons | Wreck 3 Supply Wagons at the Water Tower in the Railhead Yards (0 of 3). | the Supply Wagon (open 114,33) |  |  |
| 2 | escape | Lose the Iron Road guards near the Water Tower | Lose Sheriff's Posse: get out of sight and leave the search circle. |  |  |  |
| 3 | reach mabels_depot | Reach Mabel's Depot in the Railhead Yards | Reach Mabel's Depot in the Railhead Yards. | Mabel's Depot (open 105,71) |  |  |

### Get Sam Out (get_sam_out)

story mission, act 3, from Mabel Hatch, reward tier 4, requires quest wagon_fire, rep iron_road_company -1. Sneak past Hank Moss and the Iron Guards into the Powder Shed and lead Sam Tully out alive. Mabel gives you the Trestle Key.

| # | objective | stage text (model) | engine instruction | target | timer | fail |
|---|---|---|---|---|---|---|
| 1 | tail hank_moss -> powder_shed | Follow Hank Moss to the Powder Shed without being seen | Follow Hank Moss to Powder Shed in the Railhead Yards without being seen. | Hank Moss (open 117,36) |  |  |
| 2 | defeat iron_guard x3 | Defeat 3 Iron Guards at the Powder Shed | Defeat 3 Iron Guards in the Railhead Yards (0 of 3). | an Iron Guard (open 106,29) |  |  |
| 3 | talk sam_tully | Talk to Sam Tully at the Old Stable | Talk to Sam Tully at the Old Stable in Dry Gulch. | Sam Tully (open 215,72) |  |  |
| 4 | escort sam_tully -> mabels_depot | Escort Sam Tully to Mabel's Depot | Go back for Sam Tully. | Sam Tully (open 215,72) |  | npc_dies sam_tully |

### Tin Star Hunt (a3_tin_star_hunt)

side mission, act 3, from place windmill_lookout, reward tier 2, requires quest wagon_fire. Find hidden stashes across the frontier to collect Tin Star Badges. You get Silver Dollars for the search.

| # | objective | stage text (model) | engine instruction | target | timer | fail |
|---|---|---|---|---|---|---|
| 1 | discover collectible | Find a Tin Star Badges | Pick up the Tin Star Badges in Dry Gulch. Its entrance is in Dry Gulch. | the way to Dry Gulch (open 187,64) |  |  |
| 2 | collect tin_star_badges x6 | Collect 8 Tin Star Badges | Collect 6 Tin Star Badgess (0 of 6). 2 are in Dry Gulch. | a Tin Star Badges (open 173,117) |  |  |

### Showdown at the High Span (showdown_at_the_high_span)

finale mission, act 3, from Rosa Quill, reward tier 5, requires quest get_sam_out, rep sheriffs_posse +1. Reach the Trestle Bridge, reach the High Span on the Trestle Bridge, then defeat Cornelius Vane on the Trestle Bridge.

| # | objective | stage text (model) | engine instruction | target | timer | fail |
|---|---|---|---|---|---|---|
| 1 | reach trestle_bridge | Ride to the Guard Post at Trestle Bridge | Reach the Trestle Bridge. Its entrance is in Dry Gulch. | the way to the Trestle Bridge (open 173,110) |  |  |
| 2 | clear trestle_bridge | Clear the Iron Guards on the Trestle Bridge | Defeat every enemy on the Trestle Bridge. Its entrance is in Dry Gulch. | the way to the Trestle Bridge (open 173,110) |  |  |
| 3 | reach high_span | Reach the High Span | Reach the High Span in the northeast of the Trestle Bridge. Its entrance is in Dry Gulch. | the way to the Trestle Bridge (open 173,110) |  |  |
| 4 | defeat cornelius_vane | Defeat Cornelius Vane on the High Span | Defeat Cornelius Vane on the Trestle Bridge. Its entrance is in Dry Gulch. | the way to the Trestle Bridge (open 173,110) |  |  |

## Bosses

| boss | title | region | toughness | movement | phases: attacks |
|---|---|---|---|---|---|
| Cornelius Vane (cornelius_vane) | Baron of the Iron Road | trestle_bridge | 2 | patrol | 1 (to 66%): aimed_burst p2s2, summon p2s2, sweep_melee p3s1; 2 (to 33%): fan p2s2, dash_combo p2s3, shield_phase p2s2; 3 (to 0%): laser_sweep p3s2, aimed_burst p3s3, enrage p3s3 |

## Enemies

| enemy | archetype | toughness / speed / power | element | faction | regions |
|---|---|---|---|---|---|
| Posse Deputy (posse_deputy) | chaser | 2 / 3 / 2 | none | sheriffs_posse | dry_gulch, mesa_ranches, red_canyons |
| Posse Rifleman (posse_rifleman) | sniper | 2 / 2 / 4 | none | sheriffs_posse | dry_gulch, mesa_ranches, red_canyons, trestle_bridge |
| Rattler Bandit (rattler_bandit) | charger | 3 / 4 / 3 | none | rattler_gang | red_canyons |
| Bandit Gunner (bandit_gunner) | shooter | 2 / 2 / 3 | none | rattler_gang | mesa_ranches, red_canyons, railhead_yards |
| Dynamite Tosser (dynamite_tosser) | lobber | 3 / 2 / 4 | fire | iron_road_company | railhead_yards, trestle_bridge |
| Iron Guard (iron_guard) | shielded | 4 / 2 / 4 | none | sheriffs_posse | railhead_yards, trestle_bridge |

## People

| npc | role | region | dialogue | shop | gives missions |
|---|---|---|---|---|---|
| Rosa Quill (rosa_quill) | Saloon keeper and main quest giver | Dry Gulch | rosa_quill_talk |  | borrowed_horse, stagecoach_road_job, a_roof_of_your_own, witness_ride, showdown_at_the_high_span |
| Mabel Hatch (mabel_hatch) | Rail boss and second giver | Railhead Yards | mabel_hatch_talk |  | wagon_fire, get_sam_out |
| Otis Pike (otis_pike) | Gunsmith and shopkeeper | Dry Gulch | otis_pike_talk | dart_ammo 20, canteen 20, leather_vest 60, dust_bomb_pack 60, thunder_rifle_item 150, fast_horse 400 | powder_for_pike |
| Sheriff Amos Brand (sheriff_amos_brand) | Lawman | Dry Gulch | sheriff_amos_brand_talk |  | who_holds_the_ledger |
| Cornelius Vane (cornelius_vane) | Rail baron and final boss | Trestle Bridge | cornelius_vane_talk |  |  |
| Jody Reed (jody_reed) | Informant | Mesa Ranches | jody_reed_talk |  | the_couriers_trail |
| Sam Tully (sam_tully) | Stable hand | Dry Gulch | sam_tully_talk |  |  |
| Hank Moss (hank_moss) | Vane's lieutenant | Railhead Yards | hank_moss_talk |  |  |
| Cass Dunn (cass_dunn) | Bandit leader | Red Canyons | cass_dunn_talk |  |  |
| Lu Fenn (lu_fenn) | Race host | Mesa Ranches | lu_fenn_talk |  | a1_horseshoe_dash |

## Assets

198 slots, 8 generated, 0 missing, 8 flagged (poor match 3, shared 2, kind 4). Library manifest: library/manifest.json of this checkout. "text" is the pipeline's relevance of the asset to the slot's look tags (below 2 counts as poor); "best" the library's best by text alone.

### Flagged slots

| slot | for | asset | source | hue | text | best | flags |
|---|---|---|---|---|---|---|---|
| enemy:rattler_bandit | Rattler Bandit | enm_fb_mountain_bandit (Mountain Bandit) | library |  | 1.5 | enm_fb_outlaw_gunslinger 9.6 | poor match (library has enm_fb_outlaw_gunslinger at 9.6) |
| boss:cornelius_vane | Cornelius Vane | bos_fb_white_suit_boss (White Suit Boss) | library |  | 3.5 | bos_fb_white_suit_boss 3.5 | shared with npc:cornelius_vane |
| npc:cornelius_vane | Cornelius Vane | bos_fb_white_suit_boss (White Suit Boss) | library |  |  |  | kind: boss asset for a character slot; shared with boss:cornelius_vane |
| portrait:cornelius_vane | portrait of Cornelius Vane | bos_fb_white_suit_boss (White Suit Boss) | library |  |  |  | kind: boss asset for a character slot |
| item:thunder_rifle_item | Thunder Rifle | wpn_sniper_rifle (Sniper Rifle) | library |  |  |  | kind: weapon asset for a item slot |
| weapon:dust_bomb | Dust Bomb | itm_powder_keg (Powder Keg) | library |  |  |  | kind: item asset for a weapon slot |
| vehicle:dusty_mare | Dusty Mare | veh_fb_pack_mule (Pack Mule) | library |  | 1.6 | veh_fb_riding_reindeer 3.2 | poor match (library has veh_fb_riding_reindeer at 3.2) |
| ped:rail_worker | rail_worker | chr_fb_cantina_regular (Cantina Regular) | library |  | 0.6 | chr_fb_rail_boss 5.9 | poor match (library has chr_fb_rail_boss at 5.9) |

### Other entity slots

| slot | for | asset | source | hue | text |
|---|---|---|---|---|---|
| player | Wade Cutter | gen:player (lean cowboy, long tan duster, wide brown hat, red bandana, s) | generated |  |  |
| enemy:posse_deputy | Posse Deputy | enm_posse_deputy (Posse Deputy) | library |  | 13.7 |
| enemy:posse_rifleman | Posse Rifleman | gen:enemy:posse_rifleman (rooftop marksman, black hat, long rifle with glinting sight,) | generated |  |  |
| enemy:bandit_gunner | Bandit Gunner | enm_fb_outlaw_gunslinger (Outlaw Gunslinger) | library |  | 5 |
| enemy:dynamite_tosser | Dynamite Tosser | gen:enemy:dynamite_tosser (rail worker, soot-black face, orange overalls, red dynamite ) | generated |  |  |
| enemy:iron_guard | Iron Guard | gen:enemy:iron_guard (burly guard, steel plate shield, black bowler hat, grey rail) | generated |  |  |
| npc:rosa_quill | Rosa Quill | chr_fb_saloon_keeper (Saloon Keeper) | library |  | 17.9 |
| npc:mabel_hatch | Mabel Hatch | chr_fb_settler_mechanic (Settler Mechanic) | library |  | 4.6 |
| npc:otis_pike | Otis Pike | chr_fb_general_trader (General Store Trader) | library |  | 7.8 |
| npc:sheriff_amos_brand | Sheriff Amos Brand | chr_fb_prospector (Old Prospector) | library |  | 5.7 |
| npc:jody_reed | Jody Reed | chr_fb_ranch_hand (Ranch Hand) | library |  | 5.1 |
| npc:sam_tully | Sam Tully | gen:npc:sam_tully (young stable hand, straw hat, oversized overalls, hay fork, ) | generated |  |  |
| npc:hank_moss | Hank Moss | chr_fb_rail_boss (Rail Boss) | library |  | 4.5 |
| npc:cass_dunn | Cass Dunn | chr_fb_scrap_trader (Scrap Trader) | library |  | 4.7 |
| npc:lu_fenn | Lu Fenn | chr_fb_race_mechanic (Race Mechanic) | library |  | 3 |
| item:silver_dollars | Silver Dollars | itm_coin_stack (Coin Stack) | library |  | 10.6 |
| item:strongbox | Strongbox | itm_mysterious_box (Mysterious Box) | library |  | 5.4 |
| item:rail_ledger | Rail Ledger | itm_account_ledger (Account Ledger) | library |  | 19.3 |
| item:trestle_key | Trestle Key | itm_iron_key (Iron Key) | library |  | 7.4 |
| item:canteen | Canteen | gen:item:canteen (Canteen round tin water canteen, canvas cover, brown strap) | generated |  |  |
| item:leather_vest | Leather Vest | itm_leather_armour (Leather Armour) | library |  | 8.5 |
| item:dart_ammo | Dart Ammo | itm_pistol_ammo (Pistol Ammo) | library |  | 8 |
| item:tin_star_badges | Tin Star Badges | itm_silver_star (Silver Star) | library |  | 9.4 |
| item:dust_bomb_pack | Dust Bomb | itm_round_bomb (Round Bomb) | library |  | 11 |
| item:fast_horse | Swift Mustang | itm_car_keys_red (Car Keys Red) | library |  | 2.9 |
| item:sneak_boots | Soft Boots | itm_winged_boots (Winged Boots) | library |  | 5.4 |
| item:old_stable_deed | Old Stable Deed | itm_sealed_letter (Sealed Letter) | library |  | 9 |
| item:torn_note | Torn Note | itm_torn_page (Torn Page) | library |  | 12.5 |
| item:torn_telegram | Torn Telegram | itm_folded_note (Folded Note) | library |  | 16.6 |
| item:rosas_deed | Rosa's Deed | itm_folded_note (Folded Note) | library |  | 15.2 |
| item:bandit_map | Bandit Map | itm_map_scrap (Map Scrap) | library |  | 12.1 |
| weapon:fists | Fists | wpn_gloved_fist (Gloved Fist) | library |  | 19.1 |
| weapon:dart_revolver | Dart Revolver | wpn_revolver (Revolver) | library |  | 7.1 |
| weapon:thunder_rifle | Thunder Rifle | wpn_sniper_rifle (Sniper Rifle) | library |  | 7 |
| vehicle:ranch_horse | Ranch Horse | veh_fb_war_horse (Black War Horse) | library |  | 4.5 |
| vehicle:desert_racer | Desert Racer | veh_fb_shaggy_pony (Shaggy Pony) | library |  | 4.1 |
| vehicle:stagecoach | Stagecoach | veh_box_truck (Box Truck) | library |  | 5 |
| vehicle:supply_wagon | Supply Wagon | veh_covered_wagon (Covered Wagon) | library |  | 8.2 |
| vehicle:posse_horse | Posse Horse | veh_fb_war_horse (Black War Horse) | library | 120 | 10.7 |
| vehicle:_wreck_heavy | _wreck_heavy | veh_wreck_truck_dirs (Burnt Truck Hulk) | library |  |  |
| ped:saloon_regular | saloon_regular | chr_fb_cattle_hand (Cattle Hand) | library |  | 6.1 |
| ped:rancher | rancher | chr_fb_homesteader (Homesteader) | library |  | 6.9 |

### World slots (148 unflagged)

| slot | asset | alts |
|---|---|---|
| portrait:player | gen:player (lean cowboy, long tan duster, wide brown hat, red bandana, s) | 0 |
| proj:posse_rifleman | prj_bullet_tracer (Bullet Tracer) | 3 |
| proj:bandit_gunner | prj_bullet_tracer (Bullet Tracer) | 3 |
| proj:dynamite_tosser | prj_fuse_bomb_shot (Fuse Bomb Shot) | 3 |
| proj:cornelius_vane | prj_bullet_tracer (Bullet Tracer) | 3 |
| portrait:rosa_quill | chr_fb_saloon_keeper (Saloon Keeper) | 0 |
| portrait:mabel_hatch | chr_fb_settler_mechanic (Settler Mechanic) | 0 |
| portrait:otis_pike | chr_fb_general_trader (General Store Trader) | 0 |
| portrait:sheriff_amos_brand | chr_fb_prospector (Old Prospector) | 0 |
| portrait:jody_reed | chr_fb_ranch_hand (Ranch Hand) | 0 |
| portrait:sam_tully | gen:npc:sam_tully (young stable hand, straw hat, oversized overalls, hay fork, ) | 0 |
| portrait:hank_moss | chr_fb_rail_boss (Rail Boss) | 0 |
| portrait:cass_dunn | chr_fb_scrap_trader (Scrap Trader) | 0 |
| portrait:lu_fenn | chr_fb_race_mechanic (Race Mechanic) | 0 |
| proj:dart_revolver | prj_bullet_tracer (Bullet Tracer) | 3 |
| proj:thunder_rifle | prj_bullet_tracer (Bullet Tracer) | 3 |
| proj:dust_bomb | prj_fire_pot_shot (Fire Pot Shot) | 3 |
| object:home_safehouse | prop_poi_thatched_cottage (Thatched Cottage) | 0 |
| objtype:safehouse:village | prop_poi_thatched_cottage (Thatched Cottage) | 0 |
| object:old_stable_garage | prop_poi_stable (Stable) | 0 |
| objtype:garage:village | prop_poi_stable (Stable) | 0 |
| object:gulch_sign | prop_village_village_signpost (Village Signpost) | 2 |
| objtype:sign:village | obj_sign_wood (Wood Sign) | 2 |
| object:canyon_sign | obj_sign_wood (Wood Sign) | 2 |
| objtype:sign:desert | obj_sign_wood (Wood Sign) | 2 |
| object:canteen_chest | obj_chest_wood (Wood Chest) | 0 |
| objtype:chest:farm | obj_chest_wood (Wood Chest) | 0 |
| object:badge_pickup | obj_pickup_wood (Wood Pickup) | 0 |
| objtype:pickup:desert | obj_pickup_wood (Wood Pickup) | 0 |
| object:wagon_target_a | obj_breakable_tech (Metal Breakable) | 0 |
| objtype:breakable:factory | obj_breakable_tech (Metal Breakable) | 0 |
| object:wagon_target_b | obj_breakable_tech (Metal Breakable) | 0 |
| object:wagon_target_c | obj_breakable_tech (Metal Breakable) | 0 |
| object:trestle_gate | obj_door_tech (Metal Door) | 0 |
| objtype:door:factory | obj_door_tech (Metal Door) | 0 |
| object:bridge_portal | obj_portal_tech (Metal Portal) | 0 |
| objtype:portal:factory | obj_portal_tech (Metal Portal) | 0 |
| object:bridge_checkpoint | obj_checkpoint_wood (Wood Checkpoint) | 0 |
| objtype:checkpoint:mountain | obj_checkpoint_wood (Wood Checkpoint) | 0 |
| poi:safehouse:village | prop_poi_ranch_house (Ranch House) | 0 |
| landmark:rosas_saloon | prop_poi_ranch_house (Ranch House) | 6 |
| poi:armory:village | prop_poi_gunsmith (Gunsmith) | 0 |
| landmark:pikes_gunsmith | prop_poi_gunsmith (Gunsmith) | 5 |
| poi:property:village | prop_poi_adobe_house (Adobe House) | 0 |
| landmark:old_stable | prop_poi_adobe_house (Adobe House) | 4 |
| terrain:village:road | tex_road_dirt_road (Dirt Road) | 1 |
| terrain:village:marking | tex_city_marking (City Lane Marking) | 6 |
| terrain:village:sidewalk | tex_fb_village_sidewalk (Village Sidewalk) | 0 |
| terrain:village:facade | tex_fb_facade_village_stone (Village Stone Facade) | 2 |
| terrain:village:roof | tex_fb_village_roof (Village Roof) | 0 |
| poi:landmark:farm | prop_poi_train_depot (Train Depot) | 11 |
| landmark:stagecoach_road | prop_poi_train_depot (Train Depot) | 5 |
| poi:race_start:farm | prop_poi_rodeo_gate (Rodeo Gate) | 0 |
| landmark:horseshoe_corral | prop_poi_rodeo_gate (Rodeo Gate) | 6 |
| poi:tower:farm | prop_poi_timber_water_tower (Timber Water Tower) | 0 |
| landmark:windmill_lookout | prop_poi_timber_water_tower (Timber Water Tower) | 7 |
| poi:property:farm | prop_poi_adobe_house (Adobe House) | 0 |
| landmark:windmill_cabin | prop_poi_adobe_house (Adobe House) | 5 |
| terrain:farm:road | tex_road_dirt_road (Dirt Road) | 0 |
| terrain:farm:facade | tex_fb_facade_farm_barn (Farm Barn Facade) | 2 |
| terrain:farm:roof | tex_fb_farm_roof (Farm Roof) | 0 |
| poi:camp:desert | prop_poi_wagon_camp (Wagon Camp) | 0 |
| landmark:rattler_camp | prop_poi_wagon_camp (Wagon Camp) | 7 |
| poi:landmark:desert | prop_poi_train_depot (Train Depot) | 11 |
| landmark:echo_pass | prop_poi_train_depot (Train Depot) | 6 |
| poi:ruin:desert | prop_poi_mission_ruin (Mission Ruin) | 0 |
| landmark:bone_arch | prop_poi_mission_ruin (Mission Ruin) | 7 |
| poi:job:desert | prop_poi_wanted_board (Wanted Board) | 1 |
| landmark:bounty_board | prop_poi_wanted_board (Wanted Board) | 7 |
| terrain:desert:road | tex_fb_desert_road (Desert Road) | 2 |
| terrain:desert:facade | tex_fb_facade_adobe (Adobe Facade) | 2 |
| terrain:desert:roof | tex_fb_desert_roof (Desert Roof) | 0 |
| poi:hangout:factory | prop_poi_saloon (Saloon) | 0 |
| landmark:mabels_depot | prop_poi_saloon (Saloon) | 7 |
| poi:tower:factory | prop_poi_timber_water_tower (Timber Water Tower) | 0 |
| landmark:water_tower | prop_poi_timber_water_tower (Timber Water Tower) | 8 |
| poi:job:factory | prop_poi_stagecoach_station (Stagecoach Station) | 1 |
| landmark:powder_shed | prop_poi_stagecoach_station (Stagecoach Station) | 7 |
| landmark:rail_parcel_run | prop_poi_stagecoach_station (Stagecoach Station) | 7 |
| terrain:factory:road | tex_fb_factory_road (Factory Road) | 0 |
| terrain:factory:marking | tex_fb_factory_marking (Factory Lane Marking) | 0 |
| terrain:factory:sidewalk | tex_fb_factory_sidewalk (Factory Sidewalk) | 0 |
| terrain:factory:facade | tex_fb_facade_factory_brick (Factory Brick Facade) | 2 |
| terrain:factory:roof | tex_fb_factory_roof (Factory Roof) | 0 |
| backdrop:factory:far | bg_factory_far (Factory Far Layer) | 0 |
| backdrop:factory:mid | bg_factory_mid (Factory Mid Layer) | 0 |
| backdrop:factory:near | bg_factory_near (Factory Near Layer) | 0 |
| backdrop:mountain:far | bg_mountain_far (Mountain Far Layer) | 0 |
| backdrop:mountain:mid | bg_mountain_mid (Mountain Mid Layer) | 0 |
| backdrop:mountain:near | bg_mountain_near (Mountain Near Layer) | 0 |
| backdrop:village:far | bg_village_far (Village Far Layer) | 0 |
| backdrop:village:mid | bg_village_mid (Village Mid Layer) | 0 |
| backdrop:village:near | bg_village_near (Village Near Layer) | 0 |
| landmark:guard_post | prop_mountain_beacon_post (Beacon Post) | 1 |
| landmark:high_span | prop_poi_outlaw_hideout (Outlaw Hideout) | 11 |
| landmark:poi_1 | prop_black_spire_gate (Black Spire Gate) | 11 |
| objtype:chest:village | obj_chest_wood (Wood Chest) | 0 |
| objtype:door:mountain | obj_door_wood (Wood Door) | 0 |
| objtype:door:village | obj_door_wood (Wood Door) | 0 |
| prop:desert:bush | prop_desert_agave (Agave) | 2 |
| prop:desert:container | prop_desert_clay_urn (Clay Urn) | 2 |
| prop:desert:light | prop_desert_brass_lamp (Brass Lamp) | 2 |
| prop:desert:rock | prop_desert_ox_skull_rock (Ox Skull Rock) | 2 |
| prop:desert:small | prop_desert_desert_flowers (Desert Flowers) | 2 |
| prop:desert:tall | prop_desert_date_palm (Date Palm) | 3 |
| prop:factory:container | prop_factory_coal_hopper (Coal Hopper) | 2 |
| prop:factory:furniture | prop_factory_control_desk (Control Desk) | 1 |
| prop:factory:light | prop_factory_furnace_window (Furnace Window) | 2 |
| prop:factory:sign | prop_factory_danger_sign (Danger Sign) | 1 |
| prop:farm:bush | prop_farm_cabbage_row (Cabbage Row) | 2 |
| prop:farm:light | prop_farm_barn_lantern (Barn Lantern) | 2 |
| prop:farm:sign | prop_farm_farm_sign (Farm Sign) | 1 |
| prop:farm:small | prop_farm_carrots (Carrots) | 2 |
| prop:farm:tall | prop_farm_apple_tree (Apple Tree) | 2 |
| prop:farm:water | prop_farm_pond_reeds (Pond Reeds) | 1 |
| prop:meadow:tall | prop_meadow_blossom_tree (Blossom Tree) | 2 |
| prop:mountain:bush | prop_mountain_alpine_shrub (Alpine Shrub) | 4 |
| prop:mountain:container | prop_mountain_backpack (Backpack) | 2 |
| prop:mountain:furniture | prop_mountain_bedroll (Bedroll) | 1 |
| prop:mountain:light | prop_mountain_beacon_post (Beacon Post) | 2 |
| prop:mountain:rock | prop_mountain_cracked_rock (Cracked Rock) | 2 |
| prop:mountain:sign | prop_mountain_trail_sign (Trail Sign) | 1 |
| prop:mountain:small | prop_mountain_mountain_flowers (Mountain Flowers) | 2 |
| prop:mountain:structure | prop_mountain_mountain_hut (Mountain Hut) | 11 |
| prop:mountain:tall | prop_mountain_mountain_pine (Mountain Pine) | 2 |
| prop:village:container | prop_village_apple_barrel (Apple Barrel) | 2 |
| prop:village:furniture | prop_village_market_bench (Market Bench) | 1 |
| prop:village:furniture:home | prop_village_tavern_table (Tavern Table) | 0 |
| prop:village:light | prop_village_candle_window_lamp (Candle Window Lamp) | 2 |
| prop:village:sign | prop_village_village_signpost (Village Signpost) | 1 |
| prop:village:structure | prop_village_village_tavern (Village Tavern) | 11 |
| prop:village:wall | prop_village_cottage_window (Cottage Window) | 1 |
| terrain:desert:floor | tex_desert_floor (Desert Floor) | 0 |
| terrain:desert:path | tex_desert_path (Desert Path) | 0 |
| terrain:desert:wall | tex_desert_wall (Desert Wall) | 3 |
| terrain:factory:floor | tex_factory_floor (Factory Floor) | 0 |
| terrain:factory:path | tex_factory_path (Factory Path) | 0 |
| terrain:factory:wall | tex_factory_wall (Factory Wall) | 3 |
| terrain:farm:floor | tex_farm_floor (Farm Floor) | 0 |
| terrain:farm:path | tex_farm_path (Farm Path) | 0 |
| terrain:farm:wall | tex_farm_wall (Farm Wall) | 3 |
| terrain:meadow:floor | tex_meadow_floor (Meadow Floor) | 0 |
| terrain:mountain:floor | tex_mountain_floor (Mountain Floor) | 0 |
| terrain:mountain:path | tex_mountain_path (Mountain Path) | 0 |
| terrain:mountain:wall | tex_mountain_wall (Mountain Wall) | 2 |
| terrain:village:floor | tex_village_floor (Village Floor) | 0 |
| terrain:village:path | tex_village_path (Village Path) | 0 |
| terrain:village:wall | tex_village_wall (Village Wall) | 3 |

Bundle slots the need list does not name (7): titlecard, fx:explosion, fx:fire, fx:smoke, fx:debris_metal, fx:scorch, vehicle:_wreck_cart

## Player-facing text

Every string the model wrote, roughly in the order a player meets them (the pipeline's text dump). The engine's own instructions are in the stage tables above.

```
Tagline: Ride, rob and outrun the posse across the frontier, then face Cornelius Vane at the bridge.
Synopsis: You are Wade Cutter, a quiet drifter who takes jobs for Rosa Quill in Dry Gulch. Steal horses, rob stagecoaches, shoot from cover and lose the Sheriff's Posse in the Red Canyons. Then break through the Trestle Bridge and defeat Cornelius Vane.
Goal: Defeat Cornelius Vane on the Trestle Bridge and stop his land grab.

## Intro
- Defeat Cornelius Vane on the Trestle Bridge to stop his land grab.
- The first step: Talk to Rosa Quill at Rosa's Saloon. You start in Dry Gulch.
- Vane wants every town on the rail line, and the Sheriff's Posse is hunting you.

## Quests
* Borrowed Horse (main): Steal a horse from the Old Stable yard in Dry Gulch and ride it to Rosa's Saloon. Rosa pays you and gives you the Dart Revolver.
    1. Steal the Ranch Horse at the Old Stable    [steal ranch_horse -> rosas_saloon]
    2. Lose the Posse Deputy around Dry Gulch    [escape ]
    3. Talk to Rosa Quill at Rosa's Saloon    [talk rosa_quill]
* Stagecoach Road Job (main): Rob the Strongbox from the Stagecoach on Stagecoach Road in Mesa Ranches, then lose the posse in the Red Canyons. Mesa Ranches and the Red Canyons open up, and Rosa pays you.
    1. Reach Stagecoach Road in Mesa Ranches    [reach stagecoach_road]
    2. Defeat 3 Bandit Gunners guarding the Stagecoach    [defeat bandit_gunner x3]
    3. Take the Strongbox from the Stagecoach    [collect strongbox]
    4. Lose the posse in the Red Canyons    [escape ]
    5. Bring the Strongbox to Rosa Quill at Rosa's Saloon    [deliver strongbox -> rosa_quill]
* Powder for Pike (main): Haul Otis Pike's powder cart from Pike's Gunsmith to Horseshoe Corral. Otis then sells you Dust Bombs and the Leather Vest.
    1. Drive the Supply Wagon to Horseshoe Corral    [drive  -> horseshoe_corral]
    2. Talk to Lu Fenn at Horseshoe Corral    [talk lu_fenn]
* The Courier's Trail (main): Talk to Jody Reed at the Windmill Lookout, defeat 3 Rattler Bandits in the Red Canyons, then find the Rail Ledger. Talk to Jody Reed at the Windmill Lookout. You learn to sneak.
    1. Talk to Jody Reed at Windmill Lookout    [talk jody_reed]
    2. Reach the Rattler Camp in the Red Canyons    [reach rattler_camp]
    3. Defeat 3 Rattler Bandits at Rattler Camp    [defeat rattler_bandit x3]
    4. Take the Rail Ledger from Rattler Camp    [collect rail_ledger]
* Horseshoe Dash: Race a borrowed Desert Racer from Horseshoe Corral through 5 checkpoints to Windmill Lookout. Pays Silver Dollars every win.
    1. Race to Windmill Lookout in the Mesa Ranches    [race horseshoe_corral -> windmill_lookout x5]
* A Roof of Your Own (main): Vane doubled your bounty. Buy the Old Stable in Dry Gulch, then lose the posse inside it. You get a safehouse that clears your bounty.
    1. Buy the Old Stable in Dry Gulch    [buy old_stable]
    2. Ride to the Old Stable in Dry Gulch    [drive  -> old_stable]
    3. Lose the Sheriff's Posse    [escape ]
* Witness Ride (main): Talk to Mabel Hatch at Mabel's Depot in Railhead Yards. Take her to Echo Pass in the Red Canyons and beat the bandits there.
    1. Talk to Mabel Hatch at Mabel's Depot    [talk mabel_hatch]
    2. Escort Mabel Hatch to Echo Pass    [escort mabel_hatch -> echo_pass]
    3. Defeat 3 Rattler Bandits at Echo Pass    [defeat rattler_bandit x3]
    4. Talk to Mabel Hatch at Mabel's Depot    [talk mabel_hatch]
* Who Holds the Ledger (main): Meet Sheriff Brand at Rosa's Saloon and choose who gets the Rail Ledger. Brand clears your name; Rosa pays you Silver Dollars.
    1. Ride to Rosa's Saloon in Dry Gulch    [drive  -> rosas_saloon]
    2. Talk to Sheriff Amos Brand at Rosa's Saloon    [talk sheriff_amos_brand]
    3. Talk to Sheriff Amos Brand in Dry Gulch    [talk sheriff_amos_brand]
    4. Talk to Rosa Quill at Rosa's Saloon    [talk rosa_quill]
* Rattler Bounty: Beat 4 Rattler Bandits around Echo Pass in Red Canyons for the bounty board. Pays Silver Dollars every time.
    1. Defeat 4 Rattler Bandits at Echo Pass    [defeat rattler_bandit x4]
    2. Reach Bone Arch in Red Canyons    [reach bone_arch]
* Wagon Fire (main): Blow up 3 Supply Wagons in Railhead Yards. Mabel Hatch's rail crews turn to your side and she pays you.
    1. Destroy 3 Supply Wagons    [destroy supply_wagon x3]
    2. Lose the Iron Road guards near the Water Tower    [escape ]
    3. Reach Mabel's Depot in the Railhead Yards    [reach mabels_depot]
* Get Sam Out (main): Sneak past Hank Moss and the Iron Guards into the Powder Shed and lead Sam Tully out alive. Mabel gives you the Trestle Key.
    1. Follow Hank Moss to the Powder Shed without being seen    [tail hank_moss -> powder_shed]
    2. Defeat 3 Iron Guards at the Powder Shed    [defeat iron_guard x3]
    3. Talk to Sam Tully at the Old Stable    [talk sam_tully]
    4. Escort Sam Tully to Mabel's Depot    [escort sam_tully -> mabels_depot]
* Tin Star Hunt: Find hidden stashes across the frontier to collect Tin Star Badges. You get Silver Dollars for the search.
    1. Find a Tin Star Badges    [discover collectible]
    2. Collect 8 Tin Star Badges    [collect tin_star_badges x6]
* Showdown at the High Span (main): Reach the Trestle Bridge, reach the High Span on the Trestle Bridge, then defeat Cornelius Vane on the Trestle Bridge.
    1. Ride to the Guard Post at Trestle Bridge    [reach trestle_bridge]
    2. Clear the Iron Guards on the Trestle Bridge    [clear trestle_bridge]
    3. Reach the High Span    [reach high_span]
    4. Defeat Cornelius Vane on the High Span    [defeat cornelius_vane]

## Regions
* Banner: Dry Gulch: talk to Rosa Quill at Rosa's Saloon to start.
    sign: Pike's Gunsmith sells guns and Leather Vests. Rosa's Saloon has jobs.
* Banner: Mesa Ranches: Bandit Gunners guard Stagecoach Road.
* Banner: Red Canyons: Rattler Bandits rush you in narrow passes.
    sign: Hide in the narrow passes to lose the posse. Hold sneak to stay hidden.
* Banner: Railhead Yards
* Banner: Trestle Bridge: Cornelius Vane waits on the High Span.

## Conversations
### Rosa Quill (Saloon keeper and main quest giver, Dry Gulch)
  entry [quest borrowed_horse active] -> horse_active
  entry [quest stagecoach_road_job active] -> coach_active
  entry [quest a_roof_of_your_own active] -> roof_active
  entry [quest witness_ride active] -> witness_active
  entry [quest who_holds_the_ledger done] -> after_ledger
  entry [default] -> first
  first: Rosa Quill: I have jobs. First, Borrowed Horse: steal the Ranch Horse and ride it to Rosa's Saloon in Dry Gulch. Escape the posse. I pay in Silver Dollars.
  more: Rosa Quill: Next, Stagecoach Road Job: go to Stagecoach Road in the Mesa Ranches and beat 3 Bandit Gunners. Find the Strongbox and bring it to me.
  more2: Rosa Quill: Later, A Roof of Your Own: buy the Old Stable in Dry Gulch and ride there. It hides you from the posse. I like a safe place.
  horse_active: Rosa Quill: Steal the Ranch Horse and ride it to Rosa's Saloon in Dry Gulch. Then lose the law. Horses don't walk themselves.
  coach_active: Rosa Quill: Reach the Stagecoach Road in the Mesa Ranches, rob the coach and bring me the Strongbox. Mind the Bandit Gunners.
  roof_active: Rosa Quill: Buy the Old Stable in Dry Gulch. You'll need Silver Dollars. Sam Tully comes with it, and he eats a lot.
  witness_active: Rosa Quill: Talk to Mabel Hatch at Mabel's Depot in the Railhead Yards. She knows Vane's secrets and wants out.
  after_ledger: Rosa Quill: The Ledger is dealt with. Next, see Mabel Hatch at Mabel's Depot in Railhead Yards. Vane isn't done.
### Mabel Hatch (Rail boss and second giver, Railhead Yards)
  entry [quest witness_ride active] -> witness
  entry [quest get_sam_out active] -> sam_active
  entry [quest wagon_fire active] -> wagon_active
  entry [default] -> first
  first: Mabel Hatch: Wagon Fire: Destroy 3 Supply Wagons in Railhead Yards. Vane loses cargo and you earn Silver Dollars. Then Get Sam Out: follow Hank Moss to Powder Shed unseen. I'm tired of this.
  witness: Mabel Hatch: Get Sam Out: follow Hank Moss to Powder Shed unseen. Beat 3 Iron Guards, then take Sam Tully to my Depot. Hank's boys watch me.
  wagon_active: Mabel Hatch: Destroy 3 Supply Wagons in Railhead Yards. Dynamite Tossers guard them, so keep moving.
  sam_active: Mabel Hatch: Follow Hank Moss to Powder Shed in the Railhead Yards without being seen. Free Sam there, and I'll give you the Trestle Key.
### Otis Pike (Gunsmith and shopkeeper, Dry Gulch) sells: Dart Ammo 20, Canteen 20, Leather Vest 60, Dust Bomb 60, Thunder Rifle 150, Swift Mustang 400
  entry [quest powder_for_pike active] -> active
  entry [default] -> first
  first: Otis Pike: Powder for Pike: Ride to Horseshoe Corral in the Mesa Ranches and talk to Lu Fenn about my fence money. You get a reward. Fine, I'll show my goods.
  shop: Otis Pike: Dart Ammo reloads your guns. Canteen heals you. Leather Vest soaks hits. Dust Bomb blasts a crowd. Thunder Rifle is a strong charged shot. Swift Mustang is a faster horse. Pay silver.
  active: Otis Pike: Ride to Horseshoe Corral in the Mesa Ranches and talk to Lu Fenn. I still sell ammo, vests and rifles, Kid.
### Sheriff Amos Brand (Lawman, Dry Gulch)
  entry [quest who_holds_the_ledger active] -> choose
  entry [flag chose_give_brand is] -> done_brand
  entry [flag chose_give_rosa is] -> done_rosa
  entry [default] -> first
  first: Sheriff Amos Brand: Who Holds the Ledger: Ride to Rosa's Saloon in Dry Gulch. We talk there about the Rail Ledger. I will fix your bounty if it helps. Fair warning, my Riflemen sit on roofs.
  choose: Sheriff Amos Brand: Mr. Cutter, who gets the Rail Ledger? Me, and the law clears your name. Or Rosa, and she pays you.
      > "Give the Rail Ledger to Sheriff Brand" {set_flag chose_give_brand}
      > "Give the Rail Ledger to Rosa Quill" {set_flag chose_give_rosa}
  brand_ok: Sheriff Amos Brand: The law thanks you. Your bounty ends after Vane falls. Next, talk to Rosa Quill at Rosa's Saloon.
  rosa_ok: Sheriff Amos Brand: Rosa, then. I don't like it, but it's your choice. Talk to Rosa Quill at Rosa's Saloon for your pay.
  done_brand: Sheriff Amos Brand: You trusted the law, Mr. Cutter. Finish Vane, and I will clear your bounty for good.
  done_rosa: Sheriff Amos Brand: Rosa has the Ledger. Stay out of my sights, Mr. Cutter.
### Cornelius Vane (Rail baron and final boss, Trestle Bridge)
  entry [flag chose_give_brand is] -> again
  entry [flag chose_give_rosa is] -> again2
  entry [default] -> first
  first: Cornelius Vane: My dear Mr. Cutter, I wait on the Trestle Bridge. Come and try. My Iron Guards will enjoy it.
  again: Cornelius Vane: You gave the Ledger to that sheriff? Charming. I will still own this frontier, my dear Mr. Cutter.
  again2: Cornelius Vane: You gave Rosa my Ledger? Bold. I'll take her land and your hat, my dear Mr. Cutter.
### Jody Reed (Informant, Mesa Ranches)
  entry [quest the_couriers_trail done] -> done
  entry [quest the_couriers_trail active] -> active
  entry [default] -> first
  first: Jody Reed: Talk to me at Windmill Lookout first. Then follow Hank Moss to Rattler Camp in the Red Canyons without being seen. Find the Rail Ledger there and I'll pay you.
  first2: Jody Reed: Hank Moss will pass the Windmill Lookout soon. Stay behind him, not too close. I need the silver for my ticket out.
  active: Jody Reed: Follow Hank Moss to Rattler Camp in the Red Canyons without being seen. Stay behind him, Boss.
  done: Jody Reed: You got the Rail Ledger. Good work, Boss. Rosa will want to hear about it.
### Sam Tully (Stable hand, Dry Gulch)
  entry [quest get_sam_out done] -> saved
  entry [quest get_sam_out active] -> rescued
  entry [default] -> first
  first: Sam Tully: Welcome to the Old Stable, Mr. Wade. The horses are fed and ready. Buy this place and you can hide here when the posse chases you.
  rescued: Sam Tully: Take Sam Tully to Mabel's Depot in the Railhead Yards. Stay close, Mr. Wade. I am scared, but I can ride.
  saved: Sam Tully: I am safe thanks to you, Mr. Wade. Now I can get back to the horses.
### Hank Moss (Vane's lieutenant, Railhead Yards)
  entry [quest wagon_fire done] -> done
  entry [default] -> first
  first: Hank Moss: Iron Road Company will stop you, Drifter trash. I will take Mabel's job and Vane will thank me for your hat. Turn back while you can.
  done: Hank Moss: You burned our wagons, Drifter trash. I will get you for that, and I will laugh while I do it.
### Cass Dunn (Bandit leader, Red Canyons)
  entry [quest witness_ride done] -> later
  entry [default] -> first
  first: Cass Dunn: Head on to the Railhead Yards next, Stranger. Vane's men ride through here too. I hate them as much as you, so I let you pass.
  later: Cass Dunn: Head on to the Railhead Yards, Stranger. The Rattler Bandits keep the canyons. You keep out of our way.
### Lu Fenn (Race host, Mesa Ranches)
  entry [quest a1_horseshoe_dash done] -> done
  entry [quest a1_horseshoe_dash active] -> active
  entry [default] -> first
  first: Lu Fenn: Race to Windmill Lookout in the Mesa Ranches, Champ! Ride through every checkpoint from Horseshoe Corral. Win and you earn Silver Dollars.
  first2: Lu Fenn: The crowd loves a fast rider. I need them coming back, so give them a show!
  active: Lu Fenn: Race to Windmill Lookout in the Mesa Ranches, Champ! Hit every checkpoint on the way.
  done: Lu Fenn: Great ride, Champ! Come back any time for another race.

## Items
- Silver Dollars (currency): Buy guns, ammo, a Swift Mustang and the Old Stable from shops. Earned from jobs.
- Strongbox (quest): Stolen cargo from the Stagecoach Road. Bring it to Rosa Quill at Rosa's Saloon.
- Rail Ledger (quest): Proof of Vane's land grab. Give it to Sheriff Amos Brand or to Rosa Quill; your choice sets the ending.
- Trestle Key (quest): Opens the trestle_gate so you can ride to the Trestle Bridge.
- Canteen (consumable): Restores your health when you pick it up. Found at the Mesa Ranches.
- Leather Vest (armor): Soaks up damage from hits. Buy it from Otis Pike at Pike's Gunsmith.
- Dart Ammo (ammo): Reloads your Dart Revolver. Buy more from Otis Pike at Pike's Gunsmith.
- Tin Star Badges (collectible): Hidden set of 8 across the frontier. Collect them all for a reward from Windmill Lookout.
- Thunder Rifle (weapon): Charged long-range rifle for shots at tough foes like Iron Guards. Buy it from Otis Pike.
- Dust Bomb (consumable): Throw to blind enemies in a dust cloud. Buy it from Otis Pike at Pike's Gunsmith.
- Swift Mustang (vehicle): Swift Mustang: a faster horse that helps you escape the Sheriff's Posse. Buy it from Otis Pike.
- Soft Boots (ability): Soft Boots let you sneak past guards in the Red Canyons without being seen.
- Old Stable Deed (quest): Buy the Old Stable in Dry Gulch. It pays you silver every day and can hide you from the posse.
- Torn Note (note): (no description)
- Torn Telegram (note): Vane to Hank Moss: watch Mabel Hatch at the Depot. She talks too much about the books.
- Rosa's Deed (note): A land deed in Rosa Quill's name. It covers half the land along Vane's planned rail line.
- Bandit Map (note): Cass Dunn marked Echo Pass as a safe route. Rattler Camp is two turns past the Bone Arch.

## Upgrades
- Tough Hide: Increases your maximum health.
- Thick Skin: Reduces the damage you take.

## Bosses
* Cornelius Vane, Baron of the Iron Road
    intro: Wade Cutter, you ride well. My guards shoot better. Watch my cane: when it swings wide, step back!
    phase 1 (aimed_burst, summon, sweep_melee): My cane sweeps in a wide circle. Back away when I raise it!
    phase 2 (fan, dash_combo, shield_phase): Break the 2 powder pylons and I can be hurt again.
    phase 3 (laser_sweep, aimed_burst, enrage): My rail cannon sweeps a beam. Run the other way, then shoot!
    defeat: The bridge is yours. Vane drops the Rail Ledger claim and the Iron Road is open again.

## Toasts, banners and hints from rules and quests
- [rule wanted_changed] banner: The Sheriff's Posse is after you.
- [rule wanted_changed] hint: Ride into Red Canyons and break line of sight, or ride to your Old Stable to clear your stars.
- [rule boss_phase cornelius_vane] banner: Vane is shielded. Destroy the 2 powder pylons.
- [rule boss_phase cornelius_vane] banner: Vane is enraged. Dodge the rail cannon beam.
- [borrowed_horse rewards] call: Good work. Next, ride to Stagecoach Road in Mesa Ranches. There is a Strongbox for you.
- [stagecoach_road_job rewards] call: Heard you handle a gun now. Come to Pike's Gunsmith. I have a delivery job.
- [powder_for_pike rewards] call: Wade, Vane's courier rides out at dusk. Meet me at Windmill Lookout.
- [the_couriers_trail rewards] call: You took my ledger. Your bounty is doubled. Enjoy the ride.
- [a_roof_of_your_own rewards] call: The Old Stable is yours. Ride in any time and the law loses you. Next, Mabel Hatch needs a guide.
- [witness_ride rewards] call: Railhead Yards is open to you now. Sheriff Brand wants a word at Rosa's Saloon.
- [who_holds_the_ledger rewards] call: Clever. Now my men have Sam Tully at the Powder Shed. Come and get him.
- [wagon_fire rewards] call: Hank Moss took Sam Tully to the Powder Shed. Come see me at the Depot.
- [get_sam_out rewards] call: You freed the boy. Come to the High Span and we will settle this.
- [showdown_at_the_high_span rewards] win: You defeated Cornelius Vane on the High Span of the Trestle Bridge. The Iron Road is no longer his, and the frontier is free.

## Endings
Win: You defeated Cornelius Vane on the High Span of the Trestle Bridge. The Iron Road is no longer his, and the frontier is free.
Lose: Vane's guards and his cane knocked you down on the Trestle Bridge. Keep moving, and use cover to avoid his aimed bursts.

## What the comprehension tester saw
Title screen: "Dust and Iron" - Ride, rob and outrun the posse across the frontier, then face Cornelius Vane at the bridge.

Goal shown on the title screen: Defeat Cornelius Vane on the Trestle Bridge and stop his land grab.

Opening lines:
- Defeat Cornelius Vane on the Trestle Bridge to stop his land grab.
- The first step: Talk to Rosa Quill at Rosa's Saloon. You start in Dry Gulch.
- Vane wants every town on the rail line, and the Sheriff's Posse is hunting you.

Quest log: (empty)

Map: a mission marker labelled "Rosa Quill: Borrowed Horse".

Your first conversation (with Rosa Quill):
Rosa Quill: I have jobs. First, Borrowed Horse: steal the Ranch Horse and ride it to Rosa's Saloon in Dry Gulch. Escape the posse. I pay in Silver Dollars.
Rosa Quill: Next, Stagecoach Road Job: go to Stagecoach Road in the Mesa Ranches and beat 3 Bandit Gunners. Find the Strongbox and bring it to me.
Rosa Quill: Later, A Roof of Your Own: buy the Old Stable in Dry Gulch and ride there. It hides you from the posse. I like a safe place.

```

