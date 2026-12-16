# Inspect: Rain Ring Courier

|  |  |
|---|---|
| kind | open world (city) |
| view / render / camera | top / 3d / chase |
| genre (sheet) | city_sandbox |
| open family / size | city / M |
| seed (play page) | 1542599689 |
| difficulty / minutes | standard / 40 |
| mature / themes | false / - |
| game / job | py2vam2ki6zbnduu / 75irdbqzi99xqna6 |
| cost | $2.82 |
| shipped balance | {} |
| tagline | Ride hover-bikes through a rainy ring station, smuggle Med Cases past security and reach the Governor's Spire. |
| goal | Defeat Warden Kessler at the Governor's Spire, then use the Medicine Switch. |

Prompt: An open-world city game on a rain-soaked orbital ring station. I am a hover-bike courier who smuggles medicine past corporate security. I can take any hover-bike or cargo hauler I find, earn the trust of two rival dock crews, lose the security patrols when they chase me, and at the end break into the Governor's spire to switch the station's medicine supply back on.

What the build changed:

- "Hauler at Pier Nine" was made simpler to be playable: Defeat 3 Dock Brawlers at Pier Nine; Steal the Cargo Hauler and drive it to the Rust Crew Hangar at the Kettle Docks; Escape the Ring Security; Drive to Night Clinic in Lantern Row.
- "Garden Shadows" was made simpler to be playable: Follow Wick to the Rain Garden Tower in the Hush Gardens without being seen; Defeat 3 Sec Gunners at Rain Garden Tower; Talk to Sela Marr at the Tide Crew Den.
- "Witness Run" was made simpler to be playable: Talk to Pell at Skybridge Plaza; Defeat 3 Riot Wardens at Skybridge Plaza; Take Pell to the Tide Crew Den in the Hush Gardens; Talk to Pell at the Tide Crew Den.
- "Lockdown Run" was made simpler to be playable: Drive to the Spire Gate in the Glass Mile; Reach the Spire Lobby in Governor's Spire; Defeat Warden Kessler in the Spire; Use the Medicine Switch in the Spire.

## At a glance

- Verify now, static: ok; 0 errors, 11 warnings, 0 code fixes it would apply.
- Verify now, full: ok; 0 errors, 11 warnings; 10/10 playtests won; balance found {} (shipped {}).
- Plain-text issues: 2 (text.wordy).
- World check: ok.
- Mission plan: a winning path; 10 missions on it.
- Assets: 241 slots, 3 generated, 0 missing, 10 flagged (shared 6, poor match 3, kind 2).

## Verify, static only

4516 ms. 

| severity | code | fixed | path | message | hint |
|---|---|---|---|---|---|
| warn | dialogue.unreachable_node |  | dialogues[0].nodes[1] | Node first_active of doc_juno_talk is never reached from a start or another node. | Link to "first_active" from a node's next or a choice, add it as a start, or delete it. |
| warn | dialogue.unreachable_node |  | dialogues[0].nodes[2] | Node lights_offer of doc_juno_talk is never reached from a start or another node. | Link to "lights_offer" from a node's next or a choice, add it as a start, or delete it. |
| warn | dialogue.unreachable_node |  | dialogues[0].nodes[3] | Node lights_active of doc_juno_talk is never reached from a start or another node. | Link to "lights_active" from a node's next or a choice, add it as a start, or delete it. |
| warn | dialogue.unreachable_node |  | dialogues[0].nodes[4] | Node badge_offer of doc_juno_talk is never reached from a start or another node. | Link to "badge_offer" from a node's next or a choice, add it as a start, or delete it. |
| warn | flag.unused |  | quests[1].rewards[2] | Flag "rust_trusts_nix" is set but nothing reads it, so it has no effect. | Use it in a dialogue start or choice condition, a gate or a rule, or remove the set_flag. |
| warn | flag.unused |  | quests[2].rewards[0] | Flag "lantern_row_lit" is set but nothing reads it, so it has no effect. | Use it in a dialogue start or choice condition, a gate or a rule, or remove the set_flag. |
| warn | flag.unused |  | objects[12].flag | Flag "medicine_on" is set but nothing reads it, so it has no effect. | Use it in a dialogue start or choice condition, a gate or a rule, or remove the set_flag. |
| warn | rule.never_fires |  | rules[0] | Rule hope_first_light never fires in any order of play: rule hope_first_light must fire (on var_reached hope), but its trigger or conditions never hold. | Check its trigger (var_reached hope) and conditions. |
| warn | rule.never_fires |  | rules[1] | Rule hope_full_light never fires in any order of play: rule hope_full_light must fire (on var_reached hope), but its trigger or conditions never hold. | Check its trigger (var_reached hope) and conditions. |
| warn | text.wordy |  | quests[1].stages[1].text | Stage line "Steal the Cargo Hauler and drive it to the Rust Crew Hangar at the Kettle Docks" is long. | Keep it under 70 characters. |
| warn | text.wordy |  | quests[4].stages[0].text | Stage line "Follow Wick to the Rain Garden Tower in the Hush Gardens without being seen" is long. | Keep it under 70 characters. |
| info | verify.playtests_skipped |  |  | No playtest stage ran, so ok reflects static checks only. |  |

## Verify, full (re-run now)

38444 ms. Plays with the spec's own numbers and auto-balances again (VerifyOptions takes no balance). 

| seed | skill | outcome | seconds | deaths | quests done | stuck |
|---|---|---|---|---|---|---|
| 1542599689 | mid | won | 36.9 | 0 | first_run |  |
| 1542599689 | mid | won | 145.3 | 0 | hauler_at_pier_nine |  |
| 1542599689 | mid | won | 15.2 | 0 | lights_on |  |
| 1542599689 | mid | won | 77.4 | 0 | garden_shadows |  |
| 1542599689 | mid | won | 83.8 | 0 | data_car_chase |  |
| 1542599689 | mid | won | 44.7 | 0 | junos_old_badge |  |
| 1542599689 | mid | won | 52.7 | 0 | witness_run |  |
| 1542599689 | mid | won | 115.8 | 1 | valve_locks |  |
| 1542599689 | mid | won | 39.6 | 0 | pick_your_crew |  |
| 1542599689 | mid | won | 115.6 | 0 | lockdown_run |  |

| severity | code | fixed | path | message | hint |
|---|---|---|---|---|---|
| warn | dialogue.unreachable_node |  | dialogues[0].nodes[1] | Node first_active of doc_juno_talk is never reached from a start or another node. | Link to "first_active" from a node's next or a choice, add it as a start, or delete it. |
| warn | dialogue.unreachable_node |  | dialogues[0].nodes[2] | Node lights_offer of doc_juno_talk is never reached from a start or another node. | Link to "lights_offer" from a node's next or a choice, add it as a start, or delete it. |
| warn | dialogue.unreachable_node |  | dialogues[0].nodes[3] | Node lights_active of doc_juno_talk is never reached from a start or another node. | Link to "lights_active" from a node's next or a choice, add it as a start, or delete it. |
| warn | dialogue.unreachable_node |  | dialogues[0].nodes[4] | Node badge_offer of doc_juno_talk is never reached from a start or another node. | Link to "badge_offer" from a node's next or a choice, add it as a start, or delete it. |
| warn | flag.unused |  | quests[1].rewards[2] | Flag "rust_trusts_nix" is set but nothing reads it, so it has no effect. | Use it in a dialogue start or choice condition, a gate or a rule, or remove the set_flag. |
| warn | flag.unused |  | quests[2].rewards[0] | Flag "lantern_row_lit" is set but nothing reads it, so it has no effect. | Use it in a dialogue start or choice condition, a gate or a rule, or remove the set_flag. |
| warn | flag.unused |  | objects[12].flag | Flag "medicine_on" is set but nothing reads it, so it has no effect. | Use it in a dialogue start or choice condition, a gate or a rule, or remove the set_flag. |
| warn | rule.never_fires |  | rules[0] | Rule hope_first_light never fires in any order of play: rule hope_first_light must fire (on var_reached hope), but its trigger or conditions never hold. | Check its trigger (var_reached hope) and conditions. |
| warn | rule.never_fires |  | rules[1] | Rule hope_full_light never fires in any order of play: rule hope_full_light must fire (on var_reached hope), but its trigger or conditions never hold. | Check its trigger (var_reached hope) and conditions. |
| warn | text.wordy |  | quests[1].stages[1].text | Stage line "Steal the Cargo Hauler and drive it to the Rust Crew Hangar at the Kettle Docks" is long. | Keep it under 70 characters. |
| warn | text.wordy |  | quests[4].stages[0].text | Stage line "Follow Wick to the Rain Garden Tower in the Hush Gardens without being seen" is long. | Keep it under 70 characters. |

## Plain-text issues

| code | path | message | hint |
|---|---|---|---|
| text.wordy | quests[1].stages[1].text | Stage line "Steal the Cargo Hauler and drive it to the Rust Crew Hangar at the Kettle Docks" is long. | Keep it under 70 characters. |
| text.wordy | quests[4].stages[0].text | Stage line "Follow Wick to the Rain Garden Tower in the Hush Gardens without being seen" is long. | Keep it under 70 characters. |

## World

buildWorld(spec, 1542599689): 56 areas. Checker: ok.

|  |  |
|---|---|
| size | 256 x 256 |
| districts | 5 |
| pois | 19 |
| poiKinds | {"safehouse":1,"clinic":1,"armory":1,"job":3,"hangout":2,"dock":1,"race_start":1,"property":3,"tower":2,"station":1,"garage":1,"lair":1,"landmark":1} |
| buildings | 372 |
| roads | 242 |
| interiors | 55 |
| climbs | 70 |
| secrets | 98 |

