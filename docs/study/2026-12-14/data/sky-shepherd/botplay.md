# Bot play: Woolwind

open world (core). Game mzx2mip3axz69yff, job 8zda3vkwymuw8ixp, play-page seed 1719460051, balance {}. Story missions chained in story order, then side missions and activities from their starts. Wall cap 180s per mission.

Plan: a winning path exists (paced search, incomplete), 23 steps; missions on the plan: a_goat_named_barley, over_the_long_rope_bridge, petal_shrine_morning, three_bells_ringing, pips_mill, wind_road_roundup, breeze_shrine, old_moss_listens, dot_in_the_mist, calm_the_storm_crown.

**Headline:** story 10/10 missions passed, the whole chain in one go; side 1/3 passed. Deaths: 0. Traffic: 87% of 417 driven-car samples moving.

## Missions

`from`: chain = continued from the mission before; plan = the solver's planned start beside the giver; derived = a side mission started from the first story start that holds what it requires. Stages seen: the stages the bot saw active; a stage missing from a passed mission passed the tick it began (its objective already held).

| mission | kind | from | outcome | sim time / cap | cpu ms | retries | deaths | drove s | stages seen | stuck / note |
|---|---|---|---|---|---|---|---|---|---|---|
| a_goat_named_barley | story | plan | done | 45s / 300s | 1888 | 0 | 0 | 10.8 | 2,3,4 of 4 |  |
| over_the_long_rope_bridge | story | chain | done | 80.4s / 300s | 1879 | 0 | 0 | 31.3 | 1,2,3,4 of 4 |  |
| petal_shrine_morning | story | chain | done | 31.8s / 300s | 914 | 0 | 0 | 0.2 | 1,3 of 3 |  |
| three_bells_ringing | story | chain | done | 68.2s / 300s | 1212 | 0 | 0 | 13.3 | 2 of 3 |  |
| pips_mill | story | chain | done | 51.4s / 300s | 562 | 0 | 0 | 0 | none of 3 |  |
| wind_road_roundup | story | chain | done | 95.5s / 300s | 2214 | 0 | 0 | 0 | 1,2,3 of 3 |  |
| breeze_shrine | story | chain | done | 57.4s / 300s | 692 | 0 | 0 | 0 | 1,2 of 2 |  |
| old_moss_listens | story | chain | done | 88.7s / 300s | 878 | 0 | 0 | 0 | 3,4 of 4 |  |
| dot_in_the_mist | story | chain | done | 12.4s / 300s | 81 | 0 | 0 | 0 | 2,3 of 4 |  |
| calm_the_storm_crown | finale | chain | done | 63.9s / 420s | 525 | 0 | 0 | 0 | 1,2,3 of 3 |  |
| a1_buns_for_tamsin | activity | derived | failed | 80.6s / 240s | 1693 | 1 | 0 | 32.7 | 1,2 of 2 | a1_buns_for_tamsin stage 2 (Bring the Honey Buns to Fennel at the Long Rope Bridge): guide: Bring 2 Honey Buns to Fennel at the Long Rope Bridge in the Blossom Terraces (0 of 2).: mission Tamsin's Bu… |
| a2_wind_road_race | activity | derived | failed | 209.6s / 240s | 1182 | 1 | 0 | 4.6 | 1 of 2 | a2_wind_road_race stage 1 (Race to the Great Windmill in Windmill Reach): guide: Race to checkpoint 1 of 5. Leave Pip's Mill.: mission Wind Road Race failed (Time ran out.) after 1 retry |
| a3_lost_pages | side | derived | done | 7.7s / 300s | 87 | 0 | 0 | 0 | 1 of 2 |  |

## Each mission

### A Goat Named Barley (a_goat_named_barley, story): done

| stage | began at s | instruction | retries |
|---|---|---|---|
| 2/4 | 0.1 | Reach Tamsin's Stall in Meadowfold. Leave Wren's Cottage. | 0 |
| 3/4 | 6.8 | Talk to Tamsin at Tamsin's Stall in Meadowfold. | 0 |
| 4/4 | 6.8 | Tame a Cloud Sheep in the Blossom Terraces: feed it Clover Bundle. | 0 |

Stages never seen active: 1 (each passed the tick it began: its objective already held).

