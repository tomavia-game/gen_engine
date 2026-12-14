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
- **Fix:** `COMMON_PHRASE_NAMES` in `names.ts` marks the most ordinary titles (Harvest Moon, Monument Valley, Far Cry, Sleeping Dogs, ...) with a plain stand-in ("Autumn Moon"). `findProtectedNames` reports them only where they stand as a name of their own (`standsAlone`: not joined by a space to a capitalised word before or after), so "Harvest Moon Stag" and "the Great Harvest Moon Fair" pass and "a game like Harvest Moon" does not; `renameProtected` and `scrubText` replace only those standalone occurrences, with the stand-in. Distinctive names (all of `PROTECTED_NAMES` and the rest of `CASE_SENSITIVE_NAMES`) are still found and renamed inside longer names. The verify text check uses the same finder, so it agrees with the renamer. Commit "names: ordinary-phrase titles are protected only as a name of their own (#107)" on l-w4.
- **Check:** `packages/design/src/names.test.ts` ("protects an ordinary-phrase title only where it stands as a name of its own (#107)") and `packages/pipeline/src/units.test.ts` ("leaves an ordinary-phrase title inside a longer name and gives it a plain stand-in alone (#107)", which also runs the finder over the renamer's output). Both fail on the old matcher and renamer.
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

## verify

### #99: [L] The top-view bot dies five times on spikes with a free lane beside it
- **Seen in:** hotel-heron (world seed 2), round A; severity minor; area verify
- **Symptom:** On world seed 2 every bot walked into the Cold Cellar's spike room, cut through the spikes toward the exit, died five times and softlocked, while a three-cell lane through the same room was free; the build needed three world rerolls.
- **Root cause:** `TopNav.cost` in `packages/verify/src/dynamic/nav-top.ts` priced a hazard cell at 12 and a cell beside one like open floor, so A* took the short route through a one-cell gap between spikes and a wall; a corner or a hazard return put the body back on the spikes, and the replanned route was the same. Rerolling the world hid it; no check looks for repeated hazard deaths beside a free lane.
- **Fix:** this commit (68e78447): a hazard cell costs 40 and a floor cell next to a hazard 2, so the path prefers a lane with room on both sides and crosses a hazard only when that is the only way.
- **Check:** `packages/verify/src/dynamic/nav-top.test.ts` ("hotel-heron, world seed 2: the mid bot crosses the Cold Cellar's spike room without a death"; softlocked with five deaths on the old code).
- **Round C:**

### Detective case (stream D, Hotel Heron re-made): the ladder cut a talk-and-search game to two rooms
- **Seen in:** stream D's real-model run of round A's Hotel Heron prompt (no issue number); severity blocker; area verify
- **Symptom:** A no-combat detective game with five rooms, seven people and an accusation shipped as two rooms, two people, its talk stages turned into reach stages and no accusation, after the regional ladder ran trim > open > layouts > bare > spine (11 full runs).
- **Root cause:** The accusation was written as rules: entering the Long Table landmark with the clues sets `chose_doctor_rook`, and a `flag_set` rule wins (another loses). The solver (`packages/verify/src/solver/search.ts`, `eager`) took every `enter_landmark` rule on the way, as soon as the landmark was in reach; the clues were obtainable before the main quest's second stage, so the game ended by the win action in the very first state of the search and no order of play ever finished the win quest. Verify reported `win.unreachable` and `quest.stage_unreachable` (talk to Madame Calloway), which no rung could fix, while the bots won both playthroughs. The candidates named (story doors, items behind them, the bot's choice) were not involved.
- **Fix:** A landmark whose `enter_landmark` rules end the game (a `win` or `lose`, directly or through a flag a `flag_set` rule turns into one) is a branch the player chooses, not an eager step; the early walk to the table is still reported as `win.bypass` (warning). Commit on `l-w2`.
- **Check:** `packages/verify/src/solver/landmark-ending.test.ts` (fails on the old solver with `win.unreachable`). Replay: `scripts/replay.ts --ladder --wide detective.json` now passes on the first run with 5 of 5 regions and all 7 people.
- **Round C:**

## sim

