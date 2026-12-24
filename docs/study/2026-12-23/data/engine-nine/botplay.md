# Bot play: Engine Nine

open world (city). Game -, job -, play-page seed 9153, balance {"vex.hp":0.72,"vex.damage":0.1}. Story missions chained in story order, then side missions and activities from their starts. Wall cap 180s per mission.

Plan: a winning path exists (paced search), 20 steps; missions on the plan: bakery_blaze, roof_at_maple_school, flares_at_the_diner, the_lookout, van_chase, tanks_for_city_hall, sky_tower_inferno, drums_on_the_piers, pier_six_hideout, refinery_blaze.

**Headline:** story 10/10 missions passed, the whole chain in one go; side 4/4 passed. Deaths: 2. Traffic: 78% of 3524 driven-car samples moving.

## Missions

`from`: chain = continued from the mission before; plan = the solver's planned start beside the giver; derived = a side mission started from the first story start that holds what it requires. Stages seen: the stages the bot saw active; a stage missing from a passed mission passed the tick it began (its objective already held).

| mission | kind | from | outcome | sim time / cap | cpu ms | retries | deaths | drove s | stages seen | stuck / note |
|---|---|---|---|---|---|---|---|---|---|---|
| bakery_blaze | story | plan | done | 35.3s / 300s | 3626 | 0 | 0 | 12.2 | 1,2,3,4 of 4 |  |
| roof_at_maple_school | story | chain | done | 73.8s / 300s | 6180 | 0 | 0 | 19 | 1,2,3,4 of 4 |  |
| flares_at_the_diner | story | chain | done | 39.8s / 300s | 3675 | 0 | 0 | 0 | 1,2,3 of 3 |  |
| the_lookout | story | chain | done | 61s / 300s | 3264 | 0 | 0 | 4.3 | 1,2,3,4 of 4 |  |
| van_chase | story | chain | done | 92s / 300s | 5971 | 1 | 1 | 38.7 | 1,2,3 of 3 |  |
| tanks_for_city_hall | story | chain | done | 34.2s / 300s | 3404 | 0 | 0 | 11.4 | 2,3 of 3 |  |
| sky_tower_inferno | story | chain | done | 115.7s / 300s | 7375 | 0 | 0 | 32.1 | 1,2,3,4 of 4 |  |
| drums_on_the_piers | story | chain | done | 252.4s / 300s | 7833 | 0 | 0 | 0 | 1,2,3 of 3 |  |
| pier_six_hideout | story | chain | done | 51.8s / 300s | 1641 | 0 | 0 | 7.3 | 1,2,4 of 4 |  |
| refinery_blaze | finale | chain | done | 285.9s / 420s | 12447 | 0 | 1 | 28.4 | 1,2,3,4 of 4 |  |
| a1_pips_bread_run | activity | derived | done | 3.9s / 240s | 589 | 0 | 0 | 0 | 1 of 1 | NOTE: passed in 3.9s of play: check that it is not satisfied before the player does anything |
| a1_brass_badge_hunt | side | derived | done | 17.7s / 300s | 1305 | 0 | 0 | 0 | 1 of 1 |  |
| a2_plaza_sprint | activity | derived | done | 18.4s / 240s | 1384 | 0 | 0 | 17.7 | 1 of 1 |  |
| a3_pier_patrol | activity | derived | done | 28.3s / 240s | 1528 | 0 | 0 | 0 | 1,2 of 2 |  |

## Escape probes

| stars | outrun only | outcome | seconds | stuck |
|---|---|---|---|---|
| 3 | false | done | 40 |  |

## Each mission

### Bakery Blaze (bakery_blaze, story): done

| stage | began at s | instruction | retries |
|---|---|---|---|
| 1/4 | 0.1 | Drive to the Old Bakery in Lantern Row. Get in a vehicle first. | 0 |
| 2/4 | 3.6 | Defeat a Blaze Nest in Maple Heights. | 0 |
| 3/4 | 20.7 | Go back for Pip. | 0 |
| 4/4 | 35.3 | Talk to Captain Rosa at Firehouse Nine in Lantern Row. | 0 |

States: states/bakery_blaze.json, states/bakery_blaze-1.json, states/bakery_blaze-2.json, states/bakery_blaze-3.json, states/bakery_blaze-4.json

### Roof at Maple School (roof_at_maple_school, story): done

