# Live playthrough: Tick Tock Climb

- Page: https://gen-engine-ten.vercel.app/g/pkui4nxjqzkerj8t (game pkui4nxjqzkerj8t)
- View: side; renderer 2d; camera game default; size 1280x720 (played at 640x360)
- Key bindings (player): KeyW pressed as ArrowUp, KeyS pressed as ArrowDown, KeyA pressed as ArrowLeft, KeyD pressed as ArrowRight, Space pressed as KeyZ, KeyJ pressed as KeyA, KeyK pressed as KeyS, KeyL pressed as KeyD, KeyQ pressed as KeyD, ShiftLeft pressed as KeyX, ShiftRight pressed as KeyX, @exit pressed as KeyE, @handbrake pressed as KeyX, @horn pressed as KeyZ
- Mode: tour; started from docs/study/2026-12-14-b/data/clockwork-mouse/states-v3; started 2026-12-14T21:04:55.780Z
- Played 457 sim seconds in 8.2 wall minutes (0.93 sim s per wall s) over 3 saved state(s)
- Sizes: played at 640x360, resized to 1280x720 for each screenshot and its DOM pass (126 resizes, 32 did not settle in time)
  - Playing at 640x360: 6.52 wall min, 385.8 sim s, 35.34 frames/s, 59.16 sim s per wall min
  - Shooting at 1280x720: 1.67 wall min, 84.8 sim s, 11.76 frames/s, 50.84 sim s per wall min
  - Overall: 57.46 sim s per wall min
