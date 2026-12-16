# Bot play: Rain Courier

open world (city). Game ubc7ijqbagif6md2, job z2986ztmn5pb4p9b, play-page seed 1321390350, balance {"governor_calder.hp":1.83,"governor_calder.damage":0.6}. Story missions chained in story order, then side missions and activities from their starts. Wall cap 180s per mission.

Plan: a winning path exists (paced search), 18 steps; missions on the plan: borrowed_wheels, pier_nine_pickup, a_roof_in_the_rain, word_from_the_tower, catch_the_hauler, nells_way_out, masts_down, the_coolant_key, two_crews_one_route, spire_gate_run.

**Headline:** story 10/10 missions passed, the whole chain in one go; side 3/3 passed. Deaths: 0. Traffic: 81% of 1120 driven-car samples moving.

## Missions

`from`: chain = continued from the mission before; plan = the solver's planned start beside the giver; derived = a side mission started from the first story start that holds what it requires. Stages seen: the stages the bot saw active; a stage missing from a passed mission passed the tick it began (its objective already held).

| mission | kind | from | outcome | sim time / cap | cpu ms | retries | deaths | drove s | stages seen | stuck / note |
|---|---|---|---|---|---|---|---|---|---|---|
| borrowed_wheels | story | plan | done | 18.6s / 300s | 1980 | 0 | 0 | 8.3 | 1,2,3 of 3 |  |
| pier_nine_pickup | story | chain | done | 82.7s / 300s | 3361 | 0 | 0 | 0 | 1,2,3,4 of 4 |  |
| a_roof_in_the_rain | story | chain | done | 23.3s / 300s | 722 | 0 | 0 | 0 | 1,2 of 2 |  |
| word_from_the_tower | story | chain | done | 30.8s / 300s | 1699 | 0 | 0 | 2.7 | 1,2,3 of 3 |  |
| catch_the_hauler | story | chain | done | 114.3s / 300s | 3627 | 0 | 0 | 22.7 | 1,2,3 of 3 |  |
| nells_way_out | story | chain | done | 39s / 300s | 1345 | 0 | 0 | 6.8 | 1,2,3,4 of 4 |  |
| masts_down | story | chain | done | 125.3s / 300s | 2645 | 0 | 0 | 18.3 | 1,2,3 of 3 |  |
| the_coolant_key | story | chain | done | 28.1s / 300s | 864 | 0 | 0 | 0 | 1,3 of 3 |  |
| two_crews_one_route | story | chain | done | 17.6s / 300s | 335 | 0 | 0 | 0 | 2,3 of 3 |  |
| spire_gate_run | finale | chain | done | 146s / 420s | 7829 | 0 | 0 | 11.4 | 1,2,4 of 4 |  |
| a1_ring_race | activity | derived | done | 5.8s / 240s | 539 | 0 | 0 | 4.7 | 1 of 1 |  |
| a2_bounty_board | activity | derived | done | 1.3s / 240s | 101 | 0 | 0 | 0 | 1 of 2 | NOTE: passed in 1.3s of play: check that it is not satisfied before the player does anything |
| a3_yard_courier | activity | derived | done | 45.5s / 240s | 2042 | 0 | 0 | 43.2 | 1 of 1 |  |

## Escape probes

| stars | outrun only | outcome | seconds | stuck |
|---|---|---|---|---|
| 3 | false | done | 38 |  |

## Each mission

### Borrowed Wheels (borrowed_wheels, story): done

| stage | began at s | instruction | retries |
|---|---|---|---|
| 1/3 | 0.1 | Steal the Comet at Pim's Garage in Lantern Ring. Leave Ilsa's Clinic. | 0 |
| 2/3 | 16.3 | Defeat 2 Patrol Drones in Lantern Ring (0 of 2). | 0 |
| 3/3 | 17.2 | Talk to Doc Ilsa in Ilsa's Clinic in Lantern Ring. | 0 |

States: states/borrowed_wheels.json, states/borrowed_wheels-1.json, states/borrowed_wheels-2.json, states/borrowed_wheels-3.json

### Pier Nine Pickup (pier_nine_pickup, story): done

| stage | began at s | instruction | retries |
|---|---|---|---|
| 1/4 | 14 | Reach Pier Nine at the Tide Docks. Leave Tide Crew Hangout. | 0 |
| 2/4 | 22.6 | Collect 3 Med Crates (0 of 3). Collect 3 more Med Crates. 1 is at the Tide Docks. | 0 |
| 3/4 | 23 | Lose the Spire Security: get out of sight and leave the search circle. | 0 |
| 4/4 | 69.4 | Bring 3 Med Crates to Doc Ilsa in Ilsa's Clinic in Lantern Ring (0 of 3). Leave Tide Crew Hangout. | 0 |

States: states/pier_nine_pickup.json, states/pier_nine_pickup-1.json, states/pier_nine_pickup-2.json, states/pier_nine_pickup-3.json, states/pier_nine_pickup-4.json

### A Roof in the Rain (a_roof_in_the_rain, story): done

| stage | began at s | instruction | retries |
|---|---|---|---|
| 1/2 | 10.5 | Buy Drip Loft in Lantern Ring for 400 credits. Leave Pim's Garage. | 0 |
| 2/2 | 19.6 | Reach the Drip Loft in Lantern Ring. | 0 |

States: states/a_roof_in_the_rain.json, states/a_roof_in_the_rain-1.json, states/a_roof_in_the_rain-2.json

### Word from the Tower (word_from_the_tower, story): done

