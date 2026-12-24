# Live playthrough: Hollow Orbit

- Page: http://127.0.0.1:5406/player.html (game )
- View: side; renderer 2d; camera game default; size 1280x720 (played at 640x360)
- Key bindings (player): ArrowUp pressed as KeyW, ArrowDown pressed as KeyS, ArrowLeft pressed as KeyA, ArrowRight pressed as KeyD, KeyQ pressed as KeyL, ShiftRight pressed as ShiftLeft, @exit pressed as KeyE, @handbrake pressed as ShiftLeft, @horn pressed as Space
- Mode: guide; started 2026-12-24T00:55:26.586Z
- Played 197 sim seconds in 11.6 wall minutes (0.28 sim s per wall s)
- Sizes: played at 640x360, resized to 1280x720 for each screenshot and its DOM pass (38 resizes, 16 did not settle in time)
  - Playing at 640x360: 8.29 wall min, 173.9 sim s, 4.47 frames/s, 20.99 sim s per wall min
  - Shooting at 1280x720: 3.31 wall min, 23.3 sim s, 1.68 frames/s, 7.05 sim s per wall min
  - Overall: 17 sim s per wall min
- Frame rate at the beats (the page's 2 s window, mixed sizes when playing smaller): median 3.7 fps (min 2.2, max 8.2); software WebGL, so judge durations by sim time
- Quest stages passed: 0; open: silence_of_kestrel at step 1 of 6 (0/1: Talk to Chief Ida Mosk in Docking Ring.); crew_logs at step 1 of 1 (0/5: Collect 5 Crew Logs (0 of 5). 3 are in Docking Ring.)
- Quests done: 0; no injected jump
- Ending: not reached
- Gave up at: "Talk to Chief Ida Mosk in Docking Ring." (docking_ring 6.2,39)
- Deaths: 0 (by the sim's death event); hazard touches put back on safe ground: 0; stuck points: 3; injected jumps: 0; screenshots: 19
- Errors: 0 console/page errors; 0 failed requests; 0 distinct HUD findings

## Run

| Shot | Sim s | Beat | Area | Guide / note |
|---|---|---|---|---|
| [001-page.png](001-page.png) | 0 | page | docking_ring | gen_engine player |
| [002-title.png](002-title.png) | 1.7 | title | docking_ring | HOLLOW ORBIT \| Walk into a dead space station, power it deck by deck, and destroy the Hive Heart. \| YOUR GOAL \| Defeat the Hive Heart in Reactor Core and shut down Station Kestrel's reactor. \| Press \| Enter \| to be |
| [003-intro_1.png](003-intro_1.png) | 3.7 | intro_1 | docking_ring | Defeat the Hive Heart in Reactor Core to stop the Hive. \| Press \| Enter \| to continue \| SKIP \| Esc |
| [004-intro_2.png](004-intro_2.png) | 5.8 | intro_2 | docking_ring | First, talk to Chief Ida Mosk at the Command Deck in Docking Ring. \| Press \| Enter \| to continue \| SKIP \| Esc |
| [005-intro_3.png](005-intro_3.png) | 7.8 | intro_3 | docking_ring | Station Kestrel has gone silent, and the Hive is growing through its decks. \| Press \| Enter \| to start \| SKIP \| Esc |
| [006-briefing.png](006-briefing.png) | 9.8 | briefing | docking_ring | Chief Ida Mosk \| 30 m \| 100/100 \| 0 \| 0/5 \| DESTROY THE HIVE HEART \| Talk to Chief Ida Mosk in Docking Ring. \| FIND THE CREW LOGS \| Collect 5 Crew Logs (0 of 5). 3 are in Docking Ring. \| 0/5 \| H \| Use \| WASD  |
| [007-first_play.png](007-first_play.png) | 12.7 | first_play | docking_ring | Talk to Chief Ida Mosk in Docking Ring. |
| [008-quest_started.png](008-quest_started.png) | 14.5 | quest_started | docking_ring | silence_of_kestrel: Talk to Chief Ida Mosk in Docking Ring. |
| [009-quest_started.png](009-quest_started.png) | 17.6 | quest_started | docking_ring | crew_logs: Collect 5 Crew Logs (0 of 5). 3 are in Docking Ring. |
| [010-what_now.png](010-what_now.png) | 21.6 | what_now | docking_ring | Chief Ida Mosk \| 25 m \| 100/100 \| 0 \| 0/5 \| DESTROY THE HIVE HEART \| Talk to Chief Ida Mosk in Docking Ring. \| FIND THE CREW LOGS \| Collect 5 Crew Logs (0 of 5). 3 are in Docking Ring. \| 0/5 \| H \| Shift \| K \ |
| [011-periodic.png](011-periodic.png) | 44.7 | periodic | docking_ring | Talk to Chief Ida Mosk in Docking Ring. |
| [012-pause_menu.png](012-pause_menu.png) | 61.4 | pause_menu | docking_ring | Chief Ida Mosk \| 25 m \| 100/100 \| 0 \| 0/5 \| DESTROY THE HIVE HEART \| Talk to Chief Ida Mosk in Docking Ring. \| FIND THE CREW LOGS \| Collect 5 Crew Logs (0 of 5). 3 are in Docking Ring. \| 0/5 \| H \| Shift \| K \ |
| [013-periodic.png](013-periodic.png) | 75.8 | periodic | docking_ring | Talk to Chief Ida Mosk in Docking Ring. |
| [014-periodic.png](014-periodic.png) | 106.1 | periodic | docking_ring | Talk to Chief Ida Mosk in Docking Ring. |
| [015-stuck_1.png](015-stuck_1.png) | 113.2 | stuck_1 | docking_ring | Talk to Chief Ida Mosk in Docking Ring. \| 18.2 tiles from the marker |
| [016-periodic.png](016-periodic.png) | 137.3 | periodic | docking_ring | Talk to Chief Ida Mosk in Docking Ring. |
| [017-stuck_2.png](017-stuck_2.png) | 154.2 | stuck_2 | docking_ring | Talk to Chief Ida Mosk in Docking Ring. \| 26.8 tiles from the marker |
| [018-periodic.png](018-periodic.png) | 167.5 | periodic | docking_ring | Talk to Chief Ida Mosk in Docking Ring. |
| [019-stuck_3.png](019-stuck_3.png) | 194.2 | stuck_3 | docking_ring | Talk to Chief Ida Mosk in Docking Ring. \| 29.6 tiles from the marker |
|  | 194.1 | gave_up | docking_ring | stuck at "Talk to Chief Ida Mosk in Docking Ring." after 3 tries; --mode tour jumps ahead |

## Findings

| Type | What | When | Detail | Shot |
|---|---|---|---|---|
| stuck | episode 1 | sim 113.1s | docking_ring at 20.6,39: "Talk to Chief Ida Mosk in Docking Ring."; 18.2 tiles from Chief Ida Mosk; tried follow the guide marker | 015-stuck_1.png |
| stuck | episode 2 | sim 154.1s | docking_ring at 9.5,39: "Talk to Chief Ida Mosk in Docking Ring."; 26.8 tiles from Chief Ida Mosk; tried follow the guide marker, jump, back off, re-path | 017-stuck_2.png |
| stuck | episode 3 | sim 194.1s | docking_ring at 6.2,39: "Talk to Chief Ida Mosk in Docking Ring."; 29.6 tiles from Chief Ida Mosk; tried follow the guide marker, jump, back off, re-path, wander and come back | 019-stuck_3.png |

## Totals

- Sim time played: 197 s (3.3 min); wall time 11.6 min
- Got without injection: the whole run (0 quests done)
- Ending reached: no
- Events seen: move_fx 194, hint 16, spawn 4, object 3, quest 2, dialogue 1, ambience 1, banner 1
