# Shellbound (`tide-knight`, round C)

| | |
|---|---|
| Play page | `https://gen-engine-ten.vercel.app/g/x4xz2hjzcj79wbbg` (published, v1, "Edit game, 3 of 3 edits left") |
| Bundle | `https://d1zhf2wxpvvme5.cloudfront.net/games/x4xz2hjzcj79wbbg/v1/bundle.json` |
| Job / game / seed | `wxiaghbqqydwg9r4` / `x4xz2hjzcj79wbbg` / `1306962515` |
| Kind | side view, 2D render, regional: `side_linear` x3, `side_hub` (Sunken Reef), `side_arena` (Lighthouse Rock); sheet genre `metroidvania_lite`, progression `abilities` |
| Made | 2026-12-16 on the live Milestone 2 site, 03:03:05 to 03:06:06 UTC: 181 s from the job to done (the dial: 2:13 after the plan), $1.12 (287,685 tokens in, 23,905 out, 5 images) |
| Models | default |
| Data | `docs/study/2026-12-16/data/tide-knight/` (`config.json`, `intake.json`, `state.json`, `job.json` with `changes`, `game.json`, `bundle.json`, `assets.json`, `timeline.jsonl`, `plan-0.json`, `inspect.md`, `botplay.md`, `web/` pages of the making with `web/log.jsonl`, `live/` = the real player's `report.md` and `log.jsonl` with the fight log) |

Config: `scripts/study/rounds/c/05-tide-knight.json` (round B's `09-tide-knight.json`, held back as a whole in round B and never made before). Its two revisions ("Add a shop in the first village that sells a stronger claw.", "Make the caves darker and more mysterious.") are edits for `revise.mjs`; they were not run for this doc.

## The request

**Prompt.** A side-view adventure in one connected world of tide pools and sea caves. I am a hermit crab knight who finds new shells that give new moves: a spiral shell to dash, a conch to double jump, a nautilus to swim against currents. Old paths open as I find each shell. Help the tide-pool villagers, find the three Pearl Lanterns and wake the sleeping Lighthouse Whale at the end.

**Sheet.** Intake's summary: "A side-view metroidvania-style journey through a connected undersea world of tide pools and sea caves, where a hermit crab knight gains new shell abilities to reopen old paths, helps villagers ...". The config's `structure: connected` was not asked (no such question for this genre), and its `tone: heroic` was not offered (cozy, mysterious, bittersweet): `cozy`, the preselection, was sent. Sent: genre `metroidvania_lite` ("Explore a connected world: Find new powers that open paths you saw earlier.", preselected), combat `mixed` (preselected), progression `abilities` (preselected), length **long**, difficulty **relaxed**, narrative `some`, tone `cozy`, notes empty. Controls: WASD with Talk and use rebound to R ("WASD, 1 change"). 18+: not asked.

**Plan review.** Shown and approved as offered after 2.0 s (`plan-0.json`, `web/05-plan-0.webp`). "Shellbound", 25 minutes, five places: Tidewhistle Village ("Teaches pinch, shell toss and stomp; **shows locked paths to every later region**"), Spiral Shallows ("Find the Spiral Shell and dash past snapping waves to the first Pearl Lantern"), Echo Caves ("**Climb with the Conch Shell**, beat Old Clacker, win the Nautilus Shell and second Lantern"), Sunken Reef ("**Swim against currents** through coral to the third Pearl Lantern in the Old Wreck"), Lighthouse Rock ("Place the 3 Pearl Lanterns, beat the Tangle Eel and wake the Lighthouse Whale"); cast Sir Pinch, Granny Kelpie, Pip, Coral, Wilma. The plan is the prompt. The three bold promises are what the build took away.

## How generation went

| Time (UTC) | Stage | Seconds | Notes shown |
|---|---|---|---|
| 03:03:05 | Reading your idea | 4.8 | |
| 03:03:09 to 03:03:52 | Designing the game (plan) | 40.3, review 2.0, then "9 ms" | "Writing the plan", "Plan ready", "Building the plan you approved" |
| 03:03:54 | Planning the world | 17.5 | Building the world |
| 03:04:12 | Writing, casting and painting | 17.1 | Writing dialogue, encounters and text; Checking the game's text |
| 03:04:12 | Choosing the art | 76.5 | Finding art (in parallel) |
| 03:04:29 | Playtesting | 58.7 | Playing the game |
| 03:04:38 to 03:05:27 | Fixing what the playtest found | 50.0 | "Adjusting the game (seed+1, counts)" 03:04:38, "(simplify)" 03:04:44, "(seed+2)" 03:04:48, "(simplify)" 03:04:54, "(seed+3)" 03:04:55, "Reworking what the playtest found" 03:04:56 (a model round: $0.85 to $1.12), "Leaving out optional extras" 03:05:06, "Opening the locked ways where the test player got stuck" 03:05:08, "Playtested" 03:05:27 |
| 03:05:27 to 03:06:06 | Packaging | 36.8 | Final look (`needs_shots` 03:05:28; the shots page started 0.42 s after the ask and posted at 30.6 s, `web/log.jsonl`) |

`Job.changes`, as the done page showed them (`web/08-done.webp`: the first five, then "And 3 more changes like these."):

1. "You asked for "You collect 3 Pearl Lanterns and bring them to the Lantern Altar"; no quest asks you to deliver something, because the playtest could not finish the game with it."
2. "A quest was cut to make the game playable: "Find 5 Tide Stars for Granny Kelpie"."
3. "The way to "Echo Caves" no longer needs the dash: it was opened to make the game playable."
4. "The way to "Sunken Reef" no longer needs the swim: it was opened to make the game playable."
5. ""Tidewhistle Village" was made simpler to make the game playable: it is now one straight run instead of paths that branch from a hub."
6. ""Spiral Shallows" was made simpler to make the game playable: it lost 2 treasures."
7. ""Echo Caves" was made simpler to make the game playable: it lost a treasure and is now one straight run instead of a climb."
8. ""Sunken Reef" was made simpler to make the game playable: it lost its ambush and its treasure and is easier to get through."

The playtest sentence: "Playtested for a relaxed game: our test player (beginner skill), a simulated player that reacts later than a bot, makes mistakes and has a limited number of tries, beat Tangle Eel on the first try and finished in about 14 minutes."

### Which failure opened both ability gates, and which rung did it

There is no build record of a finished job in the study data (the worker's ladder lines are not in `job.json` or `web/log.jsonl`), so this is read from the timeline's notes, the shipped spec and the ladder code (`verifyAndRepair`, `packages/pipeline/src/stages/repair.ts`). What is certain from the code; what is inferred is marked.

- **The failure was a navigation error, five full runs in a row.** "seed+N" and "simplify" are only taken on the NAV class (`classify` in `stages/fixes.ts`: `playtest.softlock`, `playtest.unreachable`, `playtest.timeout`, `inject.gate_open`, `inject.gate_leaks`, `verify.stage_failed`, ...). The first full run failed with it (plus a count issue: "seed+1, counts"); a region that failed twice became "stubborn" and got `regionFix` ("simplify"); a different stubborn set got it again after "seed+2"; "seed+3" followed. Four world seeds and two simplifications did not clear it. Then the model round (taken because some blocking issue was not NAV), then rung 3: trim, then `openRegionsFix` on the stuck regions, which passed. Which region and which code the error named is not recorded; the shipped spec says where the rungs acted (next point).
- **Rung 1's "simplify" on Tidewhistle Village opened both gates (inferred, from the code and the spec).** `regionFix(ids)` (`stages/fixes.ts`) turns a `side_hub` or `side_vertical` region into `side_linear`, drops its optional beats, and deletes **every gate that is not `key` or `boss`** on the region's connections and on every connection into it; its comment calls these "soft gates". An `ability` gate is neither key nor boss, so it goes. The village shipped as `side_linear` with change line 5 ("instead of paths that branch from a hub"); only `regionFix` and `layoutFix` change a layout, and `layoutFix` did not run (its note "Simplifying the levels" never appeared). Both opened ways leave the village (village to Echo Caves, the dash; village to Sunken Reef, the swim). `open_here` cannot have opened the swim way: it opens every non-boss gate into, out of and inside its regions, and the Sunken Reef's `items` gate to Lighthouse Rock is still there, so neither the reef nor the rock was in its set. The Echo Caves' climb was flattened by the second "simplify" (change line 7); its boss gate stays because `regionFix` keeps boss gates.
- **Rung 3's `open_here` then opened the Driftwood Wall** (inferred): the village door `door_driftwood_wall` ships with no gate while three lines still say a dash breaks it (c-tk-03); `regionFix` does not touch objects, `openRegionsFix` deletes object gates in its regions. Its change line was folded into line 3 (`lockLines` treats a door with the same region, kind and ref as an opened way as the same lock).
- **Nothing held the gates.** The core of the request (`coreOf`, `stages/core.ts`) protects key gates only (`core.locks`, from #67, and only when a checklist line names keys or locks); ability gates are not in it, and rung 1 is not checked against the core at all (`coreLost` runs only in rung 3). The checklist's ability line `has_ability swim` passes on any ability item, gated or not.
- **The lantern delivery was not dropped in play.** The main quest still has "Find 3 Pearl Lanterns" then "Use the Lantern Altar" (`activate altar_lanterns`), and the altar has `gate: {kind: "items", ref: "pearl_lantern", n: 3}`; the reef's way to Lighthouse Rock also needs the three. Only the objective's kind changed from `deliver` to `activate`, which fails the checklist line `has_objective deliver` and produced line 1 (`promiseNotes`, `stages/promises.ts`). Which step changed it is not recorded (first guess: the model round, the only step that rewrites stages; a `deliver` stage needs a person to deliver to, and the altar is an object).

**Did the ladder have a smaller cut?** Yes, several, each still inside today's code:

- **The pickups were never the problem.** The Spiral Shell sits in the Spiral Shallows, which is open from the village; the Nautilus Shell sits in the Echo Caves behind Old Clacker, which is open too. A player could always get each shell before its gate; the gates were sound as logic. What failed was the generated geometry of a hub, which is what `seed+N` and the layout change are for.
- **Change the layout and keep the gates.** A `side_linear` region keeps ability gates (`exitGateFor` in `packages/worldgen/src/side/linear.ts` passes every gate but a key; `abilityObstacle` in `side/obstacles.ts` builds a dash gap, a high ledge or a swim channel for it). `regionFix` could flatten the hub and leave `ability` gates as it leaves `key` and `boss`.
- **Open only the gate the failure names.** `openRegionsFix` already exists for this; `regionFix` runs before it and opens every non-key gate around the region.
- **Count ability gates as part of the core for an `abilities` game.** The genre's own sheet line is "Find new powers that open paths you saw earlier"; a rung that leaves no ability gate on any way should not be played, as a rung that leaves no key gate is not (#67's rule).
- **A lift or ladder was not needed:** nothing in the spec says the bot could not climb; the ladder-heavy Sunken Reef (52 ladder tiles) shipped unchanged and every bot crossed it.

## What was asked against what was made

| Asked | Made | Verdict |
|---|---|---|
| Side view | side, 2D | has it |
| One connected world of tide pools and sea caves | Five places: a 246-tile village corridor whose three doors stand within 12 tiles of its right end (`img/tide-knight-03-village-three-doors.webp`), each to a separate run; the reef also joins the caves (one way) and Lighthouse Rock | weaker |
| A hermit crab knight | Sir Pinch, the library's Hermit Crab Knight (score 9.5), helmet, plume, blue-striped shell ![title](img/tide-knight-01-title.webp) | has it |
| A spiral shell to dash | The Spiral Shell grants dash; dash opens one chest (the first Lantern) further along the same place; no dash gap, no Driftwood Wall to break (no breakable tile in the village) | weaker |
| A conch to double jump | The Conch Shell grants double jump; **nothing in the world needs it**: the mid bot wins with `abilities: ["stomp", "dash", "swim"]` and never takes the conch | lacks (in effect) |
| A nautilus to swim against currents | The Nautilus Shell grants swim; **no world on any seed has a single water tile** (play seed, 1, 2); swim opens one chest and one portal in the reef. Its hint "You can swim now. Walk into water to cross it." ![swim](img/tide-knight-06-swim-no-water.webp) | lacks |
| Old paths open as I find each shell | Every way between places is open from the start; the real player walked into the Sunken Reef at 288 s with no shell but the spiral ![reef](img/tide-knight-04-reef-before-nautilus.webp) | lacks (c-tk-01) |
| Help the tide-pool villagers | The one task for a villager (Granny Kelpie's Tide Stars) was cut; Tide Stars still lie about (c-tk-03) | lacks |
| Find the three Pearl Lanterns | Three Lantern chests (Shallows: dash; Caves: after Old Clacker; Reef: swim, two floors up), counted on the tracker, placed on the Lantern Altar | has it (change line 1 says otherwise) |
| Wake the sleeping Lighthouse Whale at the end | The Tangle Eel at Lighthouse Rock, then the win line "The Lighthouse Whale wakes and the sea glows again." The Sleeping Whale landmark ("giant pale blue whale asleep in the shallows, wrapped in dark green eel coils") is drawn with the library's Field Hospital Tent (`library/prop/prop_poi_field_hospital_tent.webp`) | weaker (art: addition to #61) |
| Long, relaxed, cozy (sheet) | "25 minutes" in the plan; bots finish in 7:41 to 8:53; RELAXED badge; warm text | relaxed: has it; long: weaker |

### Is it still a metroidvania?

No. It is a hub corridor with three open spokes, and a person explores it in any order with the moves they start with.

- **Ways between places:** five connections, gated by one boss (Echo Caves to Sunken Reef, Old Clacker) and the lantern count (Sunken Reef to Lighthouse Rock). No way needs a shell.
- **What each shell opens** (play seed, `buildWorld`): dash, `chest_lantern_one` in the Spiral Shallows, 100 tiles past where the dash is found; swim, `chest_lantern_three` and `portal_reef` in the Sunken Reef; double jump, nothing. The bots' route on the play seed is village, Shallows, Caves, Reef, village, Shallows (for the first Lantern), Reef, Lighthouse Rock: the one return is to a place where the player already had the move.
- **What the moves change in the ground:** nothing. Besides the gates, each shell had a `teach` beat (dash in the Shallows, double jump in the Caves, swim in the Reef). The world generator builds an obstacle there only when the region's plan says the player holds the move (`abilitiesAt`, `packages/worldgen/src/plan.ts`, counts `treasure` beats only); the three shells come from chests at landmarks, so each teach beat is plain ground. Verify warns about all three (`progress.teach_order`, `inspect.md`) and ships (c-tk-02).
- **What the text still promises:** "Swap shells to gain dash, double jump and swim, then open old paths through the village, caves and reef." (synopsis), "Use it to break through Driftwood Walls and reach paths you already saw." (Spiral Shell), "Use it to reach high ledges in Echo Caves and back in Tidewhistle Village." (Conch), "Sunken Reef: swim the currents ...", the done page's notebook "That high ledge in the village? Come back with the Conch" (`web/08-done-b.webp`).

## The first frame

![first frame](img/tide-knight-02-first-frame.webp)

`005-briefing` (the first frame with the HUD, before any key):

- **Who am I:** yes. Sir Pinch stands at the left on the first grass ledge beside a hay cart: small but clear (silver helmet, blue-striped shell, sword).
- **Who to talk to:** told, not shown. Granny Kelpie is off screen; a chip "Granny Kelpie 40 m" sits at the right edge, the tracker and the goal card's "FIRST Talk to Granny Kelpie at Granny's Tide Pool in Tidewhistle Village." name her. Fine for a side view where the way is right.
- **Where the goal text is:** plain and in two places: the YOUR GOAL card ("Defeat the Tangle Eel in Lighthouse Rock and wake the Lighthouse Whale.") and the tracker top right; the control hint "Use WASD to run and Space to jump." top centre.
- **Off:** at full health (125/125) the heart row shows six red hearts and a seventh dark one (addition to #232).

## Questions from the lead

1. **Which check or bot failed, which rung opened the gates, and was there a smaller cut?** A navigation error in five full runs on four world seeds; rung 1's `regionFix` ("simplify") on Tidewhistle Village, which opens every non-key, non-boss gate around a region, opened both (inferred from the spec and the code; the build record is not in the data). Smaller cuts: keep ability gates in `regionFix` as it keeps key and boss gates, open only the named gate (`openRegionsFix`), or hold ability gates as core. The shells were always reachable before their gates. Detail above; c-tk-01.
2. **One connected world with new moves opening new parts, or a corridor?** A hub corridor with three open spokes; no move opens a place, double jump opens nothing, swim has no water (above).
3. **Every line of `changes` against the bundle:**

   | Line | Mark | Evidence |
   |---|---|---|
   | 1. No quest asks you to deliver | **true in letter, wrong in effect** | Stages 5 and 6 still collect three Lanterns and use the Lantern Altar, which needs all three (`objects[11].gate`); only `deliver` became `activate`. A creator reads that the game's main promise is gone; it is not. |
   | 2. "Find 5 Tide Stars for Granny Kelpie" cut | **true, incomplete** | No such quest; the Tide Stars stay: five `treasure:tide_star` beats (village 2, Shallows 1, Caves 2) and the item text "Find all 8 Tide Stars and bring them to Granny Kelpie for a reward." (c-tk-03). |
   | 3. Way to Echo Caves no longer needs the dash | **true, incomplete** | No gate on any connection to `echo_caves` but the boss gate out of it. Also opened and not said: the Driftwood Wall in the village (folded into this line). Not said: dash now opens one chest only. |
   | 4. Way to Sunken Reef no longer needs the swim | **true, incomplete** | As above; not said: there is no water anywhere, so swim does nothing but open a chest and a portal. |
   | 5. Village one straight run instead of a hub | **true** | `regions[0].layout` `side_linear`; it hides that the plan's "shows locked paths to every later region" is gone. |
   | 6. Spiral Shallows lost 2 treasures | **true** (not checkable against a before) | Two `treasure` beats left (Tide Star; the shell is a chest). |
   | 7. Echo Caves lost a treasure, one straight run instead of a climb | **true** | `side_linear`; the plan's "Climb with the Conch Shell" is gone and the conch is never needed (not said). |
   | 8. Sunken Reef lost its ambush and its treasure, easier | **true** | no `ambush` and no `treasure` beat, difficulty 4 (the `secret:heart_shell` stays). |
   | (not listed) Auto-balance | **missing** | `balance`: Reef Eelet, Puff Puffer, Barnacle Spitter, Shellback Crab damage x1.25, Old Clacker x0.77 (addition to #48). |
   | (not listed) Double jump needed nowhere | **missing** | the one shell of three the prompt names that the game never asks for. |

   Eight lines, of which the creator saw five and "3 more changes like these" (`state.json` `changesShown`).
4. **The bosses.** Old Clacker: every bot won it on the first try (17.4 to 25.9 s, 12.5 to 23.4% health lost, the six runs that reached it); the real player won at the **18th** try after 17 falls (384.9 to 1099.8 s), the boss back at full health after each fall. Hits over the whole run: 325, of which **209 (64%) were Old Clacker's body** and 48 the bodies of the Shellback Crabs it summons in phase 2; killing hits: Clacker's body 6, its charge 2, Shellback Crab bodies 8, a Shellback bash 1 (`node scripts/study/live/fights.mjs`). The body rule is known and off on this build; not re-filed. The Clacker is drawn very large (Crab King at boss scale, `img/tide-knight-05-clacker-inside-body.webp`) and the crab knight disappears inside it. Tangle Eel: bots first try (32.3 to 66.6 s, 17 to 48%); the real player did not reach it.
5. **The visual check:** ran: asked once at 03:05:28, page started 0.42 s later, uploaded with status 200 at 30.6 s (`web/log.jsonl`, `state.json` `shots`). The done page: "Checked 50 things this game can show ...", "Made 3 new pictures", "2 things still use a library picture that does not fit them well: Heart Shell and a shot." It does not name the Sleeping Whale (a field hospital tent) or the Lantern Altar (a stone well).
6. **The round B faults this concept was held back to exercise** (held back as a whole):
   - **#67 (the ladder's lock opening):** **fixed for keys, still there for abilities.** The narrow open (`openRegionsFix`) ran here and did not open the boss or lantern gates outside its regions; but the ability gates went earlier, through rung 1's `regionFix`, which treats them as soft gates and is not held to the core, and the core holds only key gates. New entry c-tk-01.
   - **#96 (dead parts after cuts):** **still there.** After the Tide Stars quest went, five Tide Stars stay with text promising a reward for eight; the Driftwood Wall is a plain door while three lines say the dash breaks it; flags `dash_learned` and `lanterns_placed` are read by nothing. `tidyLeftovers` removes an item that nothing gives **and** nothing uses; a Tide Star is still given. New entry c-tk-03.
   - **#97 (wall-jump shafts; `checkWorld` and the bot must agree):** **not exercised** for wall jumps (no wall jump in this game; the one climb was flattened). Its rule is broken on another world of this spec: on seed 1 every bot softlocks in the Spiral Shallows ("blocked by ability double_jump", "tested 16 jumps ... none landed" out of a two-tile dip) while `checkWorld` passes seeds 1306962515, 1 and 2. Added to #230 (the same bot fault: an ability nothing asks for).
   - **#48 (change lists):** **still there.** Line 1 says the main promise is gone when it is not; the balance, the Driftwood Wall and the unused conch are not said; three of eight lines are behind "3 more changes like these". Addition to #48.

## Playthrough

### In Node with the bots

`botplay.md`, nine runs, wall cap 300 s, balance as shipped.

| Seed | Low | Mid | High |
|---|---|---|---|
| 1306962515 (play) | **won 7:45**, 0 deaths | **won 7:41**, 0 deaths | **won 7:46**, 0 deaths |
| 1 | softlock 3:29, Spiral Shallows | softlock 3:29, same spot | softlock 3:28, same spot |
| 2 | won 8:53 | won 8:23 | won 8:23 |

- **Play seed:** Tidewhistle Village 75.5 s and 0 damage; Spiral Shallows 147 s, 20 to 41% of health; Echo Caves 93 to 95 s, 19 to 32%; Sunken Reef 94 s, 0% (verify's own re-run: `playtest.region_trivial`); Lighthouse Rock 48 to 55 s, 17 to 48%. The mid bot never takes the Conch Shell: at the Tangle Eel its abilities are `stomp, dash, swim` (`states/boss-tangle_eel.json`).
- **Seed 1, on another world of this spec:** all three skills stop at x 76.5, y 33 in the Spiral Shallows after the Spiral Shell, on "Defeat Old Clacker in Echo Caves: needs ability double_jump: open the chest with conch_shell", testing jumps out of a two-tile dip to the floor at y 31 and none landing. `checkWorld` passes that world. The shipped world has no such spot.
- **Verify now, full** (`inspect.md`): 4 of 4 runs won; 2 errors: `checklist.fail` (the `deliver` line) and `inject.quest_stage` on stage 5 from the injected situation ("did not complete: time"), which the whole-game bots pass (the injection's time budget, #214).

### In the real player

`live/report.md`: the live play page, 640x360, guide mode, one continuous run of 21.7 wall minutes = 1265 sim seconds. No injected jump, 0 console errors, 0 failed requests, 0 HUD findings, 117 screenshots, 18 deaths, 9 hazard touches, 5 stuck points. Ending not reached: the run stopped after 3 tries at "Open the Third Lantern Chest in the Sunken Reef to get the Pearl Lantern." with the quest at step 5 of 7, "Collect 3 Pearl Lanterns (1 of 3). 1 is in the Sunken Reef."

| Sim s | Frame | What happened |
|---|---|---|
| 3.5 | `002-title` | A painted card that is the prompt: the crab knight with a plume and sword, pearl shells, a lighthouse on a cliff, a whale's shape in a sea cave. Goal "Defeat the Tangle Eel in Lighthouse Rock and wake the Lighthouse Whale." |
| 5.3 to 8.6 | `003` to `005` | Two intro lines, then the first frame (above). |
| 12.7 to 34.5 | `007` to `012` | Granny Kelpie (portrait: the Turtle Guard): "Find the Spiral Shell in the Spiral Shallows, little knight. Then find 3 Pearl Lanterns to wake the Lighthouse Whale.", a gift choice "Take the Heart Shell" / "Go on." (the second quietly grants the Swift Charm, c-tk-05); the script took the Heart Shell (128 health). Tracker: "Open the Spiral Shell Chest in the Spiral Shallows to get the Spiral Shell. Take the exit at the right end of Tidewhistle Village." |
| 52 to 56 | `014`, `015` | Two hazard touches in the village (a pit at x 107 to 110), put back. |
| 81 to 234 | `018` to `027` | Spiral Shallows. Two stuck points at a cliff climbed on a stack of one-way platforms (`img/tide-knight-08-shallows-climb.webp`); after "wander and come back" the script got up and opened the Spiral Shell Chest at 233.8 s (150 s for 122 tiles; the bots take 147 s for the whole place). Toasts: "You learned Dash. Go back to the Driftwood Wall in Tidewhistle Village." (the wall is a plain door, c-tk-03). |
| 258 to 280 | `029` to `031` | Seven hazard touches at a spiked gap (x 48 to 55) on the way back, 13 each: 111 to 33 health in 21 s. |
| 284 to 293 | `032` to `036` | At the village's right end three doors stand side by side (`img/tide-knight-03-village-three-doors.webp`); the script walked on past them into the **Sunken Reef**, open without the Nautilus Shell (banner "Sunken Reef: swim the currents and watch for Reef Eelets and Puff Puffers." over a dry floor, `img/tide-knight-04-reef-before-nautilus.webp`). The guide: "Take the exit at the bottom left of the Sunken Reef." for the Echo Caves; that doorway is also the way to the village, and the script came out in the village (c-tk-04). |
| 296 to 385 | `037` to `044` | Echo Caves; one death to an Urchin Hopper (17 hits standing in contact). |
| 385 to 1100 | `045` to `105` | Old Clacker (bar "Old Clacker, Grump of the Echo Caves"; intro "I am Old Clacker, and this is my den! Dash through my charge. Jump over my shockwaves!"). Body touch at 7.57 s after the intro (54 to 47). Phase 2 banner each life: "Crabs, help me! Dash behind a Shellback Crab to pinch it." 17 falls, each 33 to 67 s; won at 1099.8 s: "You win, little knight. The Nautilus Shell is yours now. Use it to swim." and the hint "You can swim now. Walk into water to cross it." (`img/tide-knight-06-swim-no-water.webp`). |
| 1101 to 1112 | `106` to `108` | "Pick up the Nautilus Shell", then "Collect 3 Pearl Lanterns (0 of 3). 1 is in the Echo Caves."; the Second Lantern Chest at 147,26 (1 of 3); "Open the Third Lantern Chest in the Sunken Reef ... Take the exit at the right end of the Echo Caves." |
| 1121 to 1263 | `109` to `117` | Sunken Reef; three stuck points under a ladder, 26 tiles below the chest; gave up (`img/tide-knight-07-reef-ladder.webp`). |

**The stuck points and the deaths: the game's or the script's?**

- **Stuck 1 and 2 (Spiral Shallows, 151.5 and 192.1 s): the script's.** The cliff is climbed on three static one-way platforms in plain view (`024`); the script paced at their foot (x 102 to 110) and got up after wandering. Nothing moves; no ability is needed (the bots pass it on every seed).
- **Stuck 3 to 5 (Sunken Reef, 1183 to 1263 s): the script's.** The Third Lantern Chest is at 52,13, two floors up a three-floor hub; the way is the ladder at x 56 from the floor (y 39) to the middle floor, then the ladder at x 11 or x 74 to the top (the ASCII of `buildWorld(spec, 1306962515)`). The script's route was empty (`next: null` in every stuck record) and it climbs a ladder only within 2 tiles of the target's column (`scripts/study/live/act.mjs` line 1449), so it paced from x 51 to 61 under the ladder for 80 s. A person sees the ladder going up past the chest's marker ("the Third Lantern Chest 25 m") in `112`. Same family as the known lift and moving-platform limit.
- **Hazard touches: the script's.** It jumps short at the spiked gap and retries from the put-back spot; no death came of it.
- **Death 1 (Urchin Hopper) and deaths 2 to 18 (Old Clacker): the script's, with the known body rule.** The script fights at melee range inside the boss's body (`053`), never dashes behind the Shellback Crabs as the banner says, and each fall puts the Clacker back at full health (557). The bots win the same fight on the first try with 12 to 23% lost; the build's newcomer profile wins it on try 1 in 50.5 s (`human.balanced`).

## Findings

Severity and area as in `PLAYTHROUGH.md`. Entries are in `issues-c.json` (new, keys below, without numbers) and `issues-c-additions.json` (existing issues).

### c-tk-01: The first repair rung opens the metroidvania's dash and swim gates as "soft gates"; every way is open and no shell opens a place
- **GitHub:** [#243](https://github.com/tomavia-game/gen_engine/issues/243)
- **Severity / area:** major / pipeline (the regional ladder). Owner L. Related: #67 (closed; key locks only), #38 (closed; the core).
- **Evidence:** change lines 3 and 4; `bundle.json`: no `ability` gate on any connection; `regions[0].layout` `side_linear` (line 5); the timeline's "Adjusting the game (simplify)" twice before any rung-3 step; the real player in the Sunken Reef at 288 s without the Nautilus Shell (`img/tide-knight-04-reef-before-nautilus.webp`); 0 water tiles on any seed; the mid bot wins without the Conch Shell.
- **Reproduce:** game `x4xz2hjzcj79wbbg`; from the start walk right past the three doors at the end of Tidewhistle Village: the Sunken Reef opens; the Echo Caves door opens without the dash.
- **Cause:** `regionFix` (`packages/pipeline/src/stages/fixes.ts`, confirmed in code) deletes every connection gate whose kind is not `key` or `boss` in and around a region that failed navigation twice, which includes `ability` gates; rung 1 is not checked against the core (`coreLost` runs in rung 3 only), and the core (`stages/core.ts`) holds key gates only. Which region failed and with which code is inferred (Tidewhistle Village, the only place whose layout changed by this rung and which both opened ways leave); the build record is not in the data.
- **Expected:** a game made with `progression: abilities` keeps at least one ability gate on a way to a place, as a game that promised keys keeps a key gate; `regionFix` changes the layout and leaves `ability` gates (a linear region builds them as a dash gap, a high ledge or a swim channel); a gate is opened only where the failure names it (`openRegionsFix`); the job fails honestly when no rung keeps one.
- **Why the build did not catch it:** the checklist line `has_ability swim` passes on an ability item with nothing behind it; no check asks whether any way needs a move.

### c-tk-02: A shell from a chest does not count as the region's move, so the dash, double-jump and swim lessons are built as plain ground
- **GitHub:** [#244](https://github.com/tomavia-game/gen_engine/issues/244)
- **Severity / area:** minor / worldgen (with pipeline: the beat order). Owner L.
- **Evidence:** `inspect.md`: three `progress.teach_order` warnings ("The teach beat for dash in spiral_shallows can be reached before the player has dash", the same for double_jump in echo_caves and swim in sunken_reef); `buildWorld` on the play seed: no ladder pit or gap in the Shallows, no water tile in any area. The shells are chests at landmarks (`chest_spiral_shell` at `spiral_shell_rock`, `chest_conch_shell` at `singing_conch_ledge`, `chest_nautilus_shell` at `clackers_den`), not `treasure` beats.
- **Cause:** `abilitiesAt` (`packages/worldgen/src/plan.ts`, confirmed) adds an ability only from a `treasure` beat before the beat; `abilityObstacle` (`side/obstacles.ts`) builds nothing for a move the player is not counted as holding. Compile placed the shells as chests at their landmarks, so each lesson is a flat stretch.
- **Expected:** a chest or gift that gives an ability counts as its source in the region's plan, or compile orders the teach beat after the shell; verify's `progress.teach_order` blocks or is repaired.
- **Why the build did not catch it:** `progress.teach_order` is a warning.

### c-tk-03: Cuts leave dead parts: Tide Stars with a reward nobody gives, a Driftwood Wall that is a plain door, a conch for ledges that are not there
- **GitHub:** [#245](https://github.com/tomavia-game/gen_engine/issues/245)
- **Severity / area:** minor / pipeline. Owner L. Same rule as #96 (closed).
- **Evidence:** quest "Find 5 Tide Stars for Granny Kelpie" cut (line 2), while five `treasure:tide_star` beats stay and the item reads "Find all 8 Tide Stars and bring them to Granny Kelpie for a reward. Some hide behind shell paths."; the done page's notebook "Find all 8 Tide Stars for Granny Kelpie" and "That high ledge in the village? Come back with the Conch" (`web/08-done-b.webp`); the toast "You learned Dash. Go back to the Driftwood Wall in Tidewhistle Village.", the stage toast "You can dash. Dash through Driftwood Walls." and the Spiral Shell's "Use it to break through Driftwood Walls" while `door_driftwood_wall` has no gate; the Conch Shell's "reach high ledges in Echo Caves and back in Tidewhistle Village" with nothing that needs it; verify `flag.unused` for `dash_learned` and `lanterns_placed`.
- **Cause (guess):** `tidyLeftovers` (`stages/leftovers.ts`) removes an item that nothing gives and nothing uses; a Tide Star is still given by its beats, so it stays as a collectible for nothing. `refreshText` drops lines that name removed things; the wall, the conch and the stars were not removed, only what made them matter.
- **Expected:** a collectible whose only use went is removed with its beats (or given a use), and lines about a lock that went are refreshed like lines about a removed thing; the notebook is built from the shipped game.

### c-tk-04: Two ways out of the Sunken Reef share one doorway; the way to the Echo Caves can never be taken
- **GitHub:** [#246](https://github.com/tomavia-game/gen_engine/issues/246)
- **Severity / area:** minor / worldgen. Owner L.
- **Evidence:** `buildWorld(spec, 1306962515)` area `sunken_reef`: `to_tidewhistle_village` and `to_echo_caves` both have `rect {x: 0, y: 35, w: 1, h: 4}` (the same on seed 1; on seed 2 both at x 87). The real player, told "Take the exit at the bottom left of the Sunken Reef." for the Echo Caves (`035`, 290.9 s), came out in Tidewhistle Village (`036`).
- **Cause (confirmed in code):** `buildSideHub` (`packages/worldgen/src/side/hub.ts`, "Entry and exits") gives every backward exit the same rect at the entry side; the sim takes the first exit whose rect holds the player (`checkExits`, `packages/sim/src/logic/index.ts`). The forward exits were already kept apart ("no two exits share a rect").
- **Expected:** each way out has its own doorway, or the guide names the one that works.
- **Why the build did not catch it:** `checkWorld` does not look for exits with the same rect; the bots never take the reef's way back to the caves.

### c-tk-05: The gift choice "Go on." quietly grants the Swift Charm
- **GitHub:** [#247](https://github.com/tomavia-game/gen_engine/issues/247)
- **Severity / area:** polish / pipeline (text). Owner D.
- **Evidence:** `dialogues[0]`: "Take one gift before you go. ..." with choices "Take the Heart Shell" (`grant_upgrade heart_shell_up`) and "Go on." (`set_flag chose_swift_charm`, `grant_upgrade swift_charm_up`); the Swift Charm's own text says Granny "can offer it as an alternative". A player reads "Go on." as no thanks; verify warns `item.unobtainable` for `swift_charm` and `flag.unused` for `chose_swift_charm`.
- **Expected:** the choice names what it gives ("Take the Swift Charm"), per `skills/writing-directive-dialogue`.

### To existing issues (`issues-c-additions.json`)

- **#48** (Job.changes): line 1 tells the creator the lantern delivery is gone when the game still asks for three Lanterns on the altar; not told: the x1.25 damage on four enemies and x0.77 on Old Clacker, the Driftwood Wall opened (folded into line 3), double jump needed nowhere; three of eight lines behind "3 more changes like these".
- **#230** (the bot wants an ability nothing asks for): on seed 1, another world of this spec, all three skills stop in the Spiral Shallows on "needs ability double_jump: open the chest with conch_shell" in a two-tile dip ("tested 16 jumps ... none landed") while `checkWorld` passes the world.
- **#232** (the heart row at full health): under relaxed, 125 of 125 shows six red hearts and a dark seventh; 128 of 128 after the Heart Shell shows six and a half.
- **#236** (the work order's "Designing the game"): on the default path too: "9 ms" after 40.3 s of writing the plan and 2 s of review.
- **#61** (pictures where they matter): the Sleeping Whale, the game's last promise ("giant pale blue whale asleep in the shallows, wrapped in dark green eel coils"), is the library's Field Hospital Tent, and the Lantern Altar a stone well, while the generated pictures went to the Urchin Hopper, Coral and the Shell Toss; the done page names "Heart Shell and a shot" as the poor fits.

Not re-filed: the boss body rule (off on this build), #135, #146, the husk look.

**For the study harness (not a game issue):** `act.mjs` should route to a ladder that is not in the target's column (its planner in `nav.mjs` has ladder moves, but every reef record has `next: null`), and dash behind a shielded foe when the banner says so.

## Visual check and reused art

- **The visual check ran** (above).
- **Reference cards:** 12 read, 4 compared; the closest published game was oasis-keepers at 0.39; nothing taken (`REFERENCES-LIVE.md`).
- **Art:** the library has a Hermit Crab Knight, Spiral, Conch and Nautilus Shells, a Shell Snail, a Harbor Gull, a Moray Eel, a Pufferfish and a Crab King, and they are used; beach, crystal-cave and underwater sets fit the places. Off: the Sleeping Whale and the Lantern Altar (above), Granny Kelpie is the library's Turtle Guard (a turtle, as written), the Barnacle Spitter a Giant Clam (text score 2).

## What worked well

- The look is the prompt: the crab knight, a bright tide-pool village, sand and palms in the Shallows, purple crystal caves, a kelp reef; a title card that could be the box art.
- The opening is clear: two intro lines, a goal card with the first step, one talk, then the tracker names the chest, the place and the exit.
- The guide's texts are plain and right at every step the run reached, including the boss's phase line ("Dash behind a Shellback Crab to pinch it.") and the lantern counter ("1 is in the Sunken Reef.").
- Relaxed holds for the bots: nine runs, 0 deaths on the two good seeds, both bosses on the first try.
- The visual check ran and the creator's R for Talk reached the game.

## Numbers

| Measure | Value |
|---|---|
| Bot: finished at low / mid / high (play seed) | won / won / won; 6 of 9 over three seeds (all three skills softlock on seed 1, another world of this spec) |
| Bot: simulated minutes to finish (mid, play seed) | 7:41 (the plan said 25) |
| Bot: deaths | 0 in all nine runs |
| Boss first try (bots) | Old Clacker 6 of 6 runs that reached it, Tangle Eel 6 of 6 |
| Real player: sim minutes, share reached without an injected jump | 21.1; 4 of 7 quest stages, no injected jump |
| Real player: deaths / hazard touches / stuck points | 18 / 9 / 5 (all stuck points the script's) |
| Real player: Old Clacker | won at the 18th try; 209 of 325 hits from its body |
| Console errors / failed requests / HUD findings | 0 / 0 / 0 |
| Issues | 0 blocker, 1 major, 3 minor, 1 polish new (c-tk-01 to c-tk-05); additions to #48, #230, #232, #236, #61 |

## Edits on Milestone 2b (the lead's machine, 16 Dec 07:24 to 07:31 UTC)

Records: `data/tide-knight/revisions.json`, pictures `data/tide-knight/web/rev*.webp`.

| # | Request | Outcome | Time, cost | What the page said | Issue |
|---|---|---|---|---|---|
| 1 | "Add a shop in the first village that sells a stronger claw." | unsupported, not counted | 41 s, $0.42 | the new text "Buy it from Pip at Pip's Stall" names Pip where the seller is Clink: refused for one line the text pass could repair | [#264](https://github.com/tomavia-game/gen_engine/issues/264) |
| 2 | "Make the caves darker and more mysterious." | unproven, not counted | 51 s, $0.22 | "The new version also changed parts of the game you did not ask about" (which parts: not said) | [#265](https://github.com/tomavia-game/gen_engine/issues/265) |
