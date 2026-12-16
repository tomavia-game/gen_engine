# Canyon Heat (`redline-canyon`, round C)

| | |
|---|---|
| Play page | `https://gen-engine-ten.vercel.app/g/jcmhmwi48p4qmgms` (published, v1) |
| Bundle | `https://d1zhf2wxpvvme5.cloudfront.net/games/jcmhmwi48p4qmgms/v1/bundle.json` (copy: `data/redline-canyon/bundle.json`) |
| Job / game / seed | `fbrd5dnhubzdehgs` / `jcmhmwi48p4qmgms` / `554479978` |
| Kind | open world, city family, top view rendered in 3D, chase camera, size L (320 x 320 tiles, five districts and the Cup Canyon arena), standard |
| Made | 2026-12-16 on the live Milestone 2 site: intake 03:18:01 UTC, build 03:24:06 to 03:28:47 (281 s), $2.46 (697,758 tokens in, 63,275 out, 3 images) |
| Models | default (the site offered the switch; default sent) |
| Data | `docs/study/2026-12-16/data/redline-canyon/` (`config.json`, `intake.json`, `state.json`, `job.json` with `changes`, `game.json`, `bundle.json`, `assets.json`, `timeline.jsonl`, `inspect.md`, `botplay.md`, `web/` with the sheet as offered, `live/`: the real player's `report.md` and `log.jsonl`) |

Config: `scripts/study/rounds/c/07-redline-canyon.json` (round B's `14-redline-canyon.json`, never made before). The bot's saved states are in `study-runs/c/redline-canyon/states/` (not committed). There is no `plan-N.json`: the plan was never shown (below).

![Title card](img/redline-canyon-01-title.webp)

## The request

**Prompt.** A street racing game with no weapons and no fighting. I am a new driver in a desert canyon town. Win five street races against rival drivers on different routes, earn money to buy faster cars between races, lose the highway patrol when they chase me for speeding, and win the Canyon Cup at the end.

**Sheet** (intake 9.8 s: "A desert canyon town street racer where you win five races on different routes, earn money for faster cars, escape highway patrol after speeding, and take the Canyon Cup."). The sheet opened with a notice (`web/02-sheet-as-offered.webp`): "We can't make racing games yet: there is no a race track with laps and a starting grid. The closest we can make is "City of crime" ... Pick it below or change your idea." So the creator was told, in a sentence with a grammar slip (c-rc-07), that a racing game is out of reach and the game would be a city sandbox.

| Question | Preselected | Sent |
|---|---|---|
| genre (the notice's question) | `city_sandbox` ("City of crime"; the other choice "Run, jump and fight") | `city_sandbox` |
| camera | `chase` | `chase` |
| size | `M` | `L` |
| combat | `none` | `none` |
| length | `standard` | `standard` |
| difficulty | `standard` | `standard` ("BALANCED" chip on the play page) |
| narrative | `some` | `some` |
| tone | `heroic` (options heroic, intense, retro_scifi) | `intense` (see "The tone") |
| features | all nine | all nine |

- **How it was sent:** the web script lost its click on the tone chip; the lead resumed the job through the API (`make.mjs --resume`), which sent the answers at 03:24:06, six minutes after intake. The API path sends no controls: the config's arrow-key preset, swapped pad and jump on W did not arrive; the game uses its default keys (E to talk, WASD).
- **18+:** intake found police; not confirmed. Notes: none.
- **Revisions:** the config's two ("Make the rival drivers faster in the last two races.", "Add a night race with headlights.") were not sent; the game is version 1.

**Plan review: never shown, so the change was never sent.** The config's one plan-review change, "Make every race at least a minute long, through several streets of the town, not one straight road.", needs a job started with `review: true`. `make.mjs` sends `review` only when the config sets it (this config does not; the web script follows the page's default, on), and the server then starts in the build phase (`phase: review ? "plan" : "build"`, `packages/server/src/handler.ts`). The timeline confirms it: `questions` at 03:18:01, then `running` from 03:24:06 straight through "Designing the game" (56 s, no "Writing the plan" or "Plan ready" note, no `review` status), and `state.json` records `changesSent: 0`. What the build made of race length on its own is measured under "The races" below: no race lasts a minute, and two of them run up and down one road.

## How generation went

| Time (UTC) | Stage | Seconds | Notes shown |
|---|---|---|---|
| 03:18:01 | Reading your idea | 9.8 | the sheet with the notice |
| 03:24:06 to 03:25:05 | Designing the game | 56.0 | "Designing the game" (no plan review) |
| 03:25:05 to 03:26:19 | Planning the world | 72.5 | "Writing the story", "Building the world" |
| 03:26:19 to 03:27:02 | Writing, casting and painting | 44.4 | "Writing dialogue, encounters and text", "Checking the game's text" |
| 03:25:32 | Choosing the art | 169.5 (in parallel) | "Finding art" |
| 03:27:02 to 03:28:21 | Playtesting | 77.4 | "Checking the game", "Playing the game" |
| 03:27:02 to 03:28:21 | Fixing what the playtest found | 76.6 | "Fixing 5 problems (round 1)", "Trying another world", "Simplifying a mission the playtest could not finish", "Playtested" |
| 03:28:21 to 03:28:47 | Packaging | 25.2 | "Final look" (`needs_shots`) |

The playtest sentence: "Playtested for a balanced game: our test player (average skill) ... had 12 seconds to spare on the tightest timer." Shipped balance `{}`. The average player's whole game took 19.4 minutes (`bundle.human.minutes`); the spec says 40.

`Job.changes`, as the done page showed them:

1. "The stealth step in "Follow Fitz" became a walk to the Smelter Gate: the playtest could not follow unseen."
2. "The step "Choose to cover for Fitz or tell Tess" in "Follow Fitz" was removed."
3. "The step "Drive to Rim Overlook in Red Rock Rim" in "Scout the Rim Road" was removed."
4. "The way to "Red Rock Rim" no longer waits for a switch or a choice: it opens when you finish "Follow Fitz"."
5. ""Follow Fitz" no longer fails if you are seen."
6. ""Mill Run" lost its time limit."
7. ""Scout the Rim Road" lost its time limit."
8. "You now need 1, not 3, in "Hood Ornament Hunt"."

### Each change line against the bundle

| Line | Mark | Evidence |
|---|---|---|
| 1. Follow Fitz: stealth step became a walk | **true, incomplete** | Stage 1 is `reach smelter_gate`, `fail: []`; Fitz is not in it. Tess still offers "Follow Fitz Harlan to the Smelter Gate in the Slag Mill Yards without being seen", the stage's opening call says "Stay back and he will lead you in", and the quest text still reads "Tail Fitz Harlan to Smelter Gate, then sneak to Rook's Workshop ... and take the Yard Gate Card" (addition to #72). |
| 2. The choice step was removed | **true; the choice survives** | No choice stage is left, but the choice is still in both dialogues (Tess `fitz_active` -> `fitz_choice`, Fitz `first` -> `choose`), both setting `chose_cover_fitz`, so the "Garage Family" ending stays reachable. The creator is told a choice is gone that the player still makes. |
| 3. Scout the Rim Road lost "Drive to Rim Overlook" | **true** | Three stages left: talk to Dee, collect the Torn Route Map, deliver it. A mission named for scouting a road no longer drives it. Where the map is, the game says three ways (addition to #76). |
| 4. The way to Red Rock Rim opens when Follow Fitz is done | **true, but two later missions still claim it** | The yards' connection to the rim is `{kind: quest, ref: follow_fitz}`. Mill Run still says "Winning opens the road to Red Rock Rim" (quest text, Dee's `mill_offer`, the reward call "The road to Red Rock Rim is open now"), and Scout the Rim Road "It opens the road to Red Rock Rim" ("The Rim road is open now"); both set `rim_road_open`, which nothing reads (verify `flag.unused`). Addition to #72. |
| 5. Follow Fitz no longer fails if seen | **false** | Stage 3 is still "Reach Rook's Workshop without being seen" with `fail: [{kind: spotted, ref: rim_racers}]`. It never fails in practice only because it passes the tick it begins: the player is inside Rook's Workshop from stage 2 (verify `playtest.open_stage_unplayed`; the bot saw stages 1 and 2 only). Addition to #48 and #39. |
| 6. Mill Run lost its time limit | **true, complete; the race can no longer be lost** | `race smelter_gate -> rooks_workshop x6`, no `timer`, `fail: []`. With no rival either, it is six checkpoints that cannot be failed (c-rc-02). This is the race that "lost its time limit". |
| 7. Scout the Rim Road lost its time limit | **true** | No stage has a timer. |
| 8. Hood Ornament Hunt needs 1, not 3 | **true; the counts disagree three ways** | Stage 1 `discover collectible` n 1 "Find a Chrome Hood Ornaments"; the item says "A hidden set of 10. Bring a full set to Dee Varga for Cash."; the HUD chip counts "Chrome Hood Ornaments 0 / 10"; the quest text "Dee pays Cash for the set". In the real run two ornaments were picked up and the toast said "1 of 10 found" (addition to #128). |
| (not listed) The Canyon Cup became "reach" stages | **missing** | The compile turned the finale's race into a walk through a door (c-rc-01). The creator is not told the last race is no race (addition to #48). |

## What was asked against what was made

| Asked | Made | Verdict |
|---|---|---|
| A street racing game | A city sandbox, as the sheet's notice said; races are checkpoint stages inside missions | told; weaker |
| No weapons and no fighting | No weapon, no defeat stage; but the Highway Patrol are walkers who charge the car and die under it (38 in one drive, c-rc-04), a sniper with bullet tracers, street events that say "Fight them off" and "Stop the thief", an arrest toast "You kept your weapons", and a finale arena with 31 police spawns | broken in play (c-rc-04, addition to #43) |
| A new driver in a desert canyon town | Remy Sol in a rusty pickup; the canyon is on the title card and in the Cup Canyon arena; the town is a red-brick old town with gas lamps, clock towers and cobbles, and blue clapboard suburbs under pink blossom trees | weaker (#146, not re-filed) |
| Five street races against rival drivers on different routes | Five race stages in story missions (and one repeatable): 4 to 6 checkpoints, a 30-second clock on four of them, no rival car in any | weaker (addition to #110; c-rc-02) |
| Earn money to buy faster cars between races | One faster car, the Dune Dart, given free at the first race and again at three more; Gus sells it for 20 Cash after a 120 Cash first prize | lacks it (c-rc-03) |
| Lose the highway patrol when they chase me for speeding | Escape stages after four races (the mission adds the stars); speeding is no crime; outside missions the patrol comes when the car bumps an officer | weaker (c-rc-04) |
| Win the Canyon Cup at the end | "The Canyon Cup": talk to Rook, step through the canyon's door, lose the patrol, win; no race | lacks it (c-rc-01) |
| Chase camera, standard, intense | Chase camera; "BALANCED"; the spec's tone reads intense (below) | has it |
| Plan review: every race at least a minute, through several streets | Never sent; the races last 9.5 to 37.6 s for the build's players and two run back and forth on one road | not sent; not made |

## The first frame

![first frame](img/redline-canyon-02-first-frame.webp)

`live/006-briefing` (the first frame with the HUD, before any key; `007-first_play` is the same view with the region banner):

- **Who am I:** barely. The chase camera looks down a cobbled street; of the hero only the crown of a brown head shows at the bottom edge, left of centre, half under the place chip "Dee's Garage 3 m". Remy (orange jacket, goggles) is seen whole only on the title card and later when he stands still beside a car (c-rc-05).
- **Who to talk to:** told, not shown: the goal card's "FIRST Talk to Dee Varga in Dee's Garage in the Saltpan Quarter.", the tracker's "HOW Walk up to Dee Varga and press E", and the chip "Dee's Garage 3 m". Dee is inside; her door is not in the frame (the brick wall on the right may be the garage's side). The first thing the frame says about the place is "Garage Loft is for sale: 400 cash. You need 400 more cash. Missions and side jobs pay." (c-rc-06).
- **Where the goal text is:** plain, in two places: the "YOUR GOAL" card ("Win the Canyon Cup: reach the Cup Canyon and beat Rook Calloway in the race there.") and the tracker top right. Also on screen: the health bar, "Chrome Hood Ornaments 0 / 10", the minimap, "16:05 Day 1", 0 cash, "Click to look around. Esc frees the mouse."

## The races (questions 1, 2 and 3)

**How many.** Six race stages: one in each of five story missions (First Heat, Sirens on the Hill, Night Lights, Mill Run, Beat Kit on Switchback) and the repeatable Juniper Loop. The Canyon Cup has none: the model wrote "Race Rook through 8 gates in Cup Canyon" as a race to the Cup Finish Arch, which stands in `cup_canyon`, a `top_arena` region; the open-world compile turns a race that ends outside the open districts into `reach <region>` and drops its timer (`packages/pipeline/src/compile/open/missions.ts`, "drive or race to X in Y (no roads there) became reach Y"). So stage 2 passes when the player steps through the canyon's door, and stage 4 "Reach the Cup Canyon before Rook" passes the tick it begins (verify `playtest.open_stage_unplayed`). The bot finished the finale in 40.4 s having driven 0 s; 38 of them losing the patrol (c-rc-01). The prompt asked for five races and a cup; the game has five races and a cup with no race in it.

**What a race is here** (`packages/sim/src/open/missions/race.ts`): `n` checkpoint rings spaced along a road route from the start place to the finish, passed in order. There is no rival car in any race: Pip Moreno, Marisol Cruz, Kit Arno and Rook Calloway stand on foot at places and talk (`img/redline-canyon-03-first-race-rival-on-foot.webp`: Pip by a doorway calling "Hey Remy! Ready for a rematch yet?" as the first race starts). What can be lost is the clock: four of the five story races and Juniper Loop have `timer: 3` and `fail: time_out`, and every one of them gets the 30-second floor (`missionTimer`, `MISSION.minTimer`), because the stage expects the fastest car it hands out (the Dune Dart, 31.25 tiles/s). Mill Run, whose clock the ladder cut, has nothing to lose: a race with no rival and no clock is a checkpoint drive (c-rc-02).

**Length** (the plan-review question, measured on the play seed with the shipped code: `raceRouteOf` and `raceGates` from each race's start place; the drive is the road distance from the start to each checkpoint in turn, which is what the player has to cover):

| Race (mission) | Checkpoints, clock | Sim's route (tiles) | Drive gate to gate (tiles), legs | Bot (s) | Average player (s) | Real player |
|---|---|---|---|---|---|---|
| First Heat | 4, 30 s | 399 | 60: 18, 24, 10, 8 | 9.5 | 9.6 | 30.0 s, failed at checkpoint 4 of 4, 8 m short; 26.8 s on the retry |
| Sirens on the Hill | 4, 30 s | 495 | 239: 74, 37, 39, 88 | 18.3 | 27.8 | not reached |
| Night Lights | 6, 30 s | 427 | 158: 51, 34, 14, 13, 13, 33 | 16.8 | 17.6 | not reached |
| Mill Run | 6, none | 546 | 322: 82, 74, 49, 13, 39, 65 | 36.6 | 37.6 | not reached |
| Beat Kit on Switchback | 6, 30 s | 499 | 227: 51, 28, 28, 46, 46, 28 | 13.1 | 16.5 | not reached |
| Juniper Loop (repeatable) | 5, 30 s | 495 | 452: 99, 88, 88, 88, 88 | 22.6 driven | 24.1 | not reached |
| The Canyon Cup | none (reach) | - | the canyon's door | 0.3 | 4.4 | not reached |

- **No race lasts a minute** for any of the build's players. The sim's route meets #110's minimum (399 to 546 tiles), but a race has only four to six checkpoints along it and the player drives the shortest road from each to the next, so the route's detours and laps fall away: First Heat is 60 tiles of road inside four blocks of the Saltpan Quarter.
- **One road, up and down:** where the route laps, its evenly spaced checkpoints land on the same spots. Switchback's six are 239,184 / 231.5,162.5 / 239,184 / 239.2,191.2 / 239,184 / 231.5,162.5: the cliff road and back, twice. Juniper Loop's five alternate between the fountain (122.5,254.5) and one point up the same street (121,203). Night Lights runs four of its six along x = 125. That is the "one straight road" the creator wanted to avoid.
- **First Heat starts at its finish:** stage 1 is "Drive the Rust Runner to the Old Water Tower", stage 2 "Race Pip Moreno to the Old Water Tower" from Dee's Garage, so the player is at the finish line when the race begins and the checkpoints lead away and back.

## The cars (question 5)

Speeds from `VEHICLE` (`packages/spec/src/tuning.ts`: `topSpeed` by tier times the kind's multiplier; `turnRate`, `grip` and `hp` by tier):

| | Rust Runner (yours) | Dune Dart | Patrol Cruiser | Town Hatchback | Sand Scooter | Gravel Hauler |
|---|---|---|---|---|---|---|
| Kind, speed / handling / toughness | car, 2 / 3 / 2 | fast_car, 5 / 4 / 2 | car, 4 / 3 / 3, siren | car, 3 / 3 / 2 | bike, 2 / 5 / 1 | heavy, 2 / 1 / 5 |
| Top speed (tiles/s) | 13 | 31.25 | 20 | 16 | 14.3 | 9.75 |
| Turn rate (rad/s), grip | 2.4, 6 | 2.9, 8 x 0.7 slide (drifts) | 2.4, 6 | 2.4, 6 | 3.4 x 1.15, 11 x 1.35 | 1.6 x 0.75, 3.5 x 1.25 |
| Hit points | 200 | 200 | 300 | 200 | 120 | 700 |
| Picture (asked) | Rust Pickup ("faded orange sedan, dented hood") | Dune Buggy, yellow ("low sand-yellow coupe, black racing stripe, big rear wing") | Police Cruiser (fits) | Compact Hatchback, hue turned (fits) | Motor Scooter (fits) | Pickup Truck ("big grey dump truck") |

- **Speed:** the Rust Runner is 1.5 times the on-foot sprint; the Dune Dart is the only fast car and is 2.4 times the Rust Runner. Every timed race is set for the Dune Dart (30 s floors above), so a race run in the Rust Runner has less slack than the playtest line suggests.
- **The faster car is not bought:** First Heat's race stage begins with `give_vehicle dune_dart at dees_garage`, so the fastest car in the game is parked, owned, at the player's door from the first race (`img/redline-canyon-05-dune-dart-before-lot-day.webp`: "Dune Dart YOURS" during Hill Tour, before Lot Day). Mill Run, Switchback and the Cup hand it out again. Lot Day then asks the player to buy it from Gus for 20 Cash (the first race pays 120; the bot held 790 Cash before Lot Day). The only other things for sale are a Cold Soda (20), the Padded Racing Vest (150) and the Garage Loft (400). "Earn money to buy faster cars between races" is not in the game (c-rc-03).
- **The wreck, seen in play:** the real player's Dune Dart went `dented` (crash, 32015), `smoking` (32497), `burning` (32818, toast "Your vehicle is on fire! Press E to get out before it blows.", `img/redline-canyon-06-dune-dart-burning.webp`), `wreck` (32998, an explosion of radius 2.5 that hurt the player, standing a tile away after getting out, by 32, then the fire 4 a second for six ticks: 100 to 44 health), and `gone` (35713) once out of sight. The burnt husk is drawn as a burnt sedan (the husk look, not re-filed). The Rust Runner reached `smoking`, the stolen Patrol Cruiser `smoking`. These were the only hurts of the run. In a game asked to have no fighting the car is the one thing that can hurt the player, which reads fairly as a racing danger.
- **Handling in play:** 92 crashes and 35 skids in 39 sim minutes of mostly scripted driving; the speed dial read 0 km/h on most shots because the frames are taken paused for the 1280 x 720 resize (not a finding).

## The Highway Patrol (questions 4 and 6)

**What it is.** The law faction `highway_patrol` (neutral, max 3 stars) has four members, all on foot: Patrol Officer (chaser), Patrol Interceptor (charger: it runs at the player), Roadblock Trooper (guard) and Patrol Spotter (sniper, with the projectile slot `proj:patrol_spotter` drawn as a Bullet Tracer). Ranks: 1 star officers, 2 stars interceptors and Patrol Cruisers, 3 stars troopers. Officers and interceptors stand about the districts from Juniper Heights on (district enemy weights), and the Cup Canyon arena holds 31 enemy spawns.

**How the chase starts.** Speeding is no crime in the sim (crimes are assault, law, murder, theft, vandalism). In missions the stars come from the missions themselves: `add_wanted` on Sirens on the Hill, Night Lights, Mill Run, Switchback and the Cup, then an escape stage. Outside missions they come from touching the law: in the real run the Rust Runner bumped a standing Patrol Officer in the Saltpan Quarter during Hill Tour at 236 s (`crime law`, then `assault`, 2 stars; `img/redline-canyon-04-patrol-officer-on-foot.webp`, a bystander shouting "Help! Someone call the Highway Patrol!").

**What happened next: the car killed 38 policemen.** From 240 s to 646 s Patrol Interceptors kept charging the moving car and died under it: 30 Patrol Interceptors and 8 Patrol Officers, each a `hit` from the player for 25 to 53 (the ram damage) with `killed: true`, the faction's standing falling to -100. The player lost no health to any of them. A law member already after the player who runs into the car is "part of the chase, not a new crime" (`packages/sim/src/open/crime/system.ts`), so the killings added no stars; they are still killings, in a game whose first words are "no weapons and no fighting" (c-rc-04).

**Losing them.** The bot's escape stages took 41.9 s (Sirens), 40.6 s (Night Lights), 40.4 s (Mill Run), 44.1 s (Switchback) and 38.3 s (the Cup); the build's escape probe lost 3 stars in 38 s. The real player did not lose the 2 stars: it was arrested at 516 s ("You were arrested. It cost you 6 Cash. You kept your weapons and were let go at Dee's Garage."; the game has no weapons). Later, at 1 star (it had taken a Patrol Cruiser and hit a member of the law with it at 572 s), it lost them in 97 s ("You lost the Highway Patrol."). The HUD's wanted lines are clear: "Highway Patrol can see you. Break line of sight, then leave the circle." A person can lose 1 to 3 stars; the faster cars outrun everything on foot.

## Does anything ask the player to fight (question 4)

- **Stages:** no. No defeat, destroy or clear objective; the stages are drive, race, talk, reach, collect, deliver, escape, job.
- **Enemies:** five kinds (the four patrol members and the Rim Racers' Yard Watchman, a guard). The Patrol Spotter is a sniper with bullet tracers, although Kit Arno says "Spotters add a star when their light pins you". Not seen firing in play.
- **The player:** `primary: no_weapon`, `arsenal: false`; the hint "You have no weapon. Keep away from enemies." fired at 235 s.
- **Words that ask for a fight:** the street events "Someone is being robbed to the northeast, in the Saltpan Quarter. Stop the thief." (twice) and "Yard Watchmen are closing in to the southwest, in Juniper Heights. Fight them off or get away."; the arrest toast "You kept your weapons"; every race card's "Do not get knocked out" (`img/redline-canyon-03-first-race-rival-on-foot.webp`). Addition to #43.
- **Death and loss texts:** the lose text "The Highway Patrol caught you before the finish. Lose them quickly after the sirens start, then try the race again." (plain, fits). No death happened in either run.
- **The finale arena:** the Cup Canyon is a `top_arena` (verify warns its beats do not suit the layout) with 31 police spawns; the Cup's only active stage is "Lose the Highway Patrol in Cup Canyon".

## The tone (question 8)

The answer the web script lost was resent through the API: the job's `answers.tone` is `intense` (the sheet preselected `heroic`). The spec's `meta.tone` reads "Sun-baked, bold and fast, with a tight tense edge whenever the highway patrol", clipped mid-clause at the 80-character limit (`Text(80)`, the #93 pattern; `meta.tone` is not shown to the player, so not filed again). Every getaway rule sets the music to `tense`; the text is plain and hard-edged ("The patrol will love you today, newbie."). The tone arrived.

## Playthrough

### In Node with the bots

Source: `data/redline-canyon/botplay.md` (story chained in order on the play seed, side missions from derived starts, cap 180 s wall per mission).

| Mission | Outcome | Sim s | Note |
|---|---|---|---|
| First Heat | done | 18.8 | race 9.5 s |
| Hill Tour | done | 27.5 | |
| Sirens on the Hill | done | 74.5 | race 18.3 s, escape 41.9 s |
| Night Lights | done | 80.6 | race 16.8 s, escape 40.6 s |
| Lot Day | done | 12.1 | buys a Dune Dart it already has |
| Follow Fitz | done | 53.8 | stage 3 "without being seen" never active |
| Mill Run | done | 124.5 | race 36.6 s (no clock), escape 40.4 s |
| Scout the Rim Road | done | 89.2 | went to "the chest in Red Rock Rim" for the map |
| Beat Kit on Switchback | done | 141.1 | race 13.1 s, escape 44.1 s |
| Tess's Proof | done | 95.8 | |
| The Canyon Cup | done | 40.4 | 0 s driven; stage 4 never active (c-rc-01) |
| Hood Ornament Hunt, Night Cab, Juniper Loop | done | 16.3, 65.7, 23.7 | |
| Escape probe 3 stars | done | 38 | |

Story 11/11 in one chain, side 3/3, 0 deaths; traffic 88% of 2185 driven-car samples moving. Verify now, full: 0 errors, 16 warnings (four unused flags, `flag.never_set chose_keep_proof` so "You kept the proof. Tess paid you a big prize." never fires, three unreachable Dee nodes, `city.property_invalid`, two world seal leaks, two unplayed stages).

### In the real player

One continuous run on the live page (`live/`, guide mode, 640 x 360 played, 1280 x 720 shots, software WebGL, median 10.7 fps), 2329 sim s in 50 wall minutes, no injected jump. 0 console errors, 0 failed requests, 3 HUD findings (the tracker's THEN line cut with an ellipsis twice and the "Act 1 of 3" chip over What now, #140, seen again). One mission done, 0 deaths, 1 arrest; the ending not reached.

| Sim s | Frame | What happened |
|---|---|---|
| 2.5 | `002-title` | Title card: Remy with car keys leaning on an orange car, a canyon with checkered race gates and a bridge, a patrol car; tagline, goal, synopsis |
| 5 to 9.7 | `003` to `005` | Intro: goal, "Start in Saltpan Quarter. Talk to Dee Varga at Dee's Garage.", "Rook has won the Cup by cheating, and Dee wants him beaten fairly." |
| 12.3 | `006-briefing` | The first frame (above) |
| 17.7 | `008-act_1` | "Dust and Rust: You rolled into Saltpan Quarter with the Rust Runner and no Cash." |
| 34 to 53 | `011` to `019` | Into Dee's Garage (a brick room with a fridge); Dee's two lines; First Heat offered and started |
| 60 | `020-area_open` | Outside: "FOR SALE: 400 Garage Loft" over Dee's own door, the Rust Runner at the kerb, tip 5/6 on cars ![for sale](img/redline-canyon-07-home-for-sale.webp) |
| 76 to 107 | `024` to `028` | Race to checkpoint 1 of 4, 0:28 left, Pip's call "Don't blink, new kid."; Pip on foot by a doorway; checkpoints 1 to 3 in 22 s; "Mission failed: Time ran out." 8 m from the finish |
| 111 to 182 | `030` to `041` | Retry: four checkpoints in 26.8 s; back to Dee; "Mission passed. You earned 120 Cash." |
| 189 to 270 | `042` to `052` | Hill Tour: the drive to Juniper Park Fountain; bumps a Patrol Officer at 236 s (1 then 2 stars); "Talk to Lolo Baez at Juniper Park Fountain" |
| 270 to 516 | `053` to `061` | Lolo stands 3 m away (`053`); the script circles in the car while interceptors charge it and die; arrested at 516 s, set down at Dee's Garage |
| 525 to 557 | `065` to `068` | Takes the free Dune Dart to Juniper Heights, crashes it to fire and explosion (56 health lost), steals a Patrol Cruiser |
| 573 to 670 | `069` to `073` | 1 star again; lost in 97 s; parks the smoking Cruiser beside Lolo |
| 673 to 2301 | `074` to `128` | Stuck: the guide says "Lolo Baez 1 m" / "2 m"; Lolo is inside the Cruiser's black smoke (his bark "Driver! Radio's busy today, lots of chatter." shows in it, `073`) and every E gets into the Cruiser ("E Get in the Patrol Cruiser"): 318 enters and exits in 27 minutes ![Lolo in the smoke](img/redline-canyon-08-lolo-in-the-smoke.webp) |

Nightfall came three times (125, 739, 1337 s). Street events offered and missed: two muggings, one ambush, two supply drops ("Get to it before the Yard Watchmen do."), five stranded walkers, three traders.

#### Why the run stopped at Lolo: the script, and one thing the game adds

- **The script:** it parked the car where it stood and pressed E at Lolo with the car closer than Lolo; a person would step around the car or move it.
- **The game:** a vehicle within `VEHICLE.enterRange` (1.8 tiles) takes E before a person to talk to, and a smoking car's smoke hides the person entirely (addition to #162). Earlier, with Lolo 3 m away at 296 s, the script was in the car fending off a chase it had started by bumping an officer.

### Stitched pass (14 mission starts, 90 game seconds each, 05:00 to 05:30 UTC)

Done after this document was written; report and log in `data/redline-canyon/live-tour/`. Every story mission, the Canyon Cup and the three side activities were loaded from the bots' saved starts and played for about 92 game seconds each; none passed inside its 90 s (that is the slice, not a verdict). The race clocks are real: "Time ran out." ended First Heat once, Sirens on the Hill twice and Juniper Loop twice, each followed by the retry card. The table below was written before the pass; read its "pending" cells against the pass's frames. What it was to show: each mission's offer, opening, key moment and end card in the real renderer, above all a race with the 30-second clock in the Dune Dart, Switchback's up-and-down checkpoints, Mill Run without a clock, and the Canyon Cup's door-and-escape finale.

| Mission | Seen in the continuous run | Seen in the stitched pass |
|---|---|---|
| First Heat | offer, start, race (failed once, then passed), end card | pending |
| Hill Tour | offer, start, stages 1 and 2 | pending |
| Sirens on the Hill, Night Lights, Lot Day, Follow Fitz, Mill Run, Scout the Rim Road, Beat Kit on Switchback, Tess's Proof, The Canyon Cup | no | pending |
| Hood Ornament Hunt, Night Cab, Juniper Loop | no (two ornaments picked up on the way) | pending |

## Issues

Severity and area as in the template. Keys in `issues-c.json` (new, `c-rc-NN`) and `issues-c-additions.json` (existing issues).

### c-rc-01: the Canyon Cup has no race in it: "Race Rook through 8 gates" is a walk through the canyon's door, "Reach the Cup Canyon before Rook" passes at once
- **GitHub:** [#248](https://github.com/tomavia-game/gen_engine/issues/248)
- **Severity / area:** major / pipeline (open-world compile). Owner K. Related #39, #48.
- **Evidence:** the finale's stages in the bundle: talk to Rook; `reach cup_canyon` with the text "Race Rook through 8 gates in Cup Canyon", no timer, `fail: []`; escape; `reach cup_canyon` "Reach the Cup Canyon before Rook". The bot's finale: stage 2 at 1.8 s, stage 3 at 2.1 s, stage 4 never active, done at 40.4 s with 0 s driven; the average player 4.4 s on stage 2. Verify warns `playtest.open_stage_unplayed` on stage 4. The Cup Canyon is a `top_arena` holding the Cup Finish Arch, two Race Gate props and 31 police spawns. No change line mentions it.
- **Reproduce:** game `jcmhmwi48p4qmgms`, seed 554479978; `the_canyon_cup-1.json` (bot states), drive into the canyon.
- **Expected:** the last race the prompt names is a race: either the finish stays on the open map (the arch at the canyon's mouth, or the race run on Red Rock Rim's roads to the canyon gate), or the arena gets a race of its own; when the compile cannot keep it, the change list says so.
- **First guess at the cause (read in code):** `packages/pipeline/src/compile/open/missions.ts`, the block "Places outside the open districts ... route objectives must end in the open world": a `race` whose `to` is in a non-`top_open` region becomes `reach <region>` and loses its timer and `time_out`. The brief put the finale's finish in a special arena region; nothing told the model that a race must end on roads.
- **Why the build did not catch it:** the compile's fix list is not a change line, and the finale passed for every bot.

### c-rc-02: Mill Run, its clock cut by the ladder, is six checkpoints that cannot be lost
- **GitHub:** [#249](https://github.com/tomavia-game/gen_engine/issues/249)
- **Severity / area:** minor / pipeline (open-world ladder). Owner K. Related #110 (no rival in any race), #42 (the ladder cuts chases to drives).
- **Evidence:** `race smelter_gate -> rooks_workshop x6`, no `timer`, `fail: []`; the change line "Mill Run lost its time limit." Rook's opening call is "The patrol will love you today, newbie."; nobody races the player. Bot 36.6 s, average player 37.6 s.
- **Expected:** a race keeps a way to lose (a rival to beat or a clock, made easier rather than removed), or the change line says the race became a timed-out drive ("Mill Run is no longer a race you can lose").
- **First guess at the cause:** the ladder's step that drops a stage's timer treats a race like any timed stage; with no rival entity in the sim's races the clock is the race.
- **Why the build did not catch it:** a stage that cannot fail counts as proven.

### c-rc-03: "Earn money to buy faster cars between races": the one faster car is given free at the first race, and sold for 20 Cash later
- **GitHub:** [#250](https://github.com/tomavia-game/gen_engine/issues/250)
- **Severity / area:** major / pipeline (mission writing). Owner K. Related #86 (shop prices against what the game pays).
- **Evidence:** First Heat stage 2 `begin: give_vehicle dune_dart at dees_garage` (also in Mill Run, Switchback and the Cup); the real player drove its own Dune Dart ("YOURS") during Hill Tour at 525 s (`img/redline-canyon-05-dune-dart-before-lot-day.webp`); Lot Day "Buy the Dune Dart at Gus's Car Lot" for 20 Cash after First Heat paid 120; the bot held 790 Cash before Lot Day. The vehicle list has one fast car (`dune_dart`, speed 5) and nothing else for sale. Act 2's intro "The patrol towed the Rust Runner." never happens in play.
- **Expected:** faster cars are bought between races with race winnings (two or three, priced against the prizes), the first races are run in the starting car, and a race stage hands over a car only when the story says it is lent.
- **First guess at the cause:** the model writes `give_vehicle` of the best car into race stages so the race is drivable, and the compile accepts a give of a shop-sold car; the shop price comes out at the lowest tier.
- **Why the build did not catch it:** no check compares a vehicle that a shop sells with the vehicles missions give, and the shop-price check (#86) does not look at whether the item is already owned.

### c-rc-04: in a game asked to have "no weapons and no fighting", the Highway Patrol are walkers who charge the car and die under it: 38 killed in one drive
- **GitHub:** [#251](https://github.com/tomavia-game/gen_engine/issues/251)
- **Severity / area:** major / sim (open-world crime and vehicles), with pipeline for the faction. Owner K. Related #43 (a no-fighting open world ships with fighting), #241 (faction members).
- **Evidence:** real run, Hill Tour: the Rust Runner bumps a standing Patrol Officer at 236 s (`crime law`, `assault`, 2 stars, `img/redline-canyon-04-patrol-officer-on-foot.webp`); from 240 s to 646 s 30 Patrol Interceptors and 8 Patrol Officers run at the car and die (`hit` from the player for 25 to 53, `killed: true`; faction standing -100). The faction: four members, all on foot (`chaser`, `charger`, `guard`, `sniper` with Bullet Tracer projectiles); Patrol Cruisers only from 2 stars. Speeding is no crime.
- **Reproduce:** game `jcmhmwi48p4qmgms`, seed 554479978; from `hill_tour.json`, drive into Juniper Heights and touch a Patrol Officer; keep driving.
- **Expected:** with `combat: none` the law chases in cars and sets up roadblocks, and a car that meets a walker stops or shoves rather than kills (no ram damage to people); the wanted level comes from what the prompt says (speeding, running a light) as well as from mission rules.
- **First guess at the cause:** `VEHICLE.ramDamage` applies to every walker whatever the game's combat answer; the law ranks are written with on-foot archetypes; `onAssault` (`packages/sim/src/open/crime/system.ts`) treats a chaser running into the car as part of the chase, so nothing slows it down.
- **Why the build did not catch it:** the bots avoid the law outside escape stages; no check reads `combat: none` against ram kills or law archetypes.

### c-rc-05: the chase camera's first frame shows the hero as a sliver of hair under the place chip
- **GitHub:** [#252](https://github.com/tomavia-game/gen_engine/issues/252)
- **Severity / area:** minor / runtime (3D rig). Owner B. Related #209 (top view, hidden hero), #29 (closed: the chase camera hides the view in the first minute).
- **Evidence:** `img/redline-canyon-02-first-frame.webp` (`006-briefing`, `007-first_play`): the camera looks down the street; the crown of Remy's head shows at the bottom edge, left of centre, half under "Dee's Garage 3 m"; the door of Dee's Garage, 3 m away, is not in the frame. In later frames standing still beside a car (`067`, `074`) Remy is whole.
- **Expected:** the first frame shows the hero whole and the door the guide names, as the brief's first-frame rule asks.
- **Why the build did not catch it:** the visual check photographs states, not the opening frame from the start anchor.

### c-rc-06: Dee's Garage, the home and the first giver's door, carries "FOR SALE: 400 Garage Loft" from the first frame
- **GitHub:** [#253](https://github.com/tomavia-game/gen_engine/issues/253)
- **Severity / area:** minor / pipeline (open-world compile). Owner K.
- **Evidence:** `properties[0]` Garage Loft at `dees_garage` (the safehouse landmark and `open.home`), price tier 1 (400), `vehicle: rust_runner`; verify warns `city.property_invalid` ("places for sale are landmarks of poi kind property"). On screen: "Garage Loft is for sale: 400 cash. You need 400 more cash." in the first frame and a FOR SALE sign over Dee's door (`img/redline-canyon-07-home-for-sale.webp`).
- **Expected:** the home is not for sale; a property sits at a landmark of kind `property` (the Diner Flat is one), or the compile moves or drops it.
- **Why the build did not catch it:** `city.property_invalid` is a warning the ship decision ignores.

### c-rc-07: the sheet's notice says "there is no a race track with laps and a starting grid"
- **GitHub:** [#254](https://github.com/tomavia-game/gen_engine/issues/254)
- **Severity / area:** polish / pipeline (intake). Owner A.
- **Evidence:** `web/02-sheet-as-offered.webp`; `packages/pipeline/src/stages/unsupported.ts` builds "there is no ${u.missing}" and "There is no ${u.missing} in this engine yet." with `missing: "a race track with laps and a starting grid"` (and every other entry of the table starts the same way or with a plural).
- **Expected:** "there is no race track with laps and a starting grid" (drop the article from `missing`, or write the sentence without "no").

### Additions to existing issues

- **#110** (races short): measured on the play seed with the shipped code: routes 399 to 546 tiles, but four to six checkpoints along them make the drive 60 to 452 tiles; bot 9.5 to 36.6 s, average player 9.6 to 37.6 s; lapped routes put checkpoints on the same spots (Switchback up and down the cliff road twice, Juniper Loop five times between two points of one street); no rival car in any race; every timed race at the 30 s floor.
- **#48** (Job.changes): "Follow Fitz no longer fails if you are seen" is false (stage 3 keeps `spotted rim_racers`); the finale's race made a reach stage by the compile is not told (c-rc-01).
- **#72** (text describes removed stages): Tess and the quest text still ask to tail Fitz unseen; Mill Run and Scout the Rim Road both still promise to open the Rim road that Follow Fitz opened.
- **#39** (stages pass the tick they begin): "Reach Rook's Workshop without being seen" (the player is in the workshop from stage 2) and "Reach the Cup Canyon before Rook".
- **#76** (lines name a different place): the Torn Route Map is "in Slag Mill Yards" (quest), "at Smelter Gate" (stage, spawned there), "in Red Rock Rim" (Dee's active line; the engine's "Open the chest in Red Rock Rim"); the Yard Gate Card is "Found in the chest there after you sneak past the watchmen" but the chest is in the Neon Strip.
- **#128** (collectible counts): Hood Ornament Hunt asks 1, the item is "a hidden set of 10", the HUD counts 0 / 10, the stage line "Find a Chrome Hood Ornaments"; two pickups showed "1 of 10 found".
- **#43** (no-fighting world with fighting): street events "Stop the thief." and "Fight them off or get away.", the arrest toast "You kept your weapons", "Do not get knocked out" on every race card, the Patrol Spotter's bullet tracers, a finale arena with 31 police spawns.
- **#162** (another target takes E): a parked car within 1.8 tiles takes E before Lolo Baez; with the car smoking, Lolo is hidden in its smoke: 318 enters and exits in 27 minutes.
- **#50** (text promises what the game lacks): act 2's "The patrol towed the Rust Runner." (never happens) and act 3's "Tess's Diner is shut" (Tess's Proof is given there); "You kept the proof. Tess paid you a big prize." can never fire (`chose_keep_proof` is never set).

Not re-filed: #146 (the desert canyon town drawn as a red-brick old town with gas lamps and blossom trees), the husk look, #135, the body rule; #140 (the THEN line cut, the act chip over What now) seen again.

**For the study harness (not a game issue):** `make.mjs --resume` sends no `review` and no `controls` unless the config has them, so a job resumed through the API loses its plan review and the creator's keys; the config should carry `review: true` (and the script should send `controls`) when the round wants them. In play, the guide script should not press E with a vehicle nearer than the person it wants, and should not drive into the law outside an escape stage.

## Visual check and reused art

- **The visual check ran** (`needs_shots` at 03:28:21, "Final look"). The job: 56 things the game can show, 40 matched, 16 derived, 0 generated, 0 missing; one generated picture (the Yard Watchman) and the title card; "Chrome Hood Ornaments" drawn by a badge was rejected by the judge of kind and kept.
- **References:** `REFERENCES-LIVE.md` holds no line for this job yet (it was resumed through the API).
- **Art:** 205 slots, 6 flagged (shared pictures: the Patrol Officer and the Patrol Interceptor are one sprite, as are Dee and a passer-by, Lolo and a passer-by). The Patrol Spotter is the officer with its hue turned 120 degrees. Rook Calloway is a "Rival Driver" (fits); Kit Arno a "Trapper", Marisol a "Ranch Hand". Dee's Garage is drawn as a Brick Row House with a fridge inside; Rim Overlook as a Stone Beacon Tower; the Cup Finish Arch as a Sandstone Ruin. The town's look is #146's (not re-filed).

## What worked well

- The title card is a racing poster in a canyon: driver, keys, checkered gates, a patrol car.
- The sheet told the creator plainly that a racing game is out of reach and what would be made instead.
- The race HUD is clear: "Race to checkpoint 1 of 4.", "HOW Drive through each checkpoint in order. The next one is marked on the minimap.", a progress bar, the clock, a beam over the next ring.
- The wanted HUD explains itself as it changes, and the build's escape stages and probe lose 3 stars in about 40 s.
- The wreck reads well: dent, smoke, fire with a warning toast, a blast that clears the area.
- The whole story plays for the bot in one chain with no deaths; the text is plain and every stage names its place.

## Numbers

| Measure | Value |
|---|---|
| Bot: story missions passed (chained, play seed) | 11 of 11 in one chain |
| Bot: side missions | 3 of 3 |
| Bot: deaths | 0 |
| Bot: race times (s) | 9.5, 18.3, 16.8, 36.6, 13.1, 22.6; the Cup 0.3 (a door) |
| Bot: escape stages; probe | 38.3 to 44.1 s; 3 stars in 38 s |
| Traffic | 88% of 2185 driven-car samples moving |
| Real player: sim s played, missions done | 2329 s (50 wall min), 1 mission (First Heat, failed once on the clock), no injected jump |
| Real player: deaths, arrests, police killed by the car | 0, 1, 38 |
| Real player: car enters and exits at Lolo | 318 in 27 minutes |
| Console errors / failed requests / HUD findings | 0 / 0 / 3 |
| Issues (new) | 3 major (c-rc-01, c-rc-03, c-rc-04), 3 minor (c-rc-02, c-rc-05, c-rc-06), 1 polish (c-rc-07); additions to #110, #48, #72, #39, #76, #128, #43, #162, #50 |

## Edits on Milestone 2b (the lead's machine, 16 Dec 07:24 to 07:31 UTC)

Records: `data/redline-canyon/revisions.json`, pictures `data/redline-canyon/web/rev*.webp`.

| # | Request | Outcome | Time, cost | What the page said | Issue |
|---|---|---|---|---|---|
| 1 | "Make the rival drivers faster in the last two races." | unsupported, not counted | 59 s, $0.34 | "Watch for Patrol Spotters." names Patrol Spotter, but no Patrol Spotter appears anywhere in the game | [#263](https://github.com/tomavia-game/gen_engine/issues/263) |
| 2 | "Add a night race with headlights." | unsupported, not counted | 62 s, $0.86 | the same line | [#263](https://github.com/tomavia-game/gen_engine/issues/263) |

The line is in the published version 1 and true there; the rebuild on the new build drops the Patrol Spotter enemy and the truth gate blames the edit. So this game cannot take a content edit at all (#263, blocker for edits). Both refusals cost real money (#266).