| stage | began at s | instruction | retries |
|---|---|---|---|
| 1/4 | 12.3 | Talk to Captain Rosa at Firehouse Nine in Lantern Row. | 0 |
| 2/4 | 12.7 | Drive to Maple School in Maple Heights. Get in a vehicle first. | 0 |
| 3/4 | 27.2 | Defeat 4 Ember Imps in Lantern Row (0 of 4). | 0 |
| 4/4 | 50.1 | Go back for Milo. | 0 |

States: states/roof_at_maple_school.json, states/roof_at_maple_school-1.json, states/roof_at_maple_school-2.json, states/roof_at_maple_school-3.json, states/roof_at_maple_school-4.json

### Flares at the Diner (flares_at_the_diner, story): done

| stage | began at s | instruction | retries |
|---|---|---|---|
| 1/3 | 14.5 | Defeat 3 Flare Tossers in Lantern Row (0 of 3). | 0 |
| 2/3 | 25.4 | Defeat a Blaze Nest in Maple Heights. | 0 |
| 3/3 | 33.5 | Defeat a Blaze Nest in Maple Heights. | 0 |

States: states/flares_at_the_diner.json, states/flares_at_the_diner-1.json, states/flares_at_the_diner-2.json, states/flares_at_the_diner-3.json

### The Lookout (the_lookout, story): done

| stage | began at s | instruction | retries |
|---|---|---|---|
| 1/4 | 17.9 | Talk to Dot in Corner Diner in Maple Heights. | 0 |
| 2/4 | 35.7 | Reach the Water Tower in Maple Heights. Leave Corner Diner. | 0 |
| 3/4 | 40.8 | Talk to Dot in Corner Diner in Maple Heights. | 0 |
| 4/4 | 45.7 | Talk to Captain Rosa at Firehouse Nine in Lantern Row. Leave Corner Diner. | 0 |

States: states/the_lookout.json, states/the_lookout-1.json, states/the_lookout-2.json, states/the_lookout-3.json, states/the_lookout-4.json

### Van Chase (van_chase, story): done

| stage | began at s | instruction | retries |
|---|---|---|---|
| 1/3 | 0.1 | Wreck Vex's Van before it reaches City Hall in the Glass Mile. | 1 |
| 2/3 | 47.4 | Defeat 3 Flare Tossers in the Glass Mile (0 of 3). | 0 |
| 3/3 | 66 | Pick up a Burnt Note in the Glass Mile. | 0 |

Deaths:

| t | where | nearest threat when last hurt | doing | death text |
|---|---|---|---|---|
| 1:13 | maple_heights (open at 194.2,123.6) | vehicle:patrol_cruiser | van_chase stage 3: Pick up a Burnt Note in the Glass Mile. | A Patrol Cruiser ran you down in Maple Heights. Keep to the pavement and watch the road before you cross. |

States: states/van_chase.json, states/van_chase-1.json, states/van_chase-2.json, states/van_chase-3.json

### Tanks for City Hall (tanks_for_city_hall, story): done

| stage | began at s | instruction | retries |
|---|---|---|---|
| 2/3 | 14.2 | Drive to City Hall in the Glass Mile. Get in a vehicle first. Leave Benny's Gear Shop. | 0 |
| 3/3 | 33 | Bring 4 Water Tanks to Mayor June at City Hall in the Glass Mile (0 of 4). | 0 |

Stages never seen active: 1 (each passed the tick it began: its objective already held).

States: states/tanks_for_city_hall.json, states/tanks_for_city_hall-2.json, states/tanks_for_city_hall-3.json

### Sky Tower Inferno (sky_tower_inferno, story): done

| stage | began at s | instruction | retries |
|---|---|---|---|
| 1/4 | 14.5 | Drive to the Sky Tower in the Glass Mile. Get in a vehicle first. | 0 |
| 2/4 | 37.6 | Defeat 4 Spark Swarms in the Glass Mile (0 of 4). | 0 |
| 3/4 | 73.6 | Reach City Hall in the Glass Mile. | 0 |
| 4/4 | 94.9 | Talk to Captain Rosa at Firehouse Nine in Lantern Row. | 0 |

States: states/sky_tower_inferno.json, states/sky_tower_inferno-1.json, states/sky_tower_inferno-2.json, states/sky_tower_inferno-3.json, states/sky_tower_inferno-4.json