| stage | began at s | instruction | retries |
|---|---|---|---|
| 1/3 | 20 | Drive to the Signal Tower in Neon Mile. Get in a vehicle first. | 0 |
| 2/3 | 24.7 | Talk to Tock at the Signal Tower in Neon Mile. | 0 |
| 3/3 | 25.8 | Search the hidden stash in Neon Mile. | 0 |

States: states/word_from_the_tower.json, states/word_from_the_tower-1.json, states/word_from_the_tower-2.json, states/word_from_the_tower-3.json

### Catch the Hauler (catch_the_hauler, story): done

| stage | began at s | instruction | retries |
|---|---|---|---|
| 1/3 | 21.4 | Reach the Security Station in Neon Mile. Leave Ilsa's Clinic. | 0 |
| 2/3 | 39.9 | Drive to the Spire Gate in Neon Mile. Get in a vehicle first. | 0 |
| 3/3 | 45.2 | Lose the Spire Security: get out of sight and leave the search circle. | 0 |

States: states/catch_the_hauler.json, states/catch_the_hauler-1.json, states/catch_the_hauler-2.json, states/catch_the_hauler-3.json

### Nell's Way Out (nells_way_out, story): done

| stage | began at s | instruction | retries |
|---|---|---|---|
| 1/4 | 15.8 | Talk to Brakka in Tide Crew Hangout at the Tide Docks. | 0 |
| 2/4 | 16.1 | Reach the Glass Plaza in Neon Mile. Leave Tide Crew Hangout. | 0 |
| 3/4 | 26.9 | Take Nell to the Drip Loft in Lantern Ring. | 0 |
| 4/4 | 36.3 | Talk to Nell at the Glass Plaza in Neon Mile. | 0 |

States: states/nells_way_out.json, states/nells_way_out-1.json, states/nells_way_out-2.json, states/nells_way_out-3.json, states/nells_way_out-4.json

### Masts Down (masts_down, story): done

| stage | began at s | instruction | retries |
|---|---|---|---|
| 1/3 | 10.8 | Defeat 2 Spire Marksmen in the Rust Yards (0 of 2). | 0 |
| 2/3 | 24 | Smash 3 Relay Masts at the Relay Masts in the Rust Yards (0 of 3). | 0 |
| 3/3 | 49.4 | Lose the Spire Security: get out of sight and leave the search circle. | 0 |

States: states/masts_down.json, states/masts_down-1.json, states/masts_down-2.json, states/masts_down-3.json

### The Coolant Key (the_coolant_key, story): done

| stage | began at s | instruction | retries |
|---|---|---|---|
| 1/3 | 23.4 | Reach Coolant Pump in the Rust Yards. | 0 |
| 3/3 | 27.6 | Pick up the Spire Keycard in the Rust Yards. | 0 |

Stages never seen active: 2 (each passed the tick it began: its objective already held).

States: states/the_coolant_key.json, states/the_coolant_key-1.json, states/the_coolant_key-3.json

### Two Crews, One Route (two_crews_one_route, story): done

| stage | began at s | instruction | retries |
|---|---|---|---|
| 2/3 | 16.8 | Talk to Doc Ilsa in Ilsa's Clinic in Lantern Ring. | 0 |
| 3/3 | 17.2 | Talk to Doc Ilsa in Ilsa's Clinic in Lantern Ring. | 0 |

Stages never seen active: 1 (each passed the tick it began: its objective already held).

States: states/two_crews_one_route.json, states/two_crews_one_route-2.json, states/two_crews_one_route-3.json

### Spire Gate Run (spire_gate_run, finale): done

| stage | began at s | instruction | retries |
|---|---|---|---|
| 1/4 | 1.3 | Drive to the Spire Gate in Neon Mile. Get in a vehicle first. | 0 |
| 2/4 | 27.2 | Defeat every enemy at the Governor's Spire. Its entrance is in Neon Mile. | 0 |
| 4/4 | 138.9 | Use the Med Valve Lever at the Governor's Spire. | 0 |

Stages never seen active: 3 (each passed the tick it began: its objective already held).

States: states/spire_gate_run.json, states/spire_gate_run-1.json, states/spire_gate_run-2.json

### Ring Race (a1_ring_race, activity): done

| stage | began at s | instruction | retries |
|---|---|---|---|
| 1/1 | 0 | Race to checkpoint 2 of 6. | 0 |

States: states/a1_ring_race.json, states/a1_ring_race-1.json

### Bounty Board (a2_bounty_board, activity): done

Note: passed in 1.3s of play: check that it is not satisfied before the player does anything.

| stage | began at s | instruction | retries |
|---|---|---|---|
| 1/2 | 0 | Defeat 4 Security Gunners in Neon Mile (0 of 4). | 0 |

Stages never seen active: 2 (each passed the tick it began: its objective already held).

States: states/a2_bounty_board.json, states/a2_bounty_board-1.json

### Yard Courier (a3_yard_courier, activity): done

| stage | began at s | instruction | retries |
|---|---|---|---|
| 1/1 | 0.1 | Go to Cab Rank in Lantern Ring to start Night Fares (0 of 2). | 0 |

States: states/a3_yard_courier.json, states/a3_yard_courier-1.json

## Loading a state in the real player

See the header of scripts/study/botplay.ts. In short, on the game's play page:

```
const p = document.querySelector('[data-gen-player]').__genPlayer;
const st = /* states/<file>.json */;
p.sim.load(st.sim);
p.loaded();
```

