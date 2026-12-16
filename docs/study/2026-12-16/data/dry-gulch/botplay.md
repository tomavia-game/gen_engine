# Bot play: Dust and Iron

open world (city). Game rm3y3y9rpufpfi6p, job cfevradhvvsdzv5c, play-page seed 135083790, balance {"cornelius_vane.hp":0.51,"cornelius_vane.damage":0.25}. Story missions chained in story order, then side missions and activities from their starts. Wall cap 180s per mission.

Plan: a winning path exists (paced search), 20 steps; missions on the plan: borrowed_horse, stagecoach_road_job, powder_for_pike, the_couriers_trail, a_roof_of_your_own, witness_ride, who_holds_the_ledger, wagon_fire, get_sam_out, showdown_at_the_high_span.

**Headline:** story 10/10 missions passed; the chain first broke at showdown_at_the_high_span (softlock); side 3/3 passed. Deaths: 1. Traffic: 87% of 1786 driven-car samples moving.

## Missions

`from`: chain = continued from the mission before; plan = the solver's planned start beside the giver; derived = a side mission started from the first story start that holds what it requires. Stages seen: the stages the bot saw active; a stage missing from a passed mission passed the tick it began (its objective already held).

| mission | kind | from | outcome | sim time / cap | cpu ms | retries | deaths | drove s | stages seen | stuck / note |
|---|---|---|---|---|---|---|---|---|---|---|
| borrowed_horse | story | plan | done | 17.9s / 390s | 716 | 0 | 0 | 3.2 | 1,2,3 of 3 |  |
| stagecoach_road_job | story | chain | done | 97.5s / 390s | 2287 | 0 | 0 | 22 | 1,2,3,4,5 of 5 |  |
| powder_for_pike | story | chain | done | 28s / 300s | 644 | 0 | 0 | 18.5 | 1,2 of 2 |  |
| the_couriers_trail | story | chain | done | 130s / 300s | 3885 | 0 | 0 | 48.5 | 1,2,3,4 of 4 |  |
| a_roof_of_your_own | story | chain | done | 47.4s / 390s | 1021 | 0 | 0 | 0.5 | 1,2,3 of 3 |  |
| witness_ride | story | chain | done | 41.6s / 300s | 1048 | 0 | 0 | 6.2 | 1,2,3,4 of 4 |  |
| who_holds_the_ledger | story | chain | done | 34.2s / 300s | 628 | 0 | 0 | 3.5 | 1,2,3,4 of 4 |  |
| wagon_fire | story | chain | done | 118.7s / 390s | 2141 | 0 | 0 | 0 | 1,2,3 of 3 |  |
| get_sam_out | story | chain | done | 132.8s / 300s | 3818 | 0 | 1 | 60.5 | 1,2,3,4 of 4 |  |
| showdown_at_the_high_span | finale | chain | softlock | 133.7s / 420s | 1925 | 0 | 0 | 0.5 | 1,2 of 4 | showdown_at_the_high_span stage 2 (Clear the Iron Guards on the Trestle Bridge): Defeat every enemy on the Trestle Bridge.: no progress for 60s; last route problem: guide: Defeat every enemy on the T… |
| showdown_at_the_high_span (replay) | finale | plan | done | 189.6s / 420s | 5404 | 0 | 0 | 0 | 1,2,3,4 of 4 |  |
| a1_horseshoe_dash | activity | derived | done | 55s / 240s | 1577 | 0 | 0 | 25 | 1 of 1 |  |
| a2_rattler_bounty | activity | derived | done | 49.4s / 240s | 908 | 0 | 0 | 32 | 1,2 of 2 |  |
| a3_tin_star_hunt | side | derived | done | 51.5s / 300s | 809 | 0 | 0 | 0 | 1,2 of 2 |  |

## Escape probes

| stars | outrun only | outcome | seconds | stuck |
|---|---|---|---|---|
| 3 | false | done | 38 |  |
| 5 | false | done | 90.1 |  |

## Each mission

### Borrowed Horse (borrowed_horse, story): done

| stage | began at s | instruction | retries |
|---|---|---|---|
| 1/3 | 0.1 | Steal the Ranch Horse at the Old Stable in Dry Gulch. Leave Rosa's Saloon. | 0 |
| 2/3 | 7.3 | Lose Sheriff's Posse: get out of sight and leave the search circle. | 0 |
| 3/3 | 17.3 | Talk to Rosa Quill in Rosa's Saloon in Dry Gulch. | 0 |

