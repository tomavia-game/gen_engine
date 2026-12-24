# Live playthrough: Lantern Broth

- Page: http://127.0.0.1:5401/player.html (game )
- View: top; renderer 2d; camera game default; size 1280x720 (played at 640x360)
- Key bindings (player): ArrowUp pressed as KeyW, ArrowDown pressed as KeyS, ArrowLeft pressed as KeyA, ArrowRight pressed as KeyD, KeyQ pressed as KeyL, ShiftRight pressed as ShiftLeft, @exit pressed as KeyE, @handbrake pressed as ShiftLeft, @horn pressed as Space
- Mode: guide; started 2026-12-24T00:07:22.750Z
- Played 416 sim seconds in 8.5 wall minutes (0.82 sim s per wall s); stopped from outside (SIGTERM)
- Sizes: played at 640x360, resized to 1280x720 for each screenshot and its DOM pass (136 resizes, 10 did not settle in time)
  - Playing at 640x360: 5.84 wall min, 324.9 sim s, 18.6 frames/s, 55.65 sim s per wall min
  - Shooting at 1280x720: 2.64 wall min, 90 sim s, 7.37 frames/s, 34.13 sim s per wall min
  - Overall: 48.93 sim s per wall min
- Frame rate at the beats (the page's 2 s window, mixed sizes when playing smaller): median 15.5 fps (min 4.4, max 27.5); software WebGL, so judge durations by sim time
- Quest stages passed: 4; open: main_lantern_broth at step 5 of 7 (0/1: Pick up the Silver Fish in the Tide Caves.); side_eggs at step 1 of 2 (0/1: Talk to Farmer Juno in Clover Farm. Take the southeast exit from the Tide Caves.); side_pier at step 1 of 2 (0/1: Talk to Captain Wren on the Gull Pier. Take the southeast exit from the Tide Cav)
- Quests done: 0; no injected jump
- Ending: not reached
- Deaths: 1 (by the sim's death event); hazard touches put back on safe ground: 9; stuck points: 0; injected jumps: 0; screenshots: 68
- Errors: 0 console/page errors; 0 failed requests; 0 distinct HUD findings

## Run

| Shot | Sim s | Beat | Area | Guide / note |
|---|---|---|---|---|
| [001-page.png](001-page.png) | 0.2 | page | kettle_harbour | gen_engine player |
| [002-title.png](002-title.png) | 4.6 | title | kettle_harbour | Lantern Broth \| Gather ingredients, cook ramen bowls and win over the critic at the harbour festival. \| YOUR GOAL \| Talk to Madame Saffron at Critic's Table in Lantern Square after cooking her bowl. \| Press \| Enter  |
| [003-intro_1.png](003-intro_1.png) | 6.9 | intro_1 | kettle_harbour | Start in Kettle Harbour. Talk to Grandpa Taro at the Ramen Stall. \| Press \| Enter \| to continue \| Skip \| Esc |
| [004-intro_2.png](004-intro_2.png) | 9.2 | intro_2 | kettle_harbour | Each bowl you serve lights a lantern on Harbour Road for the festival tonight. \| Press \| Enter \| to start \| Skip \| Esc |
| [005-briefing.png](005-briefing.png) | 11.7 | briefing | kettle_harbour | Grandpa Taro \| 2 \| COOK FOR MADAME SAFFRON \| Talk to Grandpa Taro at the Ramen Stall in the Kettle Harbour. \| HELP CAPTAIN WREN AT GULL PIER \| Talk to Captain Wren on the Gull Pier. Take the north exit from the Kett |
| [006-first_play.png](006-first_play.png) | 14.2 | first_play | kettle_harbour | Talk to Grandpa Taro at the Ramen Stall in the Kettle Harbour. |
| [007-quest_started.png](007-quest_started.png) | 16.1 | quest_started | kettle_harbour | main_lantern_broth: Talk to Grandpa Taro at the Ramen Stall in the Kettle Harbour. |
| [008-quest_started.png](008-quest_started.png) | 17.6 | quest_started | kettle_harbour | side_pier: Talk to Captain Wren on the Gull Pier. Take the north exit from the Kettle Harbour. |
| [009-what_now.png](009-what_now.png) | 20.8 | what_now | kettle_harbour | Grandpa Taro \| 2 \| COOK FOR MADAME SAFFRON \| Talk to Grandpa Taro at the Ramen Stall in the Kettle Harbour. \| HELP CAPTAIN WREN AT GULL PIER \| Talk to Captain Wren on the Gull Pier. Take the north exit from the Kett |
| [010-quest_started.png](010-quest_started.png) | 22.9 | quest_started | kettle_harbour | side_eggs: Talk to Farmer Juno in Clover Farm. Take the north exit from the Kettle Harbour. |
| [011-quest_advanced.png](011-quest_advanced.png) | 24.7 | quest_advanced | kettle_harbour | main_lantern_broth: Bring the Fresh Noodles to Grandpa Taro at the Ramen Stall in the Kettle Harbour. |
| [012-dialogue.png](012-dialogue.png) | 26.2 | dialogue | kettle_harbour | Grandpa Taro: Bring the Fresh Noodles to Grandpa Taro at the Ramen Stall. Buy them from Mabel. Madame Saffron judges the festival tonight, little ladle. |
| [013-dialogue.png](013-dialogue.png) | 28.9 | dialogue | kettle_harbour | Suki: I will get the noodles from Mabel's Market Stall. |
| [014-guide.png](014-guide.png) | 34.9 | guide | kettle_harbour | Bring the Fresh Noodles to Grandpa Taro at the Ramen Stall in the Kettle Harbour. |
| [015-quest_advanced.png](015-quest_advanced.png) | 39.4 | quest_advanced | kettle_harbour | main_lantern_broth: Collect 3 Farm Eggs (0 of 3). 1 is in the Kettle Harbour. |
| [016-dialogue.png](016-dialogue.png) | 41 | dialogue | kettle_harbour | Grandpa Taro: Bring the Fresh Noodles to Grandpa Taro at the Ramen Stall. Mabel sells them at her market stall. Take your time, little ladle. |
| [017-periodic.png](017-periodic.png) | 46.1 | periodic | kettle_harbour | Open the chest in the Kettle Harbour to get the Farm Egg. |
| [018-guide.png](018-guide.png) | 51.7 | guide | kettle_harbour | Open the Hen Yard Basket in Clover Farm to get the Farm Egg. Take the north exit from the Kettle Harbour. |
| [019-pause_menu.png](019-pause_menu.png) | 60.4 | pause_menu | kettle_harbour | the way to Clover Farm \| 20 m \| 2 \| COOK FOR MADAME SAFFRON \| Collect 3 Farm Eggs in Clover Farm (1 of 3). Take the north exit from the Kettle Harbour. \| 1/3 \| NEXT \| Open the Hen Yard Basket in Clover Farm to get |
| [020-area_clover_farm.png](020-area_clover_farm.png) | 65.6 | area_clover_farm | clover_farm | from kettle_harbour |
| [021-guide.png](021-guide.png) | 67.1 | guide | clover_farm | Open the Hen Yard Basket in Clover Farm to get the Farm Egg. |
| [022-periodic.png](022-periodic.png) | 76.2 | periodic | clover_farm | Open the Hen Yard Basket in Clover Farm to get the Farm Egg. |
| [023-guide.png](023-guide.png) | 82.7 | guide | clover_farm | Open the chest in Clover Farm to get the Farm Egg. |
| [024-quest_advanced.png](024-quest_advanced.png) | 93 | quest_advanced | clover_farm | main_lantern_broth: Pick up the Sea Kelp on the Gull Pier. Take the north exit from Clover Farm. |
| [025-area_gull_pier.png](025-area_gull_pier.png) | 102.8 | area_gull_pier | gull_pier | from clover_farm |
| [026-guide.png](026-guide.png) | 105 | guide | gull_pier | Pick up the Sea Kelp on the Gull Pier. |
| [027-periodic.png](027-periodic.png) | 107.8 | periodic | gull_pier | Pick up the Sea Kelp on the Gull Pier. |
| [028-quest_advanced.png](028-quest_advanced.png) | 119.1 | quest_advanced | gull_pier | main_lantern_broth: Pick up the Silver Fish in the Tide Caves. Take the north exit from the Gull Pier. |
| [029-area_tide_caves.png](029-area_tide_caves.png) | 131.2 | area_tide_caves | tide_caves | from gull_pier |
| [030-guide.png](030-guide.png) | 133.5 | guide | tide_caves | Push the block onto the pressure plate in the Tide Caves. |
| [031-periodic.png](031-periodic.png) | 138.2 | periodic | tide_caves | Push the block onto the pressure plate in the Tide Caves. |
| [032-hazard.png](032-hazard.png) | 148 | hazard | tide_caves | put back on safe ground at 51.4,34.1 (was at 51.9,34.3), health 112/125 |
| [033-hazard.png](033-hazard.png) | 150.8 | hazard | tide_caves | put back on safe ground at 51.4,34.1 (was at 51.4,34.1), health 112/125 |
| [034-hazard.png](034-hazard.png) | 153.2 | hazard | tide_caves | put back on safe ground at 51.4,34.1 (was at 49.3,33.2), health 86/125 |
| [035-hazard.png](035-hazard.png) | 155.6 | hazard | tide_caves | put back on safe ground at 51.4,34.1 (was at 51.4,34.1), health 86/125 |
| [036-hazard.png](036-hazard.png) | 157.8 | hazard | tide_caves | put back on safe ground at 51.4,34.1 (was at 48.3,33.1), health 60/125 |
| [037-death.png](037-death.png) | 165.1 | death | tide_caves | The spikes knocked you down in the Tide Caves. Go around the spikes, or dash over them. |
| [038-periodic.png](038-periodic.png) | 168.9 | periodic | tide_caves | Push the block onto the pressure plate in the Tide Caves. |
| [039-guide.png](039-guide.png) | 189.2 | guide | tide_caves | Pick up the Silver Fish in the Tide Caves. |
| [040-periodic.png](040-periodic.png) | 199.2 | periodic | tide_caves | Push the block onto the pressure plate in the Tide Caves. |
| [041-guide.png](041-guide.png) | 204.2 | guide | tide_caves | Pick up the Silver Fish in the Tide Caves. |
| [042-periodic.png](042-periodic.png) | 229.3 | periodic | tide_caves | Push the block onto the pressure plate in the Tide Caves. |
| [043-guide.png](043-guide.png) | 232.4 | guide | tide_caves | Pick up the Silver Fish in the Tide Caves. |
| [044-guide.png](044-guide.png) | 238.7 | guide | tide_caves | Pick up the Silver Fish in the Tide Caves. |
| [045-guide.png](045-guide.png) | 245.1 | guide | tide_caves | Pick up the Silver Fish in the Tide Caves. |
| [046-guide.png](046-guide.png) | 249.3 | guide | tide_caves | Pick up the Silver Fish in the Tide Caves. |
| [047-guide.png](047-guide.png) | 255.2 | guide | tide_caves | Pick up the Silver Fish in the Tide Caves. |
| [048-periodic.png](048-periodic.png) | 260 | periodic | tide_caves | Push the block onto the pressure plate in the Tide Caves. |
| [049-guide.png](049-guide.png) | 263.4 | guide | tide_caves | Pick up the Silver Fish in the Tide Caves. |
| [050-periodic.png](050-periodic.png) | 290.3 | periodic | tide_caves | Push the block onto the pressure plate in the Tide Caves. |
| [051-guide.png](051-guide.png) | 293.1 | guide | tide_caves | Pick up the Silver Fish in the Tide Caves. |
| [052-guide.png](052-guide.png) | 299.8 | guide | tide_caves | Pick up the Silver Fish in the Tide Caves. |
| [053-guide.png](053-guide.png) | 306.3 | guide | tide_caves | Pick up the Silver Fish in the Tide Caves. |
| [054-guide.png](054-guide.png) | 311.3 | guide | tide_caves | Pick up the Silver Fish in the Tide Caves. |
| [055-periodic.png](055-periodic.png) | 320.4 | periodic | tide_caves | Push the block onto the pressure plate in the Tide Caves. |
| [056-guide.png](056-guide.png) | 325.6 | guide | tide_caves | Pick up the Silver Fish in the Tide Caves. |
| [057-guide.png](057-guide.png) | 345.2 | guide | tide_caves | Pick up the Silver Fish in the Tide Caves. |
| [058-periodic.png](058-periodic.png) | 350.4 | periodic | tide_caves | Push the block onto the pressure plate in the Tide Caves. |
| [059-guide.png](059-guide.png) | 357.9 | guide | tide_caves | Pick up the Silver Fish in the Tide Caves. |
| [060-guide.png](060-guide.png) | 364.4 | guide | tide_caves | Pick up the Silver Fish in the Tide Caves. |
| [061-guide.png](061-guide.png) | 368.5 | guide | tide_caves | Push the block onto the pressure plate in the Tide Caves. |
| [062-periodic.png](062-periodic.png) | 380.9 | periodic | tide_caves | Push the block onto the pressure plate in the Tide Caves. |
| [063-guide.png](063-guide.png) | 383.7 | guide | tide_caves | Pick up the Silver Fish in the Tide Caves. |
| [064-guide.png](064-guide.png) | 392.3 | guide | tide_caves | Pick up the Silver Fish in the Tide Caves. |
| [065-guide.png](065-guide.png) | 397.1 | guide | tide_caves | Pick up the Silver Fish in the Tide Caves. |
| [066-guide.png](066-guide.png) | 401.8 | guide | tide_caves | Pick up the Silver Fish in the Tide Caves. |
| [067-periodic.png](067-periodic.png) | 410.9 | periodic | tide_caves | Push the block onto the pressure plate in the Tide Caves. |
| [068-guide.png](068-guide.png) | 413.8 | guide | tide_caves | Pick up the Silver Fish in the Tide Caves. |

## Travel

| From | To | Tiles by route | How | Sim s | Ridden s | On foot s | Tiles/s | Crashes | Skids | Condition | Reached |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 34.5,50.5 | Grandpa Taro | 7 | on foot | 11.6 | 0 | 1.5 | 0.6 | 0 | 0 |  | yes |
| 35.6,43.1 | the Noodle Crate | 6 | on foot | 5.5 | 0 | 1.9 | 1.1 | 0 | 0 |  | yes |
| 30.4,44.3 | Grandpa Taro | 6 | on foot | 6.7 | 0 | 0.7 | 0.9 | 0 | 0 |  | yes |
| 35.6,44.5 | the chest | 31 | on foot | 9.8 | 0 | 6.6 | 3.2 | 0 | 0 |  | yes |
| 57.7,34.2 | the way to Clover Farm | 48 | on foot | 10.9 | 0 | 10.3 | 4.4 | 0 | 0 |  | no |
| 39.4,53.9 | the Hen Yard Basket | 29 | on foot | 15.7 | 0 | 11.6 | 1.8 | 0 | 0 |  | yes |
| 27.8,30.9 | the chest | 11 | on foot | 10.2 | 0 | 7.4 | 1.1 | 0 | 0 |  | yes |
| 28.1,24.8 | the way to the Gull Pier | 33 | on foot | 12.1 | 0 | 7 | 2.7 | 0 | 0 |  | no |
| 52,57.6 | the Sea Kelp | 37 | on foot | 14.2 | 0 | 11.3 | 2.6 | 0 | 0 |  | yes |
| 52.6,24.2 | the way to the Tide Caves | 32 | on foot | 14.1 | 0 | 8.3 | 2.3 | 0 | 0 |  | no |
| 80.5,51.5 | the pressure plate | 75 | on foot | 55.9 | 0 | 52.7 | 1.3 | 0 | 0 |  | yes |
| 22.4,32.8 | the Silver Fish | 4 | on foot | 0.6 | 0 | 0 | 6.7 | 0 | 0 |  | no |
| 23.4,30.8 | the pressure plate | 30 | on foot | 0.8 | 0 | 0 | 37.5 | 0 | 0 |  | yes |
| 22,32.3 | the Silver Fish | 2 | on foot | 0.8 | 0 | 0 | 2.5 | 0 | 0 |  | no |
| 22.6,30.9 | the pressure plate | 2 | on foot | 42.6 | 0 | 42 | 0.0 | 0 | 0 |  | yes |
| 22.1,32.8 | the Silver Fish | 3 | on foot | 0.8 | 0 | 0 | 3.8 | 0 | 0 |  | no |
| 22.9,29.7 | the pressure plate | 3 | on foot | 4.4 | 0 | 1.4 | 0.7 | 0 | 0 |  | yes |
| 22.6,33 | the Silver Fish | 2 | on foot | 0.7 | 0 | 0 | 2.9 | 0 | 0 |  | no |
| 23.7,30.6 | the pressure plate | 30 | on foot | 5 | 0 | 0 | 6.0 | 0 | 0 |  | yes |
| 22.6,32.2 | the Silver Fish | 3 | on foot | 0.6 | 0 | 0 | 5.0 | 0 | 0 |  | no |
| 24.4,30.3 | the pressure plate | 3 | on foot | 41.7 | 0 | 41.1 | 0.1 | 0 | 0 |  | yes |
| 22.4,33 | the Silver Fish | 3 | on foot | 0.6 | 0 | 0 | 5.0 | 0 | 0 |  | no |
| 24.3,30.3 | the pressure plate | 3 | on foot | 6 | 0 | 3 | 0.5 | 0 | 0 |  | yes |
| 22.6,32.2 | the Silver Fish | 23 | on foot | 1 | 0 | 0 | 23.0 | 0 | 0 |  | no |
| 25.7,30 | the pressure plate | 5 | on foot | 12 | 0 | 9.1 | 0.4 | 0 | 0 |  | yes |
| 22.6,32.7 | the Silver Fish | 2 | on foot | 0.7 | 0 | 0 | 2.9 | 0 | 0 |  | no |
| 24.3,30.3 | the pressure plate | 30 | on foot | 0.9 | 0 | 0 | 33.3 | 0 | 0 |  | yes |
| 22.1,32.2 | the Silver Fish | 3 | on foot | 3.3 | 0 | 0 | 0.9 | 0 | 0 |  | no |
| 23.3,31.4 | the pressure plate | 1 | on foot | 34 | 0 | 30.2 | 0.0 | 0 | 0 |  | yes |
| 22.2,32.5 | the Silver Fish | 4 | on foot | 0.6 | 0 | 0 | 6.7 | 0 | 0 |  | no |
| 24.1,30.3 | the pressure plate | 3 | on foot | 11.3 | 0 | 8.6 | 0.3 | 0 | 0 |  | yes |
| 22.4,32.8 | the Silver Fish | 3 | on foot | 0.8 | 0 | 0 | 3.8 | 0 | 0 |  | no |
| 24.6,30.3 | the pressure plate | 3 | on foot | 7.7 | 0 | 7.1 | 0.4 | 0 | 0 |  | yes |
| 22.6,32.1 | the Silver Fish | 23 | on foot | 2.9 | 0 | 0 | 7.9 | 0 | 0 |  | no |
| 24.9,30.3 | the pressure plate | 29 | on foot | 0.9 | 0 | 0 | 32.2 | 0 | 0 |  | yes |
| 22,32.3 | the Silver Fish | 10 | on foot | 1.6 | 0 | 1.1 | 6.3 | 0 | 0 |  | no |
| 23.7,30.6 | the pressure plate | 3 | on foot | 22.3 | 0 | 21.7 | 0.1 | 0 | 0 |  | yes |
| 22,32.3 | the Silver Fish | 2 | on foot | 0.8 | 0 | 0 | 2.5 | 0 | 0 |  | no |

## Findings

| Type | What | When | Detail | Shot |
|---|---|---|---|---|
| death | death | sim 165s | tide_caves at 48.4,34.9: The spikes knocked you down in the Tide Caves. Go around the spikes, or dash over them. |  |
| hazard | touch | sim 147.9s | tide_caves from 51.9,34.3 put back at 51.4,34.1, health 112/125 |  |
| hazard | touch | sim 150.7s | tide_caves from 51.4,34.1 put back at 51.4,34.1, health 112/125 |  |
| hazard | touch | sim 153.1s | tide_caves from 49.3,33.2 put back at 51.4,34.1, health 86/125 |  |
| hazard | touch | sim 155.5s | tide_caves from 51.4,34.1 put back at 51.4,34.1, health 86/125 |  |
| hazard | touch | sim 157.7s | tide_caves from 48.3,33.1 put back at 51.4,34.1, health 60/125 |  |
| hazard | touch | sim 159.7s | tide_caves from 51.1,34.4 put back at 51.1,34.6, health 47/125 |  |
| hazard | touch | sim 161.3s | tide_caves from 48.4,34.2 put back at 51.1,34.6, health 34/125 |  |
| hazard | touch | sim 162.4s | tide_caves from 51,34.6 put back at 51.1,34.6, health 21/125 |  |
| hazard | touch | sim 163.7s | tide_caves from 50.4,34 put back at 51.1,34.6, health 8/125 |  |

## Totals

- Sim time played: 416 s (6.9 min); wall time 8.5 min
- Got without injection: the whole run (0 quests done)
- Ending reached: no
- Events seen: 
