# Bot play: Fog and Rye

open world (city). Game rpcrzhsdpczbrktn, job uzptxxbh496mccvr, play-page seed 1511842571, balance {"silas_crane.hp":0.68,"silas_crane.damage":0.5}. Story missions chained in story order, then side missions and activities from their starts. Wall cap 180s per mission.

Plan: a winning path exists (paced search), 17 steps; missions on the plan: borrowed_truck, rye_to_pier_six, the_foghorn_tower, pier_six_shootout, the_captains_price, runner_on_bank_hill, harlan_warehouse, tail_the_bookkeeper, burn_the_stills, king_of_the_cannery.

**Headline:** story 10/10 missions passed, the whole chain in one go; side 3/3 passed. Deaths: 0. Traffic: 68% of 2392 driven-car samples moving.

## Missions

`from`: chain = continued from the mission before; plan = the solver's planned start beside the giver; derived = a side mission started from the first story start that holds what it requires. Stages seen: the stages the bot saw active; a stage missing from a passed mission passed the tick it began (its objective already held).

| mission | kind | from | outcome | sim time / cap | cpu ms | retries | deaths | drove s | stages seen | stuck / note |
|---|---|---|---|---|---|---|---|---|---|---|
| borrowed_truck | story | plan | done | 25.4s / 300s | 1438 | 0 | 0 | 7.4 | 1,2,3 of 3 |  |
| rye_to_pier_six | story | chain | done | 30.8s / 300s | 2134 | 0 | 0 | 14.8 | 1,2,3 of 3 |  |
| the_foghorn_tower | story | chain | done | 30.6s / 300s | 1498 | 0 | 0 | 0 | 1,2,3 of 3 |  |
| pier_six_shootout | story | chain | done | 13.2s / 300s | 502 | 0 | 0 | 0 | 1,2 of 2 |  |
| the_captains_price | story | chain | done | 24.7s / 300s | 606 | 0 | 0 | 0 | 1,2 of 2 |  |
| runner_on_bank_hill | story | chain | done | 101.7s / 300s | 2694 | 0 | 0 | 41 | 1,2,3,4 of 4 |  |
| harlan_warehouse | story | chain | done | 162.7s / 300s | 5486 | 0 | 0 | 109.2 | 1,2,3 of 3 |  |
| tail_the_bookkeeper | story | chain | done | 101.4s / 300s | 3781 | 0 | 0 | 33.5 | 1,2,3,4,5 of 5 |  |
| burn_the_stills | story | chain | done | 44s / 300s | 1334 | 0 | 0 | 0 | 1,2,3 of 3 |  |
| king_of_the_cannery | finale | chain | done | 166.6s / 420s | 7862 | 0 | 0 | 0 | 1 of 2 |  |
| a1_bottle_cap_hunt | activity | derived | done | 111.1s / 240s | 4246 | 0 | 0 | 5.7 | 1,2 of 2 |  |
| a2_bounty_board | activity | derived | done | 8.1s / 240s | 227 | 0 | 0 | 0 | 1,2 of 2 |  |
| a3_crane_payroll | activity | derived | done | 23.9s / 240s | 525 | 0 | 0 | 16.5 | 1,2 of 2 |  |

## Escape probes

| stars | outrun only | outcome | seconds | stuck |
|---|---|---|---|---|
| 3 | false | done | 38 |  |

## Each mission

### Borrowed Truck (borrowed_truck, story): done

| stage | began at s | instruction | retries |
|---|---|---|---|
| 1/3 | 0.1 | Steal the Liquor Truck at Lamp Tavern in Tallow Row. Leave Lamp Tavern. | 0 |
| 2/3 | 9.8 | Lose the Harbour Police: get out of sight and leave the search circle. | 0 |
| 3/3 | 19.6 | Talk to Ma Dolan in Lamp Tavern in Tallow Row. Leave Iggy's Pawn Shop. | 0 |