| area | region | view | size | rooms | spawns |
|---|---|---|---|---|---|
| open | lantern_row | top | 256x256 | 0 | object 9, npc 3, vehicle 25, enemy 15 |
| int_nixs_loft | lantern_row | top | 14x10 | 0 | object 1 |
| int_night_clinic | lantern_row | top | 16x12 | 0 | npc 2, object 2 |
| int_dexs_armory | lantern_row | top | 18x12 | 0 | npc 1, object 1 |
| int_rust_crew_hangar | kettle_docks | top | 18x13 | 0 | npc 1, object 1 |
| int_tide_crew_den | hush_gardens | top | 18x13 | 0 | npc 1, object 1 |
| int_koi_pond_flat | hush_gardens | top | 14x10 | 0 |  |
| int_b100 | lantern_row | top | 12x9 | 0 |  |
| int_b301 | glass_mile | top | 12x10 | 0 |  |
| int_b27 | lantern_row | top | 12x9 | 0 |  |
| int_b261 | glass_mile | top | 17x10 | 0 |  |
| int_b181 | kettle_docks | top | 18x13 | 0 |  |
| int_b76 | lantern_row | top | 14x9 | 0 |  |
| int_b45 | lantern_row | top | 12x9 | 0 |  |
| int_b150 | lantern_row | top | 12x9 | 0 |  |
| int_b327 | glass_mile | top | 13x12 | 0 |  |
| int_b93 | lantern_row | top | 13x9 | 0 |  |
| int_b273 | glass_mile | top | 17x13 | 0 |  |
| int_b81 | lantern_row | top | 14x9 | 0 |  |
| int_b8 | lantern_row | top | 14x9 | 0 |  |
| int_b290 | glass_mile | top | 13x12 | 0 |  |
| int_b202 | hush_gardens | top | 12x9 | 0 |  |
| int_b220 | hush_gardens | top | 12x9 | 0 |  |
| int_b214 | hush_gardens | top | 12x9 | 0 |  |
| int_b182 | kettle_docks | top | 17x13 | 0 |  |
| int_b145 | lantern_row | top | 12x9 | 0 |  |
| int_b319 | glass_mile | top | 14x11 | 0 |  |
| int_b287 | glass_mile | top | 18x12 | 0 |  |
| int_b282 | glass_mile | top | 13x13 | 0 |  |
| int_b154 | kettle_docks | top | 22x14 | 0 |  |
| int_b284 | glass_mile | top | 16x11 | 0 |  |
| int_b138 | lantern_row | top | 12x9 | 0 |  |
| int_b276 | glass_mile | top | 20x13 | 0 |  |
| int_b47 | lantern_row | top | 12x9 | 0 |  |
| int_b67 | lantern_row | top | 12x9 | 0 |  |
| int_b203 | hush_gardens | top | 12x11 | 0 |  |
| int_b115 | lantern_row | top | 14x9 | 0 |  |
| int_b14 | lantern_row | top | 12x9 | 0 |  |
| int_b53 | lantern_row | top | 14x9 | 0 |  |
| int_b74 | lantern_row | top | 12x9 | 0 |  |
| int_b335 | glass_mile | top | 16x10 | 0 |  |
| int_b147 | lantern_row | top | 12x9 | 0 |  |
| int_b338 | glass_mile | top | 14x13 | 0 |  |
| int_b101 | lantern_row | top | 12x10 | 0 |  |
| int_b352 | coil_yards | top | 23x16 | 0 |  |
| int_b109 | lantern_row | top | 13x9 | 0 |  |
| int_b262 | glass_mile | top | 17x12 | 0 |  |
| int_b223 | hush_gardens | top | 12x9 | 0 |  |
| int_b41 | lantern_row | top | 12x10 | 0 |  |
| int_b59 | lantern_row | top | 12x9 | 0 |  |
| int_b250 | glass_mile | top | 18x11 | 0 |  |
| int_b43 | lantern_row | top | 12x9 | 0 |  |
| int_b21 | lantern_row | top | 12x9 | 0 |  |
| int_b183 | kettle_docks | top | 19x14 | 0 |  |
| int_b317 | glass_mile | top | 14x11 | 0 |  |
| governors_spire | governors_spire | top | 73x43 | 7 | npc 1, enemy 8, object 7, boss 1 |

Open-world reach: 34530 tiles reachable with every gate closed, 42224 with gates opened.

## Districts

| region | layout / biome | difficulty | connections (gate) | enemies (weight) | boss | landmarks | district |
|---|---|---|---|---|---|---|---|
| Lantern Row (lantern_row) START | top_open / city | 2 | kettle_docks, hush_gardens | patrol_drone 3 |  | nixs_loft, night_clinic, dexs_armory, cab_rank | oldtown, density 3, traffic 3, peds 4 |
| Kettle Docks (kettle_docks) | top_open / harbor | 3 | lantern_row, glass_mile | dock_brawler 3, patrol_drone 2, sec_gunner 2 night |  | rust_crew_hangar, pier_nine, hover_race_start, parcel_run, pier_loft | harbor, density 3, traffic 3, peds 2, turf rust_crew |
| Hush Gardens (hush_gardens) | top_open / suburbs | 4 | lantern_row, glass_mile | patrol_drone 2, sec_gunner 2.5, dock_brawler 1.5 night |  | tide_crew_den, rain_garden_tower, koi_pond_flat | residential, density 2, traffic 2, peds 2, turf tide_crew |
| Glass Mile (glass_mile) | top_open / downtown | 5 | kettle_docks, hush_gardens, coil_yards [flag coil_yards_open], governors_spire [key spire_keycard] | riot_warden 3, tower_marksman 2, sec_gunner 2, patrol_drone 1 night |  | security_station, skybridge_plaza, spire_gate, gang_sweep, skybridge_suite | downtown, density 5, traffic 4, peds 4 |
| Coil Yards (coil_yards) | top_open / factory | 6 | glass_mile | riot_warden 2.5, sec_gunner 3, dock_brawler 2, tower_marksman 1 |  | valve_lock_row, pump_tower | industrial, density 3, traffic 2, peds 1 |
| Governor's Spire (governors_spire) | top_dungeon / lab | 8 | glass_mile | spire_sentry 4, sec_gunner 2, riot_warden 1.5 | warden_kessler | spire_lobby, medicine_switch |  |

## Missions and quests

Mission plan: won (paced); order: first_run > hauler_at_pier_nine > lights_on > garden_shadows > data_car_chase > junos_old_badge > witness_run > valve_locks > pick_your_crew > lockdown_run.

### First Run (first_run)

story mission, act 1, from Doc Juno, reward tier 1, rep clinic_runners +2. Take a Rain Skimmer bike in Lantern Row, grab a Med Case and lose Ring Security on the way to the Night Clinic. Doc Juno pays you and gives you the Stun Pistol.

| # | objective | stage text (model) | engine instruction | target | timer | fail |
|---|---|---|---|---|---|---|
| 1 | steal rain_skimmer -> dexs_armory | Steal the Rain Skimmer at Nix's Loft | Steal the Rain Skimmer at Nix's Loft in Lantern Row. | the Rain Skimmer (open 75,114) |  | vehicle_wrecked |
| 2 | collect med_case | Collect the Med Case at Dex's Armory | Pick up the Med Case in Lantern Row. | the Med Case (open 89,130) |  |  |
| 3 | escape ring_security | Escape the Ring Security | Lose the Ring Security: get out of sight and leave the search circle. |  |  |  |
| 4 | deliver med_case -> doc_juno | Bring the Med Case to Doc Juno at the Night Clinic | Bring the Med Case to Doc Juno in Night Clinic in Lantern Row. | Night Clinic (open 87,137) |  |  |

### Hauler at Pier Nine (hauler_at_pier_nine)

story mission, act 1, from Captain Rook, reward tier 2, requires quest first_run, rep rust_crew +3, ring_security -1. Defeat 3 Dock Brawlers at the Kettle Docks, escape the Ring Security, then drive to Night Clinic in Lantern Row. Captain Rook gives you the Riot Shield.

| # | objective | stage text (model) | engine instruction | target | timer | fail |
|---|---|---|---|---|---|---|
| 1 | defeat dock_brawler x3 | Defeat 3 Dock Brawlers at Pier Nine | Defeat 3 Dock Brawlers at the Kettle Docks (0 of 3). | a Dock Brawler (open 229,76) |  |  |
| 2 | steal cargo_hauler -> rust_crew_hangar | Steal the Cargo Hauler and drive it to the Rust Crew Hangar at the Kettle Docks | Steal the Cargo Hauler at Pier Nine at the Kettle Docks. | the Cargo Hauler (open 227,67) |  |  |
| 3 | escape ring_security | Escape the Ring Security | Lose the Ring Security: get out of sight and leave the search circle. |  |  |  |
| 4 | drive heavy -> night_clinic | Drive to Night Clinic in Lantern Row | Drive to Night Clinic in Lantern Row. Get in a heavy first. | Night Clinic (open 87,138) |  | vehicle_wrecked |

### Bring 3 Med Cases to Doc Juno (lights_on)

story mission, act 1, from Doc Juno, reward tier 2, requires quest hauler_at_pier_nine, rep clinic_runners +2. Talk to Tally at the Night Clinic. Then bring 3 Med Cases to Doc Juno to relight Lantern Row's neon.

