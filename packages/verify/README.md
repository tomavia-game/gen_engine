# @gen/verify

Proves a game spec sound before it ships. `verify(spec, options)` runs named stages in order and returns a possibly fixed spec and a `VerifyReport` (issues with stable codes, playtest results, balance multipliers, checklist results).

1. `static`: code-first fixes, then reference, view, structure, dialogue, fairness, quest, rule, text and win/lose checks, and a progression solver that proves the win is reachable without dead ends. One fix keeps the difficulty ramp of a regional game even: a region more than `RAMP.maxStep` harder than the hardest region crossed to reach it is lowered to that step (`progress.difficulty_step`, `src/ramp.ts`; the pipeline's spine cut re-tiers the same way). Checks added after the 2026-12-07 playthrough study:
   - **Waves** (`src/waves.ts`): survive stages in a game with waves count waves cleared in the stage and must fit the waves the regions run (`quest.survive_waves`); a wave count or wave number in the text must be one the game has, corrected in code when the game has one wave count (`text.wave_count`); a defend stage needs a target that can be attacked and something to attack it (`quest.defend_unthreatened`, an error). Wave 1 of a multi-wave region must be answerable with the starting weapon: a ranged enemy standing off beyond its reach, with nothing else in the mix, is `fair.wave_outrange` (`src/fairness.ts`; the sim's roster keeps such enemies out of wave 1 whenever the mix has anything else).
   - **Promises** (`src/promises.ts`), all warnings, rewritten by the pipeline from the final game: `text.promise_unkept` (an ability, key, quest item or upgrade the player can never get), `text.condition_unkept` (open worlds: "without being seen", "before time runs out" or a catch on a stage that does not keep it), `text.stray_item` (open worlds: a mission's text names a thing to make or get that none of its stages asks for; names are matched with the material said either way, wood or wooden), `text.count_mismatch` (a quoted count of an item or foe the game does not ask), and `open.craft_repeated` (two story missions, in play order, `storyOrder`, ask the player to make the same one-off tool, weapon, armour or station).
   - **Open worlds**: `open.ammo_split` and `open.ammo_unsourced` (`src/open/arsenal.ts`: one ammo item per gun, and the ammo of every gun the player can get has a source no later than the gun), `open.gate_promise` (`src/open/openings.ts`: a mission description or act intro says a district opens that no gate seals).
2. `checklist`: the design brief's requirement checklist.
3. `world`: builds the world for each seed and counts the real copies of every item in progression order (`src/dynamic/count.ts`) against item gates, collect and deliver stages and shop prices. A small shortfall is lowered in the spec and the world together (`world.count_lowered`), a large one is an error (`world.count_short`), and a count met only by holding a delivery back or picking one dialogue choice is a warning (`world.count_fragile`). The generator's own `checkWorld` findings are reported as `world.check`, less those a count shortfall already explains. A region with an enemy mix holding fewer enemies than `RAMP` asks for its size is a warning (`world.sparse_region`); the open-field generators (`top_overworld`, `side_linear`) top up to that floor themselves.
4. `playtest`: a goal-directed bot plays the whole game with the real sim on a freshly built world. In side view it jumps, wall-jumps, dashes, double-jumps, climbs ladders, swims up water columns and ground-pounds through weak floors; when no route exists it plans again with each ability the game can grant and fetches that ability first; it leaves a foe it cannot bring lower for 8 s, and clears a sealed room before a boss beyond its walls. In top-view games every push block that shares an area with a pressure plate is then shoved about by seeded random pushes and left (`src/dynamic/careless.ts`); it must still be able to reach a plate afterwards (`playtest.push_stuck`). Each shop's cheapest item must cost no more than the currency the bot had held by the first boss fight after it reached the shop; a dearer price is lowered to that, or, when the bot held none, the player starts with enough of the currency for it (`playtest.shop_unaffordable`, fixed), since prices never change the built world. A permadeath game whose main run fell, or lost at least `NEAR_FALL` of its health in one region or boss fight, gets `playtest.permadeath_harsh` (`src/dynamic/permadeath.ts`). The low-skill bot then plays the first `OPENING_SECONDS` of the game on the first seed (`src/dynamic/opening.ts`): a fall outside a boss region is a step in difficulty a newcomer meets before learning anything (`playtest.opening_hard`, a warning that says when permadeath makes it end the run). The bot's tests include a dark nine-wave arena won by the low-skill bot without dying and a defend stage on a pylon won with kills (`src/dynamic/waves.test.ts`).
5. `inject`: boss phases, gates and quest stages checked from injected situations.
6. `balance`: measures region damage (and, when the human stage is off, boss fights) with the mid-skill bot and derives `SimOptions.balance` multipliers.
7. `human`: the game as the chosen difficulty's player meets it (see "The human stage" below). Fights each boss as that difficulty's human profile over several seeds and steers its multipliers into the difficulty's window, then plays the whole game once as that profile. Fills `report.human`.

Dynamic stages (3 to 7) are skipped with `staticOnly`; balance and human also with `noBalance`; human alone with `human: { off: true }` (boss steering then falls back to the mid-skill bot, as before the stage existed). A stage that throws becomes a `verify.stage_failed` issue and never aborts verification.

## Entry points

`@gen/verify` (`src/index.ts`): `verify`, `createVerify`, `defaultStages`, `staticCheck`, `runStatic`, `DYNAMIC_STAGES`, `registerDynamicStage`, `CODES` (every issue code with severity and description), `checkText`, `evaluateChecklist`, `refSites`, `buildModel`, `search`. Open worlds: `missionPlan`, `supplyEstimate`, `contentLimitHits`, `checkOpen` (see below).

| Folder or file | Holds |
|---|---|
| `src/static.ts` and the check modules beside it | Fix and check passes |
| `src/solver/` | Abstract progression model and search |
| `src/dynamic/` | Bot (`bot.ts`, `brain.ts`, `combat.ts`, `nav-side.ts`, `nav-top.ts`), the playtest, inject and balance stages |
| `src/codes.ts` | Issue codes |

## Open worlds (V1)

`src/open/` holds the open-world static checks (docs/OPENWORLD.md, "Static checks" and "Progression solver"). Every path is behind `spec.open`; a game without it gets exactly the issues it got before, plus `open.outside_open` if it carries open-world data.

| File | Holds |
|---|---|
| `open/index.ts` | The passes `checkOpen` (before the search), `checkOpenProgress` (after it) and the re-exports |
| `open/districts.ts` | Districts, start, home, special regions, seals (`open.seal_*`: only gates the generator can build) |
| `open/missions.ts` | Givers, requirement loops, the finale, stage refs per objective type, timers, fail conditions |
| `open/survival.ts` | Recipe inputs, stations, the tool ladder (`ladderItems`) |
| `open/supply.ts` | `supplyEstimate(spec)`: pure, world-free abundance x free tiles x density against demand (W1 calls or mirrors it) |
| `open/economy.ts` | Main-chain purchases against story money |
| `open/plan.ts` | `missionPlan(spec)`: for each mission on the winning path, the state at its start and a ready `Injection` (V2) |
| `open/limits.ts` | `contentLimitHits(text)` and the `text.limit` pass (every game) |
| `open/model.ts`, `open/refs.ts`, `open/presence.ts` | The open part of the solver model, reference sites, enemies and sources the older checks count |

Solver assumptions are documented at the top of `open/model.ts`.

**The paced search** follows the mission chain (one mission at a time, as a player takes them) and gives the mission plan. In it a boss that a mission's defeat stage names can only be beaten while that mission is taken: a boss room open before the finale would otherwise let the plan win without the last missions, and the bot would never play them. When the ordinary search runs out of states in an open world (`truncated`), the paced search is run as well and a stage or mission either search reached is not reported as unreachable or never offered (`ProgressNotes.paced`; `planFor` reuses it). A portal counts as something the player can use, so a stage that asks for one completes in the search as it does in play.

**One object asked for several times** (`activateTwins` in `open/consistency.ts`, run by the pipeline's consistency pass): a stage "use the moon torch four times" on a single-use object (anything but a switch or a pressure plate) can never complete. When the game has twins of that object (same type, name, region and place), the stage becomes one stage per twin, up to the count asked and the eight-stage limit; with no twin the count becomes one.

`open/integration.test.ts` takes both reference games end to end on the real engine: static verification with no errors, warnings or fixes; world generation and `checkOpenWorldAll` on seeds 1 to 5; every mission stage described and located on the generated world; a car can drive into every garage; 10,000 ticks of scripted play (walking the guide's route, fighting, taking a mission, driving, weapon keys, day and night) with nothing in the sim's log.

`scripts/perf-open.ts` measures the sim's tick cost on the generated reference worlds (standing, walking, driving, day and night, wanted and not; CPU time after a warm-up): `node --import tsx packages/verify/scripts/perf-open.ts [fixture] [--ticks N]`, `CASE=wanted` to pick cases, `--cpu-prof` to profile.

## Open-world playtests (V2)

`src/dynamic/open/` plays open-world games (docs/OPENWORLD.md, "Playtest bots" and "Proving completable within the time budget"). The "playtest" stage calls `openPlaytestStage` (its one open-world line in `dynamic/playtest.ts`) instead of the regional full playthrough. It sets no main playthrough, so the inject and balance stages skip open worlds.

- **Per-mission runs.** For each mission on the static solver's winning path (`missionPlan`), story missions and the finale first, then side missions and activities while the budget lasts: inject the plan's start (items, tools, flags, missions done, money, hour 10; plus renewable keys, see `startInjection`), put the bot beside the giver, take the offer and play until the mission passes, within `OPEN_CAPS` simulated seconds (240, finale 360). A story mission whose predecessor passed **continues from that run's end state** (mined seals, leftovers, placed stations carry over, as for a player); after a failure the next one starts from its injection, so one failure never hides the rest.
- **Survival ladder.** In games with blocks the chain of story missions from the first mission is the ladder run: tiers (`ladderTools`: the tool items of each kind a tool gate asks for, up to that gate's tier; none when no tool gate is left) are timed as they are first held; cap 1,800 s. A ladder that runs out is an error only when a missing tool opens a gate between the start and the finale's district (`finaleGates`); otherwise a warning. `runLadder` plays it on its own from a fresh start (CLI).
- **Mission starts** (`missionPlan`): what a playthrough would hold at each mission's start: finite items, one of each renewable tool, station, vehicle item, key or gated item (a crafted Sunkey), renewable items the path was handed (rewarded ammo), ammo as rounds where the game has an arsenal, and the seals of tool crossings into districts already reached (`Injection.seals`, cleared by the sim). Injected weapon items join the arsenal wheel. Leftover mined materials and placed stations are not predicted (the bot mines and places what it needs).
- **Auto-balance** (`open/balance.ts`): the bot saves the sim as each boss appears (and saves again when it comes back for another attempt in clearly better health, after a respawn: balancing measures the fight a retrying person has, not an entry at a third of its health); a loaded save takes the loading sim's boss health and contact damage multipliers (keeping the health fraction), and a boss's damage multiplier also scales the minions it summons, so both multipliers act on every measurement. After the first seed's runs every boss met is balanced with the regional steering (`steerBoss` in `dynamic/balance.ts`: fights of 40 to 120 s costing 30 to 70 percent of the player's health), measured by the open bot from that save; the boss missions of that seed are finished again from the fight with the multipliers (`MissionRun.balanced`), later seeds play with them, and they go to `report.balance` (`GameBundle.balance`). Balance never turns a mission the bot finished into one it loses: a fight is one sample, so a boss can be made harder on the strength of a lucky one, and when the confirmation run then fails, every boss of that mission goes back to the spec's own numbers and the first run stands (`dropBalance`; the survival reference game on seed 2 is such a case).
- **Retry drill** (`OpenBotOptions.drill`, acceptance only): the bot fails every failable story stage once on purpose (`Injection.failQuest`), takes Retry and must still finish the mission; a drilled failure does not use up `maxRetries`. `GEN_OPEN_ACCEPTANCE=1` runs it on both reference games, seeds 1 to 5, each mission from its planned start (not chained) with `maxRetries` 2. The same acceptance run requires the city's escape probes to lose three and five stars and at least half its driven traffic to be moving on every seed.
- **Tests that hold the reference games to what the player is told**: `seals.test.ts` walks from the start on both reference worlds and finds no sealed district reachable and every open one reachable; `seeds.test.ts` pins two seed-10 runs that once failed (the city's first mission van parked where it can drive off, and the survival game's walk to its finale boss); the sim's `cards.test.ts` holds every mission's offer card to the clock its timed step arms and the money it pays.
- **Escape probes** (`open/escape.ts`, first seed, games with a wanted level): from the first story mission's planned start the bot is given three, then five stars and plays only the escape skill (away from the search circle and the pursuers, a garage, or a building to wait in) within `ESCAPE_CAP`; a probe it loses is `playtest.open_escape_failed` (warning). The report's `escapes` lists them.
- **Traffic** (`trafficSampler`): once a simulated second during every mission run, the cars someone drives within 40 tiles of the player (not the player's own, pursuers or parked cars) are counted with those moving; the report's `traffic` carries the share, and a share under `TRAFFIC_MIN_SHARE` over at least `TRAFFIC_MIN_SAMPLES` cars is `playtest.open_traffic_stalled` (warning).
- **Finale from home** (`VerifyOptions.finaleFromHome`, the pipeline's last rung only): a chained finale that gets stuck on the way (taking the mission, no headway, no path) is played again from its planned start at home and reported as `playtest.open_finale_home` (info).
- **Budget.** `OPEN_BUDGET_MS` (60 s wall) for all runs of one verify call (balancing takes at most half of what is left); missions not reached are reported as `playtest.open_static_only` (info).
- **Issues** (`codes.ts`, V2 section): `playtest.open_mission_stuck`, `_timeout`, `_failed` (failed again after one retry), `_lost` (two lost boss fights even after auto-balance; the path is the boss), `playtest.open_ladder`, `playtest.open_bot_error`. Messages name the mission, the stage, what the bot was doing, the district and position, and a shut crossing when one is in the way. Side missions and activities report as warnings.

| File | Holds |
|---|---|
| `open/bot.ts` | `OpenBot`: the body (the regional `Bot` for stepping, events, combat, dialogue and shop modes) driven by its own loop: offer, failed (one retry), menu, sleep modes; goals; progress and softlock detection; boss-fight forward-model dodges; seal breakthrough; a clear spot to talk from when a parked car is nearer than the person (`clearSpot`: the nearer of the two takes the Interact press); buying what the guide sends it to a shop for |
| `open/director.ts` | `guideGoal` (follow `state.guide`: talk, board, smash, mine, hunt, go, leave) and `missionDirector` (take the offer, then the guide, the bot's own skills where the guide has no single place, shopping before a boss) |
| `open/nav.ts`, `window.ts`, `roads.ts` | On foot: road-graph A* for the long way (district-aware ends, no doubling back), grid A* in a 96-tile window over the live collision, string-pulled steering, stuck recovery |
| `open/drive.ts` | Boarding (owned, parked, then traffic with `hotwire`), steering along the car route, easing off for sharp turns, turning round instead of backing along a route, reversing when stuck, getting out near targets, escaping pursuit (away from the pursuers along roads, avoiding dead ends) |
| `open/chase.ts` | Chases: a car before a bike, the roads to where the target will be, then, in a car, ramming and firing together; on a bike, inside gun range behind it firing from the saddle (a bike never rams) |
| `open/balance.ts` | Auto-balance of open-world bosses from saved fights |
| `open/survival.ts`, `skills.ts` | Gathering (nearest minable source with a reachable face), recipe trees, stations placed at home, building on a sparse grid around home (never walls itself in), seals |
| `open/arms.ts` | Best wheel weapon that can fire; a shopping list (gun, rounds, heals) before boss stages |
| `open/playtest.ts`, `ladder.ts`, `stage.ts`, `start.ts` | Orchestration, the ladder, issues, the stage entry; where a mission's start places the bot (`startPlacement`, `startInjection`) |
| `open/escape.ts` | The escape probes and their issues |
| `open/giver.ts` | The walk-in metric: simulated seconds from the front door of the building a giver stands in to the accepted offer (`WALK_IN_CAP`), used by tests |

**Fighting with guns** (`BotOptions.gunner`, open worlds only; the regional bot is unchanged): with a gun on the wheel the bot stands off at about two thirds of its range, keeps firing while a boss telegraphs, never backs off after a shot, and drops gunmen within 9 tiles before turning back to the boss. Before a boss stage it keeps its rounds (the best weapon that needs none is held on the way), buys a better melee weapon when it costs a tenth of its money or less, and buys heals to carry (`consumable`), never an instant heal at full health.

**Getting about.** Road edges whose line crosses water or walls in the built map (a river with no bridge) cost 25 times their length for walkers and cars, so routes take them only when nothing else connects (the graph stays one component); hover vehicles route over water lanes and land alike. The walk window gives parked vehicles a high cost, the driver steers past one on its lane, and the walker keeps off exits other than the one it is heading for. A vehicle is wedged only when it barely moved in a second or is slow and not speeding up (a heavy van turning a corner is not). Drive and race objectives are driven (after a wedged ride the bot boards another, or the same after a few seconds); a long trip is worth walking up to 30 tiles to a ride; a chase prefers a car to a bike and both to a van or cart. A parked vehicle that blocks the way, or takes an interaction meant for a person in a nook beside it, is driven a few tiles off. Push-block puzzles in special regions are played with the regional push solver once the room's foes are down; a quest target on an exit is walked onto.

**Survival stages.** A build stage that names no block (the sim counts any built block, light or station placed at its place) places what the bot holds, else the cheapest to make. Hunting ambushers walks up to the nearest hidden one; with no foe in sight and the guide silent, the bot goes to the nearest district whose enemy table has them. The mission's own counter moving (seconds survived, foes down) is progress. A closed door in the way is opened with Interact. On a road detour the straight distance may stay put for 45 s before it counts as no headway. A mission's cap grows by 60 s for its second survival work stage and each one after, up to the finale's 360 s.

**City details (G5).** A walker's progress along a road route only moves forward (a route out to a junction and back down a parallel road no longer flips its aim between the two legs); road routes join the graph square onto a node's edge when that is cheaper (a car parked in the gap between two blocks reaches the street at the gap's end, not the junction behind a building); the driver pulls its look-ahead in while the corner cut crosses water, a wall or a fence; a parked car that takes the Interact press meant for a giver is driven off along its own axis (forward or back, whichever end points away, flipping when it does not move), the target car and no other; a box that does not lose health under the bot's swings or shots is approached from another side; before a boss, below 60% health, the bot rests at the nearest safehouse or bed (at most 90 s); in a sealed dungeon room with no foe in sight it walks up to a hidden one (an ambusher under water) so the room can be cleared.

**Plan and real play** (`open/sources.ts`, `open.plan_unsourced`): every flag and gate key a mission start injects must have a source a player reaches by then (the sim sets flags only from switches, plates, altars, torches and campfires, while the solver credits any object carrying one), or the start is reported as an error. A key lying in a district's treasure chest (a `treasure` beat) is such a source, as worldgen puts the chest there.

**Crafting.** A recipe's missing station is made and placed first, and its inputs and the recipe's are gathered in one trip (an anvil and the iron pick made at it share their ingots). A station goes down at home when home is within `BLOCKS.stationWalk` tiles, as the guide says; farther out the bot puts it down where it first needed it and keeps that spot for the next one (`stationGoal`).

**Doorways and touch objects.** Stepping onto a doorway takes the player inside, so a path to anything else never crosses one. A goal within a tile and a half of a doorway used to keep that doorway open; for a person or a thing to stand beside (`OpenNav.beside`) only a goal on the doorway itself does, the spots the bot talks from are never on one (`onDoorway`), and a step that would clip a doorway's corner between two waypoints is bent along one axis (`offDoors`). A giver posted at the door of the boss's den had the bot walking in and out of the den. What is used by touch (a checkpoint, a pressure plate) is walked onto, not pressed beside (`guideGoal`); so is the doorway of a gated door, which opens by itself and counts when the player walks up.

**Routes by a district border.** A road route starts and ends on road points of the district its end lies in. When none of the ten nearest points is in that district (a spot under a border wall), the router looks further (eighty points) before it settles for the far side (`RoadMap.route`); a route that ends across the border sends the walker straight at the wall.

**Car tails and turning round (acceptance fixes).** The tail skill lets a target car coming at the bot go by (it stops where it is) instead of pulling aside into it, and backs off to keep its distance otherwise. A van that needs to go back the way it came turns round in the road (forward on full lock until a wall is close, back on the other lock, toward a heading fixed when the turn starts) rather than reversing the length of a street; bikes keep the ordinary U-turn. Pulling away from a standstill is headway while the speed rises, and a van wedged while backing toward a point behind it pulls forward instead of reversing again. Road routes keep a junction where the road turns a right angle even when the node sits a hundredth of a tile off square, run straight along a street when the start and goal both join it between the same two junctions, and price a car's off-road leg across water like a road edge through water (a canal between two dead-end roads is a drive round, not a cut across). A walker counts a waypoint reached in its own cell, so it does not pace at the edge of a doorway's trigger. Tests: `roads.test.ts`, `open.test.ts` (window navigation).

**Headway on a long way round.** The bot is called stuck when it makes no progress for a minute, and progress on a walk was the straight distance to the goal shrinking. In a large world a road route can loop far round a district wall, so the straight distance grows for longer than that while the bot walks. A new least of the tiles left along the route counts too (`OpenNav.routeLeft`; pacing never makes one). In a chain of missions, the walk to the next mission's start does not use up that mission's time cap: the cap starts when the mission is taken, within one more cap (`OpenBot.run`'s `walkIn`).

**Fishing.** A stage that needs something only a fish gives (to hold, to hand over, to cook or to tame an animal with) is played (`fishSource` in `open/wild.ts`, goal kind `fish`). With no rod the bot gets one the way it gets any tool (`OpenSurvival.need`). It then looks for the nearest free tile beside water, in a district where the sim's catch pool holds a fish that gives the item, walks there, casts facing the water when the engine's prompt offers it, stands still and presses Interact when `state.open.needs.fishing` says "bite". A shore it cannot walk to is set aside for the next one (eight tries). The bot still does not grow crops.

**Seals.** A seal wall may be several blocks thick and uneven. A wall counts as in the way only when it parts the ground: the bot floods along the connected wall and asks whether some open cell beside it cannot be reached (`partsGround`), so a rock shut in by other rocks, or a wall the bot is already past, is left alone. After one cell is broken the bot carries on through the next cell toward its goal rather than walking off and coming back. "No progress" starts the check only when the bot is held (in one six-tile patch for eight seconds, or no nearer for 45): a way round that still covers ground is not a wall. A block the bot stands just out of reach of for eight seconds, or cannot hit, is given up for another (`nearMiss`, `gaveUp`), and the wall is left alone for 30 seconds after that.

**The survival ladder** gives no verdict when the chain was cut short without failing (a plan with no winning path, or story missions skipped for lack of time): the static errors and `playtest.open_static_only` say why.

The bot acts only through inputs and UI commands and reads only what a player sees (state, the built world's map and blocks, the spec's names); it uses no sim internals.

```bash
pnpm --filter @gen/verify exec tsx scripts/open-playtest.ts open_saltmarrow 1 all --chain --log   # every mission, chained, with logs of failures (a .json spec, bundle or smoke result works too)
pnpm --filter @gen/verify exec tsx scripts/open-playtest.ts open_sundered_vale 1 ladder            # the ladder alone from a fresh start
pnpm --filter @gen/verify exec tsx scripts/open-verify.ts open_saltmarrow 1                         # full verify() and the bare tick cost
GEN_OPEN_ACCEPTANCE=1 pnpm vitest run packages/verify/src/dynamic/open                              # also the long acceptance runs (seeds 1 to 5, both fixtures, and the drill pass)
pnpm --filter @gen/verify exec tsx scripts/open-acceptance.ts open_saltmarrow 1,2,3 drill          # one fixture's acceptance rows; `drill` fails and retries every failable story stage
```

## The human stage

The bots decide what to do; `src/dynamic/human/` changes how well and how fast it gets done, so that "the bot finished it" becomes "the person this game was made for can finish it". `relaxed` is proven with a newcomer, `standard` with an average player, `tough` with a practised one (`HUMAN`, `HUMAN_PASS`, `PROFILE_FOR` in `@gen/spec`; sources in `docs/feedback/research/human-play.md`; the design and measurements in `docs/feedback/streams/g-difficulty.md`).

| File | What it does |
|---|---|
| `human/human.ts` | `Human`: hands (`filter()` between the bot's intended input and the sim: late starts and reversals, a person's press rate, mistimed and wrong presses, lapses, panic, pauses to read and look around) and head (familiarity per kind of warning, knowledge of a fight across attempts, reading time). One `Human` is one person: keep it across attempts. Seeded, no clock. |
| `human/fight.ts` | `humanFight`: a chain of attempts at one boss by one person, from the situation the main run met it in |
| `human/stage.ts` | The stage: `judgeBoss`, `steerHumanBoss`, the confirming replay, the whole playthrough, `humanLine`, the report |
| `human/calibrate.ts` | Adjusts a profile from real play (below) |
| `human/on.ts` | `humanOn(ctx)`: whether the stage will run (the balance stage leaves bosses to it then) |

Hooks in the bots, all inert without `BotOptions.human`: `Bot.step` (inputs pass through the hands, except inside forward-model trials), the wait before a dialogue line is advanced and the pause when the HUD's instruction changes (`bot.ts`), noticing and reaction by familiarity (`combat.ts`), the sometimes second-best dodge (`dodge.ts`), the mistimed jump that costs a fall's time and a retry (`nav-side.ts`).

What passes (per boss, `HUMAN_PASS[difficulty]`): at least `winShare` of the seeds win within the tries measured, the usual winning try lies in `tries`, and the winning attempt is not far beyond `seconds`. Outside it, health is steered against the profile's own kill time and damage against what a first attempt should cost (`firstLoss`); the best measurement is kept. Steering is budgeted in simulated seconds (`HUMAN_FIGHT_SECONDS`), so the result is the same on any machine. Codes: `human.boss_hard` (error: the pipeline's ladder softens the boss), `human.boss_trivial`, `human.balanced`, `human.region_hard`, `human.jump_tight`, `human.timer_tight`, `human.over_budget`, `human.stuck`, `human.unproven`, `human.calibrated` (info: the profile was adjusted to real play; which parameters moved and by what factor).

Scripts: `scripts/human-table.ts` (games at each difficulty: tries, seconds, multipliers, time spent) and `scripts/bitbounce-repro.ts` (the boss that started this, fought by the old bots and the profiles).

## Calibration from real play

The human profiles (`HUMAN` in `@gen/spec` tuning; the model in `src/dynamic/human/`) come from research. Stream H's telemetry export writes `telemetry/calibration.json` at the repository root (`Calibration` in `packages/spec/src/telemetry.ts`, parsed with `parseCalibration`; committed empty until there is play data). `calibrate(profile, difficulty, cal)` in `src/dynamic/human/calibrate.ts` nudges the difficulty's profile toward what people did. Without a file, with the empty file, or with nothing usable in it, `calibrate` returns the very profile object it was given, so verification is unchanged.

Verify reads no files and imports nothing from `telemetry/`: the pipeline gets the file from its host (`PipelineHost.playData()`, stream H's one optional method for the committed play-data files; the server's host is H's to implement), parses it, and passes it as `options.human.calibration` to every full verification when it has data (`packages/pipeline/src/calibration.ts`, used by `verifyFull` in `stages/repair.ts`). `PIPELINE_TELEMETRY=0` switches that off; a caller that set `human.off` or its own `human.calibration` keeps its choice. A host without `playData` (the fake host, the identity test's) gives a run exactly as before.

Of H's file only the simple blocks are read (`fromTelemetry(cal, difficulty)`; typed structurally as `CalibrationBlocks`, so the reader compiles whether or not this branch's `Calibration` declares them yet). H fills them only above its own sample floors:

```ts
{ sessions: 412,
  pace:               { go: { ratio: 1.2, n: 80 }, talk: { ratio: 0.9, n: 40 } },      // people's time over the proving profile's, per kind of step
  paceByDifficulty:   { standard: { go: { ratio: 1.1, n: 50 } } },                      // the same for one difficulty; preferred when the game's has an entry
  bossesByDifficulty: { standard: { wonByAttempt: [0.3, 0.3, 0.2, 0, 0, 0, 0, 0], quit: 0.2, n: 55 } },  // share of fights won AT try 1..8 (not cumulative), never won
  fallsByDifficulty:  { relaxed: { per10min: 0.7, n: 33 } } }                           // falls outside boss fights per ten minutes
```

A pace ratio is people over the profile that proved that game (H takes the profile's side from `GameBundle.human`; a game without it gives no ratio), so it is used as it is: 1 means the profile is right. `scripts/pace-table.ts` measures how far each profile is from the mid-skill bot per kind of step (for information; the numbers are in `docs/feedback/streams/g-difficulty.md`). Malformed entries are dropped one by one and nothing throws.

When the human stage's profile moved, it adds an info issue `human.calibrated` listing each parameter and its factor (`calibrationShift(before, after)`).

The kind of step of a quest stage is `paceKind(objectiveType, { boss })` from `@gen/spec` (every objective type maps onto one of nine kinds). The rules:

- An entry with fewer than `HUMAN_CALIBRATION.minSamples` samples is ignored. A parameter's factors are multiplied and clamped, so no value moves more than `HUMAN_CALIBRATION.maxShift` times from the profile passed in (pass the researched one).
- `pace.go` scales `detour` (never under 1); `pace.talk` divides `readWordsPerSecond` and multiplies `readOrient`; `pace.boss` and `pace.defeat` together (geometric mean weighted by samples) scale `pressGap` and `reaction` by the square root of the ratio. The other kinds move no profile value; `paceFactor(cal, kind)` hands them, clamped, to whatever checks a timer against a person's pace.
- `bosses[difficulty]`: the mean tries people took (an abandoned fight counts as the profile's patience plus one) over the middle of `HUMAN_PASS[difficulty].tries`. Its square root multiplies `learnExposures` and divides the first-sight `notice` and `dodgeSkill` (never above the learned values).
- `falls[difficulty]`: people's falls over `HUMAN_FALLS_PER_10MIN[difficulty]`; its square root scales `timingSd` and `lapsePerMinute`.

Every rule is monotonic: people slower or worse than the profile make it slower or worse. Tests: `calibrate.test.ts` (rules and reader), `calibrated.test.ts` (the stage), and `packages/pipeline/src/calibration.test.ts` (the host seam, and H's aggregator output read by the model; that part runs once H's branch is merged).

## Commands

```bash
pnpm --filter @gen/verify typecheck
pnpm vitest run packages/verify
pnpm --filter @gen/verify playtest side_emberwake --seed 1 --log      # one playthrough with the bot's decision log
pnpm --filter @gen/verify playtest path/to/spec.json --verify          # the whole verify() pipeline
pnpm --filter @gen/verify exec tsx scripts/acceptance.ts side_emberwake 1,2,3   # full verification on several seeds
```

## Stale names

`goneNames(authored, final)` and `staleNameIssues(final, gone)` (in `src/text.ts`, code `text.stale_name`) find player-facing lines that name something the authored game had and the final game lost. They are not part of `verify()` (it sees one spec); the pipeline runs them after structural repair and rewrites what they find.

## Gotchas

- Vitest's module transform slows the bots several fold, so the acceptance and performance tests run `scripts/acceptance.ts` in a child process.
- Only the dynamic stages import `@gen/sim` and `@gen/worldgen`; the static layer stays usable without them.
- Issue messages are written for a repair model: they name the place, the objective and the reason, and cite spec paths that the pipeline's repair stage uses to choose what to rewrite.
