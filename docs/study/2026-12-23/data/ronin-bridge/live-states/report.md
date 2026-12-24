# Live playthrough: Red Maple Pass

- Page: http://127.0.0.1:5391/player.html (game p3ujdcwhd7pjtvrf)
- View: top; renderer 2d; camera game default; size 1280x720 (played at 640x360)
- Key bindings (player): ArrowUp pressed as KeyW, ArrowDown pressed as KeyS, ArrowLeft pressed as KeyA, ArrowRight pressed as KeyD, KeyQ pressed as KeyL, ShiftRight pressed as ShiftLeft, @exit pressed as KeyE, @handbrake pressed as ShiftLeft, @horn pressed as Space
- Mode: tour; started from study-runs/f/ronin-bridge/states-extra; started 2026-12-23T19:31:08.374Z
- Played 735 sim seconds in 13.9 wall minutes (0.88 sim s per wall s) over 6 saved state(s)
- Sizes: played at 640x360, resized to 1280x720 for each screenshot and its DOM pass (168 resizes, 21 did not settle in time)
  - Playing at 640x360: 11 wall min, 645.5 sim s, 22.22 frames/s, 58.69 sim s per wall min
  - Shooting at 1280x720: 2.88 wall min, 110.3 sim s, 8.31 frames/s, 38.32 sim s per wall min
  - Overall: 54.45 sim s per wall min
