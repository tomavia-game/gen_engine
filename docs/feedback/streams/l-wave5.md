# Stream L, wave 5: the mystery that was published without its accusation (#272)

17 December 2026. One issue, a blocker: "Pearls in the Snow" (game `ya48x73gmqtaz659`, job `fx7w5pie23aahq3h`, round D) was asked to be a mystery told by talking and was published as a walk to a table.

## What the record shows

The build record was read with a log request on this branch and is not in the repository. The authored sections are kept as a test fixture (`packages/pipeline/src/compile/fixtures/hotel-heron.sections.json`); it is our own study's game.

| Step | What it did |
|---|---|
| Skeleton (the model) | Wrote the winning quest as: talk to the owner, find the Pass Key, the Brass Lantern and the Paint Clasp, reach the Long Table. No stage questions a guest and none is the accusation. It also wrote a rule on a conversation `accuse_nell` that no section ever wrote. |
| Narrative (the model) | Wrote the accusation in the owner's conversation: one question, **six** choices, five leading to a "wrong" line and "Accuse Nell Ashby" leading to the "right" line. It opened only after Nell's confession. |
| Compile, `normDialogue` | A node holds at most four choices. Compile kept the first four and dropped the rest without a word. The two cut were Felix Dunn and **the culprit**. That is why the published question has four names, all wrong, and a "right" line nothing reaches. |
| Compile, the accusation passes | `buildAccusation` and `questionBeforeAccusing` act only when the quest's last stage is a `choice`. Here it was a `reach`, so both did nothing: no questioning stages, no gate. |
| Verify, the ladder | Nothing was wrong by the checks: the quest can be finished, so the first run passed (`path: first`). The unreachable "right" line was a warning. The ladder changed nothing. |
| Text pass | The win text "You accused Nell Ashby at the Long Table" names an act the quest does not hold. No check read endings for that. |

So the fault is in compile, in two places, and neither a repair nor the ladder took anything away: the model's quest never held the accusation, and compile cut the right answer out of the question the model did write. My accusation builder of wave 4 did not cause it and did not help: it looks only at a quest that already ends in a choice.

## What changed