- Frame rate at the beats (the page's 2 s window, mixed sizes when playing smaller): median 33.7 fps (min 11.4, max 43); software WebGL, so judge durations by sim time
- Quests done: 1; first injected jump at sim 346.8s (Reach Clock Face. Take the exit at the right end of Escapement Hall.)
- Ending: not reached
- Deaths: 9 (by the sim's death event); hazard touches put back on safe ground: 0; stuck points: 2; injected jumps: 4; screenshots: 63
- Boss touch: brass_owl: could not reach its body within 6 s (stopped 12.15 tiles away) (54 -> 54)
- Errors: 0 console/page errors; 0 failed requests; 0 distinct HUD findings

## Saved states played

| State | Mission | Sim s played | Mission passed | Injected jumps | Result | Loaded |
|---|---|---|---|---|---|---|
| area-escapement_hall.json | - | 152 | no | 1 | time | loaded "entered escapement_hall" (play, tick 12482, escapement_hall) |
| area-mainspring_loft.json | - | 153.2 | no | 0 | time | loaded "entered mainspring_loft" (play, tick 15678, mainspring_loft) |
| boss-brass_owl.json | - | 152.2 | no | 0 | time | loaded "brass_owl appears" (play, tick 19169, clock_face) |

## Run

| Shot | Sim s | Beat | Area | Guide / note |
|---|---|---|---|---|
| [001-page.png](001-page.webp) | 0 | page | clock_base | Tick Tock Climb · gen_engine |
| [002-title.png](002-title.webp) | 2 | title | clock_base | Tick Tock Climb \| Wall jump and dash up a giant clock, then knock down the Brass Owl at the top. \| YOUR GOAL \| Defeat the Brass Owl in the Clock Face and stop it from freezing the clock. \| Press \| Enter \| to begin |
| [003-intro_1.png](003-intro_1.webp) | 3.9 | intro_1 | clock_base | Start in Clock Base. Talk to Old Tinker at Tinker's Nook. \| Press \| Enter \| to continue \| Skip \| Esc |
| [004-intro_2.png](004-intro_2.webp) | 5.9 | intro_2 | clock_base | Every pendulum and weight moves to the clock's tick, so watch the rhythm. \| Press \| Enter \| to start \| Skip \| Esc |
| [005-briefing.png](005-briefing.webp) | 7.6 | briefing | clock_base | Old Tinker \| 80 m \| 0/3 \| CLIMB TO THE CLOCK FACE \| Talk to Old Tinker in Clock Base. \| FIND 3 BRASS COGS \| Collect 3 Brass Cogs in Clock Base (0 of 3). \| 0/3 \| H \| Use \| Arrows \| to run and \| Z \| to jump. H |
| [006-first_play.png](006-first_play.webp) | 10.3 | first_play | clock_base | Talk to Old Tinker in Clock Base. |
| [007-state_area-escapement_hall.png](007-state_area-escapement_hall.webp) | 208.4 | state_area-escapement_hall | escapement_hall | loaded "entered escapement_hall" (play, tick 12482, escapement_hall) |
| [008-quest_started.png](008-quest_started.webp) | 209.9 | quest_started | escapement_hall | climb_the_clock: Talk to Old Tinker in Clock Base. |
| [009-quest_started.png](009-quest_started.webp) | 211.3 | quest_started | escapement_hall | find_cogs: Collect 3 Brass Cogs in Clock Base (0 of 3). |
| [010-what_now.png](010-what_now.webp) | 213.2 | what_now | escapement_hall | the way to the Clock Face \| 160 m \| 23/3 \| The clock chimes. \| CLIMB TO THE CLOCK FACE \| Reach Clock Face. Take the exit at the right end of Escapement Hall. \| H \| Jump into a wall to slide down it, then press \|  |
| [011-pause_menu.png](011-pause_menu.webp) | 213.9 | pause_menu | escapement_hall | the way to the Clock Face \| 160 m \| 23/3 \| The clock chimes. \| CLIMB TO THE CLOCK FACE \| Reach Clock Face. Take the exit at the right end of Escapement Hall. \| H \| Jump into a wall to slide down it, then press \|  |
| [012-death.png](012-death.webp) | 240.2 | death | escapement_hall | A Gear Mite knocked you down in Escapement Hall. Keep out of its reach and strike between its attacks. Fight one enemy at a time where you can. |
| [013-periodic.png](013-periodic.webp) | 243.8 | periodic | escapement_hall | Reach Clock Face. Take the exit at the right end of Escapement Hall. |
| [014-death.png](014-death.webp) | 254 | death | escapement_hall | A Bolt Turret knocked you down in Escapement Hall. Keep out of its reach and strike between its attacks. Fight one enemy at a time where you can. |
| [015-death.png](015-death.webp) | 271.2 | death | escapement_hall | A Gear Mite knocked you down in Escapement Hall. Keep out of its reach and strike between its attacks. Fight one enemy at a time where you can. |
| [016-periodic.png](016-periodic.webp) | 274.8 | periodic | escapement_hall | Reach Clock Face. Take the exit at the right end of Escapement Hall. |
| [017-death.png](017-death.webp) | 285.5 | death | escapement_hall | A Gear Mite knocked you down in Escapement Hall. Keep out of its reach and strike between its attacks. Fight one enemy at a time where you can. |
| [018-death.png](018-death.webp) | 296.6 | death | escapement_hall | A Gear Mite knocked you down in Escapement Hall. Keep out of its reach and strike between its attacks. Fight one enemy at a time where you can. |
| [019-periodic.png](019-periodic.webp) | 305.1 | periodic | escapement_hall | Reach Clock Face. Take the exit at the right end of Escapement Hall. |
| [020-stuck_1.png](020-stuck_1.webp) | 321.8 | stuck_1 | escapement_hall | Reach Clock Face. Take the exit at the right end of Escapement Hall. \| 86.2 tiles from the marker |
| [021-periodic.png](021-periodic.webp) | 335.2 | periodic | escapement_hall | Reach Clock Face. Take the exit at the right end of Escapement Hall. |
| [022-stuck_2.png](022-stuck_2.webp) | 346.8 | stuck_2 | escapement_hall | Reach Clock Face. Take the exit at the right end of Escapement Hall. \| 86.2 tiles from the marker |
| [023-injected_jump.png](023-injected_jump.webp) | 349.4 | injected_jump | escapement_hall | moved to the marker (the way to the Clock Face) at 160.5,15.0 |
| [024-state_area-mainspring_loft.png](024-state_area-mainspring_loft.webp) | 261.7 | state_area-mainspring_loft | mainspring_loft | loaded "entered mainspring_loft" (play, tick 15678, mainspring_loft) |
| [025-area_escapement_hall.png](025-area_escapement_hall.webp) | 271.9 | area_escapement_hall | escapement_hall | from mainspring_loft |
| [026-guide.png](026-guide.webp) | 273.5 | guide | mainspring_loft | Reach Clock Face. Take the exit at the right end of Escapement Hall. |
| [027-area_mainspring_loft.png](027-area_mainspring_loft.webp) | 276.5 | area_mainspring_loft | mainspring_loft | from escapement_hall |
| [028-guide.png](028-guide.webp) | 278.7 | guide | mainspring_loft | Reach Clock Face. Take the exit at the top left of the Mainspring Loft. |
| [029-guide.png](029-guide.webp) | 281 | guide | escapement_hall | Reach Clock Face. Take the exit at the right end of Escapement Hall. |
| [030-guide.png](030-guide.webp) | 291.6 | guide | escapement_hall | Reach Clock Face. Take the exit at the right end of Escapement Hall. |
| [031-periodic.png](031-periodic.webp) | 294.8 | periodic | mainspring_loft | Reach Clock Face. Take the exit at the top left of the Mainspring Loft. |
| [032-guide.png](032-guide.webp) | 296.9 | guide | mainspring_loft | Reach Clock Face. Take the exit at the top left of the Mainspring Loft. |
| [033-guide.png](033-guide.webp) | 306.8 | guide | mainspring_loft | Reach Clock Face. Take the exit at the top left of the Mainspring Loft. |
| [034-guide.png](034-guide.webp) | 315.1 | guide | escapement_hall | Reach Clock Face. Take the exit at the right end of Escapement Hall. |
| [035-periodic.png](035-periodic.webp) | 324.8 | periodic | mainspring_loft | Reach Clock Face. Take the exit at the top left of the Mainspring Loft. |
| [036-guide.png](036-guide.webp) | 326.2 | guide | escapement_hall | Reach Clock Face. Take the exit at the right end of Escapement Hall. |
| [037-guide.png](037-guide.webp) | 337.7 | guide | mainspring_loft | Reach Clock Face. Take the exit at the top left of the Mainspring Loft. |
| [038-guide.png](038-guide.webp) | 344.7 | guide | escapement_hall | Reach Clock Face. Take the exit at the right end of Escapement Hall. |
| [039-periodic.png](039-periodic.webp) | 355.3 | periodic | mainspring_loft | Reach Clock Face. Take the exit at the top left of the Mainspring Loft. |
| [040-guide.png](040-guide.webp) | 362.4 | guide | escapement_hall | Reach Clock Face. Take the exit at the right end of Escapement Hall. |
| [041-guide.png](041-guide.webp) | 375.2 | guide | escapement_hall | Reach Clock Face. Take the exit at the right end of Escapement Hall. |
| [042-guide.png](042-guide.webp) | 381 | guide | escapement_hall | Reach Clock Face. Take the exit at the right end of Escapement Hall. |
| [043-periodic.png](043-periodic.webp) | 385.9 | periodic | mainspring_loft | Reach Clock Face. Take the exit at the top left of the Mainspring Loft. |
| [044-guide.png](044-guide.webp) | 392.6 | guide | escapement_hall | Reach Clock Face. Take the exit at the right end of Escapement Hall. |
| [045-guide.png](045-guide.webp) | 401.2 | guide | escapement_hall | Reach Clock Face. Take the exit at the right end of Escapement Hall. |
| [046-guide.png](046-guide.webp) | 405.3 | guide | escapement_hall | Reach Clock Face. Take the exit at the right end of Escapement Hall. |
| [047-guide.png](047-guide.webp) | 409.6 | guide | escapement_hall | Reach Clock Face. Take the exit at the right end of Escapement Hall. |
| [048-state_boss-brass_owl.png](048-state_boss-brass_owl.webp) | 319.9 | state_boss-brass_owl | clock_face | loaded "brass_owl appears" (play, tick 19169, clock_face) |
| [049-boss_phase.png](049-boss_phase.webp) | 333.3 | boss_phase | clock_face | brass_owl phase 2: The floor will spike. Move when you see the warning lines. |
| [050-death.png](050-death.webp) | 340.2 | death | clock_face | The Brass Owl knocked you off the Clock Face. Stomp Tick Beetles to bounce higher, and watch the owl's slam before you dash in. |
| [051-periodic.png](051-periodic.webp) | 352.2 | periodic | clock_face | Defeat the Brass Owl in the Clock Face. |
| [052-boss_brass_owl.png](052-boss_brass_owl.webp) | 354.1 | boss_brass_owl | clock_face | I am the Brass Owl. Watch my wings. When I crouch, I charge in a line. Jump or dash past me! |
| [053-boss_touch_brass_owl.png](053-boss_touch_brass_owl.webp) | 358.2 | boss_touch_brass_owl | clock_face | could not reach its body within 6 s (stopped 12.15 tiles away): health 54 -> 54, 0 hit(s) for 0 while touching, 6.27 s after the intro |
| [054-boss_phase.png](054-boss_phase.webp) | 371.9 | boss_phase | clock_face | brass_owl phase 2: The floor will spike. Move when you see the warning lines. |
| [055-death.png](055-death.webp) | 381.5 | death | clock_face | The Brass Owl knocked you off the Clock Face. Stomp Tick Beetles to bounce higher, and watch the owl's slam before you dash in. |
| [056-periodic.png](056-periodic.webp) | 384.9 | periodic | clock_face | Defeat the Brass Owl in the Clock Face. |
| [057-boss_phase.png](057-boss_phase.webp) | 408 | boss_phase | clock_face | brass_owl phase 2: The floor will spike. Move when you see the warning lines. |
| [058-death.png](058-death.webp) | 413.2 | death | clock_face | The Brass Owl knocked you off the Clock Face. Stomp Tick Beetles to bounce higher, and watch the owl's slam before you dash in. |
| [059-periodic.png](059-periodic.webp) | 416.6 | periodic | clock_face | Defeat the Brass Owl in the Clock Face. |
| [060-boss_phase.png](060-boss_phase.webp) | 435.4 | boss_phase | clock_face | brass_owl phase 2: The floor will spike. Move when you see the warning lines. |
| [061-boss_phase.png](061-boss_phase.webp) | 445.3 | boss_phase | clock_face | brass_owl phase 3: Tick, tock! Slip through the gap in my wall of shots. |
| [062-periodic.png](062-periodic.webp) | 447.1 | periodic | clock_face | Defeat the Brass Owl in the Clock Face. |
| [063-boss_phase.png](063-boss_phase.webp) | 467.6 | boss_phase | clock_face | brass_owl phase 2: The floor will spike. Move when you see the warning lines. |

## Travel

| From | To | Tiles by route | How | Sim s | Ridden s | On foot s | Tiles/s | Crashes | Skids | Condition | Reached |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 3.5,28 | the way to the Clock Face | 158 | on foot | 54.3 | 0 | 143.1 | 2.9 | 0 | 0 |  | no |
| 4.5,114 | the way to the Clock Face | 102 | on foot | 7.7 | 0 | 7 | 13.2 | 0 | 0 |  | no |
| 157.9,17 | the way to the Clock Face | 3 | on foot | 4.7 | 0 | 0 | 0.6 | 0 | 0 |  | no |
| 27.3,114 | the way to the Clock Face | 105 | on foot | 4.5 | 0 | 0 | 23.3 | 0 | 0 |  | no |
| 157.4,17 | the way to the Clock Face | 4 | on foot | 2.4 | 0 | 0 | 1.7 | 0 | 0 |  | no |
| 8.2,112.6 | the way to the Clock Face | 101 | on foot | 8.2 | 0 | 7.5 | 12.3 | 0 | 0 |  | no |
| 146.2,17 | the way to the Clock Face | 14 | on foot | 7.1 | 0 | 6.5 | 2.0 | 0 | 0 |  | no |
| 31,114 | the way to the Clock Face | 106 | on foot | 5.3 | 0 | 4.7 | 20.0 | 0 | 0 |  | no |
| 19.7,114 | the way to the Clock Face | 104 | on foot | 7.7 | 0 | 5.5 | 13.5 | 0 | 0 |  | no |
| 151.3,17 | the way to the Clock Face | 9 | on foot | 11.5 | 0 | 10.7 | 0.8 | 0 | 0 |  | no |
| 5.2,114 | the way to the Clock Face | 102 | on foot | 7 | 0 | 6.3 | 14.6 | 0 | 0 |  | no |
| 157.5,17 | the way to the Clock Face | 4 | on foot | 3.4 | 0 | 0 | 1.2 | 0 | 0 |  | no |
| 19.4,114 | the way to the Clock Face | 104 | on foot | 14.3 | 0 | 13.7 | 7.3 | 0 | 0 |  | no |
| 158.2,17 | the way to the Clock Face | 3 | on foot | 3.6 | 0 | 0 | 0.8 | 0 | 0 |  | no |
| 21.5,114 | the way to the Clock Face | 104 | on foot | 9.1 | 0 | 8.5 | 11.4 | 0 | 0 |  | no |
| 18.1,114 | the way to the Clock Face | 104 | on foot | 2.4 | 0 | 1.9 | 43.3 | 0 | 0 |  | no |
| 157.6,17 | the way to the Clock Face | 4 | on foot | 3.7 | 0 | 0 | 1.1 | 0 | 0 |  | no |
| 20.3,114 | the way to the Clock Face | 104 | on foot | 7.9 | 0 | 7.3 | 13.2 | 0 | 0 |  | no |
| 158,17 | the way to the Clock Face | 3 | on foot | 3.4 | 0 | 0 | 0.9 | 0 | 0 |  | no |
| 19.1,114 | the way to the Clock Face | 104 | on foot | 5.1 | 0 | 4.4 | 20.4 | 0 | 0 |  | no |
| 158.6,17 | the way to the Clock Face | 3 | on foot | 2.5 | 0 | 0 | 1.2 | 0 | 0 |  | no |
| 9.6,112.6 | the way to the Clock Face | 101 | on foot | 1.7 | 0 | 0 | 59.4 | 0 | 0 |  | no |
| 158.9,17 | the way to the Clock Face | 3 | on foot | 2.6 | 0 | 0 | 1.2 | 0 | 0 |  | no |
| 8.5,114 | the way to the Clock Face | 102 | on foot | 1.8 | 0 | 1.1 | 56.7 | 0 | 0 |  | no |
| 158.3,17 | the way to the Clock Face | 3 | on foot | 2.2 | 0 | 0 | 1.4 | 0 | 0 |  | no |
| 67.7,22 | the Brass Owl | 15 | on foot | 21.6 | 0 | 0.8 | 0.7 | 0 | 0 |  | no |
| 35,22 | the Brass Owl | 49 | on foot | 16.4 | 0 | 8.1 | 3.0 | 0 | 0 |  | no |
| 67.7,22 | the Brass Owl | 12 | on foot | 18.2 | 0 | 0.7 | 0.7 | 0 | 0 |  | no |
| 89.1,22 | the Brass Owl | 4 | on foot | 8.8 | 0 | 0 | 0.5 | 0 | 0 |  | no |
| 35,22 | the Brass Owl | 49 | on foot | 5.5 | 0 | 5 | 8.9 | 0 | 0 |  | no |
| 54.4,22 | the Brass Owl | 28 | on foot | 1.9 | 0 | 1.3 | 14.7 | 0 | 0 |  | no |
| 67.7,22 | the Brass Owl | 13 | on foot | 24.6 | 0 | 0.8 | 0.5 | 0 | 0 |  | no |
| 35,22 | the Brass Owl | 49 | on foot | 7 | 0 | 6.4 | 7.0 | 0 | 0 |  | no |
| 71.8,19 | the Brass Owl | 10 | on foot | 23.1 | 0 | 0 | 0.4 | 0 | 0 |  | no |
| 37.6,22 | the Brass Owl | 46 | on foot | 5 | 0 | 4.4 | 9.2 | 0 | 0 |  | no |
| 54.4,22 | the Brass Owl | 28 | on foot | 2.5 | 0 | 1.7 | 11.2 | 0 | 0 |  | no |
| 72.1,19 | the Brass Owl | 8 | on foot | 9.8 | 0 | 0 | 0.8 | 0 | 0 |  | yes |

## Findings

| Type | What | When | Detail | Shot |
|---|---|---|---|---|
| stuck | episode 1 | sim 321.7s | escapement_hall at 74.7,23: "Reach Clock Face. Take the exit at the right end of Escapement Hall."; 86.2 tiles from the way to the Clock Face; tried follow the guide marker | 020-stuck_1.png |
| stuck | episode 2 | sim 346.8s | escapement_hall at 74.7,23: "Reach Clock Face. Take the exit at the right end of Escapement Hall."; 86.2 tiles from the way to the Clock Face; tried follow the guide marker, jump, back off, re-path | 022-stuck_2.png |
| injected | jump | sim 12.1s | start from area-escapement_hall.json: loaded "entered escapement_hall" (play, tick 12482, escapement_hall) |  |
| injected | jump | sim 346.8s | moved to the marker (the way to the Clock Face) at 160.5,15.0 |  |
| injected | jump | sim 360.4s | start from area-mainspring_loft.json: loaded "entered mainspring_loft" (play, tick 15678, mainspring_loft) |  |
| injected | jump | sim 414.9s | start from boss-brass_owl.json: loaded "brass_owl appears" (play, tick 19169, clock_face) |  |
| death | death | sim 240.2s | escapement_hall at 84.7,25: A Gear Mite knocked you down in Escapement Hall. Keep out of its reach and strike between its attacks. Fight one enemy at a time where you can.; nearest foe gear_mite at 1.35 tiles |  |
| death | death | sim 253.9s | escapement_hall at 76.2,19: A Bolt Turret knocked you down in Escapement Hall. Keep out of its reach and strike between its attacks. Fight one enemy at a time where you can.; nearest foe bolt_turret at 0.25 tiles |  |
| death | death | sim 271.1s | escapement_hall at 121.3,24: A Gear Mite knocked you down in Escapement Hall. Keep out of its reach and strike between its attacks. Fight one enemy at a time where you can.; nearest foe gear_mite at 0.5 tiles |  |
| death | death | sim 285.4s | escapement_hall at 119.3,24: A Gear Mite knocked you down in Escapement Hall. Keep out of its reach and strike between its attacks. Fight one enemy at a time where you can.; nearest foe gear_mite at 0.79 tiles |  |
| death | death | sim 296.6s | escapement_hall at 84.1,25: A Gear Mite knocked you down in Escapement Hall. Keep out of its reach and strike between its attacks. Fight one enemy at a time where you can.; nearest foe gear_mite at 0.11 tiles |  |
| death | boss Brass Owl | sim 340.1s | clock_face at 78.4,22: The Brass Owl knocked you off the Clock Face. Stomp Tick Beetles to bounce higher, and watch the owl's slam before you dash in.; nearest foe brass_owl at 1.42 tiles |  |
| death | boss Brass Owl | sim 381.4s | clock_face at 84.6,22: The Brass Owl knocked you off the Clock Face. Stomp Tick Beetles to bounce higher, and watch the owl's slam before you dash in.; nearest foe brass_owl at 1.61 tiles |  |
| death | boss Brass Owl | sim 413.1s | clock_face at 80.3,22: The Brass Owl knocked you off the Clock Face. Stomp Tick Beetles to bounce higher, and watch the owl's slam before you dash in.; nearest foe brass_owl at 0.49 tiles |  |
| death | boss Brass Owl | sim 445.2s | clock_face at 82.8,22: (no death text); nearest foe brass_owl at 0.12 tiles |  |
| boss touch | brass_owl | sim 358.2s (6.27 s after the intro) | could not reach its body within 6 s (stopped 12.15 tiles away): health 54 -> 54, 0 hit(s) for 0 while touching; boss phase 2 of 3, health 630/630, telegraphs 0 |  |

## Totals

- Sim time played: 457 s (7.6 min); wall time 8.2 min
- Got without injection: until sim 346.8s, "Reach Clock Face. Take the exit at the right end of Escapement Hall."
- Ending reached: no
- Events seen: move_fx 522, shoot 277, shake 276, hitstop 200, attack 196, tell 132, hit 117, flash 90, player_hurt 83, ambience 74, spawn 42, area 28, toast 27, object 19, death 10, boss 10, respawn 9, banner 6, pickup 4, hint 3, quest 2, dialogue 1, checkpoint 1