States: states/a_goat_named_barley.json, states/a_goat_named_barley-2.json, states/a_goat_named_barley-3.json, states/a_goat_named_barley-4.json

### Over the Long Rope Bridge (over_the_long_rope_bridge, story): done

| stage | began at s | instruction | retries |
|---|---|---|---|
| 1/4 | 14.2 | Drive to the Long Rope Bridge in the Blossom Terraces. Get in a vehicle first. Leave Wren's Cottage. | 0 |
| 2/4 | 34.5 | Talk to Rook at Petal Shrine in the Blossom Terraces. | 0 |
| 3/4 | 42.9 | Reach the Long Rope Bridge in the Blossom Terraces. | 0 |
| 4/4 | 51.2 | Go back for Dot. | 0 |

States: states/over_the_long_rope_bridge.json, states/over_the_long_rope_bridge-1.json, states/over_the_long_rope_bridge-2.json, states/over_the_long_rope_bridge-3.json, states/over_the_long_rope_bridge-4.json

### Petal Shrine Morning (petal_shrine_morning, story): done

| stage | began at s | instruction | retries |
|---|---|---|---|
| 1/3 | 21.1 | Pick up the Lamb Bell in the Blossom Terraces. | 0 |
| 3/3 | 23.1 | Use the Petal Shrine Altar in the Blossom Terraces. | 0 |

Stages never seen active: 2 (each passed the tick it began: its objective already held).

States: states/petal_shrine_morning.json, states/petal_shrine_morning-1.json, states/petal_shrine_morning-3.json

### Three Bells Ringing (three_bells_ringing, story): done

| stage | began at s | instruction | retries |
|---|---|---|---|
| 2/3 | 15.5 | Take Dot to Home Fold in Meadowfold. Leave Wren's Cottage. | 0 |

Stages never seen active: 1, 3 (each passed the tick it began: its objective already held).

States: states/three_bells_ringing.json, states/three_bells_ringing-2.json

### Fix the Sails at Pip's Mill (pips_mill, story): done

No stage began (the mission was never taken).

States: states/pips_mill.json

### Wind Road Roundup (wind_road_roundup, story): done

| stage | began at s | instruction | retries |
|---|---|---|---|
| 1/3 | 0.1 | Take Dot to the Great Windmill in Windmill Reach. Leave Pip's Mill. | 0 |
| 2/3 | 40.4 | Defeat 2 Gust Sprites in Windmill Reach (0 of 2). | 0 |
| 3/3 | 41.8 | Drive to Home Fold in Meadowfold. Get in a vehicle first. | 0 |

States: states/wind_road_roundup.json, states/wind_road_roundup-1.json, states/wind_road_roundup-2.json, states/wind_road_roundup-3.json

### Wake the Breeze Shrine (breeze_shrine, story): done

| stage | began at s | instruction | retries |
|---|---|---|---|
| 1/2 | 52 | Reach Breeze Shrine in Windmill Reach. Leave Pip's Mill. | 0 |
| 2/2 | 57.2 | Use the Breeze Shrine Altar in Windmill Reach. | 0 |

States: states/breeze_shrine.json, states/breeze_shrine-1.json, states/breeze_shrine-2.json

### Old Moss Listens (old_moss_listens, story): done

| stage | began at s | instruction | retries |
|---|---|---|---|
| 3/4 | 30.6 | Find a new place: one is on Mistpine Isle. Leave Hermit's Hut. | 0 |
| 4/4 | 60.4 | Reach Moss Shrine on Mistpine Isle. | 0 |

Stages never seen active: 1, 2 (each passed the tick it began: its objective already held).

States: states/old_moss_listens.json, states/old_moss_listens-3.json, states/old_moss_listens-4.json

### Dot in the Mist (dot_in_the_mist, story): done

| stage | began at s | instruction | retries |
|---|---|---|---|
| 2/4 | 4.1 | Talk to Dot at Moss Shrine on Mistpine Isle. Leave Hermit's Hut. | 0 |
| 3/4 | 8 | Take Dot to Moss Shrine on Mistpine Isle. | 0 |

Stages never seen active: 1, 4 (each passed the tick it began: its objective already held).

States: states/dot_in_the_mist.json, states/dot_in_the_mist-2.json, states/dot_in_the_mist-3.json

