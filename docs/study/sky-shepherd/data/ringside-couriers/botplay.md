# Bot play: Rain Courier

open world (city). Game ubc7ijqbagif6md2, job z2986ztmn5pb4p9b, play-page seed 1321390350, balance {"governor_calder.hp":1.83,"governor_calder.damage":0.6}. Story missions chained in story order, then side missions and activities from their starts. Wall cap 180s per mission.

Plan: a winning path exists (paced search), 18 steps; missions on the plan: borrowed_wheels, pier_nine_pickup, a_roof_in_the_rain, word_from_the_tower, catch_the_hauler, nells_way_out, masts_down, the_coolant_key, two_crews_one_route, spire_gate_run.

**Headline:** story 10/10 missions passed, the whole chain in one go; side 3/3 passed. Deaths: 0. Traffic: 84% of 1115 driven-car samples moving.

## Missions

`from`: chain = continued from the mission before; plan = the solver's planned start beside the giver; derived = a side mission started from the first story start that holds what it requires. Stages seen: the stages the bot saw active; a stage missing from a passed mission passed the tick it began (its objective already held).

| mission | kind | from | outcome | sim time / cap | cpu ms | retries | deaths | drove s | stages seen | stuck / note |
|---|---|---|---|---|---|---|---|---|---|---|
| borrowed_wheels | story | plan | done | 14.2s / 300s | 1342 | 0 | 0 | 5.1 | 1,2 of 3 |  |
| pier_nine_pickup | story | chain | done | 65.6s / 300s | 2756 | 0 | 0 | 0 | 1,2,3,4 of 4 |  |
| a_roof_in_the_rain | story | chain | done | 24.1s / 300s | 692 | 0 | 0 | 0 | 1,2 of 2 |  |
| word_from_the_tower | story | chain | done | 30.4s / 300s | 1830 | 0 | 0 | 2.9 | 1,3 of 3 |  |
| catch_the_hauler | story | chain | done | 41.2s / 300s | 1614 | 0 | 0 | 18.1 | 2,3 of 3 |  |
| nells_way_out | story | chain | done | 84.6s / 300s | 1497 | 0 | 0 | 12.2 | 2,3,4 of 4 |  |
| masts_down | story | chain | done | 138.9s / 300s | 3965 | 0 | 0 | 35.7 | 1,2,3 of 3 |  |
| the_coolant_key | story | chain | done | 28s / 300s | 753 | 0 | 0 | 0 | 1,3 of 3 |  |
| two_crews_one_route | story | chain | done | 16.8s / 300s | 314 | 0 | 0 | 0 | none of 3 |  |
| spire_gate_run | finale | chain | done | 125s / 420s | 6949 | 0 | 0 | 11.5 | 1,2,4 of 4 |  |
| a1_ring_race | activity | derived | done | 6s / 240s | 569 | 0 | 0 | 4.9 | 1 of 1 |  |
| a2_bounty_board | activity | derived | done | 1.3s / 240s | 151 | 0 | 0 | 0 | 1 of 2 | NOTE: passed in 1.3s of play: check that it is not satisfied before the player does anything |
| a3_yard_courier | activity | derived | done | 52.9s / 240s | 1579 | 0 | 0 | 50.9 | 1 of 1 |  |

## Escape probes

| stars | outrun only | outcome | seconds | stuck |
|---|---|---|---|---|
| 3 | false | done | 38 |  |

## Each mission

### Borrowed Wheels (borrowed_wheels, story): done

| stage | began at s | instruction | retries |
|---|---|---|---|
| 1/3 | 0.1 | Steal the Comet at Pim's Garage in Lantern Ring. Leave Ilsa's Clinic. | 0 |
| 2/3 | 13.1 | Defeat 2 Patrol Drones in Lantern Ring (0 of 2). | 0 |

Stages never seen active: 3 (each passed the tick it began: its objective already held).

States: states/borrowed_wheels.json, states/borrowed_wheels-1.json, states/borrowed_wheels-2.json

### Pier Nine Pickup (pier_nine_pickup, story): done

| stage | began at s | instruction | retries |
|---|---|---|---|
| 1/4 | 13 | Reach Pier Nine at the Tide Docks. Leave Tide Crew Hangout. | 0 |
| 2/4 | 21.7 | Collect 3 Med Crates (0 of 3). Collect 3 more Med Crates. 1 is at the Tide Docks. | 0 |
| 3/4 | 22.1 | Lose the Spire Security: get out of sight and leave the search circle. | 0 |
| 4/4 | 54.3 | Bring 3 Med Crates to Doc Ilsa in Ilsa's Clinic in Lantern Ring (0 of 3). Go back outside. | 0 |

