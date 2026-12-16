# Bot play: Rain Ring Courier

open world (city). Game py2vam2ki6zbnduu, job 75irdbqzi99xqna6, play-page seed 1542599689, balance {}. Story missions chained in story order, then side missions and activities from their starts. Wall cap 180s per mission.

Plan: a winning path exists (paced search), 22 steps; missions on the plan: first_run, hauler_at_pier_nine, lights_on, garden_shadows, data_car_chase, junos_old_badge, witness_run, valve_locks, pick_your_crew, lockdown_run.

**Headline:** story 10/10 missions passed, the whole chain in one go; side 2/3 passed. Deaths: 1. Traffic: 74% of 2435 driven-car samples moving.

## Missions

`from`: chain = continued from the mission before; plan = the solver's planned start beside the giver; derived = a side mission started from the first story start that holds what it requires. Stages seen: the stages the bot saw active; a stage missing from a passed mission passed the tick it began (its objective already held).

| mission | kind | from | outcome | sim time / cap | cpu ms | retries | deaths | drove s | stages seen | stuck / note |
|---|---|---|---|---|---|---|---|---|---|---|
| first_run | story | plan | done | 36.9s / 300s | 1799 | 0 | 0 | 4.9 | 1,2,3,4 of 4 |  |
| hauler_at_pier_nine | story | chain | done | 145.3s / 300s | 4736 | 0 | 0 | 37.8 | 1,2,3,4 of 4 |  |
| lights_on | story | chain | done | 15.2s / 300s | 468 | 0 | 0 | 0.8 | 1,2,3,4 of 4 |  |
| garden_shadows | story | chain | done | 77.4s / 300s | 2512 | 0 | 0 | 0 | 1,2,3 of 3 |  |
| data_car_chase | story | chain | done | 83.8s / 300s | 2442 | 1 | 0 | 20.9 | 1,2,3,4 of 4 |  |
| junos_old_badge | story | chain | done | 44.7s / 300s | 922 | 0 | 0 | 0.6 | 1,2 of 2 |  |
| witness_run | story | chain | done | 52.7s / 300s | 2593 | 0 | 0 | 17.3 | 1,2,3,4 of 4 |  |
| valve_locks | story | chain | done | 115.8s / 300s | 4753 | 0 | 1 | 39.5 | 1,2,3,4 of 4 |  |
| pick_your_crew | story | chain | done | 39.6s / 300s | 1264 | 0 | 0 | 0 | 1,2,3 of 3 |  |
| lockdown_run | finale | chain | done | 115.6s / 420s | 6069 | 0 | 0 | 17.8 | 1,2,3,4 of 4 |  |
| a1_kettle_sprint | activity | derived | done | 13.2s / 240s | 1081 | 0 | 0 | 12.1 | 1 of 1 |  |
| a2_koi_charm_hunt | activity | derived | done | 39.8s / 240s | 1387 | 0 | 0 | 0 | 1,2 of 2 |  |
| a3_parcel_run | activity | derived | timeout | 240s / 240s | 2199 | 0 | 0 | 0 | none of 2 | a3_parcel_run (Parcel Run): take the mission: take Parcel Run from dex: time cap of 240s reached |

## Escape probes

| stars | outrun only | outcome | seconds | stuck |
|---|---|---|---|---|
| 3 | false | done | 38 |  |

## Each mission

### First Run (first_run, story): done

| stage | began at s | instruction | retries |
|---|---|---|---|
| 1/4 | 0.1 | Steal the Rain Skimmer at Nix's Loft in Lantern Row. Leave Night Clinic. | 0 |
| 2/4 | 11.8 | Pick up the Med Case in Lantern Row. | 0 |
| 3/4 | 12.7 | Lose the Ring Security: get out of sight and leave the search circle. | 0 |
| 4/4 | 33.4 | Bring the Med Case to Doc Juno in Night Clinic in Lantern Row. Leave Dex's Armory. | 0 |

States: states/first_run.json, states/first_run-1.json, states/first_run-2.json, states/first_run-3.json, states/first_run-4.json

### Hauler at Pier Nine (hauler_at_pier_nine, story): done

