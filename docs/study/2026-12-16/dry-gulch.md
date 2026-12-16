# Dust and Iron (`dry-gulch`, round C)

| | |
|---|---|
| Play page | `https://gen-engine-ten.vercel.app/g/rm3y3y9rpufpfi6p` (published, v1, in the gallery, "Edit game, 3 of 3 edits left") |
| Bundle | `https://d1zhf2wxpvvme5.cloudfront.net/games/rm3y3y9rpufpfi6p/v1/bundle.json` (copy: `data/dry-gulch/bundle.json`) |
| Job / game / seed | `cfevradhvvsdzv5c` / `rm3y3y9rpufpfi6p` / `135083790` |
| Kind | open world, city family, top view rendered in 3D, **first-person** camera, size M (256 x 256 tiles, 4 districts and the Trestle Bridge), standard |
| Made | 2026-12-16 on the live Milestone 2 site, 02:11:48 to 02:19:16 UTC: 448 s from the job to done (timeline), $2.37 (586,020 tokens in, 57,046 out, 8 images) |
| Models | default (the site offered the switch; default sent) |
| Data | `docs/study/2026-12-16/data/dry-gulch/` (`config.json`, `intake.json`, `state.json`, `job.json` with `changes`, `game.json`, `bundle.json`, `assets.json`, `timeline.jsonl`, `plan-0.json`, `inspect.md`, `botplay.md`, `web/` pages of the making, `live/`: the real player's `report.md` and `log.jsonl`) |

Config: `scripts/study/rounds/c/02-dry-gulch.json` (round B's `11-dry-gulch.json`, never made before). The run's saved states are in `study-runs/c/dry-gulch/states/` (not committed).

![Title card](img/dry-gulch-01-title.webp)

## The request

**Prompt.** An open-world western. I am a drifter who rides into the frontier town of Dry Gulch: ride and steal horses and stagecoaches, take jobs from the saloon keeper and the rail boss, get a bounty on my head when I break the law and lose the sheriff's posse in the canyons, buy the old stable, and finally face the rail baron at the trestle bridge.

**Sheet** (made through the pages; intake 11.4 s: "A lone drifter roams a wide frontier land, steals horses and coaches, takes jobs, dodges a sheriff's posse, buys a stable, and confronts a rail baron at a trestle bridge.").

| Question | Preselected | Sent |
|---|---|---|
| genre | `city_sandbox` ("City of crime") | `city_sandbox` |
| camera | `chase` | **`first`** |
| size | `M` | `M` |
| combat | `ranged` | `ranged` |
| length | `standard` | `standard` |
| difficulty | `standard` | `standard` ("BALANCED" chip on the play page) |
| narrative | `some` | `some` |
| tone | `intense` (options intense, bittersweet, playful) | `intense`; the config's `heroic` was not offered (`state.json` `answersNotOffered`) |
| features | all nine | all nine |

- **Controls:** WASD, with Use item rebound to N and Talk and use to F ("WASD, 2 changes"); the play page's cards show the creator's keys (`live/005`: "press F").
- **18+:** intake found violence, guns, crime and police; not confirmed. Notes: none.
- **Revisions:** the config's two ("Add a stagecoach chase where I catch the rail baron's payroll coach before it reaches the station.", "Make the posse give up sooner once I am out of sight.") were not sent; the game is version 1.

**Plan review.** Shown at 02:13:50 (plan 118 s, $0.49) and approved as offered 1.9 s later (`plan-0.json`, `web/05-plan-0.webp`): "Dust and Iron", five places (Dry Gulch "Learn to ride, steal a horse and shake one bounty star", Mesa Ranches "Rob the stagecoach and shoot from cover; race at Horseshoe Corral", Red Canyons "Lose the posse in narrow passes; sneak past bandit camps", Railhead Yards "blow Vane's supply wagons under a timer", Trestle Bridge "face Vane on the high span"), eleven people, four story parts ending "You open the Trestle Bridge gate with the Trestle Key, fight past the Guard Post and defeat Cornelius Vane on the High Span", 35 minutes. Its system chips are the city family's fixed words: "Cars and bikes to steal and drive", "Police and a wanted level" (`packages/pipeline/src/plan.ts` line 117), shown to a creator who asked for horses and a sheriff (addition to #90).

## How generation went

| Time (UTC) | Stage | Seconds | Notes shown |
|---|---|---|---|
| 02:11:48 | Reading your idea | 11.4 | the sheet |
| 02:11:52 to 02:13:50 | Designing the game (plan) | 118, review 1.9 | "Writing the plan", "Writing the story", "Plan ready", "Building the plan you approved" |
| 02:13:54 | Planning the world | 32.1 | "Building the world" |
| 02:14:26 | Writing, casting and painting | 60.6 | "Writing dialogue, encounters and text", "Checking the game's text" |
| 02:14:17 | Choosing the art | 251.7 (in parallel) | "Finding art" |
| 02:15:27 to 02:18:28 | Playtesting | 180.8 | "Checking the game", "Playing the game" |
| 02:16:10 to 02:18:28 | Fixing what the playtest found | 138.0 | "Simplifying a mission the playtest could not finish", "Trying another world", "Simplifying a mission ...", "Bringing the final mission home", "Playtested" |
| 02:18:28 to 02:19:16 | Packaging | 47.4 | "Final look" (`needs_shots`; screenshots asked once, uploaded, status 200, page started 0.36 s after the ask) |

The cost stopped at $2.37 at 80%: the whole repair ran without a model call. The playtest sentence: "Playtested for a balanced game: our test player (average skill) ... beat Cornelius Vane on try 1 and had 11 seconds to spare on the tightest timer." Shipped balance: Vane's health x0.51, damage x0.25.

`Job.changes`, as the done page showed them (`state.json` `changesShown`):

1. "The stealth step in "The Courier's Trail" became a walk to Rattler Camp: the playtest could not follow unseen."
2. "The way to "Trestle Bridge" no longer needs the Trestle Key: it was opened to make the game playable."
3. ""Horseshoe Dash" lost its time limit."
4. ""Wagon Fire" lost its time limit."
5. "You now need 1, not 3, in "Tin Star Hunt"."

### Each change line against the bundle

| Line | Mark | Evidence |
|---|---|---|
| 1. Courier's Trail: stealth step became a walk | **true, incomplete** | Stage 2 is `reach rattler_camp` with `fail: []`, `begin: []`; Hank Moss is no longer in it. Jody Reed, who gives the mission, still says all three times "follow Hank Moss to Rattler Camp in the Red Canyons without being seen" (`first`, `first2` "Stay behind him, not too close", `active`), and the quest text still ends "You learn to sneak." (verify warns `text.promise_unkept`). Soft Boots ("sneak past guards in the Red Canyons") can no longer be had (`item.unobtainable`). Addition to #72. |
| 2. The way to the Trestle Bridge no longer needs the key: "it was opened" | **half true** | The key is not needed, but the way is **not open**: both ways onto the bridge (the street exit at 171.5,109.6 in Dry Gulch and a second `bridge_portal` inside the Powder Shed in the Railhead Yards) are gated `{kind: quest, ref: get_sam_out}`, the mission whose reward is the Trestle Key. So the key is still handed out, opens nothing, and is also in a chest in the open world (`dry_gulch_chest_o12` at 112.5,48.5, a `treasure` beat of the Railhead Yards). Mabel still says "Free Sam there, and I'll give you the Trestle Key"; the item text reads "Opens the trestle_gate so you can ride to the Trestle Bridge." (a raw id, addition to #187); the Trestle Gate door object stands inside the Powder Shed, not at either way onto the bridge. The line should have said "The Trestle Bridge now opens when you finish Get Sam Out; the Trestle Key opens nothing" (addition to #48). |
| 3. Horseshoe Dash lost its time limit | **true, complete** | The race stage has no `timer` and `fail: []`; nothing in Lu Fenn's lines speaks of time. The bot raced it in 55 s. |
| 4. Wagon Fire lost its time limit | **true, complete** | `destroy supply_wagon x3` has no timer and `fail: []`. The plan's "under a timer" is gone; Mabel's "keep moving" still fits. |
| 5. Tin Star Hunt needs 1, not 3 | **true, but the hunt's counts disagree four ways** | Stage 1 is `discover collectible` n 1 ("Find a Tin Star Badges"). Stage 2 is `collect tin_star_badges` **n 6**, its line says "Collect **8** Tin Star Badges" and the item text "Hidden set of **8**", the world holds **6** (one pickup at Bone Arch and five chests), the HUD's collectible chip counts **10** hidden spots ("Tin Star Badges 0 / 10", `live/005`) and a second chip under the hearts shows "0/6". The engine's line is "Collect 6 Tin Star Badgess" (addition to #128 and #92). |
| (not listed) Vane made easier | **missing** | Shipped balance `cornelius_vane.hp` x0.51, `damage` x0.25 (auto-balance); the done page says nothing about it (addition to #48). |

What of the prompt did not arrive, or arrived weaker:

- **Stagecoaches:** a Stagecoach exists in Dry Gulch and Mesa Ranches traffic (kind `heavy`), but it is drawn as a modern red box truck (c-dg-02), no mission puts one in front of the player (the "Stagecoach Road Job" robs a strongbox lying at a place drawn as a Train Depot), and the asked-for stagecoach chase was never sent.
- **Lose the posse in the canyons:** the escape stages pass anywhere; the Red Canyons sign "Hide in the narrow passes to lose the posse. Hold sneak to stay hidden." promises something the wanted system does not do (sneaking changes nothing for the law's sight, `sees` in `packages/sim/src/open/crime/wanted.ts` reads distance and line of sight only).
- **The rail boss as a giver:** Mabel Hatch (the "Rail boss") gives two missions in act 3, as asked.

## What was asked against what was made

| Asked | Made | Verdict |
|---|---|---|
| An open-world western, a drifter riding into Dry Gulch | Wade Cutter, first person; Dry Gulch is adobe and stone with lanterns, a saloon, a gunsmith, a stable; the title card is a fine western (`img/dry-gulch-01-title.webp`) | has it |
| Ride and steal horses | Four mounts (Dusty Mare yours from the start, Ranch Horse, Desert Racer, Posse Horse); the first mission steals the Ranch Horse | has it, drawn oddly (c-dg-03, c-dg-02) |
| Steal stagecoaches | A Stagecoach in traffic you can take, drawn as a box truck; no mission with one | weaker (c-dg-02) |
| Jobs from the saloon keeper and the rail boss | Rosa Quill (5 missions), Mabel Hatch (2) | has it |
| A bounty when you break the law, lose the sheriff's posse in the canyons | Wanted level of the Sheriff's Posse (5 stars, search circle); five escape stages; nothing special about canyons | has it, the canyons only in words |
| Buy the old stable | "A Roof of Your Own": buy the Old Stable for 400, a safehouse that pays | has it |
| Face the rail baron at the trestle bridge | Cornelius Vane on the High Span after a guarded bridge | has it, but the finale can lock (c-dg-01) |
| First person, standard, intense | First person throughout; "BALANCED"; plain, hard-edged text | has it |

## The first frame

![first frame](img/dry-gulch-02-first-frame.webp)

`live/005-briefing` (the first frame with the HUD, before any key; `006-first_play` is the same view with the goal card closed):

- **Who am I:** not shown. In first person the frame is two blocky hands holding a black box (the Dart Revolver) in front of a blurred close-up of a wall and a door 3 m away. The hero's look (duster, hat, red bandana) is seen only on the title card; nothing in play ever shows it.
- **Who to talk to:** told, not shown: the goal card's "FIRST Talk to Rosa Quill in Rosa's Saloon in Dry Gulch.", the tracker's "HOW Walk up to Rosa Quill and press F", and the chip "Rosa's Saloon 3 m". Rosa is inside; the door in front of the player is the way in, but in a blurred wall texture it does not read as a door.
- **Where the goal text is:** plain and in two places: the "YOUR GOAL" card in the middle ("Defeat Cornelius Vane on the Trestle Bridge and stop his land grab.") and the tracker top right. Also on screen: five hearts, a "0/6" star chip, "Tin Star Badges 0 / 10", the minimap, "16:06 Day 1", 0 silver, "Click to look around. Esc frees the mouse."

## Playthrough

### In Node with the bots

Source: `data/dry-gulch/botplay.md` (story chained in order on the play seed, side missions from derived starts, cap 180 s wall per mission).

| Mission | Outcome | Sim s | Note |
|---|---|---|---|
| Borrowed Horse | done | 17.9 | steal 7.2 s, lose the posse 10 s |
| Stagecoach Road Job | done | 97.5 | escape 43 s |
| Powder for Pike | done | 28 | |
| The Courier's Trail | done | 130 | the engine named "Defeat 3 Rattler Bandits in the Mesa Ranches" for foes at Rattler Camp in the Red Canyons (addition to #76 not filed: one line) |
| A Roof of Your Own | done | 47.4 | |
| Witness Ride | done | 41.6 | |
| Who Holds the Ledger | done | 34.2 | stages 2 and 3 "Talk to Sheriff Amos Brand" 0.4 s apart (#39) |
| Wagon Fire | done | 118.7 | the bot lost the posse inside building b197 in the Railhead Yards (this starts c-dg-01) |
| Get Sam Out | done | 132.8 | 1 death: "An Iron Guard knocked you down in Dry Gulch" (at 161.4,38.4) |
| **Showdown at the High Span** | **softlock** | 133.7 | stage 2 "Defeat every enemy on the Trestle Bridge" stays at "(1 left)" then at nothing; c-dg-01 |
| Showdown (replayed from the plan's start) | done | 189.6 | Vane at the first try |
| Horseshoe Dash, Rattler Bounty, Tin Star Hunt | done | 55, 49.4, 51.5 | |
| Escape probes 3 and 5 stars | done | 38, 90.1 | |

Traffic: 87% of 1786 driven-car samples moving. Verify now, full: 1 error (`playtest.open_mission_stuck` on the finale, the same softlock), 7 warnings (four unused flags, two unobtainable items, `text.promise_unkept`).

### The finale's softlock: what blocks it, and is it on the shipped world (question 6)

**On the shipped world, on the natural path.** Replaying the saved state `showdown_at_the_high_span-2.json` (play seed, chained run) with the verify bot softlocks again, and at the end every one of the bridge's seven foes is in the area's `gone` list, the boss is spared by the later stage, and the quest still sits at stage 2. What holds it is `g.d.wave`:

```
wave {"n":2,"of":3,"t":37.2,"seconds":45,"spawned":[1250,...,1254],"active":true,"region":"railhead_yards"}
```

- The Railhead Yards were written with a `waves` beat and `waves: {count: 3, seconds: 45}`.
- In an open world the open area's region is `dry_gulch`, so `updateWaves` (`packages/sim/src/logic/waves.ts`) starts the yards' waves only in an area whose region is `railhead_yards`: its **interiors**. The bot ducked into building `int_b197` to lose the posse in Wagon Fire stage 2; the waves began there (state `wagon_fire-3.json`: area `int_b197`, wave 2 of 3).
- Out on the street (`dry_gulch` region, no waves) `updateWaves` returns at once and leaves `d.wave` as it was: frozen at `t` 37.2 from Get Sam Out to the finale (every saved state after it carries the same object).
- `regionCleared` (`packages/sim/src/logic/quests.ts`) refuses a region while the player stands in it and `g.d.wave` is set, whatever region the wave belongs to. So the finale's `clear trestle_bridge` can never pass.
- The replay from the plan's start passes because that state never entered a Railhead Yards building.

A person meets this by entering any of the yards' seven buildings (the Powder Shed included, which Get Sam Out is about) and leaving before three waves are beaten; the escape lesson itself teaches that a building is the quick way to lose the posse. The guide then says "Defeat every enemy on the Trestle Bridge." with nobody left and points nowhere. Going back into a Railhead Yards building would probably resume the waves (guess, not tried). c-dg-01.

Rooms that shut (question 4): the bridge is a `top_dungeon` with seven rooms; r3 (x 38 to 51, four foes), r5 (three Iron Guards) and the boss room r7 are `seal: true`. A person meets the first one just after the Guard Post checkpoint, on the finale's "Defeat every enemy on the Trestle Bridge" stage, where the guide's line does say what to do. #135, not re-filed. The real player did not get there.

### In the real player

One continuous run on the live page (`live/`, guide mode, 640x360 played, 1280x720 shots, software WebGL, median 13.5 fps), 1801 sim s in 37 wall minutes, no injected jump. 0 console errors, 0 failed requests, 2 HUD findings (the tracker's THEN line cut with an ellipsis, #140; the "Act 1 of 3" chip over What now, #140). It passed **one stage** and gave up at the second.

| Sim s | Frame | What happened |
|---|---|---|
| 2.4 | `002-title` | Title, tagline, goal, synopsis; a strong western card (Wade with his revolver, Vane on the trestle) |
| 4.8 to 6.9 | `003`, `004` | Intro: the first step, then "Vane wants every town on the rail line, and the Sheriff's Posse is hunting you." |
| 9.3 | `005-briefing` | The first frame (above) |
| 19.8 to 31.7 | `008` to `013` | Into Rosa's Saloon: the interior is green grass under a black void with low wooden walls (#144); Rosa stands in profile and gives three lines (Borrowed Horse, Stagecoach Road Job, A Roof of Your Own) |
| 34.3 to 41.5 | `014` to `017` | The offer and start: "Steal the Ranch Horse at the Old Stable in Dry Gulch. Leave Rosa's Saloon."; the map shows Dry Gulch only, Rosa's Saloon as Home, the Old Stable for sale at 400 |
| 50 to 84 | `019` to `028` | Out on the street the player's own Dusty Mare stands by the door: a pack mule with a bedroll and a cooking pot ![mule](img/dry-gulch-05-dusty-mare-mule.webp). A 30-second clock runs. "Mission failed: Time ran out." ![time ran out](img/dry-gulch-06-time-ran-out.webp) |
| 84 to 1677 | `029` to `251` | **36 timeouts** of the same step, retried from Rosa's Saloon each time (one abandon and retake at 582 s). The Ranch Horse was reached and mounted 14 times; on it the first-person view is a car's steering wheel, a speedometer in km/h and a "Condition" bar ![steering wheel](img/dry-gulch-03-horse-steering-wheel.webp). Sam Tully at the Old Stable greets the player with a "!" over his head and no job; a red box truck (the Stagecoach) drives down the street ![stagecoach](img/dry-gulch-04-stagecoach-box-truck.webp) |
| 1677 | `252` to `254` | Stage 1 passed (horse ridden to the saloon); 1 star; Sheriff Brand's call "Somebody took a horse from the Old Stable. My deputies are looking for you."; HUD "Sheriff's Posse lost sight of you. Stay out of the circle on the map." ![lose the posse](img/dry-gulch-07-lose-the-posse.webp) |
| 1683 to 1799 | `255` to `257` | The script rode east into the corner of the map (x 236 to 251 of 256) and turned there for two minutes with a Posse Deputy 1 to 5 tiles away; three stuck points; gave up at 1799 s. Health stayed 100 ![deputy at the horse](img/dry-gulch-08-deputy-at-the-horse.webp) |

Nightfall came three times (138, 869, 1593 s): "Night has fallen. Posse Riflemen and Posse Deputies come out in the dark ..." (#146 not re-filed).

#### Why 36 timeouts: the script, mostly

- **What the clock is:** the steal stage's clock is held while the player is in the saloon and starts at its door with **30 s** (the HUD shows 0:29 and 0:28 on the first frames out). The bot does the step in 7.2 s: 19 tiles on foot to the horse (3 s at the walk speed of 6 tiles/s), get on, 15 tiles back.
- **The script walked at 0.5 to 1 tile/s.** In first person it steers by timed view turns (Z and X) and then walks forward (`act.mjs`, `footSteer`); its trips to the horse took 12 to 38 s for 19 tiles.
- **It walked into doorways.** Building b61's door (204.5,63) is on the straight line from the saloon door (195.5,64.5) to the horse (211.5,70.3), and b149's (208.5,71.6) is 3 tiles from the horse: 11 and 4 times inside by accident, each costing the walk out (addition to #184).
- **F at the horse first used the stable's garage.** The Old Stable garage object stands 1.8 tiles from the horse (211.5,68.5, "Ride in to clear your bounty."): 12 times the first F gave "Nothing to fix and nobody looking for you." and the second, half a second later, got on (addition to #162).

A person with a mouse would make the step in well under 30 s. What the game adds: the clock is measured for the wrong leg (c-dg-04), the horse stands between two doorways and a garage, and a timed first step is not what the onboarding asks for.

#### The posse: why the script could not lose it, and can a person (question 2)

- **The script's fault.** `escapeTarget` (`scripts/study/live/act.mjs`) heads away from the search circle's centre; while a deputy sees the player the centre is the player, so the direction falls back to due east (dx 1), and the target is clamped to x 252 of the 256-tile map. Dry Gulch is the north-east corner: the script rode into the map edge and turned there, in plain sight of a deputy, for two minutes.
- **The game's rules** (`packages/sim/src/open/crime/wanted.ts`, `WANTED` in `packages/spec/src/tuning.ts`): while any law member sees the player (20 tiles, with line of sight) the circle's centre **moves with the player** and the escape count resets; once unseen, the centre stays where they were last seen, and at 1 star the player must be more than 30 tiles from it for 8 s. Inside any building the count runs as if outside the circle. Sneaking does nothing for the law.
- **Cover:** the world has 245 buildings and 52 interiors with walk-in doors, 44 of them in Dry Gulch (the minimap marks them); walls block sight.
- **Speeds:** the Ranch Horse tops at 11.2 tiles/s, 14.6 at a gallop; a Posse Deputy runs at 3.9. At 1 star there are two deputies on foot and no mounted posse.
- **Can a person do it:** yes, easily: ride down a side street out of the deputies' sight and keep going 30 tiles, or step into a door. The bot did it in 10 s, and the build's escape probes lost 3 stars in 38 s and 5 in 90 s.
- **Two things the game says that do not hold:** the rule hint "Ride into Red Canyons and break line of sight, or ride to your Old Stable to clear your stars" (the stable's garage costs 60 silver and the player has 0 in the first mission, `useGarage`); the Red Canyons sign "Hold sneak to stay hidden." (addition to #50).
- The deputies stood at 1 tile for two minutes and neither hurt nor arrested the mounted player.

### Horses and vehicles (question 1)

| | Ranch Horse | Dusty Mare (yours) | Desert Racer | Posse Horse | Stagecoach | Supply Wagon |
|---|---|---|---|---|---|---|
| Kind, speed tier | mount, 3 | mount, 2 | mount, 5 | mount, 3, siren | heavy, 2 | cart, 1 |
| Top speed (tiles/s), gallop | 11.2, 14.6 | 9.1, 11.8 | 17.5, 22.8 | 11.2 | 9.75 | 5.0 |
| Picture (asked) | Black War Horse ("chestnut horse, braided mane") | **Pack Mule** with bedroll and pot ("dun brown mare") | Shaggy Pony ("lean black stallion") | War Horse with its hue turned 120 degrees | **Box Truck** ("deep red coach, yellow wheels") | Covered Wagon (fits) |
| Wreck art | none | none | none | none | Burnt Truck Hulk | Burnt Cart Hulk |

- **Getting on:** walk up and press F ("Get on the Dusty Mare", tip 5/6, `019`); 0.3 s locked; a mount cannot be boarded above 4 tiles/s. A person beside the horse can get the garage instead (above). The mission horse wears a padlock icon (a theft).
- **Speed:** on foot the sprint is 8.7 tiles/s, so the player's own Dusty Mare is only 5% faster than running (9.1), 36% at a gallop (#131: `VEHICLE.minOverSprint` ships at 0; addition to #131).
- **Shot or crashed:** a mount takes crash damage above 6 tiles/s and gun damage like any vehicle, but has no damage stages, smoke, fire, blast or wreck (`damageVehicle` and `mountDown`, `packages/sim/src/open/vehicles/collide.ts`): at 0 health the rider is set down unhurt, the toast says "Your horse is hurt and runs off.", the animal fades out (`wreckPlan.mountDown` in the 3D layer), and missions read it as `vehicle_wrecked`. That is the wreck's equal for an animal, and it is sound. A stagecoach does burn and explode like a truck and leaves a burnt truck hulk. Not seen in play (the run's 23 crashes were low; Condition dipped slightly in `255`).
- **The drawing in the 3D view:** animals are painted billboards with six directions that bob as they move (`render3d/open/vehicles.ts`). In first person the ridden horse is hidden and the viewmodel shows a **steering wheel** in both hands (`packages/runtime/src/render3d/viewmodel.ts`: `if (state.open?.vehicle) return "wheel"`), with a speedometer in km/h and a "Condition" bar in the vehicle card (c-dg-03, addition to #90). In chase or overhead view the rider is not drawn on library horses (#158, not seen here).

### Every mission in the real renderer (question 3)

| Mission | Seen in the continuous run | Seen in the stitched pass |
|---|---|---|
| Borrowed Horse | offer, start, stage 1 (36 times), stage 2 opening | pending |
| Stagecoach Road Job, Powder for Pike, The Courier's Trail, A Roof of Your Own, Witness Ride, Who Holds the Ledger, Wagon Fire, Get Sam Out, Showdown at the High Span | no (offered in words only: Rosa's lines in `012`, `013`) | pending |
| Horseshoe Dash, Rattler Bounty, Tin Star Hunt | no | pending |

### Stitched pass (13 mission starts, about 92 game seconds each, 05:00 to 05:45 UTC)

Report and log in `data/dry-gulch/live-tour/`. All ten story missions, from Borrowed Horse to Showdown at the High Span, and the three side activities were loaded from the bots' saved starts and played for about 92 game seconds each in the real renderer (first person, 640x360). None passed inside its slice, which is the slice and not a verdict; 2 deaths; Borrowed Horse's 30-second theft clock ran out once ("Time ran out", #240's clock). Every mission's opening was drawn and played without an error. The finale's slice (Showdown at the High Span) did not reach the Trestle Bridge fight, so this pass neither shows nor rules out #237's lock in the real player; the bots' softlock and the replay gate's FAIL on the published game remain the evidence. A first attempt at this pass crashed after three missions on a fault of the study's script (a missing route; fixed in `scripts/study/live/travel.mjs`).

## Issues

Severity and area as in the template. Keys in `issues-c.json` (new, `c-dg-NN`) and `issues-c-additions.json` (existing issues).

### c-dg-01: the Railhead Yards' waves, started inside a building, freeze when the player leaves and lock the finale's "Defeat every enemy on the Trestle Bridge" for good
- **GitHub:** [#237](https://github.com/tomavia-game/gen_engine/issues/237)
- **Severity / area:** blocker / sim (with pipeline: a `waves` beat on a `top_open` district). Owner K.
- **Evidence:** the bot's chained run on the play seed softlocks at the finale's stage 2; the replay of `showdown_at_the_high_span-2.json` ends with all seven bridge foes in `gone`, the boss spared, and `d.wave = {n: 2, of: 3, t: 37.2, active: true, region: "railhead_yards"}`, the same object in every saved state from `wagon_fire-3.json` (area `int_b197`) on. The plan replay, which never entered a Railhead Yards building, passes.
- **Reproduce:** game `rm3y3y9rpufpfi6p`, seed 135083790. In Wagon Fire (or any time in act 3) lose the posse by walking into a Railhead Yards building (b197, the Powder Shed, ...), leave it, play on to the finale, clear the bridge: the stage stays.
- **Expected:** a district's waves never hold a stage in another place: `regionCleared` looks only at a wave of the region it checks, and a wave the player walks away from ends (or waits without counting) rather than staying "active". In an open world a district's `waves` should either run in the street or not be written.
- **First guess at the cause (read in code):** `updateWaves` (`packages/sim/src/logic/waves.ts`) returns early in a region without waves and keeps `d.wave`; the open area's region is the start district, so only the district's interiors start its waves. `regionCleared` (`packages/sim/src/logic/quests.ts`) returns false while `g.d.wave` is set, whatever its region.
- **Why the build did not catch it:** the build's playtest starts each mission at the giver with a fresh injection; only a chained run carries a wave from act 3 into the finale, and the verify bot never fights the yards' waves. The study's chained bot found it; the shipped verdict counted the finale as proven.

### c-dg-02: the Stagecoach is drawn as a modern red box truck although the library has a red stagecoach with yellow wheels; the player's own horse is a pack mule
- **GitHub:** [#238](https://github.com/tomavia-game/gen_engine/issues/238)
- **Severity / area:** major / pipeline (asset choice). Owner I. Related to #87 (closed: "the right kind comes before the setting filter").
- **Evidence:** `assets.json`: `vehicle:stagecoach` -> `veh_box_truck` (tags modern, city, cargo, red; alts fuel tanker, tow truck, pickup) for the look "deep red coach, yellow wheels, iron-banded roof box"; the library's `veh_fb_stagecoach` ("dark red body, yellow wheels and luggage on the roof, pulled by two brown horses", roles `cart`, frontier) was offered only as an alt for the Supply Wagon. On screen: a red-cab box truck driving down Dry Gulch's street (`img/dry-gulch-04-stagecoach-box-truck.webp`, also `020`, `222`), and it wrecks as a Burnt Truck Hulk. `vehicle:dusty_mare` -> `veh_fb_pack_mule` (text 1.6, flagged poor) while `veh_brown_horse` was an alt (`img/dry-gulch-05-dusty-mare-mule.webp`). Also: Stagecoach Road is a Train Depot (`landmark:stagecoach_road`), the Swift Mustang's shop icon is "Car Keys Red".
- **Expected:** the head noun of the name ("Stagecoach") finds the stagecoach across the mount, cart and heavy kinds when the kind's own pool has nothing of that name, or the compile gives the stagecoach the kind its picture has; a western never draws a modern truck. A "mare" is a horse.
- **First guess at the cause:** `openNeeds` (`packages/pipeline/src/assets/open.ts`) builds the strict pool from the kind role (`heavy`), and #87's fix ranks the head noun only within that kind; `veh_fb_stagecoach` has role `cart`.
- **Why the build did not catch it:** the asset table flags poor text matches, not a modern asset in a frontier game; the stagecoach's 5.0 passed.

### c-dg-03: in first person every horse is ridden with a car's steering wheel
- **GitHub:** [#239](https://github.com/tomavia-game/gen_engine/issues/239)
- **Severity / area:** minor / runtime (3D viewmodel). Owner B.
- **Evidence:** `img/dry-gulch-03-horse-steering-wheel.webp` (`034`, on the Ranch Horse), `041` (Dusty Mare), `253` to `257`: both hands on a black steering wheel, no horse anywhere in view. `heldKind` in `packages/runtime/src/render3d/viewmodel.ts`: `if (state.open?.vehicle) return "wheel"` for every vehicle kind.
- **Expected:** on a mount the first-person view shows the reins and the horse's neck and ears (or at least no wheel), and the vehicle card speaks of a horse (no km/h dial or "Condition", addition to #90).
- **Why the build did not catch it:** the visual check photographs states, not the first-person viewmodel on a mount.

### c-dg-04: a steal stage's clock is measured from the door to the drop-off, not through the vehicle: the first mission's horse theft gets the 30-second floor
- **GitHub:** [#240](https://github.com/tomavia-game/gen_engine/issues/240)
- **Severity / area:** minor / sim. Owner K.
- **Evidence:** Borrowed Horse stage 1 `steal ranch_horse -> rosas_saloon`, `timer: 3`, `fail: time_out`. `stageTimer` (`packages/sim/src/open/missions/stages.ts`) measures the road route from the player (the saloon's door when the clock arms on the way out) to `destination(o)` (`places.ts`: the `to` landmark, Rosa's Saloon itself), about 1 tile, at the horse's speed, so `missionTimer` gives `MISSION.minTimer`: 30 s (HUD 0:29 on the first frame outside, `020`). The leg to the horse (19 tiles on foot) is not counted. The real-player script timed out 36 times (mostly its own slowness, above).
- **Expected:** a steal stage with a drop-off times the walk to the vehicle plus the ride to the drop-off; and the very first step of the first mission, where the game teaches riding, has no clock (the onboarding skill: one new system at a time).
- **Why the build did not catch it:** the bot needs 7.2 s; on this world the floor covers it. Placed farther, the horse would make the stage impossible with no check failing.

### c-dg-05: Vane's Iron Guards are members of the Sheriff's Posse: every guard the story sends you to beat is "attacking the law"
- **GitHub:** [#241](https://github.com/tomavia-game/gen_engine/issues/241)
- **Severity / area:** minor / pipeline (open-world compile). Owner K. The same family as c-lf-04 (a district's monster in the friendly crew).
- **Evidence:** `factions[0]` Sheriff's Posse (`kind: law`) lists `members: [posse_deputy, posse_rifleman, iron_guard]` and ranks 5 stars as `iron_guard`; the Iron Road Company (Vane's) holds only `dynamite_tosser`. The story: "Hank Moss and the Iron Guards" guard Sam at the Powder Shed, "Clear the Iron Guards on the Trestle Bridge", Vane: "My Iron Guards will enjoy it". On the bridge the bot's wanted level went 0 -> 1 -> 2 while it fought them (`botplay.md`); Wagon Fire's "Lose the Iron Road guards near the Water Tower" is shown as "Lose Sheriff's Posse: ...".
- **Expected:** a faction's members follow who they work for in the story; the rail baron's guards belong to his company, and a law faction holds only lawmen.
- **Why the build did not catch it:** no check reads members against the people and story text; the bots ignore wanted stars on the bridge.

### Additions to existing issues

- **#48** (Job.changes): line 2 says the way "was opened" while both ways onto the bridge are gated on Get Sam Out, which still hands out a key that opens nothing (and a chest holds a second one); Vane's health x0.51 and damage x0.25 are not told.
- **#72** (text still describes removed stages): Jody Reed's three lines and the quest text still ask to follow Hank Moss unseen after the step became a walk; Mabel still promises the Trestle Key for a gate it no longer opens.
- **#187** (raw ids reach the player): "Opens the trestle_gate so you can ride to the Trestle Bridge." (Trestle Key).
- **#128** (collectible counts): Tin Star Hunt asks 6, says 8, the world holds 6 badges, the HUD counts 10 spots and a second chip shows 0/6.
- **#92** (engine grammar of names): "Collect 6 Tin Star Badgess", "Find a Tin Star Badges", "Pick up the Tin Star Badges".
- **#90** (mounts worded as cars): on a horse the vehicle card shows a km/h dial and "Condition"; the garage's toast is "New plates, new paint" (`useGarage`); the plan's chips said "Cars and bikes to steal and drive" and "Police" for a western (`packages/pipeline/src/plan.ts`).
- **#184** (a mission vehicle by a doorway): the Ranch Horse stands 3 tiles from b149's door, and b61's door is on the straight way from the saloon: the real-player script was taken inside 15 times in the first stage.
- **#162** (another target takes the key by the mount): the Old Stable garage, 1.8 tiles from the mission horse, takes F first: 12 times "Nothing to fix and nobody looking for you." before getting on.
- **#131** (a vehicle no faster than running): the player's own Dusty Mare tops at 9.1 tiles/s against a sprint of 8.7.
- **#50** (text promises what the game lacks): "ride to your Old Stable to clear your stars" (the garage costs 60, the player has 0 in the first mission and does not own the stable); "Hold sneak to stay hidden" from the posse; "Mesa Ranches and the Red Canyons open up" (nothing was closed; verify's unused flags `red_canyons_open`, `railhead_open`).

Not re-filed: #135 (the bridge's sealed rooms, above), #146 (night), the body rule, the husk look; #144 (the saloon interior as grass under a void), #140 (the cut THEN line and the act chip over What now), #39 (two "Talk to Sheriff Amos Brand" stages 0.4 s apart), #156 (Sam Tully's "!" with no job) seen again.

**For the study harness (not a game issue):** `act.mjs` `escapeTarget` should pick a direction away from the pursuers (or the nearest door or side street) when the circle's centre is the player, never a map edge; in first person it should turn with the mouse (as a person does) rather than timed Z and X turns, which walk at a tenth of the game's speed.

## Visual check and reused art

- **The visual check ran:** asked once at 02:18:28, uploaded (`state.json` `shots: {asked: 1, uploaded: 1, status: [200]}`). The done page: "Checked 49 things this game can show: 22 use painted art, 27 drawn by the engine" (`job.json` `visuals`).
- **Reference cards:** the build read 9 cards and compared 2; the closest published game was Rain Ring Courier at 0.60, just under the bar; nothing was taken (`REFERENCES-LIVE.md`).
- **Art:** 198 slots; seven generated pictures (the player, Sam Tully, the Posse Rifleman, the Dynamite Tosser, the Iron Guard, the Canteen, the title card; the job counts 8 images), 0 missing. Fits: Rosa Quill (Saloon Keeper), the Posse Deputy, Sam Tully, the Supply Wagon. Misfits: c-dg-02; Vane is a "White Suit Boss" shared by his person, portrait and boss slot; the Rattler Bandit is a snowy Mountain Bandit (flagged). The Posse Deputy (brown hat, red bandana) looks much like the hero (brown hat, red bandana), which in first person a player never sees.

## What worked well

- The title card and the town's look are a western: adobe and stone fronts, lanterns, a saloon keeper in an apron, a stable hand with a pitchfork.
- The opening is clear: goal card with the first step, a tracker that says how ("Walk up to Rosa Quill and press F") in the creator's keys, and Rosa's three lines that name the first three jobs.
- The wanted HUD explains itself as it changes: "Sheriff's Posse can see you. Break line of sight, then leave the circle." and "... lost sight of you. Stay out of the circle on the map."
- A horse that is shot or crashed runs off and drops its rider unhurt: no burning horse, no explosion.
- Four of five change lines are true, and the playtest sentence was honest about the tightest timer.
- The whole story but the finale's lock plays for the bot in order, Vane at the first try.

## Numbers

| Measure | Value |
|---|---|
| Bot: story missions passed (chained, play seed) | 10 of 10 played; the chain broke at the finale (softlock, c-dg-01); replayed from the plan's start it passes |
| Bot: side missions | 3 of 3 |
| Bot: deaths | 1 (Get Sam Out, an Iron Guard) |
| Bot: escape probes | 3 stars in 38 s, 5 stars in 90.1 s |
| Traffic | 87% of 1786 driven-car samples moving |
| Real player: sim s played, stages passed | 1801 s (37 wall min), 1 stage, no injected jump |
| Real player: timeouts of the first step | 36 (14 mounts, 15 accidental building entries, 12 garage toasts) |
| Real player: deaths, stuck points | 0, 3 (all on "Lose Sheriff's Posse") |
| Console errors / failed requests / HUD findings | 0 / 0 / 2 |
| Issues | 1 blocker, 1 major, 3 minor new (c-dg-01 to c-dg-05); additions to #48, #72, #187, #128, #92, #90, #184, #162, #131, #50 |
