# Review: stream G (difficulty) hand-in 705d0455 against the lead's five MUSTs and owed tests

Read-only review. Line numbers are at 705d0455 unless noted. The fix delta is 49173a4b..468354c9. In 468354c9..705d0455, `packages/verify/src/dynamic/human/*` and `open/human.ts` are unchanged; 705d0455 itself touches only `open/human.identity.test.ts`.

Housekeeping: while extracting files I overwrote three scratch files in the shared scratchpad root (`stage.ts`, `judge.ts`, `ohuman.ts`) and then moved them to `scratchpad/gt3/`. If another reader kept files with those names in the root, they were lost. Nothing in the repository was touched.

## 1. MUST items and owed tests

| Item | Verdict | Where (705d0455) | Test, and whether it exercises the faulty case |
|---|---|---|---|
| MUST 1: after any cut, numbers that were measured too hard never ship; true reason; idle count from the cut round | partly | judge.ts:384-409 (`nextUp` now `aborted \|\| !!cut`), judge.ts:387 (idle count), stage.ts:500-505 (`why` mapped to `untestedSaid`) | Each of the five cuts, after a complete "hard" measurement: **idle**: cuts.test.ts:26-44. Exercised; fails on 49173a4b (`untested` was not set and the count was 0). **purse**: purse.test.ts:89-107 (older test; passed on 49173a4b too, where that path was already right). **clock**: steer.test.ts:113-139. Exercised. **rounds**: purse.test.ts:116-122 asserts only `verdict "unproven"` and `cut "rounds"`, not `untested` or the numbers. **stall**: no test at all, although stall is a path this delta changed. The sentences are tested only through `humanLine` and `untestedSaid`. Nothing runs the stage's mapping at stage.ts:501 or the push at :502. They read correctly. Gap: see B-2 / M-1 (hard measured, then trivial measured, then cut). |
| MUST 2: open pass: an unmeasured boss ships at most x1 on both axes, keeps what was eased, is eased once, quotes measured numbers as measured, gives the true cause after an idle cut | partly | open/human.ts:376-389 (clamp in `unmeasured`), :437-440 (ease once), :464-472 (numbers quoted, idle reason) | human.cut.test.ts:92-151 covers job clock with base >1, aborted+untested keeps the easing, untested eased once, measured numbers quoted, idle reason. All with a mocked `steerHumanBoss` and all fail on 49173a4b. Still missing: (a) a **non-aborted** untested or partly measured boss above x1 is not clamped (M-2). (b) The idle issue still opens with "we ran out of time to test that version" (:469). The test only checks that "budget of simulated fighting time" is absent. |
| MUST 3: `easeBossAfterLoss` | fixed, with one corner | stage.ts:184-202, wrapper :595-625 | cuts.test.ts:53-81 covers hard → one more step and ≤x1; ok → tested numbers; none → eased ≤x1. The function is new, so the tests fail on 49173a4b. The wrapper (:595-625) is not run by any test. Corner case: m-1. |
| MUST 4: open-world sentences | partly | open/human.ts:647-677 (line), :516 (replay) | human.line.test.ts covers "finished every mission", "a person at the controls", "beat" for a hard boss, and "no time to fight" for an **eased** boss. All fail on 49173a4b. Still false: "had no time to fight X" for a boss that was fought when the clock aborted its search and it was not eased untested (M-3). |
| MUST 5: every "not proven" exit of the regional stage is capped at x1 | **not fixed for the scenario the clamp was ruled for** | stage.ts:157-161 (`unprovenNoHarder` acts only on `untested` or `measuredHard`), :506-519 | cuts.test.ts:84-101 covers aborted+untested only, through the extracted function. B-1 is exactly the earlier review's m2 scenario, and it still ships x2.5. |
| G1 b | fixed | stage.ts:416-423 | clockcut.test.ts:23-30 is a real full verify with `keep` at x3.76/x1.5 and `clockMs: 0`. `keptRegions` (balance.ts:182) carries the stored boss keys into the human stage, so the test does exercise the clamp. It would fail without the clamp at :418. It cannot fail on 49173a4b, because the clamp was already there. |
| G1 c | fixed (by showing the path cannot be reached, and by removing it) | stage.ts:251-257 | `verifyKeeping` (pipeline/src/keep.ts) is the only route to boss keys in `balance0`. A grep finds no caller outside index.ts and keep.test.ts. The sentence was removed. `noHarderThan` keeps the lower of the two values (cuts.test.ts:104-112). |
| G1 d | fixed | as MUST 3 | as MUST 3 |
| G2 | fixed | judge.ts:280-283 | steer.test.ts:114-138 mocks `performance.now` so that the loop head's own check (read 2 of round 1) is what aborts. I traced the clock reads: `full()` reads the clock only when the purse cut a fight. Without the loop-head check, a third measurement would run, and `calls===2` and `rounds===1` would fail. It cannot fail on 49173a4b (fa419d07 was already in). |