### #37: [L] Searching rooms before being asked softlocks: an early clue makes a find stage impossible
- **Seen in:** hotel-heron, round A; severity blocker; area sim
- **Symptom:** A player who picked up the Fake Pearl before its stage and then talked to Mrs. Hale heard "Delivered Fake Pearl."; later "Find the Fake Pearl" could never complete and the guide had no target.
- **Root cause:** `tryDeliver`/`deliveryWanted` in `packages/sim/src/logic/quests.ts` take a quest item for any later deliver stage of an active quest (on purpose), while `OBJECTIVE_IMPLS.collect` counted only what is held plus `gained`, so an item handed in early could never count toward the find stage before it. No test or bot played quest items out of order: the bot follows the guide, which never sends it to a chest before its stage, and the solver models hand-ins only for the current stage.
- **Fix:** this commit (704c1626): a collect stage's progress also counts what was already handed in for a later deliver stage of the same quest and item (`handedInLater`, `q.got[i]` for i after the stage); the guide (`guide/plan.ts`) subtracts those copies so it does not ask for them again. Early hand-ins stay allowed.
- **Check:** `packages/sim/src/logic/conversation.test.ts` ("an early hand-in counts toward the find stage before it"), `packages/verify/src/solver/conversation.test.ts` ("hotel-heron: the find and bring stages pass when the quest reaches them", stuck at stage 3 on the old code).
- **Round C:**

### #92: engine grammar with names
- **Seen in:** cannery-row, ringside-couriers, clockwork-mouse, drowned-archive, round A; severity minor; area sim
- **Symptom:** the engine's instructions read "Defeat the Victor Krall in Krall Cannery.", "Defeat the Governor Calder", "Smash 3 Relay Mast As" and "Defeat the Brass Owl in Clock Face."
- **Root cause:** the shared name helpers in `packages/spec/src/words.ts`, used by the sim's guide (`packages/sim/src/guide/names.ts`) and the pipeline's templates: `bossInSentence` gave "the" to any two-word name whose first word was not a known title and could not tell a person ("Victor Krall") from a title ("Iron Golem"); "governor" was not a title; `plural` added "s" to a trailing letter label; `placeInSentence` did not know "face" as a kind of place and treated "Warden's Vault" like "Bram's Dock". Guide tests had no boss with a personal name.
- **Fix:** `bossInSentence(name, { person })` (optional, additive) and `bossIsPerson(boss, npcs)`: a boss who is also a character (same id or name) takes no article; the sim's `bossName` and the pipeline's templates (`bossSay`) pass it. More titles (governor, inspector, doc, ...); a possessive whose owner is an office takes "the" ("the Warden's Vault", "the Governor's Spire"); more kinds of place (face, floor, office, lobby, loft, ...); a name ending in a label ("Relay Mast A", "Pump 2") pluralises its noun ("Relay Masts"). Fixture strings that change: "in Keeper's Hut" -> "in the Keeper's Hut" (side_emberwake), "in Post Office" -> "in the Post Office" (top_lanternfox), "in Quay Loft" -> "in the Quay Loft" (open_saltmarrow). Commit "words: persons, offices, labels and more places in engine text (#92)" on l-w4.
- **Check:** `packages/spec/src/words.test.ts` ("names from the study (#92)": Victor Krall with the person hint, Governor Calder, Clock Face, Warden's Vault, Relay Mast A) and `packages/sim/src/guide/guide.test.ts` (instruction "defeat a person": "Defeat Victor Krall on the Marsh Road. ..."). Both fail on the old helpers.
- **Round C:**

## worldgen

### #68: In a wave arena the boss is live from the start instead of after the last wave
- **Seen in:** pumpkin-watch, round A; severity major; area worldgen
- **Symptom:** In Straw Sentinel the Harvest Moon Stag ("comes in the last wave") stands in the arena from the start, is fought during waves 1 and 2, and dies before wave 3; waves 8 and 9 are never played.
- **Root cause:** `packages/worldgen/src/top/arena.ts` puts every fight beat (`waves`, `boss`) in the one arena room, and `top/beats.ts` spawns the boss live; wave enemies were dormant (`w<n>_` spawns woken by `logic/waves.ts`), the boss had no such hold. Nothing caught it: the bot wins either way, and no check compared when a boss can be met with the survive stages before the stage that names it.
- **Fix:** `top/arena.ts`: when a region with waves (and enemies to fill them) has its boss beat after its waves beat, the boss spawn is dormant. The sim wakes a dormant boss spawn when the area's last wave is cleared (`packages/sim/src/logic/waves.ts`, intro plays then), spawns it on later visits once the waves are done (`area.ts`), and a boss-phase injection of a held boss stands for the situation after the waves (`inject.ts`). Verify warning `quest.boss_before_waves` (`packages/verify/src/waves.ts`): a defeat stage after survive stages whose boss is in the fight from the start. Of the stored games only pumpkin-watch's world changes. Commit on `l-w2`.
- **Check:** `packages/worldgen/src/top/arena.test.ts` (the boss spawn is dormant on the pumpkin-watch bundle; live when the boss beat comes first or there are no waves); `packages/sim/src/logic/waves-boss.test.ts` (absent through the waves, present with its fight started after the last); `packages/verify/src/waves-study.test.ts` and the mutation case "a boss met before the waves the quest asks to survive".
- **Round C:**

## runtime

## assets

## web

## server
