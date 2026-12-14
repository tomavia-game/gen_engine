# Root causes of the study's issues

One entry per GitHub issue of the playthrough study that began on 2026-12-14 (label `study-2026-12-14`), written by the stream that fixed it. Stream J owns this file's shape and checks every entry in round C by replaying the game that showed the defect. The games and their docs are in [2026-12-14/](2026-12-14/); the harness is described in [README.md](README.md).

An entry is complete only when all six lines are filled. "Check" must be something a machine runs that **fails on the old behaviour**: a test (file and name), a verify code, or a compile repair with its test. A fix without one is not done.

## Shape of an entry

```
### #<issue number>: <the issue's title>
- **Seen in:** <game slug(s)>, round <A|B>; severity <blocker|major|minor|polish>; area <package>
- **Symptom:** what the player saw, in one or two sentences.
- **Root cause:** the real cause in the code or the prompt, with file and function. Not the nearest symptom: say why the thing that should have stopped it (a verify check, a bot, a compile repair, a test) did not.
- **Fix:** what changed, with the commit.
- **Check:** the test, verify code or repair that now fails on the old behaviour, and where it lives.
- **Round C:** <filled by stream J: the replay or the regenerated game, and whether the defect is gone>
```

Group entries under the area headings below, in issue order. An issue that stays open gets an entry too, with "Fix: none" and the reason.

## pipeline

### #35: [L] A greeting carrying advance_quest passes two stages: bosses and waves skipped, won in a minute
- **Seen in:** drowned-archive, pumpkin-watch, hotel-heron, round A; severity blocker; area pipeline (with the sim and the solver)
- **Symptom:** Talking to the person a "Talk to" stage names completed that stage and the next: The Drowned Archive was won in 76 s without the Golem or the Ink Warden, Straw Sentinel's mentor skipped "Survive 5 waves", Pearls in the Snow never showed "Find the Torn Glove".
- **Root cause:** Models write `advance_quest` on the first node of the conversation of the person their own talk stage names (30 of 34 stored regional games with a talk stage), reading the vocabulary line as "how a talk stage completes". The sim completes the talk stage when the conversation opens (`interactNpc` in `packages/sim/src/logic/dialogue.ts` adds to `talked`, then `tryDeliver`/`updateQuests` pass it) and the node's action (`advance_quest -> completeStage`, `logic/index.ts`) then completed the next stage. Compile (`compile/logic.ts`) only checked the action's ref was a quest, and the solver (`verify/src/solver/search.ts`) let any conversation's `advance_quest` complete any current stage, so the skip was a legal winning route and no check saw it.
- **Fix:** this commit (704c1626 sim, 328b8643 solver, d35c5277 compile and verify): a conversation notes the stage of every active quest when it opens, before talking and hand-ins run; an `advance_quest` in its nodes or choices completes that stage only while it is still current (a quest started in the conversation counts from stage 0), and never a defeat, survive, defend or clear stage. Rules, stage `then` lists and rewards are unchanged. The solver walks conversations the same way. Compile removes an `advance_quest` in the conversation of a person a talk stage of the same quest names (`compile/spent.ts`); verify warns `quest.action_spent` on stored specs that still carry one (`verify/src/spent.ts`).
- **Check:** `packages/sim/src/logic/conversation.test.ts` ("a conversation's advance_quest passes the stage current when it opened, once"), `packages/verify/src/solver/conversation.test.ts` ("talking to someone again never passes a boss stage"; "stored games: talking to the first person advances exactly one stage" over the three bundles), `packages/pipeline/src/compile/spent.test.ts` (compiled without the action; `quest.action_spent` on the stored form). All fail on the old code.
- **Round C:**