## 2. Every exit of the two passes

### Regional, stage.ts `humanStage`, per boss (fightList.forEach)

| Exit | Numbers shipped | Verdict | Sentence |
|---|---|---|---|
| :416 clock before the boss | min(balance, 1) | unproven | "X was not tested with our test player" |
| :441-453 keep, not touched, judged ok/trivial/unproven | the stored numbers, **may be >1 while unproven** | as judged | "kept its stored multipliers without a full judgement". Reached only through `keep`, which has no production caller (m-4). |
| :473 aborted + untested | the next step, capped at x1 by :472 | unproven | "untestedSaid(time)" (clock) |
| :475 aborted + ok | the in-window measurement | ok | known and deferred (labelled "ok") |
| :478 aborted, otherwise | min(balance, search's numbers, 1) | unproven, untested | "not tested" |
| :495 unproven + untested | the next step ≤x1 | unproven | true reason |
| :495 unproven + measuredHard, not untested | **best = the measured-hard numbers**, ≤x1 | unproven | "not fully tested for lack of time … easier numbers were not tried" (false: see M-1) |
| :506 unproven + idle, no hard measurement | **best numbers, not capped** | unproven | "not fully tested for lack of time" (idle is not time) |
| :511 unproven, partly measured | **best numbers, not capped** (B-1) | unproven | "not fully tested for lack of time" |
| hard at floors | floors | hard | proven |
| ok / trivial | measured | proven | "beat X …" |

After the playthrough, `easeAfterLoss` returns one of:
- ok: tested numbers ship;
- hard: one more step, ≤x1, "lossHard";
- untested: the step, ≤x1, "time";
- floor: unchanged.

See m-1 and m-2.

### Open, open/human.ts, per boss

| Exit | Numbers shipped | Verdict | Sentence |
|---|---|---|---|
| :390 clock before the boss | min(base, 1) | unproven | "had no time to fight X" (true) |
| :447 clock after or during steering | min(base, search's numbers, 1) | unproven | "had no time to fight X" unless the boss is in `easedUntested` (M-3) |
| :448-449 untested | the step returned, **not capped** (M-2) | unproven | "found X too hard … not tested" (true) |
| measuredHard, not untested | `easeAfterCut` once, **not capped** | unproven | true |
| unproven, partly measured | search's numbers, **not capped** | unproven | "fought X but ran out of time before every try was done" |
| hard / ok / trivial | measured | proven | "found X too hard", "beat X" |

The line names only the last boss (m-5).

## 3. Findings

### BLOCKER

**B-1. MUST 5 is not met for the exact scenario it was ruled for: an unproven, partly measured boss ships above x1 in the regional stage.** stage.ts:157-161, 472, 506-521; judge.ts:239-246, 382-421. Confidence: high on the code, medium on how often it happens.
- `unprovenNoHarder` returns at once unless `out.untested || out.measuredHard`.
- Scenario (the earlier review's m2):
  1. The probe loses quickly, for example a death at 3 s with the boss at 85%. `step(probe,"hard")` then gives `hpMul = clamp(targetT/T, 0.4, 2.5)`, which is above 1, and damage ×≤0.7 (judge.ts:242-245).
  2. Measurement 0 at those numbers is cut by the purse, even after the one extension, or has one idle seed. `judgeBoss` returns "unproven" (judge.ts:47-52).
  3. The loop ends with `why = "purse"` (:288-290) or never starts because of idle (:276).
  4. Now `best.m` is "unproven", so `measuredHard` and `untested` are both unset.
- In the stage this takes branch :511 (or :506), and `applyBoss` (:521) writes health x2.5.
- The creator reads "X was not fully tested for lack of time".
- The stream's own comment at :470-471 names this x2.5 case, but the clamp covers only two flags.
- Not tested: cuts.test.ts:84-101 covers aborted+untested only.
- Fix: in the stage, apply the clamp whenever `out.result.verdict === "unproven"`, keeping the lower numbers.

### MAJOR

**M-1. A boss measured too hard still ships those numbers when a later easier measurement came out "trivial".** judge.ts:65-73, 367, 393, 420; stage.ts:472, 495-505, 521. Confidence: high on the code, low on frequency. This is not introduced by the delta; MUST 1 as worded ("the last complete measurement") lets it through.
- `nextUp` needs `last.m.verdict === "hard"`.
- Scenario:
  1. Round 0 at x1/x1 is "hard": every seed won, but only at try 4, against tries [1,3].
  2. Its `miss` is 10 + 0.33.
  3. Round 1, eased, is "trivial": every seed won at the first try, the fight short. Its `miss` is 10 + out(seconds) ≥ 10.33.
  4. So `best` stays on round 0.
  5. The purse, the rounds or the clock then ends the search.
- Result: `measuredHard` is set, `untested` is not, and x1/x1 (measured too hard) ships through `applyBoss`.
- When the clock aborted the search, the same numbers come out of `noHarderThanWritten(s.ref, out)` at :480.
- The issue at :505 says "easier numbers … were not tried", which is false: they were tried and came out trivial.
- This breaks the lead's overall rule ("never ships numbers that a complete measurement found too hard").
- Fix: when `best.m` is hard and `last.m` is ok or trivial, ship `last`.

**M-2. Open pass: a boss shipped untested or partly measured without the clock is not capped at x1.** open/human.ts:429-449. Confidence: high on the code, medium on how often the starting balance is above x1.
- Unlike the regional stage, which calls `unprovenNoHarder` at stage.ts:472, the open pass writes `out.hp` and `out.damage` as they are.
- The base `a.balance` is the mid-bot auto-balance, which can be above 1 (open/human.cut.test.ts:93 uses 1.4/1.25 itself). `nextUp` caps health only at `last.hp` (judge.ts:401).
- Scenario: base health x1.4, damage x1.25, measured hard, cut by the purse. Shipped: health x1.4 and damage 0.88, untested.
- The probe step can also raise health as in B-1, and that path is uncapped here too.
- This does not meet the lead's "unmeasured … at most x1 on both axes … as the regional stage".

**M-3. Open line: "had no time to fight X" is still said for a boss that was fought.** open/human.ts:384-389, 447, 663-665. Confidence: high on the code, low to medium on frequency (it needs the clock to abort the last boss's search).
- Every aborted search goes to `unmeasured(...)`. That pushes a result with no `judged`. Unless the boss is in `easedUntested`, the line says "had no time to fight X".
- Scenario: a tough game. The last boss is steered to health x1.3 and measured in the window, and the job clock passes during the next round.
- The line then says "had no time to fight X", and the issue says "not tested". In fact the search ran several complete measurements.
- The numbers are also clamped to x1, which is easier than a complete measurement had proven fine. The regional stage would keep them (stage.ts:475).
- The code's own doc comment at :648 promises the opposite.

### MINOR

**m-1. `easeBossAfterLoss` ships the numbers it just measured too hard, and says "made it easier once more", when the first step lands on both floors.** stage.ts:197-201.
- `easeStep(first)` returns null and `next = first`.
- Scenario: before the loss the boss is at health 0.15 (the floor) and damage 0.13. The first step gives (0.15, 0.10); the re-measure is hard; the shipped numbers are (0.15, 0.10), the ones measured hard.
- The sentence from `untestedSaid(lossHard)` claims a further easing and no test. What actually holds is a proof of too hard at the floors, which should be reported as hard.

**m-2. Regional: a boss shipped untested after a cut and then lost in the whole playthrough gets two sentences.**
- If it is then re-measured "ok", the line still says "we ran out of time to test that version", although the version that ships was tested.
- Cause: `easedUntested` keeps the search's entry (stage.ts:502), and the boss is filtered out of `humanLineCore` (:265).

**m-3. The clamp-stall now ships the floors.**
- Stall at judge.ts:318-321 means the step moved nothing.
- `nextUp` repeats the same step, gets `nh===last.hp` and so on, and writes health x0.15, damage x0.1 and adds at the floor (judge.ts:402-406), untested.
- This is reachable when the adds are at their floor, the boss's own share of damage is 0 and the fight length is in the window.
- It is new in this delta (stall used to keep its numbers) and lies in the safe direction, but it is far from "the next easier step".

**m-4. The keep branch ships stored numbers (possibly >1) as unproven without the clamp.** stage.ts:441-453. Latent: `keep` has no production caller.

**m-5. Wording.**
- The open issue for an idle or stall cut opens with "we ran out of time to test that version" (open/human.ts:469).
- The regional "partly" sentence says "for lack of time" for an idle-unproven boss (stage.ts:306). This was m4 of the earlier review.
- The open line names only the last boss, so an earlier boss eased untested does not appear in it.
- The stream doc still says "Its issue text and line are unchanged here, because open/human.ts belongs to another worker now" (g-difficulty.md, around line 1074), which is stale.

### Read and found sound
- No clamp of one boss touches another: every clamp is per ref (`noHarderThan`, `unprovenNoHarder`, the open `noHarderThanWritten`).
- Creator bias (task item 3):
  - `rebalanceBundle` runs `runVerify` without the stored balance and puts the bias back afterwards (rebalance.ts `withCreatorBias`). Revise does the same, applying `biasBalance` after the full verify (revise/direct.ts:379).
  - So the human stage's clamp never cuts below the creator's request. The bias is multiplied in after the clamp.
  - Consequence (by design, and the line does not mention it): an untested boss with a "harder" bias can ship above x1. Example: clamped to 1, then ×bias.
- The open pass eases once, not twice (:437-440). The measured numbers are found again by judging each measurement (:439). When two measurements judge the same (for example all lost), the later one is quoted, and its win share is just as true.
- `noHarderThan` and the open `noHarderThanWritten` keep the lower of balance, eased and 1. `steered` is written for the merge.
- The idle count comes from the cut round (judge.ts:387).
- The stage maps `why` correctly: only aborted, purse and rounds count as "time" (stage.ts:501).
- Repository rules:
  - In the delta: no `Math.random` and no clock reads in sim or worldgen (`performance.now` only in verify), no change to `packages/spec`, no raw numbers in prompts or schemas, no names of existing games, no secrets or account ids.
  - The text says "our test player" and makes no claim about people.

## 4. The re-record commit 705d0455
- **q4_iron:** the cause is plausible. `open_sundered_vale` has a companion `ottoline` with `after: "q4_iron"` (fixture :495). After q4_iron the companion to-do line appears, and its text changed in todo.ts (2653037b) from "press {option} to ask" to "pick \"Ask … to come along\" …". The same 78 s and the same log fit a text-only change. I did not check that `sim.save()` includes to-do text.
- **m5_relays:**
  - Plausible, but not shown to be the only cause. `VEHICLE.minOverSprint: 1.5` is at tuning.ts:545 (c3bb1697), so a faster drive is credible.
  - The same merge also brought c9563ba0 (turn rate scales with the top speed), 7412e3da (the player steps back from the person they talk to) and 7f054fe3 (a given vehicle parks clear of doorways). The last one says the city reference hash was already recorded again for it.
  - The commit names one cause without a bisection that I could see.
  - Whether a player would feel it: one more wanted star and about 24 s more hiding in a reference story mission is a real change in difficulty. It is still done on the first try, and the person variant still passes (human.identity.test.ts:46-55).
  - I cannot tell from the code whether it is a fault. The open-world acceptance run (CLAUDE.md) is the proof that applies. I saw no evidence in these commits that it was run on this tree.

## 5. Not read
- human/fight.ts, human.ts, unmet.ts and the rest of human/* apart from judge.ts, stage.ts and the tests named.
- open/bot.ts, open/playtest.ts, open/pace.ts.
- revise/direct.ts beyond line 379, and confirm.ts.
- The other streams' changes merged in 468354c9..705d0455 (mechanics.ts, world.ts, solver and others).
- `sim.save()` contents.
- The vehicle code beyond the grep.
- apps/web.
- The pipeline's use of `human.line`.
- Nothing was run, as instructed.
