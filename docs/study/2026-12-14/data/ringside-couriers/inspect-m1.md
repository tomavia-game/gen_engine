# Inspect: Rain Courier

|  |  |
|---|---|
| kind | open world (city) |
| view / render / camera | top / 3d / chase |
| genre (sheet) | city_sandbox |
| open family / size | city / M |
| seed (play page) | 1321390350 |
| difficulty / minutes | standard / 30 |
| mature / themes | false / - |
| game / job | ubc7ijqbagif6md2 / z2986ztmn5pb4p9b |
| cost | $2.28 |
| shipped balance | {"governor_calder.hp":1.83,"governor_calder.damage":0.6} |
| tagline | Ride hover-bikes across a neon ring station, deliver medicine and break into the Governor's Spire. |
| goal | Defeat Governor Calder at the Governor's Spire, then work with Doc Ilsa to switch on the Med Valve. |

Prompt: An open-world city game on a rain-soaked orbital ring station. I am a hover-bike courier who smuggles medicine past corporate security. I can take any hover-bike or cargo hauler I find, earn the trust of two rival dock crews, lose the security patrols when they chase me, and at the end break into the Governor's spire to switch the station's medicine supply back on.

What the build changed:

- "Pier Nine Pickup" was made simpler to be playable (what was caught or grown is now found on the spot): Reach Pier Nine in Tide Docks; Collect 3 Med Crates at Pier Nine; Escape the Spire Security; Bring 3 Med Crates to Doc Ilsa at Ilsa's Clinic.
- "Catch the Hauler" was made simpler to be playable: Reach the Security Station in Neon Mile; Drive to the Spire Gate in Neon Mile; Escape the Spire Security.
- "Masts Down" was made simpler to be playable: Clear the Spire Marksmen in Rust Yards; Destroy 3 Relay Mast As at the Relay Masts in the Rust Yards; Escape the Spire Security patrol.
- "Spire Gate Run" was made simpler to be playable: Drive to the Spire Gate in Neon Mile; Clear the Spire Guards in Guard Hall; Defeat Governor Calder in the Governor's Office; Use the Med Valve Lever at the Med Valve.

## At a glance

- Verify now, static: NOT ok; 2 errors, 5 warnings, 0 code fixes it would apply.
- Verify now, full: NOT ok; 2 errors, 8 warnings; 10/10 playtests won; balance found {"governor_calder.hp":1.54,"governor_calder.damage":0.51} (shipped {"governor_calder.hp":1.83,"governor_calder.damage":0.6}).
- Plain-text issues: 0.
- World check: ok.
- Mission plan: a winning path; 10 missions on it.
- Assets: 210 slots, 1 generated, 0 missing, 8 flagged (shared 2, poor match 6).

## Verify, static only

620 ms. 

| severity | code | fixed | path | message | hint |
|---|---|---|---|---|---|
| error | open.win_not_finale |  | win | Finishing the last mission "Spire Gate Run" must win the game and nothing else may, but the win is flag med_valve_on, which the finale spire_gate_run does not set when it ends. | Set win to { kind: "quest", ref: "spire_gate_run" }; if a boss ends the story, make defeating it the finale's last stage. |
| error | open.finale_open |  | regions[2].connections[2] | Governor's Spire, where the story ends, is open from the start: nothing gates the way in from Neon Mile, so the last fight can be had before any mission. | Gate that connection with {"kind":"key","ref":"spire_keycard","n":1}. |
| warn | flag.unused |  | quests[2].rewards[0] | Flag "loft_owned" is set but nothing reads it, so it has no effect. | Use it in a dialogue start or choice condition, a gate or a rule, or remove the set_flag. |
| warn | flag.unused |  | quests[4].rewards[0] | Flag "hauler_route_known" is set but nothing reads it, so it has no effect. | Use it in a dialogue start or choice condition, a gate or a rule, or remove the set_flag. |
| warn | flag.unused |  | quests[6].stages[3].then[0] | Flag "whistleblower_safe" is set but nothing reads it, so it has no effect. | Use it in a dialogue start or choice condition, a gate or a rule, or remove the set_flag. |
| warn | flag.unused |  | quests[9].rewards[1] | Flag "spire_open" is set but nothing reads it, so it has no effect. | Use it in a dialogue start or choice condition, a gate or a rule, or remove the set_flag. |
| warn | item.key_unused |  | items[4] | Key spire_keycard opens nothing: no gate names it. | Gate a connection or door with { kind: "key", ref: "spire_keycard" }, or change its kind. |
| info | verify.playtests_skipped |  |  | No playtest stage ran, so ok reflects static checks only. |  |

## Verify, full (re-run now)

34234 ms. Plays with the spec's own numbers and auto-balances again (VerifyOptions takes no balance). 

| seed | skill | outcome | seconds | deaths | quests done | stuck |
|---|---|---|---|---|---|---|
| 1321390350 | mid | won | 18.6 | 0 | borrowed_wheels |  |
| 1321390350 | mid | won | 82.7 | 0 | pier_nine_pickup |  |
| 1321390350 | mid | won | 23.3 | 0 | a_roof_in_the_rain |  |
| 1321390350 | mid | won | 30.8 | 0 | word_from_the_tower |  |
| 1321390350 | mid | won | 114.3 | 0 | catch_the_hauler |  |
| 1321390350 | mid | won | 39 | 0 | nells_way_out |  |
| 1321390350 | mid | won | 125.3 | 0 | masts_down |  |
| 1321390350 | mid | won | 28.1 | 0 | the_coolant_key |  |
| 1321390350 | mid | won | 17.6 | 0 | two_crews_one_route |  |
| 1321390350 | mid | won | 168.5 | 0 | spire_gate_run |  |

| severity | code | fixed | path | message | hint |
|---|---|---|---|---|---|
| error | open.win_not_finale |  | win | Finishing the last mission "Spire Gate Run" must win the game and nothing else may, but the win is flag med_valve_on, which the finale spire_gate_run does not set when it ends. | Set win to { kind: "quest", ref: "spire_gate_run" }; if a boss ends the story, make defeating it the finale's last stage. |
| error | open.finale_open |  | regions[2].connections[2] | Governor's Spire, where the story ends, is open from the start: nothing gates the way in from Neon Mile, so the last fight can be had before any mission. | Gate that connection with {"kind":"key","ref":"spire_keycard","n":1}. |
| warn | flag.unused |  | quests[2].rewards[0] | Flag "loft_owned" is set but nothing reads it, so it has no effect. | Use it in a dialogue start or choice condition, a gate or a rule, or remove the set_flag. |
| warn | flag.unused |  | quests[4].rewards[0] | Flag "hauler_route_known" is set but nothing reads it, so it has no effect. | Use it in a dialogue start or choice condition, a gate or a rule, or remove the set_flag. |
| warn | flag.unused |  | quests[6].stages[3].then[0] | Flag "whistleblower_safe" is set but nothing reads it, so it has no effect. | Use it in a dialogue start or choice condition, a gate or a rule, or remove the set_flag. |
| warn | flag.unused |  | quests[9].rewards[1] | Flag "spire_open" is set but nothing reads it, so it has no effect. | Use it in a dialogue start or choice condition, a gate or a rule, or remove the set_flag. |
| warn | item.key_unused |  | items[4] | Key spire_keycard opens nothing: no gate names it. | Gate a connection or door with { kind: "key", ref: "spire_keycard" }, or change its kind. |
| warn | playtest.open_stage_unplayed |  | quests[9].stages[1] | Mission "The Coolant Key" (the_coolant_key), stage 2 "Reach the Coolant Pump in Rust Yards unseen" (reach coolant_pump) passed in the moment it began (seed 1321390350): the player never plays it. | Drop the stage, or ask for something the player has not done yet: a talk that is not to the mission's own giver right after taking it, a place the mission has not just been at, a pursuit that is on when the stage begins. |
| warn | playtest.open_stage_unplayed |  | quests[10].stages[0] | Mission "Two Crews, One Route" (two_crews_one_route), stage 1 "Reach Ilsa's Clinic in Lantern Ring" (reach ilsas_clinic) passed in the moment it began (seed 1321390350): the player never plays it. | Drop the stage, or ask for something the player has not done yet: a talk that is not to the mission's own giver right after taking it, a place the mission has not just been at, a pursuit that is on when the stage begins. |
| warn | playtest.open_stage_unplayed |  | quests[12].stages[2] | Mission "Spire Gate Run" (spire_gate_run), stage 3 "Defeat Governor Calder in the Governor's Office" (defeat governor_calder) passed in the moment it began (seed 1321390350): the player never plays it. | Drop the stage, or ask for something the player has not done yet: a talk that is not to the mission's own giver right after taking it, a place the mission has not just been at, a pursuit that is on when the stage begins. |
| info | balance.applied |  |  | Auto-balance multipliers (open-world bosses): governor_calder.hp x1.54, governor_calder.damage x0.51. |  |