| # | objective | stage text (model) | engine instruction | target | timer | fail |
|---|---|---|---|---|---|---|
| 1 | talk tally | Talk to Tally at the Night Clinic | Talk to Tally in Night Clinic in Lantern Row. | Night Clinic (open 87,137) |  |  |
| 2 | collect med_case x3 | Collect 3 Med Cases from the hauler at the Night Clinic | Collect 3 Med Cases (0 of 3). Collect 3 more Med Cases. 1 is in Lantern Row. | the Med Case (open 87,138) |  |  |
| 3 | deliver med_case -> doc_juno x3 | Bring 3 Med Cases to Doc Juno at the Night Clinic | Bring 3 Med Cases to Doc Juno in Night Clinic in Lantern Row (0 of 3). | Night Clinic (open 87,137) |  |  |
| 4 | reach nixs_loft | Reach Nix's Loft without being seen | Reach Nix's Loft in Lantern Row. | Nix's Loft (open 73,120) |  | spotted ring_security |

### Kettle Sprint (a1_kettle_sprint)

activity mission, act 1, from place hover_race_start, reward tier 2, repeatable, requires quest first_run, rep rust_crew +1. Race a hover-bike from Hover Race Start through 6 checkpoints along Kettle Docks to Pier Nine. Pays Credits every win.

| # | objective | stage text (model) | engine instruction | target | timer | fail |
|---|---|---|---|---|---|---|
| 1 | race hover_race_start -> pier_nine x6 | Race to Pier Nine at the Kettle Docks | Race to checkpoint 1 of 6. | checkpoint 1 (open 164,102) | 3 | time_out |

### Garden Shadows (garden_shadows)

story mission, act 2, from Sela Marr, reward tier 2, requires quest lights_on, rep tide_crew +3. Follow Wick to the Rain Garden Tower in the Hush Gardens without being seen. Sneak through Hush Gardens and follow the security courier to Rain Garden Tower without being seen.

| # | objective | stage text (model) | engine instruction | target | timer | fail |
|---|---|---|---|---|---|---|
| 1 | tail wick -> rain_garden_tower | Follow Wick to the Rain Garden Tower in the Hush Gardens without being seen | Follow Wick to the Rain Garden Tower in the Hush Gardens without being seen. | Wick (open 103,193) |  |  |
| 2 | defeat sec_gunner x3 | Defeat 3 Sec Gunners at Rain Garden Tower | Defeat 3 Sec Gunners in the Hush Gardens (0 of 3). | a Sec Gunner (open 108,69) |  |  |
| 3 | talk sela_marr | Talk to Sela Marr at the Tide Crew Den | Talk to Sela Marr in the Tide Crew Den in the Hush Gardens. | the Tide Crew Den (open 101,67) |  |  |

### Data Car Chase (data_car_chase)

story mission, act 2, from Sela Marr, reward tier 3, requires quest garden_shadows, rep tide_crew +1, ring_security -2. Chase Kessler's data car across Glass Mile and take its data. The data names Pell, a clerk who knows where the pumps are.

| # | objective | stage text (model) | engine instruction | target | timer | fail |
|---|---|---|---|---|---|---|
| 1 | reach skybridge_plaza | Reach Skybridge Plaza in Glass Mile | Reach Skybridge Plaza in the Glass Mile. | Skybridge Plaza (open 103,193) |  |  |
| 2 | chase patrol_cruiser -> security_station | Chase the Data Car to the Security Station | Wreck the Patrol Cruiser before it reaches the Security Station in the Glass Mile. | the Patrol Cruiser (open 100,198) | 3 | target_escapes patrol_cruiser, time_out |
| 3 | escape | Escape the Ring Security patrols | Lose the Ring Security: get out of sight and leave the search circle. |  |  |  |
| 4 | talk doc_juno | Talk to Doc Juno at the Night Clinic | Talk to Doc Juno in Night Clinic in Lantern Row. | Night Clinic (open 87,137) |  |  |

### Juno's Old Badge (junos_old_badge)

story mission, act 2, from Doc Juno, reward tier 2, requires quest data_car_chase, rep clinic_runners +2. Doc Juno tells you she once worked for Kessler. Meet Wick at Skybridge Plaza to learn where Pell hides. You get 2 Patch Kits.

| # | objective | stage text (model) | engine instruction | target | timer | fail |
|---|---|---|---|---|---|---|
| 1 | talk wick | Talk to Wick at Skybridge Plaza | Talk to Wick at Skybridge Plaza in the Glass Mile. | Wick (open 103,193) |  |  |
| 2 | reach tide_crew_den | Reach the Tide Crew Den in Hush Gardens | Reach the Tide Crew Den in the Hush Gardens. | the Tide Crew Den (open 101,67) |  |  |

### Witness Run (witness_run)

story mission, act 2, from Wick, reward tier 3, requires quest junos_old_badge, rep tide_crew +1. Escort Pell from Skybridge Plaza to the Tide Crew Den past Ivo's patrols. Pell's story opens the gate to Coil Yards.

| # | objective | stage text (model) | engine instruction | target | timer | fail |
|---|---|---|---|---|---|---|
| 1 | talk pell | Talk to Pell at Skybridge Plaza | Talk to Pell at Skybridge Plaza in the Glass Mile. | Pell (open 105,193) |  |  |
| 2 | defeat riot_warden x3 | Defeat 3 Riot Wardens at Skybridge Plaza | Defeat 3 Riot Wardens in the Glass Mile (0 of 3). | a Riot Warden (open 103,193) |  |  |
| 3 | escort pell -> tide_crew_den | Take Pell to the Tide Crew Den in the Hush Gardens | Go back for Pell. | Pell (open 105,193) |  | npc_dies pell |
| 4 | talk pell | Talk to Pell at the Tide Crew Den | Talk to Pell at Skybridge Plaza in the Glass Mile. | Pell (open 105,193) |  |  |

### Koi Charm Hunt (a2_koi_charm_hunt)

activity mission, act 2, from Dex, reward tier 2, repeatable, requires quest garden_shadows. Find 5 hidden stashes around the ring. Dex pays you Credits for the Neon Koi Charms.

| # | objective | stage text (model) | engine instruction | target | timer | fail |
|---|---|---|---|---|---|---|
| 1 | discover secret x3 | Find 5 hidden stashes around the ring | Search the hidden stash in Lantern Row (0 of 3). Its entrance is in Lantern Row. | the way to Lantern Row (open 85,101) |  |  |
| 2 | talk dex | Talk to Dex at Dex's Armory | Talk to Dex in Dex's Armory in Lantern Row. | Dex's Armory (open 88,130) |  |  |

### Break the Valve Locks (valve_locks)

story mission, act 3, from Captain Rook, reward tier 3, requires quest witness_run, rep rust_crew +2, ring_security -1. Ride into Coil Yards, smash the 4 Valve Locks on Valve Lock Row, get away from the patrol and take the Spire Keycard at Pump Tower. Rook pays you Credits.

| # | objective | stage text (model) | engine instruction | target | timer | fail |
|---|---|---|---|---|---|---|
| 1 | reach valve_lock_row | Reach Valve Lock Row in Coil Yards | Reach Valve Lock Row in the Coil Yards. | Valve Lock Row (open 49,230) |  |  |
| 2 | destroy valve_lock x4 | Destroy 4 Valve Locks on Valve Lock Row | Smash 4 Valve Locks at Valve Lock Row in the Coil Yards (0 of 4). | the Valve Lock A (open 28,229) | 3 | time_out |
| 3 | escape ring_security | Escape the Ring Security | Lose the Ring Security: get out of sight and leave the search circle. |  |  |  |
| 4 | collect spire_keycard | Collect the Spire Keycard at Pump Tower | Pick up the Spire Keycard in the Coil Yards. | the Spire Keycard (open 43,171) |  |  |

### Pick Your Crew (pick_your_crew)

story mission, act 3, from Doc Juno, reward tier 2, requires quest valve_locks, rep clinic_runners +2. Talk to Doc Juno at the Night Clinic, talk to Doc Juno at the Night Clinic, then reach Dex's Armory in Lantern Row. Give the copy to Captain Rook or Sela Marr. That leader joins you for the finale.

| # | objective | stage text (model) | engine instruction | target | timer | fail |
|---|---|---|---|---|---|---|
| 1 | talk doc_juno | Talk to Doc Juno at the Night Clinic | Talk to Doc Juno in Night Clinic in Lantern Row. | Night Clinic (open 87,137) |  |  |
| 2 | talk doc_juno | Talk to Doc Juno at the Night Clinic | Talk to Doc Juno in Night Clinic in Lantern Row. | Night Clinic (open 87,137) |  |  |
| 3 | reach dexs_armory | Reach Dex's Armory to get ready | Reach Dex's Armory in Lantern Row. | Dex's Armory (open 88,130) |  |  |

### Parcel Run (a3_parcel_run)

activity mission, act 3, from Dex, reward tier 2, repeatable, requires quest valve_locks, rep clinic_runners +1. Carry Med Cases from Dex's Armory to Tally at the Night Clinic. Pays Credits every run.

| # | objective | stage text (model) | engine instruction | target | timer | fail |
|---|---|---|---|---|---|---|
| 1 | collect med_case x2 | Collect 2 Med Cases at Dex's Armory | Collect 2 Med Cases (0 of 2). Collect 2 more Med Cases. 1 is in Lantern Row. | the Med Case (open 89,130) |  |  |
| 2 | deliver med_case -> tally x2 | Bring 2 Med Cases to Tally at the Night Clinic | Bring 2 Med Cases to Tally in Night Clinic in Lantern Row (0 of 2). | Night Clinic (open 87,137) | 2 | time_out |

