# Live playthrough: Golden Hour Safari

- Page: http://127.0.0.1:5407/player.html (game )
- View: top, open world (city); renderer 3d; camera game default; size 1280x720 (played at 640x360)
- Key bindings (player): ArrowUp pressed as KeyW, ArrowDown pressed as KeyS, ArrowLeft pressed as KeyA, ArrowRight pressed as KeyD, Space pressed as ShiftLeft, ShiftRight pressed as ShiftLeft, @exit pressed as KeyE, @handbrake pressed as ShiftLeft, @horn pressed as KeyG
- Mode: tour; started from study-runs/f/savanna-lens/states/moyo_goes_home-2.json,study-runs/f/savanna-lens/states/birds_from_the_lookout-3.json,study-runs/f/savanna-lens/states/tall_necks_at_tall_grove-3.json,study-runs/f/savanna-lens/states/eight_for_the_album-1.json,study-runs/f/savanna-lens/states/the_trackers_rope-2.json,study-runs/f/savanna-lens/states/crowned_eagle-2.json,study-runs/f/savanna-lens/states/lions_at_lion_rock-3.json,study-runs/f/savanna-lens/states/a3_sunset_album.json,study-runs/f/savanna-lens/states/a1_savanna_sprint-1.json,study-runs/f/savanna-lens/states/the_cover_shot.json; started 2026-12-24T01:44:37.470Z
- Played 441 sim seconds in 14.3 wall minutes (0.51 sim s per wall s) over 10 saved state(s)
- Sizes: played at 640x360, resized to 1280x720 for each screenshot and its DOM pass (138 resizes, 26 did not settle in time)
  - Playing at 640x360: 9.08 wall min, 366.9 sim s, 8.59 frames/s, 40.42 sim s per wall min
  - Shooting at 1280x720: 5.21 wall min, 100 sim s, 3.94 frames/s, 19.18 sim s per wall min
  - Overall: 32.67 sim s per wall min
