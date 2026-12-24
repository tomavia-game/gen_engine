# Live playthrough: Hollow Orbit

- Page: http://127.0.0.1:5406/player.html (game )
- View: side; renderer 2d; camera game default; size 1280x720 (played at 640x360)
- Key bindings (player): ArrowUp pressed as KeyW, ArrowDown pressed as KeyS, ArrowLeft pressed as KeyA, ArrowRight pressed as KeyD, KeyQ pressed as KeyL, ShiftRight pressed as ShiftLeft, @exit pressed as KeyE, @handbrake pressed as ShiftLeft, @horn pressed as Space
- Mode: tour; started from study-runs/f/derelict-nine/states/boss-vine_warden.json,study-runs/f/derelict-nine/states/area-hydroponics_deck.json,study-runs/f/derelict-nine/states/area-docking_ring.json,study-runs/f/derelict-nine/states/area-cargo_shaft.json,study-runs/f/derelict-nine/states/area-research_lab.json,study-runs/f/derelict-nine/states/boss-hive_heart.json,study-runs/f/derelict-nine/states/area-reactor_core.json; started 2026-12-24T01:19:07.703Z
- Played 202 sim seconds in 6.7 wall minutes (0.51 sim s per wall s) over 7 saved state(s)
- Sizes: played at 640x360, resized to 1280x720 for each screenshot and its DOM pass (62 resizes, 17 did not settle in time)
  - Playing at 640x360: 4.2 wall min, 181.1 sim s, 10.05 frames/s, 43.08 sim s per wall min
  - Shooting at 1280x720: 2.45 wall min, 43.7 sim s, 3.86 frames/s, 17.87 sim s per wall min
  - Overall: 33.8 sim s per wall min
