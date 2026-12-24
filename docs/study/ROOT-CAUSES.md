# Root causes of the study's issues

One entry per root cause behind the GitHub issues of the playthrough study that began on 2026-12-14 (label `study-2026-12-14`), written by the stream that fixed it. When one cause explains several issues, its heading lists all of them. Stream J owns this file's shape, collects the streams' entries from their branches and checks every entry in round C by replaying the game that showed the defect. The games and their docs are in [2026-12-14/](2026-12-14/); the harness is described in [README.md](README.md); what to look at after each deploy is [2026-12-14/CHECK-AFTER-DEPLOY.md](2026-12-14/CHECK-AFTER-DEPLOY.md).

An entry is complete only when all seven lines are filled. "Check" must be something a machine runs that **fails on the old behaviour**: a test (file and name), a verify code, or a compile repair with its test. A fix without one is not done; such entries say "Check: none named yet". "Rule" is the rule that keeps the same class of defect out of new games, as the stream stated it or as its fix enforces it.

Branch names below are short: "integration" is `claude/dazzling-turing-xmvez6`, and `-regional`, `-openworld`, `-art` and the like are `claude/dazzling-turing-xmvez6-regional` and so on. As collected on 2026-12-14 at about 09:35 UTC and brought up to date at about 10:20 UTC, **no fix below is on `main` yet**; each Fix line says which branches hold it. Milestone 1 is what the integration branch holds when the lead pushes it to `main`; at 11:03 UTC its tip is `8857f0b1`. It holds the fixes of streams A, B, C, D, E, F, H, I, K's Milestone 1 tip (merge `fdcafe5e`), G's Milestone 1 tip and `d4549768`, and stream L's four blockers; not L's later work on `-regional`, G's later work on `-difficulty` (`fa5be1e4`), K's `42e5afb8` or K's Milestone 2 work (`aae9d3e9`) (see [2026-12-14/CHECK-AFTER-DEPLOY.md](2026-12-14/CHECK-AFTER-DEPLOY.md), column "In Milestone 1").

Whether each entry's check really fails on the round's base commit is measured by `scripts/study/prove-causes.mjs`; the result is [PROOF.md](PROOF.md).

Which fixes are in Milestone 1 is decided in [2026-12-14/CHECK-AFTER-DEPLOY.md](2026-12-14/CHECK-AFTER-DEPLOY.md), measured commit by commit against the Milestone 1 tree `065061ef`. Remarks inside entries such as "not on the integration tip `8857f0b1`" were written before that tree existed; where they disagree with the checklist, the checklist is right.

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
- **Check:** `packages/pipeline/src/compile/open/stages.test.ts` (the finale win action, the delivery), `packages/pipeline/src/compile/open/tiers.test.ts` (a ladder authored out of line compiles winnable with every tier kept; fails with the alignment off), `packages/pipeline/src/stages/open-ladder.test.ts` (an unreachable win unrelated to tools changes no tier), `packages/sim/src/open/core/night.test.ts` (the hidden bed), verify `mutations.test.ts` (delivery to a door). Replayed offline from the stored stand-in run: `replay.ts --ladder` passes on the first full run in 44.5 s with all four tiers, all five regions and all eleven missions (before: six full runs, no tiers, a mission and the mast repair lost). The mutations case is `packages/verify/src/mutations.test.ts`, the table row named "deliver to a door" (stream K).
- **Rule:** a win action never comes before the finale's last stage, and a ladder step lowers only what the failure names (one tool chain or one block by one tier), never every tier at once.
- **Round C:** (to be replayed; round B config 03 re-makes the prompt on the live site)

### #35: A greeting carrying advance_quest passes two stages: bosses and waves skipped, won in a minute
- **Seen in:** drowned-archive, pumpkin-watch, hotel-heron, round A; severity blocker; area pipeline (with the sim and the solver)
- **Symptom:** Talking to the person a "Talk to" stage names completed that stage and the next: The Drowned Archive was won in 76 s without the Golem or the Ink Warden, Straw Sentinel's mentor skipped "Survive 5 waves", Pearls in the Snow never showed "Find the Torn Glove".
- **Root cause:** Models write `advance_quest` on the first node of the conversation of the person their own talk stage names (30 of 34 stored regional games with a talk stage), reading the vocabulary line as "how a talk stage completes". The sim completes the talk stage when the conversation opens (`interactNpc` in `packages/sim/src/logic/dialogue.ts` adds to `talked`, then `tryDeliver`/`updateQuests` pass it) and the node's action (`advance_quest -> completeStage`, `logic/index.ts`) then completed the next stage. Compile (`compile/logic.ts`) only checked the action's ref was a quest, and the solver (`verify/src/solver/search.ts`) let any conversation's `advance_quest` complete any current stage, so the skip was a legal winning route and no check saw it.
- **Fix:** `704c1626` (sim), `328b8643` (solver), `d35c5277` (compile and verify), on `-regional` and integration: a conversation notes the stage of every active quest when it opens, before talking and hand-ins run; an `advance_quest` in its nodes or choices completes that stage only while it is still current (a quest started in the conversation counts from stage 0), and never a defeat, survive, defend or clear stage. Rules, stage `then` lists and rewards are unchanged. The solver walks conversations the same way. Compile removes an `advance_quest` in the conversation of a person a talk stage of the same quest names (`compile/spent.ts`); verify warns `quest.action_spent` on stored specs that still carry one (`verify/src/spent.ts`). An engine rule, so published games are fixed too. Also: this commit (704c1626 sim, 328b8643 solver, d35c5277 compile and verify): a conversation notes the stage of every active quest when it opens, before talking and hand-ins run; an `advance_quest` in its nodes or choices completes that stage only while it is still current (a quest started in the conversation counts from stage 0), and never a defeat, survive, defend or clear stage. Rules, stage `then` lists and rewards are unchanged. The solver walks conversations the same way. Compile removes an `advance_quest` in the conversation of a person a talk stage of the same quest names (`compile/spent.ts`); verify warns `quest.action_spent` on stored specs that still carry one (`verify/src/spent.ts`).
- **Check:** `packages/sim/src/logic/conversation.test.ts` ("a conversation's advance_quest passes the stage current when it opened, once"), `packages/verify/src/solver/conversation.test.ts` ("talking to someone again never passes a boss stage"; "stored games: talking to the first person advances exactly one stage" over the three bundles), `packages/pipeline/src/compile/spent.test.ts` (compiled without the action; `quest.action_spent` on the stored form). All fail on the old code.
- **Rule:** an `advance_quest` in a conversation belongs to the stage that was current when the conversation opened, and a conversation never completes a stage that must be played (defeat, survive, defend, clear).
- **Round C:** (to be replayed)

### #36: The accusation decides nothing: all three choices win, and the labels give it away
- **Seen in:** hotel-heron, round A; severity blocker; area pipeline
- **Symptom:** In Pearls in the Snow every accusation in Mr. Bram's conversation (Finch, Vane, Bram) wins with "Mr. Finch is caught"; the wrong-answer line plays in the same tick as the win, and the labels say which answer is right ("(the pearls go back to Mrs. Hale)").
- **Root cause:** The model tied the win to "a choice was made": every option sets `accused`, the main quest's last stage is `choice accused`, and the outcome flags `chose_finch` / `chose_wrong_guest` are read by nothing. Regional games have no ending system, so a deciding choice can only be built with `lose` on the wrong options, which nothing in compile (`packages/pipeline/src/compile/compile.ts`) produced or required. Nothing stopped it: verify had only `flag.unused` (a warning), the checklist's `has_choice` passes on any choice, the solver branches on every option but every branch won, and the bot picks the first option. The labels follow the "choice with visible consequence" pattern card literally.
- **Fix:** `5c044752`, `2213f1a9`, `0f605b9a` (`-regional` and integration): `packages/verify/src/choices.ts` (verify error `choice.decides_nothing`, warning `choice.label_spoils`); `packages/pipeline/src/compile/deciding.ts` (compile repair, also the `deciding` static code rung `decidingFix` in `stages/repair.ts`): when code can tell which option is right (an option already losing, an outcome flag or the line an option leads to naming a bad outcome, or the win text naming whom only one option picks) the wrong options get a `lose` with the game's own wrong-outcome line and stop setting the stage's flag, and bracketed consequences leave the labels; otherwise the spec is left alone and the error's hint asks the model repair for the `lose`. `packages/verify/src/dynamic/choices.ts` adds a `choices` dynamic stage that plays every option from the main run's situation. The prompt half (`fe3a4937`, `-regional` only: the dialogue prompt says choice labels name the action and a deciding choice loses on wrong options) was reverted by stream L (`30accc67`) until real-model evidence: a smoke run of the detective prompt with the default models (`265dd734`) did not show the sentence producing losing options; it moves to Milestone 2. Not addressed (stream L's issue comment): only three of the six guests can be accused. Also: `packages/verify/src/choices.ts` (verify error `choice.decides_nothing`, warning `choice.label_spoils`); `packages/pipeline/src/compile/deciding.ts` (compile repair, also the `deciding` static code rung `decidingFix` in `stages/repair.ts`): when code can tell which option is right (an option already losing, an outcome flag or the line an option leads to naming a bad outcome, or the win text naming whom only one option picks) the wrong options get a `lose` with the game's own wrong-outcome line and stop setting the stage's flag, and bracketed consequences leave the labels; otherwise the spec is left alone and the error's hint asks the model repair for the `lose`. `packages/verify/src/dynamic/choices.ts` adds a `choices` dynamic stage that plays every option from the main run's situation. Commits on branch `l-w2` (see the stream log).
- **Check:** `packages/verify/src/choices.test.ts` ("fires on the stored hotel-heron game"), the mutation case "a final choice that decides nothing" in `packages/verify/src/mutations.test.ts`, `packages/verify/src/dynamic/choices.test.ts` (all three accusations win in the sim before; the probe stage catches a flag read only by a toast), `packages/pipeline/src/compile/deciding.test.ts` (after the repair the sim wins on Finch and loses on Vane and Bram). `scripts/replay.ts docs/study/2026-12-14/bundles/hotel-heron.json` now FAILs with `choice.decides_nothing`; `--ladder` repairs it and passes.
- **Rule:** a choice the story says decides the ending must lead to at least two different outcomes (wrong options lose), and its labels name the action, not the result.
- **Round C:** (to be replayed)

### #38: A climbing platformer ships as one flat boss arena: no climb, rooms, jumps or hazards
- **Seen in:** clockwork-mouse, round A; severity blocker; area pipeline
- **Symptom:** a "climb up a giant clock" precision platformer (four places with jumps, hazards, moving platforms and a vertical shaft) shipped as one flat 130 x 32 boss arena with no jump, hazard or moving part; the creator was told only that three places were cut.
- **Root cause:** the regional ladder's last rungs in `packages/pipeline/src/stages/fixes.ts` were genre-blind: `bareRegionsFix` and `spineFix` filtered every region's beats to a fixed `ESSENTIAL` set (intro, npc, shop, landmark, treasure, boss, exit, rest, waves) that holds none of a platformer's beats, and `spineFix(true)` ("single") kept only the final boss's region. `verdict` (and `verifyAndRepair` in `stages/repair.ts`) accepted any rung the mid bot won, and nothing compared what shipped with the genre and structure that were authored, so the checklist lines the cut broke (`min_regions`, `uses_layout`) were reported as non-blocking misses. Why the ladder ran that far on this game: after the first seed only boss-class faults were left (`inject.boss_phase` even with the player invulnerable, clockwork-mouse-02, G's #53), which no rung that cuts places can fix.
- **Fix:** `d0b5a144`, `0b241b9d` (`-regional` and integration). `stages/core.ts` (new) derives the core of the request from the genre recipe (`@gen/design`) and the authored skeleton: the recipe's challenge beats the game was written with (platforming, hazards, gauntlet, combat_room, waves, moving_platforms, vertical) and, for a game written with two or more places whose genre is not a single-arena one, at least two places. `trim`, `bare`, `spine` and `last_resort` keep the simplest core beat in each region that had one; `single` is not offered when the core needs more than the final place. A rung whose result lost the core (`structure.core_lost`) is not played; when no rung that keeps it passes, the job fails with a plain reason (`PipelineError`, `detail.code` `structure.core_lost`, `detail.tried`; `Job.failure.codes` starts with `structure.core_lost`), naming the boss when the fight is what still failed. `creatorChanges` now says when a kept place lost its jumps, hazards or climbs. Callers that pass no core get today's result. Making the climb itself pass depends on #53 (not fixed). Also: `stages/core.ts` (new) derives the core of the request from the genre recipe (`@gen/design`) and the authored skeleton: the recipe's challenge beats the game was written with (platforming, hazards, gauntlet, combat_room, waves, moving_platforms, vertical) and, for a game written with two or more places whose genre is not a single-arena one, at least two places. `trim`, `bare`, `spine` and `last_resort` keep the simplest core beat in each region that had one; `single` is not offered when the core needs more than the final place. A rung whose result lost the core (`structure.core_lost`) is not played; when no rung that keeps it passes, the job fails with a plain reason (`PipelineError`, `detail.code` `structure.core_lost`, `detail.tried`; `Job.failure.codes` starts with `structure.core_lost`), naming the boss when the fight is what still failed. `creatorChanges` now says when a kept place lost its jumps, hazards or climbs. Callers that pass no core get today's result. Commits on branch `l-w3` (see the stream log).
- **Check:** `packages/pipeline/src/stages/flat-arena.test.ts` ("when only a one-region game would pass, the ladder fails the job or keeps several places with a climbing beat"), through `verifyAndRepair` with a fake verifier, importing only modules present on the base f6758bc6: on the base it fails by assertion ("shipped a single region: expected 1 to be greater than 1"; run in a worktree of the base), and passes now. Also `packages/pipeline/src/stages/core.test.ts` (five of its tests fail on the old code: bare keeps one core beat per region, spine keeps a core beat in the start region, single refused, the plain sentence on `Job.changes`, and "when only the single flat arena would pass, the job fails with a plain reason and structure.core_lost" with a fake verifier); "without a core every rung gives exactly today's result" holds the default. Replay: `pnpm tsx scripts/replay.ts --ladder --genre precision_platformer ../../docs/study/2026-12-14/data/clockwork-mouse/repro/recon-full.json` now fails with the plain reason instead of shipping `clock_face` alone.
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
- **Check:** `packages/verify/src/dynamic/open/chase-run.test.ts`, "the bot wins it against a crewless and a crewed Street Racer" (base seam: drives `OpenBot` directly, not through `playtest.ts`, whose name the proof harness takes for a test helper; copied alone onto `f6758bc6` it fails in 4 s with "time cap of 300s reached" on the crewless racer, passes now in 6 s); also `packages/verify/src/dynamic/open/chase.test.ts` (same chase, three cases); sim tests for the driven target, the chase start and the ram rule; compile and ladder chase tests.
- **Base-seam check (stream K, to be pushed on `-openworld`):** `packages/verify/src/dynamic/open/chase-run.test.ts`, "the bot wins it against a crewless and a crewed Street Racer" (drives OpenBot directly; on f6758bc6 it fails in about 4 s with "time cap of 300s reached" on the crewless racer; passes on the branch in 6 s). The older `chase.test.ts` also runs on the base and fails there; the first proof run misfiled it (a helper-detection fault in `prove-causes.mjs`, since fixed).
- **Rule:** a chase is playable before the ladder touches it (the target is driven, waits for the player's ride, and can be rammed down), and the ladder tries a fairer chase before it softens it or makes it a drive.
- **Round C:** (to be replayed: round B config 01, Milestone 2 build)

### #45: A build that cannot be proven spends ten minutes and the whole model budget before it fails
- **Seen in:** ice-shelf, round A; severity major; area pipeline
- **Symptom:** the last model call ended four and a half minutes before the failure; $2.12 for no game.
- **Root cause:** verification runs only on the complete spec (`runPipelineDetailed`, `packages/pipeline/src/run.ts`); nothing looks at the tool ladder when districts, blocks, tools, recipes and seals first exist (the preview compile after the skeleton and crafting stages).
- **Fix:** part, `61c434d` (`-openworld` and integration): the job now carries a note from that preview ("tool ladder before the fill: whole" or what is out of reach), at no model cost, and compile mends the ladder there. Not done: re-asking the crafting stage or failing early when the preview's solver finds no win (it adds a prompt path; measured saving on this game about a quarter of the spend and four minutes). Stays open for that part.
- **Check:** `packages/pipeline/src/compile/open/ladder-preview.test.ts`, "the skeleton-and-crafting compile of a misaligned ladder is winnable, and no rock or ore is flattened to bare hands" (base seam: `compile` and `staticCheck`; on `f6758bc6` it fails with `progress.circular` on `craft iron_pick`, passes now). It proves the part that is fixed, that the preview compile mends the ladder; the job note (`ladderNote`) is new API and has no base seam short of a whole pipeline run. Also `packages/pipeline/src/compile/open/tiers.test.ts`.
- **Base-seam check (stream K, to be pushed on `-openworld`):** `packages/pipeline/src/compile/open/ladder-preview.test.ts`, "the skeleton-and-crafting compile of a misaligned ladder is winnable, and no rock or ore is flattened to bare hands" (compile and staticCheck; on f6758bc6 it fails with `progress.circular` on craft `iron_pick`). It proves only the part that is fixed (the preview compile mends the ladder); the job note (`ladderNote`) has no base seam short of a whole pipeline run and stays unproven.
- **Rule:** (part) the tool ladder is checked and mended when districts, blocks, tools and seals first exist, before the fill is paid for; failing early on an unprovable plan is not yet a rule.
- **Round C:** (to be replayed: round B config 03's timeline, time from the last model call to the verdict)
- **Seen again in round C:** last-ferry (#216; comments on #45 and #169): the preview note said "tool ladder before the fill: whole" on a game whose first mission could not be done, because `toolLadder` counts an act-2 mission's Scrap reward as held from the start; the circle was visible on the spec after the skeleton and crafting stages, and the job spent 485 s and $2.75 before failing.

### #46: ensureTargets puts targets in the wrong place or copies one: stashes at home, "3 Relay Mast As"
- **Seen in:** cannery-row, ringside-couriers, round A; severity major; area pipeline
- **Symptom:** a destroy mission's targets stood in the player's own warehouse; a stage asked for "3 Relay Mast As" (copies of one mast).
- **Root cause (commit message):** `ensureTargets` (`packages/pipeline/src/compile/open/missions.ts`) put targets nobody wrote in the first district after the start (the player's own warehouse in cannery-row) and, for a ref naming one of a lettered family (`relay_box_a` beside `_b` and `_c`), made copies of A instead of counting the family.
- **Fix:** `31c2077`. A lettered ref becomes its family stem; new targets go where the mission is (`missionPlace`: the stage's place, a landmark its line names, its begin actions, the other stages, the giver); breakables the stage names that already stand there become the targets.
- **Check:** `packages/pipeline/src/compile/open/targets.test.ts`, "a destroy stage naming one of a lettered family counts the family, and added targets stand where the mission is" (base seam: `compile` and `decompile` only; on `f6758bc6` it fails with ref `relay_box_a` where `relay_box` is expected, and with its first half removed, with the stashes in `harbor_row` instead of `palm_heights`; passes now). Also `packages/pipeline/src/compile/open.test.ts`, three tests ending "(#46)" (that file imports `./open/sense`, which the base lacks).
- **Base-seam check (stream K, to be pushed on `-openworld`):** `packages/pipeline/src/compile/open/targets.test.ts`, "a destroy stage naming one of a lettered family counts the family, and added targets stand where the mission is" (compile and decompile only; on f6758bc6 it fails with ref `relay_box_a` where `relay_box` is expected, and with the stashes in `harbor_row` instead of `palm_heights`).
- **Rule:** a target compile adds stands where the mission is, and a lettered ref means its family, never copies of one member.
- **Round C:** (to be replayed)

### #48: Job.changes says what a mission is now, not what was lost; some cuts are not listed
- **Seen in:** ringside-couriers, sky-shepherd, clockwork-mouse, drowned-archive, pumpkin-watch, round A; severity major; area pipeline
- **Symptom:** the creator's change list was empty for The Drowned Archive although the ladder removed every lock and the puzzle, empty for Straw Sentinel although its boss was renamed, and silent in Tick Tock Climb about three characters, both beetles, every jump and hazard section and the boss's softening.
- **Root cause:** `creatorChanges` (`packages/pipeline/src/stages/changes.ts`) compared only checklist results, regions, quests and mission stages between the game as written and the game that ships; it never looked at gates, locked doors, puzzles and other beats, layouts, characters, bosses, enemy behaviours, weapons or the steps of non-mission quests, so the ladder steps open, trim, plain, layouts, softer, bare and spine changed those without a line. The protected-names pass ran inside `build()` (`stages/repair.ts`) before the "authored" spec was taken, so the rename was invisible to the comparison and only counted as an info issue. `changes.ts` had tests only for the cases it named.
- **Fix:** `a34e3a11` (`-gallery` and integration). `stages/changes-lost.ts` adds, from the two specs: each opened lock (one line per lock, door objects and key-door beats on the same way folded in, many locks as one line); per place, the parts it lost, a simpler layout and a smaller size; characters, bosses and enemies cut; a boss made easier; enemies that lost their own moves; a weapon added to a game written without fighting; hidden things shown; quest steps lost or counts lowered (non-mission quests). `build()` records the names the protected-names pass changed (`Built.names`, `namedRenames`), and the list says the boss was renamed without printing the protected name. Not changed here: the mission-stage sentence (what a mission lost rather than its new stages, and the "caught or grown" note on a collect-then-deliver mission) is stream K's, done with #72 on `claude/dazzling-turing-xmvez6-openworld` at `aae9d3e9` (Milestone 2; not on the integration tip `8857f0b1`).
- **Check:** `packages/pipeline/src/stages/changes.test.ts`, "the creator's change list names what the ladder took (issue #48)": the open step's line per lock (regional key and ability gates, open-world tool and flag gates), many locks as one line, a rename line that does not repeat the protected name, trim and layouts per place, a softer boss, plain enemies and an added weapon, the spine's characters and lost quest steps, and no lines for an untouched game. Every case fails on the old `changes.ts` (no line). Base-seam check (stream F, `b1f2fdee` on `-gallery`): `packages/pipeline/src/stages/changes.base.test.ts` imports only `creatorChanges` and the spec fixtures, both on the base; with every gate removed from every way of top_lanternfox, side_emberwake and open_sundered_vale it expects a change list that names an opened way: 3 of 4 fail on f6758bc6 ("expected 0 to be greater than 0"), 4 of 4 pass with the fix. The protected-name rename half has no base-seam check (on the base the rename happened before the written spec was taken).
- **Rule:** the creator's change list is computed from what the game as written had and the shipped game lacks, for every kind of part a ladder step can change, after every rename.
- **Round C:** (to be replayed)
- **Seen again in round C:** paper-fox, kitchen-titans, oasis-keepers, dry-gulch, tide-knight, redline-canyon, sunken-library (comments on #48; #223, #248): auto-balance raises and a summon cut not told, a line that says a promise is gone when it is not ("no quest asks you to deliver something"), a lost step reported while the gate that asks for it stays, a boss count ignored ("the boss is Grand Souffle" for two bosses), the kind of game changed with no line, and the Canyon Cup's race made a reach with no line.

### #49, #43: A promise of the request is dropped silently: checklist misses relabelled warnings, and the repair arms a "no fighting" game
- **Seen in:** sky-shepherd (sky-shepherd-02, -03), clockwork-mouse (clockwork-mouse-05), hotel-heron (hotel-heron-07), round A; severity major (both); area pipeline (with verify). #43 is stream K's issue; its cause and most of its fix are stream D's #49 work.
- **Symptom:** `verify()` on three shipped games reports `checklist.fail` errors (no fighting; four places and a vertical climb; light for the dark cellar) while the job said "done", and the creator read "Cut to make the game playable: No fighting: Juniper carries only the Shepherd's Crook and never attacks." or "Cut to make the game playable: The climb has 4 stages, ending at the Clock Face.". Woolwind, a "no fighting" open world, shipped with a sword-swinging crook, a defeat stage and a boss (#43).
- **Root cause:** `blocking()` in `packages/pipeline/src/stages/fixes.ts` excludes `checklist.fail`, every repair loop in `stages/repair.ts` skips it, and `finishResult` rewrote the remaining ones to `warn`; `creatorChanges` (`stages/changes.ts`) put the checklist line after "Cut to make the game playable:", a double negative that names the promise, not what the game has. For the no-fighting line the repair itself broke the promise: the skeleton wrote a boss win and a defeat stage for a `combat: none` game (compile also adds "defeat the final boss" to a regional main quest), static verify reported `player.cannot_damage`, and `staticCodeFix` in `repair.ts` answered it with `weaponFix` (`fixes.ts`), turning the "no attack" weapon into a swing. The checklist check could not see it either: `uses_weapon_kind none` in `packages/verify/src/checklist.ts` passed whenever any weapon of kind none was held. The same path armed six stored smoke results of peaceful prompts (paper boat, paper bird, mole: `no_attack` became `melee_swing`). Upstream (stream D, recommended): the brief prompt pushes a boss into every game ("a boss, or a set-piece challenge"). For hotel-heron the lantern's only source, a quest, was cut by static degradation (`degrade`), and only ladder steps re-home promised abilities (`keepPromised` in `stages/tidy.ts`); this part is inferred, since the written game was not stored.
- **Fix:** `90647ec` and `96b6384` (`-controls` and integration). A checklist miss stays an error in the shipped report (`report.ok` follows the verdict, which still does not block on non-core misses). One table, `PROMISE_RULES` in `stages/promises.ts`, says per check kind what repairs it, what breaks it and whether a miss fails the job; only "no fighting" is core. `weaponFix` never arms a game that promised no fighting; `peaceFix` takes the fights out in the static phase (in open worlds too: a boss win becomes the finale's, defeat stages become trips, districts lose hostile spawns, fighting companions become medics, `spawn_enemy` actions go) and is re-applied after model rounds; the sheet's `combat: none` becomes the checklist line in the first build (`withSheetPromises`). A broken core promise at the end fails the job with "You asked for no fighting, and we could not make this game work without a fight. ...". Every other unmet line ships with one plain sentence at the top of `Job.changes`. An ability lost to a static cut is put back in a chest (`keepAbilities`). A ladder step that breaks a line the game kept is logged. The prompt half (`0185d05f`, `-controls` only): a game whose sheet says no fighting gets a `NO_FIGHTING` line in its design axes telling every stage what that rules out (other games' prompts byte-identical). Stream K's `ce3952a` adds no boss stage to a combat-none finale. Still open under #43 (stream K and D): hostile hazards and hunted animals in a peaceful open world, enemies to dodge and `spawn_enemy` in regional rules, police in a city.
- **Check:** fail on the old code: `packages/verify/src/peace.test.ts` "a weapon of kind none does not keep it while the game still has fights"; `packages/pipeline/src/stages/promises.test.ts` "weaponFix never arms a game that promised no fighting", "regional ladder: the game ships without a fight, and the creator is told plainly", "open-world ladder: Woolwind as written ships peaceful, won by its finale" (the shipped Woolwind spec with the crook back to kind none, as the study's trace has the written game), "a rung that breaks a promise the game kept is recorded, and the creator is told what the game has instead" (the study's reconstruction of the four-room climb), "names what the game has instead, never a double negative" (clockwork-mouse reconstruction against the shipped spec), "the Storm Lantern comes back when a cut took its only source" (a unit test: the lantern's loss through static degradation is not reproduced end to end); `packages/pipeline/src/stages/tidy.test.ts` updated to the new wording; the prompt half: `packages/pipeline/src/prompts/peace.test.ts` "tell every stage what the promise rules out".
- **Rule:** a promise of the request is never dropped silently: a broken core promise (no fighting) fails the job, every other unmet line is told to the creator as what the game has instead, and no repair may break a promise the game kept (`PROMISE_RULES` says what breaks each).
- **Round C:** (to be replayed; round B re-makes all three prompts: configs 04, 05, 08)
- **Seen again in round C:** redline-canyon (comment on #43; #251): a racing game with "no weapons and no fighting" ships street events that ask for a fight, a law sniper with bullets, a finale arena with 31 police spawns, and a car that kills the walking police.

### #53: A lost boss fight was answered by cutting every place; the minions were never touched
- **Seen in:** clockwork-mouse, round A; severity major; area pipeline
- **Symptom:** with only a boss fault left, the ladder cut Pendulum Hall, Gear Works and Weight Shaft; the owl went to the floor of every tier and the owlets stayed as they were.
- **Root cause:** `bossFix` (`packages/pipeline/src/stages/fixes.ts`) lowered the boss's own tiers only; rung 3 of `verifyAndRepair` (`packages/pipeline/src/stages/repair.ts`) ran one fixed list whatever the failing class, with trim, open and layouts before the one fight step and the spine after it.
- **Fix:** `44e86bbf` (`-difficulty` at `fa5be1e4`, Milestone 2, not in Milestone 1): `bossFix` softens the boss's own summons by a tier; `summonFix` drops a summon from crowded phases from the second boss round (`bossRound`); for a boss-only failure rung 3 runs softer and summons first (`bossFirst`). Not done: keeping the region's flyers out of the boss room, and the place cuts that still follow the fight steps when those do not pass (stream L's part).
- **Check:** `packages/pipeline/src/stages/fixes.test.ts`, "a lost or too-hard boss is answered at the fight" (the minion was untouched and trim came first before). Through the base's own seam (`verify` on the stored bundle; runs on f6758bc6, fails there by assertion): `packages/verify/src/dynamic/study-proof.test.ts`, "#53: the boss's summons are softened and named, not left untouched" (verify half only; the ladder's order is in the pipeline).
- **Base-seam check (stream G, `93cd5094` on `-difficulty`, Milestone 2):** `packages/verify/src/dynamic/study-proof.test.ts` imports nothing new: `verify()` on a stored study bundle (copies in `packages/verify/src/dynamic/fixtures/study/`), reading only balance, issue codes and playtests. For #53, clockwork-mouse: a `brass_owl.minions` entry below 1 and a `human.boss_floor(_hard)` issue whose hint names the summons; fails by assertion on f6758bc6, passes on G's tip. It proves the verify half only; the ladder's answer is in the pipeline, which this seam cannot reach.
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
- **Seen again in round C:** paper-fox (comment on #55): the Crumple Pup, a crumpled paper ball shaped like a dog, is drawn as a realistic War Hound in a padded coat, not flagged.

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
- **Seen again in round C:** oasis-keepers (comment on #57): Rafa, an old well-digger in a head wrap, is drawn as a mole in a miner's helmet.

### #59: The tile set follows the wrong biome: a castle for a clock and a hotel, city props on a farm
- **Seen in:** clockwork-mouse, hotel-heron, sky-shepherd, round A; severity major; area pipeline
- **Symptom:** the inside of a grandfather clock was an outdoor castle (battlements, banners, a cannon, a knight's helmet); a hotel lobby was battlement walls, cannons and helmets, its cellar a bone chest, portal and pressure plate; Woolwind's fields and woods had city roofs and pavement.
- **Root cause:** every world slot drew from the biome id the model chose, and the only theme rules (`themeArtBiome` in `packages/pipeline/src/assets/slots.ts`) were haunted woods and a neon city: no rule read that a `castle` region named "Clock Face" is a machine or that a game about hotel guests is indoors. Landmarks ranked mechanic art (`obj_*`) as scenery, so "Cake Shelf" became a pressure plate. Open-world street terrain for a biome with none of its own fell through to whatever roof ranked first, the city's. Nothing compared the art set with the game's words, so no check could fail.
- **Fix:** `00a7b0e7` (`-art` only; tests `536ce3eb`, more `0d32a0a4`; art `cb3740dc`: hotel lobby, clock interior). `THEME_RULES` (one line per rule) and `themeObjectFamily` in `slots.ts`: clock and machine words draw the `factory` set, hotel and manor words the `library` set and wood objects in their cellars (`refineObjectFamily` in `open.ts`); street parts fall back to the `village` set before any other (`openNeeds`, `refineWorldNeeds`); landmarks and decor leave out object art and a named landmark is the thing from its place's set (`rank` in `offline.ts`). Not done (stream I): generated landmarks reach the resolver without a biome (needs worldgen).
- **Check:** `packages/pipeline/src/assets/study-a-world.test.ts` > "#59": Tick Tock Climb's castle slots carry the `factory` biome and no landmark is a battlement wall; Pearls in the Snow draws the library backdrop, no castle cannon or helmet, no object art as a landmark or prop, no crypt-family object in the cellar; Woolwind has no city or downtown terrain and no modern set piece; the rules stay silent on every fixture. All fail on the old resolver. Base-seam check (stream I, `497caf32` on `-art`): `packages/pipeline/src/assets/study-a-seam.test.ts` imports only `parseSpec` and `resolveAssetsOffline` (the resolver's old entry point) and reads the study's stored bundles; describe "#59 through the old entry point": Tick Tock Climb's and Pearls in the Snow's backdrops, terrain and cap are not castle art. Run by stream I on f6758bc6 in a clean worktree: 4 of 4 fail there (`bg_castle_far`, `obj_pylon_wood`, `obj_push_block_wood`); 4 of 4 pass on the tip.
- **Rule:** a place's art set follows what the place is (its name and the game's words), not only the biome id the model chose; scenery never uses mechanic art.
- **Round C:** (to be replayed)

### #60: Object art comes only from the mechanic's role: a bookcase is a stone block, pumpkins obelisks
- **Seen in:** drowned-archive, pumpkin-watch, round A; severity major; area pipeline
- **Symptom:** Straw Sentinel's Lantern Pumpkins (pylons) were stone obelisks with a blue crystal; The Drowned Archive's Heavy Bookcase (push block) a stone block.
- **Root cause:** an `object:<id>` slot ranked only assets with the object's role (`role: o.type` in `entitySlots`), so no prop could ever stand in for a named object, however plainly the library had the thing.
- **Fix:** `00a7b0e7` (`-art` only). Objects of a type whose one look is all a player sees (`NAMEABLE` in `slots.ts`: pylon, breakable, push block) carry the nouns of their name (`headNouns` in `shots.ts`); `rank` in `offline.ts` draws them from props that are that thing and that the renderers can draw there (`standsInFor`). Stateful objects (chest, door, switch, plate, checkpoint, torch, laser gate) keep their role art. The bookcase stays a push block (the library's bookcases would be squashed); `cb3740dc` adds a bookcase on rollers to the library.
- **Check:** `study-a-world.test.ts` > "#60": the three lantern pumpkins resolve to a standing pumpkin prop and the apple crate to an apple crate (fails on the old resolver); the bookcase is never a squashed shelf; every stateful object keeps frames beyond `idle`. Base-seam check (stream I, `497caf32` on `-art`): `packages/pipeline/src/assets/study-a-seam.test.ts` imports only `parseSpec` and `resolveAssetsOffline` (the resolver's old entry point) and reads the study's stored bundles; describe "#60 through the old entry point": Straw Sentinel's three lantern pumpkins are pumpkin art and the apple crate a crate; The Drowned Archive's bookcase is a bookcase. Run by stream I on f6758bc6 in a clean worktree: 4 of 4 fail there (`bg_castle_far`, `obj_pylon_wood`, `obj_push_block_wood`); 4 of 4 pass on the tip.
- **Rule:** an object whose look is all a player sees is drawn as the thing its name says when the library has it and the renderer can draw it; objects whose state is the mechanic keep their role art.
- **Round C:** (to be replayed)

### #61: Image allowance unused or spent on minor sprites while the hero or boss has no fitting picture
- **Seen in:** cannery-row, sky-shepherd, clockwork-mouse, drowned-archive, pumpkin-watch, round A; severity major; area pipeline
- **Symptom:** Fog and Rye's final boss was a molten golem with one of four images unused; Woolwind made no entity image at all; The Drowned Archive spent its sprite on a minor enemy while the hero was a modern courier; Straw Sentinel spent it on the boss while the scarecrow hero was a farm girl.
- **Root cause:** `AssetJob.generateSprites` (`packages/pipeline/src/assets/resolve.ts`) made custom sprites only for slots with `genPriority` > 0 (the hero, bosses, three signature enemies) and only when the pick's fit was "poor" or "none". Nothing checked whether the picked asset was the right kind of thing, so a scarecrow drawn as a farm girl or a man in a white suit drawn as a golem had a decent text score and was "ok". And `matchEntities` writes the matching model's `fit` over the offline flag (`fit: mp.fit`), so the model's "ok" cleared an offline "poor". No test or verify code compared the hero's and the final boss's picture with what the spec says they are before the allowance was spent or left unused.
- **Fix:** `43b344bd` (`-visuals` only). `spriteQueue` (`packages/pipeline/src/assets/spend.ts`) ranks the candidates by how central the slot is (`genPriority`: hero, final boss, other bosses, signature enemies), then by how wrong the pick is: unresolved, wrong kind (`wrongKind` in `packages/pipeline/src/visuals/kind.ts`, which reads the picked asset itself and so cannot be cleared by the model's fit), poor. `generateSprites` spends the whole allowance down that list.
- **Check:** `packages/pipeline/src/assets/spend.test.ts`, "custom sprites by how central and how wrong (#61)": "a straw scarecrow hero the library can only draw as a person is generated first" and "an unused image goes to a final boss the match model rated a fit but that is the wrong kind of thing"; both fail on the code before 43b344b. Base-seam check (stream B, `0e4b018e` on `-visuals`): `packages/pipeline/src/assets/proof61.test.ts` imports only what existed at f6758bc6 and goes through `AssetJob`, with the library pinned to the base's (assets whose `source.batch` starts with `fb_` dropped). On the base it fails by assertion: with one image allowed and a scarecrow hero the library cannot draw, the image is spent on `sprite:enemy:frost_mite` instead of `sprite:player`; with two images and a boss carrying Victor Krall's look, both are left unused. Shown for the boss case only: the current code rightly leaves an image unused when nothing is wrong.
- **Rule:** the image allowance is spent in full, first on the most central slot whose pick is unresolved, the wrong kind or poor, judged from the picked asset itself.
- **Round C:** (to be replayed)
- **Seen again in round C:** paper-fox, oasis-keepers, tide-knight (comments on #61): the generated pictures went to minor parts while the named final boss (the paper shredder; Simoom) and the last landmark (the Sleeping Whale, drawn as a field hospital tent) got library art.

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
- **Check:** `packages/pipeline/src/assets/titlecard.test.ts`, "the title card copies no wrong hero sprite (#63)": for the three study heroes the card prompt does not contain the copied sprite's `heroLine`, and `pinTitleHero` refuses a wrong-kind hero and keeps a poor fit poor. These four cases fail on the code before the fix. Base-seam check (stream B, `0e4b018e` on `-visuals`): `packages/pipeline/src/assets/proof63.test.ts`: on f6758bc6 the card prompt for the three study heroes contains "Draw the hero as this character:" followed by the wrong sprite (the aviator with goggles and a wrench for the inspector, the courier for the librarian, the farm girl for the scarecrow); the test asserts it does not. The second half (`pinTitleHero` pinning the game's hero to the same wrong sprite) is held only by `titlecard.test.ts`, which cannot run on the base.
- **Rule:** the title card copies a library hero only when it is the right kind, species and sex and names the look's head noun; otherwise card and sprite are drawn from the same look tags.
- **Round C:** (to be replayed)

### #65: The text pass cuts sentences at "Mr.": goal "Decide what to do.", "You named Mr. Case closed."
- **Seen in:** hotel-heron, round A; severity major; area pipeline
- **Symptom:** Pearls in the Snow's goal became "Decide what to do.", the quest title "Find the Ledger Page at the Room of Mr.", the win text "You accused Mr. Mrs. Hale can finally sleep, and the hotel is safe." and the end card "You named Mr. Case closed."
- **Root cause:** five copies of a naive splitter, `t.split(/(?<=[.!?])\s+/)`, in `packages/pipeline/src/text/stale.ts` (`dropStale`), `text/final.ts`, `text/templates.ts` (`trimToSentences`, `itemEffect`), `stages/consistency.ts` and `packages/verify/src/text.ts` (plus a third shape in `verify/src/open/consistency.ts` and `openings.ts`) ended a sentence after every full stop, so dropping the sentence that named a lost item took the name after "Mr." with it. `clip()` in `packages/pipeline/src/util/text.ts` cut at the last space and could end on "Mr." or "of"; `goalTemplate` turned a closing `choice` stage into "Decide what to do" with no object. `plainTextIssues` checks length, filler and verbs, not cut sentences, so nothing caught it.
- **Fix:** `89ef369d` (`-regional` only). One shared splitter and clipper in `@gen/spec` (`packages/spec/src/sentences.ts`: `splitSentences`, `firstSentence`, `clipText`, `endsCutOff`; additive) that knows titles, soft abbreviations, initials, decimals and ellipses before lower case; every splitter site above uses it; `clip` delegates to `clipText` and drops trailing titles, articles and prepositions; `questTitleTemplate` drops the place rather than cut it; a choice step names the person you choose with and `goalTemplate` leads with the last real task before a closing choice. Also: one shared splitter and clipper in `@gen/spec` (`packages/spec/src/sentences.ts`: `splitSentences`, `firstSentence`, `clipText`, `endsCutOff`; additive) that knows titles (Mr. Mrs. Ms. Dr. St. Prof. Capt. Sgt. Lt. Col. Gen. vs. e.g. i.e.), soft abbreviations (Jr. Sr. etc. No.), initials, decimals and ellipses before lower case; every splitter site above uses it; `clip` delegates to `clipText` and drops trailing titles, articles and prepositions; `questTitleTemplate` drops the place rather than cut it; a choice step names the person you choose with ("Talk to Mr. Bram in the Dining Room and choose") and `goalTemplate` leads with the last real task before a closing choice. Commit "text: one sentence splitter that knows titles (#65)" on l-w4.
- **Check:** `packages/spec/src/sentences.test.ts` ("does not end a sentence at a title (hotel-heron, #65)", "never ends a clipped quest title on a title or a preposition") and `packages/pipeline/src/text/sentences.test.ts` (dropStale on the win text, the hotel bundle's goal and quest title templates); all fail on the old splitter, `clip` and `goalTemplate`.
- **Rule:** every place that splits or clips text uses the one shared splitter in `@gen/spec`, which knows titles and abbreviations; no package keeps its own.
- **Round C:** (to be replayed)

### #66: Rooms a story beat should unlock are open from the start: rule-opened doors have no gate
- **Seen in:** hotel-heron, round A; severity major; area pipeline
- **Symptom:** "each caught lie unlocks a new room", but Lady Vane's and Mr. Finch's doors open with one key press from the start, and they stand in the middle of their rooms on a through corridor.
- **Root cause:** rules `vane_lie_broken` and `fake_pearl_proof` `open` `vane_room_door` and `finch_room_door` on story stages, but nothing gives a door that the story opens a gate; a gateless door is the player's to open (`OBJECT_IMPLS.door`, `packages/sim/src/objects/index.ts`). The progression solver sees no gate, so nothing is out of order. The placement follows from the same cause: `packages/worldgen/src/hosts.ts` gives only a gated door a chokepoint of its own; a gateless one is put at its landmark like any prop, which is the middle of a room.
- **Fix:** `be7e9deb` and `04c973bf` (`-regional` only). Compile repair `packages/pipeline/src/compile/storydoors.ts` (`gateStoryDoors`, regional games): a door that a rule, a quest stage, a quest reward or a conversation `open`s and that has no gate gets a flag gate on `<door>_opened`, set by a `set_flag` placed next to the `open`. With the gate, worldgen places it as a blocking door. New static warning `object.story_door_ungated` (`packages/verify/src/storydoors.ts`) for a stored spec that still has one. Also: compile repair `packages/pipeline/src/compile/storydoors.ts` (`gateStoryDoors`, regional games): a door that a rule, a quest stage, a quest reward or a conversation `open`s and that has no gate gets a flag gate on `<door>_opened`, set by a `set_flag` placed next to the `open`. With the gate, worldgen places it as a blocking door, with no worldgen change; stored games are not recompiled, so no stored world changes. New static warning `object.story_door_ungated` (`packages/verify/src/storydoors.ts`) for a stored spec that still has one.
- **Check:** `packages/pipeline/src/compile/storydoors.test.ts` on the shipped hotel-heron spec: verify finds the two ungated story doors, the repair gates both on a flag their rule sets, and the game gets no new static error; the mutation case for `object.story_door_ungated`. Also: `packages/pipeline/src/compile/storydoors.test.ts` on the shipped hotel-heron spec: verify finds the two ungated story doors, the repair gates both on a flag their rule sets, and the game gets no new static error (the solver opens them through the rule).
- **Rule:** a door the story opens is gated on a flag the opening sets, so it is shut until the story opens it.
- **Round C:** (to be replayed)

### #67: The ladder's "Opening locked ways" removes every lock and puzzle, leaving keys to nothing
- **Seen in:** drowned-archive, round A; severity major; area pipeline
- **Symptom:** "push bookcases onto floor plates, find brass keys": after the ladder no door takes a key, six chests still hold Brass and Vault Keys, the one plate opens a door that opens by hand, and the text still promises the locks.
- **Root cause:** `openFix` (`packages/pipeline/src/stages/fixes.ts`) is the only lock rung of the regional ladder (`verifyAndRepair`, `stages/repair.ts`) and opens every non-boss gate of the game and cuts every key-door and puzzle beat, whatever region the failure named; nothing removed what a lock left (keys are placed by treasure beats, chests and gifts that no gate reads any more; a plate's rule `open`s a door that no longer has a gate). `item.key_unused` is a warning, and the checklist's "keys" line is `has_item_kind key`, which a key to nothing passes.
- **Fix:** `deb50e4e` (`-regional` only). `stages/locks.ts` (new): `openRegionsFix(ids)`, a narrow rung before `open`, opens only the gates into, out of and inside the regions the blocking issues and the bots' `stuck` areas name; `deadLocks(spec, before)` removes a key nothing names any more and a plate whose rules only open doors that lost their lock, run by `open`, the narrow open and after every step (`tidyAfterCut`). Locks join the core of the request (`stages/core.ts`, `core.locks`) when a checklist line names keys or locks and the game has key gates. `creatorChanges` says which locks opened and which keys went. Also: `stages/locks.ts` (new): `openRegionsFix(ids)`, a narrow rung before `open`, opens only the gates into, out of and inside the regions the blocking issues and the bots' `stuck` areas name, and cuts the lock beats there only; `deadLocks(spec, before)` removes a key nothing names any more (its chests, treasure beats, shop rows, gifts, drops and the item; refreshText then drops the lines naming it) and a plate whose rules only open doors that lost their lock (with its rule and the push blocks of its region), run by `open`, the narrow open and after every step (`tidyAfterCut`, so spine's cut gates too). Locks join the core of the request (`stages/core.ts`, `core.locks`) when a checklist line names keys or locks and the game has key gates: a step that leaves no key gate is not played, and the job fails with the plain reason if nothing that keeps one passes. `creatorChanges` says which locks opened and which keys went. Stream D's `stages/promises.ts` is not on this branch, so the lock promise is read from the checklist in core.ts; it should move to `PROMISE_RULES` when that lands.
- **Check:** `packages/pipeline/src/stages/open-keys.test.ts` ("Lanternfox: every key gate opens, and no item.key_unused is left"), through `openFix` and @gen/verify's static checks, importing only modules present on the base f6758bc6: on the base it fails by assertion (two `item.key_unused`; run in a worktree of the base), and passes now. Also `packages/pipeline/src/stages/locks.test.ts`: the narrow open on Emberwake opens only pinewood's gate and leaves the Summit Gate and its key door; after `open` or `spine` (with the tidy) on Emberwake and Lanternfox every key left is still asked for and no line names a removed key; the plate test; the Job.changes lines; full `open` loses the lock core while the narrow one keeps it.
- **Rule:** the ladder opens only the locks the failure names, takes away what a lock leaves (keys, plates, lines), and keeps the locks the request names as part of its core.
- **Round C:** (to be replayed; round B config 06 re-makes the prompt)
- **Seen again in round C:** tide-knight (#243, own entry): the same class through another rung: `regionFix`, rung 1, deletes every gate that is not a key or boss gate, the metroidvania's ability gates included, and rung 1 is not checked against the core, which holds key gates only.

### #69: Nothing to defend in a defend-the-field game: nothing attacks the pumpkins, no way to lose
- **Seen in:** pumpkin-watch, round A; severity major; area pipeline
- **Symptom:** "Defend a pumpkin field through one long night": the three Lantern Pumpkins sit in the yard outside the arena, nothing attacks them, no stage asks to defend them, a death respawns and the game cannot be lost.
- **Root cause:** The model wrote the pumpkins as pylon objects and their fall as a scripted toast, but no objective used them; nothing in compile turns "guard the X" into a `defend` stage, and the arena layout (`packages/worldgen/src/top/arena.ts`) places objects as calm beats in the yard, away from the waves. Verify's `quest.defend_unthreatened` looks at defend stages only, and the checklist had no line for the defence.
- **Fix:** verify warning `quest.unguarded` (`packages/verify/src/waves.ts`). Then the mechanics, on `l-w2`: an additive vocabulary trigger `object_destroyed` (ref = object id; `prompt: false`, so prompts and request hashes do not change) signalled when an object with health breaks or a defend target is worn down, so a rule with `lose` makes the fall final (`30b9ad53`); wave and defend attackers go for a target nearer than the player that the player is not guarding (`277de9ff`, `891bae86`); a top arena stands the pylons a defend stage names in the arena near the wave spawns (`a769ee27`); and the repair `packages/pipeline/src/compile/guard.ts` (a defend stage before the last survive stage, and a flag-guarded lose rule with a plain line), which is not yet called from compile because the verify bot cannot play the stage: in a sealed arena it engages enemies across the whole room (`bot.ts`, `engageR` 60) and leaves the target. Also: verify warning `quest.unguarded` (`packages/verify/src/waves.ts`): the goal, tagline, twist or loop says guard/defend/protect/keep safe, pylons exist, and no defend stage names one. No compile repair yet: the engine's defend stage restarts when its target falls (`defendFalls` in `packages/sim/src/logic/defend.ts`) rather than losing the game, counts seconds under attack rather than waves, names one object, wave enemies come for the player rather than the pylons, and the arena puts objects in the yard. What is missing is written up in the stream report (W2, phase 2). Commit on `l-w2`.
- **Check:** `packages/verify/src/waves-study.test.ts` ("quest.unguarded"), mutation case "a defend game with nothing to defend"; `packages/sim/src/logic/objectives.test.ts` (object_destroyed loses with its own text; without the rule the stage restarts; attackers wear down an unguarded target); `packages/worldgen/src/top/arena.test.ts` (the defended pylon stands in the arena); `packages/pipeline/src/compile/guard.test.ts` (the repair on Straw Sentinel). Also: `packages/verify/src/waves-study.test.ts` ("quest.unguarded"), mutation case "a defend game with nothing to defend".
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
- **Seen again in round C:** dry-gulch, redline-canyon (comments on #72): after a stealth step became a walk, Jody Reed still asks to follow Hank Moss unseen and Tess still offers "Follow Fitz Harlan ... without being seen".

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
- **Seen again in round C:** redline-canyon (comment on #76): the Torn Route Map is "in Slag Mill Yards" (quest text), "at Smelter Gate" (stage line), "in Red Rock Rim" (Dee's line) and elsewhere by the guide.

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
- **Check:** `study-a.test.ts`, describe "#87" ("Rain Courier's vehicles", "a law vehicle of kind fast_car reaches the police car", "a goat is ridden as a goat, and what the library cannot draw is reported, not silently something else (sky-shepherd, pumpkin-watch)") and `kind.test.ts` "a law vehicle needs police art"; each fails on the old code.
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
- **Fix:** `9c1b1af3` (and `e8ca0355`, revise roundtrip tolerates a shortened line; `1702200b`, mutation case), `-regional` only. `clip` delegates to `clipText` (`packages/spec/src/sentences.ts`, shared with #65): whole sentences when they fit, else the last clause boundary in the second half, else the last whole word, then trailing articles, prepositions, conjunctions, possessives and titles are dropped and an unclosed bracket is dropped or closed; choice labels clip with `{ clause: true }`. New warn code `text.cut_off` in `plainTextIssues`; the template step rebuilds a cut goal from the win condition and a cut quest title from its stages. Schema limits and prompts unchanged; the identity hashes held. Also: `clip` delegates to `clipText` (`packages/spec/src/sentences.ts`, shared with #65): whole sentences when they fit, else the last clause boundary (comma, semicolon, colon, dash, bracket) in the second half, else the last whole word, then trailing articles, prepositions, conjunctions, possessives and titles are dropped and an unclosed bracket is dropped or closed; choice labels clip with `{ clause: true }` (first useful clause). New warn code `text.cut_off` in `plainTextIssues` (goal, intro, quest titles, win and lose text, dialogue lines and choices); the template step rebuilds a cut goal from the win condition and a cut quest title from its stages. Schema limits and prompts unchanged; the identity hashes held. Commit "text: clip model strings at a sentence or clause, flag cut lines (#93)" on l-w4.
- **Check:** `packages/pipeline/src/text/sentences.test.ts` ("clip ends on a sentence or a whole phrase, never a dangling word"), `packages/spec/src/sentences.test.ts` ("does not leave a dangling article..."), `packages/verify/src/text.test.ts` ("flags a goal, title, win text or choice that ends mid-phrase, and nothing in the fixtures"). All fail on the old `clip` and the old checks. Also: `packages/pipeline/src/text/sentences.test.ts` ("clip ends on a sentence or a whole phrase, never a dangling word": the study's tones with endings restored, the pitch, the choice label), `packages/spec/src/sentences.test.ts` ("does not leave a dangling article..."), `packages/verify/src/text.test.ts` ("flags a goal, title, win text or choice that ends mid-phrase, and nothing in the fixtures"). All fail on the old `clip` and the old checks.
- **Rule:** a model string is clipped at a sentence or clause, never mid-phrase, and a line that ends cut off is a text code (`text.cut_off`) the text pass rebuilds.
- **Round C:** (to be replayed)

### #94: Games far shorter than asked: one to three minutes for "five to eight"
- **Seen in:** clockwork-mouse, hotel-heron, round A; severity minor; area pipeline
- **Symptom:** Tick Tock Climb asks for about eight minutes and the bots finish in 0:49 to 3:19; Pearls in the Snow asks for fourteen and plays in 1:22.
- **Root cause:** nothing compared the bots' measured play time with `meta.minutes`, before or after the ladder (`verifyAndRepair`, `packages/pipeline/src/stages/repair.ts`); `playtest.region_trivial` is an info note about one region, and the ladder's cuts shorten a game with no check of what is left.
- **Fix:** `ff9c2c90` and `04c973bf` (`-regional` only). `stages/pace.ts` (`paceShort`), called where the regional result is finished: the mid bot's median won time, scaled by `PACE.personPerMidBot` (new, additive, in `@gen/spec` tuning), under `PACE.shortShare` of `meta.minutes` adds the warning `pace.short` and the creator line "The game is shorter than asked: about N minutes for a first play, against the M minutes you chose." Warning only; not yet used to send the game back for content before the ladder. Also: `stages/pace.ts` (`paceShort`), called where the regional result is finished: the mid bot's median won time, scaled by `PACE.personPerMidBot` (new, additive, in `@gen/spec` tuning; no bot-to-person factor existed: the human profiles' `timeFactor` is a patience ceiling, not a scale), under `PACE.shortShare` of `meta.minutes` adds the warning `pace.short` and the creator line "The game is shorter than asked: about N minutes for a first play, against the M minutes you chose." Warning only; not yet used to send the game back for content before the ladder.
- **Check:** `packages/pipeline/src/stages/pace.test.ts`: both shipped bundles with the study's measured bot times are reported (with the exact creator line); a game near its length, an unwon game and an open world are not.
- **Rule:** a regional game whose measured play is well under the length asked tells the creator so (`pace.short`); making it longer is not yet a rule.
- **Round C:** (to be replayed)
- **Seen again in round C:** kitchen-titans (comment on #94): asked "quick, five to eight minutes", the bots finish in 1:46 to 3:16 after the ladder cut two of four places and one of three bosses, while the human report says about 6 minutes.

### #96: Regional cuts leave dead parts: beetles never placed, keys to nothing, a dark cellar
- **Seen in:** clockwork-mouse, hotel-heron, round A; severity minor; area pipeline
- **Symptom:** Tick Tock Climb's beetles are written but placed nowhere and the double jump is unobtainable; Pearls in the Snow has two Cellar Keys that open nothing, a dark cellar with no lantern and item text about a cut quest.
- **Root cause:** `spineFix` and the other cuts (`packages/pipeline/src/stages/fixes.ts`) filter regions, people, conversations and objects but keep `enemies` and `items` whole; `tidyAfterCut` (`stages/tidy.ts`) re-homed only abilities the checklist asks for; `refreshText` drops lines naming removed regions, people, items, enemies and objects but quest titles were not among the names `goneNames` (`@gen/verify` text.ts) compares, and lighting is never revisited. The verify codes that see it (`enemy.unused`, `item.unobtainable`, `item.key_unused`) are warnings.
- **Fix:** `2468e0db` (`-regional` only). `stages/leftovers.ts` (`tidyLeftovers`, run by `tidyAfterCut` after every ladder step, only on what the step itself left): an enemy that lost every placement joins a kept region with a fight when the request names it, else it is removed; an item nothing gives and nothing uses is removed; when the light source went, dark regions become night and the light teach beats go. Keys to nothing go with `deadLocks` (#67). `namedEntities` now lists quest titles, so a line naming a cut quest is refreshed. Also: `stages/leftovers.ts` (`tidyLeftovers`, run by `tidyAfterCut` after every ladder step, only on what the step itself left): an enemy that lost every placement joins a kept region with a fight when the request names it, else it is removed; an item nothing gives and nothing uses is removed; when the light source went, dark regions become night and the light teach beats go. Keys to nothing go with `deadLocks` (#67). `namedEntities` now lists quest titles, so a line naming a cut quest is refreshed (the plain-text "sendable names" list is unchanged).
- **Check:** `packages/pipeline/src/stages/leftovers.test.ts`: on the shipped clockwork-mouse bundle the two `enemy.unused` warnings and Brass Wings go; on hotel-heron the `item.key_unused` and `item.unobtainable` warnings go and the Cold Cellar is no longer dark; after spine and its tidy every enemy is placed; a cut quest's title is a removed name; nothing changes in a game that lost nothing.
- **Rule:** a cut takes its dead parts with it: after every ladder step, what the step left unplaced, unsourced, unused or unlit is placed, removed or relit.
- **Round C:** (to be replayed)

### #98: The "Frozen Pearls" chest gives nothing: written with a flag and no item
- **Seen in:** hotel-heron, round A; severity minor; area pipeline
- **Symptom:** Opening the Frozen Pearls chest in the Ice Room gave nothing; the Pearl Necklace could not be had.
- **Root cause:** The model wrote the chest with `flag: "pearls_found"` and `item: ""` (a flag is documented for switches, plates and torches); the sim's chest (`OBJECT_IMPLS.chest.use`, `packages/sim/src/objects/index.ts`) gives `item` only. Compile kept the chest as written, and verify only warned `item.unobtainable` for the necklace; nothing looked at a chest without an item.
- **Fix:** `03ca4a32` (`-regional` only): compile fills an item-less chest with the one unsourced item its name (then its look) names (`packages/pipeline/src/compile/chests.ts`, matching in `packages/verify/src/chests.ts`); no match or several, no guess. Verify reports `object.chest_empty` (error with neither item nor flag, warning with a flag only). Also: this commit (03ca4a32): compile fills an item-less chest with the one unsourced item its name (then its look) names (`packages/pipeline/src/compile/chests.ts`, matching in `packages/verify/src/chests.ts`); no match or several, no guess. Verify reports `object.chest_empty` (error with neither item nor flag, warning with a flag only).
- **Check:** `packages/pipeline/src/compile/chests.test.ts` ("hotel-heron: the Frozen Pearls chest gets the Pearl Necklace"; compile fills a flag-only chest; verify error for a bare chest) and the `object.chest_empty` case in `packages/verify/src/mutations.test.ts`.
- **Rule:** a chest gives an item; one written without is filled from the item its name names, or reported.
- **Round C:** (to be replayed)

### #101: No notice that a mystery with interrogation and deduction is at the edge of what the engine makes
- **Seen in:** hotel-heron, round A; severity minor; area pipeline
- **Symptom:** The creator of a detective mystery got no notice, and the plan promised an accusation that decides the ending and lies that unlock rooms.
- **Root cause:** `unsupportedRequest` (`packages/pipeline/src/stages/unsupported.ts`) knew eight kinds the engine cannot make and was all-or-nothing (it moves the genre); a kind made only in part had no way to say so.
- **Fix:** `ae3aab6e` (`-regional` only, not in Milestone 1): `partialNotice` adds a notice for mystery, detective, deduction and interrogation prompts (made as a story adventure; questioning is talking and choosing; clues are items shown or handed over; no evidence board; the ending is a win or a loss). It goes through the same `IntakeOutput.notice` as the unsupported kinds, before anything is spent; nothing else moves. Also: this commit (ae3aab6e): `partialNotice` adds a notice for mystery, detective, deduction and interrogation prompts (made as a story adventure; questioning is talking and choosing; clues are items shown or handed over; no evidence board; the ending is a win or a loss). It goes through the same `IntakeOutput.notice` as the unsupported kinds, before anything is spent; nothing else moves.
- **Check:** `packages/pipeline/src/stages/unsupported.test.ts` ("a mystery is made in part: a plain notice before anything is spent, the genre and the state unchanged").
- **Rule:** a request the engine makes only in part is told so, plainly, before anything is spent.
- **Round C:** (to be replayed: round B config 08)

### #102: "I am alone" became a cast of nine with a rival, a shopkeeper and a monster boss
- **Seen in:** ice-shelf, round A; severity minor; area pipeline
- **Symptom:** "My research ship has sunk and I am alone" gave a plan with a rival, an ally, a shopkeeper, an informant and a monster boss.
- **Root cause:** Nothing carried the request's solitude: intake read only the design axes, and the open-world story stage and the `mission-chains` skill ask for a rival and a finale for every open world.
- **Fix:** intake half only, `71dd200c` (`-regional` only, not in Milestone 1): `stages/solitary.ts` detects a solitary request; intake marks the state; the run adds a line to the creator's choices that the brief reads, and compile adds a manual checklist line. Not done (stream K): the story bible stage and the `mission-chains` / `mission-design` skills must honour that line (no rival, ally, shopkeeper or informant met in person; voices and traces instead; a finale against the place, the weather or creatures). Also: this commit (71dd200c), intake half only: `stages/solitary.ts` detects a solitary request; intake marks the state; the run adds a line to the creator's choices that the brief reads, and compile adds a manual checklist line. Not done (stream K): the story bible stage and the `mission-chains` / `mission-design` skills must honour that line (no rival, ally, shopkeeper or informant met in person; voices and traces instead; a finale against the place, the weather or creatures).
- **Check:** `packages/pipeline/src/stages/solitary.test.ts` (detection; the brief request carries the line; the compiled checklist carries the manual line).
- **Rule:** what the request says about the cast (alone, no one else) is carried to every stage that writes people, and checked.
- **Round C:** (to be replayed: round B config 03)

### #104: The plan card repeats the loop sentence among the systems and does not show the chosen camera
- **Seen in:** ice-shelf, round A; severity minor; area pipeline
- **Symptom:** The loop sentence appeared both as the loop and as a system, and the first-person camera that was chosen was not shown.
- **Root cause:** `gamePlanOf` (`packages/pipeline/src/plan.ts`) appended the loop to `systems` and never set `GamePlan.camera` (an optional field that already existed in `packages/spec/src/api.ts`).
- **Fix:** `b08c0088` (`-regional` only, not in Milestone 1): the loop is no longer among the systems, and an open world's plan sets `camera` to the camera the spec starts in (`decidedCamera`, overhead when none was chosen). No spec change. Also: this commit (b08c0088): the loop is no longer among the systems, and an open world's plan sets `camera` to the camera the spec starts in (`decidedCamera`, overhead when none was chosen). No spec change.
- **Check:** `packages/pipeline/src/plan.test.ts` ("plans an open world": no system repeats the loop, a camera is shown; "builds the reviewed plan": the plan's camera is the spec's).
- **Rule:** the plan card shows what the creator chose, each thing once.
- **Round C:** (to be replayed: round B config 03)

### #107: renameProtected turned "Harvest Moon Stag" into "Thiadoth Vetreir Stag" everywhere the player reads it
- **Seen in:** pumpkin-watch, round A; severity minor; area pipeline
- **Symptom:** Straw Sentinel's boss, the prompt's "Harvest Moon Stag", was called "Thiadoth Vetreir Stag" in the goal, intro, banners and tracker.
- **Root cause:** "Harvest Moon" is in `CASE_SENSITIVE_NAMES` (`packages/design/src/names.ts`), which matches any title-case occurrence, including inside a longer descriptive name; `renameProtected` (`packages/pipeline/src/protected.ts`) then replaced each word with invented syllables (`inventName`) whatever the name. Nothing distinguished a title that is also an ordinary phrase from a distinctive name, and the rename is only logged as info.
- **Fix:** `50af09d3` (`-regional` only). `COMMON_PHRASE_NAMES` in `names.ts` marks the most ordinary titles with a plain stand-in ("Autumn Moon"). `findProtectedNames` reports them only where they stand as a name of their own (`standsAlone`); `renameProtected` and `scrubText` replace only those standalone occurrences, with the stand-in. Distinctive names are still found and renamed inside longer names. The verify text check uses the same finder. Also: `COMMON_PHRASE_NAMES` in `names.ts` gives the most ordinary titles (Harvest Moon, Monument Valley, Far Cry, Sleeping Dogs, ...) a plain stand-in ("Autumn Moon"), which `renameProtected` and `scrubText` write instead of invented syllables: "Harvest Moon Stag" becomes "Autumn Moon Stag". Protection itself is unchanged: a title-case title is caught wherever it stands ("Far Cry Primal", "Story of Seasons Pioneers", "Sea of Stars Odyssey"); lower-case ordinary use ("under the harvest moon") was never matched. (A first version exempted titles inside longer names; code review ruled that out, and it was removed.)
- **Check:** `packages/design/src/names.test.ts` ("protects an ordinary-phrase title only where it stands as a name of its own (#107)") and `packages/pipeline/src/units.test.ts` ("leaves an ordinary-phrase title inside a longer name and gives it a plain stand-in alone (#107)"). Both fail on the old matcher and renamer. Test names as they are now (from the proof run): `names.test.ts` "protects an ordinary-phrase title wherever it stands in title case; lower-case use passes (#107)" and `units.test.ts` "renames an ordinary-phrase title wherever it stands, with its plain stand-in (#107)". Also: `packages/design/src/names.test.ts` ("protects an ordinary-phrase title wherever it stands in title case; lower-case use passes (#107)") and `packages/pipeline/src/units.test.ts` ("renames an ordinary-phrase title wherever it stands, with its plain stand-in (#107)", which also runs the finder over the renamer's output). The rename test fails on the old renamer (invented syllables).
- **Rule:** an ordinary-phrase title is protected only where it stands as a name of its own, and is replaced by a plain stand-in, never invented syllables.
- **Round C:** (to be replayed)

### #108: Wave counts disagree: "Survive nine waves" in the text, "Survive 1 wave" in the tracker
- **Seen in:** pumpkin-watch, round A; severity minor; area pipeline
- **Symptom:** Straw Sentinel's stage 3 line says "Survive 9 waves"; the engine says "Survive 1 wave"; stages 2 and 3 add up to 6 of the region's 9 waves.
- **Root cause:** The model wrote stage 3 as "until wave 9"; the round 1 model repair lowered n to 1 (to satisfy `quest.survive_waves`) instead of 4, and `fitSurviveStages` (`packages/pipeline/src/compile/waves.ts`) only capped stages, never filled the shortfall. `text.wave_count` (`packages/verify/src/waves.ts`) accepted "9" because it is a valid count of the region; it never compared a stage's line with the stage's own n.
- **Fix:** `c3c52cab` (`-regional` only): `fitSurviveStages` gives the main quest's last survive stage the waves left over; verify's wave-text fix rewrites a survive stage line's count to the stage's own n, and the check reports a stage line that still disagrees. Also: `fitSurviveStages` gives the main quest's last survive stage the waves left over (5, 1 in a game of 9 becomes 5, 4); verify's wave-text fix rewrites a survive stage line's count to the stage's own n ("Survive 9 waves" on a stage of 4 becomes "Survive 4 waves", `text.wave_count` fixed), and the check reports a stage line that still disagrees. Commit on `l-w2`.
- **Check:** `packages/pipeline/src/compile/waves.test.ts` ("gives the main quest's last survive stage the waves left over"), `packages/verify/src/waves-study.test.ts` ("corrects 'Survive 9 waves' on a stage of 1").
- **Rule:** survive stages add up to the region's waves, and each stage's line names its own count.
- **Round C:** (to be replayed)

### #109: Wave rewards also lie in chests by the start: every weapon in the first ten seconds
- **Seen in:** pumpkin-watch, round A; severity minor; area pipeline
- **Symptom:** Straw Sentinel's Sickle Whirl, Crow Charm and Ember Husk ("You get it at wave 3 / 4 / 6") are also in three chests by the barn, 2 to 10 tiles from the start.
- **Root cause:** The model wrote both treasure beats and `wave_cleared` give_item rules for the same items; compile (`packages/pipeline/src/compile/compile.ts`) kept both, and the arena layout places treasure beats in the yard. Two sources were never a finding in verify.
- **Fix:** `372c276f` (`-regional` only): compile drops treasure beats of items a `wave_cleared` rule gives (regional games); verify warning `item.wave_and_chest` for a wave reward that is also a treasure beat or in a chest. Also: compile drops treasure beats of items a `wave_cleared` rule gives (regional games); verify warning `item.wave_and_chest` (`packages/verify/src/waves.ts`) for a wave reward that is also a treasure beat or in a chest. Commit on `l-w2`.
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
- **Seen again in round C:** redline-canyon (comment on #110; #249): routes meet the minimum on paper, but four to six checkpoints let the player drive the shortest road between them (9.5 to 36.6 s), lapped routes put checkpoints on the same spots, and no race has a rival car.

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
- **Fix:** `ab67a19d` (`-regional` only, not in Milestone 1): `OPEN_LENGTH_MINUTES` moved to `@gen/design` beside the sheet (re-exported from `authoring/axes.ts`), an open world's length options state that range in words, and the plan's minutes come from `specMinutes`, the function compile now uses for `meta.minutes`. Also: this commit (ab67a19d): `OPEN_LENGTH_MINUTES` moved to `@gen/design` beside the sheet (re-exported from `authoring/axes.ts`), an open world's length options state that range in words, and the plan's minutes come from `specMinutes`, the function compile now uses for `meta.minutes`.
- **Check:** `packages/design/src/onboarding.test.ts` ("an open world's length options state the open-world minutes"), `packages/pipeline/src/plan.test.ts` (the plan's minutes equal `meta.minutes`).
- **Rule:** the sheet, the plan and the spec take a length from one function.
- **Round C:** (to be replayed: round B configs 01, 02)

### #118: After a big cut the briefing repeats the goal three times: "Defeat the Brass Owl in Clock Face."
- **Seen in:** clockwork-mouse, round A; severity polish; area pipeline
- **Symptom:** Tick Tock Climb's goal and both intro lines were the same sentence, "Defeat the Brass Owl in Clock Face."
- **Root cause:** `refreshText` with `restructured` (`packages/pipeline/src/text/stale.ts`), its empty-intro fallback and `fallback` for `text.intro[0]` set the intro to `[goalTemplate, firstStep]`; the briefing shows the goal above the intro, so line one always repeated it, and with a one-stage main quest the first step is the goal too. `plainTextIssues` checks each line alone.
- **Fix:** `625410f7` (`-regional` only). `briefingIntro(spec)` builds one intro line that differs from the goal: the first step, else where the game starts ("Start in the Clock Face."); all three sites use it, and `refreshText` now drops any intro line that repeats the goal or an earlier line. Also: `briefingIntro(spec)` builds one intro line that differs from the goal: the first step, else where the game starts ("Start in the Clock Face."); all three sites use it, and `refreshText` now drops any intro line that repeats the goal or an earlier line (falling back to `briefingIntro`). Commit "text: the briefing never repeats the goal (#118)" on l-w4.
- **Check:** `packages/pipeline/src/text/sentences.test.ts`, "briefing after a rebuilt main quest (#118)" on the clockwork-mouse bundle; fails on the old `refreshText`.
- **Rule:** the briefing never repeats the goal or an earlier line.
- **Round C:** (to be replayed)

### #119: The sheet asks open-world questions for a side-view platformer
- **Seen in:** clockwork-mouse, round A; severity polish; area pipeline
- **Symptom:** Tick Tock Climb's sheet offered camera, world size and open-world features for a side-view precision platformer.
- **Root cause:** `designSheet` added the open-world questions whenever the structure question offered `open_world`, and it offered it for every regional genre; those unanswered questions also reached the brief as creator answers.
- **Fix:** `72808294` (`-regional` only, not in Milestone 1): a genre whose recipe is side view is not offered the open-world layout, so the open-world questions are not asked. Deliberate prompt-input change: the side-view fixture's brief and later requests lose three lines of open-world answers; the `side_emberwake` requests hash in `identity.test.ts` was re-recorded (explained in `e53394d7`). Also: this commit (72808294): a genre whose recipe is side view is not offered the open-world layout, so the open-world questions are not asked. Deliberate prompt-input change: the side-view fixture's brief and later requests lose three lines of open-world answers; the `side_emberwake` requests hash in `identity.test.ts` was re-recorded.
- **Check:** `packages/design/src/onboarding.test.ts` ("a side-view genre is never offered an open world, so no open-world questions").
- **Rule:** the sheet asks only questions the chosen kind of game can use.
- **Round C:** (to be replayed: round B config 05)

### #120: Pearls in the Snow text: two toasts for one lie, an Accuse Altar that is not there
- **Seen in:** hotel-heron, round A; severity polish; area pipeline
- **Symptom:** "Lady Vane lied. Her door is open." and "Lady Vane's lie is broken. Her room is open." in the same tick; also an "Accuse Altar" that is not there, a "Gather all six guests" banner with one guest present, "Talk to Mrs. Hale at the Front Desk" 17 tiles from her, "Accuse Mr. Bram" said to Mr. Bram.
- **Root cause (fixed part):** a stage's `then` and a rule `on: quest_stage` for the same stage both carried a toast; the model wrote both and nothing compares feedback across the stage and the rules. `plainTextIssues` checks each line alone.
- **Fix:** part, `48da27e7` and `1702200b` (`-regional` only): new warn code `text.double_toast` (`doubleToasts` in `packages/verify/src/text.ts`); the template step (`enforcePlainText`) drops the rule's toast (or, if the rule only toasts, the stage's). Not fixed: places named in model lines that do not match the built world (the altar, the desk, the six guests) and a choice that names its own listener need the built world in the text pass (shared with stream K's wrong-place detector, #76). Also: new warn code `text.double_toast` (`doubleToasts` in `packages/verify/src/text.ts`); the template step (`enforcePlainText` in `packages/pipeline/src/text/templates.ts`) drops the rule's toast (or, if the rule only toasts, the stage's). Not fixed here: places named in model lines that do not match the built world (the altar, the desk, the six guests) and a choice that names its own listener need the built world in the text pass (shared with stream K's wrong-place detector). Commit "text: one toast per event, moves the game has, signs that add something (#120, #122)" on l-w4.
- **Check:** `packages/verify/src/text.test.ts` "one toast per event (#120)" and `packages/pipeline/src/text/sentences.test.ts` "one toast per event in Pearls in the Snow (#120)" (hotel-heron bundle); both fail on the old code. Also: `packages/pipeline/src/text/voice.test.ts` "a line naming a place the game does not have loses that sentence (#120)" and the mutation case "a banner naming a place the game does not have".
- **Rule:** one toast per event.
- **Round C:** (to be replayed)

### #121: Intake flags "police" as an 18+ theme for a cosy detective story with an inspector
- **Seen in:** hotel-heron, round A; severity polish; area pipeline
- **Symptom:** The sheet asked an age question for a cosy detective mystery with an inspector and no fighting.
- **Root cause:** The keyword backup of theme detection (`themesFromKeywords`, `packages/pipeline/src/prompts/mature.ts`) listed "detectives?" under police, and `detectThemes` adds keyword themes to the model's list.
- **Fix:** `e3bb5d9c` (`-regional` only, not in Milestone 1): "detective" removed from the police keywords; the other police words are unchanged. Also: this commit (e3bb5d9c): "detective" removed from the police keywords; the other police words are unchanged.
- **Check:** `packages/pipeline/src/prompts/mature-keywords.test.ts` ("a cosy detective mystery with an inspector raises no theme").
- **Rule:** a keyword raises a mature theme only when the word itself is the theme, not a profession that can appear in any story.
- **Round C:** (to be replayed: round B config 08)

### #122: The Drowned Archive text: the hero called "Girl", a boss saying jump in a top view
- **Seen in:** drowned-archive, round A; severity polish; area pipeline
- **Symptom:** the boss says "Jump out of the way when I slam" in a top-view game whose dodge is a roll; the Ink Vault banner and sign say the same sentence; Ivo calls the player "Girl"; the boss coaches the player in its own voice.
- **Root cause (fixed part):** `plainTextIssues` read style, not the controls: nothing knew that a top-view game without `vault` has no jump; and nothing compared a sign with its region's banner.
- **Fix:** part, `48da27e7` and `1702200b` (`-regional` only): warn codes `text.no_such_move` and `text.sign_repeats_banner`; the template step rewrites jump as dodge (`noJump`) and drops the repeated sentence from the sign, or shortens the banner to the region's name. Not fixed: forms of address from a character's bible ("Girl") and a boss coaching in its own voice need a prompt or skill change. Also: warn codes `text.no_such_move` (boss barks, hints, signs and dialogue saying jump when `canJump` is false: top view without `vault` held or from an item) and `text.sign_repeats_banner` (a sign repeating a sentence of its region's banner); the template step rewrites jump as dodge (`noJump`) and drops the repeated sentence from the sign, or, when what is left leans on it ("The Warden's door needs it."), shortens the banner to the region's name. Not fixed: forms of address from a character's bible ("Girl") and a boss coaching in its own voice need a prompt or skill change. Same commit as #120.
- **Check:** `packages/verify/src/text.test.ts` "moves the game has and signs that add something (#122)" and `packages/pipeline/src/text/sentences.test.ts` "moves and signs in The Drowned Archive (#122)" (drowned-archive bundle); both fail on the old code.
- **Rule:** text names only moves the game has, and a sign adds to its region's banner rather than repeating it.
- **Round C:** (to be replayed)

### #70: directions in every mouth
- **Seen in:** ringside-couriers, cannery-row, sky-shepherd, hotel-heron, round A; severity major; area pipeline
- **Symptom:** the villain says where he waits in the third person ("The Governor Calder waits here at Governor's Spire. Be ready."), the law and rivals give directions ("Head on to the Rust Yards next, if you can."), givers send you to themselves ("Talk to Brakka at the Tide Crew Hangout. That is me, kid!"), suspects say "Head on to the Guest Wing next" instead of testimony, and a line repeats its own instruction.
- **Root cause:** `characterBriefing` (`packages/pipeline/src/text/briefing.ts`) handed every character without a step or shop the fact `directionLine(...)` ("Head on to X next" / "<Boss> waits here. Be ready."), rivals, the law and bosses in person included, and told a mission giver to say the mission's first stage even when that stage is talking to the giver; the model pasted both. `directionLine` (templates) did not know who speaks; `lead()` prepended an instruction to a line that already gave it. `plainTextIssues` checked plainness, not speaker role or self-reference.
- **Fix:** `isFoe` in `packages/verify/src/text.ts` (a boss in person via `bossIsPerson`, the open world's rival, a hostile faction, the law faction, the rival's or a boss-person's faction, a gang at war with a friendly faction). `foeLine` in templates: first-person threat ("I wait at the Governor's Spire. Come and try."); `directionLine` returns it for a foe; the briefing asks a foe to threaten, never give directions, and a mission giver's line says the first stage that is not talking to them. New warn codes `text.self_named` ("That is me", "<own name> waits", "Talk to <own name>") and `text.foe_directions` (the engine's direction phrases in a foe's mouth); the template step drops those sentences (and the template's trailing "Be ready") and puts the foe line first. `lead()` drops a sentence of the old line that gives the same ask before prepending. Not done in code: suspects' testimony (hotel-heron) came from the briefing's "gives one useful fact" for every non-giver, which is in the narrative prompt of the default games too; the sentence is proposed for the coordinated prompt change. Commit "text: directions only from friends, nobody sends you to themselves (#70)" on l-w4.
- **Check:** `packages/pipeline/src/text/voice.test.ts` on the ringside-couriers, cannery-row, sky-shepherd and hotel-heron bundles, and the mutation case "a giver who names themselves; a boss in person who gives directions" in `packages/verify/src/mutations.test.ts`. All fail on the old code.
- **Round C:**

### #95: 18+ confirmed and strong language asked for, the game has none
- **Seen in:** cannery-row, round A; severity minor; area pipeline
- **Symptom:** Fog and Rye, 18+ confirmed with `language` among the themes: the strongest words are "kill", "End him", "jailbird"; Maggie's bible says she swears once, hard, and no line does. A pedestrian type is called "Night Lady".
- **Root cause:** nothing in code removes swear words on purpose (no filter in `plainTextIssues`, `isFiller` or the templates), but the text pass rewrites failing dialogue for plainness: `trimToSentences` keeps the leading sentences of a long line (the voice usually sits last), `lead()` puts an instruction first and trims, and the model repair ("keep each speaker's voice in a short final clause at most") rewrites whole lines; nothing put a confirmed theme back, and nothing checks that one is present. The writing prompt side (directive-dialogue and plain-language skills crowding out the mature block) is a prompt question. "Night Lady" is a model-written ped name in the bundle; no table in `packages/design` or the pipeline holds it, so there is nothing of ours to rename.
- **Fix:** `Run.themes` (set only for a confirmed run) and `keepStrongLanguage` (`packages/pipeline/src/text/language.ts`): at the end of the text pass, a dialogue line that had a swear word before the pass and lost it gets back the sentence that carried it, dropping the rewritten line's later sentences if needed to stay under the dialogue limit. Only the game's own sentence, only in dialogue, only with `language` confirmed; a run without confirmation or without the theme is byte-identical. `content.ts` and the four limits are untouched. Commit "text: confirmed strong language survives the text pass (#95)" on l-w4.
- **Check:** `packages/pipeline/src/stages/mature.test.ts`, "confirmed strong language survives the text pass in the line that had it (#95)": a full fake-model run (stop after static) where the template step shortens a line whose swear sentence came last; fails on the old pass, and the same run without confirmation shows the loss.
- **Round C:**

### Detective case 2 (stand-in models on the stream branch, 2026-12-14): the accusation, two guests and two places cut
- **Seen in:** a detective mystery generated on the stream branch with the new deciding-choice prompt (no issue number); severity blocker; area pipeline (compile, ladder), sim, verify bot
- **Symptom:** A mystery with seven people, four places, clues shown in conversation and an accusation where every wrong name loses shipped as 2 of 4 places, 1 of 7 people and no accusation, after the ladder tried seed, counts, trim, open, layouts and the spine.
- **Root cause:** Four faults in a chain. (1) `compile.ts` attached a conversation written for a pair ("bea_and_kit", "sol_and_wen") only to the NPC the pair's id resolved to; Bea and Wen got one-line greetings. (2) The right name led to a node that set the final choice flag and ran `win`: the action ended the game a moment before the win quest completed, so verify reported `win.unreachable` on a game that is won by playing it. (3) The sim spawned a hidden pickup (the First Draft, revealed by Kit's conversation) as a live item from the start (`spawnObject`), and holding it turned Kit's conversation to its "found" line for good, so the questioning that opens the accusation could not happen in the order the quest tracker gives. (4) The verify bot talked to the accusation's owner without first meeting the conversation's start conditions (other guests questioned, clues held), and softlocked. The ladder treated the logic fault like geometry (new seeds, simpler layouts) before cutting.
- **Fix:** (1) a pair's conversation runs for each person named in its id; (2) `compile/shadow-win.ts` drops a win action where the win quest finishes (its line becomes the win text); (3) a hidden pickup waits for its reveal (`packages/sim/src/objects/index.ts`); (4) the bot's brain meets a conversation's start and option conditions before talking and earns a hidden clue's reveal (`packages/verify/src/dynamic/brain.ts`); and a logic rung (`packages/pipeline/src/stages/logic.ts`) runs first when every blocking issue is a logic fault: conditions nothing can satisfy are dropped with a plain change line, and seed, count and layout steps are skipped. Commits on `l-w2`.
- **Check:** `packages/pipeline/src/compile/detective.test.ts` (pair conversations, the dropped win action, the bot winning by naming Nell; on the authored sections in `compile/fixtures/detective-pair.sections.json`), `packages/sim/src/objects/hidden-pickup.test.ts`, `packages/pipeline/src/stages/logic.test.ts`. The replay goes from `last_resort ... regions 2/4` to `first ... regions 4/4`, 7 people, the accusation kept.
- **Round C:**

### #127: [L] Pearls in the Snow (no fighting at all) puts a biting Bell Hound by the only way into the cellar
- **Seen in:** hotel-heron, round A; severity major; area pipeline
- **Symptom:** The unarmed inspector was bitten 14 times (84 of 100 hp) by the Bell Hound sitting four tiles from the Cold Cellar door every player must use.
- **Root cause:** Every regional enemy, guards included, deals contact or attack damage (`contactDamage` in `packages/sim/src/combat/damage.ts`). The "no fighting" promise (`packages/verify/src/peace.ts`) counts weapons, bosses, fight beats and fight stages, and treats enemies to dodge as danger rather than fighting, so the story recipe's ambient enemy mix stayed in every region; the checklist line checked the player's weapon only and the bots dash past.
- **Fix:** this commit (29c5a313): `calmPeace` (`packages/pipeline/src/stages/calm.ts`) empties every region's enemy mix and drops `spawn_enemy` actions in a regional game whose brief promises no fighting (an item a quest or gate needs that only those enemies dropped goes into a chest where they stood); compile runs it, and so does the ladder's `peaceFix` (one call in `stages/promises.ts`, before its early return). Verify reports `peace.enemy_hurts` (`packages/verify/src/peace-enemies.ts`) as a **warning**, on purpose: a stored spec is not rebuilt, and as an error it would turn three replay-gate lines red on creatures shipped as things to dodge (`smoke-results/a_cosy_story_adventure_about_a_mole_who_runs_a_t.json`, `a_peaceful_game_about_tending_a_moonlit_garden_w.json`, `a_game_about_being_a_lighthouse_keepers_cat.json`) plus 11 stored games outside the gate; every rebuilt game is calmed by compile and `peaceFix` (re-applied after each model round). A game built on guards to get past (a stealth puzzle; the brief's `uses_archetype guard`) keeps its guards and the creator reads "Guards can still hurt you if they catch you: sneaking past them is the game."; anything else that hurts goes. The creator reads "You asked for no fighting: the … that could hurt you were taken out." (Job.changes). Open worlds are not touched (#43).
- **Check:** `packages/pipeline/src/stages/calm.test.ts` (the hotel-heron bundle is reported; after `peaceFix` it loses the Bell Hound and the rest and keeps its guard; without the guard line no enemy is left and the built world spawns none; an enemy a model round puts back is calmed again), `packages/pipeline/src/compile/calm-stealth.test.ts`, and the `peace.enemy_hurts` case in `packages/verify/src/mutations.test.ts`.
- **Round C:**

### #64: No way to show a clue to a suspect
- **Seen in:** hotel-heron, round A; severity major; area pipeline
- **Symptom:** "catch people in lies by showing them what I found": the Wet Ticket ("Show it to Captain Holt") and the Ledger Page ("Show it to Mr. Finch") can be shown to no one; Holt only says "Show me the Wet Ticket if you think I lied."
- **Root cause:** the engine has every part of the idiom (a dialogue start or choice gated on `has_item`, a `set_flag`, flag objectives and gates), but neither the recipe nor the authoring schema names it, so the model writes the promise into item text and builds nothing; no check compares an item's "show it to X" with X's conversation.
- **Fix:** compile repair `packages/pipeline/src/compile/clues.ts` (`buildClueShowing`, regional games): for an item whose text says "Show it to X" with no deliver stage to X and no `has_item` gate in X's conversation, X's conversation gets a first start, played once while the player holds the item, with X's own unreachable line naming the item when the model wrote one, else a plain admission, setting `caught_<x>`; when X has no conversation the sentence is dropped from the item text. Static warning `item.show_unbuilt` (`packages/verify/src/clues.ts`). The pattern card and the recipe change are prompt changes held for the coordinated re-record (see the stream log); the guide wording is unchanged (a gated talk is not a stage).
- **Check:** `packages/pipeline/src/compile/clues.test.ts` on the shipped hotel-heron spec: verify warns for both clues; after the repair Holt and Finch each have a start gated on holding their clue and not yet caught, which sets the flag, with no new static error; the sentence is dropped when the person has no conversation. Mutation case in `packages/verify/src/mutations.test.ts`.
- **Round C:**

### #106: "Rescue" is a conversation; the rescued stay in the dungeon
- **Seen in:** drowned-archive, round A; severity minor; area pipeline
- **Symptom:** the three rescue stages are talks; afterwards each scribe stays where they were, Ivo says "I was fine on my own", and the win says "Pell, Ivo and Wren are safe".
- **Root cause:** the regional objective set has no escort or free objective (`escort` is open-world only in `packages/spec/src/vocab.ts`) and nothing in the sim moves a person after their stage; the model writes "Free Pell" as a `talk` stage and compile accepts the wording.
- **Fix:** text only for now: compile repair `packages/pipeline/src/compile/rescue.ts` (`honestRescues`, regional games): a talk stage whose text says rescue, free or save, for a person outside the start region, reads "Find <name> in <place>", and a sentence of the win text or of that person's lines that says they went home or got back is dropped. Not done, written up for a later change: an optional NPC field in `packages/spec/src/spec.ts`, `after?: { quest: string; stage: number; region: string; at: string }` ("once stage `stage` of `quest` has passed, this person stands at landmark `at` of `region`"), placed by worldgen in both regions and shown by the sim in the right one from the quest state when an area is built or entered (deterministic, no teleport in view), the guide sending the player to where they now stand, and compile filling it for rescue talk stages.
- **Check:** `packages/pipeline/src/compile/rescue.test.ts` on the shipped drowned-archive spec: "Free Pell in the Upper Stacks" becomes "Find Pell in Upper Stacks"; a win sentence and a line claiming a return are dropped; games without a rescue are unchanged.
- **Round C:**
- **Seen again in round C:** sunken-library (comment on #106): a new form: "Free Fenn in Fenn's Cell" reaches an empty cell while Fenn stands by the entrance from the start and can be talked to first; nobody moves afterwards.

### #105: The flooded archive has no water
- **Seen in:** drowned-archive, round A; severity minor; area pipeline (worldgen, verify)
- **Symptom:** the text says the water keeps rising and Ivo hands over a Cork Vest "so you can swim there"; the Drowned Stacks and the Ink Vault have no water at all.
- **Root cause:** in top view the generator lays water only for a `swim` ability gate on a connection (`packages/worldgen/src/top/overworld.ts`, `crossing`; `top_dungeon` lays none at all), and a `teach swim` beat or an item that grants swim makes none; with the swim gate gone (removed by `open` on the ladder, or never written), the world has nothing to swim in, and nothing checked that a granted ability is ever needed.
- **Fix:** static warning `ability.unneeded` (`packages/verify/src/unneeded.ts`): a top-view game that grants `swim` (by item or at the start) or promises `dash` by an item, with no gate that asks for it. The generator change is not made: water in `top_dungeon` would be a new room feature (a channel across a chamber for a `teach swim` beat when the spec grants and gates swim), which changes the built world of every stored top-dungeon game that has such a beat and the golden hashes, so it needs its own change with a flag for new games only.
- **Check:** `packages/verify/src/unneeded.test.ts` (the shipped drowned-archive spec warns for the Cork Vest; no fixture warns) and a mutation case in `packages/verify/src/mutations.test.ts`.
- **Round C:**
- **Seen again in round C:** sunken-library (comment on #105): better, not fixed: 13 to 14 water tiles per floor of about 1,000 (a real swim gate now), and the text's "drains the water" changes no tile.

### #145: Region banners repeat the region's name
- **Seen in:** drowned-archive, pumpkin-watch, clockwork-mouse (real-player pass); severity minor; area pipeline
- **Symptom:** every region banner shows the name in large type and, under it, an intro that starts with the same name and a colon ("QUILLBY TOWN: TALK TO MAREN …").
- **Root cause:** the region `intro` is written to stand alone as "<Region>: <what to do>", and the HUD puts the name above it; nothing stripped a leading "<name>:".
- **Fix:** compile repair `packages/pipeline/src/compile/banners.ts` (`stripBannerNames`): a leading name with a colon or dash goes and the rest keeps its words. An intro that is only the name (every reference game's) is left: dropping it changes the reference games' compiled specs and their identity hashes, so it waits for a coordinated re-record.
- **Check:** `packages/pipeline/src/compile/banners.test.ts` on the drowned-archive and clockwork-mouse bundles; the reference games are unchanged.
- **Round C:**

### #138: The giver's repeat line never moves on
- **Seen in:** hotel-heron (real-player pass); severity minor; area pipeline
- **Symptom:** after the Fake Pearl is handed to Mrs. Hale, every visit from stage 2 to 8 plays "Inspector, find the Torn Glove in the Guest Wing …".
- **Root cause:** a conversation is written once and its repeat start is unconditional after the first visit; the engine has no condition on a quest's current stage (`quest` tests only inactive, active or done), and the text pass checks that a giver's line gives an instruction (`stepsGivenBy` takes the first step), not that it is the current one.
- **Fix:** wired since #324 only where the quest's next step is brought to the same giver and the old repeat does nothing (`servedGiverRepeats`); the general form is prepared, not wired: compile repair `packages/pipeline/src/compile/repeats.ts` (`followingRepeats`, regional games, `REPEAT_CAP`): each later stage of the winning quest sets an internal flag `<quest>_s<n>_done` in its `then`, and the giver gets one start per flag, latest first, playing the next stage's step line; a closing line for the finished quest when the model wrote none. Wiring it into compile moves the identity hashes of `top_lanternfox` (requests 560ba9843fbb74db -> b88f05429a56c15b, spec f3a4d1a7557667b7 -> b3cd2414f12bc81b), so it waits for the coordinated re-record (one line in `compile.ts` after `stripBannerNames`).
- **Check:** `packages/pipeline/src/compile/repeats.test.ts` (Mrs. Hale on the hotel-heron bundle sends the player for the Fake Pearl once the glove is shown; a fixture stays solvable).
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
- **Seen again in round C:** dry-gulch, redline-canyon (comments on #128): a collectible hunt's counts disagree between stage, line, item text, the world and the HUD chip (6, 8, 10; 1, 3, 10).

### none: round B's detective hotel failed on the live build (job 8spgc25rcdqj69pp)
- **Seen in:** the study's detective-hotel prompt, round B on the live Milestone 1 build; severity blocker; area pipeline
- **Symptom:** the job failed after 95 s with `progress.softlock` and `structure.core_lost`; the creator read "We could not make the hazards in Wine Cellar playable, so we stopped instead of giving you a single Dining Room", about hazards the request never named.
- **Root cause:** four faults, one after the other. (1) The narrative wrote no conversation that offers the final accusation (the skeleton's last stage is a `choice` on `accusation_made`, with outcome rules on `chose_vera_lind` and `chose_wrong_guest`); the static phase quietly turned that deciding choice into a talk with the giver (`staticCodeFix` "choices", `stages/repair.ts`). Second sighting of this shape (the Claude smoke game had it). (2) Lucy Crane's and Colonel Bray's "you caught me" starts run `take_item` of the clue a later deliver stage hands to them; a player who finds the Pawn Ticket early and shows it loses it before its collect stage, which then never completes (the solver's softlock is real in the sim: a collect counts inventory, items used up on the spot and deliver hand-ins, not a `take_item` by a conversation). (3) The core (`stages/core.ts`) counted the recipe's challenge beats for a story game, so the spine was refused for "no hazards are left" and the sentence named a beat kind. (4) Not the cause here, but unguarded: a cut (`surplusChests` in trim) could take the last source of an item a remaining stage, gate or condition asks for.
- **Fix:** `compile/accusation.ts` (`buildAccusation`): a final choice no conversation offers is asked by the person in the choice beat's region (else the giver), one option per suspect (at most four); the option the outcome rules name sets the stage's flag, the others lose with the rule's line; when it cannot be attached compile says so with the names, and the static phase never turns the winning quest's last choice into a talk (the error stays). `compile/handovers.ts` (`dropDoubleTakes`): a conversation's `take_item` of an item a deliver stage hands to the same person goes. `core.ts`: no challenge beat is core in a game that ends in a deciding choice or whose genre is a story genre, and no fight beat is core in a game that promised no fighting. `tidy.ts` (`keepLastSources`, end of `tidyAfterCut`): an item still asked for that lost its last source in a step gets a chest back. `scripts/replay.ts` falls back to the decompiled axes for a record without them. Branch `l-w3f`.
- **Check:** `packages/pipeline/src/compile/hotel-b.test.ts` on a reduced fixture of the record (`compile/fixtures/hotel-b.sections.json`): no `take_item` of the Pawn Ticket and no `progress.softlock`; the accusation in Ada Finch's conversation with "Name Vera Lind" right and the other names losing, no static error; a game with nobody to hold it keeps its choice stage and gets the loud note; the core holds no challenge beat. `stages/tidy.test.ts` "a step that removes every chest of a quest item gets one back". Replay: `scripts/replay.ts --ladder` on the record now ends `code` (two other world seeds), 4/4 places, all seven people, the clues shown, the Lantern, the Night Porter and the accusation kept.
- **After Milestone 2 (thin, not broken):** the evidence run shipped whole but could be ended by guessing in about a minute, so `compile/questioning.ts` (`questionBeforeAccusing`) now adds, before a regional winning quest's accusation, a `talk` stage for every suspect the accusation names and a `collect` stage for every clue their lines wait on, in the order of the regions the quest visits, offers the accusation only once they are done, and tells the creator ("The accusation now comes after you have questioned every guest and found every clue."); a quest may hold 16 stages for that (`QUEST_STAGES_MAX` in `@gen/spec`, raised from 8; models are still asked for at most eight); check `packages/pipeline/src/compile/questioning.test.ts`.
- **Rule:** a deciding choice is attached to a conversation or the build says loudly why not; a conversation never spends what a later stage needs; a story game's core is its people, its choice and its shape; no cut removes the last source of something the game still asks for.


- **Round C:**

### (no issue number: a live job, 2026-12-14) A peaceful sky-shepherd world fails after six full runs with nothing played: the ladder fights itself
- **Seen in:** a live generation job ("a shepherd on sky islands", peaceful, with a companion), failed after 453 s with all 11 missions unproven; severity blocker; area pipeline
- **Symptom:** the job failed with the generic sentence. Its build record shows six full runs and, five times over, "clean: gate on gale_peaks -> storm_crown removed" followed by "finale: ... the way in is shut behind the flag storm_crown_open"; no playtest ever ran after the first.
- **Root cause:** three faults met. (1) Stages asked for items with no playable source: "gather wool_tufts" where only the herd's daily produce gives wool (`Creature.gives`), which the gather counter does not count and no bot plays (compile's `settleStages` in `compile/open/flesh/settle.ts` skipped it because `obtainable(spec, true)` counts herd produce), and "collect 6 lost_lamb" where the stage put 3 down. (2) The finale's seal (`finaleSeal` in `@gen/verify`, applied by `settleFinale` in `compile/open/seals.ts`) chose a flag set by that never-finished stage (in a replay, a key whose only source lay behind the gate) without proving it could open; `degrade` (`stages/repair.ts`) then removed it as unsatisfiable and the next step's `settleFinale` put it back. (3) The open ladder (`openLadder`) took the first rung that changed anything, the clean-up, every time; the rungs that act on a stage (`stripStep`, `openStep`) were never reached, and nothing remembered the games already played.
- **Fix:** branch `openworld-k-m3-converge` (`37acb4f0`, `0ef2dbce`, `cbd578f2`). `compile/open/sources.ts` (`settleSources`, in compile after the animals and as `sourceFix` in `staticCodeFix`): a gather of what nothing mined gives becomes a collect of what a hunted animal drops (not in a peaceful game), else of a pickup the stage puts down where the mission is; a collect that puts down fewer than it asks puts down as many; a stage with no source anywhere gets a pickup, else its simpler form. `sealFinale` proves a key, flag or written seal with the static progress search (`provedSeal`) and falls back to the plain seal. `degrade` turns an unsatisfiable finale seal into the plain seal and never removes it. The open ladder acts on the stage a static error names (`namedStages`, `stageStep` in `stages/open-ladder.ts`) before any gate is cut, keeps a hash of every spec it played and answers a step that leads back to one with the next rung, and fails with code `open.unproven` and a sentence naming the missions and what they lack (`openFailureReason`).
- **Check:** `packages/pipeline/src/stages/open-converge.test.ts` ("sources at compile", "the finale's seal holds", "the clean-up keeps the finale's seal", "the stage a static error names is acted on before any gate", "the sentence for the creator when the open ladder fails") and `packages/pipeline/src/stages/open-loop.test.ts` (the loop held in place by stand-ins: fails with 3 distinct games of 15 played without the record of played games). Each fails with its fix taken out. Replays (`scripts/replay.ts --ladder`) of the job's stored spec and of its authored sections: `ok true`, regions 5/5, 11 missions kept.
- **Rule:** every item a mission stage asks for has a source the bot can play; a seal is proved before it is applied; the ladder never undoes what an earlier step set and never plays the same game twice; an open world that fails says which mission could not be made playable and why.
- **Round C:** (to be replayed: the sky-shepherd prompt again)

### none: a side-view clock tower climb refused three times out of three (stream A's whole-games suite)
- **Seen in:** stream A's evals whole-games suite, item `side` (a lamplighter's apprentice climbing a stopped clock tower), seed 1234, OpenAI line-up, Milestone 1 tree; three repetitions, all refused with the #38 sentence after 96 to 146 s.
- **Symptom:** "We could not make the jumps, hazards, gauntlets, moving platforms and climbs in Lamp Row, Weight Shaft and Dial Gallery playable, so we stopped instead of giving you a single Bell Crown", after trim, open_here, open, layouts, softer, bare and spine (13 to 20 full runs).
- **Root cause:** Not the climbing beats. On the candidate (35314bb0) the first full run of each record fails on logic and on one generated door; once the world seed changes, the bots win whole runs in two of the three, and what still blocks is `inject.gate_leaks`. (1) The model locks the way into Bell Crown twice with the same Winding Key: the connection (`key`) and a door object in the same region (`items` in rep 1 and rep 2, `key` in rep 3); the reference games are written the same way, so that alone is no fault. (2) The side-view door is built as a gate tower measured from the doorway's floor (`gatehouse` in `packages/worldgen/src/side/lin.ts`); beside high ground the player can go over its top, on every world seed the ladder tried (class ii). (3) Rep 1 also had a flag gate set only by a conversation choice the bot could not make (`progress.gate_unsatisfiable`, class iv), which the static code fixes open; rep 3 also stalls on reaching the Slider Boots chest in Wick Walk on its first world (class i or ii, not settled).
- **Fix:** `b8cfe557`: a leaking door whose lock an exit of the same area also checks (an `items` exit gate on the same item) is a warning, since the exit still stops the player; a leaking key door stays an error (side-view key gates are never on exits). `3087ba18`: a new rung (`easeFix`) builds the places where the bot got stuck one difficulty tier lower, twice, before any beat is cut, and tells the creator the place "is easier to get through". Then a door the world lets the player round on most seeds tried (two or more, and at least two thirds of the seeds whose door checks ran) is opened with the same lock on its way, even when locks are core (`stages/locks.ts` `leakingDoorsToOpen`, the rung `open_leak` before trim; a lock the bot is merely stuck at is still refused). For Milestone 3: the generator fix itself, a gate tower whose top clears the run's highest ground (`gatehouse` in `packages/worldgen/src/side/lin.ts`: `top = max(0, min(gy - 3, minGy) - reach)`), removes the leak but changes 7 of the 8 stored side-view worlds. It needs a generator version the spec carries (an additive optional `meta.gen` integer, absent meaning today's generators; the builder passes it to the layouts, and `gatehouse` keeps the old tower below the new version), set by compile for new games only, so stored worlds keep the tower they were verified with.
- **Check:** `packages/verify/src/dynamic/gate-leak-exit.test.ts`, `packages/pipeline/src/stages/ease.test.ts`. Replays of the three records (`scripts/replay.ts --ladder --wide`): on the candidate rep 1 ships 4/4 (`simplified`, trim and open_here, the Winding Key lock opened), rep 2 and rep 3 fail; on `l-w2h` rep 1 the same, rep 2 ships 4/4 on the `code` path (seed+1, won four times, every climb kept), rep 3 ships 4/4 after `open_leak` (`simplified in 19.3 s, 7 full runs, steps [open_leak]`). `packages/pipeline/src/stages/leak.test.ts` (a fake verifier: a door leaking on every seed opens and the job ships; a softlock at a key door without a leak is not opened by this rung).
- **Round C:**

### #146: The rain-soaked orbital station is drawn as a dry red-brick old town under a blue sky
- **Seen in:** ringside-couriers (Rain Courier), round A real-player pass; severity major; area pipeline (the rain and the night are the runtime's, stream B)
- **Symptom:** "a neon ring station" had red-brick terraces, cobbles, gas lamps and wooden quays; the library's station street kit was not used.
- **Root cause:** street art was picked by the district's biome alone (`city`, `harbor`, `downtown`), and the setting reader tied: the word "neon" named science fiction, the districts' biomes voted for a modern city as strongly, and a tie returned no setting, so nothing told the picker the streets were decks.
- **Fix:** `onStation` in `packages/pipeline/src/assets/setting.ts` reads a station, ship or base in space from the game's title, tagline and synopsis; street parts of the city, harbor, downtown and suburbs districts then take the `space_station` kit first (`openNeeds` in `open.ts`) and their street props and backdrops draw from that set (`themeArtBiome` in `slots.ts`). `settingOf` lets the one setting the game's own words name win a tie with what only biomes suggest, so its people and places are the science-fiction ones.
- **Check:** `packages/pipeline/src/assets/study-a-station.test.ts`. Describe "#146 through the old entry point" imports only `resolveAssetsOffline` and reads the study bundle: road, sidewalk, facade and roof of the three street districts come from the station kit and the street light is not a gas lamp. Describe "#146: the rule speaks only for games set aboard a station": no fixture and no other study game gets station decks. Seen in the player: `docs/feedback/streams/i-art/frames/rain_courier_station_after.webp` (hull facades with portholes, a metal deck, a station pod and console).
- **Rule:** the game's own words about where it is set outrank what its biome names suggest.
- **Not covered:** rain density and the day clock overriding `lighting: "night"` are stream B's half of this issue.
- **Round B:**
- **Round C:**

### none: round B's Straw Sentinel: an item text promises experience the engine does not give
- **Seen in:** pumpkin-watch (Straw Sentinel), round B (and round A's Moon Seed); severity minor; area pipeline
- **Symptom:** the Harvest Seed's text said "Collect them to fill your level bar and pick an upgrade" and the synopsis "collecting Harvest Seeds to level up"; experience comes only from a kill and nothing spends the seed (no shop).
- **Root cause:** our own pattern cards promised a mechanic the engine lacks: `greed_and_pickup_pull` (`packages/design/src/cards/runs.ts`) said "Dropped experience and currency that you must physically collect" and asked for currency drops in a survivor arena (whose recipe has no currency or shop), and the drop card in `cards/combat.ts` said survivor games "use magnet and pickup_range to make collection feel good" of XP. `grantXp` (`packages/sim/src/logic/progression.ts`) runs only on a kill and no item kind gives experience, so the model wrote a currency drop as the experience the card promised. Compile kept a currency no shop spends; `itemEffect` reused the model's own sentence; verify had no check for an item nothing reads (`item.key_unused` covers keys only) or for text promising experience from an item.
- **Fix:** (1) the cards and the `survivor_arena` recipe say experience comes from defeating enemies, pickups are heal drops, currency only with a shop, magnet and pickup_range only with heal drops (identity hashes unchanged); (2) compile repair `settleUnspentCurrency` (`packages/pipeline/src/compile/currency.ts`, regional only): a currency nothing reads (`itemRead`, `packages/verify/src/uses.ts`) becomes a collectible with no currency set, and `itemEffect` never calls it money; (3) verify `item.no_use` and `text.xp_promise`, with a code-only template repair that rewrites the item's text from what it does and drops the synopsis/tagline/intro clause. Commits on l-w4e.
- **Check:** `packages/pipeline/src/compile/currency.test.ts` (the Straw Sentinel shape and round A's pumpkin-watch bundle compile their currency to a collectible; verify warns and the template step rewrites the Harvest Seed's text and the synopsis; fixtures raise neither) and the mutation case "a currency nothing spends whose text promises a level-up (round B, Straw Sentinel)" in `packages/verify/src/mutations.test.ts`. All fail on the old code.
- **Round C:**

### #185, #233: On the Savant path the run outlasts clocks sized for the default models: intake is cut and a desert survival world is made as a side-view platformer; the visual check is skipped without a word
- **Seen in:** oasis-keepers (#233), round C; severity blocker (#233); #185 (minor, round B, cannery-row) seen again in kitchen-titans and oasis-keepers (both SubQ Savant) and in sunken-library (default models), round C; area pipeline (with design: the sheet's genre options)
- **Symptom:** Sunward Dunes, asked for as a desert survival game ("gather palm wood, clay and stone, craft tools, ... build mud-brick walls"), opened on a from-words sheet that offered side-view kinds of game only and shipped as two side-view stages and a boss; no change line said the kind of game had changed. Both Savant games of round C, and Saltbound, shipped with no visual check (no screenshot asked, or asked and dropped), and nothing told the creator.
- **Root cause:** stream A: intake runs inside the API request (30 s). On Savant the full intake answer needs 65 to 85 s, so the call was cut at 24 s (`INTAKE_CALL_MS` 12 s times `SUBQ_PROFILE.callScale` 2, `stages/intake.ts`) on every Savant job and the plain-words fallback chose the kind of game. The fallback (`choiceFromPrompt`) read an open world only from "open world", "sandbox" or "free roam", and the sheet for a side-view guess offered side-view kinds only (`genreOptions` in `packages/design/src/onboarding.ts`; the layout question drops `open_world` for a side-view recipe, #119's rule). The visual check (#185, a reading from the timelines and the code, since `visual.skipped` is not stored on a done job): `visualCheck` (`packages/pipeline/src/stages/visual.ts`) skips "behind schedule" with fewer than 25 s left on the run's deadline; on Savant the repair ladder ran to about 786 and 792 s against a deadline of about 780 s; in Saltbound the race with `requestShots` was cut to 25.1 s by the regional 170 s deadline, the job went to done and the page's shot taker unmounted mid-render. The skip is a note in the verify report and a log line only.
- **Fix:** #233: `db72243b` and `16c79140` (stream A, cherry-picked onto integration): on provider `subq` only, intake asks for a short form (`packages/pipeline/src/stages/intake-savant.ts`), once, cut at 25 s; the default models' prompt and schema are untouched (`identity.test.ts` holds); a from-words sheet's kind-of-game question offers the other family of games too whenever open worlds are on (`offerOpen` in `packages/design/src/onboarding.ts`, set by `stages/intake.ts`), and the notice says so; `openFamilyFromWords` in `authoring/axes.ts` reads survival and city open worlds from what the player does, as the default, not settled; "just boss fights, one after another" reads as a boss rush. Not measured: whether the short form answers inside 25 s on Savant (no timing call was made). #185: owed; stream A did not change the visual check.
- **Check:** `packages/pipeline/src/stages/intake.test.ts`, "reads a described survival open world as one, says the choices come from plain words, and still offers regional kinds"; `packages/pipeline/src/authoring/axes.words.test.ts`, "reads the survival and city open worlds people describe without naming them, and not an arena of survivors" (the plain-words reading on every prompt of rounds A, B and C). #185: none named yet (the issue asks that the job record say whether the visual check ran or why not, and that the ladder leave the check its time).
- **Rule:** a request is read by what the player does, not by three key words; a from-words sheet always offers both families of games; a check that is skipped is told, never silent.
- **Round D:** (to be replayed: the desert survival prompt on the Savant path, and whether a Savant game gets its visual check)

### #216: The zombie port city fails to build: the first mission needs Scrap, and the only early Scrap is behind a Workbench made of Scrap
- **Seen in:** last-ferry, round C; severity blocker; area pipeline (open-world compile, survival ladder)
- **Symptom:** after 485 s and $2.75 (the dial promised six minutes) the creator read "We could not make "Scrap for the Windows" playable: the test player could not finish "Find the Scrap in Ferry Terminal" ..."; no game. Seven full runs of the open-world ladder cut the companions, hunger, the stealth tail and two story missions, and every run failed on the first mission.
- **Root cause:** the issue's reading, confirmed on the build record's spec: what the player is "given" in `givenItems` (`packages/pipeline/src/compile/open/tiers.ts`), in `closeSurvival` and in `breakToolCycles` (`compile/open/closure.ts`) is every `give_item`/`spawn_item` of every mission, whatever act it is in. An act-2 side mission's 4 Scrap hid the circle (the Workbench costs 2 Scrap; no start item, shop, pickup or loot gives Scrap), so the cycle breaker that would have made the Wrecked Car mineable by hand did nothing and the preview note said "tool ladder before the fill: whole". The ladder has no rung for it: `stripStatic` (`stages/open-ladder.ts`), which calls the cycle breaker, runs only on `progress.circular` and `win.unreachable`, and the first story mission is never cut. In the same game a tool named after its material resolves to the material (#196's comment: `IdTable.resolve`), so `r_pick1` turns Planks into Scrap, which is the loop the bot then followed (#217).
- **Fix:** In part (stream K, `fa7553de`/`9e696942`): the failed build's spec now passes the ladder, but the same game built from its authored sections still fails it on four other faults (a build stage with no free tile, a giver that cannot be reached, the finale's time, a wanted stage in a game with no wanted system). A fresh run of that prompt is not proven to build; it is one of the next confirming games. Still open.
- **Check:** none named yet (the issue asks for a compile test: a first story mission that collects an item whose only early source sits behind a station made of that item, with a later mission rewarding the item, compiles to a ladder where the item is reachable at the first mission).
- **Rule:** (the issue's expected) compile counts as given only what the player can hold before the mission that needs it (start items, shops in reach, rewards of missions earlier in the chain) and mends a circle in the first missions; a collect or craft stage stuck "without needing it first" gets its shortfall at its start rather than costing other missions.
- **Round D:** (to be replayed: the last-ferry prompt)

### #219, #241: Faction members are taken as written: the start district's zombie is in the friendly ferry crew, the rail baron's guards are in the Sheriff's Posse
- **Seen in:** last-ferry (#219, in the spec as it failed), dry-gulch (#241), round C; severity major (#219), minor (#241); area pipeline (open-world compile of factions, with verify)
- **Symptom:** the Shamblers of Chandler Row, the most common infected, would stand idle and never attack, and hitting one would be an assault on a friendly faction. In Dust and Iron every Iron Guard the story sends the player to beat is "attacking the law": the bridge fight raises the Sheriff's wanted level and at five stars the posse sends Iron Guards.
- **Root cause:** the schema asks every faction for members ("enemy ids, weakest first", `packages/pipeline/src/authoring/open.ts`) and `closeSandbox` (`compile/open/closure.ts`) sets each enemy's faction from that list, so a crew of people with no fighters got the weakest enemy, and the sim's `crew` kind is never hostile (`FACTION_KINDS_IMPL`, `packages/sim/src/open/crime/factions.ts`). Nothing reads a faction's members against the foes the districts spawn or against who the story says they work for; `open.faction_shared_member` (`packages/verify/src/open/cast.ts`) covers only a member in two factions. (#219 confirmed on the spec; #241 is the issue's reading of the same compile path.)
- **Fix:** `fa7553de`/`9e696942` (stream K): #219, a crew (never hostile) listed a kind the districts spawn as a foe, so the kind stood neutral; #241, a law faction listed a kind named for a rival gang, so the story's fights were crimes. `settleFactionSides` in `packages/pipeline/src/compile/open/flesh/cast.ts`: the foe leaves the crew; the kind moves to the gang it is named for and the law's rank sends the rank below. The name tie is a heuristic; no verify check yet.
- **Check:** none named yet (#219 asks for a compile test: a crew faction listing a district enemy compiles with that enemy hostile; #241 a check that a law member the text ties to another faction's leader is reported).
- **Rule:** (the issues' expected) a crew or friendly faction may have no members and never holds a monster the districts spawn as a foe; a law faction holds only lawmen.
- **Round D:** (to be replayed)

### #221: The roguelite's text promises a Fold after every room; Folds come with experience levels, five in a whole run
- **Seen in:** paper-fox, round C; severity major; area pipeline (recipe and text, with design's pattern card and the sim's draft trigger)
- **Symptom:** the synopsis, intro, Old Pleat and a sign promise a pick "after every cleared room"; the draft of three opens only on a level-up: the mid bot's first Fold came after the whole first floor (11 kills), five in all by the boss.
- **Root cause:** pattern card `chamber_run_rhythm` (`packages/design/src/cards/runs.ts`) asks for `xp: true` with a draft, which the sim turns into level-ups; the genre and the models describe a draft per cleared room, which the engine does not have, and no check reads the promise against the draft's trigger.
- **Fix:** Not made (stream L, `80ef67d9`): told truthfully instead (`text.draft_promise`): the creator reads that Folds come on a level-up. Engine work on the after-round list.
- **Check:** none named yet (the issue asks for a sim test that opening a sealed chamber's doors offers three upgrades in a game with a draft per room, and a verify text check that flags a pick "after each room" in a game whose drafts come only from levels).
- **Rule:** text promises only the rhythm the engine runs.
- **Round D:** (to be replayed)

### #222: A balanced one-life roguelite ships although the build's own average player lost it; the ladder softened a boss nobody struggled with
- **Seen in:** paper-fox, round C; severity major; area pipeline (repair ladder and balance, with verify). Related: #235, #260.
- **Symptom:** the done page says the average test player "beat The Shredder on the first try in a test fight, but lost the game when playing it through"; the game is permadeath and balanced, and every losing bot dies on the second floor, the Ink Study (the mid bot took 95 of 100 damage there).
- **Root cause:** the issue's first guess: `verdict` (`packages/pipeline/src/stages/fixes.ts`) accepts any won mid-bot run, and `permadeath_harsh` and `human.stuck` do not block; the fight rungs go to the boss first because the human profile's boss test fight is a separate check from its whole playthrough.
- **Fix:** `7048aca2` (stream G): in a one-life game the place limit is 0, the place that ends the run is eased and the run played again once; `human.run_lost` is an error; the ladder's new class "room" never softens a boss.
- **Check:** none named yet (the issue asks for a pipeline test on this bundle: with a harsh permadeath warning on the Ink Study and the human profile stuck, the ladder's next step changes the Ink Study, not the boss).
- **Rule:** (the issue's expected) with permadeath, a place where the mid bot loses most of its health or the human playthrough fails is eased before shipping, or the creator is told plainly that a first-time player will likely lose there.
- **Round D:** (to be replayed)

### #226: The Gold Foil Fold "You get more max health" adds 1% (100 to 101)
- **Seen in:** paper-fox, round C; severity minor; area pipeline (compile)
- **Symptom:** one Fold of the draft gives one hit point of 100; the others give 10 to 15%.
- **Root cause:** the model writes upgrade amounts as raw numbers, against "tiers, not numbers", and compile has no floor for a percent stat.
- **Fix:** `80ef67d9` (stream L): a percent upgrade's amount of 1 to 5 is read as a tier.
- **Check:** none named yet.
- **Rule:** models write tiers and intent; numbers live in tuning and code.
- **Round D:** (to be replayed)

### #227: "I pick one new utensil power after each win" is not made and not told
- **Seen in:** kitchen-titans (SubQ Savant, tough), round C; severity major; area pipeline (brief checklist, compile of upgrades)
- **Symptom:** no choice after any boss; three of four upgrades are given by nothing and the fourth lies in a chest before the first boss; none of the twelve change lines mentions it.
- **Root cause:** the issue's guess, not traced in code: the brief turned the request into a loop sentence and upgrades but no checklist requirement; with `progression` not `level_ups` nothing places upgrades in a draft or after a boss, compile leaves items without a source, and `item.unobtainable` is a warning, so the game ships.
- **Fix:** `80ef67d9` (stream L): made: the action `offer_upgrade`, one choice after each boss but the last.
- **Check:** none named yet (the issue asks for a pipeline test: a request for a power choice after each win yields a checklist requirement; an upgrade with no source is an error after compile, or is cut and told).
- **Rule:** a promise of the request is made or told (#49's rule), and an item nothing gives does not ship silently.
- **Round D:** (to be replayed)

### #228: "Just the bosses: skip the walking" makes a walk with two chests and three waves before the first boss
- **Seen in:** kitchen-titans (SubQ Savant), round C; severity major; area pipeline (brief, skeleton beats)
- **Symptom:** the game opens with a 150-tile walk, a talk, two chests and a room that shuts for three waves; the real player spent 174 s and four deaths there before the first boss; the Grand Oven repeats it with a gauntlet room.
- **Root cause:** the issue's guess: the model writes each region's beats and nothing holds `structure: bosses` to boss arenas with a short lead-in; the checklist has no check kind for "no walking". In the same game the ladder's cut left a gauntlet as the Grand Oven's first combat beat (#229).
- **Fix:** `80ef67d9` (stream L): made: a boss rush compiles without waves, gauntlets and courses.
- **Check:** none named yet (the issue asks that a game made with a bosses structure whose regions hold combat beats other than the boss is repaired or told).
- **Rule:** a structure the sheet names is held by compile or verify, not left to the model.
- **Round D:** (to be replayed)

### #231: A playful kitchen boss rush is drawn as a dungeon and a temple
- **Seen in:** kitchen-titans, round C; severity minor; area pipeline (asset choice)
- **Symptom:** a gallows with a cage at the start, bone chests, a skull door and prayer cushions in the oven of a silly cooking game.
- **Root cause:** stream I: the choice keyed on the region's biome alone (`dungeon`, `temple`, the nearest indoor biomes the model has); the title, the regions' names and the tone were not read.
- **Fix:** `1a9c29c2` (stream I, `-art`; merged into integration in `22c94cee`), `slots.ts`: a hall biome whose game words place it in a kitchen, bakery or pantry draws the sweet-shop set when the tone is light and the plain village set otherwise; its chests, signs and doors are wood; a landmark of a swapped place comes from the swapped set only. No kitchen set was drawn.
- **Check:** `packages/pipeline/src/assets/study-c.test.ts`, "no backdrop, ground, prop, landmark or object of the game comes from a grim set", "a kitchen with a serious tone falls back to the plain village set, and a real dungeon stays a dungeon".
- **Rule:** art follows the game's words and tone, not only the biome id the model picked.
- **Round D:** (to be replayed)

### #238: In an open-world western the Stagecoach is a modern red box truck and the player's mare a pack mule
- **Seen in:** dry-gulch, round C; severity major; area pipeline (asset choice for vehicles). Related: #87.
- **Symptom:** a red-cab delivery truck drives through the adobe town as the Stagecoach and leaves a Burnt Truck Hulk; the Dusty Mare is a grey pack mule with a bedroll and a cooking pot; the library has a red stagecoach with yellow wheels.
- **Root cause:** stream I: the game wrote the Stagecoach as kind `heavy`, and a vehicle picks only among art of its own kind role; the library's Stagecoach is filed as a `cart`, so the red box truck was the best red `heavy`. Nothing kept a modern truck out of a frontier game because the kind role came before the setting. The mare: the species check counts mules and donkeys among horses, and "mare" matched no horse's words better than the mule's.
- **Fix:** `1a9c29c2` (stream I, `-art`; merged in `22c94cee`), `open.ts`, `kind.ts`, `offline.ts`, `figure.ts`: among wheeled land vehicles, when nothing of the vehicle's own kind carries the head word of its name and a vehicle of another wheeled kind does, the named one is taken and not flagged; a mount never takes a pack animal unless its own words name one; in a frontier or medieval world a wrecked heavy vehicle is the broken cart. Not fixed: "Stagecoach Road" is still a train depot, the Swift Mustang's shop icon is car keys, a black stallion is a shaggy pony.
- **Check:** `packages/pipeline/src/assets/study-c.test.ts`, "the stored game had the box truck and the pack mule", "every horse the game names is drawn by a horse, never a mule, camel or goat", "nothing in this frontier game is a modern motor vehicle, and a wrecked coach is a broken cart".
- **Rule:** a vehicle named for an asset gets that asset across the wheeled kinds, a horse to ride is a horse, and the setting rules out art of another era.
- **Round D:** (to be replayed)

### #242: A failed judge call is logged only as "error=error"
- **Seen in:** paper-fox, round C; severity minor; area pipeline (asset judge)
- **Symptom:** the job's log says a picture was not judged and gives "error=error" as the reason.
- **Root cause:** stream I: the log line took only an error class, and an error without an HTTP status or a known word fell to "error".
- **Fix:** `1a9c29c2` (stream I; merged in `22c94cee`): `errorReason` in `packages/pipeline/src/providers/router.ts`, used by `failureLine` and `visuals/judge.ts`: the line and the job's record carry the status, the provider's error type and the first sentence of its message where the provider answered, with quoted text, key-like strings and long tokens cut.
- **Check:** `packages/pipeline/src/providers/router.test.ts`, "carries the provider's status, error type and a scrubbed first line, never a key or quoted input (#242)".
- **Rule:** a failed model call's record says who answered and why, and never carries a prompt or a key.
- **Round D:** (to be replayed)

### #243: The first repair rung opens a metroidvania's dash and swim gates as "soft gates": every way is open from the start
- **Seen in:** tide-knight, round C; severity major; area pipeline (the regional ladder). Related: #67 (same class, another rung), #244.
- **Symptom:** "Old paths open as I find each shell": the village's three doors are open from the start, the real player walked into the Sunken Reef with only the dash, double jump opens nothing; the creator read "The way to "Echo Caves" no longer needs the dash" and "... no longer needs the swim".
- **Root cause:** confirmed in code (the issue): `regionFix` (`packages/pipeline/src/stages/fixes.ts`), rung 1 of `verifyAndRepair` (`stages/repair.ts`), taken when a region fails navigation on two runs, flattens the layout and deletes every connection gate in and around the region whose kind is not `key` or `boss` ("soft gates opened"), which includes `ability` gates. Rung 1 is not checked against the core (`coreLost` runs in rung 3 only), and the core (`stages/core.ts`) holds key gates only (#67's rule). Inferred, not recorded: the stubborn region was Tidewhistle Village, whose hub geometry failed, not its logic.
- **Fix:** owed (stream L).
- **Check:** none named yet (the issue asks for a pipeline test that `regionFix` on a region with an ability gate keeps the gate, a rung that leaves an abilities game with no ability gate not played, and a verify flag for an abilities game whose ability items gate no way).
- **Rule:** (the issue's expected) a game made with ability progression keeps at least one ability gate on a way to a place, as a game that promised keys keeps a key gate; a gate is opened only where the failure names it, and every rung is checked against the core.
- **Round D:** (to be replayed)

### #248, #249: A race the prompt asked for is no longer a race and nothing says so: the Canyon Cup becomes two reach stages, Mill Run loses its clock
- **Seen in:** redline-canyon, round C; severity major (#248), minor (#249); area pipeline (open-world compile and ladder). Related: #39, #48, #110.
- **Symptom:** in the finale "Race Rook through 8 gates in Cup Canyon" passes on stepping through the canyon's door and "Reach the Cup Canyon before Rook" the tick it begins; Rook never drives (the bot finished the finale in 40 s with 0 s driven). Mill Run is six checkpoints with no rival and no time limit and cannot be lost. The change list says nothing of either.
- **Root cause:** #248, read in code (the issue): in `packages/pipeline/src/compile/open/missions.ts`, the block "route objectives must end in the open world", a race whose `to` lies in a region that is not `top_open` becomes a reach of that region and loses its timer and its time-out; the compile's fix list is not a change line, and every bot passes a reach stage. #249: the ladder's simplification took the race's clock, and a stage that cannot fail counts as proven.
- **Fix:** owed (stream K).
- **Check:** none named yet (the issue asks for a compile or verify check that a mission whose title, text or stage line says race and has no race stage left is reported; it fails today on this bundle).
- **Rule:** (the issues' expected) a race the prompt names stays a race, or the change list says it is no longer one; a stage that cannot be failed is not proof.
- **Round D:** (to be replayed)

### #250: "Earn money to buy faster cars between races": the one faster car is handed over free at the first race and sold for 20 Cash later
- **Seen in:** redline-canyon, round C; severity major; area pipeline (open-world missions and shop). Related: #86.
- **Symptom:** the Dune Dart is parked, owned, at Dee's Garage from the first race on, given again at three later races, and then "Lot Day" asks the player to buy it from Gus for 20 Cash after a 120 Cash first prize; nothing else on wheels is for sale.
- **Root cause:** the missions as written begin with `give_vehicle dune_dart` (First Heat stage 2, Mill Run, Switchback, the Canyon Cup) while Gus's shop sells it; no check compares a vehicle a shop sells with the vehicles missions give, and the shop-price check (#86) does not ask whether the item is already owned (the issue's evidence; why the model wrote the gifts is not traced).
- **Fix:** owed (stream K).
- **Check:** none named yet (the issue asks for a verify check: a vehicle sold in a shop that a mission gives before the mission that sells it is reported).
- **Rule:** (the issue's expected) what is sold is not given before it is sold, and a reward that buys something is priced against the prizes.
- **Round D:** (to be replayed)

### #254: The sheet's notice says "there is no a race track with laps and a starting grid"
- **Seen in:** redline-canyon, round C; severity polish; area pipeline (intake)
- **Symptom:** the sheet opens with "We can't make racing games yet: there is no a race track with laps and a starting grid."
- **Root cause:** the notice and the question's help are templates "there is no ${missing}" (`packages/pipeline/src/stages/unsupported.ts`), and every `missing` text that starts with an article ("a race track ...", "a board of tiles ...", "a sports match ...") reads "no a"; `plainTextIssues` does not read the intake notice.
- **Fix:** owed (stream A).
- **Check:** none named yet.
- **Rule:** every sentence a person reads, engine templates included, goes through the plain-text check.
- **Round D:** (to be replayed)

### #255: An open world's edit ("add a stagecoach chase") published a boss at full strength: Cornelius Vane at x1 and x1 instead of health x0.51, damage x0.25
- **Seen in:** dry-gulch (edit 1, job `i4dgwnr4i2jeghca`), round C, found by the lead in the edit records; severity major; area pipeline (revise)
- **Symptom:** the change list said "Cornelius Vane: damage higher and health higher."; version 2's balance record had no key for him, so the finale's boss plays at full strength, unasked.
- **Root cause:** stream E: the path that rebuilds a game took verification's fresh balance record whole (a decision of 14 Dec; the change list naming the re-tune is not enough), and an open world's record has a boss key only when the bot needed one in that run; on this run it had none for him.
- **Fix:** `f8849d34` (stream E, `-revise`; merged into integration in `08356d97`): `revise/never-harder.ts`, on both paths and in the republish check's `neverHarder`: per key the lower of the published and the fresh number ships; only a request about difficulty raises a number ("harder" for the game, a place or a group lifts the hold for everything; for a named boss or enemy, for that one's keys). Replayed with the stand-in models: published, his health held at x0.51.
- **Check:** `packages/pipeline/src/revise/never-harder.test.ts`, "per key the lower of published and fresh: a fresh record with no entry for the boss does not raise him", "the live edit, through the path that rebuilds the game: the boss ships at his published numbers and no line says he is harder" (on the game's stored bundle).
- **Rule:** a published game's difficulty changes only when its creator asks for it.
- **Round D:** (to be replayed: the same edit on the stored western)

### #256: "Give me one more life per run" is answered "no setting for lives" and then publishes an easier game, spending an edit
- **Seen in:** paper-fox (edit 1, job `35wkmhahp5vuixpd`), round C; severity major; area pipeline (revise)
- **Symptom:** the page says the game has no setting for lives, then lists four enemies made weaker and "The whole game is easier now.", and the edit counts.
- **Root cause:** stream E: the easing was the request reader's own substitute (a "make the whole game easier" operation it wrote in place of the missing setting), not the build's re-balance.
- **Fix:** `f8849d34` (stream E; merged in `08356d97`), `revise/triage.ts` and `run.ts`: when a request names a setting the game lacks and its own words ask for no difficulty change, the reader's difficulty operations are not made; they are offered ("Make the whole game a little easier."), and the request ends not supported and not counted.
- **Check:** `packages/pipeline/src/revise/substitute.test.ts`, "the reader's easing in place of a missing setting is taken out of the edit and kept as an offer", "the request ends not supported and not counted, says what the game lacks, and offers the easing".
- **Rule:** a substitute for what the game cannot do is offered, never applied; a request the engine cannot make is not counted.
- **Round D:** (to be replayed)

### #257: "Add a merchant who sells healing" re-laid the map, opened the Ink Study from the start and eased the boss
- **Seen in:** paper-fox (edit 2), round C; severity minor; area pipeline (revise)
- **Symptom:** an addition of one merchant shipped a new map, an open first gate and an easier boss; all were told, none was asked for.
- **Root cause:** stream E: "The map was laid out again" is the line for a changed world seed, which a rebuild may change and which is not confined. The gate was opened by the repair ladder after a playtest failed, and it passed the stray check because the request had been read as touching places.
- **Fix:** `f8849d34` (stream E; merged in `08356d97`): a gate of the published game (a gated way between two places that both remain, a gated door or portal that remains) is never cut by an edit that did not ask to open it, whatever areas the request touched; the edit then ends as the playtest sentence, not published (`cutGates` in `revise/run.ts`). The re-laid map stays not met.
- **Check:** `packages/pipeline/src/revise/substitute.test.ts`, "the edit is not published, and the creator reads that the playtest could not finish the game with the change".
- **Rule:** an edit changes only what it was asked to change; a lock of the published game is opened only on request.
- **Round D:** (to be replayed)

### #258: A refused edit offers suggestions unrelated to the request
- **Seen in:** oasis-keepers, round C; severity polish; area pipeline (revise)
- **Symptom:** a refused request about sandstorms was offered "Change a name or a line of dialogue".
- **Root cause:** stream E: the suggestions under a refusal fell back to a stock list of other kinds of change (`trueSuggestions`, `revise/answer.ts`).
- **Fix:** `f8849d34` (stream E; merged in `08356d97`): the stock list is gone; a request that is turned away is offered the reader's own nearest change, a substitute it would have made, or nothing.
- **Check:** `packages/pipeline/src/revise/substitute.test.ts`, "sandstorms: not supported, with no stock suggestion about names or looks"; `packages/pipeline/src/revise/dials.test.ts`, "strikes each asked kind, and offers nothing rather than a stock list".
- **Rule:** a suggestion answers the request that was made.
- **Round D:** (to be replayed)

### #223: the change line says the quest lost "Clear the Ink Study rooms", but the way on still opens only when the Ink Study is cleared
- **Seen in:** round C, paper-fox (`c-pf-04`).
- **Symptom:** at a shut clear-gated exit the guide pointed on, and the creator read that the step was gone.
- **Root cause:** the stage was removed from the tracker while the exit's clear gate stayed.
- **Fix:** `80ef67d9` (stream L): the guide says "Defeat the enemies here." at a shut clear-gated exit.
- **Check:** stream L's guide test for a clear-gated exit (its stream doc).
- **Round D:**

### #234: a region named for a land is drawn as another place: "Signal Tower Dunes" as green ruins in the rain
- **Seen in:** round C, oasis-keepers (`c-ok-03`).
- **Symptom:** a sandstorm prompt's dunes were drawn as overgrown ruins at night in the rain.
- **Root cause:** the region's look followed its biome slot, not the land its name says.
- **Fix:** `80ef67d9` (stream L): a region named for a land is drawn as it.
- **Check:** stream L's test (its stream doc).
- **Round D:**

### #263, #265 (and #192): an edit is judged against the stored game, so a rebuild's drift on a newer build is blamed on the edit

- **Seen in:** round C's held edits on Milestone 2b (16 Dec): redline-canyon's two content edits refused for "Watch for Patrol Spotters." (true in the published version 1; the rebuild drops the enemy) (#263); tide-knight's "darker caves" unproven for changing parts not asked about (#265); round B's The Drowned Archive water edit (#192).
- **Symptom:** a game cannot take a content edit, and the creator is told it is their change.
- **Root cause (reading):** the revise step rebuilds the game on the current build and compares the result with the stored game; whatever the newer build does differently counts as the edit's doing.
- **Fix:** owed (stream E has the task and the records).
- **Check:** with these records: a rebuild of the stored game on the same build is the baseline; only what differs from it is the edit's.
- **Rule:** an edit is answered for what it changed, never for what the build changed underneath it.
- **Round D:**

### #264: a new line naming the wrong seller refuses the whole edit

- **Seen in:** round C, tide-knight's shop edit (16 Dec).
- **Root cause (reading):** the truth gate refuses on a wrong name the text pass could rewrite from the spec.
- **Fix:** owed (stream E).
- **Rule:** a wrong name of a seller, giver or place in new text is repaired before the gate, not refused.

### #266: a refused edit costs real money

- **Seen in:** round C's four refused or unproven held edits: $0.22 to $0.86 each.
- **Root cause (reading):** the checks that refuse run after the costly rebuild.
- **Fix:** owed (stream E).
- **Rule:** cheap refusals run first.

## verify

### Detective case (stream D, Hotel Heron re-made): the ladder cut a talk-and-search game to two rooms
- **Seen in:** stream D's real-model run of round A's Hotel Heron prompt (no issue number); severity blocker; area verify
- **Symptom:** A no-combat detective game with five rooms, seven people and an accusation shipped as two rooms, two people, its talk stages turned into reach stages and no accusation, after the regional ladder ran trim > open > layouts > bare > spine (11 full runs).
- **Root cause:** The accusation was written as rules: entering the Long Table landmark with the clues sets `chose_doctor_rook`, and a `flag_set` rule wins (another loses). The solver (`packages/verify/src/solver/search.ts`, `eager`) took every `enter_landmark` rule on the way, as soon as the landmark was in reach; the clues were obtainable before the main quest's second stage, so the game ended by the win action in the very first state of the search and no order of play ever finished the win quest. Verify reported `win.unreachable` and `quest.stage_unreachable` (talk to Madame Calloway), which no rung could fix, while the bots won both playthroughs. The candidates named (story doors, items behind them, the bot's choice) were not involved.
- **Fix:** A landmark whose `enter_landmark` rules end the game (a `win` or `lose`, directly or through a flag a `flag_set` rule turns into one) is a branch the player chooses, not an eager step; the early walk to the table is still reported as `win.bypass` (warning). Commit on `l-w2`.
- **Check:** `packages/verify/src/solver/landmark-ending.test.ts` (fails on the old solver with `win.unreachable`). Replay: `scripts/replay.ts --ladder --wide detective.json` now passes on the first run with 5 of 5 regions and all 7 people.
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
- **Check:** `packages/verify/src/dynamic/human/tough.test.ts`, "a game made as tough (Tick Tock Climb, study round A)" ("was shipped with its boss's damage cut to an eighth", "as shipped, is measured with the practised profile, the tough game's own player", "verified again, is a fight the practised profile wins, but usually not at the first try, at well over the old damage"); as shipped it leans easy for a tough game. Through the base's own seam (`verify` on the stored bundles; runs on f6758bc6, fails there by assertion): `packages/verify/src/dynamic/study-proof.test.ts`, "#124: a game made as tough keeps its boss's damage clearly above the old flattening"; none for #51 (the partial check was withdrawn: on the tree with the open-world stream's head merged, steering lands Victor Krall's damage under the shipped value, so not even the steering is proven; #51 stays open).
- **Base-seam check (stream G, `93cd5094` on `-difficulty`, Milestone 2):** `packages/verify/src/dynamic/study-proof.test.ts` imports nothing new: `verify()` on a stored study bundle (copies in `packages/verify/src/dynamic/fixtures/study/`), reading only balance, issue codes and playtests. For #124, clockwork-mouse (tough): `brass_owl.damage >= 0.15` and `hp >= 0.6`; f6758bc6 fails by assertion (0.13 / 0.38, the shipped flattening), G's tip passes (0.2 / 0.8). For #51, cannery-row: `victor_krall.damage > 0.32`; the base fails (0.32), the tip passes (0.53); marked PARTIAL: it proves the steering, not the fix: on the tip the practised player still wins the finale first try on 2 seeds of 3 by healing through it, so #51 stays open.
- **Rule:** balance aims inside the chosen difficulty's window, judged with that difficulty's player; a tougher game is plainly harder than a balanced one.
- **Round C:** (to be replayed; round B config 02 re-makes Fog and Rye as tough, config 05 Tick Tock Climb)
- **Seen again in round C:** kitchen-titans (comment on #51): in a tough game the ladder flattened both bosses to toughness 1 with every attack at power 1, and balance then raised the Dough Golem's health x2.5 and cut its damage again: a long trade against a body that hurts on touch, judged "ok" for tough.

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
- **Check:** `packages/verify/src/dynamic/human/unmet.test.ts` ("is reported, fought from an injected situation and balanced like the others"); on the study bundle, verify reports `human.boss_unmet` for ink_warden. Failing on the merged tree, so the fix is not done. Through the base's own seam (`verify` on the stored bundle; runs on f6758bc6, fails there by assertion): `packages/verify/src/dynamic/study-proof.test.ts`, "#54: the boss the game requires is met, balanced and beaten by a later playtest".
- **Base-seam check (stream G, `93cd5094` on `-difficulty`, Milestone 2):** `packages/verify/src/dynamic/study-proof.test.ts` imports nothing new: `verify()` on a stored study bundle (copies in `packages/verify/src/dynamic/fixtures/study/`), reading only balance, issue codes and playtests. For #54, drowned-archive: the main run meets `ink_warden`, the Warden has balance entries below 1, and a later playtest wins; on f6758bc6 it fails by assertion (the run wins with no boss fight, balance empty), on G's tip it passes.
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
- **Root cause:** Reproduced on the round's base f6758bc6 and on our branch with the study's narrowed cases (`recon-v1`, `recon-v3`, `recon-shaft_only`: a `vertical` beat right after the opening landing, which the generator turns into a wall-jump shaft entered at floor level), every skill, with and without the stored balance: softlock at the first floor, "no jump route". (`recon-shaft_forced`, a `teach wall_jump` shaft, plays through; that is the file the first check wrongly used.) The world is climbable, so `checkWorld` was right and the bot was wrong: the side navigator's wall-jump column (`wallColumn` in `packages/verify/src/dynamic/nav-side.ts`) required every row above 70% of a plain jump to be in a narrow shaft or beside a wall. The shaft's mouth, open on both sides for a row or two above the floor, failed that in the inner columns, and the column against the outer wall was blocked by a one-tile foothold in it: no column, no route, 0 jumps tried. No later commit had fixed it.
- **Fix:** this commit: the plain-jump part of a wall-jump climb is 90% of the jump height (the first jump reaches into the shaft above its mouth), so a column inside the shaft qualifies.
- **Check:** `packages/verify/src/dynamic/shaft.test.ts` (recon-v1, recon-v3, recon-shaft_only and recon-shaft_forced: `checkWorld` and the high bot both pass the Weight Shaft); the three study cases fail on f6758bc6 and before this commit.
- **Rule:** `checkWorld` and the bot must agree on every generated world; a world one passes and the other cannot route is a defect in one of them.
- **Round C:** (to be replayed: round B config 05)

### #99: The top-view bot dies five times on spikes with a free lane beside it
- **Seen in:** hotel-heron (world seed 2), round A; severity minor; area verify
- **Symptom:** On world seed 2 every bot walked into the Cold Cellar's spike room, cut through the spikes toward the exit, died five times and softlocked, while a three-cell lane through the same room was free; the build needed three world rerolls.
- **Root cause:** `TopNav.cost` in `packages/verify/src/dynamic/nav-top.ts` priced a hazard cell at 12 and a cell beside one like open floor, so A* took the short route through a one-cell gap between spikes and a wall; a corner or a hazard return put the body back on the spikes, and the replanned route was the same. Rerolling the world hid it; no check looks for repeated hazard deaths beside a free lane.
- **Fix:** `68e78447` (`-regional` only; the issue comment names the worker commit `2ba3c1b0`): a hazard cell costs 40 and a floor cell next to a hazard 2, so the path prefers a lane with room on both sides and crosses a hazard only when that is the only way. Not done (issue comment): the generator half, a visible clean lane in hazard rooms. Also: this commit (68e78447): a hazard cell costs 40 and a floor cell next to a hazard 2, so the path prefers a lane with room on both sides and crosses a hazard only when that is the only way.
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

### none: found replaying real-model detective games. The solver decided a rule's win before the stage the same event completes
- **Seen in:** the smoke detective written by the default Claude models on stream L's branch, 2026-12-14 (accusation altar); area verify
- **Symptom:** The first full run failed on `win.unreachable` / `quest.stage_unreachable` ("stage 7 of find_the_pearls (choice accusation_made) is never completed") while every bot playtest won, and the ladder cut the game to the spine.
- **Root cause:** In the progression solver (`packages/verify/src/solver/search.ts`, `act` case `win`), a `win` action set `won = 2` ("won by an action before the condition held") before the event's own quest stage was completed. The sim updates quests on an event before its rules run (`signal` in `packages/sim/src/logic/index.ts`), so the altar's flag completes the `choice` stage and the quest is done when the rule wins. No check compared a won playtest with the solver's verdict.
- **Fix:** 3c36f8ed: the solver completes every stage the state meets (`settleStages`) before deciding a `win`. 937dbd79: the info note `verify.solver_disagrees` when a playtest won and `win.unreachable` stands.
- **Check:** `packages/verify/src/solver/ending-rules.test.ts` ("detective-altar: the win quest is reachable and the game is won by it"), `packages/verify/src/pipeline.test.ts` ("notes a bot win on a game the solver calls unwinnable").
- **Round C:**

### none: found replaying real-model detective games. The solver's closure walked up to a landmark whose rules end the game
- **Seen in:** stream D's detective run on 2026-12-14 (the Long Table); area verify
- **Symptom:** As above: "stage 2 of find_the_thief (talk madame_calloway) is never completed" while the bots won; the ladder cut the game to the spine.
- **Root cause:** The solver's closure (`eager` in `packages/verify/src/solver/search.ts`) fired `enter_landmark` rules the moment a landmark was reachable. The Long Table's rules win or lose, and the sim fires them once, on the first approach, so when to walk up is the player's choice. The solver's only state was an early win by action (before any talk), so the win quest was "unreachable".
- **Fix:** 3c36f8ed: an `enter_landmark` whose rules can end the game (directly, or through a flag a `flag_set` rule ends it on) is a branch, not an eager step.
- **Check:** `packages/verify/src/solver/ending-rules.test.ts` ("detective-table: the win quest is reachable and the game is won by it"). Ladder replay: D's detective passes `first`.
- **Round C:**

### none: found replaying the stored twin-stick game. "Survive 5 waves" at a bench of 4 waits forever for a wave behind a door the stage opens
- **Seen in:** `packages/pipeline/smoke-results/regional-check/a_twin_stick_shooter_where_a_tiny_robot_defends.json`, seed 48748; area sim
- **Symptom:** The playtest softlocked on "Survive 5 waves at Seedling Bench" (4 of 5): no wave running, no enemy alive; the guide pointed at the finished arena.
- **Root cause:** The survive objective (`packages/sim/src/logic/quests.ts`) waited while any wave in the world remained (`wavesRemain`); the fifth wave existed only in the Great Greenhouse, whose portal opens on the stage's own `then` flag. Compile let a stage ask for more waves than its region runs.
- **Fix:** 5a23d065 and f84bd4f9: a survive stage is met once every wave the player can have reached has run (the running wave and every wave area entered and not finished; before any wave area is reached, every wave); the guide prefers a wave region with waves to come; compile caps a main-quest survive stage at its own region's waves left (`fitSurviveStages`).
- **Check:** `packages/sim/src/logic/waves-reached.test.ts`, `packages/pipeline/src/compile/waves.test.ts` ("village 9, castle 2"), `packages/verify/src/dynamic/waves-reached.test.ts` (the stored game passes the stage).
- **Round C:**

### none: round B's detective hotel (job 8spgc25rcdqj69pp): the solver called a won game unwinnable
- **Seen in:** round B, "The Pearl at Gull House" (job 8spgc25rcdqj69pp, seed 1791646608); area verify
- **Symptom:** The first full run failed on `progress.softlock` ("after talk to lucy_crane → talk to lucy_crane, stage 4 of find_pearls (collect pawn_ticket) is never completed ← pawn_ticket is never obtained in any order of play") while both playtests won; the ladder ran seven full runs and the job failed.
- **Root cause:** Lucy Crane's conversation opens on a node that takes the Pawn Ticket when the player holds it. In the sim, meeting her first hands the ticket in for the later stage "Show the Pawn Ticket to Lucy Crane" (`tryDeliver` before `startDialogue` in `packages/sim/src/logic/dialogue.ts`), so that node never sees it, and the find stage counts the early hand-in (`handedInLater`, #37). The solver (`packages/verify/src/solver/search.ts`) handed items over only for the current deliver stage, so its order "pick up the ticket, talk to Lucy" lost the ticket for good. Played in the sim, the solver's path completes the stage. No dialogue action takes or spends the ticket while a stage still wants it: not a real softlock.
- **Fix:** 37843850: the solver keeps hand-ins per deliver stage (`S.got`), hands in for the current and later stages on meeting a person or an object, passes a deliver stage once enough was handed in and counts later hand-ins toward a collect stage, as the sim does. a4c205d7, the lead's rule: when every whole playthrough won, `win.unreachable` and `quest.stage_unreachable` whose quest every won run completed no longer block, and `progress.softlock` no longer blocks when the solver's path played in the sim (`packages/verify/src/dynamic/solver-replay.ts`) completes the named stage; the claim becomes the warning `verify.solver_disagrees` with the solver's chain, seed and time (`packages/verify/src/outrank.ts`, applied where the report is assembled). A path the sim cannot be driven along leaves the claim standing.
- **Check:** `packages/verify/src/solver/handin.test.ts` (the stored spec has no claim; without the show-it stage the softlock is real and reported), `packages/sim/src/logic/conversation.test.ts` ("meeting the person hands the item in before their conversation opens"), `packages/verify/src/dynamic/solver-replay.test.ts` (the old claim played in the sim completes the stage; the real softlock is driven and stays open), `packages/verify/src/outrank.test.ts`, `packages/pipeline/src/stages/fixes.test.ts` ("verdict after the sim outranks the solver"), `packages/pipeline/src/stages/solver-stored.test.ts` (no stored game the bot wins carries a claim).
- **Rule:** when the solver and a won game disagree, the sim decides, and the solver is fixed to match; an order-of-play softlock stands until the solver's own path is played in the sim.
- **Round C:**

### none: the scarecrow arena failed in stream L's evidence run (run 49380691616)
- **Seen in:** stream L's evidence run with the default models, 2026-12-14: "a survivor arena game, I am a scarecrow"; 15 full runs, ladder [layouts, softer, spine, single], failed; area verify
- **Symptom:** every run's playtests won, with two errors listed: `inject.quest_stage` on "Survive 12 waves in the Pumpkin Field" (time) and `human.boss_hard` on the Harvest Moon Stag ("the average profile won 0% ... even at health x0.4 and damage x0.7").
- **Root cause:** (1) the injected replay of a stage had a flat 150 s cap (`INJECT_LIMITS.stageSeconds`, `packages/verify/src/dynamic/inject.ts`); twelve 45 s waves need more, and the whole run took about 305 s. It did not decide the job: `verdict` (`packages/pipeline/src/stages/fixes.ts`) drops `inject.quest_stage` when a whole run won, and the human stage excuses it too; the ladder's run lines list every error (`blocking`), not what the verdict counts. (2) the job failed on `human.boss_hard`: since #68 the Stag is held until the last wave, and the fight's starting situation (`Bot.bossStarts`, a snapshot) carries no wave memory, so every fight recreated from it (the human stage, auto-balance, the boss re-check) ran the waves again and never met the boss. Lowering the boss changed nothing. Stream G is fixing its own measurement (a try in which the boss never woke is cut, not lost).
- **Fix:** 05c298aa: a replayed stage's cap comes from the stage (a survive stage: each wave's time limit plus its break; without waves its seconds; a defend stage twice its seconds). b6dea615: a held boss's start carries `bossPhase` 0, which the sim's injection turns into the waves done and the boss in. 9d0ebfa3: the protected-name pass covers `text.goal` (without models the replay kept "Harvest Moon" in the goal).
- **Check:** `packages/verify/src/dynamic/inject-cap.test.ts` (the caps; the survive stage replayed from the whole run's start completes), `packages/verify/src/dynamic/human/held-boss.test.ts` (the start brings the Stag in, a person's attempt meets it, the game verifies with the human verdict ok), `packages/pipeline/src/protected-goal.test.ts`. The record replays to `first` with 1 of 1 region, its 12 waves and the boss after them.
- **Not covered:** a reach stage across a large world and a boss phase (`bossSeconds`) still have fixed caps. In `top_arena` every calm beat (rest included) is placed in the yard and every fight in the arena, so moving the rest beat between the last waves and the boss in compile would change nothing; a quiet moment before a held boss would be a sim or worldgen change (a heal or grace when the held boss wakes).
- **Round C:**

### none: a seed fails on the walk back through a hazard room (detective evidence record)
- **Seen in:** the detective evidence record of stream L's Milestone 2 (`packages/pipeline/smoke-results/feedback-l-m2/a_detective_mystery_with_no_fighting_at_all_i_am.json`), recompiled with the questioning stages; seed 1234 (the recorded one); severity minor; area verify (bot)
- **Symptom:** the mid bot finds the Pearl Clasp in the Wine Cellar, then stalls for 90 s at (75, 34.5) while working on stage 12 ("Talk to Mr. Penrose at the Penrose Suite", back in the Guest Wing): `playtest.softlock` "no progress for 90s", in region wine_cellar at the hazards beat. The ladder answers with another world seed (`code`, seed+1 wins), so the game ships on a different world than the one the creator's run made.
- **Root cause:** not found in the time. What is known: (75, 34.5) is the west doorway of room r3 (the `hazards` room, rect 74,30 14x9) on the row-34 corridor that joins r3 to the maze room r4; the cellar's only exits are north (42,2, to the Snowy Grounds, the way the bot came in) and south (62,56, to the Hotel Lobby), and the south route from r3 runs east across r3 past its hazard cells (rows 32, 35, 36; a flame jet at 82.5,35.5) to the opening at x 79-80, row 39. The questioning stages are what send the bot back out of the cellar (before them the quest ended in the Dining Room, reached without returning), so the walk back is new. Likely kin to #99 (`HAZARD_COST` 40 and `NEAR_HAZARD_COST` 2 in `packages/verify/src/dynamic/nav-top.ts`): a doorway beside hazard cells may cost more than the way round, and r3 is a `lock` room; the next step is a nav trace from (75, 34.5) to each exit on that seed.
- **Nav trace (2026-12-14, 21:05 UTC):** the static route is sound: with nav-top's costs (hazard 40, beside a hazard 2, door 2) the walk from the doorway (75, 34) reaches the south exit to the Hotel Lobby at cost 50 in 45 steps (no hazard cell, 5 cells beside one) and the north exit at cost 62. The bot does not stall on the route: its trace shows it dies four times in the cellar between 106.9 s and 169.9 s ("player died", then "no headway on talk talk to mr_penrose; trying another way"), and the only hostile thing in the cellar (the region has no enemies: no fighting was promised) is the flame jet `wine_cellar_flame_jet_o1` at (82.5, 35.5) in room r3, firing east (dir 0, length 3) every 2.4 s. So the cause is how the bot crosses a periodic hazard object's beam on that route (its timing against the jet's telegraph, or a respawn that puts it back on the same approach), not the hazard tile costs of #99. Next step for the bot owner: a trace of the bot's position and the jet's telegraph in the second before each death.
- **Fix:** none yet. A change to the shared bot code (nav-top.ts) needs the open-world acceptance run as well as the verify suite.
- **Check:** to add with the fix: a playtest of the recompiled evidence record on seed 1234 that reaches stage 13.
- **Round C:**

### #217: The open-world bot's crafting planner follows a recipe that loops back on itself and never tries the item's other sources
- **Seen in:** last-ferry, round C; severity major; area verify (open-world bot)
- **Symptom:** the first mission asks for 1 Scrap; the bot reports "no way to make scrap without needing it first" and the run is a softlock after 8 s, while seven enemy kinds (Runners in the same district at night) and the Wrecked Car drop Scrap. The static checks found the item obtainable, so the job failed on the bot's word alone (#216).
- **Root cause:** `recipeFor` (`packages/verify/src/dynamic/open/survival.ts`) returns the first known recipe; `need` takes it whenever one exists and only otherwise mines; `mineFor` falls back to animals and fish, never to enemy drops or loot; `skills.ts` (case `collect`) hands the stage to `need` whenever any recipe or block makes the item. The issue's first guess for the last step: the planner's `seen` loop guard turns a loop in one branch into a verdict for the item instead of a reason to try the next source. The looping recipe itself came from compile (a tool named after its material became the material, #196's comment).
- **Fix:** owed (stream K).
- **Check:** none named yet (the issue asks for a verify test: a collect stage for an item made by a looping recipe and dropped by an enemy of the start district is won by the bot).
- **Rule:** (the issue's expected) the bot calls a stage stuck only when every source a person would try is closed (recipes, blocks, enemy drops, loot, shops), and the note names them.
- **Round D:** (to be replayed)

### #218: "Find the Scrap in Ferry Terminal": the stage line, the giver and the failure sentence send the player to the locked finale district
- **Seen in:** last-ferry, round C; severity major; area verify (`text.ts`; the place is used by the pipeline's text templates)
- **Symptom:** the model wrote "Find 6 Scrap in Chandler Row" (the start district); the built game said "Find the Scrap in Ferry Terminal", the description and Gully said the same, and the creator's failure sentence quoted it. The Ferry Terminal is the finale's arena behind the Terminal Key.
- **Root cause:** stream D (commit and issue): `itemPlace` (`packages/verify/src/text.ts`), used by `targetOf` and by `stepPhrase` (`packages/pipeline/src/text/templates.ts`), read a boss's drops before any other drop and never blocks, so an item the finale's boss drops (here the game's currency) was placed in the boss's sealed district while wrecks and the start district's enemies give it at home. The comprehension check flagged the place and passed the rewrite.
- **Fix:** `b193176d` (stream D, `-controls`; merged into integration in `cba7e0d9`): in an open world `openDropPlace` takes every source's district (blocks, enemies, a boss last) and names the home district, then one no gate seals, then a sealed one; in one district a block or an enemy comes before a boss; a placed source still comes first and regional games read as before.
- **Check:** `packages/verify/src/item-place.test.ts`, "is the home district when it is found there, not the sealed district whose boss also drops it", "is an open district before a sealed one when home has none".
- **Rule:** the player is never sent behind a lock for something found in front of it.
- **Round D:** (to be replayed: the last-ferry prompt, once #216 lets it build)

### #235, #260: The human check judges and eases only bosses: the rooms and waves where its players die ship as balanced
- **Seen in:** oasis-keepers (#235, relaxed), sunken-library (#260, balanced), round C; severity minor (#235), major (#260); area verify (human check), with pipeline (the ladder). Related: #222.
- **Symptom:** Saltbound's creator read "beat The Great Blot on the first try" while the bots died 55 times of 57 in the Blot Cellar, 50 of them in its combat and miniboss rooms (the mid bot 6 times, the high bot 5 on the play seed); the build eased the boss and left the rooms. Sunward Dunes shipped waves its own newcomer profile called too hard (a fall and 44% health lost against limits of 0.5 and 30%); the ladder eased the boss and left the waves.
- **Root cause:** #260, confirmed in code: in `packages/verify/src/dynamic/human/stage.ts` the whole-playthrough pass skips a region that holds a boss (`if (!reg || reg.boss) continue;`), so falls in that region's ordinary rooms never count against `regionFalls` and are never eased; only the boss fight is judged. #235: `human.waves_hard` is a warning and the human stage balances bosses only. The mid bot's falls are no error either (`verdict` counts a won run).
- **Fix:** #235: `7048aca2` (stream G): an arena's waves that are too hard are eased, not replayed. #260: owed (stream G).
- **Check:** none named yet (#260 asks for a verify test: a spec whose boss region has rooms the profile falls in more than its region limit gets a region-hard issue for that region; it fails on this bundle).
- **Rule:** (the issues' expected) every region's rooms and waves, the boss's region included, are judged by the difficulty's player and eased when they pass its limits.
- **Round D:** (to be replayed)

## sim

### #136: Nothing explains the boss's shield; the item text points to a bell outside the locked room
- **Seen in:** clockwork-mouse (real-player pass); severity major; area sim (with verify)
- **Symptom:** the Cog Toss text says "Break the Chime Bells with it to drop the Owl's shield"; the only Chime Bell stands outside the boss room, whose door shuts; in the fight the shield is held by summoned owlets, and the guide's line says nothing about it.
- **Root cause:** two generic causes. The engine's `shield_phase` (`packages/sim/src/boss/patterns/shield_phase.ts`) holds the shield with pylons it places in the arena or the minions the attack names, and the guide (`packages/sim/src/guide/index.ts`) had no step while a boss is shielded. And authored objects (here a `pylon` object named Chime Bell) are never part of a shield, but nothing checked text that ties the shield to one.
- **Fix:** `bossShieldGuide`: while the fight's boss is shielded the guide says "Break the glowing pylons to drop <boss>'s shield, then strike." or "Defeat every <minion> to drop <boss>'s shield, then strike." with the nearest one as target; raising and dropping the shield mark the guide dirty. Regional games for now (like #135). Static warning `text.shield_source` (`packages/verify/src/shield.ts`) for a readable line that ties the shield to an authored object or landmark.
- **Check:** `packages/sim/src/boss/patterns.test.ts` "<view>: while the shield is up the guide says what breaks it and points at a pylon (#136)"; `packages/verify/src/shield.test.ts` (the clockwork-mouse Cog Toss line is found; no reference game warns) and a mutation case.
- **Round C:**

### #135: A room that shuts its doors: the guide keeps pointing at the far exit
- **Seen in:** drowned-archive (real-player pass); severity major; area sim
- **Symptom:** both doors of a room close as the player walks in; for two minutes the tracker, marker and hint say only "Talk to Ivo in the Drowned Stacks. Take the southeast exit…" with the marker beyond a shut door.
- **Root cause:** the guide (`packages/sim/src/guide/index.ts`, `recomputeGuide`) plans the route to the objective and had no step for a sealed room; `rooms.ts` seals the room while its foes live and already lists them (`sealFoes`, #30), but nothing told the guide, and sealing did not mark the guide dirty.
- **Fix:** `sealedRoomGuide`: while the player's room is sealed (not a boss arena), the guide's step is "Clear the room: the doors open when every enemy is down." with the nearest foe inside as its target; `seal()` marks the guide dirty both ways. Deterministic (nearest by distance, then id). Regional games only for now: with the step in open worlds too, the open-world acceptance drill pass (every failable story stage failed once and retried) failed while the baseline passed, so open worlds keep their old guide until the open-world bot's use of the guide in a sealed room is looked at.
- **Check:** `packages/sim/src/kernel.test.ts` "while a room holds the player shut in, the guide says to clear it and points at the foe (#135)".
- **Open worlds (2026-12-15, the published-games check before Milestone 2):** the same shut room stopped the open-world bot in a published city game's finale: one wounded guard back at its post kept a combat room shut, the bot waited at the door nearest its goal and the run was called a softlock. A person can clear the room but is still pointed past the shut door. Bot fixed (`packages/verify/src/dynamic/open/bot.ts`: shut in a room, it walks to the nearest foe that keeps it shut, and still gives up for a while on one it cannot hurt, because a shield-bearer opens only after a charge it starts from a distance; a first form that hunted without giving up softlocked a stored neon city on exactly that, which the replay gate caught; tests in `shut.test.ts`). The guide step in open worlds is still owed: remove the `spec.open` exclusion in `sealedRoomGuide` and ship it only if the acceptance drill pass and the replay gate hold. Prevention: the published-games check runs on every final tree, because neither the stored study games nor the suite showed this.
- **Round C:**
- **Seen again in round C:** kitchen-titans (comment on #135): the waves room now says how its doors open; a sealed boss arena whose boss is not the stage's target still names the other boss for the whole fight (`sealedRoomGuide` skips boss arenas).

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
- **Seen again in round C:** redline-canyon (comment on #39; #248): Follow Fitz's "Reach Rook's Workshop without being seen" and the Canyon Cup's "Reach the Cup Canyon before Rook" pass the tick they begin, because the player already stands there; `playtest.open_stage_unplayed` warned on both and the game shipped.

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
- **Seen again in round C:** dry-gulch (comment on #90; #239): on a horse the vehicle card shows km/h and a Condition bar, and the first-person view holds a steering wheel.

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
- **Fix:** `c484f86c` (`-regional` only). `bossInSentence(name, { person })` (optional, additive) and `bossIsPerson(boss, npcs)`: a boss who is also a character takes no article; more titles; a possessive whose owner is an office takes "the"; more kinds of place; a name ending in a label pluralises its noun ("Relay Masts"). Fixture strings that change: "in Keeper's Hut" -> "in the Keeper's Hut" (side_emberwake), "in Post Office" -> "in the Post Office" (top_lanternfox), "in Quay Loft" -> "in the Quay Loft" (open_saltmarrow). Also: `bossInSentence(name, { person })` (optional, additive) and `bossIsPerson(boss, npcs)`: a boss who is also a character (same id or name) takes no article; the sim's `bossName` and the pipeline's templates (`bossSay`) pass it. More titles (governor, inspector, doc, ...); a possessive whose owner is an office takes "the" ("the Warden's Vault", "the Governor's Spire"); more kinds of place (face, floor, office, lobby, loft, ...); a name ending in a label ("Relay Mast A", "Pump 2") pluralises its noun ("Relay Masts"). Fixture strings that change: "in Keeper's Hut" -> "in the Keeper's Hut" (side_emberwake), "in Post Office" -> "in the Post Office" (top_lanternfox), "in Quay Loft" -> "in the Quay Loft" (open_saltmarrow). Commit "words: persons, offices, labels and more places in engine text (#92)" on l-w4.
- **Check:** `packages/spec/src/words.test.ts` ("names from the study (#92)") and `packages/sim/src/guide/guide.test.ts` (instruction "defeat a person": "Defeat Victor Krall on the Marsh Road. ..."). Both fail on the old helpers. In `guide.test.ts` the test is "defeat a person"; "Defeat Victor Krall on the Marsh Road. ..." is the string it expects, not a test name. Also: `packages/spec/src/words.test.ts` ("names from the study (#92)": Victor Krall with the person hint, Governor Calder, Clock Face, Warden's Vault, Relay Mast A) and `packages/sim/src/guide/guide.test.ts` (instruction "defeat a person": "Defeat Victor Krall on the Marsh Road. ..."). Both fail on the old helpers.
- **Rule:** engine text decides articles and plurals from what the name is (a person, an office, a kind of place, a label).
- **Round C:** (to be replayed)
- **Seen again in round C:** dry-gulch (comment on #92): "Collect 6 Tin Star Badgess (1 of 6).", "Find a Tin Star Badges" (an item named in the plural).

### #137: [L] Rules keyed to "wave N cleared" never fire when waves overlap
- **Seen in:** pumpkin-watch, round A (live site); severity minor; area sim
- **Symptom:** In Straw Sentinel only wave 1 was ever cleared in 317 s, so the Sickle Whirl (wave 3), Crow Charm (4), Ember Husk (6) and the darkening (5) never came.
- **Root cause:** `updateWaves` (`packages/sim/src/logic/waves.ts`) kept one list of wave enemies, `startWave` appended each next wave (which starts on its timer) to it, and the list cleared only when empty, signalling the latest wave's number: an earlier N never cleared. `wave_cleared` rules match N exactly. The bots clear each wave before its timer, so no test saw overlapping waves.
- **Fix:** this commit (89201ce9): the wave state keeps each wave's own enemies (`by`, optional for older saves); wave N clears, counts toward `wavesCleared` (the survive objective) and signals `wave_cleared` N once, in wave order, when its own enemies are down, whatever later waves are running.
- **Check:** `packages/sim/src/logic/waves-overlap.test.ts` (wave 2 cleared while wave 1 still has enemies fires the wave-2 rule; wave 1 fires its own later; the count follows).
- **Round C:**

### #155: the end card covers the verdict in the tick it appears
- **Seen in:** hotel-heron, round A; severity minor; area sim (filed under pipeline)
- **Symptom:** In Pearls in the Snow, the narrator's verdict, the banner "Mr. Finch is caught" and the end card arrived in one tick; the card covered the other two, so the player never read who was caught.
- **Root cause:** the choice set `accused`, the choice stage finished and rule `finch_caught` fired `win` in the same tick; `endGame` (`packages/sim/src/modes.ts`) set the mode to won and cleared the open conversation at once, and the runtime shows the end card as soon as the mode is won. Nothing held an ending for a conversation still on screen; the bots do not read, so no check saw it.
- **Fix:** in a regional game, an ending (win or loss) that fires while a conversation is open is held (`GameData.pendingEnd`) and happens when the player closes the conversation (`releaseEnd` from `endDialogue`), or after `END_HOLD_TICKS` (two minutes) at the latest; an ending with no conversation open is immediate as before. The game stays paused in the conversation meanwhile, so the banner of the same event is shown before the card. Open worlds are unchanged (they have their own endings). The win text needs no template change: "You named Mr. Case closed." was the #65 splitter, fixed there; the deciding repair (#36) makes a wrong accusation lose with the game's own wrong-outcome line, which the hold now shows before the card. Commit "sim: an ending waits for the open conversation (#155)" on l-w4d.
- **Check:** `packages/sim/src/logic/end-hold.test.ts` (a win from a dialogue choice holds until the conversation closes; the cap; an immediate win with no conversation open) and `packages/verify/src/dynamic/end-hold.test.ts` (the hotel-heron accusation in the engine: the right one shows the verdict and the banner before the win; a wrong one made to lose shows its line before the loss). Both fail on the old `endGame`.
- **Round C:**

### #237: A district's waves, started inside one of its buildings, freeze when the player leaves and lock the finale's "Defeat every enemy on the Trestle Bridge" for good
- **Seen in:** dry-gulch, round C (the study's bot on the shipped world, and the replay gate on the simulation-version tree: `docs/feedback/replay/m2b-e28c6cea.tsv`, dry-gulch seed 135083790 FAIL with playtest.open_mission_stuck, commit `e15b0fc8`); severity blocker; area sim (with pipeline: a waves beat on a `top_open` district)
- **Symptom:** with every guard down the guide says "Defeat every enemy on the Trestle Bridge." and points at nothing; the stage never passes, and the High Span and Cornelius Vane are never reached.
- **Root cause:** read in code (the issue): `updateWaves` (`packages/sim/src/logic/waves.ts`) looks at `g.area.regionId`; the open world's one area has the start district's region, so a district's waves start only in an area of that region, its interiors; when the player is in a region without waves it returns at once and keeps `d.wave`, so the wave stays active forever. `regionCleared` (`packages/sim/src/logic/quests.ts`) returns false while the player stands in the region and `g.d.wave` is set, whatever region the wave is of. The build proves missions one by one; the study's chained story run found it.
- **Fix:** `fa7553de`/`9e696942` (stream K): regionCleared held a clear stage while ANY wave was set; a district's waves start inside its buildings and stay set after the player leaves, so the finale's clear of another region never passed. A clear stage now waits only on a wave of its own region (`packages/sim/src/logic/quests.ts`). The browser rebuilds the sim, so the published game needs no republish. Not established: why the build's own finale playtest passed.
- **Check:** none named yet (the issue asks for a sim test: start a district's waves in one of its interiors, leave, enter another region with a clear stage and kill everything: the stage passes; and in verify the chained story run, or a static error for waves on an open district). Until then the replay gate's dry-gulch line fails on it.
- **Rule:** (the issue's expected) a wave held by another place never holds a stage; in an open world a district's waves run in its street or are not written.
- **Round D:** (to be replayed: the stored western through its finale)

### #240: A steal stage's clock is measured from the door to the drop-off, not through the vehicle
- **Seen in:** dry-gulch, round C; severity minor; area sim (mission stage timers)
- **Symptom:** the first step of the game, "Steal the Ranch Horse at the Old Stable" and ride it back to the saloon, runs on a 30-second clock from the saloon door.
- **Root cause:** `stageTimer` (`packages/sim/src/open/missions/stages.ts`) measures the road route from the player (the building's door when the clock arms) to the stage's destination (the saloon, about 1 tile) at the horse's speed, so `missionTimer` gives the floor (`MISSION.minTimer`); the walk to the horse is not counted. The bot is fast enough on this world, and no check compares a stage timer with the route it asks for.
- **Fix:** `fa7553de`/`9e696942` (stream K): stageTimer measured player to drop-off at the vehicle's speed, so a theft whose drop-off is where the stage begins got the 30 s floor. While the vehicle is not taken, the clock counts the walk to it at walking speed plus the ride (`packages/sim/src/open/missions/stages.ts`); a stored game's clock is equal or longer.
- **Check:** none named yet (the issue asks for a sim test: a steal stage whose vehicle stands 100 tiles from the start and whose drop-off is at the start gets more than the floor).
- **Rule:** a stage's clock covers the whole route it asks for; the step that teaches riding has no clock.
- **Round D:** (to be replayed)

### #251: In a racing game asked for "no weapons and no fighting", the Highway Patrol charge the car on foot and die under it: 38 policemen killed in one drive
- **Seen in:** redline-canyon, round C; severity major; area sim (open-world crime and vehicles), with pipeline for the faction. Related: #43, #241.
- **Symptom:** after a bump into a Patrol Officer (2 stars), Patrol Interceptors ran at the moving car for 400 s and died under it, 38 in all, none hurting the player; the prompt's chase "for speeding" does not exist.
- **Root cause:** the issue's guess: `VEHICLE.ramDamage` applies to every walker whatever the game's combat answer, the law's ranks are on-foot archetypes (chaser, charger, guard, sniper), and `onAssault` (`packages/sim/src/open/crime/system.ts`) counts a chaser running into the car as part of the chase, so the killing goes on; speeding is no crime (the sim's crimes are assault, law, murder, theft and vandalism). The bots stay away from the law outside escape stages, and no check reads `combat: none` against ram kills or the law's archetypes.
- **Fix:** owed (stream K).
- **Check:** none named yet (the issue asks for a sim test that in a no-fighting open world a car at speed into a law walker kills nobody, and for law ranks of such a game to use vehicles).
- **Rule:** (the issue's expected) with no fighting the law chases in cars and sets roadblocks, and a car that meets a walker stops or shoves.
- **Round D:** (to be replayed)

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

### #229: Two Grand Souffles in the Grand Oven: a side arena whose first fight beat is not a boss beat spawns the region's boss, and the boss room spawns it again
- **Seen in:** kitchen-titans, round C; severity minor; area worldgen (side arena)
- **Symptom:** every bot fight with the final boss happens in the gauntlet room; its defeat wins the game, so the boss room and the gauntlet's own fight are never used.
- **Root cause:** read in code (the issue): `buildArenaOnce` (`packages/worldgen/src/side/arena.ts`) makes the region's first combat beat the arena, and `arena()` treats any beat other than `waves` as a boss fight when the region has a boss, spawning the boss; the region's later `boss` beat is then built by `runBeat` and spawns it again. The ladder's cut had left a `gauntlet` as the first combat beat.
- **Fix:** `80ef67d9` (stream L): fixed in the spec (a fight beat before the arena's boss beat is left out); the generator's half is owed.
- **Check:** none named yet.
- **Rule:** a region's boss is spawned once, by its boss beat.
- **Round D:** (to be replayed)

### #244: A move that comes from a chest does not count as the region's ability, so the dash, double-jump and swim lessons are built as plain ground
- **Seen in:** tide-knight, round C; severity minor; area worldgen (with pipeline: where compile puts the moves). Related: #243.
- **Symptom:** each place's lesson for its shell asks for nothing: no gap to dash, no ledge to double-jump, no water ("You can swim now. Walk into water to cross it." in a world without water).
- **Root cause:** confirmed in code (the issue): `abilitiesAt` (`packages/worldgen/src/plan.ts`) counts an ability only from a `treasure` beat before the beat; `abilityObstacle` (`side/obstacles.ts`) builds nothing for a move the player is not counted as holding, so each lesson is a flat stretch.
- **Fix:** owed (stream L).
- **Check:** none named yet.
- **Rule:** a lesson for a move asks for that move, wherever the move comes from.
- **Round D:** (to be replayed)

### #246: In a side hub two ways out share one doorway: the Sunken Reef's way to the Echo Caves can never be taken
- **Seen in:** tide-knight, round C; severity minor; area worldgen (side hub)
- **Symptom:** the guide says "Take the exit at the bottom left of the Sunken Reef." for the Echo Caves, and that exit leads to Tidewhistle Village.
- **Root cause:** confirmed in code (the issue): `packages/worldgen/src/side/hub.ts` ("Entry and exits") gives every backward exit the same rect at the entry side, and the sim takes the first exit whose rect holds the player (`checkExits`, `packages/sim/src/logic/index.ts`); the forward exits were already kept apart.
- **Fix:** owed (stream L).
- **Check:** none named yet.
- **Rule:** no two exits share a rect.
- **Round D:** (to be replayed)

### #262: The puzzle room's sign says "The way on answers to something in this room." where the player needs "push the block onto the plate"
- **Seen in:** sunken-library, round C; severity minor; area worldgen (engine text)
- **Symptom:** the one in-world help at the plate puzzle says nothing a player can act on.
- **Root cause:** confirmed in code (the issue): the engine's fallback in `packages/worldgen/src/top/beats.ts` when the model gave no puzzle hint is that cryptic line.
- **Fix:** owed (stream L).
- **Check:** none named yet.
- **Rule:** never a mood-only or cryptic line where the player needs an instruction; an engine fallback says the action.
- **Round D:** (to be replayed)

## runtime

### #103: The open-world map legend calls every law faction "the police"
- **Seen in:** ringside-couriers, round A; severity minor; area runtime
- **Symptom:** Rain Courier's map legend called Spire Security "the police".
- **Root cause (stream K):** constant names in `packages/runtime/src/ui/open/markers.ts`.
- **Fix:** on `claude/dazzling-turing-xmvez6-openworld` at `aae9d3e9` (Milestone 2; not on the integration tip `8857f0b1`): `96a88d5d` (`markerName(icon, law)`).
- **Check:** `packages/runtime/src/ui/open/open.test.ts`.
- **Rule:** HUD labels take the game's own names (the law faction's name), never a fixed word.
- **Round C:** (to be replayed: round B config 01)

### #134: The knockout card does not fit what happened: "You fell" for spikes, no card at all for an arrest
- **Seen in:** hotel-heron, cannery-row, ringside-couriers, pumpkin-watch, round A; severity minor; area runtime (with sim)
- **Symptom:** the down card said "You fell ... Falls: 1" for spikes in a top-view mystery and for deaths to a boss; an arrest showed two contradicting toasts in one tick ("Busted. You paid 14 dollars and kept your gear." and "You went down. You woke up at Doyle Flat. You lost 14 Dollars.", then "You lost the Harbour Police."); a knockout showed only a toast; the end card scored a no-fighting mystery as "Defeated 0, Falls 0, Damage dealt 0".
- **Root cause (stream C):** the runtime wrote the down card's heading and count as fixed strings (`DeadScreen` in `packages/runtime/src/ui/screens/Menus.tsx`: "You fell", "Falls: N") and the end card's six stats as one fixed list for every game, while the sim's line under the heading (`deathLine`, `packages/sim/src/guide/death.ts`) was already right. The arrest (`carryOutBust`, `packages/sim/src/open/city/busted.ts`) made its own toast and then went through the core's respawn, which the respawn note (`tickNotes`, `packages/sim/src/open/tutorial/notes.ts`) reported as a knockout, and the stars the arrest cleared were reported as escaped. The open-world down card never said what the knockout cost (only the toast after waking did). The arrest and knockout cards themselves exist (the "Busted" banner, mode "dead"); in the study they were not captured because notices last a few seconds of wall time and the page ran at 1 to 2 frames a second, and because the script presses keys that end the down card after 1 s. No test read the runtime's own strings against the cause or the game.
- **Fix:** branch `c-study-c` (stream C), "Refs #134". Sim: `deathCard` gives the heading with the line from one cause ("You fell" only for a pit, off the bottom of a side view or an open-world drop; "Knocked down" otherwise) into the new optional `SimState.deathTitle` (additive contract change, present exactly when `deathText` is); an open-world knockout's `deathText` ends with "It cost you N ..."; an arrest sets `core.arrested` and the respawn note reports it once ("You were arrested. It cost you 14 Dollars. You kept your weapons and were let go at Doyle Flat."), with no knockout line and no "you lost the law" within a second of a respawn. Runtime: the down card shows `deathTitle` (fallback "Knocked down") and "Knocked down N times"; the arrest card reads "You were arrested", "It cost you ..."; `endStats` shows foes defeated and damage dealt only in a game with fights (or when some happened), times knocked down and damage taken when they apply, items or secrets when found.
- **Check:** `packages/runtime/src/ui/deathText.test.ts` > "the down card fits the cause (#134)" and "the end card's numbers fit the game played (#134)"; `packages/sim/src/open/city/city.test.ts` > "an arrest is reported once, as an arrest, with what it cost (#134)" (all fail on the old code); `packages/sim/src/open/tutorial/tutorial.test.ts` > "plain reasons" (the card's cost); `packages/runtime/src/ui/open/flesh/complete.test.ts` (the arrest card's words).
- **Rule:** every way a life or a run ends is told in the engine's words from the real cause, with what it cost, once; HUD screens carry no fixed words or numbers that assume a kind of game.
- **Round C:** (to be replayed)
- **Seen again in round C:** paper-fox, oasis-keepers, sunken-library (comments on #134): the card names the last hit, not the foe that did most of the damage; `loseTextFits` (`packages/sim/src/guide/death.ts`) shows the boss's lose text for any fall in the boss's region, whatever the killer.

### #153: A companion's orders take the action keys: with Moss beside you the Drip Loft cannot be bought
- **Seen in:** ringside-couriers, cannery-row, round A; severity minor; area runtime
- **Symptom:** at the for-sale sign the stack read "E Talk to Moss / T Tell Moss to wait here / U Part ways with Moss / Buy Drip Loft" (no key on the purchase) while the guide said "press T to buy it"; T told Moss to wait at the door.
- **Root cause (stream C):** `promptStack` in `packages/runtime/src/input/prompts.ts` handed T and U out in list order and listed the nearby person's acts before the city's offers, so a companion (always in reach) pushed the purchase and a job's start or stop off the keys, while the sim's how lines for those steps (`packages/sim/src/open/city/how.ts`) always name `{option}`. The prompt tests covered a companion and a sale sign only apart; the bot buys through the sim command, not the keys. The 17 Interact presses were the script's own (the sim's Interact is edge-triggered and a press that closes a dialogue is consumed); each one rightly opened Moss's talk, which held E.
- **Fix:** branch `c-study-c` (stream C), "Refs #153": the city's offers (buy the place here, start or stop a job) take the options ahead of displaced claims and the nearby person's acts.
- **Check:** `packages/runtime/src/input/prompts.test.ts` > "keeps T for the place the guide says to buy with T while a companion stands beside the player (#153)" (fails on the old order: T was "Tell Moss to wait here").
- **Rule:** the step the guide sends the player to do holds the key the guide's how line names; a person's or companion's own acts come after it, and a prompt never shows a key that does something else.
- **Round C:** (to be replayed)

### #154: A key press meant for the last dialogue restarted the game from the end card: the first win was lost
- **Seen in:** hotel-heron, round A; severity minor; area runtime
- **Symptom:** in Pearls in the Snow's real-player pass the page was back on the title screen within one poll of the win (2.5 s wall, the page at about 3 frames a second); the end card was never captured.
- **Root cause (stream C):** `EndScreen` (`packages/runtime/src/ui/screens/Menus.tsx`) gated "Play again" only by `useMenu`'s `guardMs: 800`, measured in wall time from the card's mount with `performance.now()` at the moment the handler ran. On a slow page 800 ms is two or three frames, so the card can be gone before it is seen; a key pressed before the guard ended but handled late (a page busy for a third of a second per frame) passed, because the press's own time was never read; and every menu confirm key counts, including Interact and Attack, which the script (and a player) presses to read through a conversation: the study script's `dialogue()` presses E, waits 500 ms and presses Enter, and the conversation's last node arrived in the win's tick. The log records no keys, so which press it was is inferred; each of those paths is closed. No test covered the end card's input; nothing plays the end of a game in a browser.
- **Fix:** branch `c-study-c` (stream C), "Refs #154": `EndGate` in `packages/runtime/src/ui/screens/endGate.ts` (pure): nothing for 1.5 s and until the card has been drawn 10 times; a key counts only when its keydown's timestamp is after the guard ended, never an auto-repeat; a pad or touch confirm counts after the guard. `EndScreen` reads it through a new `canConfirm` option of `useMenu` (`packages/runtime/src/ui/nav.tsx`), with a capture-phase keydown listener that hands the gate the key being dispatched. A mouse click on the button is unchanged. The regional and open-world end screens are the same component.
- **Check:** `packages/runtime/src/ui/screens/endGate.test.ts` > "end card gate (#154)" (a press 900 ms after the card, which the old 800 ms guard took, is refused; a key down before the guard and handled late is refused; a slow page waits for frames).
- **Rule:** a screen whose confirm throws away progress takes only a press made after the screen was seen: judged by the press's own time and by frames drawn, not by wall time at handling.
- **Round C:** (to be replayed)

### #157: The weapon card says "No ammo needed" for the Fire Bottle, a counted throwable
- **Seen in:** cannery-row, round A; severity polish; area runtime
- **Symptom:** the weapon card read "FIRE BOTTLE No ammo needed" while the HUD showed a count of 3 nearby.
- **Root cause (stream C):** the weapon card (`Arsenal` in `packages/runtime/src/ui/open/OpenHud.tsx`) and the wheel (`WeaponWheel.tsx`) knew two cases only, a gun's magazine or the fixed words "No ammo needed" for anything else: a melee weapon got an ammo line it does not need, and a throwable that is counted (a `thrown_bomb` with an `ammo` item, Rain Courier's Static Grenade) was drawn as a gun magazine ("1/1 | 2") instead of how many are left. No HUD test read the weapon text. Checked in the sim on the study state `guns_on_the_pier`: Fog and Rye's Fire Bottle has no `ammo` item, so the sim never takes one (throwing leaves `fire_bottle_item: 3` untouched) and it never runs out; the badge of 3 is the Bandages quick item (3 held in the same state), the only counted button. The "3 Fire Bottles" reward is three copies of a weapon item, which add nothing: the game was authored as if the bottle were counted (pipeline, not changed here).
- **Fix:** branch `c-study-c` (stream C), "Refs #157": `ammoLine` in `packages/runtime/src/ui/open/ammo.ts`, read by the card and the wheel: a gun shows rounds, a counted throwable "3 left" / "None left", a weapon without an ammo item nothing about ammo.
- **Check:** `packages/runtime/src/ui/open/open.test.ts` > "weapon card and wheel say what a weapon has (#157)" (both tests fail on the old card and wheel).
- **Rule:** HUD text about a weapon comes from the sim's own rule for it (ammo item or none); fixed fallback words are not used for cases they do not describe.
- **Round C:** (to be replayed)

### #220: "If I fall I start a new run with a different chain of rooms": every run of the roguelite is the same world
- **Seen in:** paper-fox, round C; severity major; area runtime (restart), with verify (other worlds must be proven)
- **Symptom:** one fall ends the run and "Play again" starts the very same Folded Foyer: the same rooms, the same 11 foes in the same places; nothing is kept between runs.
- **Root cause:** the engine has one world per game by design (the browser rebuilds the world the bots verified from the spec and its seed); `roguelite_chambers` inherits that, so the genre's main promise is not implemented while the sheet ("dying starts a fresh run") and the text promise it.
- **Fix:** Not made (stream L, `80ef67d9`): told truthfully instead (`text.run_promise`): the creator reads that every run uses the same rooms. Engine work on the after-round list.
- **Check:** none named yet (the issue asks for a runtime test that restarting a roguelite after a permadeath fall builds a world from a different proven seed, and for verify to prove every listed seed).
- **Rule:** (the issue's expected) a run-based game gets a short list of seeds the build proved and each new run takes the next, or the sheet and the text stop promising a fresh chain of rooms.
- **Round D:** (to be replayed)

### #224: In a permadeath game the down card offers "Try again", which does nothing
- **Seen in:** paper-fox, round C; severity minor; area runtime (HUD)
- **Symptom:** after the fall the card shows a Try again button; whatever is pressed, the game-over card follows 1.5 s later.
- **Root cause:** the dead screen does not read `spec.lose.death` (the issue; stream D's commit: with one life the sim ends the run and the end card offers the restart).
- **Fix:** `6152e667` (stream D, `-controls`; merged into integration in `cba7e0d9`), `packages/runtime/src/ui/screens/Menus.tsx`: with permadeath the card offers no button and says "You had one life. The run ends here."
- **Check:** `packages/runtime/src/ui/screens/dead.test.ts`, "offers no button with one life, and says the run ends".
- **Rule:** no button that does nothing.
- **Round D:** (to be replayed)

### #232: At full health under tough the heart row shows four and a half hearts
- **Seen in:** kitchen-titans (tough), round C; seen again in tide-knight (relaxed: six hearts and a dark seventh at 125 of 125); severity polish; area runtime (HUD)
- **Symptom:** a full-health player sees a part-empty heart row before any hit.
- **Root cause:** stream D: a tough game gives 0.9 of the standard health, 90, and the row drew one heart per 20 health rounded up, so full health was four and a half hearts (relaxed 125 drew six and a quarter as seven).
- **Fix:** `6152e667` (stream D; merged in `cba7e0d9`), `packages/runtime/src/ui/play/Status.tsx`: the number of hearts is the nearest whole count of 20s and each heart is worth an equal share of the maximum, so full health is a full row.
- **Check:** `packages/runtime/src/ui/play/hearts.test.ts`, "is full at full health for the standard, tough and relaxed maximums".
- **Rule:** full health is always a full row.
- **Round D:** (to be replayed)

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

### #133: [L] A chest prompt shows an internal id ("Use pumpkin field chest o5")
- **Seen in:** pumpkin-watch, round A; severity minor; area runtime
- **Symptom:** By the barn in Straw Sentinel the interact prompt read "E Use pumpkin field chest o5".
- **Root cause:** `interactTarget` (`packages/runtime/src/ui/labels.ts`) fell back to the entity's ref when no spec object matched; chests and doors the world generator makes for beats have only a generated ref (`<region>_chest_o<n>`), so the prompt humanised the id. The text checks read the model's text, not the runtime's prompts.
- **Fix:** this commit (5af841fa): for a generated object (ref ending `_o<n>`), the type comes from the entity's variant, giving the type's verb and plain noun ("Open chest").
- **Check:** `packages/runtime/src/ui/labels.test.ts` ("reads as a plain chest, never its internal id").
- **Round C:**

### #129: A building landmark is drawn as a fire hydrant two storeys tall
- **Seen in:** cannery-row (Fog and Rye), round A real-player pass; severity minor; area pipeline
- **Symptom:** Doyle Flat, a two-storey brick flat at the start, was `prop_city_fire_hydrant`, stood up at landmark height beside the car.
- **Root cause:** a named place's landmark was picked from every prop of the district's set by shared words, street furniture included, and the library had almost no building-scale art for named places; the open world draws whatever the slot holds at landmark size.
- **Fix:** already in the Milestone 1 art and picker (before this issue was filed): 184 point-of-interest buildings by setting, and `landmark:<id>` slots of a point of interest pick only from them (`pool` in `packages/pipeline/src/assets/open.ts`; block and object art left out in `offline.ts`). Doyle Flat now resolves to `prop_poi_brick_row_house`. The renderer's size rule was not changed.
- **Check:** `packages/pipeline/src/assets/study-a-coverage.test.ts`, describe "#129": in Fog and Rye every landmark whose words name a building (flat, bar, shop, station, warehouse, tower, depot, boathouse) gets art three tiles or taller, and Doyle Flat a house, never the hydrant. The stored game's `assets.json` is the failing case.
- **Not covered:** two indoor landmarks of the same game still get small props (`gutting_floor` a steam vent, `krall_office` a pendant lamp; both flagged poor).
- **Round B:**
- **Round C:**
- **Rule:** (stream I to state; from its note: every building landmark gets art three tiles or taller, and a small prop is never drawn at building height)




### #195: An ice shelf is covered in lush green grass tufts: scenery does not follow the cold biome
- **Seen in:** ice-shelf (Last Light Ice), round B real-player pass; severity as filed; area assets (the grass filling the first-person view is #194, stream B)
- **Symptom:** the Frost Moss gathering block ("pale green moss tufts with frost") was drawn as `prop_tall_pale_grass`, the commonest thing on the shore; the Driftwood Pile was a grove of bare dead trees.
- **Root cause:** missing art, not a matching rule. A plant block picks among props with roles `block` and `plant`, and the library's only ones were tall grass, a berry bush and crops, none of a cold place; a tree block in snow had the bare dead tree and the frosted tree. The snow scatter slots were right.
- **Fix:** six gathering blocks of cold places drawn and added (`prop_frost_moss`, `prop_lichen_tuft`, `prop_arctic_willow`, `prop_snowy_berry_shrub`, `prop_driftwood_pile`, `prop_wreck_timbers`; job `fb_blocks_cold` in `packages/assets/src/taxonomy/fb_study.ts`). No picker change.
- **Check:** `packages/pipeline/src/assets/study-a-coverage.test.ts`, describe "#195, #194": on the stored Last Light Ice spec the moss is `prop_frost_moss`, the pile `prop_driftwood_pile` and the snow berry the snowy shrub; on the library without the new sheet they are the grass and the dead tree (the failing case); two warm-country study games take none of the cold blocks.
- **Not covered:** Wreck Scrap is an ore block and still a coal-ore cube (no scrap texture); the snow set's holly bush and the mountain set's flowers still decorate sea ice.
- **Round C:**

### none: a published open world's mission timed out with stream L's Milestone 2 tip merged (the lead's replay, 2026-12-14)
- **Seen in:** round B's ringside-couriers bundle (Rain Ring Courier, seed 1542599689), mission valve_locks, chained playtest on the integration tree with stream L's tip 256ff435; severity blocker; area sim
- **Symptom:** valve_locks, done in 267.3 s before, hit its 300 s cap; the first difference was the wanted level dropping two tenths of a second later, 67 s after four valve locks were smashed.
- **Root cause:** `objectBroken` (`packages/sim/src/objects/index.ts`) was given `g.signal("object_destroyed", ...)` for #69 (30b9ad53). `Game.signal` marks the guide dirty and runs the quest pass and the rule pass in that tick, so every smashed object in an open world got an extra quest pass. With stream K's 871a06cc merged the run drifted from there (which state the extra pass touches first inside the mission code was not traced). Each side alone played the mission to the end; the acceptance run and the identity baselines replay only the two reference worlds, where no object with health breaks.
- **Fix:** d7bdf355: the signal is sent in regional games only, in `objectBroken` and in the defend fall (`logic/defend.ts`); open-world missions read a broken object by polling (`open/missions/fails.ts`).
- **Check:** `packages/sim/src/logic/objectives.test.ts`, "in an open world a breaking object sends no object_destroyed signal: published worlds play as before". Measured: `pnpm exec tsx scripts/open-playtest.ts <bundle> 1542599689 all --chain --log` from `packages/verify` gives valve_locks done in 267.3 s and every mission line as on 8d41de49.
- **Rule:** a new signal is a change to how every game plays in the tick it fires; it goes out only where a game can use it, and a change to shared sim code is measured on a published open world in which the changed thing happens, not only on the reference worlds.
- **Not covered:** no test holds the timeline of a published open world in which objects are smashed (owed with stream K after round C).
- **Round C:**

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

### #236: The done page's work order says "Designing the game 18 ms" after nine minutes of writing the plan
- **Seen in:** oasis-keepers (SubQ Savant), round C; seen again in tide-knight (default models: "9 ms" after 40.3 s); severity polish; area server (job stage times; shown by web)
- **Symptom:** the work order shows the plan stage as taking milliseconds.
- **Root cause:** building a reviewed plan runs the brief stage again, and the second invocation's time (reusing the plan) overwrote the first (the issue's reading; stream A's fix keeps the earlier time).
- **Fix:** `db72243b` (stream A, cherry-picked onto integration), `packages/server/src/jobs/host.ts`: a stage timed in an earlier invocation keeps that time.
- **Check:** `packages/server/src/jobs/host.test.ts`, "keeps the time a stage took before the plan review when the build passes through it again".
- **Rule:** a stage's time is measured once, where its work was done.
- **Round D:** (to be replayed)

## process

Causes that sit in how the work is done rather than in one package: written by stream J from the Milestone 2 reviews and merges of 2026-12-14, with the lead's examples.

### Process: a rule change in the simulation or the generator reaches every published game, and nothing a stream runs shows it

- **Seen in:** the Milestone 2 reviews of 2026-12-14: stream K's two open-world branches (taken out again before the tip: the replay gate found three stored games stuck); stream L's six regional changes; stream G's five side-view changes. Earlier the same class in the study: round A's stored bundles replayed on Milestone 1 (The Drowned Archive's low and mid bots lose once the #35 fix makes the Ink Warden a real fight; Straw Sentinel three times longer), and Straw Sentinel's revision of 12:55 re-balancing the Stag unasked (#167).
- **Symptom:** a fix that is right for new games changes games already published: a stored game becomes unwinnable, harder, longer or stuck, with no new build of it and nothing telling its creator.
- **Root cause:** published games are stored as specs and rebuilt by the engine of the day (`buildWorld(spec, seed)`, the sim's rules), so every change to a rule in `@gen/sim` or `@gen/worldgen` applies to all of them at the next deploy. A stream's own tests use fixtures and fresh specs, and the open-world acceptance run plays the two reference games: none of them plays the stored games people have.
- **Fix:** two gates. The replay gate: before a merge into the integration branch, the bots replay every stored study and published bundle on the merged tree and the merge stops on any game that no longer passes the way it did. The republish check: between the API deploy and the site deploy, every published game is replayed on the new build and one that changed outcome is held on its old version (or republished deliberately) before people see it.
- **Check:** the replay gate's own run (stored bundles in `docs/study/*/bundles/` and the published games), compared game by game with its last result; a game that passed and now fails or stalls fails the gate.
- **Rule:** a change to a rule of the simulation or the generator is not done until the stored games have been replayed on it; a game that changes outcome is a decision for its creator, not a side effect.
- **Round C:** each round C game and every stored game is replayed after the Milestone 2 deploy; any change of outcome is listed with the commit that caused it.
- **Seen again in round C:** dry-gulch (#237): the replay gate on the simulation-version tree (`e15b0fc8`, `docs/feedback/replay/m2b-e28c6cea.tsv`) kept 41 stored games unchanged and took round C's seven games as new lines, the western failing as #237 says. New games are compiled with the per-game simulation version (meta.sim 2, `6b1c4adb`); a stored game keeps its version until it is named in stream G's republish option for the simulation version (`164e3907`, merged in `ee138250`; `packages/pipeline/src/rebalance.test.ts`, reverify at the current simulation version).

### Process: a republish re-balances a published boss from scratch, so it can come out harder than the game people played

- **Seen in:** Straw Sentinel's revision of 12:55 on 2026-12-14 (#167: "make the crows a little slower" moved the Stag from hp x1.46 / damage x1.05 to x2.31 / x1.34); the lead's Milestone 2 republish check (a fresh search on the merged tree raised Tick Tock Climb's Brass Owl to damage x0.24 with no health easing, and hardened three more published bosses); Tick Tock Climb's two edits (#205, #206: x0.2 to x0.1, then up to x0.18 for "a bit easier").
- **Symptom:** an edit or a republish that did not ask for difficulty leaves a published boss harder than before, and the change list says nothing or says the opposite.
- **Root cause:** every rebuild runs auto-balance from nothing on the engine of the day; the stored balance is not a constraint, so whatever the new engine and the difficulty window give is shipped.
- **Fix:** the republish never ships a boss number harder than the published one (stream G's rule, lead 21:27 UTC); a revision that asks nothing about difficulty keeps the stored balance when the game still passes with it; when a number must move, the change list names it and its direction.
- **Check:** stream G's republish test over the stored bundles: no boss's hp x damage rises against the stored balance unless the request asked for harder; stream E's direction rule on revisions (no number of a named thing moves against the request).
- **Rule:** a published game's difficulty changes only when its creator asks for it.
- **Round C:** compare every republished game's balance with its stored one after the Milestone 2 deploy.
- **Seen again in round C:** dry-gulch (#255, own entry under pipeline): an open world's edit shipped verification's fresh balance whole and the boss lost his published x0.51 / x0.25.

### Process: the repair list said nothing changed when the game had changed

- **Seen in:** round B's open worlds (#48 again: "made simpler" lines state what a mission is now, not what was lost; Last Light Ice's three simplified missions and two "opened" ways that were sealed again); the revision change lists of Straw Sentinel v2 (#200: three quest steps called new, one changed) and Tick Tock Climb v2 (#205: the owl re-balance not listed).
- **Symptom:** the creator reads a list of changes that leaves out what was cut, moved or re-tuned, or claims changes that were not made.
- **Root cause:** the lists are written from what the builder intended (the stage it wrote, the line it rewrote), not from a comparison of the stored and the new game.
- **Fix:** the change list is built from a diff of the two specs: every path that differs has a line (with a generic line where no builder knows the path), and a requested part with no matching change is named as not made (the third rule; its minimum ships in Milestone 2, the full rule after round C).
- **Check:** stream E's revise tests over the study's v1/v2/v3 bundles (`docs/study/2026-12-14-b/bundles/` and `data/*/bundle-v*.json`).
- **Rule:** the creator is told what changed, read from the game, not from the plan.
- **Round C:** each round C edit's change list is checked line by line against the bundle diff, as in round B's "Edits" sections.

### #183: a giver with two activities only ever offers the first

- **Seen in:** round B, Rain Ring Courier (`ringside-couriers-b-02`): Dex offers the Koi Charm Hunt; Parcel Run can never be taken. Found by the study's doc work and by the new side-mission playtest.
- **Symptom:** a side activity is written, placed and proven by its own playtest, and no player can start it.
- **Root cause:** `onInteract` in `packages/sim/src/open/missions/offers.ts` opens only the giver's first offer.
- **Fix:** stream K (the giver offers each available job in turn, or a choice); commit on K's branch.
- **Check:** the side-mission playtest starts every activity from its giver by interaction, not from a planned start.
- **Rule:** an activity counts as proven only when it was started the way a player starts it.

### Straw Sentinel v3 (#199 and #69): a game that cannot be lost and a defend stage that ends on its timer

- **Seen in:** round B, Straw Sentinel version 3 in the real player, passive (20:42 UTC): 1461 game seconds, all nine waves started, "Protect the Pumpkins" passed on its own at 323 s, no pumpkin smashed, no ending.
- **Two faults:** (1) the edit wrote a lose rule into the goal, intro, sign and lose text that the spec does not have and the engine cannot express (owner E; the text-promise repair is on the list after round C); (2) a defend stage passes when its timer runs out with nothing attacking what is defended (owner L; its Milestone 2 tip sends wave enemies at a defended object for new games behind a generator version, so the published game keeps playing as it does).
- **Check:** for (1) the text-promise check (a promised lose or win rule exists in the spec); for (2) L's generator test that a defend stage has attackers aimed at the defended object.
- **Rule:** a player who waits must be able to lose a game whose text says they can.

### #209: in top view the hero can start hidden behind a boundary plant

- **Seen in:** round B, The Drowned Archive, first frame (the lead's look at the frames): only the tip of the hat shows above a boundary bush.
- **Symptom:** at the first frame the player cannot see who they are.
- **Root cause (the lead's reading):** top-view boundary plants sort in front of whoever stands north of them; nothing fades them or keeps them off the start; the engine's only answer is a 0.3-alpha ghost.
- **Fix:** stream B (#209).
- **Check:** a runtime or worldgen check that no tall boundary prop covers the player's start; a screenshot check of the first frame.
- **Rule (study protocol):** the first frame of every game is looked at as a picture before any key is pressed, and the answer is written down: can I see who I am, who to talk to and where the goal text is.

### Process: a merge that changed a sentence a person reads ran three of the eight browser flows

- **Seen in:** the Milestone 2 merges of 2026-12-14: the lead merged a follow-up that changed a sentence the creator reads and ran three of the eight browser flows; the fourth (difficulty) was red on the merged tree for forty minutes until stream D (controls) found it.
- **Symptom:** a flow a creator goes through breaks on the integration branch and nobody sees it until another stream runs it.
- **Root cause:** the browser flows were chosen by guess after a text change; a sentence a person reads is often an anchor of a flow's script (a button name, a heading, a step text).
- **Fix:** none in code; a merge rule.
- **Check:** the eight browser flows' run, logged with the merge.
- **Rule:** after any merge that touches a sentence a person reads, all eight flows run.

### #214: verification that depends on the machine's speed

- **Seen in:** the lead's replay of stored games on the Milestone 2 tree (2026-12-14): one stored game, two reports on one tree.
- **Symptom:** a game passes on one machine and fails on another, and the report does not say a check was cut short.
- **Root cause:** the injection checks stop on a wall-clock budget of at most 4 s (`packages/verify/src/dynamic/inject.ts:308`) and report nothing about what they skipped.
- **Fix:** owed (stream L with G); a reporting-only step may come first.
- **Check:** the same stored game under a throttled clock gives the same report; a cut-short run reports what it skipped.
- **Rule:** a check that decides whether a game ships is bounded by the work it does, never by the clock of the machine it runs on.

### #211, #212 (and #213): published games pass stages they should not, found only by replaying them

- **Seen in:** the lead's replay of the stored games on the Milestone 2 tree: Rain Ring Courier's escape passed by dying (#211) and a hide that can never be quiet because one member is in two factions (#212); the four-seasons boss rush that never had a whole won playthrough (#213, already fixed by the regional rule).
- **Root cause:** the build's proof accepted a stage as passed however it ended (a death, an arrest) and a re-check that started past the beginning; a spec could list one member under two factions.
- **Fix:** #211 and #212 stream K (owed); #213 the regional stream's whole-playthrough rule.
- **Rule:** the proof that ships a game is a whole playthrough from the start in which every stage passes the way a player would pass it.

### #216, #217: a first mission's item behind a station made of that item, hidden by a later reward, and a bot that tried one recipe

- **Seen in:** round C, `last-ferry` (Last Ferry Out): the build failed after 485 s and seven full runs on "Scrap for the Windows".
- **Symptom:** the first story mission asks for Scrap; Scrap comes from a Wrecked Car mined with a pick made at a Workbench that costs Scrap; the static checks and the ladder note said "whole"; every playtest reported "no way to make scrap without needing it first"; the ladder cut two story missions, the companions, hunger and the stealth tail and still failed.
- **Root cause:** (#216) what the player "holds" in compile (`givenItems`, `closeSurvival`, `breakToolCycles`) was every hand-out of every mission, so an act-2 activity's 4 Scrap counted from the first second and compile's own cycle breaker did nothing; no static code named the loop and no ladder rung changes an item's source. (#217) the bot's planner took the first recipe making the item and turned a loop in that branch into a verdict on the item, never trying the Wrecked Car, the Runners' drops or a shop.
- **Fix:** stream K. Verify `open/held.ts` (`givenAt`, `reachAt`, `sourceLoops`) and the error `open.source_loop`; compile and the ladder read the same "held" (`tiers.ts`, `closure.ts` `breakToolCycles` and `breakStageCycles`); `handOverClosed` (`compile/open/sources.ts`) hands the stage what it needs at its begin (in compile, `sourceFix` before any model round, and the stage rung), and the creator reads who now hands over what. The bot (`dynamic/open/survival.ts` `need`, `otherSource`) tries the item's other recipes, blocks, a drop in sight, the enemies that drop it and a shop before it calls the stage stuck, and the note names every closed source.
- **Check:** `packages/verify/src/open/held.test.ts` and the mutation case "the first pick is made at a furnace of the stone it mines"; `packages/pipeline/src/stages/source-loop.test.ts` (compile mends the reduced fixture; the rung hands over 3 Rivets at the first stage and cuts nothing); `packages/verify/src/dynamic/open/loop.test.ts` (the bot hunts the start district's dropping enemy and wins; with no other source the note names every closed source). The reduced fixture is `packages/verify/src/open/loop.fixture.ts`. On the record's spec the ladder ships with every district (4 full runs, the first story mission won on every run).
- **Rule:** what the player holds at a point of the story is what the story has given by then; a later mission's reward is never a source for an earlier stage.

### #248: the racing game's last race had no race in it

- **Seen in:** round C, `redline-canyon` (Canyon Heat): "Race Rook through 8 gates in Cup Canyon" passed on stepping through the canyon's door.
- **Root cause:** compile turned every `race` whose finish lies in a region off the roads (an arena or a dungeon) into `reach <region>`, dropped its timer and kept the model's words; a `reach` line that names its place passes the text check, and every bot passes a reach stage.
- **Fix:** stream K. Compile (`compile/open/missions.ts`) keeps such a race a race: it finishes at the open district's place beside that region, keeps its timer and gets its line from the objective. The pipeline rewrites race words a mission no longer earns (`stages/consistency.ts` `raceWords`, also a stored-game settle).
- **Check:** `open.race_not_raced` (`packages/verify/src/open/raceline.ts`): a stage line or a description that tells the player to race in a mission with no `race` stage is an error (fails on this bundle; `raceline.test.ts`). `playtest.open_race_short` (`dynamic/open/unplayed.ts` `brief`): a race stage the bot finishes within 5 seconds of its start is an error. Compile test "a race to a place off the roads stays a race".
- **Rule:** a mission says race only when a stage of it is a race, and a race has a start and a finish on the roads.

### #251: in a game with no fighting, the patrol ran at the car and died under it

- **Seen in:** round C, `redline-canyon`: 38 patrolmen killed in one drive, none of whom hurt the player.
- **Root cause:** the sim's ram damage and the law's foot pursuit read nothing of the sheet's "no fighting": a car over `VEHICLE.ramSpeed` hurt every walker, and each star level sent its rank on foot at a driver, whose car killed them.
- **Fix:** stream K, sim. A peaceful open world (no weapon of any kind but `none`; `open/core/peace.ts`) is one where the player's vehicle shoves whoever it meets and hurts nobody (`vehicles/collide.ts`), and the law sends only its cars at a driving player (`crime/pursuit.ts`). Not done: law ranks written as vehicles by the plan, and speeding as a crime (the sim has no such crime kind).
- **Check:** `packages/sim/src/open/vehicles/collide.test.ts`, "in a world without fighting the player's car at speed shoves a law walker and kills nobody" (the same drive in a game with weapons still hurts).
- **Rule:** what the sheet says about fighting holds for vehicles too.

## Wave 4 (Milestone 4, live 16 Dec 2026 16:14 UTC)

Collected by stream J from the wave 4 tables (`docs/feedback/streams/<x>-wave4.md`, integration `dc22d8ff`, main `acb0da72`). Each entry is a root cause a stream fixed in wave 4, or a cause it named for the first time; where an earlier entry above covers the same issue, this one records only what wave 4 added. "Round C" is the confirming round of 17 Dec (made 00:12 UTC), not yet played. Rules read from the game's simulation version apply to every new game (`SIM_VERSION` is 3) and to a stored game only through `republishSim`.

### #211: a death or an arrest passes an escape stage (wave 4)

- **Seen in:** the lead's replay of the published courier city (Rain Ring Courier), Milestone 2 tree; severity major; area sim
- **Symptom:** an "escape the police" stage passed when the player was knocked out or arrested.
- **Root cause:** a respawn clears the wanted stars, and an arrest clears them just before its respawn; clearing them made the quest engine check the escape at once, and nothing asked how the stars were lost (`packages/sim/src/open/missions/escape.ts`).
- **Fix:** stream K, `5f54345a` (sim) and `e8cf9e6a` (bot): `SIM_ESCAPE_ALIVE = 3`; `escapeAlive` is the one place that reads the version: no progress while the player is down, after a respawn or during an arrest; a knockout or an arrest fails the stage with Retry, which puts back the stars the stage began with; the fail list says "Do not get knocked out or arrested".
- **Check:** `packages/sim/src/open/missions/escape.test.ts` (six tests; one proves a game without the version plays as before), `packages/verify/src/dynamic/open/escape-alive.test.ts`; the drill fails an escape once on purpose.
- **Rule:** a stage passes only the way a player would pass it; a stage whose condition a respawn or an arrest can satisfy reads how it was satisfied.
- **Round C:** confirming round (17 Dec).

### #212: walking into any building of a district started its waves (wave 4)

- **Seen in:** the published courier city, the hide inside a building that was never quiet (the shared faction member was already settled, `c0cc922a`, `ef282843`); severity major; area pipeline, verify
- **Symptom:** walking into a building began five waves of the district's enemies, law officers among them; the hide took 275 s with 30 crimes.
- **Root cause:** every building of a district belongs to its region, and the simulation starts a region's waves in any area of it; nothing checked that a district with waves has buildings a mission sends the player into.
- **Fix:** stream K, `9bf6ec93`: `open.district_waves` (error, `packages/verify/src/open/districts.ts`), `settleDistrictWaves` in compile (`packages/pipeline/src/compile/open/waves.ts`), the static fixes and the stored settles. Thirteen stored games trip the new error; each is repaired by the settle on a republish.
- **Check:** `packages/pipeline/src/compile/open/waves.test.ts`, with a mutation case.
- **Rule:** wave fights belong to a place made for them, never to every room of a district.
- **Round C:** confirming round (17 Dec).

### #250: the faster car the story asks you to buy was handed over free (wave 4)

- **Seen in:** round C, `redline-canyon` (Canyon Heat); severity minor; area pipeline
- **Symptom:** "Earn money to buy faster cars between races": the one faster car stood at the first race's start line.
- **Root cause:** compile gives the fastest vehicle at every race's start line and prices what only a shop sells at the lowest tier, with no notion that the story asks the player to buy that vehicle.
- **Fix:** stream K, `4506f356`: `settleBoughtVehicles` (`packages/pipeline/src/compile/open/bought.ts`): a vehicle a shop sells and a stage asks for is not handed over by the buying mission or any mission before it, and costs one price tier above the first story prize, never more than the story has paid by then.
- **Check:** `open.vehicle_given_before_sale` (warning, `packages/verify/src/open/bought.ts`; 4 findings on the shipped bundle); `packages/pipeline/src/compile/open/bought.test.ts`, a mutation case.
- **Rule:** what the story tells the player to buy is never given before it is sold.
- **Round C:** confirming round (17 Dec).

### #196: the arctic tool ladder had no first rung (wave 4)

- **Seen in:** round A, the ice-shelf survival world; severity major; area pipeline, verify
- **Symptom:** the first pick the player can make is a tier 2 tool; no tier 1 pick exists.
- **Root cause:** the model's wood-pick recipe named an item that did not exist, and `recipeOutput` fell back to the nearest name, the tier 2 Salvage Pick; `closeSurvival` adds a tool only when no tool reaches a block's tier, and a tier 2 pick reaches tier 1, so no tier 1 pick was made. No check asked whether a tier can be skipped.
- **Fix:** stream K, `7fbe7318`: `open.tool_tier_skipped` (a warning by the lead's decision, so stored games keep their ladders; `skippedTiers` in `packages/verify/src/open/survival.ts`) and `settleToolTiers` (`packages/pipeline/src/compile/open/rungs.ts`; `toolTierFix` in the static fixes). One part not fixed (stream K's table).
- **Check:** `packages/pipeline/src/compile/open/rungs.test.ts`, a mutation case.
- **Rule:** a recipe never falls back to another item by name, and every tool tier is made before the one above it.
- **Round C:** open (fixed in part).

### #169: a sky-islands world could not be proved: timed rides with nothing to ride (wave 4)

- **Seen in:** round B, the sky-islands survival world (sky-shepherd); severity blocker; area pipeline
- **Symptom:** the build failed; on the current tree 2 of 10 world seeds passed first time.
- **Root cause:** the causes the build record shows were fixed on 12 to 14 Dec (`37acb4f0`, `0ef2dbce`, `cbd578f2`, `91a51b3f`). Wave 4 found one more: the game has no starting ride and no parked traffic, and a tamed mount goes home when left, so timed rides far from home began with nothing to ride.
- **Fix:** stream K, `dea54100`: `settleRides` (`packages/pipeline/src/compile/open/rides.ts`): when the world parks no ride, a drive stage gives its ride beside the player unless the mission provides one. Compile only. A risk remains: first worlds still fail on route faults that are the bot's or the world's.
- **Check:** `packages/pipeline/src/compile/open/rides.test.ts` (the bot cannot finish the mission as written and finishes it once settled).
- **Rule:** a timed drive stage always has something to drive within reach of where it starts.
- **Round C:** confirming round (17 Dec).

### #40: an ending choice's flags and hand-outs were never reconciled with its rules (wave 4)

- **Seen in:** round A, three open worlds; severity major; area pipeline
- **Symptom:** a rule read a `chose_*` flag nothing set, and an option handed over an item its own rule also gave (the vest given twice).
- **Root cause:** compile never reconciled a choice's flags and hand-outs with the rules written for them under other names.
- **Fix:** stream K, `d167a9d0`: `settleChoiceEffects` (`packages/pipeline/src/compile/open/choicefx.ts`, in compile and in `endingFix`). Three leftovers: an option promising allies has no effect; Woolwind's two rules on the boss's defeat never fire; the checklist's `has_choice` passes on any choice.
- **Check:** `packages/pipeline/src/compile/open/choicefx.test.ts` (fails on both stored bundles before).
- **Rule:** every flag a rule reads is set by something the player can do.
- **Round C:** open (fixed in part).

### #69: nothing to defend in a defend-the-field game (wave 4)

- **Seen in:** round A and B, the pumpkin-watch farm game (Straw Sentinel); severity major; area sim, pipeline, verify
- **Symptom:** nothing attacked the pumpkins and the game could not be lost.
- **Root cause:** a guarded pylon was a neutral object with no stage, no attackers heading for it and no loss when it fell (see the earlier entries #69 and "Straw Sentinel v3").
- **Fix:** stream L, `b8cf164d` (sim), `b9780f0a` (bot), `1adf68eb`, `d7cb7bf9` (compile): `SIM_DEFEND = 3`: a main-quest defend stage, waves that come for the target, a target as sturdy as its place's tier (`DEFEND_TARGET_HP`), and a loss line that says what to do. Owed: only pylons count as things to defend.
- **Check:** `packages/pipeline/src/compile/guard.test.ts`, "compile wires it: the recompiled field game defends its pumpkin in the main quest and loses with a plain line when it falls".
- **Rule:** a game whose goal is to guard something has a stage that guards it and a way to lose it.
- **Round C:** confirming round (17 Dec).

### #199: the bot chased foes across a sealed wave room and left the thing it guarded (wave 4)

- **Seen in:** round B, the edit "I lose when the last pumpkin is gone" on Straw Sentinel; severity major; area verify, pipeline
- **Symptom:** the edit was not made; once built (stream E, `bbdbfec3`, `58c32eb6`, `e2618a8c`) the bot lost it, so the edit was refused.
- **Root cause:** the bot fought with `engageR 60` across the sealed wave room and left the target (`packages/verify/src/dynamic/bot.ts`).
- **Fix:** stream G, `c30eee85`: when a defend stage's target falling loses the game, the bot fights only within `GUARD_REACH` (5 tiles) of the target.
- **Check:** `packages/pipeline/src/revise/guard.test.ts` (two more tests behind `GEN_REVISE_GUARD=1` and `GEN_GUARD_BOT=1`).
- **Rule:** the bot that proves a game plays the way the game is lost, not only the way it is won.
- **Round C:** confirming round (an edit on the live site).

### #36: an accusation could name only four of the suspects (wave 4)

- **Seen in:** round A, the hotel mystery; severity blocker; area pipeline
- **Symptom:** with six guests two could not be accused, and the list told the player who was innocent.
- **Root cause:** the accusation compile built listed four names at most.
- **Fix:** stream L, `4307738a`: more than four suspects are asked in pages of three names and "Someone else". Owed: a model-written accusation that names only some of the cast is left as written.
- **Check:** `packages/pipeline/src/compile/hotel-b.test.ts`, "the final choice is offered in the Dining Room, the right name passes it and wrong names lose"; `packages/pipeline/src/compile/questioning.test.ts`.
- **Rule:** a choice that decides the game offers every answer the story allows.
- **Round C:** open (fixed in part).

### #170: the no-fighting hotel mystery could not be proved (wave 4)

- **Seen in:** round B, Pearls in the Snow; severity blocker; area pipeline, verify
- **Symptom:** the build failed.
- **Root cause:** four causes: the bot took the first push block of a place for any plate; a mid-quest choice nothing set; conversations nobody owned (one of them the accusation); the bot circling in a conversation that leads back to its own questions. One cause left (stream L's table).
- **Fix:** stream L, `0be01870` (bot), `7096f834` (compile).
- **Check:** `packages/pipeline/src/compile/hotel-b.test.ts`, "the Guest Wing has two block-and-plate puzzles, and the bot solves each with its own block: every playtest wins on the recorded seed"; `packages/pipeline/src/compile/orphans.test.ts`.
- **Rule:** every conversation has an owner the player can reach, and every choice a stage waits for is set by something.
- **Round C:** confirming round (17 Dec).

### #220, #221: the roguelite has one world and no choice after a room (wave 4)

- **Seen in:** round C, `paper-fox` (Fox Fold); severity major; area spec, worldgen, sim, pipeline
- **Symptom:** every run was the same world; the text promised a choice after every room and gave one per level.
- **Root cause:** a game had one built world and no signal for a cleared room.
- **Fix:** stream L: three run worlds per new roguelite of chambers (`meta.runs`, additive; `9363a473`, `b1acc7ac`, `efc184a5`, `c1f51fe6`), each played whole by the bot, "Play again" starting the next; and `room_cleared` (`SIM_ROOM_CLEARED = 3`, `2b7b2896`) offering the choice of three when a room that shut its doors is cleared. Owed: other layouts get no run worlds; the run counter does not survive a reload; a room that never shuts gives no choice.
- **Check:** `packages/spec/src/runs.test.ts`, `packages/worldgen/src/runs.test.ts`, `packages/verify/src/dynamic/runs.test.ts`, `packages/pipeline/src/compile/runs.test.ts`; `packages/sim/src/room-cleared.test.ts`, `packages/pipeline/src/compile/rooms.test.ts`, `packages/pipeline/src/text/loops.test.ts`.
- **Rule:** text promises a run or a reward rhythm only when the engine builds it, and the bot plays every world that ships.
- **Round C:** confirming round (17 Dec).

### #131, #162: two vehicle rules held back until a simulation version (wave 4)

- **Seen in:** round A and B open worlds (a truck no faster than running; a person by the mount taking E); severity minor; area sim
- **Symptom:** see each issue.
- **Root cause:** both rules change how stored games play; switched on for every game they tipped bot missions in the replay gate, so they waited off (`VEHICLE.minOverSprint`, and the interact order).
- **Fix:** stream C, `93382535`: `SIM_DRIVE_FLOOR = 3` (`driveFloor`, `open/vehicles/top.ts`) and `SIM_STEP_VEHICLE = 3` (`otherInteractCloser`, `open/vehicles/player.ts`); also `SIM_DOOR_CLEAR` and `SIM_BOSS_CALM`. The regional talk spacing (#139) failed the replay bar (Fox Fold passes at 2 and fails at 3) and stays off.
- **Check:** `packages/sim/src/open/vehicles/floor.test.ts`, `packages/sim/src/open/vehicles/enter.test.ts`, "#162, simulation version 3"; `pnpm --filter @gen/pipeline exec tsx scripts/replay.ts docs/study/*/bundles --sim 3` (19 of 20 verdicts identical to version 2).
- **Rule:** a rule that changes how a stored game plays is read from the game's version, never from a global switch.
- **Round C:** confirming round (17 Dec).

### #51, #100: the difficulty asked for did not reach the balance pass or the sheet (wave 4)

- **Seen in:** round A and B (a tough game played gentle; a "No fighting" story shipped as standard); severity major, minor; area verify, design
- **Symptom:** see each issue.
- **Root cause:** the mid bot's balance kept one target window for every difficulty, so its easing and raising pulled a tough game back to standard; the sheet's difficulty started on the prompt's reading or on standard, ignoring the sheet's own other answers.
- **Fix:** stream G, `d4036cb9` (`BALANCE_WINDOW` in `@gen/spec` tuning, additive; standard is the old `TARGETS`) and `291cfece` (the sheet starts on what the other answers imply: No fighting or a cosy tone is relaxed, a tense tone is tough).
- **Check:** `packages/verify/src/dynamic/difficulty-window.test.ts`; `packages/design/src/onboarding.test.ts`.
- **Rule:** every pass that moves a number reads the difficulty the creator chose.
- **Round C:** confirming round (17 Dec).

### #173, #176, #146, #55, #57: the picker ignored the game's own subject and slots the renderer asks for (wave 4)

- **Seen in:** rounds B and C (a burnt car for a hover-bike, an aviator for a girl librarian, a station of red brick, a mole for a well-digger); severity major, minor; area assets
- **Symptom:** see each issue.
- **Root cause:** the renderers look up `vehicle:_wreck_hover`, `_wreck_boat`, `_wreck_cart` but the picker never resolved them; hero art of the game's own subject did not rank first; a station was not science fiction for its places, people and vehicles; a look naming a man or a woman but no creature could take animal art.
- **Fix:** stream I, `cd445e6e` (#173), `30386839` (#176, #55, #57), `ba0bca43` (#146, and the final boss reaches the picture queue for #61). A remainder of #55 and #57 is listed in stream I's table.
- **Check:** `packages/pipeline/src/assets/study-c.test.ts`, "#173", "the hero is of the game's own subject", "#146 again".
- **Rule:** every slot a renderer reads is resolved by the picker, and the game's own subject outranks a shared word.
- **Round C:** confirming round (17 Dec).

### #190, #191, #192, #200, #266: edits judged and answered from what was asked (wave 4)

- **Seen in:** rounds B and C, edits on the live site; severity major, minor; area pipeline
- **Symptom:** additions refused on a game the ladder had changed; settings the game lacks answered as made; a failed playtest ended the edit; a request part not made read as made; a refusal decided only after paid model work.
- **Root cause:** the edit path judged the request against the published game as a whole, not part by part, and kept no list of what a game has no setting for.
- **Fix:** stream E: `2d230891` (`keep.ts`), `3be9cae6` (`dials.ts`), `8d259a03`, `48bd77aa`, `dae78860` (`again.ts`: one more rewrite told what the playtest found), `91017e22`, `cf778bf4` (`asked.ts`: each part judged; "Not done: ..." first), `417dda97` (`capabilities.ts`, read by the reader and by code). Owed: the second attempt of #192 has passed only with fake models; #266 still rebuilds a rename the published text already carries.
- **Check:** `packages/pipeline/src/revise/keep.test.ts`, `packages/pipeline/src/revise/bundles.test.ts`, `packages/pipeline/src/revise/dials.test.ts`, `packages/pipeline/src/revise/again.test.ts`, `packages/pipeline/src/revise/settle.test.ts`, `packages/pipeline/src/revise/asked.test.ts`, `packages/pipeline/src/revise/capabilities.test.ts`.
- **Rule:** an edit says exactly which parts were made, and a request the words already show is impossible is answered before any model work.
- **Round C:** confirming round (an edit on the live site).

### #171, #185: what the creator is told when a check cannot run or a game cannot be proved (wave 4)

- **Seen in:** rounds B and C (`last-ferry`'s failed job; a visual check skipped without a word); severity major, minor; area server, web
- **Symptom:** the failure sentence did not say what to try; a skipped visual check was not shown.
- **Root cause:** `creatorReason` passed on the ladder's sentence with no advice, and an unproven failure with no sentence of its own took the crash sentence; the job kept no record of whether the visual check ran.
- **Fix:** stream F, `eae1eaaf` (advice, never cut off) and `fd2ef49f` (`visualCheck: { ran, skipped? }`, additive in `@gen/spec`; the page's line under "How it looks").
- **Check:** `packages/server/src/jobs/failure.test.ts`, `packages/server/src/jobs/record.test.ts`, `packages/server/src/shots.test.ts`, `apps/web/lib/notes.test.ts`.
- **Rule:** every ending of a job tells the creator what happened and what to try, and every check that did not run says so.
- **Round C:** confirming round (17 Dec).

### #208, #239, #252, #193: what the player sees at a fight's start, on a mount, at the first frame, behind a sign (wave 4)

- **Seen in:** rounds A to C; severity minor, polish; area runtime
- **Symptom:** a boss's first line never shown; a steering wheel on a horse in first person; the chase camera's first frame a sliver of the hero; a sign drawn over the player.
- **Root cause:** the HUD showed boss lines only on phase changes; the first-person seat view had one kind (a car); the chase rig started unsettled on its first frame and after an area change; a sign was drawn over every body nearer the camera.
- **Fix:** stream C `960894c5` (`ui/notices.ts`); stream B `51dd06e8` (`seatView(kind)`, `render3d/viewmodel.ts`), `444d34bf` (`render3d/open/rig.ts`), `27f2bd30` (signs).
- **Check:** `packages/runtime/src/ui/notices.test.ts`, "#208"; the seat view unit test over every vehicle kind; the rig's unit tests and `scripts/chase-first-frame.mjs` (8 of 12 doors fail before, 0 after); `scripts/sign-body-shots.mjs`.
- **Rule:** what is drawn for a vehicle or a fight follows its own kind and its first frame, not a default.
- **Round C:** confirming round (17 Dec).

### #169 (round D): shrines that asked for the chime they were about to give

- **Seen in:** round D, `sky-shepherd` (Woolwind), job `cycx6j8nz4pvrxsd`: failed after eight full runs; the same prompt failed in rounds A and B for other causes.
- **Symptom:** "Use the Clover Shrine Bell: no progress for 60s" on four story missions in turn; the ladder cut one per full run and the runs were spent.
- **Root cause:** the shrine bells were objects of type `altar` with the Shrine Chime as their item, and only the stages that use them handed a chime over. An altar takes its item (it is used only while the player holds one), so each shrine needed what it gave. The static solver lets an altar be used without its item, so no check named the stages. Second cause of the failure: the ladder took single steps until its clock was spent and never played the sure path, the one step that cuts every unproven mission at once.
- **Fix:** stream K, `204dbb91`. Compile `compile/open/altars.ts` (`settleGivingAltars`): an altar whose item nothing else hands out asks for nothing and its stage hands the item over (one no stage names becomes a chest). `sureReserve` in `stages/repair.ts`: the ladder goes to the sure path while two full runs no longer fit in the time left.
- **Check:** `packages/pipeline/src/compile/open/altars.test.ts` (the bot cannot finish the mission as written, finishes it once settled); `packages/pipeline/src/stages/sure-reserve.test.ts`. On the record's authored sections the ladder ends ok with no mission cut in 4 full runs (before: 9 runs, four missions cut).
- **Rule:** an object that takes an item is never the only source of that item; and a ladder always keeps the time for its last, widest step.
- **Lead's review (17 Dec):** three things found reading the fix before the merge. The rule ran before `settleMissionItems`, and that rule counted an altar's own item as a source of it: "collect the offering, then use the altar" with no source for the offering got nothing put down, and the new rule then freed the altar and handed the offering over after the stage that had to collect it. Now `itemSources` (`compile/open/missions.ts`) does not count what an altar takes, the offering is put down for the collect stage, and the altar rule runs after it and leaves that altar alone. What a character hands over in talk, and what animals give, are sources too (`handedOut`, the `also` list). Tests in `altars.test.ts`.

### #278: a failure sentence cut off in the middle ("...a game that cannot Try again, or ask for...")

- **Seen in:** round D, `lagoon-cup` (failed), job `m4ayf6yi2uset2d2`; severity minor; area pipeline and server
- **Symptom:** with three missions named, the creator's sentence ended "...instead of publishing a game that cannot Try again, or ask for a smaller world or a shorter story."
- **Root cause:** the open-world ladder's sentence (`openFailureReason`) names up to three missions with a reason each and had no length of its own; the server keeps the advice whole and cut the reason to what was left of 400 characters, at whatever character that was (`reason.slice(0, 400 - advice.length)`, #171's fix).
- **Fix:** the lead, 17 Dec. `openFailureReason` (`stages/open-ladder.ts`) drops missions from the end and counts them ("... and 2 more missions playable, so we stopped ...") until the sentence is within `OPEN_REASON_MAX`. Behind it, `fitReason` (`packages/server/src/jobs/failure.ts`) keeps the whole sentences that fit, and for one sentence longer than the room its words up to the room and "...", never half a sentence without a mark or half a word.
- **Check:** `open-converge.test.ts` ("the sentence for the creator fits its line"); `failure.test.ts` (the job's own sentence: no "cannot Try again", the advice whole, at most 400 characters).
- **Rule:** text for the creator is shortened where it is written, by leaving things out and saying how many; a cut by character count is only a guard, and a guard cuts at a sentence or a word.

### #287: a one-life run ended by a common foe read "The Deep Warden crushed you" (#134 again)

- **Seen in:** round D, `flooded-mine` ("Sump Light", one life), simulation version 3; severity minor; area sim (the guide's death card)
- **Symptom:** a Drowned Miner's lunge ended the run in a room of the boss's region, two rooms before the boss; the card named the boss, never met, and gave advice about its leaps.
- **Root cause:** the death card keeps the model's lose text "where it is true", and the rule for that was: a fall to the boss the text names, or any fall in that boss's region (`loseTextFits` in `packages/sim/src/guide/death.ts`, issue #5). A region holds rooms before its boss, so the second half was true only once the fight had begun. #134's fix (`19f4e48f`) corrected the card's heading and left this rule.
- **Fix:** the lead, 17 Dec. In the boss's region the lose text is used only while that boss's fight is on (the boss is there, alive and no longer dormant); before that, and for a boss not yet there, the card names what knocked the player down and where, as it does everywhere else. Text only: nothing in how a game plays changes, so no simulation version.
- **Check:** `packages/sim/src/guide/death.test.ts` ("before the boss is met, a fall in its region names what knocked the player down", with the boss absent and with it dormant, on a one-life game through to the end card; "keeps the model's lose text ... while that boss's fight is on").
- **Rule:** a line that names a cause is shown only when the simulation saw that cause; "in the same place" is not the same as "by".

### #271: an easier boss ended "could not reach the end" on a game proved minutes before (wave 5)

- **Seen in:** round D, `hive-wardens` (Sting Operation), the edit "Make the Hornet Queen a little easier."; severity major; area verify, pipeline
- **Symptom:** the simplest edit there is ended "The new version could not be finished by our playtest: it could not reach the end." on a tough game whose build had just beaten that boss.
- **Root cause:** verification replays each main-quest stage from where it begins (`inject.quest_stage`) against the boss as written, at full health, because the balance pass has not run yet, and gave a boss-defeat stage the flat 150 s of any stage. The build had eased this boss to x0.4 health. The edit weakened her attacks, the playthrough reached her a little differently, and the invulnerable replay at full health ran a few seconds past 150 s (it passes at 200 s). The edit's proof and the build's proof were the same check on either side of its cap. It is not tied to simulation version 3: any change that moves a long boss fight by seconds could cross it, in an edit or in a new build.
- **Fix:** stream E, `22095d9f`: a stage that ends with a boss down gets the boss checks' time on top (`stageCap`, `packages/verify/src/dynamic/inject.ts`). An edit that asks for nothing harder also starts its tuning from the published multipliers (verify's `keep`, `packages/pipeline/src/revise/direct.ts`), so what the build eased stays eased while the edit is proved.
- **Check:** `packages/pipeline/src/revise/easier.test.ts` (the stored bundle, the real verification: the weakened boss verifies clean and the request publishes with no number above the published one), `packages/verify/src/dynamic/inject-cap.test.ts`.
- **Rule:** a check that asks whether a step can be finished is never a race against a cap sized for a different fight, and an edit is proved from the numbers the published game plays with.
- **Round D:** replayed locally on the kept bundle: published in 8.5 s. Owed: the same edit on the live site.

### #264: "add a shopkeeper who sells a stronger claw" refused for changing what was not asked (wave 5)

- **Seen in:** rounds C and D, `tide-knight` (Shellbound, version 3); severity major; area pipeline
- **Symptom:** "The new version also changed parts of the game you did not ask about, so we did not publish it." The same kind of edit on another game worked.
- **Root cause:** two faults. (1) Shellbound misses one line of its own brief's checklist (a goal about delivering the lanterns). The build of any section edit spent a model repair round on that design goal, and the round changed a step of the main quest. (2) When the rewrite let the village's existing shopkeeper sell the claw and say so, the new lines of his own dialogue counted as a change to missions.
- **Fix:** stream E, `75303c90`: proved as a revision (`Sections.revision`), a checklist miss alone starts no model repair round (`stages/repair.ts`); the check of what was asked is told who sells what, and a verdict about what is "shown" is no verdict (`revise/asked.ts`). `05efcfb2`: a character whose record the edit changed inside its areas brings its own dialogue along (`revise/confine.ts`).
- **Check:** `packages/pipeline/src/revise/shopkeeper.test.ts` (the stored bundle, the real verification; fails with a `repair_skeleton` call when the rule is off), `packages/pipeline/src/revise/confine.test.ts`.
- **Rule:** an edit repairs only what the edit broke; a published game's own unmet design goals are not the creator's request.
- **Round D:** replayed locally on the kept bundle three times after the fixes: published each time (a new shopkeeper, a claw to buy). Owed: the same edit on the live site.

## Round D (17 December 2026)

### #267: a job stopped by a slow writing model is told as "Something went wrong", after measuring twice

- **Seen in:** round D, `moon-rover` (Savant open world), job `r26jr84v35674ejh`: 187 s, then the generic failure sentence.
- **Symptom:** SubQ answered at 17 to 29 tokens a second. The pace check stopped the job before spending, with a sentence written for the creator, and the creator never saw it.
- **Root cause:** two. (1) The stop was a `PipelineError` with a message only; the server shows a failure's own sentence only for errors that carry a known `detail.code`, and classed this one `internal`. (2) The server's plan phase treats every failed plan as "build without a plan", so the build phase ran the same 90 s measurement again and stopped the same way.
- **Fix:** `slowFail()` in `packages/pipeline/src/stages/pace-plan.ts` puts `detail.code = "pace.slow_model"` and the sentence on the error; `packages/server/src/jobs/failure.ts` tells that sentence (`REASONED_CODES`) and classes the stop as `timeout`; `planPhase` in `packages/server/src/jobs/run.ts` ends the job on it (`isPaceStop`).
- **Check:** `pace-plan.test.ts` (the error carries code and sentence), `failure.test.ts` (told, classed, not confused with other errors), `review.test.ts` (the job fails in the plan phase with the sentence and the build is never started).
- **Rule:** a stop the engine takes on purpose carries a code and a sentence for the creator; a new one is added to `REASONED_CODES` with a test, or the creator reads "Something went wrong".

### #270: "there is no a race track with laps and a starting grid"

- **Seen in:** round D, `lagoon-cup`, the idea page's notice for a kind of game that cannot be made.
- **Root cause:** the notice put "there is no" before each kind's phrase; three of the eight phrases bring an article and two are plural.
- **Fix:** `packages/pipeline/src/stages/unsupported.ts`: "that takes <phrase>, which this engine does not have", in the notice, the question's help line and the note to the model.
- **Check:** `unsupported.test.ts` builds the notice for every kind in the list and refuses "no a" and "no an".
- **Rule:** a sentence built around a list of phrases is tested with every phrase of the list.


## Round D (confirming round, 17 Dec 2026)

### #268: a boat-racing world on a land map could not be proved (lagoon-cup)

- **Seen in:** `lagoon-cup` ("Bellwater Wake"), round D, job `m4ayf6yi2uset2d2`; severity blocker; area pipeline (compile)
- **Symptom:** a city sandbox in a canal town where every vehicle was a boat failed after ten full runs of the ladder: missions stuck, a timed sail and the finale's race lost on time, two races over within 5 s, and "the way from Sunbar Lagoon is blocked" after every gate was opened.
- **Root cause:** two causes. (1) Only an islands map lays waterways between districts (`islands.ts` in @gen/worldgen); on a land map water is terrain inside a district, and the sim lays race rings and measures a stage's clock along the road graph, streets included (`roadPath`, `stageTimer` in @gen/sim `open/missions/`). The bot left the boat it was given, took a car from the street and ran out of a clock measured for the boat racer's speed, or could not reach rings at all. Nothing in compile or verify asked whether the player's rides could travel the map they were on. (2) Sunbar Lagoon, where the finale's races were, was joined only to the dungeon "The Great Lock", whose one door the generator builds in Copper Reach (`specialDoorWays`); a connection from any other district builds nothing and a district with no district neighbour is sealed along its whole border, so no way led into it. No check flags a district no way leads into; the ladder's open rung opens gates, which were not the problem.
- **Fix:** stream K, branch `openworld-k-w5-boats`. Compile (`compile/open/boats.ts` `settleBoatRides`): a city-family world on a land map whose starting ride, or a ride a stage hands over, is a boat moves those rides to a land vehicle of the game's own (neither the law's nor a mission's target; a runabout when it has none), a drive that asked for a boat takes any ride, the boats stay as harbour extras and the creator reads why; islands maps and worlds with a crossing that asks for a boat are untouched. Compile (`compile/open/behind.ts` `settleDistrictsBehind`): a district reached only through a special region gets a crossing to the district that holds the region's door, gated as the way in was. Compile only; stored games are unchanged.
- **Check:** `packages/pipeline/src/compile/open/boats.test.ts` (the city reference game with its player rides turned into boats: the bot loses the race on time in the boat world and wins it once compile moved the rides to land; reference worlds untouched); `packages/pipeline/src/compile/open/behind.test.ts` (Cinder Yards joined only to the Nightjar Tower: a walk from the start with every door open never reaches it before, and does after; both reference worlds untouched). On the record's sections the ladder replay (`packages/pipeline/scripts/replay.ts --ladder --budget 300000`) ends `ok` in 5 full runs (it failed after 8 before).
- **Rule:** a mission's ride can travel the map it is on, and every district has a way in over open ground.
- **Lead's review (17 Dec):** the fix lines were build log lines (`open world: ...`, with ids) and the creator's list of changes shows only lines that open with one of `CREATOR_LINES` (`stages/repair.ts`), so a creator who asked for boats would have got missions on a land ride without a word. `BOAT_LINE` is now one of them: "The story missions are driven on land: this engine cannot yet race or time a boat between districts, so the missions use the <ride> instead. The boats stay in the harbours." (`boats.test.ts`). This is a stopgap that the creator is told about, not what was asked for: boats raced and timed on water need a simulation rule behind a later simulation version.
- **Rule (added):** a repair that changes what the request asked for by name has a plain sentence in `CREATOR_LINES` and a test that the sentence is emitted; a line that opens with `open world:` is for the log only.

### #269: the finale coming home left races from a place to itself

- **Seen in:** `lagoon-cup`, round D, job `m4ayf6yi2uset2d2`; severity major; area pipeline (open ladder)
- **Symptom:** the failure sentence named the finale's step "Race from Cup Buoy to Sandbar Light" as one that can never be done.
- **Root cause:** the ladder's last rung (`finaleHome` in `stages/open-ladder.ts`) moved every finale target in a far district to one landmark of the start district, both ends of each race with them; each race then started and ended at Race Office and the static check refused it (`open.stage_invalid`, "races from race_office to itself"). No rung looked at stages that need two different places, and nothing ran after the last rung.
- **Fix:** stream K, branch `openworld-k-w5-boats`. The ladder's `finish` (run by every rung) calls `settleSamePlace`: a race whose start and finish are one place becomes a drive there with no clock, or is dropped (`dropStage`) when the player is already there as it begins; a mission whose race became a drive stops saying "race" (`raceWords`), since the rung may be the ladder's last.
- **Check:** `packages/pipeline/src/stages/open-ladder.test.ts`, "the finale coming home never leaves a race from a place to itself (#269)" (the city finale with two races copied from the harbor sprint: no same-place race, no `open.stage_invalid`, no `open.race_not_raced` after the rung).
- **Rule:** no rung of the ladder leaves a stage whose start and end are the same place.

### #272: a mystery published without its accusation (wave 5)

- **Seen in:** round D, "Pearls in the Snow" (job `fx7w5pie23aahq3h`); severity blocker; area pipeline
- **Symptom:** the game is won by walking to the Long Table in under three minutes; the owner's accusation offers four names, none the culprit, every one "wrong"; the "right" line cannot be reached; the win text says "You accused Nell Ashby".
- **Root cause:** two faults in compile. The model wrote the accusation with six choices and `normDialogue` kept the first four without a word, cutting the culprit. And the passes that make an accusation a gated step (`buildAccusation`, `questionBeforeAccusing`) act only on a quest whose last stage is a `choice`; the skeleton's quest ended on a `reach`, so the accusation written in a conversation stayed outside the quest. Verify saw a quest that can be finished and passed it on the first run; no check read an ending for an act the game lacks.
- **Fix:** stream L, wave 5: `pageChoices` in `packages/pipeline/src/compile/compile.ts` (more than four choices are asked in pages, none is cut); `packages/pipeline/src/compile/adopt.ts` (`adoptAccusation`: a question that names the cast becomes the quest's last stage, one name right, the others lose, opened by the steps before it; options without the culprit are rebuilt, and with no sign of who is right the build is blocked by `quest.choice_flag_unset`); `text.ending_act` in `packages/verify/src/text.ts` with its repair in `packages/pipeline/src/text/templates.ts`.
- **Check:** `packages/pipeline/src/compile/hotel-heron.test.ts` (the recorded sections: six names, the accusation last, six guests questioned, every playtest won; the published shape rebuilt or blocked; the published endings found and mended); `packages/verify/src/dynamic/accusation-endings.test.ts` (the bot plays both endings); `packages/verify/src/mutations.test.ts` ("a win text that says the player accused someone").
- **Rule:** compile never drops an option a model wrote without saying so, and what a game's text says the player did is a step of the game.
- **Round D:** found in the confirming round (17 Dec); not yet confirmed on a live build.
- **Lead's review (17 Dec):** one of the stream's open points was that the guide's line for a choice step names the option to pick ('choose "Accuse Nell Ashby"'), which would have told the player the culprit as soon as the accusation became a step. The guide already said "make your choice" when more than one answer passes the step; it now says the same when another answer to the question loses the game, on the same page or another page of it (`otherAnswerLoses` in `packages/sim/src/guide/plan.ts`, test in `guide.test.ts`). Text only; the test player picks its answer from the solver's path, not from the guide. Applies to stored games too: a published game whose final choice has a losing answer no longer has its answer in the guide.
- **Rule (added):** the guide tells the player where a decision is made, never which answer to give, when an answer can lose the game.

### #279: the first stage gathers Scrap from Scrap Heaps no tool can mine (last-ferry)

- **Seen in:** `last-ferry` ("Last Ferry Out"), round D; severity major; area pipeline (compile of survival recipes and tools), verify
- **Symptom:** "Gather 6 Scrap from Scrap Heaps": the heaps need a pick of tier 1 and the game has no pick but the Crowbar (tier 2, Scrap at a Workbench made of Scrap). The recipe `r_wood_pick` makes Scrap, `r_barricade` makes Planks, and two cook recipes both make Roast Rat. A person following the recipes from bare hands cannot start; the bot passes by breaking the two radio boxes that hold Scrap.
- **Root cause:** #196's cause, not fixed then: a recipe's output that names no item fell back to the nearest item by name (`recipeOutput` in `packages/pipeline/src/compile/open/tables.ts`, `IdTable.resolve`), so a recipe written for a tool made another item, and the tool's first rung was gone. `settleToolTiers` mends a tier that is skipped, not a class with no tool at all. Nothing flagged it: `open.source_loop` asks whether the stage's item is in reach, not whether its block can be mined (a gather stage counts only what is mined), and its reach counts one-off sources as a supply, so the two radio boxes closed the Crowbar's chain as sets though they cannot pay the nine Scrap it costs.
- **Fix:** stream K, branch `openworld-k-w5b-recipes`. `planToolOutputs` (`compile/open/outputs.ts`, run by compile before the item ids are registered): a recipe whose output, or whose own id or name, has a tool of a class some block asks for as its head word makes that tool, minted at the lowest tier the class needs with a "Mines ..." line; `recipeOutput` takes an item named exactly, a block's placing item, or the same thing in other words ("Wooden Planks" is the Plank) and never the nearest name; a recipe whose output names nothing is dropped with a fix line; two known recipes making one item from the same inputs are one. `settleStageTools` (`compile/open/rungs.ts`, after `breakStageCycles`): a story gather stage whose blocks no tool the player can make by then mines has its lowest block lowered to the best tool of its class the player can make, or mined by hand. Verify: `open.stage_unmineable` (`packages/verify/src/open/mineable.ts`), a warning; of the 65 stored open worlds (smoke results and study bundles) only `last-ferry` has it.
- **Check:** `packages/pipeline/src/compile/open/outputs.test.ts` (the survival reference game authored without a tier 1 pick and with `r_wood_pick`'s output naming no item, or naming Stone: the recipe makes a Wood Pick of tier 1 and the bot wins the first mission; a pick made only of the rock's stone has the rock mined by hand); `packages/verify/src/open/mutations.test.ts`, "a stage gathers from rock no pick reaches without the rock's own stone".
- **Rule:** a recipe makes the item its words name or nothing; every block a story stage asks the player to mine can be mined with what a person starting from bare hands can make by then.
- **Republish:** re-verifying the published game does not change it: the new check is a warning and no stored settle reads it, and the recipe outputs are made in compile, which a re-verify does not run. An edit on the section path rebuilds the recipes, but the keeps put the stored recipes back unless the edit itself rewrites the crafting section. The game is mended by a new build of its prompt.

### #280: the guide looped "Make 2 Planks. A Scrap needs 2 Planks. You have 4." with no Scrap

- **Seen in:** `last-ferry`, round D, live Milestone 4 build; severity major; area sim (the guide's crafting plan)
- **Symptom:** after the two radio boxes were broken, the guide said "Make 2 Planks. A Scrap needs 2 Planks. You have 4." from 17:50 to 22:00 of game time; the player held 4 Planks and 0 Scrap, and a Plank costs a Scrap. The stage stayed at 0 of 6.
- **Root cause:** the guide's planner (`craftPlan` in `packages/sim/src/guide/open.ts`) works back through a recipe's inputs and stops a cycle with its visiting set, but when an input had no source it found (here Scrap, whose only other ways were a Hatchet made of Scrap and a recipe made of Planks) it fell through and named the craft anyway. The gather stage did the same with the tool: no way to the Hatchet, and it named the trees the player could not chop. The bot's planner had been mended for the same cycle (#217); the guide has its own.
- **Fix:** stream K, branch `openworld-k-w5b-guide`. `craftPlan` returns no step when a short input has no source, so `acquire` goes on to the item's next source (a block, a container, a shop, a mission, a foe that drops it); the gather guide (`gather` in `packages/sim/src/open/missions/describe.ts`) tries another source of the item itself when the tool cannot be had, and when there is none keeps the stage's own words with the reason "Fallen Street Trees need a Hatchet to mine." The change applies only where the old step was a craft whose input could not be had.
- **Check:** `packages/sim/src/guide/craft-cycle.test.ts` (this bundle's spec: with 4 Planks, 0 Scrap and the radio boxes gone the guide does not say "Make ... Planks"; with a Shambler in reach it names the foe; with Scrap in hand the Workbench craft is still named). It fails on the old planner with "Make 2 Planks. A Scrap needs 2 Planks. You have 4."
- **Rule:** the guide never names a step whose inputs the player cannot get; a source that is not found is no reason to name the craft.

### #281: "Escape Teague's Crew" and "Bring 3 Fuel Cans to Captain Odile" passed the tick they began

- **Seen in:** `last-ferry`, round D, live Milestone 4 build, simulation version 3; severity major; area verify and compile
- **Symptom:** Crane Nine's last stage spawned three gunmen and passed at once; the fuel delivery of "Decide Who Gets the Fuel" passed the moment it began for a player holding the cans, and its 3-minute clock never showed.
- **Root cause:** (1) an escape from a faction that is not the law passes once none of its members sees the player, and the fairness floor places what a stage sends out of the player's sight, so the crew the stage sends never saw the player (the wanted level's empty faction plays no part). (2) Talking to Captain Odile in the stage before hands over what a later deliver stage of the quest asks her for (`tryDeliver`'s early hand-ins), so the delivery was done when it began; the walk to her was the talk's walk, not a fault of the sim. The playtest reported both as `playtest.open_stage_unplayed` (replayed on the bundle: two warnings), but that code is a warning (since `5ccced74`), warnings do not block, and the ladder's `dropUnplayed` acts only on errors, so the build shipped.
- **Fix (partial):** stream K, branch `openworld-k-w5b-guide`. Compile (`talkThenDeliver` in `packages/pipeline/src/compile/open/met.ts`): a talk with someone directly followed by a delivery to the same person (no choice in their dialogue) of items collected before is dropped, so the delivery is the walk and the conversation and its clock counts the walk. No simulation change. **Not fixed:** the escape. Made a fight with the crew it sends, or a run home, the rebuild of this game (`replay.ts --ladder` on the bundle) got "Free Dani at Teague's Warehouse" stuck in Spill Yards on the play seed and the ladder failed, where the unchanged build passes first time; the cause of that stuck run is not established. Nor was the warning made blocking for new games: tried (`blockUnplayed`, reverted), the ladder's drop of the two stages left "Decide Who Gets the Fuel" stuck and the rebuild failed the same way.
- **Check:** `packages/pipeline/src/compile/open/met.test.ts` (this bundle: the fuel quest loses the talk with Odile and keeps the timed delivery and its Ferry Ticket; a delivery of items still to be found keeps its talk; the escape is left as written). The ladder replay of the bundle passes first time with the change, as before it. The replay gate's line for `last-ferry.json` is unchanged.
- **Rule:** a check written to stop a shape stops the build it was written for, or the shape is settled where it is certain (compile); a warning that nothing acts on is a note.

### #273: three of four heroes drawn against their looks (an inspector as a line cook, a beekeeper as an archer, a human miner as a dwarf)

- **Seen in:** hotel-heron ("Pearls in the Snow"), hive-wardens ("Sting Operation"), flooded-mine ("Sump Light"), round D on the Milestone 4 build; severity major; area assets (the picker), stream I
- **Symptom:** Inspector Wren, "slim woman, long grey wool coat, red scarf, flat cap, holding a brass magnifying glass", was `chr_line_cook` while the library holds `chr_detective`; Tansy in a "white beekeeper suit, mesh veil hat" was `chr_ranger_girl`, a hooded archer; a "Stocky human miner" was `chr_dwarf_miner`; the hotel's owner in plum velvet was a washerwoman. No picture was made for any of them.
- **Root cause:** the kind check held a person to species and sex only, so any person fitted any person and a shared garment or colour word decided (the cook's "woman, red neckerchief, hat" scored 4.5 against the Detective's "long coat, hat, magnifying glass" at 4.0). The trade was read from the look's first phrase only ("slim woman", "tiny round girl" name none), the title "Inspector" only against asset names, and the subject rule of #176 reads the title and tagline only. Nothing read "human" against "dwarf". Because each pick scored above the poor line and carried the `hero` role, none was flagged, and the image queue takes only flagged slots: the hero, first in its order, was never in it (Sting Operation made six sprites and none for its hero).
- **Fix:** `f05ad6f9` and the commit after it (same message head, "story role") on `claude/dazzling-turing-xmvez6-art`. One trade table (`packages/pipeline/src/assets/trade.ts`, moved from `visuals/trade.ts`), read over the whole look and a title, with the tools and clothes of a trade. For the hero and named characters who are people (`assets/kind.ts`): art of the look's trade ranks first; art of another trade is not the kind; a hero whose trade no art shows is a flagged stand-in, first in the image queue. A look that states its folk is not drawn by another (`assets/figure.ts`). A named character's story role is not read as its look (`SlotNeed.look`). When the hero ships as a stand-in the job's notes say so (`standInLine`, `visuals/act.ts`).
- **Check:** `packages/pipeline/src/assets/study-d.test.ts` on the stored round D specs: the stored picks are the three wrong ones; hotel-heron's hero resolves to `chr_detective` and the cook is not on the shortlist; the beekeeper and the human miner are flagged `wrong_kind`, their stand-ins show no other trade, and `spendQueue` puts the hero first; a miner who is not said to be human is still the Dwarf Miner; the stand-in line carries the reason and why no picture was made; last-ferry's hero stays.
- **Rule:** what a look says a person does (its trade, by word or by tool) and what folk it is are part of the kind, like the species: art that shows another is refused before the text score is read, and a hero with no fitting art is flagged so its picture is made. A pick that is not flagged can never get a picture, so every way a hero can be wrong needs a flag.
- **Not covered:** no game was generated on the fix; the library still has no beekeeper and no human miner; looks that name no trade (an "elegant woman" drawn by a stable hand) are not caught; the edit that drew a peddler written as "she" with a man's sheet could not be replayed (its bundle is not stored). Detail and the table of stored heroes: `docs/feedback/streams/i-wave5.md`.

### #289: what a made shop edit held: a wrong place to buy, a rule for nobody, a weapon nothing gives, a wrong "Not done" (wave 5c)

- **Seen in:** the confirming run after Milestone 5, `tide-knight` (Shellbound) version 4, and one refusal on `hotel-heron` (Pearls in the Snow); severity major, minor; area pipeline
- **Symptom:** the item's text said "Buy it at Pip's Stall" while Barnaby sells it; a timer rule showed a shopkeeper's pitch for a character who does not exist; a weapon was added that nothing gives; the list said the stronger claw was not sold while an upgrade for it was; "The Tangle Eel: damage lower" read as part of the request; "naming the wrong guest loses" was refused as something the engine cannot do.
- **Root cause:** one rewrite, several parts, no join between them. The people part named the new shopkeeper Barnaby and the dialogue part wrote his talk for "dune_clawsmith": compile gave Barnaby a one-line greeting, and the rule for conversations nobody can open turned the other talk's first line into a timer rule because it set a flag, though only that talk read the flag. The wrong-source detector is certain only when a person is named as the one who hands a thing over, so a wrong place was a warning and shipped. Nothing removed a weapon the edit added and never used, and the judge of the request's parts saw that weapon and concluded the claw was not sold. The section path re-tunes fights and listed the result like any change. The capability list said a game is lost only by a fall or a time limit, which the engine's `lose` action contradicts.
- **Fix:** stream E, `2fdbc8f2` and the commit after it. Compile: a conversation written for a name nobody has goes to the one character without a conversation (`compile/compile.ts`); a line that only notes it was said makes no timer rule (`compile/orphans.ts`); a shopkeeper with no written line says what they sell. Revise: `mendSources` puts the game's true source sentence in the edit's own text (`revise/truth.ts`); a revision's builds leave out an added weapon nothing uses (`stages/repair.ts`); a part about something to buy is judged by code from who sells what (`revise/asked.ts`); `retuneLines` says a re-balance as what it is (`revise/run.ts`); the losing line is true to the engine (`revise/capabilities.ts`).
- **Check:** `packages/pipeline/src/revise/shop-made.test.ts` (versions 3 and 4 as stored: the faults are in version 4, each fix is tested at its cause, and the live rewrite replayed on version 3 publishes without them), `packages/pipeline/src/revise/capabilities.test.ts`.
- **Rule:** what an edit adds is joined up before it ships: one character per conversation, a true place for every thing to buy, nothing added that nothing uses, and a verdict read from the game, not from a count of new things.
- **Round D:** replayed locally from version 3 with the stand-in models: published, one shopkeeper, no rule for nobody, no unused weapon, no "Not done". Owed: the same edit on the live site.

### Wave 5c: the test player paced at a wall beside a gate it had cut ("Free Dani at Teague's Warehouse", Last Ferry Out)

- **Seen in:** round D, `last-ferry`, three times in wave 5b whenever the chain's timing moved (an escape changed, a stage dropped, the Scrap Heap mined by hand): "take the mission from reno: no headway".
- **Symptom:** the bot stands in the Spill Yards and walks to and fro south of the border wall for a minute; a person walks through the cut in four seconds.
- **Root cause:** the bot's road router priced a road edge by the share of its length on solid ground in the built map. A street through a wall two tiles thick was under the threshold and counted as a clean road; the avenue through the Chained Gate the player had cut was over it and cost 25 times its length, because the cut is not in the built map. Every route between the two districts went through the standing wall, and the planner flipped between that route and the whole path its window found through the cut.
- **Fix:** stream K. `RoadMap.refreshLive` (`packages/verify/src/dynamic/open/roads.ts`): a wall that stands on an edge's line shuts it for a walker; an edge whose wall has been cut, on the line or up to three tiles beside it, is a way again. Read again when the world's blocks change (`nav.ts` `routeTo`).
- **Check:** `packages/verify/src/dynamic/open/roads.test.ts` (three tests; the first asserts the old route through the wall). The published game brought forward with the stored fixes passes full verification on its seed.
- **Rule:** a route planner reads the world as it is now, not as it was built; and a wall is a wall whatever share of a road it covers.

### #290: a whole game lost to "Find 2 hidden places" (a teleport into a district sealed behind a later mission)

- **Seen in:** a creator's job on the Milestone 5 build, 2026-12-17 (build record read through a log request, not stored); severity blocker for that job; area open-world repair, stream K
- **Symptom:** after eight full runs the job failed with two story missions stuck in one district; the creator's sentence named the place as "secret".
- **Root cause:** the model gated the only way into a district behind a late mission although earlier missions play there; a model repair round added teleports into it. The static search takes a teleport as a way in, the built world keeps the wall, so the player was carried in and locked in; "find 2 hidden places" then pointed at a stash outside. A `discover` step at count one had no simpler form, and the ladder had no rung left with time unused. A second fault in the local replay: the finale's hall was sealed behind the mission whose own choice is spoken inside it, because the seal rule read places from objective refs and a choice's ref is a flag.
- **Fix:** stream K. `open.teleport_into_seal` (`packages/verify/src/open/sealed-teleport.ts`) and its mend at compile and in the repair (`packages/pipeline/src/compile/open/sealed-teleport.ts`: the way opens when the mission carries the player across); `placesOf` in `packages/verify/src/open/finale.ts` counts a choice's speaker; `simplify` gives `discover` a last form and `goalWords` writes the target in the game's words (`packages/pipeline/src/stages/open-ladder.ts`); the ladder's missions get one more step after its last rungs (`stages/repair.ts`).
- **Check:** `compile/open/sealed-teleport.test.ts`, `stages/discover-step.test.ts`, the cases "a teleport into a district sealed until a later mission" and "a place where an earlier mission's choice is made" in `verify/src/open/mutations.test.ts`. The record's failing game with the mend: every mission and the finale won on the seed that failed.
- **Rule:** whatever the static search accepts as a way into a place must be a way out of it in the built world too; and a rule that asks where a mission happens reads every objective kind, also those whose ref is not a place.
- **Not covered:** the job was not run again (it needs the model); a teleport that fires inside a building's interior confused the bot in a probe and is not looked into. Detail: `docs/feedback/streams/k-wave5d.md`.


### #288: an edit published an accusation a switch passes (wave 5c)

- **Seen in:** round D, the edit of "Pearls in the Snow" published as version 2 (job `zazgrju3hutk55j6`); severity blocker; area pipeline
- **Symptom:** the owner offers four wrong names for ever; the page with the right name cannot be reached and reads "Find the Pass Key in the Hotel Lobby."; a switch "Accusation Stand" passes the last step without naming anyone, and the bots proved the game through it.
- **Root cause:** three. After #272 the stored game was no longer its own rebuild, and the edit's keeps put the stored first page back beside a new second page. The model, told the playtest could not finish, added a switch that sets the choice stage's flag, and verify held "a choice flag set, but not by a dialogue choice" only as a warning. The text pass took a second page's repeated question for a filler line and wrote the next step there.
- **Fix:** stream L, wave 5c: `packages/verify/src/naming.ts` (`accusation.bypass`, `accusation.pages`, errors); `sealAccusation` in `packages/pipeline/src/compile/adopt.ts`, run in compile and as a stored settle (`accusationFix` in `stages/repair.ts`; `revise/settle.ts` and `rebalance.ts` now read a regional game's settles); a question's later page is not `text.filler_line` (`packages/verify/src/text.ts`).
- **Check:** `packages/verify/src/naming.test.ts`; `packages/pipeline/src/compile/hotel-heron-v2.test.ts` (the published version refused as stored, mended without a model, won by both bots, not winnable without the right name).
- **Rule:** a step that waits on a choice is passed by that choice and by nothing else, and a rule that lets a game be proved around its own goal is an error, not a warning.
- **Round D:** found in the confirming round (17 Dec); the live game is unchanged until it is re-verified.

## Round F: promises

### #315: the choice to spare the boss is written, promised twice and never offered

- **Seen in:** round F, `ronin-bridge` (Red Maple Pass); severity major, blocker for the stream; area pipeline (with verify). The regional form of #40.
- **Symptom:** the plan and the boss's last line promise "spare me or end it"; the game is won on the last hit and no choice is shown.
- **Root cause:** three. Nothing opened the conversation `kuroda_fate`: `attachOrphans` knows conversations named for an object or a landmark, not for a boss. Two model stages named one choice differently: the rule reads `chose_spare`, the options set `kuroda_spared` and `kuroda_slain`, and the rule runs on the defeat, before any choice. The winning quest ends on the defeat, so the win fires in the same tick. Verify's `has_choice` counted every node with two options, shown or not.
- **Fix:** stream Promises. `packages/pipeline/src/compile/bosschoice.ts` (`joinChoiceFlags`, `settleBossChoice`, called in `compile.ts` before `attachOrphans`): the choice opens once the boss is defeated, a `choice` stage makes the win wait for it, either option passes the stage and wins with its own text, and the waiting rule runs after the choice. `packages/verify/src/opened.ts` (`reach`, moved from `compile/orphans.ts`, and `choiceNodes`) lists what the player can be shown, and `has_choice` in `checklist.ts` counts only that. The played probe (`packages/verify/src/dynamic/choices.ts`) takes two wins with different closing texts for two endings.
- **Check:** `packages/pipeline/src/compile/bosschoice.test.ts` (the stored bundle played through the simulation to the hit, both options, and won by the bots) and the `has_choice` cases in `packages/verify/src/checklist.test.ts`. Of 155 different stored specs, 96 promise a choice and four fail the new `has_choice`, each on a choice that cannot be shown: `ronin-bridge`, and in `packages/pipeline/smoke-results` the paper boat of `regional-check`, the boss rush of `reliability-a` and the frozen island of `open-c`.
- **Rule:** a promise is kept by what the player can reach, not by what the spec contains; and a win never fires while the choice that names its ending is still to be made.
- **Stored games:** a republish check mends a stored regional game whose checklist promises a choice nobody is shown (`bossChoiceFix` in `packages/pipeline/src/stages/repair.ts`, reached from `reverify`). `packages/pipeline/src/rebalance.endings.test.ts`: `ronin-bridge` passes with its published numbers and wins either way with its own text. The paper boat (a villager's confession), the boss rush (Keeper Tess's gift, which waits for a flag nothing sets) and the frozen island (an open world) are not a boss's choice in a regional game and stay as stored.
- **Not done:** an unopened choice named for a villager (the paper boat's `hazel_confess`) is not attached to that person. An unreachable choice stays a `checklist.fail`, told to the creator, and no new blocking code was added: a leftover that code cannot place would fail a job whose game is otherwise sound.

### #306: "Keep the painting" ends nothing; only the other answer finishes the game

- **Seen in:** museum-night ("The Lantern Girl"), round F; severity blocker; area pipeline
- **Symptom:** the prompt asks to keep the painting or give it away. "Keep" gets its answer line, then the game goes on and Curator Ines asks the same question again, for ever; only "Give" wins.
- **Root cause:** verify knew one kind of final choice, the accusation of #36. With the last stage on the flag both options set, `choice.decides_nothing` fired and its hint asked for wrong options that lose or no longer set the flag. For a question with no wrong answer that hint is the fault: the shipped stage waits on one option's own flag (that a repair round did this is inferred from `Job.changes` and the shipped spec, not read in a log). Nothing reported the result: the static check looked only at options that set the stage's flag, and the bot picks such an option.
- **Fix:** stream Promises: `packages/verify/src/choice-ends.ts` (`choiceKind`: a test, a fate on positive evidence only, else unclear; what each option leads to; the error `choice.option_no_end`), `packages/verify/src/choices.ts` and `packages/verify/src/dynamic/choices.ts` (a fate whose options end apart is sound; the hint asks for an ending per option), `packages/pipeline/src/compile/fates.ts` (every build gives each option the shared flag, its own flag and a `quest_done` rule with its own closing line), `packages/pipeline/src/compile/deciding.ts` (a fate's option never loses because the win text names the other one).
- **Check:** `packages/verify/src/choice-ends.test.ts` ("fails on the stored museum-night game"; the accusation cases of #36 stay errors), `packages/pipeline/src/compile/fates.test.ts` (in the sim "Keep" plays on as stored; mended, both answers win with different text; a rebuild of the stored sections is mended too; a quiz's wrong answer never becomes a win).
- **Rule:** every option a final choice offers ends the game or says why it does not; only a question with a right answer has wrong options.
- **Not done:** an answer that only gets a reply counts as a refusal, so a "Keep" that sets nothing is not reported. Open worlds are not covered (their endings are `open.ending_unreachable`, #40).
- **Stored games:** a republish check runs `mendFinalFate` on a stored regional game that has the error (`fateFix` in `packages/pipeline/src/stages/repair.ts`, reached from `reverify`). `packages/pipeline/src/rebalance.endings.test.ts`: `museum-night`, refused before, passes with its published numbers, and "Keep" and "Give" each win with their own text. The published game changes only when it is republished by name or edited by its creator.
- **Edits:** an edit of a stored regional game starts from the same mend (`settleStored` in `packages/pipeline/src/revise/settle.ts`, both paths of `runRevision`) and its change list says the ending was repaired. `packages/pipeline/src/revise/settle-regional.test.ts`: before, a rename of a character in `museum-night` was published with "Keep" still ending nothing; now both answers win, no number is harder, and `ronin-bridge` and `ramen-run` (#315) are mended the same way.

### #300: a cut quest leaves its "done" line as the first thing said

- **Seen in:** round F, "The Scribe and the Sun" (`pharaoh-tiles`); severity minor; area pipeline. The same shape (an unconditional start with others after it) stands in about 48 conversations of the 155 stored games, most of them open worlds that lost a mission.
- **Symptom:** at the first meeting Tia thanks the player for paint nobody asked for and tells them to use a Cat Bell they do not have; her real first lines and her choice can never appear.
- **Root cause:** `pruneOnce` answered every condition on a cut thing by removing the condition. A start that waited for "quest done" became unconditional and, standing first, hid the rest. The text pass then kept "Use the Cat Bell": it counted the gift as a source although the rule that gives it waits on a flag only her hidden lines set.
- **Fix:** stream Promises. `packages/pipeline/src/compile/cut-guards.ts`, called by `pruneDangling`: a condition that always holds now goes, and what waits on one that never can goes with it and the lines only it led to, unless the story waits on what that does. `livingSpec` (`packages/verify/src/living.ts`): what a regional game's player can bring about, used by `unkeptNames` and the text pass's `lostNames`.
- **Check:** `packages/pipeline/src/compile/cut-guards.test.ts` (the stored game with the quest put back and cut by the ladder's own step), `packages/verify/src/living.test.ts` (the stored game's Cat Bell lines are found by `text.promise_unkept`).
- **Rule:** a condition on something that was cut is worth what it says now, true or false; it is never simply dropped. A gift counts as a source only when the player can bring it about.
- **Not covered:** Tia still asks for the Blue Paint. The rule left from the cut quest takes it, but only looks at the moment the player agrees, so paint brought later is not taken.

### #302: seven scarabs or six

- **Seen in:** round F, "The Scribe and the Sun" (`pharaoh-tiles`); severity minor; area pipeline. Four more stored games quote another count in an item's own text, and eight in a stage line.
- **Symptom:** the title, the goal, the stage line, the Scarab's own text and the win text say 7; Senu and the tracker say 6; the world holds 9. The creator asked for seven and is not told.
- **Root cause:** two. Compile lowers every count above `MAX_REQUIRED_COPIES` (6), even when the written game places enough copies, and only the build log says so (the write-up blamed the ladder's `countFix`; that one leaves a line in the creator's changes, and this game's changes have none). And the text pass corrected quoted counts only in dialogue, quest descriptions and the intro.
- **Fix:** stream Promises. `compile/compile.ts` keeps an asked count the written game holds enough copies for, and otherwise says it to the creator (`compile/counts.ts`, listed in `CREATOR_LINES` of `stages/repair.ts`). `quotedCountHits` (`packages/verify/src/promises.ts`) reads the other texts too, and `fixQuotedCounts` (`packages/pipeline/src/text/final.ts`) now rewrites exactly what it finds.
- **Check:** `packages/pipeline/src/compile/counts.test.ts` (one number in every text of the stored game; seven asked and eight placed stays seven; nine asked and five placed is lowered and told); `text.count_mismatch` in `packages/verify/src/promises.test.ts`.
- **Rule:** a number the creator asked for is changed only when the game cannot hold it, and then it is said. A number in a text has one source, the stage that asks for it, and one reader for the check and the repair.

### #303: the last object can be used first, and the game then ends elsewhere

- **Seen in:** round F, "The Scribe and the Sun" (`pharaoh-tiles`); severity minor; area pipeline. `finale.early` fires on 11 of the 155 stored games.
- **Symptom:** the Golden Sun Disc lights with no scarab found; when the last scarab is picked up later the victory card appears at once, wherever the player is.
- **Root cause:** the disc itself never had a gate, only the ways to it did, and the ladder's `open` rung removes every gate that is not a boss's. An `activate` objective counts every use since the start of the game, so a use made early passes the last step the moment it begins.
- **Fix:** stream Promises. `packages/pipeline/src/compile/finale.ts` gives the altar or chest a new regional game ends on a flag gate, set when the step before is done, and a line where it stands ("The Golden Sun Disc does not work yet. Find the Golden Scarabs first."). `openFix` (`stages/fixes.ts`) and `openRegionsFix` (`stages/locks.ts`) leave that gate; `pruneDangling` puts it back or moves it when steps go. Stored games keep what they have.
- **Check:** `finale.early` (`packages/verify/src/finale.ts`, a warning); `packages/verify/src/finale.test.ts` plays the stored game (used at the start, accepted) and the same game with the gate (refused at the start, accepted at its step, won); `packages/pipeline/src/compile/finale.test.ts` for the settle and the rungs.
- **Rule:** the object a game ends on has its own condition; the ways to it may all be opened.
- **Not covered:** a switch and a torch ignore a gate in the simulation, so a game that ends on one is only warned about (4 of the 11); so is one whose altar an earlier step or a rule of the game needs (1 of the 11). An altar that is shut shows no prompt and no reason when the player presses Interact at it; the line above is said once, on reaching its landmark. Both, and an objective that counts only uses made while its step is active, are simulation rules for the next version.

### #297: a promise no check covers was passed without a word

- **Seen in:** round F, "The Scribe and the Sun" (`pharaoh-tiles`); severity major; area pipeline. 19 of the 146 stored games with a brief hold at least one such line.
- **Symptom:** "Each room teaches me one true fact about Egypt" was approved in the plan and never made; nothing on the finished page says so. The block and plate puzzles, cut by the ladder, are the same case.
- **Root cause:** the checklist holds both as `manual` lines; `evaluateItem` passed every manual line and nothing read it again. And "Light torches in the right order" was mapped to `has_ability light`, which proves only the light: the brief asked for "a machine check" per line and never said the check must prove the sentence. No stage was asked to write facts, so the one sign that came near was a hint for a puzzle ("This glyph means water").
- **Fix:** stream Promises.
  - Told: a manual line's result carries `unchecked` (`packages/verify/src/checklist.ts`; additive in `VerifyReport`), and `uncheckedLines` (`packages/pipeline/src/stages/promises.ts`, called in `finishResult`) lists them for the creator in one line. The brief's checklist rule (`prompts/stages.ts`) asks for a check that proves the whole sentence and a second, manual line for the rest; the request hashes in `elements/identity.test.ts` were recorded again for that sentence alone. The title card's image prompt refuses made-up writing and symbols paired like a lesson (`assets/resolve.ts`).
  - Written: `stages/teach.ts` reads the request and its subject from the prompt; the rules stage then writes one fact per region (`factsSchema`), and `compile/facts.ts` shows each on entering its region, in a rule no quest, person or puzzle carries. `text/facts.ts` leaves out a line that is not a plain statement about the subject; nothing rewords one.
  - Checked: the check kind `fact_per_region` (`packages/verify/src/facts.ts`; additive in `@gen/spec`) wants one fact in every region, and `factsLine` (`stages/promises.ts`) names the places without one to the creator.
- **Check:** `packages/pipeline/src/compile/facts.test.ts` (the stored game fails the new check; its rebuild with facts passes; a hint in a fact's place is left out and told), `packages/verify/src/facts.test.ts` (the simulation shows them), `packages/pipeline/src/stages/teach.test.ts`; `packages/pipeline/src/stages/unchecked.test.ts`; `packages/pipeline/src/assets/titlecard.test.ts`.
- **Rule:** a promise is kept, told as broken, or told as not checked; never passed in silence.
- **Not covered:** whether a fact is true. The writing stage is asked for well-known facts only, and the creator reads "Every fact about Egypt is true" among the lines not checked. A request with no subject ("teach me something in each room") stays a manual line, and a region added by a later edit gets no fact. Whether a check fits its sentence rests on the prompt; no code compares them.

### #294: asked moves and a deadline were replaced without a word

- **Seen in:** round F, "Rooftop Post" (`rooftop-post`); severity minor; area pipeline
- **Symptom:** the prompt asks to "sprint, wall jump, slide and swing over gaps" before the post office closes. The sheet has no notice, and the plan says "slide" for a dash and turns the swing into a glide.
- **Root cause:** `partialNotice` (`packages/pipeline/src/stages/unsupported.ts`) knew one kind of request, mysteries; nothing compared the moves a prompt names with `ABILITIES`, or a named deadline with the game's time limits.
- **Fix:** stream Promises. `MOVES` in `stages/unsupported.ts`: the moves the engine lacks, each with the closest abilities, offered only when the view has them; `movesNotice` joins the sheet's notice (`stages/intake.ts`) and `movesPreference` tells the brief (`run.ts`). `timeLimitLine` (`text/loops.ts`) tells the creator at the end when the prompt names a deadline and the game has no time limit.
- **Check:** `packages/pipeline/src/stages/unsupported.test.ts` ("moves the engine lacks are said before anything is spent"); `packages/pipeline/src/text/loops.test.ts` ("a deadline the prompt names").
- **Rule:** a move the vocabulary lacks is named before anything is spent, with what stands in for it; when an ability is added, its row leaves `MOVES`.
- **Not covered:** the plan itself does not state the time limit or its absence: the brief has no field for it, and only the finished game answers. When the intake model gives no answer, the sheet's own notice takes the place of this one.

### #94, seen again: two play times on one page

- **Seen in:** round F, "Red Maple Pass" (`ronin-bridge`); severity minor; area pipeline. Round C's kitchen-titans had the same.
- **Symptom:** "about 4 minutes for a first play" in the changes, "finished in about 6 minutes" in the playtest line.
- **Root cause:** `paceShort` scaled the mid bot's time by a fixed factor, while the playtest line gives the minutes the test player took (`HumanReport.minutes`).
- **Fix:** stream Promises. `packages/pipeline/src/stages/pace.ts` uses the test player's minutes when that player finished the game, for the number and for the decision to say it; the bot's scaled time stays for games that player did not finish.
- **Check:** `packages/pipeline/src/stages/pace.test.ts` ("one play time on the page").
- **Rule:** one quantity shown to the creator has one source.
- **Not covered:** the game is still shorter than asked.

### #61 (round F): pictures made for creatures the game then loses

- **Seen in:** round F, "The Scribe and the Sun" (`pharaoh-tiles`); severity minor; area pipeline. Of the 35 distinct stored bundles, 31 carry sprites made for them and 5 have one nobody sees (8 of 78 sprites): this game (3), museum-night (2), hotel-heron (1, in both its versions) and clockwork-mouse (1). All but the last are games without fighting.
- **Symptom:** the three pictures drawn for the game are the Dart Mask, the Watching Eye and the Date Snack, none of which is in play; the hero keeps a library librarian.
- **Root cause:** two ways to the same waste; which one this job took is not on record. The images are ordered from the preview, which is compiled as soon as the skeleton is written: when the brief's checklist (written alongside it) comes later, or only the sheet says "no fighting", its creatures are still placed. And a creature no region holds still scored 30 or more on screen (`assets/onscreen.ts`), over the floor for an image, so even a settled preview would have paid for it. The Date Snack was named only by the drops of those creatures and by a secret, whose `ref` the world ignores. The hero was not passed over: `job.visuals` records its pick as poor and its own image as asked for and failed, with those of the Golden Scarab, the Jackal Key and the Sun Keeper. The job counts 8 images, one for the card, three made and four more, which fits four calls cut by our own time limit (a refusal counts none); the log that would prove it was not kept.
- **Fix:** stream Promises. `artSpec` (`packages/pipeline/src/stages/promises.ts`, called in `run.ts`): the early pass reads the preview with the promise applied. `assets/onscreen.ts`: an enemy nothing places scores 0, its drops and a secret's ignored `ref` give nothing. `assets/placed.ts`, called by `finish.ts`: a picture the finished game does not show is reported (`visual.sprite_unseen`) and told to the creator. `assets/secondTry.ts`, used by `assets/resolve.ts`: the hero's image whose call got no answer (never a refusal) is asked for once more with the same prompt, inside the image allowance, the spend cap and the deadline.
- **Check:** `packages/pipeline/src/assets/secondTry.test.ts` (the second try, and every case without one) and `packages/pipeline/src/assets/placed.test.ts`: on the stored game neither the lost creatures nor the Date Snack is a candidate, a promise that arrives after the preview removes them before the first image, the hero is asked for first even when the match model calls its pick good, and the stored bundle's three pictures are all reported.
- **Rule:** images are spent on the game as it will ship, as far as code can know it, and what was made is compared with what shipped.
- **Not covered:** a regional game's hero whose call runs to its 70 s limit, which is probably what happened here: by this job's stage times the images started after a minute or more, so about 40 of the 170 s were left, less than one more call may take. With the allowance fully taken there is also no second try once every other image has started. What the ladder cuts after the images are made can still waste one; the creator is told.

### #320: the sign says "East: Maple Pass", the exit is north

- **Seen in:** round F, "Red Maple Pass" (`ronin-bridge`); severity minor; area pipeline. 12 of the 175 different stored specs (edited versions counted) name a wrong side, in 14 lines; in 12 of the lines the right side is north.
- **Symptom:** a sign or a villager sends the player to a side of the map with no way out, while the guide names another.
- **Root cause:** the model writes signs before the map exists and guesses "east" for the next place. The generator puts the way onward in the north wall of a village. Nothing compared the two.
- **Fix:** stream Promises. `directionHits` (`packages/verify/src/directions.ts`) reads six exact forms that name a region or landmark with a compass word, in signs and conversations of top-view regional games, against the worlds the game is played in, with the guide's own compass (`snappedCompass`, `packages/sim/src/guide/words.ts`, taken out of `exitDirections` unchanged). `fixDirections` (`packages/pipeline/src/text/directions.ts`) writes the right side, or no side when the place is not next door or the runs differ.
- **Check:** `text.wrong_direction` (a warning); `packages/verify/src/directions.test.ts` ("fails on the stored ronin-bridge game"); `packages/pipeline/src/text/directions.test.ts`.
- **Rule:** text written before the map gives no side of it unless code has read the map since.
- **Not covered:** side view, where a sign's "East" is the usual word for the way to the right and the guide says left and right; open worlds; quest lines and toasts, which can show anywhere; a place named in another form than its name.

### #50 (round F): "beat each Bridge Captain" for seals that lie in chests

- **Seen in:** round F, "Red Maple Pass" (`ronin-bridge`), six lines; severity minor; area pipeline. None of the other 104 regional specs among the 175 stored has it, beyond one line the `source` detector already found.
- **Symptom:** Elder Sato, the place's banner, the summary and the seal's own text say each captain carries a seal. The three seals are in three chests at the bridges; the world holds one captain, 47 tiles or more from any of them.
- **Root cause:** the writer sees an enemy that drops a seal and an enemy list for the region, and tells of a captain at each bridge. The list is a random mix: how many of a kind are placed, and where, is the generator's. `text.promise_unkept` asked only whether the kind is placed at all.
- **Fix:** stream Promises. `carrierHits` (`packages/verify/src/carriers.ts`, the detector `carrier` of `mechanicPromiseHits`) reads who is said to carry, drop or be beaten for a thing, and who is to be fought at a landmark, against drops, chests and the played world. The text pass (`MECHANIC_REPAIR_ON` in `packages/pipeline/src/text/mechanics.ts`) puts the true place in the same sentence, and `mendSources` does so for text an edit wrote.
- **Check:** `text.promise_unkept`; `packages/verify/src/carriers.test.ts` ("fails on the stored ronin-bridge game"); `packages/pipeline/src/text/carriers.test.ts`.
- **Rule:** a line that says how many of a foe there are, or where, is held against the built world, not against the enemy list.
- **Not covered:** open worlds; bosses at a landmark; lines that only speak of the foe (Jiro's "A Bridge Captain fights only when you step on the bridge" stays). The game still has one captain: a spec cannot tie an enemy to a landmark.

### #319: the tracker says to bring a letter the player does not have

- **Seen in:** round F, "Red Maple Pass" (`ronin-bridge`), quest "Fumi's errand"; severity minor; area sim.
- **Symptom:** from the first second the tracker reads "Bring Fumi's Letter to Jiro in Maple Pass." The letter is still with Fumi, and nothing says so.
- **Root cause:** the planner's "get the item first" step runs only for the guide, and the guide follows main quests. A side quest's line is written in the planner's other mode, which describes the stage and never asks whether the item is held.
- **Fix:** stream Promises. In a regional game a side quest's `deliver` stage, while none of the item is held, reads and points at where to get it: a person who gives it first, then the guide's other sources (`packages/sim/src/guide/plan.ts`, `fetching`). With the item held, or with no source found, the line is as before. It has no simulation version: no regional bot reads a side quest's line or target. On the 19 stored regional games with such a stage, one bot run each (up to 400 s of play) gave the same guide, main quest, player position and health at every step with and without the change.
- **Check:** `packages/sim/src/guide/guide.test.ts` ("a side quest's delivery names where to get the item until it is held"); `packages/verify/src/side-fetch.test.ts` (the stored game; the main quest and the guide as before).
- **Rule:** a tracker line names something the player can do now.
- **Not covered:** main quests, whose guide line already says it under the stage; open worlds, whose bots read mission lines; a side delivery of several with some already held.

### #315, seen again: the recipe choice waits for the quest that wins the game

- **Seen in:** round F, `ramen-run` (Lantern Broth); severity major; area pipeline (with verify).
- **Symptom:** the checklist promises a choice of recipe. Taro's question can never be read, and the creator is not told.
- **Root cause:** the conversation's opening line waits for `main_lantern_broth` to be done, and the game is won in the tick that quest ends. The first fix of #315 looked for conversations nothing opens; this one has a person, so nothing had to be attached, and `choiceNodes` read only flags in a start's conditions, so `has_choice` passed.
- **Fix:** stream Promises. `packages/verify/src/afterwin.ts` (the finding `win.waits_on_win`; `choiceNodes` in `opened.ts` no longer counts such a choice). `packages/pipeline/src/compile/winchoice.ts` makes the choice a step of the winning quest, with the endings of `fates.ts`.
- **Check:** `packages/pipeline/src/compile/winchoice.test.ts` (played in the simulation: as stored Taro never asks; mended he asks once, before the critic, and each recipe has its own win text) and `packages/verify/src/afterwin.test.ts`. Of 91 different stored regional specs three have the warning: `ramen-run`, `museum-night` (a portal that opens on the winning quest) and `packages/pipeline/smoke-results/a_boss_rush_against_the_four_seasons.json` (a line that sets a flag). Farewell lines ("You did it") in many more are `info`. The only game that newly fails `has_choice` is `ramen-run`.
- **Rule:** nothing the player should see waits for the quest whose end is the end of the game.
- **Stored games:** a republish check mends `ramen-run` (`choiceAfterWinFix` in `packages/pipeline/src/stages/repair.ts`) and it passes; every other stored regional game stays byte for byte (`packages/pipeline/src/rebalance.endings.test.ts`).
- **Not covered:** two such choices in one game, options that set no flag, a question with a right answer, and other content behind the win are reported and not moved. The critic's own lines do not name the recipe.

### #94, third time: 1:38 of play for 15 minutes asked

- **Seen in:** round F, `ramen-run`; severity major; area pipeline.
- **Symptom:** "about 3 minutes" and "about 5 minutes" on one page, and a game a third as long as asked.
- **Root cause:** the two figures are the case above, fixed there. The length: `Job.changes` names no cut. The skeleton prompt asks for one main quest of 4 to 7 steps whatever the length chosen, and this game has 7. `meta.minutes` is first compared with anything after the playtests (`paceShort`). In 14 stored regional games with a measured test player, all are shorter than asked and 9 are under half.
- **Fix:** stream Promises: none beyond the one figure.
- **Check:** `packages/pipeline/src/stages/pace.test.ts` ("Lantern Broth is told once").
- **Rule:** one quantity shown to the creator has one source.
- **Not covered:** the length itself.

### #86, round F: the sign says the gate needs a stove it does not need

- **Seen in:** round F, `ramen-run`; severity major; area pipeline (text). The price of the stove is the entry "a shop sells what the game can never pay for".
- **Symptom:** "Lantern Square needs the Iron Stove and 5 Lantern Charms" and "The Iron Stove ... opens the festival gate". The gate takes the charms only.
- **Root cause:** `item.key_unused` knew that the key opens nothing, but no check read the text against the gates.
- **Fix:** stream Promises. `packages/verify/src/gatewords.ts` (the detector `gate` of `mechanicPromiseHits`), switched on in `MECHANIC_REPAIR_ON`: the sentence becomes what the gate asks for, loses the false clause, or goes. `honestItemText` no longer says that a key nothing asks for opens a gate.
- **Check:** `packages/verify/src/gatewords.test.ts` ("fails on the stored game"), `packages/pipeline/src/text/gatewords.test.ts`. Over 91 different stored regional specs: 12 hits in 9 games, each read against the spec by the author of the detector and found false as text.
- **Rule:** a line that says what opens a way is held against the gates of the built game.
- **Not covered:** open worlds; a stored game's text (a republish does not run the text pass); "Needed to cook the festival bowl" in the stove's own text; an item said to open one gate when it opens another by the item's own name only.

### #322: creatures that were taken out are still named

- **Seen in:** round F, "Lantern Broth" (`ramen-run`); severity minor; area pipeline, verify.
- **Symptom:** the game holds no creature, yet four lines warn of Grumpy Goats and Gull Pests, the spec lists four enemies, and the done page counts them among the looks it covers.
- **Root cause:** three. `calmPeace` emptied the regions and left the entries, and the tidy after a ladder step removes only what that step displaced. A name was matched only in the singular. The `enemy` detector found the lines and its repair was switched off, because it dropped true words with the creature.
- **Fix:** stream Promises. After a peaceful regional game is calmed, `dropUnplaced` (`packages/pipeline/src/stages/calm.ts`; called at the end of compile and in `peaceFix`) mends the text and takes out every entry nothing names. `namesPhrase` (`packages/verify/src/text.ts`) reads the plural too, for a one-word name only as written. The `enemy` repair is on: a creature in a list goes alone, a banner keeps its region's name, an order that leans on the dropped sentence goes with it, and a sentence that also tells of an item, a person or an object stays as a warning. `reachableStates` skips an enemy that never appears. The brief of a game with no combat is told to promise no creature that hurts (`NO_FIGHTING`).
- **Check:** `packages/pipeline/src/text/leftover.test.ts`; `packages/pipeline/src/prompts/peace.test.ts`.
- **Rule:** what a repair takes out of the world leaves the spec and the text in the same step.
- **Edits:** an edit that adds a fighting creature to a peaceful game used to be published with "Added an enemy" although compile had taken it out of every place. With the entry gone too it read "We did not find a change to make". Now the creator reads that the game promises no fighting (`leftOutForPeace` in `packages/pipeline/src/revise/peace.ts`); a guard for a game built on guards is added as asked (`packages/pipeline/src/revise/settle-regional.test.ts`).
- **Not covered:** a line the repair will not cut keeps its creature's entry, so the warning stays (4 of the 22 stored peaceful games it was run on). A no-fighting promise that only the brief's checklist makes is known after the plan is written, so that plan is not told.

### #324: a price, a place, a cut banner and a repeated ask

- **Seen in:** round F, "Lantern Broth" (`ramen-run`); severity minor; area pipeline, verify.
- **Symptom:** the Big Basket says 20 Coins and costs 10; Juno sends the player to the harbour for 3 eggs when one is there; a banner ends "at the Silver Fish"; Grandpa Taro asks for noodles he already has. (The sign's wrong directions are #320.)
- **Root cause:** nothing compared a quoted price with the shop. An item's place was the first region that holds one, whatever the count. A long banner was cut at a word. The repeat line that follows the quest (#138) was written and never wired.
- **Fix:** stream Promises. `text.price_mismatch` (`quotedPriceHits`) and `fixQuotedPrices` in the final text pass, which runs after the balance. `collectRegions` names the region or the two regions that hold the count. `clipBanner` ends at a sentence, else a clause, else the name; `text.cut_off` reports a banner that ends inside a place's name, and the plain-text pass cuts it back. `servedGiverRepeats` wires #138 where the giver is also the one served. A question the winning quest opens for that giver (`winchoice.ts`, #315) comes before the lines that follow the quest and does not switch them off; the lines reach the end of a quest that #321 made longer; a rebuild keeps them; no closing line is written for the quest that wins.
- **Check:** `packages/pipeline/src/text/leftover.test.ts`; `packages/verify/src/mutations.test.ts` (the price).
- **Rule:** a number or a place in a line is read from the table that decides it, after the last step that changes the table.
- **Not covered:** a line that names a wrong place for an item in someone's words is not checked, and "hidden in hay" is flavour no code can judge.

### #302, seen again: five letters became "1 Letters"

- **Seen in:** round F, "Rooftop Express" (`rooftop-post`), seven texts; severity major; area pipeline, verify. The fix of #302 caused it. No other of the 209 stored specs is read differently.
- **Symptom:** the title says "deliver 1 Letters", the intro and Pim "all 1 Letters". The game has five deliveries of one letter each and the model wrote 5 everywhere.
- **Root cause:** `askedCounts` collected the set of counts over the stages, so five stages of one read as {1}. The rewrite put that number in place of any other and left the noun as it was.
- **Fix:** stream Promises. `packages/verify/src/promises.ts`: `askedTotal` adds the stages of a quest (hand-overs, foes beaten, things got; what is collected and then delivered is one count) and is nothing when quests or gates disagree; `askedCounts` lists every count a text may quote: the total, a stage's own, what is done so far, what is left. A number that matches one of them stays. `fixQuotedCounts` (`packages/pipeline/src/text/final.ts`) makes the noun agree, and leaves the line to the warning when it cannot be sure (a name with no singular, "all 5", "them").
- **Check:** `packages/pipeline/src/compile/counts.test.ts` (this game as written keeps its fives; the stored one gets them back); `packages/verify/src/promises.test.ts`; `text.count_mismatch` also reports a "1" before a plural.
- **Rule:** a text is wrong only when no sound reading of the game gives its number, and a number is never changed without its noun.

### #307 (rooftop-post, the sources): every gift came twice and the letters four times

- **Seen in:** round F, "Rooftop Express" (`rooftop-post`); severity major; area pipeline, verify.
- **Symptom:** the Quick Laces, the Spring Sneakers and the Tower Key lie in a chest the player reaches before the delivery that pays them. The Sail Jacket has a chest too, after its delivery. Five Letters are needed and four hand-outs give five each.
- **Root cause:** the spec was written so: the start kit, a start rule, the first stage and Pim's conversation each give five Letters, and each gift has a treasure beat beside its `quest_stage` rule. No compile pass added any of them. Every pass that looks at sources (`sourceNeededItems`, `fillEmptyChests`, the needed-copies loop) only asks whether there is at least one, and no pass or check asked whether there is more than one. The needed-copies loop also read the largest deliver stage, not their sum.
- **Fix:** stream Promises. `packages/pipeline/src/compile/gifts.ts` (new regional games): `keepPaid` takes out the chest of a move, key, quest item or weapon that a step of the winning quest pays, and moves the move's `teach` beat after that step; `handOutOnce` keeps one hand-out of what the deliveries take. Each change is kept only when it adds no static error. The needed-copies loop adds up the deliver stages. `packages/verify/src/gifts.ts`: `item.before_payment` and `item.oversupplied` (warnings).
- **Check:** `packages/pipeline/src/compile/gifts.test.ts`; `packages/verify/src/mutations.test.ts`. Over 209 stored specs, warnings only: `item.before_payment` 7 times in 5 games, `item.oversupplied` 15 times in 12 games.
- **Rule:** a pass that guarantees a source needs a partner that takes out the second one.
- **Not covered:** `packages/worldgen/src/plan.ts` learns a region's moves from start abilities, treasure beats, object items and quest rewards, not from a stage's `then` or a `quest_stage` rule. Without the chests, the later regions of this game are planned with the wall jump only: it is won, but no ground there is shaped for the dash, the double jump or the glide. Upgrades are left out (they may stack), and so are open worlds.

### The repair for doubled gifts made compile a hundred times slower (found when the streams were merged)

- **Seen in:** a stored fox courier game in the evals suite; area pipeline, compile
- **Symptom:** compile took 9 s where it took a few hundredths of a second; a test timed out and the whole suite ran longer. A live build compiles more than once, inside a time limit.
- **Root cause:** `keepPaid` (`packages/pipeline/src/compile/gifts.ts`) ran the whole static check, with its search over every order of play (20,000 states), before and after each gift, and `doubledGifts` searched again for each gift only to fill `early`, which the repair does not read.
- **Fix:** all gifts go at once with one check before and one after; one by one, at most four, only when that is refused. The check is bounded to 4,000 states and skips the gift findings.
- **Check:** `compile/gifts.cost.test.ts` counts the checks and their bound on that game.
- **Rule:** a compile repair that needs the progression search says how many searches it may run and how many states each may see, and a test holds it to that.
- **Not covered:** a softlock that shows only beyond 4,000 states is left to the ordinary check that follows compile.

### #343: "The Bakery Mailbox needs the Quick Laces"

- **Seen in:** round F, "Rooftop Express" (`rooftop-post`), four mailboxes; severity minor; area pipeline.
- **Symptom:** the guide says a mailbox needs the gift it hands out.
- **Root cause:** an altar's `item` is what it takes. The model wrote the gift there, while a rule on the same delivery pays that gift. The guide read the spec correctly.
- **Fix:** stream Promises. `settlePayingAltars` in `packages/pipeline/src/compile/gifts.ts` (new regional games): an altar that receives a delivery of something else, and whose own item that delivery pays (or nothing gives), loses the item; if nothing gave it, the delivery's stage does. Its items gate on the delivered thing goes when the quest runs from the start. The guide is unchanged.
- **Check:** `packages/pipeline/src/compile/gifts.test.ts` reads the guide at each delivery of the stored game and of the rebuilt one.
- **Rule:** where a field means "takes", an item the same step gives cannot stand in it.
- **Not covered:** the published game keeps its line until it is built again.

### #322, seen again: Rooftop Express warned of creatures that were taken out

- **Seen in:** round F, "Rooftop Express" (`rooftop-post`), built before the fix of #322; severity minor; area pipeline.
- **Symptom:** banners, two people and the lose text warn of Nosy Gulls, Sock Puffs, Sprinkler Spouts and Bell Gulls.
- **Root cause:** as in #322. The merged fix (`dropUnplaced`) already covers this game.
- **Fix:** none needed; a test on this game was added.
- **Check:** `packages/pipeline/src/text/rooftop.test.ts`: built from the written sections or from the stored game, no line the player reads names one of the five.
- **Not covered:** Nana Bun's "It was a gull gang" stays: it tells who took the bike and names no creature of the game. Two people's notes for the writer (`bible.personality`, `bible.wants`) still name Sprinkler Spouts and Bell Gulls; they are not shown in this game, but later prompts read them. The published game changes only when it is built again.
### #338: a wildlife safari with no wildlife

- **Seen in:** round F, "Golden Hour Safari" (`savanna-lens`); severity blocker; area pipeline, verify.
- **Symptom:** the prompt asks to find and photograph lions, elephants, giraffes, rare birds and the white rhino. The world holds no animal at all, and nothing says so.
- **Root cause:** three. The systems a family cannot have were filtered out without a word (`effectiveFeatures`), and a city could not have animals. The animals named in the prompt were never compared with `spec.creatures`: no check knew them. The wild section was asked for prey, meat and a steed, also in a game without weapons, and a tamable animal without food was dropped at compile.
- **Fix:** stream Promises.
  - Told: `animalsNotice` (`packages/pipeline/src/stages/animals.ts`) on the sheet says where the animals live and that a photograph is a photo spot; the same line is in the list of changes, and `animalsLine` names what is missing at the end.
  - Made: every open family may have animals (`packages/design/src/onboarding.ts`). `askedAnimals` reads the animals the player goes to see; the brief, the wild section and the missions are told them. `settleAnimals` (`packages/pipeline/src/compile/open/animals.ts`) adds each one nobody wrote as a calm herd animal, in the district its missions or landmarks name, and takes an animal written as an enemy out of a peaceful game.
  - Checked: the check kind `has_animals` (`packages/verify/src/animals.ts`; additive in `@gen/spec`).
- **Check:** `packages/pipeline/src/stages/animals.test.ts` (the stored game holds none of the five; its sections compiled again hold all five).
- **Rule:** what the prompt names as the thing to see is a promise with a check, like a verb it names.
- **Not covered:** an animal lives in a district and appears around the player some thirty tiles off; it does not stand at the photo spot, and it cannot live in a special region (the finale's valley). The game does not know what is in a picture. Only animals to watch are read (photograph, spot, watch, or any animal in a safari or wildlife prompt), in English and from a fixed list. The library has no lion, elephant, giraffe or rhino picture.

### #339: a peaceful safari offered as a city of crime

- **Seen in:** round F, "Golden Hour Safari" (`savanna-lens`); severity major; area pipeline, design.
- **Symptom:** the sheet preselects "City of crime" for a safari without weapons. Leaving it so also drops the chase camera and the animals, and the plan promises guns, police and gangs.
- **Root cause:** three. Intake answered an open world with a regional kind (`cozy_exploration`); the kind question of an open world lists only the three open kinds, so its default fell to the first one. The words of the prompt were read only when intake's model gave no answer. The sheet's answers were taken for untouched when they equalled a default, and a change of kind threw untouched ones away. The plan's list of systems was fixed per family.
- **Fix:** stream Promises. `openKindOf` (`packages/pipeline/src/authoring/axes.ts`) picks the open kind from the prompt's words, a city only for city words; the sheet's own fallback follows the family (`designSheet`). `designChoices` keeps every camera and system that was sent, adds the new kind's own systems to a list left as shown, and puts what the new kind cannot have into `dropped`, which reaches the plan's caveats and the list of changes. `gamePlanOf` has its own lines for a game without fighting.
- **Check:** `packages/pipeline/src/authoring/axes.openkind.test.ts` (every regional kind beside an open world; the study's answers; the plan of each family).
- **Rule:** an answer is kept or its loss is said; a default is never the first item of a list.
- **Not covered:** the sheet itself does not change while the creator picks another kind: what is left out is said in the plan and the list of changes, not next to the tick.

### #340: a photo step that sends the player to the wrong place

- **Seen in:** round F, "Golden Hour Safari" (`savanna-lens`); severity major; area pipeline.
- **Symptom:** four of six photo steps point at the wrong blind: the giraffes at Tall Grove are photographed at Lion Rock, and so is the white rhino.
- **Root cause:** the objects and the acts are written at the same time, so no act writer knows an object's id. A guessed id was matched loosely and a tie went to the first object. The wrong id then counted as the truth: the text pass rewrote the right words to fit it.
- **Fix:** stream Promises. Both writers get one naming rule: an object a mission uses is `<landmark id>_<what it is>` (`OPEN_LOGIC_TEXT` in `prompts/stages.ts`, `actTask` in `prompts/story.ts`). `objectiveBySay` (`packages/pipeline/src/compile/open/stagewords.ts`) runs before a mission stage is built: when its words name exactly one landmark and its object stands at another, the stage uses the object at the named landmark, or a new one there. A loose match that ties goes to the object at the landmark the stage or its mission names. A reach or a drive whose line says "to" one other landmark goes there; a steal line names where the vehicle stands, so it is left alone, and so are escorts and tails. The text pass reads the settled stage.
- **Check:** `packages/pipeline/src/compile/open/stagewords.test.ts` (the stored sections compiled again: each photo step ends where its words say, at four different blinds for the lions, the giraffes, the bird and the rhino).
- **Rule:** when an id and the words beside it disagree and the words name one thing that exists, the words win.
- **Not covered:** a line that names two landmarks, or the object by its full name, keeps its id; `text.stray_place` still reports what is left. People are not moved: a talk stage that names the wrong place is a text repair as before.

### #338, second cause: "Drive the Old Jeep" with no jeep there

- **Seen in:** round F, "Golden Hour Safari" (`savanna-lens`) rebuilt from its stored sections; severity major; area pipeline.
- **Symptom:** with the named animals two jeep missions stick on seed 1 (The Tracker's Rope, Photograph the Crowned Eagle); without them the same missions stick on seeds 3, 4 and 5.
- **Root cause:** the two builds differ only in `creatures`. Animals change the time an earlier mission takes, and so the traffic near the player; they block nothing. The line names the Old Jeep, which exists once and stands where the player left it, over 100 tiles away. On seed 1 the test player took a passing truck and wedged it at the water's edge. The next mission then started afresh, with no vehicle near. `settleRides` left alone every world that has a starting ride.
- **Fix:** stream Promises. `settleRides` (`packages/pipeline/src/compile/open/rides.ts`): a mission's first drive stage whose line names the starting vehicle brings it beside the player when no traffic carries that vehicle. An opening mission taken at home is left alone. A drive that names no vehicle gets it too when the district the stage begins in parks no ride: with the blinds put right (#340) the player walked to Tall Grove another way, the jeep stayed at the camp, and Owls at Night Camp asked for a vehicle where none passes.
- **Check:** `packages/pipeline/src/compile/open/rides.test.ts` ("a drive that names the game's own vehicle has it at hand"): the bot plays both missions on their own, with the animals and without.
- **Rule:** a stage that names a vehicle there is only one of, or begins where no ride is parked, puts one within reach.
- **Not covered:** the test player still wedges the jeep against solid tiles on seeds 3 and 5, with the animals and without. Birds from the Lookout stuck for another reason: see the third cause.

### #338, third cause: a discover step counted places behind its own mission

- **Seen in:** round F, "Golden Hour Safari" (`savanna-lens`) rebuilt from its stored sections; severity blocker; area pipeline, verify.
- **Symptom:** "Find 2 new places on the map near Acacia Forest" in Birds from the Lookout never finishes for a player who has already found the open places. The rest lie in Riverbend Marsh and beyond, and the crossing to the marsh opens when this mission is done.
- **Root cause:** `settleStages` (`packages/pipeline/src/compile/open/flesh/settle.ts`, case `discover`) compared the count with every landmark in the world. The simulation forgives a shortfall only when the whole world has too few places left, and it counts places behind a shut crossing as left.
- **Fix:** stream Promises. `newPlacesAt` (`packages/verify/src/open/newplaces.ts`) plays the progress search with only the missions the stage requires, and takes the districts the newest opening added, less the places the chain visits and those earlier discover steps ask for. `settleNewPlaces` (`packages/pipeline/src/compile/open/newplaces.ts`) lowers the count to that and rewrites the line; at zero the stage is dropped, or becomes a talk with the giver when it is the mission's only stage. A stage is left alone when no place it counts is shut.
- **Check:** `packages/pipeline/src/compile/open/newplaces.test.ts` (the stored sections; a bot that has found every open place finishes the mission on seeds 1 to 3 and sticks on the stage as written); the static warning `open.discover_shut` (`packages/verify/src/open/explore.test.ts`).
- **Rule:** a step that counts new things counts only what the story has opened by the time the step begins.
- **Not covered:** a player who explores the newest district fully between its opening and the mission can still run out of places while another district is shut. Hidden stashes and the collectible are counted over the whole world as before.

### #321: a cooking game with no cooking

- **Seen in:** round F, "Lantern Broth" (`ramen-run`); severity major; area pipeline
- **Symptom:** the player finds eggs, kelp and a fish, talks to the critic and reads "You cooked the festival bowl". Nothing takes the ingredients, there is no bowl, and neither the sheet nor the finished page says so.
- **Root cause:** recipes and stations exist only behind `spec.open`, and no stage was told that a regional game can make something out of deliveries (`deliver` takes items at an altar or a person, a stage's `then` gives one). Nothing compared the verb of the prompt with what the player does: "You serve bowl orders as quests" was checked by `min_quests 3`, which counts quests, and `partialNotice` knew only mysteries.
- **Fix:** stream Promises.
  - Told: `makingNotice` (`packages/pipeline/src/stages/making.ts`) on the sheet, and `makingLine` at the end when the check fails (one line in `stages/repair.ts`).
  - Made: `makeRequest` reads the verb and the thing from the prompt; the brief and the quest part of the skeleton are told the shape; `settleMaking` (`packages/pipeline/src/compile/making.ts`) turns the main quest's ingredients into deliveries to a work place, gives the finished item there and has it brought to the person who asked.
  - Checked: the check kind `makes_item` (`packages/verify/src/making.ts`; additive in `@gen/spec`).
- **Check:** `packages/verify/src/making.test.ts` (the stored game makes nothing), `packages/pipeline/src/compile/making.test.ts` (its rebuild passes, the bot wins it, and without the fish it cannot be won), `packages/pipeline/src/stages/making.test.ts` (which prompts ask for it, over every stored study prompt).
- **Rule:** when the main verb of a prompt has a mechanic in this kind of game, the game uses it; when it has none or only part of one, the creator is told before paying and at the end.
- **Not covered:** the thing is made once: no customers who order, no days, no pay per bowl, no choice of recipe. "Build a raft" and other large things are not read as a request, and a verb outside the list in `making.ts` (sew, paint, repair) is not either. Lines the model writes about earlier bowls ("You served a bowl" for handing over noodles) are not compared with the steps.

### #336: crew logs with nothing to read

- **Seen in:** round F, "Hollow Orbit" (`derelict-nine`); severity major; area pipeline
- **Symptom:** the prompt asks the player to read crew logs. The game counts data chips; no log says anything, and the creator is not told. The world also scatters 11 to 12 of them where five were written.
- **Root cause:** a regional item is a picture and a count. No stage was asked for the words of an item, and "the player reads the logs" was a `manual` line nobody checks. The kind `collectible` makes the generator add copies.
- **Fix:** stream Promises, on the pattern of the taught facts (#297).
  - `readRequest` (`packages/pipeline/src/stages/reading.ts`) reads the thing from the prompt; the rules stage then writes one text per copy (`readings`), and only then.
  - `placeReadings` (`compile/reading.ts`) gives each copy a rule `read_<item>_<k>` that opens the text as a narrator's page when that copy is found. The item is of kind `quest`, so only the written copies exist.
  - The check kind `text_per_item` (`packages/verify/src/reading.ts`, additive) wants a text of its own for every copy; `readingLine` tells the creator how many have none.
- **Check:** `packages/verify/src/reading.test.ts` (the stored game fails, five texts pass, the simulation shows each once in order), `compile/reading.test.ts` and `stages/reading.test.ts` in `packages/pipeline/src`.
- **Rule:** a thing the prompt says is read carries words the player sees.
- **Not covered:** a text is shown once and cannot be opened again; of two copies given in the same moment only the last is shown; nobody checks that the texts agree with the story; in an open world the planner is told to use notes and the check runs, but no stage writes missing texts.

### #321 (seen again, Engine Nine): a fire department without fires, falls or rescues

- **Seen in:** round F, "Engine Nine" (`engine-nine`, open world); severity major; area pipeline
- **Symptom:** fires are creatures, no roof falls, nobody is carried, and the creator is not told. "Carry the kids to the Corner Diner" is a walk with Milo.
- **Root cause:** the notice on the sheet knew cooking and movement only. An escort line had no target to name (`stageTargetNames` returned nothing), so any people could stand in it.
- **Fix:** stream Promises. `packages/pipeline/src/stages/verbs.ts` is one table of verbs the engine lacks or runs in a simpler form: put out fires, rescue or carry people, a collapse, repair, and in regional games plant, fish, race and tame. Each row has its request words, the true form, a test of the finished spec and a line for the creator. `verbsNotice` joins the sheet's notice, `verbsPreference` the planner's preferences, `verbLines` the finished game's changes. An escort line now names the person who walks along and never says "carry" (`verify/src/text.ts`, `text/templates.ts`).
- **Check:** `packages/pipeline/src/stages/verbs.test.ts` (which stored prompts ask for what; stored games with and without the steps), `compile/open/deeds.test.ts`.
- **Rule:** a new stand-in for something people ask for gets a row in the table.
- **Not covered:** nothing burns, falls or is carried: the game is described truthfully, not extended. A verb outside the table is still not noticed ("build a raft", "match hieroglyphs"); photographs are #338. When the stand-in is in the game, the finished page says nothing more: the sheet said it. A mission's description may still say "carry".

### #76, #128, #198, #50 (seen again, round F): small untruths of open-world stages

- **Seen in:** `engine-nine` (#76, #128) and `palm-castaway` (#198, #50); severity minor; area pipeline
- **Symptom and cause:**
  - #76: "Defeat the Blaze Nest in Lantern Row" for a nest at the diner in Maple Heights. "Soak" was no known verb, so the engine wrote the line and took the first district that lists the enemy.
  - #128: a badge hunt in a world that hides no badges counted any stash; a note collected in one mission was asked for again in a later one.
  - #198: "Survive the night" ran before noon: nothing tied the line to the clock.
  - #50: "Cooked Fish or cooked meat" where only the fish counts.
- **Fix:** stream Promises. `targetOf` (`packages/verify/src/text.ts`) uses the place of the stage's own `spawn_enemy`, and soak and douse are verbs. In a new game `settleCollectibleHunts` hides what the hunt names; in a game compiled before, the line says hidden stashes. `compile/open/again.ts` drops a collect of a note an earlier required mission already asked for. `compile/open/nights.ts` starts a stage that names the night at nightfall. A collect line with a second choice that does not count gets the engine's phrase.
- **Check:** `packages/pipeline/src/compile/open/deeds.test.ts`, on both stored games.
- **Not covered:** #76: when the enemy comes from no begin action, the first district that lists it is still named. #128: "Collect 4 Water Tanks" with three in hand (ammunition can be used up, so the stage stays); the third Raft Part of `palm-castaway` is asked for as "1" while two are held, so that step still passes at once. #198: a stage that begins at 21:00 or later moves the clock almost a day on; "until morning" still ends after its seconds. #50: a breaking of a seal written as `reach`, and tools to be crafted that the hero already holds, are open.

## Round F: world

### #298, #317: ancient Egypt drawn as an East Asian temple, feudal Japan as a European market town

- **Seen in:** `pharaoh-tiles`, `ronin-bridge` (`docs/study/2026-12-23/`).
- **Symptom:** pagodas and red lanterns inside the Great Pyramid, a samurai as the Egyptian apprentice, a shopkeeper in an apron as the cat Miu; half-timbered houses, a manor for the torii shrine and a carved pumpkin for the Stone Lantern in Kaede Village.
- **Root cause:** nothing in the picker knew a culture. The `temple` set is East Asian and no theme rule sent Egypt elsewhere; "castle" and "feudal" made Japan `medieval`; characters were searched among `character` art only, so an animal could not be an animal.
- **Fix:** `packages/pipeline/src/assets/culture.ts` (a game's culture, a picture's origin, and the filter used by `rankPool`), `CULTURE_ART` and `plainAnimal` in `slots.ts`; the creator's line `thinArtNote`. The art itself: 124 pictures with the role `egyptian` or `east_asian` (`packages/assets/src/taxonomy/cultures.ts`), closed to games of no culture by `ofSetting`; the title card's hero is matched in the game's culture too (`resolve.ts`).
- **Check:** `packages/pipeline/src/assets/study-f-culture.test.ts` and `study-f-art.test.ts`, on the stored specs; `titlehero.test.ts` for the card. Of 159 stored and fixture games resolved before and after the art, only these two changed.
- **Rule:** a picture of another culture is chosen only when no neutral or fitting one exists, and where a picture belongs is decided in one file.
- **Not covered:** Egypt still walks on the plain desert floor and wall textures, a pickup object is the wooden one in both games, and Japan keeps the `temple` backdrops. The two stored games keep the pictures they were published with until they are made again.

### #55: a katana lord drawn as a Wild West gunslinger

- **Seen in:** `ronin-bridge`, `boss:kuroda`.
- **Symptom:** the bandit lord in black armour with a katana was a man in a red duster with two revolvers.
- **Root cause:** the guard against another setting's art, `refineForOpenWorld`, returned at once for a game without `spec.open`, so "bandit", "lord" and "grey beard" decided alone.
- **Fix:** the culture filter above; and for a regional game whose words name its age, `otherAges` (`setting.ts`) as the `avoid` list of the hero, named characters, enemies and bosses.
- **Check:** `study-f-culture.test.ts` ("draws the bandit lord without guns or the Wild West", "ranks other ages down once the game's words name its own").
- **Rule:** a guard on what art fits a game's setting holds for every kind of game, not only the kind it was found in.

### #309: a swan fountain drawn as a gazebo, a rope line as a nightclub

- **Seen in:** `museum-night`, eight of eleven landmarks.
- **Symptom:** landmarks were buildings that have nothing to do with their names, and no report said so.
- **Root cause:** the named thing was looked for only in the region's own set (the guard of #59 and #231), then any structure of the biome was taken; `unnamedSight` knew the pick was wrong and only reordered; the visual plan left landmarks out. The alternates, which the browser draws by position, were any structure too.
- **Fix:** `sightCandidates` and `isThing` in `offline.ts`: another plain set (never a `sign`), then a picture of the same kind (a plain building for a building, a jetty for a pier, a gate for a door, a cave mouth for a den in a cave; the words are the table in `sights.ts`), then the top pick alone if it shares a word with the look, then the place's own sign. In a game with a culture a building takes that culture's own building first. `baseCoverage` lists a landmark that is not its name as `poor`.
- **Check:** `study-f-culture.test.ts` ("landmarks"); `study-f-landmarks.test.ts` holds the stored landmarks a plain sign must not replace; the cases of #59 and #231 in `study-a-world.test.ts` and `study-c.test.ts` still hold.
- **Rule:** when the picker knows its pick is not the thing, it draws a picture of the same kind, or a plain marker, and says so.

### #307: every key card and the stolen painting lay in two places (with #261)

- **Seen in:** The Lantern Girl (`docs/study/2026-12-23/bundles/museum-night.json`); also `sunken-library` (#261) and the Jackal Key of `pharaoh-tiles`; area world generation
- **Symptom:** each key card lies in the chest the story names and in a second, generated chest; the painting also sits in a chest outside the vault, so the heist can skip the vault.
- **Root cause:** a region's `treasure` beat always builds a chest for its item, and nothing asks whether a written object already holds it. The written Gold Key Card stood behind the door it opens, so only the generated copy made that game winnable and the double hid the fault.
- **Fix:** `keepOneCopy` (`packages/worldgen/src/single.ts`), from generator version 3 (`GEN_ONE_COPY`), top-view regional games. The world check's own search, played without the item, says which copies are reached before the gate. The written one stays when it is; otherwise it moves to the generated chest's place, and gives way to it when it has a gate of its own, for example one that waits on a plate no block reaches (a compiled hotel mystery was won only through the double: `compile/hotel-w4-c.test.ts`).
- **Check:** `world.item_doubled` (`packages/verify/src/placement.ts`; `placement.test.ts`), `packages/worldgen/src/single.test.ts`. Stored games get a warning and build as before.
- **Rule:** what a game needs once lies in one place, and that place is reached before the gate it opens.
- **Not covered:** on the study's seed the version 3 build is not won by the bots: they solve the statue puzzle, then die six times in the spike room on the only way to the card (the stored build loses four lives there and gets through). With that room's spikes removed the same build is won, so the placement is sound and the room is too hard for them.

### #299: a Golden Scarab sealed behind blocks an unarmed hero cannot break

- **Seen in:** The Scribe and the Sun (`docs/study/2026-12-23/bundles/pharaoh-tiles.json`), the scarab at 56,39 in the first region; area world generation
- **Symptom:** a quest item lies inside a square of blocks; the hero's reed pen is no weapon and nothing in the game breaks them.
- **Root cause:** `hideTrail` (`top/overworld.ts`) and the secret side rooms (`top/dungeon.ts`) sealed every secret with `Tile.Breakable` whatever the hero holds, and the world check walks through breakable tiles. Spare scarabs elsewhere kept the count right, so no count check spoke. The guide (`acquire` in `packages/sim/src/guide/plan.ts`) then took the nearest loose copy by straight distance, without asking whether the player can get to it, and before any chest.
- **Fix:** `opensSecrets` (`packages/worldgen/src/breaking.ts`), from generator version 3 (`GEN_OPEN_SECRETS`): a hero whose starting kit breaks nothing gets a passable screen of bushes or hangings. For worlds that hold a sealed copy, from simulation version 4 (`SIM_GUIDE_REACH`): `Planner.copies` drops the copies this hero cannot reach now (`guide/reach.ts`; blocks are walls unless `playerBreaks` in `combat/weapons.ts` says a weapon in hand breaks them), so the guide names the nearest chest instead.
- **Check:** `world.item_sealed` (`packages/verify/src/placement.ts`; `placement.test.ts`), `packages/worldgen/src/single.test.ts`; for the guide `packages/sim/src/guide/reach.test.ts` (which also fires every weapon kind at a block and compares it with `playerBreaks`) and the stored Sand Gate in `packages/verify/src/guide-stored.test.ts`.
- **Rule:** a barrier is only a secret for a hero who can open it; reach is asked for this hero, not for heroes in general. The guide marks only what the player can get to now.

### #316: people the player must find were drawn behind houses, stalls and a brazier

- **Seen in:** `ronin-bridge` (Red Maple Pass), round F, seed 1356509552; area worldgen, regional top view
- **Symptom:** Fumi, Tomoe the smith and Jiro could not be seen; only the "Talk to" prompt gave them away. The check finds Elder Sato covered as well.
- **Root cause:** nothing in the generator compared a person's place with the pictures around it. A house south of its street has its door on the north edge, and its picture is anchored at the south edge and drawn upward over the door and the person before it. A landmark's picture was drawn over the lot's own house, a shop's stall about a tile from the shopkeeper, and a checkpoint's second brazier on the tile later given to Jiro.
- **Fix:** generator version 3 (`GEN_PEOPLE_SEEN`): in a town people get a door in view, one building per lot, the stall clear of the shopkeeper; in every regional top layout `showPeople` (`packages/worldgen/src/top/people.ts`) removes dressing that hides a person and moves a person a building or an object hides.
- **Check:** `hidden` in `checkWorld`, the error `world.person_hidden` in verify; `packages/worldgen/src/top/people.test.ts` (fails on this bundle's published world for all three, passes on six seeds at version 3 and on 24 synthetic specs per top layout) and `packages/verify/src/dynamic/world.test.ts`.
- **Rule:** a place given to a person is judged by what is drawn in front of it, not only by whether it can be walked to.
- **Not covered:** stored games keep their worlds. Open worlds are not checked: measured by the same rule, people in garages and at some doors there are covered too.

### #318: "Jiro is at the Second Bridge", and Jiro stood 50 tiles away

- **Seen in:** `ronin-bridge`, round F; area worldgen, regional top view
- **Symptom:** the quest, Fumi's lines and the letter name the Second Bridge; nobody is there, and Jiro stands in the far east of the map.
- **Root cause:** `planHosts` (`packages/worldgen/src/hosts.ts`) placed a person at their own `npc` beat and used `npc.at` only when the landmark had no beat of its own.
- **Fix:** generator version 3 (`GEN_PEOPLE_AT`): the person joins the landmark's beat, unless a key door, a gated door, a puzzle or a boss lies on the way there. The beat left empty stays a calm place.
- **Check:** `people.test.ts` (over 40 tiles as published, under 4 at version 3; a key door, a puzzle or a boss between keeps the person before it); `packages/pipeline/src/compile/hotel-w4-c.test.ts` (the bot could not reach a person moved past a puzzle); `away` in `checkWorld`, reported as the warning `world.check`.
- **Rule:** where the spec names a place for a person, the world puts them there; where it cannot, the check says so.

### #308: a stealth game with nothing to sneak past

- **Seen in:** The Lantern Girl (`docs/study/2026-12-23/museum-night.md`). Fixed here for guards only; see "Not fixed here".
- **Symptom:** the game asks the player to slip past guards, but a guard never turned, showed nothing of what it saw, and noticed a thief behind its back sooner than one in front of it.
- **Root cause:** `guard` (`packages/sim/src/ai/archetypes/guard.ts`) noticed anyone in a circle round its post with a clear line. Facing was never read, and nothing turned an idle guard, so there was no moment and no side to choose.
- **Fix:** simulation version 4 (`SIM_GUARD_VIEW`), regional games: a guard sees in a cone cut by walls, hears within a small radius, and turns between the open ways round its post on a fixed rhythm (`ai/looks.ts`, `ai/sight.ts`, numbers in `GUARD_VIEW`). `EntityView.sight` carries the view and both renderers draw it on the floor. Stored games keep the circle.
- **Check:** `packages/sim/src/ai/sight.test.ts` (behind the back, across the view, the turning rhythm, and the recorded state of two stored games at version 3 and without one); `stealth.nothing_to_pass` in `packages/verify/src/stealth.ts`, a warning when no guard's turning view reaches the way between story steps. It does not fire on The Lantern Girl: two garden guards and the gallery guard reach the way. No guard on the roof does, and the vault has none.
- **Not fixed here:** the calm pass cuts the cameras (`turret`) from a game without fighting, and the text goes on promising cameras, torches and beams; both belong to other streams. The one laser still stands beside its corridor: `planHosts` (`packages/worldgen/src/hosts.ts`) sets only a gated door across a way, and any other object on free floor near its host.
- **Rule:** an enemy the player is asked to avoid must have a side it does not see, a moment it looks away, and a view the player can read.

### #181: the guide marks the plate, not the block, and moves on while the player stands on it

- **Seen in:** `drowned-archive` (round B, the Upper Stacks), `museum-night` (round F, the Lower Vault: plate 23.5,17.5, block 28.5,21.5); the guide
- **Symptom:** "Push the block onto the pressure plate" with the marker on the plate. Standing there opens the door and shows the next step; walking off to it shuts the door and brings the first step back, without end.
- **Root cause:** `setFlag` in `packages/sim/src/guide/plan.ts` wrote the words for the block but took the plate as the spot, and the plate's flag as the end of the step. The flag is set while anything stands on the plate, the player included.
- **Fix:** from simulation version 4 (`SIM_PLATE_BLOCK`): the block that can be pushed to that plate is the target, the line says which way ("Push the block northwest onto ..."), and for the guide the flag counts only once a block lies on the plate (`blockFor` and `loose` in `guide/places.ts`). The plate and its door play as before.
- **Check:** `packages/sim/src/guide/plate-block.test.ts`; both stored games in `packages/verify/src/guide-stored.test.ts`, which also holds what the guide of three stored games says below version 4 to recorded hashes.
- **Rule:** a step is done when its effect lasts without the player, and the marker is on the thing the player has to act on.
- **Not covered:** a plate no block can reach still sends the guide back and forth, because the door really does shut behind the player.

### #295: the progress page showed the host's own words and could not learn how the build went

- **Seen in:** `rooftop-post`, `pharaoh-tiles`, round F; area site, progress page
- **Symptom:** the page stops at 50% and says "This request requires a challenge to be completed. Retrying…".
- **Root cause:** the site's `/api` rewrite has the host's security checkpoint in front of it, and `errorFromResponse` (`apps/web/lib/api.ts`) showed the sentence of any JSON error, whoever wrote it.
- **Fix:** an error is ours only when its body is `{ error: "<sentence>", code: "<a code of ErrorCode>" }` (a missing code is allowed). Any other answer gets the site's own sentence (`ApiError.outside`); the job polls go on, 2 seconds apart at first and up to 30, once per poll; the progress page offers Reload. The first good answer sets everything back, also when the build has ended by then.
- **Check:** `apps/web/lib/api.test.ts` ("answers that are not our API's"); the `gallery` flow answers the job poll with that 403 until the build has ended, reads the page, then lets the next poll through.
- **Rule:** the site shows only sentences this repository wrote. `OWN_CODES` is typed by the server's `ErrorCode`, so a new code that is not listed fails the type check.
- **Not covered:** a build that asks for screenshots while the polls are refused waits `SHOTS_LIMITS.waitMs` and goes on without them. Whether the job poll should pass the checkpoint is the owner's decision (`docs/OPERATIONS.md`).

### #304: the "Your game is in the gallery" note covered the goal card through the creator's first play

- **Seen in:** `pharaoh-tiles`, `museum-night`, `ronin-bridge`, round F; area site, play page
- **Symptom:** the note lies over the goal card and the hint line until the creator presses its close button. A long note also covers the title screen's name and goal.
- **Root cause:** the page could not know that play had begun, so the note stayed until closed by hand; its height was limited only by the window.
- **Fix:** the player calls `GamePlayerProps.onStart` once, when the run leaves the title screen, and the page then closes the note and the play-data card. Before that the note keeps to the top 46% of the page and scrolls.
- **Check:** the `gallery` flow: at three window sizes a short and a long note touch nothing on the title screen; after Start no element of the page overlaps the goal card or a hint; the note stays away after a pause.
- **Rule:** a page element laid over the player closes on `onStart` or sits outside the player's frame.

### #305: purple fans of dark lines spread from every small rock and bush

- **Seen in:** `pharaoh-tiles`, round F, and every outdoor top view with small clumps (`ronin-bridge` too); area renderer, 2D terrain
- **Symptom:** each small clump sits in a dark disc or cross several tiles wide, with straight lines fanning out.
- **Root cause:** `buildNaturalWalls` (`packages/runtime/src/render2d/terrain/top.ts`) shaded a wall mass's edge with three inward strokes up to 3.5 tiles wide. On a clump narrower than the stroke the inner side came out beyond the far edge, and the pieces at the rounded corners overlapped, so the transparent colour was laid down twice.
- **Fix:** `drawWallRim` (`terrain/rim.ts`) fills the cells within 4, 2 and 1 cells of the mass's outer edge, each layer once, so the shade cannot leave the mass. The contact shadow south and east of a clump was there already and now shows.
- **Check:** `terrain/rim.test.ts` triangulates what is drawn: no point off the mass, and no layer larger than the mass (all seven drawing cases fail with the strokes).
- **Rule:** shade inside a shape is a fill of a part of that shape, never a stroke that may be wider than it.

### #323: a gate on a pickup did nothing

- **Seen in:** `ramen-run` (the Sea Kelp asks for the Swim Ring), round F. Five more stored specs have such a gate: `museum-night`, `flooded-mine` and three smoke results, two of them open worlds. Area sim
- **Symptom:** the kelp is taken by walking over it, ring or no ring, so the ring's chest and a talk with its giver are never needed.
- **Root cause:** `spawnObject` (`packages/sim/src/objects/index.ts`) turned a pickup object into an item before it read `props.gate ?? def.gate`, and `updatePickup` tested distance only. The static solver and the count check did honour the gate, so they proved another game than the one played.
- **Fix:** simulation version 4 (`SIM_PICKUP_GATE`), regional and open worlds alike: the pickup stays where it lies until its gate is met, uses up a key as a chest does, and says once per approach what it needs ("You need the ability to swim to take the Sea Kelp. Find the Swim Ring."). The guide leads to what meets the gate first and prefers a copy that can be taken now; the bot's own planner (`packages/verify/src/dynamic/brain.ts`) does the same.
- **Check:** `packages/sim/src/objects/gated-pickup.test.ts` (each gate kind, the guide, a game stored without a version and at version 3); `packages/verify/src/dynamic/gated-pickup.test.ts` (all six stored specs can meet the gate; Lantern Broth is won at every skill with the ring at version 4 and without it as stored).
- **Rule:** a field the solver reads is a field the simulation obeys. A gate that can never be met is `progress.gate_unsatisfiable` or `progress.circular`, for a pickup as for a door.
- **Not covered:** the kelp still lies on dry boards, not in water (#105, #244).

### #325: the knock-down card told a hero with no dash to dash

- **Seen in:** `ramen-run`, round F, Tide Caves; area sim, engine text
- **Symptom:** "Go around the spikes, or dash over them." in a game where nothing gives a dash.
- **Root cause:** the tips in `packages/sim/src/guide/death.ts` were fixed sentences that never asked what the player can do. The same file told an unarmed hero to strike, and a top-view hero who fell into a pit to look before they jump.
- **Fix:** a tip names a dash only when the player has it now, and a fight only when they can fight (`playerCanFight`); the pit of a top view has its own tip. Text only: nothing but the down card, the end card and the HUD reads the line, so it needs no version.
- **Check:** `packages/sim/src/guide/death.test.ts` ("names a dash only to a hero who has one, and a fight only to one who can fight", and the pit).
- **Rule:** an engine line that names an action asks the player's abilities and weapons first.
### #55: a grandfather with a cane drawn as a hooded archer in a game without fighting

- **Seen in:** `ramen-run` (Grandpa Taro), round F, and 13 more characters of the stored games; area picker
- **Symptom:** a cook's grandfather holds a longbow.
- **Root cause:** the picker scored the words a picture shares with the look (elderly, white, hooded) and never what the picture adds to it.
- **Fix:** `packages/pipeline/src/assets/armed.ts`: a named character, and the hero of a game that promises no fighting, gets an unarmed picture of the same kind when one exists, one of the same age first, unless the look or the calling carries a weapon.
- **Check:** `study-f-ramen.test.ts`, "the people".
- **Rule:** a picture may leave out what the look says; it may not add a weapon.
- **Not covered:** other things a picture adds. Mabel of the market stall is drawn as the Japanese smith, hammer in hand: the only other market woman is medieval European.

### #317: an iron stove drawn as an iron key, kelp as a pearl necklace, a hen's egg as a dragon egg

- **Seen in:** `ramen-run`, round F, and items in most stored games; area picker
- **Symptom:** an item looks like another thing the player knows, and nothing tells the creator.
- **Root cause:** the item's game kind was the first preferred role, worth 4 points, more than a shared noun; materials and colours counted as much as the thing. A pick that was not the thing was not flagged, since the kinds in `kind.ts` do not know stoves or baskets.
- **Fix:** `packages/pipeline/src/assets/items.ts`: the noun of the name ranks first, then the noun of the look, then tags, and the game kind only breaks ties; a small ground prop that is the thing may stand in at item size; without any, a plain parcel, flagged as the wrong kind. The model may not choose a picture of a lower rank, and `baseCoverage` names such items.
- **Check:** `study-f-ramen.test.ts`, "the items".
- **Rule:** what a thing is comes before what it does in the rules; a stand-in must not be another recognisable thing.
- **Not covered:** a tag is trusted as a name, so a picture tagged with a part of another thing can still win ("Pearl Clasp" by a book tagged with its clasp). Open-world kinds with their own order (food, tools, materials with steps) keep it.

### #317: noodles drawn as a sandwich although the noodle box ranked first

- **Seen in:** `ramen-run`, round F; area picker
- **Symptom:** Fresh Noodles is a wrapped sandwich.
- **Root cause:** after ranking, `ofKind` keeps only pictures of the look's group. `wordsOf` in `kind.ts` strips the content from a holder's name (a Machine Pistol Magazine is not a gun), so "Noodle Box" was a box and no food, and the next food won.
- **Fix:** a box, bag, crate, parcel or pot of food, drink, money or ammunition keeps the kind of its content.
- **Check:** `study-f-ramen.test.ts`, "draws the thing the name says, whatever its game kind".
- **Rule:** a container of something to eat, drink, spend or load is that something to the player.

### #55, #317: a Japanese harbour town of today was no culture to the picker

- **Seen in:** `ramen-run`, round F; area picker
- **Symptom:** half-timbered houses, and wooden torches for the festival's paper lanterns.
- **Root cause:** `cultureOf` knew only words of old Japan (samurai, katana). The game says ramen, kimono and paper lanterns. The torch objects took the mechanic's picture whatever their look said.
- **Fix:** `everyday` in `culture.ts`: a word of everyday Japan in the game's own description and three in all its text. Such a game draws houses, lanterns and clothes, and no castles, shrines, armour or weapons. A torch whose look is a paper lantern is drawn by one; the player dims it while it is off.
- **Check:** `study-f-ramen.test.ts`, "the place". Of 156 stored specs only this one changes its culture.
- **Rule:** a country is more than its warriors: detect the everyday words, and close the martial art to them.
- **Not covered:** the village backdrop still shows the village set; there is no Japanese one.

### #55: one stall stood for two landmarks and again as scenery

- **Seen in:** `ramen-run` (five identical stalls), round F; area picker
- **Root cause:** landmarks were picked one by one with no memory, and the scenery of a biome is every structure of its set, the landmark's picture included.
- **Fix:** in `offline.ts` a landmark takes a free picture of its broad kind when its own is taken, and `clearScenery` removes landmark pictures from the biome's scenery while others remain.
- **Check:** `study-f-ramen.test.ts`, "gives two stalls two pictures and keeps both out of the scenery".
- **Rule:** a landmark is found by its look, so nothing else near it may look the same.
- **Not covered:** plain houses may repeat; a world prop taken over from a reference game (`preferWorld`) is not checked.

### #55, #317: a landmark became a sign although the library has a thing of its kind

- **Seen in:** 112 of 643 regional landmarks of the stored games (a market stall on a beach, a well in haunted woods, a throne); area picker
- **Root cause:** a landmark drew only from its own biome's set, so a stall on a beach had no stall. Art that shared any word came next (a hut for a stall that also said coconuts), then the sign.
- **Fix:** `widerSights` in `offline.ts` looks through the other plain sets for the same thing, then the same broad kind (`SIGHT_KINDS`), before loosely related art and before the sign, never of another culture or age.
- **Check:** `study-f-ramen.test.ts`, "a landmark without a picture of its own". Signs fell to 91 of 643; most of the rest are rooms, rings and ledges, which no picture shows.
- **Rule:** the same kind of thing from another set beats another thing from this one; a sign is the last resort.

### #55: a harbour town without water, piers or boats

- **Seen in:** `ramen-run` (Kettle Harbour, biome `village`, layout `top_town`), round F; area design vocabulary and world generator; partly fixed
- **Root cause:** a regional game cannot name `harbor`: `OPEN_ADDITIONS` in `packages/design/src/open.ts` lists it as open-world only, so the prompt never offers it. The `top_town` layout lays no waterfront.
- **Fix:** the picker adds nets, ropes, barrels and anchors to a village, city or beach whose regions are all named for a harbour.
- **Check:** `study-f-ramen.test.ts`, "puts nets and ropes in a village its name calls a harbour, and no cranes".
- **Rule:** when a model picks the wrong id, first check that it was offered the right one.
- **Not covered:** the water itself. Offering `harbor` to regional games changes every regional prompt (recorded hashes) and needs a waterfront in the layout.
### #326: a puzzle on open ground or in a town was only a sign

- **Seen in:** `ramen-run` (Lantern Broth, Clover Farm), `museum-night` (Sculpture Garden, Glass Roof), `hotel-heron` of 17 December (dining room), and two smoke results; severity major; area worldgen.
- **Symptom:** "The way on answers to something in this room." in an open field, with no room, block, plate, switch or shut door.
- **Root cause:** the `puzzle` case of `packages/worldgen/src/top/beats.ts` places the sign and leaves the mechanism to the layout. Only `dungeon.ts` and `chambers.ts` build one; `overworld.ts`, `town.ts` and `arena.ts` never did.
- **Fix:** generator version 3 (`GEN_PUZZLE_OUTSIDE`, `packages/worldgen/src/top/pen.ts`): a fenced pen with a chest, whose gate opens by a block pushed onto a plate before it. The sign says so. Without free ground, and in an arena, neither pen nor sign.
- **Check:** `packages/worldgen/src/top/pen.test.ts` (the three stored games, 36 seeds of each layout, stored worlds byte for byte as before); `packages/verify/src/dynamic/pen.test.ts` (the block pushed in the simulation, the gate walked through, the chest opened, the lever inside). Verify warns with `world.puzzle_missing` when a region has fewer working puzzles than puzzle beats.
- **Rule:** the code that puts up a sign also builds what the sign speaks of, and what a spec asks for is counted in the built world.
- **Not covered:** the pen is optional, so an outdoor puzzle never stands in the way of the story. The puzzle signs of dungeons and chambers keep their vague fallback line (#262). The warning is in the verify report; no line for the creator is written from it yet.

### #331: the foes of a named place stood far away from it

- **Seen in:** `engine-nine` (the bakery fire 80 tiles off), round F; severity major; area open-world sim.
- **Symptom:** the step says to put out the fire at the Old Bakery; the player drives there and nothing burns.
- **Root cause:** a stage's foes were spawned when that stage began, and in "go there, then beat what is there" the player is at the place by then. The placement of #75 then moved them past every camera's view: 76 tiles at the wheel.
- **Fix:** simulation version 4 (`SIM_FOES_POSTED`, `packages/sim/src/open/missions/post.ts`): the foes of a later stage are posted at their place while it is at least `OPEN_FAIR.minSpawnDistance` from the player, neutral and motionless. Their stage wakes them, with `OPEN_FAIR.postedCalm` seconds in which they do no harm.
- **Check:** `packages/sim/src/open/missions/post.test.ts`; the tests of #75 (`spawns.test.ts`) are unchanged and pass. On the bundle at version 4 the fire is at the bakery before the truck arrives.
- **Rule:** what a step names is put in place before the player gets there, not when they do.
- **Not covered:** a player who is never 24 tiles from the place gets the old placement, as do foes a mission's first stage sends to where it is given. Posted foes can be in view of a wide camera when they appear, though harmless: the bakery is 25 tiles from the start.

### #347: the guide of an open world marked a block behind a shut seal

- **Seen in:** `palm-castaway` (first mission, stone), round F; severity major; area guide.
- **Symptom:** "Mine 2 Stone on the Ash Slopes" with the marker across a seal the player cannot open for hours.
- **Root cause:** `nearestBlock` in `packages/sim/src/guide/open.ts` measured in a straight line and asked neither for the seal nor for a way on foot. The rule of #299 covered regional games only.
- **Fix:** `SIM_GUIDE_REACH` now holds for open worlds too: `reachableBlock` over a flood from the player (`guide/walk.ts`); with nothing in reach the step says what opens the way. The survival bot no longer walks to a pickup whose gate is shut (`otherSource` in `packages/verify/src/dynamic/open/survival.ts`).
- **Check:** `packages/verify/src/guide-open.test.ts` (the stored bundle, at version 4 and below).
- **Rule:** a rule about what the guide may mark is written for both kinds of game, or says why not.
- **Not covered:** a boat or hover vehicle opens water only while the player is in it.

### No issue: a chest beside a sign and a person could not be opened

- **Seen in:** `hotel-heron` ("Pearls in the Snow") at generator version 3 on seeds 2, 3 and 5; severity major; area sim.
- **Symptom:** the bot presses Interact at the chest for 90 seconds and reads the sign each time.
- **Root cause:** in a regional game the press went to the nearest thing. #28 made an exception for the person the step names, not for an object. With people standing at their landmarks, sign, chest and person share one row, and the bot stops nearer the sign.
- **Fix:** simulation version 4 (`SIM_STEP_PRESS`, `interactPass` in `packages/sim/src/objects/index.ts`): whatever the guide's step points at takes the press when in reach.
- **Check:** `packages/verify/src/dynamic/step-press.test.ts`. Seeds 1 to 6 at three skills: 9 of 18 before, 18 of 18 with the next entry.
- **Rule:** the thing the step names answers the press, whatever its kind.

### No issue: a dungeon's stairs on stood in the only corridor back

- **Seen in:** `hotel-heron` seed 2, hidden behind the entry above; 22 places in 135 worlds built from the stored top-view games, three of them in worlds as published (`drowned-archive`, and `sunken-library` twice); area worldgen.
- **Symptom:** the player comes back from the cellar, walks toward the lobby and is taken to the cellar again. One tile beside the stairs is free, so a person can squeeze past; the bot goes round until time runs out.
- **Root cause:** `dungeon.ts` set the stairs in the middle of the last room's north wall without looking whether a corridor to a side room left there.
- **Fix:** generator version 3 (`GEN_OWN_STAIRS`, `packages/worldgen/src/top/ways.ts`): the stairs take the nearest stretch of plain wall. Compile writes the version into a new game with such a dungeon.
- **Check:** `packages/worldgen/src/top/ways.test.ts`, and `checkWorld` reports a crossed way from that version on. None left in the same 135 worlds.
- **Rule:** an exit is a wall to everyone who wants to go elsewhere: check the ways with the other exits shut.
- **Not covered:** published games keep their stairs, and the bot still does not avoid an exit it does not want.

### #333: the first press of Interact got into the truck

- **Seen in:** `engine-nine` (Captain Rosa behind the fire engine), round F; severity minor; area open-world sim.
- **Symptom:** the step says to talk to Captain Rosa, and E gets in.
- **Root cause:** `otherInteractCloser` compared distances; its exception (#162) was for a vehicle the step names, not a person.
- **Fix:** `SIM_STEP_PRESS` holds here too: the person or thing the step names keeps the press while a vehicle is nearer.
- **Check:** `packages/sim/src/open/vehicles/enter.test.ts` (#333). In the study's map every spot from which Captain Rosa is in reach now talks.
- **Rule:** one rule decides who takes Interact, in both kinds of game.
- **Not covered:** the truck is still parked a tile from the giver, so for the first step from the start only the truck is in reach. Moving it needs generator version 3 in open worlds, which also switches on other generator rules there.

### #55: common things had no picture, and a landmark was also drawn by its near misses

- **Seen in:** `ramen-run` (stall, stage, boat, stove, basket, kelp, egg, Mabel); stored games since round B with oars, a watch, spectacles, pelts, sand and thrones that are not red and gold; severity minor; area art, picker.
- **Symptom:** a plain parcel for oars and a pocket watch; a snowy stove in a harbour town; a wreck for a whole boat; a market woman with a hammer; one castle throne for every throne.
- **Root cause:** the library had no such pictures. Beside that, a landmark draws one of its alternates by its position, and the alternates held everything that shared one word of the name (a desk's were a desk lamp, a ramen stall's the tea stall).
- **Fix:** 22 pictures (docs/ASSETS.md, "Art of a culture"). In `packages/pipeline/src/assets`: a landmark's alternates share as many words of its name as the pick does; a wreck stands only for a wreck (`isStrayWreck`), a throne of ice, roots or coral only in its own place or for a look that names the stuff (`throneOf`); a paper lantern that is a torch takes the torch picture with both states.
- **Check:** `packages/pipeline/src/assets/study-f-ramen.test.ts`.
- **Rule:** a picture made of one stuff is offered only where that stuff is named or at home; what may be drawn as an alternate is judged like the pick.
- **Not covered:** a look with a "paper lantern" in a game without a culture still gets a neutral lantern (culture art stays closed there); an open world's harbour boat landmark is still drawn by a building.
### #327: a person in a room of an open world stands behind the room's own furniture
- **Seen in:** 4 rooms of the stored study games: Pim's garage (`ringside-couriers` of 2026-12-14; Pim gives missions), the frozen wreck (`ice-shelf`), Teague's warehouse (`last-ferry`) and Doyle's warehouse (`cannery-row` of 2026-12-14).
- **Symptom:** from the door a shop front in the middle of the garage covers Pim whole; in the other three a bench covers most of the person, also when the player stands at talking distance. Share of the body on screen in the real renderer from the room's south end: 0, 0.43, 0.35 and 0.27.
- **Root cause:** `buildPoiInterior` puts the people of every room at row 3.5 and, in a garage and in a room without a counter, one large piece in the middle, south of them. The camera of a room stands in the south and does not turn. The renderer's see-through hole follows the player only, and a bench behind the player is not opened by it. `world.person_hidden` did not look at open worlds.
- **Fix:** stored and new games: scenery in a room or special region opens a second hole around the named person nearest the player (`uSeePerson`, `packages/runtime/src/render3d/billboard.ts`). New games (`GEN_ROOM_PEOPLE`, generator version 3): the people stand in front of the piece, and `showPeople` runs on an open world's special regions.
- **Check:** `world.person_hidden` for the rooms and special regions of an open world from version 3 on; `packages/worldgen/src/open/room-people.test.ts` (the stored rooms hide one person each and build as before; none hidden at version 3 on five seeds); `billboard.test.ts` ("the person of a room behind its furniture").
- **Rule:** where the camera cannot turn, what stands in the middle of a room stands behind the people of that room.
- **Not a fault: the other 13 of the 17.** They stand in the open area, where the measure does not describe the picture: a building's landmark is a flat front on its wall and not a card, landmarks are drawn at most 4.2 tiles tall, and the camera turns. Each was drawn with the player six tiles away to the north, east, south and west where one can stand there, the camera looking at the person: every one of the 13 is seen whole from at least one side. What hides one from another side is a building, a tree, a cliff, a gate or a free-standing landmark between the player and the person, as in any town. The open area therefore gets no check.
- **Not covered:** the 2D fallback renderer has no such hole, so stored rooms look there as before; with two hidden people in one room only the nearer one is shown.

### #345: the painted backdrop stopped and a flat slab filled the bottom of the screen

- **Seen in:** `rooftop-post` (Rooftop Express), round F: the Clock Tower, the pits of Harbor Roofs and the Lighthouse Pier; severity minor; area runtime, side view. Any side-view area with the camera low in it.
- **Symptom:** the fence and houses end in a straight line at 72% of the screen's height, with one flat grey colour from wall to wall below.
- **Root cause:** in `packages/runtime/src/render2d/sky.ts` a layer moves up with the camera by up to 0.18 of the screen's height, and what lay below it was a white sprite in the layer's tint, which knows nothing of the picture's own colours. The haze over the layer also ended at the same line.
- **Fix:** below each layer hangs a band that scrolls with it: the picture's own bottom row carried down, evened out to its mean colour and darkened toward the bottom; the haze fades out over the same band. The picture itself is neither moved nor stretched.
- **Check:** `packages/runtime/src/render2d/sky.test.ts` (from the top to the bottom of a 190-tile area, painted and drawn layers: the band reaches the bottom of the screen and no plain white sprite is on it).
- **Rule:** what continues a picture is made from that picture, never from a flat colour.
- **Not covered:** the band is a fade, not more painted city.

### #348: the first frame looked past the first person to talk to

- **Seen in:** `palm-castaway` (Raft Home), round F; severity minor; area runtime, open worlds.
- **Symptom:** "Talk to Captain Rosa, 2 m" over an empty beach: she stands beside the picture.
- **Root cause:** the camera's first heading came from the buildings around the start (`bestYaw`, and for chase the free space behind the hero). Nothing asked where the first step is, and the guide is silent through the title and the intro, when that heading is chosen.
- **Fix:** when play begins, chase and first person turn once to the guide's first target if it is within `FACE_NEAR` tiles and in sight (`faceYaw` in `render3d/open/rig.ts`). Chase keeps its heading when that already shows the target, else takes the nearest free one where the hero does not cover it. `startFace.ts` gives up for good once the player looked round, moved, drove or loaded a game elsewhere. Overhead is unchanged.
- **Check:** `packages/runtime/src/render3d/open/startFace.test.ts` (the three cameras at the stored positions, on 16:9 and on an upright phone).
- **Rule:** the first frame of a game shows its first step when that step is near.
- **Not covered:** a target behind a wall or farther off is not turned to; a landmark card can still cut through a person standing against it.

### #349: a Stone Axe was held as a sword

- **Seen in:** `palm-castaway`, round F; severity minor; area runtime, first person. The same class: every Hand Axe was bare fists ("hand"), an Oar with a "blade" a sword, Brass Knuckles a club, a Throwing Spear a pistol.
- **Symptom:** a dark sword with an orange crossguard in the hands of a player whose weapon is an axe.
- **Root cause:** `heldKind` (`packages/runtime/src/render3d/viewmodel.ts`) searched id, name and look words together for "blade", and had no axe for a weapon.
- **Fix:** the last known noun of the name decides, then the id's, and the look only when both are silent. A weapon can be an axe, a pick or a shovel. The axe's head is turned so that its blade shows; it was drawn edge-on.
- **Check:** `packages/runtime/src/render3d/viewmodel.test.ts` (the stored weapon, and a table of names whose looks all say "blade").
- **Rule:** what a thing is comes from its name; look words describe its parts.
- **Not covered:** a hammer, a wrench and an oar share the club's model.

### #350: the Eat buttons were as big as the food's pictures

- **Seen in:** `palm-castaway`, round F, and every game with hunger whose food has a picture; severity minor; area runtime, HUD. The pay line of a side job (`CityHud`) had the same fault.
- **Symptom:** pictures 100 pixels high under the Food bar, over the small map and the shell counter, their labels outside their boxes.
- **Root cause:** a picture in the HUD fills its box (`.gx-img` is 100% wide and high), so each place that shows one must give a size, and `.gx-fl-eat` and `.gx-city-tally` gave none.
- **Fix:** a size rule for both (`flesh/fleshStyle.ts`, `flesh/cityStyle.ts`).
- **Check:** `packages/runtime/src/ui/iconSize.test.ts` reads every use of `ItemIcon` and `OwItemIcon` and fails on one without a size rule round it (it names both places on the old styles).
- **Rule:** every item picture in the HUD stands in an element with a size rule for `.gx-img`.
- **Not covered:** no machine check measures the boxes with food in the bag (#140); measured by hand at 1280x720, 844x390 and 390x844 nothing meets the small map. On a phone held sideways a hint card still covers the food row while it shows.

### #342: an African savanna drawn as an English garden

- **Seen in:** `savanna-lens` (`docs/study/2026-12-23/`).
- **Symptom:** cherry blossom, sunflowers, rose lamps, green lawn and a jeep parked by a cottage in Golden Hour Safari; no lion, elephant, giraffe, rhino or zebra to show.
- **Root cause:** the vocabulary has no savanna, so the brief filed the regions under meadow, forest, swamp and mountain, and the picker drew those sets. The library had none of the animals.
- **Fix:** `african_savanna` is a reading of the game's own words in `culture.ts`, scored like a culture: one sure word, or two hints. Under it the `GARDEN` pieces are foreign and pieces with the role lead whatever biome they are filed under. 48 pictures (`docs/ASSETS.md`, "Art of a culture"). `figureOf` knows the animals; `judgeLook` no longer calls a drawn lion a wrong kind because its fixed vocabulary has no lion.
- **Check:** `packages/pipeline/src/assets/study-f-savanna.test.ts`, on the stored spec.
- **Rule:** a setting the biome list lacks is read from the game's words, never forced into the nearest biome's set.
- **Not covered:** the pavement and the backdrops are still the ones of the biome. The stored game keeps its pictures until it is made again.

### #351: a jungle temple of brick apartment blocks

- **Seen in:** `palm-castaway` (`docs/study/2026-12-23/`).
- **Symptom:** every house of the temple district is a brick or timber town house.
- **Root cause:** no facade belongs to the temple biome, so `STREET_FALLBACK` handed over a texture with the role `wall`. The renderer takes a facade only from art with the role `facade`, refused it, and painted its stand-in house, which was brick or stucco for every biome it did not list. The two sides disagreed and neither said so.
- **Fix:** the picker (`BUILT_LIKE` in `open.ts`) names for each such biome one whose real facade, roof and pavement are honest: stone for temples, ruins and volcanoes, a hut for a swamp. The painted stand-in follows the biome too (`facadeStyles` in `fallbackArt.ts`: stone, or planks and stone). The renderer's rule is one function, `takesArt` in `render3d/open/layers.ts`. A wall texture is not accepted as a facade: it has no windows.
- **Check:** `packages/pipeline/src/assets/study-f-places.test.ts` (every street pick of three stored worlds carries its part's role) and `packages/runtime/src/render3d/open/facadeArt.test.ts`.
- **Rule:** a picker's fallback must satisfy the same rule the renderer checks.
- **Not covered:** the temple district still has a town's street plan and four-floor houses (`STYLE_BY_BIOME`).

### #351: a hall of iron veins drawn as a shipwreck

- **Seen in:** `palm-castaway`, `landmark:iron_vein_hall`, `poi:ruin:temple`.
- **Symptom:** a beached ship in the middle of the temple.
- **Root cause:** the only piece with the roles `poi` and `ruin` for that district was the shipwreck. The rule that keeps wrecks out looked for the word "wreck" and the picture is named "Shipwreck"; and when nothing but a wreck was left in a step, the step kept it.
- **Fix:** `isStrayWreck` reads "shipwreck"; a step of a place that holds only stray wrecks is passed over.
- **Check:** `packages/pipeline/src/assets/study-f-places.test.ts`.
- **Rule:** a wreck is drawn only for a look that says wreck.
- **Not covered:** the hall is now a ruined watchtower: stone, but no hall.

### #55: a castaway drawn as a hermit crab

- **Seen in:** `palm-castaway`, `player`.
- **Symptom:** the hero, a young castaway in torn clothes, is a crab with a shell.
- **Root cause:** no word of the look was in the list of words for people, so any body could win.
- **Fix:** `castaway`, `survivor`, `photographer` and `firefighter` are people, and a look that lists human clothes and names no species is a person (`plainClothes` in `figure.ts`). Such a person is not drawn in the costume of a ninja, mage, pirate or knight unless the look names it.
- **Check:** `packages/pipeline/src/assets/study-f-places.test.ts`.
- **Rule:** clothes make a person when no word names another body.
- **Not covered:** the hero is a courier in a cap and jacket; the library has no castaway.

### #309: a bakery drawn as a statue, a fire engine as a tanker

- **Seen in:** `engine-nine` (`docs/study/2026-12-23/`).
- **Symptom:** the Old Bakery is a statue, the fire engine a fuel tanker, the school a fountain.
- **Root cause:** landmarks were searched only among the art of the region's biome, so a building was drawn by whatever stood there; and a heavy vehicle of one trade could stand for any other.
- **Fix:** a landmark is drawn by the building of its name wherever that is filed (`namesakeOf` in `open.ts`), a building is never drawn by a statue or a fountain, and a tanker, tow truck, bus or tractor only where the look names it (`ONE_JOB`).
- **Check:** `packages/pipeline/src/assets/study-f-places.test.ts`.
- **Rule:** the name of a place outranks its biome.
- **Not covered:** the library has no fire engine: Engine Nine is a plain box truck, and it is not red because too little of it is coloured to turn.

### #317, #55: rooftops drawn as a country garden, two key cards alike

- **Seen in:** `rooftop-post`, `derelict-nine` (`docs/study/2026-12-23/`).
- **Symptom:** a district of rooftops with meadow scenery and a well for the post office roof, mailboxes as altars; the blue and the red access card as the same card.
- **Root cause:** the biome `village` decided the set although every region was a roof; `altar` objects dropped the name of the thing; and an item's colour was not read.
- **Fix:** `ROOFS` in `slots.ts` draws a village, farm or meadow of rooftops with the city set; a mailbox or a blind keeps its name as a thing (`ALTAR_BOXES`); a colour in the name of an item counts, and a key item called a card is a key card (`items.ts`, `kind.ts`).
- **Check:** `packages/pipeline/src/assets/study-f-places.test.ts`.
- **Rule:** the words of a region outrank its biome; a colour in a name is part of the thing.
- **Not covered:** open worlds do not get the rooftop reading.

### #55: the inside of a body drawn as an alien forest

- **Seen in:** `white-cell` (`docs/study/2026-12-23/`).
- **Symptom:** blood vessels and organs are alien trees and lava.
- **Root cause:** the library has no such art and nobody said so.
- **Fix:** no new art. `thinArtNote` tells the creator that the places are stand-ins, and germs read as blobs in `figure.ts`.
- **Check:** `packages/pipeline/src/assets/study-f-places.test.ts`.
- **Rule:** where the library has nothing, say so.
- **Not covered:** the pictures themselves, and the hero, who is still a small robot.

### #337: a deck of a station drawn under an alien sky

- **Seen in:** `derelict-nine`.
- **Symptom:** moon, stars and mountains behind the hydroponics deck of Hollow Orbit.
- **Root cause:** the backdrop follows the biome (`alien`, chosen for the plants). The indoor reading of #146 covered only the streets of open worlds.
- **Fix:** `indoorBackdrop` in `setting.ts`: in a regional game set on a station or ship, or in a region whose name is a hold or a bunker, the far pictures are those of a room, unless the text places the region outside. The side view paints no sun, moon, stars or clouds when the far picture belongs only to roofed biomes (`roofed` in `packages/runtime/src/assets/biomes.ts`). The plants stay.
- **Check:** `packages/pipeline/src/assets/study-f-places.test.ts` and `facadeArt.test.ts`.
- **Rule:** inside is read from the words, not from the biome.
- **Not covered:** the palette behind the pictures is still that of the biome.

### #344: a postmaster with a blue face

- **Seen in:** `rooftop-post`, `npc:postmaster_pim`.
- **Symptom:** Pim has blue skin.
- **Root cause:** the match model may ask for a colour turn of up to 180 degrees and the renderer turns the whole picture; it cannot mask skin.
- **Fix:** `skinHue` in `figure.ts`: a picture of a person or an animal takes no turn above 15 degrees, in `resolve.ts`, `reference.ts` and where two characters share a picture.
- **Check:** `packages/pipeline/src/assets/study-f-places.test.ts`.
- **Rule:** no turn that would move skin.
- **Not covered:** stored games keep the turn they were made with. Two characters who share a picture are now harder to tell apart.
### #301, second half: nothing could ease the spikes

- **Seen in:** `pharaoh-tiles` and `museum-night`, round F; severity minor; area sim, balance pass.
- **Symptom:** once falls on spikes stopped easing the enemies, they eased nothing: a place too hard because of its hazards shipped as written, and a game with one life lost to a hazard could not be saved by the balance pass.
- **Root cause:** hazard damage was a fixed share of health, written twice in the simulation (hazard tiles and pits, trap objects), and read no balance key.
- **Fix:** simulation version 4 (`SIM_HAZARD_EASE`). `hazardDamage` in `packages/sim/src/stats.ts` is the one place both read; it multiplies by the balance key `hazard.damage`, held between `HAZARD_EASE.floor` and 1. `easeHazards` in `packages/verify/src/dynamic/hurt.ts` lowers the key when a place costs more falls than the difficulty allows and hazards caused some of them, in the balance stage and in the human stage. The one replay of a one-life run (`human.run_lost`) uses the lowered number. The creator's list and the issues name the hazards.
- **Check:** `packages/sim/src/player/hazard-ease.test.ts`; `packages/verify/src/dynamic/hurt.test.ts` (`flooded-mine` on world seed 15838: its one life is lost to a pit at version 3, won with hazards at 0.5 at version 4); `packages/verify/src/dynamic/human/hazard-ease.test.ts` (the one-life replay); `packages/pipeline/src/rebalance.test.ts` (a republish keeps the lower number).
- **Rule:** whatever a playtest can name as the cause of a fall has a number the balance pass can lower.
- **Not covered:** since the bot stopped cutting corners past spikes (#99) nobody falls on a hazard in the two games of the issue on their stored seeds, so nothing is eased there. The number is one for the whole game, not per place. In a game that respawns, the test player's playthrough is not repeated after easing, as with enemies.

## Round F: proving

### #291: a side-view hero who starts with no moves crashed the test player at 0 s

- **Seen in:** `rooftop-post` ("I learn a new move on each street"), round F, live job; severity blocker; area verify
- **Symptom:** the build stopped after 208 s with no game. Every playtest crashed at 0 s with "Cannot read properties of undefined (reading 'maxClimb')", on every world seed. That the live plan's hero had no starting move is inferred from the plan and the matching codes; the spec was not read.
- **Root cause:** `SideNav` kept the jump envelope beside a key made of the ability list joined by commas. The key started as `""`, which is also the key of an empty list, so for a hero with no moves the envelope was never worked out, and a definite-assignment `!` hid that from the type checker. `combat.ts` held a second copy of the same cache with the missing guard. Every stored side-view game starts with at least one move, so nothing had run the case.
- **Fix:** one memo for both, `EnvelopeMemo` (`packages/verify/src/dynamic/envelope.ts`), which holds the key and the value together and starts as nothing. The other caches of the bots (`nav-top.ts`, `open/nav.ts`, `open/drive.ts`, `bot.ts`, `count.ts`, the human layer) were read for the same fault: none has it.
- **Check:** `packages/verify/src/dynamic/no-moves.test.ts` plays `side_emberwake` without its starting move through `verify()`. The rebuilt Rooftop Post (`docs/study/2026-12-23/data/rooftop-post/repro/after.ts`) without loose objects is won on seeds 1 to 4; with them it is stuck beside a bounce pad, which is a fault of its own.
- **Rule:** a cache starts as "nothing held", never as a key that a real input can have, and never behind a `!`.

### #293: a crash of our own test player was told as a level that is too hard

- **Seen in:** `rooftop-post`, round F, live job; severity major; area pipeline, verify, server
- **Symptom:** the creator read "We could not make the jumps, hazards, moving platforms and climbs in [all five places] playable ... ask for a shorter or easier game", although no level was ever played. The ladder ran for two minutes, `failure.stage` was "assets", and neither the message nor the stack could be found by an operator without the private record, which did not hold the stack.
- **Root cause:** `NAV` in `stages/fixes.ts` classed `playtest.bot_error` and `verify.stage_failed` with unreachable ledges, so a crash got new seeds and every cut of the ladder, none of which can mend it, and the failure sentence never looked at the codes. Verify kept the first line of the error only. The server named the first stage still marked running, and the art stage runs beside verification. The open-world ladder did not class `playtest.open_bot_error` at all: it went through its sure path and last rungs and then named a mission as unplayable.
- **Fix:** a class of its own, `engine`, and `engineFault` (`packages/pipeline/src/stages/engine-fault.ts`): one other world seed, then stop with `engine.test_player_crashed` and a sentence that says the fault is ours. An open world where only some missions crashed also tries the sure path. `VerifyReport.crashes` carries message and frames into the build record and into one log line, `engine fault`. `Job.failure.kind` is `engine`, and its stage is the one the pipeline was in. An edit stopped by a crash is told the same and gets no second rewrite.
- **Check:** `packages/pipeline/src/stages/engine-fault.test.ts` (the bot is made to throw: two full runs, no rung, the sentence, the stack; a crash on one world only ships the other; the open-world cases), `packages/server/src/jobs/record.test.ts` (kind, stage, record, log line), `packages/pipeline/src/revise/revise.test.ts`. A game whose levels fail keeps its sentence: `packages/pipeline/src/stages/core.test.ts`.
- **Rule:** an exception in our own code is never a verdict on a creator's game: it has its own class, its own sentence and its stack in the record. A new code for a thrown error goes into the `engine` class.
- **Not covered:** the progress page still marks every stage that was running as failed, the art stage included.

### #310: A game that promises locked doors and new moves never gets the ladder's last resort

- **Seen in:** derelict-nine (Hollow Orbit), round F; severity blocker; area pipeline (the regional ladder). Related: #243 (the last resort), #67 (locks in the core).
- **Symptom:** the build stops with a sentence that lists every kind of challenge and every place the game had. The same plan without the checklist line about access cards ships.
- **Root cause:** `verifyAndRepair` (`packages/pipeline/src/stages/repair.ts`) kept a refused step as the last resort only when the ability gates were all it lost. `openFix` and `spineFix` remove key gates and ability gates together, so with locks also in the core two lines were lost, nothing was kept and the ladder ended. `coreFailureReason` was given the core and the authored game, never the report, so it could not say what failed.
- **Fix:** when a step loses exactly those two promises, a variant that keeps one of them is built from the same game: `openAbilitiesFix` (`stages/fixes.ts`) opens the ability gates and keeps the key gates away from the places that failed, or one key gate when every lock touches them. It is played as the last resort. A step that loses both is still never played. `whereItFailed` gives the reason the place, and the step the test player was on, from the last game played.
- **Check:** `packages/pipeline/src/stages/last-resort.test.ts` on the stored `cards-s1.json`: only a game without ability gates passes, and it ships with a key gate and the creator's lines; only a game without both passes, and the job fails naming the place and the step. `replay.ts --ladder --wide --budget 300000` on `cards-s1.json`: FAILED before, now `last_resort`, five of five regions, with the Red Access Card door kept.
- **Rule:** a last resort gives up one promise, by name, and keeps the others. When a step loses several, the ladder builds the variant that loses the fewest instead of counting the lines. A failure says where and what failed, not what the game was.

### #296: "A puzzle game for children" ships without one puzzle

- **Seen in:** pharaoh-tiles (The Scribe and the Sun), round F; severity blocker; area pipeline (the regional ladder). Related: #67 (the same step, for locks), #38 (the core).
- **Symptom:** the request asks to push blocks onto plates; the shipped game has no block, no plate and no way that waits for a switch. The change list says each place lost its puzzles, and the game is published as a success.
- **Root cause:** the core (`packages/pipeline/src/stages/core.ts`) left puzzles out on purpose, so a `stealth_puzzle` game was held to its hazards only, and `coreLost` was empty for a game with no puzzle. `openFix` cuts every gate and every puzzle beat of every place, whichever place failed. The checklist line about the puzzles is `manual`, which always passes. What first failed in the live job is not known: its build record was not read.
- **Fix:** puzzles join the core when the genre or a checklist line promises them. In such a game the ladder tries another kind of puzzle in the failing place (`puzzleKindFix`, `stages/fixes.ts`), then opens and cuts in that place only, following the last run. `bare` and `spine` keep a puzzle, a step that leaves none is refused, and a game that ends with none fails.
- **Check:** `packages/pipeline/src/stages/puzzles.test.ts` on the stored game with a puzzle beat back in each place: the core holds the puzzles, the whole-game cut loses it, a failure in one place leaves the other places' puzzles and gates alone, and a game that passes only without puzzles fails. The same spec passes full verification (three runs won). The Drowned Archive (2026-12-14), which `open_here` shipped without its plate puzzle, now ships at `puzzle_kind` with a puzzle.
- **Rule:** what the genre is named after is in the core, counted by what the world builds and not by the beat's name; and a step that answers a failure acts where the failure is.
- **Not covered:** a `puzzle` beat in an overworld, an arena or a town builds only a sign. The spec cannot ask for a block and plate, a torch order or a glyph match by name, so the kind a place gets is the generator's choice; the prompt was not made again.

### #311: a hub's "secret" wall stood in the doorway of the room

- **Seen in:** the reconstruction of `derelict-nine` ("Hollow Orbit", round F; the game itself was never published) and `tide-knight`; severity major; area worldgen
- **Symptom:** a breakable wall two tiles high closed the way into a room; a gun fired from the floor broke only its lower half. The test player stopped there and the build blamed the level.
- **Root cause:** `fillBeat` in `packages/worldgen/src/side/hub.ts` set two breakable tiles at the chamber's first or last column without asking whether that side had a doorway. Nothing was hollowed out and the item lay in the open. `checkWorld` lets a body through a breakable tile, so it reported the world as fine.
- **Fix:** behind `GEN_SECRET_HOLLOW` (generator version 3): the secret is a hollow in a side wall without a doorway, in its own chamber or the nearest that has one, else in a crate. A step stands before the face, so level shots from the step and the floor break both halves. Compile gives the version to every side-view game with a hub.
- **Check:** `packages/worldgen/src/side/hub.test.ts` (seeds 1 to 40 of the reconstruction and of tide-knight: no breakable wall in a doorway, the item in the hollow, the step in front; stored games byte for byte as before). The old generator puts 95 of 120 and 29 of 40 walls in a doorway.
- **Rule:** a generator closes a way only after it has asked which ways are there, and a wall that must be shot is reachable at both heights from where the hero can stand.
- **Not covered:** the two-tile faces of the `secret` pieces in `side_linear` and `side_vertical` close only their own hollow, but a hero with only a gun still needs a jump shot for the upper half. `checkWorld` still counts any breakable wall as passable: a rule there would change results for stored games.

### #313: a flattened hub put every way's gate before every way out

- **Seen in:** the reconstruction of `derelict-nine` (round F) after the repair step "Simplifying the levels", and `tide-knight`'s village flattened the same way; severity major; area worldgen
- **Symptom:** the repair meant to make a stuck level easier made one that cannot be finished: the shop's key door, the seal and the wall-jump gate stood in a row before the free way to Hydro Bay.
- **Root cause:** `packages/worldgen/src/side/linear.ts` built the gates of all forward exits one after another on the ground line and placed the exits after the last one. That is harmless with one way on; a hub has several. A gated `door` object of the spec was built across the line as well, whether or not the player could open it by then. Players coming back from any later region arrived at the far end, behind all the gates: that locked the test player in on the one seed the study's trial change did not solve. A hub had the same fault in small: the door of a gated roof exit stood on the floor of the goal room, before its free doorway (3 of 40 seeds of `base-s1`), and a pillar of the chamber above could fill an exit's shaft.
- **Fix:** behind `GEN_OWN_GATES` (generator version 3): each gate stands only before its own exit, beside the path; a door that cannot be open by then is a raised room beside the path; the player comes back in front of the exit they took; a hub's gated roof exit carries its gate itself. The porch of such a room is wide enough to stand on, because the verifier's gate probe (`checkGates`) starts the player up to five tiles before the door. Compile gives the version to side-view games with a gated way next to another way, and to those with a locked door that belongs to no exit.
- **Check:** `packages/worldgen/src/side/linear.test.ts` (one free and two gated exits: the free one is reached with no ability and every gated door shut, the gated ones are not; the two flattened study specs pass `checkWorld`, on seeds 1 to 12 in the test and 1 to 40 when it was made, where the old generator passes none; stored games byte for byte as before); `packages/worldgen/src/side/hub.test.ts` (`base-s1` passes on seeds 1 to 40).
- **Rule:** a gate guards one way. Before a gate goes across a path, the generator names what lies behind it, and nothing free may be among it; an arrival never lands behind a gate the player has not opened.

### #314: the switch of a sealed door stood on a chest's spot

- **Seen in:** the reconstruction of `derelict-nine` (round F); severity minor; area worldgen
- **Symptom:** the first press of Interact opened the chest, the second turned the switch on, the third turned it off and the door was sealed again. The test player stopped beside it.
- **Root cause:** `packages/worldgen/src/side/hub.ts` put the switch at the middle of the chamber, where a lone treasure beat also puts its chest; no placement looked at what already stood there. The host spots of `side/linear.ts` had the same fault: on a narrow platform every spot fell back to the middle (a person and the power switch in the flattened Docking Ring on 24 of 40 seeds, two chests or a chest and a checkpoint in tide-knight's Echo Caves).
- **Fix:** behind `GEN_OWN_SPOT` (generator version 3): both layouts take the nearest free ground out of reach of every other thing the player uses (`SideKit.nearestOwn` in `side/kit.ts`).
- **Check:** `packages/worldgen/src/side/hub.test.ts` ("everything the player uses has a spot of its own"): seeds 1 to 40 of the reconstruction, where the old generator puts 15 of 80 seal switches on a chest, and the linear stages of two games.
- **Rule:** a generator never writes a fixed position for something the player uses; it asks for a free one.
- **Not covered:** a switch that opens a seal can still be turned off again by a second press; that is a rule of the simulation. A plain linear game gets no generator version, so its host spots stay as they were.

### #292: a bounce pad on the route trapped the test player for good

- **Seen in:** the rebuilt `rooftop-post` and two working games with one pad added, round F; severity major; area verify
- **Symptom:** "no progress for 90s" with the bot going straight up and down on the pad (six of nine runs), so a good level read as a softlock and the ladder began to cut it. A person holds a direction and is off it.
- **Root cause:** over no known ledge `SideNav.drive` lets physics settle and holds no direction in the air. That is right for every fall that ends on ground, but a pad throws the player up again on every touch, so the fall never ends. The navigator did not know the pad exists.
- **Fix:** `leavePad` in `packages/verify/src/dynamic/nav-side.ts`: in the air above a pad, no higher than it throws, the bot tests holding on the way it was going, then the other way, with the sim as the forward model, and keeps the first that lands on known ground without a death or a hazard's return. Every other fall is steered as before, so a game without a pad is played exactly as before. The bot does not plan hops that use a pad: worldgen never needs one.
- **Check:** `packages/verify/src/dynamic/bounce-pad.test.ts` (a pad in `side_emberwake`'s Pinewood, two world seeds: a softlock before, won now). The nine runs of `docs/study/2026-12-23/data/rooftop-post/repro/pad.ts` have no softlock.
- **Rule:** an object that moves the player by itself needs an answer in the bot before levels may hold it; "let physics settle" is only an answer where physics settles.
- **Not covered:** the rebuilt Rooftop Post with loose objects now passes the pad and is stuck further on, in Washline Row, by a loose `moving_platform` laid at floor level: it does so without the pad too, and without that platform all four seeds are won. The bot counts itself as riding the platform while it stands on the floor the platform slides over, and paces between the two.

### #312: the test player did not notice a door it had opened from across the map

- **Seen in:** the offline rebuild of `derelict-nine` (Hollow Orbit), world seeds 2 and 3, round F; severity major; area verify
- **Symptom:** the bot pressed the right switch, then gave up with "blocked by ability double_jump" on a level that needs no double jump.
- **Root cause:** two. The side-view route map treats a door whose gate is met as open, but it was drawn again only when a solid cell or the player's abilities changed. The sim moves a door only within about 18 by 12 tiles of the player, so a switch further away changed no cell and the old map stayed. Then the search for a missing ability drew a fresh map for each ability it tried; the fresh map had the door open, a route was found, and the first ability tried got the credit.
- **Fix:** `SideNav.refresh` also reads the state of every gate in the area (`gateSignature` in `packages/verify/src/dynamic/bot.ts`). `abilityBlockers` in `nav-side.ts` first draws the map with no added ability: if that alone opens a route, nothing is blamed and the map is drawn again.
- **Check:** `packages/verify/src/dynamic/far-door.test.ts`: the two rebuilt worlds reach Hydro Bay; a map left out of date on purpose is drawn again; a door out of the sim's reach is on the route as soon as its flag is set. The top-view case passes on the old code too: `TopNav` reads the gates while it plans, so it never had the fault.
- **Rule:** a cached map is keyed on everything it was drawn from; and a search that asks "what would help" first asks whether anything is needed.
- **Not covered:** in Hydro Bay the bot then stands still on the floor below the Root Warden until the softlock limit, on both seeds. That is one of the stalls the study left unexplained and was not looked into.

### #301: Falls on spikes make the enemies softer and leave the spikes alone

- **Seen in:** pharaoh-tiles, museum-night, round F; severity minor; area verify (balance pass, human layer).
- **Symptom:** the shipped balance holds `jackal_statue.damage` 0.35 and `night_guard.damage` 0.35, although the bots fell on spikes. The enemies are harmless and the place is as hard as before.
- **Root cause:** the region record held one number for deaths and one for damage. `balanceRegions` and the region loop of the human stage lowered the damage of every enemy of the place for any fall.
- **Fix:** `packages/verify/src/dynamic/hurt.ts` splits a place's damage and falls by source from the simulation's `player_hurt` events. Only enemies that dealt the damage are eased. Falls on spikes, into pits and to traps are named in `playtest.region_hard`, `human.region_hard` and the creator's line, and ease nothing.
- **Check:** `packages/verify/src/dynamic/hurt.test.ts` (every fall on spikes: no number moves; both stored games keep their enemies' numbers; ronin-bridge still eases the enemies that dealt its falls), `packages/pipeline/src/rebalance.test.ts` (a republish keeps the published, softer number; with the bot of #99 off the spikes the fresh pass of pharaoh-tiles reads 1.25 for the statue, the existing rule for a place that costs almost no health, and the republish still ships 0.35).
- **Rule:** a number is eased for what it caused. A measurement that feeds the balance says what it measured, not only how much.
- **Not covered:** the spikes themselves: see "#301, second half" under "Round F: world". A hit with source 0 does not say whether it was a tile, a pit or burning; the tile under the player and the status flags decide.

### #86, round F: a shop sells what the game can never pay for

- **Seen in:** ronin-bridge, round F; area verify (world count, shop prices). Related: #86 (round A, the Steel Quill), #115 (open worlds).
- **Symptom:** the Lacquered Bracer, which the request names, costs 15 coins and Iron Armour 30. The whole game pays 22 coins at most and 13 on average, and the bots reach the boss with 2 to 5.
- **Root cause:** `countWorld` counted the drops of every enemy as endless, although a killed enemy stays gone in a regional game, so `world.shop_unaffordable` never ran. The warning `human.shop_named` was right, but the human stage may not edit the game and the playtest stage looked at each shop's cheapest item only.
- **Fix:** `packages/verify/src/dynamic/drops.ts` says which enemies come back, by the simulation's rules, and counts the drops of the others once. A price above the most the world can pay is lowered to the expected income. The playtest stage lowers a good the brief names to what its bots took in before the boss. No drop is raised and no price goes up.
- **Check:** `packages/verify/src/dynamic/drops.test.ts` (the stored game: at most 22 coins, Iron Armour named; after verification the bracer is within every bot's purse before the boss), `packages/verify/src/dynamic/world.test.ts`, `packages/verify/src/dynamic/human/shops.test.ts`.
- **Rule:** a source is endless only when the simulation brings it back. "Can it ever be bought" is asked of the most the world can pay, "what should it cost" of what a first play takes in.
- **Not covered:** the static checks still treat any enemy drop as endless. A good that is neither named in the brief nor beyond the world's money keeps its price.

### #99: the top-view bot cuts the corner of a spike beside a free lane (round F case)

- **Seen in:** `museum-night` (The Lantern Girl), round F: the Grand Galleries and the Lower Vault, stored seed 1025527966; first seen in `hotel-heron`, round A. Severity major at generator version 3, where the room is the only way to the one Red Key Card; area verify.
- **Symptom:** the bots lose 4 to 5 lives on spikes in the stored game and, built at version 3, never get through: 6 falls in the same room, then "no progress for 90s". The room has free lanes: two clear rows from door to door and clear columns at x 7 to 9 and x 13.
- **Root cause:** two faults in `packages/verify/src/dynamic/nav-top.ts`. The grid search priced only the cell a step ends on, so a diagonal step past the corner of a spike cost no more than open floor, although the body is 0.7 wide and touches it: the plan went from (13,47) to (12,46) through the corner of the spike at (12,47). And after a hazard had put the player back, the bot kept the old plan for up to 45 ticks and walked from the safe spot straight at a waypoint on the far side of the spikes. The price of 40 for a hazard cell (round A's fix) covers neither. The generator is not at fault here: the lanes are there.
- **Fix:** a diagonal step beside a hazard cell costs what crossing it costs, and the bot plans again when it stands farther from where it was than a dash could carry it.
- **Check:** `packages/verify/src/dynamic/hazard-lane.test.ts`: a small spike field with a free lane (4 touches before, 0 after), the same field with the player put back (fails without the second half of the fix), and `museum-night` as stored with all three skills (4 to 5 falls on spikes before, none after).
- **Rule:** the price of a step counts every cell the body passes over, not only the one it ends on, and a plan is thrown away when the player is moved by something other than their own steps.

### Two block-and-plate rooms in one place: the bot took the first block off its plate again

- **Seen in:** `museum-night`, round F, on world seeds other than the stored one (9 of 21 worlds at generator version 3); no issue of its own; area verify.
- **Symptom:** the bot solves the first plate, walks to the second room, goes back and pushes the first block off its plate, puts it back, and so on until the time runs out ("blocked by flag grand_galleries_seal_2"). On some worlds it falls 13 to 15 times to the lasers it switches on again.
- **Root cause:** the plan names the block nearest to the plate (since #170), but `pushStep` in `packages/verify/src/dynamic/push.ts` then took the first push block of the place within 30 tiles of it, which can be the other room's.
- **Fix:** `pushStep` takes the push block nearest to the one the plan names.
- **Check:** `packages/verify/src/dynamic/two-plates.test.ts` (`museum-night`, world seed 5: stuck before, won after).
- **Rule:** the code that carries a step out acts on the very thing the plan named, never on the first of its kind.

### (no issue yet): a loose moving platform at floor level sent the test player back and forth for good

- **Seen in:** the rebuilt `rooftop-post` with loose objects, round F: all 8 runs (two story variants, four world seeds) stopped in Washline Row; severity major; area verify
- **Symptom:** "no progress for 90s; tested 20 jumps to a moving platform and none landed" while the bot stood on open floor.
- **Root cause:** a loose `moving_platform` has no path in its placement, so the sim slides it four tiles along the floor, its top level with the ground. `SideNav.current()` asked about platforms before it asked about floors, so each time the platform passed under the bot's feet the bot counted as riding it and planned a new route. The route map also held the platform as standing still.
- **Fix:** in `packages/verify/src/dynamic/nav-side.ts`, mapped ground under the body's centre wins over a platform at the same height, and a platform without a path gets the path the sim gives it.
- **Check:** `packages/verify/src/dynamic/loose-platform.test.ts` (one place for the whole slide; two on the old code). All 8 runs of the rebuilt game are won.
- **Rule:** what the bot stands on is decided by the ground first; something that only passes through that ground is not a place.
- **Not covered:** the platform itself. A person sees a slab slide along inside the floor: harmless and of no use. Making it a lift (tried behind generator version 3) lost 4 of the 8 runs: the bot boards a lift and waits up to 12 s for each goal it cannot reach from there, and failed goals come back after 15 s, so it never gets off. The lift was left out; it needs `SideNav.ride` to give up first.

### (no issue yet): a boss woke through the floor and held the player one storey below it

- **Seen in:** the reconstruction of `derelict-nine` (Hollow Orbit) at generator version 3, world seed 2, Hydro Bay; severity critical (a person is trapped too); area sim
- **Symptom:** the test player stood still on the floor below the Root Warden until the softlock limit.
- **Root cause:** a dormant boss woke at `FEEL.bossWakeRange` in a straight line, walls and floors or not. The fight then keeps the player inside the arena's columns, and in side view that has no height: a player on the storey below stood between two walls nobody can see, under a boss nobody could reach.
- **Fix:** simulation version 4 (`SIM_BOSS_ROOM`, `packages/sim/src/boss/machine.ts`): a side-view boss with a room of its own wakes when the player enters that room. Stored games keep the old rule.
- **Check:** `packages/sim/src/boss/own-room.test.ts` (both rules).
- **Rule:** a fight starts where it can be fought; what locks the player in is asked for the room, not for a distance.
- **Not covered:** a top-view boss still wakes at a distance through a wall; its arena holds the player in both directions, so nobody is locked outside it.

### (no issue yet): a hub's sealed rooms had no doors, and holes in their floors

- **Seen in:** the same reconstruction, Hydro Bay and Docking Ring, all four world seeds; severity major; area worldgen
- **Symptom:** the player ran against nothing at the edge of an ambush room; in the boss room they fell down the ladder shaft in the middle of the fight and could not come back up; beside the ladder to a roof exit a second shaft went down, and the bot fell into it over and over.
- **Root cause:** `fillBeat` in `packages/worldgen/src/side/hub.ts` marked the room as sealed and placed no door, so only the sim's invisible clamp held the player, and that clamp has no height. Fight rooms could also merge into a wide hall. The shaft of a roof exit went to a fixed column, whatever ladder was already there.
- **Fix:** generator version 3. `GEN_SHUT_ROOMS`: a door in every doorway of a room that seals and a hatch over every ladder, open until the fight starts; such a room never merges. `GEN_OWN_SHAFT`: the exit ladder takes the nearest column with solid floor around it.
- **Check:** `packages/worldgen/src/side/hub.test.ts` (seeds 1 to 40; stored games byte for byte as before).
- **Rule:** a room that locks shows its doors, and it locks every way out, up and down included.

### (no issue yet): the test player gave up in a sealed room, on long climbs and on a hunt behind a door

- **Seen in:** the same reconstruction, once the two faults above were gone; severity major; area verify
- **Symptom:** four stalls. An ambusher still hidden kept a room shut and the bot walked against the edge; the last foe was a flyer out of reach and the bot turned to a foe outside; a 26-row ladder and a 13-row slide down a shaft "did not land"; a foe to defeat stood behind a door whose switch was next to the bot.
- **Root cause:** `sealedIn` looked for a closed door and hub rooms had none; a foe fought for 8 s without effect is left alone for 20 s, and the search that then walks up to what keeps the room shut tried only the nearest foe and stood still once it was below one that hung in the air; a hop's trial ended after 260 ticks in the air or 300 on a ladder, still moving; `Brain.hunt` never read the gates the navigator reported when the foe was in the same region.
- **Fix:** `packages/verify/src/dynamic/`: `bot.ts` reads `SimState.sealFoes`, tries each foe in the room, and climbs to the ledge nearest a flyer (`perchUnder` in `nav-side.ts`) and jumps and strikes from there (not in `side_linear` regions: it made the stored `oasis-keepers` easier to reach its boss in, and the balance pass then eased that boss less than published); a trial goes on while the body climbs or falls; `brain.ts` puts every hunt through `ensure`.
- **Check:** `packages/verify/src/dynamic/sealed-room.test.ts`: on world seeds 1 to 4 the mid bot now gets from the start to the last region, where the old code stops in Hydro Bay on all four; one case each for the long ladder, the hanging foe and the hunt.
- **Rule:** a time limit on a trial ends a hop that has stopped, not one that is still on its way.
- **Not covered:** (1) a `defeat` stage counts only kills made after it begins, and enemies do not come back. On world seed 23758 the player kills both Bloom Brutes on the way to the Grav Boots, then is asked to defeat one, and the guide has no target. A person is stuck there too. (2) A flyer can hover out of reach of a hero whose aim is `facing` (shots go level). In the ladder's first run of this game the last Welder Drone of Cargo Shaft's ambush hangs 4 to 5 tiles above the highest ledge, at the edge of the hero's jump, and the room stays shut. (3) On world seed 7920 the bot and the Shield Drones of Med Lab hold each other off at a two-tile step, three tiles apart, until the softlock limit.

### #328: a timer's germs piled up behind the arena's shut door

- **Seen in:** Heart Guard (`docs/study/2026-12-23/bundles/white-cell.json`), seed 1234; severity major; area world generation and sim
- **Symptom:** "new germs arrive" every eight seconds and none came: about 210 stood in the start yard, on the other side of the door, and in 40% of the seconds of a wave no foe was on screen.
- **Root cause:** three faults. (1) An arena layout puts every calm beat in the yard, and the place the timer names is a `landmark` beat, whatever uses it. (2) `spawn_enemy` never asked whether its foes can get to the player. (3) Nothing bounded what a repeating rule leaves alive.
- **Fix:** (1) `GEN_FIGHT_PLACES`, generator version 3: a landmark a rule of the fight sends foes or items to stands in the arena (`packages/worldgen/src/fight.ts`). The words of the landmark are not read; the rule is the signal. (2) `SIM_SENT_REACH` and (3) `SIM_SENT_CAP`, simulation version 4 (`packages/sim/src/logic/sent.ts`). Since the foes now stand in the room, a repeating rule's foes no longer hold its doors shut; otherwise a timer would lock the player in for good.
- **Check:** `world.fight_place_outside` (`packages/verify/src/placement.ts`); `packages/worldgen/src/fight.test.ts`, `packages/sim/src/logic/sent.test.ts` (both show the old behaviour below the version). On the bundle at versions 3 and 4 the bots win on every run tried, at most 12 of the timer's foes are alive, and 3 to 4 foes are on screen on average instead of 1.4.
- **Rule:** what a fight's rule brings, it brings into the fight; a rule that repeats has a bound.
- **Not covered:** open worlds (their own placement in `open/missions/spawns.ts`, and no bound). A once-only rule with no door shut still posts its foes where it says, behind a locked door too: they wait there for the player. Places in other layouts stay where they are and rely on the sim's rule.

### #307, side view: the access cards of Hollow Orbit lay in two places

- **Seen in:** Hollow Orbit (`derelict-nine`), and in 14 stored side-view games besides; area world generation
- **Symptom:** the Blue Access Card lay in the first deck as well as behind the Vine Warden, so its door opened before the boss that should stand in front of it.
- **Root cause:** that of #307 above; the rule and its check asked for a top view.
- **Fix:** `GEN_ONE_COPY_SIDE`, generator version 3 (`oneCopySince` in `packages/worldgen/src/single.ts`). A flag that only a gated altar sets now counts as unset until that altar can be used, so a written chest behind it is not taken for reached.
- **Check:** `world.item_doubled` covers side view; `packages/worldgen/src/single.test.ts`, `packages/verify/src/placement.test.ts`.
- **Rule:** a rule about what lies where holds in both views unless its reason is a view.
- **Not covered:** an ability that no gate and no stage names is not "needed" and may still lie twice: the Jetpack Fins do. The written chest is off the way and nothing sends the player to it, while the Reactor Core is planned with the glide, so the copy on the way has to stay. In Rooftop Express no item lay twice by this rule (an altar's item is what it takes); its double gifts come from the stages and are settled in compile.

### #307, the planner: ground was never shaped for a move a delivery pays

- **Seen in:** Rooftop Express (`rooftop-post`) once each gift has one source; area world generation
- **Symptom:** with the duplicate chests gone, all five regions were planned with the wall jump only. No gap needed the dash or the double jump the mailboxes pay.
- **Root cause:** `planWorld` learned moves from the start kit, treasure beats, objects and quest rewards, not from a stage's `then` or a `quest_stage` rule.
- **Fix:** `GEN_PAID_MOVES`, generator version 3 (`packages/worldgen/src/paid.ts`). The move counts after the beat of the payer (and of every earlier step in that region), and in the regions that cannot be entered without it. `buildWorld` then plays the world without the payment and drops from the plan each move whose payer or goods it cannot reach.
- **Check:** `world.payer_behind_payment` (`packages/verify/src/placement.ts`); `packages/worldgen/src/paid.test.ts`.
- **Rule:** nothing on the way to the payer may need the move it pays.
- **Not covered:** `side_hub` and `side_arena` gain the move only in later regions; a region behind a key paid with the move, but with no gate on the move or the quest, is planned without it; top view is unchanged.

### #307, Laundry Lanes on seed 3: rock hung over the walkway

- **Seen in:** Rooftop Express on seed 3, also with its chests; area world generation, `side_vertical`
- **Symptom:** the bots stopped below the Washline Mailbox. Their note named the glide, but no ground there needs it.
- **Root cause:** the climb that teaches the double jump ends in a walkway across the whole shaft. `dressBand` kept hanging rock away from the first tiles of a ledge only, so a rock of two tiles closed the walkway at head height. The reach check believed a jump from below got past it.
- **Fix:** `GEN_CLEAR_WALKS`, generator version 3: the whole width of a ledge is kept clear. Two faults hid behind the ladders the blocked climbs used to get. The bot's drop through a platform started at once when the bot walked away from the take-off (`packages/verify/src/dynamic/nav-side.ts`). The one-copy rule took a written chest for reached through the slab under it and removed the only other copy; it now asks for the ground the chest stands on (`onGround`).
- **Check:** `packages/worldgen/src/paid.test.ts`.
- **Rule:** decoration is kept clear of the whole surface people walk on, not of its first tiles.
- **Not covered:** (1) a `defeat` stage counts only kills made after it begins, and enemies do not come back. On world seed 23758 the player kills both Bloom Brutes on the way to the Grav Boots, then is asked to defeat one, and the guide has no target. A person is stuck there too (since fixed: "a step asked for foes that were already dead" below). (2) A flyer can hover out of reach of a hero whose aim is `facing` (shots go level). In the ladder's first run of this game the last Welder Drone of Cargo Shaft's ambush hangs 4 to 5 tiles above the highest ledge, at the edge of the hero's jump, and the room stays shut. (3) On world seed 7920 the bot and the Shield Drones of Med Lab hold each other off at a two-tile step, three tiles apart, until the softlock limit.

### #335: the test player could not climb a ladder through a door it holds the card for

- **Seen in:** Hollow Orbit (`f-derelict-nine-07`); severity major; area verify
- **Symptom:** the bot stood under the Blue Door's ladder with the Blue Access Card until its time was up, and the build read that as a dead end.
- **Root cause:** `build` in `packages/verify/src/dynamic/nav-side.ts` drew a door the player can open as an empty cell, also where a ladder lies under it. The ladder became two pieces and no route led up it. A lucky hop sometimes hid this.
- **Fix:** such a cell is drawn as the ladder it is. `doorBlockers` names a shut door that lies on the ladder to an exit, and puts the bot's own list of ladders back after it has planned with every door open.
- **Check:** `packages/verify/src/dynamic/ladder-door.test.ts`: with the card the bot climbs through without a jump, without it the bot reports the door and stays on the floor; the mid bot reaches the Cargo Shaft with the test player's boss numbers.
- **Rule:** an opened door shows what lies under it.

### #334: the line said two bosses were made easier, and the game shipped them as written

- **Seen in:** Hollow Orbit (`f-derelict-nine-06`); severity major; area verify
- **Symptom:** the creator read that Vine Warden and Hive Heart were made easier. The game shipped both at the numbers our test player lost to on every seed.
- **Root cause:** the last step of `stepBack` (`packages/verify/src/dynamic/balance.ts`) went back to the numbers of the main run, easings included. It was written for fights that had been made harder; here nothing had, and the run was lost to #335. `humanLine` was then written from the records made before the step back.
- **Fix:** a step back only takes back what was raised. The main run won with harder numbers, so it confirms the easier ones. The line calls a boss easier only when its health or damage multiplier that ships is below 1, and says when a boss was tested at harder numbers than it ships with.
- **Check:** `packages/verify/src/dynamic/human/stepback-eased.test.ts` (the whole check of Hollow Orbit with both confirming runs stuck) and `packages/verify/src/dynamic/stepback.test.ts`.
- **Rule:** an easing is never undone, and what the creator reads is written from what ships.

### #54, added case: open-world bosses nobody measured

- **Seen in:** Engine Nine (Vex) and, by the same gap, any open world with a boss outside its missions or with two bosses; severity major; area verify
- **Symptom:** the study's second check of Engine Nine said Vex ships untested, while the creator's line said our test player beat Vex on try 2.
- **Root cause:** two checks, two answers. The shipped numbers (health x0.72, damage x0.1) were tested: 2 of 3 seeds won, and the check repeated on an idle machine gives the same line. On a slow machine the mid bot's own balance is cut by the clock, the test player's search then starts from the numbers as written, and it stopped after four rounds with fighting time left, untested. Two real silences were found on the way: the open-world line spoke of the last boss only, and a boss no mission run met got no measurement, no issue and no word.
- **Fix:** a search that found only too-hard numbers goes on for as many rounds again while fighting time is left (`pressOn`, open worlds only). A boss no run met is `human.boss_unmet`, unproven, no harder than written, and named in the line, as is every earlier boss that was not tested. When the human pass does not run, no boss ships harder than written.
- **Check:** `packages/verify/src/dynamic/open/unmet.test.ts`.
- **Rule:** every boss in the game is either measured or named as not measured.
- **Not covered:** the mid bot's balance of an open world still stops by the clock, so a slow machine can find other numbers than a fast one. A boss no run met is not fought from an injected situation, as a regional game's is.

### #346: the repair removed the altar the finale needs

- **Seen in:** palm-castaway (round F, open world, seed 1234); severity major; area repair, sim
- **Symptom:** "build a raft to sail home" ended in a talk with Dax. The goal and a banner still sent the player to the Raft Dock, where there was nothing to use.
- **Root cause:** two faults, the second hidden by the first. (1) The ladder's clean step ran `degrade` on every `world.*` issue before `settleCounts`. `degrade` removed any object an issue named, whatever needed it, and `pruneDangling` then cut the two stages that deliver to it. (2) With the gate opened instead, an early hand-in uses the altar up. The altar still takes later deliveries, but the guide's `alive` called a used altar gone, so the finale's last step had no target and the bot stopped there.
- **Fix:** `settleThenDegrade` (`packages/pipeline/src/stages/repair.ts`) settles counts first, and an issue settled that way removes nothing. `degrade` asks `neededFor` (`stages/needed.ts`) before it removes an object: one a story stage, the finale or a checklist promise needs loses its gate or its item and stays. A side quest or rule the story needs loses only its faulty stage, condition or action. `tidy.ts` and `locks.ts` keep what a stage names. `endingCut` (`changes.ts`) tells the creator when the last step was cut all the same, and the goal, intro and win text are then rebuilt. From simulation version 4 (`SIM_ALTAR_AGAIN`) the guide points at a used altar while an active quest wants more delivered to it.
- **Check:** `packages/pipeline/src/stages/needed.test.ts`; `packages/sim/src/guide/altar-again.test.ts`. The stored sections run through the whole ladder again keep the altar, all 13 playtests are won, and the last step is "Bring 3 Raft Parts to Raft Dock".
- **Rule:** no repair removes an object that a story stage, the finale or the prompt's own promise needs; it loosens the gate or the count first.
- **Not covered:** the last resort `spine` writes a new main quest and may drop such an object; the creator is then told by the ending line.

### #329: a checklist line counted places, not waves

- **Seen in:** white-cell (round F); severity major; area verify
- **Symptom:** the creator read "the game has no waves of enemies" of a game with ten waves, and a model repair was spent on it.
- **Root cause:** `has_waves` counted regions that run waves and compared that with the number of waves asked for (1 against 10). `promises.ts` then had one sentence for every miss: none at all. `has_objective` (stages, not things asked for) and `has_item_kind` (definitions, not copies) made the same mistake.
- **Fix:** `wavesOf`, `objectiveCount` and `itemKindCount` in `packages/verify/src/checklist.ts` count the things. `instead` in `packages/pipeline/src/stages/promises.ts` says how many the game has, also for shops, upgrades and choices.
- **Check:** `packages/verify/src/checklist.test.ts` (one region with 10 waves passes 10 and fails 11), `packages/pipeline/src/stages/promises.test.ts`. The stored sections verified again: no failed line, 0 model rounds instead of 1.
- **Rule:** a promise with a number is checked in the unit the promise names, and "none" is said only when there is none.

### #330: a wave's reward lay in a chest by the start

- **Seen in:** white-cell (round F); severity minor; area compile, verify
- **Symptom:** the Enzyme Ring, the reward for wave 5, could be had from a chest before the first wave.
- **Root cause:** the rule of #109 knew a reward only by `give_item`; this one is put down by `spawn_item`. The check `item.wave_and_chest` had the same gap.
- **Fix:** `waveGifts` (`packages/verify/src/waves.ts`) is the one list for both: items a `wave_cleared` rule gives, spawns (heals, ammo, money and other supplies aside) or reveals. `settleWaveRewards` (`packages/pipeline/src/compile/wave-rewards.ts`) takes them out of treasure beats and open chests, and removes a hidden chest nothing reveals when its item is had another way.
- **Check:** `packages/pipeline/src/compile/waves.test.ts`, `packages/verify/src/waves-study.test.ts`: compile leaves the ring only in its wave rule, and the check reports the stored spec.
- **Rule:** a check and the repair for it read the same list.
- **Not covered:** the Signal Scent stays a treasure near the start: no wave rule gives it.

### #332: putting out fires earned the player stars, because the fires were police (#241 again)

- **Seen in:** `engine-nine` (Engine Nine), round F; severity major; area pipeline. The same fault, with real officers, in 12 more stored crime cities (15 with a mission the check names, `open.law_foe`).
- **Symptom:** "Defeat 4 Ember Imps" and the fight ends with the police after the player.
- **Root cause:** two. (1) The writer listed a flame creature and a hooded crew under the police, because the law must have members, and `settleFactionSides` moved a member only when its name named a rival group. Any hit on a law member is a crime, also in a fight a stage asks for. (2) The simulation asks `enemy.faction`, and the settles of #219 and #241 changed only the groups' member lists, so a moved fighter still counted as an officer in play.
- **Fix:** `settleLawFoes` in `packages/pipeline/src/compile/open/flesh/cast.ts`: a law member a story stage asks the player to beat, or whose look is not a person (and which carries no police word, as a patrol drone does), leaves the law. Its rank sends the rank below. When nobody is left, or the weakest left is stronger than the one the first star sent, code makes an officer. Districts that posted a real officer post the stand-in; an escape after the fight gets the star the fight used to give. Every settle that moves a member now writes `enemy.faction` too.
- **Check:** `open.law_foe` (error; a known condition in a stored game), `packages/verify/src/open/mutations.test.ts`; `packages/pipeline/src/compile/open/flesh/cast.test.ts` compiles the stored spec again and plays Bakery Blaze: 1 star before, 0 after.
- **Rule:** what a mission tells the player to do is never a crime. A settle that changes who belongs to a group changes the field the simulation reads.
- **Not covered:** officers a boss calls into his fight. A stored game whose law would need a new officer keeps the condition in a republish check, which draws no pictures; an edit that compiles the game again repairs it.

### #341: a Photo Blind took a photo instead of giving one

- **Seen in:** `savanna-lens` (Golden Hour Safari), round F, all five blinds; severity major; area pipeline.
- **Symptom:** "The Tall Grove Photo Blind needs a Wildlife Photo". The player finds a photo in a chest, uses the blind, and has one photo less.
- **Root cause:** an altar takes its item. `settleGivingAltars` read an altar as a giver only when nothing else gave the item (#169), and here chests did. The one rule meant to give the photo could not fire either: it asked that the altar's own flag is not set, and the altar sets that flag before the rule is asked.
- **Fix:** `packages/pipeline/src/compile/open/altars.ts`: an altar whose own `interact` rule gives the item it takes is a giver, whatever else gives it, and so are the altars of its kind (same item, same ending of the name). It asks for nothing, its rule no longer asks for its own flag, and one without a rule gets one that gives the item and says where. `settleMissionItems` (`compile/open/missions.ts`) counts what such rules give, so a second compile no longer puts down photos the blinds already give.
- **Check:** `packages/pipeline/src/compile/open/blinds.test.ts`: the five blinds used one after another leave 0 photos as stored and 1, 2, 3, 4, 5 compiled again. The tests of #169 (real altars keep taking) are unchanged.
- **Rule:** what an object's own rule says it does outranks what its type would do with the item.
- **Not covered:** the message names the place, not the animal, unless the writer wrote the rule.

### #39 (again): the last step of the finale passed the moment it began

- **Seen in:** `savanna-lens`, round F: The Cover Shot, Birds from the Lookout and Owls at Night Camp; severity major; areas pipeline, sim and verify.
- **Symptom:** the player walks to Rhino Wallow and the game is won; the cover photo is never taken.
- **Root cause:** three. An `activate` stage counts every use there ever was, and an altar can be used once, so a stage on a used altar is met and cannot be played. `met.ts` knew no such stage. The report was a warning also where the game is won without the step.
- **Fix:** (1) `packages/pipeline/src/compile/open/met.ts`: a story stage on an altar, switch or torch that an earlier story stage used gets an unused one of its kind where the stage before ends, or its own put there; a collect of one item a giver at that place hands out asks for the giver. (2) Simulation version 4, `SIM_ACTIVATE_FRESH`: in an open world a stage that names an altar counts from its own start, and a used altar can be used again while a stage asks for it, taking nothing. This covers an altar the player used on their own, and a repeatable activity. (3) `playtest.open_stage_unplayed` is an error on the finale's last stage from version 4 on, and the ladder gives such a stage its own object before it would drop it.
- **Check:** `packages/pipeline/src/compile/open/blinds.test.ts` (the three missions played, no stage unplayed), `packages/sim/src/open/missions/activate.test.ts` (both rules), `packages/verify/src/dynamic/open/unplayed.test.ts`, `packages/pipeline/src/stages/open-ladder.test.ts`.
- **Rule:** a step asks for something the player can still do. What can be used once is asked for once.
- **Not covered:** a switch or torch the player used on their own before a stage asks for it, and a last stage of another kind than `activate`, which the ladder still drops.

### #138, added cases: a giver's lines for the first missions were cut

- **Seen in:** Engine Nine (`f-engine-nine-03`) and Raft Home (`f-palm-castaway-04`); severity major; area pipeline
- **Symptom:** Captain Rosa offered the second mission with the first one's words. In Engine Nine her first words then sent the player to the second mission's place.
- **Root cause:** two steps. `normDialogue` in `packages/pipeline/src/compile/compile.ts` kept the first six conditional openings and dropped the rest without a note. Later missions are listed first, so the cut fell on the first missions. The per-mission text repair then found the second mission showing the first one's line, and rewrote that line for the second.
- **Fix:** the cap is 40, the number of lines one conversation can hold. Past it, `fittingOpenings` (`packages/pipeline/src/compile/openings.ts`) keeps openings that do something, then each story mission's offer in story order, then repeats, then small talk. Lines lost to a cap are in the creator's list of changes. `withMissionCandidates` (`packages/pipeline/src/text/comprehension.ts`) no longer offers a line that two missions show; the offer card is still rewritten.
- **Check:** `packages/pipeline/src/compile/openings.test.ts`, on the stored sections of both games.
- **Rule:** a cap that cuts written story content chooses by what the story needs and says what it cut. A repair for one mission never rewrites what another mission shows.
- **Not covered:** a mission still misunderstood after the last text repair gets its first step on the offer card; the giver's line stays as written.

### #40, added case: the finale named the ending whatever the player chose

- **Seen in:** Raft Home (`f-palm-castaway-03`); the check also finds it in Engine Nine, Fog and Rye and three older smoke results; severity major; area pipeline
- **Symptom:** whoever took Tamo on the raft read that he waves goodbye from the beach. The other ending could never be seen.
- **Root cause:** the model wrote `set_ending` with the default ending into the finale's rewards or its last stage. An ending chosen by `set_ending` beats every ending's conditions (`pickEnding` in `packages/sim/src/open/story/endings.ts`), and nothing compared the two.
- **Fix:** `forcedEndings` (`packages/verify/src/open/endings.ts`) finds each `set_ending` that every playthrough runs: in the story's missions, in a rule they always fire, in a conversation they always open. When a choice decides the ending, `settleForcedEndings` (`packages/pipeline/src/compile/open/endings.ts`) removes it, in compile and for stored games in an edit or a republish check. A `set_ending` in a choice's option, in a rule that reads the choice or in a side mission stays.
- **Check:** the error `open.ending_overridden`: three cases in `packages/verify/src/open/story.cases.ts`, and `packages/pipeline/src/compile/open/endings.test.ts` on both games.
- **Rule:** when the player's choice decides the ending, nothing that always runs may name one.
- **Not covered:** a side mission that names an ending still beats the choice when the player does it.

### #72, added case: a boss speaks of a shield and helpers the repair took out

- **Seen in:** Hollow Orbit (`f-derelict-nine-09`); the same fault is in the stored Fox Fold and Saltbound; severity minor; area pipeline
- **Symptom:** "I am shielded. Destroy my Drifters", a banner "Dodge the lasers and wait", and Dr. Hale's "can no longer summon helpers", in a fight with no shield and no helpers. Who waits is shot at for nothing.
- **Root cause:** `summonFix` takes the `summon` and `shield_phase` attacks out of a phase. The text pass compares names and stages only, so no line about an attack was ever looked at. The creator was not told either.
- **Fix:** `packages/pipeline/src/text/boss-lines.ts`, run by `refreshText`: where a boss lost its shield or helpers against the written game, each sentence that claims them goes, with a next sentence that hangs on it ("wait", "then hit me"). A phase's bark and banner are read against that phase, all other text against the whole fight. An emptied banner or toast is removed. `fightLines` tells the creator "it no longer calls helpers" and "it no longer hides behind a shield".
- **Check:** `packages/pipeline/src/text/boss-lines.test.ts` (Hollow Orbit built from its stored sections, and Fox Fold).
- **Rule:** a repair that removes an attack removes the words about it.
- **Not covered:** helpers a line calls by a word that is neither their name nor "helpers", "minions", "guards" and the like ("Boys, cover me!"). A quest that asks to break pylons by name keeps its stage; only its description is rebuilt.

### #48, added cases: a lowered count stays in other lines, and a rewritten step is told as removed

- **Seen in:** Golden Hour Safari (`f-savanna-lens-07`); severity minor; area verify, pipeline
- **Symptom:** the game asks for 2 Wildlife Photos. The intro and the item say 8, one talk says 6 and 8, a bark says "Eight photos", the mission is "Eight for the Album". The creator reads that the step "Take a photo of the Crowned Eagle at Eagle Ledge" was removed; it is there, in other words.
- **Root cause:** (1) `quotedCountHits` gave up on a thing asked for in more than one size (the album's 2, the owls' 1, a gate's 5), and it read only digits in front of the full name. (2) The change list pairs steps by kind and target. A model repair had changed the target and the words of the eagle step, and compile had put a choice in place of a talk with the same person, so both old steps found no partner.
- **Fix:** (1) `packages/verify/src/promises.ts`: with several sizes, a number above everything the game asks for is wrong and becomes the most one quest asks. A number found wrong for an item, or one only the written game asked, is then looked for in every line: in words, with the short name ("8 photos"), in the item's own text and in the title of the quest. `fixQuotedCounts` rewrites them, and a changed title wherever it is named. (2) `sameStep` in `packages/pipeline/src/stages/changes-missions.ts`: a use, reach or discover step left over on both sides whose words mostly agree is one step; a talk that became a choice offered by the same person is not a loss.
- **Check:** `packages/pipeline/src/text/lowered-count.test.ts`.
- **Rule:** a number the game changes is changed wherever the game says it, and "removed" is said only of what is gone.
- **Not covered:** the item text still says the photos open the road to Hidden Valley, which waits for the Rhino Map. "Owls at Night Camp" still asks for hidden stashes. The written eagle step of that build was not kept, so the test rebuilds it from the change line.

### (no issue yet): a second press on a switch shut the room the player had opened

- **Seen in:** Hollow Orbit (`derelict-nine`), rebuilt; severity major; area sim
- **Symptom:** the player presses the switch that opens a sealed room, presses it again (or a stray shot hits it), and the door shuts.
- **Root cause:** every switch toggles its flag. A switch the generator places to open a door (`_lever_`, `_seal_`, `_short_` flags, or a flag gate nothing else sets) has only one use, and the off state only takes back what the player earned.
- **Fix:** from simulation version 4 (`SIM_SWITCH_STAYS`) such a switch of a regional game stays on while its flag is set (`staysOn`, `packages/sim/src/objects/index.ts`). A switch written in the spec, or counted by an `activate` stage, still turns off.
- **Check:** `packages/sim/src/objects/switch-stays.test.ts`: a second press and a shot leave the door open; at versions 1 and 3 both still shut or open it.
- **Rule:** a way the player opened never closes behind a press that has no other purpose.
- **Not covered:** a switch written in the spec can still shut a door it opened, because a puzzle may want that.

### (no issue yet): a step asked for foes that were already dead

- **Seen in:** Hollow Orbit (`derelict-nine`), rebuilt, world seed 23758; severity blocker for a player who fights everything; area compile and sim
- **Symptom:** the main quest says "Defeat the Bloom". Both Bloom Brutes are already dead, the step stays at 0 of 1, the guide has no target, and the boss The Bloom comes only in a further step that compile added.
- **Root cause:** two faults. (1) A reference that may be an enemy or a boss was matched loosely against the enemies before it was matched exactly against the bosses, so `the_bloom`, the boss's own id, became `bloom_brute`; compile then found no step for the final boss and added one. Regions and landmarks, characters and objects, landmarks and objects, and vehicles and enemies had the same order. (2) A `defeat` stage counts only what falls after it begins, and placed foes do not come back.
- **Fix:** (1) an exact id or name of either kind wins before a loose match of the first (`IdTable.exact` in `compile/ids.ts`, `eitherOf` in `compile/logic.ts`). (2) From simulation version 4 (`SIM_DEFEAT_LEFT`), when fewer are left than a stage asks for and nothing can send more, the ones beaten before it count (`packages/sim/src/logic/foes-left.ts`).
- **Check:** `packages/pipeline/src/compile/refs.test.ts` (the old code gives `root_warden`, `bloom_brute`, then an added `the_bloom` step), `packages/sim/src/logic/foes-left.test.ts`, and `packages/verify/src/dynamic/foes-left.test.ts` on world seed 23758: version 3 stays on the step, version 4 passes it.
- **Rule:** a name that is exactly one thing's own is never read as another's; a step never asks for more than the world still holds.
- **Not covered:** where a conversation can send the same foe, the stage still counts only new kills, so it can still wait. Open worlds are unchanged.

### (no issue yet): the open-world test player wedges a vehicle in a gap and never leaves

- **Seen in:** Golden Hour Safari (`savanna-lens`) rebuilt from its stored sections: world seed 1 at 94,182, seed 3 at 86,142 and 223,153, seed 5 at 177,175; severity major; area verify
- **Symptom:** the jeep drives into the same gap for a minute or more and the playtest calls the mission stuck. On seed 1 the bot also ran beside a rolling truck for minutes, pressing Interact.
- **Root cause:** three. (1) Road routes ignore the vehicle's width. (2) The count of reverses that ends in getting out started again after any second with four tiles of movement, and the sidestep itself covers that. (3) Once out, the guide points at the same vehicle, and a ride that cannot be boarded was never given up.
- **Fix:** `packages/verify/src/dynamic/open/drive.ts` and `fit.ts`. The count starts again only more than 12 tiles from the stop. At the fourth stop the bot plans a way that its whole vehicle fits through and drives it; with none it gets out, prefers another ride, and the run says which place no way is wide enough for. Six presses on a ride that rolls on, and it walks.
- **Check:** `packages/verify/src/dynamic/open/fit.test.ts` on the stored safari with the jeep given: Night Camp and Ranger Post on world 3 and Eagle Ledge on world 5 fail with the old driver and pass now.
- **Fault in the first fix:** the frozen island game (`a_survival_game_on_a_frozen_island_where_you_hun`, seed 9153) timed out on `the_ore_that_woke_it`. The planned way ended 14 tiles from the person in a straight line, behind a cliff, and the bot got down when it came within 48 tiles, walked out of sight of the person and rode back, over and over. A way now has to end where a short walk reaches the goal, and the bot stays on until its end. The game is a case in `fit.test.ts`.
- **Rule:** a bot that keeps stopping at one spot changes its plan, not its push.
- **Not covered:** a chase (`stay`) never goes round. `Birds from the Lookout` still sticks: it asks for two new places while the only district that has some opens when it is done.

### (no issue yet): a path too narrow for the vehicle the mission asks for

- **Seen in:** the same game. On world seed 3 no car can reach Eagle Ledge, where "Drive the Old Jeep to Eagle Ledge" sends the player; the bridge to Night Camp on that seed is one tile wide. Over ten seeds 4 of 110 places are out of the jeep's reach and 16 of 110 out of the truck's. Also in Cannery Row and Redline Canyon; severity blocker on such a seed; area worldgen
- **Symptom:** a person can reverse and get out, but cannot finish the drive.
- **Root cause:** a path is two tiles wide, measured across its line. A vehicle's body is a square that does not turn (1.45 tiles for a car, 2.05 for a truck), so on a diagonal it needs up to 2.9 tiles. On open ground that does not matter; through a line of cliffs or over water it does.
- **Fix:** from generator version 3 (`GEN_PATH_WIDTH`) `widenPaths` (`packages/worldgen/src/open/roads.ts`) clears cliffs and natural water beside every road line for the widest land vehicle of the game. Barriers, crossings and gates are left alone. Compile writes the version into new open worlds only (`settleOpenGenVersion`, which also switches on `GEN_ROOM_PEOPLE`; two streams had each written a rule of version 3 for open worlds while compile gave no open world a version, so neither would have run; `compile/gen.test.ts` compiles one and reads the version).
- **Check:** `packages/worldgen/src/open/pathwidth.test.ts`: ten safari worlds in which the truck reaches every place; stored worlds unchanged; in both reference worlds a walker reaches the same places as before, so no gate is opened.
- **Rule:** a way the game sends a vehicle along is as wide as that vehicle, whatever its direction.
- **Not covered:** stored games keep their worlds. An open world with a defend stage does not get the version. The width of a crossing between districts is as it was.

### (found by the proving stream): an Interact press with nothing in reach took the next thing the player walked past

- **Seen in:** the simulation, every kind of game
- **Symptom:** press Interact in empty space, walk on, and minutes later a talk, a shop or a switch starts by itself.
- **Root cause:** a press is remembered for `FEEL.inputBuffer` seconds. The jump and dash buffers are counted down; `interactBuf` was only ever cleared by something using it.
- **Fix:** `worldTick` (`packages/sim/src/game.ts`) counts it down from simulation version 4 (`SIM_PRESS_ENDS`); a hit-stop does not count.
- **Check:** `packages/sim/src/objects/reach.test.ts` ("a press with nothing in reach").
- **Rule:** every buffered input has an end; a new one is counted down where it is remembered.

### (found by the lead): the acceptance run could not play the generator version new open worlds are built with

- **Seen in:** `packages/verify/scripts/open-acceptance.ts`
- **Symptom:** version 3 of the generator was switched on for new open worlds with no playthrough of the reference games at that version.
- **Root cause:** the reference games are stored without versions, and only the simulation version could be asked for.
- **Fix:** `GEN_ACCEPT_GEN=N` builds their worlds by generator version N.
- **Check:** the acceptance run with `GEN_ACCEPT_SIM=4 GEN_ACCEPT_GEN=3`.
- **Rule:** the acceptance run is made with the versions compile writes into a new game, as well as with none.

### (no issue yet): passes of compile, the text pass and the checks searched once per item

- **Seen in:** the stored games compiled again (`sky-shepherd`, `rooftop-post`, `clockwork-mouse`, `flesh-c/make_minecraft`); severity minor; area pipeline, verify
- **Symptom:** the player sees nothing. A compile took 2 to 5 s where most take 11 ms, the final text pass up to 7 s, and bringing a stored open world forward up to 19 s before its own check began.
- **Root cause:** each pass asked its question alone. New places to find ran one full progress search per discover stage and per mission before it; gifts ran one per gift; the finale's seal searched every state although one region was asked about; the final text pass built the same world three times; a peaceful regional game built a world to read text the spec alone decides; the enemy words check looked up every name again for every sentence.
- **Fix:** stream Promises. `packages/verify/src/open/newplaces.ts` (`PlaceReach`), `packages/verify/src/gifts.ts`, `packages/verify/src/mechanics.ts`, `packages/verify/src/solver/search.ts` (`until`), `packages/pipeline/src/compile/gifts.ts`, `packages/pipeline/src/compile/open/seals.ts`, `packages/pipeline/src/stages/calm.ts`, `packages/pipeline/src/text/stale.ts` and `text/directions.ts`.
- **Check:** the `*.cost.test.ts` files named in `docs/PIPELINE.md` ("A compile pass is bounded"); they count searches, states, worlds and lookups.
- **Rule:** a pass asks the progress search a bounded number of times whatever the game holds, stops it once the question is answered, and builds a world at most once.
- **Not covered:** the static check of a large open world still runs two or three searches of 20,000 states (`checkProgress`, `planFor`), up to about 30 s on the largest stored survival worlds.

### (found by the lead): the bot put its furnace where it could not stand, then shut itself in with it

- **Seen in:** the open-world acceptance run with failed stages, `open_sundered_vale`, seed 4, generator version 3; severity minor (the bot only); area verify
- **Symptom:** "place a furnace here: no walkable path". The mission could not be proved, though a person can walk three steps and put the furnace down.
- **Root cause:** `placeSpot` took the nearest open tile in a straight line, on the far side of a cliff. With that fixed it chose a tile between two cliffs corner to corner, and the furnace closed the only way out.
- **Fix:** `placeSpot` (`packages/verify/src/dynamic/open/survival.ts`) prefers tiles the bot can walk to, and among them tiles with at most one solid corner.
- **Check:** `packages/verify/src/dynamic/open/place-spot.test.ts`; the acceptance run.
- **Rule:** a bot chooses a place by the way to it, never by the straight line, and never blocks its own way out.

### (found by the lead): a test that leaned on one lucky map

- **Seen in:** `packages/verify/src/dynamic/human/stepback-eased.test.ts`, `packages/runtime/src/render2d/sky.test.ts`
- **Symptom:** two merged streams were green alone and red together.
- **Root cause:** the first test needs a map on which the mid bot wins; a new generator rule took a doubled key card out, the random draws moved, and the bot lost a fight it wins on about five maps in six. The second passes a stand-in art library that lacked a method the other stream had begun to call.
- **Fix:** the first test names a seed on which its premise holds; the stand-in has the method.
- **Check:** both tests.
- **Rule:** after a merge the whole suite runs on the merged tree before it is called done; a red test is traced to its cause before its numbers are touched.

### (found by stream Promises, fixed by the lead): taking the fights out of a full region crashed the build

- **Seen in:** five stored specs of 174 (`text-before/a_rowing_adventure_across_foggy_islands_to_reach` and four more) when the repair for "no fighting" is applied; severity blocker for such a game; area pipeline
- **Symptom:** the job fails with "expected array to have <=16 items".
- **Root cause:** `peaceFix` put two or three beats where one boss beat stood, and chests for what the foes gave, without asking whether the region had room.
- **Fix:** `fitBeats` (`packages/pipeline/src/stages/promises.ts`) takes out beats that name nothing, rests first, and keeps at least one challenge where there is a choice. A beat that names a thing is never taken.
- **Check:** `packages/pipeline/src/stages/promises.test.ts` ("a region that is full of beats").
- **Rule:** a repair that adds to a list of the spec knows the list's limit; run a new repair over every stored spec once, not only over the game it was written for.

### (found by the lead): the player was tested without a note that an earlier mission had them collect

- **Seen in:** `engine-nine`, "Pier Six Hideout", compiled again with the round's rules; severity major (the ladder rewrites the step); area verify, pipeline
- **Symptom:** "Bring a Burnt Note to Dockmaster Ike": the simulated player stands before Ike with nothing to give.
- **Root cause:** `settleCollectedAgain` drops the second collect of a note, because the player keeps the first one. The plan a mission is played from (`packages/verify/src/open/plan.ts`) counts a note as something one can always find again and does not hand it over. Each half was right alone.
- **Fix:** `notesKept`: a note that a mission done had the player collect, and that nothing took, is in the pocket of a mission that delivers it without collecting it.
- **Check:** `packages/pipeline/src/compile/open/again.test.ts` compiles the game and plays the mission.
- **Rule:** a pass that drops a step because the player already holds something is tested by playing the mission from its planned start, not only by reading the spec.

### (found by the lead): "Clear the Flare Tossers" meant every enemy in the district

- **Seen in:** `engine-nine` ("Drums on the Piers") and two stored games of `make_minecraft`; severity major; area pipeline
- **Symptom:** the line names one kind of foe, the tracker counts everything that lives in the district, nests that send more included. The mission ran out of time on both seeds and was cut.
- **Root cause:** a stage of type `clear` on an open district was taken as written, although the same stage sends the foes its line names.
- **Fix:** `settleDistrictClears` (`packages/pipeline/src/compile/open/clears.ts`): such a stage asks to defeat the foes it sends.
- **Check:** `packages/pipeline/src/compile/open/clears.test.ts`, `again.test.ts`.
- **Rule:** the thing a line names is the thing the objective counts.
- **Not covered:** a line that names foes the stage does not send ("Defeat the Frost Thralls on Whiteout Plateau") still empties the district.

### (found by the lead, the root of #346): the count of items never accepted a mission

- **Seen in:** `palm-castaway` built again from its authored parts; also the stored `open-d/an_open_world_desert_border_town…` and `open-f/roam_a_whole_city_as_a_taxi_driver…`; severity major; area verify
- **Symptom:** "The altar raft_altar needs 3 × raft_part, but only 1 can be held". The repair opened the dock for nothing and the creator read that it "no longer needs 3 Raft Part". The bot had finished every mission of the game with the dock as written.
- **Root cause:** `countWorld` (`packages/verify/src/dynamic/count.ts`) was written for regional games. A quest starts there by itself or by a dialogue; a mission is accepted from a giver, so none ever started and nothing a mission gives was counted. It also never read a stage's `begin`, knew one district of the seamless area, and took a gated altar for a place nothing can be brought to.
- **Fix:** missions are accepted when their giver can be met and what they require is done; `begin` pays like `then`; every district of the seamless area is entered with it. A mission is never a shortfall itself: the solver and the bots answer that.
- **Check:** `packages/pipeline/src/compile/open/parts.test.ts` (the dock with 3 parts passes, with 40 it is still an error).
- **Rule:** a check that counts what the player can hold runs on both kinds of game in its tests; a check that says "impossible" about a game the bot has just finished is wrong until proven otherwise.
- **Not covered:** seals between districts are taken as opened in this count.

### (found by the lead): a timed mission could not be done in the car at hand

- **Seen in:** the reference city under the heavy handling model, "Cut the Wires"; severity major; area sim, verify
- **Symptom:** the player takes the nearest car, a delivery van, drives without a mistake and the time runs out at the relay boxes, twice.
- **Root cause:** `expectedSpeed` took the fastest vehicle it knew (the scooter the game starts with) although the mission gives none. The acceptance run plays seeds 1 to 3, where the bot happened to find faster cars; `main` loses missions the same way on other seeds.
- **Fix:** simulation version 4 (`SIM_CLOCK_ANY_CAR`, `anyCarSpeed` in `packages/sim/src/open/missions/stages.ts`). The slowest car of the street gets the time of the next harder timer tier; the clock is raised only where it was below that. The bot lets the car it tails pass instead of turning a long van across the street in front of it (`packages/verify/src/dynamic/open/tail.ts`, games with a handling model only).
- **Check:** `packages/sim/src/open/missions/missions.test.ts`; the acceptance run with `GEN_ACCEPT_FEEL=1`.
- **Rule:** a clock is set for the slowest means the game leaves the player, never for the best one.
- **Not covered:** the heavy model still loses a story mission on 3 of 27 seeds (18 and 22 as on `main`; on 24 the bot walks into low cover with a foe behind it, where a person walks round).