### Calm the Storm Crown (calm_the_storm_crown, finale): done

| stage | began at s | instruction | retries |
|---|---|---|---|
| 1/3 | 0.1 | Reach Thunder Peak in the south of Storm Crown. Its entrance is on Mistpine Isle. | 0 |
| 2/3 | 32.1 | Use the First Calm Bell at Storm Crown (0 of 3). | 0 |
| 3/3 | 33.4 | Survive for 30 seconds. | 0 |

States: states/calm_the_storm_crown.json, states/calm_the_storm_crown-1.json, states/calm_the_storm_crown-2.json, states/calm_the_storm_crown-3.json

### Tamsin's Bun Run (a1_buns_for_tamsin, activity): failed

| stage | began at s | instruction | retries |
|---|---|---|---|
| 1/2 | 0.1 | Collect 2 Honey Buns (0 of 2). Collect 2 more Honey Buns. 1 is in Meadowfold. | 0 |
| 2/2 | 0.5 | Bring 2 Honey Buns to Fennel at the Long Rope Bridge in the Blossom Terraces (0 of 2). | 1 |

**failed** at blossom_terraces (open at 154.7,220.8) while "a1_buns_for_tamsin stage 2 (Bring the Honey Buns to Fennel at the Long Rope Bridge): guide: Bring 2 Honey Buns to Fennel at the Long Rope Bridge in the Blossom Terraces (0 of 2).": mission Tamsin's Bun Run failed (Time ran out.) after 1 retry

Last decision-log lines:

```
[63.0s open] vehicle bramble enter
[63.5s open] goal talk: guide: Bring 2 Honey Buns to Fennel at the Long Rope Bridge in the Blossom Terraces (0 of 2).
[63.7s open] vehicle bramble exit
[64.2s open] goal go: guide: Bring 2 Honey Buns to Fennel at the Long Rope Bridge in the Blossom Terraces (0 of 2).
[64.2s open] board bramble
[64.5s open] vehicle bramble enter
[65.0s open] goal talk: guide: Bring 2 Honey Buns to Fennel at the Long Rope Bridge in the Blossom Terraces (0 of 2).
[65.2s open] vehicle bramble exit
[65.7s open] goal go: guide: Bring 2 Honey Buns to Fennel at the Long Rope Bridge in the Blossom Terraces (0 of 2).
[65.7s open] board bramble
[66.1s open] vehicle bramble enter
[66.6s open] goal talk: guide: Bring 2 Honey Buns to Fennel at the Long Rope Bridge in the Blossom Terraces (0 of 2).
[66.8s open] vehicle bramble exit
[67.3s open] goal go: guide: Bring 2 Honey Buns to Fennel at the Long Rope Bridge in the Blossom Terraces (0 of 2).
[67.3s open] board bramble
[67.6s open] vehicle bramble enter
[68.1s open] goal talk: guide: Bring 2 Honey Buns to Fennel at the Long Rope Bridge in the Blossom Terraces (0 of 2).
[68.3s open] vehicle bramble exit
[68.8s open] goal go: guide: Bring 2 Honey Buns to Fennel at the Long Rope Bridge in the Blossom Terraces (0 of 2).
[68.8s open] board bramble
[69.2s open] vehicle bramble enter
[69.7s open] goal talk: guide: Bring 2 Honey Buns to Fennel at the Long Rope Bridge in the Blossom Terraces (0 of 2).
[69.9s open] vehicle bramble exit
[70.4s open] goal go: guide: Bring 2 Honey Buns to Fennel at the Long Rope Bridge in the Blossom Terraces (0 of 2).
[70.4s open] board bramble
[70.7s open] vehicle bramble enter
[71.2s open] goal talk: guide: Bring 2 Honey Buns to Fennel at the Long Rope Bridge in the Blossom Terraces (0 of 2).
[71.4s open] vehicle bramble exit
[71.9s open] goal go: guide: Bring 2 Honey Buns to Fennel at the Long Rope Bridge in the Blossom Terraces (0 of 2).
[71.9s open] board bramble
[72.3s open] vehicle bramble enter
[72.8s open] goal talk: guide: Bring 2 Honey Buns to Fennel at the Long Rope Bridge in the Blossom Terraces (0 of 2).
[73.0s open] vehicle bramble exit
[73.5s open] goal go: guide: Bring 2 Honey Buns to Fennel at the Long Rope Bridge in the Blossom Terraces (0 of 2).
[73.5s open] board bramble
[73.8s open] vehicle bramble enter
[74.3s open] goal talk: guide: Bring 2 Honey Buns to Fennel at the Long Rope Bridge in the Blossom Terraces (0 of 2).
[74.5s open] vehicle bramble exit
[80.6s open] mission a1_buns_for_tamsin failed: Mission failed: Time ran out.
[80.6s open] mission failed: Time ran out.
```