## Plain-text issues

_(none)_

## World

buildWorld(spec, 1321390350): 54 areas. Checker: ok.

|  |  |
|---|---|
| size | 256 x 256 |
| districts | 4 |
| pois | 19 |
| poiKinds | {"safehouse":1,"clinic":1,"garage":1,"job":3,"property":3,"dock":1,"hangout":1,"race_start":1,"station":1,"tower":1,"landmark":2,"lair":1,"camp":1,"workshop":1} |
| buildings | 425 |
| roads | 251 |
| interiors | 53 |
| climbs | 89 |
| secrets | 89 |

| area | region | view | size | rooms | spawns |
|---|---|---|---|---|---|
| open | lantern_ring | top | 256x256 | 0 | npc 5, object 5, vehicle 18, enemy 14 |
| int_drip_loft | lantern_ring | top | 14x10 | 0 | object 2 |
| int_ilsas_clinic | lantern_ring | top | 16x12 | 0 | npc 1, object 1 |
| int_pims_garage | lantern_ring | top | 20x14 | 0 | npc 1, object 1 |
| int_tide_crew_hangout | tide_docks | top | 18x13 | 0 | npc 1, object 1 |
| int_b178 | lantern_ring | top | 12x9 | 0 |  |
| int_b210 | tide_docks | top | 27x12 | 0 |  |
| int_b276 | neon_mile | top | 13x13 | 0 |  |
| int_b230 | neon_mile | top | 14x10 | 0 |  |
| int_b13 | lantern_ring | top | 12x9 | 0 |  |
| int_b75 | lantern_ring | top | 12x9 | 0 |  |
| int_b253 | neon_mile | top | 13x12 | 0 |  |
| int_b51 | lantern_ring | top | 12x9 | 0 |  |
| int_b265 | neon_mile | top | 13x11 | 0 |  |
| int_b143 | lantern_ring | top | 12x9 | 0 |  |
| int_b347 | neon_mile | top | 14x11 | 0 |  |
| int_b194 | tide_docks | top | 20x12 | 0 |  |
| int_b9 | lantern_ring | top | 12x9 | 0 |  |
| int_b109 | lantern_ring | top | 12x9 | 0 |  |
| int_b11 | lantern_ring | top | 12x10 | 0 |  |
| int_b19 | lantern_ring | top | 12x10 | 0 |  |
| int_b278 | neon_mile | top | 20x11 | 0 |  |
| int_b49 | lantern_ring | top | 12x9 | 0 |  |
| int_b52 | lantern_ring | top | 13x9 | 0 |  |
| int_b12 | lantern_ring | top | 12x9 | 0 |  |
| int_b30 | lantern_ring | top | 12x9 | 0 |  |
| int_b299 | neon_mile | top | 15x12 | 0 |  |
| int_b127 | lantern_ring | top | 14x9 | 0 |  |
| int_b38 | lantern_ring | top | 12x9 | 0 |  |
| int_b148 | lantern_ring | top | 12x9 | 0 |  |
| int_b333 | neon_mile | top | 17x10 | 0 |  |
| int_b262 | neon_mile | top | 14x11 | 0 |  |
| int_b125 | lantern_ring | top | 12x13 | 0 |  |
| int_b162 | lantern_ring | top | 12x9 | 0 |  |
| int_b316 | neon_mile | top | 13x13 | 0 |  |
| int_b174 | lantern_ring | top | 12x9 | 0 |  |
| int_b58 | lantern_ring | top | 12x9 | 0 |  |
| int_b180 | lantern_ring | top | 14x9 | 0 |  |
| int_b315 | neon_mile | top | 13x13 | 0 |  |
| int_b141 | lantern_ring | top | 12x9 | 0 |  |
| int_b192 | tide_docks | top | 18x13 | 0 |  |
| int_b145 | lantern_ring | top | 12x9 | 0 |  |
| int_b331 | neon_mile | top | 13x10 | 0 |  |
| int_b68 | lantern_ring | top | 12x9 | 0 |  |
| int_b42 | lantern_ring | top | 12x9 | 0 |  |
| int_b7 | lantern_ring | top | 12x10 | 0 |  |
| int_b291 | neon_mile | top | 13x10 | 0 |  |
| int_b264 | neon_mile | top | 13x12 | 0 |  |
| int_b336 | neon_mile | top | 16x11 | 0 |  |
| int_b191 | tide_docks | top | 22x12 | 0 |  |
| int_b165 | lantern_ring | top | 15x9 | 0 |  |
| int_b14 | lantern_ring | top | 12x9 | 0 |  |
| int_b67 | lantern_ring | top | 12x9 | 0 |  |
| governors_spire | governors_spire | top | 73x43 | 7 | npc 1, object 8, enemy 8, boss 1 |

Open-world reach: 39278 tiles reachable with every gate closed, 39278 with gates opened.

## Districts

| region | layout / biome | difficulty | connections (gate) | enemies (weight) | boss | landmarks | district |
|---|---|---|---|---|---|---|---|
| Lantern Ring (lantern_ring) START | top_open / city | 2 | tide_docks | patrol_drone 4 |  | ilsas_clinic, drip_loft, pims_garage, cab_rank, drip_loft_2 | oldtown, density 3, traffic 2, peds 3 |
| Tide Docks (tide_docks) | top_open / harbor | 3 | lantern_ring, neon_mile | patrol_drone 2, security_gunner 3, dock_bruiser 2 night |  | pier_nine, tide_crew_hangout, ring_race_start, dock_depot, dockside_berth | harbor, density 3, traffic 2, peds 2, turf tide_crew |
| Neon Mile (neon_mile) | top_open / downtown | 4 | tide_docks, rust_yards, governors_spire | security_gunner 3, riot_warden 3, patrol_drone 2 night |  | security_station, signal_tower, glass_plaza, spire_gate, patrol_sweep, glass_penthouse | downtown, density 5, traffic 4, peds 4 |
| Rust Yards (rust_yards) | top_open / factory | 6 | neon_mile | spire_marksman 3, riot_warden 2, patrol_drone 2 night |  | gutter_crew_camp, relay_masts, coolant_pump | industrial, density 3, traffic 2, peds 1, turf gutter_crew |
| Governor's Spire (governors_spire) | top_dungeon / lab | 8 | neon_mile | spire_guard 4, spire_marksman 2, riot_warden 2 | governor_calder | guard_hall, med_valve, governors_office |  |

## Missions and quests

Mission plan: won (paced); order: borrowed_wheels > pier_nine_pickup > a_roof_in_the_rain > word_from_the_tower > catch_the_hauler > nells_way_out > masts_down > the_coolant_key > two_crews_one_route > spire_gate_run.

### Borrowed Wheels (borrowed_wheels)

story mission, act 1, from Doc Ilsa, reward tier 1. Steal the Comet, a hover-bike, and drive it to Ilsa's Clinic in Lantern Ring. Then beat 2 Patrol Drones and talk to Doc Ilsa.

| # | objective | stage text (model) | engine instruction | target | timer | fail |
|---|---|---|---|---|---|---|
| 1 | steal comet -> ilsas_clinic | Steal the parked Comet near Pim's Garage | Steal the Comet at Pim's Garage in Lantern Ring. | the Comet (open 217,190) |  | vehicle_wrecked |
| 2 | defeat patrol_drone x2 | Defeat 2 Patrol Drones near Ilsa's Clinic | Defeat 2 Patrol Drones in Lantern Ring (0 of 2). | a Patrol Drone (open 176,192) |  |  |
| 3 | talk doc_ilsa | Talk to Doc Ilsa at Ilsa's Clinic | Talk to Doc Ilsa in Ilsa's Clinic in Lantern Ring. | Ilsa's Clinic (open 175,192) |  |  |

### Pier Nine Pickup (pier_nine_pickup)

story mission, act 1, from Brakka, reward tier 4, requires quest borrowed_wheels, rep tide_crew +2. Grab Med Crates at Pier Nine in Tide Docks, lose the patrol and deliver them to Ilsa's Clinic. Moss joins you.

| # | objective | stage text (model) | engine instruction | target | timer | fail |
|---|---|---|---|---|---|---|
| 1 | reach pier_nine | Reach Pier Nine in Tide Docks | Reach Pier Nine at the Tide Docks. | Pier Nine (open 120,236) |  |  |
| 2 | collect med_crate x3 | Collect 3 Med Crates at Pier Nine | Collect 3 Med Crates (0 of 3). Collect 3 more Med Crates. 0 are at the Tide Docks. | the Med Crate (open 120,236) |  |  |
| 3 | escape | Escape the Spire Security | Lose the Spire Security: get out of sight and leave the search circle. |  |  |  |
| 4 | deliver med_crate -> doc_ilsa x3 | Bring 3 Med Crates to Doc Ilsa at Ilsa's Clinic | Bring 3 Med Crates to Doc Ilsa in Ilsa's Clinic in Lantern Ring (0 of 3). | Ilsa's Clinic (open 175,192) |  |  |

