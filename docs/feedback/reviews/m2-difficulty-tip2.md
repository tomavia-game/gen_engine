# Review: stream G (difficulty), candidate 49173a4b, the commits since the third review

An independent reader's report (read-only, nothing run), filed by the lead on 2026-12-14. The lead checked the four majors in the code before ruling: all four hold as described (`verify/src/dynamic/human/judge.ts` `nextUp`, which leaves an "idle" cut on the earlier hard measurement; `human/stage.ts` `easeAfterLoss`, whose else branch covers a re-measure that came out hard; `open/human.ts`, where `unmeasured()` returns before the eased numbers are written, and the four sentences of its line and issues). Rulings sent to the stream at 22:38 UTC, as five musts before the push to `main`: numbers a complete measurement found too hard never ship after any cut (the next easier step ships, said as not tested, with the true reason and the cut round's count); the open-world pass keeps to "an unmeasured boss ships no harder than written, keeping what the search eased", eases once and not twice, and quotes measured numbers as measured; `easeAfterLoss` never ships numbers its own re-measure found too hard and says what happened; the four open-world sentences say only what was run; every "not proven" exit is capped at as written on both axes. Tests that fail without the fix are owed for G1 b, c, d and G2. The candidate was merged into the integration branch before those fixes, so the streams that settle against it could go on; the fixes come as small commits in three files of the stream's own. Wording that is not false, the idle rule for an awake boss never hurt, the open replay's clock and the regional stage's aborted search labelled "ok" are on the list after round C.

The reader's report follows unchanged.

---

# Review: stream G (difficulty) hand-in 49173a4b against the lead's MUST list

Read-only review. Line numbers are at 49173a4b unless another commit is named. Base: the earlier review of d71727e0 (`bc0b313c:docs/feedback/reviews/m2-difficulty-tip.md`) and the stream's 31 non-merge commits since d71727e0.

## 1. MUST items

| Item | Verdict | Where (49173a4b) | Test, and whether it exercises the faulty case |
|---|---|---|---|
| G1 (a) cut search, only too-hard measurements | partly | judge.ts:388-407 (`nextUp`), stage.ts:382-410 | purse.test.ts "ships the next easier step" exercises the purse cut (fails without f3ca9d32). The "idle" and "stall" cuts are excluded, see M1. |
| G1 (b) clock-unmeasured boss no harder than written | partly | stage.ts:316-335, 387-395 | clockcut.test.ts uses `clockMs: 0`. With the human stage on, the balance stage writes no boss keys (balance.ts:215 `noBosses`), so `metastable.hp` is already absent and the test passes without a2e5806c. Nothing tests "keep what the search eased". The open-world pass does not apply the rule (M2). |
| G1 (c) never-measured boss takes the easier of the two | partly | stage.ts:329-330, 389-390, 166 | No test. In builds `balance0` has no boss keys (noBosses), and `verifyKeeping` still has no caller, so `firstEased` cannot be reached today. |
| G1 (d) boss the playthrough lost to is eased and re-measured | partly | stage.ts:500-534, 651 | No test (a grep for easeAfterLoss, "whole playthrough lost" and firstEased in *.test.ts finds nothing). Also a new fault (M3). |
| G2 steering loop left on the deadline counts as aborted | partly (the code is fixed) | judge.ts:277-283 | steer.test.ts "a search the clock leaves" sets the deadline to 0 inside the first measurement. The existing check at judge.ts:251 catches that before the loop, so the test passes without fa419d07's loop change. The faulty case (the deadline passes between the check at line 343 and the loop head) is not exercised. |
| G3 removed HUMAN_OPEN names / job clock | fixed (with notes) | open/human.ts:312-317, 373, 418; open/stage.ts:55-59 | human.cut.test.ts "stops at the job's clock" (hardEnd in the past, so steer is never called). It fails without 5dd2e588: exercised. A `git grep` at 49173a4b over packages/, apps/, evals/ and scripts/ for overBudget, bossShare, minBossMs, minReplayMs, hardDamage, trivialDamage, secondsAt, `steer.seeds/hp/damage`, `HUMAN_OPEN[` and destructuring found no reader. `hpStep` hits are all `HUMAN_ADDS.hpStep`, a different table. tuning.ts is unchanged in d71727e0..49173a4b. |
| G4 Bit Bounce pins the as-shipped fight | partly | bitbounce.test.ts:66-85 | See below. |
| G5 republish keeps bias and never ships harder (R1) | fixed (with gaps in the tests) | rebalance.ts:100-158 | rebalance.refuse.test.ts:103-156 and rebalance.test.ts:20-22, 45-49 cover boss hp/damage rising, mixed keys, bias divided out and put back, harder and easier difficulty. Not tested: a key absent from published and above 1 in fresh, an enemy or region key that rises, a changed boss id, an open world. |
| G6 creator line | partly | stage.ts:163-223, open/human.ts:598-616 | See section 2 (M4, m3-m7). |
| G7 held boss / idle try / adds share | held: fixed. idle: partly. adds share: partly | bot.ts:441-448 (stream L) / fight.ts:105-118, 141-146 / judge.ts:203-204, stage.ts:80-84 | held-boss.test.ts and arena.test.ts exercise the held boss end to end. The idle rule is tested only with mocked idle chains (steer.test.ts:99-110); `humanAttempt`'s detection is reached only by arena.test.ts and unmet.test.ts, and unmet.test.ts was loosened to accept either outcome. Adds share: split.test.ts:64-67 tests only the `unseen` flag of `splitStep`. Nothing tests the `summonsFrom` filtering in `step()`. |
| G8 callers of the open pass | see section 3 | | |
| G9 fake / mock / real line | partly | fake.ts:88-100, mockApi.ts:272-277 | See section 3. |