### Lockdown Run (lockdown_run)

finale mission, act 3, from Doc Juno, reward tier 5, requires quest pick_your_crew, rep clinic_runners +3. Drive to the Spire Gate in the Glass Mile, defeat Warden Kessler at the Governor's Spire, then use the Medicine Switch.

| # | objective | stage text (model) | engine instruction | target | timer | fail |
|---|---|---|---|---|---|---|
| 1 | drive  -> spire_gate | Drive to the Spire Gate in the Glass Mile | Drive to the Spire Gate in the Glass Mile. Get in a vehicle first. | the Spire Gate (open 117,193) |  |  |
| 2 | reach spire_lobby | Reach the Spire Lobby in Governor's Spire | Reach the Spire Lobby in the south of the Governor's Spire. Its entrance is in the Glass Mile. | the way to the Governor's Spire (open 117,192) |  |  |
| 3 | defeat warden_kessler | Defeat Warden Kessler in the Spire | Defeat Warden Kessler at the Governor's Spire. Its entrance is in the Glass Mile. | the way to the Governor's Spire (open 117,192) |  |  |
| 4 | activate medicine_switch_lever | Use the Medicine Switch in the Spire | Use the Medicine Switch at the Governor's Spire. Its entrance is in the Glass Mile. | the way to the Governor's Spire (open 117,192) |  |  |

## Bosses

| boss | title | region | toughness | movement | phases: attacks |
|---|---|---|---|---|---|
| Warden Kessler (warden_kessler) | Keeper of the Locked Ring | governors_spire | 2 | stalk | 1 (to 66%): aimed_burst p2s2, summon p2s2, sweep_melee p3s1; 2 (to 33%): fan p2s2, dash_combo p3s2, shield_phase p2s2; 3 (to 0%): laser_sweep p3s2, aimed_burst p3s3, enrage p3s3 |

## Enemies

| enemy | archetype | toughness / speed / power | element | faction | regions |
|---|---|---|---|---|---|
| Patrol Drone (patrol_drone) | chaser | 1 / 3 / 1 | none | ring_security | lantern_row, kettle_docks, hush_gardens, glass_mile |
| Dock Brawler (dock_brawler) | charger | 3 / 3 / 3 | none | rust_crew | kettle_docks, hush_gardens, coil_yards |
| Sec Gunner (sec_gunner) | shooter | 2 / 3 / 3 | electric | ring_security | kettle_docks, hush_gardens, glass_mile, coil_yards, governors_spire |
| Riot Warden (riot_warden) | shielded | 4 / 2 / 3 | none | ring_security | glass_mile, coil_yards, governors_spire |
| Tower Marksman (tower_marksman) | sniper | 2 / 2 / 4 | none | ring_security | glass_mile, coil_yards |
| Spire Sentry (spire_sentry) | guard | 4 / 3 / 4 | none |  | governors_spire |

## People

| npc | role | region | dialogue | shop | gives missions |
|---|---|---|---|---|---|
| Doc Juno (doc_juno) | Main quest giver and medic at the Night Clinic | Lantern Row | doc_juno_talk |  | first_run, lights_on, junos_old_badge, pick_your_crew, lockdown_run |
| Captain Rook (captain_rook) | Rust Crew leader, mission giver, possible companion | Kettle Docks | captain_rook_talk |  | hauler_at_pier_nine, valve_locks |
| Sela Marr (sela_marr) | Tide Crew leader, mission giver, possible companion | Hush Gardens | sela_marr_talk |  | garden_shadows, data_car_chase |
| Dex (dex) | Armory and garage owner | Lantern Row | dex_talk | patch_kit 20, stun_ammo 20, rain_vest 60, static_grenade_item 150, pulse_rifle_item 150, pulse_ammo 20, viper_bike 400 | a2_koi_charm_hunt, a3_parcel_run |
| Warden Kessler (warden_kessler) | Governor's security chief and final boss | Governor's Spire | warden_kessler_talk |  |  |
| Tally (tally) | Night Clinic nurse | Lantern Row | tally_talk |  |  |
| Wick (wick) | Informant on Glass Mile | Glass Mile | wick_talk |  | witness_run |
| Pell (pell) | Witness and former security clerk | Glass Mile | pell_talk |  |  |
| Ivo (ivo) | Kessler's lieutenant and patrol leader | Glass Mile | ivo_talk |  |  |

## Assets

241 slots, 3 generated, 0 missing, 10 flagged (shared 6, poor match 3, kind 2). Library manifest: library/manifest.json of this checkout. "text" is the pipeline's relevance of the asset to the slot's look tags (below 2 counts as poor); "best" the library's best by text alone.

### Flagged slots

| slot | for | asset | source | hue | text | best | flags |
|---|---|---|---|---|---|---|---|
| enemy:sec_gunner | Sec Gunner | enm_m_tactical (Tactical Officer) | library |  | 13.9 | enm_m_tactical 13.9 | shared with enemy:tower_marksman |
| enemy:tower_marksman | Tower Marksman | enm_m_tactical (Tactical Officer) | library |  | 11.5 | enm_m_tactical 11.5 | shared with enemy:sec_gunner |
| boss:warden_kessler | Warden Kessler | gen:boss:warden_kessler (tall woman in white and silver armored coat, short grey hair) | generated |  |  |  | shared with npc:warden_kessler |
| npc:captain_rook | Captain Rook | chr_m_captain (Harbour Captain) | library |  | 1 | chr_m_arms_dealer 5.6 | poor match (library has chr_m_arms_dealer at 5.6) |
| npc:warden_kessler | Warden Kessler | gen:boss:warden_kessler (tall woman in white and silver armored coat, short grey hair) | generated |  |  |  | kind: boss asset for a character slot; shared with boss:warden_kessler |
| portrait:warden_kessler | portrait of Warden Kessler | gen:boss:warden_kessler (tall woman in white and silver armored coat, short grey hair) | generated |  |  |  | kind: boss asset for a character slot |
| npc:ivo | Ivo | chr_fb_rain_commuter (Rain Commuter) | library |  | 6.6 | chr_fb_security_chief 12.2 | shared with ped:rain_commuter |
| item:stun_pistol_item | Stun Pistol | itm_ray_gun (Ray Gun) | library |  | 0 | itm_stun_puck 10.1 | poor match (library has itm_stun_puck at 10.1) |
| item:pulse_rifle_item | Pulse Rifle | itm_ray_gun (Ray Gun) | library |  | 0 | itm_rifle_magazine 7 | poor match (library has itm_rifle_magazine at 7) |
| ped:rain_commuter | rain_commuter | chr_fb_rain_commuter (Rain Commuter) | library |  | 23.1 | chr_fb_rain_commuter 23.1 | shared with npc:ivo |

### Other entity slots

