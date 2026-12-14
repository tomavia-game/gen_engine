# Review of eddf3e4c (stream "difficulty"), part 2: sim boss/ai/combat, spec sim.ts, pipeline stages, boss-fight.mjs, stream doc

Reviewer reading only (git diff a93d2e8e...eddf3e4c, git show eddf3e4c:<path>). Nothing was run.

No BLOCKER found. One MAJOR finding. The rest are MINOR or NOTE.

## MAJOR

### M1. Stored side-view games change in more ways than the hand-in says, and its list of affected stored games is wrong
Files: `packages/sim/src/boss/patterns/fan.ts:26-60` (`fanGap`, `volley`), `packages/sim/src/boss/patterns/bomb_lob.ts:25-27` (`lobReachX` clamp), `packages/sim/src/boss/movement.ts:37-59` (`stalkClear`), `docs/feedback/streams/g-difficulty.md:300,308-321`, `packages/sim/ARCHITECTURE.md:684-695`.

Three of the new behaviours apply to published games that have none of the new fields:
- **Fan gap.** It applies to every side-view `fan` boss of any size whenever the player has neither `dash` nor `double_jump` at that moment. Shots that would cross the gap are no longer fired, so the fight gets easier.
- **Bomb marks.** The `bomb_lob` mark is moved in to `lobReachX` for every side-view boss of any size whenever a target is out of reach. The doc says itself: "At every size for far targets".
- **Stalk distance.** A tall stalking boss that has `sweep_melee` or `shield_phase` in any phase now halts outside its strike reach plus `FAIR.sideStalkClear`.

The doc's inventory lists only bosses "drawn above normal size". It has no fan column and no stalk column, yet it says "A replay line can only change for a row with a 'yes'". It also says of Bit Bounce: "Its fight changes through the width floor only (no bomb_lob)". The same doc's damage tables for Metastable show `fan` and `sweep` hits. The scripted fight had neither dash nor double jump, so in that state:
- `fanGap` is true, so the fan changes;
- `stalkClear` is greater than 0 (the boss is tall and has `sweep_melee`), so the stalk distance changes.

So Bit Bounce changes through the fan gap and the stalk distance as well as the width floor. Any normal-size side-view boss with `fan` (or a far `bomb_lob`) in a stored game whose player has no dash or double jump at the boss also changes, and none of them is listed.

All three are fairness fixes that make bosses easier, so they are allowed as defect fixes. But a published game's balance multipliers were tuned (auto-balance, and now the human stage) against the old fan, bomb and stalk. Those games become easier with no re-verify, and the hand-in understates which games are affected. "Nothing recorded moved" (doc line 300) is evidence only for the golden hashes and the fixtures named. Those fixtures give the player dash and double-jump abilities or items, so for many of them the fan gap may never fire.

Also, `docs/feedback/streams/g-difficulty.md:629` still says the fan gap and stalk distance are "being built behind C's condition (a switch if any recorded run moves)". Line 300 says there is no switch.

To confirm:
- `git grep -l '"pattern": *"fan"'` and `git grep -l '"bomb_lob"'` over the stored bundles (`packages/pipeline/smoke-results`, `evals`, `docs/study`, verify fixtures), filtered to `meta.view == "side"` and to players without dash or double_jump.
- Replay-gate those games before and after.
- For Bit Bounce, check `metastable`'s phases for `fan` and `sweep_melee` in `packages/verify/src/dynamic/human/fixtures/bitbounce.v1.json`.

## MINOR

### m1. The open-world ladder repairs `human.boss_unmeasured`, which is a warning; its test makes it an error
Files: `packages/pipeline/src/stages/open-ladder.ts:84` (`BOSS_LOST`), and lines 90, 433, 687; test `open-ladder.test.ts:232-246`.

- `codes.ts:262` makes `human.boss_unmeasured` a `warn`, per the review-5 ruling ("boss_unmeasured: never leads to a repair, since it is a warning").
- `missionFaults` only reads warnings whose code starts with `playtest.open_mission`, so in production the new `BOSS_LOST` entry is dead code.
- The new test builds the issue with `severity: "error"` and asserts that the boss is softened. That case cannot happen, and it endorses the opposite of the ruling.
- `verify/src/dynamic/open/human.ts:275` still calls this issue "an error".

If the severity is ever made an error, a wall-clock abort (`abortFactor`) would soften a shipped boss. What ships would then depend on machine load: a determinism break in what is published.

Fix: drop `human.boss_unmeasured` from `BOSS_LOST`, or state the decision and fix the comment in `open/human.ts`.