States: states/borrowed_horse.json, states/borrowed_horse-1.json, states/borrowed_horse-2.json, states/borrowed_horse-3.json

### Stagecoach Road Job (stagecoach_road_job, story): done

| stage | began at s | instruction | retries |
|---|---|---|---|
| 1/5 | 0.1 | Reach Stagecoach Road in the Mesa Ranches. Leave Rosa's Saloon. | 0 |
| 2/5 | 30.8 | Defeat 3 Bandit Gunners in the Mesa Ranches (0 of 3). | 0 |
| 3/5 | 38 | Pick up the Strongbox in the Mesa Ranches. | 0 |
| 4/5 | 43.5 | Lose Sheriff's Posse: get out of sight and leave the search circle. | 0 |
| 5/5 | 86.9 | Bring the Strongbox to Rosa Quill in Rosa's Saloon in Dry Gulch. Go back outside. | 0 |

States: states/stagecoach_road_job.json, states/stagecoach_road_job-1.json, states/stagecoach_road_job-2.json, states/stagecoach_road_job-3.json, states/stagecoach_road_job-4.json, states/stagecoach_road_job-5.json

### Powder for Pike (powder_for_pike, story): done

| stage | began at s | instruction | retries |
|---|---|---|---|
| 1/2 | 6.5 | Ride to Horseshoe Corral in the Mesa Ranches. Get on a mount first. Leave Pike's Gunsmith. | 0 |
| 2/2 | 26.7 | Talk to Lu Fenn at Horseshoe Corral in the Mesa Ranches. | 0 |

States: states/powder_for_pike.json, states/powder_for_pike-1.json, states/powder_for_pike-2.json

### The Courier's Trail (the_couriers_trail, story): done

| stage | began at s | instruction | retries |
|---|---|---|---|
| 1/4 | 11 | Talk to Jody Reed at Windmill Lookout in the Mesa Ranches. | 0 |
| 2/4 | 11.4 | Reach Rattler Camp in the Red Canyons. | 0 |
| 3/4 | 52.6 | Defeat 3 Rattler Bandits in the Mesa Ranches (0 of 3). | 0 |
| 4/4 | 127.9 | Pick up the Rail Ledger in the Red Canyons. | 0 |

States: states/the_couriers_trail.json, states/the_couriers_trail-1.json, states/the_couriers_trail-2.json, states/the_couriers_trail-3.json, states/the_couriers_trail-4.json

### A Roof of Your Own (a_roof_of_your_own, story): done

| stage | began at s | instruction | retries |
|---|---|---|---|
| 1/3 | 41.4 | Buy Old Stable in Dry Gulch for 400 silver dollars. Leave Rosa's Saloon. | 0 |
| 2/3 | 45.8 | Ride to the Old Stable in Dry Gulch. Get on a mount first. | 0 |
| 3/3 | 47.4 | Lose Sheriff's Posse: get out of sight and leave the search circle. | 0 |

States: states/a_roof_of_your_own.json, states/a_roof_of_your_own-1.json, states/a_roof_of_your_own-2.json, states/a_roof_of_your_own-3.json

### Witness Ride (witness_ride, story): done

| stage | began at s | instruction | retries |
|---|---|---|---|
| 1/4 | 4.9 | Talk to Mabel Hatch at Mabel's Depot in the Railhead Yards. Leave Rosa's Saloon. | 0 |
| 2/4 | 20.6 | Take Mabel Hatch to Echo Pass in the Red Canyons. | 0 |
| 3/4 | 35.2 | Defeat 3 Rattler Bandits in the Red Canyons (0 of 3). | 0 |
| 4/4 | 40.5 | Talk to Mabel Hatch at Echo Pass in the Red Canyons. | 0 |

States: states/witness_ride.json, states/witness_ride-1.json, states/witness_ride-2.json, states/witness_ride-3.json, states/witness_ride-4.json

### Who Holds the Ledger (who_holds_the_ledger, story): done

| stage | began at s | instruction | retries |
|---|---|---|---|
| 1/4 | 19.5 | Ride to Rosa's Saloon in Dry Gulch. Get on a mount first. | 0 |
| 2/4 | 27.5 | Talk to Sheriff Amos Brand in Dry Gulch. | 0 |
| 3/4 | 30.6 | Talk to Sheriff Amos Brand in Dry Gulch. | 0 |
| 4/4 | 31 | Talk to Rosa Quill in Rosa's Saloon in Dry Gulch. | 0 |