| slot | for | asset | source | hue | text |
|---|---|---|---|---|---|
| player | Nix | chr_fb_ferry_mechanic (Ferry Mechanic) | library |  | 9.9 |
| enemy:patrol_drone | Patrol Drone | enm_fb_security_drone (Security Drone) | library | -20 | 5.5 |
| enemy:dock_brawler | Dock Brawler | enm_m_dock_bruiser (Dock Bruiser) | library |  | 10.1 |
| enemy:riot_warden | Riot Warden | enm_m_riot_officer (Riot Officer) | library |  | 20 |
| enemy:spire_sentry | Spire Sentry | enm_fb_shield_trooper (Shield Trooper) | library |  | 5.5 |
| npc:doc_juno | Doc Juno | chr_m_doctor (Doctor) | library |  | 7.1 |
| npc:sela_marr | Sela Marr | chr_fb_race_mechanic (Race Mechanic) | library |  | 3.9 |
| npc:dex | Dex | chr_m_mechanic (Old Mechanic) | library |  | 4.2 |
| npc:tally | Tally | chr_fb_night_commuter (Night Commuter) | library |  | 7.5 |
| npc:wick | Wick | chr_fb_drifter (Drifter) | library |  | 5.4 |
| npc:pell | Pell | chr_m_office_worker (Office Worker) | library |  | 9.7 |
| item:credits | Credits | itm_credit_chip_2 (Credit Chip) | library |  | 9.2 |
| item:med_case | Med Case | itm_health_pack (Health Pack) | library |  | 7.5 |
| item:riot_shield | Riot Shield | itm_shield_charm (Shield Charm) | library |  | 6.5 |
| item:boost_coil | Boost Coil | itm_wire_whisk (Wire Whisk) | library |  | 6.4 |
| item:spire_keycard | Spire Keycard | itm_keycard_blue (Keycard Blue) | library |  | 8.2 |
| item:patch_kit | Patch Kit | itm_repair_kit_2 (Repair Kit) | library |  | 6.4 |
| item:rain_vest | Rain Vest | itm_padded_vest (Padded Vest) | library |  | 15.9 |
| item:neon_koi_charms | Neon Koi Charms | itm_alien_relic (Alien Relic) | library |  | 2.2 |
| item:static_grenade_item | Static Grenade | itm_frost_flask (Frost Flask) | library |  | 4.8 |
| item:stun_ammo | Stun Cells | itm_stun_puck (Stun Puck) | library |  | 9.3 |
| item:pulse_ammo | Pulse Magazine | itm_machine_pistol_magazine (Machine Pistol Magazine) | library |  | 11.2 |
| item:viper_bike | Viper Bike | itm_vehicle_key_token (Vehicle Key Token) | library |  | 4.5 |
| item:nix_bike | Nix's Hover-Bike | itm_vehicle_key_token (Vehicle Key Token) | library |  | 4.5 |
| item:dock_note | Torn Dock Note | itm_torn_page (Torn Page) | library |  | 16.3 |
| item:torn_clinic_memo | Torn Clinic Memo | itm_folded_note (Folded Note) | library |  | 15.1 |
| item:wicks_scribble | Wick's Scribble | itm_folded_note (Folded Note) | library |  | 15.1 |
| item:pells_ledger_page | Pell's Ledger Page | itm_journal_page (Journal Page) | library |  | 10.4 |
| item:crew_matchbook | Crew Matchbook | itm_folded_note (Folded Note) | library |  | 16.5 |
| weapon:shock_baton | Shock Baton | wpn_police_baton (Police Baton) | library |  | 8.4 |
| weapon:stun_pistol | Stun Pistol | wpn_pistol (Pistol) | library |  | 6 |
| weapon:static_grenade | Static Grenade | wpn_seed_bomb (Seed Bomb) | library |  | 2.6 |
| weapon:pulse_rifle | Pulse Rifle | wpn_assault_rifle (Assault Rifle) | library |  | 5 |
| vehicle:rain_skimmer | Rain Skimmer | veh_hover_bike (Hover Bike) | library |  | 7.2 |
| vehicle:viper | Viper | veh_fb_racing_hover_bike (Racing Hover Bike) | library |  | 7.3 |
| vehicle:cab_pod | Cab Pod | veh_taxi (Taxi) | library |  | 5.9 |
| vehicle:cargo_hauler | Cargo Hauler | veh_delivery_van (Delivery Van) | library |  | 4.2 |
| vehicle:patrol_cruiser | Patrol Cruiser | veh_fb_highway_patrol_car (Highway Patrol Car) | library |  | 8.6 |
| vehicle:lockdown_skimmer | Lockdown Skimmer | veh_fb_highway_patrol_car (Highway Patrol Car) | library | 120 | 3.4 |
| vehicle:dock_barge | Dock Barge | veh_fb_harbour_ferry (Harbour Ferry) | library | 101 | 3.2 |
| vehicle:_wreck_car | _wreck_car | veh_wreck_car_dirs (Burnt Car Hulk) | library |  |  |
| vehicle:_wreck_heavy | _wreck_heavy | veh_wreck_truck_dirs (Burnt Truck Hulk) | library |  |  |
| ped:dock_hand | dock_hand | chr_fb_dock_hand (Dock Hand) | library |  | 14.3 |
| ped:neon_clubber | neon_clubber | chr_fb_night_clubber (Night Clubber) | library |  | 18.8 |
| ped:office_clerk | office_clerk | chr_fb_club_goer (Club Goer) | library |  | 7.5 |

### World slots (186 unflagged)

