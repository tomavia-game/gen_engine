# Live playthrough: Golden Hour Safari

- Page: http://127.0.0.1:5407/player.html (game )
- View: top, open world (city); renderer 3d; camera game default; size 1280x720 (played at 640x360)
- Key bindings (player): ArrowUp pressed as KeyW, ArrowDown pressed as KeyS, ArrowLeft pressed as KeyA, ArrowRight pressed as KeyD, Space pressed as ShiftLeft, ShiftRight pressed as ShiftLeft, @exit pressed as KeyE, @handbrake pressed as ShiftLeft, @horn pressed as KeyG
- Mode: tour; started from study-runs/f/savanna-lens/states/birds_from_the_lookout-1.json,study-runs/f/savanna-lens/states/crowned_eagle-1.json,study-runs/f/savanna-lens/states/moyo_goes_home.json,study-runs/f/savanna-lens/states/owls_at_night_camp-1.json,study-runs/f/savanna-lens/states/the_rhino_cave.json,study-runs/f/savanna-lens/states/the_cover_shot-1.json,study-runs/f/savanna-lens/states/tall_necks_at_tall_grove-2.json,study-runs/f/savanna-lens/states/eight_for_the_album.json,study-runs/f/savanna-lens/states/lions_at_lion_rock-1.json,study-runs/f/savanna-lens/states/the_trackers_rope-1.json,study-runs/f/savanna-lens/states/a1_savanna_sprint.json,study-runs/f/savanna-lens/states/a3_sunset_album.json; started 2026-12-24T01:38:02.816Z
- Played 110 sim seconds in 4.4 wall minutes (0.42 sim s per wall s) over 7 saved state(s)
- Sizes: played at 640x360, resized to 1280x720 for each screenshot and its DOM pass (60 resizes, 11 did not settle in time)
  - Playing at 640x360: 2.34 wall min, 91 sim s, 9.44 frames/s, 38.92 sim s per wall min
  - Shooting at 1280x720: 2.05 wall min, 42.5 sim s, 4.45 frames/s, 20.76 sim s per wall min
  - Overall: 30.41 sim s per wall min
