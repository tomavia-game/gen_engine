# Live playthrough: Rooftop Express

- Page: http://127.0.0.1:5404/player.html (game )
- View: side; renderer 2d; camera game default; size 1280x720 (played at 640x360)
- Key bindings (player): ArrowUp pressed as KeyW, ArrowDown pressed as KeyS, ArrowLeft pressed as KeyA, ArrowRight pressed as KeyD, KeyQ pressed as KeyL, ShiftRight pressed as ShiftLeft, @exit pressed as KeyE, @handbrake pressed as ShiftLeft, @horn pressed as Space
- Mode: tour; started from study-runs/f/rooftop-post/states/area-clock_tower.json,study-runs/f/rooftop-post/states/area-laundry_lanes.json,study-runs/f/rooftop-post/states/area-lighthouse_pier.json; started 2026-12-24T01:34:02.846Z
- Played 458 sim seconds in 9.0 wall minutes (0.85 sim s per wall s) over 3 saved state(s)
- Sizes: played at 640x360, resized to 1280x720 for each screenshot and its DOM pass (104 resizes, 16 did not settle in time)
  - Playing at 640x360: 7.03 wall min, 404.5 sim s, 19.18 frames/s, 57.57 sim s per wall min
  - Shooting at 1280x720: 1.99 wall min, 70.2 sim s, 7.84 frames/s, 35.25 sim s per wall min
  - Overall: 52.63 sim s per wall min
