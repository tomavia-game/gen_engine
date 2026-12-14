# Review: stream "difficulty", hand-in eddf3e4c against a93d2e8e (verify, spec human/tuning, scripts)

Reader 1 of 2. Scope: packages/verify/src/dynamic (human/, open/human.ts, bot/brain/combat/dodge/shared/balance),
packages/verify/scripts, packages/verify/src/codes.ts, packages/spec/src/human.ts, packages/spec/src/tuning.ts,
packages/verify/README.md. Nothing was run; the "confirm" lines say what I would run.

Line numbers are in the hand-in (`git show eddf3e4c:<path>`).

---

## BLOCKER

### B1. A boss is reported `human.boss_hard` (an error) when the steering budget ran out, not when the fight was proven too hard. The verdict depends on how many bosses the game has
Files: `human/judge.ts:173`, `human/stage.ts:231`, `human/fight.ts:121-126`, `human/judge.ts:263`, `spec/src/tuning.ts` (`HUMAN_BOSS_SECONDS`).

What is wrong. Three changes in this hand-in work together:
1. `stage.ts:231`: each boss's purse is `min(HUMAN_BOSS_SECONDS=1200, fightSeconds / bossesLeft)`. With 4 bosses that is 750 simulated seconds. With 1 boss it is now 1200 (it was 3000).
2. `judge.ts:173`: with `stopWhenSame` (the regional stage always sets it), a steering round starts only if `purse.seconds >= cost`, where cost is what the last full measurement took. A full measurement is 3 seeds × up to 4 tries (average profile: `limit = min(6, 3+1)`) × fights of 60-140 s. That is 400-1500 s, so after the probe and one full measurement no round starts.
3. `fight.ts:121`: a seed's first attempt is no longer allowed on an empty purse.

The loop exits with `best.m` still "hard". The stage then issues `human.boss_hard` (error, `stage.ts:271-274`), which the pipeline treats as a failing game. Nothing tells "hard after a full search" apart from "hard because the purse ran out after the probe". `bossFloorIssue` returns null for "hard", and `unproven` is not set.

A fourth cause: `splitStep` (`judge.ts:263`) applies `hpMul = max(hpMul, HUMAN_ADDS.hpStep = 0.8)` without condition whenever the boss has any summon or arena enemy (`o.adds` = `hasAdds`). That happens even when the adds dealt almost none of the damage, and even when they are already at their floor. The docstring says "while the adds can still be softened", which the code does not check. The probe step (`judge.ts:154`), meant as one big step for a hopeless fight, is capped the same way.

Concrete case: the stored boss rush `a_boss_rush_against_the_four_seasons`, from the stream doc's own note on eddf3e4c. Solarch ends at "health x0.8 and damage x0.4, won on 33% of seeds, usual try 5". x0.8 is exactly `HUMAN_ADDS.hpStep` and x0.4 is exactly the lower clamp of one `step()`. So the result is one probe step, one full measurement, then no round, then an error. The same boss alone in a game would get 1200 s and possibly several rounds. A 1-2 boss game such as Bit Bounce now also gets 40% of the steering time it had before.

Why it matters: requirement (a) asks to "fail or re-tune". This fails without having re-tuned, and the result changes with the game's boss count, which is unrelated to the boss's difficulty.

Fix direction (for the author): when the search stops on the purse or the round limit before a multiplier reaches its floor, report "unproven" (or give the boss the budget it needs), not "hard". Gate `hpStep` on `sN >= HUMAN_ADDS.share` or `adds > floor`.

