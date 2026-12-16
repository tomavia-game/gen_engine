# Live playthrough: Bit Bounce

- Page: https://gen-engine-ten.vercel.app/g/z3kzksdssb3vbgi4 (game z3kzksdssb3vbgi4)
- View: side; renderer 2d; camera game default; size 1280x720 (played at 640x360)
- Key bindings (player): ArrowUp pressed as KeyW, ArrowDown pressed as KeyS, ArrowLeft pressed as KeyA, ArrowRight pressed as KeyD, KeyQ pressed as KeyL, ShiftRight pressed as ShiftLeft, @exit pressed as KeyE, @handbrake pressed as ShiftLeft, @horn pressed as Space
- Mode: tour; started from /tmp/claude-0/s/943940409018/scratchpad/bitbounce-v2/states/boss-metastable.json; started 2026-12-16T07:33:36.254Z
- Played 42 sim seconds in 1.0 wall minutes (0.67 sim s per wall s) over 1 saved state(s)
- Sizes: played at 640x360, resized to 1280x720 for each screenshot and its DOM pass (28 resizes, 7 did not settle in time)
  - Playing at 640x360: 0.75 wall min, 38.6 sim s, 38.08 frames/s, 51.55 sim s per wall min
  - Shooting at 1280x720: 0.28 wall min, 13.2 sim s, 13.65 frames/s, 46.21 sim s per wall min
  - Overall: 50.29 sim s per wall min