- Frame rate at the beats (the page's 2 s window, mixed sizes when playing smaller): median 6.2 fps (min 1.4, max 15.9); software WebGL, so judge durations by sim time
- Quest stages passed: 2; open: tall_necks_at_tall_grove at step 2 of 4 (0/1: Drive to Tall Grove in the Acacia Forest. Get in a car first.)
- Quests done: 1; no injected jump
- Ending: won at sim 69.3s (with 7 injected jump(s))
- End card (won, sim 555.4s): "STORY MISSION \| Step 2 of 4 \| Tall Necks at Tall Grove \| Drive to Tall Grove in the Acacia Forest. Get in a car first. \| Do not wreck your vehicle \| NEXT \| Get in the Old Jeep at Waterhole Camp on the Waterhole Plains. \| The drive to Tall Grove in the Acacia Forest needs a car. \| HOW \| Walk"; the game's end text: "You photographed the White Rhino at Rhino Wallow with Vance at your side. The cover shows both your names, and Vance now drives slowly on the savanna."
- Deaths: 0 (by the sim's death event); hazard touches put back on safe ground: 0; stuck points: 0; injected jumps: 7; screenshots: 30
- Errors: 0 console/page errors; 0 failed requests; 1 distinct HUD findings

## Saved states played

| State | Mission | Sim s played | Mission passed | Injected jumps | Result | Loaded |
|---|---|---|---|---|---|---|
| birds_from_the_lookout-1.json | birds_from_the_lookout | 17.2 | no | 0 | time | loaded "Birds from the Lookout: stage 1: Reach the Lookout Tower in the Acacia Forest." (chain, tick 8427, open) |
| crowned_eagle-1.json | crowned_eagle | 18.4 | no | 0 | time | loaded "Photograph the Crowned Eagle: stage 1: Pick up the Golden Feather on the Red Cliffs (0 of 2)." (chain, tick 2195 |
| moyo_goes_home.json | - | 18.3 | no | 0 | time | loaded "Moyo Goes Home: mission start (chain)" (chain, tick 12372, open) |
| owls_at_night_camp-1.json | owls_at_night_camp | 18.8 | no | 0 | time | loaded "Owls at Night Camp: stage 1: Drive to Night Camp in the Riverbend Marsh. Get in a vehicle first." (chain, tick 1 |
| the_rhino_cave.json | - | 16.9 | no | 0 | time | loaded "Find the Rhino Map: mission start (chain)" (chain, tick 23175, open) |
| the_cover_shot-1.json | the_cover_shot | 8.2 | yes | 0 | passed | loaded "The Cover Shot: stage 1: Reach Rhino Wallow in the south of the Hidden Valley." (chain, tick 32908, hidden_valle |
| tall_necks_at_tall_grove-2.json | tall_necks_at_tall_grove | 11.8 | no | 0 | gave up | loaded "Tall Necks at Tall Grove: stage 2: Drive to Tall Grove in the Acacia Forest. Get in a car first." (chain, tick 3 |

## Run

| Shot | Sim s | Beat | Area | Guide / note |
|---|---|---|---|---|
| [001-page.png](001-page.png) | 0.2 | page | open / waterhole_plains | gen_engine player |
| [002-title.png](002-title.png) | 4.6 | title | open / waterhole_plains | Golden Hour Safari \| Drive your old jeep across the savanna and photograph wild animals for the magazine cover. \| YOUR GOAL \| Use the Lion Rock Photo Blind at the Lion Rock and take the cover photo of the White Rhino. |
| [003-intro_1.png](003-intro_1.png) | 7.1 | intro_1 | open / waterhole_plains | Take the cover photo of the White Rhino to win Editor Lena's magazine spread. \| Press \| Enter \| to continue \| Skip \| Esc |
| [004-intro_2.png](004-intro_2.png) | 9.4 | intro_2 | open / waterhole_plains | Start in Waterhole Plains. Talk to Ranger Amara at the Waterhole Camp. \| Press \| Enter \| to continue \| Skip \| Esc |
| [005-intro_3.png](005-intro_3.png) | 11.8 | intro_3 | open / waterhole_plains | Each animal you photograph brings you closer to the 8 Wildlife Photos you need. \| Press \| Enter \| to start \| Skip \| Esc |
| [006-briefing.png](006-briefing.png) | 14.3 | briefing | open / waterhole_plains | Ranger Amara \| NEXT \| Talk to Ranger Amara at Waterhole Camp on the Waterhole Plains. \| Ranger Amara offers Lions at Lion Rock. \| HOW \| Walk up to Ranger Amara and press \| E \| . \| THENLions at Lion Rock: Drive to |
| [007-first_play.png](007-first_play.png) | 17.6 | first_play | open / waterhole_plains | Talk to Ranger Amara at Waterhole Camp on the Waterhole Plains. |
| [008-state_birds_from_the_lookout-1.png](008-state_birds_from_the_lookout-1.png) | 141 | state_birds_from_the_lookout-1 | open / acacia_forest | loaded "Birds from the Lookout: stage 1: Reach the Lookout Tower in the Acacia Forest." (chain, tick 8427, open) |
| [009-act_1.png](009-act_1.png) | 142.9 | act_1 | open / acacia_forest | First Light: Your safari starts today. Talk to Ranger Amara at Waterhole Camp in Waterhole Plains for your first photo job. |
| [010-what_now.png](010-what_now.png) | 144.5 | what_now | open / acacia_forest | the Lookout Tower \| 60 m \| STORY MISSION \| Step 1 of 3 \| Birds from the Lookout \| Reach the Lookout Tower in the Acacia Forest. \| HOW \| Follow the route on the minimap to the marker. Press \| E \| beside a vehicle |
| [011-map.png](011-map.png) | 146.6 | map | open / acacia_forest | STORY MISSION \| Step 1 of 3 \| Birds from the Lookout \| Reach the Lookout Tower in the Acacia Forest. \| HOW \| Follow the route on the minimap to the marker. Press \| E \| beside a vehicle to get in and get there fast |
| [012-pause_menu.png](012-pause_menu.png) | 148.6 | pause_menu | open / acacia_forest | the Lookout Tower \| 60 m \| STORY MISSION \| Step 1 of 3 \| Birds from the Lookout \| Reach the Lookout Tower in the Acacia Forest. \| HOW \| Follow the route on the minimap to the marker. Press \| E \| beside a vehicle |
| [013-state_crowned_eagle-1.png](013-state_crowned_eagle-1.png) | 366.5 | state_crowned_eagle-1 | open / red_cliffs | loaded "Photograph the Crowned Eagle: stage 1: Pick up the Golden Feather on the Red Cliffs (0 of 2)." (chain, tick 21956, open) |
| [014-district_red_cliffs.png](014-district_red_cliffs.png) | 370 | district_red_cliffs | open / red_cliffs | Pick up the Golden Feather on the Red Cliffs (0 of 2). |
| [015-vehicle_ranger_truck.png](015-vehicle_ranger_truck.png) | 379.9 | vehicle_ranger_truck | open / red_cliffs | got in |
| [016-state_moyo_goes_home.png](016-state_moyo_goes_home.png) | 206.8 | state_moyo_goes_home | open / riverbend_marsh | loaded "Moyo Goes Home: mission start (chain)" (chain, tick 12372, open) |
| [017-district_riverbend_marsh.png](017-district_riverbend_marsh.png) | 209.5 | district_riverbend_marsh | open / riverbend_marsh | Talk to Ranger Amara at Waterhole Camp on the Waterhole Plains. |
| [018-state_owls_at_night_camp-1.png](018-state_owls_at_night_camp-1.png) | 172.1 | state_owls_at_night_camp-1 | open / acacia_forest | loaded "Owls at Night Camp: stage 1: Drive to Night Camp in the Riverbend Marsh. Get in a vehicle first." (chain, tick 10284, open) |
| [019-call.png](019-call.png) | 179.8 | call | open / acacia_forest | The marsh is dark at night, dear Nia. Your Headlamp will help. |
| [020-state_the_rhino_cave.png](020-state_the_rhino_cave.png) | 386.6 | state_the_rhino_cave | open / red_cliffs | loaded "Find the Rhino Map: mission start (chain)" (chain, tick 23175, open) |
| [021-mission_passed.png](021-mission_passed.png) | 389.6 | mission_passed | open / red_cliffs | Photograph the Crowned Eagle: Mission passed. You earned 250 Shillings. |
| [022-call.png](022-call.png) | 391.9 | call | open / red_cliffs | Fine shot. Come to Rhino Cave next. The old map is inside. |
| [023-state_the_cover_shot-1.png](023-state_the_cover_shot-1.png) | 549.1 | state_the_cover_shot-1 | hidden_valley | loaded "The Cover Shot: stage 1: Reach Rhino Wallow in the south of the Hidden Valley." (chain, tick 32908, hidden_valley) |
| [024-district_hidden_valley.png](024-district_hidden_valley.png) | 552 | district_hidden_valley | hidden_valley | Reach Rhino Wallow in the south of the Hidden Valley. |
| [025-segment_done.png](025-segment_done.png) | 555.6 | segment_done | hidden_valley | the_cover_shot passed |
| [026-state_tall_necks_at_tall_grove-2.png](026-state_tall_necks_at_tall_grove-2.png) | 59.8 | state_tall_necks_at_tall_grove-2 | open / waterhole_plains | loaded "Tall Necks at Tall Grove: stage 2: Drive to Tall Grove in the Acacia Forest. Get in a car first." (chain, tick 3554, open) |
| [027-quest_advanced.png](027-quest_advanced.png) | 61.5 | quest_advanced | open / waterhole_plains | the_cover_shot: Use the Lion Rock Photo Blind at the Lion Rock. |
| [028-quest_done.png](028-quest_done.png) | 63.8 | quest_done | open / waterhole_plains | the_cover_shot: The Cover Shot |
| [029-district_waterhole_plains.png](029-district_waterhole_plains.png) | 65.6 | district_waterhole_plains | open / waterhole_plains | Get in the Old Jeep at Waterhole Camp on the Waterhole Plains. |
| [030-ending_won.png](030-ending_won.png) | 69.3 | ending_won | open / waterhole_plains | STORY MISSION \| Step 2 of 4 \| Tall Necks at Tall Grove \| Drive to Tall Grove in the Acacia Forest. Get in a car first. \| Do not wreck your vehicle \| NEXT \| Get in the Old Jeep at Waterhole Camp on the Waterhole Pla |

## Travel

| From | To | Tiles by route | How | Sim s | Ridden s | On foot s | Tiles/s | Crashes | Skids | Condition | Reached |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 232.3,118.8 | the Lookout Tower | 64 | on foot | 223.5 | 0 | 7.5 | 0.3 | 0 | 0 |  | no |
| 237.8,125 | the Old Jeep | 61 | on foot | 219.3 | 0 | 14.8 | 0.3 | 0 | 0 |  | no |
| 107,57.6 | Baraka | 116 | on foot | 159.8 | 0 | 7.9 | 0.7 | 0 | 0 |  | no |

## Findings

| Type | What | When | Detail | Shot |
|---|---|---|---|---|
| hud | over-modal | first tick 8668, seen 3x | div.gx-ow-actchip[Act 1 of 3] "Act 1 of 3" is drawn over the open screen (div.gx-screen.gx-scrim "What now? H or Esc back to the game ) at 5 of 5 sample points @595,681 89x23 | 010-what_now.png |
| injected | jump | sim 20.1s | start from birds_from_the_lookout-1.json: loaded "Birds from the Lookout: stage 1: Reach the Lookout Tower in the Acacia Forest." (chain, tick 8427, open) |  |
| injected | jump | sim 158.2s | start from crowned_eagle-1.json: loaded "Photograph the Crowned Eagle: stage 1: Pick up the Golden Feather on the Red Cliffs (0 of 2)." (chain, tick 21956, open) |  |
| injected | jump | sim 384.9s | start from moyo_goes_home.json: loaded "Moyo Goes Home: mission start (chain)" (chain, tick 12372, open) |  |
| injected | jump | sim 225s | start from owls_at_night_camp-1.json: loaded "Owls at Night Camp: stage 1: Drive to Night Camp in the Riverbend Marsh. Get in a vehicle first." (chain, tick 10284, open) |  |
| injected | jump | sim 190.9s | start from the_rhino_cave.json: loaded "Find the Rhino Map: mission start (chain)" (chain, tick 23175, open) |  |
| injected | jump | sim 403.5s | start from the_cover_shot-1.json: loaded "The Cover Shot: stage 1: Reach Rhino Wallow in the south of the Hidden Valley." (chain, tick 32908, hidden_valley) |  |
| injected | jump | sim 557.3s | start from tall_necks_at_tall_grove-2.json: loaded "Tall Necks at Tall Grove: stage 2: Drive to Tall Grove in the Acacia Forest. Get in a car first." (chain, tick 3554, open) |  |

## Totals

- Sim time played: 110 s (1.8 min); wall time 4.4 min
- Got without injection: the whole run (1 quests done)
- Ending reached: won, with injected jumps
- Events seen: spawn 3, ambience 2, dialogue 2, banner 2, say 2, vehicle 2, call 2, quest 2, hint 1, act 1, lesson 1, crash 1, hit 1, pickup 1, money 1, rep 1, mission 1, save 1, end 1
