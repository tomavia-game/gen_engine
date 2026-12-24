# Live playthrough: Heart Guard

- Page: http://127.0.0.1:5402/player.html (game )
- View: top; renderer 2d; camera game default; size 1280x720 (played at 640x360)
- Key bindings (player): ArrowUp pressed as KeyW, ArrowDown pressed as KeyS, ArrowLeft pressed as KeyA, ArrowRight pressed as KeyD, KeyQ pressed as KeyL, ShiftRight pressed as ShiftLeft, @exit pressed as KeyE, @handbrake pressed as ShiftLeft, @horn pressed as Space
- Mode: guide; started from study-runs/f/white-cell/states/boss-fever_virus.json; started 2026-12-24T01:25:49.290Z
- Played 79 sim seconds in 3.5 wall minutes (0.38 sim s per wall s) over 1 saved state(s)
- Sizes: played at 640x360, resized to 1280x720 for each screenshot and its DOM pass (48 resizes, 17 did not settle in time)
  - Playing at 640x360: 1.59 wall min, 61.1 sim s, 9.68 frames/s, 38.36 sim s per wall min
  - Shooting at 1280x720: 1.88 wall min, 35.5 sim s, 4.09 frames/s, 18.92 sim s per wall min
  - Overall: 27.84 sim s per wall min