States: states/pier_nine_pickup.json, states/pier_nine_pickup-1.json, states/pier_nine_pickup-2.json, states/pier_nine_pickup-3.json, states/pier_nine_pickup-4.json

### A Roof in the Rain (a_roof_in_the_rain, story): done

| stage | began at s | instruction | retries |
|---|---|---|---|
| 1/2 | 11.2 | Buy Drip Loft in Lantern Ring for 400 credits. Leave Pim's Garage. | 0 |
| 2/2 | 20.3 | Reach Drip Loft in Lantern Ring. | 0 |

States: states/a_roof_in_the_rain.json, states/a_roof_in_the_rain-1.json, states/a_roof_in_the_rain-2.json

### Word from the Tower (word_from_the_tower, story): done

| stage | began at s | instruction | retries |
|---|---|---|---|
| 1/3 | 20 | Drive to the Signal Tower in Neon Mile. Get in a vehicle first. | 0 |
| 3/3 | 25.1 | Search the hidden stash in Neon Mile. | 0 |

Stages never seen active: 2 (each passed the tick it began: its objective already held).

States: states/word_from_the_tower.json, states/word_from_the_tower-1.json, states/word_from_the_tower-3.json

### Catch the Hauler (catch_the_hauler, story): done

| stage | began at s | instruction | retries |
|---|---|---|---|
| 2/3 | 20.3 | Drive to the Spire Gate in Neon Mile. Get in a vehicle first. Leave Ilsa's Clinic. | 0 |
| 3/3 | 41.2 | Get out of sight of the Spire Security. | 0 |

Stages never seen active: 1 (each passed the tick it began: its objective already held).

States: states/catch_the_hauler.json, states/catch_the_hauler-2.json, states/catch_the_hauler-3.json

### Nell's Way Out (nells_way_out, story): done

| stage | began at s | instruction | retries |
|---|---|---|---|
| 2/4 | 62 | Reach the Glass Plaza in Neon Mile. Leave Tide Crew Hangout. | 0 |
| 3/4 | 72.8 | Take Nell to Drip Loft in Lantern Ring. | 0 |
| 4/4 | 82.8 | Talk to Nell at the Glass Plaza in Neon Mile. | 0 |

Stages never seen active: 1 (each passed the tick it began: its objective already held).

States: states/nells_way_out.json, states/nells_way_out-2.json, states/nells_way_out-3.json, states/nells_way_out-4.json

### Masts Down (masts_down, story): done

| stage | began at s | instruction | retries |
|---|---|---|---|
| 1/3 | 11.3 | Defeat 2 Spire Marksmen in the Rust Yards (0 of 2). | 0 |
| 2/3 | 39.1 | Smash 3 Relay Mast As at the Relay Masts in the Rust Yards (0 of 3). | 0 |
| 3/3 | 56.3 | Lose the Spire Security: get out of sight and leave the search circle. | 0 |

States: states/masts_down.json, states/masts_down-1.json, states/masts_down-2.json, states/masts_down-3.json

### The Coolant Key (the_coolant_key, story): done

| stage | began at s | instruction | retries |
|---|---|---|---|
| 1/3 | 23.3 | Reach Coolant Pump in the Rust Yards. | 0 |
| 3/3 | 27.6 | Pick up the Spire Keycard in the Rust Yards. | 0 |

Stages never seen active: 2 (each passed the tick it began: its objective already held).

States: states/the_coolant_key.json, states/the_coolant_key-1.json, states/the_coolant_key-3.json

### Two Crews, One Route (two_crews_one_route, story): done

No stage began (the mission was never taken).

States: states/two_crews_one_route.json

### Spire Gate Run (spire_gate_run, finale): done

| stage | began at s | instruction | retries |
|---|---|---|---|
| 1/4 | 1.3 | Drive to the Spire Gate in Neon Mile. Get in a vehicle first. | 0 |
| 2/4 | 27.5 | Defeat every enemy at Governor's Spire. Its entrance is in Neon Mile. | 0 |
| 4/4 | 117.9 | Use the Med Valve Lever at Governor's Spire. | 0 |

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

