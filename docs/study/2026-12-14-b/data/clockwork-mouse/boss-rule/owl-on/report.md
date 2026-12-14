# Live playthrough: Tick Tock Climb

- Page: http://localhost:5193/player.html (game )
- View: side; renderer 2d; camera game default; size 1280x720 (played at 640x360)
- Key bindings (player): KeyW pressed as ArrowUp, KeyS pressed as ArrowDown, KeyA pressed as ArrowLeft, KeyD pressed as ArrowRight, Space pressed as KeyZ, KeyJ pressed as KeyA, KeyK pressed as KeyS, KeyL pressed as KeyD, KeyQ pressed as KeyD, ShiftLeft pressed as KeyX, ShiftRight pressed as KeyX, @exit pressed as KeyE, @handbrake pressed as KeyX, @horn pressed as KeyZ
- Mode: tour; started from docs/study/2026-12-14-b/data/clockwork-mouse/states-v3/boss-brass_owl.json,docs/study/2026-12-14-b/data/clockwork-mouse/states-v3/boss-brass_owl.json,docs/study/2026-12-14-b/data/clockwork-mouse/states-v3/boss-brass_owl.json; started 2026-12-14T21:52:30.657Z
- Played 457 sim seconds in 8.3 wall minutes (0.92 sim s per wall s) over 3 saved state(s)
- Sizes: played at 640x360, resized to 1280x720 for each screenshot and its DOM pass (96 resizes, 16 did not settle in time)
  - Playing at 640x360: 6.92 wall min, 406.8 sim s, 30.67 frames/s, 58.81 sim s per wall min
  - Shooting at 1280x720: 1.39 wall min, 64.6 sim s, 10.54 frames/s, 46.53 sim s per wall min
  - Overall: 56.73 sim s per wall min
