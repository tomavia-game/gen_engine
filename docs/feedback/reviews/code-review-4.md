# Code review 4: the human check and the finale rules (streams G and K on the merged tree `dba94bf9`)

2026-12-14, 08:57 to 09:07 UTC. An independent reader (a fresh agent with no part in the work) read stream G's human model, human stage and balance hand-off and stream K's finale rules and repairs on a fixed copy of the merged tree, against nine questions: determinism, false failures and false passes, time against the 900 s worker wall, the model of a person, balance clamps and fairness floors, repair loops and softlocks, existing games and re-verification, contract removals, and behaviours no test covers. Its report is below, word for word.

The lead checked the majors against the code before ruling:

- **1 (confirmed by a probe).** On the reference city, `openWayStep` on a finale stuck on its way leaves `open.finale_open @ regions[2].connections[1]`, and `surePath` leaves it too. On the reference survival game `surePath` leaves `open.finale_open` and `open.key_opens_nothing`. On `main` neither code appears after either step. `staticCodeFix` (which holds `gateFix` and `winFix`) runs only in the static phase; the ladder's clean-up block does not call it. The same probe showed that `surePath` leaves `open.story_act` and `life.ref` errors on both reference games on `main` as well: older than this round, and K's to explain or fix with the rest.
- **2 (confirmed by reading).** `humanFight` stops a chain when the purse is empty and returns it as not won; `judgeBoss` counts every not-won chain as `limit + 1` tries and against the win share.
- **3 (confirmed by reading).** `minutes` is set from the playthrough whatever its outcome, `humanLine` writes "finished in about M minutes" whenever `minutes > 0`, and the verdict reads only the bosses and regions.
- **6 (confirmed by reading).** The stage's wall-clock end is its own (`budget * OUTER_LIMIT`), not the job's; the whole playthrough is clock-gated only when the replay already ended the game.
- **4 and 5** were not re-checked by the lead: 4 is checked when stream E's hand-in is merged, 5 is K's to reproduce with the two inputs the reader names.

## Rulings

"Before Milestone 1" means: on the integration branch, tested, before the push to `main`. The hand-in time for these fixes is 10:30 UTC; the push to `main` waits for them.