### A Roof in the Rain (a_roof_in_the_rain)

story mission, act 1, from Pim, reward tier 1, requires quest pier_nine_pickup. Buy the Drip Loft in Lantern Ring as your safehouse. Governor Calder will call to warn you off.

| # | objective | stage text (model) | engine instruction | target | timer | fail |
|---|---|---|---|---|---|---|
| 1 | buy drip_loft | Buy the Drip Loft in Lantern Ring | Earn 400 more credits with Night Fares at Cab Rank in Lantern Ring. | Cab Rank (open 174,185) |  |  |
| 2 | reach drip_loft | Reach the Drip Loft in Lantern Ring | Reach the Drip Loft in Lantern Ring. | the Drip Loft (open 198,184) |  |  |

### Ring Race (a1_ring_race)

activity mission, act 1, from place ring_race_start, reward tier 2, repeatable, requires quest borrowed_wheels. Race a borrowed Comet from Ring Race Start in Tide Docks through 6 checkpoints to Pier Nine. Pays credits every win.

| # | objective | stage text (model) | engine instruction | target | timer | fail |
|---|---|---|---|---|---|---|
| 1 | race ring_race_start -> pier_nine x6 | Race to Pier Nine at the Tide Docks | Race to checkpoint 1 of 6. | checkpoint 1 (open 116,195) | 3 | time_out |

### Word from the Tower (word_from_the_tower)

story mission, act 2, from Tock, reward tier 2, requires quest a_roof_in_the_rain. Climb the Signal Tower in Neon Mile and talk to Tock. Learn the hauler's route and where Nell hides. Tock pays you in news and you earn credits.

| # | objective | stage text (model) | engine instruction | target | timer | fail |
|---|---|---|---|---|---|---|
| 1 | drive  -> signal_tower | Drive to the Signal Tower in Neon Mile | Drive to the Signal Tower in Neon Mile. Get in a vehicle first. | the Signal Tower (open 125,125) | 2 | time_out |
| 2 | talk tock | Talk to Tock at the Signal Tower | Talk to Tock at the Signal Tower in Neon Mile. | Tock (open 125,125) |  |  |
| 3 | discover secret | Find 1 hidden stash in Neon Mile | Search the hidden stash in Lantern Ring. Its entrance is in Lantern Ring. | the way to Lantern Ring (open 188,184) |  |  |

### Catch the Hauler (catch_the_hauler)

story mission, act 2, from Doc Ilsa, reward tier 3, requires quest word_from_the_tower, rep spire_security -1. Reach the Security Station in Neon Mile, then escape the Spire Security. Chase Roan's security hauler through Neon Mile and wreck it to get Doc Ilsa's medicine back.

| # | objective | stage text (model) | engine instruction | target | timer | fail |
|---|---|---|---|---|---|---|
| 1 | reach security_station | Reach the Security Station in Neon Mile | Reach the Security Station in Neon Mile. | the Security Station (open 142,120) |  |  |
| 2 | drive  -> spire_gate | Drive to the Spire Gate in Neon Mile | Drive to the Spire Gate in Neon Mile. Get in a vehicle first. | the Spire Gate (open 125,120) |  |  |
| 3 | escape spire_security | Escape the Spire Security | Lose the Spire Security: get out of sight and leave the search circle. |  |  | wanted 3 |

### Nell's Way Out (nells_way_out)

story mission, act 2, from Brakka, reward tier 3, requires quest catch_the_hauler, rep tide_crew +1. Get the Quiet Boots from Brakka, then sneak Nell from Glass Plaza to the Drip Loft.

| # | objective | stage text (model) | engine instruction | target | timer | fail |
|---|---|---|---|---|---|---|
| 1 | talk brakka | Talk to Brakka at the Tide Crew Hangout | Talk to Brakka in Tide Crew Hangout at the Tide Docks. | Tide Crew Hangout (open 106,191) |  |  |
| 2 | reach glass_plaza | Find Nell at Glass Plaza in Neon Mile | Reach the Glass Plaza in Neon Mile. | the Glass Plaza (open 112,141) |  |  |
| 3 | escort nell -> drip_loft | Take Nell to the Drip Loft without being seen | Go back for Nell. | Nell (open 112,140) |  | spotted spire_security, npc_dies nell |
| 4 | talk nell | Talk to Nell at the Drip Loft | Talk to Nell at the Glass Plaza in Neon Mile. | Nell (open 112,140) |  |  |

### Bounty Board (a2_bounty_board)

activity mission, act 2, from place security_station, reward tier 2, repeatable, requires quest word_from_the_tower, rep spire_security -1. Knock out 4 Security Gunners in Neon Mile for credits. You can repeat it.

| # | objective | stage text (model) | engine instruction | target | timer | fail |
|---|---|---|---|---|---|---|
| 1 | defeat security_gunner x4 | Defeat 4 Security Gunners in Neon Mile | Defeat 4 Security Gunners in Neon Mile (0 of 4). | a Security Gunner (open 142,122) |  |  |
| 2 | reach security_station | Reach the Security Station in Neon Mile | Reach the Security Station in Neon Mile. | the Security Station (open 142,120) |  |  |

### Masts Down (masts_down)

story mission, act 3, from Vesh, reward tier 3, requires quest nells_way_out, rep gutter_crew +3, spire_security -1. First, defeat 2 Spire Marksmen in Rust Yards. Then destroy the 3 Relay Masts there and escape the Spire Security. Vesh helps.

| # | objective | stage text (model) | engine instruction | target | timer | fail |
|---|---|---|---|---|---|---|
| 1 | defeat spire_marksman x2 | Clear the Spire Marksmen in Rust Yards | Defeat 2 Spire Marksmen in the Rust Yards (0 of 2). | a Spire Marksman (open 228,50) |  |  |
| 2 | destroy relay_box_a x3 | Destroy 3 Relay Mast As at the Relay Masts in the Rust Yards | Smash 3 Relay Masts at the Relay Masts in the Rust Yards (0 of 3). | the Relay Mast A (open 229,28) |  |  |
| 3 | escape | Escape the Spire Security patrol | Lose the Spire Security: get out of sight and leave the search circle. |  |  |  |

### The Coolant Key (the_coolant_key)

story mission, act 3, from Vesh, reward tier 3, requires quest masts_down, rep gutter_crew +1. Sneak into the Coolant Pump in Rust Yards while the Spire is blind and take the Spire Keycard. It opens the Governor's Spire.

| # | objective | stage text (model) | engine instruction | target | timer | fail |
|---|---|---|---|---|---|---|
| 1 | reach coolant_pump | Reach the Coolant Pump in Rust Yards | Reach Coolant Pump in the Rust Yards. | Coolant Pump (open 215,121) |  |  |
| 2 | reach coolant_pump | Reach the Coolant Pump in Rust Yards unseen | Reach Coolant Pump in the Rust Yards. | Coolant Pump (open 215,121) |  | spotted spire_security |
| 3 | collect spire_keycard | Collect the Spire Keycard at the Coolant Pump | Pick up the Spire Keycard in the Rust Yards. | the Spire Keycard (open 215,121) |  |  |

### Two Crews, One Route (two_crews_one_route)

story mission, act 3, from Doc Ilsa, reward tier 2, requires quest the_coolant_key, rep tide_crew +1, gutter_crew +1. Meet Doc Ilsa at Ilsa's Clinic and choose Brakka's Tide Crew or Vesh's Gutter Crew to run the medicine route. That crew rides with you to the Spire.

| # | objective | stage text (model) | engine instruction | target | timer | fail |
|---|---|---|---|---|---|---|
| 1 | reach ilsas_clinic | Reach Ilsa's Clinic in Lantern Ring | Reach Ilsa's Clinic in Lantern Ring. | Ilsa's Clinic (open 175,192) | 3 | time_out |
| 2 | talk doc_ilsa | Talk to Doc Ilsa at Ilsa's Clinic | Talk to Doc Ilsa in Ilsa's Clinic in Lantern Ring. | Ilsa's Clinic (open 175,192) |  |  |
| 3 | talk doc_ilsa | Talk to Doc Ilsa at Ilsa's Clinic | Talk to Doc Ilsa in Ilsa's Clinic in Lantern Ring. | Ilsa's Clinic (open 175,192) |  |  |