- Frame rate at the beats (the page's 2 s window, mixed sizes when playing smaller): median 28.8 fps (min 6.1, max 39.5); software WebGL, so judge durations by sim time
- Quest stages passed: 0; open: climb_the_clock at step 6 of 6 (0/1: Defeat the Brass Owl in the Clock Face.)
- Quests done: 1; no injected jump
- Ending: not reached
- Deaths: 8 (by the sim's death event); hazard touches put back on safe ground: 0; stuck points: 0; injected jumps: 3; screenshots: 48
- Boss touch: brass_owl: the boss was not in sight within 8 s of its intro (54 -> 54)
- Errors: 0 console/page errors; 0 failed requests; 1 distinct HUD findings

## Saved states played

| State | Mission | Sim s played | Mission passed | Injected jumps | Result | Loaded |
|---|---|---|---|---|---|---|
| boss-brass_owl.json | - | 152.3 | no | 0 | time | loaded "brass_owl appears" (play, tick 19169, clock_face) |
| boss-brass_owl.json | - | 152.3 | no | 0 | time | loaded "brass_owl appears" (play, tick 19169, clock_face) |
| boss-brass_owl.json | - | 152.4 | no | 0 | time | loaded "brass_owl appears" (play, tick 19169, clock_face) |

## Run

| Shot | Sim s | Beat | Area | Guide / note |
|---|---|---|---|---|
| [001-page.png](001-page.png) | 0 | page | clock_base | gen_engine player |
| [002-title.png](002-title.png) | 2.1 | title | clock_base | Tick Tock Climb \| Wall jump and dash up a giant clock, then knock down the Brass Owl at the top. \| YOUR GOAL \| Defeat the Brass Owl in the Clock Face and stop it from freezing the clock. \| Press \| Enter \| to begin |
| [003-intro_1.png](003-intro_1.png) | 4.3 | intro_1 | clock_base | Start in Clock Base. Talk to Old Tinker at Tinker's Nook. \| Press \| Enter \| to continue \| Skip \| Esc |
| [004-intro_2.png](004-intro_2.png) | 6.2 | intro_2 | clock_base | Every pendulum and weight moves to the clock's tick, so watch the rhythm. \| Press \| Enter \| to start \| Skip \| Esc |
| [005-briefing.png](005-briefing.png) | 8.5 | briefing | clock_base | Old Tinker \| 80 m \| 0/3 \| CLIMB TO THE CLOCK FACE \| Talk to Old Tinker in Clock Base. \| FIND 3 BRASS COGS \| Collect 3 Brass Cogs in Clock Base (0 of 3). \| 0/3 \| H \| Use \| Arrows \| to run and \| Z \| to jump. H |
| [006-first_play.png](006-first_play.png) | 11.6 | first_play | clock_base | Talk to Old Tinker in Clock Base. |
| [007-state_boss-brass_owl.png](007-state_boss-brass_owl.png) | 319.9 | state_boss-brass_owl | clock_face | loaded "brass_owl appears" (play, tick 19169, clock_face) |
| [008-quest_started.png](008-quest_started.png) | 322.1 | quest_started | clock_face | climb_the_clock: Talk to Old Tinker in Clock Base. |
| [009-quest_started.png](009-quest_started.png) | 323.5 | quest_started | clock_face | find_cogs: Collect 3 Brass Cogs in Clock Base (0 of 3). |
| [010-what_now.png](010-what_now.png) | 325.6 | what_now | clock_face | the Brass Owl \| 25 m \| 35/3 \| CLIMB TO THE CLOCK FACE \| Defeat the Brass Owl in the Clock Face. \| H \| Jump into a wall to slide down it, then press \| Z \| to kick off it. \| Brass Owl \| Keeper of the Clock Face \ |
| [011-pause_menu.png](011-pause_menu.png) | 326.3 | pause_menu | clock_face | the Brass Owl \| 25 m \| 35/3 \| CLIMB TO THE CLOCK FACE \| Defeat the Brass Owl in the Clock Face. \| H \| Brass Owl \| Keeper of the Clock Face \| X \| Paused \| Esc \| resume \| YOUR GOAL \| Defeat the Brass Owl in th |
| [012-boss_phase.png](012-boss_phase.png) | 342 | boss_phase | clock_face | brass_owl phase 2: The floor will spike. Move when you see the warning lines. |
| [013-periodic.png](013-periodic.png) | 352.5 | periodic | clock_face | Defeat the Brass Owl in the Clock Face. |
| [014-boss_phase.png](014-boss_phase.png) | 359.4 | boss_phase | clock_face | brass_owl phase 3: Tick, tock! Slip through the gap in my wall of shots. |
| [015-periodic.png](015-periodic.png) | 383.2 | periodic | clock_face | Defeat the Brass Owl in the Clock Face. |
| [016-boss_brass_owl.png](016-boss_brass_owl.png) | 386.7 | boss_brass_owl | clock_face | I am the Brass Owl. Watch my wings. When I crouch, I charge in a line. Jump or dash past me! |
| [017-boss_touch_brass_owl.png](017-boss_touch_brass_owl.png) | 394.4 | boss_touch_brass_owl | clock_face | the boss was not in sight within 8 s of its intro: health 54 -> 54, 0 hit(s) for 0 while touching, 8.27 s after the intro |
| [018-boss_phase.png](018-boss_phase.png) | 412.6 | boss_phase | clock_face | brass_owl phase 2: The floor will spike. Move when you see the warning lines. |
| [019-periodic.png](019-periodic.png) | 414.4 | periodic | clock_face | Defeat the Brass Owl in the Clock Face. |
| [020-boss_phase.png](020-boss_phase.png) | 426.9 | boss_phase | clock_face | brass_owl phase 3: Tick, tock! Slip through the gap in my wall of shots. |
| [021-death.png](021-death.png) | 431.8 | death | clock_face | The Brass Owl knocked you off the Clock Face. Stomp Tick Beetles to bounce higher, and watch the owl's slam before you dash in. |
| [022-periodic.png](022-periodic.png) | 444.7 | periodic | clock_face | Defeat the Brass Owl in the Clock Face. |
| [023-boss_phase.png](023-boss_phase.png) | 466.4 | boss_phase | clock_face | brass_owl phase 2: The floor will spike. Move when you see the warning lines. |
| [024-state_boss-brass_owl.png](024-state_boss-brass_owl.png) | 319.9 | state_boss-brass_owl | clock_face | loaded "brass_owl appears" (play, tick 19169, clock_face) |
| [025-boss_phase.png](025-boss_phase.png) | 334.9 | boss_phase | clock_face | brass_owl phase 2: The floor will spike. Move when you see the warning lines. |
| [026-boss_phase.png](026-boss_phase.png) | 346.3 | boss_phase | clock_face | brass_owl phase 3: Tick, tock! Slip through the gap in my wall of shots. |
| [027-periodic.png](027-periodic.png) | 352 | periodic | clock_face | Defeat the Brass Owl in the Clock Face. |
| [028-death.png](028-death.png) | 358.3 | death | clock_face | The Brass Owl knocked you off the Clock Face. Stomp Tick Beetles to bounce higher, and watch the owl's slam before you dash in. |
| [029-periodic.png](029-periodic.png) | 382.3 | periodic | clock_face | Defeat the Brass Owl in the Clock Face. |
| [030-boss_phase.png](030-boss_phase.png) | 392.8 | boss_phase | clock_face | brass_owl phase 2: The floor will spike. Move when you see the warning lines. |
| [031-death.png](031-death.png) | 403.6 | death | clock_face | The Brass Owl knocked you off the Clock Face. Stomp Tick Beetles to bounce higher, and watch the owl's slam before you dash in. |
| [032-periodic.png](032-periodic.png) | 412.8 | periodic | clock_face | Defeat the Brass Owl in the Clock Face. |
| [033-boss_phase.png](033-boss_phase.png) | 429.4 | boss_phase | clock_face | brass_owl phase 2: The floor will spike. Move when you see the warning lines. |
| [034-death.png](034-death.png) | 440.9 | death | clock_face | The Brass Owl knocked you off the Clock Face. Stomp Tick Beetles to bounce higher, and watch the owl's slam before you dash in. |
| [035-periodic.png](035-periodic.png) | 444.3 | periodic | clock_face | Defeat the Brass Owl in the Clock Face. |
| [036-boss_phase.png](036-boss_phase.png) | 469.6 | boss_phase | clock_face | brass_owl phase 2: The floor will spike. Move when you see the warning lines. |
| [037-state_boss-brass_owl.png](037-state_boss-brass_owl.png) | 319.9 | state_boss-brass_owl | clock_face | loaded "brass_owl appears" (play, tick 19169, clock_face) |
| [038-boss_phase.png](038-boss_phase.png) | 336.1 | boss_phase | clock_face | brass_owl phase 2: The floor will spike. Move when you see the warning lines. |
| [039-boss_phase.png](039-boss_phase.png) | 350.9 | boss_phase | clock_face | brass_owl phase 3: Tick, tock! Slip through the gap in my wall of shots. |
| [040-periodic.png](040-periodic.png) | 355.2 | periodic | clock_face | Defeat the Brass Owl in the Clock Face. |
| [041-periodic.png](041-periodic.png) | 385.8 | periodic | clock_face | Defeat the Brass Owl in the Clock Face. |
| [042-boss_phase.png](042-boss_phase.png) | 388.9 | boss_phase | clock_face | brass_owl phase 2: The floor will spike. Move when you see the warning lines. |
| [043-boss_phase.png](043-boss_phase.png) | 401.8 | boss_phase | clock_face | brass_owl phase 3: Tick, tock! Slip through the gap in my wall of shots. |
| [044-death.png](044-death.png) | 404.6 | death | clock_face | The Brass Owl knocked you off the Clock Face. Stomp Tick Beetles to bounce higher, and watch the owl's slam before you dash in. |
| [045-periodic.png](045-periodic.png) | 416.3 | periodic | clock_face | Defeat the Brass Owl in the Clock Face. |
| [046-boss_phase.png](046-boss_phase.png) | 434 | boss_phase | clock_face | brass_owl phase 2: The floor will spike. Move when you see the warning lines. |
| [047-periodic.png](047-periodic.png) | 446.8 | periodic | clock_face | Defeat the Brass Owl in the Clock Face. |
| [048-death.png](048-death.png) | 448.5 | death | clock_face | The Brass Owl knocked you off the Clock Face. Stomp Tick Beetles to bounce higher, and watch the owl's slam before you dash in. |

## Travel

| From | To | Tiles by route | How | Sim s | Ridden s | On foot s | Tiles/s | Crashes | Skids | Condition | Reached |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 52.6,22 | the Brass Owl | 27 | on foot | 36.1 | 0 | 35.3 | 0.7 | 0 | 0 |  | yes |
| 80.3,22 | the Brass Owl | 4 | on foot | 33.5 | 0 | 22.8 | 0.1 | 0 | 0 |  | no |
| 54.4,22 | the Brass Owl | 26 | on foot | 38.8 | 0 | 33.8 | 0.7 | 0 | 0 |  | no |
| 35,22 | the Brass Owl | 49 | on foot | 19.3 | 0 | 18.5 | 2.5 | 0 | 0 |  | no |
| 64.2,21.5 | the Brass Owl | 17 | on foot | 33 | 0 | 0.8 | 0.5 | 0 | 0 |  | yes |
| 81.3,22 | the Brass Owl | 4 | on foot | 0.9 | 0 | 0 | 4.4 | 0 | 0 |  | yes |
| 88.4,20 | the Brass Owl | 9 | on foot | 4.6 | 0 | 0 | 2.0 | 0 | 0 |  | no |
| 35,22 | the Brass Owl | 49 | on foot | 17.5 | 0 | 16.9 | 2.8 | 0 | 0 |  | no |
| 58.6,22 | the Brass Owl | 24 | on foot | 2 | 0 | 1.3 | 12.0 | 0 | 0 |  | no |
| 72.4,19 | the Brass Owl | 8 | on foot | 25.6 | 0 | 0 | 0.3 | 0 | 0 |  | no |
| 35,22 | the Brass Owl | 49 | on foot | 9.6 | 0 | 8.9 | 5.1 | 0 | 0 |  | no |
| 59.4,22 | the Brass Owl | 23 | on foot | 1.3 | 0 | 0.6 | 17.7 | 0 | 0 |  | no |
| 67.7,22 | the Brass Owl | 12 | on foot | 28.4 | 0 | 0 | 0.4 | 0 | 0 |  | no |
| 35,22 | the Brass Owl | 49 | on foot | 11.1 | 0 | 10.4 | 4.4 | 0 | 0 |  | no |
| 65.5,22 | the Brass Owl | 15 | on foot | 33.4 | 0 | 25.5 | 0.4 | 0 | 0 |  | no |
| 35,22 | the Brass Owl | 49 | on foot | 17.7 | 0 | 17 | 2.8 | 0 | 0 |  | no |
| 64.7,22 | the Brass Owl | 18 | on foot | 0.7 | 0 | 0 | 25.7 | 0 | 0 |  | no |
| 67.7,22 | the Brass Owl | 13 | on foot | 32.9 | 0 | 23.6 | 0.4 | 0 | 0 |  | no |
| 35,22 | the Brass Owl | 49 | on foot | 32.5 | 0 | 14.4 | 1.5 | 0 | 0 |  | yes |
| 83.7,22 | the Brass Owl | 5 | on foot | 11.4 | 0 | 0 | 0.4 | 0 | 0 |  | no |
| 35,22 | the Brass Owl | 49 | on foot | 17.5 | 0 | 16.9 | 2.8 | 0 | 0 |  | no |
| 64.7,22 | the Brass Owl | 18 | on foot | 1.4 | 0 | 0.7 | 12.9 | 0 | 0 |  | no |

## Findings

| Type | What | When | Detail | Shot |
|---|---|---|---|---|
| hud | truncated | first tick 125, seen 1x | p.gx-title-syn "You are Whit, a tiny clockwork mouse who wants to see the to" is cut short with an ellipsis (603x115 in 603x92) @338,518 603x92 | 002-title.png |
| injected | jump | sim 13.1s | start from boss-brass_owl.json: loaded "brass_owl appears" (play, tick 19169, clock_face) |  |
| injected | jump | sim 472.2s | start from boss-brass_owl.json: loaded "brass_owl appears" (play, tick 19169, clock_face) |  |
| injected | jump | sim 472.2s | start from boss-brass_owl.json: loaded "brass_owl appears" (play, tick 19169, clock_face) |  |
| death | boss Brass Owl | sim 363.8s | clock_face at 82.6,22: (no death text); nearest foe brass_owl at 0.13 tiles |  |
| death | boss Brass Owl | sim 431.7s | clock_face at 80.9,22: The Brass Owl knocked you off the Clock Face. Stomp Tick Beetles to bounce higher, and watch the owl's slam before you dash in.; nearest foe brass_moth at 1.01 tiles |  |
| death | boss Brass Owl | sim 358.3s | clock_face at 86.8,17.1: The Brass Owl knocked you off the Clock Face. Stomp Tick Beetles to bounce higher, and watch the owl's slam before you dash in.; nearest foe brass_moth at 0.6 tiles |  |
| death | boss Brass Owl | sim 403.5s | clock_face at 81.6,22: The Brass Owl knocked you off the Clock Face. Stomp Tick Beetles to bounce higher, and watch the owl's slam before you dash in.; nearest foe brass_moth at 1.11 tiles |  |
| death | boss Brass Owl | sim 440.8s | clock_face at 79.1,22: The Brass Owl knocked you off the Clock Face. Stomp Tick Beetles to bounce higher, and watch the owl's slam before you dash in.; nearest foe brass_moth at 0.72 tiles |  |
| death | boss Brass Owl | sim 350.9s | clock_face at 81,22: (no death text); nearest foe brass_owl at 1.08 tiles |  |
| death | boss Brass Owl | sim 404.5s | clock_face at 78.3,22: The Brass Owl knocked you off the Clock Face. Stomp Tick Beetles to bounce higher, and watch the owl's slam before you dash in.; nearest foe brass_moth at 0.64 tiles |  |
| death | boss Brass Owl | sim 448.5s | clock_face at 87.8,17.4: The Brass Owl knocked you off the Clock Face. Stomp Tick Beetles to bounce higher, and watch the owl's slam before you dash in.; nearest foe brass_moth at 0.63 tiles |  |
| boss touch | brass_owl | sim 394.3s (8.27 s after the intro) | the boss was not in sight within 8 s of its intro: health 54 -> 54, 0 hit(s) for 0 while touching; boss phase 2 of 3, health 630/630, telegraphs 0 |  |

## Totals

- Sim time played: 457 s (7.6 min); wall time 8.3 min
- Got without injection: the whole run (1 quests done)
- Ending reached: no
- Events seen: shoot 615, shake 470, tell 423, attack 363, hitstop 343, move_fx 264, hit 259, flash 104, player_hurt 84, spawn 32, toast 30, ambience 25, boss 23, object 19, banner 12, death 8, respawn 8, quest 2, hint 2, dialogue 1
