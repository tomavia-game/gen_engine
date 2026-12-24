# Live playthrough: Raft Home

- Page: http://127.0.0.1:5405/player.html (game )
- View: top, open world (survival); renderer 3d; camera game default; size 1280x720 (played at 640x360)
- Key bindings (player): ArrowUp pressed as KeyW, ArrowDown pressed as KeyS, ArrowLeft pressed as KeyA, ArrowRight pressed as KeyD, Space pressed as ShiftLeft, ShiftRight pressed as ShiftLeft, @exit pressed as KeyE, @handbrake pressed as ShiftLeft, @horn pressed as KeyG
- Mode: tour; started from study-runs/f/palm-castaway/state-last.json,study-runs/f/palm-castaway/states/roof_before_dark.json,study-runs/f/palm-castaway/states/supper_at_tamos_hut.json,study-runs/f/palm-castaway/states/stone_for_a_pick.json,study-runs/f/palm-castaway/states/break_the_vine_seal-3.json,study-runs/f/palm-castaway/states/nell_in_the_dark.json,study-runs/f/palm-castaway/states/the_iron_vein-2.json,study-runs/f/palm-castaway/states/break_the_basalt.json,study-runs/f/palm-castaway/states/key_of_sunstone.json,study-runs/f/palm-castaway/states/the_sail_of_magmaw-2.json,study-runs/f/palm-castaway/states/a1_lagoon_fishing.json,study-runs/f/palm-castaway/states/a2_turtle_friend.json,study-runs/f/palm-castaway/states/a3_lagoon_stashes.json; started 2026-12-24T01:58:45.305Z
- Played 32 sim seconds in 2.1 wall minutes (0.26 sim s per wall s) over 1 saved state(s)
- Sizes: played at 640x360, resized to 1280x720 for each screenshot and its DOM pass (32 resizes, 9 did not settle in time)
  - Playing at 640x360: 1 wall min, 31.5 sim s, 8.84 frames/s, 31.45 sim s per wall min
  - Shooting at 1280x720: 1.09 wall min, 18.1 sim s, 3.99 frames/s, 16.71 sim s per wall min
  - Overall: 23.73 sim s per wall min