### Yard Courier (a3_yard_courier)

activity mission, act 3, from Vesh, reward tier 2, repeatable, requires quest masts_down, rep gutter_crew +1. Carry Patch Kits from Gutter Crew Camp to clinics in the ring. Repeat for credits.

| # | objective | stage text (model) | engine instruction | target | timer | fail |
|---|---|---|---|---|---|---|
| 1 | job  x2 | Finish 2 deliveries from Gutter Crew Camp | Go to Cab Rank in Lantern Ring to start Night Fares (0 of 2). | Cab Rank (open 174,185) |  |  |

### Spire Gate Run (spire_gate_run)

finale mission, act 3, from place ilsas_clinic, reward tier 5, requires quest two_crews_one_route, rep spire_security -2. Drive to the Spire Gate in Neon Mile, defeat the Governor Calder at Governor's Spire, then use the Med Valve Lever at the Med Valve. Reach the Glass Plaza in Neon Mile and meet Moss.

| # | objective | stage text (model) | engine instruction | target | timer | fail |
|---|---|---|---|---|---|---|
| 1 | drive  -> spire_gate | Drive to the Spire Gate in Neon Mile | Drive to the Spire Gate in Neon Mile. Get in a vehicle first. | the Spire Gate (open 125,120) |  |  |
| 2 | clear governors_spire | Clear the Spire Guards in Guard Hall | Defeat every enemy at the Governor's Spire. Its entrance is in Neon Mile. | the way to the Governor's Spire (open 125,119) |  |  |
| 3 | defeat governor_calder | Defeat Governor Calder in the Governor's Office | Defeat Governor Calder at the Governor's Spire. Its entrance is in Neon Mile. | the way to the Governor's Spire (open 125,119) |  |  |
| 4 | activate switch_med_valve | Use the Med Valve Lever at the Med Valve | Use the Med Valve Lever at the Governor's Spire. Its entrance is in Neon Mile. | the way to the Governor's Spire (open 125,119) |  |  |

## Bosses

| boss | title | region | toughness | movement | phases: attacks |
|---|---|---|---|---|---|
| Governor Calder (governor_calder) | Keeper of the Spire | governors_spire | 2 | patrol | 1 (to 66%): aimed_burst p2s2, summon p2s2, sweep_melee p3s1; 2 (to 33%): fan p2s2, dash_combo p2s3, shield_phase p2s2; 3 (to 0%): laser_sweep p3s2, aimed_burst p3s3, enrage p3s3 |

## Enemies

| enemy | archetype | toughness / speed / power | element | faction | regions |
|---|---|---|---|---|---|
| Patrol Drone (patrol_drone) | chaser | 1 / 3 / 1 | none | spire_security | lantern_ring, tide_docks, neon_mile, rust_yards |
| Security Gunner (security_gunner) | shooter | 2 / 2 / 2 | electric | spire_security | tide_docks, neon_mile |
| Dock Bruiser (dock_bruiser) | charger | 3 / 3 / 3 | none | tide_crew | tide_docks |
| Riot Warden (riot_warden) | shielded | 3 / 2 / 3 | none | spire_security | neon_mile, rust_yards, governors_spire |
| Spire Marksman (spire_marksman) | sniper | 2 / 2 / 4 | none | spire_security | rust_yards, governors_spire |
| Spire Guard (spire_guard) | guard | 4 / 3 / 4 | none |  | governors_spire |

## People

| npc | role | region | dialogue | shop | gives missions |
|---|---|---|---|---|---|
| Doc Ilsa (doc_ilsa) | main quest giver | Lantern Ring | doc_ilsa_talk |  | borrowed_wheels, catch_the_hauler, two_crews_one_route |
| Brakka (brakka) | quest giver, Tide Crew boss | Tide Docks | brakka_talk |  | pier_nine_pickup, nells_way_out |
| Moss (moss) | companion, Tide Crew runner | Tide Docks | moss_talk |  |  |
| Vesh (vesh) | quest giver, Gutter Crew leader | Rust Yards | vesh_talk |  | masts_down, the_coolant_key, a3_yard_courier |
| Pim (pim) | shopkeeper | Lantern Ring | pim_talk | patch_kit 20, static_grenade_item 150, comet_bike 400, shield_vest 60, static_grenades 20, padded_rain_vest 150 | a_roof_in_the_rain |
| Governor Calder (governor_calder) | rival | Governor's Spire | calder_talk |  |  |
| Roan (roan) | boss's lieutenant, security chief | Neon Mile | roan_talk |  |  |
| Nell (nell) | whistleblower, can be lost or saved | Neon Mile | nell_talk |  |  |
| Tock (tock) | informant | Neon Mile | tock_talk |  | word_from_the_tower |

## Assets

210 slots, 1 generated, 0 missing, 8 flagged (shared 2, poor match 6). Library manifest: library/manifest.json of this checkout. "text" is the pipeline's relevance of the asset to the slot's look tags (below 2 counts as poor); "best" the library's best by text alone.

### Flagged slots

| slot | for | asset | source | hue | text | best | flags |
|---|---|---|---|---|---|---|---|
| enemy:riot_warden | Riot Warden | enm_m_riot_officer (Riot Officer) | library |  | 13.4 | enm_m_riot_officer 13.4 | shared with enemy:spire_guard |
| enemy:spire_marksman | Spire Marksman | enm_m_marksman (Police Marksman) | library |  | 0.8 | enm_laser_eye 10.4 | poor match (library has enm_laser_eye at 10.4) |
| enemy:spire_guard | Spire Guard | enm_m_riot_officer (Riot Officer) | library |  | 2.6 | enm_fb_shield_trooper 9.5 | shared with enemy:riot_warden |
| item:static_grenades | Static Grenades | itm_firebomb (Firebomb) | library |  | 0 | itm_music_box 8.8 | poor match (library has itm_music_box at 8.8) |
| weapon:static_grenade | Static Grenade | wpn_blaster (Blaster) | library |  | 0 | wpn_spark_orb 5.1 | poor match (library has wpn_spark_orb at 5.1) |
| vehicle:interceptor | Interceptor | veh_muscle_car (Muscle Car) | library |  | 1.6 | veh_fb_highway_patrol_car 6 | poor match (library has veh_fb_highway_patrol_car at 6) |
| vehicle:dock_skiff | Dock Skiff | veh_pirate_sloop (Sloop) | library | 97 | 0 | veh_fb_patched_skiff 4.4 | poor match (library has veh_fb_patched_skiff at 4.4) |
| ped:ped_rain_commuter | ped_rain_commuter | chr_m_businesswoman (Businesswoman) | library |  | 1 | chr_fb_rain_commuter 23.8 | poor match (library has chr_fb_rain_commuter at 23.8) |

### Other entity slots