- Frame rate at the beats (the page's 2 s window, mixed sizes when playing smaller): median 18.2 fps (min 5.3, max 35.2); software WebGL, so judge durations by sim time
- Quest stages passed: 8; open: free_the_bridges at step 4 of 5 (0/1: Reach the Moon Courtyard in the northeast of the Kuroda Castle.); fumis_errand at step 1 of 2 (0/1: Bring Fumi's Letter to Jiro in Maple Pass. Take the southwest exit from the Kuro)
- Quests done: 0; first injected jump at sim 55.4s (Talk to Elder Sato at Elder's House in Kaede Village.)
- Ending: not reached
- Deaths: 24 (by the sim's death event); hazard touches put back on safe ground: 0; stuck points: 5; injected jumps: 8; screenshots: 84
- Boss touch: kuroda: touching it hurt (60 -> 30)
- Errors: 0 console/page errors; 0 failed requests; 0 distinct HUD findings

## Saved states played

| State | Mission | Sim s played | Mission passed | Injected jumps | Result | Loaded |
|---|---|---|---|---|---|---|
| 1-kuroda-last-hit.json | - | 122.1 | no | 0 | time | loaded "1-kuroda-last-hit" (play, tick 5341, kuroda_castle) |
| 2-jiro.json | - | 122.7 | no | 0 | time | loaded "2-jiro" (play, tick 508, maple_pass) |
| 3-tomoe.json | - | 122.5 | no | 1 | time | loaded "3-tomoe" (play, tick 97, kaede_village) |
| 4-shrine.json | - | 122.4 | no | 1 | time | loaded "4-shrine" (play, tick 97, kaede_village) |
| 5-boss-kuroda.json | - | 122.5 | no | 0 | time | loaded "kuroda appears" (play, tick 5246, kuroda_castle) |
| 6-maple-pass.json | - | 122.6 | no | 0 | time | loaded "entered maple_pass" (play, tick 413, maple_pass) |

## Run

| Shot | Sim s | Beat | Area | Guide / note |
|---|---|---|---|---|
| [001-page.png](001-page.png) | 0.2 | page | kaede_village | gen_engine player |
| [002-title.png](002-title.png) | 4.3 | title | kaede_village | Red Maple Pass \| Free three mountain bridges with sword and bow, then duel bandit lord Kuroda. \| YOUR GOAL \| Defeat Kuroda in the Kuroda Castle to free Red Maple Pass. \| Press \| Enter \| to begin |
| [003-intro_1.png](003-intro_1.png) | 6.6 | intro_1 | kaede_village | Kuroda, the bandit lord, holds the three bridges. Defeat him in the Kuroda Castle. \| Press \| Enter \| to continue \| Skip \| Esc |
| [004-intro_2.png](004-intro_2.png) | 8.8 | intro_2 | kaede_village | Start in Kaede Village. Talk to Elder Sato at Elder's House. \| Press \| Enter \| to continue \| Skip \| Esc |
| [005-intro_3.png](005-intro_3.png) | 11.2 | intro_3 | kaede_village | Without the bridges free, the village must keep paying tribute. \| Press \| Enter \| to start \| Skip \| Esc |
| [006-briefing.png](006-briefing.png) | 13.7 | briefing | kaede_village | Elder Sato \| 0 \| FREE THE THREE BRIDGES \| Talk to Elder Sato at Elder's House in Kaede Village. \| BRING FUMI'S LETTER TO JIRO \| Bring Fumi's Letter to Jiro in Maple Pass. Take the north exit from Kaede Village. \| H |
| [007-first_play.png](007-first_play.png) | 16.4 | first_play | kaede_village | Talk to Elder Sato at Elder's House in Kaede Village. |
| [008-state_1-kuroda-last-hit.png](008-state_1-kuroda-last-hit.png) | 89.6 | state_1-kuroda-last-hit | kuroda_castle | loaded "1-kuroda-last-hit" (play, tick 5341, kuroda_castle) |
| [009-quest_started.png](009-quest_started.png) | 91.7 | quest_started | kuroda_castle | free_the_bridges: Talk to Elder Sato at Elder's House in Kaede Village. |
| [010-quest_started.png](010-quest_started.png) | 93.9 | quest_started | kuroda_castle | fumis_errand: Bring Fumi's Letter to Jiro in Maple Pass. Take the north exit from Kaede Village. |
| [011-what_now.png](011-what_now.png) | 95.6 | what_now | kuroda_castle | Kuroda \| 3 m \| 3 \| FREE THE THREE BRIDGES \| Defeat Kuroda in the Kuroda Castle. \| BRING FUMI'S LETTER TO JIRO \| Bring Fumi's Letter to Jiro in Maple Pass. Take the southwest exit from the Kuroda Castle. \| H \| Kur |
| [012-pause_menu.png](012-pause_menu.png) | 96.3 | pause_menu | kuroda_castle | Kuroda \| 3 m \| 3 \| FREE THE THREE BRIDGES \| Defeat Kuroda in the Kuroda Castle. \| BRING FUMI'S LETTER TO JIRO \| Bring Fumi's Letter to Jiro in Maple Pass. Take the southwest exit from the Kuroda Castle. \| H \| Kur |
| [013-boss_kuroda.png](013-boss_kuroda.png) | 104 | boss_kuroda | kuroda_castle | I once guarded this village, Akane. Now I guard these hills. Raise your guard and bounce my arrows back at me! |
| [014-boss_touch_kuroda.png](014-boss_touch_kuroda.png) | 109.2 | boss_touch_kuroda | kuroda_castle | touching it hurt: health 60 -> 30, 2 hit(s) for 60 while touching, 5.35 s after the intro |
| [015-death.png](015-death.png) | 111.3 | death | kuroda_castle | Kuroda beat you in the Moon Courtyard. Block his arrows just before they hit to send them back, then strike while he recovers. |
| [016-periodic.png](016-periodic.png) | 122 | periodic | kuroda_castle | Defeat Kuroda in the Kuroda Castle. |
| [017-death.png](017-death.png) | 131 | death | kuroda_castle | Kuroda beat you in the Moon Courtyard. Block his arrows just before they hit to send them back, then strike while he recovers. |
| [018-periodic.png](018-periodic.png) | 152.1 | periodic | kuroda_castle | Defeat Kuroda in the Kuroda Castle. |
| [019-death.png](019-death.png) | 165 | death | kuroda_castle | Kuroda beat you in the Moon Courtyard. Block his arrows just before they hit to send them back, then strike while he recovers. |
| [020-death.png](020-death.png) | 182 | death | kuroda_castle | Kuroda beat you in the Moon Courtyard. Block his arrows just before they hit to send them back, then strike while he recovers. |
| [021-periodic.png](021-periodic.png) | 185.6 | periodic | kuroda_castle | Defeat Kuroda in the Kuroda Castle. |
| [022-death.png](022-death.png) | 203.6 | death | kuroda_castle | Kuroda beat you in the Moon Courtyard. Block his arrows just before they hit to send them back, then strike while he recovers. |
| [023-state_2-jiro.png](023-state_2-jiro.png) | 9 | state_2-jiro | maple_pass | loaded "2-jiro" (play, tick 508, maple_pass) |
| [024-quest_advanced.png](024-quest_advanced.png) | 24.8 | quest_advanced | maple_pass | free_the_bridges: Collect 3 Bridge Seals in Maple Pass (0 of 3). |
| [025-guide.png](025-guide.png) | 28.6 | guide | maple_pass | Open the Second Bridge Chest in Maple Pass to get the Bridge Seal. |
| [026-guide.png](026-guide.png) | 35.6 | guide | maple_pass | Open the Third Bridge Chest in Maple Pass to get the Bridge Seal. |
| [027-periodic.png](027-periodic.png) | 41.5 | periodic | maple_pass | Open the Third Bridge Chest in Maple Pass to get the Bridge Seal. |
| [028-quest_advanced.png](028-quest_advanced.png) | 46.9 | quest_advanced | maple_pass | free_the_bridges: Reach the Moon Courtyard in the northeast of the Kuroda Castle. Take the north exit from Maple Pass. |
| [029-area_kuroda_castle.png](029-area_kuroda_castle.png) | 52 | area_kuroda_castle | kuroda_castle | from maple_pass |
| [030-guide.png](030-guide.png) | 54.1 | guide | kuroda_castle | Use the switch in the Kuroda Castle. |
| [031-guide.png](031-guide.png) | 62.2 | guide | kuroda_castle | Clear the room: the doors open when every enemy is down. |
| [032-death.png](032-death.png) | 69.9 | death | kuroda_castle | A Spear Rusher knocked you down in the Kuroda Castle. Keep out of its reach and strike between its attacks. Fight one enemy at a time where you can. |
| [033-periodic.png](033-periodic.png) | 73.6 | periodic | kuroda_castle | Use the switch in the Kuroda Castle. |
| [034-guide.png](034-guide.png) | 75.5 | guide | kuroda_castle | Use the switch in the Kuroda Castle. |
| [035-guide.png](035-guide.png) | 84.7 | guide | kuroda_castle | Clear the room: the doors open when every enemy is down. |
| [036-death.png](036-death.png) | 97.5 | death | kuroda_castle | A Bandit Archer knocked you down in the Kuroda Castle. Keep out of its reach and strike between its attacks. Fight one enemy at a time where you can. |
| [037-guide.png](037-guide.png) | 101.2 | guide | kuroda_castle | Use the switch in the Kuroda Castle. |
| [038-periodic.png](038-periodic.png) | 103.9 | periodic | kuroda_castle | Use the switch in the Kuroda Castle. |
| [039-guide.png](039-guide.png) | 112.4 | guide | kuroda_castle | Clear the room: the doors open when every enemy is down. |
| [040-guide.png](040-guide.png) | 122 | guide | kuroda_castle | Use the switch in the Kuroda Castle. |
| [041-state_3-tomoe.png](041-state_3-tomoe.png) | 2.1 | state_3-tomoe | kaede_village | loaded "3-tomoe" (play, tick 97, kaede_village) |
| [042-stuck_1.png](042-stuck_1.png) | 30.3 | stuck_1 | kaede_village | Talk to Elder Sato at Elder's House in Kaede Village. \| 13.7 tiles from the marker |
| [043-periodic.png](043-periodic.png) | 34.3 | periodic | kaede_village | Talk to Elder Sato at Elder's House in Kaede Village. |
| [044-stuck_2.png](044-stuck_2.png) | 55.5 | stuck_2 | kaede_village | Talk to Elder Sato at Elder's House in Kaede Village. \| 14.2 tiles from the marker \| no walkable way to the marker |
| [045-injected_jump.png](045-injected_jump.png) | 57.8 | injected_jump | kaede_village | moved to the marker (Elder Sato) at 30.5,34.5 |
| [046-quest_advanced.png](046-quest_advanced.png) | 61.3 | quest_advanced | kaede_village | free_the_bridges: Reach the First Bridge in the west of Maple Pass. Take the north exit from Kaede Village. |
| [047-dialogue.png](047-dialogue.png) | 63 | dialogue | kaede_village | Elder Sato: Traveller, reach the First Bridge in Maple Pass and beat its Bridge Captain. Kuroda's men hold three bridges. We pay tribute and we are tired. |
| [048-dialogue.png](048-dialogue.png) | 65.8 | dialogue | kaede_village | Elder Sato: Each Captain carries a Bridge Seal. Bring 3 Seals to open Kuroda Castle. Tomoe's Forge sells gear. Take it. |
| [049-periodic.png](049-periodic.png) | 68.2 | periodic | kaede_village | Reach the First Bridge in the west of Maple Pass. Take the north exit from Kaede Village. |
| [050-area_maple_pass.png](050-area_maple_pass.png) | 79.4 | area_maple_pass | maple_pass | from kaede_village |
| [051-periodic.png](051-periodic.png) | 98.3 | periodic | maple_pass | Reach the First Bridge in the west of Maple Pass. |
| [052-quest_advanced.png](052-quest_advanced.png) | 102.7 | quest_advanced | maple_pass | free_the_bridges: Collect 3 Bridge Seals in Maple Pass (0 of 3). |
| [053-state_4-shrine.png](053-state_4-shrine.png) | 2.2 | state_4-shrine | kaede_village | loaded "4-shrine" (play, tick 97, kaede_village) |
| [054-stuck_1.png](054-stuck_1.png) | 30.3 | stuck_1 | kaede_village | Talk to Elder Sato at Elder's House in Kaede Village. \| 16 tiles from the marker \| no walkable way to the marker |
| [055-periodic.png](055-periodic.png) | 34.9 | periodic | kaede_village | Talk to Elder Sato at Elder's House in Kaede Village. |
| [056-stuck_2.png](056-stuck_2.png) | 55.6 | stuck_2 | kaede_village | Talk to Elder Sato at Elder's House in Kaede Village. \| 15.2 tiles from the marker \| no walkable way to the marker |
| [057-injected_jump.png](057-injected_jump.png) | 58.4 | injected_jump | kaede_village | moved to the marker (Elder Sato) at 30.5,34.5 |
| [058-quest_advanced.png](058-quest_advanced.png) | 61.3 | quest_advanced | kaede_village | free_the_bridges: Reach the First Bridge in the west of Maple Pass. Take the north exit from Kaede Village. |
| [059-periodic.png](059-periodic.png) | 66.6 | periodic | kaede_village | Reach the First Bridge in the west of Maple Pass. Take the north exit from Kaede Village. |
| [060-quest_advanced.png](060-quest_advanced.png) | 88.2 | quest_advanced | maple_pass | free_the_bridges: Collect 3 Bridge Seals in Maple Pass (0 of 3). |
| [061-death.png](061-death.png) | 93 | death | maple_pass | A Leaf Ambusher knocked you down in Maple Pass. Keep out of its reach and strike between its attacks. Fight one enemy at a time where you can. |
| [062-periodic.png](062-periodic.png) | 97.2 | periodic | maple_pass | Open the First Bridge Chest in Maple Pass to get the Bridge Seal. |
| [063-death.png](063-death.png) | 115.5 | death | maple_pass | A Bandit Archer knocked you down in Maple Pass. Keep out of its reach and strike between its attacks. Fight one enemy at a time where you can. |
| [064-state_5-boss-kuroda.png](064-state_5-boss-kuroda.png) | 88 | state_5-boss-kuroda | kuroda_castle | loaded "kuroda appears" (play, tick 5246, kuroda_castle) |
| [065-death.png](065-death.png) | 96.7 | death | kuroda_castle | Kuroda beat you in the Moon Courtyard. Block his arrows just before they hit to send them back, then strike while he recovers. |
| [066-death.png](066-death.png) | 112.4 | death | kuroda_castle | Kuroda beat you in the Moon Courtyard. Block his arrows just before they hit to send them back, then strike while he recovers. |
| [067-periodic.png](067-periodic.png) | 120.3 | periodic | kuroda_castle | Defeat Kuroda in the Kuroda Castle. |
| [068-death.png](068-death.png) | 132.7 | death | kuroda_castle | Kuroda beat you in the Moon Courtyard. Block his arrows just before they hit to send them back, then strike while he recovers. |
| [069-death.png](069-death.png) | 147.9 | death | kuroda_castle | Kuroda beat you in the Moon Courtyard. Block his arrows just before they hit to send them back, then strike while he recovers. |
| [070-periodic.png](070-periodic.png) | 151.4 | periodic | kuroda_castle | Defeat Kuroda in the Kuroda Castle. |
| [071-periodic.png](071-periodic.png) | 181.5 | periodic | kuroda_castle | Defeat Kuroda in the Kuroda Castle. |
| [072-death.png](072-death.png) | 187 | death | kuroda_castle | Kuroda beat you in the Moon Courtyard. Block his arrows just before they hit to send them back, then strike while he recovers. |
| [073-death.png](073-death.png) | 203.8 | death | kuroda_castle | Kuroda beat you in the Moon Courtyard. Block his arrows just before they hit to send them back, then strike while he recovers. |
| [074-state_6-maple-pass.png](074-state_6-maple-pass.png) | 7.5 | state_6-maple-pass | maple_pass | loaded "entered maple_pass" (play, tick 413, maple_pass) |
| [075-quest_advanced.png](075-quest_advanced.png) | 17.7 | quest_advanced | maple_pass | free_the_bridges: Collect 3 Bridge Seals in Maple Pass (0 of 3). |
| [076-quest_advanced.png](076-quest_advanced.png) | 34.9 | quest_advanced | maple_pass | free_the_bridges: Reach the Moon Courtyard in the northeast of the Kuroda Castle. Take the north exit from Maple Pass. |
| [077-periodic.png](077-periodic.png) | 39.9 | periodic | maple_pass | Use the switch in the Kuroda Castle. Take the north exit from Maple Pass. |
| [078-death.png](078-death.png) | 42.8 | death | maple_pass | A Bandit Archer shot you down in Maple Pass. Watch for its aim line, step aside before it fires, then close in and strike. |
| [079-dialogue.png](079-dialogue.png) | 56.9 | dialogue | maple_pass | Pass Sign: Free the First, Second and Third Bridges. Each chest holds a Bridge Seal. 3 Seals open Kuroda Castle. |
| [080-periodic.png](080-periodic.png) | 70.5 | periodic | maple_pass | Use the switch in the Kuroda Castle. Take the north exit from Maple Pass. |
| [081-stuck_1.png](081-stuck_1.png) | 82.8 | stuck_1 | maple_pass | Use the switch in the Kuroda Castle. Take the north exit from Maple Pass. \| 19.5 tiles from the marker |
| [082-death.png](082-death.png) | 93 | death | maple_pass | A Bandit Archer shot you down in Maple Pass. Watch for its aim line, step aside before it fires, then close in and strike. |
| [083-periodic.png](083-periodic.png) | 100.7 | periodic | maple_pass | Use the switch in the Kuroda Castle. Take the north exit from Maple Pass. |
| [084-death.png](084-death.png) | 121.5 | death | kuroda_castle | A Bandit Archer shot you down in the Kuroda Castle. Watch for its aim line, step aside before it fires, then close in and strike. |

## Travel

| From | To | Tiles by route | How | Sim s | Ridden s | On foot s | Tiles/s | Crashes | Skids | Condition | Reached |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 83.6,40.4 | the First Bridge | 64 | on foot | 15.7 | 0 | 12.9 | 4.1 | 0 | 0 |  | yes |
| 24.8,50.4 | the First Bridge Chest | 4 | on foot | 2.8 | 0 | 0 | 1.4 | 0 | 0 |  | yes |
| 21.6,50.4 | the Second Bridge Chest | 25 | on foot | 7.6 | 0 | 4.2 | 3.3 | 0 | 0 |  | yes |
| 37.4,30.3 | the Third Bridge Chest | 18 | on foot | 10.9 | 0 | 7.4 | 1.7 | 0 | 0 |  | yes |
| 39.9,12.6 | the way to the Kuroda Castle | 10 | on foot | 7.6 | 0 | 1.9 | 1.3 | 0 | 0 |  | no |
| 37.6,23 | Elder Sato | 15 | on foot | 66.2 | 0 | 50.5 | 0.2 | 0 | 0 |  | yes |
| 30.5,35.4 | the way to Maple Pass | 36 | on foot | 10.8 | 0 | 8.3 | 3.3 | 0 | 0 |  | no |
| 52.7,74.5 | the First Bridge | 40 | on foot | 25.9 | 0 | 19.4 | 1.5 | 0 | 0 |  | no |
| 15,33 | Elder Sato | 16 | on foot | 64.1 | 0 | 51 | 0.2 | 0 | 0 |  | yes |
| 30.5,35.4 | the way to Maple Pass | 36 | on foot | 9.7 | 0 | 9.1 | 3.7 | 0 | 0 |  | no |
| 50.2,71.6 | the First Bridge | 36 | on foot | 17.8 | 0 | 6.6 | 2.0 | 0 | 0 |  | no |
| 52.5,74.5 | the First Bridge Chest | 42 | on foot | 16 | 0 | 14.4 | 2.6 | 0 | 0 |  | yes |
| 54.3,76.7 | the First Bridge | 42 | on foot | 9.8 | 0 | 7.5 | 4.3 | 0 | 0 |  | yes |
| 24.6,47.5 | the First Bridge Chest | 5 | on foot | 2 | 0 | 0.6 | 2.5 | 0 | 0 |  | yes |
| 20.1,51.6 | the Second Bridge Chest | 26 | on foot | 6.2 | 0 | 4.6 | 4.2 | 0 | 0 |  | yes |
| 35.8,31.9 | the Third Bridge Chest | 21 | on foot | 9.6 | 0 | 5.5 | 2.2 | 0 | 0 |  | yes |
| 37.3,11.1 | the way to the Kuroda Castle | 7 | on foot | 71.2 | 0 | 69.5 | 0.1 | 0 | 0 |  | no |

## Findings

| Type | What | When | Detail | Shot |
|---|---|---|---|---|
| stuck | episode 1 | sim 30.2s | kaede_village at 38.4,23.3: "Talk to Elder Sato at Elder's House in Kaede Village."; 13.7 tiles from Elder Sato; tried follow the guide marker | 042-stuck_1.png |
| stuck | episode 2 | sim 55.4s | kaede_village at 38.4,22.7: "Talk to Elder Sato at Elder's House in Kaede Village."; 14.2 tiles from Elder Sato (no walkable way to it on the live map); tried follow the guide marker, jump, back off, re-path | 044-stuck_2.png |
| stuck | episode 1 | sim 30.3s | kaede_village at 14.7,32.7: "Talk to Elder Sato at Elder's House in Kaede Village."; 16 tiles from Elder Sato (no walkable way to it on the live map); tried follow the guide marker | 054-stuck_1.png |
| stuck | episode 2 | sim 55.6s | kaede_village at 15.3,33.3: "Talk to Elder Sato at Elder's House in Kaede Village."; 15.2 tiles from Elder Sato (no walkable way to it on the live map); tried follow the guide marker, jump, back off, re-path | 056-stuck_2.png |
| stuck | episode 1 | sim 82.8s | maple_pass at 31.4,24.6: "Use the switch in the Kuroda Castle. Take the north exit from Maple Pass."; 19.5 tiles from the way to the Kuroda Castle; tried follow the guide marker | 081-stuck_1.png |
| injected | jump | sim 18.4s | start from 1-kuroda-last-hit.json: loaded "1-kuroda-last-hit" (play, tick 5341, kuroda_castle) |  |
| injected | jump | sim 211.6s | start from 2-jiro.json: loaded "2-jiro" (play, tick 508, maple_pass) |  |
| injected | jump | sim 131.6s | start from 3-tomoe.json: loaded "3-tomoe" (play, tick 97, kaede_village) |  |
| injected | jump | sim 55.4s | moved to the marker (Elder Sato) at 30.5,34.5 |  |
| injected | jump | sim 124.5s | start from 4-shrine.json: loaded "4-shrine" (play, tick 97, kaede_village) |  |
| injected | jump | sim 55.6s | moved to the marker (Elder Sato) at 30.5,34.5 |  |
| injected | jump | sim 124.6s | start from 5-boss-kuroda.json: loaded "kuroda appears" (play, tick 5246, kuroda_castle) |  |
| injected | jump | sim 210.4s | start from 6-maple-pass.json: loaded "entered maple_pass" (play, tick 413, maple_pass) |  |
| death | boss Kuroda | sim 91.6s | kuroda_castle at 80.1,16.4: (no death text); nearest foe kuroda at 6.85 tiles |  |
| death | boss Kuroda | sim 111.2s | kuroda_castle at 81.9,22.4: Kuroda beat you in the Moon Courtyard. Block his arrows just before they hit to send them back, then strike while he recovers.; nearest foe kuroda at 0.39 tiles |  |
| death | boss Kuroda | sim 130.9s | kuroda_castle at 83,24.5: Kuroda beat you in the Moon Courtyard. Block his arrows just before they hit to send them back, then strike while he recovers.; nearest foe kuroda at 0.43 tiles |  |
| death | boss Kuroda | sim 148.7s | kuroda_castle at 83.6,26.9: (no death text); nearest foe kuroda at 1.11 tiles |  |
| death | boss Kuroda | sim 164.9s | kuroda_castle at 79.8,26.6: Kuroda beat you in the Moon Courtyard. Block his arrows just before they hit to send them back, then strike while he recovers.; nearest foe kuroda at 1.25 tiles |  |
| death | boss Kuroda | sim 181.9s | kuroda_castle at 81.2,28: Kuroda beat you in the Moon Courtyard. Block his arrows just before they hit to send them back, then strike while he recovers.; nearest foe kuroda at 1.23 tiles |  |
| death | boss Kuroda | sim 203.6s | kuroda_castle at 81.4,23.5: Kuroda beat you in the Moon Courtyard. Block his arrows just before they hit to send them back, then strike while he recovers.; nearest foe kuroda at 0.98 tiles |  |
| death | death | sim 69.8s | kuroda_castle at 40.8,48.5: A Spear Rusher knocked you down in the Kuroda Castle. Keep out of its reach and strike between its attacks. Fight one enemy at a time where you can.; nearest foe spear_rusher at 0.59 tiles |  |
| death | death | sim 97.4s | kuroda_castle at 51.6,47.6: A Bandit Archer knocked you down in the Kuroda Castle. Keep out of its reach and strike between its attacks. Fight one enemy at a time where you can.; nearest foe bandit_archer at 0.44 tiles |  |
| death | death | sim 121.8s | kuroda_castle at 50.6,45.2: (no death text); nearest foe pot_thrower at 0.95 tiles |  |
| death | death | sim 102.5s | maple_pass at 26.5,50.2: (no death text); nearest foe leaf_ambusher at 0.66 tiles |  |
| death | death | sim 92.9s | maple_pass at 26.1,49.8: A Leaf Ambusher knocked you down in Maple Pass. Keep out of its reach and strike between its attacks. Fight one enemy at a time where you can.; nearest foe leaf_ambusher at 0.46 tiles |  |
| death | death | sim 115.3s | maple_pass at 24,42.1: A Bandit Archer knocked you down in Maple Pass. Keep out of its reach and strike between its attacks. Fight one enemy at a time where you can.; nearest foe bandit_archer at 0.47 tiles |  |
| death | boss Kuroda | sim 96.6s | kuroda_castle at 79.2,22.5: Kuroda beat you in the Moon Courtyard. Block his arrows just before they hit to send them back, then strike while he recovers.; nearest foe kuroda at 1.03 tiles |  |
| death | boss Kuroda | sim 112.3s | kuroda_castle at 82.7,24.6: Kuroda beat you in the Moon Courtyard. Block his arrows just before they hit to send them back, then strike while he recovers.; nearest foe kuroda at 1.19 tiles |  |
| death | boss Kuroda | sim 132.6s | kuroda_castle at 80.7,25.6: Kuroda beat you in the Moon Courtyard. Block his arrows just before they hit to send them back, then strike while he recovers.; nearest foe kuroda at 1.13 tiles |  |
| death | boss Kuroda | sim 147.8s | kuroda_castle at 82.9,24.2: Kuroda beat you in the Moon Courtyard. Block his arrows just before they hit to send them back, then strike while he recovers.; nearest foe kuroda at 0.39 tiles |  |
| death | boss Kuroda | sim 167.1s | kuroda_castle at 81.6,24.5: (no death text); nearest foe kuroda at 0.15 tiles |  |
| death | boss Kuroda | sim 186.9s | kuroda_castle at 82.9,24.5: Kuroda beat you in the Moon Courtyard. Block his arrows just before they hit to send them back, then strike while he recovers.; nearest foe kuroda at 1.37 tiles |  |
| death | boss Kuroda | sim 203.7s | kuroda_castle at 81.4,28.7: Kuroda beat you in the Moon Courtyard. Block his arrows just before they hit to send them back, then strike while he recovers.; nearest foe kuroda at 0.77 tiles |  |
| death | death | sim 42.6s | maple_pass at 34.9,6.4: A Bandit Archer shot you down in Maple Pass. Watch for its aim line, step aside before it fires, then close in and strike.; nearest foe bandit_archer at 4.87 tiles |  |
| death | death | sim 77.3s | maple_pass at 30.3,11.4: (no death text); nearest foe bandit_archer at 1.99 tiles |  |
| death | death | sim 92.9s | maple_pass at 33.5,15.5: A Bandit Archer shot you down in Maple Pass. Watch for its aim line, step aside before it fires, then close in and strike.; nearest foe bandit_archer at 4.22 tiles |  |
| death | death | sim 121.5s | kuroda_castle at 44.8,50.7: A Bandit Archer shot you down in the Kuroda Castle. Watch for its aim line, step aside before it fires, then close in and strike.; nearest foe pot_thrower at 2.94 tiles |  |
| boss touch | kuroda | sim 108.8s (5.35 s after the intro) | touching it hurt: health 60 -> 30, 2 hit(s) for 60 while touching; boss phase 2 of 3, health 1094/1094, telegraphs 0 |  |

## Totals

- Sim time played: 735 s (12.2 min); wall time 13.9 min
- Got without injection: until sim 55.4s, "Talk to Elder Sato at Elder's House in Kaede Village."
- Ending reached: no
- Events seen: shake 289, hitstop 223, attack 215, tell 154, shoot 139, hit 137, player_hurt 109, flash 93, object 82, ambience 69, spawn 34, death 31, respawn 24, hint 23, banner 17, explosion 17, move_fx 15, boss 12, pickup 12, dialogue 11, quest 10, checkpoint 6, area 4, toast 2, ability 1
