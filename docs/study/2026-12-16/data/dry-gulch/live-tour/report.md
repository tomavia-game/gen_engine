# Live playthrough: Dust and Iron

- Page: https://gen-engine-ten.vercel.app/g/rm3y3y9rpufpfi6p (game rm3y3y9rpufpfi6p)
- View: top, open world (city); renderer 3d; camera game default; size 1280x720 (played at 640x360)
- Key bindings (player): ArrowUp pressed as KeyW, ArrowDown pressed as KeyS, ArrowLeft pressed as KeyA, ArrowRight pressed as KeyD, Space pressed as ShiftLeft, ShiftRight pressed as ShiftLeft, KeyE pressed as KeyF, KeyF pressed as KeyN, @exit pressed as KeyE, @handbrake pressed as ShiftLeft, @horn pressed as KeyG
- Mode: tour; started from missions; started 2026-12-16T04:58:07.141Z
- Played 1204 sim seconds in 24.1 wall minutes (0.83 sim s per wall s) over 13 saved state(s)
- Sizes: played at 640x360, resized to 1280x720 for each screenshot and its DOM pass (328 resizes, 42 did not settle in time)
  - Playing at 640x360: 18.22 wall min, 1035.5 sim s, 19.1 frames/s, 56.85 sim s per wall min
  - Shooting at 1280x720: 5.84 wall min, 187.8 sim s, 7.29 frames/s, 32.13 sim s per wall min
  - Overall: 50.84 sim s per wall min
