# Live playthrough: The Lantern Girl

- Page: https://gen-engine-ten.vercel.app/g/g27hhkah6dq2dmqn (game g27hhkah6dq2dmqn)
- View: top; renderer 2d; camera game default; size 1280x720 (played at 640x360)
- Key bindings (player): ArrowUp pressed as KeyW, ArrowDown pressed as KeyS, ArrowLeft pressed as KeyA, ArrowRight pressed as KeyD, KeyQ pressed as KeyL, ShiftRight pressed as ShiftLeft, @exit pressed as KeyE, @handbrake pressed as ShiftLeft, @horn pressed as Space
- Mode: tour; started from study-runs/f/museum-night/repro/painting-chest.json,study-runs/f/museum-night/repro/keep-choice.json,study-runs/f/museum-night/states/area-glass_roof.json,study-runs/f/museum-night/states/area-lower_vault.json; started 2026-12-23T19:26:44.391Z
- Played 609 sim seconds in 11.3 wall minutes (0.90 sim s per wall s) over 4 saved state(s)
- Sizes: played at 640x360, resized to 1280x720 for each screenshot and its DOM pass (128 resizes, 12 did not settle in time)
  - Playing at 640x360: 9.32 wall min, 549 sim s, 23.07 frames/s, 58.89 sim s per wall min
  - Shooting at 1280x720: 2.02 wall min, 75.7 sim s, 8.24 frames/s, 37.55 sim s per wall min
  - Overall: 55.09 sim s per wall min