| slot | asset | alts |
|---|---|---|
| portrait:player | chr_m_courier (Courier) | 0 |
| proj:sec_gunner | prj_lightning_orb (Lightning Orb) | 3 |
| proj:tower_marksman | prj_laser_bolt (Laser Bolt) | 3 |
| proj:warden_kessler | prj_bullet_tracer (Bullet Tracer) | 3 |
| portrait:doc_juno | chr_m_doctor (Doctor) | 0 |
| portrait:captain_rook | chr_m_captain (Harbour Captain) | 0 |
| portrait:sela_marr | chr_fb_race_mechanic (Race Mechanic) | 0 |
| portrait:dex | chr_m_mechanic (Old Mechanic) | 0 |
| portrait:tally | chr_fb_night_commuter (Night Commuter) | 0 |
| portrait:wick | chr_fb_drifter (Drifter) | 0 |
| portrait:pell | chr_m_office_worker (Office Worker) | 0 |
| portrait:ivo | chr_fb_rain_commuter (Rain Commuter) | 0 |
| proj:stun_pistol | prj_lightning_orb (Lightning Orb) | 3 |
| proj:static_grenade | prj_stun_puck_shot (Stun Puck Shot) | 3 |
| proj:pulse_rifle | prj_bullet_tracer (Bullet Tracer) | 3 |
| object:nix_safehouse | prop_poi_brick_row_house (Brick Row House) | 1 |
| objtype:safehouse:city | prop_safehouse_door (Safehouse Door) | 1 |
| object:clinic_altar | obj_altar_tech (Metal Altar) | 0 |
| objtype:altar:city | obj_altar_tech (Metal Altar) | 0 |
| object:dex_garage | prop_garage_bay (Garage Bay) | 2 |
| objtype:garage:city | prop_garage_bay (Garage Bay) | 2 |
| object:lantern_sign | obj_sign_tech (Metal Sign) | 2 |
| objtype:sign:city | obj_sign_tech (Metal Sign) | 2 |
| object:rust_riot_chest | obj_chest_crypt (Bone Chest) | 2 |
| objtype:chest:harbor | obj_chest_crypt (Bone Chest) | 2 |
| object:tide_coil_chest | obj_chest_tech (Metal Chest) | 2 |
| objtype:chest:suburbs | obj_chest_crypt (Bone Chest) | 2 |
| object:keycard_chest | obj_chest_tech (Metal Chest) | 2 |
| objtype:chest:downtown | obj_chest_crypt (Bone Chest) | 2 |
| object:valve_lock_a | obj_breakable_tech (Metal Breakable) | 0 |
| objtype:breakable:factory | obj_breakable_tech (Metal Breakable) | 0 |
| object:valve_lock_b | obj_breakable_tech (Metal Breakable) | 0 |
| object:valve_lock_c | obj_breakable_tech (Metal Breakable) | 0 |
| object:spire_door | prop_safehouse_door (Safehouse Door) | 0 |
| objtype:door:downtown | prop_safehouse_door (Safehouse Door) | 0 |
| object:spire_portal | obj_portal_tech (Metal Portal) | 2 |
| objtype:portal:downtown | obj_portal_crypt (Bone Portal) | 2 |
| object:medicine_switch_lever | obj_switch_tech (Metal Switch) | 0 |
| objtype:switch:lab | obj_switch_tech (Metal Switch) | 0 |
| object:valve_lock_d | obj_breakable_tech (Metal Breakable) | 0 |
| poi:safehouse:city | prop_poi_brick_row_house (Brick Row House) | 0 |
| landmark:nixs_loft | prop_poi_brick_row_house (Brick Row House) | 10 |
| poi:clinic:city | prop_poi_hospital_wing (Hospital Wing) | 0 |
| landmark:night_clinic | prop_poi_hospital_wing (Hospital Wing) | 7 |
| poi:armory:city | prop_poi_gun_shop (Gun Shop) | 0 |
| landmark:dexs_armory | prop_poi_gun_shop (Gun Shop) | 8 |
| poi:job:city | prop_poi_taxi_rank (Taxi Rank) | 1 |
| landmark:cab_rank | prop_poi_taxi_rank (Taxi Rank) | 8 |
| terrain:city:road | tex_city_road (City Road) | 0 |
| terrain:city:marking | tex_city_marking (City Lane Marking) | 0 |
| terrain:city:sidewalk | tex_city_sidewalk (City Sidewalk) | 0 |
| terrain:city:facade | tex_fb_facade_old_town_brick (Old Town Brick Facade) | 5 |
| terrain:city:roof | tex_city_roof (City Roof) | 0 |
| poi:hangout:harbor | prop_poi_dockside_tavern (Dockside Tavern) | 0 |
| landmark:rust_crew_hangar | prop_poi_dockside_tavern (Dockside Tavern) | 10 |
| poi:dock:harbor | prop_poi_boat_quay (Boat Quay) | 1 |
| landmark:pier_nine | prop_crane_pier (Crane Pier) | 8 |
| poi:race_start:harbor | prop_poi_start_gantry (Start Gantry) | 0 |
| landmark:hover_race_start | prop_poi_start_gantry (Start Gantry) | 7 |
| poi:job:harbor | prop_poi_dockmaster_hut (Dockmaster Hut) | 0 |
| landmark:parcel_run | prop_poi_dockmaster_hut (Dockmaster Hut) | 8 |
| poi:property:harbor | prop_poi_warehouse_lot (Warehouse Lot) | 0 |
| landmark:pier_loft | prop_poi_warehouse_lot (Warehouse Lot) | 8 |
| terrain:harbor:road | tex_harbor_road (Harbor Road) | 1 |
| terrain:harbor:marking | tex_harbor_marking (Harbor Lane Marking) | 0 |
| terrain:harbor:sidewalk | tex_harbor_sidewalk (Harbor Sidewalk) | 0 |
| terrain:harbor:facade | tex_fb_facade_harbor_brick_warehouse (Harbor Brick Warehouse Facade) | 3 |
| terrain:harbor:roof | tex_harbor_roof (Harbor Roof) | 0 |
| poi:hangout:suburbs | prop_poi_sidewalk_cafe (Sidewalk Cafe) | 0 |
| landmark:tide_crew_den | prop_poi_sidewalk_cafe (Sidewalk Cafe) | 10 |
| poi:tower:suburbs | prop_poi_radio_tower (Radio Tower) | 0 |
| landmark:rain_garden_tower | prop_poi_radio_tower (Radio Tower) | 10 |
| poi:property:suburbs | prop_poi_suburban_house (Suburban House) | 0 |
| landmark:koi_pond_flat | prop_poi_suburban_house (Suburban House) | 8 |
| terrain:suburbs:road | tex_suburbs_road (Suburbs Road) | 0 |
| terrain:suburbs:marking | tex_suburbs_marking (Suburbs Lane Marking) | 0 |
| terrain:suburbs:sidewalk | tex_suburbs_sidewalk (Suburbs Sidewalk) | 0 |
| terrain:suburbs:facade | tex_fb_facade_suburb_siding (Suburb Siding Facade) | 3 |
| terrain:suburbs:roof | tex_suburbs_roof (Suburbs Roof) | 0 |
| poi:station:downtown | prop_poi_precinct_house (Precinct House) | 0 |
| landmark:security_station | prop_poi_precinct_house (Precinct House) | 7 |
| poi:garage:downtown | prop_poi_body_shop (Body Shop) | 0 |
| landmark:skybridge_plaza | prop_poi_body_shop (Body Shop) | 9 |
| poi:lair:downtown | prop_poi_mansion_gate (Mansion Gate) | 1 |
| landmark:spire_gate | prop_poi_mansion_gate (Mansion Gate) | 8 |
| poi:job:downtown | prop_poi_courier_depot (Courier Depot) | 1 |
| landmark:gang_sweep | prop_poi_courier_depot (Courier Depot) | 8 |
| poi:property:downtown | prop_poi_apartment_block (Apartment Block) | 0 |
| landmark:skybridge_suite | prop_poi_apartment_block (Apartment Block) | 8 |
| terrain:downtown:road | tex_downtown_road (Downtown Road) | 0 |
| terrain:downtown:marking | tex_downtown_marking (Downtown Lane Marking) | 0 |
| terrain:downtown:sidewalk | tex_downtown_sidewalk (Downtown Sidewalk) | 0 |
| terrain:downtown:facade | tex_fb_facade_downtown_office (Downtown Office Facade) | 8 |
| terrain:downtown:roof | tex_downtown_roof (Downtown Roof) | 0 |
| poi:landmark:factory | prop_poi_radio_tower (Radio Tower) | 11 |
| landmark:valve_lock_row | prop_chime_bell_frame (Chime Bell Frame) | 5 |
| poi:tower:factory | prop_poi_radio_tower (Radio Tower) | 0 |
| landmark:pump_tower | prop_poi_radio_tower (Radio Tower) | 10 |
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
| backdrop:lab:far | bg_lab_far (Lab Far Layer) | 0 |
| backdrop:lab:mid | bg_lab_mid (Lab Mid Layer) | 0 |
| backdrop:lab:near | bg_lab_near (Lab Near Layer) | 0 |
| backdrop:suburbs:far | bg_suburbs_far (Suburbs Far Layer) | 0 |
| backdrop:suburbs:mid | bg_suburbs_mid (Suburbs Mid Layer) | 0 |
| backdrop:suburbs:near | bg_suburbs_near (Suburbs Near Layer) | 0 |
| landmark:medicine_switch | prop_poi_med_bay (Med Bay) | 11 |
| landmark:spire_lobby | prop_poi_security_post (Security Post) | 11 |
| objtype:checkpoint:lab | obj_checkpoint_tech (Metal Checkpoint) | 0 |
| objtype:door:city | obj_door_tech (Metal Door) | 1 |
| objtype:door:lab | obj_door_tech (Metal Door) | 0 |
| prop:city:container | prop_city_cardboard_boxes (Cardboard Boxes) | 3 |
| prop:city:furniture | prop_city_cafe_table (Cafe Table) | 3 |
| prop:city:furniture:clinic | prop_hospital_bed (Hospital Bed) | 0 |
| prop:city:furniture:home | prop_fridge (Fridge) | 3 |
| prop:city:light | prop_city_gas_lamp (Gas Lamp) | 3 |
| prop:city:sign | prop_city_street_sign (Street Sign) | 1 |
| prop:city:structure | prop_city_clock_tower (Clock Tower) | 11 |
| prop:city:wall | prop_city_poster_wall (Poster Wall) | 3 |
| prop:downtown:container | prop_downtown_cardboard_boxes (Cardboard Boxes) | 3 |
| prop:downtown:furniture | prop_downtown_cafe_table (Cafe Table) | 3 |
| prop:downtown:light | prop_downtown_lit_vending_machine (Lit Vending Machine) | 3 |
| prop:downtown:sign | prop_downtown_street_sign (Street Sign) | 1 |
| prop:downtown:structure | prop_downtown_brick_walk_up (Brick Walk-Up) | 11 |
| prop:downtown:wall | prop_tool_wall (Tool Wall) | 3 |
| prop:factory:container | prop_factory_coal_hopper (Coal Hopper) | 2 |
| prop:factory:furniture | prop_factory_control_desk (Control Desk) | 1 |
| prop:factory:light | prop_factory_furnace_window (Furnace Window) | 2 |
| prop:factory:sign | prop_factory_danger_sign (Danger Sign) | 1 |
| prop:factory:structure | prop_poi_derelict_factory (Derelict Factory) | 11 |
| prop:harbor:container | prop_harbor_barrels (Barrels) | 3 |
| prop:harbor:furniture | prop_harbor_dock_bench (Dock Bench) | 3 |
| prop:harbor:furniture:hangout | prop_harbor_net_table (Net Table) | 1 |
| prop:harbor:light | prop_harbor_harbor_lamp (Harbor Lamp) | 3 |
| prop:harbor:sign | prop_harbor_dock_sign (Dock Sign) | 1 |
| prop:lab:container | prop_lab_chemical_drum (Chemical Drum) | 2 |
| prop:lab:furniture | prop_lab_lab_desk (Lab Desk) | 1 |
| prop:lab:hanging | prop_lab_lab_pendant_lamp (Lab Pendant Lamp) | 1 |
| prop:lab:light | prop_lab_lab_floor_lamp (Lab Floor Lamp) | 2 |
| prop:lab:rock | prop_lab_cooling_unit (Cooling Unit) | 2 |
| prop:lab:sign | prop_lab_hazard_sign (Hazard Sign) | 1 |
| prop:lab:small | prop_lab_beakers (Beakers) | 2 |
| prop:lab:structure | prop_lab_containment_pod (Containment Pod) | 11 |
| prop:lab:tall | prop_lab_server_rack (Server Rack) | 2 |
| prop:lab:wall | prop_lab_wall_screen (Wall Screen) | 1 |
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
| terrain:lab:floor | tex_lab_floor (Lab Floor) | 0 |
| terrain:lab:path | tex_lab_path (Lab Path) | 0 |
| terrain:lab:wall | tex_lab_wall (Lab Wall) | 2 |
| terrain:meadow:floor | tex_meadow_floor (Meadow Floor) | 0 |
| terrain:suburbs:floor | tex_suburbs_floor (Suburbs Floor) | 0 |
| terrain:suburbs:path | tex_suburbs_path (Suburbs Path) | 0 |
| terrain:suburbs:wall | tex_suburbs_wall (Suburbs Wall) | 4 |

Bundle slots the need list does not name (6): titlecard, fx:explosion, fx:debris_metal, fx:scorch, vehicle:_wreck_boat, vehicle:_wreck_hover

## Player-facing text