States: states/a1_buns_for_tamsin.json, states/a1_buns_for_tamsin-1.json, states/a1_buns_for_tamsin-2.json

### Wind Road Race (a2_wind_road_race, activity): failed

| stage | began at s | instruction | retries |
|---|---|---|---|
| 1/2 | 0 | Race to checkpoint 1 of 5. | 1 |

**failed** at windmill_reach (int_pips_mill at 9.3,11.2) while "a2_wind_road_race stage 1 (Race to the Great Windmill in Windmill Reach): guide: Race to checkpoint 1 of 5. Leave Pip's Mill.": mission Wind Road Race failed (Time ran out.) after 1 retry

Last decision-log lines:

```
[199.3s open] board cloudhorn
[199.6s int_pips_mill] area open -> int_pips_mill
[199.9s int_pips_mill] goal go: guide: Race to checkpoint 1 of 5. Leave Pip's Mill.
[200.4s open] area int_pips_mill -> open
[200.7s open] goal go: guide: Race to checkpoint 1 of 5.
[200.7s open] board cloudhorn
[201.0s int_pips_mill] area open -> int_pips_mill
[201.3s int_pips_mill] goal go: guide: Race to checkpoint 1 of 5. Leave Pip's Mill.
[201.8s open] area int_pips_mill -> open
[202.0s open] goal go: guide: Race to checkpoint 1 of 5.
[202.0s open] board cloudhorn
[202.4s int_pips_mill] area open -> int_pips_mill
[202.6s int_pips_mill] goal go: guide: Race to checkpoint 1 of 5. Leave Pip's Mill.
[203.2s open] area int_pips_mill -> open
[203.4s open] goal go: guide: Race to checkpoint 1 of 5.
[203.4s open] board cloudhorn
[203.7s int_pips_mill] area open -> int_pips_mill
[204.0s int_pips_mill] goal go: guide: Race to checkpoint 1 of 5. Leave Pip's Mill.
[204.5s open] area int_pips_mill -> open
[204.8s open] goal go: guide: Race to checkpoint 1 of 5.
[204.8s open] board cloudhorn
[205.1s int_pips_mill] area open -> int_pips_mill
[205.3s int_pips_mill] goal go: guide: Race to checkpoint 1 of 5. Leave Pip's Mill.
[205.8s open] area int_pips_mill -> open
[206.1s open] goal go: guide: Race to checkpoint 1 of 5.
[206.1s open] board cloudhorn
[206.4s int_pips_mill] area open -> int_pips_mill
[206.7s int_pips_mill] goal go: guide: Race to checkpoint 1 of 5. Leave Pip's Mill.
[207.2s open] area int_pips_mill -> open
[207.5s open] goal go: guide: Race to checkpoint 1 of 5.
[207.5s open] board cloudhorn
[207.8s int_pips_mill] area open -> int_pips_mill
[208.1s int_pips_mill] goal go: guide: Race to checkpoint 1 of 5. Leave Pip's Mill.
[208.6s open] area int_pips_mill -> open
[208.8s open] goal go: guide: Race to checkpoint 1 of 5.
[208.8s open] board cloudhorn
[209.2s int_pips_mill] area open -> int_pips_mill
[209.4s int_pips_mill] goal go: guide: Race to checkpoint 1 of 5. Leave Pip's Mill.
[209.6s int_pips_mill] mission a2_wind_road_race failed: Mission failed: Time ran out.
[209.6s int_pips_mill] mission failed: Time ran out.
```

States: states/a2_wind_road_race.json, states/a2_wind_road_race-1.json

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

