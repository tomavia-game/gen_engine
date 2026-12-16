# Review: stream D ("controls") tip 902d7df3, against the reviewed heads 05015cb1 and e9978898

Read only. Nothing was run. Line numbers are at 902d7df3 unless a commit is named.

**Which commits are the stream's own.** These are the first-parent non-merge commits in e9978898..902d7df3:
cb869774, 5a162fd3, 87ddcce2, 9911c958, 170fc50a, 845f61fd, ef7b9077, 3f1335e7, 6a8bcb0f, 5c49fe75 and 902d7df3 (16135df5 is study data). The branch `text-precision` is the stream's worker R; its commits are b4192829..ca2a5f01 and it is merged at 493d2cde. Every other merge in the range comes from the integration branch or from other streams (regional, openworld, K). 6d202a2b does not contain 05015cb1 or e9978898, so the baseline "before the stream's work" for D1 is a93d2e8e.

## MUST items

### D1. Default games' text with the promise repair off: PARTLY
- **Stage lines are fixed and the change is stated.** `stageLineFits` (verify/src/text.ts:360-363) is now the one rule used by `plainTextIssues` (text.ts:486-487) and by the last step of `enforcePlainText` (pipeline/src/text/templates.ts:522). The open-world change is stated in d-controls-promises.md (lines 76-89), and `stage-lines.test.ts` pins it.
- **Quest titles of regional default games still change outside any switch, and the doc does not say so.** The title check `text.ts:479 !startsWithVerb(q.title)` still accepts `ENGINE_VERBS` (text.ts:325-334) in every game. At a93d2e8e, OBJECTIVE_VERBS did not contain race, ride, make, craft, tail, tame or discover (checked). `enforcePlainText` replaces a quest title that has a `text.no_verb` issue with `questTitleTemplate` (templates.ts:352). Scenario: a regional game whose model writes the title "Race Day", "Tail of the Comet" or "Make Haste". At a93d2e8e that title became the engine's template; at 902d7df3 it ships as written. The same widening still moves `smallTalk` (text.ts:726, barks dropped) and `goneNames` (text.ts:798). The stream doc's "Regional games: nothing in the rule" covers stage lines only. No test pins regional titles. Confidence high.
- **Smaller unstated change: plurals in `mentions`.** `mentions` (text.ts:294) now also matches "-es" and "-ies" plurals. The doc says this "can only make a line pass". That is not true for callers that treat a match as a finding: `verify/src/open/consistency.ts:146,151` (`open.dialogue_promise`) and `pipeline/src/stages/leftovers.ts:43`, where a match places a leftover enemy. MINOR. Confidence medium (I traced no concrete spec).
- **Identity hashes.** The stream did not re-record them. In 05015cb1..902d7df3 and e9978898..902d7df3, identity.test.ts changed only in c80691fb, ff5da439 and 5cab4481. Those are stream L/K's deliberate prompt changes, brought in by the merge e0ac12d9 of the regional branch. Only the `requests` hashes changed; the `spec` hashes are untouched. The identity test stops at "static" and covers only side_emberwake and top_lanternfox, so it cannot catch either point above.

### D2. A test fails if the repair is on by default: HOLDS
- The test is `packages/pipeline/src/text/mechanics.test.ts:39-40`, "the repair is off until a detector is switched on" > "by default no detector may repair...". Its first line, `expect([...MECHANIC_REPAIR.kinds]).toEqual([])`, fails if `MECHANIC_REPAIR` (pipeline/src/text/mechanics.ts:46) ships with any kind switched on.
- The only gate is stale.ts:191 (`if (MECHANIC_REPAIR.kinds.size)`). The object is written only by that test file and by `scripts/mechanic-hits.ts`, and nothing reads an environment variable into it.
- NOTE: 6a8bcb0f loosened the test's second assertion (exact hit count, now `<=`) and lets `effect` hits disappear (because of stream L's `text.xp_promise`). Its title still says "left alone, string by string", but it compares hits, not strings. The first assertion still guards the default.

