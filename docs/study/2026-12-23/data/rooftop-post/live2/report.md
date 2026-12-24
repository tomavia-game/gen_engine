# Live playthrough: Rooftop Express

- Page: http://127.0.0.1:5404/player.html (game )
- View: side; renderer 2d; camera game default; size 1280x720 (played at 640x360)
- Key bindings (player): ArrowUp pressed as KeyW, ArrowDown pressed as KeyS, ArrowLeft pressed as KeyA, ArrowRight pressed as KeyD, KeyQ pressed as KeyL, ShiftRight pressed as ShiftLeft, @exit pressed as KeyE, @handbrake pressed as ShiftLeft, @horn pressed as Space
- Mode: guide; started from study-runs/f/rooftop-post/states-last.json; started 2026-12-24T01:43:36.800Z
- Played 22 sim seconds in 1.0 wall minutes (0.37 sim s per wall s) over 1 saved state(s)
- Sizes: played at 640x360, resized to 1280x720 for each screenshot and its DOM pass (28 resizes)
  - Playing at 640x360: 0.59 wall min, 24.5 sim s, 17.68 frames/s, 41.24 sim s per wall min
  - Shooting at 1280x720: 0.36 wall min, 13.1 sim s, 9.78 frames/s, 36.3 sim s per wall min
  - Overall: 39.58 sim s per wall min
- Frame rate at the beats (the page's 2 s window, mixed sizes when playing smaller): median 17.2 fps (min 4, max 24); software WebGL, so judge durations by sim time
- Quest stages passed: 1
- Quests done: 2; no injected jump
- Ending: won at sim 252.9s (with 1 injected jump(s))
- End card (won, sim 249.3s): "VICTORY \| Rooftop Express \| All 5 Letters are delivered before the bell. Saltbay thanks Zip. \| 4:08 \| TIME \| 5 \| DAMAGE TAKEN \| 42 \| ITEMS \| Play again"; the game's end text: "All 5 Letters are delivered before the bell. Saltbay thanks Zip."
- Deaths: 0 (by the sim's death event); hazard touches put back on safe ground: 0; stuck points: 0; injected jumps: 1; screenshots: 14
- Errors: 0 console/page errors; 0 failed requests; 0 distinct HUD findings

## Saved states played

| State | Mission | Sim s played | Mission passed | Injected jumps | Result | Loaded |
|---|---|---|---|---|---|---|
| states-last.json | - | 21.5 | no | 0 | won | loaded "beside the Bell Mailbox" (play, tick 13925, clock_tower) |

## Run

| Shot | Sim s | Beat | Area | Guide / note |
|---|---|---|---|---|
| [001-page.png](001-page.png) | 0 | page | harbor_roofs | gen_engine player |
| [002-title.png](002-title.png) | 2.1 | title | harbor_roofs | Rooftop Express \| Run and leap across seaside rooftops to deliver 1 Letters before the Post Office closes. \| YOUR GOAL \| Bring the Letter to Bell Mailbox in the Clock Tower to finish your route. \| Press \| Enter \| t |
| [003-intro_1.png](003-intro_1.png) | 4.2 | intro_1 | harbor_roofs | Deliver all 1 Letters across Saltbay before the Post Office closes at the bell. \| Press \| Enter \| to continue \| Skip \| Esc |
| [004-intro_2.png](004-intro_2.png) | 6.2 | intro_2 | harbor_roofs | Start in Harbor Roofs. Talk to Postmaster Pim at the Post Office Roof. \| Press \| Enter \| to continue \| Skip \| Esc |
| [005-intro_3.png](005-intro_3.png) | 8.4 | intro_3 | harbor_roofs | Each delivery gives you a new move, and the next street needs it. \| Press \| Enter \| to start \| Skip \| Esc |
| [006-briefing.png](006-briefing.png) | 10.7 | briefing | harbor_roofs | Postmaster Pim \| 30 m \| 0/5 \| +5 Letter \| Talk to Postmaster Pim on the Post Office Roof. \| DELIVER 5 LETTERS IN SALTBAY \| Talk to Postmaster Pim on the Harbor Roofs. \| FIND 5 STAMPS ON THE ROOFTOPS \| Collect 5 S |
| [007-first_play.png](007-first_play.png) | 13.4 | first_play | harbor_roofs | Talk to Postmaster Pim on the Harbor Roofs. |
| [008-state_states-last.png](008-state_states-last.png) | 232.7 | state_states-last | clock_tower | loaded "beside the Bell Mailbox" (play, tick 13925, clock_tower) |
| [009-quest_started.png](009-quest_started.png) | 235.1 | quest_started | clock_tower | main_route: Talk to Postmaster Pim on the Harbor Roofs. |
| [010-quest_started.png](010-quest_started.png) | 236.9 | quest_started | clock_tower | side_stamps: Collect 5 Stamps (0 of 5). 3 are on the Harbor Roofs. |
| [011-what_now.png](011-what_now.png) | 238.4 | what_now | clock_tower | the Bell Mailbox \| 23/5 \| DELIVER 5 LETTERS IN SALTBAY \| Place the Letter on the Bell Mailbox in the Clock Tower. \| H \| Shift \| What now? \| H \| or \| Esc \| back to the game \| YOUR GOAL \| Bring the Letter to Be |
| [012-pause_menu.png](012-pause_menu.png) | 239.2 | pause_menu | clock_tower | the Bell Mailbox \| 23/5 \| DELIVER 5 LETTERS IN SALTBAY \| Place the Letter on the Bell Mailbox in the Clock Tower. \| H \| Shift \| Paused \| Esc \| resume \| YOUR GOAL \| Bring the Letter to Bell Mailbox in the Clock  |
| [013-quest_done.png](013-quest_done.png) | 250 | quest_done | clock_tower | main_route: Deliver 5 Letters in Saltbay |
| [014-ending_won.png](014-ending_won.png) | 252.9 | ending_won | clock_tower | VICTORY \| Rooftop Express \| All 5 Letters are delivered before the bell. Saltbay thanks Zip. \| 4:08 \| TIME \| 5 \| DAMAGE TAKEN \| 42 \| ITEMS \| Play again |

## Findings

| Type | What | When | Detail | Shot |
|---|---|---|---|---|
| injected | jump | sim 15.6s | start from states-last.json: loaded "beside the Bell Mailbox" (play, tick 13925, clock_tower) |  |

## Totals

- Sim time played: 22 s (0.4 min); wall time 1.0 min
- Got without injection: the whole run (2 quests done)
- Ending reached: won, with injected jumps
- Events seen: object 3, quest 3, toast 2, hint 2, dialogue 1, ambience 1, pickup 1, banner 1, end 1
