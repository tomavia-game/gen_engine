# Root causes of the study's issues

One entry per root cause behind the GitHub issues of the playthrough study that began on 2026-12-14 (label `study-2026-12-14`), written by the stream that fixed it. When one cause explains several issues, its heading lists all of them. Stream J owns this file's shape, collects the streams' entries from their branches and checks every entry in round C by replaying the game that showed the defect. The games and their docs are in [2026-12-14/](2026-12-14/); the harness is described in [README.md](README.md); what to look at after each deploy is [2026-12-14/CHECK-AFTER-DEPLOY.md](2026-12-14/CHECK-AFTER-DEPLOY.md).

An entry is complete only when all seven lines are filled. "Check" must be something a machine runs that **fails on the old behaviour**: a test (file and name), a verify code, or a compile repair with its test. A fix without one is not done; such entries say "Check: none named yet". "Rule" is the rule that keeps the same class of defect out of new games, as the stream stated it or as its fix enforces it.

Branch names below are short: "integration" is `claude/dazzling-turing-xmvez6`, and `-regional`, `-openworld`, `-art` and the like are `claude/dazzling-turing-xmvez6-regional` and so on. As collected on 2026-12-14 at about 09:35 UTC and brought up to date at about 10:20 UTC, **no fix below is on `main` yet**; each Fix line says which branches hold it. Milestone 1 is what the integration branch holds when the lead pushes it to `main`; at 11:03 UTC its tip is `8857f0b1`. It holds the fixes of streams A, B, C, D, E, F, H, I, K's Milestone 1 tip (merge `fdcafe5e`), G's Milestone 1 tip and `d4549768`, and stream L's four blockers; not L's later work on `-regional`, G's later work on `-difficulty` (`fa5be1e4`), K's `42e5afb8` or K's Milestone 2 work (`aae9d3e9`) (see [2026-12-14/CHECK-AFTER-DEPLOY.md](2026-12-14/CHECK-AFTER-DEPLOY.md), column "In Milestone 1").

## Shape of an entry

```
### #<issue number>[, #<issue number>...]: <the issue's title, or the cause when it explains several issues>
- **Seen in:** <game slug(s)>, round <A|B>; severity <blocker|major|minor|polish>; area <package>
- **Symptom:** what the player saw, in one or two sentences.
- **Root cause:** the real cause in the code or the prompt, with file and function. Not the nearest symptom: say why the thing that should have stopped it (a verify check, a bot, a compile repair, a test) did not.
- **Fix:** what changed, with the commit and the branch.
- **Check:** the test, verify code or repair that now fails on the old behaviour, and where it lives.
- **Rule:** the rule that prevents the same class of defect in new games.
- **Round C:** <filled by stream J: the replay or the regenerated game, and whether the defect is gone>
```

Group entries under the area headings below, in issue order (an entry that covers several issues sits at its lowest number). An issue that stays open gets an entry too, with "Fix: none" or "in progress" and the reason, once its stream has written the cause.

## Before this study's issues