| slot | for | asset | source | hue | text |
|---|---|---|---|---|---|
| player | Juno Vale | chr_m_courier (Courier) | library |  | 9 |
| enemy:patrol_drone | Patrol Drone | enm_drone (Drone) | library |  | 18.8 |
| enemy:security_gunner | Security Gunner | enm_m_tactical (Tactical Officer) | library |  | 10.9 |
| enemy:dock_bruiser | Dock Bruiser | enm_m_dock_bruiser (Dock Bruiser) | library |  | 14.4 |
| boss:governor_calder | Governor Calder | gen:boss:governor_calder (tall man in white shield suit, gold collar, glowing blue bar) | generated |  |  |
| npc:doc_ilsa | Doc Ilsa | chr_m_doctor (Doctor) | library |  | 7.5 |
| npc:brakka | Brakka | chr_m_captain (Harbour Captain) | library |  | 3.3 |
| npc:moss | Moss | chr_m_delivery_rider (Delivery Rider) | library |  | 9.5 |
| npc:vesh | Vesh | chr_steam_mechanic (Steam Mechanic) | library |  | 10.3 |
| npc:pim | Pim | chr_m_mechanic (Old Mechanic) | library |  | 13.9 |
| npc:governor_calder | Governor Calder | npc_scientist (Scientist) | library |  |  |
| npc:roan | Roan | chr_m_clerk (Clerk) | library |  | 4.4 |
| npc:nell | Nell | chr_m_office_worker (Office Worker) | library |  | 7.5 |
| npc:tock | Tock | chr_m_arms_dealer (Arms Dealer) | library |  | 12.3 |
| item:credits | Credits | itm_credit_chip_2 (Credit Chip) | library |  | 14.5 |
| item:med_crate | Med Crate | itm_health_pack (Health Pack) | library |  | 7.5 |
| item:dart_pistol | Dart Pistol | itm_sunsteel_sword (Sunsteel Sword) | library |  | 4.4 |
| item:quiet_boots | Quiet Boots | itm_dash_boots (Dash Boots) | library |  | 4.7 |
| item:spire_keycard | Spire Keycard | itm_keycard (Keycard) | library |  | 6.1 |
| item:patch_kit | Patch Kit | itm_repair_kit (Repair Kit) | library |  | 6 |
| item:rain_charms | Rain Charms | itm_silver_star (Silver Star) | library |  | 4.7 |
| item:static_grenade_item | Static Grenade | itm_round_bomb (Round Bomb) | library |  | 3.6 |
| item:comet_bike | Comet Bike | itm_comet_shard (Comet Shard) | library |  | 8.5 |
| item:shield_vest | Shield Vest | itm_ballistic_vest (Ballistic Vest) | library |  | 7 |
| item:dart_ammo | Dart Pack | itm_pistol_ammo (Pistol Ammo) | library |  | 4 |
| item:torn_price_note | Torn Price Note | itm_folded_note (Folded Note) | library |  | 6.7 |
| item:padded_rain_vest | Padded Rain Vest | itm_padded_vest (Padded Vest) | library |  | 14.9 |
| item:torn_clinic_memo | Torn Clinic Memo | itm_folded_note (Folded Note) | library |  | 15.1 |
| item:crumpled_price_list | Crumpled Price List | itm_folded_note (Folded Note) | library |  | 15.1 |
| item:gutter_crew_scrap | Gutter Crew Scrap | itm_folded_note (Folded Note) | library |  | 15.1 |
| item:rain_charm | Rain Charm | itm_lantern_charm (Lantern Charm) | library |  | 6.7 |
| weapon:shock_baton | Shock Baton | wpn_police_baton (Police Baton) | library |  | 7.5 |
| weapon:dart_pistol | Dart Pistol | wpn_pistol (Pistol) | library |  | 3.9 |
| vehicle:drizzle | Drizzle | veh_hover_bike (Hover Bike) | library |  | 5.3 |
| vehicle:comet | Comet | veh_hover_car (Hover Car) | library |  | 3.4 |
| vehicle:ring_cab | Ring Cab | veh_hatchback (Compact Hatchback) | library |  | 4.1 |
| vehicle:cargo_hauler | Cargo Hauler | veh_pickup (Pickup Truck) | library |  | 4 |
| vehicle:patrol_cruiser | Patrol Cruiser | veh_sports_coupe (Sports Coupe) | library |  | 3.3 |
| vehicle:_wreck_car | _wreck_car | veh_wreck_car (Burnt Car) | library |  |  |
| vehicle:_wreck_heavy | _wreck_heavy | veh_wreck_truck (Burnt Truck) | library |  |  |
| ped:ped_dock_hand | ped_dock_hand | chr_m_dockworker (Dockworker) | library |  | 4 |
| ped:ped_neon_clubber | ped_neon_clubber | chr_m_jogger (Jogger) | library |  | 5 |

### World slots (160 unflagged)