| stage | began at s | instruction | retries |
|---|---|---|---|
| 1/4 | 20 | Defeat 3 Dock Brawlers at the Kettle Docks (0 of 3). Leave the Rust Crew Hangar. | 0 |
| 2/4 | 43.4 | Steal the Cargo Hauler at Pier Nine at the Kettle Docks. | 0 |
| 3/4 | 63.9 | Lose the Ring Security: get out of sight and leave the search circle. | 0 |
| 4/4 | 127.7 | Drive to Night Clinic in Lantern Row. Get in a heavy first. Leave the Rust Crew Hangar. | 0 |

States: states/hauler_at_pier_nine.json, states/hauler_at_pier_nine-1.json, states/hauler_at_pier_nine-2.json, states/hauler_at_pier_nine-3.json, states/hauler_at_pier_nine-4.json

### Bring 3 Med Cases to Doc Juno (lights_on, story): done

| stage | began at s | instruction | retries |
|---|---|---|---|
| 1/4 | 5.1 | Talk to Tally in Night Clinic in Lantern Row. | 0 |
| 2/4 | 5.3 | Collect 3 Med Cases (0 of 3). Go to Night Clinic for the Med Case. Leave Night Clinic. | 0 |
| 3/4 | 7 | Bring 3 Med Cases to Doc Juno in Night Clinic in Lantern Row (0 of 3). | 0 |
| 4/4 | 8 | Reach Nix's Loft in Lantern Row. Leave Night Clinic. | 0 |

States: states/lights_on.json, states/lights_on-1.json, states/lights_on-2.json, states/lights_on-3.json, states/lights_on-4.json

### Garden Shadows (garden_shadows, story): done

| stage | began at s | instruction | retries |
|---|---|---|---|
| 1/3 | 12.3 | Follow Wick to the Rain Garden Tower in the Hush Gardens without being seen. Leave the Tide Crew Den. | 0 |
| 2/3 | 71.3 | Defeat 3 Sec Gunners in the Hush Gardens (0 of 3). | 0 |
| 3/3 | 74.5 | Talk to Sela Marr in the Tide Crew Den in the Hush Gardens. | 0 |

States: states/garden_shadows.json, states/garden_shadows-1.json, states/garden_shadows-2.json, states/garden_shadows-3.json

### Data Car Chase (data_car_chase, story): done

| stage | began at s | instruction | retries |
|---|---|---|---|
| 1/4 | 0.1 | Reach Skybridge Plaza in the Glass Mile. Leave the Tide Crew Den. | 0 |
| 2/4 | 28.5 | Wreck the Patrol Cruiser before it reaches the Security Station in the Glass Mile. | 1 |
| 3/4 | 44.2 | Lose the Ring Security: get out of sight and leave the search circle. | 0 |
| 4/4 | 67.4 | Talk to Doc Juno in Night Clinic in Lantern Row. Go back outside. | 0 |

States: states/data_car_chase.json, states/data_car_chase-1.json, states/data_car_chase-2.json, states/data_car_chase-3.json, states/data_car_chase-4.json

### Juno's Old Badge (junos_old_badge, story): done

| stage | began at s | instruction | retries |
|---|---|---|---|
| 1/2 | 0.1 | Talk to Wick at Skybridge Plaza in the Glass Mile. Leave Night Clinic. | 0 |
| 2/2 | 18.6 | Reach the Tide Crew Den in the Hush Gardens. | 0 |

States: states/junos_old_badge.json, states/junos_old_badge-1.json, states/junos_old_badge-2.json

### Witness Run (witness_run, story): done

| stage | began at s | instruction | retries |
|---|---|---|---|
| 1/4 | 25.8 | Talk to Pell at Skybridge Plaza in the Glass Mile. | 0 |
| 2/4 | 25.9 | Defeat 3 Riot Wardens in the Glass Mile (0 of 3). | 0 |
| 3/4 | 33.8 | Take Pell to the Tide Crew Den in the Hush Gardens. | 0 |
| 4/4 | 51.5 | Talk to Pell at Skybridge Plaza in the Glass Mile. | 0 |

States: states/witness_run.json, states/witness_run-1.json, states/witness_run-2.json, states/witness_run-3.json, states/witness_run-4.json

### Break the Valve Locks (valve_locks, story): done