### D3. Where a finding goes: PARTLY
- It is never a silent rewrite (D2) and never a failed job. It is severity `warn` (verify/src/codes.ts:144), and `blocking` / `verdict` take errors only.
- At 902d7df3 it goes to:
  - the stored verify report, from the static stage (verify/src/promises.ts:404-410), from the world stage (verify/src/dynamic/world.ts:189-190), and from `refreshText`'s leftovers, now deduplicated (repair.ts:1117 with `notReported`, stale.ts:229);
  - the reference card's `openCodes` (reference/card.ts:387);
  - with elements switched on only, the element proof (elements/proof.ts:43).
- **No creator can read it.** Nothing in apps/web or packages/server shows report warnings or `mechanicMessage`. d-controls-promises.md:101 says "the edit panel shows these since the edit gate", but no edit gate or panel code uses them at 902d7df3 or at 6d202a2b (6d202a2b does not even contain verify/src/mechanics.ts). This part of the ruling is not met. Confidence high.

### D4. Top-centre column in tall or narrow windows: HOLDS (computed)
- The rule: `styles.ts:466-470`, `@container (max-aspect-ratio:3/2){ .gx-tc{left:40cqw;width:min(30em,34cqw)} }`. Font is `clamp(12px,2.25cqmin,21px)`.

| Window | Aspect | Font | Column width |
|---|---|---|---|
| 960x1080 | 0.89 | 21 px | 326 px |
| 900x900 | 1.0 | 20.25 px | 306 px |
| 1024x768 | 1.33 | 17.3 px | 348 px |
| 600x900 | 0.67 | 13.5 px | 204 px (about 15em) |
| 1280x720 | 1.78, old rule | 16.2 px | min(486, 563, 607) = 486 px, unchanged |

- Above 3:2, `112cqw - 51em` no longer falls near zero. With w >= 1.5h it is at least about 0.53h.
- The boss bar is the column's full width. The boss name is no longer cut (styles.ts:157). The bark and hint wrap to 2 or 3 lines at 600x900. In a boss fight the banners start at et+17em (styles.ts:476-478); by my estimate a three-line bark plus a three-line hint at 600x900 comes close to that.
- Coverage: only the browser script `packages/runtime/scripts/boss-hud-check.mjs`, sizes tall 960x1080, small 800x600 and xga 1024x768, with the new `column` step (width >= 12em, name not cut). 900x900, 600x900 and 1280x720 are not among its sizes. No unit test holds the rule, and the script is not in the vitest suite.

### D5. Nothing says a boss's body is harmless or touching a boss is safe: HOLDS
- I grepped the tip's runtime UI, sim guide and tutorial, apps/web, spec/controls.ts, pipeline/text, verify/mechanics.ts, the skills and the stream docs for harmless, safe, touch / body / contact near "boss", "between attacks", "can't hurt" and similar. Nothing found.
- The new level-up line says only "Choose an upgrade. Press X to take it".
- The body-rule switch itself is not in 902d7df3.

### D6. Controls
- **(a) HOLDS.** spec/controls.ts:508-560 (`controlIssues`: unbound required action, conflict per context). Callers: runtime `ui/controlsEdit.ts` (`rebind` / `unbind` return issues, and `moved()` says "X has no key now") and `screens/Controls.tsx:92-99`, which refuses and shows the message. Tests: `spec/src/controls.test.ts:94-134,303-325`, `runtime/src/ui/controlsEdit.test.ts:149-159`, `apps/web/lib/controls.test.ts:79,210,216`. No change in this range.
- **(b) HOLDS.** spec.ts:925 `controls: ControlsSpec.optional().catch(undefined)`. The runtime fits the field (`player/controls.ts:128`). Tests: `input/compiled.test.ts` (defaults equal the old tables) and `player/saves.test.ts`. The stream made no spec change in this range.
- **(c) HOLDS.** Labels come from the bindings in force (`input/inForce.ts`). Test: `input/rebind.test.ts`. No hard-coded "press E" remains in the sim or UI text (grep).
- **(d) HOLDS in code, test partial.** `server/src/controls/save.ts:33-58` changes only `spec.controls` and publishes with reason "controls". The edits counter is incremented only in handler.ts:333 (the revise route). `controls/controls.test.ts:130-181` proves that only `spec.controls` differs. No test asserts that `editsUsed` is unchanged after a controls save.