| slot | asset | alts |
|---|---|---|
| portrait:player | chr_m_courier (Courier) | 0 |
| proj:security_gunner | prj_lightning_orb (Lightning Orb) | 3 |
| proj:spire_marksman | prj_laser_bolt (Laser Bolt) | 3 |
| proj:governor_calder | prj_plasma_shot (Plasma Shot) | 3 |
| portrait:doc_ilsa | chr_m_doctor (Doctor) | 0 |
| portrait:brakka | chr_m_captain (Harbour Captain) | 0 |
| portrait:moss | chr_m_delivery_rider (Delivery Rider) | 0 |
| portrait:vesh | chr_steam_mechanic (Steam Mechanic) | 0 |
| portrait:pim | chr_m_mechanic (Old Mechanic) | 0 |
| portrait:governor_calder | npc_scientist (Scientist) | 0 |
| portrait:roan | chr_m_clerk (Clerk) | 0 |
| portrait:nell | chr_m_office_worker (Office Worker) | 0 |
| portrait:tock | chr_m_arms_dealer (Arms Dealer) | 0 |
| proj:dart_pistol | prj_bullet (Bullet) | 3 |
| proj:static_grenade | prj_lightning_orb (Lightning Orb) | 3 |
| object:safehouse_drip_loft | prop_safehouse_door (Safehouse Door) | 0 |
| objtype:safehouse:city | prop_safehouse_door (Safehouse Door) | 0 |
| object:garage_pim | prop_garage_bay (Garage Bay) | 1 |
| objtype:garage:city | prop_garage_bay (Garage Bay) | 1 |
| object:sign_lantern_ring | obj_sign_tech (Metal Sign) | 2 |
| objtype:sign:city | obj_sign_tech (Metal Sign) | 2 |
| object:chest_patch_kit | obj_chest_tech (Metal Chest) | 0 |
| objtype:chest:city | obj_chest_tech (Metal Chest) | 0 |
| object:pickup_quiet_boots | obj_pickup_tech (Metal Pickup) | 2 |
| objtype:pickup:harbor | obj_pickup_crypt (Bone Pickup) | 2 |
| object:relay_box_a | obj_breakable_tech (Metal Breakable) | 0 |
| objtype:breakable:factory | obj_breakable_tech (Metal Breakable) | 0 |
| object:relay_box_b | obj_breakable_tech (Metal Breakable) | 0 |
| object:relay_box_c | obj_breakable_tech (Metal Breakable) | 0 |
| object:checkpoint_spire | obj_checkpoint_tech (Metal Checkpoint) | 0 |
| objtype:checkpoint:lab | obj_checkpoint_tech (Metal Checkpoint) | 0 |
| object:switch_med_valve | obj_switch_tech (Metal Switch) | 0 |
| objtype:switch:lab | obj_switch_tech (Metal Switch) | 0 |
| object:relay_box_a_b | obj_breakable_tech (Metal Breakable) | 0 |
| object:relay_box_a_c | obj_breakable_tech (Metal Breakable) | 0 |
| poi:clinic:city | prop_clinic (Clinic) | 0 |
| landmark:ilsas_clinic | prop_city_shop_window (Shop Window) | 11 |
| poi:safehouse:city | prop_log_cabin (Log Cabin) | 1 |
| landmark:drip_loft | prop_city_neon_arrow (Neon Arrow) | 11 |
| poi:garage:city | prop_garage (Garage) | 1 |
| landmark:pims_garage | prop_garage_bay (Garage Bay) | 11 |
| poi:job:city | prop_city_clock_tower (Clock Tower) | 3 |
| landmark:cab_rank | obj_sign_tech (Metal Sign) | 11 |
| poi:property:city | prop_city_clock_tower (Clock Tower) | 3 |
| landmark:drip_loft_2 | obj_sign_tech (Metal Sign) | 11 |
| terrain:city:road | tex_city_road (City Road) | 0 |
| terrain:city:marking | tex_city_marking (City Lane Marking) | 0 |
| terrain:city:sidewalk | tex_city_sidewalk (City Sidewalk) | 0 |
| terrain:city:facade | tex_city_facade (City Facade) | 2 |
| terrain:city:roof | tex_city_roof (City Roof) | 0 |
| poi:dock:harbor | prop_crane_pier (Crane Pier) | 0 |
| landmark:pier_nine | prop_harbor_stacked_containers (Stacked Containers) | 11 |
| poi:hangout:harbor | prop_diner (Diner) | 0 |
| landmark:tide_crew_hangout | prop_harbor_stacked_containers (Stacked Containers) | 11 |
| poi:race_start:harbor | prop_race_start_arch (Race Start Arch) | 0 |
| landmark:ring_race_start | prop_race_gate (Race Gate) | 11 |
| poi:job:harbor | prop_harbor_harbor_office (Harbor Office) | 3 |
| landmark:dock_depot | prop_harbor_dock_sign (Dock Sign) | 11 |
| poi:property:harbor | prop_harbor_harbor_office (Harbor Office) | 3 |
| landmark:dockside_berth | prop_harbor_dock_sign (Dock Sign) | 11 |
| terrain:harbor:road | tex_harbor_road (Harbor Road) | 1 |
| terrain:harbor:marking | tex_harbor_marking (Harbor Lane Marking) | 0 |
| terrain:harbor:sidewalk | tex_harbor_sidewalk (Harbor Sidewalk) | 0 |
| terrain:harbor:facade | tex_harbor_facade (Harbor Facade) | 1 |
| terrain:harbor:roof | tex_harbor_roof (Harbor Roof) | 0 |
| poi:station:downtown | prop_police_station (Police Station) | 0 |
| landmark:security_station | prop_downtown_glass_office_block (Glass Office Block) | 11 |
| poi:tower:downtown | prop_lighthouse (Lighthouse) | 1 |
| landmark:signal_tower | prop_downtown_glass_tower (Glass Tower) | 11 |
| poi:landmark:downtown | prop_downtown_glass_office_block (Glass Office Block) | 3 |
| landmark:glass_plaza | prop_downtown_glass_tower (Glass Tower) | 11 |
| poi:lair:downtown | prop_black_spire_gate (Black Spire Gate) | 0 |
| landmark:spire_gate | prop_race_gate (Race Gate) | 11 |
| poi:job:downtown | prop_downtown_brick_walk_up (Brick Walk-Up) | 3 |
| landmark:patrol_sweep | prop_downtown_street_sign (Street Sign) | 11 |
| poi:property:downtown | prop_downtown_glass_office_block (Glass Office Block) | 3 |
| landmark:glass_penthouse | prop_downtown_glass_office_block (Glass Office Block) | 11 |
| terrain:downtown:road | tex_downtown_road (Downtown Road) | 0 |
| terrain:downtown:marking | tex_downtown_marking (Downtown Lane Marking) | 0 |
| terrain:downtown:sidewalk | tex_downtown_sidewalk (Downtown Sidewalk) | 0 |
| terrain:downtown:facade | tex_downtown_facade (Downtown Facade) | 3 |
| terrain:downtown:roof | tex_downtown_roof (Downtown Roof) | 0 |
| poi:camp:factory | prop_tent_camp (Tent Camp) | 0 |
| landmark:gutter_crew_camp | prop_factory_oil_drum (Oil Drum) | 11 |
| poi:landmark:factory | prop_factory_blast_furnace (Blast Furnace) | 3 |
| landmark:relay_masts | prop_factory_warning_beacon (Warning Beacon) | 11 |
| poi:workshop:factory | prop_workshop_shed (Workshop Shed) | 0 |
| landmark:coolant_pump | prop_factory_coolant_tank (Coolant Tank) | 11 |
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
| backdrop:harbor:far | bg_harbor_far (Harbor Far Layer) | 0 |
| backdrop:harbor:mid | bg_harbor_mid (Harbor Mid Layer) | 0 |
| backdrop:harbor:near | bg_harbor_near (Harbor Near Layer) | 0 |
| backdrop:lab:far | bg_lab_far (Lab Far Layer) | 0 |
| backdrop:lab:mid | bg_lab_mid (Lab Mid Layer) | 0 |
| backdrop:lab:near | bg_lab_near (Lab Near Layer) | 0 |
| landmark:governors_office | prop_lab_wall_screen (Wall Screen) | 11 |
| landmark:guard_hall | prop_lab_containment_pod (Containment Pod) | 11 |
| landmark:med_valve | prop_lab_reactor_core (Reactor Core) | 11 |
| objtype:door:lab | obj_door_tech (Metal Door) | 0 |
| prop:city:container | prop_city_cardboard_boxes (Cardboard Boxes) | 2 |
| prop:city:furniture | prop_city_cafe_table (Cafe Table) | 3 |
| prop:city:furniture:clinic | prop_hospital_bed (Hospital Bed) | 0 |
| prop:city:furniture:home | prop_fridge (Fridge) | 3 |
| prop:city:light | prop_city_gas_lamp (Gas Lamp) | 2 |
| prop:city:sign | prop_city_street_sign (Street Sign) | 2 |
| prop:city:structure | prop_city_clock_tower (Clock Tower) | 3 |
| prop:city:wall | prop_city_poster_wall (Poster Wall) | 3 |
| prop:downtown:container | prop_downtown_cardboard_boxes (Cardboard Boxes) | 2 |
| prop:downtown:furniture | prop_downtown_cafe_table (Cafe Table) | 3 |
| prop:downtown:light | prop_downtown_lit_vending_machine (Lit Vending Machine) | 2 |
| prop:downtown:sign | prop_downtown_street_sign (Street Sign) | 1 |
| prop:downtown:wall | prop_tool_wall (Tool Wall) | 3 |
| prop:factory:container | prop_factory_coal_hopper (Coal Hopper) | 2 |
| prop:factory:furniture | prop_factory_control_desk (Control Desk) | 1 |
| prop:factory:light | prop_factory_furnace_window (Furnace Window) | 2 |
| prop:factory:sign | prop_factory_danger_sign (Danger Sign) | 2 |
| prop:factory:structure | prop_factory_blast_furnace (Blast Furnace) | 3 |
| prop:harbor:container | prop_harbor_barrels (Barrels) | 2 |
| prop:harbor:furniture | prop_harbor_dock_bench (Dock Bench) | 3 |
| prop:harbor:furniture:hangout | prop_harbor_net_table (Net Table) | 1 |
| prop:harbor:light | prop_harbor_harbor_lamp (Harbor Lamp) | 2 |
| prop:harbor:sign | prop_harbor_dock_sign (Dock Sign) | 1 |
| prop:lab:container | prop_lab_chemical_drum (Chemical Drum) | 2 |
| prop:lab:furniture | prop_lab_lab_desk (Lab Desk) | 1 |
| prop:lab:hanging | prop_lab_lab_pendant_lamp (Lab Pendant Lamp) | 1 |
| prop:lab:light | prop_lab_lab_floor_lamp (Lab Floor Lamp) | 2 |
| prop:lab:rock | prop_lab_cooling_unit (Cooling Unit) | 2 |
| prop:lab:sign | prop_lab_hazard_sign (Hazard Sign) | 2 |
| prop:lab:small | prop_lab_beakers (Beakers) | 2 |
| prop:lab:structure | prop_lab_containment_pod (Containment Pod) | 3 |
| prop:lab:tall | prop_lab_server_rack (Server Rack) | 2 |
| prop:lab:wall | prop_lab_wall_screen (Wall Screen) | 1 |
| prop:meadow:tall | prop_meadow_blossom_tree (Blossom Tree) | 2 |
| terrain:city:floor | tex_city_floor (City Floor) | 0 |
| terrain:city:path | tex_city_path (City Path) | 0 |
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
| terrain:lab:floor | tex_lab_floor (Lab Floor) | 0 |
| terrain:lab:path | tex_lab_path (Lab Path) | 0 |
| terrain:lab:wall | tex_lab_wall (Lab Wall) | 0 |
| terrain:meadow:floor | tex_meadow_floor (Meadow Floor) | 0 |

Bundle slots the need list does not name (1): titlecard

## Player-facing text

