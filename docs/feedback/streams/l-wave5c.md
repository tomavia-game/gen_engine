# Stream L, wave 5c: the edit that published an accusation nobody has to make (#288)

17 December 2026. One edit on the live mystery "Pearls in the Snow" (`ya48x73gmqtaz659`), "Make naming the right guest the final step of the game.", was published as version 2 with three faults: the owner's question is the stored one (four wrong names, no way on), its second page (with the right name) cannot be reached and reads "Find the Pass Key in the Hotel Lobby.", and a new switch "Accusation Stand" at the Long Table passes the step without naming anyone.

## The causes, from the edit's build record

The record of job `zazgrju3hutk55j6` was read with a log request on this branch and deleted again. An edit's record holds no sections, so the edit cannot be replayed; what follows is from its notes, its keeps, its two playtest findings and its report, and from running today's code on the stored versions.

| Fault | Cause | Evidence |
|---|---|---|
| Page one is the stored node | `revise/keep.ts` worked as written, on a game whose unedited rebuild had just changed. Since #272, compiling version 1's sections gives pages and an adopted accusation, so the unedited rebuild differs from the stored game in 15 places. Each became a keep: `nodes{accuse}.choices[0..3].next`, `.do`, `choices[3].text`, the starts, the stages. A keep puts the stored value back wherever the edited build still holds the rebuilt value. The edit had rewritten `accuse_2`, so that page stayed new; page one went back to the stored four names with no "Someone else". | The record: "15 values of the stored game kept through the rebuild", and the 15 paths. |
| The stand | The model wrote it. The first attempt softlocked exactly on the mixed question ("stage 16 of find_the_pearls (choice accused_nell_ashby) is never completed", then a softlock at the owner). The second attempt is a rewrite told that finding; it came back with a sixth stage on a new flag `accused_nell` and a switch that sets it. Verify reported `quest.choice_flag_unset` only as a warning ("set but not by a dialogue choice"), both bots won through the switch, and the edit was published. | The record: `second.ran`, its finding, the warning in the report, the playtests (64 s and 174 s, the dining room the last place visited). |
| Page two's line | The text pass. A page made by compile carries the question's own line. The plain-text check counts a line that repeats an earlier one of the conversation as filler (`text.filler_line`), and the repair replaces filler with "a useful line", the next step. In a full build this hits the second page of every paged question; the compile-only tests of #272 never ran the text pass. | Reproduced: version 2 with the question's line put back on `accuse_2`, through `enforcePlainText`, gives "Find the Pass Key in the Hotel Lobby." |

So one fault is mine from wave 5 (a page's line read as filler), one is the meeting of my wave 5 change with the keeps (a stored game is no longer its own rebuild, and nothing stopped a half-kept question), and one is a rule that was a warning where it had to be an error.

## What changed

| Part | Change | Where |
|---|---|---|
| Two checks, errors, regional games | `accusation.bypass`: in a game with a question that names the cast, the flag of the winning quest's choice stage is set by anything other than exactly one option of that question: an object, a rule, a stage, a reward, a line, a choice elsewhere; or by no name; or by two. `accusation.pages`: a page of the question that no page before it leads to, a person offered on two pages, a question nothing leads to. A page by its id that nothing links to still counts as part of the question, which is how the mix is seen. | `packages/verify/src/naming.ts` (new; the question finder moved here from the pipeline), `codes.ts`, `static.ts` |
| The mend, no model | `sealAccusation`: gathers the names from every page, each person once; the right one is the option that sets the stage's flag, else the one that leads somewhere else than all the others, else whom the win text names; it alone sets the flag; every other name loses; the pages are laid out again with the question's line; other setters lose the flag, and an object that only existed to set it is removed. It does nothing to a game the check finds sound, and nothing when code cannot tell who is right (the errors then block). | `packages/pipeline/src/compile/adopt.ts` |
| Where the mend runs | In compile, after the deciding pass. As a stored settle under both codes (`STORED_SETTLES`, `SETTLE_FIXES`): the regional ladder's code step, an edit's settle before its keeps are taken, and a re-verify. | `compile/compile.ts`, `stages/repair.ts` (`accusationFix`) |
| An edit reads a regional game's settles | `settleStored` returned at once for a game without `spec.open`. It now reads every game; only the two accusation codes can apply to a regional one. With it the mended game is the baseline the keeps are taken against, so a kept node and new pages cannot be mixed for this fault. | `revise/settle.ts` (one line; stream E's folder, told to the lead first) |
| A re-verify reads them too | `reverifyAt` applied settles by code only to open worlds. Now to every game; the source fix stays open-world only. | `rebalance.ts` (one block) |
| A page is not filler | A later page of a question that repeats the question's line is not `text.filler_line`. | `packages/verify/src/text.ts` |
| The log request workflow | An edit's record has another shape than a build's; the summary step failed on it and the record was never printed. The summary can no longer keep the record back. | `.github/workflows/logs-request.yml` |

Not touched: `revise/keep.ts`, `revise/cover.ts`, the simulation, the generator, the guide, the bots, prompts, schemas, `@gen/spec`.

## Proof on this game, no model