- Frame rate at the beats (the page's 2 s window, mixed sizes when playing smaller): median 7 fps (min 2.7, max 15.6); software WebGL, so judge durations by sim time
- Quest stages passed: 0; open: silence_of_kestrel at step 5 of 6 (0/1: Reach the Core Bridge at the west end of Reactor Core.); crew_logs at step 1 of 1 (2/5: Collect 5 Crew Logs (2 of 5). 2 are in the Research Lab. Take the exit at the le)
- Quests done: 0; no injected jump
- Ending: not reached
- Deaths: 3 (by the sim's death event); hazard touches put back on safe ground: 3; stuck points: 0; injected jumps: 7; screenshots: 31
- Errors: 0 console/page errors; 0 failed requests; 0 distinct HUD findings

## Saved states played

| State | Mission | Sim s played | Mission passed | Injected jumps | Result | Loaded |
|---|---|---|---|---|---|---|
| boss-vine_warden.json | - | 29.3 | no | 0 | time | loaded "vine_warden appears" (play, tick 5744, hydroponics_deck) |
| area-hydroponics_deck.json | - | 28.1 | no | 0 | time | loaded "entered hydroponics_deck" (play, tick 2457, hydroponics_deck) |
| area-docking_ring.json | - | 28.2 | no | 0 | time | loaded "entered docking_ring" (play, tick 11695, docking_ring) |
| area-cargo_shaft.json | - | 28.3 | no | 0 | time | loaded "entered cargo_shaft" (play, tick 12894, cargo_shaft) |
| area-research_lab.json | - | 27.7 | no | 0 | time | loaded "entered research_lab" (play, tick 16504, research_lab) |
| boss-hive_heart.json | - | 30.1 | no | 0 | time | loaded "hive_heart appears" (play, tick 25824, reactor_core) |
| area-reactor_core.json | - | 30.5 | no | 0 | time | loaded "entered reactor_core" (play, tick 23015, reactor_core) |

## Run

| Shot | Sim s | Beat | Area | Guide / note |
|---|---|---|---|---|
| [001-page.png](001-page.png) | 0 | page | docking_ring | gen_engine player |
| [002-title.png](002-title.png) | 2.5 | title | docking_ring | HOLLOW ORBIT \| Walk into a dead space station, power it deck by deck, and destroy the Hive Heart. \| YOUR GOAL \| Defeat the Hive Heart in Reactor Core and shut down Station Kestrel's reactor. \| Press \| Enter \| to be |
| [003-intro_1.png](003-intro_1.png) | 4.8 | intro_1 | docking_ring | Defeat the Hive Heart in Reactor Core to stop the Hive. \| Press \| Enter \| to continue \| SKIP \| Esc |
| [004-intro_2.png](004-intro_2.png) | 7.2 | intro_2 | docking_ring | First, talk to Chief Ida Mosk at the Command Deck in Docking Ring. \| Press \| Enter \| to continue \| SKIP \| Esc |
| [005-intro_3.png](005-intro_3.png) | 9.6 | intro_3 | docking_ring | Station Kestrel has gone silent, and the Hive is growing through its decks. \| Press \| Enter \| to start \| SKIP \| Esc |
| [006-briefing.png](006-briefing.png) | 11.8 | briefing | docking_ring | Chief Ida Mosk \| 30 m \| 100/100 \| 0 \| 0/5 \| DESTROY THE HIVE HEART \| Talk to Chief Ida Mosk in Docking Ring. \| FIND THE CREW LOGS \| Collect 5 Crew Logs (0 of 5). 3 are in Docking Ring. \| 0/5 \| H \| Use \| WASD  |
| [007-first_play.png](007-first_play.png) | 15.1 | first_play | docking_ring | Talk to Chief Ida Mosk in Docking Ring. |
| [008-state_boss-vine_warden.png](008-state_boss-vine_warden.png) | 96.4 | state_boss-vine_warden | hydroponics_deck | loaded "vine_warden appears" (play, tick 5744, hydroponics_deck) |
| [009-quest_started.png](009-quest_started.png) | 99.7 | quest_started | hydroponics_deck | silence_of_kestrel: Talk to Chief Ida Mosk in Docking Ring. |
| [010-quest_started.png](010-quest_started.png) | 102.8 | quest_started | hydroponics_deck | crew_logs: Collect 5 Crew Logs (0 of 5). 3 are in Docking Ring. |
| [011-what_now.png](011-what_now.png) | 105.5 | what_now | hydroponics_deck | the Vine Warden \| 47/100 \| 10 \| 0/5 \| DESTROY THE HIVE HEART \| Defeat the Vine Warden on the Hydroponics Deck. \| FIND THE CREW LOGS \| Collect 5 Crew Logs (0 of 5). 3 are on the Hydroponics Deck. \| 0/5 \| H \| VIN |
| [012-pause_menu.png](012-pause_menu.png) | 106.1 | pause_menu | hydroponics_deck | the Vine Warden \| 46/100 \| 10 \| 0/5 \| DESTROY THE HIVE HEART \| Defeat the Vine Warden on the Hydroponics Deck. \| FIND THE CREW LOGS \| Collect 5 Crew Logs (0 of 5). 3 are on the Hydroponics Deck. \| 0/5 \| H \| VIN |
| [013-state_area-hydroponics_deck.png](013-state_area-hydroponics_deck.png) | 41.6 | state_area-hydroponics_deck | hydroponics_deck | loaded "entered hydroponics_deck" (play, tick 2457, hydroponics_deck) |
| [014-area_docking_ring.png](014-area_docking_ring.png) | 44.1 | area_docking_ring | docking_ring | from hydroponics_deck |
| [015-area_hydroponics_deck.png](015-area_hydroponics_deck.png) | 47.8 | area_hydroponics_deck | hydroponics_deck | from docking_ring |
| [016-guide.png](016-guide.png) | 50.4 | guide | hydroponics_deck | Defeat the Vine Warden on the Hydroponics Deck. |
| [017-state_area-docking_ring.png](017-state_area-docking_ring.png) | 195.6 | state_area-docking_ring | docking_ring | loaded "entered docking_ring" (play, tick 11695, docking_ring) |
| [018-hazard.png](018-hazard.png) | 205.1 | hazard | docking_ring | put back on safe ground at 51.9,39 (was at 53.9,39), health 73/100 |
| [019-guide.png](019-guide.png) | 208.7 | guide | docking_ring | Open the Jetpack Locker in Cargo Shaft to get the Jetpack. Take the exit at the top right of Docking Ring. |
| [020-hazard.png](020-hazard.png) | 215.4 | hazard | docking_ring | put back on safe ground at 50.8,39 (was at 52,39), health 53/100 |
| [021-hazard.png](021-hazard.png) | 219.9 | hazard | docking_ring | put back on safe ground at 50.7,39 (was at 50.8,39), health 43/100 |
| [022-state_area-cargo_shaft.png](022-state_area-cargo_shaft.png) | 215.6 | state_area-cargo_shaft | cargo_shaft | loaded "entered cargo_shaft" (play, tick 12894, cargo_shaft) |
| [023-guide.png](023-guide.png) | 227.7 | guide | docking_ring | Open the Jetpack Locker in Cargo Shaft to get the Jetpack. Take the exit at the top right of Docking Ring. |
| [024-state_area-research_lab.png](024-state_area-research_lab.png) | 275.5 | state_area-research_lab | research_lab | loaded "entered research_lab" (play, tick 16504, research_lab) |
| [025-state_boss-hive_heart.png](025-state_boss-hive_heart.png) | 431.1 | state_boss-hive_heart | reactor_core | loaded "hive_heart appears" (play, tick 25824, reactor_core) |
| [026-death.png](026-death.png) | 459.5 | death | reactor_core | The Hive Heart overwhelmed you in Reactor Core. Dash out of its spiral attacks, and use Med Gel when your health runs low. |
| [027-state_area-reactor_core.png](027-state_area-reactor_core.png) | 384.3 | state_area-reactor_core | reactor_core | loaded "entered reactor_core" (play, tick 23015, reactor_core) |
| [028-area_research_lab.png](028-area_research_lab.png) | 397 | area_research_lab | research_lab | from reactor_core |
| [029-guide.png](029-guide.png) | 399.4 | guide | research_lab | Reach the Core Bridge at the west end of Reactor Core. Take the exit at the bottom left of the Research Lab. |
| [030-area_reactor_core.png](030-area_reactor_core.png) | 409.6 | area_reactor_core | reactor_core | from research_lab |
| [031-guide.png](031-guide.png) | 412.5 | guide | reactor_core | Reach the Core Bridge at the west end of Reactor Core. |

## Travel

| From | To | Tiles by route | How | Sim s | Ridden s | On foot s | Tiles/s | Crashes | Skids | Condition | Reached |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 67.3,39 | the Vine Warden | 8 | on foot | 9.3 | 0 | 2.1 | 0.9 | 0 | 0 |  | no |
| 99,39 | the way to the Hydroponics Deck | 11 | on foot | 6.8 | 0 | 1.3 | 1.6 | 0 | 0 |  | no |
| 3.5,39 | the Vine Warden | 74 | on foot | 145.8 | 0 | 15.6 | 0.5 | 0 | 0 |  | no |
| 94.9,39 | the chest | 43 | on foot | 12.9 | 0 | 5.5 | 3.3 | 0 | 0 |  | yes |
| 51.6,39 | the way to Cargo Shaft | 58 | on foot | 6.7 | 0 | 11.1 | 8.7 | 0 | 0 |  | no |
| 32.7,152 | the Jetpack Locker | 100 | on foot | 12 | 0 | 7.1 | 8.3 | 0 | 0 |  | no |
| 89.7,39 | the way to Cargo Shaft | 39 | on foot | 48.2 | 0 | 12.3 | 0.8 | 0 | 0 |  | no |
| 104.7,39 | the chest | 72 | on foot | 156.4 | 0 | 23.9 | 0.5 | 0 | 0 |  | no |
| 156.3,20 | the Hive Heart | 29 | on foot | 23.7 | 0 | 3.3 | 1.2 | 0 | 0 |  | yes |
| 3.5,24 | the Core Bridge | 35 | on foot | 15.8 | 0 | 8.6 | 2.2 | 0 | 0 |  | no |

## Findings

| Type | What | When | Detail | Shot |
|---|---|---|---|---|
| injected | jump | sim 18.2s | start from boss-vine_warden.json: loaded "vine_warden appears" (play, tick 5744, hydroponics_deck) |  |
| injected | jump | sim 125.6s | start from area-hydroponics_deck.json: loaded "entered hydroponics_deck" (play, tick 2457, hydroponics_deck) |  |
| injected | jump | sim 69.7s | start from area-docking_ring.json: loaded "entered docking_ring" (play, tick 11695, docking_ring) |  |
| injected | jump | sim 223.7s | start from area-cargo_shaft.json: loaded "entered cargo_shaft" (play, tick 12894, cargo_shaft) |  |
| injected | jump | sim 243.8s | start from area-research_lab.json: loaded "entered research_lab" (play, tick 16504, research_lab) |  |
| injected | jump | sim 303.3s | start from boss-hive_heart.json: loaded "hive_heart appears" (play, tick 25824, reactor_core) |  |
| injected | jump | sim 461.2s | start from area-reactor_core.json: loaded "entered reactor_core" (play, tick 23015, reactor_core) |  |
| death | boss Vine Warden | sim 114.2s | hydroponics_deck at 78.5,39: (no death text); nearest foe drifter at 2.95 tiles |  |
| death | boss Hive Heart | sim 459.4s | reactor_core at 182.3,19.7: The Hive Heart overwhelmed you in Reactor Core. Dash out of its spiral attacks, and use Med Gel when your health runs low.; nearest foe hive_heart at 4.73 tiles |  |
| death | death | sim 396.8s | research_lab at 13.8,39: Vine Warden knocked you down on the Hydroponics Deck. Watch for its warning before each attack, dodge it, then hit Vine Warden while it recovers.; nearest foe shellback at 1.73 tiles |  |
| hazard | touch | sim 204.9s | docking_ring from 53.9,39 put back at 51.9,39, health 73/100 |  |
| hazard | touch | sim 215.2s | docking_ring from 52,39 put back at 50.8,39, health 53/100 |  |
| hazard | touch | sim 219.8s | docking_ring from 50.8,39 put back at 50.7,39, health 43/100 |  |

## Totals

- Sim time played: 202 s (3.4 min); wall time 6.7 min
- Got without injection: the whole run (0 quests done)
- Ending reached: no
- Events seen: shoot 176, move_fx 86, attack 37, player_hurt 35, shake 33, tell 32, object 29, hitstop 28, spawn 27, flash 21, ambience 14, hit 7, respawn 5, area 5, pickup 4, death 3, quest 2, hint 2, dialogue 1, banner 1, blocked 1