Every string the model wrote, roughly in the order a player meets them (the pipeline's text dump). The engine's own instructions are in the stage tables above.

```
Tagline: Ride hover-bikes across a neon ring station, deliver medicine and break into the Governor's Spire.
Synopsis: You are Juno Vale, the fastest courier on the ring. Carry Med Crates to the clinics the Governor cut off, and lose the Spire Security that chases you on every run. Then fight your way up the Governor's Spire and beat Governor Calder.
Goal: Defeat Governor Calder at the Governor's Spire, then work with Doc Ilsa to switch on the Med Valve.

## Intro
- The company has cut off the medicine. Deliver it to the clinics and beat Governor Calder at the top of the Governor's Spire.
- Start in Lantern Ring. Talk to Doc Ilsa at Ilsa's Clinic. She has your first job.
- Without medicine, the clinics close one by one.

## Quests
* Borrowed Wheels (main): Steal the Comet, a hover-bike, and drive it to Ilsa's Clinic in Lantern Ring. Then beat 2 Patrol Drones and talk to Doc Ilsa.
    1. Steal the parked Comet near Pim's Garage    [steal comet -> ilsas_clinic]
    2. Defeat 2 Patrol Drones near Ilsa's Clinic    [defeat patrol_drone x2]
    3. Talk to Doc Ilsa at Ilsa's Clinic    [talk doc_ilsa]
* Pier Nine Pickup (main): Grab Med Crates at Pier Nine in Tide Docks, lose the patrol and deliver them to Ilsa's Clinic. Moss joins you.
    1. Reach Pier Nine in Tide Docks    [reach pier_nine]
    2. Collect 3 Med Crates at Pier Nine    [collect med_crate x3]
    3. Escape the Spire Security    [escape ]
    4. Bring 3 Med Crates to Doc Ilsa at Ilsa's Clinic    [deliver med_crate -> doc_ilsa x3]
* A Roof in the Rain (main): Buy the Drip Loft in Lantern Ring as your safehouse. Governor Calder will call to warn you off.
    1. Buy the Drip Loft in Lantern Ring    [buy drip_loft]
    2. Reach the Drip Loft in Lantern Ring    [reach drip_loft]
* Ring Race: Race a borrowed Comet from Ring Race Start in Tide Docks through 6 checkpoints to Pier Nine. Pays credits every win.
    1. Race to Pier Nine at the Tide Docks    [race ring_race_start -> pier_nine x6]
* Word from the Tower (main): Climb the Signal Tower in Neon Mile and talk to Tock. Learn the hauler's route and where Nell hides. Tock pays you in news and you earn credits.
    1. Drive to the Signal Tower in Neon Mile    [drive  -> signal_tower]
    2. Talk to Tock at the Signal Tower    [talk tock]
    3. Find 1 hidden stash in Neon Mile    [discover secret]
* Catch the Hauler (main): Reach the Security Station in Neon Mile, then escape the Spire Security. Chase Roan's security hauler through Neon Mile and wreck it to get Doc Ilsa's medicine back.
    1. Reach the Security Station in Neon Mile    [reach security_station]
    2. Drive to the Spire Gate in Neon Mile    [drive  -> spire_gate]
    3. Escape the Spire Security    [escape spire_security]
* Nell's Way Out (main): Get the Quiet Boots from Brakka, then sneak Nell from Glass Plaza to the Drip Loft.
    1. Talk to Brakka at the Tide Crew Hangout    [talk brakka]
    2. Find Nell at Glass Plaza in Neon Mile    [reach glass_plaza]
    3. Take Nell to the Drip Loft without being seen    [escort nell -> drip_loft]
    4. Talk to Nell at the Drip Loft    [talk nell]
* Bounty Board: Knock out 4 Security Gunners in Neon Mile for credits. You can repeat it.
    1. Defeat 4 Security Gunners in Neon Mile    [defeat security_gunner x4]
    2. Reach the Security Station in Neon Mile    [reach security_station]
* Masts Down (main): First, defeat 2 Spire Marksmen in Rust Yards. Then destroy the 3 Relay Masts there and escape the Spire Security. Vesh helps.
    1. Clear the Spire Marksmen in Rust Yards    [defeat spire_marksman x2]
    2. Destroy 3 Relay Mast As at the Relay Masts in the Rust Yards    [destroy relay_box_a x3]
    3. Escape the Spire Security patrol    [escape ]
* The Coolant Key (main): Sneak into the Coolant Pump in Rust Yards while the Spire is blind and take the Spire Keycard. It opens the Governor's Spire.
    1. Reach the Coolant Pump in Rust Yards    [reach coolant_pump]
    2. Reach the Coolant Pump in Rust Yards unseen    [reach coolant_pump]
    3. Collect the Spire Keycard at the Coolant Pump    [collect spire_keycard]
* Two Crews, One Route (main): Meet Doc Ilsa at Ilsa's Clinic and choose Brakka's Tide Crew or Vesh's Gutter Crew to run the medicine route. That crew rides with you to the Spire.
    1. Reach Ilsa's Clinic in Lantern Ring    [reach ilsas_clinic]
    2. Talk to Doc Ilsa at Ilsa's Clinic    [talk doc_ilsa]
    3. Talk to Doc Ilsa at Ilsa's Clinic    [talk doc_ilsa]
* Yard Courier: Carry Patch Kits from Gutter Crew Camp to clinics in the ring. Repeat for credits.
    1. Finish 2 deliveries from Gutter Crew Camp    [job  x2]
* Spire Gate Run (main): Drive to the Spire Gate in Neon Mile, defeat the Governor Calder at Governor's Spire, then use the Med Valve Lever at the Med Valve. Reach the Glass Plaza in Neon Mile and meet Moss.
    1. Drive to the Spire Gate in Neon Mile    [drive  -> spire_gate]
    2. Clear the Spire Guards in Guard Hall    [clear governors_spire]
    3. Defeat Governor Calder in the Governor's Office    [defeat governor_calder]
    4. Use the Med Valve Lever at the Med Valve    [activate switch_med_valve]

## Regions
* Banner: Lantern Ring: Doc Ilsa needs a courier. Patrol Drones watch the streets.
    sign: Ilsa's Clinic is here. Take a mission, then lose any patrol by breaking sight. Pim's Garage clears your wanted level.
* Banner: Tide Docks: Brakka's Tide Crew runs the piers. Security Gunners patrol here.
* Banner: Neon Mile: Riot Wardens guard the busy streets. Roan hunts you here.
* Banner: Rust Yards: Vesh leads the Gutter Crew. Spire Marksmen watch the masts.
* Banner: Governor's Spire: Spire Guards hold the halls. Governor Calder waits at the top.

## Conversations
### Doc Ilsa (main quest giver, Lantern Ring)
  entry [quest spire_gate_run active] -> final_wait
  entry [quest two_crews_one_route active & flag chose_tide_route not & flag chose_gutter_route not] -> route_choice
  entry [quest two_crews_one_route done] -> route_after
  entry [quest catch_the_hauler active] -> hauler_active
  entry [quest word_from_the_tower done & quest catch_the_hauler inactive] -> hauler_offer
  entry [quest borrowed_wheels active] -> wheels_active
  entry [flag met_doc_ilsa_talk not] -> first
  entry [default] -> repeat
  first: Doc Ilsa: First, steal the Comet, the hover-bike, and drive it to Ilsa's Clinic in Lantern Ring. Then I give you a Dart Pistol. The clinics are empty, courier.
  wheels_active: Doc Ilsa: Steal the Comet and drive it to Ilsa's Clinic in Lantern Ring. Then talk to me again. Do not scratch it.
  hauler_offer: Doc Ilsa: Roan loaded my medicine onto a hauler. Reach the Security Station in Neon Mile, then drive to the Spire Gate. You get the medicine back. Be quick, I have patients.
  hauler_active: Doc Ilsa: Start at the Security Station in Neon Mile. The hauler is heavy, so wreck it and get out clean.
  route_choice: Doc Ilsa: Reach Ilsa's Clinic in Lantern Ring, and we pick a crew to run the new route. Who gets it?
      > "Give it to Brakka and the Tide Crew (they ride with you in the finale)" {set_flag chose_tide_route}
      > "Give it to Vesh and the Gutter Crew (they ride with you in the finale)" {set_flag chose_gutter_route}
  chose_t: Doc Ilsa: The Tide Crew it is. Talk to Doc Ilsa at Ilsa's Clinic once more when you are ready. Brakka will be loud about it.
  chose_g: Doc Ilsa: The Gutter Crew it is. Talk to Doc Ilsa at Ilsa's Clinic once more when you are ready. Vesh keeps promises.
  route_after: Doc Ilsa: The route is set. Go to the Security Station in Neon Mile, then drive to the Spire Gate. Then beat Calder and use the Med Valve. Stay safe.
  final_wait: Doc Ilsa: Drive to the Spire Gate in Neon Mile, then clear the Governor's Spire and beat Calder. Use the Med Valve at the Med Valve. Go, I'm counting on you.
  repeat: Doc Ilsa: Keep the Med Crates moving, courier. Every clinic is counting on you.
### Brakka (quest giver, Tide Crew boss, Tide Docks)
  entry [quest nells_way_out active] -> nell_active
  entry [quest catch_the_hauler done & quest nells_way_out inactive] -> nell_offer
  entry [quest pier_nine_pickup active] -> pier_active
  entry [quest borrowed_wheels done & quest pier_nine_pickup inactive] -> pier_offer
  entry [default] -> repeat
  pier_offer: Brakka: Reach the Pier Nine at the Tide Docks, kid! Grab the Med Crate and lose the patrols. You get Quiet Boots and Moss as a rider. Ha!
  pier_active: Brakka: Reach the Pier Nine at the Tide Docks. Pick up the Med Crate, then shake the patrols. Easy, kid!
  nell_offer: Brakka: Talk to Brakka at the Tide Crew Hangout. That is me, kid! I will send you to Neon Mile to save a clerk named Nell.
  nell_active: Brakka: Reach the Glass Plaza in Neon Mile. Nell waits there. Bring her out alive, kid!
  repeat: Brakka: The Tide Crew has your back, kid. Come by any time, ha!
### Moss (companion, Tide Crew runner, Tide Docks)
  entry [quest catch_the_hauler done] -> after
  entry [default] -> first
  first: Moss: Head on to Neon Mile next, boss! Ride the Tide Docks road to get there. Can I come? I can ride fast!
  first2: Moss: Brakka says Tide riders are real heroes. I want to prove it. Where do we go first?
  after: Moss: Neon Mile is behind us, boss. Follow Doc Ilsa and Brakka for your next step. I am right beside you!
### Vesh (quest giver, Gutter Crew leader, Rust Yards)
  entry [quest a3_yard_courier active] -> yard_active
  entry [quest the_coolant_key active] -> key_active
  entry [quest masts_down done & quest the_coolant_key inactive] -> key_offer
  entry [quest masts_down active] -> masts_active
  entry [quest masts_down inactive] -> first
  entry [default] -> repeat
  first: Vesh: First, defeat 2 Spire Marksmen in the Rust Yards, Vale. Then destroy the 3 Relay Masts. You will have the Gutter Crew's trust.
  masts_active: Vesh: Defeat 2 Spire Marksmen first. Watch for the red laser, then step aside before the shot.
  key_offer: Vesh: Reach the Coolant Pump in the Rust Yards, Vale. The Spire Keycard is there.
  key_active: Vesh: Reach the Coolant Pump in the Rust Yards. The Spire Keycard waits there.
  yard_active: Vesh: Press on, Vale. Finish the Yard Courier jobs for credits.
  repeat: Vesh: The Yards are ours again, Vale. Press on. Yard Courier jobs pay credits if you want them.
### Pim (shopkeeper, Lantern Ring) sells: Patch Kit 20, Static Grenade 150, Comet Bike 400, Shield Vest 60, Static Grenades 20, Padded Rain Vest 150
  entry [quest a_roof_in_the_rain active] -> roof_active
  entry [quest pier_nine_pickup done & quest a_roof_in_the_rain inactive] -> roof_offer
  entry [default] -> shop
  roof_offer: Pim: Buy the Drip Loft in Lantern Ring, champ. It is your new safehouse and heals you. Also see my shop for gear!
  roof_active: Pim: Buy the Drip Loft in Lantern Ring, champ. It is your safehouse. Save up credits.
  shop: Pim: Patch Kit heals you fast. Static Grenade and Static Grenades stun crowds. Comet Bike is quick. Shield Vest and Padded Rain Vest soak hits.
### Governor Calder (rival, Governor's Spire)
  entry [flag calder_met is] -> repeat
  entry [default] -> first
  first: Governor Calder: The Governor Calder waits here at Governor's Spire. Be ready. Dock Bruisers charge in straight lines, little courier; sidestep, then strike.
  repeat: Governor Calder: The Governor Calder waits here at Governor's Spire. Be ready. The market always wins, little courier.
### Roan (boss's lieutenant, security chief, Neon Mile)
  entry [quest nells_way_out done] -> after
  entry [default] -> first
  first: Roan: Head on to the Rust Yards next, if you can. Courier, the Mile is mine. Governor Calder wants you caught.
  first2: Roan: Do not run. My patrols see everything on the Mile.
  after: Roan: The Rust Yards gate is open now, thanks to you. Courier, I will follow you there.
### Nell (whistleblower, can be lost or saved, Neon Mile)
  entry [quest nells_way_out done] -> after
  entry [default] -> first
  first: Nell: Head on to the Rust Yards next, courier. I am Nell. I worked for Calder and know Doc Ilsa.
  first2: Nell: I need to get out of Neon Mile alive with the Spire's price records. Please keep Roan away from me.
  after: Nell: The Rust Yards are open to you now. Vesh can use what I know about the Spire. Stay safe, courier.
### Tock (informant, Neon Mile)
  entry [quest word_from_the_tower done] -> done
  entry [quest word_from_the_tower active] -> stash
  entry [default] -> first
  first: Tock: Drive to the Signal Tower in Neon Mile. Do it and I pay you in news and credits, sweet wheels. For a price, I know everything.
  first2: Tock: Be careful. Roan buys my gossip too. A little sly, I know.
  stash: Tock: Find a hidden stash in a building or on a roof. Climb up and look around, sweet wheels. Secrets hide high.
  done: Tock: You found the stash. Good eyes, sweet wheels. More news is always for a price.

## Items
- Credits (currency): Buys bikes, grenades, repairs and the Drip Loft. Earn more by finishing jobs.
- Med Crate (quest): Medicine to deliver to Doc Ilsa at Ilsa's Clinic. Carrying one raises your wanted level.
- Dart Pistol (weapon): Fires darts at range. Doc Ilsa gives it to you after your first story mission.
- Quiet Boots (ability): Lets you sneak past enemies. A gift from the Tide Crew at Pier Nine.
- Spire Keycard (key): Opens the door to the Governor's Spire in Neon Mile. Find it at the Coolant Pump.
- Patch Kit (consumable): Restores your health right away. Buy more at Pim's Garage.
- Rain Charms (collectible): Hidden set of 8 charms. Find all 8 and Pim pays for the full set.
- Static Grenade (weapon): Thrown bomb that stuns enemies in a small area. Bought at Pim's Garage.
- Comet Bike (vehicle): A fast hover-bike sold at Pim's Garage. Ride it to reach far districts quickly.
- Shield Vest (armor): Armour that soaks hits. Buy it at Pim's Garage.
- Dart Pack (ammo): Refills your Dart Pistol. Buy it at Pim's Garage.
- Torn Price Note (note): A note with Governor Calder's prices. Keep it as proof for Nell.
- Static Grenades (ammo): Refills your Static Grenades. Buy them at Pim's Garage.
- Padded Rain Vest (armor): Armour that soaks some hits. Buy it at Pim's Garage.
- Torn Clinic Memo (note): Doc Ilsa: the Med Valve is inside the Governor's Spire. Calder keeps the only Spire Keycard.
- Crumpled Price List (note): Nell copied the Spire's price records. Calder plans to sell medicine back at triple price.
- Gutter Crew Scrap (note): Vesh wrote: the Relay Masts in Rust Yards feed Roan's patrol scanners. Break them and the patrols go blind.
- Rain Charm (collectible): One of the 8 Rain Charms. Pim wants the full set for her garage wall.

## Upgrades
- Tough Jacket: Gain more max health.
- Padded Plates: Take less damage from hits.

## Bosses
* Governor Calder, Keeper of the Spire
    intro: Courier, you stop here. Dodge my shots and the Med Valve stays mine.
    phase 1 (aimed_burst, summon, sweep_melee): My shots fly where you stand. Keep moving sideways to dodge them!
    phase 2 (fan, dash_combo, shield_phase): My shield is up. Beat my guards to break it, then strike!
    phase 3 (laser_sweep, aimed_burst, enrage): My beam sweeps the room. Run the other way and jump the gap!
    defeat: My suit is down. The Med Valve is open to you. Switch it on and the medicine flows.

## Toasts, banners and hints from rules and quests
- [rule item_collected med_crate] toast: Spire Security is after your Med Crate. Lose them, then deliver.
- [rule boss_phase governor_calder] banner: Calder raises his shield. Hit the guards and flank him.
- [rule boss_phase governor_calder] banner: Calder is enraged. Dodge the laser and keep moving.
- [borrowed_wheels rewards] call: Good ride. Brakka at Tide Docks has medicine waiting at Pier Nine.
- [pier_nine_pickup rewards] call: Nice run. Come see me at Pim's Garage about a safehouse.
- [a_roof_in_the_rain rewards] call: Calder is angry. Come to the Signal Tower in Neon Mile for news.
- [word_from_the_tower rewards] call: Good work. The hauler holds my medicine. Come to the clinic and we'll plan the catch.
- [catch_the_hauler rewards] call: Heard you wrecked a hauler. Nice. Come to the Tide Crew Hangout, I have boots for you.
- [nells_way_out rewards] call: Nell is safe, so the Rust Yards are open. Come to the Gutter Crew Camp.
- [masts_down rewards] call: The masts are down and the Spire is blind. Come back to me at the camp.
- [the_coolant_key rewards] call: You got the Keycard? Come to my clinic. We must pick who runs the route.
- [two_crews_one_route rewards] call: Roan's Interceptor now guards my gate, Miss Vale. Do try to be sensible.
- [spire_gate_run stage 4] win: You defeated Governor Calder and switched on the Med Valve. Medicine flows again to every clinic on the ring.
- [spire_gate_run rewards] call: The medicine is flowing. Thank you, Juno.

## Endings
Win: You defeated Governor Calder and switched on the Med Valve. Medicine flows again to every clinic on the ring.
Lose: Governor Calder's shield and burst fire beat you. Hit him from behind when his shield is down, and dodge his aimed burst.

## What the comprehension tester saw
Title screen: "Rain Courier" - Ride hover-bikes across a neon ring station, deliver medicine and break into the Governor's Spire.

Goal shown on the title screen: Defeat Governor Calder at the Governor's Spire, then work with Doc Ilsa to switch on the Med Valve.

Opening lines:
- The company has cut off the medicine. Deliver it to the clinics and beat Governor Calder at the top of the Governor's Spire.
- Start in Lantern Ring. Talk to Doc Ilsa at Ilsa's Clinic. She has your first job.
- Without medicine, the clinics close one by one.

Quest log: (empty)

Map: a mission marker labelled "Doc Ilsa: Borrowed Wheels".

Your first conversation (with Doc Ilsa):
Doc Ilsa: First, steal the Comet, the hover-bike, and drive it to Ilsa's Clinic in Lantern Ring. Then I give you a Dart Pistol. The clinics are empty, courier.

```