States: states/who_holds_the_ledger.json, states/who_holds_the_ledger-1.json, states/who_holds_the_ledger-2.json, states/who_holds_the_ledger-3.json, states/who_holds_the_ledger-4.json

### Wagon Fire (wagon_fire, story): done

| stage | began at s | instruction | retries |
|---|---|---|---|
| 1/3 | 17.1 | Wreck 3 Supply Wagons at Rail Parcel Run in the Railhead Yards (0 of 3). | 0 |
| 2/3 | 57.7 | Lose Sheriff's Posse: get out of sight and leave the search circle. | 0 |
| 3/3 | 105.7 | Reach Mabel's Depot in the Railhead Yards. Go back outside. | 0 |

States: states/wagon_fire.json, states/wagon_fire-1.json, states/wagon_fire-2.json, states/wagon_fire-3.json

### Get Sam Out (get_sam_out, story): done

| stage | began at s | instruction | retries |
|---|---|---|---|
| 1/4 | 0.3 | Catch up with Hank Moss before you lose them. | 0 |
| 2/4 | 7.5 | Defeat 3 Iron Guards in the Railhead Yards (0 of 3). | 0 |
| 3/4 | 76.5 | Talk to Sam Tully at the Old Stable in Dry Gulch. | 0 |
| 4/4 | 116.4 | Take Sam Tully to Mabel's Depot in the Railhead Yards. | 0 |

Deaths:

| t | where | nearest threat when last hurt | doing | death text |
|---|---|---|---|---|
| 0:45 | dry_gulch (open at 161.4,38.4) | enemy:iron_guard | get_sam_out stage 2: Defeat 3 Iron Guards in Dry Gulch (1 of 3). | An Iron Guard knocked you down in Dry Gulch. Keep out of its reach and strike between its attacks. Fight one enemy at a… |

States: states/get_sam_out.json, states/get_sam_out-1.json, states/get_sam_out-2.json, states/get_sam_out-3.json, states/get_sam_out-4.json

### Showdown at the High Span (showdown_at_the_high_span, finale): softlock

| stage | began at s | instruction | retries |
|---|---|---|---|
| 1/4 | 16.7 | Reach the Trestle Bridge. Leave Rosa's Saloon. | 0 |
| 2/4 | 34.3 | Defeat every enemy on the Trestle Bridge (7 left). | 0 |

**softlock** at trestle_bridge (trestle_bridge at 63.3,33.8) while "showdown_at_the_high_span stage 2 (Clear the Iron Guards on the Trestle Bridge): Defeat every enemy on the Trestle Bridge.": no progress for 60s; last route problem: guide: Defeat every enemy on the Trestle Bridge (1 left).: no headway for 20s at 46.3,34.5

Last decision-log lines:

