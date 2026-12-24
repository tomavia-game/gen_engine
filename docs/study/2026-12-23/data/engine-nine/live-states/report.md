# Live playthrough: Engine Nine

- Page: http://127.0.0.1:5403/player.html (game )
- View: top, open world (city); renderer 3d; camera game default; size 1280x720 (played at 640x360)
- Key bindings (player): ArrowUp pressed as KeyW, ArrowDown pressed as KeyS, ArrowLeft pressed as KeyA, ArrowRight pressed as KeyD, Space pressed as ShiftLeft, ShiftRight pressed as ShiftLeft, @exit pressed as KeyE, @handbrake pressed as ShiftLeft, @horn pressed as KeyG
- Mode: tour; started from study-runs/f/engine-nine/states/bakery_blaze-1.json,study-runs/f/engine-nine/states/bakery_blaze-2.json,study-runs/f/engine-nine/states/refinery_blaze-4.json,study-runs/f/engine-nine/states/roof_at_maple_school-3.json,study-runs/f/engine-nine/states/flares_at_the_diner-1.json,study-runs/f/engine-nine/states/van_chase-1.json,study-runs/f/engine-nine/states/sky_tower_inferno-2.json,study-runs/f/engine-nine/states/drums_on_the_piers-2.json,study-runs/f/engine-nine/states/pier_six_hideout-2.json,study-runs/f/engine-nine/states/refinery_blaze-1.json,study-runs/f/engine-nine/states/the_lookout-2.json,study-runs/f/engine-nine/states/tanks_for_city_hall-3.json; started 2026-12-24T01:58:57.863Z
- Played 607 sim seconds in 20.3 wall minutes (0.50 sim s per wall s) over 12 saved state(s)
- Sizes: played at 640x360, resized to 1280x720 for each screenshot and its DOM pass (182 resizes, 50 did not settle in time)
  - Playing at 640x360: 12.62 wall min, 494.1 sim s, 8.41 frames/s, 39.15 sim s per wall min
  - Shooting at 1280x720: 7.72 wall min, 137.2 sim s, 3.69 frames/s, 17.78 sim s per wall min
  - Overall: 31.04 sim s per wall min
