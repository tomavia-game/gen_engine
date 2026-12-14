# Review: stream G (difficulty), Milestone 2, head d71727e0

Read only. Scope: the stream's 81 non-merge commits, net diff c7aadbbf..d71727e0. Line numbers are at d71727e0.

## What "the average player can finish it" means in code

- Profile per difficulty: relaxed = newcomer, standard = average, tough = practised (`PROFILE_FOR`, `HUMAN` in packages/spec/src/tuning.ts:229-248).
- Each boss is fought from the main run's situation at the boss, always at 100% health (`fight.ts:81` `hpPct: 100`). It is fought as a chain of attempts by one `Human`, so learning carries over. There are 3 bot seeds (`HUMAN_SEEDS`), each `main.seed*31+i`, and the same 3 seeds are used in every steering round.
- Attempts measured: `triesToMeasure = min(bossTries, tries[1]+1)`, which gives relaxed 3, standard 4, tough 6 (judge.ts:24). A chain stops early after two attempts that each leave the boss above 40% (`hopeless`).
- The bar (`judgeBoss`, judge.ts:27-59, with `HUMAN_PASS`, tuning.ts:264-268): at least 2 of 3 seeds won within the limit (`winShare` 0.66), the median winning try is at most `tries[1]` (relaxed 2, standard 3, tough 5), and the median winning attempt is at most 1.5 x `seconds[1]`. A death ends an attempt.
- "Trivial" means every seed won at the first try with little health lost. That is only a warning.
- The first-try range (relaxed >= 60%, standard >= 30%, tough <= 40%) steers the numbers. It decides the verdict only at the floors (`human.boss_floor_hard`).
- The three difficulties differ in three ways:
  - in the PROFILE (who plays);
  - in the BAR (`HUMAN_PASS`);
  - in the GAME (`DIFFICULTY_SETTING` multipliers, then steering of `<boss>.hp`, `<boss>.damage`, `<boss>.minions` and arena `<enemy>.damage`).
- This is coherent: relaxed is tuned so that a weaker player wins sooner. From the same request, a relaxed game should come out no harder than a standard one.

## Findings

### MAJOR 1: The ship rule never reads the human verdict. Every "not proven" path publishes, including a boss that was measured too hard.

- `verdict()` (packages/pipeline/src/stages/fixes.ts:45-50) and `openVerdict()` (open-ladder.ts:57-63) ship on "no blocking errors and the mid bot won". `report.human.verdict` is never consulted. A grep of pipeline/server for `human?.verdict` finds only reference cards and logs.
- So the following all publish:
  1. **A boss measured too hard whose search ran out.** judge.ts:352-367: a result still "hard" above the floors, with `cut` set to "purse", "rounds" or "stall", becomes `verdict: "unproven"` with `measuredHard: true`. stage.ts:342-349 then emits `human.unproven`, which is severity **info** (codes.ts:287). applyBoss (stage.ts:360) writes the partly eased numbers, and the game ships. This is the deliberate "too hard is a proof" choice of b1f86590 (review B1).
     - Regional games with 3 or more bosses get no purse extension in practice. With 4 bosses, `extend()` at stage.ts:319 is 4800 - 1200 - min(3600, 3x1200) = 0. One measurement of a hard fight costs about 3 seeds x 2-4 attempts x 30-60 s, so 1200 s buys 2-3 rounds.
     - Open worlds have no extension at all: 1000 s for every boss together (`HUMAN_OPEN.fightSeconds`). They start from the mid-bot balance, which the stream's own table says is "far" too hard for a person (doc: "A person needs the bosses at roughly half the mid bot's health multiplier").
  2. **The clock ran out.** `human.boss_unmeasured` is **warn** (codes.ts:269), and both ladders exclude it from repair on purpose (open-ladder.ts:81-87). In the regional stage an aborted steering search returns *before* `applyBoss` (stage.ts:331-337), and the balance stage left bosses alone when the human stage is on (balance.ts:287 `noBosses: humanOn(ctx)`). So the boss ships at its **as-written numbers**, even if the stage had already measured it hard and eased it partway. The doc says both fixture bosses lose every seed at multiplier 1.
     - The clock is `max(8 s, remaining + half grace)` counted from the start of verify (verify-options.ts:24-27). On late ladder runs the human stage therefore gets about 8 s minus playtest time. The stream's own measured worst case is 28.7 s.
     - This also contradicts the stated rationale ("what ships must not depend on machine load"): whether the boss is steered at all now depends on the clock.
  3. **The profile's own whole playthrough lost at a boss.** `human.stuck` is a warning (stage.ts:539-544). The doc (line 531) recommended returning it to the ladder's boss rung in Milestone 2. That was not done.
  4. **Regions or waves found too hard.** They are eased once and never replayed (stage.ts:481-516; the verdict is "unproven").