- Frame rate at the beats (the page's 2 s window, mixed sizes when playing smaller): median 21.3 fps (min 6.5, max 30.7); software WebGL, so judge durations by sim time
- Quest stages passed: 1; open: main_heist at step 5 of 8 (0/1: Reach the Vault Door in the northwest of the Lower Vault.); side_watch at step 1 of 2 (0/1: Open the Watch Drawer in the Grand Galleries to get the Pocket Watch. Take the s)
- Quests done: 0; no injected jump
- Ending: not reached
- Deaths: 1 (by the sim's death event); hazard touches put back on safe ground: 5; stuck points: 2; injected jumps: 4; screenshots: 64
- Errors: 2 console/page errors; 2 failed requests; 0 distinct HUD findings

## Saved states played

| State | Mission | Sim s played | Mission passed | Injected jumps | Result | Loaded |
|---|---|---|---|---|---|---|
| painting-chest.json | - | 152.6 | no | 0 | time | loaded "beside the second copy of the painting" (inject, tick 123, lower_vault) |
| keep-choice.json | - | 152.7 | no | 0 | time | loaded "beside Curator Ines, last stage" (inject, tick 123, glass_roof) |
| area-glass_roof.json | - | 151.9 | no | 0 | time | loaded "entered glass_roof" (play, tick 11439, glass_roof) |
| area-lower_vault.json | - | 152.1 | no | 0 | time | loaded "entered lower_vault" (play, tick 7957, lower_vault) |

## Run

| Shot | Sim s | Beat | Area | Guide / note |
|---|---|---|---|---|
| [001-page.png](001-page.png) | 0.2 | page | sculpture_garden | The Lantern Girl · gen_engine |
| [002-title.png](002-title.png) | 4.1 | title | sculpture_garden | The Lantern Girl \| Sneak through a night museum, open the vault, and bring your grandmother's painting home. \| YOUR GOAL \| Find The Lantern Girl in the Lower Vault, then talk to Curator Ines in the Glass Roof and choo |
| [003-intro_1.png](003-intro_1.png) | 6.2 | intro_1 | sculpture_garden | Start in Sculpture Garden. Find the Blue Key Card under the Fountain of Swans. \| Press \| Enter \| to continue \| Skip \| Esc |
| [004-intro_2.png](004-intro_2.png) | 8.1 | intro_2 | sculpture_garden | Your grandmother painted it, and it hangs somewhere you cannot reach yet. \| Press \| Enter \| to start \| Skip \| Esc |
| [005-briefing.png](005-briefing.png) | 9.8 | briefing | sculpture_garden | the Swan Chest \| 20 m \| STEAL BACK THE LANTERN GIRL \| Open the Swan Chest in the Sculpture Garden to get the Blue Key Card. \| RETURN HOLLIS'S POCKET WATCH \| Open the Watch Drawer in the Grand Galleries to get the Po |
| [006-first_play.png](006-first_play.png) | 11.9 | first_play | sculpture_garden | Open the Swan Chest in the Sculpture Garden to get the Blue Key Card. |
| [007-state_painting-chest.png](007-state_painting-chest.png) | 2.4 | state_painting-chest | lower_vault | loaded "beside the second copy of the painting" (inject, tick 123, lower_vault) |
| [008-quest_started.png](008-quest_started.png) | 4.8 | quest_started | lower_vault | main_heist: Open the Swan Chest in the Sculpture Garden to get the Blue Key Card. |
| [009-quest_started.png](009-quest_started.png) | 6.3 | quest_started | lower_vault | side_watch: Open the Watch Drawer in the Grand Galleries to get the Pocket Watch. Take the northeast exit from the Sculpture Garden. |
| [010-guide.png](010-guide.png) | 14.9 | guide | lower_vault | Reach the Vault Door in the northwest of the Lower Vault. |
| [011-what_now.png](011-what_now.png) | 20.3 | what_now | lower_vault | the pressure plate \| STEAL BACK THE LANTERN GIRL \| Reach the Vault Door in the northwest of the Lower Vault. \| NEXT \| Push the block onto the pressure plate in the Lower Vault. \| A door on the way opens while its pr |
| [012-guide.png](012-guide.png) | 24.7 | guide | lower_vault | Reach the Vault Door in the northwest of the Lower Vault. |
| [013-guide.png](013-guide.png) | 30.4 | guide | lower_vault | Reach the Vault Door in the northwest of the Lower Vault. |
| [014-periodic.png](014-periodic.png) | 35.1 | periodic | lower_vault | Push the block onto the pressure plate in the Lower Vault. |
| [015-guide.png](015-guide.png) | 42.9 | guide | lower_vault | Reach the Vault Door in the northwest of the Lower Vault. |
| [016-guide.png](016-guide.png) | 47.2 | guide | lower_vault | Reach the Vault Door in the northwest of the Lower Vault. |
| [017-guide.png](017-guide.png) | 52.6 | guide | lower_vault | Reach the Vault Door in the northwest of the Lower Vault. |
| [018-pause_menu.png](018-pause_menu.png) | 60.1 | pause_menu | lower_vault | the pressure plate \| STEAL BACK THE LANTERN GIRL \| Reach the Vault Door in the northwest of the Lower Vault. \| NEXT \| Push the block onto the pressure plate in the Lower Vault. \| A door on the way opens while its pr |
| [019-guide.png](019-guide.png) | 65.2 | guide | lower_vault | Reach the Vault Door in the northwest of the Lower Vault. |
| [020-periodic.png](020-periodic.png) | 68 | periodic | lower_vault | Push the block onto the pressure plate in the Lower Vault. |
| [021-guide.png](021-guide.png) | 69.9 | guide | lower_vault | Push the block onto the pressure plate in the Lower Vault. |
| [022-stuck_1.png](022-stuck_1.png) | 83.1 | stuck_1 | lower_vault | Push the block onto the pressure plate in the Lower Vault. \| 2.4 tiles from the marker |
| [023-guide.png](023-guide.png) | 87.6 | guide | lower_vault | Reach the Vault Door in the northwest of the Lower Vault. |
| [024-guide.png](024-guide.png) | 92.1 | guide | lower_vault | Push the block onto the pressure plate in the Lower Vault. |
| [025-periodic.png](025-periodic.png) | 98.5 | periodic | lower_vault | Push the block onto the pressure plate in the Lower Vault. |
| [026-guide.png](026-guide.png) | 103.5 | guide | lower_vault | Reach the Vault Door in the northwest of the Lower Vault. |
| [027-guide.png](027-guide.png) | 123.1 | guide | lower_vault | Reach the Vault Door in the northwest of the Lower Vault. |
| [028-periodic.png](028-periodic.png) | 129.8 | periodic | lower_vault | Reach the Vault Door in the northwest of the Lower Vault. |
| [029-guide.png](029-guide.png) | 132.1 | guide | lower_vault | Reach the Vault Door in the northwest of the Lower Vault. |
| [030-guide.png](030-guide.png) | 136.4 | guide | lower_vault | Push the block onto the pressure plate in the Lower Vault. |
| [031-state_keep-choice.png](031-state_keep-choice.png) | 2.6 | state_keep-choice | glass_roof | loaded "beside Curator Ines, last stage" (inject, tick 123, glass_roof) |
| [032-dialogue.png](032-dialogue.png) | 7.2 | dialogue | glass_roof | Curator Ines: You have come a long way, Ms. Vale. The Glass Roof is the last stop. This painting was taken unfairly from your family. |
| [033-dialogue.png](033-dialogue.png) | 10.2 | dialogue | glass_roof | Curator Ines: I would like it to hang here with your family's name on it. But the choice is yours. What will you do with The Lantern Girl? [Keep The Lantern Girl for my family / Give The Lantern Girl to Curator Ines] |
| [034-dialogue.png](034-dialogue.png) | 13.4 | dialogue | glass_roof | Curator Ines: I understand, Ms. Vale. Take it home. It belongs on your wall tonight. |
| [035-periodic.png](035-periodic.png) | 40.4 | periodic | glass_roof | Talk to Curator Ines at the Rope Line in the Glass Roof and choose "Give The Lantern Girl to Curator Ines". |
| [036-periodic.png](036-periodic.png) | 72.3 | periodic | glass_roof | Talk to Curator Ines at the Rope Line in the Glass Roof and choose "Give The Lantern Girl to Curator Ines". |
| [037-periodic.png](037-periodic.png) | 105.5 | periodic | glass_roof | Talk to Curator Ines at the Rope Line in the Glass Roof and choose "Give The Lantern Girl to Curator Ines". |
| [038-periodic.png](038-periodic.png) | 138.9 | periodic | glass_roof | Talk to Curator Ines at the Rope Line in the Glass Roof and choose "Give The Lantern Girl to Curator Ines". |
| [039-state_area-glass_roof.png](039-state_area-glass_roof.png) | 191.1 | state_area-glass_roof | glass_roof | loaded "entered glass_roof" (play, tick 11439, glass_roof) |
| [040-quest_advanced.png](040-quest_advanced.png) | 203.9 | quest_advanced | glass_roof | main_heist: Talk to Curator Ines at the Rope Line in the Glass Roof and choose "Give The Lantern Girl to Curator Ines". |
| [041-periodic.png](041-periodic.png) | 225.3 | periodic | glass_roof | Talk to Curator Ines at the Rope Line in the Glass Roof and choose "Give The Lantern Girl to Curator Ines". |
| [042-periodic.png](042-periodic.png) | 256.8 | periodic | glass_roof | Talk to Curator Ines at the Rope Line in the Glass Roof and choose "Give The Lantern Girl to Curator Ines". |
| [043-periodic.png](043-periodic.png) | 289.3 | periodic | glass_roof | Talk to Curator Ines at the Rope Line in the Glass Roof and choose "Give The Lantern Girl to Curator Ines". |
| [044-periodic.png](044-periodic.png) | 322.1 | periodic | glass_roof | Talk to Curator Ines at the Rope Line in the Glass Roof and choose "Give The Lantern Girl to Curator Ines". |
| [045-state_area-lower_vault.png](045-state_area-lower_vault.png) | 133.1 | state_area-lower_vault | lower_vault | loaded "entered lower_vault" (play, tick 7957, lower_vault) |
| [046-hazard.png](046-hazard.png) | 142.9 | hazard | lower_vault | put back on safe ground at 61.8,38 (was at 61.3,37.5), health 2/80 |
| [047-death.png](047-death.png) | 144.9 | death | lower_vault | The spikes knocked you down in the Lower Vault. Go around the spikes, or dash over them. |
| [048-hazard.png](048-hazard.png) | 160.8 | hazard | lower_vault | put back on safe ground at 61.8,38.1 (was at 62.4,39), health 72/80 |
| [049-hazard.png](049-hazard.png) | 163.8 | hazard | lower_vault | put back on safe ground at 61.8,38.1 (was at 61.8,38.1), health 64/80 |
| [050-periodic.png](050-periodic.png) | 165.9 | periodic | lower_vault | Use the switch in the Lower Vault. |
| [051-hazard.png](051-hazard.png) | 167.4 | hazard | lower_vault | put back on safe ground at 63.1,36.3 (was at 61.5,35.1), health 56/80 |
| [052-hazard.png](052-hazard.png) | 170.5 | hazard | lower_vault | put back on safe ground at 63,36.1 (was at 59.8,35.5), health 48/80 |
| [053-guide.png](053-guide.png) | 177.9 | guide | lower_vault | Push the block onto the pressure plate in the Lower Vault. |
| [054-periodic.png](054-periodic.png) | 196.2 | periodic | lower_vault | Push the block onto the pressure plate in the Lower Vault. |
| [055-guide.png](055-guide.png) | 200.1 | guide | lower_vault | Reach the Vault Door in the northwest of the Lower Vault. |
| [056-guide.png](056-guide.png) | 204.6 | guide | lower_vault | Push the block onto the pressure plate in the Lower Vault. |
| [057-guide.png](057-guide.png) | 219.6 | guide | lower_vault | Reach the Vault Door in the northwest of the Lower Vault. |
| [058-periodic.png](058-periodic.png) | 226.8 | periodic | lower_vault | Reach the Vault Door in the northwest of the Lower Vault. |
| [059-guide.png](059-guide.png) | 228.5 | guide | lower_vault | Reach the Vault Door in the northwest of the Lower Vault. |
| [060-guide.png](060-guide.png) | 232.8 | guide | lower_vault | Push the block onto the pressure plate in the Lower Vault. |
| [061-periodic.png](061-periodic.png) | 256.8 | periodic | lower_vault | Push the block onto the pressure plate in the Lower Vault. |
| [062-stuck_1.png](062-stuck_1.png) | 259.1 | stuck_1 | lower_vault | Push the block onto the pressure plate in the Lower Vault. \| 0.9 tiles from the marker |
| [063-guide.png](063-guide.png) | 263 | guide | lower_vault | Reach the Vault Door in the northwest of the Lower Vault. |
| [064-guide.png](064-guide.png) | 267.7 | guide | lower_vault | Push the block onto the pressure plate in the Lower Vault. |

## Travel

| From | To | Tiles by route | How | Sim s | Ridden s | On foot s | Tiles/s | Crashes | Skids | Condition | Reached |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 42.5,20.2 | the pressure plate | 20 | on foot | 18.2 | 0 | 13.4 | 1.1 | 0 | 0 |  | yes |
| 23.5,17.7 | the Vault Door | 3 | on foot | 0.8 | 0 | 0 | 3.8 | 0 | 0 |  | no |
| 25.4,18.7 | the pressure plate | 24 | on foot | 4.7 | 0 | 0 | 5.1 | 0 | 0 |  | yes |
| 23.4,17.7 | the Vault Door | 2 | on foot | 0.6 | 0 | 0 | 3.3 | 0 | 0 |  | no |
| 24.9,18.2 | the pressure plate | 2 | on foot | 9.7 | 0 | 9.3 | 0.2 | 0 | 0 |  | yes |
| 23.9,17.2 | the Vault Door | 1 | on foot | 2.4 | 0 | 0 | 0.4 | 0 | 0 |  | no |
| 23.4,17.5 | the Vault Door | 1 | on foot | 0.8 | 0 | 0 | 1.3 | 0 | 0 |  | no |
| 25.5,18.8 | the pressure plate | 3 | on foot | 2.7 | 0 | 0.7 | 1.1 | 0 | 0 |  | yes |
| 23.4,17.7 | the Vault Door | 1 | on foot | 0.7 | 0 | 0 | 1.4 | 0 | 0 |  | no |
| 25.3,18.6 | the pressure plate | 24 | on foot | 5.7 | 0 | 0 | 4.2 | 0 | 0 |  | yes |
| 23.6,17.7 | the Vault Door | 2 | on foot | 0.8 | 0 | 0 | 2.5 | 0 | 0 |  | no |
| 25.7,19 | the pressure plate | 3 | on foot | 11.6 | 0 | 9 | 0.3 | 0 | 0 |  | yes |
| 23.6,17.7 | the Vault Door | 3 | on foot | 3.8 | 0 | 0 | 0.8 | 0 | 0 |  | no |
| 25.6,18.5 | the pressure plate | 2 | on foot | 18.2 | 0 | 17.6 | 0.1 | 0 | 0 |  | yes |
| 23.4,17.7 | the Vault Door | 1 | on foot | 0.8 | 0 | 0 | 1.3 | 0 | 0 |  | no |
| 25.4,18.7 | the pressure plate | 2 | on foot | 1.1 | 0 | 0.6 | 1.8 | 0 | 0 |  | yes |
| 23.4,17.3 | the Vault Door | 1 | on foot | 2.6 | 0 | 0 | 0.4 | 0 | 0 |  | no |
| 25.7,18.7 | the pressure plate | 3 | on foot | 11.6 | 0 | 9.1 | 0.3 | 0 | 0 |  | yes |
| 23.8,17.7 | the Vault Door | 1 | on foot | 0.7 | 0 | 0 | 1.4 | 0 | 0 |  | no |
| 25.6,18.9 | the pressure plate | 3 | on foot | 27.5 | 0 | 20.4 | 0.1 | 0 | 0 |  | yes |
| 23.6,17.7 | the Vault Door | 18 | on foot | 0.7 | 0 | 0 | 25.7 | 0 | 0 |  | no |
| 25.3,18.5 | the pressure plate | 2 | on foot | 1.3 | 0 | 0.8 | 1.5 | 0 | 0 |  | yes |
| 23.4,17.7 | the Vault Door | 1 | on foot | 2.4 | 0 | 0 | 0.4 | 0 | 0 |  | no |
| 26.3,15.2 | Curator Ines | 2 | on foot | 187.4 | 0 | 0.7 | 0.0 | 0 | 0 |  | no |
| 42.5,58.5 | the Rope Line | 51 | on foot | 13.3 | 0 | 10.9 | 3.8 | 0 | 0 |  | yes |
| 81.5,51.5 | the switch | 54 | on foot | 44.4 | 0 | 41.5 | 1.2 | 0 | 0 |  | yes |
| 40.7,32.7 | the pressure plate | 32 | on foot | 9.4 | 0 | 8.9 | 3.4 | 0 | 0 |  | yes |
| 24.1,17.3 | the Vault Door | 2 | on foot | 0.9 | 0 | 0 | 2.2 | 0 | 0 |  | no |
| 24.6,17.9 | the pressure plate | 12 | on foot | 11.9 | 0 | 9.8 | 1.0 | 0 | 0 |  | yes |
| 23.4,17.7 | the Vault Door | 3 | on foot | 0.8 | 0 | 0 | 3.8 | 0 | 0 |  | no |
| 25.3,18.5 | the pressure plate | 2 | on foot | 1.3 | 0 | 0.7 | 1.5 | 0 | 0 |  | yes |
| 23.4,17.7 | the Vault Door | 1 | on foot | 3 | 0 | 0 | 0.3 | 0 | 0 |  | no |
| 25.5,18.8 | the pressure plate | 3 | on foot | 23 | 0 | 17.3 | 0.1 | 0 | 0 |  | yes |
| 23.4,17.7 | the Vault Door | 3 | on foot | 0.9 | 0 | 0 | 3.3 | 0 | 0 |  | no |
| 25.6,18.9 | the pressure plate | 3 | on foot | 1.3 | 0 | 0.8 | 2.3 | 0 | 0 |  | yes |
| 23.4,17.7 | the Vault Door | 1 | on foot | 2.8 | 0 | 0 | 0.4 | 0 | 0 |  | no |
| 25.6,18.6 | the pressure plate | 3 | on foot | 29.6 | 0 | 21.5 | 0.1 | 0 | 0 |  | yes |
| 23.4,17.7 | the Vault Door | 18 | on foot | 0.8 | 0 | 0 | 22.5 | 0 | 0 |  | no |

## Findings

| Type | What | When | Detail | Shot |
|---|---|---|---|---|
| error | console-error | tick 728 (x2) | Failed to load resource: the server responded with a status of 403 (Forbidden) |  |
| network | HTTP 403 | tick 728 (x2) | https://gen-engine-ten.vercel.app/api/telemetry |  |
| stuck | episode 1 | sim 83s | lower_vault at 25.7,16.5: "Push the block onto the pressure plate in the Lower Vault."; 2.4 tiles from the pressure plate; tried follow the guide marker | 022-stuck_1.png |
| stuck | episode 1 | sim 259s | lower_vault at 24.4,17.7: "Push the block onto the pressure plate in the Lower Vault."; 0.9 tiles from the pressure plate; tried follow the guide marker | 062-stuck_1.png |
| injected | jump | sim 13.8s | start from painting-chest.json: loaded "beside the second copy of the painting" (inject, tick 123, lower_vault) |  |
| injected | jump | sim 155s | start from keep-choice.json: loaded "beside Curator Ines, last stage" (inject, tick 123, glass_roof) |  |
| injected | jump | sim 155.3s | start from area-glass_roof.json: loaded "entered glass_roof" (play, tick 11439, glass_roof) |  |
| injected | jump | sim 343s | start from area-lower_vault.json: loaded "entered lower_vault" (play, tick 7957, lower_vault) |  |
| death | death | sim 144.9s | lower_vault at 60.9,37.1: The spikes knocked you down in the Lower Vault. Go around the spikes, or dash over them. |  |
| hazard | touch | sim 142.8s | lower_vault from 61.3,37.5 put back at 61.8,38, health 2/80 |  |
| hazard | touch | sim 160.7s | lower_vault from 62.4,39 put back at 61.8,38.1, health 72/80 |  |
| hazard | touch | sim 163.7s | lower_vault from 61.8,38.1 put back at 61.8,38.1, health 64/80 |  |
| hazard | touch | sim 167.4s | lower_vault from 61.5,35.1 put back at 63.1,36.3, health 56/80 |  |
| hazard | touch | sim 170.4s | lower_vault from 59.8,35.5 put back at 63,36.1, health 48/80 |  |

## Totals

- Sim time played: 609 s (10.2 min); wall time 11.3 min
- Got without injection: the whole run (0 quests done)
- Ending reached: no
- Events seen: dialogue 218, object 190, tell 14, respawn 10, hint 7, shake 7, player_hurt 6, hitstop 6, flash 6, ambience 4, spawn 3, quest 3, toast 2, banner 1, death 1