- Frame rate at the beats (the page's 2 s window, mixed sizes when playing smaller): median 7.9 fps (min 1, max 20.8); software WebGL, so judge durations by sim time
- Quest stages passed: 2
- Quests done: 6; no injected jump
- Ending: not reached
- Deaths: 7 (by the sim's death event); hazard touches put back on safe ground: 1; stuck points: 2; injected jumps: 12; screenshots: 91
- Boss touch: vex: could not reach its body within 6 s (stopped 11.15 tiles away) (55 -> 55)
- Errors: 0 console/page errors; 0 failed requests; 2 distinct HUD findings

## Saved states played

| State | Mission | Sim s played | Mission passed | Injected jumps | Result | Loaded |
|---|---|---|---|---|---|---|
| bakery_blaze-1.json | bakery_blaze | 48.1 | no | 0 | time | loaded "Bakery Blaze: stage 1: Drive to the Old Bakery in Lantern Row. Get in a vehicle first." (plan, tick 4, open) |
| bakery_blaze-2.json | bakery_blaze | 59.3 | no | 0 | time | loaded "Bakery Blaze: stage 2: Defeat a Blaze Nest in Maple Heights." (plan, tick 214, open) |
| refinery_blaze-4.json | refinery_blaze | 48.6 | no | 0 | time | loaded "Refinery Blaze: stage 4: Defeat Vex in Harbor Refinery." (chain, tick 60832, harbor_refinery) |
| roof_at_maple_school-3.json | roof_at_maple_school | 55 | no | 0 | time | loaded "Roof at Maple School: stage 3: Defeat 4 Ember Imps in Lantern Row (0 of 4)." (chain, tick 3751, open) |
| flares_at_the_diner-1.json | flares_at_the_diner | 48.6 | no | 0 | time | loaded "Flares at the Diner: stage 1: Defeat 3 Flare Tossers in Lantern Row (0 of 3)." (chain, tick 7418, open) |
| van_chase-1.json | van_chase | 48.5 | no | 0 | time | loaded "Van Chase: stage 1: Wreck Vex's Van before it reaches City Hall in the Glass Mile." (chain, tick 12600, open) |
| sky_tower_inferno-2.json | sky_tower_inferno | 49 | no | 0 | time | loaded "Sky Tower Inferno: stage 2: Defeat 4 Spark Swarms in the Glass Mile (0 of 4)." (chain, tick 22421, open) |
| drums_on_the_piers-2.json | drums_on_the_piers | 47.8 | no | 0 | time | loaded "Drums on the Piers: stage 2: Defeat every enemy at the Gull Docks (23 left)." (chain, tick 30773, open) |
| pier_six_hideout-2.json | pier_six_hideout | 48 | no | 0 | time | loaded "Pier Six Hideout: stage 2: Defeat 4 Ember Imps at the Gull Docks (0 of 4)." (chain, tick 43248, open) |
| refinery_blaze-1.json | refinery_blaze | 48.1 | no | 0 | time | loaded "Refinery Blaze: stage 1: Drive to the Refinery Gate at the Gull Docks. Get in a vehicle first." (chain, tick 481 |
| the_lookout-2.json | the_lookout | 47.1 | no | 0 | time | loaded "The Lookout: stage 2: Reach the Water Tower in Maple Heights. Leave Corner Diner." (chain, tick 11074, int_corne |
| tanks_for_city_hall-3.json | tanks_for_city_hall | 58.6 | yes | 0 | time | loaded "Tanks for City Hall: stage 3: Bring 4 Water Tanks to Mayor June at City Hall in the Glass Mile (0 of 4)." (chain |

## Run

| Shot | Sim s | Beat | Area | Guide / note |
|---|---|---|---|---|
| [001-page.png](001-page.png) | 0.2 | page | open / lantern_row | gen_engine player |
| [002-title.png](002-title.png) | 4.5 | title | open / lantern_row | Engine Nine \| Drive Engine Nine across the city, spray down fire creatures and rescue people before the roofs fall. \| YOUR GOAL \| Defeat Vex in Harbor Refinery and stop the fires burning across the city. \| Press \| E |
| [003-intro_1.png](003-intro_1.png) | 6.9 | intro_1 | open / lantern_row | Start in Lantern Row. Talk to Captain Rosa at the Firehouse Nine. \| Press \| Enter \| to continue \| Skip \| Esc |
| [004-intro_2.png](004-intro_2.png) | 9.3 | intro_2 | open / lantern_row | Every fire you put out keeps someone from being trapped. \| Press \| Enter \| to start \| Skip \| Esc |
| [005-briefing.png](005-briefing.png) | 11.7 | briefing | open / lantern_row | Captain Rosa \| NEXT \| Talk to Captain Rosa at Firehouse Nine in Lantern Row. \| Captain Rosa offers Bakery Blaze. \| HOW \| Walk up to Captain Rosa and press \| E \| . \| THENBakery Blaze: Drive to the Old Bakery in La |
| [006-first_play.png](006-first_play.png) | 14.7 | first_play | open / lantern_row | Talk to Captain Rosa at Firehouse Nine in Lantern Row. |
| [007-state_bakery_blaze-1.png](007-state_bakery_blaze-1.png) | 0.7 | state_bakery_blaze-1 | open / lantern_row | loaded "Bakery Blaze: stage 1: Drive to the Old Bakery in Lantern Row. Get in a vehicle first." (plan, tick 4, open) |
| [008-act_1.png](008-act_1.png) | 3.3 | act_1 | open / lantern_row | First Alarm: You are the newest firefighter at Firehouse Nine. Earn your place by putting out fires in Lantern Row and Maple Heights for Captain Rosa. |
| [009-vehicle_engine_nine.png](009-vehicle_engine_nine.png) | 11.7 | vehicle_engine_nine | open / lantern_row | got in |
| [010-guide.png](010-guide.png) | 13.9 | guide | open / lantern_row | Drive to the Old Bakery in Lantern Row. |
| [011-quest_advanced.png](011-quest_advanced.png) | 20.5 | quest_advanced | open / lantern_row | bakery_blaze: Defeat a Blaze Nest in Maple Heights. |
| [012-what_now.png](012-what_now.png) | 22.2 | what_now | open / lantern_row | a Blaze Nest \| 80 m \| STORY MISSION \| Step 2 of 4 \| Bakery Blaze \| Defeat a Blaze Nest in Maple Heights. \| HOW \| Aim at it and press \| J \| to fire. Keep moving with \| WASD \| so you are hard to hit. \| THENTake |
| [013-periodic.png](013-periodic.png) | 26.3 | periodic | open / lantern_row | Defeat a Blaze Nest in Maple Heights. |
| [014-map.png](014-map.png) | 41.8 | map | open / lantern_row | STORY MISSION \| Step 2 of 4 \| Bakery Blaze \| Defeat a Blaze Nest in Maple Heights. \| HOW \| Aim at it and press \| J \| to fire. Keep moving with \| WASD \| so you are hard to hit. \| THENGo back for Pip. \| Act 1 of |
| [015-state_bakery_blaze-2.png](015-state_bakery_blaze-2.png) | 4.3 | state_bakery_blaze-2 | open / lantern_row | loaded "Bakery Blaze: stage 2: Defeat a Blaze Nest in Maple Heights." (plan, tick 214, open) |
| [016-periodic.png](016-periodic.png) | 26.9 | periodic | open / lantern_row | Defeat a Blaze Nest in Maple Heights. |
| [017-district_maple_heights.png](017-district_maple_heights.png) | 37.7 | district_maple_heights | open / maple_heights | Defeat a Blaze Nest in Maple Heights. |
| [018-periodic.png](018-periodic.png) | 50.1 | periodic | open / maple_heights | Defeat a Blaze Nest in Maple Heights. |
| [019-wanted.png](019-wanted.png) | 53.1 | wanted | open / lantern_row | 1 star(s) |
| [020-busted.png](020-busted.png) | 55.3 | busted | open / lantern_row | Defeat a Blaze Nest in Maple Heights. |
| [021-hazard.png](021-hazard.png) | 58.1 | hazard | open / lantern_row | put back on safe ground at 171.5,63.5 (was at 189.6,137.3), health 100/100 |
| [022-weapon_wheel.png](022-weapon_wheel.png) | 61.7 | weapon_wheel | open / lantern_row | STORY MISSION \| Step 2 of 4 \| Bakery Blaze \| Defeat a Blaze Nest in Maple Heights. \| HOW \| Aim at it and press \| J \| to fire. Keep moving with \| WASD \| so you are hard to hit. \| THENGo back for Pip. \| Act 1 of |
| [023-state_refinery_blaze-4.png](023-state_refinery_blaze-4.png) | 1014.5 | state_refinery_blaze-4 | harbor_refinery | loaded "Refinery Blaze: stage 4: Defeat Vex in Harbor Refinery." (chain, tick 60832, harbor_refinery) |
| [024-district_harbor_refinery.png](024-district_harbor_refinery.png) | 1016.9 | district_harbor_refinery | harbor_refinery | Defeat Vex in Harbor Refinery. |
| [025-pause_menu.png](025-pause_menu.png) | 1019.1 | pause_menu | harbor_refinery | Vex \| 20 m \| FINAL MISSION \| Step 4 of 4 \| Refinery Blaze \| Defeat Vex in Harbor Refinery. \| HOW \| Aim at it and press \| J \| to fire. Keep moving with \| WASD \| so you are hard to hit. \| THENThat finishes Refi |
| [026-boss_vex.png](026-boss_vex.png) | 1023.3 | boss_vex | harbor_refinery | I'm Vex, and tonight the whole city watches the Refinery burn. Dodge my fireballs by running sideways! |
| [027-boss_touch_vex.png](027-boss_touch_vex.png) | 1028.7 | boss_touch_vex | harbor_refinery | could not reach its body within 6 s (stopped 11.15 tiles away): health 55 -> 55, 0 hit(s) for 0 while touching, 6.15 s after the intro |
| [028-periodic.png](028-periodic.png) | 1039.3 | periodic | harbor_refinery | Defeat Vex in Harbor Refinery. |
| [029-death.png](029-death.png) | 1057.1 | death | harbor_refinery | Vex's fire overwhelmed you in Harbor Refinery. Soak the Blaze Nests first, then fight Vex, and try again. It cost you 89 Coins. |
| [030-periodic.png](030-periodic.png) | 1060.9 | periodic | harbor_refinery | Defeat Vex in Harbor Refinery. |
| [031-state_roof_at_maple_school-3.png](031-state_roof_at_maple_school-3.png) | 63.1 | state_roof_at_maple_school-3 | open / maple_heights | loaded "Roof at Maple School: stage 3: Defeat 4 Ember Imps in Lantern Row (0 of 4)." (chain, tick 3751, open) |
| [032-periodic.png](032-periodic.png) | 87.6 | periodic | open / lantern_row | Defeat 4 Ember Imps in Lantern Row (0 of 4). |
| [033-vehicle_courier_scooter.png](033-vehicle_courier_scooter.png) | 105 | vehicle_courier_scooter | open / lantern_row | got in |
| [034-stuck_1.png](034-stuck_1.png) | 110.4 | stuck_1 | open / lantern_row | Defeat 4 Ember Imps in Lantern Row (0 of 4). \| 77.8 tiles from the marker |
| [035-periodic.png](035-periodic.png) | 115.4 | periodic | open / lantern_row | Defeat 4 Ember Imps in Lantern Row (0 of 4). |
| [036-state_flares_at_the_diner-1.png](036-state_flares_at_the_diner-1.png) | 124.3 | state_flares_at_the_diner-1 | open / lantern_row | loaded "Flares at the Diner: stage 1: Defeat 3 Flare Tossers in Lantern Row (0 of 3)." (chain, tick 7418, open) |
| [037-dialogue.png](037-dialogue.png) | 130.5 | dialogue | open / lantern_row | Captain Rosa: Flare Tossers are burning the Corner Diner in Maple Heights. Defeat 3 of them, then defeat the Blaze Nest in Lantern Row. You get Coins. |
| [038-vehicle_patrol_cruiser.png](038-vehicle_patrol_cruiser.png) | 134.9 | vehicle_patrol_cruiser | open / lantern_row | got in |
| [039-death.png](039-death.png) | 145.8 | death | open / lantern_row | A Flare Tosser caught you in a blast in Lantern Row. Step out of the marked ground before it goes off. It cost you 8 Coins. |
| [040-periodic.png](040-periodic.png) | 148.8 | periodic | open / lantern_row | Defeat 3 Flare Tossers in Maple Heights (0 of 3). |
| [041-guide.png](041-guide.png) | 150.7 | guide | open / lantern_row | Defeat 3 Flare Tossers in Maple Heights (0 of 3). |
| [042-state_van_chase-1.png](042-state_van_chase-1.png) | 210.6 | state_van_chase-1 | open / lantern_row | loaded "Van Chase: stage 1: Wreck Vex's Van before it reaches City Hall in the Glass Mile." (chain, tick 12600, open) |
| [043-call.png](043-call.png) | 218.5 | call | open / lantern_row | Catch me if you can, hero. Everyone is watching. |
| [044-building.png](044-building.png) | 230.1 | building | int_b103 / lantern_row | went into a building |
| [045-area_int_b103.png](045-area_int_b103.png) | 232.3 | area_int_b103 | int_b103 / lantern_row | from open |
| [046-guide.png](046-guide.png) | 234.8 | guide | int_b103 / lantern_row | Wreck Vex's Van before it reaches City Hall in the Glass Mile. Go back outside. |
| [047-periodic.png](047-periodic.png) | 238.1 | periodic | int_b103 / lantern_row | Wreck Vex's Van before it reaches City Hall in the Glass Mile. Go back outside. |
| [048-mission_failed.png](048-mission_failed.png) | 240.8 | mission_failed | int_b103 / lantern_row | Van Chase: Mission failed: Time ran out. |
| [049-mission_failed_card.png](049-mission_failed_card.png) | 242.4 | mission_failed_card | int_b103 / lantern_row | Van Chase: Time ran out. |
| [050-mission_retry.png](050-mission_retry.png) | 245 | mission_retry | open / lantern_row | Van Chase: Wreck Vex's Van before it reaches City Hall in the Glass Mile. Go back outside. |
| [051-area_open.png](051-area_open.png) | 247.4 | area_open | open / lantern_row | from int_b103 |
| [052-building.png](052-building.png) | 255.9 | building | int_b103 / lantern_row | went into a building |
| [053-guide.png](053-guide.png) | 257.6 | guide | int_b103 / lantern_row | Wreck Vex's Van before it reaches City Hall in the Glass Mile. Go back outside. |
| [054-state_sky_tower_inferno-2.png](054-state_sky_tower_inferno-2.png) | 374.2 | state_sky_tower_inferno-2 | open / glass_mile | loaded "Sky Tower Inferno: stage 2: Defeat 4 Spark Swarms in the Glass Mile (0 of 4)." (chain, tick 22421, open) |
| [055-district_glass_mile.png](055-district_glass_mile.png) | 377.6 | district_glass_mile | open / glass_mile | Defeat 4 Spark Swarms in the Glass Mile (0 of 4). |
| [056-periodic.png](056-periodic.png) | 397.5 | periodic | open / glass_mile | Defeat 4 Spark Swarms in the Glass Mile (0 of 4). |
| [057-periodic.png](057-periodic.png) | 420.1 | periodic | open / glass_mile | Defeat 4 Spark Swarms in the Glass Mile (1 of 4). |
| [058-death.png](058-death.png) | 421.6 | death | open / glass_mile | A Spark Swarm knocked you down in the Glass Mile. Keep out of its reach and strike between its attacks. Fight one enemy at a time where you can. It cost you 23 Coins. |
| [059-state_drums_on_the_piers-2.png](059-state_drums_on_the_piers-2.png) | 513.5 | state_drums_on_the_piers-2 | open / gull_docks | loaded "Drums on the Piers: stage 2: Defeat every enemy at the Gull Docks (23 left)." (chain, tick 30773, open) |
| [060-district_gull_docks.png](060-district_gull_docks.png) | 516.1 | district_gull_docks | open / gull_docks | Defeat every enemy at the Gull Docks (23 left). |
| [061-guide.png](061-guide.png) | 520.2 | guide | open / glass_mile | Defeat every enemy at the Gull Docks. |
| [062-periodic.png](062-periodic.png) | 537.5 | periodic | open / glass_mile | Defeat every enemy at the Gull Docks. |
| [063-stuck_1.png](063-stuck_1.png) | 551.6 | stuck_1 | open / glass_mile | Defeat every enemy at the Gull Docks. \| 59.3 tiles from the marker |
| [064-vehicle_wrecked.png](064-vehicle_wrecked.png) | 558.7 | vehicle_wrecked | open / glass_mile | courier_scooter |
| [065-state_pier_six_hideout-2.png](065-state_pier_six_hideout-2.png) | 721.5 | state_pier_six_hideout-2 | open / gull_docks | loaded "Pier Six Hideout: stage 2: Defeat 4 Ember Imps at the Gull Docks (0 of 4)." (chain, tick 43248, open) |
| [066-call.png](066-call.png) | 724.2 | call | open / gull_docks | Like my pier, Sam? Enjoy it. The refinery is my real show. |
| [067-vehicle_wrecked.png](067-vehicle_wrecked.png) | 753.1 | vehicle_wrecked | open / glass_mile | courier_scooter |
| [068-periodic.png](068-periodic.png) | 757.5 | periodic | open / glass_mile | Defeat 4 Ember Imps at the Gull Docks (0 of 4). |
| [069-state_refinery_blaze-1.png](069-state_refinery_blaze-1.png) | 803.2 | state_refinery_blaze-1 | open / lantern_row | loaded "Refinery Blaze: stage 1: Drive to the Refinery Gate at the Gull Docks. Get in a vehicle first." (chain, tick 48153, open) |
| [070-guide.png](070-guide.png) | 814.7 | guide | open / lantern_row | Get in the Patrol Cruiser in Lantern Row. |
| [071-mission_failed.png](071-mission_failed.png) | 822.1 | mission_failed | open / lantern_row | Refinery Blaze: Mission failed: You were knocked out. |
| [072-mission_failed_card.png](072-mission_failed_card.png) | 823.6 | mission_failed_card | open / lantern_row | Refinery Blaze: You were knocked out. |
| [073-periodic.png](073-periodic.png) | 825.9 | periodic | open / lantern_row | Get in the Patrol Cruiser in Lantern Row. |
| [074-mission_retry.png](074-mission_retry.png) | 828.9 | mission_retry | open / lantern_row | Refinery Blaze: Drive to the Refinery Gate at the Gull Docks. Get in a vehicle first. |
| [075-guide.png](075-guide.png) | 842 | guide | open / lantern_row | Get in the Engine Nine in Lantern Row. |
| [076-periodic.png](076-periodic.png) | 846.3 | periodic | open / lantern_row | Get in the Engine Nine in Lantern Row. |
| [077-state_the_lookout-2.png](077-state_the_lookout-2.png) | 185.1 | state_the_lookout-2 | int_corner_diner / maple_heights | loaded "The Lookout: stage 2: Reach the Water Tower in Maple Heights. Leave Corner Diner." (chain, tick 11074, int_corner_diner) |
| [078-building.png](078-building.png) | 186.8 | building | int_corner_diner / maple_heights | went into a building |
| [079-area_int_bennys_gear_shop.png](079-area_int_bennys_gear_shop.png) | 188.3 | area_int_bennys_gear_shop | int_corner_diner / maple_heights | from open |
| [080-periodic.png](080-periodic.png) | 207.1 | periodic | open / maple_heights | Reach the Water Tower in Maple Heights. |
| [081-death.png](081-death.png) | 213.1 | death | open / maple_heights | The flames burned you down in Maple Heights. Heal before you go on, and keep away from what hurt you. It cost you 15 Coins. |
| [082-dialogue.png](082-dialogue.png) | 216.8 | dialogue | open / lantern_row | Captain Rosa: Talk to Dot at the Corner Diner. She knows where Vex strikes next. Be kind, Rookie. You get Coins. |
| [083-periodic.png](083-periodic.png) | 227.3 | periodic | open / lantern_row | Reach the Water Tower in Maple Heights. |
| [084-state_tanks_for_city_hall-3.png](084-state_tanks_for_city_hall-3.png) | 335.5 | state_tanks_for_city_hall-3 | open / glass_mile | loaded "Tanks for City Hall: stage 3: Bring 4 Water Tanks to Mayor June at City Hall in the Glass Mile (0 of 4)." (chain, tick 20090, open) |
| [085-periodic.png](085-periodic.png) | 359.1 | periodic | int_sky_tower / glass_mile | Bring 4 Water Tanks to Mayor June at City Hall in the Glass Mile (0 of 4). Leave the Sky Tower. |
| [086-building.png](086-building.png) | 360.8 | building | int_sky_tower / glass_mile | went into a building |
| [087-area_int_sky_tower.png](087-area_int_sky_tower.png) | 362.7 | area_int_sky_tower | int_sky_tower / glass_mile | from open |
| [088-periodic.png](088-periodic.png) | 380.1 | periodic | open / glass_mile | Bring 4 Water Tanks to Mayor June at City Hall in the Glass Mile (0 of 4). |
| [089-quest_done.png](089-quest_done.png) | 388.6 | quest_done | open / glass_mile | tanks_for_city_hall: Tanks for City Hall |
| [090-call.png](090-call.png) | 390.1 | call | open / glass_mile | Thank you, Sam. Sky Tower is smoking. Captain Rosa needs you there. |
| [091-dialogue.png](091-dialogue.png) | 391.8 | dialogue | open / glass_mile | Mayor June: Firefighter Reyes, Sky Tower is the heart of our city. Please protect it. I trust Captain Rosa, and she trusts you. |

## Travel

| From | To | Tiles by route | How | Sim s | Ridden s | On foot s | Tiles/s | Crashes | Skids | Condition | Reached |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 187.7,137.6 | a Blaze Nest | 4 | on foot | 977.7 | 0 | 1.3 | 0.0 | 0 | 0 |  | no |
| 62.5,17.7 | Vex | 26 | on foot | 11.4 | 0 | 2.4 | 2.3 | 0 | 0 |  | no |
| 186.6,116.5 | an Ember Imp | 14 | on foot | 24.1 | 0 | 0 | 0.6 | 0 | 0 |  | no |
| 167.3,63.4 | a Flare Tosser | 14 | on foot | 1.6 | 0 | 0 | 8.8 | 0 | 0 |  | no |
| 165,63.4 | a Flare Tosser | 42 | on foot | 4.4 | 0 | 0 | 9.5 | 0 | 0 |  | yes |
| 165,62.5 | a Flare Tosser | 42 | on foot | 9.6 | 0 | 6 | 4.4 | 0 | 0 |  | yes |
| 167.2,62.1 | a Flare Tosser | 42 | on foot | 9.1 | 0 | 0 | 4.6 | 0 | 0 |  | yes |
| 171.5,63.5 | a Flare Tosser | 6 | on foot | 61.4 | 0 | 10.3 | 0.1 | 0 | 6 |  | no |
| 169.5,61.8 | Vex's Van | 88 | on foot | 23.6 | 0 | 14.7 | 3.7 | 0 | 0 |  | no |
| 6,7.5 | the way out | 2 | on foot | 12.9 | 0 | 3 | 0.2 | 0 | 0 |  | no |
| 173.1,63.3 | Vex's Van | 85 | on foot | 151.4 | 0 | 4.1 | 0.6 | 0 | 0 |  | no |
| 121.9,167.8 | a Spark Swarm | 20 | on foot | 121.4 | 0 | 2.5 | 0.2 | 0 | 0 |  | no |
| 119.5,124.5 | a Fuel Drum | 8 | on foot | 204.9 | 0 | 2.1 | 0.0 | 0 | 0 |  | no |
| 119.5,124.5 | an Ember Imp | 8 | on foot | 4 | 0 | 3 | 2.0 | 0 | 0 |  | no |
| 125.2,119.1 | an Ember Imp | 164 | on foot | 24.5 | 0 | 1.3 | 6.7 | 0 | 0 |  | no |
| 126.9,140.3 | an Ember Imp | 145 | on foot | 49.4 | 0 | 11.7 | 2.9 | 0 | 0 |  | no |
| 169.9,63.5 | the Engine Nine | 45 | on foot | 25.7 | 0 | 7.8 | 1.8 | 0 | 0 |  | no |
| 169.8,63.5 | the Patrol Cruiser | 25 | on foot | 12.8 | 0 | 9 | 2.0 | 0 | 0 |  | no |
| 9.3,7 | the way out | 6 | on foot | 5.5 | 0 | 2.6 | 1.1 | 0 | 0 |  | no |
| 184.5,138.5 | the Water Tower | 26 | on foot | 144.2 | 0 | 35.1 | 0.2 | 0 | 0 |  | no |
| 120.2,125.3 | Mayor June | 2 | on foot | 23.8 | 0 | 15.7 | 0.1 | 0 | 0 |  | no |
| 7,11.5 | the way out | 2 | on foot | 7.3 | 0 | 0.6 | 0.3 | 0 | 0 |  | no |

## Findings

| Type | What | When | Detail | Shot |
|---|---|---|---|---|
| hud | over-modal | first tick 1332, seen 2x | div.gx-ow-actchip[Act 1 of 3] "Act 1 of 3" is drawn over the open screen (div.gx-screen.gx-scrim "What now? H or Esc back to the game ) at 5 of 5 sample points @590,681 101x23 | 012-what_now.png |
| hud | over-modal | first tick 61149, seen 1x | div.gx-ow-actchip[Act 3 of 3] "Act 3 of 3" is drawn over the open screen (div.gx-screen.gx-scrim "Paused Esc resume YOUR GOAL Defeat V) at 5 of 5 sample points @590,681 101x23 | 025-pause_menu.png |
| stuck | episode 1 | sim 110.3s | open/lantern_row at 185.1,114.8: "Defeat 4 Ember Imps in Lantern Row (0 of 4)." how "Aim at it and press {attack} to fire. Keep moving with {move} so you are hard to hit."; 77.8 tiles from an Ember Imp; tried follow the guide marker | 034-stuck_1.png |
| stuck | episode 1 | sim 551.5s | open/glass_mile at 118.3,147.5: "Defeat every enemy at the Gull Docks." how "Aim at it and press {attack} to fire. Keep moving with {move} so you are hard to hit."; 59.3 tiles from a Fuel Drum; tried follow the guide marker | 063-stuck_1.png |
| injected | jump | sim 17.1s | start from bakery_blaze-1.json: loaded "Bakery Blaze: stage 1: Drive to the Old Bakery in Lantern Row. Get in a vehicle first." (plan, tick 4, open) |  |
| injected | jump | sim 48.9s | start from bakery_blaze-2.json: loaded "Bakery Blaze: stage 2: Defeat a Blaze Nest in Maple Heights." (plan, tick 214, open) |  |
| injected | jump | sim 63.6s | start from refinery_blaze-4.json: loaded "Refinery Blaze: stage 4: Defeat Vex in Harbor Refinery." (chain, tick 60832, harbor_refinery) |  |
| injected | jump | sim 1063.1s | start from roof_at_maple_school-3.json: loaded "Roof at Maple School: stage 3: Defeat 4 Ember Imps in Lantern Row (0 of 4)." (chain, tick 3751, open) |  |
| injected | jump | sim 118.1s | start from flares_at_the_diner-1.json: loaded "Flares at the Diner: stage 1: Defeat 3 Flare Tossers in Lantern Row (0 of 3)." (chain, tick 7418, open) |  |
| injected | jump | sim 172.9s | start from van_chase-1.json: loaded "Van Chase: stage 1: Wreck Vex's Van before it reaches City Hall in the Glass Mile." (chain, tick 12600, open) |  |
| injected | jump | sim 259s | start from sky_tower_inferno-2.json: loaded "Sky Tower Inferno: stage 2: Defeat 4 Spark Swarms in the Glass Mile (0 of 4)." (chain, tick 22421, open) |  |
| injected | jump | sim 423.2s | start from drums_on_the_piers-2.json: loaded "Drums on the Piers: stage 2: Defeat every enemy at the Gull Docks (23 left)." (chain, tick 30773, open) |  |
| injected | jump | sim 561.4s | start from pier_six_hideout-2.json: loaded "Pier Six Hideout: stage 2: Defeat 4 Ember Imps at the Gull Docks (0 of 4)." (chain, tick 43248, open) |  |
| injected | jump | sim 769.5s | start from refinery_blaze-1.json: loaded "Refinery Blaze: stage 1: Drive to the Refinery Gate at the Gull Docks. Get in a vehicle first." (chain, tick 48153, open) |  |
| injected | jump | sim 851.3s | start from the_lookout-2.json: loaded "The Lookout: stage 2: Reach the Water Tower in Maple Heights. Leave Corner Diner." (chain, tick 11074, int_corner_diner) |  |
| injected | jump | sim 232.3s | start from tanks_for_city_hall-3.json: loaded "Tanks for City Hall: stage 3: Bring 4 Water Tanks to Mayor June at City Hall in the Glass Mile (0 of 4)." (chain, tick 20090, open) |  |
| death | boss Vex | sim 1057s | harbor_refinery/harbor_refinery at 51.4,23.2: Vex's fire overwhelmed you in Harbor Refinery. Soak the Blaze Nests first, then fight Vex, and try again. It cost you 89 Coins.; nearest foe ember_imp at 0.03 tiles |  |
| death | death | sim 145.6s | open/lantern_row at 166,62.1: A Flare Tosser caught you in a blast in Lantern Row. Step out of the marked ground before it goes off. It cost you 8 Coins.; nearest foe flare_tosser at 3.55 tiles |  |
| death | death | sim 421.4s | open/glass_mile at 124.8,184.3: A Spark Swarm knocked you down in the Glass Mile. Keep out of its reach and strike between its attacks. Fight one enemy at a time where you can. It cost you 23 Coins.; nearest foe spark_swarm at 0.41 tiles |  |
| death | death | sim 516s | open/gull_docks at 54.8,47.7: A Spark Swarm knocked you down in the Glass Mile. Keep out of its reach and strike between its attacks. Fight one enemy at a time where you can. It cost you 23 Coins.; nearest foe flare_tosser at 4.97 tiles |  |
| death | death | sim 724s | open/gull_docks at 58.2,20.3: (no death text) |  |
| death | death | sim 814.5s | open/lantern_row at 161.8,81.9: (no death text); nearest foe flare_tosser at 2.43 tiles |  |
| death | death | sim 213s | open/maple_heights at 193.2,138.7: The flames burned you down in Maple Heights. Heal before you go on, and keep away from what hurt you. It cost you 15 Coins.; nearest foe flare_tosser at 3.84 tiles |  |
| boss touch | vex | sim 1028.6s (6.15 s after the intro) | could not reach its body within 6 s (stopped 11.15 tiles away): health 55 -> 55, 0 hit(s) for 0 while touching; boss phase 2 of 3, health 708/708, telegraphs 0 |  |
| hazard | touch | sim 53s | open from 189.6,137.3 put back at 171.5,63.5, health 100/100 |  |

## Totals

- Sim time played: 607 s (10.1 min); wall time 20.3 min
- Got without injection: the whole run (6 quests done)
- Ending reached: no
- Events seen: vehicle 238, shake 137, player_hurt 135, spawn 123, hit 75, hitstop 68, move_fx 62, tell 61, crash 60, flash 58, shoot 56, explosion 38, ambience 28, object 21, say 17, hint 15, lesson 14, wanted 14, death 14, toast 13, attack 13, crime 12, dialogue 10, money 8, destruct 8, respawn 7, building 7, area 7, mission 4, banner 3, discover 3, call 3, quest 2, rep 2, pickup 2, clock 2, act 1, busted 1, boss 1, ability 1
