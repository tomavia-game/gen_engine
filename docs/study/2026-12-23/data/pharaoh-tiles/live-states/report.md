# Live playthrough: The Scribe and the Sun

- Page: https://gen-engine-ten.vercel.app/g/3vtkf3v6r7q2ia2n (game 3vtkf3v6r7q2ia2n)
- View: top; renderer 2d; camera game default; size 1280x720 (played at 640x360)
- Key bindings (player): ArrowUp pressed as KeyW, ArrowDown pressed as KeyS, ArrowLeft pressed as KeyA, ArrowRight pressed as KeyD, KeyQ pressed as KeyL, ShiftRight pressed as ShiftLeft, @exit pressed as KeyE, @handbrake pressed as ShiftLeft, @horn pressed as Space
- Mode: tour; started from all; started 2026-12-23T19:19:05.201Z
- Played 382 sim seconds in 7.6 wall minutes (0.84 sim s per wall s) over 5 saved state(s)
- Sizes: played at 640x360, resized to 1280x720 for each screenshot and its DOM pass (92 resizes, 8 did not settle in time)
  - Playing at 640x360: 6.04 wall min, 345.4 sim s, 22.15 frames/s, 57.18 sim s per wall min
  - Shooting at 1280x720: 1.55 wall min, 49.7 sim s, 7.24 frames/s, 32.02 sim s per wall min
  - Overall: 52.06 sim s per wall min
