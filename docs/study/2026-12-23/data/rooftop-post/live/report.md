# Live playthrough: Rooftop Express

- Page: http://127.0.0.1:5404/player.html (game )
- View: side; renderer 2d; camera game default; size 1280x720 (played at 640x360)
- Key bindings (player): ArrowUp pressed as KeyW, ArrowDown pressed as KeyS, ArrowLeft pressed as KeyA, ArrowRight pressed as KeyD, KeyQ pressed as KeyL, ShiftRight pressed as ShiftLeft, @exit pressed as KeyE, @handbrake pressed as ShiftLeft, @horn pressed as Space
- Mode: guide; started 2026-12-24T00:55:14.686Z
- Played 867 sim seconds in 24.0 wall minutes (0.60 sim s per wall s)
- Sizes: played at 640x360, resized to 1280x720 for each screenshot and its DOM pass (128 resizes, 33 did not settle in time)
  - Playing at 640x360: 18.24 wall min, 771.4 sim s, 10.56 frames/s, 42.28 sim s per wall min
  - Shooting at 1280x720: 5.75 wall min, 95.7 sim s, 3.55 frames/s, 16.64 sim s per wall min
  - Overall: 36.14 sim s per wall min
- Frame rate at the beats (the page's 2 s window, mixed sizes when playing smaller): median 8.2 fps (min 1.5, max 22.8); software WebGL, so judge durations by sim time
- Quest stages passed: 3; open: main_route at step 3 of 7 (0/1: Place the Letter on the Fruit Stall Mailbox in the Market Awnings.)
- Quests done: 1; no injected jump
- Ending: not reached
- Gave up at: "Place the Letter on the Fruit Stall Mailbox in the Market Awnings." (market_awnings 236.3,26)
- Deaths: 6 (by the sim's death event); hazard touches put back on safe ground: 51; stuck points: 7; injected jumps: 0; screenshots: 64
- Errors: 0 console/page errors; 0 failed requests; 0 distinct HUD findings

## Run

| Shot | Sim s | Beat | Area | Guide / note |
|---|---|---|---|---|
| [001-page.png](001-page.png) | 0 | page | harbor_roofs | gen_engine player |
| [002-title.png](002-title.png) | 1.5 | title | harbor_roofs | Rooftop Express \| Run and leap across seaside rooftops to deliver 1 Letters before the Post Office closes. \| YOUR GOAL \| Bring the Letter to Bell Mailbox in the Clock Tower to finish your route. \| Press \| Enter \| t |
| [003-intro_1.png](003-intro_1.png) | 3.5 | intro_1 | harbor_roofs | Deliver all 1 Letters across Saltbay before the Post Office closes at the bell. \| Press \| Enter \| to continue \| Skip \| Esc |
| [004-intro_2.png](004-intro_2.png) | 5.6 | intro_2 | harbor_roofs | Start in Harbor Roofs. Talk to Postmaster Pim at the Post Office Roof. \| Press \| Enter \| to continue \| Skip \| Esc |
| [005-intro_3.png](005-intro_3.png) | 7.8 | intro_3 | harbor_roofs | Each delivery gives you a new move, and the next street needs it. \| Press \| Enter \| to start \| Skip \| Esc |
| [006-briefing.png](006-briefing.png) | 10 | briefing | harbor_roofs | Postmaster Pim \| 30 m \| 0/5 \| +5 Letter \| Talk to Postmaster Pim on the Post Office Roof. \| DELIVER 5 LETTERS IN SALTBAY \| Talk to Postmaster Pim on the Harbor Roofs. \| FIND 5 STAMPS ON THE ROOFTOPS \| Collect 5 S |
| [007-first_play.png](007-first_play.png) | 13.8 | first_play | harbor_roofs | Talk to Postmaster Pim on the Harbor Roofs. |
| [008-quest_started.png](008-quest_started.png) | 16.8 | quest_started | harbor_roofs | main_route: Talk to Postmaster Pim on the Harbor Roofs. |
| [009-quest_started.png](009-quest_started.png) | 19.3 | quest_started | harbor_roofs | side_stamps: Collect 5 Stamps (0 of 5). 3 are on the Harbor Roofs. |
| [010-what_now.png](010-what_now.png) | 22.9 | what_now | harbor_roofs | Postmaster Pim \| 20 m \| 0/5 \| DELIVER 5 LETTERS IN SALTBAY \| Talk to Postmaster Pim on the Harbor Roofs. \| FIND 5 STAMPS ON THE ROOFTOPS \| Collect 5 Stamps (0 of 5). 3 are on the Harbor Roofs. \| 0/5 \| H \| What n |
| [011-periodic.png](011-periodic.png) | 47.6 | periodic | harbor_roofs | Talk to Postmaster Pim on the Harbor Roofs. |
| [012-pause_menu.png](012-pause_menu.png) | 61.3 | pause_menu | harbor_roofs | Postmaster Pim \| 0/5 \| DELIVER 5 LETTERS IN SALTBAY \| Talk to Postmaster Pim on the Harbor Roofs. \| FIND 5 STAMPS ON THE ROOFTOPS \| Collect 5 Stamps (0 of 5). 3 are on the Harbor Roofs. \| 0/5 \| H \| Paused \| Esc  |
| [013-quest_advanced.png](013-quest_advanced.png) | 68.3 | quest_advanced | harbor_roofs | main_route: Place the Letter on the Bakery Mailbox on the Harbor Roofs. |
| [014-dialogue.png](014-dialogue.png) | 70 | dialogue | harbor_roofs | Postmaster Pim: Zip, my speedy friend, bring the Letter to Bakery Mailbox. Nana Bun is waiting. The Post Office closes at the bell! |
| [015-dialogue.png](015-dialogue.png) | 72.7 | dialogue | harbor_roofs | Postmaster Pim: You have 1 Letters in total. Tick tock, go go go! |
| [016-periodic.png](016-periodic.png) | 77.7 | periodic | harbor_roofs | Open the chest on the Harbor Roofs to get the Quick Laces. |
| [017-periodic.png](017-periodic.png) | 108.3 | periodic | harbor_roofs | Open the chest on the Harbor Roofs to get the Quick Laces. |
| [018-periodic.png](018-periodic.png) | 139.2 | periodic | harbor_roofs | Open the chest on the Harbor Roofs to get the Quick Laces. |
| [019-periodic.png](019-periodic.png) | 169.9 | periodic | harbor_roofs | Open the chest on the Harbor Roofs to get the Quick Laces. |
| [020-stuck_1.png](020-stuck_1.png) | 195.1 | stuck_1 | harbor_roofs | Open the chest on the Harbor Roofs to get the Quick Laces. \| 3.8 tiles from the marker |
| [021-periodic.png](021-periodic.png) | 201 | periodic | harbor_roofs | Open the chest on the Harbor Roofs to get the Quick Laces. |
| [022-guide.png](022-guide.png) | 226.4 | guide | harbor_roofs | Place the Letter on the Bakery Mailbox on the Harbor Roofs. |
| [023-periodic.png](023-periodic.png) | 231.2 | periodic | harbor_roofs | Place the Letter on the Bakery Mailbox on the Harbor Roofs. |
| [024-death.png](024-death.png) | 233.2 | death | harbor_roofs | The spikes knocked you down on the Harbor Roofs. Go around the spikes, or dash over them. |
| [025-hazard.png](025-hazard.png) | 245.9 | hazard | harbor_roofs | put back on safe ground at 148.3,23 (was at 157.3,29), health 49/54 |
| [026-periodic.png](026-periodic.png) | 261.8 | periodic | harbor_roofs | Place the Letter on the Bakery Mailbox on the Harbor Roofs. |
| [027-periodic.png](027-periodic.png) | 293 | periodic | harbor_roofs | Place the Letter on the Bakery Mailbox on the Harbor Roofs. |
| [028-hazard.png](028-hazard.png) | 295.4 | hazard | harbor_roofs | put back on safe ground at 161.7,25 (was at 161.7,26.6), health 44/54 |
| [029-hazard.png](029-hazard.png) | 301.4 | hazard | harbor_roofs | put back on safe ground at 161.7,25 (was at 161.1,25.2), health 39/54 |
| [030-stuck_1.png](030-stuck_1.png) | 308.3 | stuck_1 | harbor_roofs | Place the Letter on the Bakery Mailbox on the Harbor Roofs. \| 9.4 tiles from the marker |
| [031-hazard.png](031-hazard.png) | 313 | hazard | harbor_roofs | put back on safe ground at 161.7,25 (was at 161.7,31.9), health 29/54 |
| [032-hazard.png](032-hazard.png) | 315.3 | hazard | harbor_roofs | put back on safe ground at 161.7,25 (was at 161.7,31.9), health 29/54 |
| [033-periodic.png](033-periodic.png) | 323.8 | periodic | harbor_roofs | Place the Letter on the Bakery Mailbox on the Harbor Roofs. |
| [034-quest_advanced.png](034-quest_advanced.png) | 331.2 | quest_advanced | harbor_roofs | main_route: Place the Letter on the Fruit Stall Mailbox in the Market Awnings. Take the exit at the right end of the Harbor Roofs. |
| [035-periodic.png](035-periodic.png) | 353.9 | periodic | harbor_roofs | Open the chest in the Market Awnings to get the Spring Sneakers. Take the exit at the right end of the Harbor Roofs. |
| [036-area_market_awnings.png](036-area_market_awnings.png) | 359.7 | area_market_awnings | market_awnings | from harbor_roofs |
| [037-guide.png](037-guide.png) | 361.5 | guide | market_awnings | Open the chest in the Market Awnings to get the Spring Sneakers. |
| [038-periodic.png](038-periodic.png) | 384.1 | periodic | market_awnings | Open the chest in the Market Awnings to get the Spring Sneakers. |
| [039-periodic.png](039-periodic.png) | 414.8 | periodic | market_awnings | Open the chest in the Market Awnings to get the Spring Sneakers. |
| [040-death.png](040-death.png) | 444 | death | market_awnings | The spikes knocked you down in the Market Awnings. Go around the spikes, or dash over them. |
| [041-periodic.png](041-periodic.png) | 447.7 | periodic | market_awnings | Open the chest in the Market Awnings to get the Spring Sneakers. |
| [042-periodic.png](042-periodic.png) | 478.7 | periodic | market_awnings | Open the chest in the Market Awnings to get the Spring Sneakers. |
| [043-periodic.png](043-periodic.png) | 508.8 | periodic | market_awnings | Open the chest in the Market Awnings to get the Spring Sneakers. |
| [044-stuck_1.png](044-stuck_1.png) | 538.3 | stuck_1 | market_awnings | Open the chest in the Market Awnings to get the Spring Sneakers. \| 134.1 tiles from the marker |
| [045-periodic.png](045-periodic.png) | 541.7 | periodic | market_awnings | Open the chest in the Market Awnings to get the Spring Sneakers. |
| [046-quest_done.png](046-quest_done.png) | 545.6 | quest_done | market_awnings | side_stamps: Find 5 Stamps on the Rooftops |
| [047-periodic.png](047-periodic.png) | 572.7 | periodic | market_awnings | Open the chest in the Market Awnings to get the Spring Sneakers. |
| [048-periodic.png](048-periodic.png) | 602.8 | periodic | market_awnings | Open the chest in the Market Awnings to get the Spring Sneakers. |
| [049-death.png](049-death.png) | 605.8 | death | market_awnings | The spikes knocked you down in the Market Awnings. Go around the spikes, or dash over them. |
| [050-death.png](050-death.png) | 625.6 | death | market_awnings | The spikes knocked you down in the Market Awnings. Go around the spikes, or dash over them. |
| [051-periodic.png](051-periodic.png) | 633.4 | periodic | market_awnings | Open the chest in the Market Awnings to get the Spring Sneakers. |
| [052-death.png](052-death.png) | 655.5 | death | market_awnings | The spikes knocked you down in the Market Awnings. Go around the spikes, or dash over them. |
| [053-periodic.png](053-periodic.png) | 663.5 | periodic | market_awnings | Open the chest in the Market Awnings to get the Spring Sneakers. |
| [054-stuck_1.png](054-stuck_1.png) | 666.9 | stuck_1 | market_awnings | Open the chest in the Market Awnings to get the Spring Sneakers. \| 95.5 tiles from the marker |
| [055-periodic.png](055-periodic.png) | 694.3 | periodic | market_awnings | Open the chest in the Market Awnings to get the Spring Sneakers. |
| [056-guide.png](056-guide.png) | 716.9 | guide | market_awnings | Place the Letter on the Fruit Stall Mailbox in the Market Awnings. |
| [057-periodic.png](057-periodic.png) | 725.1 | periodic | market_awnings | Place the Letter on the Fruit Stall Mailbox in the Market Awnings. |
| [058-periodic.png](058-periodic.png) | 755.1 | periodic | market_awnings | Place the Letter on the Fruit Stall Mailbox in the Market Awnings. |
| [059-stuck_1.png](059-stuck_1.png) | 784.2 | stuck_1 | market_awnings | Place the Letter on the Fruit Stall Mailbox in the Market Awnings. \| 1.3 tiles from the marker |
| [060-periodic.png](060-periodic.png) | 788.1 | periodic | market_awnings | Place the Letter on the Fruit Stall Mailbox in the Market Awnings. |
| [061-periodic.png](061-periodic.png) | 819 | periodic | market_awnings | Place the Letter on the Fruit Stall Mailbox in the Market Awnings. |
| [062-stuck_2.png](062-stuck_2.png) | 824.3 | stuck_2 | market_awnings | Place the Letter on the Fruit Stall Mailbox in the Market Awnings. \| 2.2 tiles from the marker |
| [063-periodic.png](063-periodic.png) | 849.2 | periodic | market_awnings | Place the Letter on the Fruit Stall Mailbox in the Market Awnings. |
| [064-stuck_3.png](064-stuck_3.png) | 864.8 | stuck_3 | market_awnings | Place the Letter on the Fruit Stall Mailbox in the Market Awnings. \| 1.3 tiles from the marker |
|  | 864.7 | gave_up | market_awnings | stuck at "Place the Letter on the Fruit Stall Mailbox in the Market Awnings." after 3 tries; --mode tour jumps ahead |

## Travel

| From | To | Tiles by route | How | Sim s | Ridden s | On foot s | Tiles/s | Crashes | Skids | Condition | Reached |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 3.5,28 | Postmaster Pim | 28 | on foot | 53.9 | 0 | 44.3 | 0.5 | 0 | 0 |  | yes |
| 32.3,29 | the chest | 109 | on foot | 153.2 | 0 | 149.7 | 0.7 | 0 | 0 |  | no |
| 147.7,23 | the Bakery Mailbox | 21 | on foot | 104.1 | 0 | 100.3 | 0.2 | 0 | 0 |  | yes |
| 169.8,25 | the way to the Market Awnings | 44 | on foot | 30.4 | 0 | 24.8 | 1.4 | 0 | 0 |  | no |
| 9.7,30 | the chest | 205 | on foot | 355.6 | 0 | 351.3 | 0.6 | 0 | 0 |  | yes |

## Findings

| Type | What | When | Detail | Shot |
|---|---|---|---|---|
| stuck | episode 1 | sim 195.1s | harbor_roofs at 145,23: "Open the chest on the Harbor Roofs to get the Quick Laces."; 3.8 tiles from the chest; tried follow the guide marker | 020-stuck_1.png |
| stuck | episode 1 | sim 308.2s | harbor_roofs at 161.7,31: "Place the Letter on the Bakery Mailbox on the Harbor Roofs."; 9.4 tiles from the Bakery Mailbox; tried follow the guide marker | 030-stuck_1.png |
| stuck | episode 1 | sim 538.2s | market_awnings at 80.7,33: "Open the chest in the Market Awnings to get the Spring Sneakers."; 134.1 tiles from the chest; tried follow the guide marker | 044-stuck_1.png |
| stuck | episode 1 | sim 666.8s | market_awnings at 119.4,34.6: "Open the chest in the Market Awnings to get the Spring Sneakers."; 95.5 tiles from the chest; tried follow the guide marker | 054-stuck_1.png |
| stuck | episode 1 | sim 784.1s | market_awnings at 236.3,26: "Place the Letter on the Fruit Stall Mailbox in the Market Awnings."; 1.3 tiles from the Fruit Stall Mailbox; tried follow the guide marker | 059-stuck_1.png |
| stuck | episode 2 | sim 824.3s | market_awnings at 239.7,26: "Place the Letter on the Fruit Stall Mailbox in the Market Awnings."; 2.2 tiles from the Fruit Stall Mailbox; tried follow the guide marker, jump, back off, re-path | 062-stuck_2.png |
| stuck | episode 3 | sim 864.7s | market_awnings at 236.3,26: "Place the Letter on the Fruit Stall Mailbox in the Market Awnings."; 1.3 tiles from the Fruit Stall Mailbox; tried follow the guide marker, jump, back off, re-path, wander and come back | 064-stuck_3.png |
| death | death | sim 233s | harbor_roofs at 161.7,37.4: The spikes knocked you down on the Harbor Roofs. Go around the spikes, or dash over them. |  |
| death | death | sim 443.8s | market_awnings at 90.7,37.2: The spikes knocked you down in the Market Awnings. Go around the spikes, or dash over them. |  |
| death | death | sim 511.1s | market_awnings at 76.3,28: (no death text) |  |
| death | death | sim 605.7s | market_awnings at 147.1,28.5: The spikes knocked you down in the Market Awnings. Go around the spikes, or dash over them. |  |
| death | death | sim 625.5s | market_awnings at 120.4,37.4: The spikes knocked you down in the Market Awnings. Go around the spikes, or dash over them. |  |
| death | death | sim 655.3s | market_awnings at 146.6,28.2: The spikes knocked you down in the Market Awnings. Go around the spikes, or dash over them. |  |
| hazard | touch | sim 245.7s | harbor_roofs from 157.3,29 put back at 148.3,23, health 49/54 |  |
| hazard | touch | sim 295.4s | harbor_roofs from 161.7,26.6 put back at 161.7,25, health 44/54 |  |
| hazard | touch | sim 301.3s | harbor_roofs from 161.1,25.2 put back at 161.7,25, health 39/54 |  |
| hazard | touch | sim 312.8s | harbor_roofs from 161.7,31.9 put back at 161.7,25, health 29/54 |  |
| hazard | touch | sim 312.8s | harbor_roofs from 161.7,31.9 put back at 161.7,25, health 29/54 |  |
| hazard | touch | sim 321.4s | harbor_roofs from 159.9,26.4 put back at 161.7,25, health 24/54 |  |
| hazard | touch | sim 356.3s | harbor_roofs from 204.7,27.2 put back at 198.3,22, health 19/54 |  |
| hazard | touch | sim 417.3s | market_awnings from 72.7,31.9 put back at 70.3,28, health 14/54 |  |
| hazard | touch | sim 419.7s | market_awnings from 79.3,33.4 put back at 70.3,28, health 9/54 |  |
| hazard | touch | sim 432s | market_awnings from 77.7,28.8 put back at 76.3,28, health 4/54 |  |
| hazard | touch | sim 457.9s | market_awnings from 24.4,32 put back at 31.3,30, health 49/54 |  |
| hazard | touch | sim 463s | market_awnings from 21,29 put back at 19.8,29, health 44/54 |  |
| hazard | touch | sim 468.3s | market_awnings from 25.9,30 put back at 25.7,30, health 39/54 |  |
| hazard | touch | sim 470.2s | market_awnings from 25.2,29.3 put back at 30.2,30, health 34/54 |  |
| hazard | touch | sim 473.8s | market_awnings from 35.2,31 put back at 36.3,31, health 29/54 |  |
| hazard | touch | sim 475s | market_awnings from 33.2,31 put back at 32.8,31, health 24/54 |  |
| hazard | touch | sim 497.9s | market_awnings from 76,28 put back at 76.3,28, health 24/54 |  |
| hazard | touch | sim 499.5s | market_awnings from 76.9,28.4 put back at 76.3,28, health 14/54 |  |
| hazard | touch | sim 501.3s | market_awnings from 76.4,28 put back at 76.3,28, health 9/54 |  |
| hazard | touch | sim 511.1s | market_awnings from 80.7,35 put back at 76.3,28, health 4/54 |  |
| hazard | touch | sim 535.1s | market_awnings from 76.5,28 put back at 76.3,28, health 49/54 |  |
| hazard | touch | sim 544.1s | market_awnings from 80.7,34.8 put back at 76.3,28, health 39/54 |  |
| hazard | touch | sim 544.1s | market_awnings from 80.7,34.8 put back at 72.8,28, health 39/54 |  |
| hazard | touch | sim 549.4s | market_awnings from 80.7,31 put back at 72.9,28, health 34/54 |  |
| hazard | touch | sim 559.3s | market_awnings from 90.7,36.7 put back at 86.3,28, health 29/54 |  |
| hazard | touch | sim 563.8s | market_awnings from 118.9,27 put back at 110.4,27, health 49/54 |  |
| hazard | touch | sim 566.8s | market_awnings from 121.8,30.3 put back at 113.7,27, health 44/54 |  |
| hazard | touch | sim 575s | market_awnings from 115.3,33 put back at 110.3,27, health 39/54 |  |
| hazard | touch | sim 580.4s | market_awnings from 118.5,33.2 put back at 109.2,27, health 34/54 |  |
| hazard | touch | sim 584.9s | market_awnings from 117.8,30.4 put back at 109.5,27, health 29/54 |  |
| hazard | touch | sim 598.1s | market_awnings from 141.3,26.5 put back at 134.7,27, health 24/54 |  |
| hazard | touch | sim 599.4s | market_awnings from 140.6,28 put back at 140,28, health 19/54 |  |
| hazard | touch | sim 600.3s | market_awnings from 140,28 put back at 140,28, health 19/54 |  |
| hazard | touch | sim 601.5s | market_awnings from 141.6,28 put back at 140,28, health 14/54 |  |
| hazard | touch | sim 604.5s | market_awnings from 140.8,28 put back at 140,28, health 4/54 |  |
| hazard | touch | sim 616s | market_awnings from 118.9,33.4 put back at 115.3,27, health 34/54 |  |
| hazard | touch | sim 617.9s | market_awnings from 117.1,29 put back at 115.3,27, health 29/54 |  |
| hazard | touch | sim 618.7s | market_awnings from 119.1,33.8 put back at 115.3,27, health 24/54 |  |
| hazard | touch | sim 620.5s | market_awnings from 116.5,28 put back at 115.3,27, health 19/54 |  |
| hazard | touch | sim 621.5s | market_awnings from 119.1,33.8 put back at 115.3,27, health 14/54 |  |
| hazard | touch | sim 623s | market_awnings from 116.2,27.6 put back at 115.3,27, health 9/54 |  |
| hazard | touch | sim 624.6s | market_awnings from 118.6,32.6 put back at 115.3,27, health 4/54 |  |
| hazard | touch | sim 644.3s | market_awnings from 133.3,27 put back at 135,27, health 39/54 |  |
| hazard | touch | sim 645.6s | market_awnings from 135.2,27 put back at 137,27, health 39/54 |  |
| hazard | touch | sim 647.8s | market_awnings from 138.6,27.8 put back at 137,27, health 29/54 |  |
| hazard | touch | sim 650.2s | market_awnings from 137.8,27.2 put back at 139.9,28, health 24/54 |  |
| hazard | touch | sim 651.1s | market_awnings from 146.7,28.1 put back at 139.9,28, health 19/54 |  |
| hazard | touch | sim 652s | market_awnings from 140,28 put back at 139.9,28, health 14/54 |  |
| hazard | touch | sim 652.9s | market_awnings from 139.9,28 put back at 139.9,28, health 9/54 |  |
| hazard | touch | sim 654.1s | market_awnings from 139.9,28 put back at 139.9,28, health 4/54 |  |
| hazard | touch | sim 671.6s | market_awnings from 115.3,27 put back at 115.3,27, health 34/54 |  |

## Totals

- Sim time played: 867 s (14.5 min); wall time 24.0 min
- Got without injection: the whole run (1 quests done)
- Ending reached: no
- Events seen: move_fx 623, respawn 98, shake 81, player_hurt 75, hitstop 75, flash 75, pickup 13, object 11, ambience 9, hint 6, death 6, dialogue 5, quest 5, toast 5, checkpoint 5, banner 2, ability 2, area 1
