# Live playthrough: The Scribe and the Sun

- Page: https://gen-engine-ten.vercel.app/g/3vtkf3v6r7q2ia2n (game 3vtkf3v6r7q2ia2n)
- View: top; renderer 2d; camera game default; size 1280x720 (played at 640x360)
- Key bindings (player): ArrowUp pressed as KeyW, ArrowDown pressed as KeyS, ArrowLeft pressed as KeyA, ArrowRight pressed as KeyD, KeyQ pressed as KeyL, ShiftRight pressed as ShiftLeft, @exit pressed as KeyE, @handbrake pressed as ShiftLeft, @horn pressed as Space
- Mode: guide; started 2026-12-23T18:51:32.473Z
- Played 461 sim seconds in 8.9 wall minutes (0.86 sim s per wall s)
- Sizes: played at 640x360, resized to 1280x720 for each screenshot and its DOM pass (108 resizes, 8 did not settle in time)
  - Playing at 640x360: 7.13 wall min, 406.7 sim s, 21.25 frames/s, 57.03 sim s per wall min
  - Shooting at 1280x720: 1.78 wall min, 54.8 sim s, 6.95 frames/s, 30.79 sim s per wall min
  - Overall: 51.8 sim s per wall min
- Frame rate at the beats (the page's 2 s window, mixed sizes when playing smaller): median 19.5 fps (min 4.3, max 41.2); software WebGL, so judge durations by sim time
- Quest stages passed: 6
- Quests done: 1; no injected jump
- Ending: won at sim 460.7s (played through without injection)
- End card (won, sim 457.8s): "VICTORY \| The Scribe and the Sun \| You collected 7 Golden Scarabs and used the Golden Sun Disc. Sunlight fills the Great Pyramid, and Master Senu can finally rest. \| 7:04 \| TIME \| 5 \| KNOCKED DOWN \| 760 \| DAMAGE TAKEN \| 10 \| ITEMS \| Play again"; the game's end text: "You collected 7 Golden Scarabs and used the Golden Sun Disc. Sunlight fills the Great Pyramid, and Master Senu can finally rest."
- Deaths: 5 (by the sim's death event); hazard touches put back on safe ground: 47; stuck points: 0; injected jumps: 0; screenshots: 54
- Errors: 2 console/page errors; 2 failed requests; 0 distinct HUD findings

## Run

| Shot | Sim s | Beat | Area | Guide / note |
|---|---|---|---|---|
| [001-page.png](001-page.png) | 0 | page | sand_gate | The Scribe and the Sun · gen_engine |
| [002-title.png](002-title.png) | 2.4 | title | sand_gate | The Scribe and the Sun \| Read ancient signs, push blocks and light torches to find 7 Golden Scarabs. \| YOUR GOAL \| Gather 7 Golden Scarabs, open the Hall of the Sun and use the Golden Sun Disc. \| Press \| Enter \| to |
| [003-intro_1.png](003-intro_1.png) | 4 | intro_1 | sand_gate | Start in Sand Gate. Talk to Master Senu at Senu's Tent. \| Press \| Enter \| to continue \| Skip \| Esc |
| [004-intro_2.png](004-intro_2.png) | 5.7 | intro_2 | sand_gate | The Great Pyramid is dark and its doors are locked, so the old signs must be read. \| Press \| Enter \| to start \| Skip \| Esc |
| [005-briefing.png](005-briefing.png) | 7.4 | briefing | sand_gate | Master Senu \| 15 m \| 0/6 \| OPEN THE HALL OF THE SUN \| Talk to Master Senu at Senu's Tent at the Sand Gate. \| H \| Use \| WASD \| to walk. \| YOUR GOAL \| Gather 7 Golden Scarabs, open the Hall of the Sun and use the |
| [006-first_play.png](006-first_play.png) | 10.2 | first_play | sand_gate | Talk to Master Senu at Senu's Tent at the Sand Gate. |
| [007-quest_started.png](007-quest_started.png) | 11.8 | quest_started | sand_gate | find_scarabs: Talk to Master Senu at Senu's Tent at the Sand Gate. |
| [008-what_now.png](008-what_now.png) | 20.8 | what_now | sand_gate | Master Senu \| 0/6 \| OPEN THE HALL OF THE SUN \| Talk to Master Senu at Senu's Tent at the Sand Gate. \| H \| Press \| E \| to open the Sand Gate Chest. \| Shift \| What now? \| H \| or \| Esc \| back to the game \| YOU |
| [009-quest_advanced.png](009-quest_advanced.png) | 26.6 | quest_advanced | sand_gate | find_scarabs: Reach Hall of Writing. Take the north exit from the Sand Gate. |
| [010-dialogue.png](010-dialogue.png) | 27.6 | dialogue | sand_gate | Master Senu: My young scribe, find 6 Golden Scarabs inside the pyramid. They open the Hall of the Sun. Reach the Hall of Writing first. My old knees stay here. |
| [011-dialogue.png](011-dialogue.png) | 30.3 | dialogue | sand_gate | Meri: I will find them all, Master Senu. |
| [012-periodic.png](012-periodic.png) | 42.1 | periodic | sand_gate | Reach Hall of Writing. Take the north exit from the Sand Gate. |
| [013-area_hall_of_writing.png](013-area_hall_of_writing.png) | 49.4 | area_hall_of_writing | hall_of_writing | from sand_gate |
| [014-quest_advanced.png](014-quest_advanced.png) | 52.3 | quest_advanced | hall_of_writing | find_scarabs: Open the Jackal Chest in the Hall of Writing to get the Jackal Key. |
| [015-pause_menu.png](015-pause_menu.png) | 60.3 | pause_menu | hall_of_writing | the Jackal Chest \| 0/6 \| +1 Blue Paint \| OPEN THE HALL OF THE SUN \| Open the Jackal Chest in the Hall of Writing to get the Jackal Key. \| H \| Shift \| Paused \| Esc \| resume \| YOUR GOAL \| Gather 7 Golden Scarabs |
| [016-quest_advanced.png](016-quest_advanced.png) | 63.7 | quest_advanced | hall_of_writing | find_scarabs: Open the Lamp Shrine Chest in the Dark Tombs to get the Oil Lamp. Take the north exit from the Hall of Writing. |
| [017-hazard.png](017-hazard.png) | 69.5 | hazard | hall_of_writing | put back on safe ground at 44,22.4 (was at 44.6,24.8), health 125/125 |
| [018-periodic.png](018-periodic.png) | 72.2 | periodic | hall_of_writing | Open the Lamp Shrine Chest in the Dark Tombs to get the Oil Lamp. Take the north exit from the Hall of Writing. |
| [019-area_dark_tombs.png](019-area_dark_tombs.png) | 81.2 | area_dark_tombs | dark_tombs | from hall_of_writing |
| [020-guide.png](020-guide.png) | 84 | guide | dark_tombs | Open the Lamp Shrine Chest in the Dark Tombs to get the Oil Lamp. |
| [021-quest_advanced.png](021-quest_advanced.png) | 90 | quest_advanced | dark_tombs | find_scarabs: Collect 6 Golden Scarabs (0 of 6). 3 are in the Dark Tombs. |
| [022-periodic.png](022-periodic.png) | 102.7 | periodic | dark_tombs | Open the chest in the Dark Tombs to get a Golden Scarab. |
| [023-hazard.png](023-hazard.png) | 122.3 | hazard | dark_tombs | put back on safe ground at 56,34.7 (was at 56.8,34.7), health 93/125 |
| [024-hazard.png](024-hazard.png) | 124.4 | hazard | dark_tombs | put back on safe ground at 56,34.7 (was at 56.4,34.7), health 80/125 |
| [025-hazard.png](025-hazard.png) | 126.3 | hazard | dark_tombs | put back on safe ground at 56,34.7 (was at 56,34.7), health 67/125 |
| [026-hazard.png](026-hazard.png) | 128.7 | hazard | dark_tombs | put back on safe ground at 56,34.7 (was at 56.3,34.7), health 54/125 |
| [027-periodic.png](027-periodic.png) | 132.8 | periodic | dark_tombs | Open the chest in the Dark Tombs to get a Golden Scarab. |
| [028-death.png](028-death.png) | 136.8 | death | dark_tombs | The spikes knocked you down in the Dark Tombs. Go around the spikes, or dash over them. |
| [029-death.png](029-death.png) | 160.4 | death | dark_tombs | The spikes knocked you down in the Dark Tombs. Go around the spikes, or dash over them. |
| [030-periodic.png](030-periodic.png) | 163.7 | periodic | dark_tombs | Open the chest in the Dark Tombs to get a Golden Scarab. |
| [031-death.png](031-death.png) | 186.3 | death | dark_tombs | The spikes knocked you down in the Dark Tombs. Go around the spikes, or dash over them. |
| [032-periodic.png](032-periodic.png) | 193.7 | periodic | dark_tombs | Open the chest in the Dark Tombs to get a Golden Scarab. |
| [033-death.png](033-death.png) | 212.9 | death | dark_tombs | The spikes knocked you down in the Dark Tombs. Go around the spikes, or dash over them. |
| [034-periodic.png](034-periodic.png) | 224 | periodic | dark_tombs | Open the chest in the Dark Tombs to get a Golden Scarab. |
| [035-death.png](035-death.png) | 244 | death | dark_tombs | The spikes knocked you down in the Dark Tombs. Go around the spikes, or dash over them. |
| [036-periodic.png](036-periodic.png) | 254.2 | periodic | dark_tombs | Open the chest in the Dark Tombs to get a Golden Scarab. |
| [037-periodic.png](037-periodic.png) | 284.6 | periodic | dark_tombs | Open the chest in the Dark Tombs to get a Golden Scarab. |
| [038-guide.png](038-guide.png) | 304.1 | guide | dark_tombs | Open the chest in the Hall of Writing to get a Golden Scarab. Take the south exit from the Dark Tombs. |
| [039-periodic.png](039-periodic.png) | 314.9 | periodic | dark_tombs | Open the chest in the Hall of Writing to get a Golden Scarab. Take the south exit from the Dark Tombs. |
| [040-guide.png](040-guide.png) | 324.9 | guide | hall_of_writing | Open the chest in the Hall of Writing to get a Golden Scarab. |
| [041-periodic.png](041-periodic.png) | 345 | periodic | hall_of_writing | Open the chest in the Hall of Writing to get a Golden Scarab. |
| [042-guide.png](042-guide.png) | 352.1 | guide | hall_of_writing | Open the Sand Gate Chest at the Sand Gate to get a Golden Scarab. Take the south exit from the Hall of Writing. |
| [043-area_sand_gate.png](043-area_sand_gate.png) | 365.9 | area_sand_gate | sand_gate | from hall_of_writing |
| [044-guide.png](044-guide.png) | 367.2 | guide | sand_gate | Pick up a Golden Scarab at the Sand Gate. |
| [045-periodic.png](045-periodic.png) | 375.4 | periodic | sand_gate | Pick up a Golden Scarab at the Sand Gate. |
| [046-quest_advanced.png](046-quest_advanced.png) | 382 | quest_advanced | sand_gate | find_scarabs: Use the Golden Sun Disc in the Hall of the Sun. Take the north exit from the Sand Gate. |
| [047-guide.png](047-guide.png) | 401.9 | guide | hall_of_writing | Use the Golden Sun Disc in the Hall of the Sun. Take the north exit from the Hall of Writing. |
| [048-periodic.png](048-periodic.png) | 405.5 | periodic | hall_of_writing | Use the Golden Sun Disc in the Hall of the Sun. Take the north exit from the Hall of Writing. |
| [049-guide.png](049-guide.png) | 422.6 | guide | dark_tombs | Use the Golden Sun Disc in the Hall of the Sun. Take the northeast exit from the Dark Tombs. |
| [050-periodic.png](050-periodic.png) | 435.6 | periodic | dark_tombs | Use the Golden Sun Disc in the Hall of the Sun. Take the northeast exit from the Dark Tombs. |
| [051-area_hall_of_the_sun.png](051-area_hall_of_the_sun.png) | 443.1 | area_hall_of_the_sun | hall_of_the_sun | from dark_tombs |
| [052-guide.png](052-guide.png) | 445.3 | guide | hall_of_the_sun | Use the Golden Sun Disc in the Hall of the Sun. |
| [053-quest_done.png](053-quest_done.png) | 458.3 | quest_done | hall_of_the_sun | find_scarabs: Open the Hall of the Sun |
| [054-ending_won.png](054-ending_won.png) | 460.7 | ending_won | hall_of_the_sun | VICTORY \| The Scribe and the Sun \| You collected 7 Golden Scarabs and used the Golden Sun Disc. Sunlight fills the Great Pyramid, and Master Senu can finally rest. \| 7:04 \| TIME \| 5 \| KNOCKED DOWN \| 760 \| DAMAGE  |

## Travel

| From | To | Tiles by route | How | Sim s | Ridden s | On foot s | Tiles/s | Crashes | Skids | Condition | Reached |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 54.5,58.5 | Master Senu | 19 | on foot | 19.4 | 0 | 11.9 | 1.0 | 0 | 0 |  | yes |
| 47,41.3 | the way to the Hall of Writing | 41 | on foot | 21.9 | 0 | 16.4 | 1.9 | 0 | 0 |  | no |
| 28.4,51.9 | the Jackal Chest | 25 | on foot | 11.4 | 0 | 8 | 2.2 | 0 | 0 |  | yes |
| 37.6,36.7 | the way to the Dark Tombs | 51 | on foot | 19.7 | 0 | 14.4 | 2.6 | 0 | 0 |  | no |
| 27.5,51.5 | the Lamp Shrine Chest | 18 | on foot | 6.5 | 0 | 3.4 | 2.8 | 0 | 0 |  | yes |
| 23.3,34.8 | the chest | 17 | on foot | 17.8 | 0 | 16.1 | 1.0 | 0 | 0 |  | yes |
| 27.3,19.5 | the chest | 61 | on foot | 171 | 0 | 169.5 | 0.4 | 0 | 0 |  | yes |
| 61.4,48.3 | the chest | 42 | on foot | 25.3 | 0 | 12.8 | 1.7 | 0 | 0 |  | yes |
| 82,46.6 | the way to the Hall of Writing | 83 | on foot | 20.4 | 0 | 17.1 | 4.1 | 0 | 0 |  | no |
| 62.5,3.5 | the chest | 37 | on foot | 8.4 | 0 | 7.2 | 4.4 | 0 | 0 |  | yes |
| 26.5,6.3 | the chest | 75 | on foot | 18.3 | 0 | 16.2 | 4.1 | 0 | 0 |  | yes |
| 9.3,34.3 | the way to the Sand Gate | 37 | on foot | 15.2 | 0 | 9.4 | 2.4 | 0 | 0 |  | no |
| 58,7.5 | a Golden Scarab | 44 | on foot | 15.4 | 0 | 13.1 | 2.9 | 0 | 0 |  | no |
| 52.6,42.6 | the way to the Hall of the Sun | 42 | on foot | 19.8 | 0 | 14.4 | 2.1 | 0 | 0 |  | no |
| 27.5,52.5 | the way to the Hall of the Sun | 75 | on foot | 20.9 | 0 | 15.7 | 3.6 | 0 | 0 |  | no |
| 27.5,51.5 | the way to the Hall of the Sun | 83 | on foot | 22.8 | 0 | 17.5 | 3.6 | 0 | 0 |  | no |

## Findings

| Type | What | When | Detail | Shot |
|---|---|---|---|---|
| error | console-error | tick 11463 (x2) | Failed to load resource: the server responded with a status of 403 (Forbidden) |  |
| network | HTTP 403 | tick 11463 (x2) | https://gen-engine-ten.vercel.app/api/telemetry |  |
| death | death | sim 136.7s | dark_tombs at 57.5,34.9: The spikes knocked you down in the Dark Tombs. Go around the spikes, or dash over them. |  |
| death | death | sim 160.3s | dark_tombs at 56.8,35.1: The spikes knocked you down in the Dark Tombs. Go around the spikes, or dash over them. |  |
| death | death | sim 186.2s | dark_tombs at 57.5,33.1: The spikes knocked you down in the Dark Tombs. Go around the spikes, or dash over them. |  |
| death | death | sim 212.8s | dark_tombs at 56.9,35.2: The spikes knocked you down in the Dark Tombs. Go around the spikes, or dash over them. |  |
| death | death | sim 243.9s | dark_tombs at 56.8,35.1: The spikes knocked you down in the Dark Tombs. Go around the spikes, or dash over them. |  |
| hazard | touch | sim 69.4s | hall_of_writing from 44.6,24.8 put back at 44,22.4, health 125/125 |  |
| hazard | touch | sim 122.1s | dark_tombs from 56.8,34.7 put back at 56,34.7, health 93/125 |  |
| hazard | touch | sim 124.2s | dark_tombs from 56.4,34.7 put back at 56,34.7, health 80/125 |  |
| hazard | touch | sim 126.2s | dark_tombs from 56,34.7 put back at 56,34.7, health 67/125 |  |
| hazard | touch | sim 128.6s | dark_tombs from 56.3,34.7 put back at 56,34.7, health 54/125 |  |
| hazard | touch | sim 131.2s | dark_tombs from 56.3,34.7 put back at 56,34.7, health 41/125 |  |
| hazard | touch | sim 132.3s | dark_tombs from 57.4,33.3 put back at 56,34.7, health 28/125 |  |
| hazard | touch | sim 135.5s | dark_tombs from 56,34.7 put back at 56,34.7, health 2/125 |  |
| hazard | touch | sim 150s | dark_tombs from 57.1,34.3 put back at 56,34.3, health 112/125 |  |
| hazard | touch | sim 150.9s | dark_tombs from 56.5,34.8 put back at 56,34.3, health 99/125 |  |
| hazard | touch | sim 152.3s | dark_tombs from 56,34.3 put back at 56,34.3, health 86/125 |  |
| hazard | touch | sim 153.7s | dark_tombs from 56.3,33.9 put back at 56,34.3, health 86/125 |  |
| hazard | touch | sim 155.3s | dark_tombs from 56,34.3 put back at 56,34.3, health 60/125 |  |
| hazard | touch | sim 156.5s | dark_tombs from 56.3,33.9 put back at 56,34.3, health 47/125 |  |
| hazard | touch | sim 157.8s | dark_tombs from 56.4,33.9 put back at 56,34.3, health 21/125 |  |
| hazard | touch | sim 159s | dark_tombs from 56,34.3 put back at 56,34.3, health 8/125 |  |
| hazard | touch | sim 177.2s | dark_tombs from 57.7,34.4 put back at 56,34.4, health 112/125 |  |
| hazard | touch | sim 178.2s | dark_tombs from 56.7,35.1 put back at 56,34.4, health 99/125 |  |
| hazard | touch | sim 180.2s | dark_tombs from 58.5,34.3 put back at 56,34.4, health 73/125 |  |
| hazard | touch | sim 181.1s | dark_tombs from 56.5,34.8 put back at 56,34.4, health 60/125 |  |
| hazard | touch | sim 182.3s | dark_tombs from 56,34.5 put back at 56,34.4, health 47/125 |  |
| hazard | touch | sim 183.7s | dark_tombs from 56,34.4 put back at 56,34.4, health 34/125 |  |
| hazard | touch | sim 184.7s | dark_tombs from 56.7,35 put back at 56,34.4, health 21/125 |  |
| hazard | touch | sim 203.1s | dark_tombs from 56.6,34.7 put back at 55.9,34.7, health 112/125 |  |
| hazard | touch | sim 203.9s | dark_tombs from 55.9,34.7 put back at 55.9,34.7, health 99/125 |  |
| hazard | touch | sim 205s | dark_tombs from 56,34.6 put back at 55.9,34.7, health 86/125 |  |
| hazard | touch | sim 206.1s | dark_tombs from 57.4,33.3 put back at 55.9,34.7, health 73/125 |  |
| hazard | touch | sim 207.7s | dark_tombs from 55.9,34.7 put back at 55.9,34.7, health 60/125 |  |
| hazard | touch | sim 208.8s | dark_tombs from 55.9,34.7 put back at 55.9,34.7, health 47/125 |  |
| hazard | touch | sim 209.9s | dark_tombs from 57.3,33.4 put back at 55.9,34.7, health 34/125 |  |
| hazard | touch | sim 211.1s | dark_tombs from 55.9,34.7 put back at 55.9,34.7, health 21/125 |  |
| hazard | touch | sim 212.4s | dark_tombs from 57.4,33.2 put back at 55.9,34.7, health 8/125 |  |
| hazard | touch | sim 234.3s | dark_tombs from 56.2,34.6 put back at 56,34.4, health 112/125 |  |
| hazard | touch | sim 234.9s | dark_tombs from 57.1,33.3 put back at 56,34.4, health 112/125 |  |
| hazard | touch | sim 236.5s | dark_tombs from 56,34.4 put back at 56,34.4, health 86/125 |  |
| hazard | touch | sim 238s | dark_tombs from 56,34.4 put back at 56,34.4, health 73/125 |  |
| hazard | touch | sim 239.2s | dark_tombs from 56,34.5 put back at 56,34.4, health 47/125 |  |
| hazard | touch | sim 240.6s | dark_tombs from 56.2,34.7 put back at 56,34.4, health 34/125 |  |
| hazard | touch | sim 241.9s | dark_tombs from 56.2,34.7 put back at 56,34.4, health 21/125 |  |
| hazard | touch | sim 243.2s | dark_tombs from 56,34.4 put back at 56,34.4, health 8/125 |  |
| hazard | touch | sim 261.5s | dark_tombs from 56.1,34.7 put back at 55.9,34.7, health 112/125 |  |
| hazard | touch | sim 262.3s | dark_tombs from 56.6,34.8 put back at 55.9,34.7, health 99/125 |  |
| hazard | touch | sim 263.6s | dark_tombs from 56.5,34.8 put back at 55.9,34.7, health 86/125 |  |
| hazard | touch | sim 264.7s | dark_tombs from 57.5,33.2 put back at 55.9,34.7, health 73/125 |  |
| hazard | touch | sim 266.1s | dark_tombs from 57.6,38.2 put back at 59,38.1, health 73/125 |  |
| hazard | touch | sim 267.5s | dark_tombs from 59.6,37.4 put back at 59,38.1, health 47/125 |  |
| hazard | touch | sim 287.3s | dark_tombs from 65.5,35 put back at 64.9,34.6, health 27/125 |  |

## Totals

- Sim time played: 461 s (7.7 min); wall time 8.9 min
- Got without injection: the whole run (1 quests done)
- Ending reached: won, by play alone
- Events seen: respawn 168, object 130, shake 81, player_hurt 76, hitstop 76, flash 76, tell 66, ambience 21, attack 19, pickup 10, quest 7, hint 7, area 7, spawn 6, dialogue 5, banner 5, death 5, toast 2, ability 1, checkpoint 1, end 1
