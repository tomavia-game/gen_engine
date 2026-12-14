# Stream K: open worlds that do what was asked

Branch `claude/dazzling-turing-xmvez6-openworld`. Budget share: $10 (from the reserve). Request 4 in [../../FEEDBACK.md](../../FEEDBACK.md): "open world games are still a bit weak and limited as of now", and the defects the study's first round found in open-world missions, layout and proof.

This stream was added at 07:45 UTC on 2026-12-14, after round A of the study. Its first work list is that round's findings; later rounds will add to it.

## Goal

A generated open world must be the game the creator asked for, its missions must happen the way they are written, finishing it must win, and the engine must be able to build the worlds people ask for. Round A made five open worlds on the live site and found that whole missions finish the moment they are accepted, that one game cannot be won, that an asked-for world of floating islands came out as flat ground, and that asked-for chases were cut without saying so. None of this was caught because the bots proved each mission "done" by the same rules that were wrong.

## What exists today (starting points; check them)

- `docs/OPENWORLD.md` (the design and the contract list) and `docs/FLESHOUT.md`. The two reference games are `open_saltmarrow` (city) and `open_sundered_vale` (survival) in `packages/spec/src/fixtures/`.
- Missions are quests with `mission` metadata. Objective logic: `packages/sim/src/logic/quests.ts` (`OBJECTIVE_IMPLS`, `beginStage`), open-world mission systems in `packages/sim/src/open/missions/`. The engine writes every instruction: `packages/sim/src/guide/`.
- The open-world generator: `packages/worldgen/src/open/` (integer hashing and `+ - * /`, `Math.sqrt`, `Math.floor` only; `hygiene.test.ts`; golden hashes of both reference worlds).
- Proof: `packages/verify/src/dynamic/open/` (the bot plays each story mission and the finale), the ladder in `packages/pipeline/src/stages/open-ladder.ts` (`simplify`), compile in `packages/pipeline/src/compile/open/`.
- The study: `docs/study/2026-12-14/` on branch `claude/dazzling-turing-xmvez6-study` (one doc per game, with the evidence), its harness in `scripts/study/`, and the stored bundles of the round A games (ask stream J for them: they are your reproduction cases).
- The acceptance run for open worlds is in `CLAUDE.md` ("Proof for the reference games"). It must pass before every push that touches the open-world sim, generator or bot.

## Deliverables