- Frame rate at the beats (the page's 2 s window, mixed sizes when playing smaller): median 6.9 fps (min 3, max 17.3); software WebGL, so judge durations by sim time
- Quest stages passed: 1
- Quests done: 10; no injected jump
- Ending: won at sim 929.1s (with 1 injected jump(s))
- End card (won, sim 925.7s): "VICTORY \| Raft Home \| Home on the Tide \| You beat Magmaw, took the Sail and built the raft. Rosa, Nell and a humbled Dax sail home with you. Tamo waves goodbye from Wreck Beach. \| 15:10 \| TIME \| 27 \| DEFEATED \| 1096 \| DAMAGE DEALT \| 0 \| KNOCKED DOWN \| 0 \| DAMAGE TAKEN \| 1714 \| ITEMS \"; the game's end text: "You beat Magmaw, took the Sail and built the raft. Rosa, Nell and a humbled Dax sail home with you. Tamo waves goodbye from Wreck Beach."
- Deaths: 0 (by the sim's death event); hazard touches put back on safe ground: 0; stuck points: 0; injected jumps: 1; screenshots: 16
- Errors: 0 console/page errors; 0 failed requests; 5 distinct HUD findings

## Saved states played

| State | Mission | Sim s played | Mission passed | Injected jumps | Result | Loaded |
|---|---|---|---|---|---|---|
| state-last.json | the_sail_of_magmaw | 32.1 | yes | 0 | won | loaded "beside Dax, Magmaw beaten, Tamo's seat taken" (chain, tick 53876, open) |

## Run

| Shot | Sim s | Beat | Area | Guide / note |
|---|---|---|---|---|
| [001-page.png](001-page.png) | 0.2 | page | open / wreck_beach | gen_engine player |
| [002-title.png](002-title.png) | 4.7 | title | open / wreck_beach | Raft Home \| Gather wood and stone, craft tools, break the seals and sail home from the volcano. \| YOUR GOAL \| Defeat Magmaw in the Fire Crater, then bring 3 Raft Parts to Raft Dock. \| Press \| Enter \| to begin |
| [003-intro_1.png](003-intro_1.png) | 7.1 | intro_1 | open / wreck_beach | Start in Wreck Beach. Talk to Captain Rosa at the Driftwood Camp. \| Press \| Enter \| to continue \| Skip \| Esc |
| [004-intro_2.png](004-intro_2.png) | 9.6 | intro_2 | open / wreck_beach | Keep your fire lit, because Night Crabs come out after dark. \| Press \| Enter \| to start \| Skip \| Esc |
| [005-briefing.png](005-briefing.png) | 12.1 | briefing | open / wreck_beach | Captain Rosa \| 2 m \| NEXT \| Talk to Captain Rosa at Driftwood Camp on Wreck Beach. \| Captain Rosa offers Tools from Driftwood. \| HOW \| Walk up to Captain Rosa and press \| E \| . \| THENTools from Driftwood: Chop 4 |
| [006-first_play.png](006-first_play.png) | 15.3 | first_play | open / wreck_beach | Talk to Captain Rosa at Driftwood Camp on Wreck Beach. |
| [007-state_state-last.png](007-state_state-last.png) | 898.5 | state_state-last | open / palm_jungle | loaded "beside Dax, Magmaw beaten, Tamo's seat taken" (chain, tick 53876, open) |
| [008-act_1.png](008-act_1.png) | 901.9 | act_1 | open / palm_jungle | Washed Ashore: Your ship sank and you are stuck on Wreck Beach. Build tools and a safe camp with Captain Rosa before night. |
| [009-what_now.png](009-what_now.png) | 905.1 | what_now | open / palm_jungle | Dax \| 3 m \| FINAL MISSION \| Step 3 of 3 \| The Sail of Magmaw \| Talk to Dax at Boar Wallow in the Palm Jungle. \| HOW \| Walk up to Dax and press \| E \| . \| THENThat finishes The Sail of Magmaw. \| PALM JUNGLE \| D |
| [010-map.png](010-map.png) | 907 | map | open / palm_jungle | FINAL MISSION \| Step 3 of 3 \| The Sail of Magmaw \| Talk to Dax at Boar Wallow in the Palm Jungle. \| HOW \| Walk up to Dax and press \| E \| . \| THENThat finishes The Sail of Magmaw. \| Act 3 of 3 \| Armour \| Map \| |
| [011-weapon_wheel.png](011-weapon_wheel.png) | 910.5 | weapon_wheel | open / palm_jungle | Dax \| 3 m \| FINAL MISSION \| Step 3 of 3 \| The Sail of Magmaw \| Talk to Dax at Boar Wallow in the Palm Jungle. \| HOW \| Walk up to Dax and press \| E \| . \| THENThat finishes The Sail of Magmaw. \| PALM JUNGLE \| D |
| [012-pause_menu.png](012-pause_menu.png) | 913.9 | pause_menu | open / palm_jungle | Dax \| 3 m \| FINAL MISSION \| Step 3 of 3 \| The Sail of Magmaw \| Talk to Dax at Boar Wallow in the Palm Jungle. \| HOW \| Walk up to Dax and press \| E \| . \| THENThat finishes The Sail of Magmaw. \| PALM JUNGLE \| D |
| [013-call.png](013-call.png) | 915.6 | call | open / palm_jungle | Too slow, deckhand. The Sail is mine. |
| [014-nightfall.png](014-nightfall.png) | 917.4 | nightfall | open / palm_jungle | day 3 |
| [015-quest_done.png](015-quest_done.png) | 926.5 | quest_done | open / palm_jungle | the_sail_of_magmaw: The Sail of Magmaw |
| [016-ending_won.png](016-ending_won.png) | 929.1 | ending_won | open / palm_jungle | VICTORY \| Raft Home \| Home on the Tide \| You beat Magmaw, took the Sail and built the raft. Rosa, Nell and a humbled Dax sail home with you. Tamo waves goodbye from Wreck Beach. \| 15:10 \| TIME \| 27 \| DEFEATED \| 1 |

## Findings

| Type | What | When | Detail | Shot |
|---|---|---|---|---|
| hud | overflow | first tick 725, seen 9x | span.gx-fl-meter-k "Warmth" runs out of its box (58x17 in 54x17) @28,152 54x17 | 005-briefing.png |
| hud | overlap | first tick 53909, seen 5x | canvas.gx-ow-minimap-canvas overlaps div.gx-fl-col "Food Warmth Eat Cooked Fish ×3 Eat Coconut ×6 Gold Shells 0 " by 162x37 @16,364 162x162 | 007-state_state-last.png |
| hud | overflow | first tick 53909, seen 7x | button.gx-chip.gx-fl-eat[Eat Cooked Fish, you have 3] "Eat Cooked Fish ×3" runs out of its box (222x105 in 154x105) @28,175 158x109 | 007-state_state-last.png |
| hud | overflow | first tick 53909, seen 7x | button.gx-chip.gx-fl-eat[Eat Coconut, you have 6] "Eat Coconut ×6" runs out of its box (201x100 in 126x100) @28,289 130x104 | 007-state_state-last.png |
| hud | over-modal | first tick 54304, seen 3x | div.gx-ow-actchip[Act 3 of 3] "Act 3 of 3" is drawn over the open screen (div.gx-screen.gx-scrim "What now? H or Esc back to the game ) at 5 of 5 sample points @590,681 101x23 | 009-what_now.png |
| injected | jump | sim 17.2s | start from state-last.json: loaded "beside Dax, Magmaw beaten, Tamo's seat taken" (chain, tick 53876, open) |  |

## Totals

- Sim time played: 32 s (0.5 min); wall time 2.1 min
- Got without injection: the whole run (10 quests done)
- Ending reached: won, with injected jumps
- Events seen: spawn 6, ambience 2, banner 2, dialogue 1, hint 1, act 1, say 1, lesson 1, call 1, clock 1, toast 1, pickup 1, quest 1, end 1
