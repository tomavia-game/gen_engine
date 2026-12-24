# Live playthrough: Raft Home

- Page: http://127.0.0.1:5405/player.html (game )
- View: top, open world (survival); renderer 3d; camera game default; size 1280x720 (played at 640x360)
- Key bindings (player): ArrowUp pressed as KeyW, ArrowDown pressed as KeyS, ArrowLeft pressed as KeyA, ArrowRight pressed as KeyD, Space pressed as ShiftLeft, ShiftRight pressed as ShiftLeft, @exit pressed as KeyE, @handbrake pressed as ShiftLeft, @horn pressed as KeyG
- Mode: tour; started from study-runs/f/palm-castaway/states/roof_before_dark.json,study-runs/f/palm-castaway/states/supper_at_tamos_hut.json,study-runs/f/palm-castaway/states/stone_for_a_pick.json,study-runs/f/palm-castaway/states/break_the_vine_seal-3.json,study-runs/f/palm-castaway/states/nell_in_the_dark.json,study-runs/f/palm-castaway/states/the_iron_vein-2.json,study-runs/f/palm-castaway/states/break_the_basalt.json,study-runs/f/palm-castaway/states/key_of_sunstone.json,study-runs/f/palm-castaway/states/the_sail_of_magmaw-2.json,study-runs/f/palm-castaway/states/a1_lagoon_fishing.json,study-runs/f/palm-castaway/states/a2_turtle_friend.json,study-runs/f/palm-castaway/states/a3_lagoon_stashes.json; started 2026-12-24T02:00:59.136Z
- Played 520 sim seconds in 15.2 wall minutes (0.57 sim s per wall s) over 12 saved state(s)
- Sizes: played at 640x360, resized to 1280x720 for each screenshot and its DOM pass (154 resizes, 21 did not settle in time)
  - Playing at 640x360: 10.32 wall min, 442.9 sim s, 9.21 frames/s, 42.92 sim s per wall min
  - Shooting at 1280x720: 4.89 wall min, 101.2 sim s, 4.27 frames/s, 20.68 sim s per wall min
  - Overall: 35.77 sim s per wall min
