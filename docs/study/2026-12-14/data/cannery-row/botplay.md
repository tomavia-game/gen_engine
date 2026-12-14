# Bot play: Fog and Rye

open world (city). Game 4i84b8mgvg9kd665, job v68c3j2nter745s9, play-page seed 735423814, balance {"victor_krall.hp":1.34,"victor_krall.damage":0.32}. Story missions chained in story order, then side missions and activities from their starts. Wall cap 180s per mission.

Plan: a winning path exists (paced search, incomplete), 17 steps; missions on the plan: kralls_beer_truck, hot_crates, ikes_back_room, guns_on_the_pier, the_bookkeeper, doyle_warehouse, smoke_at_the_depot, sals_price, top_of_the_smokestack, king_of_the_cannery.

**Headline:** story 10/10 missions passed, the whole chain in one go; side 3/3 passed. Deaths: 0. Traffic: 77% of 1509 driven-car samples moving.

## Missions

`from`: chain = continued from the mission before; plan = the solver's planned start beside the giver; derived = a side mission started from the first story start that holds what it requires. Stages seen: the stages the bot saw active; a stage missing from a passed mission passed the tick it began (its objective already held).

| mission | kind | from | outcome | sim time / cap | cpu ms | retries | deaths | drove s | stages seen | stuck / note |
|---|---|---|---|---|---|---|---|---|---|---|
| kralls_beer_truck | story | plan | done | 17s / 300s | 1537 | 0 | 0 | 14.5 | 1,2 of 2 |  |
| hot_crates | story | chain | done | 52.3s / 300s | 1466 | 0 | 0 | 0.8 | 1,2,3 of 4 |  |
| ikes_back_room | story | chain | done | 13.7s / 300s | 350 | 0 | 0 | 0 | 3 of 4 |  |
| guns_on_the_pier | story | chain | done | 35.1s / 300s | 2267 | 0 | 0 | 0 | 2,3,4 of 4 |  |
| the_bookkeeper | story | chain | done | 64.7s / 300s | 2285 | 0 | 0 | 11.3 | 1,2,3 of 3 |  |
| doyle_warehouse | story | chain | done | 33.5s / 300s | 745 | 0 | 0 | 16.9 | 2 of 2 |  |
| smoke_at_the_depot | story | chain | done | 156.8s / 300s | 4627 | 0 | 0 | 20.5 | 1,3,4 of 4 |  |
| sals_price | story | chain | done | 10.9s / 300s | 211 | 0 | 0 | 6.1 | 1 of 3 |  |
| top_of_the_smokestack | story | chain | done | 63.8s / 300s | 1834 | 0 | 0 | 39.2 | 1,2,3,4 of 4 |  |
| king_of_the_cannery | finale | chain | done | 175.4s / 420s | 9965 | 0 | 0 | 0 | 1,2 of 4 |  |
| a1_flask_hunt | side | derived | done | 27.9s / 300s | 1237 | 0 | 0 | 0 | 1,2 of 2 |  |
| a2_pier_row_bounty | side | derived | done | 4s / 300s | 152 | 0 | 0 | 0 | 1 of 2 | NOTE: passed in 4s of play: check that it is not satisfied before the player does anything |
| a3_bank_row_sprint | activity | derived | done | 5.8s / 240s | 305 | 0 | 0 | 5.1 | 1 of 1 |  |

## Escape probes

| stars | outrun only | outcome | seconds | stuck |
|---|---|---|---|---|
| 3 | false | done | 38 |  |
| 5 | false | done | 90 |  |

## Each mission

### Krall's Beer Truck (kralls_beer_truck, story): done

| stage | began at s | instruction | retries |
|---|---|---|---|
| 1/2 | 0.1 | Steal the Beer Truck at Blue Anchor Bar in Fishtown. Leave Blue Anchor Bar. | 0 |
| 2/2 | 9.8 | Drive to Blue Anchor Bar in Fishtown. | 0 |

States: states/kralls_beer_truck.json, states/kralls_beer_truck-1.json, states/kralls_beer_truck-2.json

### Hot Crates (hot_crates, story): done

| stage | began at s | instruction | retries |
|---|---|---|---|
| 1/4 | 2.7 | Collect 4 Liquor Crates (0 of 4). Go to Blue Anchor Bar for the Liquor Crate. Leave Blue Anchor Bar. | 0 |
| 2/4 | 4.6 | Bring 4 Liquor Crates to Rosa Vance in the Velvet Room in Bank Row (0 of 4). | 0 |
| 3/4 | 14.3 | Lose the Harbour Police: get out of sight and leave the search circle. | 0 |

Stages never seen active: 4 (each passed the tick it began: its objective already held).

States: states/hot_crates.json, states/hot_crates-1.json, states/hot_crates-2.json, states/hot_crates-3.json

### Ike's Back Room (ikes_back_room, story): done

| stage | began at s | instruction | retries |
|---|---|---|---|
| 3/4 | 9.9 | Defeat 3 Krall Gunmen in Pier Row (0 of 3). Leave Ike's Pawn. | 0 |

Stages never seen active: 1, 2, 4 (each passed the tick it began: its objective already held).

States: states/ikes_back_room.json, states/ikes_back_room-3.json

### Guns on the Pier (guns_on_the_pier, story): done