### Drums on the Piers (drums_on_the_piers, story): done

| stage | began at s | instruction | retries |
|---|---|---|---|
| 1/3 | 46.3 | Defeat 4 Fuel Drums at the Gull Docks (0 of 4). Leave Dockmaster's Office. | 0 |
| 2/3 | 61.2 | Defeat every enemy at the Gull Docks (23 left). | 0 |
| 3/3 | 226.2 | Talk to Dockmaster Ike in Dockmaster's Office at the Gull Docks. | 0 |

States: states/drums_on_the_piers.json, states/drums_on_the_piers-1.json, states/drums_on_the_piers-2.json, states/drums_on_the_piers-3.json

### Pier Six Hideout (pier_six_hideout, story): done

| stage | began at s | instruction | retries |
|---|---|---|---|
| 1/4 | 0.1 | Reach Pier Six at the Gull Docks. Leave Dockmaster's Office. | 0 |
| 2/4 | 16.7 | Defeat 4 Ember Imps at the Gull Docks (0 of 4). | 0 |
| 4/4 | 41.5 | Bring a Burnt Note to Dockmaster Ike in Dockmaster's Office at the Gull Docks. | 0 |

Stages never seen active: 3 (each passed the tick it began: its objective already held).

States: states/pier_six_hideout.json, states/pier_six_hideout-1.json, states/pier_six_hideout-2.json, states/pier_six_hideout-4.json

### Refinery Blaze (refinery_blaze, finale): done

| stage | began at s | instruction | retries |
|---|---|---|---|
| 1/4 | 46.6 | Drive to the Refinery Gate at the Gull Docks. Get in a vehicle first. | 0 |
| 2/4 | 84.9 | Defeat every enemy in Harbor Refinery. Its entrance is at the Gull Docks. | 0 |
| 3/4 | 255.3 | Reach the Top Deck in the east of Harbor Refinery. | 0 |
| 4/4 | 258 | Defeat Vex in Harbor Refinery. | 0 |

Deaths:

| t | where | nearest threat when last hurt | doing | death text |
|---|---|---|---|---|
| 2:29 | harbor_refinery (harbor_refinery at 27.7,29.7) | enemy:ember_imp | refinery_blaze stage 2: Defeat every enemy in Harbor Refinery (12 left). | The flames burned you down in Harbor Refinery. Heal before you go on, and keep away from what hurt you. |

States: states/refinery_blaze.json, states/refinery_blaze-1.json, states/refinery_blaze-2.json, states/refinery_blaze-3.json, states/refinery_blaze-4.json

### Pip's Bread Run (a1_pips_bread_run, activity): done

Note: passed in 3.9s of play: check that it is not satisfied before the player does anything.

| stage | began at s | instruction | retries |
|---|---|---|---|
| 1/1 | 0.1 | Drive to Firehouse Nine in Lantern Row. Get in a vehicle first. | 0 |

States: states/a1_pips_bread_run.json, states/a1_pips_bread_run-1.json

### Brass Badge Hunt (a1_brass_badge_hunt, side): done

| stage | began at s | instruction | retries |
|---|---|---|---|
| 1/1 | 0 | Search the hidden stash in Lantern Row (0 of 3). Its entrance is in Lantern Row. | 0 |

States: states/a1_brass_badge_hunt.json, states/a1_brass_badge_hunt-1.json

### Plaza Sprint (a2_plaza_sprint, activity): done

| stage | began at s | instruction | retries |
|---|---|---|---|
| 1/1 | 0 | Race to checkpoint 1 of 6. | 0 |

States: states/a2_plaza_sprint.json, states/a2_plaza_sprint-1.json

### Pier Patrol (a3_pier_patrol, activity): done

| stage | began at s | instruction | retries |
|---|---|---|---|
| 1/2 | 0 | Defeat 3 Fuel Drums at the Gull Docks (0 of 3). | 0 |
| 2/2 | 18.8 | Talk to Dockmaster Ike in Dockmaster's Office at the Gull Docks. | 0 |

States: states/a3_pier_patrol.json, states/a3_pier_patrol-1.json, states/a3_pier_patrol-2.json

## Loading a state in the real player

See the header of scripts/study/botplay.ts. In short, on the game's play page:

```
const p = document.querySelector('[data-gen-player]').__genPlayer;
const st = /* states/<file>.json */;
p.sim.load(st.sim);
p.loaded();
```

