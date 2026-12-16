# Bot play: Woolwind

open world (core). Game mzx2mip3axz69yff, job 8zda3vkwymuw8ixp, play-page seed 1719460051, balance {}. Story missions chained in story order, then side missions and activities from their starts. Wall cap 180s per mission.

Plan: a winning path exists (paced search, incomplete), 23 steps; missions on the plan: a_goat_named_barley, over_the_long_rope_bridge, petal_shrine_morning, three_bells_ringing, pips_mill, wind_road_roundup, breeze_shrine, old_moss_listens, dot_in_the_mist, calm_the_storm_crown.

**Headline:** story 10/10 missions passed, the whole chain in one go; side 3/3 passed. Deaths: 0. Traffic: 85% of 312 driven-car samples moving.

## Missions

`from`: chain = continued from the mission before; plan = the solver's planned start beside the giver; derived = a side mission started from the first story start that holds what it requires. Stages seen: the stages the bot saw active; a stage missing from a passed mission passed the tick it began (its objective already held).

| mission | kind | from | outcome | sim time / cap | cpu ms | retries | deaths | drove s | stages seen | stuck / note |
|---|---|---|---|---|---|---|---|---|---|---|
| a_goat_named_barley | story | plan | done | 42.6s / 300s | 1909 | 0 | 0 | 11.2 | 1,2,3,4 of 4 |  |
| over_the_long_rope_bridge | story | chain | done | 80.4s / 300s | 2709 | 0 | 0 | 31.1 | 1,2,3,4 of 4 |  |
| petal_shrine_morning | story | chain | done | 31.9s / 300s | 1276 | 0 | 0 | 0.4 | 1,2,3 of 3 |  |
| three_bells_ringing | story | chain | done | 58s / 300s | 1553 | 0 | 0 | 31.8 | 1,2,3 of 3 |  |
| pips_mill | story | chain | done | 52.5s / 300s | 708 | 0 | 0 | 0 | 1,3 of 3 |  |
| wind_road_roundup | story | chain | done | 92.6s / 300s | 2498 | 0 | 0 | 10.6 | 1,2,3 of 3 |  |
| breeze_shrine | story | chain | done | 56.8s / 300s | 904 | 0 | 0 | 0.2 | 1,2 of 2 |  |
| old_moss_listens | story | chain | done | 89.1s / 300s | 995 | 0 | 0 | 0 | 2,3,4 of 4 |  |
| dot_in_the_mist | story | chain | done | 23.6s / 300s | 142 | 0 | 0 | 0 | 1,2,3,4 of 4 |  |
| calm_the_storm_crown | finale | chain | done | 71.6s / 420s | 687 | 0 | 0 | 0 | 1,2,3 of 3 |  |
| a1_buns_for_tamsin | activity | derived | done | 35.1s / 240s | 1378 | 0 | 0 | 12.7 | 1,2 of 2 |  |
| a2_wind_road_race | activity | derived | done | 11.3s / 240s | 257 | 0 | 0 | 10.6 | 1,2 of 2 |  |
| a3_lost_pages | side | derived | done | 7.7s / 300s | 194 | 0 | 0 | 0 | 1 of 2 |  |

## Each mission

### A Goat Named Barley (a_goat_named_barley, story): done

| stage | began at s | instruction | retries |
|---|---|---|---|
| 1/4 | 0.1 | Talk to Granny Wren in Wren's Cottage in Meadowfold. | 0 |
| 2/4 | 0.5 | Reach Tamsin's Stall in Meadowfold. Leave Wren's Cottage. | 0 |
| 3/4 | 7.1 | Talk to Tamsin at Tamsin's Stall in Meadowfold. | 0 |
| 4/4 | 7.2 | Tame a Cloud Sheep in the Blossom Terraces: feed it Clover Bundle. | 0 |

States: states/a_goat_named_barley.json, states/a_goat_named_barley-1.json, states/a_goat_named_barley-2.json, states/a_goat_named_barley-3.json, states/a_goat_named_barley-4.json

### Over the Long Rope Bridge (over_the_long_rope_bridge, story): done

| stage | began at s | instruction | retries |
|---|---|---|---|
| 1/4 | 14 | Ride to the Long Rope Bridge in the Blossom Terraces. Get on a mount first. Leave Wren's Cottage. | 0 |
| 2/4 | 34.4 | Talk to Rook at Petal Shrine in the Blossom Terraces. | 0 |
| 3/4 | 43.1 | Reach the Long Rope Bridge in the Blossom Terraces. | 0 |
| 4/4 | 51.3 | Go back for Dot. | 0 |

States: states/over_the_long_rope_bridge.json, states/over_the_long_rope_bridge-1.json, states/over_the_long_rope_bridge-2.json, states/over_the_long_rope_bridge-3.json, states/over_the_long_rope_bridge-4.json

### Petal Shrine Morning (petal_shrine_morning, story): done

| stage | began at s | instruction | retries |
|---|---|---|---|
| 1/3 | 20.9 | Pick up the Lamb Bell in the Blossom Terraces. | 0 |
| 2/3 | 22.9 | Reach Petal Shrine in the Blossom Terraces. | 0 |
| 3/3 | 31.9 | Use the Petal Shrine Altar in the Blossom Terraces. | 0 |

States: states/petal_shrine_morning.json, states/petal_shrine_morning-1.json, states/petal_shrine_morning-2.json, states/petal_shrine_morning-3.json

### Three Bells Ringing (three_bells_ringing, story): done

| stage | began at s | instruction | retries |
|---|---|---|---|
| 1/3 | 15.3 | Reach Petal Shrine in the Blossom Terraces. Leave Wren's Cottage. | 0 |
| 2/3 | 39.8 | Take Dot to Home Fold in Meadowfold. | 0 |
| 3/3 | 53.7 | Talk to Granny Wren in Wren's Cottage in Meadowfold. | 0 |

