# Live playthrough: Heat Run

- Page: https://gen-engine-ten.vercel.app/g/arhg8c3druvcv2ef (game arhg8c3druvcv2ef)
- View: top, open world (city); renderer 3d; camera game default; size 1280x720
- Key bindings (spec): ArrowUp pressed as KeyW, ArrowDown pressed as KeyS, ArrowLeft pressed as KeyA, ArrowRight pressed as KeyD, Space pressed as ShiftLeft, ShiftRight pressed as ShiftLeft
- Mode: guide; started 2026-12-14T10:35:12.205Z
- Played 72 sim seconds in 12.1 wall minutes (0.10 sim s per wall s)
- Frame rate on this machine: median 2 fps (min 1.6, max 2); software WebGL, so judge durations by sim time
- Quests done: 0; first injected jump at sim 7.666666666666667s ()
- Ending: not reached
- Deaths: 0; stuck points: 0; injected jumps: 1; screenshots: 6
- Errors: 0 console/page errors; 0 failed requests; 1 distinct HUD findings

## Run

| Shot | Sim s | Beat | Area | Guide / note |
|---|---|---|---|---|
| [001-content_notice.webp](001-content_notice.webp) | 0 | content_notice |  | CONTENT NOTICE Contains: violence, guns, crime, police Play → |
| [002-title.webp](002-title.webp) | 1 | title | open / lantern_row | HEAT RUN \| Steal cars, pull the police onto yourself on purpose, and take down Dorian Vance. \| YOUR GOAL \| Defeat Dorian Vance in the Vance Tower and end his Syndicate. \| You are Vic Lomax, a broke getaway driver who |
| [003-intro_1.webp](003-intro_1.webp) | 1.7 | intro_1 | open / lantern_row | Start in Lantern Row. Talk to Mama Ines at Ines's Diner, then steal the Street Sedan and drive it there. \| Press \| Enter \| to continue \| SKIP \| Esc |
| [004-intro_2.webp](004-intro_2.webp) | 2.7 | intro_2 | open / lantern_row | Vance burned Ines's Diner, and the City Police are hunting you for it. \| Press \| Enter \| to start \| SKIP \| Esc |
| [005-briefing.webp](005-briefing.webp) | 3.7 | briefing | open / lantern_row | Ines's Diner \| 20 m \| NEXT \| Talk to Mama Ines in Ines's Diner in Lantern Row. \| Mama Ines offers Wheels for Ines. \| HOW \| Walk up to Mama Ines and press \| E \| . \| THENWheels for Ines: Steal the Street Sedan at  |
| [006-first_play.webp](006-first_play.webp) | 4.8 | first_play | open / lantern_row | Talk to Mama Ines in Ines's Diner in Lantern Row. |

## Findings

| Type | What | When | Detail | Shot |
|---|---|---|---|---|
| hud | overlap | first tick 220, seen 1x | div.gx-ow-panel "NEXT Talk to Mama Ines in Ines's Diner in Lantern Row. Mama " overlaps div.gx-center "LANTERN ROW: PATROL OFFICERS WALK THE STREETS ONCE YOU STEAL" by 60x30 @917,222 287x30 | 005-briefing.webp |
| injected | jump | sim 7.666666666666667s | wreck: target rust_scooter #3 set to 0.35 of its health |  |

## Totals

- Sim time played: 72 s (1.2 min); wall time 12.1 min
- Got without injection: until sim 7.666666666666667s, ""
- Ending reached: no
- Events seen: vehicle 17, crash 17, spawn 13, hit 12, shake 10, lesson 8, hint 6, move_fx 5, object 2, say 2, crime 2, dialogue 1, ambience 1, banner 1, act 1, discover 1, toast 1, tell 1, explosion 1
