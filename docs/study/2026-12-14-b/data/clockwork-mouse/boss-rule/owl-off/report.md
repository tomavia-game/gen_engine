# Live playthrough: Tick Tock Climb

- Page: http://localhost:5192/player.html (game )
- View: side; renderer 2d; camera game default; size 1280x720 (played at 640x360)
- Key bindings (player): KeyW pressed as ArrowUp, KeyS pressed as ArrowDown, KeyA pressed as ArrowLeft, KeyD pressed as ArrowRight, Space pressed as KeyZ, KeyJ pressed as KeyA, KeyK pressed as KeyS, KeyL pressed as KeyD, KeyQ pressed as KeyD, ShiftLeft pressed as KeyX, ShiftRight pressed as KeyX, @exit pressed as KeyE, @handbrake pressed as KeyX, @horn pressed as KeyZ
- Mode: tour; started from docs/study/2026-12-14-b/data/clockwork-mouse/states-v3/boss-brass_owl.json,docs/study/2026-12-14-b/data/clockwork-mouse/states-v3/boss-brass_owl.json,docs/study/2026-12-14-b/data/clockwork-mouse/states-v3/boss-brass_owl.json; started 2026-12-14T21:43:21.259Z
- Played 457 sim seconds in 8.2 wall minutes (0.93 sim s per wall s) over 3 saved state(s)
- Sizes: played at 640x360, resized to 1280x720 for each screenshot and its DOM pass (90 resizes, 11 did not settle in time)
  - Playing at 640x360: 6.97 wall min, 411.2 sim s, 30.99 frames/s, 58.99 sim s per wall min
  - Shooting at 1280x720: 1.23 wall min, 59.1 sim s, 10.95 frames/s, 48.23 sim s per wall min
  - Overall: 57.35 sim s per wall min
