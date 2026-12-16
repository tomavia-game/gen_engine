# Live playthrough: Fox Fold

- Page: https://gen-engine-ten.vercel.app/g/3pfqqjq8su849r2u (game 3pfqqjq8su849r2u)
- View: top; renderer 2d; camera game default; size 1280x720 (played at 640x360)
- Key bindings (player): KeyW pressed as KeyI, ArrowUp pressed as KeyI, KeyS pressed as KeyK, ArrowDown pressed as KeyK, KeyA pressed as KeyJ, ArrowLeft pressed as KeyJ, KeyD pressed as KeyL, ArrowRight pressed as KeyL, KeyJ pressed as KeyF, KeyK pressed as KeyD, KeyL pressed as KeyA, KeyQ pressed as KeyA, ShiftRight pressed as ShiftLeft, KeyE pressed as KeyU, KeyF pressed as Semicolon, @exit pressed as KeyU, @handbrake pressed as ShiftLeft, @horn pressed as Space
- Mode: guide; started 2026-12-16T03:43:54.063Z
- Played 47 sim seconds in 0.9 wall minutes (0.86 sim s per wall s)
- Sizes: played at 640x360, resized to 1280x720 for each screenshot and its DOM pass (30 resizes, 5 did not settle in time)
  - Playing at 640x360: 0.65 wall min, 33.8 sim s, 36.06 frames/s, 52.12 sim s per wall min
  - Shooting at 1280x720: 0.26 wall min, 13.3 sim s, 14.12 frames/s, 50.77 sim s per wall min
  - Overall: 51.76 sim s per wall min
- Frame rate at the beats (the page's 2 s window, mixed sizes when playing smaller): median 28.5 fps (min 19.7, max 45.9); software WebGL, so judge durations by sim time
- Quest stages passed: 1; open: stop_the_shredder at step 2 of 6 (0/1: Defeat every enemy in Folded Foyer (9 left).)
- Quests done: 0; no injected jump
- Ending: not reached
- Deaths: 1 (by the sim's death event); hazard touches put back on safe ground: 0; stuck points: 0; injected jumps: 0; screenshots: 15
- Errors: 0 console/page errors; 0 failed requests; 0 distinct HUD findings

## Run

| Shot | Sim s | Beat | Area | Guide / note |
|---|---|---|---|---|
| [001-page.png](001-page.png) | 0.1 | page | folded_foyer | Fox Fold · gen_engine |
| [002-title.png](002-title.png) | 3.8 | title | folded_foyer | Fox Fold \| Fold your paper fox through three mansion floors and jam The Shredder. \| YOUR GOAL \| Defeat The Shredder in Shred Hall to jam it and save the paper mansion. \| Press \| Enter \| to begin |
| [003-intro_1.png](003-intro_1.png) | 5.8 | intro_1 | folded_foyer | The Shredder is eating the mansion, page by page. Defeat The Shredder in Shred Hall. \| Press \| Enter \| to continue \| Skip \| Esc |
| [004-intro_2.png](004-intro_2.png) | 7.3 | intro_2 | folded_foyer | Start in Folded Foyer. Talk to Old Pleat at Pleat's Perch. \| Press \| Enter \| to continue \| Skip \| Esc |
| [005-intro_3.png](005-intro_3.png) | 9.1 | intro_3 | folded_foyer | Clear each room to pick a Fold that makes you stronger. \| Press \| Enter \| to start \| Skip \| Esc |
| [006-briefing.png](006-briefing.png) | 10.8 | briefing | folded_foyer | Old Pleat \| Lv 1 \| 0 \| DEFEAT THE SHREDDER IN SHRED HALL \| Talk to Old Pleat at Pleat's Perch in Folded Foyer. \| H \| Use \| I J K L \| to walk. \| YOUR GOAL \| Defeat The Shredder in Shred Hall to jam it and save t |
| [007-first_play.png](007-first_play.png) | 12.8 | first_play | folded_foyer | Talk to Old Pleat at Pleat's Perch in Folded Foyer. |
| [008-quest_started.png](008-quest_started.png) | 14.7 | quest_started | folded_foyer | stop_the_shredder: Talk to Old Pleat at Pleat's Perch in Folded Foyer. |
| [009-quest_advanced.png](009-quest_advanced.png) | 16.4 | quest_advanced | folded_foyer | stop_the_shredder: Defeat every enemy in Folded Foyer (11 left). |
| [010-dialogue.png](010-dialogue.png) | 17.7 | dialogue | folded_foyer | Old Pleat: Welcome, little Kit. Clear the enemies in Folded Foyer. Each cleared room lets you pick a new Fold. Then you can face the Shredder in Shred Hall. |
| [011-dialogue.png](011-dialogue.png) | 20.8 | dialogue | folded_foyer | Old Pleat: The Shredder charges in a straight line, little Kit. Roll sideways when it rushes, then fire your Paper Darts. |
| [012-what_now.png](012-what_now.png) | 23.6 | what_now | folded_foyer | a Crumple Pup \| 20 m \| Lv 1 \| 0 \| DEFEAT THE SHREDDER IN SHRED HALL \| Defeat every enemy in Folded Foyer (11 left). \| H \| FOLDED FOYER: TALK TO OLD PLEAT, THEN BEAT THE CRUMPLE PUPS AND INK BLOTS. \| Folded Foyer  |
| [013-guide.png](013-guide.png) | 27.7 | guide | folded_foyer | Clear the room: the doors open when every enemy is down. |
| [014-periodic.png](014-periodic.png) | 44.9 | periodic | folded_foyer | Clear the room: the doors open when every enemy is down. |
| [015-death.png](015-death.png) | 46.1 | death | folded_foyer | A Crumple Pup knocked you down in Folded Foyer. Keep out of its reach and strike between its attacks. Fight one enemy at a time where you can. |

## Travel

| From | To | Tiles by route | How | Sim s | Ridden s | On foot s | Tiles/s | Crashes | Skids | Condition | Reached |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 12.5,56.5 | a Crumple Pup | 170 | on foot | 2.6 | 0 | 2.2 | 65.4 | 0 | 0 |  | no |

## Findings

| Type | What | When | Detail | Shot |
|---|---|---|---|---|
| death | death | sim 46.1s | folded_foyer at 39.6,56.1: A Crumple Pup knocked you down in Folded Foyer. Keep out of its reach and strike between its attacks. Fight one enemy at a time where you can.; nearest foe crumple_pup at 0.05 tiles |  |

## Totals

- Sim time played: 47 s (0.8 min); wall time 0.9 min
- Got without injection: the whole run (0 quests done)
- Ending reached: no
- Events seen: shake 20, shoot 20, attack 20, player_hurt 19, hitstop 19, object 14, flash 13, spawn 11, hit 6, dialogue 5, hint 5, move_fx 4, death 3, ambience 2, quest 2, banner 1, tell 1, end 1