Every string the model wrote, roughly in the order a player meets them (the pipeline's text dump). The engine's own instructions are in the stage tables above.

```
Tagline: Ride hover-bikes through a rainy ring station, smuggle Med Cases past security and reach the Governor's Spire.
Synopsis: You are Nix, the fastest courier on Halo Ring. Warden Kessler has cut off the medicine, so you steal rides, dodge Ring Security and deliver Med Cases to the Night Clinic in Lantern Row. Each delivery relights a district's neon, and lit streets make security give up the chase faster. Finish by beating Warden Kessler at the Governor's Spire and using the Medicine Switch.
Goal: Defeat Warden Kessler at the Governor's Spire, then use the Medicine Switch.

## Intro
- Warden Kessler has shut off the medicine, and the Night Clinic's shelves are empty. Get the Med Cases moving again.
- Start in Lantern Row. Talk to Doc Juno at the Night Clinic.
- Every Med Case you deliver relights a street, and lit streets make security give up sooner.

## Quests
* First Run (main): Take a Rain Skimmer bike in Lantern Row, grab a Med Case and lose Ring Security on the way to the Night Clinic. Doc Juno pays you and gives you the Stun Pistol.
    1. Steal the Rain Skimmer at Nix's Loft    [steal rain_skimmer -> dexs_armory]
    2. Collect the Med Case at Dex's Armory    [collect med_case]
    3. Escape the Ring Security    [escape ring_security]
    4. Bring the Med Case to Doc Juno at the Night Clinic    [deliver med_case -> doc_juno]
* Hauler at Pier Nine (main): Defeat 3 Dock Brawlers at the Kettle Docks, escape the Ring Security, then drive to Night Clinic in Lantern Row. Captain Rook gives you the Riot Shield.
    1. Defeat 3 Dock Brawlers at Pier Nine    [defeat dock_brawler x3]
    2. Steal the Cargo Hauler and drive it to the Rust Crew Hangar at the Kettle Docks    [steal cargo_hauler -> rust_crew_hangar]
    3. Escape the Ring Security    [escape ring_security]
    4. Drive to Night Clinic in Lantern Row    [drive heavy -> night_clinic]
* Bring 3 Med Cases to Doc Juno (main): Talk to Tally at the Night Clinic. Then bring 3 Med Cases to Doc Juno to relight Lantern Row's neon.
    1. Talk to Tally at the Night Clinic    [talk tally]
    2. Collect 3 Med Cases from the hauler at the Night Clinic    [collect med_case x3]
    3. Bring 3 Med Cases to Doc Juno at the Night Clinic    [deliver med_case -> doc_juno x3]
    4. Reach Nix's Loft without being seen    [reach nixs_loft]
* Kettle Sprint: Race a hover-bike from Hover Race Start through 6 checkpoints along Kettle Docks to Pier Nine. Pays Credits every win.
    1. Race to Pier Nine at the Kettle Docks    [race hover_race_start -> pier_nine x6]
* Garden Shadows (main): Follow Wick to the Rain Garden Tower in the Hush Gardens without being seen. Sneak through Hush Gardens and follow the security courier to Rain Garden Tower without being seen.
    1. Follow Wick to the Rain Garden Tower in the Hush Gardens without being seen    [tail wick -> rain_garden_tower]
    2. Defeat 3 Sec Gunners at Rain Garden Tower    [defeat sec_gunner x3]
    3. Talk to Sela Marr at the Tide Crew Den    [talk sela_marr]
* Data Car Chase (main): Chase Kessler's data car across Glass Mile and take its data. The data names Pell, a clerk who knows where the pumps are.
    1. Reach Skybridge Plaza in Glass Mile    [reach skybridge_plaza]
    2. Chase the Data Car to the Security Station    [chase patrol_cruiser -> security_station]
    3. Escape the Ring Security patrols    [escape ]
    4. Talk to Doc Juno at the Night Clinic    [talk doc_juno]
* Juno's Old Badge (main): Doc Juno tells you she once worked for Kessler. Meet Wick at Skybridge Plaza to learn where Pell hides. You get 2 Patch Kits.
    1. Talk to Wick at Skybridge Plaza    [talk wick]
    2. Reach the Tide Crew Den in Hush Gardens    [reach tide_crew_den]
* Witness Run (main): Escort Pell from Skybridge Plaza to the Tide Crew Den past Ivo's patrols. Pell's story opens the gate to Coil Yards.
    1. Talk to Pell at Skybridge Plaza    [talk pell]
    2. Defeat 3 Riot Wardens at Skybridge Plaza    [defeat riot_warden x3]
    3. Take Pell to the Tide Crew Den in the Hush Gardens    [escort pell -> tide_crew_den]
    4. Talk to Pell at the Tide Crew Den    [talk pell]
* Koi Charm Hunt: Find 5 hidden stashes around the ring. Dex pays you Credits for the Neon Koi Charms.
    1. Find 5 hidden stashes around the ring    [discover secret x3]
    2. Talk to Dex at Dex's Armory    [talk dex]
* Break the Valve Locks (main): Ride into Coil Yards, smash the 4 Valve Locks on Valve Lock Row, get away from the patrol and take the Spire Keycard at Pump Tower. Rook pays you Credits.
    1. Reach Valve Lock Row in Coil Yards    [reach valve_lock_row]
    2. Destroy 4 Valve Locks on Valve Lock Row    [destroy valve_lock x4]
    3. Escape the Ring Security    [escape ring_security]
    4. Collect the Spire Keycard at Pump Tower    [collect spire_keycard]
* Pick Your Crew (main): Talk to Doc Juno at the Night Clinic, talk to Doc Juno at the Night Clinic, then reach Dex's Armory in Lantern Row. Give the copy to Captain Rook or Sela Marr. That leader joins you for the finale.
    1. Talk to Doc Juno at the Night Clinic    [talk doc_juno]
    2. Talk to Doc Juno at the Night Clinic    [talk doc_juno]
    3. Reach Dex's Armory to get ready    [reach dexs_armory]
* Parcel Run: Carry Med Cases from Dex's Armory to Tally at the Night Clinic. Pays Credits every run.
    1. Collect 2 Med Cases at Dex's Armory    [collect med_case x2]
    2. Bring 2 Med Cases to Tally at the Night Clinic    [deliver med_case -> tally x2]
* Lockdown Run (main): Drive to the Spire Gate in the Glass Mile, defeat Warden Kessler at the Governor's Spire, then use the Medicine Switch.
    1. Drive to the Spire Gate in the Glass Mile    [drive  -> spire_gate]
    2. Reach the Spire Lobby in Governor's Spire    [reach spire_lobby]
    3. Defeat Warden Kessler in the Spire    [defeat warden_kessler]
    4. Use the Medicine Switch in the Spire    [activate medicine_switch_lever]

## Regions
* Banner: Lantern Row: Doc Juno needs Med Cases. Dex sells gear.
    sign: Kettle Docks is east. Hush Gardens is north. Dex's Garage fixes your bike and clears security.
* Banner: Kettle Docks: Rust Crew rules here. Watch for Dock Brawlers.
* Banner: Hush Gardens: Sela Marr and the Tide Crew hide here.
* Banner: Glass Mile: Security patrols and Tower Marksmen watch every street.
* Banner: Coil Yards: Destroy the Valve Locks before time runs out.
* Banner: Governor's Spire: Warden Kessler guards the Medicine Switch.

## Conversations
### Doc Juno (Main quest giver and medic at the Night Clinic, Lantern Row)
  entry [quest lockdown_run done] -> done
  entry [quest lockdown_run active] -> finale_active
  entry [quest pick_your_crew done] -> finale_offer
  entry [quest pick_your_crew active] -> crew_active
  entry [quest valve_locks done] -> crew_offer
  entry [quest junos_old_badge active] -> badge_active
  entry [flag met_doc_juno_talk not] -> first_offer
  entry [default] -> plain
  first_offer: Doc Juno: Reach Dex's Armory in Lantern Row. Dex gives you a Stun Pistol for the first Med Case run. The shelves are empty.
  first_active: Doc Juno: Steal the Rain Skimmer and ride it to Dex's Armory in Lantern Row. Then bring the Med Case here.
  lights_offer: Doc Juno: Talk to Tally at the Night Clinic. She has a Med Case run for you, and you earn Credits. She has been waiting for you, Nix.
  lights_active: Doc Juno: Talk to Tally at the Night Clinic first. Then bring the Med Case to me.
  badge_offer: Doc Juno: Talk to Wick at the Skybridge Plaza. He knows who burned our sign, and you get his secret. I once wore a Spire badge. I will explain later.
  badge_active: Doc Juno: Reach Dex's Armory in Lantern Row. Get ready there for the runs ahead. Then come back to me at the Night Clinic. Stay sharp, Nix.
  crew_offer: Doc Juno: Talk to Doc Juno at the Night Clinic. That is me, so you are in the right place. I will give you a Keycard copy to hand to a crew.
  crew_active: Doc Juno: Choose who gets the Keycard copy. Rook brings muscle. Sela brings speed and the Spire's back door.
      > "Give the copy to Captain Rook (he fights beside you, Rust Crew runs the docks)" {set_flag chose_rook}
      > "Give the copy to Sela Marr (she rides beside you, Tide Crew runs the docks)" {set_flag chose_sela}
  after_choice: Doc Juno: Done. Reach Dex's Armory in Lantern Row and get ready. Buy a Rain Vest.
  finale_offer: Doc Juno: Catch the Lockdown Skimmer before it reaches the Spire Gate in the Glass Mile. Then beat Kessler and switch the medicine on for everyone.
  finale_active: Doc Juno: Catch the Lockdown Skimmer before it reaches the Spire Gate in the Glass Mile. Go, Nix.
  done: Doc Juno: The medicine flows. The clinic is full of light. Thank you, Nix.
  plain: Doc Juno: Come back when you are ready, Nix. The clinic needs you.
### Captain Rook (Rust Crew leader, mission giver, possible companion, Kettle Docks)
  entry [quest valve_locks active] -> locks_active
  entry [quest witness_run done] -> locks_offer
  entry [quest hauler_at_pier_nine active] -> hauler_active
  entry [quest first_run done] -> hauler_offer
  entry [default] -> plain
  hauler_offer: Captain Rook: Defeat 3 Dock Brawlers at the Governor's Spire. Then you take a Cargo Hauler to my hangar. You get a Riot Shield. Show up, kid.
  hauler_active: Captain Rook: Defeat 3 Dock Brawlers first. Dodge their rush so they hit a wall. Then the Cargo Hauler.
  locks_offer: Captain Rook: Reach the Valve Lock Row in the Coil Yards. Smash the locks and you get the Spire Keycard. Be quick, kid.
  locks_active: Captain Rook: Reach the Valve Lock Row in the Coil Yards. Break the locks, then lose security.
  plain: Captain Rook: The Rust Crew holds Kettle Docks. Talk to Doc Juno if you need work.
### Sela Marr (Tide Crew leader, mission giver, possible companion, Hush Gardens)
  entry [quest data_car_chase active] -> chase_active
  entry [quest garden_shadows done] -> chase_offer
  entry [quest garden_shadows active] -> shadows_active
  entry [quest lights_on done] -> shadows_offer
  entry [default] -> plain
  shadows_offer: Sela Marr: Follow Wick to the Rain Garden Tower in the Hush Gardens without being seen. You get my Tide Crew's trust and a Boost Coil. Can you stay quiet?
  shadows_active: Sela Marr: Follow Wick to the Rain Garden Tower without being seen. Stay behind him, courier.
  chase_offer: Sela Marr: Reach the Skybridge Plaza in the Glass Mile. Then chase the data car. You get Kessler's secrets. Ready, courier?
  chase_active: Sela Marr: Reach the Skybridge Plaza in the Glass Mile, then chase the data car.
  plain: Sela Marr: Tide Crew keeps Hush Gardens quiet. Need work, courier? Ask Doc Juno.
### Dex (Armory and garage owner, Lantern Row) sells: Patch Kit 20, Stun Cells 20, Rain Vest 60, Static Grenade 150, Pulse Rifle 150, Pulse Magazine 20, Viper Bike 400
  entry [quest a3_parcel_run active] -> parcel_active
  entry [quest a2_koi_charm_hunt active] -> koi_active
  entry [default] -> first
  first: Dex: Boss! I sell Patch Kits (heal you), Stun Cells (ammo), Rain Vests (soak hits), Static Grenades and Pulse Rifles (new weapons).
  shop2: Dex: Pulse Magazines feed the rifle. The Viper Bike is my fastest ride. Pay in Credits.
  jobs: Dex: Need work? Find 5 hidden stashes around the ring for my Koi Charm Hunt.
  koi_active: Dex: Find 3 hidden stashes in a building or on a roof, boss. Then tell me.
  parcel_active: Dex: Collect 2 Med Cases here at my Armory, boss.
### Warden Kessler (Governor's security chief and final boss, Governor's Spire)
  entry [flag kessler_met is] -> repeat
  entry [default] -> first
  first: Warden Kessler: Warden Kessler waits here at the Governor's Spire. Be ready. Dock Brawlers rush in a line; step aside and they hit a wall.
  repeat: Warden Kessler: Reach the Medicine Switch, courier. You must pass me first.
### Tally (Night Clinic nurse, Lantern Row)
  entry [quest lights_on done] -> done
  entry [quest lights_on active] -> active
  entry [default] -> first
  first: Tally: Nix! Bring 3 Med Cases to Doc Juno at the Night Clinic. Then the shelves fill and we can light the sign again.
  first2: Tally: How did the last run go? I will keep the lights on until you are back.
  active: Tally: Still 3 Med Cases to bring to Doc Juno at the Night Clinic. You can do it, Nix.
  done: Tally: The shelves have medicine again, Nix. Thank you. Go home and rest at Nix's Loft.
### Wick (Informant on Glass Mile, Glass Mile)
  entry [quest witness_run done] -> after
  entry [quest witness_run active] -> run_active
  entry [quest junos_old_badge active] -> badge
  entry [default] -> plain
  badge: Wick: Reach the Tide Crew Den in the Hush Gardens. Sela Marr waits there with more answers, courier.
  badge2: Wick: Go quickly. Ivo's patrols are close, and I do not like being seen with you.
  plain: Wick: Come to my marker for the Witness Run. Talk to Pell at the Skybridge Plaza. I pay Credits and you get Pell's secret.
  plain2: Wick: Pell knows where the medicine pumps are. Do not be loud, courier.
  run_active: Wick: Talk to Pell at the Skybridge Plaza first. He knows where the pumps are. Hurry.
  after: Wick: Pell is safe thanks to you. Now get off Glass Mile before Ivo finds us, courier.
### Pell (Witness and former security clerk, Glass Mile)
  entry [quest witness_run done] -> after
  entry [quest witness_run active] -> active
  entry [default] -> plain
  active: Pell: Defeat 3 Riot Wardens in the Glass Mile. Then I can leave with you, Miss Nix. Hit them from behind.
  active2: Pell: I was a clerk for Warden Kessler. I know where the pumps are. Defeat 3 Riot Wardens in the Glass Mile and I'll tell everyone.
  plain: Pell: Miss Nix, I know where the medicine pumps are. Defeat 3 Riot Wardens in the Glass Mile first, then I'll talk.
  after: Pell: I am safe now, Miss Nix. The pumps are in Coil Yards, behind the Valve Locks.
### Ivo (Kessler's lieutenant and patrol leader, Glass Mile)
  entry [quest witness_run done] -> after
  entry [default] -> plain
  plain: Ivo: Head on to the Coil Yards next. That is the protocol for couriers like you, runner. I will be right behind you.
  after: Ivo: The Coil Yards are still your next stop, runner. Protocol says I catch you there.

## Items
- Credits (currency): Buys guns, armor, a faster bike and property. Earn it on runs and jobs.
- Med Case (quest): Deliver to Doc Juno or Tally at the Night Clinic to fill the shelves and relight a street.
- Riot Shield (ability): Gives you shield_block: hold it to block hits from the front. Gift from the Rust Crew.
- Boost Coil (ability): Gives you dash: a quick burst that carries you past enemies. Gift from the Tide Crew.
- Spire Keycard (key): Opens the door to the Governor's Spire at the Spire Gate in Glass Mile.
- Patch Kit (consumable): Restores your health right away. Buy it at Dex's Armory in Lantern Row.
- Rain Vest (armor): Absorbs hits so you take less damage. Sold at Dex's Armory in Lantern Row.
- Neon Koi Charms (collectible): Find all 10 hidden charms and Dex pays Credits for the set at Dex's Armory.
- Stun Pistol (weapon): Fires stun shots at enemies from range. Story mission one gives you this weapon.
- Static Grenade (weapon): Throws a bomb that stuns enemies in an area. Buy it at Dex's Armory in Lantern Row.
- Pulse Rifle (weapon): Fires fast automatic shots at range. Buy it at Dex's Armory in Lantern Row.
- Stun Cells (ammo): Refills your Stun Pistol. Buy Stun Cells at Dex's Armory in Lantern Row.
- Pulse Magazine (ammo): Refills your Pulse Rifle. Buy Pulse Magazines at Dex's Armory in Lantern Row.
- Viper Bike (vehicle): A faster hover-bike. Buy it at Dex's garage in Lantern Row for Credits.
- Nix's Hover-Bike (collectible): Your own hover-bike, parked at Nix's Loft in Lantern Row.
- Torn Dock Note (note): A note from the Kettle Docks. Read it for a clue about the Rust Crew.
- Torn Clinic Memo (note): Doc Juno, the pumps in Coil Yards were shut by order of the Spire. Do not tell Nix yet.
- Wick's Scribble (note): Ivo's Security Station patrols change at midnight. Glass Mile is thin then.
- Pell's Ledger Page (note): Kessler signed the order to stop the medicine. The pump list is in Coil Yards.
- Crew Matchbook (note): Tide Crew Den, Hush Gardens. Sela Marr pays well for fast riders.

## Upgrades
- Hardy Frame: Increases your maximum health.
- Plated Shell: Reduces the damage you take.

## Bosses
* Warden Kessler, Keeper of the Locked Ring
    intro: Courier, this is the end of the road. My shots come at where you stand, so keep moving. Hand over the Spire Keycard!
    phase 1 (aimed_burst, summon, sweep_melee): My cleave sweeps wide around me. Run out of its circle before it lands!
    phase 2 (fan, dash_combo, shield_phase): Break my guards first. Hit the Spire Sentries from behind, then come for me.
    phase 3 (laser_sweep, aimed_burst, enrage): The beam sweeps slowly across the room. Step past its end to stay safe!
    defeat: The Medicine Switch is unlocked. Flip it to bring medicine back to Halo Ring.

## Toasts, banners and hints from rules and quests
- [rule var_reached hope] banner: Lantern Row is lit. Security gives up chases faster.
- [rule var_reached hope] toast: The streets glow. Keep running Med Cases.
- [rule boss_phase warden_kessler] banner: Kessler is enraged. Dodge her laser sweeps.
- [first_run rewards] call: Good run, Nix. Captain Rook at Kettle Docks needs a rider. Go see him.
- [hauler_at_pier_nine rewards] call: The Rust Crew owes you. Keep the shield.
- [lights_on rewards] call: Lantern Row is lit. Sela Marr in Hush Gardens wants to meet you.
- [garden_shadows rewards] call: Nice work, Nix. Kessler has a data car on Glass Mile. Come back when you are ready.
- [junos_old_badge rewards] call: Pell is hiding on Glass Mile. Meet me at Skybridge Plaza when you can.
- [witness_run rewards] call: Pell talked. Kessler locked the pumps in Coil Yards. Come see me at Kettle Docks.
- [valve_locks rewards] call: You got the Spire Keycard. Come to the Night Clinic so I can copy it.
- [pick_your_crew rewards] call: Nice work in the Yards, courier. The Spire Gate is sealed now. Come and try it.
- [lockdown_run rewards] win: You defeated Warden Kessler at the Governor's Spire and used the Medicine Switch. The medicine is flowing again, and Lantern Row is lit.

## Endings
Win: You defeated Warden Kessler at the Governor's Spire and used the Medicine Switch. The medicine is flowing again, and Lantern Row is lit.
Lose: Warden Kessler knocked you out before the Medicine Switch. Block her energy burst with your Riot Shield, then strike her from the side, and try again.

## What the comprehension tester saw
Title screen: "Rain Ring Courier" - Ride hover-bikes through a rainy ring station, smuggle Med Cases past security and reach the Governor's Spire.

Goal shown on the title screen: Defeat Warden Kessler at the Governor's Spire, then use the Medicine Switch.

Opening lines:
- Warden Kessler has shut off the medicine, and the Night Clinic's shelves are empty. Get the Med Cases moving again.
- Start in Lantern Row. Talk to Doc Juno at the Night Clinic.
- Every Med Case you deliver relights a street, and lit streets make security give up sooner.

Quest log: (empty)

Map: a mission marker labelled "Doc Juno: First Run".

Your first conversation (with Doc Juno):
Doc Juno: Reach Dex's Armory in Lantern Row. Dex gives you a Stun Pistol for the first Med Case run. The shelves are empty.

```