- **Version 2 as stored** is refused by the new checks: the stand, no name that passes, the lost page, Lady Marrow on two pages.
- **Version 2 through the mend** (`accusationFix`): six names in two linked pages, both with the question's line; only "Accuse Nell Ashby" sets `accused_nell`; five names lose; the stand is gone; no static error; both bots win on the game's seed (mid 73 s, low 209 s). With the right name's flag taken away the game cannot be won (`quest.choice_flag_unset`, `win.unreachable`): nothing but the conversation passes step 6.
- **A re-verify by name** of version 2, run locally through `reverify` (nothing published): ok, the mended spec, six steps, the test player "finished in about 4 minutes". Its repair line for the creator is "Rewrote what Odile Crane says." (the republish writes its lines from the difference, not from the settle's sentence).
- **An edit** now starts from the mended game (`settleStored` on version 2: code `accusation.bypass`, the creator's line "The accusation is asked in full, and only naming the right person passes its step."). The edit itself was not run: it needs a model.
- **Version 1** has no accusation step, so the checks and the mend leave it alone.

What a re-verify or an edit publishes is still a short game: talk to the owner, three finds, the Long Table, the accusation. The questioning of the six guests is added by compile for a new build (#272) and is not part of the mend.

## Tests

- `packages/verify/src/naming.test.ts` (7): the compiled game is sound; version 2's faults; an object, a rule and a stage that set the flag; two right names; page one that does not lead on; a page's line is not filler; an open world is not read.
- `packages/pipeline/src/compile/hotel-heron-v2.test.ts` (6): refused as stored; the mend; nothing but the conversation passes; every playtest wins; the stored settle; version 1 and a sound game left alone.

## What was run on the tip

On `439cf80d` (the integration head `c0fd41b0` merged first), with the two test fixes of `186ea8c1`:

| Check | Result |
|---|---|
| `pnpm --filter @gen/verify typecheck`, `pnpm --filter @gen/pipeline typecheck` | clean |
| `pnpm vitest run packages/pipeline` (compile, revise, text, `elements/identity.test.ts`; no hash re-recorded) | 231 files, 1845 passed, 10 skipped |
| `pnpm vitest run packages/verify` | 145 files passed; 2 tests failed and were mended: the mutation suite's list of codes covered elsewhere (the two new codes, covered by `naming.test.ts`) and the stored-pickups count (the mystery's `bundle-v2.json` arrived with the integration head: 33 in 24). Both pass on their own after the fix; the whole suite was not run a second time |
| Replay gate against `docs/feedback/replay/m5-be9f3819.tsv` | 51 unchanged, 0 fixed, 0 broken, 0 missing, 1 changed |

The changed line: `hotel-heron.json seed 110167165` (round A's hotel, `docs/study/2026-12-14/bundles/`), a line that already failed with `choice.decides_nothing`, now also carries `accusation.bypass`: "3 names of the accusation mr_bram_talk.pick pass the step". It is the same fact said by the new check: every name sets the stage's flag. No line that passed fails.

After that the newer integration head was merged (`7e4f03ea`; one conflict in `ROOT-CAUSES.md`, both sides kept). It brought open-world bot changes of stream K; on the merged tree the two typechecks are clean and the tests of this wave pass (the four mystery and count tests of verify; pipeline `compile`, `revise`, `text`, `elements` and the two rebalance tests: 120 files, 923 passed, 8 skipped). The whole suites and the gate were not run again there.

A third integration head (`45bbb788`, stream K's wave 5d and stream E's #289) was merged last; four conflicts, both sides kept (`stages/repair.ts`: K's new settle beside the accusation's; `ROOT-CAUSES.md`; the stored-pickups note and the log request file as the integration branch has them). On that tree: the pipeline typecheck is clean and the mystery tests, the mutation suite, the stored count and pipeline `revise`, `stages`, `elements` pass (88 files, 805 passed, 8 skipped).

Not run: the open-world acceptance run and the browser flows (no simulation, generator, guide, bot, site or server code changed here). No model call was made.

## For the lead

- **The way to mend the live game** is a re-verify by name with apply (`republish` and `republishApply` for `ya48x73gmqtaz659`), once this is live: it publishes the mended version 2 described above and makes no model call.
- **An edit sentence**, if an edit is wanted afterwards for the questioning: "Before the accusation, add a step to talk to each of the six guests." Not proved: it needs the model, and the keeps decide what of the rebuild stays.
- The first edit of the round was answered "The engine can only lose this game when the hero falls or a time limit runs out, so naming the wrong guest cannot end the run." That is not so: a choice can carry `lose`, and the accusation of a new build does. The sentence comes from the edit's reading of what the engine can do (stream E's `capabilities.ts`); not touched.

## Left open

- Any other stored regional game whose unedited rebuild now differs because of #272 (a question with more than four choices, an accusation outside the quest) meets the keeps the same way. The new errors stop a half-kept accusation from being published; they do not make such an edit succeed.
- A published regional game in which several names pass the accusation, and which passed until now because nothing else was wrong with it, would fail a re-verify with `accusation.bypass` unless the mend can tell who is right. None of the stored study games is such a game; the check of every published game after a release (`"republish": "all"`) will show whether a live one is.
- The checks read one naming question per game; a game with two is left alone.
- The republish's line for this mend is the generic one.

## After the hand-in: the lead's two conditions

The lead's messages of 05:45 and 05:49 UTC reached this session after the hand-in. Done for them:

- A regional game is settled for the two accusation codes only, in `revise/settle.ts` and in `rebalance.ts` `reverifyAt`; an open world is settled for every code as before.
- The new errors over the 52 lines of the replay gate: one game raises `accusation.bypass` (round A's hotel, `docs/study/2026-12-14/bundles/hotel-heron.json`, which already failed) and none raises `accusation.pages`. The gate does not replay `data/hotel-heron/bundle-v2.json`, which raises both.
- The line a re-verify by name would publish for "Pearls in the Snow", word for word: "Rewrote what Odile Crane says."

Not done: the 19 published games were not read (their bundles are not in this container, and nothing is loaded from the live site). The check of every published game after the release is where a second game would show.
