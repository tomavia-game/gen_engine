# Bot play: Fog and Rye

open world (city). Game 4i84b8mgvg9kd665, job v68c3j2nter745s9, play-page seed 735423814, balance {"victor_krall.hp":1.34,"victor_krall.damage":0.32}. Story missions chained in story order, then side missions and activities from their starts. Wall cap 180s per mission.

Plan: a winning path exists (paced search, incomplete), 17 steps; missions on the plan: kralls_beer_truck, hot_crates, ikes_back_room, guns_on_the_pier, the_bookkeeper, doyle_warehouse, smoke_at_the_depot, sals_price, top_of_the_smokestack, king_of_the_cannery.

**Headline:** story 9/10 missions passed; the chain first broke at king_of_the_cannery (won); side 3/3 passed. Deaths: 0. Traffic: 79% of 1832 driven-car samples moving.

## Missions

`from`: chain = continued from the mission before; plan = the solver's planned start beside the giver; derived = a side mission started from the first story start that holds what it requires. Stages seen: the stages the bot saw active; a stage missing from a passed mission passed the tick it began (its objective already held).

| mission | kind | from | outcome | sim time / cap | cpu ms | retries | deaths | drove s | stages seen | stuck / note |
|---|---|---|---|---|---|---|---|---|---|---|
| kralls_beer_truck | story | plan | done | 15.9s / 300s | 1615 | 0 | 0 | 13.4 | 1,2 of 2 |  |
| hot_crates | story | chain | done | 52.4s / 300s | 1622 | 0 | 0 | 0.8 | 1,2,3,4 of 4 |  |
| ikes_back_room | story | chain | done | 20.4s / 300s | 888 | 0 | 0 | 0 | 2,3,4 of 4 |  |
| guns_on_the_pier | story | chain | done | 41s / 300s | 2406 | 0 | 0 | 0 | 1,2,3,4 of 4 |  |
| the_bookkeeper | story | chain | done | 60s / 300s | 3016 | 0 | 0 | 12.1 | 1,2,3 of 3 |  |
| doyle_warehouse | story | chain | done | 29.1s / 300s | 1545 | 0 | 0 | 0 | 1,2 of 2 |  |
| smoke_at_the_depot | story | chain | done | 139.2s / 300s | 3682 | 0 | 0 | 13.9 | 1,2,3,4 of 4 |  |
| sals_price | story | chain | done | 11.6s / 300s | 213 | 0 | 0 | 6.3 | 1,2,3 of 3 |  |
| top_of_the_smokestack | story | chain | done | 71.8s / 300s | 2234 | 0 | 0 | 44.6 | 1,2,3,4 of 4 |  |
| king_of_the_cannery | finale | chain | won | 154.3s / 420s | 8238 | 0 | 0 | 0 | 1,2,3 of 4 |  |
| king_of_the_cannery (replay) | finale | plan | won | 127.9s / 420s | 5726 | 0 | 0 | 0 | 1,2,3 of 4 |  |
| a1_flask_hunt | side | derived | done | 27.8s / 300s | 650 | 0 | 0 | 0 | 1,2 of 2 |  |
| a2_pier_row_bounty | side | derived | done | 4.2s / 300s | 95 | 0 | 0 | 0 | 1,2 of 2 | NOTE: passed in 4.2s of play: check that it is not satisfied before the player does anything |
| a3_bank_row_sprint | activity | derived | done | 5.6s / 240s | 266 | 0 | 0 | 4.9 | 1 of 1 |  |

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
| 2/2 | 9.3 | Drive to Blue Anchor Bar in Fishtown. | 0 |

States: states/kralls_beer_truck.json, states/kralls_beer_truck-1.json, states/kralls_beer_truck-2.json

### Hot Crates (hot_crates, story): done

| stage | began at s | instruction | retries |
|---|---|---|---|
| 1/4 | 2.7 | Collect 4 Liquor Crates (0 of 4). Go to Blue Anchor Bar for the Liquor Crate. Leave Blue Anchor Bar. | 0 |
| 2/4 | 4.6 | Bring 4 Liquor Crates to Rosa Vance in the Velvet Room in Bank Row (0 of 4). | 0 |
| 3/4 | 14.3 | Lose the Harbour Police: get out of sight and leave the search circle. | 0 |
| 4/4 | 52.3 | Talk to Rosa Vance in the Velvet Room in Bank Row. | 0 |

States: states/hot_crates.json, states/hot_crates-1.json, states/hot_crates-2.json, states/hot_crates-3.json, states/hot_crates-4.json

### Ike's Back Room (ikes_back_room, story): done