- Frame rate at the beats (the page's 2 s window, mixed sizes when playing smaller): median 27.8 fps (min 7.3, max 37.9); software WebGL, so judge durations by sim time
- Quest stages passed: 0; open: climb_the_clock at step 6 of 6 (0/1: Defeat the Brass Owl in the Clock Face.)
- Quests done: 1; no injected jump
- Ending: not reached
- Deaths: 10 (by the sim's death event); hazard touches put back on safe ground: 0; stuck points: 1; injected jumps: 3; screenshots: 45
- Boss touch: brass_owl: the boss was not in sight within 8 s of its intro (54 -> 54)
- Errors: 0 console/page errors; 0 failed requests; 1 distinct HUD findings

## Saved states played

| State | Mission | Sim s played | Mission passed | Injected jumps | Result | Loaded |
|---|---|---|---|---|---|---|
| boss-brass_owl.json | - | 151.9 | no | 0 | time | loaded "brass_owl appears" (play, tick 19169, clock_face) |
| boss-brass_owl.json | - | 152.3 | no | 0 | time | loaded "brass_owl appears" (play, tick 19169, clock_face) |
| boss-brass_owl.json | - | 152.6 | no | 0 | time | loaded "brass_owl appears" (play, tick 19169, clock_face) |

## Run

| Shot | Sim s | Beat | Area | Guide / note |
|---|---|---|---|---|
| [001-page.png](001-page.png) | 0 | page | clock_base | gen_engine player |
| [002-title.png](002-title.png) | 2 | title | clock_base | Tick Tock Climb \| Wall jump and dash up a giant clock, then knock down the Brass Owl at the top. \| YOUR GOAL \| Defeat the Brass Owl in the Clock Face and stop it from freezing the clock. \| Press \| Enter \| to begin |
| [003-intro_1.png](003-intro_1.png) | 4.1 | intro_1 | clock_base | Start in Clock Base. Talk to Old Tinker at Tinker's Nook. \| Press \| Enter \| to continue \| Skip \| Esc |
| [004-intro_2.png](004-intro_2.png) | 6.2 | intro_2 | clock_base | Every pendulum and weight moves to the clock's tick, so watch the rhythm. \| Press \| Enter \| to start \| Skip \| Esc |
| [005-briefing.png](005-briefing.png) | 8.4 | briefing | clock_base | Old Tinker \| 80 m \| 0/3 \| CLIMB TO THE CLOCK FACE \| Talk to Old Tinker in Clock Base. \| FIND 3 BRASS COGS \| Collect 3 Brass Cogs in Clock Base (0 of 3). \| 0/3 \| H \| Use \| Arrows \| to run and \| Z \| to jump. H |
| [006-first_play.png](006-first_play.png) | 10.8 | first_play | clock_base | Talk to Old Tinker in Clock Base. |
| [007-state_boss-brass_owl.png](007-state_boss-brass_owl.png) | 319.9 | state_boss-brass_owl | clock_face | loaded "brass_owl appears" (play, tick 19169, clock_face) |
| [008-quest_started.png](008-quest_started.png) | 321.5 | quest_started | clock_face | climb_the_clock: Talk to Old Tinker in Clock Base. |
| [009-quest_started.png](009-quest_started.png) | 323 | quest_started | clock_face | find_cogs: Collect 3 Brass Cogs in Clock Base (0 of 3). |
| [010-what_now.png](010-what_now.png) | 325.1 | what_now | clock_face | the Brass Owl \| 25 m \| 35/3 \| CLIMB TO THE CLOCK FACE \| Defeat the Brass Owl in the Clock Face. \| H \| Jump into a wall to slide down it, then press \| Z \| to kick off it. \| Brass Owl \| Keeper of the Clock Face \ |
| [011-pause_menu.png](011-pause_menu.png) | 325.8 | pause_menu | clock_face | the Brass Owl \| 25 m \| 35/3 \| CLIMB TO THE CLOCK FACE \| Defeat the Brass Owl in the Clock Face. \| H \| Jump into a wall to slide down it, then press \| Z \| to kick off it. \| Brass Owl \| Keeper of the Clock Face \ |
| [012-boss_phase.png](012-boss_phase.png) | 344.3 | boss_phase | clock_face | brass_owl phase 2: The floor will spike. Move when you see the warning lines. |
| [013-periodic.png](013-periodic.png) | 352.1 | periodic | clock_face | Defeat the Brass Owl in the Clock Face. |
| [014-death.png](014-death.png) | 354.3 | death | clock_face | The Brass Owl knocked you off the Clock Face. Stomp Tick Beetles to bounce higher, and watch the owl's slam before you dash in. |
| [015-boss_brass_owl.png](015-boss_brass_owl.png) | 372.9 | boss_brass_owl | clock_face | I am the Brass Owl. Watch my wings. When I crouch, I charge in a line. Jump or dash past me! |
| [016-boss_touch_brass_owl.png](016-boss_touch_brass_owl.png) | 381.1 | boss_touch_brass_owl | clock_face | the boss was not in sight within 8 s of its intro: health 54 -> 54, 0 hit(s) for 0 while touching, 8.62 s after the intro |
| [017-periodic.png](017-periodic.png) | 382.6 | periodic | clock_face | Defeat the Brass Owl in the Clock Face. |
| [018-boss_phase.png](018-boss_phase.png) | 399 | boss_phase | clock_face | brass_owl phase 2: The floor will spike. Move when you see the warning lines. |
| [019-periodic.png](019-periodic.png) | 413.1 | periodic | clock_face | Defeat the Brass Owl in the Clock Face. |
| [020-boss_phase.png](020-boss_phase.png) | 441.9 | boss_phase | clock_face | brass_owl phase 2: The floor will spike. Move when you see the warning lines. |
| [021-periodic.png](021-periodic.png) | 444.9 | periodic | clock_face | Defeat the Brass Owl in the Clock Face. |
| [022-death.png](022-death.png) | 451.7 | death | clock_face | The Brass Owl knocked you off the Clock Face. Stomp Tick Beetles to bounce higher, and watch the owl's slam before you dash in. |
| [023-state_boss-brass_owl.png](023-state_boss-brass_owl.png) | 319.8 | state_boss-brass_owl | clock_face | loaded "brass_owl appears" (play, tick 19169, clock_face) |
| [024-boss_phase.png](024-boss_phase.png) | 341 | boss_phase | clock_face | brass_owl phase 2: The floor will spike. Move when you see the warning lines. |
| [025-death.png](025-death.png) | 348.6 | death | clock_face | The Brass Owl knocked you off the Clock Face. Stomp Tick Beetles to bounce higher, and watch the owl's slam before you dash in. |
| [026-periodic.png](026-periodic.png) | 352.2 | periodic | clock_face | Defeat the Brass Owl in the Clock Face. |
| [027-periodic.png](027-periodic.png) | 382.4 | periodic | clock_face | Defeat the Brass Owl in the Clock Face. |
| [028-boss_phase.png](028-boss_phase.png) | 387.4 | boss_phase | clock_face | brass_owl phase 2: The floor will spike. Move when you see the warning lines. |
| [029-death.png](029-death.png) | 392.4 | death | clock_face | The Brass Owl knocked you off the Clock Face. Stomp Tick Beetles to bounce higher, and watch the owl's slam before you dash in. |
| [030-periodic.png](030-periodic.png) | 412.9 | periodic | clock_face | Defeat the Brass Owl in the Clock Face. |
| [031-boss_phase.png](031-boss_phase.png) | 424.2 | boss_phase | clock_face | brass_owl phase 2: The floor will spike. Move when you see the warning lines. |
| [032-periodic.png](032-periodic.png) | 443.4 | periodic | clock_face | Defeat the Brass Owl in the Clock Face. |
| [033-boss_phase.png](033-boss_phase.png) | 463.4 | boss_phase | clock_face | brass_owl phase 2: The floor will spike. Move when you see the warning lines. |
| [034-death.png](034-death.png) | 470.6 | death | clock_face | The Brass Owl knocked you off the Clock Face. Stomp Tick Beetles to bounce higher, and watch the owl's slam before you dash in. |
| [035-state_boss-brass_owl.png](035-state_boss-brass_owl.png) | 319.8 | state_boss-brass_owl | clock_face | loaded "brass_owl appears" (play, tick 19169, clock_face) |
| [036-boss_phase.png](036-boss_phase.png) | 336.5 | boss_phase | clock_face | brass_owl phase 2: The floor will spike. Move when you see the warning lines. |
| [037-death.png](037-death.png) | 345.4 | death | clock_face | The Brass Owl knocked you off the Clock Face. Stomp Tick Beetles to bounce higher, and watch the owl's slam before you dash in. |
| [038-periodic.png](038-periodic.png) | 352.1 | periodic | clock_face | Defeat the Brass Owl in the Clock Face. |
| [039-periodic.png](039-periodic.png) | 382.4 | periodic | clock_face | Defeat the Brass Owl in the Clock Face. |
| [040-boss_phase.png](040-boss_phase.png) | 392.1 | boss_phase | clock_face | brass_owl phase 2: The floor will spike. Move when you see the warning lines. |
| [041-periodic.png](041-periodic.png) | 412.4 | periodic | clock_face | Defeat the Brass Owl in the Clock Face. |
| [042-stuck_1.png](042-stuck_1.png) | 430.7 | stuck_1 | clock_face | Defeat the Brass Owl in the Clock Face. \| 39 tiles from the marker |
| [043-periodic.png](043-periodic.png) | 443.1 | periodic | clock_face | Defeat the Brass Owl in the Clock Face. |
| [044-boss_phase.png](044-boss_phase.png) | 456 | boss_phase | clock_face | brass_owl phase 2: The floor will spike. Move when you see the warning lines. |
| [045-death.png](045-death.png) | 459.7 | death | clock_face | The Brass Owl knocked you off the Clock Face. Stomp Tick Beetles to bounce higher, and watch the owl's slam before you dash in. |

## Travel

| From | To | Tiles by route | How | Sim s | Ridden s | On foot s | Tiles/s | Crashes | Skids | Condition | Reached |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 52.6,22 | the Brass Owl | 27 | on foot | 31.5 | 0 | 4.3 | 0.9 | 0 | 0 |  | no |
| 35,22 | the Brass Owl | 49 | on foot | 26.9 | 0 | 14.5 | 1.8 | 0 | 0 |  | no |
| 60,22 | the Brass Owl | 20 | on foot | 22.8 | 0 | 2.4 | 0.9 | 0 | 0 |  | no |
| 35,22 | the Brass Owl | 49 | on foot | 18.5 | 0 | 17.8 | 2.6 | 0 | 0 |  | no |
| 65.1,22 | the Brass Owl | 17 | on foot | 7.2 | 0 | 0.7 | 2.4 | 0 | 0 |  | yes |
| 81.3,22 | the Brass Owl | 9 | on foot | 22 | 0 | 0 | 0.4 | 0 | 0 |  | no |
| 35,22 | the Brass Owl | 49 | on foot | 12.2 | 0 | 11.6 | 4.0 | 0 | 0 |  | no |
| 58.8,22 | the Brass Owl | 24 | on foot | 1.8 | 0 | 1.1 | 13.3 | 0 | 0 |  | no |
| 52.6,22 | the Brass Owl | 30 | on foot | 2.1 | 0 | 1.4 | 14.3 | 0 | 0 |  | no |
| 58.7,22 | the Brass Owl | 22 | on foot | 14.6 | 0 | 1.9 | 1.5 | 0 | 0 |  | yes |
| 82.2,22 | the Brass Owl | 8 | on foot | 15.1 | 0 | 0 | 0.5 | 0 | 0 |  | no |
| 35,22 | the Brass Owl | 49 | on foot | 18.6 | 0 | 17.8 | 2.6 | 0 | 0 |  | no |
| 60.2,20 | the Brass Owl | 22 | on foot | 23.7 | 0 | 0.8 | 0.9 | 0 | 0 |  | no |
| 35,22 | the Brass Owl | 49 | on foot | 11.4 | 0 | 10.5 | 4.3 | 0 | 0 |  | no |
| 60.5,22 | the Brass Owl | 22 | on foot | 0.7 | 0 | 0 | 31.4 | 0 | 0 |  | no |
| 66.5,22 | the Brass Owl | 14 | on foot | 20 | 0 | 0 | 0.7 | 0 | 0 |  | no |
| 35,22 | the Brass Owl | 49 | on foot | 19.5 | 0 | 18.8 | 2.5 | 0 | 0 |  | no |
| 66,22 | the Brass Owl | 15 | on foot | 9.7 | 0 | 0.7 | 1.5 | 0 | 0 |  | no |
| 76.7,19.1 | the Brass Owl | 9 | on foot | 15.7 | 0 | 0 | 0.6 | 0 | 0 |  | no |
| 35,22 | the Brass Owl | 49 | on foot | 23.6 | 0 | 23 | 2.1 | 0 | 0 |  | no |
| 64.7,22 | the Brass Owl | 18 | on foot | 1.4 | 0 | 0.7 | 12.9 | 0 | 0 |  | no |
| 72.2,19 | the Brass Owl | 8 | on foot | 5.2 | 0 | 0 | 1.5 | 0 | 0 |  | no |
| 75.7,19 | the Brass Owl | 8 | on foot | 0.8 | 0 | 0 | 10.0 | 0 | 0 |  | yes |
| 81.6,18.8 | the Brass Owl | 9 | on foot | 16.5 | 0 | 0 | 0.5 | 0 | 0 |  | no |
| 35,22 | the Brass Owl | 49 | on foot | 39.4 | 0 | 38.8 | 1.2 | 0 | 0 |  | no |
| 54.4,22 | the Brass Owl | 28 | on foot | 1.4 | 0 | 0.7 | 20.0 | 0 | 0 |  | no |
| 65.4,22 | the Brass Owl | 15 | on foot | 26 | 0 | 1.3 | 0.6 | 0 | 0 |  | no |

## Findings

| Type | What | When | Detail | Shot |
|---|---|---|---|---|
| hud | truncated | first tick 122, seen 1x | p.gx-title-syn "You are Whit, a tiny clockwork mouse who wants to see the to" is cut short with an ellipsis (603x115 in 603x92) @338,519 603x92 | 002-title.png |
| stuck | episode 1 | sim 430.6s | clock_face at 47.2,5.4: "Defeat the Brass Owl in the Clock Face."; 39 tiles from the Brass Owl; tried follow the guide marker | 042-stuck_1.png |
| injected | jump | sim 12.4s | start from boss-brass_owl.json: loaded "brass_owl appears" (play, tick 19169, clock_face) |  |
| injected | jump | sim 471.8s | start from boss-brass_owl.json: loaded "brass_owl appears" (play, tick 19169, clock_face) |  |
| injected | jump | sim 472.1s | start from boss-brass_owl.json: loaded "brass_owl appears" (play, tick 19169, clock_face) |  |
| death | boss Brass Owl | sim 354.2s | clock_face at 81.7,22: The Brass Owl knocked you off the Clock Face. Stomp Tick Beetles to bounce higher, and watch the owl's slam before you dash in.; nearest foe brass_moth at 0.76 tiles |  |
| death | boss Brass Owl | sim 404.6s | clock_face at 88.6,22: (no death text); nearest foe brass_owl at 1.54 tiles |  |
| death | boss Brass Owl | sim 451.6s | clock_face at 81.1,22: The Brass Owl knocked you off the Clock Face. Stomp Tick Beetles to bounce higher, and watch the owl's slam before you dash in.; nearest foe brass_owl at 1.23 tiles |  |
| death | boss Brass Owl | sim 348.6s | clock_face at 81.4,22: The Brass Owl knocked you off the Clock Face. Stomp Tick Beetles to bounce higher, and watch the owl's slam before you dash in.; nearest foe brass_owl at 1.72 tiles |  |
| death | boss Brass Owl | sim 392.4s | clock_face at 85.6,22: The Brass Owl knocked you off the Clock Face. Stomp Tick Beetles to bounce higher, and watch the owl's slam before you dash in.; nearest foe brass_owl at 0.18 tiles |  |
| death | boss Brass Owl | sim 424.2s | clock_face at 78.7,22: (no death text); nearest foe brass_owl at 1.13 tiles |  |
| death | boss Brass Owl | sim 470.6s | clock_face at 85.1,22: The Brass Owl knocked you off the Clock Face. Stomp Tick Beetles to bounce higher, and watch the owl's slam before you dash in.; nearest foe brass_owl at 1.61 tiles |  |
| death | boss Brass Owl | sim 345.3s | clock_face at 81.1,22: The Brass Owl knocked you off the Clock Face. Stomp Tick Beetles to bounce higher, and watch the owl's slam before you dash in.; nearest foe brass_owl at 0.97 tiles |  |
| death | boss Brass Owl | sim 392s | clock_face at 89.6,22: (no death text); nearest foe brass_owl at 0.19 tiles |  |
| death | boss Brass Owl | sim 459.6s | clock_face at 78.3,22: The Brass Owl knocked you off the Clock Face. Stomp Tick Beetles to bounce higher, and watch the owl's slam before you dash in.; nearest foe brass_owl at 1.45 tiles |  |
| boss touch | brass_owl | sim 381.1s (8.62 s after the intro) | the boss was not in sight within 8 s of its intro: health 54 -> 54, 0 hit(s) for 0 while touching; boss phase 2 of 3, health 630/630, telegraphs 0 |  |

## Totals

- Sim time played: 457 s (7.6 min); wall time 8.2 min
- Got without injection: the whole run (1 quests done)
- Ending reached: no
- Events seen: shoot 466, shake 444, move_fx 379, hitstop 328, tell 224, attack 215, hit 185, flash 154, player_hurt 144, toast 29, ambience 27, object 20, boss 18, spawn 14, death 10, banner 9, respawn 9, quest 2, hint 2, dialogue 1