- Frame rate at the beats (the page's 2 s window, mixed sizes when playing smaller): median 6 fps (min 3.8, max 14); software WebGL, so judge durations by sim time
- Quest stages passed: 0
- Quests done: 1; no injected jump
- Ending: not reached
- Deaths: 1 (by the sim's death event); hazard touches put back on safe ground: 5; stuck points: 0; injected jumps: 1; screenshots: 24
- Boss touch: fever_virus: could not reach its body within 6 s (stopped 7.42 tiles away) (160 -> 160)
- Errors: 0 console/page errors; 0 failed requests; 0 distinct HUD findings

## Saved states played

| State | Mission | Sim s played | Mission passed | Injected jumps | Result | Loaded |
|---|---|---|---|---|---|---|
| boss-fever_virus.json | - | 78.6 | no | 0 | won | loaded "fever_virus appears" (play, tick 19130, fever_core) |

## Run

| Shot | Sim s | Beat | Area | Guide / note |
|---|---|---|---|---|
| [001-page.png](001-page.png) | 0.2 | page | heart_chamber | gen_engine player |
| [002-title.png](002-title.png) | 4.6 | title | heart_chamber | HEART GUARD \| Dodge germ hordes in a beating heart while your antibodies fire on their own. \| YOUR GOAL \| Defeat the Fever Virus in Fever Core. \| Press \| Enter \| to begin |
| [003-intro_1.png](003-intro_1.png) | 6.9 | intro_1 | heart_chamber | First step: survive until the end. You start in Heart Chamber, where the germs pour in. \| Press \| Enter \| to continue \| SKIP \| Esc |
| [004-intro_2.png](004-intro_2.png) | 9.3 | intro_2 | heart_chamber | Each heartbeat heals you a little and sends in more Flu Swarms. \| Press \| Enter \| to start \| SKIP \| Esc |
| [005-briefing.png](005-briefing.png) | 11.7 | briefing | heart_chamber | the arena \| 35 m \| 100/100 \| LV 1 \| PROTECT THE HEART \| Survive 10 waves in the Heart Chamber (0 of 10). \| 0/10 \| H \| Use \| WASD \| to walk. \| YOUR GOAL \| Defeat the Fever Virus in Fever Core. \| FIRST \| Surv |
| [006-first_play.png](006-first_play.png) | 14.9 | first_play | heart_chamber | Survive 10 waves in the Heart Chamber (0 of 10). |
| [007-state_boss-fever_virus.png](007-state_boss-fever_virus.png) | 319.4 | state_boss-fever_virus | fever_core | loaded "fever_virus appears" (play, tick 19130, fever_core) |
| [008-quest_started.png](008-quest_started.png) | 322.6 | quest_started | fever_core | guard_the_heart: Survive 10 waves in the Heart Chamber (0 of 10). |
| [009-what_now.png](009-what_now.png) | 324.4 | what_now | fever_core | the Fever Virus \| 25 m \| 160/160 \| LV 9 \| PROTECT THE HEART \| Defeat the Fever Virus in Fever Core. \| H \| FEVER VIRUS \| The Burning Crown \| WHAT NOW? \| H \| or \| Esc \| back to the game \| YOUR GOAL \| Defeat  |
| [010-pause_menu.png](010-pause_menu.png) | 325.1 | pause_menu | fever_core | the Fever Virus \| 25 m \| 160/160 \| LV 9 \| PROTECT THE HEART \| Defeat the Fever Virus in Fever Core. \| H \| FEVER VIRUS \| The Burning Crown \| PAUSED \| Esc \| resume \| YOUR GOAL \| Defeat the Fever Virus in Fever |
| [011-hazard.png](011-hazard.png) | 331.9 | hazard | fever_core | put back on safe ground at 34.5,37 (was at 33.8,36.5), health 90/160 |
| [012-hazard.png](012-hazard.png) | 336 | hazard | fever_core | put back on safe ground at 34.5,37 (was at 35.1,36.4), health 73/160 |
| [013-boss_phase.png](013-boss_phase.png) | 344.7 | boss_phase | fever_core | fever_virus phase 2: Fire rains down! Leave the red circles before they land. |
| [014-boss_phase.png](014-boss_phase.png) | 352.4 | boss_phase | fever_core | fever_virus phase 3: Burn, burn! My rings have gaps. Slip through the gaps! |
| [015-periodic.png](015-periodic.png) | 356.4 | periodic | fever_core | Defeat the Fever Virus in Fever Core. |
| [016-death.png](016-death.png) | 358.4 | death | fever_core | The Fever Virus overwhelmed you in Fever Core. Keep moving to dodge its slam and ring attacks, and grab Oxygen Bubbles to heal. |
| [017-boss_fever_virus.png](017-boss_fever_virus.png) | 367.3 | boss_fever_virus | fever_core | I am the Fever Virus! Your heart burns for me. Dodge my crown shots, little cell! |
| [018-boss_touch_fever_virus.png](018-boss_touch_fever_virus.png) | 373.9 | boss_touch_fever_virus | fever_core | could not reach its body within 6 s (stopped 7.42 tiles away): health 160 -> 160, 0 hit(s) for 0 while touching, 6.75 s after the intro |
| [019-hazard.png](019-hazard.png) | 378.9 | hazard | fever_core | put back on safe ground at 34,36.8 (was at 33.4,36.8), health 144/160 |
| [020-boss_phase.png](020-boss_phase.png) | 382.2 | boss_phase | fever_core | fever_virus phase 2: Fire rains down! Leave the red circles before they land. |
| [021-hazard.png](021-hazard.png) | 385.4 | hazard | fever_core | put back on safe ground at 34,36.8 (was at 34.4,36.3), health 128/160 |
| [022-periodic.png](022-periodic.png) | 389.2 | periodic | fever_core | Defeat the Fever Virus in Fever Core. |
| [023-hazard.png](023-hazard.png) | 392.3 | hazard | fever_core | put back on safe ground at 34,36.8 (was at 34.1,36.6), health 84/160 |
| [024-boss_phase.png](024-boss_phase.png) | 395.4 | boss_phase | fever_core | fever_virus phase 3: Burn, burn! My rings have gaps. Slip through the gaps! |

## Travel

| From | To | Tiles by route | How | Sim s | Ridden s | On foot s | Tiles/s | Crashes | Skids | Condition | Reached |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 30.2,44.4 | the Fever Virus | 22 | on foot | 1.2 | 0 | 0 | 18.3 | 0 | 0 |  | no |
| 33.3,40.9 | the Fever Virus | 22 | on foot | 14.8 | 0 | 0 | 1.5 | 0 | 0 |  | no |
| 39.6,42.6 | the Fever Virus | 21 | on foot | 20.5 | 0 | 0 | 1.0 | 0 | 0 |  | no |

## Findings

| Type | What | When | Detail | Shot |
|---|---|---|---|---|
| injected | jump | sim 17.7s | start from boss-fever_virus.json: loaded "fever_virus appears" (play, tick 19130, fever_core) |  |
| death | boss Fever Virus | sim 358.2s | fever_core at 24.5,24.9: The Fever Virus overwhelmed you in Fever Core. Keep moving to dodge its slam and ring attacks, and grab Oxygen Bubbles to heal.; nearest foe fever_virus at 8 tiles |  |
| boss touch | fever_virus | sim 373.9s (6.75 s after the intro) | could not reach its body within 6 s (stopped 7.42 tiles away): health 160 -> 160, 0 hit(s) for 0 while touching; boss phase 2 of 3, health 608/608, telegraphs 0 |  |
| hazard | touch | sim 331.7s | fever_core from 33.8,36.5 put back at 34.5,37, health 90/160 |  |
| hazard | touch | sim 335.9s | fever_core from 35.1,36.4 put back at 34.5,37, health 73/160 |  |
| hazard | touch | sim 378.7s | fever_core from 33.4,36.8 put back at 34,36.8, health 144/160 |  |
| hazard | touch | sim 382.1s | fever_core from 34.4,36.3 put back at 34,36.8, health 128/160 |  |
| hazard | touch | sim 392.2s | fever_core from 34.1,36.6 put back at 34,36.8, health 84/160 |  |

## Totals

- Sim time played: 79 s (1.3 min); wall time 3.5 min
- Got without injection: the whole run (1 quests done)
- Ending reached: no
- Events seen: shoot 395, shake 143, attack 120, hitstop 118, hit 107, tell 50, player_hurt 39, flash 18, death 14, respawn 14, spawn 13, move_fx 10, explosion 8, ambience 6, boss 6, object 4, banner 3, quest 2, hint 2, dialogue 1, end 1