| Part | Change | Where |
|---|---|---|
| (b) No choice is cut | A question with more than four choices is asked in pages of three and a fourth choice that leads on ("Someone else" when the choices name people, else "Something else"), from the last page back to the first. Only with no room for pages (40 nodes) does the old cut stand, and compile then says so. | `packages/pipeline/src/compile/compile.ts` (`pageChoices`) |
| (b) The accusation is a step | New pass `adoptAccusation`, before `buildAccusation`. In a regional game whose winning quest has no `choice` stage, a question that asks the player to name one of the cast (three or more options, each naming a different person, with a word of accusing in the question) becomes the quest's last stage. The right option is the one that leads somewhere else than all the others; else the option naming the one person the win text names. It sets the stage's flag; every other name loses with a plain line. The question opens once the stage before has passed; the model's own condition on it is replaced (it waited for one suspect's confession, which no step asked for). | `packages/pipeline/src/compile/adopt.ts` |
| (b) Pages and the older passes | A paged question is one question to the passes after it: when `decideChoices` finds the right option on one page, an option on another page that still passes the stage loses too (found on the smoke detective's test data: six names written, and with pages the three on the second page still won); `questionBeforeAccusing` counts every page's names as suspects. | `compile/deciding.ts`, `compile/questioning.ts`, `compile/adopt.ts` (`otherPages`) |
| (b) Questioning and clues | Nothing new: with the quest ending in a `choice`, wave 4's `questionBeforeAccusing` adds a stage for each guest and each clue, and gates the question on them. | `compile/questioning.ts` (unchanged) |
| (b) Rebuilt or blocked | Options that leave the culprit out: an option for the person the win text names is added, in the other options' words, leading to the line that names them. When nothing says who is right, the stage is added on a flag no option sets, so `quest.choice_flag_unset` (an error) blocks the build and the model repair is asked; the job fails if that does not mend it. | `compile/adopt.ts` |
| (c) Endings | New check `text.ending_act` (warning, repaired in code): a win or lose text that speaks of accusing while no quest has a `choice` stage and the win is not decided by a flag. The text pass drops those sentences; an ending left empty is rebuilt from the goal. | `packages/verify/src/text.ts`, `codes.ts`; `packages/pipeline/src/text/templates.ts`, `pass.ts` |
| Creator's line | "The accusation is now the last step of the quest: name the culprit to Odile Crane. The right name wins and a wrong name loses." | `compile/adopt.ts` (`ADOPT_LINE`), `stages/repair.ts` |

All of it is compile and text work for new games. No simulation rule, no generator change, no guide change, no prompt or schema change, nothing in `@gen/spec`. A game with `spec.open` is skipped by both new passes.

## The recorded game through the fix

Compiled from the recorded sections with today's code, on the recorded seed:

- The quest has 16 stages: the owner, the Pass Key, the Brass Lantern, two clues and two guests in the Guest Wing, the Paint Clasp, Nell Ashby, the Long Table, two clues and three guests on the pier and in the lobby, then the accusation. All six guests are questioned. Five of the six clues are steps; the sixth (the Fake Pearl) had no room under the 16-stage limit.
- The accusation has two pages with all six names; "Accuse Nell Ashby" sets the stage's flag and leads to the "right" line; each other name loses.
- Static errors: none. Both bots win (mid 174 s, low 467 s; before: 64 s and 170 s).
- The bot plays both endings (`packages/verify/src/dynamic/accusation-endings.test.ts`): told the solver's plan it names the culprit and wins; a bot that names the first guest offered gets the end "lost" with "Colonel Brask is not the one. Look again at your clues, and try again."

## (d) The length

Mostly the same cause. The published quest had five steps and the mid bot finished in 64 s; the pace rule doubles that for a person (about 2 minutes) and the test player took 2.8. With the questioning and the accusation the mid bot needs 174 s, so the pace rule says about 6 minutes: still under half of the 15 asked, so the creator would still read "The game is shorter than asked: about 6 minutes".

What is left is a separate rule question, not built: a five-region talking game holds about 6 minutes of play, and nothing makes a game longer when it comes out short; `pace.short` only tells. Proposal for the lead, not built: (1) keep it a line, never a block, since the game is whole and the line is true; (2) a game measured under a third of what was asked should not be published without one try at lengthening, and that try needs a design (which content the ladder may add) that is not a wave 5 job.

## Tests

- `packages/pipeline/src/compile/hotel-heron.test.ts` (8 tests): the six names in two pages and the right one; the quest ends on the accusation after six talks and at least six finds; the question's start waits and is not the fallback; every playtest wins on the recorded seed; the verify fixture is current; the published shape (four names, no culprit) is rebuilt with the culprit; with no sign of who is right the build is blocked; the published bundle's endings are found by `text.ending_act` and mended by the text pass; a five-choice question in a game that is no mystery keeps every choice.
- `packages/verify/src/dynamic/accusation-endings.test.ts` (2 tests): both endings.
- `packages/verify/src/mutations.test.ts`: one mutation for `text.ending_act`.

## What was run on the tip

On `60b3b29c` plus this document (the integration head `5b190027` merged first):

| Check | Result |
|---|---|
| `pnpm --filter @gen/pipeline typecheck`, `pnpm --filter @gen/verify typecheck` | clean |
| `pnpm vitest run packages/pipeline` (with `elements/identity.test.ts`: no hash re-recorded, no prompt or schema changed) | 220 files, all passed |
| `pnpm vitest run packages/verify` | 144 files passed, 2 skipped; the one failure of the first run was the stale stored-pickups count, re-counted and passed on its own |
| Replay gate against `docs/feedback/replay/m4-b5c5338c.tsv` | 48 unchanged, 0 fixed, 0 broken, 0 missing; 4 new lines, round D's four bundles, all PASS |

After that the integration head `43198401` (streams E and K, wave 5) was merged; two conflicts, both settled by keeping both sides (`stages/repair.ts`: the creator lines of this stream and of K; `ROOT-CAUSES.md`). On the merged tree: the pipeline typecheck is clean, and `packages/pipeline/src/compile`, `stages`, `elements`, `text` with the three touched verify tests pass (121 files, 885 tests). The replay gate and the whole suites were not run again on the merged tree.

Not run: the open-world acceptance run (no simulation, generator, guide or bot code changed), the browser flows (nothing in the site, the player or the server changed), the other packages' suites. No paid model run was made: the proof is the recorded sections through today's compile. A fresh build of the same prompt on the live models has not been made.

## Not mine, mended on the way

`packages/verify/src/stored-hidden-pickups.test.ts` records how many hidden pickups the stored games hold. Round D's bundles arrived with the integration head and the count was stale (27 in 20; now 32 in 23). Re-counted in this branch; the lead is told, in case the same line is changed elsewhere.

## Decisions

- **A wrong name loses.** The prompt says the ending depends on the accusation. The model's own wrong line let the player guess again until right, which decides nothing. A wrong name now ends the game as lost with Retry, like the accusation `buildAccusation` writes.
- **The model's condition on the question is replaced.** It opened only after the culprit confessed, a conversation no step asked for; a player who followed the steps would never be asked. The question now waits for the steps instead.
- **Only one naming question is adopted.** A game with two such questions is left alone (code cannot tell which is the accusation); none was seen.
- **Paging is for every game**, not only mysteries: a cut choice was a silent loss anywhere. No stored game changes: compile runs for new games only.

## Left open

- The owner asks the accusation in the Hotel Lobby, while the win text says "at the Long Table" and the quest visits the table six steps earlier. Moving a person or reordering the stages by place is a change to `questionBeforeAccusing`; not done in this wave.
- The guide's line for a `choice` stage names the option to take ('choose "Accuse Nell Ashby"'). In a mystery that gives the culprit away. It is the guide's existing behaviour for every choice stage (wave 4's hotel has it too); changing it is a guide change and needs the replay gate on a tree with every stream's work. Told to the lead.
- The sixth clue has no step when the quest is full (16 stages).
- The length question above.
- An edit of a stored mystery that takes the section path compiles its sections again, and would now come out with pages or an adopted accusation the request did not ask for. Stream E's check for unasked changes decides what happens then; not tried.
- The live game `ya48x73gmqtaz659` is unchanged: a published game is not rebuilt by a compile fix. It needs a new build or a removal; that is the lead's and the owner's call.

## Lead's review before the merge (17 Dec, 02:42 to 02:52 UTC)

Read: `adopt.ts` in full and the diffs of `compile.ts`, `deciding.ts`, `questioning.ts`, `repair.ts`, the text pass and `verify/src/text.ts`. The two fixtures hold the study game's own spec and sections and nothing else (scanned for edit keys: 0 hits). Merged at `82c0017f` (a merge commit: the integration branch had moved by the study's documents and two fixes of the lead's).

- Open point 1 is closed by the lead: the guide no longer names the answer where another answer loses the game (`otherAnswerLoses`, `packages/sim/src/guide/plan.ts`).
- Open points 2 to 4 stay open; point 5 (the live game) is the lead's: an edit with the study's key after the release, which also tries point 4.
- On the merged tree: pipeline, verify and sim typechecks clean; `packages/pipeline/src/compile`, `src/text`, the identity test and the stream's verify tests, 76 files, 544 tests pass; the guide's tests, 111 pass.

