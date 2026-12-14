# Live playthrough: Pearls in the Snow

- Page: https://gen-engine-ten.vercel.app/g/4gixj8nngmt8qhwy (game 4gixj8nngmt8qhwy)
- View: top; renderer 2d; camera game default; size 1280x720
- Mode: guide; started 2026-12-14T10:08:35.001Z
- Played 148 sim seconds in 9.1 wall minutes (0.27 sim s per wall s)
- Frame rate on this machine: median 3.4 fps (min 2.7, max 26.3); software WebGL, so judge durations by sim time
- Quests done: 0; no injected jump
- Ending: not reached
- Gave up at: "Pick up the Torn Glove in Guest Wing." (guest_wing 42.6,43.3)
- Deaths: 0; stuck points: 3; injected jumps: 0; screenshots: 23
- Errors: 0 console/page errors; 0 failed requests; 1 distinct HUD findings

## Run

| Shot | Sim s | Beat | Area | Guide / note |
|---|---|---|---|---|
| [001-page.png](001-page.png) | 0 | page | grand_lobby | A game in the workshop · gen_engine |
| [002-title.png](002-title.png) | 1.3 | title | grand_lobby | Pearls in the Snow \| Question six hotel guests, show them clues that break their lies, and accuse the pearl thief. \| YOUR GOAL \| Decide what to do. \| Search rooms, find clues, and show each clue to the guest it contr |
| [003-intro_1.png](003-intro_1.png) | 2.1 | intro_1 | grand_lobby | Recover it before the guests leave. \| Press \| Enter \| to continue \| Skip \| Esc |
| [004-intro_2.png](004-intro_2.png) | 3 | intro_2 | grand_lobby | Start in the Grand Lobby. Talk to Mrs. Hale at the Front Desk. \| Press \| Enter \| to continue \| Skip \| Esc |
| [005-intro_3.png](005-intro_3.png) | 4 | intro_3 | grand_lobby | The snow has trapped everyone here, and one guest is lying. \| Press \| Enter \| to start \| Skip \| Esc |
| [006-briefing.png](006-briefing.png) | 5 | briefing | grand_lobby | Mrs. Hale \| FIND THE LEDGER PAGE AT THE ROOM OF MR. \| Talk to Mrs. Hale in the Grand Lobby. \| H \| Use \| WASD \| to walk. \| YOUR GOAL \| Decide what to do. \| FIRST \| Talk to Mrs. Hale in the Grand Lobby. \| Enter  |
| [007-first_play.png](007-first_play.png) | 6.2 | first_play | grand_lobby | Talk to Mrs. Hale in the Grand Lobby. |
| [008-quest_started.png](008-quest_started.png) | 7.3 | quest_started | grand_lobby | find_the_pearls: Talk to Mrs. Hale in the Grand Lobby. |
| [009-quest_advanced.png](009-quest_advanced.png) | 11.8 | quest_advanced | grand_lobby | find_the_pearls: Pick up the Torn Glove in Guest Wing. Take the north exit from the Grand Lobby. |
| [010-quest_advanced.png](010-quest_advanced.png) | 12.1 | quest_advanced | grand_lobby | find_the_pearls: Bring the Torn Glove to Lady Vane at the Lobby Fireplace in the Grand Lobby. |
| [011-dialogue.png](011-dialogue.png) | 12.4 | dialogue | grand_lobby | Mrs. Hale: Find the Torn Glove at the Linen Closet. Inspector, find the Torn Glove in the Guest Wing. It will help you catch a lie. |
| [012-dialogue.png](012-dialogue.png) | 13.2 | dialogue | grand_lobby | Mrs. Hale: Sorry to ask. Please hurry, the guests leave when the snow clears. |
| [013-what_now.png](013-what_now.png) | 20.6 | what_now | grand_lobby | the way to Guest Wing \| 8 m \| FIND THE LEDGER PAGE AT THE ROOM OF MR. \| Bring the Torn Glove to Lady Vane at the Lobby Fireplace in the Grand Lobby. \| NEXT \| Pick up the Torn Glove in Guest Wing. Take the north exit |
| [014-area_guest_wing.png](014-area_guest_wing.png) | 23.3 | area_guest_wing | guest_wing | from grand_lobby |
| [015-guide.png](015-guide.png) | 23.9 | guide | guest_wing | Pick up the Torn Glove in Guest Wing. |
| [016-periodic.png](016-periodic.png) | 37.4 | periodic | guest_wing | Pick up the Torn Glove in Guest Wing. |
| [017-pause_menu.png](017-pause_menu.png) | 60.9 | pause_menu | guest_wing | the Torn Glove \| 7 m \| FIND THE LEDGER PAGE AT THE ROOM OF MR. \| Bring the Torn Glove to Lady Vane at the Lobby Fireplace in the Grand Lobby. Take the south exit from Guest Wing. \| NEXT \| Pick up the Torn Glove in G |
| [018-stuck_1.png](018-stuck_1.png) | 66.6 | stuck_1 | guest_wing | Pick up the Torn Glove in Guest Wing. \| 7 tiles from the marker |
| [019-periodic.png](019-periodic.png) | 69.7 | periodic | guest_wing | Pick up the Torn Glove in Guest Wing. |
| [020-periodic.png](020-periodic.png) | 99.8 | periodic | guest_wing | Pick up the Torn Glove in Guest Wing. |
| [021-stuck_2.png](021-stuck_2.png) | 107.3 | stuck_2 | guest_wing | Pick up the Torn Glove in Guest Wing. \| 8.4 tiles from the marker |
| [022-periodic.png](022-periodic.png) | 130 | periodic | guest_wing | Pick up the Torn Glove in Guest Wing. |
| [023-stuck_3.png](023-stuck_3.png) | 147.4 | stuck_3 | guest_wing | Pick up the Torn Glove in Guest Wing. \| 8.4 tiles from the marker |
|  | 147.3 | gave_up | guest_wing | stuck at "Pick up the Torn Glove in Guest Wing." after 3 tries; --mode tour jumps ahead |

## Findings

| Type | What | When | Detail | Shot |
|---|---|---|---|---|
| hud | truncated | first tick 300, seen 18x | span "FIND THE LEDGER PAGE AT THE ROOM OF MR." is cut short with an ellipsis (329x15 in 269x15) @937,81 269x15 | 006-briefing.png |
| stuck | episode 1 | sim 66.5s | guest_wing at 49.4,43.3: "Pick up the Torn Glove in Guest Wing."; 7 tiles from the Torn Glove; tried follow the guide marker | 018-stuck_1.png |
| stuck | episode 2 | sim 107.3s | guest_wing at 42.6,43.3: "Pick up the Torn Glove in Guest Wing."; 8.4 tiles from the Torn Glove; tried follow the guide marker, jump, back off, re-path | 021-stuck_2.png |
| stuck | episode 3 | sim 147.3s | guest_wing at 42.6,43.3: "Pick up the Torn Glove in Guest Wing."; 8.4 tiles from the Torn Glove; tried follow the guide marker, jump, back off, re-path, wander and come back | 023-stuck_3.png |

## Totals

- Sim time played: 148 s (2.5 min); wall time 9.1 min
- Got without injection: the whole run (0 quests done)
- Ending reached: no
- Events seen: dialogue 5, hint 5, object 4, ambience 3, quest 3, banner 2, checkpoint 1, area 1