To confirm: read `missionFaults`'s filter at open-ladder.ts:89 against `CODES["human.boss_unmeasured"].severity`.

### m2. `ownMinions` misses other ways an enemy appears, so `bossFix` can soften enemies outside the boss's fight
File: `packages/pipeline/src/stages/fixes.ts:166-171`, used by `bossFix` at :151-158.

"Used elsewhere" counts only region enemy mixes (regions whose boss is a different one) and other bosses' summon attacks. It ignores:
- `Enemy.minion`: a spawner or splitter enemy in another region spawns this id;
- behaviour rules with `do: "spawn_minion"` and a `ref`;
- open-world `factions[].members` and `ranks[].enemy`.

Case: region 2 has a `spawner` enemy whose `minion` is `ink_moth`, and the final boss summons `ink_moth`. `ownMinions` returns `ink_moth`, and `bossFix` lowers its toughness and power for region 2 as well.

To confirm: add a spawner with `minion: "ink_moth"` to another Lanternfox region in `fixes.test.ts`'s `summoner()` and assert that `ownMinions` is empty.

### m3. When no issue path names a boss, the summon step strips summons from every boss
File: `fixes.ts:213-228` (`bossRound`).

`ids` is empty when the boss-class issues carry no `bosses[i]` path. Examples: `playtest.lost` and `balance.failed` with a region path; I did not check every code's path. In that case `summonFix(undefined)` runs from round 2 on and removes the `summon` (then the minion `shield_phase`) from every boss phase with three or more attacks, including bosses that never failed.

`bossFix(undefined)` already did the same before this change (softening all bosses), so this widens an old pattern rather than starting it. I am not sure how often boss-class issues lack a `bosses[i]` path.

To confirm: `git grep -n 'issue("playtest.lost"\|issue("balance.failed"' packages/verify/src` and check the paths.

### m4. `boss-fight.mjs` does not measure who dealt the damage, and parts of it fit only Bit Bounce
File: `packages/runtime/scripts/boss-fight.mjs`.

- `tapHurts` labels each hit from a guess: a projectile or zone within 1.5 tiles, a minion within 1.5 tiles, the boss attack under way, or the full drawn boxes overlapping ("touching"). The comment says "The hurt event carries no source", but this same commit adds `player_hurt.src` (`combat/damage.ts:135`) and the script ignores it.
  - So the "contact 31%" in the doc means "no boss attack under way while the drawn boxes overlap", not "dealt by the boss's body".
  - A shot that hits while a boss attack is under way and the shot is more than 1.5 tiles from the player's origin is counted as that pattern.
  - After this change, overlap of the drawn sprite is no longer the harmful box (`harmBand` and `harmHalfWidth`), so the "touching" label no longer matches the sim.
- The harness-lag measurement only runs when `s.y > 22` and uses `floorY = 23` (`if (s.y > 22) floorY = s.y, jumpT = t`). Those are Bit Bounce's arena coordinates. In any other arena `harnessLag` stays at its 0.2 s guess, and the jump timing that the comments say is "measured on every jump" is not measured.
- Not a defect: the script does change the game it plays by `sim.inject(start.at)`, which is intended and stated. The `drainEvents` wrapper passes events through unchanged (`controller.ts:379` calls `sim.drainEvents()` on the same object), so it does not alter play.

To confirm: run it on a bundle whose arena floor is not at y 23 with `--trace`; no `lag` update appears.

## NOTE

