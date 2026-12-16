# Stream E, wave 4 (2026-12-16): the edit issues the study left open

Branch `claude/dazzling-turing-xmvez6-revise`. Everything below is in `packages/pipeline/src/revise/` unless a path says otherwise. Tests named here run on the stored bundles of the study (`docs/study/2026-12-14-b/`, `docs/study/2026-12-16/`) or on the fixtures, with fake models.

## One row per issue

| Issue | State | Commit and test | What is still owed |
|---|---|---|---|
| #190 additions refused on a game the ladder changed | Fixed before, on main | `2d230891` (`keep.ts`); `bundles.test.ts`, `keep.test.ts` | Nothing. In this wave's replay the mission request on Fog and Rye published. |
| #191 "quicker to notice me" and other settings a game lacks | Fixed before, on main | `3be9cae6` (`dials.ts`); `dials.test.ts` | Nothing. Replay: published, with "This game has no setting for how quickly enemies notice you." |
| #199 "I lose when the last pumpkin is gone" not made | Fixed now, in part | `bbdbfec3`, `58c32eb6`, `e2618a8c` (`guard.ts`, `compile/guard.ts`); `guard.test.ts` (9 tests, 2 more behind `GEN_REVISE_GUARD=1` and `GEN_GUARD_BOT=1`) | The engine now builds what was asked (a defend stage on the pumpkin and a rule that loses the game when it falls), also on version 3, where a side quest already defended a pumpkin. It is then played, and the bot loses: in a sealed wave room it chases enemies and leaves the pumpkin (`packages/verify/src/dynamic/bot.ts`). So the edit ends "Our test player cannot yet play a game that is lost when the thing you guard falls, so we did not make the change." and nothing is published. Stream G has the record. When the bot holds its ground the same edit publishes with no change here. |
| #200 "the Stag only in the last wave" not made, change line read as if it were | Fixed now | `91017e22` (`asked.ts`), `cf778bf4`; `asked.test.ts` (16 tests) | The request is split into parts. After the build each part is judged, by code where code can, else by one small check call. A part not made gets "Not done: ..." first in the list, text written around it goes back to its published wording, and an edit with no part made is answered and not counted. Not covered: a new line of text with no published counterpart that contradicts a part without naming its thing. |
| #192 a failed playtest ends the edit | Fixed now | `8d259a03` (`again.ts`), `48bd77aa`, `dae78860`; `again.test.ts` (9 tests), `settle.test.ts` | One more rewrite, told what the playtest found, then proved like the first. Also new: a repair that cuts what the request added, or cuts a stored side quest whole, is never published. A settled game that fails with an addition in it now says the test player could not finish it. Owed: with real models the second attempt has passed only in fake-model tests; in the one real run that needed it (Tick Tock Climb) it failed too. |
| #256 a refusal offered a stock list of other things | Fixed before, on main | `f8849d34`; `substitute.test.ts` | Only the live confirmation. This wave adds the weather answer before any rewrite (`e2618a8c`). |
| "beats changed" and other field names in the change list | Fixed now | `a0ada2f8` (`cover.ts`, `FIELD_WORDS`); `cover.test.ts` | Nothing known. A field with no words reads "something about it changed". |
| #266 refuse before the model work what the words already show | Fixed now, as far as words allow | `417dda97` (`capabilities.ts`, 13 lines, read by the reader and by code); `capabilities.test.ts` | Not built: refusing before the rebuild a rename to a name the published text already carries (#263's truth-gate refusal). A request the words do not give away still costs a rebuild: the night race in an open world cost $0.39 before it was answered. |

Also fixed while replaying (`e2618a8c`): the check call alone can no longer refuse a game that changed; a difficulty request on named things that moved no number names them.

## Contract

Additive only: `REVISION_NEVER_CUT.notDone` (3), which moves `REVISION_LIMITS.changeLinesMax` from 26 to 29 (no stored record holds it; `docs/feedback/CONTRACT.md`). No field renamed or removed. `identity.test.ts` passes with its recorded hashes.

## Replay of the round's refused content requests

Stand-in models (OpenAI), the real verification, the stored bundles. Fifteen requests: rows 1.1 to 1.6, 2.1 and 2.2 of `docs/study/2026-12-14-b/EDIT-RERUNS.md` and round C's seven. Each was run once on the merged head; the five whose handling changed afterwards were run once more, and the table shows the later run.