| stage | began at s | instruction | retries |
|---|---|---|---|
| 2/4 | 19.9 | Reach Pier Nine Crane in Pier Row. | 0 |
| 3/4 | 30.2 | Defeat 4 Krall Gunmen in Pier Row (0 of 4). | 0 |
| 4/4 | 32.8 | Defeat 2 Krall Bruisers in Pier Row (0 of 2). | 0 |

Stages never seen active: 1 (each passed the tick it began: its objective already held).

States: states/guns_on_the_pier.json, states/guns_on_the_pier-2.json, states/guns_on_the_pier-3.json, states/guns_on_the_pier-4.json

### The Bookkeeper (the_bookkeeper, story): done

| stage | began at s | instruction | retries |
|---|---|---|---|
| 1/3 | 14.5 | Wreck the Black Roadster before it reaches Doyle Warehouse in Pier Row. | 0 |
| 2/3 | 39.2 | Defeat 3 Krall Gunmen in Pier Row (0 of 3). | 0 |
| 3/3 | 42.8 | Lose the Harbour Police: get out of sight and leave the search circle. | 0 |

States: states/the_bookkeeper.json, states/the_bookkeeper-1.json, states/the_bookkeeper-2.json, states/the_bookkeeper-3.json

### Doyle Warehouse (doyle_warehouse, story): done

| stage | began at s | instruction | retries |
|---|---|---|---|
| 2/2 | 14.2 | Buy Doyle Warehouse in Pier Row for 400 dollars. Leave Blue Anchor Bar. | 0 |

Stages never seen active: 1 (each passed the tick it began: its objective already held).

States: states/doyle_warehouse.json, states/doyle_warehouse-2.json

### Smoke at the Depot (smoke_at_the_depot, story): done

| stage | began at s | instruction | retries |
|---|---|---|---|
| 1/4 | 9.5 | Reach the Tar Yards. Leave Doyle Flat. | 0 |
| 3/4 | 44.8 | Smash 3 Krall Stashes in Doyle Warehouse in Pier Row (0 of 3). | 0 |
| 4/4 | 94.4 | Get out of sight of the Krall Outfit. | 0 |

Stages never seen active: 2 (each passed the tick it began: its objective already held).

States: states/smoke_at_the_depot.json, states/smoke_at_the_depot-1.json, states/smoke_at_the_depot-3.json, states/smoke_at_the_depot-4.json

### Sal's Price (sals_price, story): done

| stage | began at s | instruction | retries |
|---|---|---|---|
| 1/3 | 2.4 | Drive to Moreno Boathouse in Pier Row. Get in a vehicle first. | 0 |

Stages never seen active: 2, 3 (each passed the tick it began: its objective already held).

States: states/sals_price.json, states/sals_price-1.json

### Top of the Smokestack (top_of_the_smokestack, story): done

| stage | began at s | instruction | retries |
|---|---|---|---|
| 1/4 | 14.2 | Reach Smokestack Ladder in the Tar Yards. Leave Doyle Flat. | 0 |
| 2/4 | 59.2 | Defeat 4 Krall Gunmen in the Tar Yards (0 of 4). | 0 |
| 3/4 | 61.8 | Defeat a Krall Bruiser in the Tar Yards. | 0 |
| 4/4 | 63.2 | Pick up the Cannery Key in the Tar Yards. | 0 |

States: states/top_of_the_smokestack.json, states/top_of_the_smokestack-1.json, states/top_of_the_smokestack-2.json, states/top_of_the_smokestack-3.json, states/top_of_the_smokestack-4.json

### King of the Cannery (king_of_the_cannery, finale): done

| stage | began at s | instruction | retries |
|---|---|---|---|
| 1/4 | 42.7 | Reach Krall Cannery. Leave Blue Anchor Bar. | 0 |
| 2/4 | 80.9 | Defeat every enemy in Krall Cannery (8 left). | 0 |

Stages never seen active: 3, 4 (each passed the tick it began: its objective already held).

States: states/king_of_the_cannery.json, states/king_of_the_cannery-1.json, states/king_of_the_cannery-2.json

### Flask Hunt (a1_flask_hunt, side): done

| stage | began at s | instruction | retries |
|---|---|---|---|
| 1/2 | 0 | Search the hidden stash in Fishtown (0 of 3). Its entrance is in Fishtown. | 0 |
| 2/2 | 15.3 | Talk to Ike Lunt in Ike's Pawn in Fishtown. | 0 |

States: states/a1_flask_hunt.json, states/a1_flask_hunt-1.json, states/a1_flask_hunt-2.json

### Pier Row Bounty (a2_pier_row_bounty, side): done

Note: passed in 4s of play: check that it is not satisfied before the player does anything.

| stage | began at s | instruction | retries |
|---|---|---|---|
| 1/2 | 0.1 | Defeat 3 Krall Bruisers in Pier Row (0 of 3). | 0 |

Stages never seen active: 2 (each passed the tick it began: its objective already held).

States: states/a2_pier_row_bounty.json, states/a2_pier_row_bounty-1.json

### Bank Row Sprint (a3_bank_row_sprint, activity): done

| stage | began at s | instruction | retries |
|---|---|---|---|
| 1/1 | 0 | Race to checkpoint 1 of 6. | 0 |

States: states/a3_bank_row_sprint.json, states/a3_bank_row_sprint-1.json

## Loading a state in the real player

See the header of scripts/study/botplay.ts. In short, on the game's play page:

```
const p = document.querySelector('[data-gen-player]').__genPlayer;
const st = /* states/<file>.json */;
p.sim.load(st.sim);
p.loaded();
```