- **n1. The harmful width is invisible.** `harmHalfWidth` (helpers.ts:80-88; damage.ts:229) makes the outer parts of a tall boss's drawn body harmless. A player who overlaps the sprite there takes nothing. The charge warning shows the band height but not this width. The oracle that "proves" the floor (`oracle.ts:309,365`) is given the invisible width, which a person does not have. That is acceptable because the change only makes things easier, but the proof uses knowledge a person lacks.
- **n2. The prover changed together with the floors.** `oracle.ts:213-215` adds a cost for staying in danger. The prover changed in the same commit as the floors it proves. The doc says the old dodge suites still pass; no test isolates this change.
- **n3. Standing still beats a sweep-only boss.** A tall stalking boss whose only melee threat is `sweep_melee` or `shield_phase` now never reaches a standing player (it halts outside reach plus 0.4, `movement.ts:58-59`), and `sweep_melee` is picked without any range check (`machine.ts:153`). A ranged player who stands still is then threatened only by the boss's other attacks. This may make some tough fights trivial. It is the intended floor, but the human stage should see it.
- **n4. Contact damage.** The question asked was whether contact damage respects the same floors as attacks. Contact damage still has no telegraph (by design) and keeps the hit invulnerability (`SIDE.hurtInvuln`, damage.ts:137). For bosses that are not tall nothing changed. The 31% contact share and the 54 s standing-still death are left to the human profile to judge, not to a floor.
- **n5. Changed defaults and constants in my part.** All are additive except the behaviour changes in M1:
  - FAIR adds `sideBodyTall 0.8`, `sideBodyClear 0.5`, `sideBodyCross 0.8`, `sideFanGap 0.7`, `sideStalkClear 0.4` (new; they apply to stored side-view games as described in M1).
  - The `<boss>.minions` balance key is new; when it is absent, `bal()` returns 1 and nothing changes.
  - `SimEvent.player_hurt.src` is an optional, additive field in `@gen/spec`.
  - In tuning.ts (other reader's part, seen in passing): `HUMAN_OPEN.budgetMs` 20,000 to 25,000; `abortFactor 8`, `fightSeconds 1000`, `replaySeconds 180`, `HUMAN_BOSS_SECONDS 1200`, `HUMAN_ADDS`, `HUMAN_STEER`, `HUMAN_SHOP` and `HUMAN_WAVES` are new.
  - The pipeline ladder order changes for boss-only failures (`bossFirst`), `bossFix` now also lowers the tiers of the boss's own minions, and a "summons" step is new. These change how failing default-model games are repaired; they do not change prompts or authoring schemas. No prompt or schema file is in my part of the diff, and I saw no raw numbers going into prompts.
- **n6. Where the difficulty and the human stage enter the pipeline.**
  - The difficulty enters via `intake.ts:82-84`, which is not in this diff.
  - The human stage runs inside `verifyFull` (`repair.ts:163-173`, Milestone 1, not in this diff), with the `PIPELINE_HUMAN=0` off switch and the clock floor `HUMAN_CLOCK_FLOOR_MS`. I did not trace what the creator sees when it is off; that is outside this diff.
  - This diff adds the boss-class handling of `human.boss_floor_hard`: regional, rung 1 and the ladder. That path is covered by `floor.test.ts`.
  - For open worlds the diff adds `human.boss_hard` to the open ladder, so in open worlds a boss the human profile cannot beat is now softened rather than left unanswered.
- **Determinism.** I found no `Math.random`, clock reads or order-dependent iteration in the sim changes. `lobReachX`, `stalkClear` and `inGap` are pure functions of state.

## Read and found sound
- `packages/sim/src/boss/helpers.ts`: `harmBand`, `chargeBand`, and the `<boss>.minions` scaling in `spawnMinion` (the scaling runs after the minion cap check and multiplies the kept contact damage; absent the key nothing changes).
- `packages/sim/src/boss/patterns/charge.ts` and `dash_combo.ts`: only the tell geometry changed. The timing, tell duration and the `b.dmg` reset to contact on every exit path are as before.
- `packages/sim/src/combat/damage.ts`: the two new checks return Infinity, and so are no-ops, for top view, flying bosses, enemies and bosses that are not tall.
- `packages/sim/src/ai/archetypes/lobber.ts` (`lobReachX`): it ends after at most 80 steps or when it reaches the boss's x, and is deterministic.
- `packages/sim/src/boss/patterns/bomb_lob.ts`.
- `packages/spec/src/sim.ts`: additive.
- `packages/sim/src/boss/boss.test.ts`, `bomb-marks.test.ts`, `charge-clear.test.ts`, `dodge-tall.test.ts`: each would fail without its change (the band, the width, the marks, the fan gap, the stalk distance, the minions key). No existing expectation was loosened or re-recorded in these files.
- `packages/pipeline/src/stages/fixes.ts` (apart from m2 and m3), `fixes.test.ts`, `floor.test.ts`, `repair.ts` (the diff hunks).
- `packages/sim/ARCHITECTURE.md`: accurate about the mechanics, but silent that stored games change (see M1).

## Not read
- The rest of `docs/feedback/streams/g-difficulty.md` (about 640 lines): I searched it for the stored-game, switch, budget and contact claims rather than reading every line.
- `packages/sim/src/boss/machine.ts` was read only around attack choice; the phase-change and recovery code is unchanged by this diff and I did not re-read it.
- I did not trace where the creator's job notes are written when the human stage is off or cut (`repair.ts` Milestone 1 code and the server side, outside this diff).
