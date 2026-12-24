# Live playthrough: Heart Guard

- Page: http://127.0.0.1:5402/player.html (game )
- View: top; renderer 2d; camera game default; size 1280x720 (played at 640x360)
- Key bindings (player): ArrowUp pressed as KeyW, ArrowDown pressed as KeyS, ArrowLeft pressed as KeyA, ArrowRight pressed as KeyD, KeyQ pressed as KeyL, ShiftRight pressed as ShiftLeft, @exit pressed as KeyE, @handbrake pressed as ShiftLeft, @horn pressed as Space
- Mode: guide; started 2026-12-24T01:07:06.183Z
- Played 497 sim seconds in 12.0 wall minutes (0.69 sim s per wall s)
- Sizes: played at 640x360, resized to 1280x720 for each screenshot and its DOM pass (100 resizes, 47 did not settle in time)
  - Playing at 640x360: 8.26 wall min, 416.4 sim s, 12.55 frames/s, 50.38 sim s per wall min
  - Shooting at 1280x720: 3.7 wall min, 80.2 sim s, 4.56 frames/s, 21.65 sim s per wall min
  - Overall: 41.52 sim s per wall min
- Frame rate at the beats (the page's 2 s window, mixed sizes when playing smaller): median 10.7 fps (min 3.3, max 22); software WebGL, so judge durations by sim time
- Quest stages passed: 2
- Quests done: 1; no injected jump
- Ending: not reached
- Deaths: 0 (by the sim's death event); hazard touches put back on safe ground: 2; stuck points: 0; injected jumps: 0; screenshots: 50
- Boss touch: fever_virus: touching it hurt (160 -> 116)
- Errors: 0 console/page errors; 0 failed requests; 0 distinct HUD findings

## Run

| Shot | Sim s | Beat | Area | Guide / note |
|---|---|---|---|---|
| [001-page.png](001-page.png) | 0.2 | page | heart_chamber | gen_engine player |
| [002-title.png](002-title.png) | 4 | title | heart_chamber | HEART GUARD \| Dodge germ hordes in a beating heart while your antibodies fire on their own. \| YOUR GOAL \| Defeat the Fever Virus in Fever Core. \| Press \| Enter \| to begin |
| [003-intro_1.png](003-intro_1.png) | 6.3 | intro_1 | heart_chamber | First step: survive until the end. You start in Heart Chamber, where the germs pour in. \| Press \| Enter \| to continue \| SKIP \| Esc |
| [004-intro_2.png](004-intro_2.png) | 8.4 | intro_2 | heart_chamber | Each heartbeat heals you a little and sends in more Flu Swarms. \| Press \| Enter \| to start \| SKIP \| Esc |
| [005-briefing.png](005-briefing.png) | 10.9 | briefing | heart_chamber | the arena \| 35 m \| 100/100 \| LV 1 \| PROTECT THE HEART \| Survive 10 waves in the Heart Chamber (0 of 10). \| 0/10 \| H \| Use \| WASD \| to walk. \| YOUR GOAL \| Defeat the Fever Virus in Fever Core. \| FIRST \| Surv |
| [006-first_play.png](006-first_play.png) | 14.1 | first_play | heart_chamber | Survive 10 waves in the Heart Chamber (0 of 10). |
| [007-quest_started.png](007-quest_started.png) | 17.6 | quest_started | heart_chamber | guard_the_heart: Survive 10 waves in the Heart Chamber (0 of 10). |
| [008-levelup.png](008-levelup.png) | 21.4 | levelup | heart_chamber | level 2: plasma_vigor, quick_learner, fast_fire |
| [009-what_now.png](009-what_now.png) | 24.3 | what_now | heart_chamber | the arena \| 35 m \| 116/120 \| LV 2 \| Upgrade: Plasma Vigor \| PROTECT THE HEART \| Survive 10 waves in the Heart Chamber (0 of 10). \| 0/10 \| H \| WHAT NOW? \| H \| or \| Esc \| back to the game \| YOUR GOAL \| Defea |
| [010-guide.png](010-guide.png) | 29.9 | guide | heart_chamber | Clear the room: the doors open when every enemy is down. |
| [011-wave_1_of_10.png](011-wave_1_of_10.png) | 32.9 | wave_1_of_10 | heart_chamber | Clear the room: the doors open when every enemy is down. |
| [012-periodic.png](012-periodic.png) | 47.9 | periodic | heart_chamber | Clear the room: the doors open when every enemy is down. |
| [013-wave_2_of_10.png](013-wave_2_of_10.png) | 50.3 | wave_2_of_10 | heart_chamber | Clear the room: the doors open when every enemy is down. |
| [014-pause_menu.png](014-pause_menu.png) | 60.7 | pause_menu | heart_chamber | Flu Swarm \| 15 m \| 140/140 \| LV 3 \| PROTECT THE HEART \| Survive 10 waves in the Heart Chamber (1 of 10). \| 1/10 \| NEXT \| Clear the room: the doors open when every enemy is down. \| H \| WAVE 2 / 10 \| 8 left \| P |
| [015-periodic.png](015-periodic.png) | 78.4 | periodic | heart_chamber | Clear the room: the doors open when every enemy is down. |
| [016-wave_3_of_10.png](016-wave_3_of_10.png) | 83.5 | wave_3_of_10 | heart_chamber | Clear the room: the doors open when every enemy is down. |
| [017-levelup.png](017-levelup.png) | 87.7 | levelup | heart_chamber | level 4: lucky_strike, wide_pulse, thick_wall |
| [018-periodic.png](018-periodic.png) | 109.1 | periodic | heart_chamber | Clear the room: the doors open when every enemy is down. |
| [019-wave_4_of_10.png](019-wave_4_of_10.png) | 118.6 | wave_4_of_10 | heart_chamber | Clear the room: the doors open when every enemy is down. |
| [020-periodic.png](020-periodic.png) | 139.8 | periodic | heart_chamber | Clear the room: the doors open when every enemy is down. |
| [021-wave_5_of_10.png](021-wave_5_of_10.png) | 150.5 | wave_5_of_10 | heart_chamber | Clear the room: the doors open when every enemy is down. |
| [022-periodic.png](022-periodic.png) | 170.4 | periodic | heart_chamber | Clear the room: the doors open when every enemy is down. |
| [023-wave_6_of_10.png](023-wave_6_of_10.png) | 184.6 | wave_6_of_10 | heart_chamber | Clear the room: the doors open when every enemy is down. |
| [024-hazard.png](024-hazard.png) | 200.3 | hazard | heart_chamber | put back on safe ground at 22,49.3 (was at 24.5,48.9), health 123/140 |
| [025-periodic.png](025-periodic.png) | 204.1 | periodic | heart_chamber | Clear the room: the doors open when every enemy is down. |
| [026-wave_7_of_10.png](026-wave_7_of_10.png) | 219.3 | wave_7_of_10 | heart_chamber | Clear the room: the doors open when every enemy is down. |
| [027-periodic.png](027-periodic.png) | 234.6 | periodic | heart_chamber | Clear the room: the doors open when every enemy is down. |
| [028-guide.png](028-guide.png) | 250.6 | guide | heart_chamber | Survive 10 waves in the Heart Chamber (7 of 10). |
| [029-wave_8_of_10.png](029-wave_8_of_10.png) | 253.8 | wave_8_of_10 | heart_chamber | Clear the room: the doors open when every enemy is down. |
| [030-periodic.png](030-periodic.png) | 264.9 | periodic | heart_chamber | Clear the room: the doors open when every enemy is down. |
| [031-levelup.png](031-levelup.png) | 267.4 | levelup | heart_chamber | level 7: lucky_strike, sharp_tips, plasma_vigor |
| [032-wave_9_of_10.png](032-wave_9_of_10.png) | 289.4 | wave_9_of_10 | heart_chamber | Clear the room: the doors open when every enemy is down. |
| [033-periodic.png](033-periodic.png) | 295.6 | periodic | heart_chamber | Clear the room: the doors open when every enemy is down. |
| [034-wave_10_of_10.png](034-wave_10_of_10.png) | 322.7 | wave_10_of_10 | heart_chamber | Clear the room: the doors open when every enemy is down. |
| [035-periodic.png](035-periodic.png) | 326.3 | periodic | heart_chamber | Clear the room: the doors open when every enemy is down. |
| [036-levelup.png](036-levelup.png) | 343.2 | levelup | heart_chamber | level 8: wide_pulse, sharp_tips, twin_antibody |
| [037-periodic.png](037-periodic.png) | 356.4 | periodic | heart_chamber | Clear the room: the doors open when every enemy is down. |
| [038-periodic.png](038-periodic.png) | 386.6 | periodic | heart_chamber | Clear the room: the doors open when every enemy is down. |
| [039-periodic.png](039-periodic.png) | 417.3 | periodic | heart_chamber | Clear the room: the doors open when every enemy is down. |
| [040-periodic.png](040-periodic.png) | 447.7 | periodic | heart_chamber | Clear the room: the doors open when every enemy is down. |
| [041-quest_advanced.png](041-quest_advanced.png) | 450.9 | quest_advanced | heart_chamber | guard_the_heart: Reach Fever Core. Take the north exit from the Heart Chamber. |
| [042-guide.png](042-guide.png) | 457.7 | guide | heart_chamber | Reach Fever Core. Take the north exit from the Heart Chamber. |
| [043-area_fever_core.png](043-area_fever_core.png) | 462.5 | area_fever_core | fever_core | from heart_chamber |
| [044-quest_advanced.png](044-quest_advanced.png) | 465.2 | quest_advanced | fever_core | guard_the_heart: Defeat the Fever Virus in Fever Core. |
| [045-boss_fever_virus.png](045-boss_fever_virus.png) | 470.8 | boss_fever_virus | fever_core | I am the Fever Virus! Your heart burns for me. Dodge my crown shots, little cell! |
| [046-periodic.png](046-periodic.png) | 478.7 | periodic | fever_core | Defeat the Fever Virus in Fever Core. |
| [047-boss_touch_fever_virus.png](047-boss_touch_fever_virus.png) | 482.9 | boss_touch_fever_virus | fever_core | touching it hurt: health 160 -> 116, 9 hit(s) for 44 while touching, 11.63 s after the intro |
| [048-boss_phase.png](048-boss_phase.png) | 485.5 | boss_phase | fever_core | fever_virus phase 2: Fire rains down! Leave the red circles before they land. |
| [049-boss_phase.png](049-boss_phase.png) | 488.6 | boss_phase | fever_core | fever_virus phase 3: Burn, burn! My rings have gaps. Slip through the gaps! |
| [050-hazard.png](050-hazard.png) | 493.7 | hazard | fever_core | put back on safe ground at 34,35.8 (was at 34.7,35), health 34/160 |

## Travel

| From | To | Tiles by route | How | Sim s | Ridden s | On foot s | Tiles/s | Crashes | Skids | Condition | Reached |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 38,67.9 | the arena | 38 | on foot | 227.3 | 0 | 4 | 0.2 | 0 | 0 |  | no |
| 36.5,9.7 | the way to Fever Core | 10 | on foot | 8.2 | 0 | 2 | 1.2 | 0 | 0 |  | no |

## Findings

| Type | What | When | Detail | Shot |
|---|---|---|---|---|
| boss touch | fever_virus | sim 482.1s (11.63 s after the intro) | touching it hurt: health 160 -> 116, 9 hit(s) for 44 while touching; boss phase 3 of 3, health 404/608, telegraphs 0 |  |
| hazard | touch | sim 200.2s | heart_chamber from 24.5,48.9 put back at 22,49.3, health 123/140 |  |
| hazard | touch | sim 493.6s | fever_core from 34.7,35 put back at 34,35.8, health 34/160 |  |

## Totals

- Sim time played: 497 s (8.3 min); wall time 12.0 min
- Got without injection: the whole run (1 quests done)
- Ending reached: no
- Events seen: shoot 874, attack 768, shake 609, spawn 578, hitstop 544, hit 518, death 285, tell 80, player_hurt 72, toast 51, flash 28, wave 20, object 18, pickup 18, ambience 15, upgrade 10, levelup 8, banner 6, explosion 6, respawn 5, move_fx 5, quest 4, boss 4, hint 3, dialogue 1, area 1, checkpoint 1, end 1
