# Bot play: Last Light Ice

open world (survival). Game aga5muf6ksydf9gb, job ddw7mumvp6f99e34, play-page seed 744819327, balance {"night_bear.hp":1.5}. Story missions chained in story order, then side missions and activities from their starts. Wall cap 180s per mission.

Plan: a winning path exists (paced search), 20 steps; missions on the plan: scrap_and_driftwood, walls_before_dark, holes_in_the_ice, the_frozen_wreck, a_friend_for_fish, crack_the_ice_wall, into_coil_cave, forge_a_new_coil, raise_the_mast, call_before_dark.

**Headline:** story 10/10 missions passed, the whole chain in one go; side 3/3 passed. Deaths: 0. Traffic: no driven cars sampled.

## Missions

`from`: chain = continued from the mission before; plan = the solver's planned start beside the giver; derived = a side mission started from the first story start that holds what it requires. Stages seen: the stages the bot saw active; a stage missing from a passed mission passed the tick it began (its objective already held).

| mission | kind | from | outcome | sim time / cap | cpu ms | retries | deaths | drove s | stages seen | stuck / note |
|---|---|---|---|---|---|---|---|---|---|---|
| scrap_and_driftwood | story | plan | done | 17.6s / 420s | 774 | 0 | 0 | 0 | 1,2,3 of 3 |  |
| walls_before_dark | story | chain | done | 68.6s / 420s | 1414 | 0 | 0 | 0 | 1,2,3,4 of 4 |  |
| holes_in_the_ice | story | chain | done | 71.6s / 300s | 1548 | 0 | 0 | 0 | 1,2,3,4 of 4 |  |
| the_frozen_wreck | story | chain | done | 83.4s / 300s | 1718 | 0 | 0 | 0 | 1,2,4,5 of 5 |  |
| a_friend_for_fish | story | chain | done | 46.8s / 300s | 1533 | 0 | 0 | 0 | 1,2,3 of 3 |  |
| crack_the_ice_wall | story | chain | done | 55.5s / 360s | 1250 | 0 | 0 | 0 | 1,2,3,4 of 4 |  |
| into_coil_cave | story | chain | done | 36.2s / 300s | 715 | 0 | 0 | 0 | 1,2,3,4,5 of 5 |  |
| forge_a_new_coil | story | chain | done | 177.9s / 420s | 3891 | 0 | 0 | 0 | 1,2,3,4,5 of 5 |  |
| raise_the_mast | story | chain | done | 86s / 300s | 751 | 0 | 0 | 0 | 1,2,3 of 3 |  |
| call_before_dark | finale | chain | done | 217.3s / 420s | 9436 | 0 | 0 | 0 | 1,2,3 of 3 |  |
| a1_lost_journal_pages | side | derived | done | 9.3s / 300s | 362 | 0 | 0 | 0 | 1,2 of 2 |  |
| a2_stalker_watch | activity | derived | done | 1.5s / 240s | 56 | 0 | 0 | 0 | 1,2 of 2 | NOTE: passed in 1.5s of play: check that it is not satisfied before the player does anything |
| a3_ridge_stash | side | derived | done | 54.7s / 300s | 2425 | 0 | 0 | 0 | 1,2 of 2 |  |

## Survival ladder

From a fresh start through the story until every tool tier is held: **done** after 18.5s (615 ms wall). Tiers salvage_pick; reached salvage_pick at 18.5s; missions passed on the way: none.

## Each mission

### Scrap and Driftwood (scrap_and_driftwood, story): done

| stage | began at s | instruction | retries |
|---|---|---|---|
| 1/3 | 0.1 | Chop 4 Driftwood on Wreck Shore. Leave Tomas's Sled Shop. | 0 |
| 2/3 | 3.7 | Mine 3 Scrap Metal on Wreck Shore. | 0 |
| 3/3 | 14.8 | Place the Workbench at Camp Clearing. | 0 |

States: states/scrap_and_driftwood.json, states/scrap_and_driftwood-1.json, states/scrap_and_driftwood-2.json, states/scrap_and_driftwood-3.json

### Walls Before Dark (walls_before_dark, story): done

