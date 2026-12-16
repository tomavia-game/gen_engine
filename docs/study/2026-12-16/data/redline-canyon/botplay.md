# Bot play: Canyon Heat

open world (city). Game jcmhmwi48p4qmgms, job fbrd5dnhubzdehgs, play-page seed 554479978, balance {}. Story missions chained in story order, then side missions and activities from their starts. Wall cap 180s per mission.

Plan: a winning path exists (paced search), 21 steps; missions on the plan: first_heat, hill_tour, sirens_on_the_hill, night_lights, lot_day, follow_fitz, mill_run, rim_scout, switchback, the_proof, the_canyon_cup.

**Headline:** story 11/11 missions passed, the whole chain in one go; side 3/3 passed. Deaths: 0. Traffic: 88% of 2185 driven-car samples moving.

## Missions

`from`: chain = continued from the mission before; plan = the solver's planned start beside the giver; derived = a side mission started from the first story start that holds what it requires. Stages seen: the stages the bot saw active; a stage missing from a passed mission passed the tick it began (its objective already held).

| mission | kind | from | outcome | sim time / cap | cpu ms | retries | deaths | drove s | stages seen | stuck / note |
|---|---|---|---|---|---|---|---|---|---|---|
| first_heat | story | plan | done | 18.8s / 300s | 781 | 0 | 0 | 12.6 | 1,2,3 of 3 |  |
| hill_tour | story | chain | done | 27.5s / 300s | 1077 | 0 | 0 | 12.6 | 1,2,3 of 3 |  |
| sirens_on_the_hill | story | chain | done | 74.5s / 338s | 1386 | 0 | 0 | 24.9 | 1,2,3,4 of 4 |  |
| night_lights | story | chain | done | 80.6s / 338s | 892 | 0 | 0 | 20.4 | 1,2,3,4 of 4 |  |
| lot_day | story | chain | done | 12.1s / 300s | 201 | 0 | 0 | 3.9 | 1 of 1 |  |
| follow_fitz | story | chain | done | 53.8s / 300s | 831 | 0 | 0 | 0 | 1,2 of 3 |  |
| mill_run | story | chain | done | 124.5s / 338s | 903 | 0 | 0 | 40.5 | 1,2,3 of 3 |  |
| rim_scout | story | chain | done | 89.2s / 300s | 814 | 0 | 0 | 0.5 | 1,2,3 of 3 |  |
| switchback | story | chain | done | 141.1s / 338s | 1647 | 0 | 0 | 29.9 | 1,2,3 of 3 |  |
| the_proof | story | chain | done | 95.8s / 300s | 811 | 0 | 0 | 0.7 | 1,2 of 2 |  |
| the_canyon_cup | finale | chain | done | 40.4s / 458s | 119 | 0 | 0 | 0 | 1,2,3 of 4 |  |
| a1_hood_ornament_hunt | side | derived | done | 16.3s / 300s | 448 | 0 | 0 | 0 | 1,2 of 2 |  |
| a2_night_cab | activity | derived | done | 65.7s / 240s | 987 | 0 | 0 | 56.6 | 1,2 of 2 |  |
| a3_juniper_loop | activity | derived | done | 23.7s / 240s | 142 | 0 | 0 | 22.6 | 1 of 1 |  |

## Escape probes

| stars | outrun only | outcome | seconds | stuck |
|---|---|---|---|---|
| 3 | false | done | 38 |  |

## Each mission

### First Heat (first_heat, story): done

| stage | began at s | instruction | retries |
|---|---|---|---|
| 1/3 | 0.1 | Drive to the Old Water Tower in the Saltpan Quarter. Get in a vehicle first. Leave Dee's Garage. | 0 |
| 2/3 | 4.4 | Race to checkpoint 1 of 4. | 0 |
| 3/3 | 13.9 | Talk to Dee Varga in Dee's Garage in the Saltpan Quarter. | 0 |

States: states/first_heat.json, states/first_heat-1.json, states/first_heat-2.json, states/first_heat-3.json

### Hill Tour (hill_tour, story): done

| stage | began at s | instruction | retries |
|---|---|---|---|
| 1/3 | 0.1 | Drive to Juniper Park Fountain in Juniper Heights. Get in a vehicle first. Leave Dee's Garage. | 0 |
| 2/3 | 13.9 | Talk to Lolo Baez at Juniper Park Fountain in Juniper Heights. | 0 |
| 3/3 | 15.4 | Talk to Marisol Cruz at Cul-de-Sac Start in Juniper Heights. | 0 |

States: states/hill_tour.json, states/hill_tour-1.json, states/hill_tour-2.json, states/hill_tour-3.json

### Sirens on the Hill (sirens_on_the_hill, story): done

| stage | began at s | instruction | retries |
|---|---|---|---|
| 1/4 | 0.1 | Race to checkpoint 1 of 4. | 0 |
| 2/4 | 18.4 | Lose the Highway Patrol: get out of sight and leave the search circle. | 0 |
| 3/4 | 60.3 | Drive to Juniper Park Fountain in Juniper Heights. Get in a vehicle first. Go back outside. | 0 |
| 4/4 | 65.4 | Talk to Marisol Cruz at Cul-de-Sac Start in Juniper Heights. | 0 |

States: states/sirens_on_the_hill.json, states/sirens_on_the_hill-1.json, states/sirens_on_the_hill-2.json, states/sirens_on_the_hill-3.json, states/sirens_on_the_hill-4.json

### Night Lights (night_lights, story): done

| stage | began at s | instruction | retries |
|---|---|---|---|
| 1/4 | 15.5 | Talk to Tess Ramos in Tess's Diner in Neon Strip. | 0 |
| 2/4 | 15.9 | Race to checkpoint 1 of 6. Leave Tess's Diner. | 0 |
| 3/4 | 32.7 | Lose the Highway Patrol: get out of sight and leave the search circle. | 0 |
| 4/4 | 73.3 | Drive to Tess's Diner in Neon Strip. Get in a vehicle first. Go back outside. | 0 |

