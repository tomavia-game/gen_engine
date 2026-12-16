# Review: stream L (regional), tip 256ff435, the commits since the first review

An independent reader's report (read-only, nothing run), filed by the lead on 2026-12-14. The lead checked the two findings it acts on in the code before sending them back: the conversation trap (`compile/questioning.ts` gateAccusation, `sim/src/logic/dialogue.ts` advanceDialogue and chooseDialogue, `sim/src/modes.ts`, the HUD's `ui/screens/Dialogue.tsx`) is as described, and `closureTook` compares items only. Rulings sent to the stream at 22:17 UTC: both are musts before the release (one commit on top of the merged tip); the general case of a node whose choices are all off, the largest-request count in keepLastSources, the "next" shape and the nearest-exit check go on the list after round C; the README sentence about section edits of stored defend games and the hand count of hidden pickups are corrected in words.

The reader's report follows unchanged.

---

# Review: stream L (regional), tip 256ff435 against the lead's MUST items L1-L7

Read-only. Stream's own delta since d6162e7a = 15 non-merge commits not in 6d202a2b:
c720bc1f, 4e792a5d, b578ee73, 4641ff1a, be00fcca, 91c7a7a9, f86f57e3, 9450e8c6, 83ac5ca0, fbfffc9b,
2ef9a2dd, 89ff1896, eb0e7533, 33448987, 3828a3d1. Nothing was run.

## 1. MUST items

**L1 (finding 1): holds.** `packages/verify/src/dynamic/inject.ts` checkGates ~L197-210, `exitBeyond` ~L337,
`leakHeldBeyond` ~L356, `exitHoldsLock`/`sameLock` (same ref, same n, key~items). Warning only if the exit
beyond the door (nearest exit on the far side) holds the same lock AND a third injection, started where the
leak left the bot with the gate item set to 0, gets back to the near side. Tests:
`dynamic/gate-leak-back.test.ts` (4 world cases: warn; count 2 -> error; lock on another exit -> error;
Emberwake one-way drop with matching lock -> error) and `gate-leak-exit.test.ts` (unit, way back false ->
error; hub picks the exit beyond). The error cases exercise the faulty case directly. Sure: high.

**L2 (finding 2): partly.** (a) fixed: `packages/verify/src/outrank.ts` claimTarget L32-44 takes the quest
from `quests[i]` for quest.stage_unreachable, never falls back to the win quest, and requires every whole run
to have completed that quest (L60). Test `outrank.test.ts` "1a" covers never-starts, no path, vague win claim.
(b) narrowed only: `dynamic/solver-replay.ts` closureTook (~L99) refuses the replay only when the closure
after a talk left FEWER ITEMS than the talk alone. Test "1b" fakes a lantern loss. Still dropped:
- Scenario: talking to A sets `bridge_down` and opens the area of landmark L. L's enter_landmark rule does
  `close bridge_gate` (or `clear_flag bridge_down`, `set_var`, `advance_quest`, `start_quest` that changes
  B's dialogue start). The solver's eager closure (search.ts eager(), ~L915) fires it on the path. B (past the
  bridge) is now unreachable: a real softlock. The bot replays only "talk to A", never walks onto L, finishes
  the stage, and the claim becomes the warning `verify.solver_disagrees`. Item counts are equal, so
  closureTook passes it. Same for enemy_defeated and wave_cleared rules fired eagerly, and for a closure that
  picks up X and then loses X (net zero). Flags and opened gates from path[0]'s closure are never handed to
  the sim either (Grant does items only).
- Fix: compare the whole state (flags, opened, vars, quests, revealed), not only items, or refuse to replay
  any step whose closure fired a rule. Sure: high on the mechanism, medium on how often models write it.

**L3:**
- Finding 3 (handIn / lastTaking): fixed. The sim has no lastTaking at this tree (quests.ts tryDeliver L274
  loops every later stage), the solver matches, and the solver now hands in only at an altar (search.ts L1072),
  as the sim does (objects/index.ts L406). Test `solver/handin-parity.test.ts` steps five games through both.
- Finding 4 (accusation gate): fixed for the three shapes the review named (`compile/questioning.ts`
  gateAccusation ~L133). logicFix keeps flags that a stage sets (`stages/logic.ts` L26). Tests:
  `compile/accusation-gate.test.ts` and `verify/src/accusation-gate.test.ts` (last/choice/next, played in
  the sim). See the new faults in section 2.
- Finding 5 (held ending final): fixed. `sim/src/modes.ts` endGame L270-277 ends with the held result.
  Test `sim/src/logic/end-hold.test.ts` (a wrong accusation's held lose plus a dialogue_ended win rule ->
  lost). It would fail without the fix.
- Finding 6 (doorInExit): fixed. `inject.ts` L27-36 takes the door's gate and matches it with sameLock. Test
  `inject-exit.test.ts` "a door beside an exit gated by another lock is still checked".

**L4: holds, with one gap.** The open_leak wording is corrected in locks.ts (comment, change line) and
repair.ts L437, and leak.test.ts was updated. keepLastSources (`stages/tidy.ts` ~L179-196) restores
max(count asked at once) chests, capped by the finite supply before the step. Test `tidy.test.ts` "three
chests". Gap (MINOR, sure: high): countAsked takes the largest single request, not the total consumed. Two
items gates that each take 2 gears, or a deliver of 2 then a collect of 2, get 2 chests back when 4 are needed.
Verify then fails the game (lost game, not shipped). I did not check whether the line now reaches the
creator's lines (the old review's routing point).