**G4: what the test asserts.**
- At the fixture's constant v1 multipliers (hp x3.76, damage x0.5) the as-shipped fight is `verdict "ok"`, won on 3 of 3 seeds, usual try 2, winning attempt longer than 1.8 x the as-written fight.
- As written: `ok`, try 1.
- After a fresh verify, the only bound on the new multipliers is `hp < 2` with verdict ok.
- So it fails when the sim or the human model changes that measurement. It does not fail when the multipliers a fresh verify ships change.
- It now asserts that the published Bit Bounce passes the standard profile, the opposite of the stream's original acceptance item. That is deliberate (the comment explains why) but worth the lead's notice.

## 2. Findings

### MAJOR

**M1. A cut search that measured only "too hard" still ships those numbers when the cut is "idle" (and, in principle, "stall").** judge.ts:384-391, stage.ts:401-410, 426. Confidence: high on the code, medium on how often it happens.
- `nextUp` requires `cut === "purse" | "rounds"` or `aborted`. For `cut === "idle"`, `best` is the earlier complete hard measurement:
  - the round whose fights had an idle chain breaks at judge.ts:350-352 before `best` or `last` update;
  - `measuredHard` is set and `untested` is not;
  - stage.ts:401-410 reports it, and `applyBoss` (stage.ts:426) writes the numbers a complete measurement found too hard.
- Scenario: round 0 at x1/x1 is complete and hard. The eased round 1 has one seed whose try ends on the cap with the boss unhurt and no fall (a shield the profile cannot break once the damage is low). Result: verdict unproven, but the hard x1/x1 numbers ship.
- The message also says "on 0 seeds a try ran out of time", because `idle` is counted over `best.fights` (judge.ts:385), not over the round that was cut.
- If round 0 itself has an idle seed (judge.ts:276) with the rest hard, the as-written or probe-stepped numbers ship the same way.
- The open pass is not affected: its `easeAfterCut` runs on `measuredHard` whatever the cut.

**M2. In the open-world pass a boss the clock cuts keeps the mid-bot numbers; G1(b)/(c) were not carried over.** open/human.ts:368-373, 418-420. Confidence: high.
- `unmeasured()` writes nothing.
- A search aborted after it had measured the boss too hard and eased it returns at line 418, discarding the eased numbers. The boss ships at `a.balance`, the open auto-balance, which the stream's doc says is far too hard for a person and which can exceed x1 (steerBoss raises fights that are too easy for the mid bot; I did not trace how far).
- The issue says "unmeasured" (a warning), so it is disclosed. But "no harder than written, keeping what the search eased" does not hold for open worlds.

**M3. easeAfterLoss ships numbers its own re-measure just found too hard, and the creator is told "we ran out of time to test that version".** stage.ts:516-533, 168. Confidence: high on the code; how often the re-measure comes out hard is unknown.
- Scenario: the playthrough loses at X; X's damage goes from x1 to x0.7; the re-measure (time and purse allowed) returns `verdict "hard"`.
- The else branch (stage.ts:529-533) marks it unproven, pushes it to `easedUntested`, and leaves the measured-hard x0.7 in `balance`.
- The line then claims it was not tested for lack of time.
- Under G1 a too-hard measurement should lead to the next easier step, or at least the true sentence.