States: states/borrowed_truck.json, states/borrowed_truck-1.json, states/borrowed_truck-2.json, states/borrowed_truck-3.json

### Rye to Pier Six (rye_to_pier_six, story): done

| stage | began at s | instruction | retries |
|---|---|---|---|
| 1/3 | 0.1 | Collect 3 Liquor Crates (0 of 3). Go to Lamp Tavern for the Liquor Crate. Leave Lamp Tavern. | 0 |
| 2/3 | 1.8 | Defeat 2 Crane Torpedos on the Gull Wharf (0 of 2). | 0 |
| 3/3 | 19.4 | Lose the Harbour Police: get out of sight and leave the search circle. | 0 |

States: states/rye_to_pier_six.json, states/rye_to_pier_six-1.json, states/rye_to_pier_six-2.json, states/rye_to_pier_six-3.json

### The Foghorn Tower (the_foghorn_tower, story): done

| stage | began at s | instruction | retries |
|---|---|---|---|
| 1/3 | 17.6 | Reach the Foghorn Tower on the Gull Wharf. | 0 |
| 2/3 | 21.8 | Talk to Nell Vance at Pier Six on the Gull Wharf. | 0 |
| 3/3 | 26 | Defeat 2 Crane Bruisers on the Gull Wharf (0 of 2). | 0 |

States: states/the_foghorn_tower.json, states/the_foghorn_tower-1.json, states/the_foghorn_tower-2.json, states/the_foghorn_tower-3.json

### Pier Six Shootout (pier_six_shootout, story): done

| stage | began at s | instruction | retries |
|---|---|---|---|
| 1/2 | 4.7 | Defeat 4 Crane Torpedos on the Gull Wharf (0 of 4). | 0 |
| 2/2 | 9.9 | Defeat 2 Crane Bruisers on the Gull Wharf (0 of 2). | 0 |

States: states/pier_six_shootout.json, states/pier_six_shootout-1.json, states/pier_six_shootout-2.json

### The Captain's Price (the_captains_price, story): done

| stage | began at s | instruction | retries |
|---|---|---|---|
| 1/2 | 18.6 | Reach the Grand Hotel in Bank Hill. Leave the Bank Hill Station. | 0 |
| 2/2 | 23.3 | Talk to Lefty Moss in the Grand Hotel in Bank Hill. | 0 |

States: states/the_captains_price.json, states/the_captains_price-1.json, states/the_captains_price-2.json

### Runner on Bank Hill (runner_on_bank_hill, story): done

| stage | began at s | instruction | retries |
|---|---|---|---|
| 1/4 | 0.1 | Reach Union Bank in Bank Hill. Leave the Grand Hotel. | 0 |
| 2/4 | 62.3 | Wreck the Courier Motorcycle before it reaches the Bank Hill Station in Bank Hill. | 0 |
| 3/4 | 65.8 | Defeat 3 Riot Cops in Bank Hill (0 of 3). | 0 |
| 4/4 | 81.8 | Lose the Harbour Police: get out of sight and leave the search circle. | 0 |

States: states/runner_on_bank_hill.json, states/runner_on_bank_hill-1.json, states/runner_on_bank_hill-2.json, states/runner_on_bank_hill-3.json, states/runner_on_bank_hill-4.json

### Harlan Warehouse (harlan_warehouse, story): done

| stage | began at s | instruction | retries |
|---|---|---|---|
| 1/3 | 21.6 | Reach Harlan Warehouse on the Gull Wharf. | 0 |
| 2/3 | 27.4 | Earn 140 more dollars with Night Fares at Night Fares in Tallow Row. | 0 |
| 3/3 | 136.8 | Talk to Nell Vance at Pier Six on the Gull Wharf. | 0 |

States: states/harlan_warehouse.json, states/harlan_warehouse-1.json, states/harlan_warehouse-2.json, states/harlan_warehouse-3.json