**L5 (meta.gen):**
- (a) Holds. spec.ts: `gen: z.number().int().min(1).optional()`, GEN_VERSION/GEN_ARENA_PYLONS/GEN_SIEGE = 2.
  Two reads only:
  - `worldgen/src/top/arena.ts` L122: an empty `defended` set leaves `targets` empty and skips the whole
    a769ee27 block, which is the only code that commit added.
  - `sim/src/logic/defend.ts` L155: siegeTarget returns undefined, so besiege (ai/kernel.ts, a pure check)
    returns false and updateEnemy takes the old path. `joinWave` still sets `e.ai.wave = true` for every
    game, which is state only with no behaviour.
  - Proof: `worldgen/src/top/arena.test.ts` (regional-check twin-stick world hash 62eb94b0c54becb6, recorded
    at a769ee27^) and `verify/src/dynamic/siege-gen.test.ts` (reliability-b, no gen -> no siege). Two of the
    four stored games are pinned by tests; the other two rest on the stream's script, which is not in the repo.
- (b) Holds. The only writes are `compile/gen.ts` settleGenVersion, called from compileWith (compile.ts L1187,
  regional only) and from guard.ts guardPylons, which nothing calls. rebalance/reverify use pylonFix
  (lightPylons), not guardPylons. No write in revise/ or server/.
- (c) Holds. gen 2 is written only when a defend stage names an object (hasDefendedObject) or a defended pylon
  is in a top_arena. identity.test.ts was not touched in d6162e7a..256ff435 (git log empty). gen.test.ts:
  no fixture gets gen.
- (d) Holds, but not as documented. A direct edit (revise/direct.ts) keeps the spec. A section edit of a
  stored game that has a defend stage on an object and no gen: compile writes gen 2, so diffById shows
  `meta.gen`. That path is not in confine.ts ANY (L57), so areasOfPath gives "places",
  rebuildsToItself (revise/run.ts L191) fails, and the edit is refused with OLDER_GAME (L297). That is safe,
  but the README says such an edit "gets the version compile gives a new game ... and its change list says
  the levels were rebuilt". No code writes that line (grep finds none). MINOR doc/behaviour mismatch, sure:
  high.
- (e) Holds: `packages/spec/README.md` L38 "Generator versions", with a table, who writes the field, and the
  rule for the next change.

**L6: not backed in the repo.** The delta has no hidden-pickup change; the behaviour change is from before
d6162e7a (200c5e05/7e345f51, sim/objects/index.ts ~L857). The "17 in 14 stored games, none stranded" claim is
prose in l-regional.md L293. No script or test in the repo enumerates stored games. Only
`sim/src/objects/hidden-pickup.test.ts` and `verify/src/dynamic/garden-seed.test.ts` (one unrevealed case)
exist. Status: claim unverified.