### #36: The ending depends on whether I accuse the right guest
- **Seen in:** hotel-heron, round A; severity blocker; area pipeline
- **Symptom:** In Pearls in the Snow every accusation in Mr. Bram's conversation (Finch, Vane, Bram) wins with "Mr. Finch is caught"; the wrong-answer line plays in the same tick as the win, and the labels say which answer is right ("(the pearls go back to Mrs. Hale)").
- **Root cause:** The model tied the win to "a choice was made": every option sets `accused`, the main quest's last stage is `choice accused`, and the outcome flags `chose_finch` / `chose_wrong_guest` are read by nothing. Regional games have no ending system, so a deciding choice can only be built with `lose` on the wrong options, which nothing in compile (`packages/pipeline/src/compile/compile.ts`) produced or required. Nothing stopped it: verify had only `flag.unused` (a warning), the checklist's `has_choice` passes on any choice, the solver branches on every option but every branch won, and the bot picks the first option. The labels follow the "choice with visible consequence" pattern card literally.
- **Fix:** `packages/verify/src/choices.ts` (verify error `choice.decides_nothing`, warning `choice.label_spoils`); `packages/pipeline/src/compile/deciding.ts` (compile repair, also the `deciding` static code rung `decidingFix` in `stages/repair.ts`): when code can tell which option is right (an option already losing, an outcome flag or the line an option leads to naming a bad outcome, or the win text naming whom only one option picks) the wrong options get a `lose` with the game's own wrong-outcome line and stop setting the stage's flag, and bracketed consequences leave the labels; otherwise the spec is left alone and the error's hint asks the model repair for the `lose`. `packages/verify/src/dynamic/choices.ts` adds a `choices` dynamic stage that plays every option from the main run's situation. Commits on branch `l-w2` (see the stream log).
- **Check:** `packages/verify/src/choices.test.ts` ("fires on the stored hotel-heron game"), the mutation case "a final choice that decides nothing" in `packages/verify/src/mutations.test.ts`, `packages/verify/src/dynamic/choices.test.ts` (all three accusations win in the sim before; the probe stage catches a flag read only by a toast), `packages/pipeline/src/compile/deciding.test.ts` (after the repair the sim wins on Finch and loses on Vane and Bram). `scripts/replay.ts docs/study/2026-12-14/bundles/hotel-heron.json` now FAILs with `choice.decides_nothing`; `--ladder` repairs it and passes.
- **Round C:**