- Frame rate at the beats (the page's 2 s window, mixed sizes when playing smaller): median 15 fps (min 3.7, max 60); software WebGL, so judge durations by sim time
- Quest stages passed: 3; open: a3_tin_star_hunt at step 2 of 2 (1/6: Collect 6 Tin Star Badgess (1 of 6). 2 are in Dry Gulch.)
- Quests done: 8; first injected jump at sim 97.7s (Reach Stagecoach Road in the Mesa Ranches.)
- Ending: not reached
- Deaths: 2 (by the sim's death event); hazard touches put back on safe ground: 1; stuck points: 6; injected jumps: 16; screenshots: 164
- Errors: 0 console/page errors; 0 failed requests; 14 distinct HUD findings

## Saved states played

| State | Mission | Sim s played | Mission passed | Injected jumps | Result | Loaded |
|---|---|---|---|---|---|---|
| borrowed_horse.json | - | 92.2 | no | 0 | time | loaded "Borrowed Horse: mission start (plan)" (plan, tick 0, int_rosas_saloon) |
| stagecoach_road_job.json | - | 91.3 | no | 1 | time | loaded "Stagecoach Road Job: mission start (chain)" (chain, tick 1072, int_rosas_saloon) |
| powder_for_pike.json | - | 96.2 | no | 0 | time | loaded "Powder for Pike: mission start (chain)" (chain, tick 6919, int_rosas_saloon) |
| the_couriers_trail.json | - | 95.4 | no | 1 | time | loaded "The Courier's Trail: mission start (chain)" (chain, tick 8599, open) |
| a_roof_of_your_own.json | - | 92.6 | no | 1 | time | loaded "A Roof of Your Own: mission start (chain)" (chain, tick 16398, open) |
| witness_ride.json | - | 92.8 | no | 0 | time | loaded "Witness Ride: mission start (chain)" (chain, tick 19241, open) |
| who_holds_the_ledger.json | - | 92 | no | 0 | time | loaded "Who Holds the Ledger: mission start (chain)" (chain, tick 21736, open) |
| wagon_fire.json | - | 91.2 | no | 0 | time | loaded "Wagon Fire: mission start (chain)" (chain, tick 23790, int_rosas_saloon) |
| get_sam_out.json | - | 92.6 | no | 0 | time | loaded "Get Sam Out: mission start (chain)" (chain, tick 30909, open) |
| showdown_at_the_high_span.json | - | 91.8 | no | 0 | time | loaded "Showdown at the High Span: mission start (chain)" (chain, tick 38878, open) |
| a1_horseshoe_dash.json | - | 92.7 | no | 0 | time | loaded "Horseshoe Dash: mission start (derived)" (derived, tick 0, open) |
| a2_rattler_bounty.json | - | 91.6 | no | 0 | time | loaded "Rattler Bounty: mission start (derived)" (derived, tick 0, open) |
| a3_tin_star_hunt.json | - | 91.5 | no | 0 | time | loaded "Tin Star Hunt: mission start (derived)" (derived, tick 0, open) |

## Run

| Shot | Sim s | Beat | Area | Guide / note |
|---|---|---|---|---|
| [001-page.png](001-page.png) | 0 | page | open / dry_gulch | Dust and Iron · gen_engine |
| [002-title.png](002-title.png) | 2.3 | title | open / dry_gulch | Dust and Iron \| Ride, rob and outrun the posse across the frontier, then face Cornelius Vane at the bridge. \| YOUR GOAL \| Defeat Cornelius Vane on the Trestle Bridge and stop his land grab. \| Press \| Enter \| to beg |
| [003-intro_1.png](003-intro_1.png) | 4.6 | intro_1 | open / dry_gulch | The first step: Talk to Rosa Quill at Rosa's Saloon. You start in Dry Gulch. \| Press \| Enter \| to continue \| Skip \| Esc |
| [004-intro_2.png](004-intro_2.png) | 6.7 | intro_2 | open / dry_gulch | Vane wants every town on the rail line, and the Sheriff's Posse is hunting you. \| Press \| Enter \| to start \| Skip \| Esc |
| [005-briefing.png](005-briefing.png) | 8.9 | briefing | open / dry_gulch | Rosa's Saloon \| 3 m \| NEXT \| Talk to Rosa Quill in Rosa's Saloon in Dry Gulch. \| Rosa Quill offers Borrowed Horse. \| HOW \| Walk up to Rosa Quill and press \| F \| . \| THENBorrowed Horse: Steal the Ranch Horse at t |
| [006-first_play.png](006-first_play.png) | 11.2 | first_play | open / dry_gulch | Talk to Rosa Quill in Rosa's Saloon in Dry Gulch. |
| [007-state_borrowed_horse.png](007-state_borrowed_horse.png) | 0.6 | state_borrowed_horse | int_rosas_saloon / dry_gulch | loaded "Borrowed Horse: mission start (plan)" (plan, tick 0, int_rosas_saloon) |
| [008-act_1.png](008-act_1.png) | 2.4 | act_1 | int_rosas_saloon / dry_gulch | Fresh in Dry Gulch: You ride into Dry Gulch broke, so take paying jobs from Rosa Quill at Rosa's Saloon. |
| [009-act_1.png](009-act_1.png) | 3.1 | act_1 | int_rosas_saloon / dry_gulch | Fresh in Dry Gulch: You ride into Dry Gulch broke, so take paying jobs from Rosa Quill at Rosa's Saloon. |
| [010-dialogue.png](010-dialogue.png) | 4.7 | dialogue | int_rosas_saloon / dry_gulch | Rosa Quill: I have jobs. First, Borrowed Horse: steal the Ranch Horse and ride it to Rosa's Saloon in Dry Gulch. Escape the posse. I pay in Silver Dollars. |
| [011-dialogue.png](011-dialogue.png) | 7.3 | dialogue | int_rosas_saloon / dry_gulch | Rosa Quill: Next, Stagecoach Road Job: go to Stagecoach Road in the Mesa Ranches and beat 3 Bandit Gunners. Find the Strongbox and bring it to me. |
| [012-dialogue.png](012-dialogue.png) | 10.2 | dialogue | int_rosas_saloon / dry_gulch | Rosa Quill: Later, A Roof of Your Own: buy the Old Stable in Dry Gulch and ride there. It hides you from the posse. I like a safe place. |
| [013-offer.png](013-offer.png) | 12.9 | offer | int_rosas_saloon / dry_gulch | Borrowed Horse: Steal the Ranch Horse at the Old Stable in Dry Gulch. Leave Rosa's Saloon. |
| [014-quest_started.png](014-quest_started.png) | 15.4 | quest_started | int_rosas_saloon / dry_gulch | borrowed_horse: Steal the Ranch Horse at the Old Stable in Dry Gulch. Leave Rosa's Saloon. |
| [015-mission_started.png](015-mission_started.png) | 16.7 | mission_started | int_rosas_saloon / dry_gulch | Borrowed Horse: Steal the Ranch Horse at the Old Stable in Dry Gulch. Leave Rosa's Saloon. |
| [016-what_now.png](016-what_now.png) | 21.4 | what_now | int_rosas_saloon / dry_gulch | the way out \| 1 m \| STORY MISSION \| Step 1 of 3 \| Borrowed Horse \| Steal the Ranch Horse at the Old Stable in Dry Gulch. Leave Rosa's Saloon. \| HOW \| Walk up to it and press \| F \| to get on. \| THENLose Sheriff' |
| [017-area_open.png](017-area_open.png) | 26.5 | area_open | open / dry_gulch | from int_rosas_saloon |
| [018-vehicle_dusty_mare.png](018-vehicle_dusty_mare.png) | 28.7 | vehicle_dusty_mare | open / dry_gulch | got in |
| [019-guide.png](019-guide.png) | 31.1 | guide | open / dry_gulch | Steal the Ranch Horse at the Old Stable in Dry Gulch. |
| [020-periodic.png](020-periodic.png) | 33.9 | periodic | open / dry_gulch | Steal the Ranch Horse at the Old Stable in Dry Gulch. |
| [021-map.png](021-map.png) | 42.5 | map | open / dry_gulch | STORY MISSION \| Step 1 of 3 \| Borrowed Horse \| Steal the Ranch Horse at the Old Stable in Dry Gulch. \| HOW \| Ride it with \| WASD \| to the marker. Keep it out of harm's way. \| THENLose Sheriff's Posse: get out of  |
| [022-mission_failed.png](022-mission_failed.png) | 57.5 | mission_failed | open / dry_gulch | Borrowed Horse: Mission failed: Time ran out. |
| [023-mission_failed_card.png](023-mission_failed_card.png) | 60.7 | mission_failed_card | open / dry_gulch | Borrowed Horse: Time ran out. |
| [024-periodic.png](024-periodic.png) | 64.4 | periodic | int_rosas_saloon / dry_gulch | Steal the Ranch Horse at the Old Stable in Dry Gulch. Leave Rosa's Saloon. |
| [025-mission_retry.png](025-mission_retry.png) | 65.5 | mission_retry | int_rosas_saloon / dry_gulch | Borrowed Horse: Steal the Ranch Horse at the Old Stable in Dry Gulch. |
| [026-building.png](026-building.png) | 66.4 | building | int_rosas_saloon / dry_gulch | went into a building |
| [027-area_int_rosas_saloon.png](027-area_int_rosas_saloon.png) | 67.4 | area_int_rosas_saloon | int_rosas_saloon / dry_gulch | from open |
| [028-weapon_wheel.png](028-weapon_wheel.png) | 69.8 | weapon_wheel | int_rosas_saloon / dry_gulch | STORY MISSION \| Step 1 of 3 \| Borrowed Horse \| Steal the Ranch Horse at the Old Stable in Dry Gulch. Leave Rosa's Saloon. \| HOW \| Walk up to it and press \| F \| to get on. \| THENLose Sheriff's Posse: get out of si |
| [029-pause_menu.png](029-pause_menu.png) | 72 | pause_menu | int_rosas_saloon / dry_gulch | the way out \| STORY MISSION \| Step 1 of 3 \| Borrowed Horse \| Steal the Ranch Horse at the Old Stable in Dry Gulch. Leave Rosa's Saloon. \| HOW \| Walk up to it and press \| F \| to get on. \| THENLose Sheriff's Posse |
| [030-guide.png](030-guide.png) | 82 | guide | open / dry_gulch | Steal the Ranch Horse at the Old Stable in Dry Gulch. |
| [031-state_stagecoach_road_job.png](031-state_stagecoach_road_job.png) | 18.3 | state_stagecoach_road_job | int_rosas_saloon / dry_gulch | loaded "Stagecoach Road Job: mission start (chain)" (chain, tick 1072, int_rosas_saloon) |
| [032-mission_passed.png](032-mission_passed.png) | 24.1 | mission_passed | int_rosas_saloon / dry_gulch | Borrowed Horse: Mission passed. You earned 50 Silver Dollars. |
| [033-offer.png](033-offer.png) | 28.5 | offer | int_rosas_saloon / dry_gulch | Stagecoach Road Job: Reach Stagecoach Road in the Mesa Ranches. Leave Rosa's Saloon. |
| [034-quest_started.png](034-quest_started.png) | 31.1 | quest_started | int_rosas_saloon / dry_gulch | stagecoach_road_job: Reach Stagecoach Road in the Mesa Ranches. Leave Rosa's Saloon. |
| [035-mission_started.png](035-mission_started.png) | 33.1 | mission_started | int_rosas_saloon / dry_gulch | Stagecoach Road Job: Reach Stagecoach Road in the Mesa Ranches. Leave Rosa's Saloon. |
| [036-periodic.png](036-periodic.png) | 50 | periodic | open / dry_gulch | Reach Stagecoach Road in the Mesa Ranches. |
| [037-stuck_1.png](037-stuck_1.png) | 66.5 | stuck_1 | open / dry_gulch | Reach Stagecoach Road in the Mesa Ranches. \| 67.5 tiles from the marker |
| [038-building.png](038-building.png) | 70.4 | building | int_rosas_saloon / dry_gulch | went into a building |
| [039-periodic.png](039-periodic.png) | 80.3 | periodic | open / dry_gulch | Reach Stagecoach Road in the Mesa Ranches. |
| [040-stuck_2.png](040-stuck_2.png) | 97.7 | stuck_2 | open / dry_gulch | Reach Stagecoach Road in the Mesa Ranches. \| 67.6 tiles from the marker |
| [041-injected_jump.png](041-injected_jump.png) | 100.7 | injected_jump | open / mesa_ranches | moved to the marker (Stagecoach Road) at 222.5,126.5 |
| [042-quest_advanced.png](042-quest_advanced.png) | 102.2 | quest_advanced | open / mesa_ranches | stagecoach_road_job: Defeat 3 Bandit Gunners in Dry Gulch (0 of 3). |
| [043-district_mesa_ranches.png](043-district_mesa_ranches.png) | 103.7 | district_mesa_ranches | open / mesa_ranches | Defeat 3 Bandit Gunners in Dry Gulch (0 of 3). |
| [044-state_powder_for_pike.png](044-state_powder_for_pike.png) | 115.7 | state_powder_for_pike | int_rosas_saloon / dry_gulch | loaded "Powder for Pike: mission start (chain)" (chain, tick 6919, int_rosas_saloon) |
| [045-mission_passed.png](045-mission_passed.png) | 122.1 | mission_passed | int_rosas_saloon / dry_gulch | Stagecoach Road Job: Mission passed. You earned 120 Silver Dollars. |
| [046-guide.png](046-guide.png) | 130.3 | guide | open / dry_gulch | Talk to Otis Pike in Pike's Gunsmith in Dry Gulch. |
| [047-vehicle_ranch_horse.png](047-vehicle_ranch_horse.png) | 136.1 | vehicle_ranch_horse | open / dry_gulch | got in |
| [048-periodic.png](048-periodic.png) | 147.8 | periodic | open / dry_gulch | Talk to Otis Pike in Pike's Gunsmith in Dry Gulch. |
| [049-building.png](049-building.png) | 175.9 | building | int_pikes_gunsmith / dry_gulch | went into a building |
| [050-area_int_pikes_gunsmith.png](050-area_int_pikes_gunsmith.png) | 176.9 | area_int_pikes_gunsmith | int_pikes_gunsmith / dry_gulch | from open |
| [051-periodic.png](051-periodic.png) | 178.6 | periodic | int_pikes_gunsmith / dry_gulch | Talk to Otis Pike in Pike's Gunsmith in Dry Gulch. |
| [052-dialogue.png](052-dialogue.png) | 180.6 | dialogue | int_pikes_gunsmith / dry_gulch | Otis Pike: Powder for Pike: Ride to Horseshoe Corral in the Mesa Ranches and talk to Lu Fenn about my fence money. You get a reward. Fine, I'll show my goods. |
| [053-dialogue.png](053-dialogue.png) | 183.3 | dialogue | int_pikes_gunsmith / dry_gulch | Otis Pike: Dart Ammo reloads your guns. Canteen heals you. Leather Vest soaks hits. Dust Bomb blasts a crowd. Thunder Rifle is a strong charged shot. Swift Mustang is a faster horse. Pay silver. |
| [054-offer.png](054-offer.png) | 186.1 | offer | int_pikes_gunsmith / dry_gulch | Powder for Pike: Ride to Horseshoe Corral in the Mesa Ranches. Get on a mount first. Leave Pike's Gunsmith. |
| [055-quest_started.png](055-quest_started.png) | 188.5 | quest_started | int_pikes_gunsmith / dry_gulch | powder_for_pike: Ride to Horseshoe Corral in the Mesa Ranches. Get on a mount first. Leave Pike's Gunsmith. |
| [056-mission_started.png](056-mission_started.png) | 190.3 | mission_started | int_pikes_gunsmith / dry_gulch | Powder for Pike: Ride to Horseshoe Corral in the Mesa Ranches. Get on a mount first. Leave Pike's Gunsmith. |
| [057-guide.png](057-guide.png) | 197 | guide | open / dry_gulch | Get on the Supply Wagon at Pike's Gunsmith in Dry Gulch. |
| [058-vehicle_supply_wagon.png](058-vehicle_supply_wagon.png) | 206.9 | vehicle_supply_wagon | open / dry_gulch | got in |
| [059-guide.png](059-guide.png) | 208.9 | guide | open / dry_gulch | Drive to Horseshoe Corral in the Mesa Ranches. |
| [060-state_the_couriers_trail.png](060-state_the_couriers_trail.png) | 143.8 | state_the_couriers_trail | open / mesa_ranches | loaded "The Courier's Trail: mission start (chain)" (chain, tick 8599, open) |
| [061-dialogue.png](061-dialogue.png) | 146.5 | dialogue | open / mesa_ranches | Lu Fenn: The crowd loves a fast rider. I need them coming back, so give them a show! |
| [062-mission_passed.png](062-mission_passed.png) | 148.8 | mission_passed | open / mesa_ranches | Powder for Pike: Mission passed. You earned 120 Silver Dollars. |
| [063-periodic.png](063-periodic.png) | 176 | periodic | open / mesa_ranches | Talk to Jody Reed at Windmill Lookout in the Mesa Ranches. |
| [064-stuck_1.png](064-stuck_1.png) | 192 | stuck_1 | open / mesa_ranches | Talk to Jody Reed at Windmill Lookout in the Mesa Ranches. \| 41.9 tiles from the marker |
| [065-periodic.png](065-periodic.png) | 206.2 | periodic | open / mesa_ranches | Talk to Jody Reed at Windmill Lookout in the Mesa Ranches. |
| [066-stuck_2.png](066-stuck_2.png) | 217.7 | stuck_2 | open / mesa_ranches | Talk to Jody Reed at Windmill Lookout in the Mesa Ranches. \| 42.3 tiles from the marker |
| [067-injected_jump.png](067-injected_jump.png) | 221.1 | injected_jump | open / mesa_ranches | moved to the marker (Jody Reed) at 240.5,116.5 |
| [068-dialogue.png](068-dialogue.png) | 226.6 | dialogue | open / mesa_ranches | Jody Reed: Talk to me at Windmill Lookout first. Then follow Hank Moss to Rattler Camp in the Red Canyons without being seen. Find the Rail Ledger there and I'll pay you. |
| [069-dialogue.png](069-dialogue.png) | 229.1 | dialogue | open / mesa_ranches | Jody Reed: Hank Moss will pass the Windmill Lookout soon. Stay behind him, not too close. I need the silver for my ticket out. |
| [070-offer.png](070-offer.png) | 231.1 | offer | open / mesa_ranches | The Courier's Trail: Talk to Jody Reed at Windmill Lookout in the Mesa Ranches. |
| [071-quest_started.png](071-quest_started.png) | 233.6 | quest_started | open / mesa_ranches | the_couriers_trail: Talk to Jody Reed at Windmill Lookout in the Mesa Ranches. |
| [072-mission_started.png](072-mission_started.png) | 236.3 | mission_started | open / mesa_ranches | The Courier's Trail: Talk to Jody Reed at Windmill Lookout in the Mesa Ranches. |
| [073-state_a_roof_of_your_own.png](073-state_a_roof_of_your_own.png) | 273.9 | state_a_roof_of_your_own | open / red_canyons | loaded "A Roof of Your Own: mission start (chain)" (chain, tick 16398, open) |
| [074-district_red_canyons.png](074-district_red_canyons.png) | 275.7 | district_red_canyons | open / red_canyons | Talk to Rosa Quill in Rosa's Saloon in Dry Gulch. |
| [075-stuck_1.png](075-stuck_1.png) | 309 | stuck_1 | open / red_canyons | Talk to Rosa Quill in Rosa's Saloon in Dry Gulch. \| 156.3 tiles from the marker |
| [076-periodic.png](076-periodic.png) | 313.6 | periodic | open / red_canyons | Talk to Rosa Quill in Rosa's Saloon in Dry Gulch. |
| [077-district_railhead_yards.png](077-district_railhead_yards.png) | 320 | district_railhead_yards | open / railhead_yards | Talk to Rosa Quill in Rosa's Saloon in Dry Gulch. |
| [078-stuck_2.png](078-stuck_2.png) | 334.7 | stuck_2 | open / railhead_yards | Talk to Rosa Quill in Rosa's Saloon in Dry Gulch. \| 128.5 tiles from the marker |
| [079-injected_jump.png](079-injected_jump.png) | 337.3 | injected_jump | open / dry_gulch | moved to the marker (Rosa's Saloon) at 195.5,63.7 |
| [080-periodic.png](080-periodic.png) | 345.2 | periodic | open / dry_gulch | Talk to Rosa Quill in Rosa's Saloon in Dry Gulch. |
| [081-building.png](081-building.png) | 352.7 | building | int_rosas_saloon / dry_gulch | went into a building |
| [082-sleep.png](082-sleep.png) | 355.5 | sleep | int_rosas_saloon / dry_gulch | Talk to Rosa Quill in Rosa's Saloon in Dry Gulch. |
| [083-offer.png](083-offer.png) | 359.6 | offer | int_rosas_saloon / dry_gulch | A Roof of Your Own: Buy Old Stable in Dry Gulch for 400 silver dollars. Leave Rosa's Saloon. |
| [084-quest_started.png](084-quest_started.png) | 361.9 | quest_started | int_rosas_saloon / dry_gulch | a_roof_of_your_own: Buy Old Stable in Dry Gulch for 400 silver dollars. Leave Rosa's Saloon. |
| [085-mission_started.png](085-mission_started.png) | 363.1 | mission_started | int_rosas_saloon / dry_gulch | A Roof of Your Own: Buy Old Stable in Dry Gulch for 400 silver dollars. Leave Rosa's Saloon. |
| [086-call.png](086-call.png) | 364.4 | call | int_rosas_saloon / dry_gulch | Your bounty is doubled, drifter. Enjoy Dry Gulch while you can. |
| [087-state_witness_ride.png](087-state_witness_ride.png) | 321.3 | state_witness_ride | open / dry_gulch | loaded "Witness Ride: mission start (chain)" (chain, tick 19241, open) |
| [088-mission_passed.png](088-mission_passed.png) | 323.4 | mission_passed | open / dry_gulch | A Roof of Your Own: Mission passed. You earned 120 Silver Dollars. |
| [089-call.png](089-call.png) | 325.4 | call | open / dry_gulch | The Old Stable is yours. Ride in any time and the law loses you. Next, Mabel Hatch needs a guide. |
| [090-building.png](090-building.png) | 339.4 | building | int_b151 / dry_gulch | went into a building |
| [091-area_int_b151.png](091-area_int_b151.png) | 340.9 | area_int_b151 | int_b151 / dry_gulch | from open |
| [092-guide.png](092-guide.png) | 341.6 | guide | int_b151 / dry_gulch | Talk to Rosa Quill in Rosa's Saloon in Dry Gulch. Go back outside. |
| [093-guide.png](093-guide.png) | 346.3 | guide | open / dry_gulch | Talk to Rosa Quill in Rosa's Saloon in Dry Gulch. |
| [094-periodic.png](094-periodic.png) | 354 | periodic | int_b151 / dry_gulch | Talk to Rosa Quill in Rosa's Saloon in Dry Gulch. Go back outside. |
| [095-building.png](095-building.png) | 355.5 | building | int_b151 / dry_gulch | went into a building |
| [096-guide.png](096-guide.png) | 356.5 | guide | int_b151 / dry_gulch | Talk to Rosa Quill in Rosa's Saloon in Dry Gulch. Go back outside. |
| [097-guide.png](097-guide.png) | 360.9 | guide | open / dry_gulch | Talk to Rosa Quill in Rosa's Saloon in Dry Gulch. |
| [098-guide.png](098-guide.png) | 368.4 | guide | int_b151 / dry_gulch | Talk to Rosa Quill in Rosa's Saloon in Dry Gulch. Go back outside. |
| [099-guide.png](099-guide.png) | 374 | guide | open / dry_gulch | Talk to Rosa Quill in Rosa's Saloon in Dry Gulch. |
| [100-guide.png](100-guide.png) | 381.5 | guide | int_b151 / dry_gulch | Talk to Rosa Quill in Rosa's Saloon in Dry Gulch. Go back outside. |
| [101-periodic.png](101-periodic.png) | 385.2 | periodic | open / dry_gulch | Talk to Rosa Quill in Rosa's Saloon in Dry Gulch. |
| [102-guide.png](102-guide.png) | 386.9 | guide | open / dry_gulch | Talk to Rosa Quill in Rosa's Saloon in Dry Gulch. |
| [103-guide.png](103-guide.png) | 394.4 | guide | int_b151 / dry_gulch | Talk to Rosa Quill in Rosa's Saloon in Dry Gulch. Go back outside. |
| [104-guide.png](104-guide.png) | 399.7 | guide | open / dry_gulch | Talk to Rosa Quill in Rosa's Saloon in Dry Gulch. |
| [105-guide.png](105-guide.png) | 406.9 | guide | int_b151 / dry_gulch | Talk to Rosa Quill in Rosa's Saloon in Dry Gulch. Go back outside. |
| [106-guide.png](106-guide.png) | 411.4 | guide | open / dry_gulch | Talk to Rosa Quill in Rosa's Saloon in Dry Gulch. |
| [107-state_who_holds_the_ledger.png](107-state_who_holds_the_ledger.png) | 362.8 | state_who_holds_the_ledger | open / red_canyons | loaded "Who Holds the Ledger: mission start (chain)" (chain, tick 21736, open) |
| [108-mission_passed.png](108-mission_passed.png) | 366.6 | mission_passed | open / red_canyons | Witness Ride: Mission passed. You earned 250 Silver Dollars. |
| [109-call.png](109-call.png) | 368.9 | call | open / red_canyons | Railhead Yards is open to you now. Sheriff Brand wants a word at Rosa's Saloon. |
| [110-offer.png](110-offer.png) | 373 | offer | open / red_canyons | Rattler Bounty: Defeat 4 Rattler Bandits in the Red Canyons (0 of 4). |
| [111-quest_started.png](111-quest_started.png) | 375.9 | quest_started | open / red_canyons | a2_rattler_bounty: Defeat 4 Rattler Bandits in the Red Canyons (0 of 4). |
| [112-mission_started.png](112-mission_started.png) | 378.4 | mission_started | open / red_canyons | Rattler Bounty: Defeat 4 Rattler Bandits in the Red Canyons (0 of 4). |
| [113-periodic.png](113-periodic.png) | 396.5 | periodic | open / railhead_yards | Defeat 4 Rattler Bandits in the Railhead Yards (0 of 4). |
| [114-death.png](114-death.png) | 398.6 | death | open / railhead_yards | A Rattler Bandit knocked you down in the Railhead Yards. Keep out of its reach and strike between its attacks. Fight one enemy at a time where you can. It cost you 46 Silver Dollars. |
| [115-periodic.png](115-periodic.png) | 429 | periodic | open / dry_gulch | Defeat 4 Rattler Bandits in Dry Gulch (0 of 4). |
| [116-state_wagon_fire.png](116-state_wagon_fire.png) | 397 | state_wagon_fire | int_rosas_saloon / dry_gulch | loaded "Wagon Fire: mission start (chain)" (chain, tick 23790, int_rosas_saloon) |
| [117-mission_passed.png](117-mission_passed.png) | 399.1 | mission_passed | int_rosas_saloon / dry_gulch | Who Holds the Ledger: Mission passed. You earned 250 Silver Dollars. |
| [118-periodic.png](118-periodic.png) | 433.9 | periodic | open / dry_gulch | Talk to Mabel Hatch at Mabel's Depot in the Railhead Yards. |
| [119-periodic.png](119-periodic.png) | 463.9 | periodic | open / dry_gulch | Talk to Mabel Hatch at Mabel's Depot in the Railhead Yards. |
| [120-dialogue.png](120-dialogue.png) | 485.7 | dialogue | open / railhead_yards | Mabel Hatch: Wagon Fire: Destroy 3 Supply Wagons in Railhead Yards. Vane loses cargo and you earn Silver Dollars. Then Get Sam Out: follow Hank Moss to Powder Shed unseen. I'm tired of this. |
| [121-state_get_sam_out.png](121-state_get_sam_out.png) | 515.7 | state_get_sam_out | open / railhead_yards | loaded "Get Sam Out: mission start (chain)" (chain, tick 30909, open) |
| [122-mission_passed.png](122-mission_passed.png) | 517.5 | mission_passed | open / railhead_yards | Wagon Fire: Mission passed. You earned 250 Silver Dollars. |
| [123-call.png](123-call.png) | 518.8 | call | open / railhead_yards | Hank Moss took Sam Tully to the Powder Shed. Come see me at the Depot. |
| [124-offer.png](124-offer.png) | 524.8 | offer | open / railhead_yards | Get Sam Out: Follow Hank Moss to Powder Shed in the Railhead Yards without being seen. |
| [125-quest_started.png](125-quest_started.png) | 527.9 | quest_started | open / railhead_yards | get_sam_out: Follow Hank Moss to Powder Shed in the Railhead Yards without being seen. |
| [126-mission_started.png](126-mission_started.png) | 530.3 | mission_started | open / railhead_yards | Get Sam Out: Follow Hank Moss to Powder Shed in the Railhead Yards without being seen. |
| [127-call.png](127-call.png) | 532.4 | call | open / railhead_yards | Hank checks on Sam every night. Stay back and he will lead you there. |
| [128-periodic.png](128-periodic.png) | 547.9 | periodic | open / railhead_yards | Catch up with Hank Moss before you lose them. |
| [129-quest_advanced.png](129-quest_advanced.png) | 574.5 | quest_advanced | open / railhead_yards | get_sam_out: Defeat 3 Iron Guards in the Railhead Yards (0 of 3). |
| [130-periodic.png](130-periodic.png) | 578.4 | periodic | open / railhead_yards | Defeat 3 Iron Guards in the Railhead Yards (0 of 3). |
| [131-state_showdown_at_the_high_span.png](131-state_showdown_at_the_high_span.png) | 648.5 | state_showdown_at_the_high_span | open / railhead_yards | loaded "Showdown at the High Span: mission start (chain)" (chain, tick 38878, open) |
| [132-mission_passed.png](132-mission_passed.png) | 650.3 | mission_passed | open / railhead_yards | Get Sam Out: Mission passed. You earned 500 Silver Dollars. |
| [133-call.png](133-call.png) | 651.7 | call | open / railhead_yards | You freed the boy. Come to the High Span and we will settle this. |
| [134-periodic.png](134-periodic.png) | 680.5 | periodic | open / dry_gulch | Talk to Rosa Quill in Rosa's Saloon in Dry Gulch. |
| [135-wanted.png](135-wanted.png) | 696.7 | wanted | open / dry_gulch | 1 star(s) |
| [136-busted.png](136-busted.png) | 699.7 | busted | open / dry_gulch | Talk to Rosa Quill in Rosa's Saloon in Dry Gulch. |
| [137-hazard.png](137-hazard.png) | 701.6 | hazard | open / dry_gulch | put back on safe ground at 195.5,64.5 (was at 172.9,69.8), health 100/100 |
| [138-periodic.png](138-periodic.png) | 712.6 | periodic | open / dry_gulch | Talk to Rosa Quill in Rosa's Saloon in Dry Gulch. |
| [139-dialogue.png](139-dialogue.png) | 720.7 | dialogue | int_rosas_saloon / dry_gulch | Rosa Quill: The Ledger is dealt with. Next, see Mabel Hatch at Mabel's Depot in Railhead Yards. Vane isn't done. |
| [140-offer.png](140-offer.png) | 723.6 | offer | int_rosas_saloon / dry_gulch | Showdown at the High Span: Reach the Trestle Bridge. Leave Rosa's Saloon. |
| [141-quest_started.png](141-quest_started.png) | 726.2 | quest_started | int_rosas_saloon / dry_gulch | showdown_at_the_high_span: Reach the Trestle Bridge. Leave Rosa's Saloon. |
| [142-mission_started.png](142-mission_started.png) | 727.4 | mission_started | int_rosas_saloon / dry_gulch | Showdown at the High Span: Reach the Trestle Bridge. Leave Rosa's Saloon. |
| [143-guide.png](143-guide.png) | 733.3 | guide | open / dry_gulch | Reach the Trestle Bridge. Its entrance is in Dry Gulch. |
| [144-state_a1_horseshoe_dash.png](144-state_a1_horseshoe_dash.png) | 0.5 | state_a1_horseshoe_dash | open / mesa_ranches | loaded "Horseshoe Dash: mission start (derived)" (derived, tick 0, open) |
| [145-act_1.png](145-act_1.png) | 2.8 | act_1 | open / mesa_ranches | Fresh in Dry Gulch: You ride into Dry Gulch broke, so take paying jobs from Rosa Quill at Rosa's Saloon. |
| [146-periodic.png](146-periodic.png) | 32.8 | periodic | open / dry_gulch | Talk to Rosa Quill in Rosa's Saloon in Dry Gulch. |
| [147-periodic.png](147-periodic.png) | 63.4 | periodic | open / dry_gulch | Talk to Rosa Quill in Rosa's Saloon in Dry Gulch. |
| [148-state_a2_rattler_bounty.png](148-state_a2_rattler_bounty.png) | 0.4 | state_a2_rattler_bounty | open / red_canyons | loaded "Rattler Bounty: mission start (derived)" (derived, tick 0, open) |
| [149-act_1.png](149-act_1.png) | 2 | act_1 | open / red_canyons | Fresh in Dry Gulch: You ride into Dry Gulch broke, so take paying jobs from Rosa Quill at Rosa's Saloon. |
| [150-act_2.png](150-act_2.png) | 3.3 | act_2 | open / red_canyons | Wanted Man: Your bounty is doubled, so buy a safe place in Dry Gulch and get Mabel Hatch out of Vane's reach. |
| [151-quest_started.png](151-quest_started.png) | 6.2 | quest_started | open / red_canyons | a2_rattler_bounty: Defeat 4 Rattler Bandits in the Railhead Yards (0 of 4). |
| [152-mission_started.png](152-mission_started.png) | 8.4 | mission_started | open / red_canyons | Rattler Bounty: Defeat 4 Rattler Bandits in the Railhead Yards (0 of 4). |
| [153-death.png](153-death.png) | 28.3 | death | open / railhead_yards | A Rattler Bandit knocked you down in the Railhead Yards. Keep out of its reach and strike between its attacks. Fight one enemy at a time where you can. It cost you 91 Silver Dollars. |
| [154-periodic.png](154-periodic.png) | 32.9 | periodic | open / dry_gulch | Defeat 4 Rattler Bandits in the Railhead Yards (0 of 4). |
| [155-periodic.png](155-periodic.png) | 70.7 | periodic | open / dry_gulch | Defeat 4 Rattler Bandits in the Railhead Yards (0 of 4). |
| [156-state_a3_tin_star_hunt.png](156-state_a3_tin_star_hunt.png) | 0.4 | state_a3_tin_star_hunt | open / mesa_ranches | loaded "Tin Star Hunt: mission start (derived)" (derived, tick 0, open) |
| [157-act_1.png](157-act_1.png) | 1.8 | act_1 | open / mesa_ranches | Fresh in Dry Gulch: You ride into Dry Gulch broke, so take paying jobs from Rosa Quill at Rosa's Saloon. |
| [158-act_2.png](158-act_2.png) | 3.2 | act_2 | open / mesa_ranches | Wanted Man: Your bounty is doubled, so buy a safe place in Dry Gulch and get Mabel Hatch out of Vane's reach. |
| [159-act_3.png](159-act_3.png) | 4.1 | act_3 | open / mesa_ranches | End of the Line: Vane's men took Sam Tully, so break Vane's hold on Railhead Yards, free Sam and get the Trestle Key. |
| [160-quest_started.png](160-quest_started.png) | 7 | quest_started | open / mesa_ranches | a3_tin_star_hunt: Pick up the Tin Star Badges in the Mesa Ranches. |
| [161-mission_started.png](161-mission_started.png) | 8.6 | mission_started | open / mesa_ranches | Tin Star Hunt: Pick up the Tin Star Badges in the Mesa Ranches. |
| [162-periodic.png](162-periodic.png) | 32.5 | periodic | open / mesa_ranches | Pick up the Tin Star Badges in the Mesa Ranches. |
| [163-periodic.png](163-periodic.png) | 63.4 | periodic | open / mesa_ranches | Pick up the Tin Star Badges in the Mesa Ranches. |
| [164-quest_advanced.png](164-quest_advanced.png) | 70.6 | quest_advanced | open / mesa_ranches | a3_tin_star_hunt: Collect 6 Tin Star Badgess (1 of 6). 1 is in the Mesa Ranches. |

## Travel

| From | To | Tiles by route | How | Sim s | Ridden s | On foot s | Tiles/s | Crashes | Skids | Condition | Reached |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 3.5,4.5 | the way out | 7 | on foot | 66.7 | 0 | 56.7 | 0.1 | 0 | 0 |  | no |
| 4.6,4.8 | Rosa Quill | 2 | on foot | 9.4 | 0 | 1.1 | 0.2 | 0 | 0 |  | yes |
| 3.3,3.4 | the way out | 8 | on foot | 6.2 | 0 | 1.3 | 1.3 | 0 | 0 |  | no |
| 195.5,64.5 | Stagecoach Road | 74 | on foot | 30.7 | 0 | 25 | 2.4 | 0 | 0 |  | no |
| 7,7.5 | the way out | 74 | on foot | 1.6 | 0 | 0 | 46.3 | 0 | 0 |  | no |
| 195.5,64.5 | Stagecoach Road | 74 | on foot | 32 | 0 | 23.9 | 2.3 | 0 | 0 |  | yes |
| 222.5,127.4 | a Bandit Gunner | 33 | on foot | 18.7 | 0 | 3.8 | 1.8 | 0 | 0 |  | no |
| 4.6,4.8 | the way out | 6 | on foot | 8.1 | 0 | 2.5 | 0.7 | 0 | 0 |  | no |
| 195.5,64.5 | Pike's Gunsmith | 5 | on foot | 45.9 | 0 | 34.5 | 0.1 | 0 | 0 |  | no |
| 9,9.5 | Otis Pike | 4 | on foot | 13.8 | 0 | 2.6 | 0.3 | 0 | 0 |  | yes |
| 9.5,7.1 | the way out | 5 | on foot | 7 | 0 | 2.1 | 0.7 | 0 | 0 |  | no |
| 185,139.6 | Jody Reed | 3 | on foot | 127.1 | 0 | 2.1 | 0.0 | 0 | 0 |  | no |
| 121.7,150.5 | Rosa's Saloon | 11 | on foot | 76.7 | 0 | 5.6 | 0.1 | 0 | 0 |  | no |
| 7,7.5 | Rosa Quill | 5 | on foot | 11.4 | 0 | 4.9 | 0.4 | 0 | 0 |  | yes |
| 206.2,84 | Rosa's Saloon | 25 | on foot | 7 | 0 | 2.3 | 3.6 | 0 | 0 |  | no |
| 6,6.5 | the way out | 2 | on foot | 5.5 | 0 | 1 | 0.4 | 0 | 0 |  | no |
| 208.5,80.5 | Rosa's Saloon | 25 | on foot | 9.9 | 0 | 4.3 | 2.5 | 0 | 0 |  | no |
| 6,6.5 | the way out | 2 | on foot | 4.6 | 0 | 1.4 | 0.4 | 0 | 0 |  | no |
| 208.5,80.5 | Rosa's Saloon | 25 | on foot | 6.9 | 0 | 4.2 | 3.6 | 0 | 0 |  | no |
| 6,6.5 | the way out | 2 | on foot | 6.4 | 0 | 1.4 | 0.3 | 0 | 0 |  | no |
| 208.5,80.5 | Rosa's Saloon | 25 | on foot | 6.6 | 0 | 4.1 | 3.8 | 0 | 0 |  | no |
| 6,6.5 | the way out | 2 | on foot | 6.3 | 0 | 0.5 | 0.3 | 0 | 0 |  | no |
| 208.5,80.5 | Rosa's Saloon | 25 | on foot | 6.9 | 0 | 4.8 | 3.6 | 0 | 0 |  | no |
| 6,6.5 | the way out | 2 | on foot | 6 | 0 | 1.4 | 0.3 | 0 | 0 |  | no |
| 208.5,80.5 | Rosa's Saloon | 25 | on foot | 6.1 | 0 | 3.7 | 4.1 | 0 | 0 |  | no |
| 6,6.5 | the way out | 2 | on foot | 5.5 | 0 | 1 | 0.4 | 0 | 0 |  | no |
| 98.2,136.4 | Sheriff Amos Brand | 27 | on foot | 9 | 0 | 0.8 | 3.0 | 0 | 0 |  | no |
| 98.3,138.9 | a Rattler Bandit | 33 | on foot | 5.2 | 0 | 4.2 | 6.3 | 0 | 0 |  | no |
| 72,134.4 | a Rattler Bandit | 15 | on foot | 0.9 | 0 | 0 | 16.7 | 0 | 0 |  | no |
| 70.5,133.9 | a Rattler Bandit | 7 | on foot | 0.8 | 0 | 0 | 8.8 | 0 | 0 |  | yes |
| 70.4,133.9 | a Rattler Bandit | 4 | on foot | 5 | 0 | 2.1 | 0.8 | 0 | 0 |  | no |
| 70,128.7 | a Rattler Bandit | 3 | on foot | 9.7 | 0 | 0 | 0.3 | 0 | 0 |  | no |
| 4.6,4.8 | the way out | 6 | on foot | 4.9 | 0 | 1.3 | 1.2 | 0 | 0 |  | no |
| 195.5,64.5 | Mabel Hatch | 5 | on foot | 129.4 | 0 | 117.5 | 0.0 | 0 | 0 |  | yes |
| 103.9,71.3 | Hank Moss | 61 | on foot | 36.6 | 0 | 36.1 | 1.7 | 0 | 0 |  | no |
| 117.5,57.8 | Hank Moss | 37 | on foot | 0.8 | 0 | 0 | 46.3 | 0 | 0 |  | no |
| 117.3,57.3 | Hank Moss | 35 | on foot | 0.8 | 0 | 0 | 43.8 | 0 | 0 |  | no |
| 117.6,54.3 | Hank Moss | 39 | on foot | 0.9 | 0 | 0 | 43.3 | 0 | 0 |  | no |
| 119,50.7 | Hank Moss | 39 | on foot | 2.2 | 0 | 0 | 17.7 | 0 | 0 |  | no |
| 119.4,49.8 | an Iron Guard | 44 | on foot | 122.7 | 0 | 20.9 | 0.4 | 0 | 0 |  | no |
| 173.3,69.8 | Rosa's Saloon | 2 | on foot | 18.8 | 0 | 0 | 0.1 | 0 | 0 |  | no |
| 7,7.5 | Rosa Quill | 5 | on foot | 11 | 0 | 1.6 | 0.5 | 0 | 0 |  | yes |
| 3.1,4.3 | the way out | 7 | on foot | 6.5 | 0 | 1.9 | 1.1 | 0 | 0 |  | no |
| 186.2,144 | Rosa's Saloon | 87 | on foot | 5.6 | 0 | 87.5 | 15.5 | 0 | 0 |  | no |
| 99.5,144.5 | a Rattler Bandit | 33 | on foot | 4.3 | 0 | 3.6 | 7.7 | 0 | 0 |  | no |
| 99.5,117.4 | a Rattler Bandit | 11 | on foot | 3.2 | 0 | 0 | 3.4 | 0 | 0 |  | yes |
| 97.3,113.7 | a Rattler Bandit | 6 | on foot | 1.3 | 0 | 0 | 4.6 | 0 | 0 |  | no |
| 97.5,113.7 | a Rattler Bandit | 7 | on foot | 2.1 | 0 | 0 | 3.3 | 0 | 0 |  | yes |
| 101.4,113.6 | a Rattler Bandit | 4 | on foot | 10.6 | 0 | 0 | 0.4 | 0 | 0 |  | no |
| 240.5,120.5 | the Tin Star Badges | 67 | on foot | 61.1 | 0 | 57.6 | 1.1 | 0 | 0 |  | yes |

## Findings

| Type | What | When | Detail | Shot |
|---|---|---|---|---|
| hud | truncated | first tick 34, seen 7x | div.gx-cl-after "THENBorrowed Horse: Steal the Ranch Horse at the Old Stable " is cut short with an ellipsis (285x47 in 285x31) @918,184 285x31 | 007-state_borrowed_horse.png |
| hud | over-modal | first tick 1287, seen 2x | div.gx-ow-actchip[Act 1 of 3] "Act 1 of 3" is drawn over the open screen (div.gx-screen.gx-scrim "What now? H or Esc back to the game ) at 5 of 5 sample points @594,684 93x21 | 016-what_now.png |
| hud | truncated | first tick 1096, seen 3x | div.gx-cl-after "THENStagecoach Road Job: Reach Stagecoach Road in the Mesa R" is cut short with an ellipsis (285x47 in 285x31) @918,184 285x31 | 031-state_stagecoach_road_job.png |
| hud | truncated | first tick 6944, seen 10x | div.gx-cl-after "THENPowder for Pike: Ride to Horseshoe Corral in the Mesa Ra" is cut short with an ellipsis (285x47 in 285x31) @918,204 285x31 | 044-state_powder_for_pike.png |
| hud | overlap | first tick 8927, seen 35x | div.gx-city-armor[Armour 100 percent] "Armour" overlaps div.gx-tl "0/6" by 43x14 @12,96 46x16 | 062-mission_passed.png |
| hud | overlap | first tick 14015, seen 1x | div.gx-fl-top "STREET EVENT A trader has stopped to the southwest, in the M" overlaps div.gx-center "NEW OBJECTIVE Talk to Jody Reed at Windmill Lookout in the M" by 388x30 @379,121 388x112 | 071-quest_started.png |
| hud | overlap | first tick 18542, seen 10x | div.gx-city-armor[Armour 55 percent] "Armour" overlaps div.gx-tl "1/6" by 43x14 @12,96 46x16 | 075-stuck_1.png |
| hud | truncated | first tick 21160, seen 3x | div.gx-cl-after "THENA Roof of Your Own: Buy Old Stable in Dry Gulch for 400 " is cut short with an ellipsis (285x47 in 285x31) @918,184 285x31 | 081-building.png |
| hud | over-modal | first tick 21331, seen 1x | div.gx-ow-actchip[Act 2 of 3] "Act 2 of 3" is drawn over the open screen (div.gx-screen.gx-ow-sleep[Sleeping until morning] "Sleeping ) at 5 of 5 sample points @594,684 93x21 | 082-sleep.png |
| hud | truncated | first tick 20367, seen 10x | div.gx-cl-after "THENWitness Ride: Talk to Mabel Hatch at Mabel's Depot in th" is cut short with an ellipsis (285x47 in 285x31) @918,204 285x31 | 090-building.png |
| hud | overlap | first tick 22554, seen 2x | div.gx-city-armor[Armour 60 percent] "Armour" overlaps div.gx-tl "0/6" by 43x14 @12,96 46x16 | 111-quest_started.png |
| hud | truncated | first tick 26037, seen 1x | div.gx-cl-after "THENWagon Fire: Wreck 3 Supply Wagons at Horseshoe Corral in" is cut short with an ellipsis (285x47 in 285x31) @918,201 285x31 | 118-periodic.png |
| hud | truncated | first tick 30941, seen 8x | div.gx-cl-after "THENGet Sam Out: Follow Hank Moss to Powder Shed in the Rail" is cut short with an ellipsis (285x47 in 285x31) @918,201 285x31 | 121-state_get_sam_out.png |
| hud | truncated | first tick 43998, seen 1x | span.gx-ow-route-l "the way to the Trestle Bridge" is cut short with an ellipsis (194x16 in 172x16) @38,621 172x16 | 143-guide.png |
| stuck | episode 1 | sim 66.4s | open/dry_gulch at 195.4,64.6: "Reach Stagecoach Road in the Mesa Ranches." how "Follow the route on the minimap to the marker. Press {interact} beside a mount to get on and get there faster."; 67.5 tiles from Stagecoach Road; tried follow the guide marker | 037-stuck_1.png |
| stuck | episode 2 | sim 97.7s | open/dry_gulch at 195.4,64.6: "Reach Stagecoach Road in the Mesa Ranches." how "Follow the route on the minimap to the marker. Press {interact} beside a mount to get on and get there faster."; 67.6 tiles from Stagecoach Road; tried follow the guide marker, jump, back off, re-path | 040-stuck_2.png |
| stuck | episode 1 | sim 191.9s | open/mesa_ranches at 204,137.2: "Talk to Jody Reed at Windmill Lookout in the Mesa Ranches." how "Walk up to Jody Reed and press {interact}."; 41.9 tiles from Jody Reed; tried follow the guide marker | 064-stuck_1.png |
| stuck | episode 2 | sim 217.6s | open/mesa_ranches at 203.4,136.8: "Talk to Jody Reed at Windmill Lookout in the Mesa Ranches." how "Walk up to Jody Reed and press {interact}."; 42.3 tiles from Jody Reed; tried follow the guide marker, jump, back off, re-path | 066-stuck_2.png |
| stuck | episode 1 | sim 308.9s | open/red_canyons at 63.9,148: "Talk to Rosa Quill in Rosa's Saloon in Dry Gulch." how "Walk up to Rosa Quill and press {interact}."; 156.3 tiles from Rosa's Saloon; tried follow the guide marker | 075-stuck_1.png |
| stuck | episode 2 | sim 334.6s | open/railhead_yards at 76.6,112.3: "Talk to Rosa Quill in Rosa's Saloon in Dry Gulch." how "Walk up to Rosa Quill and press {interact}."; 128.5 tiles from Rosa's Saloon; tried follow the guide marker, jump, back off, re-path | 078-stuck_2.png |
| injected | jump | sim 13.1s | start from borrowed_horse.json: loaded "Borrowed Horse: mission start (plan)" (plan, tick 0, int_rosas_saloon) |  |
| injected | jump | sim 92.8s | start from stagecoach_road_job.json: loaded "Stagecoach Road Job: mission start (chain)" (chain, tick 1072, int_rosas_saloon) |  |
| injected | jump | sim 97.7s | moved to the marker (Stagecoach Road) at 222.5,126.5 |  |
| injected | jump | sim 109.6s | start from powder_for_pike.json: loaded "Powder for Pike: mission start (chain)" (chain, tick 6919, int_rosas_saloon) |  |
| injected | jump | sim 211.9s | start from the_couriers_trail.json: loaded "The Courier's Trail: mission start (chain)" (chain, tick 8599, open) |  |
| injected | jump | sim 217.6s | moved to the marker (Jody Reed) at 240.5,116.5 |  |
| injected | jump | sim 239.2s | start from a_roof_of_your_own.json: loaded "A Roof of Your Own: mission start (chain)" (chain, tick 16398, open) |  |
| injected | jump | sim 334.6s | moved to the marker (Rosa's Saloon) at 195.5,63.7 |  |
| injected | jump | sim 366.5s | start from witness_ride.json: loaded "Witness Ride: mission start (chain)" (chain, tick 19241, open) |  |
| injected | jump | sim 414s | start from who_holds_the_ledger.json: loaded "Who Holds the Ledger: mission start (chain)" (chain, tick 21736, open) |  |
| injected | jump | sim 454.8s | start from wagon_fire.json: loaded "Wagon Fire: mission start (chain)" (chain, tick 23790, int_rosas_saloon) |  |
| injected | jump | sim 488.3s | start from get_sam_out.json: loaded "Get Sam Out: mission start (chain)" (chain, tick 30909, open) |  |
| injected | jump | sim 608.3s | start from showdown_at_the_high_span.json: loaded "Showdown at the High Span: mission start (chain)" (chain, tick 38878, open) |  |
| injected | jump | sim 740.3s | start from a1_horseshoe_dash.json: loaded "Horseshoe Dash: mission start (derived)" (derived, tick 0, open) |  |
| injected | jump | sim 93.3s | start from a2_rattler_bounty.json: loaded "Rattler Bounty: mission start (derived)" (derived, tick 0, open) |  |
| injected | jump | sim 92s | start from a3_tin_star_hunt.json: loaded "Tin Star Hunt: mission start (derived)" (derived, tick 0, open) |  |
| death | death | sim 398.5s | open/railhead_yards at 70.6,130.7: A Rattler Bandit knocked you down in the Railhead Yards. Keep out of its reach and strike between its attacks. Fight one enemy at a time where you can. It cost you 46 Silver Dollars.; nearest foe rattler_bandit at 0.55 tiles |  |
| death | death | sim 28.2s | open/railhead_yards at 98.3,116.1: A Rattler Bandit knocked you down in the Railhead Yards. Keep out of its reach and strike between its attacks. Fight one enemy at a time where you can. It cost you 91 Silver Dollars.; nearest foe rattler_bandit at 0.49 tiles |  |
| hazard | touch | sim 699.6s | open from 172.9,69.8 put back at 195.5,64.5, health 100/100 |  |

## Totals

- Sim time played: 1204 s (20.1 min); wall time 24.1 min
- Got without injection: until sim 97.7s, "Reach Stagecoach Road in the Mesa Ranches."
- Ending reached: no
- Events seen: spawn 251, vehicle 214, tell 78, ambience 71, shake 61, shoot 54, lesson 40, hit 39, attack 37, crash 34, hitstop 31, mission 30, dialogue 29, move_fx 29, toast 27, player_hurt 26, flash 26, hint 25, building 25, area 25, object 18, discover 14, quest 13, money 12, say 11, pickup 11, save 10, act 8, rep 7, banner 6, call 6, world_event 4, clock 4, respawn 3, secret 2, checkpoint 2, death 2, wanted 2, crime 1, busted 1