| stage | began at s | instruction | retries |
|---|---|---|---|
| 1/4 | 15.2 | Reach Valve Lock Row in the Coil Yards. Leave the Rust Crew Hangar. | 0 |
| 2/4 | 60.6 | Smash 4 Valve Locks at Valve Lock Row in the Coil Yards (0 of 4). | 0 |
| 3/4 | 74 | Lose the Ring Security: get out of sight and leave the search circle. | 0 |
| 4/4 | 82.4 | Pick up the Spire Keycard in the Coil Yards. | 0 |

Deaths:

| t | where | nearest threat when last hurt | doing | death text |
|---|---|---|---|---|
| 1:22 | coil_yards (open at 26.3,206.7) | projectile:tower_marksman (tower_marksman) | valve_locks stage 3: Lose the Ring Security: get out of sight and leave the search circle. | A Tower Marksman shot you down in the Coil Yards. Watch for its aim line, step aside before it fires, then close in and… |

States: states/valve_locks.json, states/valve_locks-1.json, states/valve_locks-2.json, states/valve_locks-3.json, states/valve_locks-4.json

### Pick Your Crew (pick_your_crew, story): done

| stage | began at s | instruction | retries |
|---|---|---|---|
| 1/3 | 36.4 | Talk to Doc Juno in Night Clinic in Lantern Row. | 0 |
| 2/3 | 36.4 | Talk to Doc Juno in Night Clinic in Lantern Row. | 0 |
| 3/3 | 36.8 | Reach Dex's Armory in Lantern Row. Leave Night Clinic. | 0 |

States: states/pick_your_crew.json, states/pick_your_crew-1.json, states/pick_your_crew-2.json, states/pick_your_crew-3.json

### Lockdown Run (lockdown_run, finale): done

| stage | began at s | instruction | retries |
|---|---|---|---|
| 1/4 | 2.3 | Drive to the Spire Gate in the Glass Mile. Get in a vehicle first. Leave Night Clinic. | 0 |
| 2/4 | 29.6 | Reach the Spire Lobby in the south of the Governor's Spire. Its entrance is in the Glass Mile. | 0 |
| 3/4 | 33.8 | Defeat Warden Kessler at the Governor's Spire. | 0 |
| 4/4 | 106.6 | Use the Medicine Switch at the Governor's Spire. | 0 |

States: states/lockdown_run.json, states/lockdown_run-1.json, states/lockdown_run-2.json, states/lockdown_run-3.json

### Kettle Sprint (a1_kettle_sprint, activity): done

| stage | began at s | instruction | retries |
|---|---|---|---|
| 1/1 | 0 | Race to checkpoint 1 of 6. | 0 |

States: states/a1_kettle_sprint.json, states/a1_kettle_sprint-1.json

### Koi Charm Hunt (a2_koi_charm_hunt, activity): done

| stage | began at s | instruction | retries |
|---|---|---|---|
| 1/2 | 0.1 | Search the hidden stash in Lantern Row (0 of 3). Leave Dex's Armory. | 0 |
| 2/2 | 23.7 | Talk to Dex in Dex's Armory in Lantern Row. Go back outside. | 0 |

States: states/a2_koi_charm_hunt.json, states/a2_koi_charm_hunt-1.json, states/a2_koi_charm_hunt-2.json

### Parcel Run (a3_parcel_run, activity): timeout

No stage began (the mission was never taken).

**timeout** at lantern_row (int_dexs_armory at 9.5,6.5) while "a3_parcel_run (Parcel Run): take the mission: take Parcel Run from dex": time cap of 240s reached

Last decision-log lines:

```
[231.7s int_dexs_armory] mission a2_koi_charm_hunt offered: Search the hidden stash in Lantern Row (0 of 3). Leave Dex's Armory.
[231.7s int_dexs_armory] offer a2_koi_charm_hunt: decline
[232.1s int_dexs_armory] mission a2_koi_charm_hunt offered: Search the hidden stash in Lantern Row (0 of 3). Leave Dex's Armory.
[232.1s int_dexs_armory] offer a2_koi_charm_hunt: decline
[232.5s int_dexs_armory] mission a2_koi_charm_hunt offered: Search the hidden stash in Lantern Row (0 of 3). Leave Dex's Armory.
[232.5s int_dexs_armory] offer a2_koi_charm_hunt: decline
[232.9s int_dexs_armory] mission a2_koi_charm_hunt offered: Search the hidden stash in Lantern Row (0 of 3). Leave Dex's Armory.
[232.9s int_dexs_armory] offer a2_koi_charm_hunt: decline
[233.4s int_dexs_armory] mission a2_koi_charm_hunt offered: Search the hidden stash in Lantern Row (0 of 3). Leave Dex's Armory.
[233.4s int_dexs_armory] offer a2_koi_charm_hunt: decline
[233.8s int_dexs_armory] mission a2_koi_charm_hunt offered: Search the hidden stash in Lantern Row (0 of 3). Leave Dex's Armory.
[233.8s int_dexs_armory] offer a2_koi_charm_hunt: decline
[234.2s int_dexs_armory] mission a2_koi_charm_hunt offered: Search the hidden stash in Lantern Row (0 of 3). Leave Dex's Armory.
[234.2s int_dexs_armory] offer a2_koi_charm_hunt: decline
[234.6s int_dexs_armory] mission a2_koi_charm_hunt offered: Search the hidden stash in Lantern Row (0 of 3). Leave Dex's Armory.
[234.6s int_dexs_armory] offer a2_koi_charm_hunt: decline
[235.0s int_dexs_armory] mission a2_koi_charm_hunt offered: Search the hidden stash in Lantern Row (0 of 3). Leave Dex's Armory.
[235.0s int_dexs_armory] offer a2_koi_charm_hunt: decline
[235.4s int_dexs_armory] mission a2_koi_charm_hunt offered: Search the hidden stash in Lantern Row (0 of 3). Leave Dex's Armory.
[235.4s int_dexs_armory] offer a2_koi_charm_hunt: decline
[235.9s int_dexs_armory] mission a2_koi_charm_hunt offered: Search the hidden stash in Lantern Row (0 of 3). Leave Dex's Armory.
[235.9s int_dexs_armory] offer a2_koi_charm_hunt: decline
[236.3s int_dexs_armory] mission a2_koi_charm_hunt offered: Search the hidden stash in Lantern Row (0 of 3). Leave Dex's Armory.
[236.3s int_dexs_armory] offer a2_koi_charm_hunt: decline
[236.7s int_dexs_armory] mission a2_koi_charm_hunt offered: Search the hidden stash in Lantern Row (0 of 3). Leave Dex's Armory.
[236.7s int_dexs_armory] offer a2_koi_charm_hunt: decline
[237.1s int_dexs_armory] mission a2_koi_charm_hunt offered: Search the hidden stash in Lantern Row (0 of 3). Leave Dex's Armory.
[237.1s int_dexs_armory] offer a2_koi_charm_hunt: decline
[237.5s int_dexs_armory] mission a2_koi_charm_hunt offered: Search the hidden stash in Lantern Row (0 of 3). Leave Dex's Armory.
[237.5s int_dexs_armory] offer a2_koi_charm_hunt: decline
[237.9s int_dexs_armory] mission a2_koi_charm_hunt offered: Search the hidden stash in Lantern Row (0 of 3). Leave Dex's Armory.
[237.9s int_dexs_armory] offer a2_koi_charm_hunt: decline
[238.4s int_dexs_armory] mission a2_koi_charm_hunt offered: Search the hidden stash in Lantern Row (0 of 3). Leave Dex's Armory.
[238.4s int_dexs_armory] offer a2_koi_charm_hunt: decline
[238.8s int_dexs_armory] mission a2_koi_charm_hunt offered: Search the hidden stash in Lantern Row (0 of 3). Leave Dex's Armory.
[238.8s int_dexs_armory] offer a2_koi_charm_hunt: decline
[239.2s int_dexs_armory] mission a2_koi_charm_hunt offered: Search the hidden stash in Lantern Row (0 of 3). Leave Dex's Armory.
[239.2s int_dexs_armory] offer a2_koi_charm_hunt: decline
[239.6s int_dexs_armory] mission a2_koi_charm_hunt offered: Search the hidden stash in Lantern Row (0 of 3). Leave Dex's Armory.
[239.6s int_dexs_armory] offer a2_koi_charm_hunt: decline
```

States: states/a3_parcel_run.json

## Loading a state in the real player

See the header of scripts/study/botplay.ts. In short, on the game's play page:

```
const p = document.querySelector('[data-gen-player]').__genPlayer;
const st = /* states/<file>.json */;
p.sim.load(st.sim);
p.loaded();
```