| stage | began at s | instruction | retries |
|---|---|---|---|
| 1/4 | 5.1 | Chop 6 Driftwood on Wreck Shore. Leave Tomas's Sled Shop. | 0 |
| 2/4 | 9.2 | Place 4 Plank Walls at Camp Clearing. | 0 |
| 3/4 | 22.6 | Place 2 Torches at Camp Clearing. | 0 |
| 4/4 | 28.4 | Survive for 40 seconds. | 0 |

States: states/walls_before_dark.json, states/walls_before_dark-1.json, states/walls_before_dark-2.json, states/walls_before_dark-3.json, states/walls_before_dark-4.json

### Holes in the Ice (holes_in_the_ice, story): done

| stage | began at s | instruction | retries |
|---|---|---|---|
| 1/4 | 5.2 | Reach the Fishing Holes in the Drift Fields. Leave Tomas's Sled Shop. | 0 |
| 2/4 | 34 | Defeat 2 Ice Stalkers in the Drift Fields (0 of 2). | 0 |
| 3/4 | 35 | Collect 3 Seal Meat (1 of 3). Collect 2 more Seal Meat. 1 is in the Drift Fields. | 0 |
| 4/4 | 46.2 | Talk to Tomas Hale in Tomas's Sled Shop on Wreck Shore. | 0 |

States: states/holes_in_the_ice.json, states/holes_in_the_ice-1.json, states/holes_in_the_ice-2.json, states/holes_in_the_ice-3.json, states/holes_in_the_ice-4.json

### The Frozen Wreck (the_frozen_wreck, story): done

| stage | began at s | instruction | retries |
|---|---|---|---|
| 1/5 | 0.2 | Reach the Frozen Wreck in the Drift Fields. Leave Tomas's Sled Shop. | 0 |
| 2/5 | 39.2 | Talk to Brann in the Frozen Wreck in the Drift Fields. | 0 |
| 4/5 | 40.7 | Reach Camp Clearing on Wreck Shore. Leave the Frozen Wreck. | 0 |
| 5/5 | 77.6 | Talk to Tomas Hale in Tomas's Sled Shop on Wreck Shore. | 0 |

Stages never seen active: 3 (each passed the tick it began: its objective already held).

States: states/the_frozen_wreck.json, states/the_frozen_wreck-1.json, states/the_frozen_wreck-2.json, states/the_frozen_wreck-4.json, states/the_frozen_wreck-5.json

### A Friend for Fish (a_friend_for_fish, story): done

| stage | began at s | instruction | retries |
|---|---|---|---|
| 1/3 | 18.1 | Reach the Frozen Wreck in the Drift Fields. | 0 |
| 2/3 | 30.1 | Tame a Musk Ox in the Drift Fields: feed it Snow Berries 2 times. | 0 |
| 3/3 | 45.8 | Talk to Sela at the Fishing Holes in the Drift Fields. | 0 |

States: states/a_friend_for_fish.json, states/a_friend_for_fish-1.json, states/a_friend_for_fish-2.json, states/a_friend_for_fish-3.json

### Crack the Ice Wall (crack_the_ice_wall, story): done

| stage | began at s | instruction | retries |
|---|---|---|---|
| 1/4 | 17.5 | Mine 4 Scrap Metal on Wreck Shore. Leave Tomas's Sled Shop. | 0 |
| 2/4 | 20.7 | Make a Salvage Pick at your Workbench. You need 2 more Planks. | 0 |
| 3/4 | 25.2 | Reach the Ice Wall Gate in the Crevasse Hills. | 0 |
| 4/4 | 52.2 | Defeat 3 Tusk Chargers in the Crevasse Hills (0 of 3). | 0 |

States: states/crack_the_ice_wall.json, states/crack_the_ice_wall-1.json, states/crack_the_ice_wall-2.json, states/crack_the_ice_wall-3.json, states/crack_the_ice_wall-4.json

### Into Coil Cave (into_coil_cave, story): done

| stage | began at s | instruction | retries |
|---|---|---|---|
| 1/5 | 0.2 | Talk to Gus at the Ice Wall Gate in the Crevasse Hills. | 0 |
| 2/5 | 0.4 | Defeat 2 Snow Lurkers in the Crevasse Hills (0 of 2). | 0 |
| 3/5 | 17.4 | Reach Coil Cave in the Crevasse Hills. | 0 |
| 4/5 | 35.1 | Talk to Mika at Coil Cave in the Crevasse Hills. | 0 |
| 5/5 | 35.1 | Defeat 2 Ice Stalkers in the Crevasse Hills (0 of 2). | 0 |