States: states/night_lights.json, states/night_lights-1.json, states/night_lights-2.json, states/night_lights-3.json, states/night_lights-4.json

### Lot Day (lot_day, story): done

| stage | began at s | instruction | retries |
|---|---|---|---|
| 1/1 | 11.7 | Buy a Dune Dart from Gus Ortega at Gus's Car Lot in the Saltpan Quarter for 20 Cash. | 0 |

States: states/lot_day.json, states/lot_day-1.json

### Follow Fitz (follow_fitz, story): done

| stage | began at s | instruction | retries |
|---|---|---|---|
| 1/3 | 15.8 | Reach the Smelter Gate in the Slag Mill Yards. Leave Tess's Diner. | 0 |
| 2/3 | 42.9 | Talk to Fitz Harlan in Rook's Workshop in the Slag Mill Yards. | 0 |

Stages never seen active: 3 (each passed the tick it began: its objective already held).

States: states/follow_fitz.json, states/follow_fitz-1.json, states/follow_fitz-2.json

### Mill Run (mill_run, story): done

| stage | began at s | instruction | retries |
|---|---|---|---|
| 1/3 | 40 | Race to checkpoint 1 of 6. Leave Dee's Garage. | 0 |
| 2/3 | 76.6 | Lose the Highway Patrol: get out of sight and leave the search circle. | 0 |
| 3/3 | 117 | Drive to the Smelter Gate in the Slag Mill Yards. Get in a vehicle first. Leave Rook's Workshop. | 0 |

States: states/mill_run.json, states/mill_run-1.json, states/mill_run-2.json, states/mill_run-3.json

### Scout the Rim Road (rim_scout, story): done

| stage | began at s | instruction | retries |
|---|---|---|---|
| 1/3 | 30.3 | Talk to Dee Varga in Dee's Garage in the Saltpan Quarter. | 0 |
| 2/3 | 30.7 | Open the chest in Red Rock Rim to get a Torn Route Map. Leave Dee's Garage. | 0 |
| 3/3 | 60.1 | Bring a Torn Route Map to Dee Varga in Dee's Garage in the Saltpan Quarter. | 0 |

States: states/rim_scout.json, states/rim_scout-1.json, states/rim_scout-2.json, states/rim_scout-3.json

### Beat Kit on Switchback (switchback, story): done

| stage | began at s | instruction | retries |
|---|---|---|---|
| 1/3 | 67 | Race to checkpoint 1 of 6. | 0 |
| 2/3 | 80.1 | Lose the Highway Patrol: get out of sight and leave the search circle. | 0 |
| 3/3 | 124.2 | Drive to Rim Overlook in Red Rock Rim. Get in a vehicle first. Leave Rook's Workshop. | 0 |

States: states/switchback.json, states/switchback-1.json, states/switchback-2.json, states/switchback-3.json

### Tess's Proof (the_proof, story): done

| stage | began at s | instruction | retries |
|---|---|---|---|
| 1/2 | 48.6 | Talk to Tess Ramos in Tess's Diner in Neon Strip. | 0 |
| 2/2 | 49 | Reach Canyon Grandstand in the south of the Cup Canyon. Leave Tess's Diner. | 0 |

States: states/the_proof.json, states/the_proof-1.json, states/the_proof-2.json

### The Canyon Cup (the_canyon_cup, finale): done

| stage | began at s | instruction | retries |
|---|---|---|---|
| 1/4 | 0.1 | Talk to Rook Calloway at Rim Overlook in Red Rock Rim. Go back outside. | 0 |
| 2/4 | 1.8 | Reach the Cup Canyon. Its entrance is in Red Rock Rim. | 0 |
| 3/4 | 2.1 | Lose the Highway Patrol: get out of sight and leave the search circle. | 0 |

Stages never seen active: 4 (each passed the tick it began: its objective already held).

States: states/the_canyon_cup.json, states/the_canyon_cup-1.json, states/the_canyon_cup-2.json, states/the_canyon_cup-3.json

### Hood Ornament Hunt (a1_hood_ornament_hunt, side): done

| stage | began at s | instruction | retries |
|---|---|---|---|
| 1/2 | 0.1 | Pick up the Chrome Hood Ornaments in Juniper Heights. Leave Dee's Garage. | 0 |
| 2/2 | 8.5 | Talk to Dee Varga in Dee's Garage in the Saltpan Quarter. | 0 |

States: states/a1_hood_ornament_hunt.json, states/a1_hood_ornament_hunt-1.json, states/a1_hood_ornament_hunt-2.json

### Night Cab (a2_night_cab, activity): done

| stage | began at s | instruction | retries |
|---|---|---|---|
| 1/2 | 0 | Go to Cab Rank in Neon Strip to start Night Fares (0 of 2). | 0 |
| 2/2 | 52.9 | Drive to Tess's Diner in Neon Strip. | 0 |

States: states/a2_night_cab.json, states/a2_night_cab-1.json, states/a2_night_cab-2.json

### Juniper Loop (a3_juniper_loop, activity): done

| stage | began at s | instruction | retries |
|---|---|---|---|
| 1/1 | 0 | Race to checkpoint 1 of 5. | 0 |

States: states/a3_juniper_loop.json, states/a3_juniper_loop-1.json

## Loading a state in the real player

See the header of scripts/study/botplay.ts. In short, on the game's play page:

```
const p = document.querySelector('[data-gen-player]').__genPlayer;
const st = /* states/<file>.json */;
p.sim.load(st.sim);
p.loaded();
```

