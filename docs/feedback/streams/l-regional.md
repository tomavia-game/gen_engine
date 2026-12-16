# Stream L: regional games that play as written

Branch `claude/dazzling-turing-xmvez6-regional`. Budget share: $12 (moved from the study's share). Request 4 in [../../FEEDBACK.md](../../FEEDBACK.md): the issues the study filed that no stream owned, almost all of them in games that are not open worlds.

This stream was added at 08:15 UTC on 2026-12-14, after the study filed round A's issues: 35 of the 90 had no owner, four of them blockers. The list is [`docs/study/2026-12-14/ISSUES-A.md`](../../study/2026-12-14/ISSUES-A.md), section "Stream lead"; the per-game documents beside it hold the evidence and the stored bundles (`bundles/`) are the reproduction cases.

## Goal

A regional game (side view or top view, made of regions) must be the game the creator asked for, must be played the way it is written, and must read as plain language. Round A made four regional games on the live site. Three of them can be won in about a minute, because a greeting that carries `advance_quest` passes two stages at once and bosses and waves are skipped. In the detective game the accusation decides nothing, and searching rooms early makes a later stage impossible. A climbing platformer shipped as one flat boss arena after the repair ladder cut everything else. The bots proved all four, by the same rules that were wrong.

## What exists today (starting points; check them)

- Quests and their objectives: `packages/sim/src/logic/quests.ts`; dialogue actions and rules compiled in `packages/pipeline/src/compile/logic.ts`; the engine's instructions in `packages/sim/src/guide/`.
- Proof for regional games: `packages/verify/src/` (static checks, the progression solver, playtest bots in `dynamic/`, state injection, auto-balance).
- The repair ladder for regional games: `packages/pipeline/src/stages/repair.ts` and `stages/fixes.ts` (rungs that open locked ways, cut regions, and the last resort).
- The text pass: `packages/pipeline/src/text/`, `plainTextIssues` in `@gen/verify`, `renameProtected` and `packages/design/src/names.ts`.
- Intake, the design sheet and the plan review: `packages/pipeline/src/stages/intake.ts`, `authoring/axes.ts`, `packages/design/src/onboarding.ts`, `plan.ts`.
- Nine regional layouts in `packages/worldgen/src/` and their checkers.
- The replay gate (`scripts/replay-gate.sh`, `docs/feedback/replay/README.md`): every stored generated game verified before and after a change. The four regional games of round A are in its baseline and pass today; your fixes are expected to turn them red, and each such line needs its reason.

## Deliverables

All 35 issues are yours unless listed under "Not yours". Order of work:

1. **Games that can be won without playing them (blockers).**
   - #35: a greeting carrying `advance_quest` passes two stages; three games won in a minute. Decide the rule (a dialogue action advances the stage it belongs to, once, after that stage began), make compile refuse or repair what breaks it, and make the solver and the bot stop treating the shortcut as a legal route. Stream K is fixing the same family in open-world missions (stages that pass on history) in the same file: agree with K who edits what in `quests.ts` before either of you pushes.
   - #36: the accusation decides nothing (all three choices win, and the labels give the answer away). A choice that the story says decides the ending must decide it, and a check must fail a game where every branch of a deciding choice leads to the same result.
   - #37: a quest item taken before its stage makes the stage impossible (softlock). Earlier progress counts where the sense of the stage allows; where it does not, the item cannot be taken early.
   - #38: a climbing platformer shipped as one flat boss arena. The last rung of the ladder must not ship a game that has lost what the creator asked for: find why each rung before it failed on this game, fix that, and when the ladder really cannot keep the core of the request the job fails honestly with the reason (stream F's `Job.failure`) instead of shipping a different game.
2. **What the ladder and the generator leave behind (majors and minors).** #66 and #67 (doors a story beat should unlock are open from the start; "Opening locked ways" removes every lock and puzzle and leaves keys to nothing), #96 (cuts leave dead parts), #68 (in a wave arena the boss is live from the start), #69 (nothing to defend in a defend game), #94 (games far shorter than asked), #98, #106, #108, #109, #105, #97, #99. Each cut the ladder makes is said in plain words in `Job.changes` (F owns the list that shows them; K and D use the same sentence shape).
3. **Text a player reads.** #65 (the text pass cuts sentences at "Mr."), #92 (the engine's grammar with names: "Defeat the Victor Krall", "3 Relay Mast As"), #93 (model strings clipped mid-sentence), #107 (`renameProtected` replaced an ordinary phrase with an invented name), #70 (directions in every mouth), #118, #120, #122, #95 (18+ confirmed and strong language asked for, the game has none: inside the four limits of `packages/spec/src/content.ts`, which never move).
4. **Intake, the sheet and the plan.** #64 and #101 (a mystery with questioning and deduction is at the edge of what the engine makes: either the engine gains a way to show a clue to a suspect, or the sheet says plainly what the game will and will not have before anything is spent), #102 ("I am alone" became a cast of nine), #104, #117, #119, #121.
5. **What the next rounds find** in regional games, the text pass, intake and the sheet.

Not yours (tell the owner, and tell stream J so the issue's label is corrected): #100 (no difficulty question for a story adventure) is stream G's; #103 (the open-world map legend calls every law faction "the police") is stream K's.

## Interfaces

- **K** owns open-world missions and edits `packages/sim/src/logic/quests.ts` too. One of you tells the other before pushing a change to that file.
- **G** is adding the human-like playtests and balance per difficulty in `packages/verify` and the regional balance pass; you change what the solver and the bots accept as a legal route. Agree who edits which file.
- **D** makes a broken promise from the creator's request block the game (a "no fighting" game with fights); your ladder work must not cut a promise silently either.
- **F** owns `Job.failure`, `Job.changes` and the notes list on the progress screen. **E**'s revisions run the same verification and ladder: a rule you add applies to a revised game as well.
- **J** files issues, holds the bundles and re-makes round A's prompts in round B. A fix is confirmed when the re-made game does not have the fault.
- A new objective kind, gate or item source needs its instruction and target in `packages/sim/src/guide/`. Tiers, not numbers, in prompts and schemas. `@gen/spec` changes are additive and announced to the lead first. The identity hashes (`packages/pipeline/src/elements/identity.test.ts`) change only for a deliberate prompt change, in a commit that says which and why.

## Acceptance

Rows 4.6, 4.7 and 9.1 of [../ACCEPTANCE.md](../ACCEPTANCE.md) for every issue in your area, and:

- Each blocker and major has a test or verify check that fails on the old behaviour, its root cause is written in `docs/study/ROOT-CAUSES.md`, and the GitHub issue is closed with the commit that fixes it.
- The four regional games of round A, replayed from their stored bundles: the faults are now caught by verification, and the repair ladder's answer keeps what the creator asked for (run `packages/pipeline/scripts/replay.ts --ladder` on them and show the result).
- The replay gate's output for your commit, with every `BROKEN` line explained; the whole test suite; a game with `spec.open` behaves as before.

## Notes and log

### Design (2026-12-14 08:40 UTC)

Baseline, replayed from the bundles with `packages/pipeline/scripts/replay.ts` on the round's code: hotel-heron PASS (won at 82 s), drowned-archive PASS (76 s), pumpkin-watch PASS (35 s and 45 s), clockwork-mouse PASS (one flat arena). All four faults are invisible to verification today.

#### The four blockers: cause as confirmed, and the change

**#35, a greeting with `advance_quest` passes two stages.** Confirmed, and wider than the issue says: a survey of every stored generated game (`smoke-results`, the bundles) finds the pattern in 30 of 34 regional games with a talk stage, not three. The model writes `advance_quest` on a node of the conversation of the person its talk stage names, meaning "this is how the talk stage completes". The sim completes the talk stage when the conversation opens (`logic/dialogue.ts` adds to `talked`, `updateQuests` passes the stage) and then the node's action completes the next stage (`logic/index.ts`, `advance_quest -> completeStage`). The solver models the same, so the skip is a legal route. No open-world stored game uses `advance_quest` in a conversation.

The rule (decision): **an `advance_quest` in a conversation belongs to the stage that was current when the conversation opened.**
1. Sim (`logic/dialogue.ts`, `logic/quests.ts`): when a conversation opens, the stage index of every active quest is noted before the talk objective and hand-ins are processed. An `advance_quest` run by that conversation completes a stage only if that same stage is still current; once the objective itself or an earlier action advanced the quest, the action is spent. So a talk stage passes once per conversation.
2. A conversation never completes a stage that must be played: `defeat`, `survive`, `defend`, `clear`. (Pumpkin-watch: talking to the mentor again during "Survive 5 waves" must not skip the waves.) Other kinds (collect, deliver, reach, activate, talk, choice) can still be completed by a conversation action when rule 1 allows, because published games exist whose only way past such a stage is the conversation; refusing would softlock them.
3. Actions fired by rules and stage `then` lists are unchanged (no stored game uses them for `advance_quest`).
4. Solver (`verify/src/solver/search.ts`) mirrors 1 and 2 exactly, so the shortcut stops being a route.
5. Compile (`pipeline/src/compile/logic.ts`) removes an `advance_quest` that the rule makes dead: on a conversation of the person a talk stage of that quest names, or pointing at a played stage. New games carry no dead actions.
6. Verify: warning `quest.action_spent` for stored specs that still carry one (the engine now ignores it); the playtest report names a quest boss never fought as an error (shared with G's #54; G owns the report, we only make the fight required).
Why the sim and not only compile: published games are immutable JSON; only an engine rule fixes them, and the rule is the honest meaning of the vocabulary line. Applies to open worlds too (same code path, no stored open world affected); K is told before the push.

**#37, an early hand-in makes a find stage impossible.** Confirmed: `tryDeliver` takes an item for any later deliver stage; `OBJECTIVE_IMPLS.collect` counts only what is held. Decision: earlier progress counts. A collect stage's progress = held + gained + what was already handed in for a later deliver stage of the same quest and item (`q.got[i]`, i after the stage). The alternative (refusing early hand-ins) would undo a behaviour players like and other games rely on. The solver gets the same rule; a sim test plays collect X, deliver X out of order.

**#36, the accusation decides nothing.** Confirmed in the bundle: every option sets `accused`, stage 8 is `choice accused`, the win is the quest; `chose_finch` / `chose_wrong_guest` are read by nothing. Regional games have no ending system. Change, all in pipeline and verify, no new spec field:
- Compile repair ("deciding choice"): when the last stage of the winning quest is a `choice` whose options set different outcome flags that nothing reads, the options whose own text/branch is written as the bad outcome (their node carries a `lose`, or, when no option is marked, every option but the one whose flag the win text or a `win` action reads) get a `lose` with the model's own wrong-ending line; the win requires the right flag. When compile cannot tell which option is right it does not guess: the verify error stands and the model repair is asked.
- Verify error `choice.decides_nothing`: a `choice` stage whose options set different flags and all lead to the same result; warning `choice.label_spoils` when an option label states the outcome in brackets; compile strips the bracketed consequence from labels of a deciding choice.
- Bot: on the final choice the playtest tries every option from a snapshot and reports the outcomes; fewer than two distinct outcomes when the checklist says the choice changes the ending is the error above.
- Prompt: the regional narrative prompt says a deciding choice needs a `lose` on the wrong options (deliberate prompt change; identity hashes re-recorded in that commit, lead told).

**#38, a climbing platformer shipped as one flat arena.** Confirmed in `stages/fixes.ts`: `ESSENTIAL` and `spineFix`/`bareRegionsFix` are genre-blind, and `verdict` accepts whatever the mid bot wins. Change:
- "Core of the request" (`pipeline/src/stages/core.ts`, new): from the axes/recipe and the authored skeleton, the beats and layouts that make the genre (platformers: `platforming`, `hazards`, `vertical`, `moving_platforms`; wave games: `waves`; a `stages` structure: more than one region). Every rung keeps at least the core; `bare` and `spine` keep core beats, `single` is refused for a game whose core needs more than one region.
- Verify error `structure.core_lost` (in the ladder's own verdict, not in stored-spec verification, because it compares with what was authored): the final spec has lost the genre's core beats or went from several regions to one.
- When no rung that keeps the core passes, the job fails with the reason in `Job.failure` (F's shape), as open worlds do. Decision: failing honestly beats shipping a different game; the creator sees why and can revise.
- Why the ladder got that far on this game (boss lost with minions; G's #53) is G's; we take their fix and add the ladder test on the stored authored sections if the bundle has them.

#### Contract touches

- `@gen/spec`: new verify codes only (`quest.action_spent`, `choice.decides_nothing`, `choice.label_spoils`, `structure.core_lost`) if codes are listed there; otherwise none. `QuestData` (sim save data, not spec) gains nothing: the conversation's stage snapshot lives in the transient dialogue state.
- `packages/sim/src/logic/quests.ts` (shared with K): `OBJECTIVE_IMPLS.collect` (#37) and a guard in the `advance_quest` path. K is fixing `talk`/`reach` passing on history in the same file; we do not touch those two entries.
- `packages/verify` solver and playtest (G works in `dynamic/`): we edit `solver/search.ts`, add static checks in new files, and add the final-choice probe as a new file under `dynamic/`; G is told.
- Prompts: one deliberate change (deciding choice needs a lose); identity hashes re-recorded in that commit.

#### Order and workers

Milestone 1 (target 10:00 UTC): the four blockers, each with a test that fails on the old code, the four bundles replayed. Then the majors (#64 to #70), then minors, by package:

| Worker | Package | First | Then |
|---|---|---|---|
| W1 quests | sim, solver, compile | #35, #37 | #98, #106, #97, #99 |
| W2 choices and waves | compile, verify, dynamic | #36 | #68, #69, #108, #109, #64 |
| W3 ladder and structure | pipeline stages | #38 | #67, #66, #96, #94, #105 |
| W4 text and names | pipeline text, design, guide | #65, #92, #93, #107 | #70, #118, #120, #122, #95 |
| (after one frees) intake | intake, sheet, plan | | #101, #102, #104, #117, #119, #121 |

The lead reviews and merges each worker's branch, runs the replays and the gate, and keeps this doc.

#### Spend

$1.69 of $12: one local run of the detective prompt on the stand-in models ($0.59), one smoke run of the same prompt with the default models (run 49256127287, $1.10).

#### Log

- 08:15 started; 08:20 design written and pushed; four workers started.
- 08:38 W2 handed in #36; 08:40 W1 handed in #35 and #37; 08:42 W3 handed in #38. Merged with the integration branch (stream K's first milestone and D's promises) at `c839852d`, pushed.
- 08:57 replay gate on `c839852d` (below). Milestone 1 named to the lead.

### Milestone 1 (`c839852d`, 2026-12-14 08:57 UTC): the four blockers

| Issue | What changed | Test that fails on the old code | Stored game, before -> after |
|---|---|---|---|
| #35 | Sim: a conversation's `advance_quest` completes only the stage current when the conversation opened, never defeat/survive/defend/clear (`sim/src/logic/dialogue.ts`). Solver mirrors it. Compile drops the dead action (`compile/spent.ts`); verify warns `quest.action_spent`. | `sim/src/logic/conversation.test.ts`, `verify/src/solver/conversation.test.ts` (three bundles: the first talk advances exactly one stage), `pipeline/src/compile/spent.test.ts` | drowned-archive: won at 76 s without a boss -> the Golem and the Ink Warden are fought (first mid run loses to the Warden, balance softens it, PASS). pumpkin-watch: "Survive 5 waves" skipped -> played; the mid bot stalls in it (FAIL, see below). hotel-heron: "Find the Torn Glove" skipped -> played. |
| #37 | A collect stage counts what was already handed in for a later deliver stage of the same quest (`quests.ts`, `handedInLater`); the guide stops asking for it. | `conversation.test.ts` (#37 cases); the hotel-heron reproduction in `verify/src/solver/conversation.test.ts` (stuck at stage 3 before, stage 5 now) | hotel-heron: the Fake Pearl handed over early no longer softlocks. |
| #36 | Verify error `choice.decides_nothing`, warning `choice.label_spoils` (`verify/src/choices.ts`); compile repair and ladder rung `deciding` (`compile/deciding.ts`): wrong options lose with the game's own line, labels lose their bracketed result; a `choices` dynamic stage plays every option. | `verify/src/choices.test.ts`, `verify/src/dynamic/choices.test.ts`, `pipeline/src/compile/deciding.test.ts` (won, won, won before; won, lost, lost after) | hotel-heron: stored spec FAILs with `choice.decides_nothing`; `replay.ts --ladder` repairs it (5 of 5 regions kept) and passes. |
| #38 | `stages/core.ts`: the genre's challenge beats and the place count the game was written with; trim, bare, spine and last resort keep one core beat per region; `single` is refused; a result that lost the core is not accepted; with no core-keeping pass the job fails with `structure.core_lost` and a sentence the creator reads (F shows it: `creatorReason`, gallery `f0e5ec4c`). | `pipeline/src/stages/core.test.ts` (bare, spine, single, the ladder with a fake verifier, Job.changes) | The study's four-room reconstruction (`data/clockwork-mouse/repro/recon-full.json`, `--ladder --genre precision_platformer`): shipped one arena before; now fails in 83 s with "We could not make the jumps, hazards, moving platforms and climbs in Pendulum Hall, Gear Works and Weight Shaft playable, so we stopped instead of giving you a single Clock Face. Try again, or ask for a shorter or easier game." Making that climb pass needs G's #53 (the boss lost with minions). |

#### Replay gate on `c839852d` against `main-before.tsv`

21 unchanged, 12 broken. Ten of the twelve are open worlds and come from stream K's new checks merged from the integration branch (`open.finale_open`, `open.key_opens_nothing`, `open.win_not_finale`, `playtest.open_finale_no_win`): K's lines, not ours. Ours:

| Line | Now | Class | Reason |
|---|---|---|---|
| hotel-heron seed 110167165 | FAIL `choice.decides_nothing` | the game was wrong, the old code could not see it | Every accusation won (#36). The ladder's `deciding` rung repairs the stored spec and it passes. |
| pumpkin-watch seed 1019838583 | FAIL `playtest.softlock` | (a) winnable; the bot stalls | "Survive 5 waves" is played for the first time. A bot run with default options clears it at 130 s and wins at 145 s; the gate's mid run reports no progress for 90 s. W1 is finding out why (wave pacing against the softlock window, or the boss standing live in the arena, #68). Not accepted until explained. |

Every other stored regional game (20, most of which carried the #35 pattern) still passes with its second stage now really played; where the first mid run now loses a boss it used to skip (four seasons, drowned-archive), the balance pass softens it and the rerun wins, as it already did for clockwork-mouse. No stored game became unwinnable (class b): W1 is running the solver over every stored spec to confirm.

### Milestone 1, final tip (2026-12-14, about 11:00 UTC)

After the first hand-in (`372a0e1e`) the tip grew to everything that was tested by the freeze, was merged with the integration head `8857f0b1`, and took the rulings of code review 5 (part d). What it holds beyond the four blockers:

| Issue | What changed | Check |
|---|---|---|
| #98 | Compile fills a chest that has no item from the unsourced item it names; `object.chest_empty`. After review (d7): every prune mends or removes a chest it emptied, so a ladder step cannot leave the error behind. | `compile/chests.test.ts`, `compile/chests-prune.test.ts` |
| #99 | The top-view bot's path cost for a hazard is 40 (was 12) and 2 beside one. | `verify/src/dynamic/nav-top.test.ts` |
| #65, #93 | One sentence splitter that knows titles and initials (`packages/spec/src/sentences.ts`, additive), used by the seven places that split on every full stop; `clip` ends at a sentence or clause; `text.cut_off`. | `spec/src/sentences.test.ts`, `pipeline/src/text/sentences.test.ts` |
| #92 | A boss who is a character takes no article; an office's possessive takes "the"; a lettered name is pluralised by its noun. Stream K agreed the changed open-world strings. | `spec/src/words.test.ts`, `sim/src/guide/guide.test.ts` |
| #107 | A protected title that is an ordinary phrase is renamed with a plain stand-in ("Harvest Moon Stag" becomes "Autumn Moon Stag"), never invented syllables. Review ruling (d1): no exemption by position; the title-cased phrase is protected wherever it stands. | `design/src/names.test.ts`, `pipeline/src/units.test.ts` |
| #118, parts of #120 and #122 | The briefing never repeats the goal; one toast per event; "jump" in a top view is rewritten only where an attack is avoided and never inside a name (d10); a sign does not repeat its banner. | `pipeline/src/text/sentences.test.ts`, `verify/src/text.test.ts` |
| #68 | In a wave arena a boss whose beat follows the waves is dormant until the last wave is cleared. Review (d5): no contact damage or knockback from any boss until its intro has shown for `FAIR.minTell`. Only pumpkin-watch among the stored games changes. | `worldgen/src/top/arena.test.ts`, `sim/src/logic/waves-boss.test.ts` |
| #108, #109 | Survive stages add up to their own region's waves (d8: the stage's own region, not every wave region); a wave reward is not also a treasure beat. | `compile/waves.test.ts`, `verify/src/waves-study.test.ts` |
| #69 | Warning `quest.unguarded` only. The mechanics (a trigger when a defended object falls, wave enemies that go for it, placement in the arena) are built on a worker branch for Milestone 2. | `verify/src/waves-study.test.ts` |
| #67 | New rung `open_here` before `open`: only the locks of the regions the failure names open; keys and plates whose locks are gone go with them; a request that names keys keeps a key door or the job fails. One sentence per opened lock (stream F's). | `stages/locks.test.ts` |
| #66 | A door a rule, stage or conversation opens gets a flag gate at compile, so only the story opens it. Review (d6): not when the door's own use is the opener. | `compile/storydoors.test.ts` |
| #96 | After a cut: unplaced enemies are re-placed or removed, items nothing gives or uses go, a dark region with no light left is no longer dark, lines naming a cut quest are refreshed (not an instruction-shaped title, d10). | `stages/leftovers.test.ts` |
| #94 | Warning `pace.short` and a line for the creator when the mid bot's time, doubled for a person, is under half the length asked (`PACE` in `tuning.ts`, additive). | `stages/pace.test.ts` |
| bot | The verify bot with a ranged weapon closes in when a wall blocks its line (it stood firing at a wall), and on a survive stage hunts the nearest wave enemy when none is near. pumpkin-watch: softlock at 146 s before, won at 123 s. | `verify/src/dynamic/waves-hold.test.ts` |
| #119, #117, #104, #121, #101 | No open-world questions for a side-view genre; an open world's length options say the open-world range and the plan shows the spec's minutes; the plan lists each system once and shows the camera; "detective" is not a police keyword; a plain notice for mystery prompts before anything is spent. | `design/src/onboarding.test.ts`, `pipeline/src/plan.test.ts`, `prompts/mature-keywords.test.ts`, `stages/unsupported.test.ts` |

Rulings taken from code review 5, part d: d1 fixed (above); d2: the "I am alone" detection (#102) is off unless `PIPELINE_SOLITARY=1`, because it put a binding line the creator never chose into the brief; it returns as a sheet answer; d3 fixed: compile removes a conversation's `advance_quest` only from a greeting of the person a talk stage names, and only when every other stage of that quest can pass by its own objective (`compile/spent.test.ts`, four shapes); d5, d6, d7, d8, d10 fixed (above); d9 fixed: the deciding-choice repair makes an option a loss only on a positive signal (an option that already loses, or the win text or a win rule naming another option), never on a word list, and its change is a sentence the creator reads.

Decisions and their reasons:

- **The prompt sentence for deciding choices is not in Milestone 1** (reverted on the tip; commit `fe3a4937` holds it). A smoke run with the default models of round A's detective prompt did not show it producing losing options: the model hung the win on a rule and wrote no `lose`, and one label still carried a bracket. The compile repair and the verify error do the work in Milestone 1.
- **Identity hashes:** one moved, deliberately: `side_emberwake` requests `e152433034c1f953` to `d155dbf8fb1ad95b` (#119; the three open-world sheet lines leave two requests; `docs/PIPELINE.md` has the lines). Nothing else moved.
- **Fixed issues stay open on GitHub**: stream J closes an issue when its fix is on `main` and seen in a new or replayed game.

#### The weakness that matters most: a talk-and-search game collapses to its spine

Three real-model runs of round A's detective prompt today (stream D's, our local stand-in run, our smoke run with the default models) all shipped a husk: 2 places, 1 to 3 people, the quest "talk, then reach", no accusation. In all three the first full run failed on a logic fault that no geometry rung can mend, and the ladder ran seed, trim, open, layouts and then the spine. The causes found so far, each fixed on a worker branch with a test and due in Milestone 2:

1. The solver decided a rule's `win` before the stage the same event completes (the sim updates quests first), and fired a game-ending `enter_landmark` rule as soon as the landmark was reachable: it called two winnable games unwinnable while the bot won them. New info issue `verify.solver_disagrees`.
2. A conversation written for a pair ("bea_and_kit") was attached to nobody, so the flags its options set could never be set.
3. The verify bot did not meet a conversation's start and option conditions before talking.
4. A logic rung before `trim` (`stages/logic.ts`) repairs unreachable conditions in code, and geometry rungs are skipped for logic faults.
5. The core for story games (`stages/core.ts`): a result without the deciding choice, or with fewer than half the people, fails the job with a sentence the creator reads ("We could not make the conversations with all seven people and the final choice work, so we stopped instead of giving you a walk through two places.") instead of shipping.

With 1 to 4 on the worker branches the two stand-in and stream D games replay as `first`, all places and people kept, the bot winning by naming the right guest; the default-model game replays with one code step and 6 of 6 places. On the Milestone 1 tip such a game still ships as a husk with its losses listed for the creator: that is said plainly to the lead.

#### What is left (Milestone 2 order)

1. The detective collapse (above), then one real-model run of the prompt to see the whole game.
2. #69 mechanics, #64 (clue-showing repair, card and recipe), #70 (voices), #95, the rest of #120, #106 (text fix now; the "home after a stage" field written up), #105 (warning; water in dungeons written up), #102 as a sheet answer, the survive stage in a region whose waves are done.
3. The prompt and skill sentences as one coordinated re-record: deciding choices; "address the player by name or as you"; a boss never coaches the player (needs the engine's boss hint confirmed first); testimony instead of directions for non-givers.
4. `verdict` counts only whole runs as proof (stream G's `from` field is in).
5. Not done and not planned in this round: a regional ending system; evidence boards; water as a dungeon floor feature.

### Milestone 1 as handed in: `9d07a608` (2026-12-14 11:58 UTC)

The tip named above grew by the fixes two independent readers of the merged tree asked for, and by faults we found in our own work while measuring it. Each is in the tip with a test:

| What | Fault | Fix |
|---|---|---|
| #68 in open worlds | The held arena boss also applied to an open world's arena: one stored open world's finale could not be played (gate line `an_open_world_fantasy_kingdom` seed 9153). Found by bisecting the gate line. | `buildTopArena` holds the boss only when `!spec.open` (`afb857e0`). |
| B1, boss contact | d5 zeroed a boss's contact at spawn and relied on the intro's end to restore it; stream C had made that restore conditional, and git merged the two cleanly: every boss was harmless until its first attack ended. | The rule lives in one place: zero while dormant and in the intro, restored at the intro's end without condition, zeroed again by `resetBoss` (`613a89ed`; `sim/src/logic/waves-boss.test.ts`). A boss injected at a later phase keeps the old path (the forced intro broke a stored game's phase check and was taken out, `9d07a608`). |
| B3, double boss | With beats [combat room, waves, boss] the boss woke with the first enemies and a second one spawned after the last wave. | `enterRoom` skips a boss held for waves; the waves' end skips a spawn already awake (`9eec4719`; `verify/src/dynamic/held-boss.test.ts`). No stored game has that beat order. |
| B4, B5, text | `clipText` could keep only a short first sentence ("Listen."); `endsCutOff` flagged "Yes, sir." and sent it to the paid text repair. | Whole sentences are kept only when they fill 60% of the limit; a full stop after a form of address, "no", "not", "so", "can" ends a sentence; `text.cut_off` alone buys no model call (`0cba860a`, `ac34b54f`). |
| The verify bot in open worlds | The ranged bot's "close in when the line of fire is blocked" walked the open-world bot into a boss: the acceptance run went from 2 of 2 to 1 of 2 (`open_saltmarrow` seed 5). | The step applies to regional games only (`29f60cb9`). |
| Injection of a held boss | The replay of "Defeat the Stag" started from a snapshot with no wave memory, so the held boss never appeared and the check timed out. | `checkStages` adds the boss-phase injection for a defeat stage whose boss is a dormant spawn (`e777a3f7`; `verify/src/dynamic/inject-held.test.ts`). |

Measured on `9d07a608` (our branch, integration `857ec24a` merged): the open-world acceptance run 2 of 2 (on `29f60cb9`); `verify/src/dynamic/human` (with the recorded playthroughs), `sim/src/boss` and `sim/src/logic` 243 of 243; replays: pumpkin-watch PASS (won at 148 s and 196 s; on `main` 35 s by the skip), clockwork-mouse PASS, four seasons seed 1234 PASS, hotel-heron FAIL `choice.decides_nothing` (the stored fault; the ladder's compile repair mends it, 5 of 5 places), drowned-archive FAIL on our branch (the Ink Warden was never fought on `main`; with the human stage on, a main run lost at a boss got no boss balance: stream G's `d7d45b04` on the lead's stack tunes him and the whole game is then won). The whole suites and the gate on the final commit were run by the lead on the stack, not by us: ours were stopped twice by the fixes above.

What this round of review taught, for the next agent:

- A change to shared bot code (`verify/src/dynamic/bot.ts`, `combat.ts`, `brain.ts`, `nav-top.ts`) needs the open-world acceptance run **on the merged tree** before it is handed in, even when it is written for a regional game.
- A sim change that relies on a line another stream is editing must be tested against the merged file, not the file the worker started from.
- A relayed finding ("it fails on the integration head too") is not proof that our change is innocent: the same seed failed for two reasons at once.

Spend: unchanged, $1.69 of $12.

### Behaviour changes

Two deliberate changes of outcome (code review 5, g7):

- **Locks are part of a game's core (#67).** When a checklist line names keys or locks and the game has a key gate (`lockPromised` in `stages/promises.ts`), a ladder rung that would remove the last key gate (`open`, the spine) is not played, so a job whose bot is stuck at its only key door now fails with `structure.core_lost` where it used to ship with the door opened. Counted on 2026-12-14: 1 of 72 stored regional games (`packages/pipeline/smoke-results/**` and the study bundles) has a key or lock checklist line plus a key gate; 0 of them took `open` in their stored ladder. The shipped study bundles that did take `open` (The Drowned Archive) no longer hold their gates, so they cannot be counted from what was stored. Also in docs/PIPELINE.md (the simplification ladder).
- **Open-world sheet length hints reach open-world prompts (#117).** An open world's length options say "about thirty to forty-five minutes in one open world" instead of the regional wording; no identity hash covers open worlds, so no recorded hash moved. Described in docs/PIPELINE.md by W4 ("Changes the identity hashes do not see", on l-w4c).

### Milestone 2 (2026-12-14, handed in for 23:00 UTC)

The round stood still from about 13:45 to 19:40 UTC (every session was restarted). Nothing of this stream was lost: every worker branch was committed; only the running checks had to be started again.

What Milestone 2 adds to `9d07a608`, by cause rather than by issue number:

**A talk-and-search game comes out whole.** Four real-model games of the detective prompt had come out as a husk or failed (stream D's run, our stand-in run, our smoke run with the default models, and round B's job `8spgc25rcdqj69pp` on the live Milestone 1 build, which failed with "We could not make the hazards in Wine Cellar playable"). None of them failed on geometry. The causes, each fixed with a test built from the game that showed it:

| Cause | Where | Fix |
|---|---|---|
| The solver decided a rule's `win` before the stage the same event completes, and fired a game-ending `enter_landmark` rule as soon as the landmark was reachable: it called winnable games unwinnable | `verify/src/solver/search.ts` | The solver settles stages before the win, and stepping onto such a landmark is the player's choice (`solver/ending-rules.test.ts`) |
| The solver handed items over only for the current deliver stage; the sim hands them in early for later stages (#37) and counts that toward a find stage. "Pick up the ticket, talk to Lucy" lost the ticket in the solver's model only | `solver/search.ts`, `state.ts` | `S.got`: hand-ins per deliver stage, as `tryDeliver` does (`solver/handin.test.ts`) |
| When the solver and a won game disagree, the pipeline believed the solver | `verify/src/outrank.ts` (new) | `win.unreachable` and `quest.stage_unreachable` are outranked when every whole run won and finished that quest; `progress.softlock` only when the solver's own path, played in the sim, leaves the stage completable (a real order-of-play softlock that the guide-following bot never walks into still stands, tested both ways). The outranked claim becomes the warning `verify.solver_disagrees` with both facts |
| A conversation written for a pair ("bea_and_kit") was attached to nobody | compile | It runs for both people |
| The accusation was written as a `choice` stage with outcome rules and no conversation to offer it; the static phase then turned the deciding choice into a talk | `compile/accusation.ts` (new) | Compile builds the accusation in the conversation of the person where the choice happens (one option per suspect, the right one from the rules, wrong ones lose with the rule's own line), or says loudly why it cannot; the creator reads who asks |
| A choice whose win hangs on a rule that needs an item only one option requires | `compile/deciding.ts` | Counted as the positive signal for the deciding repair; `mendDecidingChoices(spec)` is exported for stream F's republish path |
| The verify bot did not meet a conversation's conditions before talking, and walked into a door that needs the very key the stage fetches; the guide sent the player the same way | `verify/src/dynamic/brain.ts`, `sim/src/guide/plan.ts` | The bot earns what a start or option needs; guide and bot plan another way's gate |
| The core of a story game was a recipe challenge beat (hazards), so the fallback could never satisfy it and the sentence blamed hazards | `stages/core.ts` | A story or no-fighting game's core is its people, its deciding choice and its quest's shape; a result without them fails with a sentence in the game's own terms; no challenge beat is core there |
| Logic faults were answered with geometry rungs | `stages/logic.ts` (new) | A logic rung before `trim` repairs conditions nothing can satisfy; geometry rungs are skipped for logic faults |
| A cut could remove the last source of something still needed | `stages/tidy.ts` | After every cut a still-needed item with no source gets a chest back |

Replayed through the ladder on the candidate, without a model: the round B hotel record ends `code` (seed steps only, no cut) with 4 of 4 places, the seven people, the clues, the lantern, the porter and the accusation; the three earlier detective games end `first` with every place. With the default models (evidence run below) the same prompt shipped on the first run, 5 of 5 places, 7 people, checklist 8 of 8.

**Other fixes.** #155 (an ending waits until the conversation that caused it is closed, with a cap); #137 (each wave keeps its own enemies, so "wave N cleared" fires once whatever later waves are running); a survive stage is met once every wave the player can have reached has run, and compile caps it at its own region's waves; #127 (`calmPeace`: a game that promised no fighting loses the creatures that hurt, keeps guards when the game is about sneaking, and says so; `peace.enemy_hurts` is a warning because an error would turn three stored gate lines red: the mole story, the moonlit garden, the lighthouse cat); #135 and #136 (the guide says "Clear the room: the doors open when every enemy is down" and what breaks a boss's shield; regional games only, because the open-world acceptance drill failed with the sealed-room step on); #145 (a banner that only repeats the region's name); #133 (a chest prompt showed an internal id; runtime `ui/labels.ts`); #97 (reproduced on the base after all: the side-view bot's `wallColumn` could not route a shaft entered at floor level; the checker was right); #64 (a clue said to be shown to someone gets a start in that person's conversation), #106 (a rescue that is only a conversation no longer claims a return), #105 (warning for an ability the world never needs); review remainders d3 (a plain build note), d6, d8, B6 (word cases), B7 (in the doc), `verdict` counts only whole won runs; the Harvest Seed class (our own pattern cards promised experience pickups the engine does not have: the cards and the survivor recipe now say what the engine does, a currency nothing spends becomes a collectible, `item.no_use` and `text.xp_promise` with a code-only repair).

**A side-view climb refused three times out of three** (stream A's whole-games suite, stand-in models, Milestone 1 build). The climbs were not the cause: each record's first run failed on a logic fault or on one generated door the player can get round (`inject.gate_leaks`: the gatehouse tower is sized from the doorway's floor and the approach ground can stand higher). Changes: a leaking door whose lock an exit also checks is a warning; a key door that leaks on at least two thirds of the seeds tried is opened by a new first rung `open_leak` with the usual sentence; a new rung `ease` lowers a stuck region's difficulty tier before any beat is cut. All three records now replay to a shipped game with four places and a climb. The generator fix (a taller gatehouse) changes 7 of 8 stored side-view worlds and waits for a generator version carried by the spec (an additive `meta.gen`).

#### Evidence run for the prompt and skill sentences (run 49380691616, default models, $1.75)

Three round A prompts on the candidate with the sentences merged: the detective shipped on the first run (above); the drowned archive shipped with 4 of 4 places and its boss, checklist 8 of 9; the scarecrow arena failed after 15 runs whose playtests were all won, on `inject.quest_stage` for "Survive 12 waves" (the injected replay's fixed time cap) and stream G's `human.boss_hard` for the boss that, since #68, is fought after the last wave. In both shipped games the models wrote no dialogue choice at all, so the run shows the sentences do no harm and gives no positive evidence that they change how a model writes a deciding choice. Identity request hashes with the sentences: `side_emberwake` `d155dbf8fb1ad95b` to `38ddf26241e049ba`, `top_lanternfox` `560ba9843fbb74db` to `78f5ff9868137411`; spec hashes unchanged.

#### Not done, and why

- #69 (a defend game): the mechanics exist unwired (`compile/guard.ts`, the `object_destroyed` trigger kept out of prompts); wired in, the mid bot loses the defend stage in 7 s because the navigator takes the long way to the pumpkin while a whole wave wears a 40-hp target down. Needs a route fix and a sturdier target.
- #138 (a giver's repeat line follows the quest): built and tested on a worker branch; it moves a recorded spec hash, so it waits for a deliberate re-record.
- #94: a short game is said to the creator, not yet sent back for more content. The detective game is whole but takes a bot one minute.
- Bosses do not coach the player (a skill and prompt change): the engine has no per-attack how-to yet, so the model's hint is still the only one.
- A regional ending system, evidence boards, water as a dungeon floor feature, a "home after a stage" field for rescued people (#106 written up), a versioned gatehouse.

Spend: $4.36 of $12 (stand-in run $0.59, smoke run $1.10, evidence run $1.75, choice run $0.92).

#### After the evidence run (the tip)

- **The choice sentences ship.** A fourth run (49383986478, default models, one prompt, $0.92) gave positive evidence, not only "no harm shown": the model wrote a deciding choice whose labels name the action only and whose wrong options have their own lose lines. The lead ruled that they ship; the recorded request hashes moved for that reason and nothing else (side_emberwake `38ddf26241e049ba`, top_lanternfox `78f5ff9868137411`; compiled spec hashes unchanged).
- **The scarecrow arena** failed in the evidence run for two reasons, neither a ladder fault. `inject.quest_stage` was noise the verdict already excused: a replayed stage had a flat 150 s cap and "Survive 12 waves" needs 12 waves of 45 s. The cap now comes from the stage (`stageCap`, `verify/src/dynamic/inject.ts`). What decided the job was `human.boss_hard`: every fight recreated from the bot's boss start ran the waves again, so the person model never met the boss in time (stream G's diagnosis). The start of a held boss now carries its phase, which also corrects auto-balance and the boss re-check. The record replays shipped on the first run: one place, 12 waves, the boss after the last. A quiet moment before a held boss is not built: in `top_arena` every calm beat is in the yard whatever the order, so it needs a sim or generator change.
- **A door the level lets the player round** (`inject.gate_leaks`): reported as a warning when an exit of the same area also checks the lock; otherwise the new first rung `open_leak` opens that one door before anything is cut. A new rung `ease` builds the places the bot got stuck in one tier gentler, twice, before the fights are softened. Stream A's three side-view records replay shipped with 4 of 4 places.
- **Harvest Seed** (round B): cards no longer promise experience from things that give none (`text.xp_promise`), currency nothing sells for is settled at compile (`settleUnspentCurrency`), an item with no use is reported (`item.no_use`).
- **The accusation cannot be guessed.** `compile/questioning.ts`: before the accusation the winning quest asks, as stages the engine writes, for every clue a suspect or an option waits on and for a talk with every suspect named; the accusation opens when they are done. Contract change, additive, told to the lead: `QUEST_STAGES_MAX` (16) replaces the fixed cap of 8 on `Quest.stages`; authoring schemas still ask models for at most eight. Cost: the detective evidence record now ships on the second seed (`code`), because the added walk back meets a Wine Cellar navigation fault on the recorded seed; a first play rises from about one minute to about six.
- Also additive in `@gen/spec` since Milestone 2 and now named to the lead: the trigger `object_destroyed`, kept out of prompts by `VocabEntry.prompt: false`.

#### Stream A's three failed side-view games: what stopped each

The records are in `docs/feedback/streams/a-failed-side-games/` (the evals whole-games suite, item `side`, seed 1234, OpenAI line-up, three repetitions on the Milestone 1 tree). Each was replayed without a model (`packages/pipeline/scripts/replay.ts --ladder --wide`). The full entry is in `docs/study/ROOT-CAUSES.md` under "a side-view clock tower climb refused three times out of three".

- **What the sentence blamed and what it was.** The creator read that the jumps, hazards and climbs could not be made playable. The climbing beats were not the cause in any of the three.
- **Common to all three: a check on a generated door.** The model locked the way into the last place with a key and also placed a door for the same key in that place. The side-view generator builds such a door as a gate tower measured from the doorway's floor; beside higher ground the player can go over it. Verification reports that as `inject.gate_leaks` (a locked door the player can get round), on most world seeds. The ladder of Milestone 1 answered it with cuts that could not mend it, down to a single place, which the core rule refuses.
- **Repetition 1** also had a gate on a flag that only a conversation choice sets, which the bot could not make (`progress.gate_unsatisfiable`); code opens it.
- **Repetition 2** had only the door; on the next world seed the bots win the whole game four times.
- **Repetition 3** also stalls on its first world on the way to a chest in its first place; the cause of that stall is not settled.
- **Fixed in Milestone 2 (the check and the ladder).** A door that leaks on two or more seeds and at least two thirds of the seeds whose door checks ran is opened by a first ladder rung (`open_leak`) and the creator is told; a place the bot is stuck in is rebuilt one tier gentler (`ease`) before anything is cut; a leak is only a warning when the exit beyond the door holds the same lock and a walk back is proven. On the Milestone 2 tip the three records replay to shipped games with four of four places: repetition 1 `simplified` (open_leak, trim, open_here), repetition 2 on the next seed with every climb kept, repetition 3 `simplified` (open_leak; three locked ways opened and one set of moving platforms removed).
- **Not fixed yet (the generator).** The gate tower itself: a tower that clears the highest ground of its run removes the leak but changes 7 of 8 stored side-view worlds, so it waits for the generator version (`meta.gen`, added in this tip for another change).
- **"The Claude line-up passed the same prompt by chance of layout": a guess, not a finding.** No record of the Claude line-up's game was replayed or read by this stream. What the analysis shows is narrower: the fault depends on whether the model writes a door for a key that already locks the connection, and on the ground beside that door on the world seed. Both can differ between line-ups; which did is not known.
- **These are replays, not new builds.** The same prompt has not been built again with models on the Milestone 2 tree.

#### The independent review of the tip (`docs/feedback/reviews/m2-regional-tip.md`) and what was done

No blocker, two majors, both relaxations of a check, both fixed rather than taken back:

- **A leaking items door** was a warning whenever any exit of the area checked the lock. A player who gets round the door without the items could stand between a shut door and a shut exit. Now a warning only when the exit beyond that door holds the same lock, item and count, and a third injection, started where the leak left the player with the door shut and none of the item, walks back; otherwise an error (`verify/src/dynamic/gate-leak-back.test.ts`, four cases). In side view the bot rarely comes back, so side-view leaks stay errors and the `open_leak` rung answers them.
- **The sim outranks the solver** could downgrade a claim it never checked. A claim is downgraded only on its own quest (from the issue's path, never the win quest by default) and only when every winning run completed that quest; a solver path on which something took an item on the way (an event the replay does not force) is not replayed, so the claim stands (`outrank.test.ts` "1a", `dynamic/solver-replay.test.ts` "1b").
- The accusation gate covers every way into the accusation: its starts, a last start (a plain "not yet" start follows it), a choice that leads there, a node that runs into it; the logic rung keeps a flag a stage sets (`compile/accusation-gate.test.ts`, and three variants played in the sim in `verify/src/accusation-gate.test.ts`).
- A held ending is final (`sim/src/logic/end-hold.test.ts`). A door beside an exit is skipped by the leak check only when the exit has the same lock. `keepLastSources` restores the count the game asks for. The `open_leak` wording says two or more seeds and two thirds of the seeds whose door checks ran.
- The solver's hand-ins are held to the sim's by `verify/src/solver/handin-parity.test.ts` (five games stepped through both). One drift found and fixed: the solver handed in at any object, the sim only at an altar.
- `QUEST_STAGES_MAX`: models' stages are still cut to eight where they always were (`AUTHORED_STAGES_MAX` in compile; the spec bound never did it); a 16-stage quest parses, builds, is won by the bot and guided at stages 15 and 16 (`compile/stages-cap.test.ts`, `compile/quest16.test.ts`, `verify/src/quest16.test.ts`). Other readers of eight: compile's final-boss stage (runs before the questioning), `verify/src/open/consistency.ts:338` (open worlds, conservative). Nothing in the HUD lays out a whole stage list (stream D).

**Stored games.** A scripted build of every stored regional game before and after showed the top-arena pylon move changed four stored worlds (round B's pumpkin-watch and three twin-stick smoke results); the commit had claimed none. Decision: a generator version. `meta.gen` (optional, absent means 1; additive, told to the lead) with `GEN_ARENA_PYLONS` and `GEN_SIEGE` at 2: the pylon move and "wave enemies go for a defended object" apply only at version 2, which compile writes for a new regional game with a defend stage on an object. The four stored worlds hash as before (`worldgen/src/top/arena.test.ts`, `verify/src/dynamic/siege-gen.test.ts`). Hidden pickups: 17 in 14 stored games; 14 are named by no reveal and behave as before; in the three that wait, the reveal runs before any stage asks for the item, so none is stranded. Survive on reached waves changes no stored game (one wave region each). Waves clearing one by one touches both pumpkin-watch bundles; an ending waiting for the open conversation touches six stored games in timing only.

**Still open after this tip.** The Wine Cellar walk back on the detective record's recorded seed: the route is sound, the bot dies four times to one flame jet (timing against a periodic hazard, shared bot code; own entry in ROOT-CAUSES). The side-view way back. `softlockPath` searches with the default state cap while the static check uses the option. #69, #138, #94 and the rest of the list above.

#### The second reading of the tip (22:17 UTC) and what was done

- **A conversation could trap the player.** The accusation gate put the ready flag on every choice leading to the accusation; a node whose every choice leads there had no open choice, and the sim has no way out of such a node. Such a node now keeps one open choice, "Not yet.", leading to the plain line that says what to do first (`compile/accusation-gate.test.ts`; played in the sim without any forced close in `verify/src/accusation-gate.test.ts`).
- **The replay that lets the sim outrank the solver** is played only when, for the start and for every step, the solver's closure fired no rule and changed nothing but items gained (flags, gates, vars, quests, hand-ins, regions, bosses, revealed all compared). Otherwise the claim stands as an error (`verify/src/dynamic/solver-replay.test.ts`, "a talk whose closure fires an enter_landmark rule that closes a gate: the claim stays an error"). In practice a `progress.softlock` is now outranked only in games whose start fires no rules. All twelve ladder replays came out as before.
- All four stored worlds behind `meta.gen` are pinned by recorded hashes (`worldgen/src/top/arena.test.ts`). The hidden-pickup count is a test (`verify/src/stored-hidden-pickups.test.ts`): 18 in 15 stored files (17 in 14 games; cannery-row is stored twice), 3 named by a reveal, none revealed later than the stage that asks for it.
- `packages/spec/README.md` now says what the code does with an edit: a rebuild of a stored game that would get a newer generator version is refused as an older game.

- **A fault of this stream found by the lead's replay of the published games (22:33 UTC).** Round B's Rain Ring Courier, mission valve_locks, timed out on the integration tree with this stream's tip in, where it had finished in 267.3 s. Cause: `objectBroken` sent the new `object_destroyed` signal for every broken object, and a signal runs a quest pass in that tick; with stream K's merged work the run then drifted. Found by bisect (the merge of K's head into this branch; each parent alone was sound), then by putting files back one at a time, then the one line. Fixed: the signal is sent in regional games only (`sim/src/objects/index.ts`, `logic/defend.ts`); the run gives 267.3 s and the same mission lines again. Lessons: the earlier hand-in said nothing of ours reaches an open world, which was read off the code and not measured; the acceptance run and K's identity baselines replay only the two reference worlds, where no object breaks. Owed after round C, with K: a held timeline of a published open world in which objects are smashed.

**For after round C** (from the two readings): a node whose choices are all off traps the player in general, model-written ones included (sim: such a node can be left; HUD: it says how; with stream D); `keepLastSources` restores the largest single request, not the total consumed; the "next" shape with an accusation start behind another start that also holds; `exitBeyond` checks only the nearest exit; `softlockPath` and the static check use different state caps.

Order of the steps on this tree. In `build()` (compile), regional games: sections are compiled, the survive stage is capped at its region's waves, unspent currency is settled, spent greeting advances are dropped, clue and rescue lines are mended, then `buildAccusation`, `decideChoices`, `questionBeforeAccusing`; open worlds take K's `settleSources` instead and none of the regional steps. In the regional ladder: the static phase (the no-fighting promise first, then static fixes and the logic rung), full verify with G's human stage and balance inside it, then the rungs in this order: `open_leak`, trim, open the locks where the bot got stuck (`open_here`), open all locks, plain behaviours (elements only), simpler levels (skipped for a logic-only fault), `ease` twice, softer fights, bare stuck places, the main path, a sure path; after every rung the leftovers are tidied and the core is checked. K's open-world ladder is a separate list (`open-ladder.ts`) and shares no rung with ours.

### Round C (2026-12-16), first batch

Built on the integration head `11cd8092` after the pause was lifted. One worker, no fan-out.

| Issue | Decision | Where |
|---|---|---|
| #220 a new run with a different chain of rooms | Not made now: it needs a generator keyed on (spec, seed, run) and the bots' proof of every run's world. The pipeline no longer promises it: text check `text.run_promise`, the template step drops or corrects the sentence, and the creator reads "Every run uses the same rooms: this engine does not yet rebuild the rooms for a new run." when the prompt or the text asked for it | `verify/src/loop-promises.ts`, `pipeline/src/text/loops.ts` |
| #221 a Fold after every room | Not made for rooms (a choice after each of thirty rooms is a balance change the bots would have to prove). Text check `text.draft_promise` rewrites the lines to "on each level-up" and the creator reads "You pick a Fold when you level up, not after every room." | the same files |
| #227 a power after each win | Made. A choice on a boss win was not in the vocabulary; the rule action `offer_upgrade` is new (additive in `@gen/spec`, written by compile only, kept out of prompts and schemas) and opens the choice of three a level-up opens. A boss rush gets one rule per boss but the last | `compile/bossrush.ts`, `sim/src/logic/index.ts` |
| #228 just the bosses | Made. A regional game whose structure answer is "bosses" or whose genre is boss rush compiles without waves, gauntlets, obstacle courses or survive stages, in regions no larger than medium. Ladle and Lid recompiled so: two regions of people, rest and boss; three of three playtests won | `compile/bossrush.ts` |
| #229 the boss placed twice | A spec rule, not a generator change (stored worlds do not move): in a side arena with a boss, a fight beat before the first waves or boss beat is left out, in compile and after every ladder step | `compile/bossarena.ts` |
| #234 dunes drawn as ruins | A region whose name ends in a word for land (dunes, marsh, glacier, shore, volcano) is drawn as that land; rain on dunes becomes dust | `compile/placebiome.ts` |
| #226 an upgrade of 1% | For most percent stats an amount of 1 to 5 is read as a tier (`UPGRADE_TIER_PCT` in tuning) | `compile/compile.ts` |
| #223 the way opens only when the place is cleared | The removed stage did duplicate the exit's gate; the guide now says "Defeat the enemies here." while a clear-gated exit on the route is shut (guide text and target only) | `sim/src/guide/plan.ts` |

Contract, additive: the action `offer_upgrade` (`prompt: false`), `UPGRADE_TIER_PCT` and `UPGRADE_TIER_STATS` in tuning, the verify codes `text.run_promise` and `text.draft_promise` (warnings).

Open: #225 (the first person on the player's start in `top_chambers`) and the generator half of #229 need the next generator version; #230 (the bot decides a boss needs a dash on a flat floor) is shared bot code, not touched; one design-sheet sentence for the roguelite answer ("pick a power-up after each") still promises a choice per room and moves both recorded request hashes, so it waits for a deliberate re-record; the HUD names the reward choice "Your reward" only in a game without experience.