| stage | began at s | instruction | retries |
|---|---|---|---|
| 2/4 | 9.9 | Talk to Ike Lunt in Ike's Pawn in Fishtown. | 0 |
| 3/4 | 10.3 | Defeat 3 Krall Gunmen in Pier Row (0 of 3). Leave Ike's Pawn. | 0 |
| 4/4 | 15.4 | Reach Blue Anchor Bar in Fishtown. | 0 |

Stages never seen active: 1 (each passed the tick it began: its objective already held).

States: states/ikes_back_room.json, states/ikes_back_room-2.json, states/ikes_back_room-3.json, states/ikes_back_room-4.json

### Guns on the Pier (guns_on_the_pier, story): done

| stage | began at s | instruction | retries |
|---|---|---|---|
| 1/4 | 26.8 | Talk to Sal Moreno at the Moreno Boathouse in Pier Row. | 0 |
| 2/4 | 27.2 | Reach Pier Nine Crane in Pier Row. | 0 |
| 3/4 | 36.8 | Defeat 4 Krall Gunmen in Pier Row (0 of 4). | 0 |
| 4/4 | 38.3 | Defeat 2 Krall Bruisers in Pier Row (0 of 2). | 0 |

States: states/guns_on_the_pier.json, states/guns_on_the_pier-1.json, states/guns_on_the_pier-2.json, states/guns_on_the_pier-3.json, states/guns_on_the_pier-4.json

### The Bookkeeper (the_bookkeeper, story): done

| stage | began at s | instruction | retries |
|---|---|---|---|
| 1/3 | 14.1 | Wreck the Black Roadster before it reaches Doyle Warehouse in Pier Row. | 0 |
| 2/3 | 39.5 | Defeat 3 Krall Gunmen in Pier Row (0 of 3). | 0 |
| 3/3 | 42.3 | Lose the Harbour Police: get out of sight and leave the search circle. | 0 |

States: states/the_bookkeeper.json, states/the_bookkeeper-1.json, states/the_bookkeeper-2.json, states/the_bookkeeper-3.json

### Doyle Warehouse (doyle_warehouse, story): done

| stage | began at s | instruction | retries |
|---|---|---|---|
| 1/2 | 15.8 | Reach Doyle Warehouse in Pier Row. Leave Blue Anchor Bar. | 0 |
| 2/2 | 29.1 | Buy Doyle Warehouse in Pier Row for 400 dollars. | 0 |

States: states/doyle_warehouse.json, states/doyle_warehouse-1.json, states/doyle_warehouse-2.json

### Smoke at the Depot (smoke_at_the_depot, story): done

| stage | began at s | instruction | retries |
|---|---|---|---|
| 1/4 | 9 | Reach the Tar Yards. Leave Doyle Flat. | 0 |
| 2/4 | 40.1 | Talk to Tommy Shea in Doyle Flat in Fishtown. | 0 |
| 3/4 | 66.8 | Smash 3 Krall Stashes in Doyle Warehouse in Pier Row (0 of 3). Leave Doyle Flat. | 0 |
| 4/4 | 78.4 | Get out of sight of the Krall Outfit. | 0 |

States: states/smoke_at_the_depot.json, states/smoke_at_the_depot-1.json, states/smoke_at_the_depot-2.json, states/smoke_at_the_depot-3.json, states/smoke_at_the_depot-4.json

### Sal's Price (sals_price, story): done

| stage | began at s | instruction | retries |
|---|---|---|---|
| 1/3 | 2.3 | Drive to the Moreno Boathouse in Pier Row. Get in a vehicle first. | 0 |
| 2/3 | 10.5 | Talk to Sal Moreno at the Moreno Boathouse in Pier Row. | 0 |
| 3/3 | 11.1 | Talk to Sal Moreno at the Moreno Boathouse in Pier Row. | 0 |

States: states/sals_price.json, states/sals_price-1.json, states/sals_price-2.json, states/sals_price-3.json

### Top of the Smokestack (top_of_the_smokestack, story): done

| stage | began at s | instruction | retries |
|---|---|---|---|
| 1/4 | 15 | Reach Smokestack Ladder in the Tar Yards. Leave Doyle Flat. | 0 |
| 2/4 | 65.2 | Defeat 4 Krall Gunmen in the Tar Yards (0 of 4). | 0 |
| 3/4 | 69.3 | Defeat a Krall Bruiser in the Tar Yards. | 0 |
| 4/4 | 70.9 | Pick up the Cannery Key in the Tar Yards. | 0 |

States: states/top_of_the_smokestack.json, states/top_of_the_smokestack-1.json, states/top_of_the_smokestack-2.json, states/top_of_the_smokestack-3.json, states/top_of_the_smokestack-4.json

### King of the Cannery (king_of_the_cannery, finale): won

| stage | began at s | instruction | retries |
|---|---|---|---|
| 1/4 | 41 | Reach Krall Cannery. Leave Blue Anchor Bar. | 0 |
| 2/4 | 81.3 | Defeat every enemy in Krall Cannery (8 left). | 0 |
| 3/4 | 154.3 | Defeat Victor Krall in Krall Cannery. | 0 |