## New faults introduced by the fixes
1. **MINOR: `lostGameHits` marks true open-world lines as certain unkept promises** (verify/src/mechanics.ts:566-603). Scenario: an open world (no `lose` rule) with a mission stage `defend` on object `depot` and fail `{kind:"object_destroyed", ref:"depot"}`, and the text "If the Depot falls, the mission is lost." `defend.ts:116` signals `object_destroyed` and `open/missions/fails.ts:105` fails the mission, so the sentence is true. The detector still reports it as `certain: true`, with the reason "nothing ends the game on it". `mission is lost` is in `GAME_LOST`. Only a warning today, but the edit-hits doc proposes gating on certain findings. Confidence medium-high. Not tested on an open world with a defend stage.
2. **MINOR: in tall windows the status column can reach the centre column.** `.gx-tl{max-width:22cqw}` (styles.ts:467) starts at `--gx-el` = 1em, so its right edge is 1em+22cqw, while the centre column starts at 23cqw. A toast wide enough to fill the status column overlaps the boss bar's left edge:

   | Window | Overlap |
   |---|---|
   | 960x1080 | about 11 px |
   | 1024x768 | about 7 px |
   | 600x900 | about 7 px |

   This is computed, not measured. The rule also cuts the status column on portrait phones and tablets (86 px at 390x844, 169 px at 768x1024; before, 46cqw), so toasts and hearts wrap more. The centre column there grows from 0 to 133 px, which is a net gain.
3. **NOTE: the "What now?" key still dismisses a briefing the player cannot see.** `openHelp` (ui/index.tsx:258-259) still dismisses a briefing held behind a call; only the Enter path uses `dismissSeenBriefing` (notices.ts:266).
4. **NOTE: the "Then" line is clamped to two lines again** (ClarityHud.tsx:37). The whole line appears only in the pause and help summary (Summary.tsx). This is deliberate and stated.
5. **NOTE: the A2 rule is checked only by a rule test.** `fleshStyle.ts:34` pushes the touch toasts down to et+9.6em while a boss bar is up, which shrinks the touch status column further (review A3). It is not checked in a browser.

## Changes by the stream that reach already published games (no switch)
All of these are in the runtime, so every stored game gets them:
- Tall or narrow windows (aspect 3:2 or less, including portrait phones and tablets): fixed column shares, the status column at most 22cqw, the tracker at most 28cqw, and banners from et+17em in a boss fight (styles.ts:466-478).
- The boss name wraps instead of being cut (styles.ts:157-158).
- A full card queue drops its lowest-rank card instead of its oldest (notices.ts:106, 236-241).
- Enter dismisses the briefing only while it is drawn.
- The level-up draft names the confirm input (Menus.tsx:102).
- Open worlds: the Then line is clamped to two lines, with the full text in the pause summary; the act chip is hidden during dialogue (StoryHud.tsx:57); the vehicle name wraps (open/styles.ts:125); touch top cards move below an open-world boss bar.

Verify and pipeline changes (stageLineFits, plurals in `mentions`, lostGameHits, notReported) affect new builds and revisions of stored games (refreshText runs in finishResult), not stored JSON. apps/web: CSS of the sheet only. packages/spec: nothing changed by the stream (the spec deltas in the range come from merges of other streams).

## Repository rules in the stream's own delta
- No violation found. The spec is untouched by the stream, identity.test.ts is not re-recorded by the stream, content.ts is untouched, no raw numbers go into prompts, and no sim or worldgen code changed.
- Secrets, account ids and personal data: I scanned the stream's commits by pattern and found none.
- The stream doc's text about regional default games is incomplete (D1).

## Read and found sound
- `notReported` dedupe.
- The `cardRank` drop order.
- `dismissSeenBriefing` uses `held`, which covers the call hold.
- The boss-hud-check additions: touch-layout assert, caption assert, lowest top-view row.
- The A2 rule's order test in wrap.test.ts.
- Level-up hint test.
- The ability message rewording.
- The web CSS.
- The repair gate at stale.ts:191.

## Not read
- The full text-precision diff of verify/mechanics.ts and pipeline/text/mechanics.ts (I read only the gating and the commits in this range).
- mechanic-hits.ts, mechanics.test.ts beyond the off test, d-controls-mechanic-hits.md, and the study data of 16135df5 (images and log).
- Controls.tsx and ControlsSection.tsx beyond the apply path.
- controls-flow.mjs, and the other streams' merged code.
- Whether the open-world HUD at aspect 3:2 or less (review A5) interacts with the moved `.gx-tc` (not checked).
