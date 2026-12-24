# Live playthrough: Engine Nine

- Page: http://127.0.0.1:5403/player.html (game )
- View: top, open world (city); renderer 3d; camera game default; size 1280x720 (played at 640x360)
- Key bindings (player): ArrowUp pressed as KeyW, ArrowDown pressed as KeyS, ArrowLeft pressed as KeyA, ArrowRight pressed as KeyD, Space pressed as ShiftLeft, ShiftRight pressed as ShiftLeft, @exit pressed as KeyE, @handbrake pressed as ShiftLeft, @horn pressed as KeyG
- Mode: guide; started 2026-12-24T01:29:21.105Z
- Played 228 sim seconds in 8.7 wall minutes (0.44 sim s per wall s); stopped from outside (SIGTERM)
- Sizes: played at 640x360, resized to 1280x720 for each screenshot and its DOM pass (43 resizes, 12 did not settle in time)
  - Playing at 640x360: 6.08 wall min, 200.6 sim s, 7.09 frames/s, 32.98 sim s per wall min
  - Shooting at 1280x720: 2.6 wall min, 27.9 sim s, 2.52 frames/s, 10.75 sim s per wall min
  - Overall: 26.32 sim s per wall min
- Frame rate at the beats (the page's 2 s window, mixed sizes when playing smaller): median 6.8 fps (min 1.5, max 13.2); software WebGL, so judge durations by sim time
- Quest stages passed: 0
- Quests done: 0; no injected jump
- Ending: not reached
- Deaths: 0 (by the sim's death event); hazard touches put back on safe ground: 0; stuck points: 3; injected jumps: 0; screenshots: 22
- Errors: 0 console/page errors; 0 failed requests; 1 distinct HUD findings

## Run

| Shot | Sim s | Beat | Area | Guide / note |
|---|---|---|---|---|
| [001-page.png](001-page.png) | 0 | page | open / lantern_row | gen_engine player |
| [002-title.png](002-title.png) | 1.5 | title | open / lantern_row | Engine Nine \| Drive Engine Nine across the city, spray down fire creatures and rescue people before the roofs fall. \| YOUR GOAL \| Defeat Vex in Harbor Refinery and stop the fires burning across the city. \| Press \| E |
| [003-intro_1.png](003-intro_1.png) | 3.6 | intro_1 | open / lantern_row | Start in Lantern Row. Talk to Captain Rosa at the Firehouse Nine. \| Press \| Enter \| to continue \| Skip \| Esc |
| [004-intro_2.png](004-intro_2.png) | 5.8 | intro_2 | open / lantern_row | Every fire you put out keeps someone from being trapped. \| Press \| Enter \| to start \| Skip \| Esc |
| [005-briefing.png](005-briefing.png) | 8 | briefing | open / lantern_row | Captain Rosa \| NEXT \| Talk to Captain Rosa at Firehouse Nine in Lantern Row. \| Captain Rosa offers Bakery Blaze. \| HOW \| Walk up to Captain Rosa and press \| E \| . \| THENBakery Blaze: Drive to the Old Bakery in La |
| [006-first_play.png](006-first_play.png) | 11 | first_play | open / lantern_row | Talk to Captain Rosa at Firehouse Nine in Lantern Row. |
| [007-act_1.png](007-act_1.png) | 13.8 | act_1 | open / lantern_row | First Alarm: You are the newest firefighter at Firehouse Nine. Earn your place by putting out fires in Lantern Row and Maple Heights for Captain Rosa. |
| [008-what_now.png](008-what_now.png) | 20.4 | what_now | open / lantern_row | Captain Rosa \| NEXT \| Talk to Captain Rosa at Firehouse Nine in Lantern Row. \| Captain Rosa offers Bakery Blaze. \| HOW \| Walk up to Captain Rosa and press \| E \| . \| THENBakery Blaze: Drive to the Old Bakery in La |
| [009-vehicle_engine_nine.png](009-vehicle_engine_nine.png) | 27.9 | vehicle_engine_nine | open / lantern_row | got in |
| [010-map.png](010-map.png) | 41.8 | map | open / lantern_row | NEXT \| Talk to Captain Rosa at Firehouse Nine in Lantern Row. \| Captain Rosa offers Bakery Blaze. \| HOW \| Walk up to Captain Rosa and press \| E \| . \| THENBakery Blaze: Drive to the Old Bakery in Lantern Row. Get i |
| [011-periodic.png](011-periodic.png) | 44.4 | periodic | open / lantern_row | Talk to Captain Rosa at Firehouse Nine in Lantern Row. |
| [012-weapon_wheel.png](012-weapon_wheel.png) | 51.5 | weapon_wheel | open / lantern_row | NEXT \| Talk to Captain Rosa at Firehouse Nine in Lantern Row. \| Captain Rosa offers Bakery Blaze. \| HOW \| Walk up to Captain Rosa and press \| E \| . \| THENBakery Blaze: Drive to the Old Bakery in Lantern Row. Get i |
| [013-pause_menu.png](013-pause_menu.png) | 60.5 | pause_menu | open / lantern_row | Captain Rosa \| NEXT \| Talk to Captain Rosa at Firehouse Nine in Lantern Row. \| Captain Rosa offers Bakery Blaze. \| HOW \| Walk up to Captain Rosa and press \| E \| . \| THENBakery Blaze: Drive to the Old Bakery in La |
| [014-stuck_1.png](014-stuck_1.png) | 71.9 | stuck_1 | open / lantern_row | Talk to Captain Rosa at Firehouse Nine in Lantern Row. \| 2.7 tiles from the marker |
| [015-periodic.png](015-periodic.png) | 75.8 | periodic | open / lantern_row | Talk to Captain Rosa at Firehouse Nine in Lantern Row. |
| [016-periodic.png](016-periodic.png) | 105.9 | periodic | open / lantern_row | Talk to Captain Rosa at Firehouse Nine in Lantern Row. |
| [017-stuck_1.png](017-stuck_1.png) | 128.2 | stuck_1 | open / lantern_row | Talk to Captain Rosa at Firehouse Nine in Lantern Row. \| 2.6 tiles from the marker |
| [018-periodic.png](018-periodic.png) | 137 | periodic | open / lantern_row | Talk to Captain Rosa at Firehouse Nine in Lantern Row. |
| [019-periodic.png](019-periodic.png) | 167.6 | periodic | open / lantern_row | Talk to Captain Rosa at Firehouse Nine in Lantern Row. |
| [020-stuck_2.png](020-stuck_2.png) | 171.1 | stuck_2 | open / lantern_row | Talk to Captain Rosa at Firehouse Nine in Lantern Row. \| 2.6 tiles from the marker |
| [021-periodic.png](021-periodic.png) | 197.8 | periodic | open / lantern_row | Talk to Captain Rosa at Firehouse Nine in Lantern Row. |

## Findings

| Type | What | When | Detail | Shot |
|---|---|---|---|---|
| hud | over-modal | first tick 1225, seen 3x | div.gx-ow-actchip[Act 1 of 3] "Act 1 of 3" is drawn over the open screen (div.gx-screen.gx-scrim "What now? H or Esc back to the game ) at 5 of 5 sample points @590,681 101x23 | 008-what_now.png |
| stuck | episode 1 | sim 71.8s | open/lantern_row at 171.8,61.1: "Talk to Captain Rosa at Firehouse Nine in Lantern Row." how "Walk up to Captain Rosa and press {interact}."; 2.7 tiles from Captain Rosa; tried follow the guide marker | 014-stuck_1.png |
| stuck | episode 1 | sim 128.1s | open/lantern_row at 171.3,61.1: "Talk to Captain Rosa at Firehouse Nine in Lantern Row." how "Walk up to Captain Rosa and press {interact}."; 2.6 tiles from Captain Rosa; tried follow the guide marker | 017-stuck_1.png |
| stuck | episode 2 | sim 171s | open/lantern_row at 171.3,61.1: "Talk to Captain Rosa at Firehouse Nine in Lantern Row." how "Walk up to Captain Rosa and press {interact}."; 2.6 tiles from Captain Rosa; tried follow the guide marker, jump, back off, re-path | 020-stuck_2.png |

## Totals

- Sim time played: 228 s (3.8 min); wall time 8.7 min
- Got without injection: the whole run (0 quests done)
- Ending reached: no
- Events seen: 