Round A's findings, in the study's own numbering (J's message of 07:36 UTC; the per-game docs hold the evidence):

1. **Stages that pass on history (finding 1, major).** Open-world "talk" and "reach" stages pass in the tick they begin if the player ever talked to that person or saw that place. In three games whole missions finish on accept, stealth stages never happen, and a crew choice that decides the ending is never offered. Fix the rule so a stage asks for the action after the stage begins wherever the mission's sense needs it, decide per objective kind where earlier progress should still count (and write that table down), and keep regional games behaving as before unless the same defect is proved there. The bot must then play the stage for real.
2. **Finishing the finale must win (finding 2, blocker).** One game's `spec.win` stayed kind "boss" while its finale has no defeat stage; the open playtest counts "finale quest done" as passed and never checks `state.mode === "won"`. The compile step must make the win condition agree with the finale, verification must fail a game whose finale does not end in a win, and the playtest must check the win.
3. **A world that is not one flat ground (finding 8, major).** "Floating islands joined by bridges" came out as continuous ground; the open generator has no island layout. Add layouts the generator lacks, islands with bridges first, inside the generator's exactness rules, with golden hashes for a new reference world or probe, the map and the three cameras reading well, traffic and the bot's routing working across bridges.
4. **Asked-for mission kinds must survive (finding 9, major; finding 3, blocker).** Chases asked for were cut to "Drive to X", and an arctic survival game passed on stand-in models only by flattening every tool tier to 0 and cutting a mission; on the live site it failed after 583 s. Find why the bot could not prove these (a chase, a tool ladder, a repair mission) and fix the cause in the sim, the bot or the ladder so the mission kind survives. When the ladder still has to cut something, `Job.changes` says what was cut in plain words ("The chase in 'Night Run' became a drive"), never only "made simpler" (stream F owns the list that shows it).
5. **Gates that gate (finding 5, major).** A final area was open from the start because its key opened nothing; the player walked in, beat the boss and won in 130 s without a mission. A key or gate that guards nothing must be an error the ladder repairs (the gate is restored or the key removed), not a warning.
6. **What the next rounds find** in open-world missions, layout, the open playtest and the open ladder. Stream J files GitHub issues; the ones in this area are yours.

Not yours: vehicles, driving, destruction, the wanted level and how motion looks (stream C); state visuals and effects (B); open-world art and which art a cast member gets (I); difficulty and the human-like playtests (G, though you give G what it needs to run its profiles on open worlds).

## Interfaces

- **C** changes `packages/sim/src/open/vehicles/`, `crime/` and combat; you change `packages/sim/src/logic/quests.ts`, `open/missions/`, `packages/worldgen/src/open/`, `packages/verify/src/dynamic/open/`, `packages/pipeline/src/compile/open/` and `stages/open*.ts`. Tell C before you touch a file in its list and the other way round.
- **G** is adding the human stage to open worlds; its profiles drive the same open playtest you are correcting. Agree who edits which file in `verify/src/dynamic/open/`.
- **J** gives you the bundles and replays your fixes on them.
- **F** owns the progress-notes list that shows `Job.changes`; **D** is making checklist failures block (finding 4): a promise the creator's request made and the game broke.
- A new objective kind, fail condition or gate kind needs its instruction, target and how-to line in `packages/sim/src/guide/`, a simpler form in the ladder and a bot skill (`CLAUDE.md`, "Open worlds").
- `@gen/spec` changes are additive and announced to the lead first. Golden hashes of the two reference worlds change only on purpose, and you say so.

## Acceptance

Rows 4.6, 4.7 and 9.1 of [../ACCEPTANCE.md](../ACCEPTANCE.md) for every issue in your area, and:

- Each of the five findings has a test or verify check that fails on the old behaviour, and its root cause is written in `docs/study/ROOT-CAUSES.md`.
- The round A open worlds, replayed from their stored bundles or re-made from their prompts on your code: missions play out stage by stage, the finale wins, the islands prompt gives islands.
- The open-world acceptance run passes, the stored results still pass (`packages/pipeline/scripts/replay.ts`, before and after), and a game without `spec.open` behaves as before.

## Design (written 2026-12-14, first forty minutes; kept current below)

Evidence in hand: the three shipped round A bundles (cannery-row, ringside-couriers, sky-shepherd) fetched from the CDN, the study's per-game docs, and `scripts/study-k/repro.ts`, which chains a bundle's story as verify does and prints the stages that passed without one playing tick, the sim's mode after the finale, the tile census and the gates. Saved states and the ice-shelf stand-in run were asked of stream J.

### Causes, as read in the code (each is reproduced headless before its fix; the failing test comes first)

| # | Finding | Cause | Why nothing caught it |
|---|---|---|---|
| 1 | Stages pass on history | `OBJECTIVE_IMPLS.talk` reads `g.d.talked` and `reach` reads `g.d.landmarksSeen` (both whole-game memory; the district wrapper in `open/core/district.ts` does the same), and `beginStage` evaluates progress at once. Right for a regional quest, wrong for missions that revisit givers and places. `escaped()` with a faction ref is only "not seen this tick", so an escape passes with stars on (ringside-05). | The bot counts a stage that passes by itself as passed; no check for a stage with zero playing ticks. |
| 2 | Finale does not win | `compile.ts` points an open world's win at the finale only when the model wrote kind `quest`; a model-written `boss` or `flag` win stays. `playMission` maps "finale quest done" to passed and never reads `state.mode`. | No static check ties `win` to the finale; the playtest does not check the win. |
| 3 (study 8) | No islands | `packages/worldgen/src/open/` has no layout in which districts are separate land: water exists only as coast, lake and river inside a district, and `sky_islands` is a texture set. | Nothing compares asked geography with the built world. |
| 4 (study 9, 3) | Chases cut, tool ladder flattened | `simplify` turns every failing chase into a drive. Why the chase failed is to be confirmed on the ringside reconstruction (first guess: the bot takes the nearest vehicle, the target is the fastest law car, and `chaseShare` floors at 0.2 of the target's speed against the vehicle driven now). Ice-shelf: `stripStep` sets every block's tool tier to 0 when the finale is statically unreachable, which says seals, tiers and recipes did not line up; to be confirmed on the stand-in run. `creatorChanges` lists the new stage lines and never names what was lost. | The ladder is doing what it was built to do; nothing names the loss. |
| 5 | Gate guards nothing | No connection into the finale's region had a gate; `item.key_unused` and `flag.unused` are warnings; the win was a flag a reachable lever sets. Which step dropped the gate (model, `compile/open/seals.ts`, `openWays`) is to be confirmed by recompiling the authored form. | Warnings do not block; nothing tries the win before the finale. |

### What changes

**1. Stage rule (sim, verify, compile).** In an open world, for a quest with `mission` metadata, a stage asks for its action after it begins. The table (the worker audits every objective kind in `OBJECTIVES` and completes it in `docs/OPENWORLD.md`):

| Kind | Earlier progress | Rule in a mission stage |
|---|---|---|
| talk | does not count | a conversation with that person that starts after the stage began |
| reach | does not count | the player is there while the stage is active (being there already when it begins counts: they are there) |
| escape | n/a | the pursuit is over: wanted level below the stage's bound and, with a faction named, not seen by it; never in the tick the stage begins |
| collect, choice, clear, defeat of a boss | counts | state, not an act: what is held, a choice made, a place cleared and a dead boss stay true |
| defeat (enemies), activate, deliver, gather, craft, build, destroy, the route kinds | already counted from the stage's start | unchanged |

Regional quests (no `mission`) keep today's rule. Stage marks live in the sim's own quest record (not in `@gen/spec`); a save made before the change loads with the mark absent and the old rule for the stage in progress. The bot's talk and reach skills then do the act. Compile drops a first stage that only talks to the mission's own giver and merges a stage that repeats the one before it (both written by models in round A), and says so in the fix list. Verify: the open playtest reports `playtest.open_stage_unplayed` (error) for any story stage that had no playing tick, so the ladder repairs it (drop the stage) instead of shipping it.

**2. Win agrees with the finale (pipeline compile, verify, playtest).** In an open world compile sets `win` to `quest` of the finale whatever kind the model wrote; a boss the win named that the finale does not fight is reported as a fix (and with combat `none` on the sheet the boss stays out of the win). Verify static: `open.win_not_finale` (error) when the win and the finale disagree (the win is the finale quest, or the boss the finale's last stage defeats, or a flag only the finale's end sets). A check that the solver cannot win before the finale (`open.win_before_finale` in the first draft of this design) is NOT implemented; the static rule above and the playtest's win check stand in for it. Playtest: the finale passes only when `state.mode === "won"` after it (`playtest.open_finale_no_win`, error).

**3. Islands (worldgen, spec, pipeline, runtime check).** New optional `spec.open.layout: "land" | "islands"` (absent means land, so both golden worlds are untouched). With `islands`, a channel is cut along every border between districts and around the map's edge, every connection crosses it on a bridge (the road pass already turns road over water into `S.Bridge`), and the reach pass proves every district is entered only by its bridges. The gap is water under a sea biome and open sky under `sky_islands` (a new surface class the renderers draw as void with the existing edge treatment; if that needs renderer work beyond a tint it is agreed with stream B). Integer-only maths; a third golden hash for an islands probe built from the survival fixture; traffic and the bot's road routing tested across bridges. The pipeline's open-world settings get the field (authoring enum, layout skill text); the default-path identity hashes are re-recorded on purpose for that one enum and reported.

**4. Mission kinds survive (bot, sim missions, ladder, changes).** Fix the cause the chase failed for (bot takes a vehicle fast enough when one is within reach; compile gives the stage a vehicle that can win, or caps the pursued vehicle's tier at the player's best obtainable); order `simplify` so a chase is first retried with a `give_vehicle` and a slower target before it becomes a drive. Survival: a compile repair that lines tool tiers, seal blocks and recipes up tier by tier (each tier's tool craftable from what is reachable below its seal) so `stripStep` is the last resort it was meant to be; the cause is confirmed on the ice-shelf run first. `creatorChanges` names each loss in plain words from the before and after objective ("The chase in 'Night Run' became a drive", "The stealth step in 'Smoke at the Depot' was removed", "The way into the Spire lost its lock"), including removed gates and flattened tool tiers.

**5. Gates that gate (verify, compile, ladder).** In an open world a key no gate names, and a finale region with an ungated way in while a key or flag claims to open it, are errors (`open.key_opens_nothing`, `open.finale_open`). Compile repair: the key gates the way into the finale's region when a story mission hands it out before the finale; otherwise the key becomes a plain story item. The ladder's steps that open the way (`openWayStep`, `surePath`, `finaleHome`) remove gates on the way to the finale and then put the finale's seal back in its plain form, a quest gate on the mission the finale requires (`settleFinale`, code review 4 finding 1); every ladder step ends with the finale rules settled. Naming a removed lock to the creator is in worker C's `creatorChanges` (Milestone 2).

### Contract touches (announced to the lead before the push that carries them)

- `@gen/spec`: `open.layout` (optional enum), new verify codes in `packages/verify/src/codes.ts` (verify's own file). Nothing renamed or removed.
- Sim save data: two optional fields on the quest record. Old saves load.
- `packages/pipeline/src/elements/identity.test.ts` hashes: re-recorded once for the layout enum.
- Files other streams also touch: `packages/verify/src/dynamic/open/` (G: we edit `playtest.ts`, `bot.ts`, `chase.ts`, `stage.ts`, `skills.ts`; G is told), `packages/sim/src/open/missions/objectives.ts` (ours; C is told about the chase and escape rules), `packages/pipeline/src/stages/changes.ts` (F shows the list; the strings stay plain sentences).

### Order and workers

1. Lead: findings 2 and 5 (compile, verify static, playtest win check), the reproduction script, integration, the acceptance run before each push.
2. Worker A (sim + bot): finding 1, the table, `playtest.open_stage_unplayed`, the compile clean-up of redundant stages.
3. Worker B (worldgen): islands layout, golden probe, bridges for traffic and the bot, the spec field.
4. Worker C (bot + ladder + changes): chases survive; `creatorChanges` in plain words.
5. Worker D (pipeline survival): the tool ladder repair on the ice-shelf case (starts when the reproduction is in hand; one paid stand-in run at most, about $1.60).
6. Then: replay the three bundles and re-make sky-shepherd and ice-shelf from their prompts on stand-in models (about $4), root causes into `docs/study/ROOT-CAUSES.md`, whole suite, hand-in.

### Decisions

- Regional games keep the old stage rule: no defect was shown there, and a regional "talk to the elder" quest is meant to count an earlier talk.
- A mission stage that would be true the moment it begins is a build defect, not something the sim papers over: the sim asks for the act, and the build removes stages that cannot be acts.
- An open world is always won by its finale mission. A boss or flag win in an open world is how round A's two worst defects happened (unwinnable, and winnable in 130 s).

### Spend

$0.00 of $10 so far (no paid model call was needed up to Milestone 1: every reproduction came from stored bundles, stored runs and the bots).

## Notes and log

- 2026-12-14: started; evidence fetched; design above pushed (`35da3d6`).
- 2026-12-14: workers A (stage rule), B (islands), C (chases, change notices) started, each in its own worktree; worker D (survival tool ladder, ice-shelf) started when stream J pushed the stand-in run (`docs/study/2026-12-14/data/ice-shelf/local-standin.tar.gz` on the study branch).
- 2026-12-14: finding 2 done by the lead (`ce3952a`): the win follows the finale. Decision changed from the design: a boss win is kept when defeating that boss is the finale's last stage, because the survival reference game is written that way and the two then agree; every other boss, flag or survive win of an open world becomes the finale quest.
- 2026-12-14: finding 5 done by the lead (`74efd52`): the finale's special region is sealed (`finaleSeal`, `sealFinale`, `gateFix`); idle keys are errors and become plain items when nothing fits them. Decision: a place another mission needs before the finale is open on purpose and is left alone. Not done here: unread `<district>_open` flags for open districts whose mission text does not say "opens" (still `flag.unused`, a warning; `sealPromised` covers the case where the text says so).
- 2026-12-14: on the shipped bundles, `staticCheck` after these two commits: sky-shepherd reports `open.win_not_finale`; ringside-couriers reports `open.win_not_finale` and `open.finale_open`; cannery-row reports neither (its boss win is its finale's last stage, its cannery is gated). After `gateFix` and `winFix` both specs are free of these errors and the solver wins.
- Stream J filed round A as issues #33 to #122; 27 carry `[K]`. The first wave (this design) covers #33, #34, #39, #41, #42, #44, #45, #71, #72 and part of #40 and #43. A second wave of workers takes the minors once the first is merged: #46 (ensureTargets places), #73 (clear before the boss), #74, #75 (spawns on top of the player), #76 to #84 (mission text and stage shapes), #85 (side activities unproven), #110, #111.
- Note for whoever runs `scripts/study-k/repro.ts`: chained story runs of an L world take many CPU minutes per mission on a loaded machine; write its output to a file, not through `tail`.

- 2026-12-14: bot and guide fixes for two softlocks stream C's replay gate found in stored games (a room that opens on clear; a hunt that strays into a special region), pushed at `22dc3a3` and `3e8d6a2`; the guide's line for the shut door follows.
- 2026-12-14: worker D done and merged (#34, #45 part): the ice-shelf failure was a `win` action before the boss stage compile appended, not the tool ladder; see ROOT-CAUSES. New change lines from `stripStatic` for the change notices: `block X is mined one tier lower (tier a -> b): code` and `block X also grows in R: ...`.
- 2026-12-14: worker B done, not merged (islands, Milestone 2): branch `openworld-k-islands`, both golden hashes unchanged, land acceptance passes, `checkWorld` passes on seeds 1 to 20 for both fixtures and the sky-shepherd spec as islands. Open: renderers draw a sky channel as water (six points for stream B in the worker's report, kept in this doc's next revision), the city mission `m5b_ledger` (a tail) fails on islands seed 2, the pipeline does not set the field yet.
- 2026-12-14: workers E (compile minors #46, #78, #79, #83, #84, #110, #111) and F (sim minors #73, #74, #75, #103) started.
- Stream D built `peaceFix` for #43 on its side (fights removed from a game that promised none); mine in compile (no boss stage added to a combat-none finale) agrees with it. Left for K under #43: hostile hazards and hunted animals in a peaceful game.

- 2026-12-14, 09:20 to 09:50 UTC: code review 4 (docs/feedback/reviews/code-review-4.md) finding 1 fixed: the ladder's last resorts left `open.finale_open`, which nothing in the ladder repaired, so a job that shipped by the sure path before would fail. Every ladder step now ends in `settleFinale`; the way-opening steps seal the finale with a quest gate on the mission it requires. With it: a cut story mission no longer leaves an act without a mission or a companion waiting for it (`healCuts`; both errors were left by the sure path on both reference games before this round). Open from that review for Milestone 2: finding 5 (`finaleSeal` misses a special region joined only from its own side, and a first way in that is open while a later one is gated) and finding 11 (three smaller gaps in the win check).
- 2026-12-14: a regression of mine found by the ladder replay and fixed: `flesh-f/make_minecraft` seed 1234 passed the ladder on base code and failed on my tip. Its finale asked the player to "use" four braziers written as pylons after the boss; a written pylon cannot be hit or used. It was hidden while the boss's death won the game. Verify now reports it (`quest.activate_invalid`), compile and the static repair make such a pylon a torch (`lightPylons`, `pylonFix`). Lesson kept: when the win moved to the finale, every stage after the boss became real, so a stage that was dead weight before can now block.
- 2026-12-14: workers A (stage rule, #39, #71), E (compile minors) merged; C (chases, #42, #72, change notices), F (sim minors #73, #74, #75, #103) and B (islands) finished on local branches for Milestone 2. Worker C's finding: the chase target had no driver (compile's `spawn_vehicle` with no crew is never driven), ramming at matched speed did no damage, and the target ran before the player had a ride; the study's guess (the target outruns the player) was wrong.
- Known weakness under the stage rule: the shipped cannery-row bundle, chained, softlocks in `sals_price` (the bot reboards a truck wedged at a kerb). First on the Milestone 2 list.

- 2026-12-14, 10:00 to 10:50 UTC, what the ladder replay on the first hand-in (`eabadc79`) taught, and what changed for it (tip `fb7a0a02`):
  - **Decision: `playtest.open_stage_unplayed` is a warning in Milestone 1.** As an error, 8 of 10 stored open worlds recompiled on the tip still had such a stage after compile's drops, so it cost most jobs a second full playtest, and in one game (neon city, seed 24991) dropping two of them in the ladder ended with the finale flattened. The sim's rule (the fix for #39 and #71) is unchanged. It becomes an error again when compile drops the common shapes itself (a collect of what the mission's own earlier action gave, a reach of where the stage before ended, a boss already down after a clear). (`unplayedFix(report)`, once exported for revisions and reverify, was removed in Milestone 3: it never had a caller, while the code is a warning it changed nothing, and on the day it is an error again revisions already reach the ladder's `dropUnplayed` through `verifyAndRepair`, and reverify should refuse such a stored game rather than change its missions on republish.)
  - **A regression of the review fix, fixed.** After `settleFinale` put the plain seal back, `openWays` "opened" the same way again on every step (frontier valley, seed 9153: eleven steps, then the job failed). The plain seal (a quest gate, into the finale's region, on a mission the finale requires) bars nothing and is no longer counted as a gate to open.
  - **Bot fixes the chained replays exposed:** taming (the bot fetched one feed at a time and fed whichever animal was nearest; it now holds every feed first and stays with one animal: "The Wild Husky", 300 s cap before, 88 s now); an escape from a gang (the bot sat still in their sight now that the stage no longer passes in its first tick; it drives to the named place farthest from them: "Ride Out", 35 s).
  - **Code review 5** (docs/feedback/reviews/code-review-5.md, part e): e1 (a dropped first stage's completion actions now run as the new first stage begins), e6 (a pylon made a torch gets a flag, so it starts unlit), e7 (a currency collect is dropped only when the starting amount covers it), e3 (repair.ts settles the finale rules on every spec the open ladder verifies) are done with tests. Left for Milestone 2: e2, e9, e10, e11 and review 4's findings 5 and 11.
  - **The cannery-row softlock in `sals_price`** was the bot's driving (it reversed straight into the same kerb), fixed by stream C's sidestep; on the merged tree the shipped bundle plays all ten story missions chained and the finale is won.
  - **Known and open:** stream E's `revise/confined.test.ts` (a tougher ash hound on the survival reference game) fails since the stage rule merged. Cause: the revision's confirming playtest runs without boss balancing, the Hollow King fight is at the edge there (one death in my replay), and the stage rule shifted the ticks before it by one real conversation. Not a lost ability; the durable fix is in the confirm step. Also open: one stored survival game (frozen island, seed 24991) whose chained "Stone Under Tusks" times out with no path to the walruses; cause not known yet.

- 2026-12-14, Milestone 2, unplayed stages (worker on `openworld-k-m2-stages`): compile now settles the stage shapes the stored open worlds showed (`compile/open/met.ts`, `settleMetStages`; conditions in docs/OPENWORLD.md, "What counts in a mission stage"), and every place that drops a stage goes through one helper (`compile/open/stagedrop.ts`: begin actions to the stage after, completion actions to the stage before, rules on `quest_stage` renumbered; code review 5 e9, e10). e2: a mission whose only stage is unplayed becomes a talk with its giver (left and named when it has no giver). e11: a second talk with the same person is merged only when it asks nothing new.
  - **Measured** on the 20 stored open worlds of `smoke-results/flesh-a` to `flesh-f` (18 reach a playtest), compiled from their sections, one full verification each: games with a story stage that passed in the moment it began **17 of 18 before, 11 of 18 after** (36 stages before, 17 after; a ladder replay with the code made an error, first full run, 10 of 18). The shapes left, none provable from the spec: a collect of the currency the story pays ("Find the cash", 4: the player may have spent it or lost it on death), a collect of food, drops or materials the player probably holds (5: pelts, cooked and smoked fish, dried meat, stone), a hand-over the bot made early while talking to the person in an earlier stage (2), a key a chest at the same place gives that also opens a gate (1), an escort of a companion who may follow the player (1), an escape from a gang with nobody looking (1).
  - **Decision: `playtest.open_stage_unplayed` stays a warning.** Far above one game in ten; and in the ladder replay with it as an error one game that passes as a warning failed (`flesh-e/make_gta`, seed 9153: after the sure path its last run won every mission and failed only on an unplayed "collect tower_keycard"). The remaining shapes need the sim (a collect counted from the stage's start for items that can be used up or spent), not compile.

### Replay gate on `683d0802` against `main-before.tsv`

`18 unchanged, 1 fixed, 13 broken, 0 missing`. Open worlds: the finale and key codes on the same ten stored games as the table below (the fix reporting a true defect; the code repair proves each), and one playtest failure not yet explained (frozen island 24991 #1, "Stone Under Tusks"). Regional lines that broke belong to other streams' merges (drowned-archive, hotel-heron, pumpkin-watch).

### Replay gate, first milestone (`22dc3a3`) against `docs/feedback/replay/main-before.tsv`

`23 unchanged, 0 fixed, 10 broken, 0 missing`. Every broken line is one of the three new static codes on the stored spec; no playtest that passed before fails for another reason.

| Stored game, seed | New codes | Finding |
|---|---|---|
| ringside-couriers 1321390350 | `open.win_not_finale`, `open.finale_open` | 2 and 5: the flag win and the open Spire |
| sky-shepherd 1719460051 | `open.win_not_finale`, `playtest.open_finale_no_win` | 2: the finale does not win |
| frozen island 24991 #1 and #2, 9153 #1 | `open.finale_open` (#2 also `open.key_opens_nothing`) | 5 |
| neon city courier 9153 | `open.finale_open` | 5 |
| make_gta 9153 #2 | `open.finale_open` | 5 |
| make_minecraft 9153 #2 and #3 | `open.finale_open` (#3 also `open.key_opens_nothing`) | 5: the idle Sunstone Key and the open Gloom Den |
| rainy harbour 9153 | `open.finale_open`, `open.key_opens_nothing` | 5 |

Changed (failed before, one more code now): make_gta 24991, neon city courier 24991. The ladder's answer for each (`replay.ts --ladder`) is being run and goes here.

## Evidence

| Row | What was run | Result |
|---|---|---|
| 4.6 / 4.7, #33 | the tests named in `docs/study/ROOT-CAUSES.md` #33; `staticCheck` and `winFix` on the sky-shepherd bundle | tests fail on the old code and pass now; the bundle's win becomes its finale |
| 4.6 / 4.7, #34 | the tests named in ROOT-CAUSES #34; `replay.ts --ladder` on the stored ice-shelf stand-in run | passes on the first full run in 44.5 s, four tool tiers, five regions and eleven missions kept (before: six runs, no tiers, a mission and the mast repair lost) |
| 4.6 / 4.7, #41 | the tests named in ROOT-CAUSES #41; `staticCheck` and `gateFix` on the ringside-couriers bundle | tests pass; the Spire is shut behind the Spire Keycard |

- 2026-12-14, Milestone 2 worker (branch `openworld-k-m2-layout`): (1) the pipeline asks for islands (#44): `briefOpenSchema.layout` (land or islands), the brief-open prompt and the layout skill say when (islands, an archipelago, floating islands, districts apart on water or in the sky); compile writes `open.layout` only for islands, so land games and the default games' identity hashes are unchanged (the default games are not open worlds, so no prompt or schema hash moved). Verify checks the promise on the built world: `open.islands_joined` (`islandsJoined` in @gen/worldgen), settled by the ladder's world seed. (2) The city's `m5b_ledger` on islands seed 2 was a generator defect, not the bot: a street's centreline ran over a one-tile bite of the channel at a bridgehead, the simulation drops every road edge with water on its line, the car network split, Vesper's car found no route, drove straight at the channel and was reset to a road on another island. `mendRoadBites` paves such bites; islands golden hash unchanged (the survival fixture had none). (3) Code review 4, findings 5 and 11: `specialDoorWays` (worldgen `open/ways.ts`) is the one reading of a special region's door, shared by the generator and `finaleSeal`; `sealFinale` seals the connection the generator reads (creating it on the district's side); `winDisagrees` rejects `win quest ""` with a finale that is not main; `replayFromBoss` judges the win; the seal never picks a key the finale still needs inside.

- 2026-12-14, replay gate on the Milestone 2 tree and what it found. The gate on `aae9d3e9` had two new open-world lines, both traced to the sim minors' fair mission spawns shifting the chained playthroughs (neither stage uses `spawn_enemy`; the earlier missions end at different moments, so traffic and position differ). (1) `make_minecraft` seed 1234, "Defeat 3 Rock Snappers": the kind comes only from its district's ambient mix of four, so the hunt was a draw; five minutes of standing in the district. Decision: the ambient spawner draws the kind a running `defeat` stage asks for first, and sends one of that kind when the caps are full of others and none is around (`sim/open/core/ambient.ts`, test `ambient-hunt.test.ts`). The fairness floors are untouched. The hunt takes 17 s. (2) `cannery-row`, "Smoke at the Depot": the bot stole a motorcycle on its way to a stage the law must not see, got a star and failed twice. The bot now takes no one's vehicle from the stage it is on up to a not-seen stage unless the stage it is on is itself done from a vehicle (the first, wider rule broke the car tail in `m5b_ledger` and was narrowed). Then "Sal's Price": a truck too wide for the two-tile lane to the boathouse was boarded again and again because the guide points at the nearest vehicle; after two wedges the bot takes another ride. Left open, for the generator: a drive target on a quay whose only approach is narrower than a heavy vehicle. Gate on `38c19641`: 18 unchanged, 1 fixed, 13 broken; every open-world "broken" line carries only the static codes the ladder repairs. Acceptance 2/2 on `38c19641` and on `0e8cf60d`.
- 2026-12-14, the acceptance failure on the integration branch. `open_saltmarrow` seed 5 `m6_finale` (boss left at 100%) fails on the integration tip `8857f0b1` without any stream K commit after `683d0802`, and passes on the Milestone 2 tree. Told the lead; not bisected to a stream.

- 2026-12-14, Milestone 2 tree `4e1b43db` handed to the lead. Three worker branches merged (`openworld-k-m2-layout`, `-issues`, `-stages`). Two merge decisions: the stages worker's shared stage-drop helper (`compile/open/stagedrop.ts`) replaced `dropStage` in `sense.ts`, so the safe-on-retry rule of code review 5 B2 (`moveFirstDone`) moved into the helper; the issues worker's `dropUnreachableEndings` call in the ladder's `healCuts` is kept beside it. Whole suite on `bfbaadbe`: 5950 passed, 2 failed (stale skills bundle after the layout skill's islands rule; the regional mutation suite's list did not know `text.stray_place`), both fixed in `4e1b43db`. Acceptance 2/2. Replay gate on the combined tree: no new playtest line; the workers' new static error codes fire on stored games and the ladder repairs them (6 of 6 replayed `ok true`). Decision kept: `playtest.open_stage_unplayed` stays a warning (11 of 18 stored games still have such a stage after the compile drops; the rest need a sim rule, which is the next worker's job).
- 2026-12-14, review finding h3 (the shut-door block in the guide's `hunt()`): fixed as `c77ebdaf` by room, not by path, because `reachableNow` only knows district crossings; the lead's proposed form would have switched the block off and brought the softlock back. A walking-reach helper and the two-sealed-room test are with a Milestone 3 worker.
- 2026-12-14, third round of workers started on `4e1b43db`: base-seam proofs for #46, #42, #45 and a decision on `unplayedFix` (`openworld-k-m3-proofs`); study issues #147, #149, #150, #151, #152, #156 (`-m3-missions`); sky channels in the sim and compile, #144, the walking-reach helper (`-m3-sky`); a sim rule for collect stages met by what is already held (`-m3-held`). Spend so far: $0.00.