**M4. Open-world lines and issues make claims that are not true of what was run.** Confidence: high.
- open/human.ts:614: with no bosses and no timers the line is "...our test player, ..., finished every mission". The test player played no mission: missions are estimated from the mid bot's runs, and at most one is replayed.
- open/human.ts:480: "...ran out of time on "T" when it was replayed with a person at the controls". No person was at the controls: this is exactly the claim about people that G6 forbids.
- open/human.ts:605: "had no time to fight X" is used for every unproven last boss, including one fought, measured too hard and eased (the issue at line 435 says the opposite).
- open/human.ts:607: a last boss with verdict "hard" and wonShare > 0 reads "beat X on try N".

### MINOR

**m1. The open pass eases twice after a purse or rounds cut.** open/human.ts:412 with judge.ts:391-406. Confidence: high.
- `steerHumanBoss` already returns the next easier step (`untested`, with `measuredHard` also set). `easeAfterCut` then takes another x0.7.
- Example: last hard at damage 0.6. judge gives at most 0.42; the open pass ships 0.29, never measured.
- The issue text "At health x{steeredOut.hp} and damage x{steeredOut.damage} it won N%" (line 435) quotes the untested numbers as the measured ones.
- human.cut.test.ts mocks a steer result without `untested`, so it does not see this.

**m2. "Not proven" exits are not capped at as written on the health axis.** judge.ts:194, 243, 399; stage.ts:382-383, 416-426. Confidence: medium.
- A hard probe on a very short loss (for example a fall at 3 s with the boss at 85%) gives `hpMul = clamp(targetT/T)` up to 2.5. The probe step raises hp while it cuts damage.
- If the following measurement is cut by the purse (verdict unproven, not measuredHard), `applyBoss` ships hp x2.5.
- `nextUp` caps hp only at `last.hp`, and the `aborted && untested` branch (stage.ts:382) skips `noHarderThanWritten`.

**m3. A duplicated clause in the regional line.** stage.ts:205, 215-216. Confidence: high.
- Scenario: bosses [X ok, Y partly tested]; the playthrough is skipped for time (`unfinished = "skipped"`).
- Result: "...beat X on the second try in a test fight and the whole game was not played through for lack of time, but Y was not fully tested for lack of time, and the whole game was not played through."
- budget.test.ts has no case with skipped plus a partly tested boss.

**m4. Unplain or wrong reasons in the regional line.**
- stage.ts:166: "; X eased from the first playthrough." A creator cannot know what "the first playthrough" means, and it is unreachable today (G1 c).
- stage.ts:214: an unproven boss from an "idle" cut is "not fully tested for lack of time", but time was not the reason.
- stage.ts:216 and 222: with a lost playthrough and a partly tested boss there are two "but"s.
- stage.ts:220-221: after easeAfterLoss gives "ok", `eased: true` produces "made easier than written, because that player could not beat it as written". The person lost at the steered numbers, not as written, and the eased numbers can still be above x1 in a tough game.

**m5. The open-pass message after an "idle" cut gives the wrong cause.** open/human.ts:435-436: "the budget of simulated fighting time ... ended the search".

**m6. The idle rule also covers an awake boss the player never hurt for the whole cap.** fight.ts:117 `(!awake || left >= 100)`; the same in open/human.ts `humanOpenAttempt`. Confidence: medium.
- A fight the test player survives but cannot scratch for 2 x seconds[1] (a shield it cannot break) is called "never fought". The boss is unproven, not hard, and steering stops (judge.ts:276).
- In a regional game whose main run was won, this ships with an info-level issue.