Last decision-log lines:

```
[482.2s int_blue_anchor_bar] quest king_of_the_cannery started: Reach Krall Cannery. Leave Blue Anchor Bar.
[482.2s int_blue_anchor_bar] mission king_of_the_cannery started: Reach Krall Cannery. Leave Blue Anchor Bar.
[482.2s int_blue_anchor_bar] shopping: drum_ammo, drum_ammo, drum_ammo, revolver_ammo, revolver_ammo, revolver_ammo, bandages, bandages
[482.2s int_blue_anchor_bar] goal talk: buy drum_ammo, drum_ammo, drum_ammo, revolver_ammo, revolver_ammo, revolver_ammo, bandages, bandages before the fight
[482.6s int_blue_anchor_bar] select weapon brass_knuckles
[483.4s open] area int_blue_anchor_bar -> open
[487.1s int_ikes_pawn] area open -> int_ikes_pawn
[487.9s int_ikes_pawn] buy drum_ammo for 60
[487.9s int_ikes_pawn] buy drum_ammo for 60
[487.9s int_ikes_pawn] buy drum_ammo for 60
[487.9s int_ikes_pawn] buy revolver_ammo for 20
[487.9s int_ikes_pawn] buy revolver_ammo for 20
[487.9s int_ikes_pawn] buy revolver_ammo for 20
[487.9s int_ikes_pawn] buy bandages for 20
[488.0s int_ikes_pawn] buy bandages for 20
[488.0s int_ikes_pawn] goal go: guide: Reach Krall Cannery. Leave Ike's Pawn.
[489.0s open] area int_ikes_pawn -> open
[489.2s open] goal go: guide: Reach Krall Cannery. Its entrance is in the Tar Yards.
[494.4s open] wanted 4 -> 5
[522.5s krall_cannery] area open -> krall_cannery
[522.5s krall_cannery] quest king_of_the_cannery advanced: Defeat every enemy in Krall Cannery (8 left).
[522.8s krall_cannery] goal hunt: guide: Defeat every enemy in Krall Cannery (11 left).
[526.9s krall_cannery] goal hunt: guide: Defeat every enemy in Krall Cannery (11 left).
[527.4s krall_cannery] goal hunt: guide: Defeat every enemy in Krall Cannery (11 left).
[528.0s krall_cannery] goal hunt: guide: Defeat every enemy in Krall Cannery (11 left).
[528.5s krall_cannery] goal hunt: guide: Defeat every enemy in Krall Cannery (11 left).
[529.0s krall_cannery] goal hunt: guide: Defeat every enemy in Krall Cannery (11 left).
[530.5s krall_cannery] goal hunt: guide: Defeat every enemy in Krall Cannery (10 left).
[540.7s krall_cannery] goal hunt: guide: Defeat every enemy in Krall Cannery (4 left).
[542.8s krall_cannery] goal hunt: guide: Defeat every enemy in Krall Cannery (4 left).
[547.8s krall_cannery] goal hunt: guide: Defeat every enemy in Krall Cannery (3 left).
[548.6s krall_cannery] goal hunt: guide: Defeat every enemy in Krall Cannery (1 left).
[549.9s krall_cannery] goal boss: guide: Defeat Victor Krall in Krall Cannery.
[556.9s krall_cannery] select weapon drum_machine_gun
[566.4s krall_cannery] wanted 5 -> 4
[570.5s krall_cannery] goal hunt: guide: Defeat every enemy in Krall Cannery (2 left).
[578.1s krall_cannery] select weapon brass_knuckles
[579.8s krall_cannery] goal boss: guide: Defeat Victor Krall in Krall Cannery.
[583.5s krall_cannery] goal hunt: guide: Defeat every enemy in Krall Cannery (2 left).
[585.3s krall_cannery] goal boss: guide: Defeat Victor Krall in Krall Cannery.
```

States: states/king_of_the_cannery.json, states/king_of_the_cannery-1.json, states/king_of_the_cannery-2.json

### King of the Cannery (king_of_the_cannery, finale, replayed from the plan): won

| stage | began at s | instruction | retries |
|---|---|---|---|
| 1/4 | 0.1 | Reach Krall Cannery. Leave Blue Anchor Bar. | 0 |
| 2/4 | 39.4 | Defeat every enemy in Krall Cannery (8 left). | 0 |
| 3/4 | 127.9 | Defeat Victor Krall in Krall Cannery. | 0 |

Last decision-log lines:

```
[0.1s int_blue_anchor_bar] mission king_of_the_cannery started: Reach Krall Cannery. Leave Blue Anchor Bar.
[0.1s int_blue_anchor_bar] shopping: drum_ammo, drum_ammo, drum_ammo, revolver_ammo, revolver_ammo, revolver_ammo, bandages, bandages
[0.1s int_blue_anchor_bar] goal talk: buy drum_ammo, drum_ammo, drum_ammo, revolver_ammo, revolver_ammo, revolver_ammo, bandages, bandages before the fight
[1.3s open] area int_blue_anchor_bar -> open
[5.0s int_ikes_pawn] area open -> int_ikes_pawn
[5.8s int_ikes_pawn] buy drum_ammo for 60
[5.8s int_ikes_pawn] buy drum_ammo for 60
[5.8s int_ikes_pawn] buy drum_ammo for 60
[5.8s int_ikes_pawn] buy revolver_ammo for 20
[5.8s int_ikes_pawn] buy revolver_ammo for 20
[5.9s int_ikes_pawn] buy revolver_ammo for 20
[5.9s int_ikes_pawn] buy bandages for 20
[5.9s int_ikes_pawn] buy bandages for 20
[5.9s int_ikes_pawn] goal go: guide: Reach Krall Cannery. Leave Ike's Pawn.
[6.9s open] area int_ikes_pawn -> open
[7.2s open] goal go: guide: Reach Krall Cannery. Its entrance is in the Tar Yards.
[39.4s krall_cannery] area open -> krall_cannery
[39.4s krall_cannery] quest king_of_the_cannery advanced: Defeat every enemy in Krall Cannery (8 left).
[39.6s krall_cannery] goal hunt: guide: Defeat every enemy in Krall Cannery (11 left).
[44.3s krall_cannery] goal hunt: guide: Defeat every enemy in Krall Cannery (11 left).
[47.1s krall_cannery] goal hunt: guide: Defeat every enemy in Krall Cannery (10 left).
[58.4s krall_cannery] goal hunt: guide: Defeat every enemy in Krall Cannery (4 left).
[60.8s krall_cannery] goal hunt: guide: Defeat every enemy in Krall Cannery (4 left).
[62.2s krall_cannery] wanted 0 -> 1
[62.7s krall_cannery] goal hunt: guide: Defeat every enemy in Krall Cannery (4 left).
[63.3s krall_cannery] goal hunt: guide: Defeat every enemy in Krall Cannery (4 left).
[65.4s krall_cannery] goal hunt: guide: Defeat every enemy in Krall Cannery (2 left).
[71.0s krall_cannery] goal boss: guide: Defeat Victor Krall in Krall Cannery.
[72.1s krall_cannery] wanted 1 -> 0
[78.9s krall_cannery] select weapon drum_machine_gun
[84.5s krall_cannery] goal hunt: guide: Defeat every enemy in Krall Cannery (2 left).
[93.5s krall_cannery] goal boss: guide: Defeat Victor Krall in Krall Cannery.
[95.0s krall_cannery] goal hunt: guide: Defeat every enemy in Krall Cannery (2 left).
[98.2s krall_cannery] goal boss: guide: Defeat Victor Krall in Krall Cannery.
[101.1s krall_cannery] select weapon brass_knuckles
[102.3s krall_cannery] goal hunt: guide: Defeat every enemy in Krall Cannery (2 left).
[105.2s krall_cannery] goal boss: guide: Defeat Victor Krall in Krall Cannery.
[111.3s krall_cannery] goal hunt: guide: Defeat every enemy in Krall Cannery (2 left).
[114.2s krall_cannery] goal boss: guide: Defeat Victor Krall in Krall Cannery.
[127.9s krall_cannery] quest king_of_the_cannery advanced: Reach the Gutting Floor in the west of Krall Cannery.
```

States: states/king_of_the_cannery~plan.json, states/king_of_the_cannery-1~plan.json, states/king_of_the_cannery-2~plan.json

### Flask Hunt (a1_flask_hunt, side): done

| stage | began at s | instruction | retries |
|---|---|---|---|
| 1/2 | 0 | Search the hidden stash in Fishtown (0 of 3). Its entrance is in Fishtown. | 0 |
| 2/2 | 15.3 | Talk to Ike Lunt in Ike's Pawn in Fishtown. | 0 |

States: states/a1_flask_hunt.json, states/a1_flask_hunt-1.json, states/a1_flask_hunt-2.json

### Pier Row Bounty (a2_pier_row_bounty, side): done

Note: passed in 4.2s of play: check that it is not satisfied before the player does anything.

| stage | began at s | instruction | retries |
|---|---|---|---|
| 1/2 | 0.1 | Defeat 3 Krall Bruisers in Pier Row (0 of 3). | 0 |
| 2/2 | 4 | Talk to Sal Moreno at the Moreno Boathouse in Pier Row. | 0 |

States: states/a2_pier_row_bounty.json, states/a2_pier_row_bounty-1.json, states/a2_pier_row_bounty-2.json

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