**L7: holds.** This is a prompt-side change in packages/design (cards/combat.ts, cards/runs.ts, genres.ts
survivor recipe; commit d87f2904, before d6162e7a), plus a verify check `text.xp_promise` and a code-only
template repair (a63c2957). skills/ was not touched for it. These cards and that recipe are not retrieved for
the two identity games (side_emberwake, top_lanternfox). The hashes were not re-recorded and did not need to
be, and the commit states that. It does change the default-model prompts for survivor-genre jobs, as
intended. The unchanged text keeps the existing raw numbers ("chance 0.2 to 0.4", "waves count 10 to 20 at 30
to 60 seconds"). These were already in the cards before; noted only.

## 2. New faults introduced by the fixes

**MAJOR: the accusation gate can freeze a conversation** (be00fcca, `compile/questioning.ts`
gateAccusation, choice branch ~L141).
- A choice that leads to the accusation gets `if: flag <ready>`. If every choice of that node leads to the
  accusation (for example the greeting "What do you want?" with the single choice "I know who did it" ->
  accuse), the node shows no enabled choice before `ready`.
- The sim has no way out of it: advanceDialogue returns on a choice node, chooseDialogue refuses a disabled
  choice, and nothing else closes a dialogue (sim/logic/dialogue.ts L86-104). The player talks to the client
  early and is stuck until a full restart.
- The static check `dialogue.choices_may_all_fail` is only a warning (verify/src/dialogue.ts L88).
- The solver treats "no open choice" as the conversation's end (search.ts L494), so it reports nothing.
- The brain meets start conditions before talking, so the bot is unlikely to hit the freeze either.
- The test's "choice" variant always has an ungated "Not yet" choice, and the test helper force-closes the
  dialogue, so neither covers this case.
- Fix: when gating leaves a node with no ungated choice, add an unconditional "Not yet" choice to `end`.
- Sure: high on the mechanism, medium on frequency.

**MINOR: "next" shape loses an existing accusation start** (same function ~L144). When a node's `next` leads
to the accusation and a start for the accusation already exists, no start is unshifted. If that existing start
comes after a start that also holds once `ready` is set (the intro or greeting start), the accusation becomes
unreachable: node.next is now "end" and the first matching start wins. Solver -> win.unreachable, so the
game is lost in the ladder, not shipped broken. Sure: medium.

**MINOR: the leak warning picks one "exit beyond"** (inject.ts exitBeyond). Only the nearest far-side exit
along the crossing axis is checked. A second, ungated exit further along the far side (top-view hub) still
lets a leaked player leave without the item, and the leak is shipped as a warning. No softlock, because the
walk back is proven, but it is a sequence break. Sure: medium.

## 3. Stream delta that alters stored games
None of the stream's sim/worldgen commits are in 6d202a2b yet (2a77c8b8, 200c5e05, 89201ce9, 5a23d065,
277de9ff, a769ee27 are all outside it), so the merge brings the earlier review's list (finding 8) as a whole.
In the delta itself:
- 4641ff1a, held ending is final (sim/modes.ts): ungated, reaches every stored regional game. It only matters
  when two endings fire while a conversation is open.
- 9450e8c6 / 89ff1896, pylon move and siege: behind meta.gen.
- 91c7a7a9, solver altar-only hand-in; fbfffc9b and b578ee73, stricter verify: verify only. Reverify and
  republish of stored games read them (a game may now be refused where it passed at d6162e7a). At 6d202a2b
  the leak was already an error.
- be00fcca, c720bc1f, 2ef9a2dd: compile and ladder only, so new games only.
- Side effect: stored games with a defend stage on an object can no longer take section edits (L5 d).

## 4. Repository rules in the delta
- No Math.random, Date or performance reads added in sim/worldgen (the delta there is defend.ts L155 and
  arena.ts L122).
- The spec change is additive: an optional field plus constants.
- No raw numbers added to prompts or schemas.
- New player text NOT_YET_LINE: "Question everyone and find every clue first. Then come back to me." It is
  plain and actionable.
- Test-only helpers live as non-test source (compile/gate-variants.ts, compile/sixteen.ts, which use node:fs).
  Style only.

## Read and found sound
- end-hold fix.
- doorInExit/sameLock.
- outrank claimTarget.
- handin-parity and the altar drift fix.
- arena/siege gating and their hash tests.
- settleGenVersion call sites.
- identity hashes untouched.
- Generator versions doc.

## Not read
- Bot/brain/nav, and the guide's 16-stage tests (quest16, stages-cap) beyond their commit messages.
- 4e792a5d/f86f57e3 docs.
- tidy's change-line routing to creator lines.
- The integration merges' own content.
- runtime.
- How often models write an all-accusation choice node.
- Whether the two stored games not pinned by tests (pumpkin-watch bundle, reliability-c) build identically.
