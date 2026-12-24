# Live playthrough: Lantern Broth

- Page: http://127.0.0.1:5401/player.html (game )
- View: top; renderer 2d; camera game default; size 1280x720 (played at 640x360)
- Key bindings (player): ArrowUp pressed as KeyW, ArrowDown pressed as KeyS, ArrowLeft pressed as KeyA, ArrowRight pressed as KeyD, KeyQ pressed as KeyL, ShiftRight pressed as ShiftLeft, @exit pressed as KeyE, @handbrake pressed as ShiftLeft, @horn pressed as Space
- Mode: tour; started from study-runs/f/ramen-run/states/area-kettle_harbour.json,study-runs/f/ramen-run/states/area-lantern_square.json; started 2026-12-24T00:12:46.115Z
- Played 171 sim seconds in 4.1 wall minutes (0.70 sim s per wall s) over 2 saved state(s)
- Sizes: played at 640x360, resized to 1280x720 for each screenshot and its DOM pass (52 resizes, 2 did not settle in time)
  - Playing at 640x360: 2.96 wall min, 156.5 sim s, 16.27 frames/s, 52.93 sim s per wall min
  - Shooting at 1280x720: 1.13 wall min, 31.3 sim s, 6.21 frames/s, 27.62 sim s per wall min
  - Overall: 45.92 sim s per wall min