- Frame rate at the beats (the page's 2 s window, mixed sizes when playing smaller): median 17.9 fps (min 4.5, max 45.9); software WebGL, so judge durations by sim time
- Quest stages passed: 8
- Quests done: 1; first injected jump at sim 159.7s (Pick up a Golden Scarab at the Sand Gate.)
- Ending: won at sim 166.1s (with 6 injected jump(s))
- End card (won, sim 163.4s): "VICTORY \| The Scribe and the Sun \| You collected 7 Golden Scarabs and used the Golden Sun Disc. Sunlight fills the Great Pyramid, and Master Senu can finally rest. \| 2:39 \| TIME \| 1 \| KNOCKED DOWN \| 143 \| DAMAGE TAKEN \| 9 \| ITEMS \| Play again"; the game's end text: "You collected 7 Golden Scarabs and used the Golden Sun Disc. Sunlight fills the Great Pyramid, and Master Senu can finally rest."
- Deaths: 1 (by the sim's death event); hazard touches put back on safe ground: 1; stuck points: 3; injected jumps: 6; screenshots: 46
- Errors: 8 console/page errors; 13 failed requests; 0 distinct HUD findings

## Saved states played

| State | Mission | Sim s played | Mission passed | Injected jumps | Result | Loaded |
|---|---|---|---|---|---|---|
| start.json | - | 93.3 | no | 0 | time | loaded "the start of play, past the title and intro" (play, tick 2, sand_gate) |
| area-hall_of_writing.json | - | 92.1 | no | 0 | time | loaded "entered hall_of_writing" (play, tick 579, hall_of_writing) |
| area-dark_tombs.json | - | 91.8 | no | 0 | time | loaded "entered dark_tombs" (play, tick 1355, dark_tombs) |
| area-sand_gate.json | - | 91.8 | no | 1 | time | loaded "entered sand_gate" (play, tick 5659, sand_gate) |
| area-hall_of_the_sun.json | - | 12.9 | no | 0 | won | loaded "entered hall_of_the_sun" (play, tick 9209, hall_of_the_sun) |

## Run

| Shot | Sim s | Beat | Area | Guide / note |
|---|---|---|---|---|
| [001-page.png](001-page.png) | 0 | page | sand_gate | The Scribe and the Sun · gen_engine |
| [002-title.png](002-title.png) | 2.1 | title | sand_gate | The Scribe and the Sun \| Read ancient signs, push blocks and light torches to find 7 Golden Scarabs. \| YOUR GOAL \| Gather 7 Golden Scarabs, open the Hall of the Sun and use the Golden Sun Disc. \| Press \| Enter \| to |
| [003-intro_1.png](003-intro_1.png) | 3.9 | intro_1 | sand_gate | Start in Sand Gate. Talk to Master Senu at Senu's Tent. \| Press \| Enter \| to continue \| Skip \| Esc |
| [004-intro_2.png](004-intro_2.png) | 5.4 | intro_2 | sand_gate | The Great Pyramid is dark and its doors are locked, so the old signs must be read. \| Press \| Enter \| to start \| Skip \| Esc |
| [005-briefing.png](005-briefing.png) | 7.3 | briefing | sand_gate | Master Senu \| 15 m \| 0/6 \| OPEN THE HALL OF THE SUN \| Talk to Master Senu at Senu's Tent at the Sand Gate. \| H \| Use \| WASD \| to walk. \| YOUR GOAL \| Gather 7 Golden Scarabs, open the Hall of the Sun and use the |
| [006-first_play.png](006-first_play.png) | 9.4 | first_play | sand_gate | Talk to Master Senu at Senu's Tent at the Sand Gate. |
| [007-state_start.png](007-state_start.png) | 0.5 | state_start | sand_gate | loaded "the start of play, past the title and intro" (play, tick 2, sand_gate) |
| [008-quest_started.png](008-quest_started.png) | 1.9 | quest_started | sand_gate | find_scarabs: Talk to Master Senu at Senu's Tent at the Sand Gate. |
| [009-quest_advanced.png](009-quest_advanced.png) | 14.1 | quest_advanced | sand_gate | find_scarabs: Reach Hall of Writing. Take the north exit from the Sand Gate. |
| [010-dialogue.png](010-dialogue.png) | 15.7 | dialogue | sand_gate | Master Senu: My young scribe, find 6 Golden Scarabs inside the pyramid. They open the Hall of the Sun. Reach the Hall of Writing first. My old knees stay here. |
| [011-dialogue.png](011-dialogue.png) | 18 | dialogue | sand_gate | Meri: I will find them all, Master Senu. |
| [012-what_now.png](012-what_now.png) | 20.2 | what_now | sand_gate | the way to the Hall of Writing \| 40 m \| 0/6 \| OPEN THE HALL OF THE SUN \| Reach Hall of Writing. Take the north exit from the Sand Gate. \| H \| NEW OBJECTIVE \| Reach Hall of Writing. Take the north exit from the San |
| [013-periodic.png](013-periodic.png) | 32.4 | periodic | hall_of_writing | Open the Jackal Chest in the Hall of Writing to get the Jackal Key. |
| [014-area_hall_of_writing.png](014-area_hall_of_writing.png) | 34.7 | area_hall_of_writing | hall_of_writing | from sand_gate |
| [015-quest_advanced.png](015-quest_advanced.png) | 36.9 | quest_advanced | hall_of_writing | find_scarabs: Open the Jackal Chest in the Hall of Writing to get the Jackal Key. |
| [016-quest_advanced.png](016-quest_advanced.png) | 44 | quest_advanced | hall_of_writing | find_scarabs: Open the Lamp Shrine Chest in the Dark Tombs to get the Oil Lamp. Take the north exit from the Hall of Writing. |
| [017-area_dark_tombs.png](017-area_dark_tombs.png) | 56 | area_dark_tombs | dark_tombs | from hall_of_writing |
| [018-guide.png](018-guide.png) | 57.9 | guide | dark_tombs | Open the Lamp Shrine Chest in the Dark Tombs to get the Oil Lamp. |
| [019-pause_menu.png](019-pause_menu.png) | 60.4 | pause_menu | dark_tombs | the Lamp Shrine Chest \| 15 m \| 0/6 \| OPEN THE HALL OF THE SUN \| Open the Lamp Shrine Chest in the Dark Tombs to get the Oil Lamp. \| H \| Shift \| Paused \| Esc \| resume \| YOUR GOAL \| Gather 7 Golden Scarabs, open |
| [020-periodic.png](020-periodic.png) | 62.5 | periodic | dark_tombs | Open the Lamp Shrine Chest in the Dark Tombs to get the Oil Lamp. |
| [021-quest_advanced.png](021-quest_advanced.png) | 67.1 | quest_advanced | dark_tombs | find_scarabs: Collect 6 Golden Scarabs (0 of 6). 3 are in the Dark Tombs. |
| [022-hazard.png](022-hazard.png) | 92 | hazard | dark_tombs | put back on safe ground at 55.9,34.7 (was at 57.1,34.7), health 107/125 |
| [023-state_area-hall_of_writing.png](023-state_area-hall_of_writing.png) | 10.1 | state_area-hall_of_writing | hall_of_writing | loaded "entered hall_of_writing" (play, tick 579, hall_of_writing) |
| [024-quest_advanced.png](024-quest_advanced.png) | 16.8 | quest_advanced | hall_of_writing | find_scarabs: Open the Lamp Shrine Chest in the Dark Tombs to get the Oil Lamp. Take the north exit from the Hall of Writing. |
| [025-quest_advanced.png](025-quest_advanced.png) | 34.5 | quest_advanced | dark_tombs | find_scarabs: Collect 6 Golden Scarabs (0 of 6). 3 are in the Dark Tombs. |
| [026-periodic.png](026-periodic.png) | 42.1 | periodic | dark_tombs | Open the chest in the Dark Tombs to get a Golden Scarab. |
| [027-death.png](027-death.png) | 65.3 | death | dark_tombs | The spikes knocked you down in the Dark Tombs. Go around the spikes, or dash over them. |
| [028-periodic.png](028-periodic.png) | 72.3 | periodic | dark_tombs | Open the chest in the Dark Tombs to get a Golden Scarab. |
| [029-stuck_1.png](029-stuck_1.png) | 79.9 | stuck_1 | dark_tombs | Open the chest in the Dark Tombs to get a Golden Scarab. \| 39.5 tiles from the marker |
| [030-state_area-dark_tombs.png](030-state_area-dark_tombs.png) | 22.9 | state_area-dark_tombs | dark_tombs | loaded "entered dark_tombs" (play, tick 1355, dark_tombs) |
| [031-quest_advanced.png](031-quest_advanced.png) | 30.6 | quest_advanced | dark_tombs | find_scarabs: Collect 6 Golden Scarabs (0 of 6). 3 are in the Dark Tombs. |
| [032-periodic.png](032-periodic.png) | 54.8 | periodic | dark_tombs | Open the chest in the Dark Tombs to get a Golden Scarab. |
| [033-guide.png](033-guide.png) | 83.5 | guide | dark_tombs | Open the chest in the Hall of Writing to get a Golden Scarab. Take the south exit from the Dark Tombs. |
| [034-periodic.png](034-periodic.png) | 85.5 | periodic | dark_tombs | Open the chest in the Hall of Writing to get a Golden Scarab. Take the south exit from the Dark Tombs. |
| [035-guide.png](035-guide.png) | 104.3 | guide | hall_of_writing | Open the chest in the Hall of Writing to get a Golden Scarab. |
| [036-state_area-sand_gate.png](036-state_area-sand_gate.png) | 94.8 | state_area-sand_gate | sand_gate | loaded "entered sand_gate" (play, tick 5659, sand_gate) |
| [037-periodic.png](037-periodic.png) | 126.7 | periodic | sand_gate | Pick up a Golden Scarab at the Sand Gate. |
| [038-stuck_1.png](038-stuck_1.png) | 134.3 | stuck_1 | sand_gate | Pick up a Golden Scarab at the Sand Gate. \| 1.9 tiles from the marker \| no walkable way to the marker |
| [039-periodic.png](039-periodic.png) | 156.8 | periodic | sand_gate | Pick up a Golden Scarab at the Sand Gate. |
| [040-stuck_2.png](040-stuck_2.png) | 159.8 | stuck_2 | sand_gate | Pick up a Golden Scarab at the Sand Gate. \| 1.9 tiles from the marker \| no walkable way to the marker |
| [041-injected_jump.png](041-injected_jump.png) | 162.6 | injected_jump | sand_gate | advanced find_scarabs from stage 4 to 5 ("Collect 6 Golden Scarabs at the Sand Gate (5 of 6).") |
| [042-guide.png](042-guide.png) | 165 | guide | sand_gate | Use the Golden Sun Disc in the Hall of the Sun. Take the north exit from the Sand Gate. |
| [043-guide.png](043-guide.png) | 183 | guide | hall_of_writing | Use the Golden Sun Disc in the Hall of the Sun. Take the north exit from the Hall of Writing. |
| [044-state_area-hall_of_the_sun.png](044-state_area-hall_of_the_sun.png) | 153.9 | state_area-hall_of_the_sun | hall_of_the_sun | loaded "entered hall_of_the_sun" (play, tick 9209, hall_of_the_sun) |
| [045-quest_done.png](045-quest_done.png) | 163.8 | quest_done | hall_of_the_sun | find_scarabs: Open the Hall of the Sun |
| [046-ending_won.png](046-ending_won.png) | 166.1 | ending_won | hall_of_the_sun | VICTORY \| The Scribe and the Sun \| You collected 7 Golden Scarabs and used the Golden Sun Disc. Sunlight fills the Great Pyramid, and Master Senu can finally rest. \| 2:39 \| TIME \| 1 \| KNOCKED DOWN \| 143 \| DAMAGE  |

## Travel

| From | To | Tiles by route | How | Sim s | Ridden s | On foot s | Tiles/s | Crashes | Skids | Condition | Reached |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 54.5,58.5 | Master Senu | 19 | on foot | 17.3 | 0 | 8.8 | 1.1 | 0 | 0 |  | yes |
| 48.8,43.3 | the way to the Hall of Writing | 42 | on foot | 17.4 | 0 | 10.1 | 2.4 | 0 | 0 |  | no |
| 27.5,52.5 | the Jackal Chest | 26 | on foot | 7.2 | 0 | 4.1 | 3.6 | 0 | 0 |  | yes |
| 36.9,36.7 | the way to the Dark Tombs | 51 | on foot | 13.9 | 0 | 9.2 | 3.7 | 0 | 0 |  | no |
| 27.5,51.5 | the Lamp Shrine Chest | 18 | on foot | 9.3 | 0 | 6.1 | 1.9 | 0 | 0 |  | yes |
| 24,35.3 | the chest | 17 | on foot | 13.6 | 0 | 2.8 | 1.3 | 0 | 0 |  | yes |
| 27.5,52.5 | the Jackal Chest | 26 | on foot | 6.6 | 0 | 3.8 | 3.9 | 0 | 0 |  | yes |
| 36.4,36.7 | the way to the Dark Tombs | 52 | on foot | 12 | 0 | 8.8 | 4.3 | 0 | 0 |  | no |
| 27.5,47.3 | the Lamp Shrine Chest | 14 | on foot | 5.2 | 0 | 2.8 | 2.7 | 0 | 0 |  | yes |
| 23.6,35.2 | the chest | 17 | on foot | 7.6 | 0 | 4.1 | 2.2 | 0 | 0 |  | yes |
| 27.5,51.5 | the Lamp Shrine Chest | 18 | on foot | 7.7 | 0 | 4.7 | 2.3 | 0 | 0 |  | yes |
| 23.1,34.6 | the chest | 17 | on foot | 4.5 | 0 | 2.9 | 3.8 | 0 | 0 |  | yes |
| 27.3,21 | the chest | 59 | on foot | 26.4 | 0 | 25.2 | 2.2 | 0 | 0 |  | yes |
| 63.6,48 | the chest | 42 | on foot | 21.7 | 0 | 18.8 | 1.9 | 0 | 0 |  | yes |
| 81.5,49.5 | the way to the Hall of Writing | 86 | on foot | 21.4 | 0 | 17.4 | 4.0 | 0 | 0 |  | no |
| 56.4,7.5 | a Golden Scarab | 43 | on foot | 69.8 | 0 | 62.8 | 0.6 | 0 | 0 |  | yes |
| 58.4,38.7 | the way to the Hall of the Sun | 50 | on foot | 18.1 | 0 | 15.5 | 2.8 | 0 | 0 |  | no |

## Findings

| Type | What | When | Detail | Shot |
|---|---|---|---|---|
| error | console-error | tick 0 (x8) | Failed to load resource: the server responded with a status of 403 (Forbidden) |  |
| network | HTTP 403 | tick 0 (x2) | https://gen-engine-ten.vercel.app/_next/static/immutable/media/instrument-sans-latin-wght-normal.1c6_4mawwj-hb.woff2 |  |
| network | HTTP 403 | tick 0 (x2) | https://gen-engine-ten.vercel.app/_next/static/immutable/chunks/3_26_9-huoix2.js |  |
| network | HTTP 403 | tick 0 (x2) | https://gen-engine-ten.vercel.app/_next/static/immutable/chunks/3afzbdqcg_yie.js |  |
| network | HTTP 403 | tick 0 | https://gen-engine-ten.vercel.app/api/games/3vtkf3v6r7q2ia2n |  |
| network | HTTP 403 | tick 0 (x2) | https://gen-engine-ten.vercel.app/_next/static/immutable/chunks/2kq08w_r_8eyo.js |  |
| network | HTTP 403 | tick 0 (x2) | https://gen-engine-ten.vercel.app/_next/static/immutable/chunks/0w0d10xgg9qko.js |  |
| network | HTTP 403 | tick 1941 (x2) | https://gen-engine-ten.vercel.app/api/telemetry |  |
| stuck | episode 1 | sim 79.9s | dark_tombs at 27.3,30.6: "Open the chest in the Dark Tombs to get a Golden Scarab."; 39.5 tiles from the chest; tried follow the guide marker | 029-stuck_1.png |
| stuck | episode 1 | sim 134.2s | sand_gate at 58.4,39.4: "Pick up a Golden Scarab at the Sand Gate."; 1.9 tiles from a Golden Scarab (no walkable way to it on the live map); tried follow the guide marker | 038-stuck_1.png |
| stuck | episode 2 | sim 159.7s | sand_gate at 58.4,39.3: "Pick up a Golden Scarab at the Sand Gate."; 1.9 tiles from a Golden Scarab (no walkable way to it on the live map); tried follow the guide marker, jump, back off, re-path | 040-stuck_2.png |
| injected | jump | sim 11.2s | start from start.json: loaded "the start of play, past the title and intro" (play, tick 2, sand_gate) |  |
| injected | jump | sim 93.8s | start from area-hall_of_writing.json: loaded "entered hall_of_writing" (play, tick 579, hall_of_writing) |  |
| injected | jump | sim 102.2s | start from area-dark_tombs.json: loaded "entered dark_tombs" (play, tick 1355, dark_tombs) |  |
| injected | jump | sim 114.8s | start from area-sand_gate.json: loaded "entered sand_gate" (play, tick 5659, sand_gate) |  |
| injected | jump | sim 159.7s | advanced find_scarabs from stage 4 to 5 ("Collect 6 Golden Scarabs at the Sand Gate (5 of 6).") |  |
| injected | jump | sim 186.6s | start from area-hall_of_the_sun.json: loaded "entered hall_of_the_sun" (play, tick 9209, hall_of_the_sun) |  |
| death | death | sim 65.2s | dark_tombs at 57.7,33.1: The spikes knocked you down in the Dark Tombs. Go around the spikes, or dash over them. |  |
| hazard | touch | sim 91.9s | dark_tombs from 57.1,34.7 put back at 55.9,34.7, health 107/125 |  |

## Totals

- Sim time played: 382 s (6.4 min); wall time 7.6 min
- Got without injection: until sim 159.7s, "Pick up a Golden Scarab at the Sand Gate."
- Ending reached: won, with injected jumps
- Events seen: object 63, tell 56, respawn 50, shake 47, player_hurt 46, hitstop 46, flash 46, attack 31, ambience 13, hint 13, pickup 12, quest 9, spawn 6, dialogue 5, banner 5, area 5, ability 3, death 1, end 1
