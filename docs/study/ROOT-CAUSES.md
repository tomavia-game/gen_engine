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