Confirm:
- `tsx packages/verify/scripts/human-table.ts <boss-rush result.json> --difficulty=standard` against the same run with `--fight=12000` (the script's own option). The verdicts should differ.
- Unit test: `steerHumanBoss` with a fake `measure` that returns losing chains and takes 400 s off the purse per call, with `purse = {seconds: 750}`. Expect `rounds === 0` and `result.verdict === "hard"`.

---

## MAJOR

### M1. `judgeBoss` returns "hard" on a subset of seeds when other seeds were cut. The cut seeds could have made it "ok"
File: `human/judge.ts:29-44`.

`fights = all.filter(f => !f.cut)`. Then "hard" is decided on the remaining fights only, and the "unproven" downgrade (line 44) is skipped for "hard". The comment says the cut seeds "only agree" with hard. That is false at the win-share threshold.

Case: 3 seeds, seed 3 cut with 0 attempts (now possible, see B1 point 3). Seeds 1 and 2 give one win and one loss, so wonShare = 0.5 < 0.66 and the verdict is "hard". If seed 3 had won, wonShare would be 2/3 = 0.667 ≥ 0.66 and the verdict "ok". The median of tries moves the same way.

The logic existed before. This hand-in makes it reachable much more often: first attempts are now cut, and purses are smaller.

Confirm: `judgeBoss("b", [win, lossChain, {cut:"purse", attempts:[]}], HUMAN_PASS.standard, 4).verdict` gives "hard".

### M2. `human.boss_unmet` is an error whenever the main run lost before reaching the win boss
File: `human/stage.ts:205-217` (severity at line 216: `need === "win" ? "error" : "warn"`, whatever `won` is).

The stage runs on a main run lost at a boss (`lostAtBoss`, line 166). In that case every later boss, the win boss included, is "unmet" only because the run stopped early. The game is not at fault. The stage still pushes an unfixed error, and no later step clears it, not even when the confirming whole playthrough (`stage.ts:290`) meets and beats that boss.

The injected fight also starts from the latest stage start the run recorded (`unmet.ts:47-49`), which is before the bosses in between. So the player lacks what those bosses give, and the fight is measured harder than the real one.

Case: the boss rush. The stream doc says it reports `human.boss_unmet` for Hiemal after the main run lost at boss 2. That alone fails the game.

Confirm: verify the boss rush result and list issues with severity error. Or write a fixture with two bosses where the mid bot loses at the first, then check `human.boss_unmet` severity. `unmet.test.ts` only covers a won main run.

### M3. Shop "need" check: the ordinary save-up-then-buy loop is an error, and the price is cut to a share of the purse at the first moment of need
File: `human/shops.ts:78-112`, with `bot.ts noteWant` and `brain.ts:278`.

`held` is what was in hand the first time the plan went to the shop for the item. That is normally before any saving. If `price > held` the code reports `human.shop_unaffordable` (error, fixed) and sets the price to `floor(held * need)`.

Cases:
- Key at 50, the profile holds 5 when it first needs it, then earns 50. A standard game gets the price cut to 4.
- Held 1 gives target 0, so the start purse is set to the full price. Held 2 gives a price of 1. The fix is not monotonic in `held`.

The test (`shops.test.ts:52`) records this behaviour: held 10, price 11 gives price 8 at standard.

The prices also come from a single playthrough on one seed. That playthrough is itself gated by the clock (see N1).

Confirm: `shopPriceIssues(keyInShop(50), keyWallet(5), {difficulty:"standard", fix:true, won:true, who:"t"})`; then `fen(s).shop` shows 4.

### M4. Open worlds: when the purse empties, seeds are dropped silently, and the verdict rests on 1 seed with no "unproven"
File: `open/human.ts:335-341` (the `measure` closure), `open/human.ts:76` (`humanOpenFight`).

`if (j > 0 && (purse.seconds <= 0 || ...)) break;` skips the remaining seeds without marking any chain cut. `judgeBoss` then judges whatever was played. One seed that won at the first try gives "ok", or "trivial" if little health was lost. One lost seed gives a `human.boss_hard` error.

`HUMAN_OPEN.fightSeconds` is 1000 for all bosses of an open world, so a game with 3 bosses gives 333 s each. The probe plus one seed's chain at a 180 s cap can use that up.

`humanOpenFight` still lets a seed's first attempt start on an empty purse (`i > 0 &&`), which is not the regional rule this hand-in introduced. The reported `seeds` (`measured`) does show the lower count, but the verdict and the error do not.

Confirm: `openHumanPass` on `open_saltmarrow` with `fightSeconds: 150` and `seeds: 3` (as in `open/human.test.ts`), then compare `bosses[0].judged` with 3. The existing test uses `seeds: 2` with that purse, so it may already judge on 1.

### M5. `human.boss_floor_hard` (error) when only the adds reached their floor, or when the search was cut by rounds or purse
File: `human/judge.ts:222` (`atFloor`), `human/stage.ts:74-90, 281`.

`atFloor` is true when `best.adds <= HUMAN_ADDS.floor` alone, even though the boss's own hp and damage may still be far from `HUMAN_STEER` (for example x1 and x1). The steering may simply have run out of rounds or purse right after moving the adds.

`bossFloorIssue` then writes "too hard … with its multipliers at their floor … Multipliers cannot ease it further". That is a false claim. It is an error, and line 281 also turns the verdict into "hard".

A second path: the bisection at `judge.ts:194` can choose the same `dmg` twice. The repeated measurement then has an identical signature, so `stalled` is set and `floor` becomes true while no multiplier is at a floor.

I am not sure how often each path happens. The first one is visible in the Tick Tock Climb relaxed test, which expects `floor_hard`, and I could not check whether the boss's own damage was at 0.1 there.

Confirm: in `tough.test.ts` "as written, is refused at relaxed", print `report.balance['brass_owl.hp'/'damage'/'minions']` next to the floor issue.

---

## MINOR

### m1. `human.boss_trivial` can fire, but rarely, and never for the case in the brief (question 6)
File: `human/judge.ts:40-41`; `spec/src/tuning.ts` (HUMAN_PASS).

The verdict is "trivial" when (a) `tries < pass.tries[0]` or (b) every judged seed won at the first try with mean `hpLostPct` under `trivialHpLost` (relaxed 10, standard 20, tough 35).
- (a) can never be true. `tries[0]` is 1 at every difficulty, and the median try is at least 1.
- (b) is the only path.

A boss the standard profile beats at the first try on every seed "with little health left" has a high `hpLostPct`, so it is never trivial. `hpLostPct` counts all damage taken, healed damage included, so a profile that heals scores even further from trivial.

`firstTry` has no upper end at standard and relaxed (`[0.3, 1]`, `[0.6, 1]`), so `leanDir` can never be +1 there. Such a fight is "ok" with `miss` near 0. It is neither steered harder nor warned about.

Only tough (`firstTry[1] = 0.4`) steers a first-try boss harder. Even there it stays "ok": the acceptance test and its comment on cannery-row record exactly that.

After steering, the trivial result survives only if every round stayed trivial (raising damage to x4 and health to x6) or the purse ran out. That can happen, but no stage-level test makes `human.boss_trivial` appear.

This is documented as intended in tuning.ts. Requirement (b) is therefore met only for "almost no health lost", not for "always won at once".

### m2. Removed check: open-world steering harder no longer has to fall to the mid bot
File: `open/human.ts` (removed `measureOpenFight(...).won` before keeping a "trivial" step).

Before: a boss made harder for the profile had to be beaten by the mid bot, which had proved the missions. Now the profile's own wins at the new numbers are the only proof. The open-world rule "a world ships only when the bots proved it" now rests on a measurement from the boss's saved start, not on the mission run.

Steering harder also happens more often now: a tough game that leans easy is steered too (the cannery-row comment speaks of a raise to x0.91).

The `worse()` guard is removed as well, replaced by best-of-`miss`. There is no replacement test for steering direction: "softens a boss nobody beats" and "hardens a trivial boss" were deleted, and no test calls `steerHumanBoss` directly.

### m3. Open-world human pass is now on by default
File: `open/stage.ts:53`, `spec/src/human.ts:221-224`.

`HumanOptions.open` changed from opt-in to opt-out. Re-verifying a stored open world with no options now runs the pass and can add `human.boss_hard` errors. The JSON contract is untouched, but the behaviour of re-verifying a stored game changes. This is deliberate and documented; it is called out because of rule 4.

### m4. README and comments do not match the code
- `README.md:72` still names `attemptsFor`, `judgeOpenBoss`, `steerStep` and "a harder boss is kept only when the mid bot still wins it". All are removed.
- It calls `human.boss_unmeasured` an error, and so does the comment at `open/human.ts:275`, while `codes.ts:262` has severity `warn`. `open/human.test.ts` asserts `["warn"]`.

With `warn`, a boss nobody measured (clock cut, or a pipeline `clockMs` that is too small) ships as "unproven" with only a warning. Whether the pipeline refuses "unproven" is the other reader's part.

### m5. Waves easing changes a boss arena's enemies after the boss was measured and steered
File: `human/stage.ts:359-366`, `waves.ts:55-68`.

Region easing skips boss regions (`reg.boss`), but waves easing does not. In a waves arena (often the boss's adds, as waves.ts itself says), `<enemy>.damage` is lowered after `applyBoss` set the adds' multiplier. The boss result written in the report no longer matches the numbers that ship. The run is marked unproven, so the effect is limited.

### m6. `HUMAN_ADDS.floor` is applied relative to the earlier value, not as an absolute floor
File: `adds.ts:39-49`, `stage.ts:95`.

`withAdds` multiplies the existing `<enemy>.damage` by the relative `adds`, and the floor test (`judge.ts:222`) checks the relative value. If an arena enemy's damage is already 0.5, the floor of 0.25 lets it reach 0.125, below `REGION_FLOOR` (0.35). This contradicts tuning.ts, which calls it the "Lowest multiplier on the adds' damage".

### m7. Reading under danger is mostly dropped, and the tally over-reports it
File: `human/human.ts:289-290`.

Owed reading is capped to 3 s under danger and paid off at 0.5 s per s. The regional bot counts any present boss as danger. `tally.readSeconds` still adds the full amount in `pause()`, so the report overstates reading.

The new behaviour makes the person faster than before, so `human.over_budget` and `human.timer_tight` fire less. It is a model change with a test (`human.test.ts:481-505`). Noted because it weakens two existing checks.

---

## NOTE

- N1 (clock dependence, partly old). `stage.ts:312`: the whole playthrough by the profile runs only if `performance.now() + main.run.ms*timeFactor*2.5 <= hardEnd`. `main.run.ms` is wall-clock time, and `hardEnd` is `min(20×budget, clockMs)`, where `clockMs` comes from the job deadline in pipeline/repair.ts. The gate itself is old. This hand-in hangs more spec edits on it: shop price cuts and start purses (`ctx.spec = fixed`) and waves easing. The returned spec therefore differs between a fast and a slow or late job. Also, `open/human.ts:395` discards a fully steered boss when the clock has passed (it becomes `unmeasured`), whereas the regional stage keeps an "ok" result. Both happen only at 8× or 20× the nominal budget.
- N2. Dead clause `tries < pass.tries[0]` in `judge.ts:41` (see m1).
- N3. `dodge.ts:96-120`: the person's dodges are now limited to "instinct" plans (away, aside, jump, stand; no dash, nothing towards the foe) unless learned or tried, with a 12% chance per dodge. The learning key is `combat.target.ref` or `""`, so in fights with adds what is learned against a minion does not carry to the boss, and with no target all foes share one key. No unit test covers `knowsDodge`, `learnDodge` or `DODGE_TRY`.
- N4. `open/human.acceptance.test.ts`: the cannery-row comment says "the tie in steerHumanBoss keeps x0.32". But the tie rule at `judge.ts:215` keeps the later measurement. `study-proof.test.ts` #51 says the damage rises above 0.32 on the same fixture. Both tests assert only `>= 0.32` or `> 0.32`, so they cannot catch the disagreement.

---

## Removed or weakened checks (question 5)

| Removed or weakened | Covered before by | Covered now by |
|---|---|---|
| `bitbounce.test.ts` "as shipped, fails the standard profile" (verdict hard, wonShare < winShare) | that test | Nothing asserts that the shipped Bit Bounce fails any more. Now "shipped is longer, fewer first-try wins". The stream's own acceptance item ("must fail before the fix") is no longer tested. The reason given is the sim's fairness floors (another reader's part). `tough.test.ts` relaxed `floor_hard` is the only real-boss test with a hard verdict. |
| `bitbounce.test.ts` checkBossFight shipped `pass === false` | that test | Only "written tries <= shipped tries" |
| `bitbounce.test.ts` per-difficulty verdicts (relaxed not hard, standard and tough hard) | that test | Ordering with `>=` on firstTryShare and tries, plus one strict inequality |
| `fight.test.ts` newcomer-practised gap > 20, newcomer wins ≤ 1 | that test | Gap > 15 on shipped, > 0 otherwise; wins < all seeds |
| `tough.test.ts` re-verified tough boss: verdict ok, firstTry ≤ 0.4, tries ≥ 2, damage > 2× shipped | that test | Only win share, `addsShare > 0`, a floor issue present, damage > shipped |
| Open `judgeOpenBoss` / `steerStep` / `attemptsFor` unit tests | open/human.test.ts | One `judgeBoss` tough case and `settled`. Steering direction is not tested anywhere. |
| Open mid-bot check on harder steering (`measureOpenFight`) | open/human.ts | Nothing (m2) |
| Open `human.over_budget` on wall-clock ms | open/human.ts | Nothing. Removing it is right, since it depended on the clock. |
| `budget.test.ts` "one try" line | that test | Kept, but the fixture got `wonShare: 0.33` added to avoid the new "usually beat" wording. Fine. |

## Tests for new behaviour (question 7)

Untested:
- the budget gate `purse >= cost`
- `HUMAN_BOSS_SECONDS`
- a "hard" verdict from cut chains
- `human.boss_trivial` at stage level
- `bossFloorIssue` and `stalled` from `stopWhenSame`
- `boss_unmet` after a lost run
- dodge learning
- `Wallet.earned` and `noteWant` in a real run (shops are tested through synthetic wallets, plus one verify run)
- wave recording in `bot.ts`, except through one verify run in waves.test

`human.test.ts:525` is a tautology: `"... (3 so far).".replace(" (3 so far)", "")` is the first string again.

Re-recorded numbers: open acceptance timing (`overBudget` replaced by `abortFactor`). `human.test.ts:323-326` was changed to the new OWED arithmetic.

## Scripts (question 8)

`plain-fight.ts`, `cannery-row.ts`, `econ-probe.ts`, `open-human.ts`, `human-table.ts`: none writes files. All only print to stdout.

Their output includes wall-clock ms columns (`passMs`, `playtestMs`, `verifyMs`, `ms`). Those columns differ between machines. The verdict and multiplier columns come from simulated budgets, except where the clock aborts (N1).

`plain-fight.ts` reads `docs/study/2026-12-14/bundles/pumpkin-watch.json` through a relative URL, so it fails on a tree without `docs/study`. `open-human.ts` now also accepts a file path argument.

## Contract (question 4)

`HumanBossResult.addsShare?` and `from?` are optional and additive. The new FAIR, HUMAN_ADDS, HUMAN_STEER, HUMAN_SHOP, HUMAN_WAVES and HUMAN_BOSS_SECONDS are additive constants. Removed `HUMAN_OPEN` keys (`overBudget`, `bossShare`, `minBossMs`, `minReplayMs`, `steer.*` except `rounds`) are code constants, not stored data, and nothing else in the hand-in still uses them (only the stale README). `HumanOptions.open` changed its default (m3). `REVISION_BALANCE.hp/damage` still duplicates `HUMAN_STEER` values rather than reading them; harmless.

## Fairness floors (question 3)

The verify side writes only `<boss>.hp` (clamped 0.15..6), `<boss>.damage` (0.1..4), `<boss>.minions` (relative ≥ 0.25, see m6) and `<enemy>.damage`. None of these reaches telegraph time, projectile speed, recovery or minion count, so this part has no path past `FAIR`. The new `FAIR.side*` constants are enforced in the sim (other reader).

## Determinism (question 2)

There is no `Math.random` and no `Date` in the new verify code. The Human, dodge and plain code draw from `BotRng` or `human.rng`. Budgets are in simulated seconds. The remaining clock reads are aborts only (`stage.ts:186, 222, 312`; `judge.ts:166, 173, 204`; `fight.ts:117`; `open/human.ts:323, 336, 395, 466`). Of these, only the playthrough gate at `stage.ts:312` and the job-deadline `clockMs` can change the result short of a 20× slowdown (N1).

---

## Read and found sound

- `packages/verify/src/dynamic/human/split.ts`
- `human/adds.ts` (apart from m6)
- `human/unmet.ts` (apart from how stage.ts uses it, M2)
- `human/waves.ts` (apart from m5)
- `human/fight.ts` (apart from B1 point 3)
- `human/human.ts` diff (apart from m7)
- `dynamic/brain.ts`, `dynamic/shared.ts`, `dynamic/balance.ts` diffs
- `dynamic/open/pace.ts`, `dynamic/open/stage.ts` (apart from m3), `dynamic/open/bot.ts` diffs
- `dynamic/combat.ts` diff (the plain path is off by default and only taken with `human.plain`)
- `packages/spec/src/human.ts` diff
- `packages/verify/src/codes.ts` diff (apart from the severity mismatch in m4)
- `scripts/human-table.ts`, `scripts/open-human.ts`, `scripts/cannery-row.ts` diffs

## Not read

- `human/plain.ts` (294 lines) and `plain.test.ts`: skimmed for clock and random use only. Off by default and not in the verdict.
- `scripts/econ-probe.ts`: skimmed (prints only).
- `human/waves.test.ts`, `split.test.ts` (top part), `human.acceptance.test.ts` (first test): partly read.
- The study fixture JSON files (data).
- The `bot.ts` wave bookkeeping was read, but not checked against the sim's `wave` event semantics (when "start" and "cleared" fire after a death).