| # | Game and request | Outcome now | What the creator reads |
|---|---|---|---|
| 1.1 | Rain Ring Courier: add a hover-bike chase before the spire fight | Not made, true reason | "Our test player could not finish the game with that change in it, so we did not make it." Two rewrites were tried. Before this wave the same failure read as the engine's repair of old faults. |
| 1.2 | Rain Ring Courier: patrols tougher and quicker to notice me | Published | Four enemies harder; "This game has no setting for how quickly enemies notice you." |
| 1.3 | Fog and Rye: gunmen and the boss hit harder | Not made, true reason | "The new version could not be finished by our playtest: it could not reach the end." Numbers the test player cannot beat never ship. |
| 1.4 | Fog and Rye: add a mission to burn the rival stash | Published | "Added a mission: Burn the Depot Stash", new places, the bot won the story. |
| 1.5 | The Drowned Archive: more water and one more bookcase puzzle | Published | A bookcase, a plate, a sign and a chest added in the Deep Vault. The first build could not be finished; the second attempt passed. |
| 1.6 | Ice shelf: nights longer and colder | Published | "Days and nights are longer now." "The cold drains you faster now." |
| 2.1 | Straw Sentinel v3: I lose when the last pumpkin is gone | Not made, true reason | "Our test player cannot yet play a game that is lost when the thing you guard falls, so we did not make the change." |
| 2.2 | Straw Sentinel v3: the Iron Beetle a little slower | Published | "The Iron Beetle is slower now." |
| C1 | Dry Gulch: the posse gives up sooner | Answered, true reason | "This game has no setting for how long the police search for you." No rewrite paid for. |
| C2 | Kitchen Titans: a fourth boss before the last one | Not made, true reason | "The new version also changed parts of the game you did not ask about, so we did not publish it." The boss needed a place, and making room moved a gate and a way between two places. |
| C3 | Oasis Keepers: sandstorms more often and longer | Answered, true reason | "Weather is a look: ... weather never changes how the game plays." No rewrite paid for. |
| C4 | Redline Canyon: rival drivers faster in the last two races | Answered, true reason | "This game has no setting we could move to make that change to Kit Arno and Rook Calloway, or the setting is already as far as it goes." |
| C5 | Redline Canyon: a night race with headlights | Answered, true reason, after a rebuild | "We could not make that change: nothing new was added to the game ..." The rewrite added no race. |
| C6 | Tide Knight: a shop that sells a stronger claw | Not made, true reason | "The new version also changed parts of the game you did not ask about ..." The rebuild took a step out of the main quest. |
| C7 | Tide Knight: caves darker and more mysterious | Published | "New colours for the Echo Caves." |

**Numbers: 6 of 15 publish, 9 are not made or answered with a reason that is true, 0 end with a wrong reason.**

What the nine still owe, most useful first:

- C2 and C6 are requests the engine can make. The rebuild could not keep its changes inside what was asked, so the edit was honestly refused. Making them publish needs the rebuild to hold a new boss or a shop without touching a gate or a quest step, which is work on the section rebuild, not on the words.
- 1.1 needs the test player to finish the story with a chase mission added before the finale.
- 2.1 needs the bot to stand by what it guards (stream G).
- 1.3 is refused whole; a smaller step up than the one asked is not tried.
- C5 costs a rebuild ($0.39) before the answer.

Two lines in the first pass were written before the last rules of this wave and would not be written now: C7 carried "Not done: ... the facts don't show that they became darker", and 1.5 was refused on the check call's word alone. Both are fixed (`e2618a8c`, `cf778bf4`) and 1.5 was run again.

## What ran

- Typecheck: `@gen/spec`, `@gen/pipeline`, `@gen/server`.
- `scripts/heavy.sh pnpm vitest run packages/pipeline/src/revise packages/pipeline/src/elements/identity.test.ts packages/pipeline/src/compile packages/server/src/revise.test.ts apps/web/lib`: 98 files, 823 passed, 8 skipped, 0 failed (on `cf778bf4`). After the last commit, which changes one ending of a settled game, `settle.test.ts`, `again.test.ts` and `bundles.test.ts` ran again: 47 passed, 6 skipped. After merging the integration head `e22edf54` (simulation version 3 and the other streams' wave 4), the typechecks and the same command ran again on the merged tree: 99 files, 830 passed, 8 skipped, 0 failed. The replay ran before that merge.
- Not run: the replay gate (no change to the simulation, the generator, the checks or the bots), the browser flows (no change to the site, the player or the server), any edit on the live site.

## Money

Wave 4 cost $4.67, all on OpenAI stand-ins: $0.46, $0.27 and $0.78 for the three workers' real runs, $1.68 for the replay's first pass, $0.73 for the five reruns and $0.75 for the last rerun of the courier chase. Stream total: $12.77 of $16.