- What the creator is told: the line names "not fully tested for lack of time" (stage.ts:178-181), so the result is disclosed, not hidden. Still, the owner's requirement was a proof, and path 1 is exactly the Bit Bounce shape: the evidence says too hard, and it publishes.
- Suggested fix: fail or ladder on `measuredHard`, and on a lost person playthrough at a boss whose fights leaned hard. Alternatively, give the purse extension to multi-boss and open worlds.

### MAJOR 2: The profile is still a forward-simulating planner, and the stream's own real-player evidence contradicts its verdict on Bit Bounce.

- What is modelled, all seeded through `BotRng` (`Human` in human.ts:105). There is no `Math.random` or clock in the model; `performance.now` is used only for deadlines.
  - Reaction time with a skewed spread, plus an unfamiliarity term (human.ts:162-167).
  - The chance of noticing a warning grows with sightings (`see`/`familiarity`).
  - Learning across attempts (`edge`).
  - Press-rate cap and attack uptime (human.ts:353-361).
  - Late-only timing jitter (human.ts:255-259).
  - Wrong presses that decay with practice (human.ts:248-252).
  - Lapses (human.ts:275-282) and panic at low health.
  - Movement start and reversal latency.
  - Reading pauses by word count (`readFor`/`readGuide`).
  - Wrong-way starts and detours.
  - Mistimed jumps on navigation (`jumpError`).
  - Patience (`bossTries`).
- What is not modelled:
  - **The dodge.** It still scores each candidate plan by running the real simulation forward on a saved copy (dodge.ts:67-93). The person is restricted to "instinct" plans plus plans learned to work (dodge.ts:107-117), and sometimes takes the 2nd or 3rd best (dodge.ts:122-127). Among the allowed plans the choice uses exact future knowledge of hitboxes and timers.
  - **Hit timing.** Openings come from the bot's full state, every 0.12 s.
  - **Arrival health.** Each first attempt starts at full health.
  - The non-planning fighter (`plain.ts`) exists but is off by default (fight.ts:70, 144-146).
- Evidence. On the live republished Bit Bounce v2 (no boss multiplier), the average profile wins at try 1, and the published line reads "our average player beat Metastable on the first try". The stream's scripted fights in the real player (boss-fight.mjs; "Fourth round" in g-difficulty.md) lost **0 of 209 tries across four rounds** on both bundles. 62-83% of the damage came from the boss's body, which is exactly what the forward model avoids.
- The scripts may be clumsier than people, but this is the motivating game. The proof's yardstick is unvalidated where it matters, and the shipped line makes a claim the evidence does not support. Not a regression against the mid bot, but the release should not present this as "proven for an average player".

### MAJOR 3: The Bit Bounce regression test no longer fails on the shipped multipliers.

- bitbounce.test.ts: the "as shipped, fails the standard profile" assertion (`verdict "hard"`) and the per-difficulty "standard and tough are hard" assertions were removed in ae0caf8c and earlier.
- They were replaced by relative claims. One is conditional: `if (shipped.wonShare > 0) expect(...)`, which asserts nothing when the shipped fight never wins.
- The reason given is that the sim's new floors make the shipped fight winnable for the profile. Combined with MAJOR 2, there is now no test holding the human stage to "the shipped Bit Bounce must not pass standard". The stream's acceptance item 9 is no longer met as written.
- `sim/boss/charge-clear.test.ts` guards only the charge mechanics.