**m7. The open replay is not bounded by the clock.** open/human.ts:460-463. It starts only before the deadline, but `playMission` takes no deadline, so the pass can overrun the job clock by one replay. The bound is simulated (replaySeconds 180 x the profile's timeFactor). The skip message says "the clock's outer limit had passed" even when the job clock ended it (line 484).

**m8. neverHarder assumes lower is easier for every key.** rebalance.ts:120-141. `<weapon>.damage` and `player.damage` (sim/src/stats.ts:107) are the other way round. Verify does not write them today, so this is latent. Also latent: a removed or renamed boss leaves an orphan key that is "kept".

**m9. The test player and wording drift between the three line builders (G9).**
- Fake (fake.ts:99-100) matches the real regional won shape exactly: "...: our test player (X skill), <note>, beat B on the Nth try and finished in about M minutes." / "...: our test player (X skill), <note>, finished in about M minutes."
- The web mock (mockApi.ts:277) differs: it drops "and finished in about M minutes", and with no boss says "finished it.", a phrase the real code never produces.
- Neither stand-in reproduces the open-world line ("on try N", "seconds to spare on the tightest timer", "finished every mission"). Fake uses the regional shape for open specs.
- The real regional line can run past 280 characters and to two or three sentences (stage.ts:168, 221). difficulty-flow.mjs:106-107 runs only against the stand-ins.

### Read and found sound

- **G3 determinism of the open pass.** Every clock read in open/human.ts ends as "unmeasured" (lines 373 and 418, also for an aborted search) or "no replay" (line 460). No clock-chosen multiplier is presented as measured. The purse, seeds, `settled` and rounds are simulated.
  - The regional stage, as before d71727e0, keeps an aborted search's last in-window measurement (stage.ts:384-386). That number depends on the clock, is labelled "ok", and only an info issue says the clock cut it.
  - Outside the stream's changes: the open mid-bot auto-balance stops on a wall-clock deadline (open/balance.ts:129 into balance.ts:124), so the base the human pass starts from can differ by machine speed. I did not establish how much.
- **G8 callers.**
  - Named by the stream and confirmed: repair.ts:175-180 `verifyFull` (fullVerifyOptions), revise/direct.ts:349 and 359, rebalance.ts:82 (server/republish.ts:116 to `reverify`), scripts/study/inspect.ts.
  - Missed by the stream, all without a clock (the pass then stops at its own 200 s outer limit): packages/evals/src/suites/elements/index.ts:149 (full `runVerify`), pipeline/scripts/elements.ts:393, replay.ts:117, ladder-debug.ts:28 and 33, and the verify scripts acceptance.ts, econ-probe.ts, human-cost.ts and human-table.ts on any open spec.
  - Not affected: revise/confirm.ts (its own stages), open.acceptance (it calls `openPlaytests` directly), packages/telemetry (no full verify outside tests; I did not read its tests).
  - On a republish the open pass's steered numbers enter `report.balance`, and R1 (`neverHarder`) applies to every key, open worlds included. `rebalanceBundle` refuses a human "hard".
- **bot.ts merge.** `git diff 256ff435 49173a4b -- packages/verify/src/dynamic/bot.ts` shows only this stream's additions (onEvents, deadline/clockCut, wallet earned/want marks, waves, moment.work, readGuide). Stream L's held-boss `bossPhase` start (bot.ts:441-448) is identical to 256ff435's. This stream's own wake (86bf5c44) was reverted (b2ad70cb).
- **Contract.** packages/spec delta d71727e0..49173a4b: human.ts adds `TEST_PLAYER` and `TEST_PLAYER_NOTE` (additive); tuning.ts is unchanged. The removed HUMAN_OPEN keys predate d71727e0 and have no reader.
- **Stored games.** No change in the 31 commits touches packages/sim or packages/worldgen. The only sim delta, shield_phase.ts `guideDirty`, comes from the regional merge. What changed is verification and the line text of new or republished bundles, plus R1, which only lowers numbers. Published `human.line` stays as stored.
- **Repository rules.** No `Math.random` or clock read was added to sim or worldgen. No raw numbers in prompts or schemas. No names of existing games in text. No secrets.
- **R1/A8 logic.** rebalance.ts:120-158 is a per-key minimum over the union of keys (absent = x1), so new, region and enemy keys are covered. The global key times the per-id key stays monotone. Bias is divided out, compared, and put back; `bias.*` keys are carried. Harder-asked skips R1 by design.
- **f3ca9d32 for purse and rounds cuts** (judge.ts:391-407) and fa419d07's loop-head check (judge.ts:277-283) are correct as written.

## 3. What I did not read

- human/{human,dodge,plain,waves,shops,adds,unmet,check,calibrate}.ts.
- open/{bot,pace,playtest}.ts.
- open/balance.ts beyond the lines cited.
- verify/scripts/verdict-table.ts and open-races.ts (only grepped for Math.random and Date.now).
- The stream docs.
- repair.ts changes from other streams.
- revise/direct.ts beyond the verify calls.
- server/republish.ts beyond line 116.
- Tests other than those named.
- Whether any real job reaches m2 or M1 (not run, as instructed).
