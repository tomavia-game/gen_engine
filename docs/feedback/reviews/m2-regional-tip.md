# Review: stream L (regional), head d6162e7a

Read-only review of the stream's own commits (96, from l-commits.txt). Base used for "before": 6219606d^.

## Findings

### 1. MAJOR: a leaking items-door is now only a warning, and nothing checks that the player can get back (b8cfe557)
`packages/verify/src/dynamic/inject.ts` (checkGates, around line 185):
```ts
const lockedOn = leaked && exitHoldsLock(area, gate);
if (leaked) out.issues.push(issue("inject.gate_leaks", ..., lockedOn ? "warn" : undefined));
```
The rule's reasoning is that the exit checks the same lock, so a player who gets past the door early opens nothing. That reasoning skips the case that matters:
- An items gate is a wall from both sides until the items are held (`objects/index.ts` door: `setDoor(g, e, doorShouldOpen(g, e))`, and `canUse` is false for a gated door).
- The worldgen gatehouse (`side/linear.ts` around line 172) puts the door a few tiles before the exit, with nothing else between them.
- Stream A's leak was "a gate tower beside high ground". A player who drops over that tower without the items ends up between a shut door and a shut exit. If the drop is one-way, they are stuck. The UI has no unstuck or return-to-checkpoint option, only a full restart (`runtime/player/controller.ts` restart).

The injection only tests "can reach the far side without the requirement". It never tests "can get back". So a softlockable world now ships as proven, with a warning.

`exitHoldsLock` has two more gaps. It accepts ANY exit of the area with the same ref, not the exit beyond the door (in a hub with two exits, a door guarding the way to an ungated exit gets downgraded because a different exit holds the lock). It also ignores `n`.

Fix: keep this as an error unless a third injection, started on the far side without the requirement, gets back to the near side, and match the exit that actually lies beyond the door.

### 2. MAJOR: the sim-outranks-solver rule can downgrade claims it never really checked (a4c205d7, `packages/verify/src/outrank.ts`)
The rule itself is deliberate and mostly well guarded: every whole run must have won, a softlock claim needs a driven replay, and any non-talk step keeps the claim. Two gaps are accidental.

**(a) Claims aimed at the wrong quest.** `claimTarget` uses `/stage (\d+) of (\w+)/` on the message. The `quest.stage_unreachable` message is built in `progress.ts:112`:
- For a quest that has started, the message is `Stage k of quest X can never be completed: ...`. The capital S does not match, but the explainer's lowercase `stage k of X` usually follows, so this case mostly works.
- For a quest that never starts, the message is `Quest X never starts: ...` and is also coded `quest.stage_unreachable`.
- When `why` is null, the message is `quest X never progresses`.

In the last two cases the target falls back to `spec.win.ref`. A non-win main quest that can never start or progress (an error) then becomes the warning `verify.solver_disagrees` as soon as the bots win. That is exactly when it would otherwise block.

Fix: match the quest id from the issue path (`quests[i]`), and never fall back to the win quest for `quest.stage_unreachable`.

**(b) The replay only plays "talk to" steps.** `solver-replay.ts` replays those and hands over pickups. Eager closure events between them (an `enter_landmark` rule that `take_item`s, a treasure) are not forced. Afterwards the guide bot plays the stage and may never walk onto that landmark. A real optional-order softlock can then be "disproved" and downgraded. Example: talking to A gives X and opens a room holding a landmark whose rule confiscates X, while B wants X.

Smaller point: `softlockPath` searches with `DEFAULT_MAX_STATES`, but the static check uses `ctx.options.maxStates`, so the two can find different paths.

Tests: `outrank.test.ts` and `handin.test.ts` keep a real softlock reported (the talk-path case). There is no test for (a) or (b).

### 3. MINOR: the solver's early hand-in ignores the sim's `lastTaking` (37843850, `solver/search.ts` handIn, around line 1109)
The sim's `tryDeliver` loops `i < lastTaking(...)`: in an open-world mission, only the current stage takes. The solver loops to `q.stages.length` for every quest. In open-world missions the solver therefore removes items from the bag that the sim leaves held, and it can miss a later consumption the sim would see.

Regional games match the sim, and the commit's mutation test still reports the real softlock.

Fix: apply the same `spec.open && q.mission` bound.

### 4. MINOR: the accusation gate only works if its start is not the conversation's last start (c453617a, `compile/questioning.ts`)
`questionBeforeAccusing` adds `flag <q>_s<k>_done` only to `starts` whose `node === n.id`. The sim (`logic/dialogue.ts:46`) uses `dlg.starts.find(conditionsHold) ?? dlg.starts[last]`. So:
- If the accusation start is the last start, the gate never holds.
- If the accusation node is reached through an intro node, the start is not gated at all.

The questioning stages would then not stop an early guess. The test checks that the condition is present, not that the sim withholds the accusation. It also does not cover:
- a suspect's greeting that carries `advance_quest` of the win quest, which can now pass one of the inserted talk or collect stages;
- `logicFix`, which removes a flag condition the solver's union never sees set, and that can include this gate.

### 5. MINOR: an ending held for an open conversation can be overridden by a later ending (2a77c8b8, `sim/modes.ts` and `logic/dialogue.ts`)
`endDialogue` signals `dialogue_ended` with `g.d.dialogue` already null, and only then calls `releaseEnd`. A rule on `dialogue_ended` that wins or loses therefore calls `endGame` directly, which runs `delete g.d.pendingEnd`. If a wrong accusation's held `lose` meets a `dialogue_ended` win rule, the result can flip to a win.