- Frame rate at the beats (the page's 2 s window, mixed sizes when playing smaller): median 12.4 fps (min 5, max 28.8); software WebGL, so judge durations by sim time
- Quest stages passed: 2; open: side_eggs at step 1 of 2 (0/1: Talk to Farmer Juno in Clover Farm. Take the south exit from Lantern Square.); side_pier at step 1 of 2 (0/1: Talk to Captain Wren on the Gull Pier. Take the south exit from Lantern Square.)
- Quests done: 1; no injected jump
- Ending: won at sim 107.5s (with 2 injected jump(s))
- End card (won, sim 104.9s): "VICTORY \| Lantern Broth \| You cooked the festival bowl and talked to Madame Saffron at Critic's Table. Lantern Square glows for the whole harbour. \| 1:38 \| TIME \| 26 \| DAMAGE TAKEN \| 12 \| ITEMS \| Play again"; the game's end text: "You cooked the festival bowl and talked to Madame Saffron at Critic's Table. Lantern Square glows for the whole harbour."
- Deaths: 0 (by the sim's death event); hazard touches put back on safe ground: 0; stuck points: 0; injected jumps: 2; screenshots: 26
- Errors: 0 console/page errors; 0 failed requests; 0 distinct HUD findings

## Saved states played

| State | Mission | Sim s played | Mission passed | Injected jumps | Result | Loaded |
|---|---|---|---|---|---|---|
| area-kettle_harbour.json | - | 153.9 | no | 0 | time | loaded "entered kettle_harbour" (play, tick 3975, kettle_harbour) |
| area-lantern_square.json | - | 17.3 | no | 0 | won | loaded "entered lantern_square" (play, tick 5457, lantern_square) |

## Run

| Shot | Sim s | Beat | Area | Guide / note |
|---|---|---|---|---|
| [001-page.png](001-page.png) | 0.2 | page | kettle_harbour | gen_engine player |
| [002-title.png](002-title.png) | 4.4 | title | kettle_harbour | Lantern Broth \| Gather ingredients, cook ramen bowls and win over the critic at the harbour festival. \| YOUR GOAL \| Talk to Madame Saffron at Critic's Table in Lantern Square after cooking her bowl. \| Press \| Enter  |
| [003-intro_1.png](003-intro_1.png) | 6.5 | intro_1 | kettle_harbour | Start in Kettle Harbour. Talk to Grandpa Taro at the Ramen Stall. \| Press \| Enter \| to continue \| Skip \| Esc |
| [004-intro_2.png](004-intro_2.png) | 8.7 | intro_2 | kettle_harbour | Each bowl you serve lights a lantern on Harbour Road for the festival tonight. \| Press \| Enter \| to start \| Skip \| Esc |
| [005-briefing.png](005-briefing.png) | 11.1 | briefing | kettle_harbour | Grandpa Taro \| 2 \| COOK FOR MADAME SAFFRON \| Talk to Grandpa Taro at the Ramen Stall in the Kettle Harbour. \| HELP CAPTAIN WREN AT GULL PIER \| Talk to Captain Wren on the Gull Pier. Take the north exit from the Kett |
| [006-first_play.png](006-first_play.png) | 13.8 | first_play | kettle_harbour | Talk to Grandpa Taro at the Ramen Stall in the Kettle Harbour. |
| [007-state_area-kettle_harbour.png](007-state_area-kettle_harbour.png) | 66.7 | state_area-kettle_harbour | kettle_harbour | loaded "entered kettle_harbour" (play, tick 3975, kettle_harbour) |
| [008-quest_started.png](008-quest_started.png) | 69.3 | quest_started | kettle_harbour | main_lantern_broth: Talk to Grandpa Taro at the Ramen Stall in the Kettle Harbour. |
| [009-quest_started.png](009-quest_started.png) | 71.1 | quest_started | kettle_harbour | side_pier: Talk to Captain Wren on the Gull Pier. Take the north exit from the Kettle Harbour. |
| [010-what_now.png](010-what_now.png) | 72.8 | what_now | kettle_harbour | the chest \| 35 m \| 2 \| 2 \| COOK FOR MADAME SAFFRON \| Reach Critic's Table in Lantern Square. Take the north exit from the Kettle Harbour. \| NEXT \| Open the chest in the Kettle Harbour to get a Lantern Charm. \| Th |
| [011-pause_menu.png](011-pause_menu.png) | 73.6 | pause_menu | kettle_harbour | the chest \| 35 m \| 2 \| 2 \| COOK FOR MADAME SAFFRON \| Reach Critic's Table in Lantern Square. Take the north exit from the Kettle Harbour. \| NEXT \| Open the chest in the Kettle Harbour to get a Lantern Charm. \| Th |
| [012-guide.png](012-guide.png) | 75.7 | guide | kettle_harbour | Open the Harbour Charm Chest in the Kettle Harbour to get a Lantern Charm. |
| [013-guide.png](013-guide.png) | 89 | guide | kettle_harbour | Open the Harbour Charm Chest in the Kettle Harbour to get a Lantern Charm. |
| [014-periodic.png](014-periodic.png) | 99.2 | periodic | kettle_harbour | Open the Harbour Charm Chest in the Kettle Harbour to get a Lantern Charm. |
| [015-dialogue.png](015-dialogue.png) | 105.5 | dialogue | kettle_harbour | Mabel: Dear cook, I sell Fresh Noodles for every bowl. The Big Basket pulls items to you. The Iron Stove costs 30 Coins and opens the festival gate. |
| [016-shop.png](016-shop.png) | 107.9 | shop | kettle_harbour | mabel: fresh_noodles 2, big_basket 10, iron_stove 30 |
| [017-shop_bought.png](017-shop_bought.png) | 110.8 | shop_bought | kettle_harbour | Fresh Noodles, 2, not enough |
| [018-dialogue.png](018-dialogue.png) | 113.6 | dialogue | kettle_harbour | Mabel: Dear cook, you need Fresh Noodles for each bowl. Save 30 Coins for the Iron Stove. The Big Basket helps you gather. |
| [019-periodic.png](019-periodic.png) | 129.6 | periodic | kettle_harbour | Open the Harbour Charm Chest in the Kettle Harbour to get a Lantern Charm. |
| [020-periodic.png](020-periodic.png) | 163.7 | periodic | kettle_harbour | Open the Harbour Charm Chest in the Kettle Harbour to get a Lantern Charm. |
| [021-periodic.png](021-periodic.png) | 194 | periodic | kettle_harbour | Open the Harbour Charm Chest in the Kettle Harbour to get a Lantern Charm. |
| [022-state_area-lantern_square.png](022-state_area-lantern_square.png) | 91.5 | state_area-lantern_square | lantern_square | loaded "entered lantern_square" (play, tick 5457, lantern_square) |
| [023-quest_advanced.png](023-quest_advanced.png) | 97 | quest_advanced | lantern_square | main_lantern_broth: Talk to Madame Saffron in Lantern Square. |
| [024-quest_done.png](024-quest_done.png) | 101.7 | quest_done | lantern_square | main_lantern_broth: Cook for Madame Saffron |
| [025-dialogue.png](025-dialogue.png) | 103.1 | dialogue | lantern_square | Madame Saffron: You have come a long way, young lady. Bring your bowl to the Critic's Table. I am curious to taste it. |
| [026-ending_won.png](026-ending_won.png) | 107.5 | ending_won | lantern_square | VICTORY \| Lantern Broth \| You cooked the festival bowl and talked to Madame Saffron at Critic's Table. Lantern Square glows for the whole harbour. \| 1:38 \| TIME \| 26 \| DAMAGE TAKEN \| 12 \| ITEMS \| Play again |

## Travel

| From | To | Tiles by route | How | Sim s | Ridden s | On foot s | Tiles/s | Crashes | Skids | Condition | Reached |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 45.5,3.5 | the chest | 38 | on foot | 16.3 | 0 | 12.8 | 2.3 | 0 | 0 |  | yes |
| 14,13 | the Harbour Charm Chest | 45 | on foot | 3.6 | 0 | 13.3 | 12.5 | 0 | 0 |  | no |
| 36.5,50.5 | Critic's Table | 18 | on foot | 4.4 | 0 | 2.1 | 4.1 | 0 | 0 |  | yes |

## Findings

| Type | What | When | Detail | Shot |
|---|---|---|---|---|
| injected | jump | sim 15.8s | start from area-kettle_harbour.json: loaded "entered kettle_harbour" (play, tick 3975, kettle_harbour) |  |
| injected | jump | sim 220.7s | start from area-lantern_square.json: loaded "entered lantern_square" (play, tick 5457, lantern_square) |  |

## Totals

- Sim time played: 171 s (2.9 min); wall time 4.1 min
- Got without injection: the whole run (1 quests done)
- Ending reached: won, with injected jumps
- Events seen: dialogue 73, quest 4, object 3, pickup 3, ambience 2, hint 2, banner 1, tell 1, toast 1, end 1