- Frame rate at the beats (the page's 2 s window, mixed sizes when playing smaller): median 6.3 fps (min 2.2, max 14.3); software WebGL, so judge durations by sim time
- Quest stages passed: 7
- Quests done: 9; no injected jump
- Ending: not reached
- Deaths: 0 (by the sim's death event); hazard touches put back on safe ground: 0; stuck points: 2; injected jumps: 10; screenshots: 69
- Errors: 0 console/page errors; 0 failed requests; 3 distinct HUD findings

## Saved states played

| State | Mission | Sim s played | Mission passed | Injected jumps | Result | Loaded |
|---|---|---|---|---|---|---|
| moyo_goes_home-2.json | moyo_goes_home | 42.7 | no | 0 | time | loaded "Moyo Goes Home: stage 2: Take Moyo to Elephant Pool in the Riverbend Marsh." (chain, tick 16204, open) |
| birds_from_the_lookout-3.json | birds_from_the_lookout | 43.5 | no | 0 | time | loaded "Birds from the Lookout: stage 3: Talk to Zuri at Tall Grove in the Acacia Forest." (chain, tick 8987, open) |
| tall_necks_at_tall_grove-3.json | tall_necks_at_tall_grove | 42.4 | no | 0 | time | loaded "Tall Necks at Tall Grove: stage 3: Use the Lion Rock Photo Blind on the Waterhole Plains." (chain, tick 5013, op |
| eight_for_the_album-1.json | eight_for_the_album | 46.2 | yes | 0 | time | loaded "Eight for the Album: stage 1: Collect 2 Wildlife Photos on the Waterhole Plains (1 of 2)." (chain, tick 27216, o |
| the_trackers_rope-2.json | the_trackers_rope | 44.1 | no | 0 | time | loaded "The Tracker's Rope: stage 2: Reach Rhino Cave on the Red Cliffs." (chain, tick 20893, open) |
| crowned_eagle-2.json | crowned_eagle | 48.6 | yes | 0 | time | loaded "Photograph the Crowned Eagle: stage 2: Use the Eagle Ledge Photo Blind on the Red Cliffs." (chain, tick 22753, o |
| lions_at_lion_rock-3.json | lions_at_lion_rock | 46.3 | yes | 0 | time | loaded "Lions at Lion Rock: stage 3: Talk to Ranger Amara at Waterhole Camp on the Waterhole Plains." (plan, tick 1719,  |
| a3_sunset_album.json | - | 41.8 | no | 0 | time | loaded "Sunset Album: mission start (derived)" (derived, tick 0, open) |
| a1_savanna_sprint-1.json | a1_savanna_sprint | 43.3 | no | 0 | time | loaded "Savanna Sprint: stage 1: Race to checkpoint 1 of 5." (derived, tick 31, open) |
| the_cover_shot.json | - | 42.5 | no | 0 | time | loaded "The Cover Shot: mission start (chain)" (chain, tick 27643, open) |

## Run

| Shot | Sim s | Beat | Area | Guide / note |
|---|---|---|---|---|
| [001-page.png](001-page.png) | 0.2 | page | open / waterhole_plains | gen_engine player |
| [002-title.png](002-title.png) | 4.6 | title | open / waterhole_plains | Golden Hour Safari \| Drive your old jeep across the savanna and photograph wild animals for the magazine cover. \| YOUR GOAL \| Use the Lion Rock Photo Blind at the Lion Rock and take the cover photo of the White Rhino. |
| [003-intro_1.png](003-intro_1.png) | 7.1 | intro_1 | open / waterhole_plains | Take the cover photo of the White Rhino to win Editor Lena's magazine spread. \| Press \| Enter \| to continue \| Skip \| Esc |
| [004-intro_2.png](004-intro_2.png) | 9.6 | intro_2 | open / waterhole_plains | Start in Waterhole Plains. Talk to Ranger Amara at the Waterhole Camp. \| Press \| Enter \| to continue \| Skip \| Esc |
| [005-intro_3.png](005-intro_3.png) | 12 | intro_3 | open / waterhole_plains | Each animal you photograph brings you closer to the 8 Wildlife Photos you need. \| Press \| Enter \| to start \| Skip \| Esc |
| [006-briefing.png](006-briefing.png) | 14.5 | briefing | open / waterhole_plains | Ranger Amara \| NEXT \| Talk to Ranger Amara at Waterhole Camp on the Waterhole Plains. \| Ranger Amara offers Lions at Lion Rock. \| HOW \| Walk up to Ranger Amara and press \| E \| . \| THENLions at Lion Rock: Drive to |
| [007-first_play.png](007-first_play.png) | 17.7 | first_play | open / waterhole_plains | Talk to Ranger Amara at Waterhole Camp on the Waterhole Plains. |
| [008-state_moyo_goes_home-2.png](008-state_moyo_goes_home-2.png) | 270.6 | state_moyo_goes_home-2 | open / riverbend_marsh | loaded "Moyo Goes Home: stage 2: Take Moyo to Elephant Pool in the Riverbend Marsh." (chain, tick 16204, open) |
| [009-act_1.png](009-act_1.png) | 273.2 | act_1 | open / riverbend_marsh | First Light: Your safari starts today. Talk to Ranger Amara at Waterhole Camp in Waterhole Plains for your first photo job. |
| [010-what_now.png](010-what_now.png) | 276.6 | what_now | open / riverbend_marsh | Elephant Pool \| 20 m \| STORY MISSION \| Step 2 of 3 \| Moyo Goes Home \| Take Moyo to Elephant Pool in the Riverbend Marsh. \| HOW \| Moyo follows you on foot and rides with you in a vehicle. Do not get too far ahead.  |
| [011-map.png](011-map.png) | 278.8 | map | open / riverbend_marsh | STORY MISSION \| Step 2 of 3 \| Moyo Goes Home \| Take Moyo to Elephant Pool in the Riverbend Marsh. \| HOW \| Moyo follows you on foot and rides with you in a vehicle. Do not get too far ahead. \| THENTalk to Ranger Tom |
| [012-pause_menu.png](012-pause_menu.png) | 280.8 | pause_menu | open / riverbend_marsh | Elephant Pool \| 20 m \| STORY MISSION \| Step 2 of 3 \| Moyo Goes Home \| Take Moyo to Elephant Pool in the Riverbend Marsh. \| HOW \| Moyo follows you on foot and rides with you in a vehicle. Do not get too far ahead.  |
| [013-quest_advanced.png](013-quest_advanced.png) | 293 | quest_advanced | open / riverbend_marsh | moyo_goes_home: Talk to Ranger Tomas in Ranger Post in the Riverbend Marsh. |
| [014-guide.png](014-guide.png) | 296.7 | guide | open / riverbend_marsh | Talk to Ranger Tomas in Ranger Post in the Riverbend Marsh. |
| [015-periodic.png](015-periodic.png) | 303.9 | periodic | open / riverbend_marsh | Talk to Ranger Tomas in Ranger Post in the Riverbend Marsh. |
| [016-state_birds_from_the_lookout-3.png](016-state_birds_from_the_lookout-3.png) | 150.4 | state_birds_from_the_lookout-3 | open / acacia_forest | loaded "Birds from the Lookout: stage 3: Talk to Zuri at Tall Grove in the Acacia Forest." (chain, tick 8987, open) |
| [017-district_acacia_forest.png](017-district_acacia_forest.png) | 153 | district_acacia_forest | open / acacia_forest | Talk to Zuri at Tall Grove in the Acacia Forest. |
| [018-vehicle_old_jeep.png](018-vehicle_old_jeep.png) | 172.9 | vehicle_old_jeep | open / acacia_forest | got in |
| [019-district_waterhole_plains.png](019-district_waterhole_plains.png) | 177.2 | district_waterhole_plains | open / acacia_forest | Talk to Zuri at Tall Grove in the Acacia Forest. |
| [020-periodic.png](020-periodic.png) | 183.3 | periodic | open / acacia_forest | Talk to Zuri at Tall Grove in the Acacia Forest. |
| [021-state_tall_necks_at_tall_grove-3.png](021-state_tall_necks_at_tall_grove-3.png) | 84.2 | state_tall_necks_at_tall_grove-3 | open / acacia_forest | loaded "Tall Necks at Tall Grove: stage 3: Use the Lion Rock Photo Blind on the Waterhole Plains." (chain, tick 5013, open) |
| [022-periodic.png](022-periodic.png) | 116.9 | periodic | open / acacia_forest | Use the Lion Rock Photo Blind on the Waterhole Plains. |
| [023-stuck_1.png](023-stuck_1.png) | 122.4 | stuck_1 | open / acacia_forest | Use the Lion Rock Photo Blind on the Waterhole Plains. \| 129.5 tiles from the marker |
| [024-state_eight_for_the_album-1.png](024-state_eight_for_the_album-1.png) | 454.3 | state_eight_for_the_album-1 | open / waterhole_plains | loaded "Eight for the Album: stage 1: Collect 2 Wildlife Photos on the Waterhole Plains (1 of 2)." (chain, tick 27216, open) |
| [025-quest_advanced.png](025-quest_advanced.png) | 467.4 | quest_advanced | open / waterhole_plains | eight_for_the_album: Bring 2 Wildlife Photos to Ranger Amara at Waterhole Camp on the Waterhole Plains (0 of 2). |
| [026-dialogue.png](026-dialogue.png) | 480.8 | dialogue | open / waterhole_plains | Editor Lena: New job, Nia: Sunset Album. Use the Lion Rock Photo Blind at the Lion Rock. You get Shillings and a new photo for your album. |
| [027-dialogue.png](027-dialogue.png) | 483.5 | dialogue | open / waterhole_plains | Editor Lena: The light there is best at golden hour. Go gently, the lions are watching. |
| [028-periodic.png](028-periodic.png) | 488.3 | periodic | open / waterhole_plains | Bring 2 Wildlife Photos to Ranger Amara at Waterhole Camp on the Waterhole Plains (0 of 2). |
| [029-quest_done.png](029-quest_done.png) | 494.9 | quest_done | open / waterhole_plains | eight_for_the_album: Eight for the Album |
| [030-call.png](030-call.png) | 496.6 | call | open / waterhole_plains | Amara says you are going for the cover. The light is perfect, Nia. |
| [031-dialogue.png](031-dialogue.png) | 498.4 | dialogue | open / waterhole_plains | Ranger Amara: The Valley Gate is open for you. Find the White Rhino, Nia. I want to know it still lives. |
| [032-state_the_trackers_rope-2.png](032-state_the_trackers_rope-2.png) | 348.7 | state_the_trackers_rope-2 | open / riverbend_marsh | loaded "The Tracker's Rope: stage 2: Reach Rhino Cave on the Red Cliffs." (chain, tick 20893, open) |
| [033-stuck_1.png](033-stuck_1.png) | 381.1 | stuck_1 | open / riverbend_marsh | Reach Rhino Cave on the Red Cliffs. \| 70 tiles from the marker |
| [034-periodic.png](034-periodic.png) | 385.9 | periodic | open / riverbend_marsh | Reach Rhino Cave on the Red Cliffs. |
| [035-state_crowned_eagle-2.png](035-state_crowned_eagle-2.png) | 379.7 | state_crowned_eagle-2 | open / red_cliffs | loaded "Photograph the Crowned Eagle: stage 2: Use the Eagle Ledge Photo Blind on the Red Cliffs." (chain, tick 22753, open) |
| [036-district_red_cliffs.png](036-district_red_cliffs.png) | 383.3 | district_red_cliffs | open / red_cliffs | Use the Eagle Ledge Photo Blind on the Red Cliffs. |
| [037-quest_advanced.png](037-quest_advanced.png) | 408.9 | quest_advanced | open / red_cliffs | crowned_eagle: Talk to Vance Holt at Eagle Ledge on the Red Cliffs and make your choice. |
| [038-periodic.png](038-periodic.png) | 413.3 | periodic | open / red_cliffs | Talk to Vance Holt at Eagle Ledge on the Red Cliffs and make your choice. |
| [039-dialogue.png](039-dialogue.png) | 420.4 | dialogue | open / red_cliffs | Vance Holt: One more thing. I want to come along to Hidden Valley. Will you take me? [Take Vance to Hidden Valley / Leave Vance at Red Cliffs] |
| [040-quest_done.png](040-quest_done.png) | 423.8 | quest_done | open / red_cliffs | crowned_eagle: Photograph the Crowned Eagle |
| [041-dialogue.png](041-dialogue.png) | 425.9 | dialogue | open / red_cliffs | Vance Holt: Ha! You won't regret it. My jeep is loud, though, so the rhino may spook twice. |
| [042-state_lions_at_lion_rock-3.png](042-state_lions_at_lion_rock-3.png) | 29.1 | state_lions_at_lion_rock-3 | open / acacia_forest | loaded "Lions at Lion Rock: stage 3: Talk to Ranger Amara at Waterhole Camp on the Waterhole Plains." (plan, tick 1719, open) |
| [043-dialogue.png](043-dialogue.png) | 61.4 | dialogue | open / waterhole_plains | Editor Lena: Nia, I pay Shillings for every photo. Take a photo of the buffalo herd at the waterhole for the Sunset Album. I want one perfect cover too. |
| [044-periodic.png](044-periodic.png) | 64.1 | periodic | open / waterhole_plains | Talk to Ranger Amara at Waterhole Camp on the Waterhole Plains. |
| [045-quest_done.png](045-quest_done.png) | 68.8 | quest_done | open / waterhole_plains | lions_at_lion_rock: Lions at Lion Rock |
| [046-call.png](046-call.png) | 70.8 | call | open / waterhole_plains | Lovely shot. Kito's Camp Shop is open now. Next I need giraffe photos at Tall Grove. |
| [047-dialogue.png](047-dialogue.png) | 73.3 | dialogue | open / waterhole_plains | Ranger Amara: Nia, first drive to Lion Rock and photograph the lions from the Photo Blind. Then come back to me at Waterhole Camp. Stay quiet. |
| [048-state_a3_sunset_album.png](048-state_a3_sunset_album.png) | 0.4 | state_a3_sunset_album | open / waterhole_plains | loaded "Sunset Album: mission start (derived)" (derived, tick 0, open) |
| [049-act_1.png](049-act_1.png) | 2.2 | act_1 | open / waterhole_plains | First Light: Your safari starts today. Talk to Ranger Amara at Waterhole Camp in Waterhole Plains for your first photo job. |
| [050-act_2.png](050-act_2.png) | 3.7 | act_2 | open / waterhole_plains | Night in the Marsh: Vance is after the White Rhino too. Go to Ranger Tomas at the Ranger Post in Riverbend Marsh and earn the rangers' trust. |
| [051-act_3.png](051-act_3.png) | 5.2 | act_3 | open / waterhole_plains | The Last Rhino: Vance has the rhino notes and a head start. Climb the Red Cliffs with Baraka and find the way to Hidden Valley first. |
| [052-quest_started.png](052-quest_started.png) | 7.8 | quest_started | open / waterhole_plains | a1_savanna_sprint: Race to checkpoint 1 of 5. |
| [053-mission_started.png](053-mission_started.png) | 10.2 | mission_started | open / waterhole_plains | Savanna Sprint: Race to checkpoint 1 of 5. |
| [054-periodic.png](054-periodic.png) | 32.5 | periodic | open / waterhole_plains | Race to the finish at Lion Rock. |
| [055-mission_failed.png](055-mission_failed.png) | 37.2 | mission_failed | open / waterhole_plains | Savanna Sprint: Mission failed: Time ran out. |
| [056-mission_failed_card.png](056-mission_failed_card.png) | 39.8 | mission_failed_card | open / waterhole_plains | Savanna Sprint: Time ran out. |
| [057-state_a1_savanna_sprint-1.png](057-state_a1_savanna_sprint-1.png) | 1.2 | state_a1_savanna_sprint-1 | open / waterhole_plains | loaded "Savanna Sprint: stage 1: Race to checkpoint 1 of 5." (derived, tick 31, open) |
| [058-vehicle_dune_buggy.png](058-vehicle_dune_buggy.png) | 6.3 | vehicle_dune_buggy | open / waterhole_plains | got in |
| [059-quest_advanced.png](059-quest_advanced.png) | 22.5 | quest_advanced | open / waterhole_plains | a1_savanna_sprint: Talk to Editor Lena at Waterhole Camp on the Waterhole Plains. |
| [060-vehicle_wrecked.png](060-vehicle_wrecked.png) | 33.1 | vehicle_wrecked | open / waterhole_plains | dune_buggy |
| [061-periodic.png](061-periodic.png) | 37.3 | periodic | open / waterhole_plains | Talk to Editor Lena at Waterhole Camp on the Waterhole Plains. |
| [062-state_the_cover_shot.png](062-state_the_cover_shot.png) | 461.3 | state_the_cover_shot | open / waterhole_plains | loaded "The Cover Shot: mission start (chain)" (chain, tick 27643, open) |
| [063-mission_passed.png](063-mission_passed.png) | 464.2 | mission_passed | open / waterhole_plains | Eight for the Album: Mission passed. You earned 120 Shillings. |
| [064-building.png](064-building.png) | 481.5 | building | int_kitos_camp_shop / waterhole_plains | went into a building |
| [065-area_int_kitos_camp_shop.png](065-area_int_kitos_camp_shop.png) | 484 | area_int_kitos_camp_shop | int_kitos_camp_shop / waterhole_plains | from open |
| [066-guide.png](066-guide.png) | 485.7 | guide | int_kitos_camp_shop / waterhole_plains | Go to the Valley Gate in the Hidden Valley. Leave Kito's Camp Shop. |
| [067-area_open.png](067-area_open.png) | 489.6 | area_open | open / waterhole_plains | from int_kitos_camp_shop |
| [068-guide.png](068-guide.png) | 491.4 | guide | open / waterhole_plains | Go to the Valley Gate in the Hidden Valley. Its entrance is on the Red Cliffs. |
| [069-periodic.png](069-periodic.png) | 493.8 | periodic | open / waterhole_plains | Go to the Valley Gate in the Hidden Valley. Its entrance is on the Red Cliffs. |

## Travel

| From | To | Tiles by route | How | Sim s | Ridden s | On foot s | Tiles/s | Crashes | Skids | Condition | Reached |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 112.4,166 | Elephant Pool | 23 | on foot | 13.8 | 0 | 10.3 | 1.7 | 0 | 0 |  | yes |
| 185.4,146.4 | Zuri | 17 | on foot | 291.8 | 0 | 5.5 | 0.1 | 0 | 0 |  | no |
| 186.6,66.1 | the chest | 25 | on foot | 12.6 | 0 | 8.7 | 2.0 | 0 | 0 |  | yes |
| 74,84.4 | the Eagle Ledge Photo Blind | 46 | on foot | 26.6 | 0 | 23.2 | 1.7 | 0 | 0 |  | yes |
| 189.5,65.5 | checkpoint 1 | 2 | on foot | 24 | 0 | -7.6 | 0.1 | 0 | 18 |  | no |
| 177.7,67.1 | Editor Lena | 13 | on foot | 429.5 | 0 | 7 | 0.0 | 0 | 0 |  | yes |
| 185.9,64.4 | the way to the Hidden Valley | 425 | on foot | 21.5 | 0 | 14.2 | 19.8 | 0 | 0 |  | no |
| 8,9.5 | the way out | 402 | on foot | 0.9 | 0 | 0 | 446.7 | 0 | 0 |  | no |

## Findings

| Type | What | When | Detail | Shot |
|---|---|---|---|---|
| hud | over-modal | first tick 16599, seen 3x | div.gx-ow-actchip[Act 2 of 3] "Act 2 of 3" is drawn over the open screen (div.gx-screen.gx-scrim "What now? H or Esc back to the game ) at 5 of 5 sample points @594,681 92x23 | 010-what_now.png |
| hud | truncated | first tick 29691, seen 11x | div.gx-cl-after "THENThe Cover Shot: Reach Rhino Wallow in the south of the H" is cut short with an ellipsis (308x50 in 308x34) @888,199 308x34 | 029-quest_done.png |
| hud | truncated | first tick 4131, seen 3x | div.gx-cl-after "THENTall Necks at Tall Grove: Talk to Ranger Amara at Waterh" is cut short with an ellipsis (308x50 in 308x34) @888,141 308x34 | 045-quest_done.png |
| stuck | episode 1 | sim 122.3s | open/acacia_forest at 238.6,160.3: "Use the Lion Rock Photo Blind on the Waterhole Plains." how "Stand next to it and press {interact}."; 129.5 tiles from the Lion Rock Photo Blind; tried follow the guide marker | 023-stuck_1.png |
| stuck | episode 1 | sim 381s | open/riverbend_marsh at 112.1,193.2: "Reach Rhino Cave on the Red Cliffs." how "Follow the route on the minimap to the marker."; 70 tiles from Rhino Cave; tried follow the guide marker | 033-stuck_1.png |
| injected | jump | sim 20.2s | start from moyo_goes_home-2.json: loaded "Moyo Goes Home: stage 2: Take Moyo to Elephant Pool in the Riverbend Marsh." (chain, tick 16204, open) |  |
| injected | jump | sim 313.2s | start from birds_from_the_lookout-3.json: loaded "Birds from the Lookout: stage 3: Talk to Zuri at Tall Grove in the Acacia Forest." (chain, tick 8987, open) |  |
| injected | jump | sim 193.9s | start from tall_necks_at_tall_grove-3.json: loaded "Tall Necks at Tall Grove: stage 3: Use the Lion Rock Photo Blind on the Waterhole Plains." (chain, tick 5013, open) |  |
| injected | jump | sim 126.6s | start from eight_for_the_album-1.json: loaded "Eight for the Album: stage 1: Collect 2 Wildlife Photos on the Waterhole Plains (1 of 2)." (chain, tick 27216, open) |  |
| injected | jump | sim 500.5s | start from the_trackers_rope-2.json: loaded "The Tracker's Rope: stage 2: Reach Rhino Cave on the Red Cliffs." (chain, tick 20893, open) |  |
| injected | jump | sim 392.8s | start from crowned_eagle-2.json: loaded "Photograph the Crowned Eagle: stage 2: Use the Eagle Ledge Photo Blind on the Red Cliffs." (chain, tick 22753, open) |  |
| injected | jump | sim 428.4s | start from lions_at_lion_rock-3.json: loaded "Lions at Lion Rock: stage 3: Talk to Ranger Amara at Waterhole Camp on the Waterhole Plains." (plan, tick 1719, open) |  |
| injected | jump | sim 75.4s | start from a3_sunset_album.json: loaded "Sunset Album: mission start (derived)" (derived, tick 0, open) |  |
| injected | jump | sim 42.2s | start from a1_savanna_sprint-1.json: loaded "Savanna Sprint: stage 1: Race to checkpoint 1 of 5." (derived, tick 31, open) |  |
| injected | jump | sim 44.5s | start from the_cover_shot.json: loaded "The Cover Shot: mission start (chain)" (chain, tick 27643, open) |  |

## Totals

- Sim time played: 441 s (7.4 min); wall time 14.3 min
- Got without injection: the whole run (9 quests done)
- Ending reached: no
- Events seen: vehicle 51, shake 34, player_hurt 26, hit 22, crash 20, spawn 20, hitstop 20, flash 20, dialogue 17, lesson 15, ambience 9, say 9, toast 9, race 9, tell 8, quest 8, move_fx 8, hint 7, discover 7, attack 7, object 6, act 4, mission 4, destruct 4, pickup 3, clock 2, call 2, building 2, area 2, banner 1, explosion 1, money 1, save 1