| # | Finding | Owner | Ruling | When |
|---|---|---|---|---|
| 1 | The open ladder's last resorts leave `open.finale_open`, which nothing in the ladder repairs, so a job that shipped by the sure path before now fails | K | Fix. The last resorts and the finale rules must agree: a step that opens the way keeps the finale's own seal (or puts it back in a form the bot is shown to pass), and the ladder applies the code repairs to what a step leaves before it verifies. Tests: on both reference games `openWayStep` and `surePath` leave none of the three new codes; one ladder run whose finale is stuck on its way ends in a shipped game. Say in the stream doc what the sure path does about the `open.story_act` and `life.ref` errors it leaves. | Before Milestone 1 |
| 2 | A chain cut by the simulated-seconds purse is judged as lost, so a boss the person could beat is called too hard | G | Fix as proposed: a chain cut by the purse or the clock is incomplete and is not judged; with no complete chain the boss is unproven, not hard; the report says what was cut, with the numbers. Test: several bosses and a small purse give no `human.boss_hard`. | Before Milestone 1 |
| 3 | The creator can read "finished" when the person gave up, and such a game counts as proven | G | Fix. The line says "finished" only after a won playthrough and otherwise says what happened in plain words. A lost or unfinished playthrough makes the verdict at least "unproven", so the reference library lends none of that game's set-ups. Whether it should also send the game back to the ladder is decided in Milestone 2 with round B's games. | Before Milestone 1 |
| 4 | Revisions drop the human report, and a "make the boss harder" revision is confirmed only by the mid bot | E, with G | E's hand-in contains `fa72529d` (revisions end in `finishGame`), and a revision that makes a boss harder is accepted only after G's `checkBossFight` passes for the game's difficulty. The lead checks both when E's hand-in is merged. | Before Milestone 1 |
| 5 | `finaleSeal` does not see a special region joined from its own side, or the case where the first way in (generator order) is open and a later one is gated | K | Fix with one shared helper, so the check and the world generator read the ways in the same way; tests with the two inputs named in the report. Not a regression (such a finale was not checked at all before), so it does not hold Milestone 1. | Milestone 1 if ready by 10:30 UTC, else the first hand-in of Milestone 2 |
| 6 | The stage's worst-case time is not bounded by the job's deadline | G | (a) The stage takes its wall-clock end from the caller (the time left on the job's deadline, passed through `VerifyOptions.human`); the whole playthrough is clock-gated in every case. (b) `human.boss_unmeasured` and anything else the clock cut never lead to a model repair round or a simplification rung: they are "unproven" and reported. (c) `REGIONAL_BUDGET.fullVerifyMs` says what a full verify costs now. (d) The stream doc carries the measured wall time of the stage over the replay gate's games (median and worst) on the build machine. The lead reads one live job's timings after the deploy. | Before Milestone 1 |
| 7 | Wall-clock reads change what ships in three places | G | Covered by 6 where it changes the shipped game: partial steering is marked aborted, a skipped playthrough is stated. The doc says the shop fix and the region easing happen only when the playthrough ran. | With 6 |
| 8 | Region easing compounds with no floor and nothing plays the game again | G | One easing per enemy per run (the smallest multiplier, not the product), floored at the balance stage's own floor, and the message states the final multiplier. | Milestone 1 if small, else Milestone 2 |
| 9 | What the model of a person does not cover | G | Now: the stream doc lists what is modelled and what is not (a missed jump costs time only; not understanding the next step costs time only; `stuckMinutes` is unused; republish runs without calibration). Milestone 2: a missed deadly jump costs a life in the person's playthrough; `stuckMinutes` used or removed; republish reads the same calibration; `human-table.ts` over the gate's games shows a tough boss is never easier than the same game's relaxed boss. | Docs before Milestone 1, the rest in Milestone 2 |
| 10 | The design sheet tells the creator of an open world something that is not done | G | The help text is true for the game being made: for an open world it says the bot plays every story mission and the level sets how forgiving fights and timers are. It becomes one sentence again when the open-world human pass is on by default. | Before Milestone 1 |
| 11 | Three gaps in the finale's win check | K | 11a: the check is exact about a finale that is not on the main chain. 11b: `replayFromBoss` checks that the game was won. 11c: a key the seal consumes that a later finale stage still needs. | Milestone 2 (11b in Milestone 1 if small) |
| 12 | `PIPELINE_HUMAN` is read from `process.env`, the other switches from the host | G | Read it through the host, with `process.env` as the fallback for scripts. | Milestone 1 if small |
| Docs | The stream documents and the code disagree in seven places | G, K | The documents say what the code does (the outer limit and its code name, the open-world pass, who calls `checkBossFight`, the `finish.ts` header, `open.win_before_finale`, the sentence about `openWays`). | Next hand-in |

### One more finding, from the combined tree (the lead)

Stream L's test of the ladder's honest failure uses a stored game from `main` (a hard precision platformer about a paper bird). In the combined tree it failed, because stream D's "no fighting" promise now applies to that game: its sheet answer was `combat: none`, and its brief wrote both "no attack" and a boss "dodged by movement alone". Before this round the build armed the player with a swing to make the boss beatable, which broke the first promise; now the build removes the boss, which breaks the second.

| # | Finding | Owner | Ruling | When |
|---|---|---|---|---|
| L1 | A game whose sheet says no fighting loses a boss its brief promised | D | D's order stays: what the creator chose on the sheet wins over what the brief added. Three conditions. (a) The change list tells the creator the boss went and why; a test on this stored game shows the line. (b) The final place does not become an empty walk: it keeps or gains a challenge that is not a fight. (c) Candidate for Milestone 2 with stream C: a boss that is survived, not hit (its phases run as timed hazard patterns and the fight ends when they have run), so "no attack" and "a final boss" can both be kept. | (a) and (b) before Milestone 1 if small; (c) Milestone 2 |

The lead changed four test files in the merge so that each says what the combined tree does: `packages/pipeline/src/stages/core.test.ts` (the boss-named reason is tested on the game without the no-attack promise; a second case shows the game as stored has no final fight to blame), `packages/pipeline/src/stages/promises.test.ts` (its fake host has an `env`, which the ladder reads on every full verify), `packages/pipeline/src/reference/e2e.test.ts` (the human check runs under the fake model layer too, so the first game's card carries its real outcome) and `packages/pipeline/src/calibration.test.ts` (synthetic sessions count as people, as the route stores them; a new case shows sessions with nobody behind them calibrate nothing).

## The report (verbatim)

### Verdict

Neither stream can merge as it stands. Stream G is close: the contract is additive, the sim is untouched, the numbers live in `tuning.ts`, and the stage is deterministic in simulated time on any healthy machine. But it has a false-failure path (when the simulated-seconds budget runs out, the cut is judged as the player losing), it can tell the creator the game was finished when the person gave up, and revisions throw its report away. Stream K's checks and repairs are sound for the case the study found, but they clash with the open-world ladder's own last resorts, which now produce an error nothing repairs. The check also misses two of the three ways the world generator connects a special region.

Note on diffs: `origin/main` has 9 commits that are not in HEAD (the Savant "stretch" in `util/clock.ts`). A two-dot `git diff origin/main HEAD` shows them as deletions. I reviewed with three-dot diffs (`origin/main...HEAD`).

### Findings

#### Major

**1. The open ladder's last resorts now end in an error nothing repairs (stream K).**
- **What happens:** `openWays` (`packages/pipeline/src/stages/open-ladder.ts:444-458`) removes every gate on the way to the finale. It is called by `openWayStep` (:465-475) and `surePath` (:566-572).
  - The existing tests assert that it removes the finale region's gate: `open-ladder.test.ts:114` and `:125` (`glass_mile -> nightjar_tower`).
  - With that gate gone and no other mission in the region, `finaleSeal` fires again. `open.finale_open` is an error (`codes.ts:173`).
  - `gateFix` runs only in the static phase (`repair.ts:681-684`). `openLadder` (`repair.ts:431-571`) never applies it, and `degrade` ignores the issue's path (`regions[i].connections[j]`, not `.gate`, `repair.ts:896`).
  - So `openVerdict` fails and the job throws at `repair.ts:563-571`.
- **Sequence:** reference city game, finale `m6_finale` stuck on the way, seed retry fails → `openWayStep` or `surePath` → full verify → `open.finale_open` blocking → job fails. Before this change the sure path shipped.
- **This is not limited to new seals:** any pre-existing gate into the finale region (the fixture's `tower_open`) triggers it.
- **Smallest fix:** apply `gateFix` and `winFix` at the top of every `openLadder` iteration (or inside `finish()`). Alternatively, have `openWays` exempt the finale seal and re-apply `sealFinale` after `surePath`.
- **To confirm:** `staticCheck(surePath(city(), report([row("m1_wheels"), row("m2_hot_cargo")])).spec)` should report `open.finale_open`.

**2. When the simulated-seconds purse runs out, the boss is judged too hard (stream G).**
- **What happens:** `humanFight` stops a chain once the purse is empty (`human/fight.ts:86`). The cut seed is then judged `won=false` with tries `limit+1` (`stage.ts:54`). The purse is shared out per boss (`stage.ts:256-261`) and the probe draws on it too (`stage.ts:130`).
- **Example:** a tough game with 4 bosses gets 750 simulated seconds per boss. The probe (~80 s), then seeds 0 and 1 at about 5 tries × 80 s, use up the purse. Seed 2 gets one attempt and loses. Result: `wonShare` 1/3, verdict `hard`, `human.boss_hard`, which is an error in the BOSS class (`fixes.ts:19`).
- **Consequence:** the ladder softens a boss the person could beat, or fails the job. The message ("won 33% within 6 tries") is false, and the cut is never reported, although the stage's header says it reports what it could not afford.
- **Fix:** mark a chain cut by the purse (or by the deadline at `fight.ts:85`) as incomplete, and judge only complete chains; if none are complete, report unproven instead of hard.

**3. The creator can be told "finished" when the person gave up (stream G).**
- `minutes` is set from the human playthrough whatever its outcome (`stage.ts:320`), and `humanLine` (`stage.ts:190-204`) always writes "…beat X on the Nth try and finished in about M minutes".
- `human.stuck` and `human.timer_tight` are only warnings (`codes.ts:248-250`, `stage.ts:352-364`), and `verdict` ignores them (`stage.ts:372-373`).
- **Sequence:** the fights judge ok → the mid-bot replay wins → the person's whole playthrough loses at a boss after `bossTries` → the game ships with `human.verdict: "ok"` and the line says it was finished. The reference pack then lends this game's set-ups (`reference/pack.ts:30-32`).
- **Fix:** add "finished" only when `r.outcome === "won"`, and make a lost or timed-out playthrough set the verdict to at least `unproven`.

**4. Revisions drop the human report and never check a creator's boss bias with the profile (G meets E).**
- `revise/run.ts:265` builds `{ spec, assets, balance }` directly. It does not go through `finishGame`, so `human` (and `controls`) are lost on every revision.
- The header of `finish.ts` (lines 1-18) claims revisions end there. The commit that does it, `fa72529d`, is only on `origin/claude/dazzling-turing-xmvez6-revise` and is not in HEAD.
- A "make the boss harder" bias is confirmed only by the mid bot (`revise/confirm.ts:47-49`, `revise/run.ts:218-249`), and is applied after the human stage ran. This is the Bit Bounce failure route again.
- The doc says "E calls `checkBossFight`", but there is no production caller (only tests and `index.ts`).
- **Fix:** merge `fa72529d`, and confirm a harder bias with `checkBossFight`.

**5. `finaleSeal` misses special regions joined in other ways (stream K).**
- The world generator builds a special region's door when *either* the district names the region *or* the region names the district (`worldgen/src/open/pois.ts:33-35`). It takes the gate only from the district side (`:50`) and builds one door per region (`break`, :52). Portal objects also anchor regions (`verify/src/open/districts.ts:68-70`).
- `finaleSeal` looks only at district→region connections and returns `null` when it finds none (`verify/src/open/finale.ts:86-94`).
- **Inputs it misses:**
  - Finale region `spire` with `connections:[{to:"downtown"}]` and nothing pointing back: the door is built ungated and no error is raised.
  - Two districts both pointing at `spire`, the first in generator order ungated and the second gated: the door is ungated, but `gated=true` makes the check return `null`.
- **Fix:** derive the ways in exactly as `specialDoors` does, and seal the `into` connection (creating it if missing).

**6. The worst-case time is not bounded by the pipeline's deadline (stream G).**
- **Purse overshoot:** the purse is checked only between attempts (`fight.ts:86`), so every seed's first attempt always runs. Overshoot is not charged to the next boss (`Math.max(0, …)`, `stage.ts:261`).
- **Simulated seconds per verify, worst case:** about 3000 + bosses × (probe + 3 × cap) — cap is 260 s for tough, so ≈ 3000 + 1040 × bosses. Add the mid-bot replay (up to 1200 s, `balance.ts:257`) and the person's playthrough, up to 1800 × 2.5 = 4500 s (`stage.ts:308`).
- **The wall clock only limits the fights:** the outer limit is `HUMAN_BUDGET_MS` × `OUTER_LIMIT` = 12 s × 20 = 240 s (`stage.ts:180`, `:232`). The playthrough is clock-gated only when `ended` is already true (`stage.ts:311`). When the replay lost, it runs unbounded by the clock.
- **The pipeline still budgets the old cost:** `REGIONAL_BUDGET.fullVerifyMs` is still 20 s (`util/budget.ts:57`). The ladder can start a full verify just before deadline plus grace (230 s, `repair.ts:399`, `:408`). 230 + 240 + an uncapped newcomer playthrough could pass the 900 s worker wall.
- **What happens when the bound is hit:** `human.boss_unmeasured` (an error, class "other"). Rung 1 has no fix for it, so rung 2 spends a model repair on a machine-speed problem (`repair.ts:334-357`), then the simplification ladder re-runs the same stage, and the job can fail.
- **To size it** I would need per-tick timings of the regional human bot on the Lambda.
- **Fix:** take the stage budget from the time left (`stageBudget`), clock-gate the playthrough in all cases, raise `fullVerifyMs`, and treat `boss_unmeasured` as "retry, never repair".

#### Minor

**7. Wall-clock reads affect results, not only error codes.** The claim that the clock never decides a verdict does not hold in three places:
- `stage.ts:159-162`: when the deadline passes mid-steering and the best verdict is ok, the partial best multipliers ship without `aborted`.
- `stage.ts:309-311`: whether the whole playthrough runs depends on `main.run.ms`, a wall-clock measure. If it is skipped, the region easing and the shop fix (`stage.ts:329-350`, which rewrites `ctx.spec`) do not happen, so the shipped spec and balance depend on machine speed.
- `human.boss_unmeasured` blocks the job (see 6).

It is true that no `Math.random` is used and nothing depends on Map or object iteration order (Maps are only keyed; `Object.entries` follows insertion order).

**8. Region easing compounds with no floor and is not re-proven.** `ctx.report.balance` is the same object as `balance` (`stage.ts:301`). Line 330 multiplies the already-lowered value, so an enemy shared by three hard regions ends at ×0.4³ ≈ 0.06 of its earlier value, below the balance stage's own 0.35 floor (`balance.ts:156`). The message prints only one step's `mul`, and nothing plays the game again afterwards. A hard region also sets `report.human.verdict` to "hard" while the game ships with only a warning.

**9. The model of a person misses parts of the owner's complaint.**
- **Modelled** (`human/human.ts`): getting used to the controls (`warm` :182, `wrongRate` :189), a delay at each step (`moveLatency`, reading via `readFor` in `bot.ts`, `pause`), imperfect play (`jitter`, slips, lapses, panic, `dodgeSkill`).
- **Not modelled:**
  - A missed jump never costs health or a life and is then made as planned (`nav-side.ts:756-785`), so deadly jumps in a relaxed platformer only warn (`human.jump_tight`).
  - "Not understanding the next step" is only a time cost (reading, `detour`, a few seconds of `wrongWay`). The person follows the solver's plan and never misunderstands an instruction.
  - `stuckMinutes` is defined (`tuning.ts:168`ff) and never read.
  - Republish runs without calibration, so the profile it uses differs from generation's (`rebalance.ts:63`).
- **Pass rule:** coherent per difficulty. `tries[0]` is 1 everywhere, so `tries < pass.tries[0]` is dead code. Nothing makes the outcome monotonic across difficulties, and steering clamped at hp ×6 / damage ×4 leaves a tough game "trivial" (a warning). By reading alone I cannot rule out a tough boss ending easier than the same spec's relaxed boss; running `human-table.ts` on many specs would decide it.

**10. The creator is told something untrue for open worlds.** The design sheet's help says "We playtest the game with a player of this level before you get it" for every game (`design/src/onboarding.ts:411`). The open-world human pass is opt-in and off in the pipeline (`dynamic/open/stage.ts:52-54`; nothing sets `human.open`).

**11. Smaller gaps in the finale win check.**
- `winDisagrees` passes `win {kind:"quest", ref:""}` (main chain done) even when the finale has `main:false`, which is only a warning (`open/missions.ts`).
- `replayFromBoss` has no win check (`dynamic/open/playtest.ts:173-184`, `void kind`), so a finale first lost at its boss and then replayed is marked done without the game being won. The static check covers most cases.
- `finaleSeal` does not check whether a key it gates with (keys are consumed, `sim/logic/gates.ts:24-28`) is still needed by a later finale stage.

**12. `PIPELINE_HUMAN` is read from `process.env` (`adapters/verify.ts:25`), while `PIPELINE_TELEMETRY` is read from `host.env`.**

### Answers to the questions in brief

1. **Determinism:** deterministic within budget. The exceptions are in findings 6 and 7.
2. **False failures and passes:**
   - **New failures:** `human.boss_hard` (an error), real or from the purse (finding 2); `human.boss_unmeasured`; `balance.failed` when neither bot finishes with the new numbers.
   - **What the pipeline does:** `bossFix` twice, then a model round, then the simplification ladder including `softerFix`, then the job fails. It never ships with a warning.
   - **Paths where an unbeatable game ships as proven:**
     - a playthrough the person lost (finding 3);
     - bosses the main bot never met (optional bosses are not measured, `stage.ts:244`);
     - the stage is skipped when other errors exist (`stage.ts:221`, consistent with `blocking`);
     - open worlds (not covered).
   - **The switches:** `PIPELINE_HUMAN=0` is a complete off switch for the regional stage (bosses go back to the mid bot through `humanOn` → `noBosses`, `balance.ts:183`). The stage is on by default.
3. **Time:** see finding 6.
4. **The model:** the numbers are in `tuning.ts:168-258` plus code constants (`EDGE`, `START_SHARE`, `LEAN_STEP`, `OUTER_LIMIT`, `HUMAN_MISSES`). None are in prompts, schemas or specs (the identity test is unchanged). Gaps are in finding 9.
5. **Balance:** clamped to the same bounds as `steerBoss` (hp 0.15–6, damage 0.1–4, `stage.ts:134-135`, `154-155`; `balance.ts:132-133`). Multipliers touch only health and damage (`sim/boss/helpers.ts:16`, :43; `machine.ts:40`), so the `FAIR` floors are untouched. A boss with ×0.15 health is possible for relaxed; steering toward `pass.seconds[0]` pushes against a one-hit fight, and a trivial result is only a warning. The report states the changes (`human.balanced`, `human.region_hard`), except for the compounding in finding 8.
6. **Finale repair:**
   - **Guards:** the start and the home are never sealed (`finale.ts:85`). A region another mission uses is left open (`finale.ts:97`). The quest rule uses the finale's own requirement (`finale.ts:121-122`).
   - **No loop:** `gateFix` is idempotent and the static rounds are capped at 4.
   - **Proven, not trusted:** compile and repairs are followed by the static check, the solver and the bot.
   - **No finale region:** if the finale has no special region, nothing happens. A finale with no key, flag or quest requirement stays open silently.
   - **Gaps:** in findings 1 and 5.
7. **Existing games:**
   - **Loading:** the sim is unchanged; `GameBundle.human` is optional; `spec.controls` uses `.catch(undefined)`; `specHash` leaves out `controls` (unchanged for specs without them).
   - **Revision of a stored open world with `open.finale_open`:** it is recompiled (`build` → `sealFinale`) and proven. The seal and the key turning into a plain item are not named to the creator: `revise/diff.ts:142-263` has no lines for gates or item kinds. A changed win is named (:144).
   - **Republish:** refused (`not_proved`, codes `["open.finale_open"]`), not repaired (`rebalance.ts:71-74`). A shop fix by the human stage also makes republish refuse with `spec_changed`.
8. **Contract:** nothing in `packages/spec` was renamed, removed or made stricter; all 16 changed files are additions only.
9. **Untested behaviours:**
   - The sure path or open-way step followed by `open.finale_open` (finding 1).
   - A chain cut by the purse judged as hard (finding 2).
   - The human line and verdict after a lost playthrough (finding 3).

### Checked and found sound

- **Seeded randomness only:** `Human` (`human.ts:89`), the bot and dodge use seeded generators. `Human.filter` is skipped during forward trials (`bot.ts` `trialDepth === 0`).
- **Steering:** the per-boss hard and easy bracketing (`stage.ts:145-156`) and the "best miss" choice are deterministic.
- **Skipping the stage:** it uses the same rule as the pipeline's `blocking`/`verdict` (`stage.ts:221` against `fixes.ts:30-43`).
- **Balance hand-off:** the balance stage hands bosses over only when the human stage will run (`balance.ts:183`, `:204`).
- **Win in compile:** an open world's win is rewritten to the finale unless a boss win agrees with it (`compile.ts` around 766-782). The playtest checks `mode === "won"` after the finale (`open/playtest.ts:153-160`).
- **Calibration:** off when `PIPELINE_TELEMETRY=0` or when the host has no data, and clamped (`calibration.ts:54-70`).

### Where the stream documents and the code disagree

- **g-difficulty.md**
  - "The clock is a safety four times beyond the nominal budget, and what it cuts is reported as `human.unproven`". The code uses 20 times (`stage.ts:180`) and reports `human.boss_unmeasured`, an error.
  - "The pass runs by default on every open-world verify". It is opt-in and never enabled.
  - "E calls `checkBossFight`". Nothing does.
  - The stage "says what it could not afford". Purse cuts are silent.
- **finish.ts header:** says revisions finish through it. They do not.
- **k-openworld.md**
  - `open.win_before_finale` is described but not implemented.
  - "openWays may still remove a gate as a last step, and then the change is named". The removal now produces a blocking error (finding 1).