Fix: call `releaseEnd` before the signal, or let the held result win in `endGame`.

### 6. MINOR: a door near any gated exit is skipped by the leak check (d04da0de, `inject.ts` doorInExit)
The skip does not check that the exit's gate is the door's gate. A key door within a tile of an exit gated by an ability is never leak-checked, and the exit check tests only the ability.

### 7. MINOR / NOTE: the ladder (`stages/repair.ts`)
- **Bounds.** Every loop is bounded:
  - code rung: `attempt < 5`;
  - Rung 3: a fixed `steps` list with `seeds` 1 to 4 each;
  - `settleStages`: `depth > 16`.
- **Failing honestly.** When nothing works, the job still fails (`structure.core_lost` or "couldn't make that game playable"). No path publishes an unproven regional game. `verdict` got stricter (b1b7090e: a run replayed from the boss no longer counts).
- **Order.** `open_leak` (152d5c05) runs before `trim`, so it removes a lock, which can be core, before optional extras go. That is defensible because it needs a leak on 2 or more seeds and on at least 2/3 of the seeds whose door checks ran. But its change line says "on every seed tried", which is false at 2/3 (`locks.ts` openLeakingDoorsFix).
- **Ease rung.** `ease` (3087ba18) floors at tier 1. The creator is told by `changes-lost.ts:220` ("is easier to get through"). Each ease step costs up to two full runs.
- **Chest restore.** `keepLastSources` (a2b2179c) puts back one chest even when a stage wants n > 1. Its line goes to the build notes, not the creator lines.

### 8. NOTE: changes to stored games and determinism
No Math.random, Date.now or performance.now was added under sim or worldgen. These sim and worldgen changes are not gated on anything that old specs lack, so they alter published games:
- **Hidden pickup waits for its reveal** (200c5e05, narrowed in 7e345f51). It now applies only when a `reveal` action names the pickup. A stored game that collects such an item before its reveal fires was winnable and now is not.
- **Ending held while a conversation is open** (2a77c8b8). Timing only, plus finding 5.
- **Survive stage uses `reachedWavesRemain`** (5a23d065, f84bd4f9). More permissive: a survive stage can pass before an unvisited wave region runs.
- **Overlapping waves clear one by one** (89201ce9). Earlier `wave_cleared N` rules that never fired before now fire in stored games, and `wavesCleared` counts more.
- **Besieging wave enemies** (277de9ff). Only while a defend stage is active.
- **Top-arena pylons moved** (a769ee27). This is a worldgen change gated only on the spec having a defend stage. The commit says no stored game has one.

### 9. Default models' path: holds
- Request hashes were re-recorded in exactly c80691fb, ff5da439 and 5cab4481. Each diff touches only `prompts/stages.ts` (the choice-label sentence), `text/briefing.ts` ("says what they saw or know…") and the `writing-directive-dialogue` skill (address by name; choice labels).
- The spec hashes (`cf662c16…`, `f3a4d1a7…`) are unchanged.
- The schema edit in 30b9ad53 filters out the `prompt:false` trigger, so no request hash changes.
- I found no raw balance numbers in prompts and no IP names in the edited examples ("Give the ledger to Sal" and similar).
- One open question: the design card and recipe edits (d87f2904, 07c5273b) did not move the identity hashes. Presumably those genres are not in the two fixtures; I did not check.

### 10. Accusation and deciding choice (deciding.ts): holds, with finding 4
- `decideChoices` only touches `idleChoices`, so a correct model-written choice whose flags something reads is left alone.
- `rightByItemRule` and `rightByWin` need exactly one right option.
- The lose text is plain and says what to try: "That was the wrong choice (…). Look again at what you found, and try again.", or the model's line plus "Try again."
- A choice node has no cancel (`advanceDialogue`: "a choice is required"). If the right option is disabled because the clue is missing, the player can only lose. Clue stages plus the gate are meant to prevent that, which finding 4 weakens.

### 11. Contract: additive
- `VocabEntry.prompt?` and `TRIGGERS.object_destroyed`.
- `QUEST_STAGES_MAX = 16`: Quest.stages max went from 8 to 16. That loosens validation, so stored games still parse. A reader still running the old schema would reject 9 to 16 stages, which only matters for rollout order.
- Text helpers in `sentences.ts` and `words.ts` (a new optional `siblings` parameter).

### 12. Tests
`fixes.test.ts` went from 83 to 108 lines and every earlier case is still there. Two commits added cases (b1b7090e and a4c205d7); none was rewritten or dropped.

## What I did not read
- Bot, brain and nav changes (`dynamic/bot.ts`, `brain.ts`, `nav-side.ts`).
- Guide changes (`guide/plan.ts` and `guide/index.ts`, beyond the survive hunk).
- The text pass and templates (`text/*`), `protected.ts`, and `compile/` files other than deciding, accusation, questioning and currency (clues, storydoors, handovers, repeats, rescue, shadow-win, spent, guard, waves, banners).
- `stages/calm.ts`, `promises.ts`, `tidy.ts` beyond keepLastSources, and `core.ts` beyond the two hunks.
- Most of the verify static checks (`unneeded.ts`, `uses.ts`, `places.ts`, `peace-enemies.ts`, `shield.ts`, `clues.ts`, `text.ts`).
- Boss shield_phase, `rooms.ts`, `inject.ts` (sim), `scripts/replay.ts`, the smoke results and fixtures, prose docs and study data.

I ran nothing.