### MINOR 4: The open-world human pass ignores the job clock.

- open/stage.ts:55 passes only `budgetMs` and `seeds`. `HumanOptions.clockMs` is read only by the regional stage (grep: stage.ts:222). The open pass's outer abort is `budgetMs x abortFactor` = 25 s x 8 = 200 s (open/human.ts:281).
- Its cost is bounded by the 1000 s simulated purse (about 25 s nominal) plus one mission replay. A late open ladder run can still overrun the `WALL_SLACK_MS` (30 s) that verify-options.ts:18-22 claims to protect.
- The consequence is a worker timeout and a failed job, not a bad publish.

### MINOR 5: The steering loop can exit on the deadline without marking itself aborted.

- judge.ts:255 `while (... && performance.now() < o.deadline)` can end the loop without setting `aborted` or `why`. One way is the first measurement finishing within a millisecond of the deadline; another is `now === deadline` (line 234 tests `>`).
- Then `cut` is undefined (judge.ts:354) and a "hard" best stays "hard". stage.ts:374 emits `human.boss_hard` (an **error**, which goes to the ladder) above the floors. That is a clock-made "too hard", against the stated rule.
- Rare. Fix: set `aborted = performance.now() >= o.deadline` after the loop.

### MINOR 6: Numbers changed without a confirming run.

- When any boss is unmeasured (`unmeasured`), or the confirm does not fit (`unconfirmed`), neither the mid-bot confirmation nor the person's playthrough runs (stage.ts:411, 447).
- Steered numbers of other bosses still ship (`changed` is true, no `balance.failed`, because of the `!unmeasured` guard at stage.ts:556).
- For tough games steering can raise damage (LEAN_STEP, up to x4 and hp x6), so harder numbers can ship confirmed only by the injected fights. The original mid-bot win at the old numbers is what `verdict()` sees.

### MINOR 7: "A revision keeps the balance of what it did not touch" is not live.

- The verify side works when `VerifyOptions.keep` is passed (keep.ts, balance.ts:182, playtest.ts:173, stage.ts:236-315).
- `verifyKeeping` (packages/pipeline/src/keep.ts) is exported but has no caller. Revisions (`proveDirect`, revise/direct.ts:349) still run a plain full verify, which re-tunes every boss from 1.

### MINOR 8 (pre-existing, Milestone 1): Creator bias is dropped on republish.

- `rebalanceBundle` copies `bias.*` keys (rebalance.ts:88) but does not reapply them (`biasBalance`).
- The sim treats `bias.*` as inert (revise/balance.ts:16-18). So a republish silently undoes a creator's "make the boss easier", while the record claims it is kept.

### MINOR 9: The creator's line contradicts itself.

- When the person's playthrough was lost and some boss is unproven, `humanLine` (stage.ts:174-181) produces "...gave up on X after N tries when playing the whole game, but Y was not fully tested..., and the whole game was not played through as that player".
- The game was in fact played through and lost.

### NOTE 10: Steering may overfit three fixed seeds.

- Every round re-measures the same 3 seeds, and "2 of 3 won" is the bar. The search can land on numbers where 2 of these 3 seeds happen to win. There is no held-out confirmation for regional games (open worlds got one for the mid bot, e6f51ab2).
- This is not "retry until it wins" (seeds are fixed, there is no reroll), but the proof rests on 3 seeds and one world seed.

## Stored games and determinism (item 4)

These sim changes are ungated: every stored side-view game is affected, and no spec field opts in. All are side view (`g.side`), so open worlds are untouched.

| Change | Where |
|---|---|
| Height floor (`harmBand`) | helpers.ts, damage.ts:226-229 |
| Width floor (`harmHalfWidth`) | same |
| Fan gap for a player with no dash or double jump | fan.ts |
| Bomb marks moved within reach | lobber.ts `lobReachX`, bomb_lob.ts |
| Tall stalking boss stops out of reach of a cornered player | movement.ts |
| Charge and dash_combo warnings drawn as the harm band | charge.ts, dash_combo.ts |
| `<boss>.minions` key | helpers.ts:44-53; inert without the key, so stored games are unchanged |