States: states/three_bells_ringing.json, states/three_bells_ringing-1.json, states/three_bells_ringing-2.json, states/three_bells_ringing-3.json

### Fix the Sails at Pip's Mill (pips_mill, story): done

| stage | began at s | instruction | retries |
|---|---|---|---|
| 1/3 | 51.7 | Talk to Pip in Pip's Mill in Windmill Reach. | 0 |
| 3/3 | 52.1 | Talk to Pip in Pip's Mill in Windmill Reach. | 0 |

Stages never seen active: 2 (each passed the tick it began: its objective already held).

States: states/pips_mill.json, states/pips_mill-1.json, states/pips_mill-3.json

### Wind Road Roundup (wind_road_roundup, story): done

| stage | began at s | instruction | retries |
|---|---|---|---|
| 1/3 | 0.1 | Take Dot to the Great Windmill in Windmill Reach. Leave Pip's Mill. | 0 |
| 2/3 | 41.5 | Defeat 2 Gust Sprites in Windmill Reach (0 of 2). | 0 |
| 3/3 | 42.8 | Ride to Home Fold in Meadowfold. Get on a mount first. | 0 |

States: states/wind_road_roundup.json, states/wind_road_roundup-1.json, states/wind_road_roundup-2.json, states/wind_road_roundup-3.json

### Wake the Breeze Shrine (breeze_shrine, story): done

| stage | began at s | instruction | retries |
|---|---|---|---|
| 1/2 | 51.4 | Reach Breeze Shrine in Windmill Reach. Leave Pip's Mill. | 0 |
| 2/2 | 56.6 | Use the Breeze Shrine Altar in Windmill Reach. | 0 |

States: states/breeze_shrine.json, states/breeze_shrine-1.json, states/breeze_shrine-2.json

### Old Moss Listens (old_moss_listens, story): done

| stage | began at s | instruction | retries |
|---|---|---|---|
| 2/4 | 30.6 | Talk to Old Moss in Hermit's Hut on Mistpine Isle. | 0 |
| 3/4 | 30.9 | Find a new place: one is on Mistpine Isle. Leave Hermit's Hut. | 0 |
| 4/4 | 60.7 | Reach Moss Shrine on Mistpine Isle. | 0 |

Stages never seen active: 1 (each passed the tick it began: its objective already held).

States: states/old_moss_listens.json, states/old_moss_listens-2.json, states/old_moss_listens-3.json, states/old_moss_listens-4.json

### Dot in the Mist (dot_in_the_mist, story): done

| stage | began at s | instruction | retries |
|---|---|---|---|
| 1/4 | 4.1 | Reach Moss Shrine on Mistpine Isle. Leave Hermit's Hut. | 0 |
| 2/4 | 18.8 | Talk to Dot at Moss Shrine on Mistpine Isle. | 0 |
| 3/4 | 19 | Take Dot to Moss Shrine on Mistpine Isle. | 0 |
| 4/4 | 19.4 | Talk to Old Moss in Hermit's Hut on Mistpine Isle. | 0 |

States: states/dot_in_the_mist.json, states/dot_in_the_mist-1.json, states/dot_in_the_mist-2.json, states/dot_in_the_mist-3.json, states/dot_in_the_mist-4.json

### Calm the Storm Crown (calm_the_storm_crown, finale): done

| stage | began at s | instruction | retries |
|---|---|---|---|
| 1/3 | 4.2 | Reach Thunder Peak in the south of Storm Crown. Its entrance is on Mistpine Isle. | 0 |
| 2/3 | 36.5 | Use the First Calm Bell at Storm Crown (0 of 3). | 0 |
| 3/3 | 41.6 | Survive for 30 seconds. | 0 |

States: states/calm_the_storm_crown.json, states/calm_the_storm_crown-1.json, states/calm_the_storm_crown-2.json, states/calm_the_storm_crown-3.json

### Tamsin's Bun Run (a1_buns_for_tamsin, activity): done

| stage | began at s | instruction | retries |
|---|---|---|---|
| 1/2 | 0.1 | Collect 2 Honey Buns (0 of 2). Collect 2 more Honey Buns. 1 is in Meadowfold. | 0 |
| 2/2 | 0.5 | Bring 2 Honey Buns to Fennel at the Long Rope Bridge in the Blossom Terraces (0 of 2). | 0 |

States: states/a1_buns_for_tamsin.json, states/a1_buns_for_tamsin-1.json, states/a1_buns_for_tamsin-2.json

### Wind Road Race (a2_wind_road_race, activity): done

| stage | began at s | instruction | retries |
|---|---|---|---|
| 1/2 | 0 | Race to checkpoint 1 of 5. | 0 |
| 2/2 | 6.8 | Ride to Pip's Mill in Windmill Reach. | 0 |

States: states/a2_wind_road_race.json, states/a2_wind_road_race-1.json, states/a2_wind_road_race-2.json

### Lost Pages (a3_lost_pages, side): done

| stage | began at s | instruction | retries |
|---|---|---|---|
| 1/2 | 0 | Pick up the Lamb Bell on Mistpine Isle (0 of 2). | 0 |

Stages never seen active: 2 (each passed the tick it began: its objective already held).

States: states/a3_lost_pages.json, states/a3_lost_pages-1.json

## Loading a state in the real player

See the header of scripts/study/botplay.ts. In short, on the game's play page:

```
const p = document.querySelector('[data-gen-player]').__genPlayer;
const st = /* states/<file>.json */;
p.sim.load(st.sim);
p.loaded();
```