- Frame rate at the beats (the page's 2 s window, mixed sizes when playing smaller): median 34.4 fps (min 19.2, max 48.2); software WebGL, so judge durations by sim time
- Quest stages passed: 1
- Quests done: 1; no injected jump
- Ending: won at sim 108.1s (with 1 injected jump(s))
- End card (won, sim 103.8s): "VICTORY \| Bit Bounce \| The board lights up. You are ready for the Big Final! \| 1:41 \| TIME \| 6 \| DEFEATED \| 632 \| DAMAGE DEALT \| 0 \| KNOCKED DOWN \| 55 \| DAMAGE TAKEN \| 5 \| ITEMS \| Play again"; the game's end text: "The board lights up. You are ready for the Big Final!"
- Deaths: 0 (by the sim's death event); hazard touches put back on safe ground: 0; stuck points: 0; injected jumps: 1; screenshots: 14
- Errors: 0 console/page errors; 0 failed requests; 0 distinct HUD findings

## Saved states played

| State | Mission | Sim s played | Mission passed | Injected jumps | Result | Loaded |
|---|---|---|---|---|---|---|
| boss-metastable.json | - | 41.8 | no | 0 | won | loaded "metastable appears" (play, tick 4017, clock_tower) |

## Run

| Shot | Sim s | Beat | Area | Guide / note |
|---|---|---|---|---|
| [001-page.png](001-page.png) | 0.3 | page | logic_meadow | Bit Bounce · gen_engine |
| [002-title.png](002-title.png) | 3.5 | title | logic_meadow | Bit Bounce \| Stomp glitches, read Fact Cards and answer logic quizzes to open each Study Gate. \| YOUR GOAL \| Defeat Metastable in the Clock Tower. \| Press \| Enter \| to begin |
| [003-intro_1.png](003-intro_1.png) | 5.1 | intro_1 | logic_meadow | Talk to Professor Volt at Volt's Battery Bench. \| Press \| Enter \| to start \| Skip \| Esc |
| [004-briefing.png](004-briefing.png) | 6.8 | briefing | logic_meadow | Professor Volt \| 100 m \| 0 \| DEFEAT METASTABLE \| Talk to Professor Volt in Logic Meadow. \| H \| Use \| WASD \| to run and \| Space \| to jump. Hold \| Space \| to jump higher. \| YOUR GOAL \| Defeat Metastable in th |
| [005-first_play.png](005-first_play.png) | 8.5 | first_play | logic_meadow | Talk to Professor Volt in Logic Meadow. |
| [006-state_boss-metastable.png](006-state_boss-metastable.png) | 67.4 | state_boss-metastable | clock_tower | loaded "metastable appears" (play, tick 4017, clock_tower) |
| [007-quest_started.png](007-quest_started.png) | 69.7 | quest_started | clock_tower | fix_the_board: Talk to Professor Volt in Logic Meadow. |
| [008-what_now.png](008-what_now.png) | 71.9 | what_now | clock_tower | Metastable \| 2 \| DEFEAT METASTABLE \| Defeat Metastable in the Clock Tower. \| H \| Metastable \| Lord of Missed Clocks \| K \| What now? \| H \| or \| Esc \| back to the game \| YOUR GOAL \| Defeat Metastable in the C |
| [009-pause_menu.png](009-pause_menu.png) | 72.6 | pause_menu | clock_tower | Metastable \| 2 \| DEFEAT METASTABLE \| Defeat Metastable in the Clock Tower. \| H \| Metastable \| Lord of Missed Clocks \| K \| Paused \| Esc \| resume \| YOUR GOAL \| Defeat Metastable in the Clock Tower. \| NEXT \| D |
| [010-boss_phase.png](010-boss_phase.png) | 89.3 | boss_phase | clock_tower | metastable phase 2: Now I wobble faster! Stay on the move and stomp the Bug Walkers. |
| [011-periodic.png](011-periodic.png) | 99.8 | periodic | clock_tower | Defeat Metastable in the Clock Tower. |
| [012-boss_defeated.png](012-boss_defeated.png) | 104.1 | boss_defeated | clock_tower | metastable phase 2: I finally picked a 1! The clock ticks again and the whole board lights up. You are exam ready, Sparky! |
| [013-quest_done.png](013-quest_done.png) | 105.4 | quest_done | clock_tower | fix_the_board: Defeat Metastable |
| [014-ending_won.png](014-ending_won.png) | 108.1 | ending_won | clock_tower | VICTORY \| Bit Bounce \| The board lights up. You are ready for the Big Final! \| 1:41 \| TIME \| 6 \| DEFEATED \| 632 \| DAMAGE DEALT \| 0 \| KNOCKED DOWN \| 55 \| DAMAGE TAKEN \| 5 \| ITEMS \| Play again |

## Travel

| From | To | Tiles by route | How | Sim s | Ridden s | On foot s | Tiles/s | Crashes | Skids | Condition | Reached |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 31.4,19.9 | Metastable | 8 | on foot | 0.7 | 0 | 0 | 11.4 | 0 | 0 |  | no |
| 35.3,23 | Metastable | 10 | on foot | 0.7 | 0 | 0 | 14.3 | 0 | 0 |  | no |
| 40.6,23 | Metastable | 9 | on foot | 5.2 | 0 | 0 | 1.7 | 0 | 0 |  | no |
| 54.3,19.8 | Metastable | 10 | on foot | 0.7 | 0 | 0 | 14.3 | 0 | 0 |  | no |
| 50.1,22.4 | Metastable | 12 | on foot | 0.6 | 0 | 0 | 20.0 | 0 | 0 |  | no |

## Findings

| Type | What | When | Detail | Shot |
|---|---|---|---|---|
| injected | jump | sim 9.9s | start from boss-metastable.json: loaded "metastable appears" (play, tick 4017, clock_tower) |  |

## Totals

- Sim time played: 42 s (0.7 min); wall time 1.0 min
- Got without injection: the whole run (1 quests done)
- Ending reached: won, with injected jumps
- Events seen: shake 41, hitstop 36, attack 35, hit 34, tell 19, move_fx 17, shoot 10, flash 7, spawn 5, player_hurt 5, death 3, pickup 3, quest 2, boss 2, dialogue 1, ambience 1, banner 1, hint 1, object 1, end 1