### Tail the Bookkeeper (tail_the_bookkeeper, story): done

| stage | began at s | instruction | retries |
|---|---|---|---|
| 1/5 | 0.1 | Reach the Cannery Flats. | 0 |
| 2/5 | 36.9 | Follow Otis Pike to Rail Yard in the Cannery Flats without being seen. | 0 |
| 3/5 | 56.8 | Defeat 3 Crane Torpedos in the Cannery Flats (0 of 3). | 0 |
| 4/5 | 60.5 | Talk to Ma Dolan in Lamp Tavern in Tallow Row. | 0 |
| 5/5 | 97.4 | Talk to Nell Vance at Pier Six on the Gull Wharf. Leave Lamp Tavern. | 0 |

States: states/tail_the_bookkeeper.json, states/tail_the_bookkeeper-1.json, states/tail_the_bookkeeper-2.json, states/tail_the_bookkeeper-3.json, states/tail_the_bookkeeper-4.json, states/tail_the_bookkeeper-5.json

### Burn the Stills (burn_the_stills, story): done

| stage | began at s | instruction | retries |
|---|---|---|---|
| 1/3 | 3.7 | Reach the Crane Stills in the Cannery Flats. Leave Lamp Tavern. | 0 |
| 2/3 | 36.1 | Defeat 3 Bottle Boys in the Cannery Flats (0 of 3). | 0 |
| 3/3 | 38.5 | Smash 4 Crane Stills at the Crane Stills in the Cannery Flats (0 of 4). | 0 |

States: states/burn_the_stills.json, states/burn_the_stills-1.json, states/burn_the_stills-2.json, states/burn_the_stills-3.json

### King of the Cannery (king_of_the_cannery, finale): done

| stage | began at s | instruction | retries |
|---|---|---|---|
| 1/2 | 13.2 | Defeat every enemy in Crane Cannery. Its entrance is in the Cannery Flats. | 0 |

Stages never seen active: 2 (each passed the tick it began: its objective already held).

States: states/king_of_the_cannery.json, states/king_of_the_cannery-1.json

### Bottle Cap Hunt (a1_bottle_cap_hunt, activity): done

| stage | began at s | instruction | retries |
|---|---|---|---|
| 1/2 | 0.1 | Search the hidden stash in Bank Hill (0 of 3). Leave Iggy's Pawn Shop. | 0 |
| 2/2 | 20.6 | Bring 3 Brass Bottle Caps to Iggy Sloane in Iggy's Pawn Shop in Tallow Row (0 of 3). Go back outside. | 0 |

States: states/a1_bottle_cap_hunt.json, states/a1_bottle_cap_hunt-1.json, states/a1_bottle_cap_hunt-2.json

### Bounty Board (a2_bounty_board, activity): done

| stage | began at s | instruction | retries |
|---|---|---|---|
| 1/2 | 0.1 | Defeat 4 Crane Torpedos on the Gull Wharf (0 of 4). | 0 |
| 2/2 | 7.8 | Talk to Nell Vance at Pier Six on the Gull Wharf. | 0 |

States: states/a2_bounty_board.json, states/a2_bounty_board-1.json, states/a2_bounty_board-2.json

### Crane Payroll (a3_crane_payroll, activity): done

| stage | began at s | instruction | retries |
|---|---|---|---|
| 1/2 | 0 | Steal the Liquor Truck at the Crane Stills in the Cannery Flats. | 0 |
| 2/2 | 23.9 | Get out of sight of the Crane Gang. | 0 |

States: states/a3_crane_payroll.json, states/a3_crane_payroll-1.json, states/a3_crane_payroll-2.json

## Loading a state in the real player

See the header of scripts/study/botplay.ts. In short, on the game's play page:

```
const p = document.querySelector('[data-gen-player]').__genPlayer;
const st = /* states/<file>.json */;
p.sim.load(st.sim);
p.loaded();
```