- Frame rate at the beats (the page's 2 s window, mixed sizes when playing smaller): median 15.9 fps (min 4.6, max 23.5); software WebGL, so judge durations by sim time
- Quest stages passed: 4; open: main_route at step 7 of 7 (0/1: Place the Letter on the Bell Mailbox in the Clock Tower.)
- Quests done: 1; first injected jump at sim 290.3s (Reach the Tower Door at the bottom of the Clock Tower.)
- Ending: not reached
- Deaths: 0 (by the sim's death event); hazard touches put back on safe ground: 7; stuck points: 9; injected jumps: 7; screenshots: 52
- Errors: 0 console/page errors; 0 failed requests; 0 distinct HUD findings

## Saved states played

| State | Mission | Sim s played | Mission passed | Injected jumps | Result | Loaded |
|---|---|---|---|---|---|---|
| area-clock_tower.json | - | 153.4 | no | 2 | time | loaded "entered clock_tower" (play, tick 13715, clock_tower) |
| area-laundry_lanes.json | - | 152.6 | no | 2 | time | loaded "entered laundry_lanes" (play, tick 7404, laundry_lanes) |
| area-lighthouse_pier.json | - | 151.9 | no | 0 | time | loaded "entered lighthouse_pier" (play, tick 10562, lighthouse_pier) |

## Run

| Shot | Sim s | Beat | Area | Guide / note |
|---|---|---|---|---|
| [001-page.png](001-page.png) | 0 | page | harbor_roofs | gen_engine player |
| [002-title.png](002-title.png) | 2.1 | title | harbor_roofs | Rooftop Express \| Run and leap across seaside rooftops to deliver 1 Letters before the Post Office closes. \| YOUR GOAL \| Bring the Letter to Bell Mailbox in the Clock Tower to finish your route. \| Press \| Enter \| t |
| [003-intro_1.png](003-intro_1.png) | 4.3 | intro_1 | harbor_roofs | Deliver all 1 Letters across Saltbay before the Post Office closes at the bell. \| Press \| Enter \| to continue \| Skip \| Esc |
| [004-intro_2.png](004-intro_2.png) | 6.5 | intro_2 | harbor_roofs | Start in Harbor Roofs. Talk to Postmaster Pim at the Post Office Roof. \| Press \| Enter \| to continue \| Skip \| Esc |
| [005-intro_3.png](005-intro_3.png) | 8.6 | intro_3 | harbor_roofs | Each delivery gives you a new move, and the next street needs it. \| Press \| Enter \| to start \| Skip \| Esc |
| [006-briefing.png](006-briefing.png) | 10.8 | briefing | harbor_roofs | Postmaster Pim \| 30 m \| 0/5 \| +5 Letter \| Talk to Postmaster Pim on the Post Office Roof. \| DELIVER 5 LETTERS IN SALTBAY \| Talk to Postmaster Pim on the Harbor Roofs. \| FIND 5 STAMPS ON THE ROOFTOPS \| Collect 5 S |
| [007-first_play.png](007-first_play.png) | 13.5 | first_play | harbor_roofs | Talk to Postmaster Pim on the Harbor Roofs. |
| [008-state_area-clock_tower.png](008-state_area-clock_tower.png) | 229.1 | state_area-clock_tower | clock_tower | loaded "entered clock_tower" (play, tick 13715, clock_tower) |
| [009-quest_started.png](009-quest_started.png) | 231.1 | quest_started | clock_tower | main_route: Talk to Postmaster Pim on the Harbor Roofs. |
| [010-quest_started.png](010-quest_started.png) | 232.8 | quest_started | clock_tower | side_stamps: Collect 5 Stamps (0 of 5). 3 are on the Harbor Roofs. |
| [011-what_now.png](011-what_now.png) | 234.3 | what_now | clock_tower | the Tower Door \| 23/5 \| DELIVER 5 LETTERS IN SALTBAY \| Reach the Tower Door at the bottom of the Clock Tower. \| H \| Shift \| What now? \| H \| or \| Esc \| back to the game \| YOUR GOAL \| Bring the Letter to Bell M |
| [012-pause_menu.png](012-pause_menu.png) | 235.1 | pause_menu | clock_tower | the Tower Door \| 23/5 \| DELIVER 5 LETTERS IN SALTBAY \| Reach the Tower Door at the bottom of the Clock Tower. \| H \| Shift \| Paused \| Esc \| resume \| YOUR GOAL \| Bring the Letter to Bell Mailbox in the Clock Towe |
| [013-periodic.png](013-periodic.png) | 261.9 | periodic | clock_tower | Reach the Tower Door at the bottom of the Clock Tower. |
| [014-stuck_1.png](014-stuck_1.png) | 265.3 | stuck_1 | clock_tower | Reach the Tower Door at the bottom of the Clock Tower. \| 12.1 tiles from the marker |
| [015-stuck_2.png](015-stuck_2.png) | 290.3 | stuck_2 | clock_tower | Reach the Tower Door at the bottom of the Clock Tower. \| 15.2 tiles from the marker |
| [016-injected_jump.png](016-injected_jump.png) | 292.8 | injected_jump | clock_tower | moved to the marker (the Tower Door) at 19.0,177.5 |
| [017-periodic.png](017-periodic.png) | 294.4 | periodic | clock_tower | Place the Letter on the Bell Mailbox in the Clock Tower. |
| [018-quest_advanced.png](018-quest_advanced.png) | 296.2 | quest_advanced | clock_tower | main_route: Place the Letter on the Bell Mailbox in the Clock Tower. |
| [019-periodic.png](019-periodic.png) | 324.8 | periodic | clock_tower | Place the Letter on the Bell Mailbox in the Clock Tower. |
| [020-stuck_1.png](020-stuck_1.png) | 341.3 | stuck_1 | clock_tower | Place the Letter on the Bell Mailbox in the Clock Tower. \| 154.5 tiles from the marker |
| [021-periodic.png](021-periodic.png) | 355.7 | periodic | clock_tower | Place the Letter on the Bell Mailbox in the Clock Tower. |
| [022-stuck_2.png](022-stuck_2.png) | 377.4 | stuck_2 | clock_tower | Place the Letter on the Bell Mailbox in the Clock Tower. \| 154.6 tiles from the marker |
| [023-injected_jump.png](023-injected_jump.png) | 379.9 | injected_jump | clock_tower | moved to the marker (the Bell Mailbox) at 12.0,22.5 |
| [024-state_area-laundry_lanes.png](024-state_area-laundry_lanes.png) | 123.8 | state_area-laundry_lanes | laundry_lanes | loaded "entered laundry_lanes" (play, tick 7404, laundry_lanes) |
| [025-stuck_1.png](025-stuck_1.png) | 154.8 | stuck_1 | laundry_lanes | Place the Letter on the Washline Mailbox in the Laundry Lanes. \| 110.8 tiles from the marker |
| [026-periodic.png](026-periodic.png) | 159.4 | periodic | laundry_lanes | Place the Letter on the Washline Mailbox in the Laundry Lanes. |
| [027-stuck_2.png](027-stuck_2.png) | 180.8 | stuck_2 | laundry_lanes | Place the Letter on the Washline Mailbox in the Laundry Lanes. \| 110.5 tiles from the marker |
| [028-injected_jump.png](028-injected_jump.png) | 183.3 | injected_jump | laundry_lanes | moved to the marker (the Washline Mailbox) at 12.0,22.5 |
| [029-quest_advanced.png](029-quest_advanced.png) | 186.6 | quest_advanced | laundry_lanes | main_route: Place the Letter on the Lighthouse Mailbox on the Lighthouse Pier. Take the exit at the top right of the Laundry Lanes. |
| [030-periodic.png](030-periodic.png) | 190 | periodic | laundry_lanes | Open the chest on the Lighthouse Pier to get the Tower Key. Take the exit at the top right of the Laundry Lanes. |
| [031-stuck_1.png](031-stuck_1.png) | 211.7 | stuck_1 | laundry_lanes | Open the chest on the Lighthouse Pier to get the Tower Key. Take the exit at the top right of the Laundry Lanes. \| 28.3 tiles from the marker |
| [032-periodic.png](032-periodic.png) | 220.3 | periodic | laundry_lanes | Open the chest on the Lighthouse Pier to get the Tower Key. Take the exit at the top right of the Laundry Lanes. |
| [033-stuck_2.png](033-stuck_2.png) | 236.7 | stuck_2 | laundry_lanes | Open the chest on the Lighthouse Pier to get the Tower Key. Take the exit at the top right of the Laundry Lanes. \| 24.6 tiles from the marker |
| [034-injected_jump.png](034-injected_jump.png) | 239.4 | injected_jump | laundry_lanes | moved to the marker (the way to the Lighthouse Pier) at 33.5,12.0 |
| [035-area_lighthouse_pier.png](035-area_lighthouse_pier.png) | 245.3 | area_lighthouse_pier | lighthouse_pier | from laundry_lanes |
| [036-guide.png](036-guide.png) | 247.6 | guide | lighthouse_pier | Open the chest on the Lighthouse Pier to get the Tower Key. |
| [037-periodic.png](037-periodic.png) | 250.4 | periodic | lighthouse_pier | Open the chest on the Lighthouse Pier to get the Tower Key. |
| [038-state_area-lighthouse_pier.png](038-state_area-lighthouse_pier.png) | 176.4 | state_area-lighthouse_pier | lighthouse_pier | loaded "entered lighthouse_pier" (play, tick 10562, lighthouse_pier) |
| [039-hazard.png](039-hazard.png) | 199 | hazard | lighthouse_pier | put back on safe ground at 103.2,20 (was at 99.2,35.2), health 49/54 |
| [040-hazard.png](040-hazard.png) | 202.6 | hazard | lighthouse_pier | put back on safe ground at 103.2,20 (was at 96.9,20), health 44/54 |
| [041-hazard.png](041-hazard.png) | 205.8 | hazard | lighthouse_pier | put back on safe ground at 103,20 (was at 96.8,19.4), health 39/54 |
| [042-periodic.png](042-periodic.png) | 208.7 | periodic | lighthouse_pier | Open the chest on the Lighthouse Pier to get the Tower Key. |
| [043-hazard.png](043-hazard.png) | 211.1 | hazard | lighthouse_pier | put back on safe ground at 102.8,20 (was at 96.2,20), health 29/54 |
| [044-hazard.png](044-hazard.png) | 213.1 | hazard | lighthouse_pier | put back on safe ground at 102.7,20 (was at 96.2,20), health 29/54 |
| [045-periodic.png](045-periodic.png) | 239 | periodic | lighthouse_pier | Open the chest on the Lighthouse Pier to get the Tower Key. |
| [046-quest_advanced.png](046-quest_advanced.png) | 248.8 | quest_advanced | lighthouse_pier | main_route: Reach the Tower Door at the bottom of the Clock Tower. Take the exit at the right end of the Lighthouse Pier. |
| [047-area_clock_tower.png](047-area_clock_tower.png) | 262 | area_clock_tower | clock_tower | from lighthouse_pier |
| [048-guide.png](048-guide.png) | 263.7 | guide | clock_tower | Reach the Tower Door at the bottom of the Clock Tower. |
| [049-periodic.png](049-periodic.png) | 269.8 | periodic | clock_tower | Reach the Tower Door at the bottom of the Clock Tower. |
| [050-quest_advanced.png](050-quest_advanced.png) | 281.1 | quest_advanced | clock_tower | main_route: Place the Letter on the Bell Mailbox in the Clock Tower. |
| [051-periodic.png](051-periodic.png) | 300.4 | periodic | clock_tower | Place the Letter on the Bell Mailbox in the Clock Tower. |
| [052-stuck_1.png](052-stuck_1.png) | 319.2 | stuck_1 | clock_tower | Place the Letter on the Bell Mailbox in the Clock Tower. \| 161.9 tiles from the marker |

## Travel

| From | To | Tiles by route | How | Sim s | Ridden s | On foot s | Tiles/s | Crashes | Skids | Condition | Reached |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 29.5,188 | the Tower Door | 15 | on foot | 61.9 | 0 | 53.6 | 0.2 | 0 | 0 |  | yes |
| 4.5,133 | the Washline Mailbox | 111 | on foot | 62.6 | 0 | 53.4 | 1.8 | 0 | 0 |  | yes |
| 12,23 | the way to the Lighthouse Pier | 24 | on foot | 60.5 | 0 | 55 | 0.4 | 0 | 0 |  | no |
| 202.9,25 | the Lighthouse Mailbox | 7 | on foot | 3.7 | 0 | 0 | 1.9 | 0 | 0 |  | yes |
| 210,27 | the way to the Clock Tower | 23 | on foot | 14.9 | 0 | 9.6 | 1.5 | 0 | 0 |  | no |
| 25.5,188 | the Tower Door | 12 | on foot | 17.8 | 0 | 14.3 | 0.7 | 0 | 0 |  | no |

## Findings

| Type | What | When | Detail | Shot |
|---|---|---|---|---|
| stuck | episode 1 | sim 265.2s | clock_tower at 30.2,182: "Reach the Tower Door at the bottom of the Clock Tower."; 12.1 tiles from the Tower Door; tried follow the guide marker | 014-stuck_1.png |
| stuck | episode 2 | sim 290.3s | clock_tower at 31.6,186: "Reach the Tower Door at the bottom of the Clock Tower."; 15.2 tiles from the Tower Door; tried follow the guide marker, jump, back off, re-path | 015-stuck_2.png |
| stuck | episode 1 | sim 341.3s | clock_tower at 31.6,175.8: "Place the Letter on the Bell Mailbox in the Clock Tower."; 154.5 tiles from the Bell Mailbox; tried follow the guide marker | 020-stuck_1.png |
| stuck | episode 2 | sim 377.3s | clock_tower at 30.3,176: "Place the Letter on the Bell Mailbox in the Clock Tower."; 154.6 tiles from the Bell Mailbox; tried follow the guide marker, jump, back off, re-path | 022-stuck_2.png |
| stuck | episode 1 | sim 154.8s | laundry_lanes at 4.4,133: "Place the Letter on the Washline Mailbox in the Laundry Lanes."; 110.8 tiles from the Washline Mailbox; tried follow the guide marker | 025-stuck_1.png |
| stuck | episode 2 | sim 180.8s | laundry_lanes at 11,133: "Place the Letter on the Washline Mailbox in the Laundry Lanes."; 110.5 tiles from the Washline Mailbox; tried follow the guide marker, jump, back off, re-path | 027-stuck_2.png |
| stuck | episode 1 | sim 211.6s | laundry_lanes at 6.3,19.7: "Open the chest on the Lighthouse Pier to get the Tower Key. Take the exit at the top right of the Laundry Lanes."; 28.3 tiles from the way to the Lighthouse Pier; tried follow the guide marker | 031-stuck_1.png |
| stuck | episode 2 | sim 236.7s | laundry_lanes at 10.2,20: "Open the chest on the Lighthouse Pier to get the Tower Key. Take the exit at the top right of the Laundry Lanes."; 24.6 tiles from the way to the Lighthouse Pier; tried follow the guide marker, jump, back off, re-path | 033-stuck_2.png |
| stuck | episode 1 | sim 319.1s | clock_tower at 31.6,183.2: "Place the Letter on the Bell Mailbox in the Clock Tower."; 161.9 tiles from the Bell Mailbox; tried follow the guide marker | 052-stuck_1.png |
| injected | jump | sim 15.8s | start from area-clock_tower.json: loaded "entered clock_tower" (play, tick 13715, clock_tower) |  |
| injected | jump | sim 290.3s | moved to the marker (the Tower Door) at 19.0,177.5 |  |
| injected | jump | sim 377.3s | moved to the marker (the Bell Mailbox) at 12.0,22.5 |  |
| injected | jump | sim 382.4s | start from area-laundry_lanes.json: loaded "entered laundry_lanes" (play, tick 7404, laundry_lanes) |  |
| injected | jump | sim 180.8s | moved to the marker (the Washline Mailbox) at 12.0,22.5 |  |
| injected | jump | sim 236.7s | moved to the marker (the way to the Lighthouse Pier) at 33.5,12.0 |  |
| injected | jump | sim 276.4s | start from area-lighthouse_pier.json: loaded "entered lighthouse_pier" (play, tick 10562, lighthouse_pier) |  |
| hazard | touch | sim 198.9s | lighthouse_pier from 99.2,35.2 put back at 103.2,20, health 49/54 |  |
| hazard | touch | sim 202.5s | lighthouse_pier from 96.9,20 put back at 103.2,20, health 44/54 |  |
| hazard | touch | sim 205.7s | lighthouse_pier from 96.8,19.4 put back at 103,20, health 39/54 |  |
| hazard | touch | sim 211s | lighthouse_pier from 96.2,20 put back at 102.8,20, health 29/54 |  |
| hazard | touch | sim 211s | lighthouse_pier from 96.2,20 put back at 102.7,20, health 29/54 |  |
| hazard | touch | sim 217.4s | lighthouse_pier from 98.8,35.6 put back at 102.7,20, health 24/54 |  |
| hazard | touch | sim 218.4s | lighthouse_pier from 96.4,20 put back at 102.7,20, health 19/54 |  |

## Totals

- Sim time played: 458 s (7.6 min); wall time 9.0 min
- Got without injection: until sim 290.3s, "Reach the Tower Door at the bottom of the Clock Tower."
- Ending reached: no
- Events seen: move_fx 511, object 49, pickup 20, tell 20, player_hurt 7, hitstop 7, shake 7, flash 7, respawn 7, quest 6, ambience 5, toast 5, hint 4, banner 3, area 2, dialogue 1, ability 1, checkpoint 1
