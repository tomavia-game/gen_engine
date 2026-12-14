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

## verify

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