- The stream's list (g-difficulty.md, "Which stored games these fixes change") names exactly these five fight changes (height, width, fan gap, bomb marks, stalk). That **matches the diff**.
- Its inventory covers only bundles stored in the repo (smoke results, evals, study bundles, fixtures), not the live gallery's published games. It is a sample, not the true list of live games affected.
- All changes only remove harm or move it later. No `FAIR` floor is lowered or bypassed (new keys `sideBodyTall`, `sideBodyClear`, `sideBodyCross`, `sideFanGap`, `sideStalkClear` are additions). Stored games can only get easier.
- Their multipliers were tuned to the harder fight and are not re-verified until republished. The sim stays deterministic (geometry only, no RNG or clock).

## Contract (item 5)

Changes to `@gen/spec`, all additive:

- human.ts: `HumanBossResult.addsShare?`, `.from?`; `HumanOptions.fightSeconds` doc changed.
- sim.ts: `player_hurt.src?`.
- verify.ts: `VerifyReport.kept?`, `.retuned?`, `Retune`, `KeepBalance`, `VerifyOptions.known?`, `.keep?`.
- tuning.ts: new `FAIR.side*`, `HUMAN_ADDS`, `HUMAN_STEER`, `HUMAN_SHOP`, `HUMAN_WAVES`, `HUMAN_BOSS_SECONDS`, `HUMAN_FIGHT_CAP`, `HUMAN_OPEN.fightSeconds`, `.replaySeconds`, `.abortFactor`.

Not purely additive. None of these are stored game JSON, so published games are unaffected:

- `HUMAN_OPEN.overBudget`, `bossShare`, `minBossMs`, `minReplayMs` and `steer.{seeds,hardDamage,trivialDamage,secondsAt,hpStep,hp,damage}` were removed (31d0019c). `HUMAN_OPEN.budgetMs` changed from 20000 to 25000.
- `HumanOptions.open` flipped from opt-in to default-on (`false` now skips).

## Cost and time (item 6)

- **Regional.** Bounded by simulated time: a purse of `min(4800, max(3000, bosses x 1200))` s plus one overshoot attempt (at most 2 x `seconds[1]`), 5 + 5 rounds per boss, and a playthrough gated by the clock. The wall clock is `min(20 x 12 s, job clockMs)`.
- **Open worlds.** A 1000 s purse and a 200 s wall abort, with no job clock (MINOR 4).
- **When the cap is hit:** the job publishes. Nothing is unbounded and there is no loop: the ladder is bounded by `ladderAttempts` and grace.

## What holds

- Determinism of the model: a seeded `BotRng` throughout. Fixed seeds per boss.
- Chains cut by the purse or clock are never judged as losses (judge.ts:28-52).
- Hard verdicts at the floors go to the ladder (`human.boss_floor_hard`, then summons, then boss tiers; fixes.ts:232-250).
- The rebalance refuses "hard" and keeps spec and assets byte for byte.
- Difficulty ordering is coherent.
- Steering writes balance multipliers, not spec numbers or tiers. The floors are `HUMAN_STEER` (hp 0.15, damage 0.1); "trivial" is only a warning. Easing is disclosed in the line ("made easier than written").

## What I did not read

- design/onboarding.ts and the web/runtime UI.
- boss-fight.mjs itself (only its results in the doc).
- human/{adds,unmet,split,shops,waves,plain,calibrate,check}.ts.
- open/{bot,playtest,pace,balance}.ts beyond the diff hunks shown.
- The bot.ts, combat.ts and nav-side.ts hooks.
- movement.ts and fan.ts bodies (from the doc and file list only).
- server fake.ts.
- verify scripts, fixtures and most tests.
- open-ladder.ts beyond lines 50-110.
- repair.ts beyond the diff lines on bosses.