- Frame rate at the beats (the page's 2 s window, mixed sizes when playing smaller): median 6.9 fps (min 2.5, max 19); software WebGL, so judge durations by sim time
- Quest stages passed: 1
- Quests done: 8; no injected jump
- Ending: not reached
- Deaths: 0 (by the sim's death event); hazard touches put back on safe ground: 0; stuck points: 1; injected jumps: 12; screenshots: 77
- Boss touch: magmaw: could not reach its body within 6 s (stopped 7.61 tiles away) (100 -> 100)
- Errors: 0 console/page errors; 0 failed requests; 11 distinct HUD findings

## Saved states played

| State | Mission | Sim s played | Mission passed | Injected jumps | Result | Loaded |
|---|---|---|---|---|---|---|
| roof_before_dark.json | - | 42.3 | no | 0 | time | loaded "Roof Before Dark: mission start (chain)" (chain, tick 1021, open) |
| supper_at_tamos_hut.json | - | 43.5 | no | 0 | time | loaded "Supper at Tamo's Hut: mission start (chain)" (chain, tick 5187, open) |
| stone_for_a_pick.json | - | 44.1 | no | 0 | time | loaded "Stone for a Pick: mission start (chain)" (chain, tick 6773, open) |
| break_the_vine_seal-3.json | break_the_vine_seal | 43.7 | no | 0 | time | loaded "Break the Vine Seal: stage 3: Talk to Tamo in Tamo's Hut in the Palm Jungle and make your choice." (chain, tick  |
| nell_in_the_dark.json | - | 44.1 | no | 0 | time | loaded "Nell in the Dark: mission start (chain)" (chain, tick 20282, int_tamos_hut) |
| the_iron_vein-2.json | the_iron_vein | 42 | no | 0 | time | loaded "The Iron Vein: stage 2: Defeat a Stone Guardian in the Vine Temple." (chain, tick 28067, open) |
| break_the_basalt.json | - | 42.6 | no | 0 | time | loaded "Break the Basalt: mission start (chain)" (chain, tick 37409, open) |
| key_of_sunstone.json | - | 43.3 | no | 0 | time | loaded "Key of Sunstone: mission start (chain)" (chain, tick 44092, open) |
| the_sail_of_magmaw-2.json | the_sail_of_magmaw | 45.8 | no | 0 | time | loaded "The Sail of Magmaw: stage 2: Defeat Magmaw in the Fire Crater." (chain, tick 60892, fire_crater) |
| a1_lagoon_fishing.json | - | 44.3 | no | 0 | time | loaded "Lagoon Fishing: mission start (derived)" (derived, tick 0, open) |
| a2_turtle_friend.json | - | 42 | no | 0 | time | loaded "Turtle Friend: mission start (derived)" (derived, tick 0, open) |
| a3_lagoon_stashes.json | - | 42.4 | no | 0 | time | loaded "Lagoon Stashes: mission start (derived)" (derived, tick 0, open) |

## Run

| Shot | Sim s | Beat | Area | Guide / note |
|---|---|---|---|---|
| [001-page.png](001-page.png) | 0.2 | page | open / wreck_beach | gen_engine player |
| [002-title.png](002-title.png) | 4.6 | title | open / wreck_beach | Raft Home \| Gather wood and stone, craft tools, break the seals and sail home from the volcano. \| YOUR GOAL \| Defeat Magmaw in the Fire Crater, then bring 3 Raft Parts to Raft Dock. \| Press \| Enter \| to begin |
| [003-intro_1.png](003-intro_1.png) | 7.1 | intro_1 | open / wreck_beach | Start in Wreck Beach. Talk to Captain Rosa at the Driftwood Camp. \| Press \| Enter \| to continue \| Skip \| Esc |
| [004-intro_2.png](004-intro_2.png) | 9.6 | intro_2 | open / wreck_beach | Keep your fire lit, because Night Crabs come out after dark. \| Press \| Enter \| to start \| Skip \| Esc |
| [005-briefing.png](005-briefing.png) | 12.2 | briefing | open / wreck_beach | Captain Rosa \| 2 m \| NEXT \| Talk to Captain Rosa at Driftwood Camp on Wreck Beach. \| Captain Rosa offers Tools from Driftwood. \| HOW \| Walk up to Captain Rosa and press \| E \| . \| THENTools from Driftwood: Chop 4 |
| [006-first_play.png](006-first_play.png) | 14.9 | first_play | open / wreck_beach | Talk to Captain Rosa at Driftwood Camp on Wreck Beach. |
| [007-state_roof_before_dark.png](007-state_roof_before_dark.png) | 17.6 | state_roof_before_dark | open / palm_jungle | loaded "Roof Before Dark: mission start (chain)" (chain, tick 1021, open) |
| [008-act_1.png](008-act_1.png) | 19.4 | act_1 | open / palm_jungle | Washed Ashore: Your ship sank and you are stuck on Wreck Beach. Build tools and a safe camp with Captain Rosa before night. |
| [009-mission_passed.png](009-mission_passed.png) | 20.9 | mission_passed | open / palm_jungle | Tools from Driftwood: Mission passed. You earned 50 Shells. |
| [010-what_now.png](010-what_now.png) | 23.8 | what_now | open / palm_jungle | Captain Rosa \| NEXT \| Talk to Captain Rosa at Driftwood Camp on Wreck Beach. \| Captain Rosa offers Roof Before Dark. \| HOW \| Walk up to Captain Rosa and press \| E \| . \| THENRoof Before Dark: Place 6 blocks at Dri |
| [011-district_wreck_beach.png](011-district_wreck_beach.png) | 26.4 | district_wreck_beach | open / wreck_beach | Talk to Captain Rosa at Driftwood Camp on Wreck Beach. |
| [012-map.png](012-map.png) | 41.3 | map | open / wreck_beach | NEXT \| Talk to Captain Rosa at Driftwood Camp on Wreck Beach. \| Captain Rosa offers Roof Before Dark. \| HOW \| Walk up to Captain Rosa and press \| E \| . \| THENRoof Before Dark: Place 6 blocks at Driftwood Camp. \|  |
| [013-periodic.png](013-periodic.png) | 50.3 | periodic | open / wreck_beach | Talk to Captain Rosa at Driftwood Camp on Wreck Beach. |
| [014-weapon_wheel.png](014-weapon_wheel.png) | 54 | weapon_wheel | open / wreck_beach | Captain Rosa \| NEXT \| Talk to Captain Rosa at Driftwood Camp on Wreck Beach. \| Captain Rosa offers Roof Before Dark. \| HOW \| Walk up to Captain Rosa and press \| E \| . \| THENRoof Before Dark: Place 6 blocks at Dri |
| [015-state_supper_at_tamos_hut.png](015-state_supper_at_tamos_hut.png) | 87.1 | state_supper_at_tamos_hut | open / wreck_beach | loaded "Supper at Tamo's Hut: mission start (chain)" (chain, tick 5187, open) |
| [016-pause_menu.png](016-pause_menu.png) | 89 | pause_menu | open / wreck_beach | Captain Rosa \| 25 m \| NEXT \| Talk to Captain Rosa at Driftwood Camp on Wreck Beach. \| Captain Rosa offers Supper at Tamo's Hut. \| HOW \| Walk up to Captain Rosa and press \| E \| . \| THENSupper at Tamo's Hut: Reach |
| [017-periodic.png](017-periodic.png) | 118.9 | periodic | open / wreck_beach | Talk to Captain Rosa at Driftwood Camp on Wreck Beach. |
| [018-dialogue.png](018-dialogue.png) | 126.2 | dialogue | open / wreck_beach | Captain Rosa: Reach Tamo's Hut in the Palm Jungle. He trades for Shells and knows the island. Mind the boar. |
| [019-offer.png](019-offer.png) | 128.9 | offer | open / wreck_beach | Supper at Tamo's Hut: Reach Tamo's Hut in the Palm Jungle. |
| [020-state_stone_for_a_pick.png](020-state_stone_for_a_pick.png) | 113.5 | state_stone_for_a_pick | open / palm_jungle | loaded "Stone for a Pick: mission start (chain)" (chain, tick 6773, open) |
| [021-periodic.png](021-periodic.png) | 145.7 | periodic | open / palm_jungle | Talk to Tamo in Tamo's Hut in the Palm Jungle. |
| [022-state_break_the_vine_seal-3.png](022-state_break_the_vine_seal-3.png) | 321.4 | state_break_the_vine_seal-3 | open / palm_jungle | loaded "Break the Vine Seal: stage 3: Talk to Tamo in Tamo's Hut in the Palm Jungle and make your choice." (chain, tick 19246, open) |
| [023-periodic.png](023-periodic.png) | 354.6 | periodic | open / palm_jungle | Talk to Tamo in Tamo's Hut in the Palm Jungle and make your choice. |
| [024-state_nell_in_the_dark.png](024-state_nell_in_the_dark.png) | 338.6 | state_nell_in_the_dark | int_tamos_hut / palm_jungle | loaded "Nell in the Dark: mission start (chain)" (chain, tick 20282, int_tamos_hut) |
| [025-shop.png](025-shop.png) | 340.8 | shop | int_tamos_hut / palm_jungle | tamo: cooked_fish 20, coconut 20, iron_armor 60, coconut_bomb 150 |
| [026-shop_bought.png](026-shop_bought.png) | 344.1 | shop_bought | int_tamos_hut / palm_jungle | Cooked Fish, 20 |
| [027-mission_passed.png](027-mission_passed.png) | 346.3 | mission_passed | int_tamos_hut / palm_jungle | Break the Vine Seal: Mission passed. You earned 120 Shells. |
| [028-call.png](028-call.png) | 348.1 | call | int_tamos_hut / palm_jungle | The Fire Torch is yours. Nell the cook may be lost inside the temple. |
| [029-area_open.png](029-area_open.png) | 357.5 | area_open | open / palm_jungle | from int_tamos_hut |
| [030-guide.png](030-guide.png) | 359.1 | guide | open / palm_jungle | Talk to Captain Rosa at Driftwood Camp on Wreck Beach. |
| [031-building.png](031-building.png) | 366.6 | building | int_tamos_hut / palm_jungle | went into a building |
| [032-area_int_tamos_hut.png](032-area_int_tamos_hut.png) | 368.2 | area_int_tamos_hut | int_tamos_hut / palm_jungle | from open |
| [033-guide.png](033-guide.png) | 369.9 | guide | int_tamos_hut / palm_jungle | Talk to Captain Rosa at Driftwood Camp on Wreck Beach. Leave Tamo's Hut. |
| [034-periodic.png](034-periodic.png) | 372.2 | periodic | int_tamos_hut / palm_jungle | Talk to Captain Rosa at Driftwood Camp on Wreck Beach. Leave Tamo's Hut. |
| [035-guide.png](035-guide.png) | 380.2 | guide | open / palm_jungle | Talk to Captain Rosa at Driftwood Camp on Wreck Beach. |
| [036-state_the_iron_vein-2.png](036-state_the_iron_vein-2.png) | 468.4 | state_the_iron_vein-2 | open / vine_temple | loaded "The Iron Vein: stage 2: Defeat a Stone Guardian in the Vine Temple." (chain, tick 28067, open) |
| [037-district_vine_temple.png](037-district_vine_temple.png) | 470.2 | district_vine_temple | open / vine_temple | Defeat a Stone Guardian in the Vine Temple. |
| [038-quest_advanced.png](038-quest_advanced.png) | 487.9 | quest_advanced | open / vine_temple | the_iron_vein: Mine 3 Iron Ore in the Vine Temple. |
| [039-guide.png](039-guide.png) | 493.3 | guide | open / vine_temple | Go back to Driftwood Camp before dark. |
| [040-periodic.png](040-periodic.png) | 500.5 | periodic | open / vine_temple | Go back to Driftwood Camp before dark. |
| [041-state_break_the_basalt.png](041-state_break_the_basalt.png) | 624.1 | state_break_the_basalt | open / vine_temple | loaded "Break the Basalt: mission start (chain)" (chain, tick 37409, open) |
| [042-eat.png](042-eat.png) | 653.6 | eat | open / vine_temple | Eat Cooked Fish, you have 3 |
| [043-stuck_1.png](043-stuck_1.png) | 655.7 | stuck_1 | open / vine_temple | Talk to Captain Rosa at Driftwood Camp on Wreck Beach. \| 108.1 tiles from the marker \| no walkable way to the marker |
| [044-periodic.png](044-periodic.png) | 660.1 | periodic | open / vine_temple | Talk to Captain Rosa at Driftwood Camp on Wreck Beach. |
| [045-state_key_of_sunstone.png](045-state_key_of_sunstone.png) | 735.5 | state_key_of_sunstone | open / ash_slopes | loaded "Key of Sunstone: mission start (chain)" (chain, tick 44092, open) |
| [046-district_ash_slopes.png](046-district_ash_slopes.png) | 737.5 | district_ash_slopes | open / ash_slopes | Talk to Ember at Sunstone Ridge on the Ash Slopes. |
| [047-dialogue.png](047-dialogue.png) | 740.3 | dialogue | open / ash_slopes | Ember: Lava Toads guard the ridge. Move when they mark the ground. End Magmaw. The slopes burn too long. |
| [048-mission_passed.png](048-mission_passed.png) | 743.4 | mission_passed | open / ash_slopes | Break the Basalt: Mission passed. You earned 250 Shells. |
| [049-dialogue.png](049-dialogue.png) | 753.6 | dialogue | open / ash_slopes | Ember: Gather 3 Sunstones on the Ash Slopes, castaway. I teach you the Crater Key and you get a Raft Part. |
| [050-offer.png](050-offer.png) | 758.2 | offer | open / ash_slopes | Key of Sunstone: Mine 3 Sunstone on the Ash Slopes. |
| [051-quest_started.png](051-quest_started.png) | 761.3 | quest_started | open / ash_slopes | key_of_sunstone: Mine 3 Sunstone on the Ash Slopes. |
| [052-mission_started.png](052-mission_started.png) | 764.4 | mission_started | open / ash_slopes | Key of Sunstone: Mine 3 Sunstone on the Ash Slopes. |
| [053-call.png](053-call.png) | 766.8 | call | open / ash_slopes | Lava Toads spit at where you stand. Keep moving. |
| [054-periodic.png](054-periodic.png) | 769.8 | periodic | open / ash_slopes | Mine 3 Sunstone on the Ash Slopes. |
| [055-state_the_sail_of_magmaw-2.png](055-state_the_sail_of_magmaw-2.png) | 1015.4 | state_the_sail_of_magmaw-2 | fire_crater | loaded "The Sail of Magmaw: stage 2: Defeat Magmaw in the Fire Crater." (chain, tick 60892, fire_crater) |
| [056-district_fire_crater.png](056-district_fire_crater.png) | 1018.3 | district_fire_crater | fire_crater | Defeat Magmaw in the Fire Crater. |
| [057-boss_magmaw.png](057-boss_magmaw.png) | 1027.2 | boss_magmaw | fire_crater | I am Magmaw, Tusk of the Mountain! I broke your sail and I will break you. Watch the shadows on the ground! |
| [058-boss_touch_magmaw.png](058-boss_touch_magmaw.png) | 1032.8 | boss_touch_magmaw | fire_crater | could not reach its body within 6 s (stopped 7.61 tiles away): health 100 -> 100, 0 hit(s) for 0 while touching, 6.83 s after the intro |
| [059-periodic.png](059-periodic.png) | 1053 | periodic | fire_crater | Defeat Magmaw in the Fire Crater. |
| [060-state_a1_lagoon_fishing.png](060-state_a1_lagoon_fishing.png) | 0.6 | state_a1_lagoon_fishing | open / wreck_beach | loaded "Lagoon Fishing: mission start (derived)" (derived, tick 0, open) |
| [061-act_1.png](061-act_1.png) | 2.3 | act_1 | open / wreck_beach | Washed Ashore: Your ship sank and you are stuck on Wreck Beach. Build tools and a safe camp with Captain Rosa before night. |
| [062-dialogue.png](062-dialogue.png) | 30.2 | dialogue | open / wreck_beach | Captain Rosa: Gather 4 Logs on Wreck Beach, deckhand. You get Planks for a Workbench and an axe. My leg stops me, so you chop. |
| [063-offer.png](063-offer.png) | 33.3 | offer | open / wreck_beach | Roof Before Dark: Place 6 blocks at Driftwood Camp. |
| [064-periodic.png](064-periodic.png) | 35.9 | periodic | open / wreck_beach | Talk to Captain Rosa at Driftwood Camp on Wreck Beach. |
| [065-offer.png](065-offer.png) | 43.2 | offer | open / wreck_beach | Roof Before Dark: Place 6 blocks at Driftwood Camp. |
| [066-state_a2_turtle_friend.png](066-state_a2_turtle_friend.png) | 0.6 | state_a2_turtle_friend | open / wreck_beach | loaded "Turtle Friend: mission start (derived)" (derived, tick 0, open) |
| [067-act_1.png](067-act_1.png) | 2.3 | act_1 | open / wreck_beach | Washed Ashore: Your ship sank and you are stuck on Wreck Beach. Build tools and a safe camp with Captain Rosa before night. |
| [068-act_2.png](068-act_2.png) | 3.8 | act_2 | open / wreck_beach | Into the Temple: Dax wants your raft. Break the vine seal, light the Vine Temple and forge the Iron Pick. |
| [069-dialogue.png](069-dialogue.png) | 31.8 | dialogue | open / wreck_beach | Captain Rosa: Talk to Nell at the Temple Steps in the Vine Temple. Our cook is trapped inside. Bring her back to camp. Dax left her. |
| [070-offer.png](070-offer.png) | 34.5 | offer | open / wreck_beach | Nell in the Dark: Talk to Nell at the Temple Steps in the Vine Temple. |
| [071-periodic.png](071-periodic.png) | 37.1 | periodic | open / wreck_beach | Talk to Captain Rosa at Driftwood Camp on Wreck Beach. |
| [072-offer.png](072-offer.png) | 40.9 | offer | open / wreck_beach | Nell in the Dark: Talk to Nell at the Temple Steps in the Vine Temple. |
| [073-state_a3_lagoon_stashes.png](073-state_a3_lagoon_stashes.png) | 0.5 | state_a3_lagoon_stashes | open / wreck_beach | loaded "Lagoon Stashes: mission start (derived)" (derived, tick 0, open) |
| [074-act_1.png](074-act_1.png) | 2.3 | act_1 | open / wreck_beach | Washed Ashore: Your ship sank and you are stuck on Wreck Beach. Build tools and a safe camp with Captain Rosa before night. |
| [075-act_2.png](075-act_2.png) | 3.8 | act_2 | open / wreck_beach | Into the Temple: Dax wants your raft. Break the vine seal, light the Vine Temple and forge the Iron Pick. |
| [076-act_3.png](076-act_3.png) | 5.3 | act_3 | open / wreck_beach | Fire on the Mountain: Dax stole your Raft Parts and fled to the volcano. Break the basalt seal, craft the Crater Key and get the Sail. |
| [077-periodic.png](077-periodic.png) | 32.9 | periodic | open / wreck_beach | Talk to Ember at Sunstone Ridge on the Ash Slopes. |

## Travel

| From | To | Tiles by route | How | Sim s | Ridden s | On foot s | Tiles/s | Crashes | Skids | Condition | Reached |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 95.3,145.2 | Captain Rosa | 63 | on foot | 92.9 | 0 | 95.8 | 0.7 | 0 | 0 |  | no |
| 126.1,139.4 | Tamo's Hut | 41 | on foot | 234.5 | 0 | 248.1 | 0.2 | 0 | 0 |  | no |
| 8.3,7 | the way out | 5 | on foot | 11 | 0 | 2.1 | 0.5 | 0 | 0 |  | no |
| 93.5,158.5 | Captain Rosa | 78 | on foot | 10.5 | 0 | 3.6 | 7.4 | 0 | 0 |  | no |
| 8,9.5 | the way out | 2 | on foot | 101.1 | 0 | 3.1 | 0.0 | 0 | 0 |  | no |
| 164.4,134.5 | a Stone Guardian | 2 | on foot | 5.7 | 0 | 0 | 0.4 | 0 | 0 |  | no |
| 164.8,136.8 | a Stone Guardian | 4 | on foot | 6.9 | 0 | 0 | 0.6 | 0 | 0 |  | yes |
| 166.3,132.5 | a Stone Guardian | 4 | on foot | 4.8 | 0 | 0 | 0.8 | 0 | 0 |  | yes |
| 162.7,132.8 | an Iron Ore | 8 | on foot | 6.7 | 0 | 2 | 1.2 | 0 | 0 |  | yes |
| 156.9,130.3 | Driftwood Camp | 294 | on foot | 249.1 | 0 | 168.5 | 1.2 | 0 | 0 |  | no |
| 130.9,69.4 | Ember | 2 | on foot | 23.5 | 0 | 1.3 | 0.1 | 0 | 0 |  | yes |
| 128.8,71.1 | a Sunstone Ore | 43 | on foot | 7.9 | 0 | 6.3 | 5.4 | 0 | 0 |  | no |
| 135.7,60.9 | a Sunstone Ore | 37 | on foot | 244.4 | 0 | 0 | 0.2 | 0 | 0 |  | no |
| 28.6,46.8 | Magmaw | 33 | on foot | 13.6 | 0 | 3.5 | 2.4 | 0 | 0 |  | no |
| 51.5,107.5 | Captain Rosa | 28 | on foot | 2.6 | 0 | 24.1 | 10.8 | 0 | 0 |  | no |

## Findings

| Type | What | When | Detail | Shot |
|---|---|---|---|---|
| hud | overflow | first tick 729, seen 47x | span.gx-fl-meter-k "Warmth" runs out of its box (58x17 in 54x17) @28,152 54x17 | 005-briefing.png |
| hud | over-modal | first tick 1426, seen 3x | div.gx-ow-actchip[Act 1 of 3] "Act 1 of 3" is drawn over the open screen (div.gx-screen.gx-scrim "What now? H or Esc back to the game ) at 5 of 5 sample points @590,681 101x23 | 010-what_now.png |
| hud | overlap | first tick 3020, seen 34x | canvas.gx-ow-minimap-canvas overlaps div.gx-fl-col "Food Warmth Eat Cooked Fish ×1 Eat Coconut ×2 Gold Shells 0 " by 145x27 @16,401 162x162 | 013-periodic.png |
| hud | overflow | first tick 3020, seen 9x | button.gx-chip.gx-fl-eat[Eat Cooked Fish, you have 1] "Eat Cooked Fish ×1" runs out of its box (222x105 in 154x105) @28,175 158x109 | 013-periodic.png |
| hud | overflow | first tick 3020, seen 7x | button.gx-chip.gx-fl-eat[Eat Coconut, you have 2] "Eat Coconut ×2" runs out of its box (201x100 in 126x100) @28,289 130x104 | 013-periodic.png |
| hud | overflow | first tick 19286, seen 30x | button.gx-chip.gx-fl-eat[Eat Coconut, you have 6] "Eat Coconut ×6" runs out of its box (201x100 in 126x100) @28,289 130x104 | 022-state_break_the_vine_seal-3.png |
| hud | truncated | first tick 20316, seen 9x | div.gx-cl-after "THENNell in the Dark: Talk to Nell at the Temple Steps in th" is cut short with an ellipsis (310x50 in 310x34) @887,180 310x34 | 024-state_nell_in_the_dark.png |
| hud | overlap | first tick 20780, seen 1x | canvas.gx-ow-minimap-canvas overlaps div.gx-fl-col "Saved Food Warmth Eat Cooked Fish ×2 Eat Coconut ×6 Gold She" by 162x41 @16,401 162x162 | 027-mission_passed.png |
| hud | overflow | first tick 20780, seen 22x | button.gx-chip.gx-fl-eat[Eat Cooked Fish, you have 2] "Eat Cooked Fish ×2" runs out of its box (222x105 in 154x105) @28,215 158x109 | 027-mission_passed.png |
| hud | overflow | first tick 37445, seen 6x | button.gx-chip.gx-fl-eat[Eat Cooked Fish, you have 3] "Eat Cooked Fish ×3" runs out of its box (222x105 in 154x105) @28,175 158x109 | 041-state_break_the_basalt.png |
| hud | overlap | first tick 63181, seen 1x | canvas.gx-ow-minimap-canvas overlaps div.gx-fl-col "Food Low Warmth Eat Cooked Fish ×3 Eat Coconut ×6 Gold Shell" by 145x27 @16,401 162x162 | 059-periodic.png |
| stuck | episode 1 | sim 655.6s | open/vine_temple at 172,133.7: "Talk to Captain Rosa at Driftwood Camp on Wreck Beach." how "Walk up to Captain Rosa and press {interact}."; 108.1 tiles from Captain Rosa (no walkable way to it on the live map); tried follow the guide marker | 043-stuck_1.png |
| injected | jump | sim 17s | start from roof_before_dark.json: loaded "Roof Before Dark: mission start (chain)" (chain, tick 1021, open) |  |
| injected | jump | sim 59.9s | start from supper_at_tamos_hut.json: loaded "Supper at Tamo's Hut: mission start (chain)" (chain, tick 5187, open) |  |
| injected | jump | sim 130.6s | start from stone_for_a_pick.json: loaded "Stone for a Pick: mission start (chain)" (chain, tick 6773, open) |  |
| injected | jump | sim 157.5s | start from break_the_vine_seal-3.json: loaded "Break the Vine Seal: stage 3: Talk to Tamo in Tamo's Hut in the Palm Jungle and make your choice." (chain, tick 19246, open) |  |
| injected | jump | sim 365.1s | start from nell_in_the_dark.json: loaded "Nell in the Dark: mission start (chain)" (chain, tick 20282, int_tamos_hut) |  |
| injected | jump | sim 382.7s | start from the_iron_vein-2.json: loaded "The Iron Vein: stage 2: Defeat a Stone Guardian in the Vine Temple." (chain, tick 28067, open) |  |
| injected | jump | sim 510.4s | start from break_the_basalt.json: loaded "Break the Basalt: mission start (chain)" (chain, tick 37409, open) |  |
| injected | jump | sim 666.7s | start from key_of_sunstone.json: loaded "Key of Sunstone: mission start (chain)" (chain, tick 44092, open) |  |
| injected | jump | sim 778.8s | start from the_sail_of_magmaw-2.json: loaded "The Sail of Magmaw: stage 2: Defeat Magmaw in the Fire Crater." (chain, tick 60892, fire_crater) |  |
| injected | jump | sim 1061.3s | start from a1_lagoon_fishing.json: loaded "Lagoon Fishing: mission start (derived)" (derived, tick 0, open) |  |
| injected | jump | sim 44.9s | start from a2_turtle_friend.json: loaded "Turtle Friend: mission start (derived)" (derived, tick 0, open) |  |
| injected | jump | sim 42.6s | start from a3_lagoon_stashes.json: loaded "Lagoon Stashes: mission start (derived)" (derived, tick 0, open) |  |
| boss touch | magmaw | sim 1032.8s (6.83 s after the intro) | could not reach its body within 6 s (stopped 7.61 tiles away): health 100 -> 100, 0 hit(s) for 0 while touching; boss phase 2 of 3, health 748/748, telegraphs 0 |  |

## Totals

- Sim time played: 520 s (8.7 min); wall time 15.2 min
- Got without injection: the whole run (8 quests done)
- Ending reached: no
- Events seen: shoot 112, move_fx 90, shake 40, tell 30, player_hurt 30, hitstop 27, lesson 26, spawn 25, attack 21, flash 18, dialogue 17, mission 13, say 12, hit 12, ambience 10, death 9, act 7, pickup 7, money 7, hint 6, save 5, toast 5, discover 4, building 3, area 3, object 3, banner 2, call 2, quest 2, clock 1, eat 1, boss 1