States: states/into_coil_cave.json, states/into_coil_cave-1.json, states/into_coil_cave-2.json, states/into_coil_cave-3.json, states/into_coil_cave-4.json, states/into_coil_cave-5.json

### Forge a New Coil (forge_a_new_coil, story): done

| stage | began at s | instruction | retries |
|---|---|---|---|
| 1/5 | 2.9 | Take Mika to Camp Clearing on Wreck Shore. | 0 |
| 2/5 | 45.9 | Mine 6 Copper Ore in the Crevasse Hills. | 0 |
| 3/5 | 134.1 | Mine 4 Iron Ore in the Crevasse Hills. | 0 |
| 4/5 | 134.7 | Make the Mast Coil at your Scrap Furnace. You need 3 more Copper Ingots. | 0 |
| 5/5 | 174 | Talk to Mika at Coil Cave in the Crevasse Hills. | 0 |

States: states/forge_a_new_coil.json, states/forge_a_new_coil-1.json, states/forge_a_new_coil-2.json, states/forge_a_new_coil-3.json, states/forge_a_new_coil-4.json, states/forge_a_new_coil-5.json

### Raise the Mast (raise_the_mast, story): done

| stage | began at s | instruction | retries |
|---|---|---|---|
| 1/3 | 62.2 | Defeat 3 Ice Spitters on Mast Ridge (0 of 3). | 0 |
| 2/3 | 77 | Reach Radio Mast on Mast Ridge. | 0 |
| 3/3 | 85.5 | Talk to Radio Voice at Radio Mast on Mast Ridge. | 0 |

States: states/raise_the_mast.json, states/raise_the_mast-1.json, states/raise_the_mast-2.json, states/raise_the_mast-3.json

### Call Before Dark (call_before_dark, finale): done

| stage | began at s | instruction | retries |
|---|---|---|---|
| 1/3 | 0.1 | Reach Beacon Hollow in the south of Storm Peak. Its entrance is on Mast Ridge. | 0 |
| 2/3 | 147 | Defeat the Night Bear at Storm Peak. | 0 |
| 3/3 | 195.8 | Talk to Radio Voice at Radio Mast on Mast Ridge. Go back outside. | 0 |

States: states/call_before_dark.json, states/call_before_dark-1.json, states/call_before_dark-2.json

### Lost Journal Pages (a1_lost_journal_pages, side): done

| stage | began at s | instruction | retries |
|---|---|---|---|
| 1/2 | 0 | Pick up the Old Journal Page on Wreck Shore (0 of 2). | 0 |
| 2/2 | 5.2 | Reach Camp Clearing on Wreck Shore. | 0 |

States: states/a1_lost_journal_pages.json, states/a1_lost_journal_pages-1.json, states/a1_lost_journal_pages-2.json

### Stalker Watch (a2_stalker_watch, activity): done

Note: passed in 1.5s of play: check that it is not satisfied before the player does anything.

| stage | began at s | instruction | retries |
|---|---|---|---|
| 1/2 | 0.1 | Defeat 3 Ice Stalkers in the Drift Fields (0 of 3). | 0 |
| 2/2 | 1.4 | Talk to Sela at the Fishing Holes in the Drift Fields. | 0 |

States: states/a2_stalker_watch.json, states/a2_stalker_watch-1.json, states/a2_stalker_watch-2.json

### Ridge Stash (a3_ridge_stash, side): done

| stage | began at s | instruction | retries |
|---|---|---|---|
| 1/2 | 0 | Pick up the Old Journal Page on Mast Ridge. | 0 |
| 2/2 | 5.1 | Collect 2 Seal Meat (0 of 2). Collect 2 more Seal Meat. 1 is on Mast Ridge. | 0 |

States: states/a3_ridge_stash.json, states/a3_ridge_stash-1.json, states/a3_ridge_stash-2.json

## Loading a state in the real player

See the header of scripts/study/botplay.ts. In short, on the game's play page:

```
const p = document.querySelector('[data-gen-player]').__genPlayer;
const st = /* states/<file>.json */;
p.sim.load(st.sim);
p.loaded();
```