### (no issue number: Bit Bounce) The last boss of a live game people can hardly beat passed verification
- **Seen in:** Bit Bounce (live game `z3kzksdssb3vbgi4`, bundle `games/z3kzksdssb3vbgi4/v1/bundle.json`, spec seed 1633945616, `meta.difficulty: standard`), before round A; severity not graded by the stream (stream G's brief: "people can hardly beat"); area sim (with verify)
- **Symptom:** the side-view game's last boss, Metastable, is fought by people and lost. Stream G's scripted fight in the real player (`packages/runtime/scripts/boss-fight.mjs`) lost 9 tries of 9 on the shipped v1 (boss health x3.76, damage x0.5) and 9 of 9 on a re-balanced v2, most of its damage taken from the boss's body and the swing after a charge.
- **Root cause:** two things, found in this order. (1) Balance (stream G, Finding 1): the fight as written lasted 15 s for the mid bot against a 40 to 120 s window, so balance multiplied the boss's health by 3.76 to reach 40 s *at the bot's rate of hitting* (a press every 0.22 s, about 42 damage a second); health lost grows with time in the fight, the confirming run measured 74% lost, outside the window, but `balance.boss_window` was a warning; the bot's skill settings (reaction, dodge, slip) barely move a fight that is a trading race; and the proof was two bot seeds, one attempt, "won once by the mid bot". (2) The fight itself (commit `168e666e`): Metastable is drawn at twice the size (`look.scale: 2`), so its charge harmed across 4.7 tiles against the player's 3.6-tile jump, and the player has no dash or double jump; the sim's dodge proof covered only a normal-size boss and a player with both. The human profile still passed it because the bot's dodge (`planDodge` in `packages/verify/src/dynamic/dodge.ts`) runs the real simulation forward and takes the best way out, including escapes "no newcomer would see" (commit `e1fdd766`).
- **Fix:** the human stage of verification, fights judged and balanced for the chosen difficulty's player (`02f19117`), balance aimed at each difficulty's share of first-try wins (`41233739`) (both on `-difficulty` and integration); a fairness floor: a tall boss's body in side view harms only near the ground, so a floor jump clears its charge (`FAIR.sideBodyTall` / `FAIR.sideBodyClear` in `packages/spec/src/tuning.ts`, used by `charge`, `dash_combo` and contact damage; bosses a floor jump already clears are untouched) (`168e666e`, `-difficulty` only, not in Milestone 1); the human dodge takes the ways out instinct offers (away, jump, stand) and others only once seen to work against that foe (`e1fdd766`, `-difficulty` only, not in Milestone 1). The live game is to be re-verified and republished as version 2 through stream F's republish request (`rebalanceBundle` / `reverify` in `packages/pipeline/src/rebalance.ts`) after the deploy.
- **Check:** `packages/sim/src/boss/charge-clear.test.ts`, describe "a body charge in side view can be jumped from the floor" ("standing still on the floor is hit; a jump held while the boss dashes is not"; per `bitbounce.test.ts` it is "the check that fails on the old engine: no floor jump cleared the charge"); `packages/verify/src/dynamic/human/bitbounce.test.ts` ("the cause: a boss drawn at twice the size, charging a player who can only jump", "as shipped, is a far longer and costlier fight for the standard profile than as written", "judges the same fight with each difficulty's own player and window: harder the tougher the game").
- **Rule:** a fight is proven by a player of the game's difficulty who hits, moves and learns at a person's rate, on several seeds, and uses only the escapes a person would try; a boss outside that player's window is an error after balance, not a warning; and a body attack in side view harms only in a band a floor jump clears.
- **Round C:** (to be replayed: the republished Bit Bounce, fought by script in the real player. Stream G at 10:15 UTC: the unjumpable charge is fixed, but there is still no scripted real-player win, 0 of 26 tries)

## pipeline

### #35: [L] A greeting carrying advance_quest passes two stages: bosses and waves skipped, won in a minute
- **Seen in:** drowned-archive, pumpkin-watch, hotel-heron, round A; severity blocker; area pipeline (with the sim and the solver)
- **Symptom:** Talking to the person a "Talk to" stage names completed that stage and the next: The Drowned Archive was won in 76 s without the Golem or the Ink Warden, Straw Sentinel's mentor skipped "Survive 5 waves", Pearls in the Snow never showed "Find the Torn Glove".
- **Root cause:** Models write `advance_quest` on the first node of the conversation of the person their own talk stage names (30 of 34 stored regional games with a talk stage), reading the vocabulary line as "how a talk stage completes". The sim completes the talk stage when the conversation opens (`interactNpc` in `packages/sim/src/logic/dialogue.ts` adds to `talked`, then `tryDeliver`/`updateQuests` pass it) and the node's action (`advance_quest -> completeStage`, `logic/index.ts`) then completed the next stage. Compile (`compile/logic.ts`) only checked the action's ref was a quest, and the solver (`verify/src/solver/search.ts`) let any conversation's `advance_quest` complete any current stage, so the skip was a legal winning route and no check saw it.
- **Fix:** this commit (704c1626 sim, 328b8643 solver, d35c5277 compile and verify): a conversation notes the stage of every active quest when it opens, before talking and hand-ins run; an `advance_quest` in its nodes or choices completes that stage only while it is still current (a quest started in the conversation counts from stage 0), and never a defeat, survive, defend or clear stage. Rules, stage `then` lists and rewards are unchanged. The solver walks conversations the same way. Compile removes an `advance_quest` in the conversation of a person a talk stage of the same quest names (`compile/spent.ts`); verify warns `quest.action_spent` on stored specs that still carry one (`verify/src/spent.ts`).
- **Follow-up (code review):** an advance is removed only when it is spent wherever it can fire: it sits in a greeting (a start with no conditions) of the person a talk stage of the quest names, and every other stage of that quest passes by its own objective (a collect, deliver or activate only with a source or object); otherwise it is kept, because the engine may still pass a stage by it (`spentAdvances` in `packages/verify/src/spent.ts`, shared by compile and the `quest.action_spent` warning; tests in `packages/pipeline/src/compile/spent.test.ts`).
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
- **Fix:** `ce3952a` (integration and every stream branch). Compile: an open world is won by finishing its finale; a boss win is kept only when defeating that boss is the finale's last stage; a game with combat `none` gets no boss stage added. Verify: `open.win_not_finale` (error). Playtest: a finale passes only when the game is won after it (`playtest.open_finale_no_win`). Repair: `winFix` before any model round.
- **Check:** `packages/verify/src/dynamic/open/win.test.ts` ("a win the finale does not bring about": outcome was `done` before); `packages/verify/src/open/mutations.test.ts` (three `win:` cases, code `open.win_not_finale`); `packages/pipeline/src/compile/open.test.ts` ("an open world's win is its finale whatever kind was written"); `packages/pipeline/src/stages/open-ladder.test.ts` ("the win follows the finale"). On the shipped bundle: `staticCheck` now reports `open.win_not_finale`, and `winFix` turns the win into the finale quest.
- **Rule:** an open world is always won by its finale mission (stream K's decision), and a finale passes the playtest only when the game is won after it.
- **Round C:** (to be replayed)

### #34: An arctic survival world fails to build; the stand-in passes only by flattening the tool ladder
- **Seen in:** ice-shelf, round A; severity blocker; area pipeline (with sim and the bot)
- **Symptom:** the live job failed after 583 s; the same prompt on stand-in models passed only after every tool tier was set to 0, a mission was cut and the mast repair that ends the story became a bird fight.
- **Root cause:** not the tool ladder (it was consistent: each pick was craftable below its seal). The models gave the finale's stage 4 a `win` action in `then`; compile then appended the boss stage after it ("main quest never asked for the final boss", `compile.ts`), so the win ended the game before the stage the solver had to reach: `win.unreachable`. The error names no block, and `stripStatic` (`packages/pipeline/src/stages/open-ladder.ts`) fell through to "every natural block" and flattened all four tiers, which cured nothing; the plain finale hid the fault. Three more faults then cost missions: a delivery to a door (the sim takes items only at people and altars, while verify accepted any usable object), a fish whose only lake lay beyond the bot's shore search, and a bed written `hidden: true` that the night guide sent the player to although it takes no press.
- **Fix:** `170db22` (`finaleOnlyWins`: a win action never comes before the finale's last stage; deliveries go to the altar that takes the item or to the giver; verify reports a delivery to a non-altar object), `61c434d` (`compile/open/tiers.ts`: the ladder is played forward and lined up one change at a time; `stripStatic` lowers only what a missing tool's chain lacks or one named block by one tier, never everything), `d0cbbae` (hidden beds are not offered; the bot looks for water across the map). All three on `-openworld` and integration.
- **Check:** `packages/pipeline/src/compile/open/stages.test.ts` (the finale win action, the delivery), `packages/pipeline/src/compile/open/tiers.test.ts` (a ladder authored out of line compiles winnable with every tier kept; fails with the alignment off), `packages/pipeline/src/stages/open-ladder.test.ts` (an unreachable win unrelated to tools changes no tier), `packages/sim/src/open/core/night.test.ts` (the hidden bed), verify `mutations.test.ts` (delivery to a door). Replayed offline from the stored stand-in run: `replay.ts --ladder` passes on the first full run in 44.5 s with all four tiers, all five regions and all eleven missions (before: six full runs, no tiers, a mission and the mast repair lost).
- **Rule:** a win action never comes before the finale's last stage, and a ladder step lowers only what the failure names (one tool chain or one block by one tier), never every tier at once.
- **Round C:** (to be replayed; round B config 03 re-makes the prompt on the live site)

### #35: A greeting carrying advance_quest passes two stages: bosses and waves skipped, won in a minute
- **Seen in:** drowned-archive, pumpkin-watch, hotel-heron, round A; severity blocker; area pipeline (with the sim and the solver)
- **Symptom:** Talking to the person a "Talk to" stage names completed that stage and the next: The Drowned Archive was won in 76 s without the Golem or the Ink Warden, Straw Sentinel's mentor skipped "Survive 5 waves", Pearls in the Snow never showed "Find the Torn Glove".
- **Root cause:** Models write `advance_quest` on the first node of the conversation of the person their own talk stage names (30 of 34 stored regional games with a talk stage), reading the vocabulary line as "how a talk stage completes". The sim completes the talk stage when the conversation opens (`interactNpc` in `packages/sim/src/logic/dialogue.ts` adds to `talked`, then `tryDeliver`/`updateQuests` pass it) and the node's action (`advance_quest -> completeStage`, `logic/index.ts`) then completed the next stage. Compile (`compile/logic.ts`) only checked the action's ref was a quest, and the solver (`verify/src/solver/search.ts`) let any conversation's `advance_quest` complete any current stage, so the skip was a legal winning route and no check saw it.
- **Fix:** `704c1626` (sim), `328b8643` (solver), `d35c5277` (compile and verify), on `-regional` and integration: a conversation notes the stage of every active quest when it opens, before talking and hand-ins run; an `advance_quest` in its nodes or choices completes that stage only while it is still current (a quest started in the conversation counts from stage 0), and never a defeat, survive, defend or clear stage. Rules, stage `then` lists and rewards are unchanged. The solver walks conversations the same way. Compile removes an `advance_quest` in the conversation of a person a talk stage of the same quest names (`compile/spent.ts`); verify warns `quest.action_spent` on stored specs that still carry one (`verify/src/spent.ts`). An engine rule, so published games are fixed too.
- **Check:** `packages/sim/src/logic/conversation.test.ts` ("a conversation's advance_quest passes the stage current when it opened, once"), `packages/verify/src/solver/conversation.test.ts` ("talking to someone again never passes a boss stage"; "stored games: talking to the first person advances exactly one stage" over the three bundles), `packages/pipeline/src/compile/spent.test.ts` (compiled without the action; `quest.action_spent` on the stored form). All fail on the old code.
- **Rule:** an `advance_quest` in a conversation belongs to the stage that was current when the conversation opened, and a conversation never completes a stage that must be played (defeat, survive, defend, clear).
- **Round C:** (to be replayed)

### #36: The accusation decides nothing: all three choices win, and the labels give it away
- **Seen in:** hotel-heron, round A; severity blocker; area pipeline
- **Symptom:** In Pearls in the Snow every accusation in Mr. Bram's conversation (Finch, Vane, Bram) wins with "Mr. Finch is caught"; the wrong-answer line plays in the same tick as the win, and the labels say which answer is right ("(the pearls go back to Mrs. Hale)").
- **Root cause:** The model tied the win to "a choice was made": every option sets `accused`, the main quest's last stage is `choice accused`, and the outcome flags `chose_finch` / `chose_wrong_guest` are read by nothing. Regional games have no ending system, so a deciding choice can only be built with `lose` on the wrong options, which nothing in compile (`packages/pipeline/src/compile/compile.ts`) produced or required. Nothing stopped it: verify had only `flag.unused` (a warning), the checklist's `has_choice` passes on any choice, the solver branches on every option but every branch won, and the bot picks the first option. The labels follow the "choice with visible consequence" pattern card literally.
- **Fix:** `5c044752`, `2213f1a9`, `0f605b9a` (`-regional` and integration): `packages/verify/src/choices.ts` (verify error `choice.decides_nothing`, warning `choice.label_spoils`); `packages/pipeline/src/compile/deciding.ts` (compile repair, also the `deciding` static code rung `decidingFix` in `stages/repair.ts`): when code can tell which option is right (an option already losing, an outcome flag or the line an option leads to naming a bad outcome, or the win text naming whom only one option picks) the wrong options get a `lose` with the game's own wrong-outcome line and stop setting the stage's flag, and bracketed consequences leave the labels; otherwise the spec is left alone and the error's hint asks the model repair for the `lose`. `packages/verify/src/dynamic/choices.ts` adds a `choices` dynamic stage that plays every option from the main run's situation. The prompt half (`fe3a4937`, `-regional` only: the dialogue prompt says choice labels name the action and a deciding choice loses on wrong options) was reverted by stream L (`30accc67`) until real-model evidence: a smoke run of the detective prompt with the default models (`265dd734`) did not show the sentence producing losing options; it moves to Milestone 2. Not addressed (stream L's issue comment): only three of the six guests can be accused.
- **Check:** `packages/verify/src/choices.test.ts` ("fires on the stored hotel-heron game"), the mutation case "a final choice that decides nothing" in `packages/verify/src/mutations.test.ts`, `packages/verify/src/dynamic/choices.test.ts` (all three accusations win in the sim before; the probe stage catches a flag read only by a toast), `packages/pipeline/src/compile/deciding.test.ts` (after the repair the sim wins on Finch and loses on Vane and Bram). `scripts/replay.ts docs/study/2026-12-14/bundles/hotel-heron.json` now FAILs with `choice.decides_nothing`; `--ladder` repairs it and passes.
- **Rule:** a choice the story says decides the ending must lead to at least two different outcomes (wrong options lose), and its labels name the action, not the result.
- **Round C:** (to be replayed)

### #38: A climbing platformer ships as one flat boss arena: no climb, rooms, jumps or hazards
- **Seen in:** clockwork-mouse, round A; severity blocker; area pipeline
- **Symptom:** a "climb up a giant clock" precision platformer (four places with jumps, hazards, moving platforms and a vertical shaft) shipped as one flat 130 x 32 boss arena with no jump, hazard or moving part; the creator was told only that three places were cut.
- **Root cause:** the regional ladder's last rungs in `packages/pipeline/src/stages/fixes.ts` were genre-blind: `bareRegionsFix` and `spineFix` filtered every region's beats to a fixed `ESSENTIAL` set (intro, npc, shop, landmark, treasure, boss, exit, rest, waves) that holds none of a platformer's beats, and `spineFix(true)` ("single") kept only the final boss's region. `verdict` (and `verifyAndRepair` in `stages/repair.ts`) accepted any rung the mid bot won, and nothing compared what shipped with the genre and structure that were authored, so the checklist lines the cut broke (`min_regions`, `uses_layout`) were reported as non-blocking misses. Why the ladder ran that far on this game: after the first seed only boss-class faults were left (`inject.boss_phase` even with the player invulnerable, clockwork-mouse-02, G's #53), which no rung that cuts places can fix.
- **Fix:** `d0b5a144`, `0b241b9d` (`-regional` and integration). `stages/core.ts` (new) derives the core of the request from the genre recipe (`@gen/design`) and the authored skeleton: the recipe's challenge beats the game was written with (platforming, hazards, gauntlet, combat_room, waves, moving_platforms, vertical) and, for a game written with two or more places whose genre is not a single-arena one, at least two places. `trim`, `bare`, `spine` and `last_resort` keep the simplest core beat in each region that had one; `single` is not offered when the core needs more than the final place. A rung whose result lost the core (`structure.core_lost`) is not played; when no rung that keeps it passes, the job fails with a plain reason (`PipelineError`, `detail.code` `structure.core_lost`, `detail.tried`; `Job.failure.codes` starts with `structure.core_lost`), naming the boss when the fight is what still failed. `creatorChanges` now says when a kept place lost its jumps, hazards or climbs. Callers that pass no core get today's result. Making the climb itself pass depends on #53 (not fixed).
- **Check:** `packages/pipeline/src/stages/core.test.ts` (five of its tests fail on the old code: bare keeps one core beat per region, spine keeps a core beat in the start region, single refused, the plain sentence on `Job.changes`, and "when only the single flat arena would pass, the job fails with a plain reason and structure.core_lost" with a fake verifier); "without a core every rung gives exactly today's result" holds the default. Replay: `pnpm tsx scripts/replay.ts --ladder --genre precision_platformer ../../docs/study/2026-12-14/data/clockwork-mouse/repro/recon-full.json` now fails with the plain reason instead of shipping `clock_face` alone.
- **Rule:** the ladder keeps the core of the request (the genre's challenge beats, and more than one place when the game was written with several) or the job fails with a plain reason; it never ships a different game.
- **Round C:** (to be replayed; round B config 05 re-makes the prompt)

### #40: The ending choice is never offered, comes after the win, or does nothing it promises
- **Seen in:** ringside-couriers, cannery-row, sky-shepherd, round A; severity major; area pipeline
- **Symptom:** every Rain Courier ended on the Gutter Route; Fog and Rye's ledger choice sat in the finale's offer while "Sal's Price" said "Your choice decides" and had none (and one label was cut mid-bracket); Woolwind's choice opened only after the finale was won.
- **Root cause:** nothing tied an ending's flag to a choice the player is made to meet. `buildStory` (`compile/open/story.ts`) keeps an ending when any dialogue choice sets its flag, wherever that choice sits; `settleChoices` and verify's `fixChoiceUnset` turn a choice stage with no matching dialogue into a talk, so the mission that promised the choice stops waiting for it; Rain Courier's talk stages passed on history (fixed by the stage rule, #39/#71: its bundle passes the new check). Verify had no check of whether a choice node can be shown while the story runs; the checklist's `has_choice` passes on any dialogue choice.
- **Fix:** `settleEndingChoices` (`compile/open/endings.ts`, called from `buildOpenWorld` after `buildStory`): an ending whose flag only an unmet choice sets gets that choice as a `choice` stage (on a flag every option now sets) of the latest story mission that talks to the choice's owner or speaks of a choice, else of the finale before its last stage when the owner stands in the finale's place; the owner's dialogue opens on the choice while that mission runs and no offer or after-the-end line leads into it; a label cut inside its bracket is closed at its last whole clause. The ladder's last resort, which cuts story missions, drops an ending whose choice a cut mission held (`dropUnreachableEndings`, called from `healCuts` in `stages/open-ladder.ts`). On the bundles: Fog and Rye's choice joins "Sal's Price", Woolwind's comes before "Survive Rumble's storm".
- **Check:** verify `open.ending_unreachable` (`packages/verify/src/open/endings.ts`, error; mutation cases in `open/story.cases.ts`): an ending whose flag is set only by a dialogue choice that no story-mission `choice` stage waits on and no story-mission `talk` reaches (the first applicable start while the mission runs, through nodes without choices) before the finale's last stage. Fails on the cannery-row and sky-shepherd bundles. Compile test `packages/pipeline/src/compile/open/endings.test.ts` (fails on the old compile: no choice stage is made).
- **Rule:** a choice an ending reads is a stage of a story mission before the finale's last stage; an offer conversation or an after-the-end line is not a place to decide the story.
- **Not done:** the checklist's `has_choice` still passes on any choice; option promises ("his crew fights beside you") are not checked against effects; Woolwind's rules on `chose_guardian`/`chose_sleep` stay `flag.never_set` warnings.
- **Round C:** (to be replayed)

### #41: Promised seals are not built: the final area is open from the start, keys and bells open nothing
- **Seen in:** ringside-couriers (and the idle keys of sky-shepherd and cannery-row), round A; severity major; area pipeline (with verify)
- **Symptom:** the Governor's Spire stood open from the first minute, the Spire Keycard opened nothing, and a fresh game was won in 130 s without a mission (the win was a flag a lever in the Spire set).
- **Root cause:** nothing in compile seals a special region. `sealPromised` (`packages/pipeline/src/compile/open/seals.ts`) only seals open districts, and only when a mission's description says it opens one; the model gave the Spire a keycard and an `spire_open` flag and no gate on the connection, and compile kept that. Verify reported `item.key_unused` and `flag.unused` as warnings, which never block, and no check asked whether the place the story ends in can be entered before the story. The win, a flag set outside the finale, made the open door fatal (see #33).
- **Fix:** `74efd52` (and `ce3952a` for the win), integration and every stream branch; `b1d4de3b` (`-openworld` and integration): the finale seal prefers the key named for the place, and a revision's change list names a place that became locked. `finaleSeal` in `packages/verify/src/open/finale.ts` decides which gate belongs on the way into the special region the finale ends in (the idle key a story mission hands out or has the player craft, else the idle flag a story mission sets for the place, else the mission before the finale) and when the place is open on purpose (another mission needs it). Verify: `open.finale_open` and `open.key_opens_nothing` (errors). Compile: `sealFinale` applies it; a key that still opens nothing becomes a plain story item. Repair: `gateFix` before any model round. Not done (stream K's log): unread `<district>_open` flags for open districts whose mission text does not say "opens" stay `flag.unused`, a warning.
- **Check:** `packages/verify/src/open/mutations.test.ts` ("the finale's region with its gate gone", city and survival; "a key no gate names"); `packages/pipeline/src/stages/open-ladder.test.ts` ("gates that gate", three cases). On the shipped bundle: `open.finale_open` is reported and `gateFix` shuts the way from Neon Mile into the Governor's Spire behind `spire_keycard`; the solver still finds the win.
- **Round C:**

- **Rule:** a key or gate that guards nothing is an error the build repairs (the gate is restored or the key becomes a plain item), and the place the story ends in cannot be entered before the story opens it unless another mission needs it.

### #42: The ladder cuts chases to plain drives, including the hover-bike chase asked for in plan review
- **Seen in:** ringside-couriers, round A; severity major; area pipeline
- **Symptom:** Rain Courier's chases, one asked for in plan review, were cut to "Drive to X" and the creator was not told.
- **Root cause (stream K, worker C's finding):** the chase target had no driver (compile's `spawn_vehicle` with no crew is never driven), ramming at matched speed did no damage, and the target ran before the player had a ride; the study's guess (the target outruns the player) was wrong. `simplify` then turned every failing chase into a drive, and `creatorChanges` named only the new stage lines.
- **Fix:** on `claude/dazzling-turing-xmvez6-openworld` at `aae9d3e9` (Milestone 2; not on the integration tip `8857f0b1`): `bbf90e5b` (sim: a chase target with no crew is driven; it waits until the player is in a vehicle or hurts it; a ram by the player's vehicle takes a fixed share of its health: `packages/sim/src/open/missions/ram.ts`, `MISSION.chaseRams`), `4e68c359` (bot: fetches a fast ride first, never boards the target), `af6f46fd` (compile starts a chase target a district away; the ladder's first rung for a chase, `fairChase`, before it softens or becomes a drive). On the ringside reconstruction the finale's chase stage passes in 31 s.
- **Check:** `packages/verify/src/dynamic/open/chase.test.ts` (a crewless and a crewed fast car chased on the slowest hover-bikes, no gun: 3 of 3 fail on base code by time cap and softlock, pass now); sim tests for the driven target, the chase start and the ram rule; compile and ladder chase tests.
- **Rule:** a chase is playable before the ladder touches it (the target is driven, waits for the player's ride, and can be rammed down), and the ladder tries a fairer chase before it softens it or makes it a drive.
- **Round C:** (to be replayed: round B config 01, Milestone 2 build)

### #45: A build that cannot be proven spends ten minutes and the whole model budget before it fails
- **Seen in:** ice-shelf, round A; severity major; area pipeline
- **Symptom:** the last model call ended four and a half minutes before the failure; $2.12 for no game.
- **Root cause:** verification runs only on the complete spec (`runPipelineDetailed`, `packages/pipeline/src/run.ts`); nothing looks at the tool ladder when districts, blocks, tools, recipes and seals first exist (the preview compile after the skeleton and crafting stages).
- **Fix:** part, `61c434d` (`-openworld` and integration): the job now carries a note from that preview ("tool ladder before the fill: whole" or what is out of reach), at no model cost, and compile mends the ladder there. Not done: re-asking the crafting stage or failing early when the preview's solver finds no win (it adds a prompt path; measured saving on this game about a quarter of the spend and four minutes). Stays open for that part.
- **Check:** `packages/pipeline/src/compile/open/tiers.test.ts` (`ladderNote`).
- **Rule:** (part) the tool ladder is checked and mended when districts, blocks, tools and seals first exist, before the fill is paid for; failing early on an unprovable plan is not yet a rule.
- **Round C:** (to be replayed: round B config 03's timeline, time from the last model call to the verdict)

### #46: ensureTargets puts targets in the wrong place or copies one: stashes at home, "3 Relay Mast As"
- **Seen in:** cannery-row, ringside-couriers, round A; severity major; area pipeline
- **Symptom:** a destroy mission's targets stood in the player's own warehouse; a stage asked for "3 Relay Mast As" (copies of one mast).
- **Root cause (commit message):** `ensureTargets` (`packages/pipeline/src/compile/open/missions.ts`) put targets nobody wrote in the first district after the start (the player's own warehouse in cannery-row) and, for a ref naming one of a lettered family (`relay_box_a` beside `_b` and `_c`), made copies of A instead of counting the family.
- **Fix:** `31c2077`. A lettered ref becomes its family stem; new targets go where the mission is (`missionPlace`: the stage's place, a landmark its line names, its begin actions, the other stages, the giver); breakables the stage names that already stand there become the targets.
- **Check:** `packages/pipeline/src/compile/open.test.ts`, three tests ending "(#46)". All three fail on the round's base code (run against commit `35da3d6`).
- **Rule:** a target compile adds stands where the mission is, and a lettered ref means its family, never copies of one member.
- **Round C:** (to be replayed)

### #48: Job.changes says what a mission is now, not what was lost; some cuts are not listed
- **Seen in:** ringside-couriers, sky-shepherd, clockwork-mouse, drowned-archive, pumpkin-watch, round A; severity major; area pipeline
- **Symptom:** the creator's change list was empty for The Drowned Archive although the ladder removed every lock and the puzzle, empty for Straw Sentinel although its boss was renamed, and silent in Tick Tock Climb about three characters, both beetles, every jump and hazard section and the boss's softening.
- **Root cause:** `creatorChanges` (`packages/pipeline/src/stages/changes.ts`) compared only checklist results, regions, quests and mission stages between the game as written and the game that ships; it never looked at gates, locked doors, puzzles and other beats, layouts, characters, bosses, enemy behaviours, weapons or the steps of non-mission quests, so the ladder steps open, trim, plain, layouts, softer, bare and spine changed those without a line. The protected-names pass ran inside `build()` (`stages/repair.ts`) before the "authored" spec was taken, so the rename was invisible to the comparison and only counted as an info issue. `changes.ts` had tests only for the cases it named.
- **Fix:** `a34e3a11` (`-gallery` and integration). `stages/changes-lost.ts` adds, from the two specs: each opened lock (one line per lock, door objects and key-door beats on the same way folded in, many locks as one line); per place, the parts it lost, a simpler layout and a smaller size; characters, bosses and enemies cut; a boss made easier; enemies that lost their own moves; a weapon added to a game written without fighting; hidden things shown; quest steps lost or counts lowered (non-mission quests). `build()` records the names the protected-names pass changed (`Built.names`, `namedRenames`), and the list says the boss was renamed without printing the protected name. Not changed here: the mission-stage sentence (what a mission lost rather than its new stages, and the "caught or grown" note on a collect-then-deliver mission) is stream K's, done with #72 on `claude/dazzling-turing-xmvez6-openworld` at `aae9d3e9` (Milestone 2; not on the integration tip `8857f0b1`).
- **Check:** `packages/pipeline/src/stages/changes.test.ts`, "the creator's change list names what the ladder took (issue #48)": the open step's line per lock (regional key and ability gates, open-world tool and flag gates), many locks as one line, a rename line that does not repeat the protected name, trim and layouts per place, a softer boss, plain enemies and an added weapon, the spine's characters and lost quest steps, and no lines for an untouched game. Every case fails on the old `changes.ts` (no line).
- **Rule:** the creator's change list is computed from what the game as written had and the shipped game lacks, for every kind of part a ladder step can change, after every rename.
- **Round C:** (to be replayed)

### #49, #43: A promise of the request is dropped silently: checklist misses relabelled warnings, and the repair arms a "no fighting" game
- **Seen in:** sky-shepherd (sky-shepherd-02, -03), clockwork-mouse (clockwork-mouse-05), hotel-heron (hotel-heron-07), round A; severity major (both); area pipeline (with verify). #43 is stream K's issue; its cause and most of its fix are stream D's #49 work.
- **Symptom:** `verify()` on three shipped games reports `checklist.fail` errors (no fighting; four places and a vertical climb; light for the dark cellar) while the job said "done", and the creator read "Cut to make the game playable: No fighting: Juniper carries only the Shepherd's Crook and never attacks." or "Cut to make the game playable: The climb has 4 stages, ending at the Clock Face.". Woolwind, a "no fighting" open world, shipped with a sword-swinging crook, a defeat stage and a boss (#43).
- **Root cause:** `blocking()` in `packages/pipeline/src/stages/fixes.ts` excludes `checklist.fail`, every repair loop in `stages/repair.ts` skips it, and `finishResult` rewrote the remaining ones to `warn`; `creatorChanges` (`stages/changes.ts`) put the checklist line after "Cut to make the game playable:", a double negative that names the promise, not what the game has. For the no-fighting line the repair itself broke the promise: the skeleton wrote a boss win and a defeat stage for a `combat: none` game (compile also adds "defeat the final boss" to a regional main quest), static verify reported `player.cannot_damage`, and `staticCodeFix` in `repair.ts` answered it with `weaponFix` (`fixes.ts`), turning the "no attack" weapon into a swing. The checklist check could not see it either: `uses_weapon_kind none` in `packages/verify/src/checklist.ts` passed whenever any weapon of kind none was held. The same path armed six stored smoke results of peaceful prompts (paper boat, paper bird, mole: `no_attack` became `melee_swing`). Upstream (stream D, recommended): the brief prompt pushes a boss into every game ("a boss, or a set-piece challenge"). For hotel-heron the lantern's only source, a quest, was cut by static degradation (`degrade`), and only ladder steps re-home promised abilities (`keepPromised` in `stages/tidy.ts`); this part is inferred, since the written game was not stored.
- **Fix:** `90647ec` and `96b6384` (`-controls` and integration). A checklist miss stays an error in the shipped report (`report.ok` follows the verdict, which still does not block on non-core misses). One table, `PROMISE_RULES` in `stages/promises.ts`, says per check kind what repairs it, what breaks it and whether a miss fails the job; only "no fighting" is core. `weaponFix` never arms a game that promised no fighting; `peaceFix` takes the fights out in the static phase (in open worlds too: a boss win becomes the finale's, defeat stages become trips, districts lose hostile spawns, fighting companions become medics, `spawn_enemy` actions go) and is re-applied after model rounds; the sheet's `combat: none` becomes the checklist line in the first build (`withSheetPromises`). A broken core promise at the end fails the job with "You asked for no fighting, and we could not make this game work without a fight. ...". Every other unmet line ships with one plain sentence at the top of `Job.changes`. An ability lost to a static cut is put back in a chest (`keepAbilities`). A ladder step that breaks a line the game kept is logged. The prompt half (`0185d05f`, `-controls` only): a game whose sheet says no fighting gets a `NO_FIGHTING` line in its design axes telling every stage what that rules out (other games' prompts byte-identical). Stream K's `ce3952a` adds no boss stage to a combat-none finale. Still open under #43 (stream K and D): hostile hazards and hunted animals in a peaceful open world, enemies to dodge and `spawn_enemy` in regional rules, police in a city.
- **Check:** fail on the old code: `packages/verify/src/peace.test.ts` "a weapon of kind none does not keep it while the game still has fights"; `packages/pipeline/src/stages/promises.test.ts` "weaponFix never arms a game that promised no fighting", "regional ladder: the game ships without a fight, and the creator is told plainly", "open-world ladder: Woolwind as written ships peaceful, won by its finale" (the shipped Woolwind spec with the crook back to kind none, as the study's trace has the written game), "a rung that breaks a promise the game kept is recorded, and the creator is told what the game has instead" (the study's reconstruction of the four-room climb), "names what the game has instead, never a double negative" (clockwork-mouse reconstruction against the shipped spec); `packages/pipeline/src/stages/tidy.test.ts` updated to the new wording; the prompt half: `the axes of a game with no fighting (study #49)` ("tell every stage what the promise rules out"). Not reproduced end to end: the lantern's loss through static degradation ("the Storm Lantern comes back when a cut took its only source" is a unit test).
- **Rule:** a promise of the request is never dropped silently: a broken core promise (no fighting) fails the job, every other unmet line is told to the creator as what the game has instead, and no repair may break a promise the game kept (`PROMISE_RULES` says what breaks each).
- **Round C:** (to be replayed; round B re-makes all three prompts: configs 04, 05, 08)

### #53: A lost boss fight was answered by cutting every place; the minions were never touched
- **Seen in:** clockwork-mouse, round A; severity major; area pipeline
- **Symptom:** with only a boss fault left, the ladder cut Pendulum Hall, Gear Works and Weight Shaft; the owl went to the floor of every tier and the owlets stayed as they were.
- **Root cause:** `bossFix` (`packages/pipeline/src/stages/fixes.ts`) lowered the boss's own tiers only; rung 3 of `verifyAndRepair` (`packages/pipeline/src/stages/repair.ts`) ran one fixed list whatever the failing class, with trim, open and layouts before the one fight step and the spine after it.
- **Fix:** `44e86bbf` (`-difficulty` at `fa5be1e4`, Milestone 2, not in Milestone 1): `bossFix` softens the boss's own summons by a tier; `summonFix` drops a summon from crowded phases from the second boss round (`bossRound`); for a boss-only failure rung 3 runs softer and summons first (`bossFirst`). Not done: keeping the region's flyers out of the boss room, and the place cuts that still follow the fight steps when those do not pass (stream L's part).
- **Check:** `packages/pipeline/src/stages/fixes.test.ts`, "a lost or too-hard boss is answered at the fight" (the minion was untouched and trim came first before).
- **Rule:** a boss-class failure is answered at the fight (the boss, then its summons) before any place is cut.
- **Round C:** (to be replayed: round B config 05)

### #55: The picker lets role and one shared word beat the look tags: kobold police, a loaf for a crate
- **Seen in:** ringside-couriers, cannery-row, sky-shepherd, clockwork-mouse, hotel-heron, drowned-archive, pumpkin-watch, round A; severity major; area pipeline
- **Symptom:** cast, enemies and items drawn as other things while better pictures sat in the shortlists: a 1930s patrolman as a kobold miner, a detective as a green alien, a boss in a white suit as a molten golem, a revolver as a wooden sword, a liquor crate as a rye loaf, storm clouds as a wolf and a bird.
- **Root cause:** `rankPool` (`packages/pipeline/src/assets/offline.ts`) ranks by text relevance plus role bonuses (+4 for the first preferred role), and `resolveNeeds` held only the cast's species (`figure.ts`) and animal enemies to their look; nothing read what the look says the thing is (its head noun), so an archetype role or one shared word ("rye", "straw hat", "chaser") decided, and the group rule then swapped the best pick for any unused asset within 75% of it, whatever it was. The "poor" flag (text under 2) is informational and many wrong picks scored above it, so nothing reported them.
- **Fix:** `daffa93d` (`-art` only; the stream's worker commits `73dd45f`, `de7a488` are not on a pushed branch). `kind.ts` (new) reads what each entity slot asks for: the figure (species, sex, age) of every body, the head noun of the look and of an object's name against kinds of object and person (crate, revolver, cloud, cop, taxi...), the vehicle kind role. `resolveNeeds` ranks only assets of that kind while any exists (`ofKind`); inside the kind the look's words lead (archetype roles count half, the look's nouns in the asset's name count); a pick of another kind is returned flagged `kindMismatch` and poor. `figure.ts` knows trades, titles and many more species, and reads a creature after a trade ("archivist spirit").
- **Check:** `packages/pipeline/src/assets/study-a.test.ts`, describe "#55" (seven tests over the study's own bundles: police are police, the white-suited boss, item kinds, the inspector and the glove, the golem, the crow and the scarecrow flag, the owlet, Rain Courier's icons, Woolwind's clouds); `kind.test.ts`. All but the golem test fail on the picker before the change (the golem was already fixed earlier the same day).
- **Rule:** every entity slot is held to the kind its look names; a pick of another kind is returned flagged (`kindMismatch`, poor), never passed as a match.
- **Round C:** (to be replayed)

### #56: The small asset-match model overrules a much better offline match and clears the poor-match flag
- **Seen in:** cannery-row, sky-shepherd, round A; severity major; area pipeline
- **Symptom:** Woolwind's thistle hopper drawn as a purple space blob although the moss slime scored 11.2 against 1.3; the model rated the molten golem "ok" for a man in a white suit, which cleared the poor flag, so no sprite was made with an image left in the allowance.
- **Root cause:** `AssetJob.matchEntities` (`packages/pipeline/src/assets/resolve.ts`) took the model's choice from the shortlist whatever the score gap and replaced the offline fit with the model's (`fit: mp.fit`); only species and sex of the cast were checked, and `generateSprites` reads that fit.
- **Fix:** `daffa93d` (`-art` only; the stream names worker commit `a2e3b12`). The model's choice is refused when it scores under 60% of the offline pick (`MODEL_MARGIN`), when it is another kind than the look names while the offline pick is of it, or another species or sex; what is drawn is judged again from the look (`judgePick`), so the model's "ok" never clears an offline poor or wrong-kind flag. Picks carry the new fit `wrong_kind` with the `kindMismatch` reason, and `needsSprite` treats it like poor. `reference.ts` never lets a proven asset of another kind take a slot.
- **Check:** `study-a.test.ts`, describe "#56", with a stubbed match model (`FakeModels` answers): "never takes a shortlisted asset that scores far below the offline pick" and "the model's "ok" keeps a wrong-kind slot flagged, so its sprite is still made" fail on the old code.
- **Rule:** the match model may choose only within a margin of the offline pick and of the same kind, species and sex, and can never clear an offline poor or wrong-kind verdict.
- **Round C:** (to be replayed)

### #57: Wrong species, sex or style: a goat as a king, Mrs. Oduya bearded, chibi beside realistic
- **Seen in:** ringside-couriers, cannery-row, sky-shepherd, hotel-heron, drowned-archive, round A; severity major; area pipeline
- **Symptom:** a sky-goat drawn as a crowned king, Mrs. Oduya as a bearded fisherman, human scribes as a frog and a squirrel, Pell ("he") and Dr. Pell as the librarian woman, Pim ("her") as an old bearded man, a debt collector as a businesswoman; chibi and adult-proportioned people in one cast.
- **Root cause:** `figure.ts` read species and sex only from words it knew in the look tags ("scribe", "jeweller", "goat", "lamb" were unknown; "Mrs.", "Dr." and pronouns were not read), and catalogue names such as "Scholar Dragon" or "Badger Postmistress" read as people; a slot with no species word could take any asset, and nothing compared proportions across a cast.
- **Fix:** `daffa93d` (`-art` only; worker commits `73dd45f`, `de7a488`). `figure.ts`: trades, more species, an age check, catalogue names read creature-first, women's dress and hair cues; `slots.ts` gives each named character the titles of its name (`titleWords`) and the sex its own text gives it (`pronounSex`); `kind.ts` `styleOf` tells chibi people from adult casts, and `resolveNeeds` keeps the hero's proportion where an alternative of it matches about as well. A character the library cannot draw (a sky-goat) is flagged `kindMismatch`, never given a person.
- **Check:** `study-a.test.ts`, describe "#57" (titles and pronouns, animal versus person, sex, one proportion per cast) and `kind.test.ts` "figure"; each fails on the old code.
- **Rule:** a character's species, sex and title are read from its own name and text, an animal is never drawn as a person, and a cast keeps one proportion where the library allows.
- **Round C:** (to be replayed)

### #59: The tile set follows the wrong biome: a castle for a clock and a hotel, city props on a farm
- **Seen in:** clockwork-mouse, hotel-heron, sky-shepherd, round A; severity major; area pipeline
- **Symptom:** the inside of a grandfather clock was an outdoor castle (battlements, banners, a cannon, a knight's helmet); a hotel lobby was battlement walls, cannons and helmets, its cellar a bone chest, portal and pressure plate; Woolwind's fields and woods had city roofs and pavement.
- **Root cause:** every world slot drew from the biome id the model chose, and the only theme rules (`themeArtBiome` in `packages/pipeline/src/assets/slots.ts`) were haunted woods and a neon city: no rule read that a `castle` region named "Clock Face" is a machine or that a game about hotel guests is indoors. Landmarks ranked mechanic art (`obj_*`) as scenery, so "Cake Shelf" became a pressure plate. Open-world street terrain for a biome with none of its own fell through to whatever roof ranked first, the city's. Nothing compared the art set with the game's words, so no check could fail.
- **Fix:** `00a7b0e7` (`-art` only; tests `536ce3eb`, more `0d32a0a4`; art `cb3740dc`: hotel lobby, clock interior). `THEME_RULES` (one line per rule) and `themeObjectFamily` in `slots.ts`: clock and machine words draw the `factory` set, hotel and manor words the `library` set and wood objects in their cellars (`refineObjectFamily` in `open.ts`); street parts fall back to the `village` set before any other (`openNeeds`, `refineWorldNeeds`); landmarks and decor leave out object art and a named landmark is the thing from its place's set (`rank` in `offline.ts`). Not done (stream I): generated landmarks reach the resolver without a biome (needs worldgen).
- **Check:** `packages/pipeline/src/assets/study-a-world.test.ts` > "#59": Tick Tock Climb's castle slots carry the `factory` biome and no landmark is a battlement wall; Pearls in the Snow draws the library backdrop, no castle cannon or helmet, no object art as a landmark or prop, no crypt-family object in the cellar; Woolwind has no city or downtown terrain and no modern set piece; the rules stay silent on every fixture. All fail on the old resolver.
- **Rule:** a place's art set follows what the place is (its name and the game's words), not only the biome id the model chose; scenery never uses mechanic art.
- **Round C:** (to be replayed)

### #60: Object art comes only from the mechanic's role: a bookcase is a stone block, pumpkins obelisks
- **Seen in:** drowned-archive, pumpkin-watch, round A; severity major; area pipeline
- **Symptom:** Straw Sentinel's Lantern Pumpkins (pylons) were stone obelisks with a blue crystal; The Drowned Archive's Heavy Bookcase (push block) a stone block.
- **Root cause:** an `object:<id>` slot ranked only assets with the object's role (`role: o.type` in `entitySlots`), so no prop could ever stand in for a named object, however plainly the library had the thing.
- **Fix:** `00a7b0e7` (`-art` only). Objects of a type whose one look is all a player sees (`NAMEABLE` in `slots.ts`: pylon, breakable, push block) carry the nouns of their name (`headNouns` in `shots.ts`); `rank` in `offline.ts` draws them from props that are that thing and that the renderers can draw there (`standsInFor`). Stateful objects (chest, door, switch, plate, checkpoint, torch, laser gate) keep their role art. The bookcase stays a push block (the library's bookcases would be squashed); `cb3740dc` adds a bookcase on rollers to the library.
- **Check:** `study-a-world.test.ts` > "#60": the three lantern pumpkins resolve to a standing pumpkin prop and the apple crate to an apple crate (fails on the old resolver); the bookcase is never a squashed shelf; every stateful object keeps frames beyond `idle`.
- **Rule:** an object whose look is all a player sees is drawn as the thing its name says when the library has it and the renderer can draw it; objects whose state is the mechanic keep their role art.
- **Round C:** (to be replayed)

### #61: Image allowance unused or spent on minor sprites while the hero or boss has no fitting picture
- **Seen in:** cannery-row, sky-shepherd, clockwork-mouse, drowned-archive, pumpkin-watch, round A; severity major; area pipeline
- **Symptom:** Fog and Rye's final boss was a molten golem with one of four images unused; Woolwind made no entity image at all; The Drowned Archive spent its sprite on a minor enemy while the hero was a modern courier; Straw Sentinel spent it on the boss while the scarecrow hero was a farm girl.
- **Root cause:** `AssetJob.generateSprites` (`packages/pipeline/src/assets/resolve.ts`) made custom sprites only for slots with `genPriority` > 0 (the hero, bosses, three signature enemies) and only when the pick's fit was "poor" or "none". Nothing checked whether the picked asset was the right kind of thing, so a scarecrow drawn as a farm girl or a man in a white suit drawn as a golem had a decent text score and was "ok". And `matchEntities` writes the matching model's `fit` over the offline flag (`fit: mp.fit`), so the model's "ok" cleared an offline "poor". No test or verify code compared the hero's and the final boss's picture with what the spec says they are before the allowance was spent or left unused.
- **Fix:** `43b344bd` (`-visuals` only). `spriteQueue` (`packages/pipeline/src/assets/spend.ts`) ranks the candidates by how central the slot is (`genPriority`: hero, final boss, other bosses, signature enemies), then by how wrong the pick is: unresolved, wrong kind (`wrongKind` in `packages/pipeline/src/visuals/kind.ts`, which reads the picked asset itself and so cannot be cleared by the model's fit), poor. `generateSprites` spends the whole allowance down that list.
- **Check:** `packages/pipeline/src/assets/spend.test.ts`, "custom sprites by how central and how wrong (#61)": "a straw scarecrow hero the library can only draw as a person is generated first" and "an unused image goes to a final boss the match model rated a fit but that is the wrong kind of thing"; both fail on the code before 43b344b.
- **Rule:** the image allowance is spent in full, first on the most central slot whose pick is unresolved, the wrong kind or poor, judged from the picked asset itself.
- **Round C:** (to be replayed)

### #62: One character, two looks: the NPC and the boss form are drawn as different characters
- **Seen in:** ringside-couriers, cannery-row, sky-shepherd, round A; severity major; area pipeline
- **Symptom:** Rain Courier's Governor Calder is a chibi scientist to talk to and a generated paladin to fight; Fog and Rye's Victor Krall is a chibi mechanic and a molten golem; Woolwind's Rumble is a ghost lady and a horned shadow lord.
- **Root cause:** `entitySlots` (`packages/pipeline/src/assets/slots.ts`) made `npc:<id>` and `boss:<id>` two independent slots even when `npcs[i].id === bosses[j].id` (or the names agree). The offline picker, the matching model and the custom-sprite queue each chose them separately, and a boss sprite generated for the game was never reused for the NPC. The only link between slots was `sameAs` for portraits. The visual plan's "one look" check (`kindContext().sameCharacter` in `visuals/kind.ts`) reported it after the fact but nothing acted on it, and no resolve test had a character in two slots.
- **Fix:** `be433c0` (`-visuals` only). The NPC slot of a character who is also a boss follows the boss slot (`sameAs: boss:<id>`, a post-pass `followBoss` in `entitySlots`); `AssetJob.finish` (`followBoss` in `resolve.ts`) gives the NPC and its portrait the boss's final asset, generated or from the library, with its hue, and a slot `scale` that draws it at person height (`personScale`). The visual plan's late sprites do the same (`visuals/act.ts`). Slots a revision kept stay as they were.
- **Check:** `packages/pipeline/src/assets/twins.test.ts`, "a character who is an NPC and a boss has one look (#62)": the study's three characters (by id and by name, on a city and a regional fixture, with and without a generated boss sprite) resolve both slots to the same asset id and URL, the portrait follows, and the NPC carries the person scale; with `STUDY_DIR` set it also runs the three study bundles' full specs. All nine cases fail on the code before the fix.
- **Rule:** one character has one look: every slot of a character (NPC, boss, portrait) follows the most prominent one.
- **Round C:** (to be replayed)

### #63: The title card copies a wrong player sprite: goggles on the inspector, a girl for the scarecrow
- **Seen in:** hotel-heron, drowned-archive, pumpkin-watch, round A; severity major; area pipeline
- **Symptom:** Pearls in the Snow's inspector wears an aviator's goggles and holds a wrench; The Drowned Archive's librarian wears the courier's red jacket and cap; Straw Sentinel's card shows a farm girl defending pumpkins against scarecrows, though the hero is the scarecrow.
- **Root cause:** `AssetJob.titleHeroFor` (`packages/pipeline/src/assets/resolve.ts`) told the title card to "draw the hero as this character" (`heroLine`) whenever the offline pick for the hero's look tags was not "poor" on text score. Text score counts shared words, and nothing checked kind or whether the asset is what the tags name. Then `pinTitleHero` forced the hero slot onto that character whenever species and sex fit, and turned a "poor" fit into "ok", so the game agreed with the wrong card. Nothing compared the card's reference with the player's look tags.
- **Fix:** `009a0ff` (`-visuals` only). The card's hero reference is a library character only when `cardHeroMismatch` (`packages/pipeline/src/assets/cardhero.ts`) passes: the right kind (`wrongKind`), the same species and sex (`fitsFigure`), and the asset names the head noun of the look tags. Otherwise the prompt has no "Draw the hero as" line and the card is drawn from the look tags, which is what the hero's custom sprite is drawn from. `pinTitleHero` never pins a character that fails that check, and never upgrades a "poor" pick to "ok".
- **Check:** `packages/pipeline/src/assets/titlecard.test.ts`, "the title card copies no wrong hero sprite (#63)": for the three study heroes the card prompt does not contain the copied sprite's `heroLine`, and `pinTitleHero` refuses a wrong-kind hero and keeps a poor fit poor. These four cases fail on the code before the fix.
- **Rule:** the title card copies a library hero only when it is the right kind, species and sex and names the look's head noun; otherwise card and sprite are drawn from the same look tags.
- **Round C:** (to be replayed)

### #65: The text pass cuts sentences at "Mr.": goal "Decide what to do.", "You named Mr. Case closed."
- **Seen in:** hotel-heron, round A; severity major; area pipeline
- **Symptom:** Pearls in the Snow's goal became "Decide what to do.", the quest title "Find the Ledger Page at the Room of Mr.", the win text "You accused Mr. Mrs. Hale can finally sleep, and the hotel is safe." and the end card "You named Mr. Case closed."
- **Root cause:** five copies of a naive splitter, `t.split(/(?<=[.!?])\s+/)`, in `packages/pipeline/src/text/stale.ts` (`dropStale`), `text/final.ts`, `text/templates.ts` (`trimToSentences`, `itemEffect`), `stages/consistency.ts` and `packages/verify/src/text.ts` (plus a third shape in `verify/src/open/consistency.ts` and `openings.ts`) ended a sentence after every full stop, so dropping the sentence that named a lost item took the name after "Mr." with it. `clip()` in `packages/pipeline/src/util/text.ts` cut at the last space and could end on "Mr." or "of"; `goalTemplate` turned a closing `choice` stage into "Decide what to do" with no object. `plainTextIssues` checks length, filler and verbs, not cut sentences, so nothing caught it.
- **Fix:** `89ef369d` (`-regional` only). One shared splitter and clipper in `@gen/spec` (`packages/spec/src/sentences.ts`: `splitSentences`, `firstSentence`, `clipText`, `endsCutOff`; additive) that knows titles, soft abbreviations, initials, decimals and ellipses before lower case; every splitter site above uses it; `clip` delegates to `clipText` and drops trailing titles, articles and prepositions; `questTitleTemplate` drops the place rather than cut it; a choice step names the person you choose with and `goalTemplate` leads with the last real task before a closing choice.
- **Check:** `packages/spec/src/sentences.test.ts` ("does not end a sentence at a title (hotel-heron, #65)", "never ends a clipped quest title on a title or a preposition") and `packages/pipeline/src/text/sentences.test.ts` (dropStale on the win text, the hotel bundle's goal and quest title templates); all fail on the old splitter, `clip` and `goalTemplate`.
- **Rule:** every place that splits or clips text uses the one shared splitter in `@gen/spec`, which knows titles and abbreviations; no package keeps its own.
- **Round C:** (to be replayed)

### #66: Rooms a story beat should unlock are open from the start: rule-opened doors have no gate
- **Seen in:** hotel-heron, round A; severity major; area pipeline
- **Symptom:** "each caught lie unlocks a new room", but Lady Vane's and Mr. Finch's doors open with one key press from the start, and they stand in the middle of their rooms on a through corridor.
- **Root cause:** rules `vane_lie_broken` and `fake_pearl_proof` `open` `vane_room_door` and `finch_room_door` on story stages, but nothing gives a door that the story opens a gate; a gateless door is the player's to open (`OBJECT_IMPLS.door`, `packages/sim/src/objects/index.ts`). The progression solver sees no gate, so nothing is out of order. The placement follows from the same cause: `packages/worldgen/src/hosts.ts` gives only a gated door a chokepoint of its own; a gateless one is put at its landmark like any prop, which is the middle of a room.
- **Fix:** `be7e9deb` and `04c973bf` (`-regional` only). Compile repair `packages/pipeline/src/compile/storydoors.ts` (`gateStoryDoors`, regional games): a door that a rule, a quest stage, a quest reward or a conversation `open`s and that has no gate gets a flag gate on `<door>_opened`, set by a `set_flag` placed next to the `open`. With the gate, worldgen places it as a blocking door. New static warning `object.story_door_ungated` (`packages/verify/src/storydoors.ts`) for a stored spec that still has one.
- **Check:** `packages/pipeline/src/compile/storydoors.test.ts` on the shipped hotel-heron spec: verify finds the two ungated story doors, the repair gates both on a flag their rule sets, and the game gets no new static error; the mutation case for `object.story_door_ungated`.
- **Rule:** a door the story opens is gated on a flag the opening sets, so it is shut until the story opens it.
- **Round C:** (to be replayed)

### #67: The ladder's "Opening locked ways" removes every lock and puzzle, leaving keys to nothing
- **Seen in:** drowned-archive, round A; severity major; area pipeline
- **Symptom:** "push bookcases onto floor plates, find brass keys": after the ladder no door takes a key, six chests still hold Brass and Vault Keys, the one plate opens a door that opens by hand, and the text still promises the locks.
- **Root cause:** `openFix` (`packages/pipeline/src/stages/fixes.ts`) is the only lock rung of the regional ladder (`verifyAndRepair`, `stages/repair.ts`) and opens every non-boss gate of the game and cuts every key-door and puzzle beat, whatever region the failure named; nothing removed what a lock left (keys are placed by treasure beats, chests and gifts that no gate reads any more; a plate's rule `open`s a door that no longer has a gate). `item.key_unused` is a warning, and the checklist's "keys" line is `has_item_kind key`, which a key to nothing passes.
- **Fix:** `deb50e4e` (`-regional` only). `stages/locks.ts` (new): `openRegionsFix(ids)`, a narrow rung before `open`, opens only the gates into, out of and inside the regions the blocking issues and the bots' `stuck` areas name; `deadLocks(spec, before)` removes a key nothing names any more and a plate whose rules only open doors that lost their lock, run by `open`, the narrow open and after every step (`tidyAfterCut`). Locks join the core of the request (`stages/core.ts`, `core.locks`) when a checklist line names keys or locks and the game has key gates. `creatorChanges` says which locks opened and which keys went.
- **Check:** `packages/pipeline/src/stages/locks.test.ts`: the narrow open on Emberwake opens only pinewood's gate and leaves the Summit Gate and its key door; after `open` or `spine` (with the tidy) on Emberwake and Lanternfox every key left is still asked for and no line names a removed key; the plate test; the Job.changes lines; full `open` loses the lock core while the narrow one keeps it.
- **Rule:** the ladder opens only the locks the failure names, takes away what a lock leaves (keys, plates, lines), and keeps the locks the request names as part of its core.
- **Round C:** (to be replayed; round B config 06 re-makes the prompt)

### #69: Nothing to defend in a defend-the-field game: nothing attacks the pumpkins, no way to lose
- **Seen in:** pumpkin-watch, round A; severity major; area pipeline
- **Symptom:** "Defend a pumpkin field through one long night": the three Lantern Pumpkins sit in the yard outside the arena, nothing attacks them, no stage asks to defend them, a death respawns and the game cannot be lost.
- **Root cause:** The model wrote the pumpkins as pylon objects and their fall as a scripted toast, but no objective used them; nothing in compile turns "guard the X" into a `defend` stage, and the arena layout (`packages/worldgen/src/top/arena.ts`) places objects as calm beats in the yard, away from the waves. Verify's `quest.defend_unthreatened` looks at defend stages only, and the checklist had no line for the defence.
- **Fix:** part, `4d879ed9` (`-regional` only): verify warning `quest.unguarded` (`packages/verify/src/waves.ts`): the goal, tagline, twist or loop says guard/defend/protect/keep safe, pylons exist, and no defend stage names one. No compile repair yet: the engine's defend stage restarts when its target falls (`defendFalls` in `packages/sim/src/logic/defend.ts`) rather than losing the game, counts seconds under attack rather than waves, names one object, wave enemies come for the player rather than the pylons, and the arena puts objects in the yard. Stays open for the game to be losable by losing the pumpkins.
- **Check:** `packages/verify/src/waves-study.test.ts` ("quest.unguarded"), mutation case "a defend game with nothing to defend".
- **Rule:** (part) a game whose text promises a defence of objects and has no defend stage on them is reported; the rule that such a game can be lost is not built yet.
- **Round C:** (to be replayed)

### #72, #48 (K's part): Text and the change list still describe stages the ladder removed: "Chase Roan's hauler and wreck it"
- **Seen in:** ringside-couriers, sky-shepherd, round A; severity minor (#72), major (#48); area pipeline
- **Symptom:** after the ladder turned Rain Courier's chases into drives, the mission text still said "Chase Roan's hauler and wreck it", and the creator's change list gave the mission's new stages, not what it lost.
- **Root cause:** `creatorChanges` described a mission by its stages after the ladder and never compared each objective with the one it replaced (stream K's design item 4; F's #48 entry leaves this sentence to K).
- **Fix:** on `claude/dazzling-turing-xmvez6-openworld` at `aae9d3e9` (Milestone 2; not on the integration tip `8857f0b1`): `f31f86e1`, merged with stream D's and the gallery's changes in `4e6b9232` (`packages/pipeline/src/stages/changes-missions.ts`): one plain sentence per loss from the objective before and after ("The chase in X became a drive to Y: the playtest could not catch the Z.", "X lost its time limit.", "The stealth step in X was removed.", a lock replaced by a mission gate).
- **Check:** `packages/pipeline/src/stages/changes.test.ts`, 18 cases with exact sentences.
- **Rule:** every loss a ladder step makes to a mission is told to the creator in one plain sentence, from the objective before and after.
- **Round C:** (to be replayed: round B config 01)

### #73: The boss is fought under "Clear the guards"; his own stage passes at once, his taunt after death
- **Seen in:** ringside-couriers, cannery-row, round A; severity minor; area pipeline (fixed in the sim)
- **Symptom:** both finales' bosses were fought and killed under a "clear" stage; the boss's own stage then passed at once and his taunt played after his death.
- **Root cause (stream K):** `regionCleared` (`packages/sim/src/logic/quests.ts`) and `districtCleared` (`open/core/district.ts`) count every enemy and boss, and the call queue treated only NPC entities as dead.
- **Fix:** on `claude/dazzling-turing-xmvez6-openworld` at `aae9d3e9` (Milestone 2; not on the integration tip `8857f0b1`): `c847f6f7`, `9347b152` (in a mission a clear stage spares a boss, and his summons, that a later stage of the same mission fights; a begin call queued in the tick its mission ends is dropped; a boss who is down does not call).
- **Check:** `packages/sim/src/open/missions/finale.test.ts`, 8 tests, each fails with the source reverted.
- **Rule:** a clear stage never takes the boss a later stage of the same mission fights, and a dead speaker never calls.
- **Round C:** (to be replayed: round B configs 01, 02)
### #76: Mission lines name a different place than the target: "Find 3 Wool Tufts at Storm Crown"
- **Seen in:** sky-shepherd, cannery-row, ringside-couriers, round A; severity minor; area pipeline
- **Symptom:** model stage lines sent the player to one place while the guide and the target were elsewhere ("Find 3 Wool Tufts at Storm Crown", tufts at the Great Windmill; "Talk to Rook at the Long Rope Bridge", Rook at the Petal Shrine; "Talk to Old Moss at the Moss Shrine", he is in the Hermit's Hut); the engine said "Earn 400 more dollars with Night Fares at Night Fares in Fishtown".
- **Root cause:** `reconcileQuests` (`packages/pipeline/src/text/final.ts`) rebuilds a stage line only when its stage changed, sets an unkept condition or names a stray item; a line whose place was wrong from the start, or became wrong when compile or the ladder placed the target elsewhere, kept the model's place. `plainTextIssues` checks form, not truth against the world. The city guide (`packages/sim/src/open/city/guide.ts`, `todo.ts`) wrote "<job> at <place>" even when the job is named for its place.
- **Fix:** `strayPlaces` (`packages/verify/src/open/stageplace.ts`): a landmark or district a mission's stage line names must be one the stage is about (its refs, the people and things it names and where they stand, where its actions spawn, a job's or property's place, the districts its foes, bosses and items come from; for a person or a place exactly that landmark, for things spread over a district that district). `reconcileQuests` rebuilds such a line from the stage (the engine's own phrasing). The guide and the to-do list name a job named for its place once.
- **Check:** verify `text.stray_place` (warning, like `text.stray_item`, because the text pass repairs it; mutation case in `open/mutations.test.ts`; fires on Woolwind's tufts, Rook and Old Moss lines, one Fog and Rye line and one Rain Courier line, none on the reference games). `packages/pipeline/src/text/final.test.ts`, "a stage line naming a place the stage does not send the player to ...". `packages/sim/src/open/city/city.test.ts`, "the way to earn a price names a job named for its place once".
- **Rule:** a stage line names the place the engine points at, or none.
- **Not done:** dialogue lines and mission descriptions are not checked for places; the offer card's district (worded before the stage's spawns exist) is unchanged; discover stages are not checked (their finds are anywhere).
- **Round C:** (to be replayed)

### #77: "Yard Courier" promises Patch Kit deliveries and sends the player to drive taxi fares
- **Seen in:** ringside-couriers, round A; severity minor; area pipeline
- **Symptom:** "Finish 2 deliveries from Gutter Crew Camp"; the engine sent the player to Cab Rank for two Night Fares taxi rides.
- **Root cause:** the model wrote the job stage with an empty ref; the flesh settle (`settleStages` in `compile/open/flesh/settle.ts`) keeps an empty ref as "any job", and the sim then takes the first job of the game. Nothing compared the stage's words with the job it runs; an empty ref was valid in verify.
- **Fix:** `resolveJobRefs` (`compile/open/flesh/jobref.ts`, called before `settleFlesh`): a mission's job stage with no job runs the job its words name (its kind in the stage line first, "deliveries" is courier; then its kind or name in the mission's text; then its place; with no fit, the first job), and a line that does not name that job is written from it ("Finish 2 runs for Parcel Run").
- **Check:** verify `city.job_unnamed` (error, `packages/verify/src/open/city.ts`; mutation case in `open/mutations.test.ts`; fires on the Rain Courier bundle). Compile test `packages/pipeline/src/compile/open/flesh/jobref.test.ts` (fails on the old compile: the ref stays empty).
- **Rule:** a mission stage names the job it runs; "any job" is never what a mission means.
- **Not done:** a job the line names at a place where the game has none (a courier job at Gutter Crew Camp) is not added; the mission's description keeps its own words.
- **Round C:** (to be replayed)

### #78: A mission opens with a timed "Drive to the Signal Tower" given at the Signal Tower
- **Seen in:** ringside-couriers, round A; severity minor; area pipeline
- **Symptom:** Word from the Tower, offered by Tock at the Signal Tower, opened with a timed "Drive to the Signal Tower" the player met by accepting.
- **Root cause (commit message):** the model wrote a first drive to the giver's own place, and nothing in open-world compile dropped a first stage the player meets by accepting the mission.
- **Fix:** `4a4f4ac` (stream K's worker hash; on the integration branch the commit is `04024933`) (`dropRouteToGiver` in `compile/open/sense.ts`) and `10cfcfa`, `ee68769` (the same for a first reach; a call the dropped stage made rides along with the new first stage).
- **Check:** `packages/pipeline/src/compile/open.test.ts`, "a first stage that goes where the mission is offered is dropped (#78)" and "a first stage that reaches the place the mission is taken at is dropped (the player is there)". Both fail on base code.
- **Rule:** a mission does not open by going where it is offered.
- **Round C:** (to be replayed)

### #79: Two places called "Drip Loft" 33 tiles apart: bought at one, lived in at the other
- **Seen in:** ringside-couriers, round A; severity minor; area pipeline
- **Symptom:** Rain Courier's story bought the Drip Loft (the home) at a second landmark of the same name 33 tiles away.
- **Root cause (commit message):** `placeFor` in `compile/open/flesh/build.ts` refused the home as a place to buy and made a new landmark, and the id dedupe added `_2`.
- **Fix:** `2e2eae3` (stream K's worker hash; on the integration branch `cb74679b`). A place to buy that is the home is the home; a same-named landmark in the district is reused; `settlePlaceNames` renames what is left.
- **Check:** `packages/pipeline/src/compile/open.test.ts`, "a place to buy that is the home is bought at the home's door; two places never share a name (#79)". Fails on base code.
- **Rule:** one place, one name.
- **Round C:** (to be replayed)

### #80: Companions join before the story frees or meets them: Tommy, Krall's prisoner until act 3, joins in act 1
- **Seen in:** cannery-row, round A; severity minor; area pipeline
- **Symptom:** Tommy Shea and Sal Moreno both joined as companions after the first story mission, although Tommy is freed in act 3 and Sal first met in act 2; the Moreno Crew's members were Krall gunmen and bruisers.
- **Root cause:** the streets/wild fill stage writes companions and factions beside the story, and compile (`buildFlesh`, `compile/open/flesh/build.ts`) only checks that a companion's `after` names a mission; nothing compared it with the missions that meet that person, or a faction's members with another faction's.
- **Fix:** `settleCompanionTiming` and `settleFactionMembers` (`compile/open/flesh/cast.ts`, after `settleFlesh`): a companion's `after` moves to the first story mission they give or that talks to or escorts them when it comes later in the chain; an enemy kind two factions list stays with the hostile one (gang, then law) and leaves the other.
- **Check:** verify `open.companion_early` and `open.faction_shared_member` (errors, `packages/verify/src/open/cast.ts`; mutation cases in `open/mutations.test.ts`; both fire on the Fog and Rye bundle). Compile test `packages/pipeline/src/compile/open/flesh/cast.test.ts`.
- **Rule:** a companion joins once the story has met or freed them; one kind of enemy belongs to one faction.
- **Not done:** a crew left with no members is not given new ones (its people stay NPCs).
- **Round C:** (to be replayed)

### #81: The Cannery Key sits in a strongbox reachable two missions before the mission that hands it out
- **Seen in:** cannery-row, round A; severity minor; area pipeline
- **Symptom:** the Cannery Key, which "Top of the Smokestack" hands out near the end, also lay in the Depot Strongbox of the Tar Yards Depot, open during "Smoke at the Depot", two missions earlier.
- **Root cause:** objects are written beside the story, and compile checks only that a key opens something (`sealFinale`, `compile/open/seals.ts`) and that the story can get it; the mission plan proves a winning path exists, not that a key cannot be had early. No check compared a gate item's sources with the story mission that hands it out.
- **Fix:** `settleKeySources` (`compile/open/keysource.ts`, after `settleFlesh`): an object holding an item a gate asks for that a story mission hands out is shut until that mission is done (a quest gate: it still opens, later); a shop stops selling it and an enemy stops dropping it.
- **Check:** verify `open.key_early` (error, `packages/verify/src/open/keys.ts`; mutation case in `open/mutations.test.ts`; fires on the Fog and Rye bundle at the strongbox). Compile test `packages/pipeline/src/compile/open/keysource.test.ts`.
- **Rule:** a key the story hands out has no source before the mission that hands it out.
- **Not done:** a recipe that makes such a key early is not checked.
- **Round C:** (to be replayed)

### #82: "Tame your first sky-goat" tames a Cloud Sheep, and the player already owns the goat
- **Seen in:** sky-shepherd, round A; severity minor; area pipeline
- **Symptom:** "A Goat Named Barley" asked to "Tame an animal"; the engine picked a Cloud Sheep; the reward was the mount Bramble, which the player had from the start, while the Wild Sky-Goat that tames into Bramble was never asked for.
- **Root cause:** the flesh settle (`settleStages`, `compile/open/flesh/settle.ts`) keeps an empty tame ref as "any tamable animal" and never reads the mission's words or reward; `openBlock` keeps `open.startVehicle` even when a story mission gives that same vehicle. Nothing checked either.
- **Fix:** `resolveTameRefs` (`compile/open/flesh/tameref.ts`, called before `settleFlesh`): an empty tame ref names the steed whose mount the mission gives, else the tamable animal the mission's words name, and the line names it ("Tame the Wild Pony"); a start vehicle a story mission gives (as a reward or by its tame stage) is removed unless a mission before that one needs a vehicle.
- **Check:** `packages/pipeline/src/compile/open/flesh/tameref.test.ts` (Woolwind's shape on the survival reference game: the steed is tamed and the start mount removed; a goat named in the text; a start vehicle needed earlier stays; the reference games compile without these repairs).
- **Rule:** a tame stage names the animal its mission is about, and the player never holds before a mission what the mission gives.
- **Not done:** "Buy a Clover Bundle there" while Tamsin gives it free, and "ride Barley" naming an NPC, are text the pass does not check.
- **Round C:** (to be replayed)

### #83: A collect stage asks for the currency the player holds by the hundred, so it passes at once
- **Seen in:** sky-shepherd, round A; severity minor; area pipeline
- **Symptom:** "Find 3 Wool Tufts" in a game paid in Wool Tufts passed in its first tick.
- **Root cause (commit message):** the sim's collect counts what is held, and the model asked for the currency (or a starting item held in plenty) as a collect stage.
- **Fix:** `7caa382` (`settleHeldCollects`): such a stage is dropped; a mission left with nothing becomes a talk with its giver; a reward a stage already gave is not given twice. Not done: a collect counted from when the stage begins for items the player may have used up (a sim rule; with the stage rule of #39 such a stage is at least reported as unplayed and dropped by the ladder).
- **Check:** `packages/pipeline/src/compile/open.test.ts`, "a collect stage of the currency, or of a starting item never lost, is dropped; a reward a stage gave is not given twice (#83)". Fails on base code.
- **Rule:** a collect stage met before it begins is dropped.
- **Round C:** (to be replayed)

### #84: "Ring the 3 Calm Bells" is one bell pressed three times; the other two bells are never needed
- **Seen in:** sky-shepherd, round A; severity minor; area pipeline
- **Symptom:** the finale's "Ring the 3 Calm Bells" counted three presses of `calm_bell_a`; the other two bells were never needed.
- **Root cause (commit message):** the model wrote `activate calm_bell_a x3` on a switch, which the sim counts as three uses of one bell.
- **Fix:** `089b1b4` (`splitSiblingActivates`): one stage per lettered sibling, in order.
- **Check:** `packages/pipeline/src/compile/open.test.ts`, "an activate stage asking for n uses of one of a lettered family asks for each sibling once (#84)". Fails on base code.
- **Rule:** an activate of one of a lettered family asks for each sibling once.
- **Round C:** (to be replayed)

### #87: Vehicles: an unused picture beats the right kind; siren cars never get police art
- **Seen in:** ringside-couriers, round A; severity minor; area pipeline
- **Symptom:** the second hover-bike drawn as a hover car, the cargo truck as a pickup, both law cars as a muscle car and a sports coupe, a dock skiff as a pirate sloop, a cab as a hatchback.
- **Root cause:** `resolveNeeds` preferred an asset unused in the vehicle group if it scored within 75% of the best, whatever kind it was; `openNeeds` (`open.ts`) built the strict pool from the kind role only, so a `fast_car` with a siren never reached `veh_police_cruiser` (role `car`), and the `avoid` filter for other settings kept the only skiff out of a modern harbour.
- **Fix:** `daffa93d` (`-art` only; worker commit `73dd45f`). Variety never trades the kind: an unused asset replaces the best only when it is the same kind, body and archetype family and scores at least 75% as well; otherwise vehicles share the asset and a hue turn tells them apart. Law vehicles look for police art of their kind, then of any car kind (`LAW_CARS`), and must have it; civilian vehicles never take police art; the head noun of the name and look ranks within the kind and the right kind comes before the setting filter.
- **Check:** `study-a.test.ts`, describe "#87" ("Rain Courier's vehicles", "a law vehicle of kind fast_car reaches the police car", "a goat mount ... is reported") and `kind.test.ts` "a law vehicle needs police art"; each fails on the old code.
- **Rule:** variety never trades the kind, and a law vehicle gets police art or is flagged.
- **Round C:** (to be replayed)

### #88: Projectiles use the shooter's tags: revolver bullets are arrows, a cog is a shuriken
- **Seen in:** cannery-row, clockwork-mouse, ringside-couriers, round A; severity minor; area pipeline
- **Symptom:** Fog and Rye's revolver shot wooden arrows, its gunman black bombs, the detective candy, Krall's machine gun laser bolts, the fire bottle a rocket; Tick Tock Climb's cog toss was held as a cannon arm and flew as a shuriken; Rain Courier's grenade was held as a ray gun.
- **Root cause:** projectile needs were searched with `"${element} projectile ${look}"` where the look was the shooter's (`entitySlots` in `slots.ts`), so a wooden-gripped revolver found the wooden arrow; only open worlds turned guns into bullets (`refineForOpenWorld`); a held weapon was ranked by its kind's role, and the held-weapon art has nothing thrown but bombs.
- **Fix:** `00a7b0e7` (`-art` only). `packages/pipeline/src/assets/shots.ts`: `weaponShot` (guns fire bullets or pellets in every game; thrown things fly as themselves; launchers shoot what their look hurls), `creatureShot`; `refineThrown` in `open.ts` holds every thrown weapon as thrown or item art, never a gun; `ranged_auto` weapons get a projectile slot. Not done: a grenade canister was not drawn; three thrown weapons keep a painted hand.
- **Check:** `study-a-world.test.ts` > "#88": the revolver, gunman, detective (pellets), Krall and the drum machine gun resolve to gun shots; the fire bottle flies as a flask; a projectile need's text never holds the shooter's words; the cog toss is `prj_gear_shot` held as a cog; the grenade is not held as gun art; a revolver in a regional game fires a bullet. All but the grenade and bottle cases (fixed earlier the same day) fail on the old resolver.
- **Rule:** what flies follows the weapon, never the shooter's look.
- **Round C:** (to be replayed)

### #93: Model strings clipped mid-sentence: summary, tone, plan pitch, a choice label
- **Seen in:** ringside-couriers, cannery-row, clockwork-mouse, ice-shelf, round A; severity minor; area pipeline
- **Symptom:** the design sheet's summary, `meta.tone`, the plan pitch and a dialogue choice ended mid-phrase: "...to restore the", "...small kindnesses against a", "...works to be the only one who", "Give it to Sal (his crew fights beside you in the Cannery, he takes half the".
- **Root cause:** `clip()` in `packages/pipeline/src/util/text.ts` cut at the last space before the limit, whatever was left (intake summary 200, `meta.tone` 80 in `compile/compile.ts`, plan pitch 400 in `plan.ts`, choice labels 80 in `normDialogue`). `plainTextIssues` had no check for a line ending mid-phrase, so nothing flagged it.
- **Fix:** `9c1b1af3` (and `e8ca0355`, revise roundtrip tolerates a shortened line; `1702200b`, mutation case), `-regional` only. `clip` delegates to `clipText` (`packages/spec/src/sentences.ts`, shared with #65): whole sentences when they fit, else the last clause boundary in the second half, else the last whole word, then trailing articles, prepositions, conjunctions, possessives and titles are dropped and an unclosed bracket is dropped or closed; choice labels clip with `{ clause: true }`. New warn code `text.cut_off` in `plainTextIssues`; the template step rebuilds a cut goal from the win condition and a cut quest title from its stages. Schema limits and prompts unchanged; the identity hashes held.
- **Check:** `packages/pipeline/src/text/sentences.test.ts` ("clip ends on a sentence or a whole phrase, never a dangling word"), `packages/spec/src/sentences.test.ts` ("does not leave a dangling article..."), `packages/verify/src/text.test.ts` ("flags a goal, title, win text or choice that ends mid-phrase, and nothing in the fixtures"). All fail on the old `clip` and the old checks.
- **Rule:** a model string is clipped at a sentence or clause, never mid-phrase, and a line that ends cut off is a text code (`text.cut_off`) the text pass rebuilds.
- **Round C:** (to be replayed)

### #94: Games far shorter than asked: one to three minutes for "five to eight"
- **Seen in:** clockwork-mouse, hotel-heron, round A; severity minor; area pipeline
- **Symptom:** Tick Tock Climb asks for about eight minutes and the bots finish in 0:49 to 3:19; Pearls in the Snow asks for fourteen and plays in 1:22.
- **Root cause:** nothing compared the bots' measured play time with `meta.minutes`, before or after the ladder (`verifyAndRepair`, `packages/pipeline/src/stages/repair.ts`); `playtest.region_trivial` is an info note about one region, and the ladder's cuts shorten a game with no check of what is left.
- **Fix:** `ff9c2c90` and `04c973bf` (`-regional` only). `stages/pace.ts` (`paceShort`), called where the regional result is finished: the mid bot's median won time, scaled by `PACE.personPerMidBot` (new, additive, in `@gen/spec` tuning), under `PACE.shortShare` of `meta.minutes` adds the warning `pace.short` and the creator line "The game is shorter than asked: about N minutes for a first play, against the M minutes you chose." Warning only; not yet used to send the game back for content before the ladder.
- **Check:** `packages/pipeline/src/stages/pace.test.ts`: both shipped bundles with the study's measured bot times are reported (with the exact creator line); a game near its length, an unwon game and an open world are not.
- **Rule:** a regional game whose measured play is well under the length asked tells the creator so (`pace.short`); making it longer is not yet a rule.
- **Round C:** (to be replayed)

### #96: Regional cuts leave dead parts: beetles never placed, keys to nothing, a dark cellar
- **Seen in:** clockwork-mouse, hotel-heron, round A; severity minor; area pipeline
- **Symptom:** Tick Tock Climb's beetles are written but placed nowhere and the double jump is unobtainable; Pearls in the Snow has two Cellar Keys that open nothing, a dark cellar with no lantern and item text about a cut quest.
- **Root cause:** `spineFix` and the other cuts (`packages/pipeline/src/stages/fixes.ts`) filter regions, people, conversations and objects but keep `enemies` and `items` whole; `tidyAfterCut` (`stages/tidy.ts`) re-homed only abilities the checklist asks for; `refreshText` drops lines naming removed regions, people, items, enemies and objects but quest titles were not among the names `goneNames` (`@gen/verify` text.ts) compares, and lighting is never revisited. The verify codes that see it (`enemy.unused`, `item.unobtainable`, `item.key_unused`) are warnings.
- **Fix:** `2468e0db` (`-regional` only). `stages/leftovers.ts` (`tidyLeftovers`, run by `tidyAfterCut` after every ladder step, only on what the step itself left): an enemy that lost every placement joins a kept region with a fight when the request names it, else it is removed; an item nothing gives and nothing uses is removed; when the light source went, dark regions become night and the light teach beats go. Keys to nothing go with `deadLocks` (#67). `namedEntities` now lists quest titles, so a line naming a cut quest is refreshed.
- **Check:** `packages/pipeline/src/stages/leftovers.test.ts`: on the shipped clockwork-mouse bundle the two `enemy.unused` warnings and Brass Wings go; on hotel-heron the `item.key_unused` and `item.unobtainable` warnings go and the Cold Cellar is no longer dark; after spine and its tidy every enemy is placed; a cut quest's title is a removed name; nothing changes in a game that lost nothing.
- **Rule:** a cut takes its dead parts with it: after every ladder step, what the step left unplaced, unsourced, unused or unlit is placed, removed or relit.
- **Round C:** (to be replayed)

### #98: The "Frozen Pearls" chest gives nothing: written with a flag and no item
- **Seen in:** hotel-heron, round A; severity minor; area pipeline
- **Symptom:** Opening the Frozen Pearls chest in the Ice Room gave nothing; the Pearl Necklace could not be had.
- **Root cause:** The model wrote the chest with `flag: "pearls_found"` and `item: ""` (a flag is documented for switches, plates and torches); the sim's chest (`OBJECT_IMPLS.chest.use`, `packages/sim/src/objects/index.ts`) gives `item` only. Compile kept the chest as written, and verify only warned `item.unobtainable` for the necklace; nothing looked at a chest without an item.
- **Fix:** `03ca4a32` (`-regional` only): compile fills an item-less chest with the one unsourced item its name (then its look) names (`packages/pipeline/src/compile/chests.ts`, matching in `packages/verify/src/chests.ts`); no match or several, no guess. Verify reports `object.chest_empty` (error with neither item nor flag, warning with a flag only).
- **Check:** `packages/pipeline/src/compile/chests.test.ts` ("hotel-heron: the Frozen Pearls chest gets the Pearl Necklace"; compile fills a flag-only chest; verify error for a bare chest) and the `object.chest_empty` case in `packages/verify/src/mutations.test.ts`.
- **Rule:** a chest gives an item; one written without is filled from the item its name names, or reported.
- **Round C:** (to be replayed)

### #101: No notice that a mystery with interrogation and deduction is at the edge of what the engine makes
- **Seen in:** hotel-heron, round A; severity minor; area pipeline
- **Symptom:** The creator of a detective mystery got no notice, and the plan promised an accusation that decides the ending and lies that unlock rooms.
- **Root cause:** `unsupportedRequest` (`packages/pipeline/src/stages/unsupported.ts`) knew eight kinds the engine cannot make and was all-or-nothing (it moves the genre); a kind made only in part had no way to say so.
- **Fix:** `ae3aab6e` (`-regional` only, not in Milestone 1): `partialNotice` adds a notice for mystery, detective, deduction and interrogation prompts (made as a story adventure; questioning is talking and choosing; clues are items shown or handed over; no evidence board; the ending is a win or a loss). It goes through the same `IntakeOutput.notice` as the unsupported kinds, before anything is spent; nothing else moves.
- **Check:** `packages/pipeline/src/stages/unsupported.test.ts` ("a mystery is made in part: a plain notice before anything is spent, the genre and the state unchanged").
- **Rule:** a request the engine makes only in part is told so, plainly, before anything is spent.
- **Round C:** (to be replayed: round B config 08)

### #102: "I am alone" became a cast of nine with a rival, a shopkeeper and a monster boss
- **Seen in:** ice-shelf, round A; severity minor; area pipeline
- **Symptom:** "My research ship has sunk and I am alone" gave a plan with a rival, an ally, a shopkeeper, an informant and a monster boss.
- **Root cause:** Nothing carried the request's solitude: intake read only the design axes, and the open-world story stage and the `mission-chains` skill ask for a rival and a finale for every open world.
- **Fix:** intake half only, `71dd200c` (`-regional` only, not in Milestone 1): `stages/solitary.ts` detects a solitary request; intake marks the state; the run adds a line to the creator's choices that the brief reads, and compile adds a manual checklist line. Not done (stream K): the story bible stage and the `mission-chains` / `mission-design` skills must honour that line (no rival, ally, shopkeeper or informant met in person; voices and traces instead; a finale against the place, the weather or creatures).
- **Check:** `packages/pipeline/src/stages/solitary.test.ts` (detection; the brief request carries the line; the compiled checklist carries the manual line).
- **Rule:** what the request says about the cast (alone, no one else) is carried to every stage that writes people, and checked.
- **Round C:** (to be replayed: round B config 03)

### #104: The plan card repeats the loop sentence among the systems and does not show the chosen camera
- **Seen in:** ice-shelf, round A; severity minor; area pipeline
- **Symptom:** The loop sentence appeared both as the loop and as a system, and the first-person camera that was chosen was not shown.
- **Root cause:** `gamePlanOf` (`packages/pipeline/src/plan.ts`) appended the loop to `systems` and never set `GamePlan.camera` (an optional field that already existed in `packages/spec/src/api.ts`).
- **Fix:** `b08c0088` (`-regional` only, not in Milestone 1): the loop is no longer among the systems, and an open world's plan sets `camera` to the camera the spec starts in (`decidedCamera`, overhead when none was chosen). No spec change.
- **Check:** `packages/pipeline/src/plan.test.ts` ("plans an open world": no system repeats the loop, a camera is shown; "builds the reviewed plan": the plan's camera is the spec's).
- **Rule:** the plan card shows what the creator chose, each thing once.
- **Round C:** (to be replayed: round B config 03)

### #107: renameProtected turned "Harvest Moon Stag" into "Thiadoth Vetreir Stag" everywhere the player reads it
- **Seen in:** pumpkin-watch, round A; severity minor; area pipeline
- **Symptom:** Straw Sentinel's boss, the prompt's "Harvest Moon Stag", was called "Thiadoth Vetreir Stag" in the goal, intro, banners and tracker.
- **Root cause:** "Harvest Moon" is in `CASE_SENSITIVE_NAMES` (`packages/design/src/names.ts`), which matches any title-case occurrence, including inside a longer descriptive name; `renameProtected` (`packages/pipeline/src/protected.ts`) then replaced each word with invented syllables (`inventName`) whatever the name. Nothing distinguished a title that is also an ordinary phrase from a distinctive name, and the rename is only logged as info.
- **Fix:** `50af09d3` (`-regional` only). `COMMON_PHRASE_NAMES` in `names.ts` marks the most ordinary titles with a plain stand-in ("Autumn Moon"). `findProtectedNames` reports them only where they stand as a name of their own (`standsAlone`); `renameProtected` and `scrubText` replace only those standalone occurrences, with the stand-in. Distinctive names are still found and renamed inside longer names. The verify text check uses the same finder.
- **Check:** `packages/design/src/names.test.ts` ("protects an ordinary-phrase title only where it stands as a name of its own (#107)") and `packages/pipeline/src/units.test.ts` ("leaves an ordinary-phrase title inside a longer name and gives it a plain stand-in alone (#107)"). Both fail on the old matcher and renamer.
- **Rule:** an ordinary-phrase title is protected only where it stands as a name of its own, and is replaced by a plain stand-in, never invented syllables.
- **Round C:** (to be replayed)

### #108: Wave counts disagree: "Survive nine waves" in the text, "Survive 1 wave" in the tracker
- **Seen in:** pumpkin-watch, round A; severity minor; area pipeline
- **Symptom:** Straw Sentinel's stage 3 line says "Survive 9 waves"; the engine says "Survive 1 wave"; stages 2 and 3 add up to 6 of the region's 9 waves.
- **Root cause:** The model wrote stage 3 as "until wave 9"; the round 1 model repair lowered n to 1 (to satisfy `quest.survive_waves`) instead of 4, and `fitSurviveStages` (`packages/pipeline/src/compile/waves.ts`) only capped stages, never filled the shortfall. `text.wave_count` (`packages/verify/src/waves.ts`) accepted "9" because it is a valid count of the region; it never compared a stage's line with the stage's own n.
- **Fix:** `c3c52cab` (`-regional` only): `fitSurviveStages` gives the main quest's last survive stage the waves left over; verify's wave-text fix rewrites a survive stage line's count to the stage's own n, and the check reports a stage line that still disagrees.
- **Check:** `packages/pipeline/src/compile/waves.test.ts` ("gives the main quest's last survive stage the waves left over"), `packages/verify/src/waves-study.test.ts` ("corrects 'Survive 9 waves' on a stage of 1").
- **Rule:** survive stages add up to the region's waves, and each stage's line names its own count.
- **Round C:** (to be replayed)

### #109: Wave rewards also lie in chests by the start: every weapon in the first ten seconds
- **Seen in:** pumpkin-watch, round A; severity minor; area pipeline
- **Symptom:** Straw Sentinel's Sickle Whirl, Crow Charm and Ember Husk ("You get it at wave 3 / 4 / 6") are also in three chests by the barn, 2 to 10 tiles from the start.
- **Root cause:** The model wrote both treasure beats and `wave_cleared` give_item rules for the same items; compile (`packages/pipeline/src/compile/compile.ts`) kept both, and the arena layout places treasure beats in the yard. Two sources were never a finding in verify.
- **Fix:** `372c276f` (`-regional` only): compile drops treasure beats of items a `wave_cleared` rule gives (regional games); verify warning `item.wave_and_chest` for a wave reward that is also a treasure beat or in a chest.
- **Check:** `packages/pipeline/src/compile/waves.test.ts` ("drops treasure beats of items a wave_cleared rule gives"), `packages/verify/src/waves-study.test.ts` ("item.wave_and_chest"), mutation case "a wave reward also in a treasure beat".
- **Rule:** a wave reward has one source, the wave.
- **Round C:** (to be replayed)

### #110: Races are six checkpoints on one street and last six seconds
- **Seen in:** ringside-couriers, cannery-row, round A; severity polish; area pipeline (fixed in sim)
- **Symptom:** Ring Race and Bank Row Sprint were over in about 6 s: six checkpoints in a near-straight line between two places of one district.
- **Root cause:** `raceGates` (`packages/sim/src/open/missions/race.ts`) spaced the n checkpoints evenly along the shortest road path from start to finish, so a race was exactly as long as the way between its two places; `MISSION.raceSpacing` was never read. With start and finish 45 to 50 tiles apart no point-to-point race could exceed about 16 s. The bot finishing fast counts as a pass, and nothing compared a race's length with anything.
- **Fix:** `raceRoute` / `raceRouteOf` (`race.ts`): a race's route is at least `MISSION.raceMinRoute` tiles for its mission's reward tier (new additive tuning, `[240, 320, 400, 480, 560]`, with `MISSION.raceWaypoints`); a shorter way is routed through places (their nearest road point) of the start's and finish's districts, the one bringing the route nearest the minimum first, then by laps back to the start and out again; deterministic. Checkpoints are spaced along that route, the last still at the finish, so the guide's lines and markers are unchanged in form. The stage clock follows the roads from gate to gate (`stageTimer`, `stages.ts`), not straight lines. The reference city's Harbor Sprint now takes the bot 21.9 s (4.4 s before).
- **Check:** `packages/sim/src/open/missions/missions.test.ts`, "race: the route is at least the tier's minimum along the roads ..." (the direct way is shorter than every tier's minimum; the route is not, ends at the finish and is the same every time; the clock allows for it).
- **Rule:** a race is as long as its reward says, whatever the distance between the two places the model named.
- **Not done:** a race whose text promises a rival ("Race the Black Roadster") still has none; the minimum is short of the issue's "a minute or more" (a minute at car speed is about 900 tiles, mostly laps in these worlds): the table is there to raise.
- **Round C:** (to be replayed)

### #111: The shop sells "Static Grenade" and "Static Grenades" as two different things
- **Seen in:** ringside-couriers, round A; severity polish; area pipeline
- **Symptom:** Rain Courier's shop sold "Static Grenade" (the weapon) and "Static Grenades" (its ammo); two shipped games also carried one collectible twice ("Rain Charm" and "Rain Charms").
- **Root cause (commit message):** models write a weapon's ammo, and sometimes one item, under the weapon's or the item's name in singular and plural, and nothing in open-world compile told them apart.
- **Fix:** `8631d09` (`settleItemNames`): items of one kind whose names differ only by a plural ending are merged; ammo named like its weapon is renamed.
- **Check:** `packages/pipeline/src/compile/open/ammo.test.ts`, "ammo named like its weapon gets a name of its own; one item written twice in singular and plural is one". Fails on base code.
- **Rule:** two items never share a name in singular and plural.
- **Round C:** (to be replayed)

### #112: The progress list shows "Writing, casting and painting" running during playtesting and packaging
- **Seen in:** cannery-row, sky-shepherd, clockwork-mouse, round A; severity polish; area pipeline
- **Symptom:** while the game was playtested, repaired and packaged, the progress screen's first running stage stayed "Writing, casting and painting: Checking the game's text"; verify never got a duration.
- **Root cause:** `runPipelineDetailed` (`packages/pipeline/src/run.ts`) marked `fill` done at 72, then set it back to `running` at 74 for the text pass and never closed it; `verifyAndRepair` (`stages/repair.ts`) set `verify` and `repair` running and nothing set them done, so only the job runner's close at publish ended them. No test looked at the order of stage states over a run.
- **Fix:** `694f5d84` (`-gallery` and integration). `run.ts` marks `fill` done when the text pass ends, before verification, and closes `verify` and `repair` (when they ran) once playtests and repairs are over, from a per-run record of each stage's last status (`Run.stageStatus`).
- **Check:** `packages/pipeline/src/run.test.ts`, "closes the fill before verification and leaves no stage running at the end (issue #112)": fill's last `done` comes after its last `running` and before the first `verify` update, every stage's last status is `done`, verify and repair end before publish starts. Fails on the old `run.ts`.
- **Rule:** a run closes every stage it set running, in order, before publish.
- **Round C:** (to be replayed)

### #117: The sheet promises ten to fifteen minutes for an open world while the spec says thirty
- **Seen in:** ringside-couriers, cannery-row, round A; severity polish; area pipeline
- **Symptom:** Both city open worlds' sheets offered "about ten to fifteen minutes"; the specs shipped 30 minutes.
- **Root cause:** The sheet (`designSheet`, `packages/design/src/onboarding.ts`) showed the regional length texts for every game, while compile (`decidedMinutes`) clamps an open world to `OPEN_LENGTH_MINUTES`; the plan card computed its own figure.
- **Fix:** `ab67a19d` (`-regional` only, not in Milestone 1): `OPEN_LENGTH_MINUTES` moved to `@gen/design` beside the sheet (re-exported from `authoring/axes.ts`), an open world's length options state that range in words, and the plan's minutes come from `specMinutes`, the function compile now uses for `meta.minutes`.
- **Check:** `packages/design/src/onboarding.test.ts` ("an open world's length options state the open-world minutes"), `packages/pipeline/src/plan.test.ts` (the plan's minutes equal `meta.minutes`).
- **Rule:** the sheet, the plan and the spec take a length from one function.
- **Round C:** (to be replayed: round B configs 01, 02)

### #118: After a big cut the briefing repeats the goal three times: "Defeat the Brass Owl in Clock Face."
- **Seen in:** clockwork-mouse, round A; severity polish; area pipeline
- **Symptom:** Tick Tock Climb's goal and both intro lines were the same sentence, "Defeat the Brass Owl in Clock Face."
- **Root cause:** `refreshText` with `restructured` (`packages/pipeline/src/text/stale.ts`), its empty-intro fallback and `fallback` for `text.intro[0]` set the intro to `[goalTemplate, firstStep]`; the briefing shows the goal above the intro, so line one always repeated it, and with a one-stage main quest the first step is the goal too. `plainTextIssues` checks each line alone.
- **Fix:** `625410f7` (`-regional` only). `briefingIntro(spec)` builds one intro line that differs from the goal: the first step, else where the game starts ("Start in the Clock Face."); all three sites use it, and `refreshText` now drops any intro line that repeats the goal or an earlier line.
- **Check:** `packages/pipeline/src/text/sentences.test.ts`, "briefing after a rebuilt main quest (#118)" on the clockwork-mouse bundle; fails on the old `refreshText`.
- **Rule:** the briefing never repeats the goal or an earlier line.
- **Round C:** (to be replayed)

### #119: The sheet asks open-world questions for a side-view platformer
- **Seen in:** clockwork-mouse, round A; severity polish; area pipeline
- **Symptom:** Tick Tock Climb's sheet offered camera, world size and open-world features for a side-view precision platformer.
- **Root cause:** `designSheet` added the open-world questions whenever the structure question offered `open_world`, and it offered it for every regional genre; those unanswered questions also reached the brief as creator answers.
- **Fix:** `72808294` (`-regional` only, not in Milestone 1): a genre whose recipe is side view is not offered the open-world layout, so the open-world questions are not asked. Deliberate prompt-input change: the side-view fixture's brief and later requests lose three lines of open-world answers; the `side_emberwake` requests hash in `identity.test.ts` was re-recorded (explained in `e53394d7`).
- **Check:** `packages/design/src/onboarding.test.ts` ("a side-view genre is never offered an open world, so no open-world questions").
- **Rule:** the sheet asks only questions the chosen kind of game can use.
- **Round C:** (to be replayed: round B config 05)

### #120: Pearls in the Snow text: two toasts for one lie, an Accuse Altar that is not there
- **Seen in:** hotel-heron, round A; severity polish; area pipeline
- **Symptom:** "Lady Vane lied. Her door is open." and "Lady Vane's lie is broken. Her room is open." in the same tick; also an "Accuse Altar" that is not there, a "Gather all six guests" banner with one guest present, "Talk to Mrs. Hale at the Front Desk" 17 tiles from her, "Accuse Mr. Bram" said to Mr. Bram.
- **Root cause (fixed part):** a stage's `then` and a rule `on: quest_stage` for the same stage both carried a toast; the model wrote both and nothing compares feedback across the stage and the rules. `plainTextIssues` checks each line alone.
- **Fix:** part, `48da27e7` and `1702200b` (`-regional` only): new warn code `text.double_toast` (`doubleToasts` in `packages/verify/src/text.ts`); the template step (`enforcePlainText`) drops the rule's toast (or, if the rule only toasts, the stage's). Not fixed: places named in model lines that do not match the built world (the altar, the desk, the six guests) and a choice that names its own listener need the built world in the text pass (shared with stream K's wrong-place detector, #76).
- **Check:** `packages/verify/src/text.test.ts` "one toast per event (#120)" and `packages/pipeline/src/text/sentences.test.ts` "one toast per event in Pearls in the Snow (#120)" (hotel-heron bundle); both fail on the old code.
- **Rule:** one toast per event.
- **Round C:** (to be replayed)

### #121: Intake flags "police" as an 18+ theme for a cosy detective story with an inspector
- **Seen in:** hotel-heron, round A; severity polish; area pipeline
- **Symptom:** The sheet asked an age question for a cosy detective mystery with an inspector and no fighting.
- **Root cause:** The keyword backup of theme detection (`themesFromKeywords`, `packages/pipeline/src/prompts/mature.ts`) listed "detectives?" under police, and `detectThemes` adds keyword themes to the model's list.
- **Fix:** `e3bb5d9c` (`-regional` only, not in Milestone 1): "detective" removed from the police keywords; the other police words are unchanged.
- **Check:** `packages/pipeline/src/prompts/mature-keywords.test.ts` ("a cosy detective mystery with an inspector raises no theme").
- **Rule:** a keyword raises a mature theme only when the word itself is the theme, not a profession that can appear in any story.
- **Round C:** (to be replayed: round B config 08)

### #122: The Drowned Archive text: the hero called "Girl", a boss saying jump in a top view
- **Seen in:** drowned-archive, round A; severity polish; area pipeline
- **Symptom:** the boss says "Jump out of the way when I slam" in a top-view game whose dodge is a roll; the Ink Vault banner and sign say the same sentence; Ivo calls the player "Girl"; the boss coaches the player in its own voice.
- **Root cause (fixed part):** `plainTextIssues` read style, not the controls: nothing knew that a top-view game without `vault` has no jump; and nothing compared a sign with its region's banner.
- **Fix:** part, `48da27e7` and `1702200b` (`-regional` only): warn codes `text.no_such_move` and `text.sign_repeats_banner`; the template step rewrites jump as dodge (`noJump`) and drops the repeated sentence from the sign, or shortens the banner to the region's name. Not fixed: forms of address from a character's bible ("Girl") and a boss coaching in its own voice need a prompt or skill change.
- **Check:** `packages/verify/src/text.test.ts` "moves the game has and signs that add something (#122)" and `packages/pipeline/src/text/sentences.test.ts` "moves and signs in The Drowned Archive (#122)" (drowned-archive bundle); both fail on the old code.
- **Rule:** text names only moves the game has, and a sign adds to its region's banner rather than repeating it.
- **Round C:** (to be replayed)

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

### #65: the text pass cuts sentences at "Mr."
- **Seen in:** hotel-heron, round A; severity major; area pipeline
- **Symptom:** Pearls in the Snow's goal became "Decide what to do.", the quest title "Find the Ledger Page at the Room of Mr.", the win text "You accused Mr. Mrs. Hale can finally sleep, and the hotel is safe." and the end card "You named Mr. Case closed."
- **Root cause:** five copies of a naive splitter, `t.split(/(?<=[.!?])\s+/)`, in `packages/pipeline/src/text/stale.ts` (`dropStale`), `text/final.ts`, `text/templates.ts` (`trimToSentences`, `itemEffect`), `stages/consistency.ts` and `packages/verify/src/text.ts` (plus a third shape in `verify/src/open/consistency.ts` and `openings.ts`) ended a sentence after every full stop, so dropping the sentence that named a lost item took the name after "Mr." with it. `clip()` in `packages/pipeline/src/util/text.ts` cut at the last space and could end on "Mr." or "of"; `goalTemplate` turned a closing `choice` stage into "Decide what to do" with no object. `plainTextIssues` checks length, filler and verbs, not cut sentences, so nothing caught it.
- **Fix:** one shared splitter and clipper in `@gen/spec` (`packages/spec/src/sentences.ts`: `splitSentences`, `firstSentence`, `clipText`, `endsCutOff`; additive) that knows titles (Mr. Mrs. Ms. Dr. St. Prof. Capt. Sgt. Lt. Col. Gen. vs. e.g. i.e.), soft abbreviations (Jr. Sr. etc. No.), initials, decimals and ellipses before lower case; every splitter site above uses it; `clip` delegates to `clipText` and drops trailing titles, articles and prepositions; `questTitleTemplate` drops the place rather than cut it; a choice step names the person you choose with ("Talk to Mr. Bram in the Dining Room and choose") and `goalTemplate` leads with the last real task before a closing choice. Commit "text: one sentence splitter that knows titles (#65)" on l-w4.
- **Check:** `packages/spec/src/sentences.test.ts` ("does not end a sentence at a title (hotel-heron, #65)", "never ends a clipped quest title on a title or a preposition") and `packages/pipeline/src/text/sentences.test.ts` (dropStale on the win text, the hotel bundle's goal and quest title templates); all fail on the old splitter, `clip` and `goalTemplate`.
- **Round C:**

### #93: model strings clipped mid-sentence
- **Seen in:** ringside-couriers, cannery-row, clockwork-mouse, ice-shelf, round A; severity minor; area pipeline
- **Symptom:** the design sheet's summary, `meta.tone`, the plan pitch and a dialogue choice ended mid-phrase: "...to restore the", "...small kindnesses against a", "...works to be the only one who", "Give it to Sal (his crew fights beside you in the Cannery, he takes half the".
- **Root cause:** `clip()` in `packages/pipeline/src/util/text.ts` cut at the last space before the limit, whatever was left (intake summary 200, `meta.tone` 80 in `compile/compile.ts`, plan pitch 400 in `plan.ts`, choice labels 80 in `normDialogue`). `plainTextIssues` had no check for a line ending mid-phrase, so nothing flagged it.
- **Fix:** `clip` delegates to `clipText` (`packages/spec/src/sentences.ts`, shared with #65): whole sentences when they fit, else the last clause boundary (comma, semicolon, colon, dash, bracket) in the second half, else the last whole word, then trailing articles, prepositions, conjunctions, possessives and titles are dropped and an unclosed bracket is dropped or closed; choice labels clip with `{ clause: true }` (first useful clause). New warn code `text.cut_off` in `plainTextIssues` (goal, intro, quest titles, win and lose text, dialogue lines and choices); the template step rebuilds a cut goal from the win condition and a cut quest title from its stages. Schema limits and prompts unchanged; the identity hashes held. Commit "text: clip model strings at a sentence or clause, flag cut lines (#93)" on l-w4.
- **Check:** `packages/pipeline/src/text/sentences.test.ts` ("clip ends on a sentence or a whole phrase, never a dangling word": the study's tones with endings restored, the pitch, the choice label), `packages/spec/src/sentences.test.ts` ("does not leave a dangling article..."), `packages/verify/src/text.test.ts` ("flags a goal, title, win text or choice that ends mid-phrase, and nothing in the fixtures"). All fail on the old `clip` and the old checks.
- **Round C:**

### #107: `renameProtected` turned "Harvest Moon Stag" into "Thiadoth Vetreir Stag"
- **Seen in:** pumpkin-watch, round A; severity minor; area pipeline
- **Symptom:** Straw Sentinel's boss, the prompt's "Harvest Moon Stag", was called "Thiadoth Vetreir Stag" in the goal, intro, banners and tracker.
- **Root cause:** "Harvest Moon" is in `CASE_SENSITIVE_NAMES` (`packages/design/src/names.ts`), which matches any title-case occurrence, including inside a longer descriptive name; `renameProtected` (`packages/pipeline/src/protected.ts`) then replaced each word with invented syllables (`inventName`) whatever the name. Nothing distinguished a title that is also an ordinary phrase from a distinctive name, and the rename is only logged as info.
- **Fix:** `COMMON_PHRASE_NAMES` in `names.ts` gives the most ordinary titles (Harvest Moon, Monument Valley, Far Cry, Sleeping Dogs, ...) a plain stand-in ("Autumn Moon"), which `renameProtected` and `scrubText` write instead of invented syllables: "Harvest Moon Stag" becomes "Autumn Moon Stag". Protection itself is unchanged: a title-case title is caught wherever it stands ("Far Cry Primal", "Story of Seasons Pioneers", "Sea of Stars Odyssey"); lower-case ordinary use ("under the harvest moon") was never matched. (A first version exempted titles inside longer names; code review ruled that out, and it was removed.)
- **Check:** `packages/design/src/names.test.ts` ("protects an ordinary-phrase title wherever it stands in title case; lower-case use passes (#107)") and `packages/pipeline/src/units.test.ts` ("renames an ordinary-phrase title wherever it stands, with its plain stand-in (#107)", which also runs the finder over the renamer's output). The rename test fails on the old renamer (invented syllables).
- **Round C:**

### #118: after a big cut the briefing repeats the goal three times
- **Seen in:** clockwork-mouse, round A; severity polish; area pipeline
- **Symptom:** Tick Tock Climb's goal and both intro lines were the same sentence, "Defeat the Brass Owl in Clock Face."
- **Root cause:** `refreshText` with `restructured` (`packages/pipeline/src/text/stale.ts`), its empty-intro fallback and `fallback` for `text.intro[0]` set the intro to `[goalTemplate, firstStep]`; the briefing shows the goal above the intro, so line one always repeated it, and with a one-stage main quest the first step is the goal too. `plainTextIssues` checks each line alone.
- **Fix:** `briefingIntro(spec)` builds one intro line that differs from the goal: the first step, else where the game starts ("Start in the Clock Face."); all three sites use it, and `refreshText` now drops any intro line that repeats the goal or an earlier line (falling back to `briefingIntro`). Commit "text: the briefing never repeats the goal (#118)" on l-w4.
- **Check:** `packages/pipeline/src/text/sentences.test.ts`, "briefing after a rebuilt main quest (#118)" on the clockwork-mouse bundle; fails on the old `refreshText`.
- **Round C:**

### #120: small text faults in Pearls in the Snow (two toasts for one lie, ...)
- **Seen in:** hotel-heron, round A; severity polish; area pipeline
- **Symptom:** "Lady Vane lied. Her door is open." and "Lady Vane's lie is broken. Her room is open." in the same tick; also an "Accuse Altar" that is not there, a "Gather all six guests" banner with one guest present, "Talk to Mrs. Hale at the Front Desk" 17 tiles from her, "Accuse Mr. Bram" said to Mr. Bram.
- **Root cause (fixed part):** a stage's `then` and a rule `on: quest_stage` for the same stage (1-based `n`) both carried a toast; the model wrote both and nothing compares feedback across the stage and the rules. `plainTextIssues` checks each line alone.
- **Fix:** new warn code `text.double_toast` (`doubleToasts` in `packages/verify/src/text.ts`); the template step (`enforcePlainText` in `packages/pipeline/src/text/templates.ts`) drops the rule's toast (or, if the rule only toasts, the stage's). Not fixed here: places named in model lines that do not match the built world (the altar, the desk, the six guests) and a choice that names its own listener need the built world in the text pass (shared with stream K's wrong-place detector). Commit "text: one toast per event, moves the game has, signs that add something (#120, #122)" on l-w4.
- **Check:** `packages/verify/src/text.test.ts` "one toast per event (#120)" and `packages/pipeline/src/text/sentences.test.ts` "one toast per event in Pearls in the Snow (#120)" (hotel-heron bundle); both fail on the old code.
- **Round C:**

### #122: small text faults in The Drowned Archive (jump in a top view, sign repeats banner, ...)
- **Seen in:** drowned-archive, round A; severity polish; area pipeline
- **Symptom:** the boss says "Jump out of the way when I slam" in a top-view game whose dodge is a roll; the Ink Vault banner and sign say the same sentence; Ivo calls the player "Girl"; the boss coaches the player in its own voice.
- **Root cause (fixed part):** `plainTextIssues` read style, not the controls: nothing knew that a top-view game without `vault` has no jump; and nothing compared a sign with its region's banner.
- **Fix:** warn codes `text.no_such_move` (boss barks, hints, signs and dialogue saying jump when `canJump` is false: top view without `vault` held or from an item) and `text.sign_repeats_banner` (a sign repeating a sentence of its region's banner); the template step rewrites jump as dodge (`noJump`) and drops the repeated sentence from the sign, or, when what is left leans on it ("The Warden's door needs it."), shortens the banner to the region's name. Not fixed: forms of address from a character's bible ("Girl") and a boss coaching in its own voice need a prompt or skill change. Same commit as #120.
- **Check:** `packages/verify/src/text.test.ts` "moves the game has and signs that add something (#122)" and `packages/pipeline/src/text/sentences.test.ts` "moves and signs in The Drowned Archive (#122)" (drowned-archive bundle); both fail on the old code.
- **Round C:**

### #108: Wave counts disagree: "Survive nine waves" in the text, "Survive 1 wave" in the tracker
- **Seen in:** pumpkin-watch, round A; severity minor; area pipeline
- **Symptom:** Straw Sentinel's stage 3 line says "Survive 9 waves"; the engine says "Survive 1 wave"; stages 2 and 3 add up to 6 of the region's 9 waves.
- **Root cause:** The model wrote stage 3 as "until wave 9"; the round 1 model repair lowered n to 1 (to satisfy `quest.survive_waves`) instead of 4, and `fitSurviveStages` (`packages/pipeline/src/compile/waves.ts`) only capped stages, never filled the shortfall. `text.wave_count` (`packages/verify/src/waves.ts`) accepted "9" because it is a valid count of the region; it never compared a stage's line with the stage's own n.
- **Fix:** `fitSurviveStages` gives the main quest's last survive stage the waves left over (5, 1 in a game of 9 becomes 5, 4); verify's wave-text fix rewrites a survive stage line's count to the stage's own n ("Survive 9 waves" on a stage of 4 becomes "Survive 4 waves", `text.wave_count` fixed), and the check reports a stage line that still disagrees. Commit on `l-w2`.
- **Check:** `packages/pipeline/src/compile/waves.test.ts` ("gives the main quest's last survive stage the waves left over"), `packages/verify/src/waves-study.test.ts` ("corrects 'Survive 9 waves' on a stage of 1").
- **Round C:**

### #109: Wave rewards also lie in chests by the start: every weapon in the first ten seconds
- **Seen in:** pumpkin-watch, round A; severity minor; area pipeline
- **Symptom:** Straw Sentinel's Sickle Whirl, Crow Charm and Ember Husk ("You get it at wave 3 / 4 / 6") are also in three chests by the barn, 2 to 10 tiles from the start.
- **Root cause:** The model wrote both treasure beats and `wave_cleared` give_item rules for the same items; compile (`packages/pipeline/src/compile/compile.ts`) kept both, and the arena layout places treasure beats in the yard. Two sources were never a finding in verify.
- **Fix:** compile drops treasure beats of items a `wave_cleared` rule gives (regional games); verify warning `item.wave_and_chest` (`packages/verify/src/waves.ts`) for a wave reward that is also a treasure beat or in a chest. Commit on `l-w2`.
- **Check:** `packages/pipeline/src/compile/waves.test.ts` ("drops treasure beats of items a wave_cleared rule gives"), `packages/verify/src/waves-study.test.ts` ("item.wave_and_chest"), mutation case "a wave reward also in a treasure beat".
- **Round C:**

### #69: Nothing to defend in a defend-the-field game: nothing attacks the pumpkins, no way to lose
- **Seen in:** pumpkin-watch, round A; severity major; area pipeline
- **Symptom:** "Defend a pumpkin field through one long night": the three Lantern Pumpkins sit in the yard outside the arena, nothing attacks them, no stage asks to defend them, a death respawns and the game cannot be lost.
- **Root cause:** The model wrote the pumpkins as pylon objects and their fall as a scripted toast, but no objective used them; nothing in compile turns "guard the X" into a `defend` stage, and the arena layout (`packages/worldgen/src/top/arena.ts`) places objects as calm beats in the yard, away from the waves. Verify's `quest.defend_unthreatened` looks at defend stages only, and the checklist had no line for the defence.
- **Fix:** verify warning `quest.unguarded` (`packages/verify/src/waves.ts`): the goal, tagline, twist or loop says guard/defend/protect/keep safe, pylons exist, and no defend stage names one. No compile repair yet: the engine's defend stage restarts when its target falls (`defendFalls` in `packages/sim/src/logic/defend.ts`) rather than losing the game, counts seconds under attack rather than waves, names one object, wave enemies come for the player rather than the pylons, and the arena puts objects in the yard. What is missing is written up in the stream report (W2, phase 2). Commit on `l-w2`.
- **Check:** `packages/verify/src/waves-study.test.ts` ("quest.unguarded"), mutation case "a defend game with nothing to defend".
- **Round C:**

### #67: The ladder's "open" removes every lock and leaves the keys, plates and text behind
- **Seen in:** drowned-archive, round A; severity major; area pipeline
- **Symptom:** "push bookcases onto floor plates, find brass keys": after the ladder no door takes a key, six chests still hold Brass and Vault Keys, the one plate opens a door that opens by hand, and the text still promises the locks.
- **Root cause:** `openFix` (`packages/pipeline/src/stages/fixes.ts`) is the only lock rung of the regional ladder (`verifyAndRepair`, `stages/repair.ts`) and opens every non-boss gate of the game and cuts every key-door and puzzle beat, whatever region the failure named; nothing removed what a lock left (keys are placed by treasure beats, chests and gifts that no gate reads any more; a plate's rule `open`s a door that no longer has a gate). `item.key_unused` is a warning, and the checklist's "keys" line is `has_item_kind key`, which a key to nothing passes.
- **Fix:** `stages/locks.ts` (new): `openRegionsFix(ids)`, a narrow rung before `open`, opens only the gates into, out of and inside the regions the blocking issues and the bots' `stuck` areas name, and cuts the lock beats there only; `deadLocks(spec, before)` removes a key nothing names any more (its chests, treasure beats, shop rows, gifts, drops and the item; refreshText then drops the lines naming it) and a plate whose rules only open doors that lost their lock (with its rule and the push blocks of its region), run by `open`, the narrow open and after every step (`tidyAfterCut`, so spine's cut gates too). Locks join the core of the request (`stages/core.ts`, `core.locks`) when a checklist line names keys or locks and the game has key gates: a step that leaves no key gate is not played, and the job fails with the plain reason if nothing that keeps one passes. `creatorChanges` says which locks opened and which keys went. Stream D's `stages/promises.ts` is not on this branch, so the lock promise is read from the checklist in core.ts; it should move to `PROMISE_RULES` when that lands.
- **Check:** `packages/pipeline/src/stages/locks.test.ts`: the narrow open on Emberwake opens only pinewood's gate and leaves the Summit Gate and its key door; after `open` or `spine` (with the tidy) on Emberwake and Lanternfox every key left is still asked for and no line names a removed key; the plate test; the Job.changes lines; full `open` loses the lock core while the narrow one keeps it.
- **Round C:**

### #66: A door the story opens has no gate, so the player opens it by hand from the first minute
- **Seen in:** hotel-heron, round A; severity major; area pipeline
- **Symptom:** "each caught lie unlocks a new room", but Lady Vane's and Mr. Finch's doors open with one key press from the start, and they stand in the middle of their rooms on a through corridor.
- **Root cause:** rules `vane_lie_broken` and `fake_pearl_proof` `open` `vane_room_door` and `finch_room_door` on story stages, but nothing gives a door that the story opens a gate; a gateless door is the player's to open (`OBJECT_IMPLS.door`, `packages/sim/src/objects/index.ts`). The progression solver sees no gate, so nothing is out of order. The placement follows from the same cause: `packages/worldgen/src/hosts.ts` gives only a gated door a chokepoint of its own ("a gated door has to block the way"); a gateless one is put at its landmark like any prop, which is the middle of a room.
- **Fix:** compile repair `packages/pipeline/src/compile/storydoors.ts` (`gateStoryDoors`, regional games): a door that a rule, a quest stage, a quest reward or a conversation `open`s and that has no gate gets a flag gate on `<door>_opened`, set by a `set_flag` placed next to the `open`. With the gate, worldgen places it as a blocking door, with no worldgen change; stored games are not recompiled, so no stored world changes. New static warning `object.story_door_ungated` (`packages/verify/src/storydoors.ts`) for a stored spec that still has one.
- **Check:** `packages/pipeline/src/compile/storydoors.test.ts` on the shipped hotel-heron spec: verify finds the two ungated story doors, the repair gates both on a flag their rule sets, and the game gets no new static error (the solver opens them through the rule).
- **Round C:**

### #96: Cuts leave dead parts: enemies placed nowhere, keys to nothing, items with no source, a dark cellar with no lantern
- **Seen in:** clockwork-mouse, hotel-heron, round A; severity minor; area pipeline
- **Symptom:** Tick Tock Climb's beetles are written but placed nowhere and the double jump is unobtainable; Pearls in the Snow has two Cellar Keys that open nothing, a dark cellar with no lantern and item text about a cut quest.
- **Root cause:** `spineFix` and the other cuts (`packages/pipeline/src/stages/fixes.ts`) filter regions, people, conversations and objects but keep `enemies` and `items` whole; `tidyAfterCut` (`stages/tidy.ts`) re-homed only abilities the checklist asks for; `refreshText` drops lines naming removed regions, people, items, enemies and objects but quest titles were not among the names `goneNames` (`@gen/verify` text.ts) compares, and lighting is never revisited. The verify codes that see it (`enemy.unused`, `item.unobtainable`, `item.key_unused`) are warnings.
- **Fix:** `stages/leftovers.ts` (`tidyLeftovers`, run by `tidyAfterCut` after every ladder step, only on what the step itself left): an enemy that lost every placement joins a kept region with a fight when the request names it, else it is removed; an item nothing gives and nothing uses is removed; when the light source went, dark regions become night and the light teach beats go. Keys to nothing go with `deadLocks` (#67). `namedEntities` now lists quest titles, so a line naming a cut quest is refreshed (the plain-text "sendable names" list is unchanged).
- **Check:** `packages/pipeline/src/stages/leftovers.test.ts`: on the shipped clockwork-mouse bundle the two `enemy.unused` warnings and Brass Wings go; on hotel-heron the `item.key_unused` and `item.unobtainable` warnings go and the Cold Cellar is no longer dark; after spine and its tidy every enemy is placed; a cut quest's title is a removed name; nothing changes in a game that lost nothing.
- **Round C:**

### #94: A game far shorter than the length asked ships without a word
- **Seen in:** clockwork-mouse, hotel-heron, round A; severity minor; area pipeline
- **Symptom:** Tick Tock Climb asks for about eight minutes and the bots finish in 0:49 to 3:19; Pearls in the Snow asks for fourteen and plays in 1:22.
- **Root cause:** nothing compared the bots' measured play time with `meta.minutes`, before or after the ladder (`verifyAndRepair`, `packages/pipeline/src/stages/repair.ts`); `playtest.region_trivial` is an info note about one region, and the ladder's cuts shorten a game with no check of what is left.
- **Fix:** `stages/pace.ts` (`paceShort`), called where the regional result is finished: the mid bot's median won time, scaled by `PACE.personPerMidBot` (new, additive, in `@gen/spec` tuning; no bot-to-person factor existed: the human profiles' `timeFactor` is a patience ceiling, not a scale), under `PACE.shortShare` of `meta.minutes` adds the warning `pace.short` and the creator line "The game is shorter than asked: about N minutes for a first play, against the M minutes you chose." Warning only; not yet used to send the game back for content before the ladder.
- **Check:** `packages/pipeline/src/stages/pace.test.ts`: both shipped bundles with the study's measured bot times are reported (with the exact creator line); a game near its length, an unwon game and an open world are not.
- **Round C:**
### #128: "Flask Hunt" finds any stash, not flasks
- **Seen in:** cannery-row, round A; severity minor; area pipeline
- **Symptom:** "Find 3 hidden Silver Flasks around Fishtown" paid out on any three secret stashes; the "Silver Flask 0 / 6" chip never moved; the item text said "Find all 10".
- **Root cause:** the mission's stage was compiled as `discover secret`, which counts every secret of the world (stashes, notes and collectibles alike: `discoverCount`, `packages/sim/src/open/explore/logic.ts`), and the objective had no way to count the collectible alone. The collectible's total comes from the world's placements, while its item text kept the model's number. Nothing compared a hunt's words with what its stage counts.
- **Fix:** the `discover` objective takes ref `"collectible"` (additive: the sim counts and guides to the game's collectible only, `explore/logic.ts`, `explore/guide.ts`, `explore/how.ts`; verify's discover checks and the solver accept it; the flesh settle turns it back into `secret` when the world hides no collectible). `settleCollectibleHunts` (`compile/open/flesh/hunt.ts`, before `settleFlesh`): a mission discover of hidden things whose mission names the collectible counts the collectible, its line names it with no district ("Find 3 Lucky Dice"), and a total in a collectible's text goes ("Find them all").
- **Check:** `packages/sim/src/open/explore/explore.test.ts`, "a discover of the collectible counts only the collectible and guides to it" (a stash does not count). Compile test `packages/pipeline/src/compile/open/flesh/hunt.test.ts` (fails on the old compile: the stage stays `discover secret`).
- **Rule:** a hunt for a named thing counts that thing; a count the world decides is not written into text.
- **Not done:** no verify code for a stated total (compile removes it instead); Fog and Rye's two collectible items (Silver Flask and Silver Flasks) are #111's family.
- **Round C:** (to be replayed)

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

### (no issue number: replay gate) The open-world bot softlocks in a room that opens when it is clear, and in a special region it strayed into
- **Seen in:** stored games `flesh-b/make_gta.json` and `flesh-c/make_gta.json` seed 9153 (finale), `flesh-d/make_minecraft.json` seed 9153 ("Bring Nell Home", chained); found by stream C's replay gate runs; area verify (with sim's guide)
- **Symptom:** the gate's verdict on these games flipped with any small timing change: the bot stood in a room whose door opens when the room is clear, one enemy that was no objective target still alive in it, and reported "no walkable path" to the guards next door; in the other game it walked into the finale's den while hunting and stood there.
- **Root cause:** `OpenBot`'s hunt goal (`packages/verify/src/dynamic/open/bot.ts`) only fought the refs the stage names; the guide (`Planner.hunt`, `packages/sim/src/guide/plan.ts`) pointed through the wall at a wanted foe and never said the door opens on clear, so a person was as stuck as the bot. The director's fallback (`director.ts`) went "back outside" only from `int_` interiors, not from a special region. The den was open at all because its key opened nothing (#41).
- **Fix:** `c9ad54a` (the hunt sweeps whatever is hostile after finding no way to its targets; integration and every stream branch), `3e8d6a2` (a strayed hunt goes back out) and `d37d701` ("Defeat the enemies here." with the reason "The door opens when the enemies nearby are defeated."), both on `-openworld` and integration.
- **Check:** `packages/verify/src/dynamic/open/sweep.test.ts` (the stored finale: softlock at 57 s before, done now), `packages/sim/src/guide/guide.test.ts` ("a door held shut by enemies that are not the ones asked for").
- **Rule:** when the bot cannot reach its targets it clears what blocks it and returns from where it strayed, and the guide says why a door is shut.
- **Round C:** (to be replayed)

### #51, #124: A game asked to be tough plays gentle: auto-balance has one target window for every difficulty
- **Seen in:** cannery-row, clockwork-mouse (#51), clockwork-mouse in the real player (#124, filed after round A), round A; severity major (both); area verify
- **Symptom:** Tick Tock Climb (regional) shipped "tough" with boss health x0.38 and damage x0.13; Fog and Rye (open-world city) with boss damage x0.32.
- **Root cause:** the same mechanism as the Bit Bounce cause seen from the other side: the old balance steered every boss to one window (won by the mid-skill bot in 40 to 120 s losing 30 to 70% of its health) whatever the difficulty, so the engine's tough multipliers (boss damage x1.3, player health x0.9) were simply steered away again.
- **Fix:** `02f19117` and `41233739` (`-difficulty` and integration, in Milestone 1): the window is per difficulty and judged with that difficulty's player (practised for tough), and inside the window steering goes on until the share of first-try wins is in the difficulty's range (`HUMAN_PASS.firstTry`: relaxed 60 to 100%, standard 30 to 70%, tough 0 to 40%). Re-verified, Tick Tock Climb's boss gets damage x0.37 (2.8 times what it shipped with) and the practised profile usually wins at the second try; its health stays x0.4 because much of the damage comes from summons multipliers do not scale (#52). Not fixed for Fog and Rye: steering raised Victor Krall's damage to x0.91 and the practised player still won every first try (it heals through the fight), so `steerHumanBoss` kept the first step; stream G names fewer or dearer heals before the finale as what would work. Stream G's status at 10:15 UTC: on its tip `fa5be1e4` (Milestone 2, not in Milestone 1) balance aims at a window per difficulty with that difficulty's player, checked both ways (`human.boss_hard`, `human.boss_trivial`), and the creator's line says when a fight had to be made easier than written (`d4549768`); Fog and Rye is NOT closable by this fix (the player heals through the fight; it needs the hard floor planned for Milestone 2), so #51 stays open. The same mechanism is #124 ("tough is not tough": Tick Tock Climb won in 37 s with no death by the real-player script).
- **Check:** `packages/verify/src/dynamic/human/tough.test.ts`, "a game made as tough (Tick Tock Climb, study round A)" ("was shipped with its boss's damage cut to an eighth", "as shipped, is measured with the practised profile, the tough game's own player", "verified again, is a fight the practised profile wins, but usually not at the first try, at well over the old damage"); as shipped it leans easy for a tough game.
- **Rule:** balance aims inside the chosen difficulty's window, judged with that difficulty's player; a tougher game is plainly harder than a balanced one.
- **Round C:** (to be replayed; round B config 02 re-makes Fog and Rye as tough, config 05 Tick Tock Climb)

### #52: Auto-balance shrinks the boss when minions do the damage, and ships when it misses the window
- **Seen in:** clockwork-mouse, pumpkin-watch, round A; severity major; area verify
- **Symptom:** Tick Tock Climb's owl shipped at health x0.38 and damage x0.13 while every death in its fight came from owlets or the turret.
- **Root cause:** the boss's balance measured all damage taken while the boss lived (`measureFight`, then the human stage's `humanAttempt`) and steered only `<boss>.hp` and `<boss>.damage` (`steerHumanBoss` in `packages/verify/src/dynamic/human/judge.ts`); it never knew who dealt the damage. The summons' share of `<boss>.damage` was lost at their first stagger (`spawnMinion` in `packages/sim/src/boss/helpers.ts` scaled `dmg` after flyer and charger archetypes kept their contact damage aside), and the minion-held shield made fights long, so health was cut too, on the mean of extrapolated kill times. No check said a fight's damage came mostly from adds.
- **Fix:** `728cef79` (`-difficulty` at `fa5be1e4`, Milestone 2, not in Milestone 1): split damage by source (`player_hurt.src`, `human/split.ts`); `<boss>.minions` (sim: health and damage of that boss's summons, kept contact damage included); steering softens the adds first and moves boss health at most x0.8 a round in fights with adds (`splitStep`, `HUMAN_ADDS`); `human.boss_floor` warns when a boss fits only shrunk. Left for the lead (G): the existing `<boss>.damage` key still leaks at a summon's first stagger (not changed, it would change shipped games); a ceiling twin of `human.boss_floor` is missing (Straw Sentinel's stag at tough).
- **Check:** `packages/verify/src/dynamic/human/tough.test.ts` ("is balanced at each difficulty without shrinking the boss to health x0.4": health was x0.4 at all three before); `human/split.test.ts`; `packages/sim/src/boss/boss.test.ts` ("<boss>.minions softens that boss's summons alone").
- **Rule:** balance knows who dealt the damage and softens the summons before it shrinks the boss.
- **Round C:** (to be replayed: round B configs 05, 07)

### #54: A boss the build's playthrough never fought ships unbalanced and unproven
- **Seen in:** drowned-archive (and sky-shepherd), round A; severity major; area verify
- **Symptom:** the Ink Warden was never met by any build playthrough; fought as the quest describes it beats the low and mid bots; the shipped balance was `{}`.
- **Root cause:** the human stage (`packages/verify/src/dynamic/human/stage.ts`) fought only `main.bot.bossStarts`, the bosses the main run met; nothing compared them with the bosses the game requires, so a talk that advanced the main quest past its boss stage left the boss unmeasured and unreported.
- **Fix:** `413aa960` (`-difficulty` at `fa5be1e4`, Milestone 2, not in Milestone 1): `requiredBosses` and `injectedStart` (`human/unmet.ts`); `human.boss_unmet` (error when the win names the boss); the boss is fought from an injected situation and balanced, `from: "injected"`. Not counted as fixed (stream G at 10:15 UTC): one test of this work fails on the merged tree.
- **Check:** `packages/verify/src/dynamic/human/unmet.test.ts` ("is reported, fought from an injected situation and balanced like the others"); on the study bundle, verify reports `human.boss_unmet` for ink_warden. Failing on the merged tree, so the fix is not done.
- **Rule:** every boss the game requires (the win, a main quest's defeat stage, a boss gate) is measured, fought from an injected situation when the run never met it.
- **Round C:** (to be replayed: round B config 06)

### #85: Side activities ship unplayed; the bot remounts every second chasing a far NPC
- **Seen in:** sky-shepherd, round A; severity minor; area verify
- **Symptom:** "Tamsin's Bun Run" timed out twice for the bot, which got off and back on its mount every half second to second about 65 tiles from Fennel; both of Woolwind's activities failed in the study's run and shipped, because the build plays only the missions on the solver's winning path.
- **Root cause:** in `OpenBot.act` (`packages/verify/src/dynamic/open/bot.ts`, the `talk`/`use`/`board` case) the non-human bot travelled to every talk target on foot (`feet = !this.human || ...`), while a plain `go` goal far away rides. A person at the edge of the streamed world flips `guideGoal` (`director.ts`) between `talk` (entity streamed in) and `go` (streamed out), so the bot got down for the talk goal and back up for the go goal, every time the person streamed. `openPlaytests` (`playtest.ts`) plays only `missionPlan`'s missions, which follow the winning path; side missions and activities off it were never run, so no build saw the loop.
- **Fix:** the bot rides to a far person as to a far place: mounted and farther than `driveOver` (48 tiles, the live radius, inside which the person is always streamed and the goal stays a talk) it stays up; nearer it walks the rest as before (riding all the way up changed where the car was left, and the reference city's chained chase "Paper Trail" then failed on seed 1). The human profile is unchanged. `derivedSideStarts` (`dynamic/open/sides.ts`): each side mission or activity the plan does not reach is played once, on the first seed, after the plan's missions and within the same budget, from the planned start of the first story state that holds every quest it requires (a state where its giver has no story mission to offer first, when there is one); a failure there is a warning (`missionIssues`, not story).
- **Check:** `packages/verify/src/dynamic/open/remount.test.ts` (a talk target 60 to 120 tiles away whose goal flips between talk and go each half second: flipping beyond the live radius: reached with no second boarding, first dismount within `driveOver + 4` tiles; times out at 120 s on the old bot). `sides.test.ts`: every off-plan side mission of both reference games has a derived start, and each derived run's issues are warnings.
- **Rule:** a goal that can flip between two kinds as the world streams uses one travel rule for both; every mission a player can take is played by some build run.
- **Not done:** the two reference survival side missions (`s_lanterns`, `s_goat`) fail from their derived starts (warnings: a 300 s cap and grown food the bot does not play); the ladder does not cut a failing side mission yet.
- **Round C:** (to be replayed)

### #97: A wall-jump shaft right after a landing builds a world the bot cannot route while checkWorld passes it
- **Seen in:** clockwork-mouse (reconstruction), round A; severity minor; area verify
- **Symptom:** In the reconstructed Weight Shaft the bot softlocked on every skill while `checkWorld` passed the same world.
- **Root cause:** Not reproduced on the stream L branch (2026-12-14): with `recon-shaft_forced.json` on seed 1257617179, `checkWorld` passes and the high and mid bots cross the shaft in about 25 s and win with the stored balance. The study ran on an earlier commit; which change closed the disagreement was not identified.
- **Fix:** none needed on that branch (stream L); `b06ce38b` (`-regional` only, not in Milestone 1) adds the agreement test so a regression shows.
- **Check:** `packages/verify/src/dynamic/shaft.test.ts` ("clockwork-mouse recon: checkWorld and the high bot agree on the shaft"); it does not fail on that branch's code, so by this file's rule nothing here proves a fix.
- **Rule:** `checkWorld` and the bot must agree on every generated world; a world one passes and the other cannot route is a defect in one of them.
- **Round C:** (to be replayed: round B config 05)

### #99: The top-view bot dies five times on spikes with a free lane beside it
- **Seen in:** hotel-heron (world seed 2), round A; severity minor; area verify
- **Symptom:** On world seed 2 every bot walked into the Cold Cellar's spike room, cut through the spikes toward the exit, died five times and softlocked, while a three-cell lane through the same room was free; the build needed three world rerolls.
- **Root cause:** `TopNav.cost` in `packages/verify/src/dynamic/nav-top.ts` priced a hazard cell at 12 and a cell beside one like open floor, so A* took the short route through a one-cell gap between spikes and a wall; a corner or a hazard return put the body back on the spikes, and the replanned route was the same. Rerolling the world hid it; no check looks for repeated hazard deaths beside a free lane.
- **Fix:** `68e78447` (`-regional` only; the issue comment names the worker commit `2ba3c1b0`): a hazard cell costs 40 and a floor cell next to a hazard 2, so the path prefers a lane with room on both sides and crosses a hazard only when that is the only way. Not done (issue comment): the generator half, a visible clean lane in hazard rooms.
- **Check:** `packages/verify/src/dynamic/nav-top.test.ts` ("hotel-heron, world seed 2: the mid bot crosses the Cold Cellar's spike room without a death"; softlocked with five deaths on the old code).
- **Rule:** the bot's path prefers a lane with room on both sides and crosses a hazard only when that is the only way.
- **Round C:** (to be replayed)

### #114: verify's flag.unused is false for flags read by barks and endings, so its real warnings get ignored
- **Seen in:** cannery-row, round A; severity polish; area verify
- **Symptom:** Fog and Rye's report warned `flag.unused` for flags that barks and endings read, so the real warnings among them were ignored.
- **Root cause (from the fix):** `flagUses` in `packages/verify/src/dialogue.ts` did not count reads in `npcs[].barks[].if` and `open.story.endings[].if`.
- **Fix:** `098fa631` (`-controls` only): `flagUses` counts those reads.
- **Check:** `packages/verify/src/flags.test.ts`, "flag reads (study #114)" ("a flag read only by a bark or only by an ending counts as read", "a flag nothing reads is still reported").
- **Rule:** a flag read anywhere the engine reads flags counts as read.
- **Round C:** (to be replayed)

## sim

### #37: Searching rooms before being asked softlocks: an early clue makes a find stage impossible
- **Seen in:** hotel-heron, round A; severity blocker; area sim
- **Symptom:** A player who picked up the Fake Pearl before its stage and then talked to Mrs. Hale heard "Delivered Fake Pearl."; later "Find the Fake Pearl" could never complete and the guide had no target.
- **Root cause:** `tryDeliver`/`deliveryWanted` in `packages/sim/src/logic/quests.ts` take a quest item for any later deliver stage of an active quest (on purpose), while `OBJECTIVE_IMPLS.collect` counted only what is held plus `gained`, so an item handed in early could never count toward the find stage before it. No test or bot played quest items out of order: the bot follows the guide, which never sends it to a chest before its stage, and the solver models hand-ins only for the current stage.
- **Fix:** `704c1626`, test `99992f1d` (`-regional` and integration): a collect stage's progress also counts what was already handed in for a later deliver stage of the same quest and item (`handedInLater`, `q.got[i]` for i after the stage); the guide (`guide/plan.ts`) subtracts those copies so it does not ask for them again. Early hand-ins stay allowed.
- **Check:** `packages/sim/src/logic/conversation.test.ts` ("an early hand-in counts toward the find stage before it"), `packages/verify/src/solver/conversation.test.ts` ("hotel-heron: the find and bring stages pass when the quest reaches them", stuck at stage 3 on the old code).
- **Rule:** earlier progress counts where the sense of the stage allows: an item handed in early counts toward the find stage before it.
- **Round C:** (to be replayed)

### #39, #71: Open-world mission stages pass on history: "Talk to", "Reach" and an escape pass the tick they begin
- **Seen in:** ringside-couriers, cannery-row, sky-shepherd (#39), ringside-couriers (#71), round A; severity major (#39), minor (#71); area sim
- **Symptom:** in three games whole missions finished on accept, stealth stages never happened and a crew choice that decides the ending was never offered (#39); "Escape the Spire Security" passed 0.1 s after it began with 3 wanted stars still on (#71).
- **Root cause (stream K's design, "as read in the code"):** `OBJECTIVE_IMPLS.talk` reads `g.d.talked` and `reach` reads `g.d.landmarksSeen` (both whole-game memory; the district wrapper in `open/core/district.ts` does the same), and `beginStage` evaluates progress at once: right for a regional quest, wrong for missions that revisit givers and places. `escaped()` with a faction ref is only "not seen this tick", so an escape passes with stars on. Not caught: the bot counts a stage that passes by itself as passed; no check for a stage with zero playing ticks.
- **Fix:** `56153c0` (`packages/sim/src/open/missions/acts.ts`: in a quest with `mission` in an open world, a talk counts a conversation during the stage and a reach holds while the player is there; a save from before the rule keeps the old rule for the stage in progress), `47e96ef` and `39747f7` (verify: `playtest.open_stage_unplayed`, error, for a story stage that passed in the moment it began; the acceptance run checks none did on both reference games), `389dcf6`, `10cfcfa`, `ee68769` (compile merges a stage that repeats the one before and drops a first stage that goes where the mission is taken; the ladder drops an unplayed stage and keeps its actions). Regional quests are unchanged. The table of what counts per objective kind is in `docs/OPENWORLD.md`, Missions. For #71: `56153c0`. In a mission, an escape from the law (the wanted system's faction, or a faction of kind law) also needs the stars under the stage's bound, and never passes in the tick it begins; an escape from a gang stays "out of its sight", as its line says.
- **Check:** `packages/sim/src/open/missions/acts.test.ts` (nine tests; the six for talk, two talks in a row, an old save, reach of a place seen, standing there at the start and the law escape fail on the old code); `packages/verify/src/dynamic/open/unplayed.test.ts`; `packages/verify/src/dynamic/open/open.acceptance.test.ts` (no unplayed stage on either reference game, seeds 1 to 5); `packages/pipeline/src/compile/open.test.ts` "a stage that repeats the one before it (same objective and place) is merged into it" (fails on base code). On the shipped bundles: two_crews_one_route's talks and smoke_at_the_depot's talk with Tommy are now played; the stages that still cannot be acts are reported by name. For #71: `packages/sim/src/open/missions/acts.test.ts`, the law-escape test (fails on the old code).
- **Milestone 1 note (stream K):** on the integration tip `playtest.open_stage_unplayed` is a WARNING (merge `fdcafe5e`): as an error it cost most jobs a second playtest; the sim rule is unchanged. The commit that makes the ladder drop unplayed stages only while the report is an error (`42e5afb8`) is on `-openworld` only, not on the integration tip. Compile-side drops are being added so it can be an error again. K's expectation for round B on the Milestone 1 build: talk and reach stages really played, the finale ending the game, the last place locked.
- **Rule:** (stream K's design) a mission stage asks for its act after it begins, and a story stage with no playing tick is a build error, not something the sim papers over.
- **Round C:** (to be replayed)

### #74: After an escort the guide sends the player to the NPC's home district instead of where the NPC now stands
- **Seen in:** ringside-couriers, round A; severity minor; area sim
- **Symptom:** after an escort the guide named the NPC's home district while the NPC stood where the escort ended.
- **Root cause (stream K):** `Planner.npcWhere` (`packages/sim/src/guide/plan.ts`) worded the place from the NPC's home landmark while the target followed the live entity.
- **Fix:** on `claude/dazzling-turing-xmvez6-openworld` at `aae9d3e9` (Milestone 2; not on the integration tip `8857f0b1`): `e640c58b`, `4a11be9f`.
- **Check:** `packages/sim/src/guide/moved-npc.test.ts`, 3 tests.
- **Rule:** the guide's words and its marker come from the same place: where the thing is now.
- **Round C:** (to be replayed: round B config 01)

### #75: Mission enemies spawn on top of the player and die in a second or two
- **Seen in:** ringside-couriers, cannery-row, round A; severity minor; area sim
- **Symptom:** enemies a mission spawned appeared on top of the player and died within a second or two.
- **Root cause (stream K):** the core `spawn_enemy` places foes within 2.5 tiles of the named place; the open-world fairness floor covered ambient spawners only.
- **Fix:** on `claude/dazzling-turing-xmvez6-openworld` at `aae9d3e9` (Milestone 2; not on the integration tip `8857f0b1`): `460529db` (`packages/sim/src/open/missions/spawns.ts`; `OPEN_FAIR.missionSpawnReach`).
- **Check:** `packages/sim/src/open/missions/spawns.test.ts`.
- **Rule:** the open-world fairness floor (nothing hostile appears inside what the player can see) covers every spawn, a mission's included.
- **Round C:** (to be replayed: round B configs 01, 02)

### #90: "Drive to" for a goat you ride: mounts are worded as cars
- **Seen in:** sky-shepherd, round A; severity minor; area sim (with pipeline)
- **Symptom:** Woolwind tells the player to "Drive to the Long Rope Bridge" on a ridden sky-goat.
- **Root cause:** every engine-written line about vehicles had car words written into it, with two unrelated special cases for mounts; in Woolwind the drive stages came from the ladder turning escorts into drives, and the pipeline's `openStepPhrase` then wrote "Drive to". Not caught because the tests used only the city fixture and no text check ties the verb to the vehicle kind.
- **Fix:** `4cbfe7e` (stream C, `-mechanics` only): one table `VEHICLE_WORDS` (`packages/spec/src/vehicle-words.ts`: drive, ride, sail; get in or on; the noun) read by the sim through `guide/ride.ts` and by the pipeline's text pass; a line that names no vehicle takes the words of what the player is in, else of what the game has. Still open: compile's default stage text (`compile/open/missions.ts`) says "Drive to" when a model leaves a stage line empty, and model-written dialogue is not checked for the verb.
- **Check:** `packages/sim/src/guide/ride.test.ts` (9 cases fail on the old code, e.g. "in a game of mounts it says Ride and Get on", "in Woolwind's mix of goats, a cart and a skimmer it says Ride"), `packages/spec/src/vehicle-words.test.ts`, `packages/pipeline/src/text/open-text.test.ts` ("a game of mounts rides, a game of boats sails, the city still drives"), `packages/runtime/src/ui/labels.test.ts`.
- **Rule:** every vehicle word comes from one table by vehicle kind (`VEHICLE_WORDS`).
- **Round C:** (to be replayed)

### #91: Riding a mount over a building's doorway takes the rider inside on foot
- **Seen in:** sky-shepherd, round A; severity minor; area sim
- **Symptom:** the Wind Road Race starts on a mill's doorstep; riding over the doorway puts the player inside on foot and the mount is left behind.
- **Root cause:** `checkExits` took any exit the player's centre touched, and a driver's centre is the vehicle's, so every vehicle kind entered buildings and left the vehicle behind (cars too). Not caught because no test drove over a door, and activities such as races are not part of the build's proof.
- **Fix:** `021dda8` (stream C, `-mechanics` only): a riding or driving player does not take an exit; a hint and the guide line say to get off first.
- **Check:** `packages/sim/src/open/vehicles/doorway.test.ts`, "doorways and vehicles (#91)" (8 cases fail on the old code, including "a race that starts on a doorstep is started and its first checkpoint passed in the saddle").
- **Rule:** a driving or riding player does not take an exit.
- **Round C:** (to be replayed)

### #92: Engine grammar of names: "Defeat the Victor Krall", "3 Relay Mast As", "in Clock Face"
- **Seen in:** cannery-row, ringside-couriers, clockwork-mouse, drowned-archive, round A; severity minor; area sim
- **Symptom:** the engine's instructions read "Defeat the Victor Krall in Krall Cannery.", "Defeat the Governor Calder", "Smash 3 Relay Mast As" and "Defeat the Brass Owl in Clock Face."
- **Root cause:** the shared name helpers in `packages/spec/src/words.ts`, used by the sim's guide (`packages/sim/src/guide/names.ts`) and the pipeline's templates: `bossInSentence` gave "the" to any two-word name whose first word was not a known title and could not tell a person from a title; "governor" was not a title; `plural` added "s" to a trailing letter label; `placeInSentence` did not know "face" as a kind of place and treated "Warden's Vault" like "Bram's Dock". Guide tests had no boss with a personal name.
- **Fix:** `c484f86c` (`-regional` only). `bossInSentence(name, { person })` (optional, additive) and `bossIsPerson(boss, npcs)`: a boss who is also a character takes no article; more titles; a possessive whose owner is an office takes "the"; more kinds of place; a name ending in a label pluralises its noun ("Relay Masts"). Fixture strings that change: "in Keeper's Hut" -> "in the Keeper's Hut" (side_emberwake), "in Post Office" -> "in the Post Office" (top_lanternfox), "in Quay Loft" -> "in the Quay Loft" (open_saltmarrow).
- **Check:** `packages/spec/src/words.test.ts` ("names from the study (#92)") and `packages/sim/src/guide/guide.test.ts` (instruction "defeat a person": "Defeat Victor Krall on the Marsh Road. ..."). Both fail on the old helpers.
- **Rule:** engine text decides articles and plurals from what the name is (a person, an office, a kind of place, a label).
- **Round C:** (to be replayed)

### #92: engine grammar with names
- **Seen in:** cannery-row, ringside-couriers, clockwork-mouse, drowned-archive, round A; severity minor; area sim
- **Symptom:** the engine's instructions read "Defeat the Victor Krall in Krall Cannery.", "Defeat the Governor Calder", "Smash 3 Relay Mast As" and "Defeat the Brass Owl in Clock Face."
- **Root cause:** the shared name helpers in `packages/spec/src/words.ts`, used by the sim's guide (`packages/sim/src/guide/names.ts`) and the pipeline's templates: `bossInSentence` gave "the" to any two-word name whose first word was not a known title and could not tell a person ("Victor Krall") from a title ("Iron Golem"); "governor" was not a title; `plural` added "s" to a trailing letter label; `placeInSentence` did not know "face" as a kind of place and treated "Warden's Vault" like "Bram's Dock". Guide tests had no boss with a personal name.
- **Fix:** `bossInSentence(name, { person })` (optional, additive) and `bossIsPerson(boss, npcs)`: a boss who is also a character (same id or name) takes no article; the sim's `bossName` and the pipeline's templates (`bossSay`) pass it. More titles (governor, inspector, doc, ...); a possessive whose owner is an office takes "the" ("the Warden's Vault", "the Governor's Spire"); more kinds of place (face, floor, office, lobby, loft, ...); a name ending in a label ("Relay Mast A", "Pump 2") pluralises its noun ("Relay Masts"). Fixture strings that change: "in Keeper's Hut" -> "in the Keeper's Hut" (side_emberwake), "in Post Office" -> "in the Post Office" (top_lanternfox), "in Quay Loft" -> "in the Quay Loft" (open_saltmarrow). Commit "words: persons, offices, labels and more places in engine text (#92)" on l-w4.
- **Check:** `packages/spec/src/words.test.ts` ("names from the study (#92)": Victor Krall with the person hint, Governor Calder, Clock Face, Warden's Vault, Relay Mast A) and `packages/sim/src/guide/guide.test.ts` (instruction "defeat a person": "Defeat Victor Krall on the Marsh Road. ..."). Both fail on the old helpers.
- **Round C:**

## worldgen

### #44: Floating sky islands, rope bridges and wind roads come out as one continuous ground with dirt paths
- **Seen in:** sky-shepherd, round A; severity major; area worldgen
- **Symptom:** "Floating islands joined by bridges" came out as continuous ground.
- **Root cause (stream K's design):** `packages/worldgen/src/open/` has no layout in which districts are separate land: water exists only as coast, lake and river inside a district, and `sky_islands` is a texture set. Nothing compares asked geography with the built world.
- **Fix:** part, on `claude/dazzling-turing-xmvez6-openworld` at `aae9d3e9` (Milestone 2; not on the integration tip `8857f0b1`): `5887c89` (`spec.open.layout: "islands"`, additive; `packages/worldgen/src/open/islands.ts`: a channel along every district border and the map edge, one bridge per connection), `ae144c6` (car routes, the bot and traffic over bridges). Still open: the pipeline does not set the field yet, and the renderers draw a sky channel as water (stream B).
- **Check:** `packages/worldgen/src/open/islands.test.ts` (14 tests; with the whole channel blocked no walkable component holds two districts' land, which fails on a land world; a golden hash for an islands probe; both land golden hashes unchanged) and `packages/verify/src/dynamic/open/islands.test.ts` (5 tests).
- **Rule:** a world asked for as islands is built as islands, every district entered only by its bridges, and the generator proves it.
- **Round C:** (to be replayed: round B config 04, once the pipeline sets the field)

### #68: In a wave arena the boss is live from the start instead of after the last wave
- **Seen in:** pumpkin-watch, round A; severity major; area worldgen
- **Symptom:** In Straw Sentinel the Harvest Moon Stag ("comes in the last wave") stands in the arena from the start, is fought during waves 1 and 2, and dies before wave 3; waves 8 and 9 are never played.
- **Root cause:** `packages/worldgen/src/top/arena.ts` puts every fight beat (`waves`, `boss`) in the one arena room, and `top/beats.ts` spawns the boss live; wave enemies were dormant (`w<n>_` spawns woken by `logic/waves.ts`), the boss had no such hold. Nothing caught it: the bot wins either way, and no check compared when a boss can be met with the survive stages before the stage that names it.
- **Fix:** `top/arena.ts`: when a region with waves (and enemies to fill them) has its boss beat after its waves beat, the boss spawn is dormant. The sim wakes a dormant boss spawn when the area's last wave is cleared (`packages/sim/src/logic/waves.ts`, intro plays then), spawns it on later visits once the waves are done (`area.ts`), and a boss-phase injection of a held boss stands for the situation after the waves (`inject.ts`). Verify warning `quest.boss_before_waves` (`packages/verify/src/waves.ts`): a defeat stage after survive stages whose boss is in the fight from the start. Of the stored games only pumpkin-watch's world changes. Commit on `l-w2`.
- **Check:** `packages/worldgen/src/top/arena.test.ts` (the boss spawn is dormant on the pumpkin-watch bundle; live when the boss beat comes first or there are no waves); `packages/sim/src/logic/waves-boss.test.ts` (absent through the waves, present with its fight started after the last); `packages/verify/src/waves-study.test.ts` and the mutation case "a boss met before the waves the quest asks to survive".
- **Round C:**

- **Fix:** `bd2bdd45` (`-regional` only). `top/arena.ts`: when a region with waves has its boss beat after its waves beat, the boss spawn is dormant. The sim wakes a dormant boss spawn when the area's last wave is cleared (`packages/sim/src/logic/waves.ts`), spawns it on later visits once the waves are done (`area.ts`), and a boss-phase injection of a held boss stands for the situation after the waves (`inject.ts`). Verify warning `quest.boss_before_waves`. Of the stored games only pumpkin-watch's world changes.
- **Check:** `packages/worldgen/src/top/arena.test.ts` (the boss spawn is dormant on the pumpkin-watch bundle; live when the boss beat comes first or there are no waves); `packages/sim/src/logic/waves-boss.test.ts`; `packages/verify/src/waves-study.test.ts` and the mutation case "a boss met before the waves the quest asks to survive".
- **Rule:** a boss the quest names after survive stages is held until the last wave is cleared.

## runtime

### #103: The open-world map legend calls every law faction "the police"
- **Seen in:** ringside-couriers, round A; severity minor; area runtime
- **Symptom:** Rain Courier's map legend called Spire Security "the police".
- **Root cause (stream K):** constant names in `packages/runtime/src/ui/open/markers.ts`.
- **Fix:** on `claude/dazzling-turing-xmvez6-openworld` at `aae9d3e9` (Milestone 2; not on the integration tip `8857f0b1`): `96a88d5d` (`markerName(icon, law)`).
- **Check:** `packages/runtime/src/ui/open/open.test.ts`.
- **Rule:** HUD labels take the game's own names (the law faction's name), never a fixed word.
- **Round C:** (to be replayed: round B config 01)

## assets

### #58: Library gaps: no goat mount, no scarecrow or crow, no hotel interior, no clockwork owlet
- **Seen in:** sky-shepherd, clockwork-mouse, hotel-heron, pumpkin-watch, round A; severity major; area assets
- **Symptom:** the games asked for things the library could not draw (a goat mount, a scarecrow hero, crows, a clockwork owlet, a hotel or clock interior).
- **Root cause:** library gaps (stream I's table: the pictures did not exist).
- **Fix:** `d13cadc4`, `924a1316` and `cb3740dc` (`-art` only): 41 jobs, 65 assets ($1.87): a 1930s cast and vehicles, two riding goats, a sail skimmer, a scarecrow hero, a librarian hero, an inspector, a hotel porter, a talking goat, a crow, a clockwork owlet, a bookcase golem, a hostile scarecrow, a hotel lobby, the inside of a clock, a bookcase on rollers, thrown tools. Not done: stateful named objects (a jewel-box chest, a bell switch), portraits.
- **Check:** `packages/pipeline/src/assets/study-a-coverage.test.ts`, describe "#58: the library covers the kinds the study's prompts asked for" (13 tests over sky-shepherd, pumpkin-watch, hotel-heron, clockwork-mouse). Each resolves the slot twice: on the library without this round's art the pick is flagged poor (it fails on the old library); on today's library the pick carries the kind's word (goat, scarecrow, crow, desk, safe, fireplace, owl, bell) and is not poor. Stream I, `claude/dazzling-turing-xmvez6-art` at 67056960.
- **Rule:** none stated by stream I beyond the picker's: a slot the library cannot draw as its kind is flagged `kindMismatch`, so its sprite is made (#55, #56).
- **Round C:** (to be replayed)

### #89: A 1930s town gets modern cars and a vending machine: no era axis, no period art
- **Seen in:** cannery-row, round A; severity minor; area assets
- **Symptom:** a foggy 1930s harbour drew a compact hatchback, a box truck, a light-bar police cruiser and a lit vending machine for a street light.
- **Root cause:** nothing in the resolver read an era: art sets were chosen by biome and setting only (`themeArtBiome`, `settingOf`), and the library had no period art to prefer.
- **Fix:** picker half `00a7b0e7` (`-art` only): `eraOf(spec)` and `presentDay(asset)` in `packages/pipeline/src/assets/setting.ts`; `rank` in `offline.ts` ranks present-day art down and art with the role `period` up, in period games only. Library half `d13cadc4` and `cb3740dc` (`-art` only): a 1930s cast, seven vehicles and seven pieces of street furniture with role `period`. Stream I's table lists no remaining gap for #89; the picker entry said the box truck, the police cruiser and the motorbike stay until period art exists, which those commits add.
- **Check:** `study-a-world.test.ts` > "#89": `eraOf` names Fog and Rye and no other study game or fixture; its street light and coupe are not present-day (fails on the old resolver); an asset tagged `period` wins the beer truck in Fog and Rye and nowhere in Rain Courier.
- **Rule:** a period game ranks present-day art down and period art up, and period art stays out of other games.
- **Round C:** (to be replayed)

## web

## server

### #47: A failed job says only "Something went wrong"; a cut game keeps no build record
- **Seen in:** clockwork-mouse, ice-shelf, round A; severity major; area server
- **Symptom:** the arctic job failed after ten minutes with the generic sentence and no reason, ladder record or verify report; Tick Tock Climb shipped cut to one boss arena and nothing of the game as written or of the ladder's runs was kept, so why the places were cut could not be found out.
- **Root cause:** `runJob` (`packages/server/src/jobs/run.ts`) kept only `out.bundle`, `out.cost` and `out.changes` of a finished run and only a generic message of a failed one; `runPipeline` (`packages/pipeline/src/run.ts`) dropped the `debug` that `runPipelineDetailed` returns (notes, sections, ladder), and the `detail` a `PipelineError` carries (notes, ladder, issues, sections) was only logged. No contract field carried a build record and no test asked for one to be stored. (The failure reason on the job, `Job.failure`, was added earlier by the stream lead.)
- **Fix:** `2d6edb11` (`-gallery` and integration). Additive `PipelineOutput.record?: BuildRecord` in `@gen/spec` (`pipeline.ts`); `runPipeline` fills it from the run (`buildRecordOf`: report, repair rounds and ladder, notes, timings, cost breakdown, text counts, the authored sections). The server keeps one record per job, finished or failed (`jobs/record.ts`): the pipeline's record, or a typed read of the error's `detail` (`failureDetail`), plus the job's failure, changes, cost and seconds, capped at 350 KB by dropping the largest parts first, never failing the job. It is stored with the job records (`Storage.putBuildRecord`: local `db/builds/<jobId>.json`, a DynamoDB item `build#<jobId>` on AWS), not in the bucket, because the CDN serves every bucket key. `docs/OPERATIONS.md` says where it is and how to read it.
- **Check:** `packages/server/src/jobs/record.test.ts`, "the build record (issue #47)": a finished job and a failed job (fake pipeline "unplayable", a `PipelineError` with detail) each leave a record with the report or the ladder, issues and the game as written; a crash leaves the failure; the record is not reachable through `/api/files/` and not under `files/`; the cap holds. `packages/server/src/storage/aws.test.ts` (the record is a table item) and `packages/pipeline/src/run.test.ts`, "hands the host a build record ... (issue #47)". All fail before the change (no `getBuildRecord`, no `record`).
- **Rule:** every finished or failed job keeps a build record (report, ladder, game as written) where operators can read it and the CDN cannot serve it.
- **Round C:** (to be replayed: every round B job has a record)

### #113: While the plan is written the progress screen shows 5% and every stage pending
- **Seen in:** ringside-couriers, round A; severity polish; area server
- **Symptom:** for 112 s while the plan was written, and 85 s while it was revised, the progress screen showed 5% with every stage pending and no note.
- **Root cause:** the real plan writer (`runPlanDetailed`, `packages/pipeline/src/plan.ts`) never called `host.progress`, and the server's `planPhase` (`packages/server/src/jobs/run.ts`) wrote nothing to the job's stages before it; only the build (`run.ts`) set `brief` running. The server's fake pipeline and the web mock did report "Writing the plan", so every test and the local site looked right: no test ran the plan phase with a plan writer that reports nothing.
- **Fix:** `ae241ad2` (`-gallery` and integration). `planPhase` sets the design stage running at 8% with "Writing the plan" or "Revising the plan with your change" before it calls the pipeline; `runPlanDetailed` reports the same notes, "Writing the story" for an open world's bible, and "Plan ready" when done; the fake and the mock use the same revision note.
- **Check:** `packages/server/src/review.test.ts`, "while the plan is written or revised the design stage runs with a note, even when the pipeline reports nothing (issue #113)" (fails on the old `planPhase`); `packages/pipeline/src/plan.test.ts`, "shows the design stage running with a plain note while the plan is written and revised (issue #113)".
- **Rule:** the server shows a running stage with a note for every phase it waits on, whatever the pipeline reports.
- **Round C:** (to be replayed)