### #38: A precision platformer about a climb ships as one flat boss arena
- **Seen in:** clockwork-mouse, round A; severity blocker; area pipeline
- **Symptom:** a "climb up a giant clock" precision platformer (four places with jumps, hazards, moving platforms and a vertical shaft) shipped as one flat 130 x 32 boss arena with no jump, hazard or moving part; the creator was told only that three places were cut.
- **Root cause:** the regional ladder's last rungs in `packages/pipeline/src/stages/fixes.ts` were genre-blind: `bareRegionsFix` and `spineFix` filtered every region's beats to a fixed `ESSENTIAL` set (intro, npc, shop, landmark, treasure, boss, exit, rest, waves) that holds none of a platformer's beats, and `spineFix(true)` ("single") kept only the final boss's region. `verdict` (and `verifyAndRepair` in `stages/repair.ts`) accepted any rung the mid bot won, and nothing compared what shipped with the genre and structure that were authored, so the checklist lines the cut broke (`min_regions`, `uses_layout`) were reported as non-blocking misses. Why the ladder ran that far on this game: after the first seed only boss-class faults were left (`inject.boss_phase` even with the player invulnerable, clockwork-mouse-02, G's #53), which no rung that cuts places can fix.
- **Fix:** `stages/core.ts` (new) derives the core of the request from the genre recipe (`@gen/design`) and the authored skeleton: the recipe's challenge beats the game was written with (platforming, hazards, gauntlet, combat_room, waves, moving_platforms, vertical) and, for a game written with two or more places whose genre is not a single-arena one, at least two places. `trim`, `bare`, `spine` and `last_resort` keep the simplest core beat in each region that had one; `single` is not offered when the core needs more than the final place. A rung whose result lost the core (`structure.core_lost`) is not played; when no rung that keeps it passes, the job fails with a plain reason (`PipelineError`, `detail.code` `structure.core_lost`, `detail.tried`; `Job.failure.codes` starts with `structure.core_lost`), naming the boss when the fight is what still failed. `creatorChanges` now says when a kept place lost its jumps, hazards or climbs. Callers that pass no core get today's result. Commits on branch `l-w3` (see the stream log).
- **Check:** `packages/pipeline/src/stages/core.test.ts` (five of its tests fail on the old code: bare keeps one core beat per region, spine keeps a core beat in the start region, single refused, the plain sentence on `Job.changes`, and "when only the single flat arena would pass, the job fails with a plain reason and structure.core_lost" with a fake verifier); "without a core every rung gives exactly today's result" holds the default. Replay: `pnpm tsx scripts/replay.ts --ladder --genre precision_platformer ../../docs/study/2026-12-14/data/clockwork-mouse/repro/recon-full.json` now fails with the plain reason instead of shipping `clock_face` alone.
- **Round C:**

### #33: Finishing the finale does not win: Woolwind then asks for a boss fight
- **Seen in:** sky-shepherd, round A; severity blocker; area pipeline (with verify)
- **Symptom:** the last mission ended, the game went on, and the guide asked for a boss fight the mission never mentioned; the bot lost it. A "no fighting" game could not be won without fighting.
- **Root cause:** `compileWith` in `packages/pipeline/src/compile/compile.ts` ("win and lose") pointed an open world's win at its finale only when the model had written kind `quest`; a model-written `boss` (or `flag`) win was kept even though the finale never fought that boss. Nothing stopped it because no static check tied `spec.win` to the finale, and `playMission` (`packages/verify/src/dynamic/open/playtest.ts`) counted "finale quest done" as the mission passing without ever reading `state.mode`.
- **Fix:** `ce3952a`. Compile: an open world is won by finishing its finale; a boss win is kept only when defeating that boss is the finale's last stage; a game with combat `none` gets no boss stage added. Verify: `open.win_not_finale` (error). Playtest: a finale passes only when the game is won after it. Repair: `winFix` before any model round.
- **Check:** `packages/verify/src/dynamic/open/win.test.ts` ("a win the finale does not bring about": outcome was `done` before); `packages/verify/src/open/mutations.test.ts` (three `win:` cases, code `open.win_not_finale`); `packages/pipeline/src/compile/open.test.ts` ("an open world's win is its finale whatever kind was written"); `packages/pipeline/src/stages/open-ladder.test.ts` ("the win follows the finale"). On the shipped bundle: `staticCheck` now reports `open.win_not_finale`, and `winFix` turns the win into the finale quest.
- **Round C:**

### #41: Promised seals are not built: the final area is open from the start, keys and bells open nothing
- **Seen in:** ringside-couriers (and the idle keys of sky-shepherd and cannery-row), round A; severity major; area pipeline (with verify)
- **Symptom:** the Governor's Spire stood open from the first minute, the Spire Keycard opened nothing, and a fresh game was won in 130 s without a mission (the win was a flag a lever in the Spire set).
- **Root cause:** nothing in compile seals a special region. `sealPromised` (`packages/pipeline/src/compile/open/seals.ts`) only seals open districts, and only when a mission's description says it opens one; the model gave the Spire a keycard and an `spire_open` flag and no gate on the connection, and compile kept that. Verify reported `item.key_unused` and `flag.unused` as warnings, which never block, and no check asked whether the place the story ends in can be entered before the story. The win, a flag set outside the finale, made the open door fatal (see #33).
- **Fix:** `74efd52` (and `ce3952a` for the win). `finaleSeal` in `packages/verify/src/open/finale.ts` decides which gate belongs on the way into the special region the finale ends in (the idle key a story mission hands out or has the player craft, else the idle flag a story mission sets for the place, else the mission before the finale) and when the place is open on purpose (another mission needs it). Verify: `open.finale_open` and `open.key_opens_nothing` (errors). Compile: `sealFinale` applies it; a key that still opens nothing becomes a plain story item. Repair: `gateFix` before any model round.
- **Check:** `packages/verify/src/open/mutations.test.ts` ("the finale's region with its gate gone", city and survival; "a key no gate names"); `packages/pipeline/src/stages/open-ladder.test.ts` ("gates that gate", three cases). On the shipped bundle: `open.finale_open` is reported and `gateFix` shuts the way from Neon Mile into the Governor's Spire behind `spire_keycard`; the solver still finds the win.
- **Round C:**

### #98: [L] The "Frozen Pearls" chest gives nothing: written with a flag and no item
- **Seen in:** hotel-heron, round A; severity minor; area pipeline
- **Symptom:** Opening the Frozen Pearls chest in the Ice Room gave nothing; the Pearl Necklace could not be had.
- **Root cause:** The model wrote the chest with `flag: "pearls_found"` and `item: ""` (a flag is documented for switches, plates and torches); the sim's chest (`OBJECT_IMPLS.chest.use`, `packages/sim/src/objects/index.ts`) gives `item` only. Compile kept the chest as written, and verify only warned `item.unobtainable` for the necklace; nothing looked at a chest without an item.
- **Fix:** this commit (03ca4a32): compile fills an item-less chest with the one unsourced item its name (then its look) names (`packages/pipeline/src/compile/chests.ts`, matching in `packages/verify/src/chests.ts`); no match or several, no guess. Verify reports `object.chest_empty` (error with neither item nor flag, warning with a flag only).
- **Check:** `packages/pipeline/src/compile/chests.test.ts` ("hotel-heron: the Frozen Pearls chest gets the Pearl Necklace"; compile fills a flag-only chest; verify error for a bare chest) and the `object.chest_empty` case in `packages/verify/src/mutations.test.ts`.
- **Round C:**

### #101: [L] No notice that a mystery with interrogation and deduction is at the edge of what the engine makes
- **Seen in:** hotel-heron, round A; severity minor; area pipeline
- **Symptom:** The creator of a detective mystery got no notice, and the plan promised an accusation that decides the ending and lies that unlock rooms.
- **Root cause:** `unsupportedRequest` (`packages/pipeline/src/stages/unsupported.ts`) knew eight kinds the engine cannot make and was all-or-nothing (it moves the genre); a kind made only in part had no way to say so.
- **Fix:** this commit (ae3aab6e): `partialNotice` adds a notice for mystery, detective, deduction and interrogation prompts (made as a story adventure; questioning is talking and choosing; clues are items shown or handed over; no evidence board; the ending is a win or a loss). It goes through the same `IntakeOutput.notice` as the unsupported kinds, before anything is spent; nothing else moves.
- **Check:** `packages/pipeline/src/stages/unsupported.test.ts` ("a mystery is made in part: a plain notice before anything is spent, the genre and the state unchanged").
- **Round C:**

### #102: [L] "I am alone" became a cast of nine with a rival, a shopkeeper and a monster boss
- **Seen in:** ice-shelf, round A; severity minor; area pipeline
- **Symptom:** "My research ship has sunk and I am alone" gave a plan with a rival, an ally, a shopkeeper, an informant and a monster boss.
- **Root cause:** Nothing carried the request's solitude: intake read only the design axes, and the open-world story stage and the `mission-chains` skill ask for a rival and a finale for every open world.
- **Fix:** this commit (71dd200c), intake half only: `stages/solitary.ts` detects a solitary request; intake marks the state; the run adds a line to the creator's choices that the brief reads, and compile adds a manual checklist line. Not done (stream K): the story bible stage and the `mission-chains` / `mission-design` skills must honour that line (no rival, ally, shopkeeper or informant met in person; voices and traces instead; a finale against the place, the weather or creatures).
- **Check:** `packages/pipeline/src/stages/solitary.test.ts` (detection; the brief request carries the line; the compiled checklist carries the manual line).
- **Round C:**

### #104: [L] The plan card repeats the loop sentence among the systems and does not show the chosen camera
- **Seen in:** ice-shelf, round A; severity minor; area pipeline
- **Symptom:** The loop sentence appeared both as the loop and as a system, and the first-person camera that was chosen was not shown.
- **Root cause:** `gamePlanOf` (`packages/pipeline/src/plan.ts`) appended the loop to `systems` and never set `GamePlan.camera` (an optional field that already existed in `packages/spec/src/api.ts`).
- **Fix:** this commit (b08c0088): the loop is no longer among the systems, and an open world's plan sets `camera` to the camera the spec starts in (`decidedCamera`, overhead when none was chosen). No spec change.
- **Check:** `packages/pipeline/src/plan.test.ts` ("plans an open world": no system repeats the loop, a camera is shown; "builds the reviewed plan": the plan's camera is the spec's).
- **Round C:**

### #117: [L] The sheet promises ten to fifteen minutes for an open world while the spec says thirty
- **Seen in:** ringside-couriers, cannery-row, round A; severity polish; area pipeline
- **Symptom:** Both city open worlds' sheets offered "about ten to fifteen minutes"; the specs shipped 30 minutes.
- **Root cause:** The sheet (`designSheet`, `packages/design/src/onboarding.ts`) showed the regional length texts for every game, while compile (`decidedMinutes`) clamps an open world to `OPEN_LENGTH_MINUTES`; the plan card computed its own figure.
- **Fix:** this commit (ab67a19d): `OPEN_LENGTH_MINUTES` moved to `@gen/design` beside the sheet (re-exported from `authoring/axes.ts`), an open world's length options state that range in words, and the plan's minutes come from `specMinutes`, the function compile now uses for `meta.minutes`.
- **Check:** `packages/design/src/onboarding.test.ts` ("an open world's length options state the open-world minutes"), `packages/pipeline/src/plan.test.ts` (the plan's minutes equal `meta.minutes`).
- **Round C:**

### #119: [L] The sheet asks open-world questions for a side-view platformer
- **Seen in:** clockwork-mouse, round A; severity polish; area pipeline
- **Symptom:** Tick Tock Climb's sheet offered camera, world size and open-world features for a side-view precision platformer.
- **Root cause:** `designSheet` added the open-world questions whenever the structure question offered `open_world`, and it offered it for every regional genre; those unanswered questions also reached the brief as creator answers.
- **Fix:** this commit (72808294): a genre whose recipe is side view is not offered the open-world layout, so the open-world questions are not asked. Deliberate prompt-input change: the side-view fixture's brief and later requests lose three lines of open-world answers; the `side_emberwake` requests hash in `identity.test.ts` was re-recorded.
- **Check:** `packages/design/src/onboarding.test.ts` ("a side-view genre is never offered an open world, so no open-world questions").
- **Round C:**

### #121: [L] Intake flags "police" as an 18+ theme for a cosy detective story with an inspector
- **Seen in:** hotel-heron, round A; severity polish; area pipeline
- **Symptom:** The sheet asked an age question for a cosy detective mystery with an inspector and no fighting.
- **Root cause:** The keyword backup of theme detection (`themesFromKeywords`, `packages/pipeline/src/prompts/mature.ts`) listed "detectives?" under police, and `detectThemes` adds keyword themes to the model's list.
- **Fix:** this commit (e3bb5d9c): "detective" removed from the police keywords; the other police words are unchanged.
- **Check:** `packages/pipeline/src/prompts/mature-keywords.test.ts` ("a cosy detective mystery with an inspector raises no theme").
- **Round C:**

## verify

### #99: [L] The top-view bot dies five times on spikes with a free lane beside it
- **Seen in:** hotel-heron (world seed 2), round A; severity minor; area verify
- **Symptom:** On world seed 2 every bot walked into the Cold Cellar's spike room, cut through the spikes toward the exit, died five times and softlocked, while a three-cell lane through the same room was free; the build needed three world rerolls.
- **Root cause:** `TopNav.cost` in `packages/verify/src/dynamic/nav-top.ts` priced a hazard cell at 12 and a cell beside one like open floor, so A* took the short route through a one-cell gap between spikes and a wall; a corner or a hazard return put the body back on the spikes, and the replanned route was the same. Rerolling the world hid it; no check looks for repeated hazard deaths beside a free lane.
- **Fix:** this commit (68e78447): a hazard cell costs 40 and a floor cell next to a hazard 2, so the path prefers a lane with room on both sides and crosses a hazard only when that is the only way.
- **Check:** `packages/verify/src/dynamic/nav-top.test.ts` ("hotel-heron, world seed 2: the mid bot crosses the Cold Cellar's spike room without a death"; softlocked with five deaths on the old code).
- **Round C:**

### #97: [L] A wall-jump shaft right after a landing builds a world the bot cannot route while checkWorld passes it
- **Seen in:** clockwork-mouse (reconstruction), round A; severity minor; area verify
- **Symptom:** In the reconstructed Weight Shaft the bot softlocked on every skill while `checkWorld` passed the same world.
- **Root cause:** Not reproduced on the stream L branch (2026-12-14): with `recon-shaft_forced.json` on seed 1257617179, `checkWorld` passes and the high and mid bots cross the shaft in about 25 s and win with the stored balance. The study ran on an earlier commit; which change closed the disagreement was not identified.
- **Fix:** none needed on this branch; b06ce38b adds the agreement test so a regression shows.
- **Check:** `packages/verify/src/dynamic/shaft.test.ts` ("clockwork-mouse recon: checkWorld and the high bot agree on the shaft"); it does not fail on this branch's code.
- **Round C:**

## sim

### #37: [L] Searching rooms before being asked softlocks: an early clue makes a find stage impossible
- **Seen in:** hotel-heron, round A; severity blocker; area sim
- **Symptom:** A player who picked up the Fake Pearl before its stage and then talked to Mrs. Hale heard "Delivered Fake Pearl."; later "Find the Fake Pearl" could never complete and the guide had no target.
- **Root cause:** `tryDeliver`/`deliveryWanted` in `packages/sim/src/logic/quests.ts` take a quest item for any later deliver stage of an active quest (on purpose), while `OBJECTIVE_IMPLS.collect` counted only what is held plus `gained`, so an item handed in early could never count toward the find stage before it. No test or bot played quest items out of order: the bot follows the guide, which never sends it to a chest before its stage, and the solver models hand-ins only for the current stage.
- **Fix:** this commit (704c1626): a collect stage's progress also counts what was already handed in for a later deliver stage of the same quest and item (`handedInLater`, `q.got[i]` for i after the stage); the guide (`guide/plan.ts`) subtracts those copies so it does not ask for them again. Early hand-ins stay allowed.
- **Check:** `packages/sim/src/logic/conversation.test.ts` ("an early hand-in counts toward the find stage before it"), `packages/verify/src/solver/conversation.test.ts` ("hotel-heron: the find and bring stages pass when the quest reaches them", stuck at stage 3 on the old code).
- **Round C:**

## worldgen

## runtime

## assets

## web

## server