```
[648.0s open] goal go: guide: Talk to Rosa Quill in Rosa's Saloon in Dry Gulch.
[648.0s open] mission get_sam_out passed: Mission passed. You earned 500 Silver Dollars.
[648.4s open] vehicle ranch_horse exit
[663.8s int_rosas_saloon] area open -> int_rosas_saloon
[664.0s int_rosas_saloon] goal talk: guide: Talk to Rosa Quill in Rosa's Saloon in Dry Gulch.
[664.7s int_rosas_saloon] mission showdown_at_the_high_span offered: Reach the Trestle Bridge. Leave Rosa's Saloon.
[664.7s int_rosas_saloon] offer showdown_at_the_high_span: accept
[664.7s int_rosas_saloon] quest showdown_at_the_high_span started: Reach the Trestle Bridge. Leave Rosa's Saloon.
[664.7s int_rosas_saloon] mission showdown_at_the_high_span started: Reach the Trestle Bridge. Leave Rosa's Saloon.
[664.7s int_rosas_saloon] shopping: thunder_rifle_item, dart_ammo, dart_ammo, dart_ammo, dart_ammo, dart_ammo, dart_ammo, canteen, canteen
[664.7s int_rosas_saloon] goal talk: buy thunder_rifle_item, dart_ammo, dart_ammo, dart_ammo, dart_ammo, dart_ammo, dart_ammo, canteen, canteen before the fight
[665.8s open] area int_rosas_saloon -> open
[670.4s int_pikes_gunsmith] area open -> int_pikes_gunsmith
[671.1s int_pikes_gunsmith] buy thunder_rifle_item for 150
[671.2s int_pikes_gunsmith] buy dart_ammo for 20
[671.2s int_pikes_gunsmith] buy dart_ammo for 20
[671.2s int_pikes_gunsmith] buy dart_ammo for 20
[671.2s int_pikes_gunsmith] buy dart_ammo for 20
[671.2s int_pikes_gunsmith] buy dart_ammo for 20
[671.3s int_pikes_gunsmith] buy dart_ammo for 20
[671.3s int_pikes_gunsmith] buy canteen for 20
[671.3s int_pikes_gunsmith] buy canteen for 20
[671.3s int_pikes_gunsmith] goal go: guide: Reach the Trestle Bridge. Leave Pike's Gunsmith.
[671.3s int_pikes_gunsmith] select weapon thunder_rifle
[672.3s open] area int_pikes_gunsmith -> open
[672.5s open] goal go: guide: Reach the Trestle Bridge. Its entrance is in Dry Gulch.
[682.3s trestle_bridge] area open -> trestle_bridge
[682.3s trestle_bridge] quest showdown_at_the_high_span advanced: Defeat every enemy on the Trestle Bridge (7 left).
[682.5s trestle_bridge] goal hunt: guide: Defeat every enemy on the Trestle Bridge (7 left).
[689.7s trestle_bridge] wanted 0 -> 1
[694.7s trestle_bridge] goal hunt: guide: Defeat every enemy on the Trestle Bridge (5 left).
[700.1s trestle_bridge] goal hunt: guide: Defeat every enemy on the Trestle Bridge (3 left).
[701.3s trestle_bridge] wanted 1 -> 0
[710.6s trestle_bridge] wanted 0 -> 1
[715.9s trestle_bridge] wanted 1 -> 2
[721.6s trestle_bridge] wanted 2 -> 0
[725.2s trestle_bridge] no headway on hunt guide: Defeat every enemy on the Trestle Bridge (1 left).; trying another way
[740.7s trestle_bridge] goal hold: Defeat every enemy on the Trestle Bridge.
```

States: states/showdown_at_the_high_span.json, states/showdown_at_the_high_span-1.json, states/showdown_at_the_high_span-2.json

### Showdown at the High Span (showdown_at_the_high_span, finale, replayed from the plan): done

| stage | began at s | instruction | retries |
|---|---|---|---|
| 1/4 | 0.1 | Reach the Trestle Bridge. Leave Rosa's Saloon. | 0 |
| 2/4 | 18 | Defeat every enemy on the Trestle Bridge (7 left). | 0 |
| 3/4 | 57.5 | Reach the High Span in the northeast of the Trestle Bridge. | 0 |
| 4/4 | 62.9 | Defeat Cornelius Vane on the Trestle Bridge. | 0 |

States: states/showdown_at_the_high_span~plan.json, states/showdown_at_the_high_span-1~plan.json, states/showdown_at_the_high_span-2~plan.json, states/showdown_at_the_high_span-3.json, states/showdown_at_the_high_span-4.json

### Horseshoe Dash (a1_horseshoe_dash, activity): done

| stage | began at s | instruction | retries |
|---|---|---|---|
| 1/1 | 0.1 | Race to checkpoint 1 of 5. | 0 |

States: states/a1_horseshoe_dash.json, states/a1_horseshoe_dash-1.json

### Rattler Bounty (a2_rattler_bounty, activity): done

| stage | began at s | instruction | retries |
|---|---|---|---|
| 1/2 | 0 | Defeat 4 Rattler Bandits in the Railhead Yards (0 of 4). | 0 |
| 2/2 | 12.3 | Reach Bone Arch in the Red Canyons. | 0 |

States: states/a2_rattler_bounty.json, states/a2_rattler_bounty-1.json, states/a2_rattler_bounty-2.json

### Tin Star Hunt (a3_tin_star_hunt, side): done

| stage | began at s | instruction | retries |
|---|---|---|---|
| 1/2 | 0 | Pick up the Tin Star Badges in the Mesa Ranches. | 0 |
| 2/2 | 10.6 | Collect 6 Tin Star Badgess (1 of 6). 1 is in the Mesa Ranches. | 0 |

States: states/a3_tin_star_hunt.json, states/a3_tin_star_hunt-1.json, states/a3_tin_star_hunt-2.json

## Loading a state in the real player

See the header of scripts/study/botplay.ts. In short, on the game's play page:

```
const p = document.querySelector('[data-gen-player]').__genPlayer;
const st = /* states/<file>.json */;
p.sim.load(st.sim);
p.loaded();
```

