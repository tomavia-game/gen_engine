# Stream G: difficulty chosen up front, playtests that play like people

Branch `claude/dazzling-turing-xmvez6-difficulty`. Budget share: $8. Request 6 in [../../FEEDBACK.md](../../FEEDBACK.md).

## Goal

"Improve the playthrough bot process before it hands a game back to the user. Right now the bots play basically perfectly and it may say a game is solvable without accounting for the human getting used to the controls, not understanding the next steps, taking a bit of delay in each step compared to the bot and not playing perfectly. This has resulted in almost an unbeatable boss for Bit Bounce, so also have the user decide the difficulty prior to the generation and adjust the playthrough process as fit to the difficulty."

## What exists today (starting points; check them)

- Skill levels: `packages/verify/src/dynamic/skill.ts` (`low`, `mid`, `high`: reaction, dodge chance, aggression, heal threshold, attack gap, fumble, slip). Bots: `dynamic/bot.ts`, `dynamic/playtest.ts`, `dynamic/open/bot.ts`, `dynamic/open/playtest.ts`. The balance step measures boss fights and region damage with the mid-skill bot and derives multipliers (`report.balance`); the low-skill bot plays the first three minutes (`playtest.opening_hard`). Codes are in `packages/verify/src/codes.ts` and the README.
- Difficulty in the spec: `spec.meta.difficulty` is `relaxed | standard | tough`, applied through `DIFFICULTY_SETTING` in `packages/spec/src/tuning.ts`; regions have a difficulty of 1 to 10 with a ramp (`RAMP`). Difficulty is one of the nine onboarding axes (`packages/pipeline/src/authoring/axes.ts`), set by intake and sometimes asked on the sheet.
- "Bit Bounce" is live (id `z3kzksdssb3vbgi4`; its bundle with spec and balance is on the CDN, reachable through `/api/games/z3kzksdssb3vbgi4` on the live site). It is a side-view game whose last boss, Metastable, people can hardly beat.
- Verification time is tight: 170 s for a regional game, 360 s for an open world, with the ladder needing several runs (`docs/STATUS.md`).

## Deliverables

1. **The Bit Bounce boss, reproduced and explained** before anything is designed: load the live bundle, fight the boss with today's bots, and write down exactly why verification passed a fight people cannot win (which bot, which numbers, which window). That finding sets the direction for the rest.
2. **A human model for the bots**, grounded in sources (reaction and choice-reaction times, how long reading an instruction takes, how practice improves performance, how often inputs are mistimed; named in `docs/feedback/research/human-play.md`; use web search). At least:
   - *getting used to the controls*: worse timing and more wrong presses in the first minutes of a game and the first uses of each new ability, improving with use;
   - *not understanding the next step*: a pause to read each new instruction that grows with its length, slower route-finding to a place not seen before, sometimes heading the wrong way first;
   - *delay at each step*: slower starts, stops and turns than the bot;
   - *not playing perfectly*: mistimed jumps and dodges, panic at low health, lapses of attention; learning an attack pattern over repeated attempts instead of knowing it at once;
   - *limited patience*: a person retries a fight a few times, not thirty.
   Deterministic like everything in verify: seeded randomness only.
3. **Profiles tied to the chosen difficulty**: relaxed is proven with a newcomer, standard with an average player, tough with a practised one, each with a budget of attempts and time. A game passes when its profile gets through the whole game inside the budget, measured over several seeds, and is not trivial for it either. Numbers live in `tuning.ts`.
4. **Balance to the profile**: the balance step brings each boss fight and each hard region into the window for the chosen difficulty using the human profiles. Beyond fights: required jumps under timing noise, timers and other pressure (mission timers, nightfall, hunger) against a person's slower pace, shop prices against what a person who dies and wanders has earned.
5. **Fit the time budget**: measure what the human-model runs add to verification for regional games and open worlds and keep it inside the deadlines (inject into fights and stages instead of replaying whole games where that is enough; run seeds in the time the ladder leaves). Report the numbers.
6. **Difficulty on the design sheet, always**: a question in the Play group with plain help ("Relaxed: for someone new to games", and so on), defaulting to intake's reading, written to `spec.meta.difficulty`. Shown on the game card and the play page. The progress screen tells the creator what the playtests found for that difficulty in one plain line (for example how many tries the final boss took the profile).
7. **Bit Bounce fixed**: re-balanced with the human model for its difficulty and published as its next version through stream F's publish function. Proven by the human profile, and by a scripted fight in the real player.
8. **Calibration from real play**: read an optional calibration file that stream H writes from play data (how much slower people are than the bot per kind of step, falls per boss by difficulty) and let it adjust the profiles. Agree the file's shape with H; work without it.
9. **Tests**: the model's behaviours one by one; both regional fixtures and both open-world fixtures verified at all three difficulties; a regression test built from the Bit Bounce boss as it shipped (it must fail the standard profile before the fix and pass after).

## Interfaces

- **C (mechanics)** changes the sim's handling and may adjust the bots' driving; tell each other what you change in `packages/verify/src/dynamic/`.
- **H (telemetry)** writes the calibration file. **F (gallery)** owns publishing. **E (revise)** should route "make it easier" to your balance step.
- **A (evals)** will chart how each model's games fare under your profiles; keep the per-game result a small typed record on the verify report (additive in `packages/spec/src/verify.ts`).
- The sheet is data (`Job.questions`); do not restructure `Onboarding.tsx`.

## Acceptance

- The Bit Bounce regression test, and the write-up of why it passed before.
- For each fixture at each difficulty: the profile's attempts and time per boss, in a table in this doc.
- Verification time before and after on the reference games, inside the deadlines.
- The open-world acceptance run passes.

## Notes and log

### Spend

Running total: **$0.63** of $8 (2026-12-14: one real-model regional game made locally on the OpenAI stand-ins to exercise the difficulty answer and the human stage end to end; everything else was local bots and free web reads).

### Finding 1: why verification passed the Bit Bounce boss (2026-12-14)

Reproduced from the live bundle (`games/z3kzksdssb3vbgi4/v1/bundle.json`, spec seed 1633945616, `meta.difficulty: standard`) with `packages/verify/scripts/bitbounce-repro.ts`. The player is Sparky (health tier 3 = 100, a three-hit melee swing, wall jump, stomp, no heal in the pack, respawn on death). The boss is Metastable (toughness 1, seven attack patterns over two phases). The bundle ships these multipliers: `metastable.hp x3.76`, `metastable.damage x0.5`.

| Fight from the situation the main run met it, 20 bot seeds | Wins at one attempt | Seconds (wins) | Health lost (wins) |
|---|---|---|---|
| As written, mid bot | 20/20 | 15.5 | 32% |
| As written, low bot | 20/20 | 19.3 | 37% |
| As shipped (x3.76 health, x0.5 damage), high bot | 19/20 | 50.6 | 73% |
| As shipped, mid bot | 17/20 | 49.7 | 70% |
| As shipped, low bot | 8/20 | 64.7 | 86% |
| As shipped, mid bot that **never dodges** | 18/20 | 50.4 | 66% |
| As shipped, mid bot with reaction 0.6 s instead of 0.25 s | 18/20 | 47.6 | 71% |
| As shipped, mid bot pressing attack every 0.5 s instead of every 0.22 s | 9/20 | 63.6 | 85% |
| As shipped, low bot pressing every 0.6 s, a quarter of presses fumbled | 4/20 | 69.6 | 89% |

What happened, in order:

1. **The fight as written was short for the bot** (15 s; the window is 40 to 120 s), so the balance step multiplied the boss's health by 3.76 to reach 40 s *at the bot's rate of hitting*. The bot presses attack every 0.22 s whenever the boss is in reach and open, with perfect spacing, and deals about 42 damage a second for the whole fight (2,024 damage in 48 s against 1,925 boss health). Nobody plays like that: a person moves, watches, hesitates, and misses.
2. **Health lost scales with time in the fight.** Even at half damage, a 50 s fight costs the mid bot 70% of its health, the very top of the 30 to 70% window. The confirming run measured 74%, outside the window. `balance.boss_window` is a warning, so the game shipped.
3. **The fight is a race, and the bot's skill settings do not touch it.** A bot that never dodges does as well as one that does (66% against 70% lost): most damage in this arena is taken trading blows inside the boss's reach, not from telegraphs the skill model governs. So `reaction`, `dodge` and `slip` (the only things that differ between low, mid and high) barely move the result, and the low-skill run does not expose the fight either; it is also never run on bosses (`opening.ts` leaves bosses out on purpose).
4. **The margin is the bot's hitting rate.** The mid bot finishes with 30% of its health left. A player who lands hits at half the bot's rate needs twice as long and loses the race: 9 wins in 20 at a press every 0.5 s, 4 in 20 with a newcomer's fumbles. A real person is worse again than those rows, because the bot still picks every dodge by running the real simulation forward on a saved copy and choosing the plan that loses least health (`dodge.ts`), knows every pattern from the first second, and never stops to look.
5. **The proof was thin**: two bot seeds per measurement at one skill, one attempt, on one world seed; "won once by the mid bot" was the pass mark.

So the direction: (a) the yardstick for a fight must be a player who hits, moves and learns at a person's rate, not one who only reacts a little slower; (b) fight length must be set against that player's damage rate; (c) the pass mark must be "this difficulty's player gets through within a person's patience, on several seeds", and a boss outside its window must be acted on, not noted.

### Design (2026-12-14)

**The human model** is one layer under the existing bots, not a new bot. The bots keep deciding *what* to do (routes, targets, quests); the model changes *how well and how fast* it is done. Three parts in `packages/verify/src/dynamic/human/`:

- **Hands** (`hands.ts`): a filter between the bot's intended `InputFrame` and `sim.step`, used by the regional bot and the open-world bot alike (both step through `Bot.step`; trials on a saved copy bypass it). It delays changes of direction (start, stop, turn latency), caps the press rate and the share of time spent pressing, jitters press timing (so jumps and dodges are mistimed), presses the wrong button at a rate that falls with use of each action (power law of practice, per ability and per minute of play), inserts lapses of attention, and gets worse at low health (panic).
- **Head** (`head.ts`): what the player knows. Familiarity per boss attack pattern and enemy archetype grows with each time it is seen (and carries across attempts at the same boss), and sets the chance a telegraph is noticed, the recognition time added to the reaction, and how good the chosen dodge is: the forward model stays, but an unfamiliar player takes a plausible plan (step away from the warning) instead of the best one. Reading: a pause when a new instruction appears, proportional to its length. Wayfinding: on the way to a place not visited before, a chance to set off the wrong way and a detour factor.
- **Patience** (`budget.ts`): attempts per boss and minutes stuck on one step before the person gives up; total time against the game's stated length.

All randomness comes from the bot's seeded RNG (`BotRng`); nothing reads a clock.

**Profiles** (`HUMAN` in `packages/spec/src/tuning.ts`, types in a new `packages/spec/src/human.ts`): `newcomer` proves `relaxed`, `average` proves `standard`, `practised` proves `tough`. Each is a row of the parameters above plus its budget. Numbers come from `docs/feedback/research/human-play.md` (being written, with sources) and are adjusted by the calibration file when it exists. The old `low | mid | high` skills stay for the existing stages (navigation proof, injection, the opening check); the mid bot still answers "can the game be finished at all", cheaply.

**What passes.** A new verify stage `human` runs after `balance`:

1. *Fights* (injected, cheap): each boss is fought from the situation the main run met it by the difficulty's profile, as a chain of attempts with the same head (so learning counts), up to the attempt budget, on several bot seeds. The fight passes when at least two thirds of seeds win inside the budget; it is trivial when every seed wins at the first attempt with most of its health. Balance steers health against the profile's damage rate (target fight seconds) and damage against the profile's attempts (target: usually won by the second or third try at standard, first or second at relaxed, third to fifth at tough).
2. *Regions*: the profile plays each combat region from its recorded entry situation; falls there are steered with the enemy damage multipliers as today, against the profile instead of the mid bot.
3. *Jumps*: required jumps on the main run's route are replayed with the profile's timing error; a jump that fails more often than the profile's limit is reported (`human.jump_tight`) with the place.
4. *Pace*: timers (stage and mission timers, nightfall, hunger) are checked against the main run's times multiplied by the profile's pace factors per kind of step (reading, wayfinding, fights), computed from the recorded run instead of replaying the whole game; shop prices are checked against the wallet of a player who died and retried as often as the profile did.
5. *One whole-game run* by the profile on the first seed when the time budget allows, to catch what injection cannot.

Results go on the report as a small typed record, `report.human` (`HumanReport`: profile, difficulty, per boss `{ attempts, seconds, wonShare }`, per region falls, total minutes, verdict), additive in `packages/spec/src/verify.ts`. New issue codes: `human.boss_hard`, `human.boss_trivial`, `human.region_hard`, `human.jump_tight`, `human.timer_tight`, `human.over_budget`. `human.boss_hard` after balance is an **error** for the pipeline's ladder (soften the boss), which is the change that would have stopped Bit Bounce.

**Time.** Fights are injected and capped; seeds run inside what the ladder leaves (the stage takes a budget in milliseconds and reports what it could not afford as a warning, never silently). Before and after numbers go in this doc.

**Design sheet.** `difficulty` becomes a question that is always on the sheet (Play group), default from intake's reading, with plain help per option ("Relaxed: for someone new to games", "Balanced: for someone who plays now and then", "Tough: for practised players"). It is data in `Job.questions`; `Onboarding.tsx` is not restructured. The game card and play page show the difficulty; the progress screen shows one line from `report.human` ("Playtested for a balanced game: the final boss took our average player 2 tries").

**Bit Bounce.** A regression test fights Metastable as shipped with the standard profile (must fail), and with the multipliers the new balance finds (must pass). The fixed bundle is published as version 2 through stream F's publish function, then fought by script in the real player.

**Calibration** (`telemetry/calibration.json`, written by H, read by `human/calibrate.ts`, optional). Proposed shape, to agree with H:

```ts
interface PlayCalibration {
  version: 1;
  sessions: number;                       // play sessions behind the file
  /** People's median time over the proving profile's time, per kind of step. */
  pace: Partial<Record<"go" | "talk" | "use" | "collect" | "defeat" | "boss" | "drive" | "craft" | "build", { ratio: number; n: number }>>;
  /** Boss fights by the game's difficulty: share of fights won at attempt 1, 2, 3..., and the share abandoned. */
  bosses: Partial<Record<"relaxed" | "standard" | "tough", { wonByAttempt: number[]; quit: number; n: number }>>;
  /** Falls outside boss fights per ten minutes of play, by difficulty. */
  falls: Partial<Record<"relaxed" | "standard" | "tough", { per10min: number; n: number }>>;
}
```

For H to compute `pace.ratio` it needs the profile's own times per stage of each game, so the bundle carries the `HumanReport` (one optional field on `GameBundle`). A value with `n` under a floor is ignored; each adjustment is clamped (a profile never moves more than a set factor from its researched value).

**Contract touches** (all additive, announced to the lead before pushing): new `packages/spec/src/human.ts`; `VerifyReport.human?`, `VerifyOptions.human?`; `GameBundle.human?`; `HUMAN` in `tuning.ts`; new issue codes in verify.

**Order and workers.** (1) research doc (worker, running); (2) hands, head and the fight harness with the Bit Bounce regression (lead); then in parallel: (3) the human stage for regional games with balance and codes, (4) the open-world side (missions, timers, hunger, the open balance), (5) the sheet, card, play page and progress line, (6) calibration reader with H; then (7) Bit Bounce published and fought in the real player, (8) fixtures at three difficulties, timings, acceptance run, whole suite.

### What is built (2026-12-14, milestone 1)

- **Contract** (`packages/spec/src/human.ts`, additive): `HumanProfile`, `HumanPass`, `HumanReport`, `PlayCalibration`, `HumanOptions`, `PROFILE_FOR`, `paceKind`. Numbers in `tuning.ts`: `HUMAN` (three profiles), `HUMAN_PASS` (window per difficulty), `HUMAN_SEEDS` (3), `HUMAN_FIGHT_SECONDS` (3,000 simulated seconds of steering per game), `HUMAN_BUDGET_MS`, `HUMAN_CALIBRATION`, `HUMAN_FALLS_PER_10MIN`. Optional `VerifyReport.human`, `VerifyOptions.human`, `GameBundle.human`, `Job.playtest`, `GameRecord.difficulty`.
- **The model** (`packages/verify/src/dynamic/human/human.ts`): hands (`filter`), head (`see`, `familiarity`, `edge`, `readFor`, `pause`, `newPlace`), tally. Hooks: `Bot.step` (outside trials), the dialogue wait and the guide-text reading in `bot.ts`, `notice()` in `combat.ts`, the imperfect choice in `dodge.ts`, the mistimed jump in `nav-side.ts`.
- **The fight harness** (`human/fight.ts`): a chain of attempts by one person.
- **The stage** (`human/stage.ts`, registered after `balance`): fights judged and steered per boss, the mid bot's confirming replay, one whole playthrough by the profile, `report.human` with its plain line, codes `human.*`. Boss steering moved here from the mid-bot balance (which still balances regions); `human.boss_hard` is an error and belongs to the ladder's boss class (`packages/pipeline/src/stages/fixes.ts`).
- **Calibration reader** (`human/calibrate.ts`), described in `packages/verify/README.md`.
- **Design sheet and site**: the difficulty question is always on the sheet (Play group) with plain help and intake's reading as the default; label on the game card and play page; the playtest line on the progress screen (`Job.playtest.line`). Screenshots in `g-shots/`. `identity.test.ts` hashes unchanged.
- **Tests**: `human/human.test.ts` (each behaviour), `fight.test.ts` (real sim: patience, learning across attempts, profile order), `legacy.test.ts` (bots without a person are unchanged against results recorded at d90af96), `calibrate.test.ts`, `bitbounce.test.ts` (the regression), `fixtures.test.ts` (both regional games at three difficulties, deterministic).
- **Scripts**: `packages/verify/scripts/bitbounce-repro.ts`, `human-table.ts`.

### Measured (2026-12-14)

**The Bit Bounce boss with the human profiles** (10 seeds, `bitbounce-repro.ts`):

| Fight | Player | Won within patience | Won at try 1, 2, 3... | Winning attempt | First attempt |
|---|---|---|---|---|---|
| As written | mid bot, one attempt | 10/10 | | 15 s, 31% health lost | |
| As written | newcomer (4 tries) | 9/10 | 2, 2, 2, 3 | 35 s, 80% lost | 34 s, boss at 28% |
| As written | average (6 tries) | 10/10 | 8, 2 | 29 s, 74% lost | boss at 5% |
| As written | practised (10 tries) | 10/10 | 10 | 21 s, 58% lost | |
| As shipped (health x3.76, damage x0.5) | mid bot, one attempt | 9/10 | | 50 s, 68% lost | |
| As shipped | newcomer (4 tries) | 0/10 | | | 55 s, boss at 67% |
| As shipped | average (6 tries) | 5/10 | 0, 0, 0, 2, 2, 1 | 69 s, 91% lost | 48 s, boss at 51% |
| As shipped | practised (10 tries) | 10/10 | 1, 6, 1, 1, 1 | 58 s, 87% lost | boss at 19% |

So the game shipped as a standard game in which half of average players never beat the boss in six tries and nobody average beats it before the fourth: "almost unbeatable", as reported. The standard window is "usually won by try 1 to 3 by at least two thirds of seeds": the shipped fight fails it, the fight as written passes it, and the human stage now keeps it as written (no multipliers).

**Regional games at each difficulty** (`human-table.ts`; 3 seeds a fight; "usual try" is the median winning try; re-measured after the first-try target was added, see "Finding 2"):

| Game | Difficulty | Profile | Boss | Usual try | Won | First try | Seconds | Health lost | Multipliers found | Minutes | Human stage | Verify, now |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| side_emberwake | relaxed | newcomer | rime_warden | 1 | 100% | 100% | 40 | 27% | health x0.42, damage x0.28 | 4.0 | 3.3 s | 7.5 s |
| side_emberwake | standard | average | rime_warden | 2 | 100% | 33% | 66 | 78% | damage x0.31 | 7.3 | 5.8 s | 7.8 s |
| side_emberwake | tough | practised | rime_warden | 3 | 100% | 0% | 44 | 40% | damage x0.27 | 4.3 | 3.6 s | 4.9 s |
| top_lanternfox | relaxed | newcomer | the_unread | 1 | 100% | 100% | 78 | 62% | damage x0.4 | 5.5 | 4.2 s | 7.3 s |
| top_lanternfox | standard | average | the_unread | 1 | 100% | 67% | 58 | 61% | damage x0.4 | 4.6 | 4.1 s | 5.9 s |
| top_lanternfox | tough | practised | the_unread | 2 | 100% | 0% | 56 | 67% | damage x0.91 | 3.9 | 9.9 s | 11.5 s |
| Bit Bounce spec | relaxed | newcomer | metastable | 1 | 100% | 100% | 34 | 59% | none | 2.8 | 1.0 s | 1.5 s |
| Bit Bounce spec | standard | average | metastable | 2 | 100% | 33% | 30 | 90% | damage x1.26 | 2.2 | 2.3 s | 2.9 s |
| Bit Bounce spec | tough | practised | metastable | 3 | 100% | 0% | 46 | 81% | health x2.42, damage x0.5 | 2.5 | 2.3 s | 3.0 s |
| Tick Tock Climb (study A) | relaxed | newcomer | brass_owl | 1 | 100% | 67% | 64 | 57% | health x0.4, damage x0.41 | 1.4 | 10.3 s | 14.1 s |
| Tick Tock Climb (study A) | standard | average | brass_owl | 2 | 100% | 33% | 55 | 112% (heals) | health x0.4, damage x0.4 | 1.3 | 1.8 s | 4.3 s |
| Tick Tock Climb (study A) | tough | practised | brass_owl | 2 | 100% | 33% | 56 | 130% (heals) | health x0.4, damage x0.37 | 2.0 | 14.9 s | 18.0 s |

Before the human stage a verify of the two fixtures took 2 to 5 s (4.8, 2.2, 2.5 s for Emberwake at the three difficulties; 4.5, 5.0, 4.0 s for Lanternfox).

Verification time for a regional game is 1.5 to 12 s with the human stage against 2 to 5 s before (on an idle 4-core machine), and up to 18 s for a three-phase boss with summons and a shield (Tick Tock Climb); all far inside the 170 s pipeline deadline. The stage runs only on a candidate the earlier stages passed, so the ladder's failing candidates do not pay for it. Open-world numbers follow when that part lands.

What the table says: both fixture bosses were far too hard for people as written (every profile lost every seed at multiplier 1), and the three difficulties now come out in order on every game: a relaxed game is usually won at the first try, a balanced one at the second, a tough one at the second or third and rarely at the first.

### Finding 2: one balance target for every difficulty flattened tough games (study round A, finding 6)

Two games of study round A were made as "tough" and shipped gentle: Tick Tock Climb (regional; boss health x0.38, damage x0.13) and Fog and Rye (open-world city; boss damage x0.32). The cause is the same mechanism as Finding 1 seen from the other side: the old balance steered every boss to one window (won by the mid-skill bot in 40 to 120 s losing 30 to 70% of its health) whatever the difficulty, so the engine's tough multipliers (boss damage x1.3, player health x0.9) were simply steered away again.

Measured on Tick Tock Climb with the practised profile: as shipped it wins at the first try on 2 seeds of 3. Two changes: the window is per difficulty and judged with that difficulty's player (above), and inside the window steering goes on until the share of first-try wins is in the difficulty's range (`HUMAN_PASS.firstTry`: relaxed 60 to 100%, standard 30 to 70%, tough 0 to 40%) and the usual winning try is not in the upper half of the window. Re-verified, the same boss gets damage x0.37 (2.8 times what it shipped with) and the practised profile usually wins it at the second try. This boss stays at health x0.4 because much of its damage comes from summoned owlets and a turret that boss multipliers do not scale (study issue clockwork-mouse-04); it is as hard as multipliers can honestly make it for that player. Test: `human/tough.test.ts` (as shipped it leans easy for a tough game; re-verified it does not). The open-world game is covered with the open-world pass.

### Deliverable 7: Bit Bounce re-balanced, and a scripted fight in the real player (2026-12-14, worker)

**The verification function.** `rebalanceBundle(bundle, { difficulty?, acceptSpecFixes?, human? })` and `reverify(bundle, env)` in `packages/pipeline/src/rebalance.ts` (exported from `@gen/pipeline`). No model calls: the pipeline's own verify runs on the stored spec (balance and the human stage for its difficulty). The spec is kept byte for byte (refused as `spec_changed` if verify's fixes would alter it, unless `acceptSpecFixes`), the assets are the same object, `balance` and `human` are new, and the creator's `bias.*` keys are carried over. It refuses (`RebalanceError`: `unplayable`, `not_played`, `boss_hard`) a game the pipeline's shipping rule (`verdict` / `openVerdict`) would not ship or whose boss the profile still finds too hard; `reverify` turns those into `{ ok: false, notes }`. A `difficulty` override sets `spec.meta.difficulty` (the only spec change it makes). Stream F's republish (`PipelineImpl.reverify`, `scripts/republish.ts`, the ops request) publishes the result.

**Local end to end** (before the scope moved the server side to stream F; done with a server `rebalanceGame` that has since been dropped from this branch): the live v1 bundle (with assets) seeded as an old-style record (no history, no `ver`) in a local `.data/`, the dev API serving it; re-balanced; `GET /api/games/z3kzksdssb3vbgi4` then answered version 2 with `specUrl .../v2/bundle.json`; the v2 bundle has `balance` `{bug_walker.damage 1.25, noise_flyer.damage 1.25}` (no Metastable multiplier), `human.verdict` ok, line "Playtested for a balanced game: our average player beat Metastable on the first try and finished in about 2 minutes."; v1 still on disk with x3.76; history `[{version 2, reason rebalanced}]`, picture, token hash and gallery time unchanged; a second run published nothing. 2.6 to 4 s a run.

**The scripted fight** (`packages/runtime/scripts/boss-fight.mjs`, the real player on the dev page, keyboard presses through Playwright; starts at the bot's recorded situation at the boss via `__genPlayer.sim.inject`). Policy: approach to about a tile from the boss's edge, attack every 0.35 to 0.5 s, direction changes 0.18 to 0.24 s late, react to a warning after 0.25 to 0.4 s (back off from a swing or slam, jump a charge), no forward simulation. Each try a fresh page at full health; three runs of up to three tries per version. Game seconds.

| Version | Boss health | Tries won | Seconds per try | Boss health left at the fall |
|---|---|---|---|---|
| v1 (shipped: hp x3.76, damage x0.5) | 1,925 | 0 of 9 | 26 to 38 (mean 35) | 73 to 83% (mean 77%) |
| v2 (re-balanced: no boss multiplier) | 512 | 0 of 9 | 16 to 24 (mean 20) | 50 to 64% (mean 58%) |

(One v1 try was first logged as a win: the boss bar vanished when the player fell and woke outside the arena; the script now requires the win screen or the boss at zero, and that try is counted as a loss here.)

What it says: the scripted person deals about 11 to 12 damage a second on both versions and loses about 5 health a second on v2 (3 on v1, at half damage). On v1 a try takes away about a fifth of the boss; on v2 about two fifths. Neither version is beaten by this script: v2 is roughly twice as close per try, but the scripted player needs about 46 s of survival on v2 and gets 20. Most of its damage is the boss's body and its swing right after a charge, both taken standing next to it, which the human model's dodge (a forward simulation of the next second) avoids and this script does not. So either this script is clumsier than the "average" profile (likely: it has no dodge planning at all), or the average profile's 87% health lost on its winning first try leaves too thin a margin for a real average player. Worth a look before calling Metastable fixed: the profile wins with 13% health to spare. Screenshots: `g-shots/boss-fight-v1.png` (the intro of the fight), `g-shots/boss-fight-v2.png` (mid-fight, v2). No win screenshot exists.

**Second round: two policies, learning across tries** (`boss-fight.mjs --policy naive|spaced`; rules in the script header). `spaced` is hit and retreat: walk up to reach, two or three hits 0.35 to 0.5 s apart, step back about three tiles for a second, never stand in the boss's body, move out of a warning's shape after the reaction, jump a charge, wait out the swing after a charge. From try 2 the same person reacts 20% faster a try (floor 0.2 s), and attacks one hit fewer a visit after a try that ended by contact. The person sees only positions, warning shapes and the two health bars. Each hit taken is labelled for this report from the sim's state at that moment (never used for decisions). v2 at x1.26 damage was dropped (the lead took it out); naive cut to 2 runs of 4 tries to fit the time.

| Version | Policy | Runs x tries | Tries won | First win per run | Seconds per try | Boss health left on losses | Attack presses per try |
|---|---|---|---|---|---|---|---|
| v2 (no boss multipliers) | spaced | 3 x 5 | 0 / 15 | none, none, none | 16 to 30 (mean 23) | 67 to 97% (mean 88%) | 4.7 |
| v2 | naive | 2 x 4 | 0 / 8 | none, none | 14 to 25 (mean 21) | 45 to 78% (mean 62%) | 15.9 |
| v1 (hp x3.76, damage x0.5) | spaced | 3 x 5 | 0 / 15 | none, none, none | 33 to 52 (mean 44) | 92 to 99% (mean 97%) | 5.1 |
| v1 | naive | 2 x 4 | 0 / 8 | none, none | 34 to 43 (mean 38) | 74 to 83% (mean 79%) | 30.5 |

Health left is 0 on every try (all were losses). Where the damage came from on losses (share of damage taken; "touching" means the player's body overlapped the boss's at that moment):

| Version, policy | Damage taken by source |
|---|---|
| v2 spaced | charge (body) 41%, unlabelled 22%, contact while the boss was not attacking 20%, sweep after a charge 11%, fan 4%, projectiles 3% |
| v2 naive | charge (body) 35%, contact 33%, sweep 15%, unlabelled 10%, fan 6%, rain 2% |
| v1 spaced | charge (body) 52%, unlabelled 20%, contact 14%, sweep 10%, fan 2%, projectiles 2% |
| v1 naive | charge (body) 38%, contact 26%, fan 15%, sweep 13%, unlabelled 7% |

("Unlabelled": no boss attack under way, no projectile within 1.5 tiles, bodies not quite overlapping. Most likely the tail of a charge or the contact rule's margin.)

What kills it: **Metastable's charge cannot be jumped from the floor.** The boss is 4 by 5.2 tiles; the charge's danger band is 0.9 of its height (about 4.7 tiles from the floor), and Sparky's jump (tier 3) is 3.6 tiles. Feet at the top of a jump from the floor are still inside the boss's body as it passes. The arena (x 31 to 60) has low one-way platforms (y 21 at x 35 to 39 and x 53 to 57, two tiles up; y 19 at x 41 to 50, four tiles up) and side walls; a jump from a platform at the right moment, or a wall jump, clears the charge. A person has to work that out. Nothing on screen says so: the bark says "Stay on the move". The human model's dodge plays candidate inputs forward on a copy of the game, so it finds the platform jump or the wall jump even when it takes its second or third best plan. A person, or this script, jumps on the floor and is hit. Charges come every few seconds in both phases (the dash appears in phase 1 as `charge` and in phase 2 as `dash_combo`), which is why `spaced` almost never gets an opening: each charge restarts its wait.

So by the lead's rule: `spaced` cannot win v2, and I did not tune it further. The profile is too generous for this fight in one specific way: its dodge finds an answer (a platform or wall jump) that a person does not see and cannot learn from the screen in a few tries. Two things for the model and the game: (1) the human dodge could be limited to answers a person can see, e.g. moving out of the shape and a jump from where they stand, with platform or wall answers only after the person has seen them work; (2) a charge whose band is taller than the player's jump is a fairness gap the sim could close (`FAIR`: a body dash in side view must be jumpable from the floor, or the boss's band limited to the jump height). No win screenshot.

**Third round: on the build with the fix for tall bosses** (168e666: a grounded side-view boss too tall to jump harms only within half the player's jump height above its feet). Bundles: A is the shipped v1 (hp x3.76, damage x0.5) on the new build, which is what the live game becomes at the deploy before any re-balance. B is re-verified on the new build: `rebalanceBundle` and `human-table.ts bitbounce --difficulty=standard` both find no boss multiplier (balance `bug_walker.damage 1.25, noise_flyer.damage 1.25`), and the average profile wins at try 1 with 70% of its health lost. Script changes for this round: both policies meet a charge by running at the boss and jumping from the floor when it is 2 to 4 tiles away. Space is now held for 0.45 s of game time, not wall time: under the slow software renderer the old 0.3 s wall-clock hold had cut every jump short, which also weakens the second round's jumps. The script measures its own input lag (about 0.2 to 0.3 game seconds from a decision to the jump leaving the ground) and allows for it.

| Bundle | Policy | Runs x tries | Tries won | First win per run | Seconds per try | Boss health left on losses | Attack presses per try |
|---|---|---|---|---|---|---|---|
| B (re-verified, no boss multipliers) | spaced | 3 x 5 | 0 / 15 | none, none, none | 24 to 45 (mean 33) | 78 to 94% (mean 87%) | 5.3 |
| B | naive | 2 x 4 | 0 / 8 | none, none | 22 to 32 (mean 27) | 34 to 64% (mean 53%) | 18.5 |
| A (shipped multipliers) | spaced | 3 x 5 | 0 / 15 | none, none, none | 49 to 100 (mean 71) | 88 to 95% (mean 92%) | 11.7 |
| A | naive | 2 x 4 | 0 / 8 | none, none | 42 to 59 (mean 51) | 63 to 74% (mean 72%) | 39.8 |

| Bundle, policy | Damage taken on losses, by source |
|---|---|
| B spaced | contact 31%, unlabelled 22%, sweep 21%, charge (body) 15%, fan 10%, projectiles 1% |
| B naive | fan 26%, sweep 26%, charge (body) 21%, contact 15%, unlabelled 8%, dash combo 3% |
| A spaced | contact 31%, unlabelled 26%, sweep 19%, charge (body) 13%, fan 9%, projectiles 3% |
| A naive | sweep 25%, charge (body) 23%, fan 20%, unlabelled 18%, contact 13% |

What changed: the charge's share of damage fell from 35 to 52% to 12 to 23% (the floor jump now clears it when timed). Survival is longer: on B, spaced lasts 33 s against 23 s before, and naive 27 s against 21 s. Still no win with either policy on either bundle (0 of 46 again). The best try is naive on B, which left the boss at 34%.

What kills it now:
- *spaced*: it barely attacks (5 swings a try). Contact with the boss's body is the largest single source (31%): the boss walks into the player during the waits, and the half-second it takes to turn and step back is too slow to keep clear. Then the sweep (about 20%), and hits while the boss is moving that carry no label (about 22%; most likely fan shots that vanish on impact before the label is read).
- *naive*: it hits three times as often and comes closest, but the fan and the sweep (about 25% each) and the charges it still misses (about 20%) take its health in under 30 s.

The average profile, by contrast, wins at its first try with 30% health left. The gap is spacing against a boss that stalks, the sweep after a charge, and the fan: the profile's dodge still chooses among simulated futures, which neither policy can. No win screenshot.

**Fourth round: on the build with the tall-boss floors and the harmless intro** (branch g-fight4 off eddf3e4c: the body harms only across the width a running jump crosses, bomb marks, the fan's gap for a player with no dash or double jump, tall stalking bosses stop outside their melee reach, the boss is harmless through its intro). Bundles: A is the live v1 bundle (with its assets) and its shipped multipliers (hp x3.76, damage x0.5). B is that bundle through `rebalanceBundle` on this build (no model calls, 1.8 s): balance `bug_walker.damage 1.25, noise_flyer.damage 1.25` (no boss multiplier), the average profile wins Metastable at try 1 in 30.9 s with 77% of its health lost, verdict ok, and the creator's line is "Playtested for a balanced game: our average player beat Metastable on the first try and finished in about 2 minutes." The policies are those of round 3, unchanged, same runs x tries.

Script changes this round, none of them read by a policy's decisions:
- `--policy steady` (new, its own row): naive's movement and dodging exactly, the same drawn person (reaction, reach, lateness), with one attack press 0.9 to 1.1 s apart whenever the boss is in reach. Rules in the script header.
- Hit labels are measured (the lead's review finding m4), from the `src` of the sim's `player_hurt` event: who dealt the hit (boss, minion, object, world) is measured; a boss hit without the sim's own body overlap (20% shrink) is measured as not the body; with the overlap, a hit whose damage equals the boss entity's contact damage at that moment is the body, any other is the attack under way (on Bit Bounce the body deals 16 on B and 8 on A, the attacks 11 and 6, so the split is clean). The old guess is kept only for events without `src`, marked "guess:".
- The jump-lag measurement took Bit Bounce's floor (y 23) as a constant; it now takes the lowest feet seen in the arena. On this arena that is the same 23, so no decision changes.

B spaced, B naive and B steady were run first, before the label fix (guessed labels, the round-3 labeller); A naive, A spaced and a second sample of all three B rows were run after it (measured labels). The fight results of both B samples stand; only the after-fix samples have measured damage sources.

| Bundle | Policy | Runs x tries | Tries won | First win per run | Seconds per try | Boss health left on losses | Attack presses per try |
|---|---|---|---|---|---|---|---|
| B (re-verified, no boss multipliers), before the label fix | spaced | 3 x 5 | 0 / 15 | none, none, none | 24 to 63 (mean 42) | 69 to 94% (mean 83%) | 6.0 |
| B, before the label fix | naive | 2 x 4 | 0 / 8 | none, none | 22 to 29 (mean 26) | 41 to 62% (mean 53%) | 18.0 |
| B, after | spaced | 3 x 5 | 0 / 15 | none, none, none | 21 to 47 (mean 40) | 75 to 91% (mean 84%) | 6.0 |
| B, after | naive | 2 x 4 | 0 / 8 | none, none | 22 to 31 (mean 27) | 44 to 67% (mean 54%) | 19.1 |
| A (shipped multipliers), after | spaced | 3 x 5 | 0 / 15 | none, none, none | 47 to 102 (mean 74) | 90 to 95% (mean 93%) | 11.5 |
| A, after | naive | 2 x 4 | 0 / 8 | none, none | 47 to 68 (mean 54) | 61 to 82% (mean 69%) | 41.9 |

The additional policy, never mixed with the two:

| Bundle | Policy | Runs x tries | Tries won | First win per run | Seconds per try | Boss health left on losses | Attack presses per try |
|---|---|---|---|---|---|---|---|
| B, before the label fix | steady | 3 x 5 | 0 / 15 | none, none, none | 23 to 70 (mean 40) | 25 to 75% (mean 52%) | 17.8 |
| B, after | steady | 3 x 5 | 0 / 15 | none, none, none | 20 to 64 (mean 36) | 34 to 78% (mean 59%) | 16.2 |

Damage taken on losses, by source. Measured rows (after the fix): "body" is measured (the sim's overlap and the body's damage amount); "attack, not identified" is a boss hit measured as not the body, dealt when no attack was under way by the time the events were read (a shot gone on impact, or a strike on the tick its pattern ended); the named attacks are strikes measured as not the body during that pattern. Every hit in every row was dealt by the boss: no minion, object or world damage at all.

| Bundle, policy | Damage taken on losses, by source |
|---|---|
| B spaced (measured) | body 65% (during a sweep's warning 24%, a charge 18%, no attack 13%, a fan 11%), attack not identified 31%, sweep 3%, other attack 1% |
| B naive (measured) | body 83% (sweep 28%, charge 24%, fan 20%, no attack 7%, slam and dash combo 4%), attack not identified 10%, sweep 5%, dash combo 1% |
| B steady (measured) | body 70% (fan 24%, sweep 18%, charge 14%, no attack 11%, dash combo 4%), attack not identified 21%, sweep 8%, charge 1% |
| A spaced (measured) | body 62% (no attack 23%, sweep 16%, charge 15%, fan 8%), attack not identified 36%, other strikes 3% |
| A naive (measured) | body 78% (sweep 25%, fan 22%, charge 18%, no attack 13%), attack not identified 17%, sweep 4%, charge 1% |
| B spaced (guessed, before) | contact 31%, unlabelled 24%, sweep 19%, fan 13%, charge 11%, projectiles 1% |
| B naive (guessed, before) | sweep 31%, fan 24%, charge 18%, unlabelled 12%, contact 11%, rain 3%, dash combo 2% |
| B steady (guessed, before) | sweep 25%, fan 18%, unlabelled 16%, contact 16%, charge 16%, dash combo 4%, other 3% |

What it says: still no win: 0 of 99 tries on this build (38 before the label fix, 61 after), and 0 of 209 across the four rounds. The best try is steady on B, which left the boss at 25% after 51 s. The measured labels change the picture of round 3: what the guess called "sweep", "fan" and "charge (touching)" is, for most of it, the boss's body, hit while that attack's warning was showing. The body is 62 to 83% of all damage taken, on both bundles and under every policy. The real attacks (sweep strikes, shots) are 17 to 38%.

What kills the player now:
- *naive*: the body, 83%. A trace of one try on B (`--trace`) shows how: the person walks up to weapon reach while the boss, after a charge, walks back toward them; the two close at once, and the person's 0.2 s lateness in stopping carries them inside the body. The width floor works as designed (for Metastable at scale 2 and Sparky at speed tier 3 the body harms within about 1.6 tiles of its middle, about 0.4 inside its 2-tile half-width), but that still leaves a harmful core that a person running up meets. Then charges that start right next to the player (no run-up to jump over), 24%. It loses about 4 health a second and lasts 27 s; to win it needs about 58 s at its rate of hits.
- *steady*: the body, 70%, the same way, but it loses health more slowly (2.7 to 3.1 a second against naive's 4.0 to 4.2) with the same movement; why fewer swings cost less health is not measured here (likely each swing holds the player in place a moment). It deals less damage a second, so it ends at about the same boss health, but its best tries (25%, 30%, 34% left) are the closest any scripted player has come.
- *spaced*: the body, 65%, and unidentified attacks, 31%. It attacks six times a try and leaves the boss at 75 to 91%; spacing alone does not keep it out of the body.
- *A* (shipped multipliers) is the same at half the damage: the fights last twice as long and the boss's four times the health is never close.

The next smallest change (not made):
- *In the policy's realism*: count the boss's own approach when walking up. A person who sees the boss coming stops earlier: stop where the gap closes to reach at both speeds within the stop lateness, instead of only one's own. This is the one mechanism behind most of the body damage in naive and steady, and a person does it without planning. It is a change to the policy, so it is a new round, not a fix.
- *In the game's fairness*: a tall boss's body that is not charging or dashing could harm only when the boss moves into the player, not when the player walks into a standing or warning boss (as the side wall's margin does for walls), or the stalking stop distance could hold while the player approaches as well as while the boss does. Either removes the "walked into it at reach" hits; the first is the smaller change and leaves charges as they are.

No win screenshot exists; the mid-fight screenshots of this round were not kept.

**Fifth round: the body rule** (2026-12-14, worker g-body; branch g-body = the difficulty branch at d71727e0 plus stream C's rule 26a25bf7, cherry-picked because a merge of 26a25bf7 brought 51 other commits and conflicted; the four conflicted files were resolved to keep both the tall-boss floors and the rule, and come out identical to stream C's own resolution on its branch). The rule, `FEEL.bossBodyInAttackOnly` in `packages/sim/src/feel.ts` (on): a boss's body deals contact damage only while a pattern marked `body` (charge, dash_combo) strikes, after its tell; never in idle, stalk, recovery, transition or intro. The rule-off comparisons below are the same tree without the cherry-pick (d71727e0, in a separate worktree), which is the switch's off behaviour by the commit's own claim; nothing was committed with the switch off.

Bundles. A is the live v1 bundle with its shipped multipliers (hp x3.76, damage x0.5). B is A through `rebalanceBundle` on this tree (no model calls, 3.2 s): balance `bug_walker.damage 1.25, noise_flyer.damage 1.25` (no boss multiplier, as in rounds 3 and 4), verdict ok, the average profile wins Metastable at try 1 in 33.4 s with 44% of its health lost (77% in round 4), and the creator's line is "Playtested for a balanced game: our average player beat Metastable on the first try and finished in about 2 minutes." The policies are round 4's, unchanged. A run is one drawn person and ends at its first win (the script's rule since round 2), so a run that wins at try 1 has one try. The machine was loaded (other streams' suites): a try took 2 to 2.5 times its game time on the wall clock, so B spaced was cut to one run and the A rows to one run each to fit the hour.

| Bundle | Policy | Runs, tries | Tries won | First win per run | Seconds per try | Boss health left on losses | Attack presses per try |
|---|---|---|---|---|---|---|---|
| B (re-verified, no boss multiplier) | naive | 3 runs, 3 tries | **3 / 3** | try 1, try 1, try 1 | 28 to 43 (mean 35) | no losses | 38.7 |
| B | steady | 3 runs, 5 tries | **3 / 5** | try 1, try 1, try 3 | 63 to 85 (mean 74) | 6 and 9% | 39.6 |
| B | spaced | 1 run, 5 tries | 0 / 5 | none | 78 to 107 (mean 88) | 42 to 69% (mean 56%) | 17.4 |
| A (shipped: hp x3.76, damage x0.5) | naive | 1 run, 3 tries | 0 / 3 | none | 115 to 167 (mean 142) | 9 to 23% (mean 14%) | 123.7 |
| A | steady | 1 run, 3 tries | 0 / 3 | none | 124 to 164 (mean 142) | 44 to 53% (mean 49%) | 66.7 |
| A | spaced | 1 run, 2 tries | 0 / 2 | none | 113 to 133 (mean 123) | 82 to 88% (mean 85%) | 23.5 |

Round 4 on the same bundles, for comparison: B naive 0 / 8 (boss left 44 to 67%), B steady 0 / 15 (34 to 78%), B spaced 0 / 15 (75 to 91%), A naive 0 / 8 (61 to 82%), A spaced 0 / 15 (90 to 95%).

Health left at the wins (100 minus the damage taken; the win screen's health includes the Heart Battery the boss drops, so the script's own "health left" on a win is not used): naive 26, 78 and 67%; steady 13, 15 and 37%.

Damage taken, by source (all tries of the row; measured from `player_hurt.src` as in round 4). "Body in a body attack" is a hit with the bodies overlapping and the damage equal to the boss's contact damage at that moment, during a charge or dash_combo. "Not identified": dealt by the boss with no overlap, no pattern under way and no boss shot within 1.5 tiles when the events were read (with the rule on it cannot be the body, which deals nothing outside a body strike); most likely the fan's and the rain's shots, which vanish on impact before the label is read. "Strike, pattern ended": the bodies overlapped and the damage was an attack's, not the body's.

| Bundle, policy | Damage taken, by source |
|---|---|
| B naive (wins only) | not identified 43%, body in a charge 26%, body in a dash_combo 17%, rain 9%, minion (bug_walker) 6% |
| B steady | not identified 47%, body in a dash_combo 15%, minion (bug_walker) 14%, strike with pattern ended 7%, body in a charge 7%, dash_combo strike 5%, sweep 2%, charge strike 2% |
| B spaced | not identified 86%, charge strike 6%, strike with pattern ended 4%, body in a charge 2%, minion 1% |
| A naive | not identified 43%, body in a charge 16%, body in a dash_combo 12%, minion (bug_walker) 10%, rain 8%, sweep 4%, charge strike 4%, strike with pattern ended 2%, summon 2% |
| A steady | not identified 51%, body in a charge 22%, strike with pattern ended 12%, sweep 8%, charge strike 4%, body in a dash_combo 2%, minion 1% |
| A spaced | not identified 91%, strike with pattern ended 6%, body in a charge 3% |

The body outside a body attack: **0 damage in every row** (round 4: 62 to 83% of all damage). The rule does what it says in the real player.

Punching-bag check. No try of any policy was won, or played, without being hurt: the least damage in a winning try is 22 (B naive, run 2: a charge's body and one unidentified hit), and every try of every row took damage. The attacks that landed, identified: charge (its body and its strike), dash_combo (body and strike), rain, sweep, the summoned bug_walkers; plus the unidentified shots. Never identified as landing in any row: **slam** (phase 2) and **fan** by name; the fan is most likely inside "not identified" (it is the phase-1 attack that hits from range, and spaced, which stands off at three tiles in phase 1, takes 86% of its damage as unidentified), so slam is the one attack with no landed hit in any of the five rows. The boss is not a punching bag: it still kills naive on A and spaced on both bundles, and steady on B loses two tries in five at 6 to 9% boss health.

The win. Screenshot `g-shots/boss-fight-body-rule-win.png` (the win screen of B naive, run 3: 0:42, 512 damage dealt, 33 taken). Its log line:

`B run 3 try 1: won after 43.4 s, health left 100%, boss left 0% (76 s wall, 43 attack presses) [naive, reaction 0.39] damage taken: boss: body (during charge) 11, boss: not the body, no attack under way 11, boss: body (during dash_combo) 11`

(The other two naive wins: run 1 at 33.3 s, 74 damage taken; run 2 at 28.3 s, 22 taken.)

**Tick Tock Climb v3 (the lead's second bundle), rule on: not measured.** The bundle at its published numbers (`docs/study/2026-12-14-b/data/clockwork-mouse/bundle-v3.json` on the integration branch: `brass_owl.hp x0.8, brass_owl.damage x0.18`) loads and the script finds the bot's situation at the owl (met after 319 s, in clock_face), but in both naive tries the person never engaged: 180 s each, 0 attack presses, no damage either way, boss at 100%. The mid-fight screenshot shows the owl's intro card and boss bar up, the owl standing at the arena's right edge on the floor and the player at the bottom middle; why the policy never walked up is not diagnosed (most likely the script's approach does not fit this arena or this boss's position; the intro also offers a skip button). Making it work is new work on the script, so it was stopped there; steady and the rule-off comparison were not run.

**The simulation side, rule on.** `human-table.ts` on the Bit Bounce fixture (the spec as written, with the engine's own multipliers):

| Difficulty | Profile | Rule | Usual try | First try | Seconds | Health lost | Verdict | Multipliers |
|---|---|---|---|---|---|---|---|---|
| relaxed | newcomer | off | 1 | 100% | 41.4 | 39.2% | ok | hp x1, dmg x1 |
| relaxed | newcomer | on | 1 | 100% | 40.9 | 26.4% | ok | hp x1, dmg x1 |
| standard | average | off | 1 | 100% | 28.2 | 55% | ok | hp x1, dmg x1 |
| standard | average | on | 1 | 100% | 33.4 | 44% | ok | hp x1, dmg x1 |
| tough | practised | off | 2 | 0% | 41.2 | 86.7% | ok | hp x2.01, dmg x0.64 |
| tough | practised | on | 2 | 0% | 40.9 | 53.3% | ok | hp x2.48, dmg x0.85 |

The model loses 11 to 33 points less health with the rule; the tough window is still met, now with the boss made tougher (hp x2.48 against x2.01) rather than softer.

Every stored side-view boss (`floor-inventory.ts`: 58 bosses in 40 files; `human-table.ts` on each file at the three difficulties, one at a time, rule on: about 50 minutes on the loaded machine). 165 boss rows: 139 ok, 3 hard, 2 unproven, 2 **trivial**, and 19 rows from files whose verify fails before the human stage (no boss measured; not checked with the rule off). The two trivial rows, both new with the rule on (run again with the rule off for these two files only):

| File | Boss | Difficulty | Rule off | Rule on |
|---|---|---|---|---|
| `smoke-results/reliability-a/a_metroidvania_lite_in_a_sunken_clockwork_city.json` | drowned_regulator (ground, stalks, scale 2) | relaxed | ok: 67% won, 66.9% health lost, hp x1, dmg x0.77 | trivial: 6.3% health lost, hp x0.4, dmg x0.7 |
| `smoke-results/text-after/a_small_ember_spirit_carries_fire_up_a_frozen_mo.json` | hoarfrost (flying, hovers, scale 2) | tough | ok: 85.6% health lost at try 3, hp x2.02, dmg x0.86 | trivial: won at try 1 with 18.9% health lost, hp x1, dmg x1 |

The full rule-off pass over all 40 files was not run (it would not have finished before the deadline); so a boss that was trivial with the rule off and stays trivial is not told apart here; the two above were checked.

**Recorded tests that move with the rule on** (`scripts/heavy.sh pnpm vitest run packages/verify/src/dynamic/human packages/sim/src/boss`, nothing re-recorded): 14 failures with the rule on; the same command on the tree without the rule fails 1 (`shops.test.ts`, a 120 s timeout on the loaded machine, which passed with the rule on). So 13 move with the rule, and one more is a timeout:

| File | Test | Recorded (expected) | With the rule |
|---|---|---|---|
| `sim/src/boss/dodge-tall.test.ts` | scale 2: a running jump carries the player over a standing boss; walking into it hurts | walking into it: hurts > 0 | 0 (a standing boss is harmless: the test's second half is the old rule) |
| `sim/src/boss/dodge-tall.test.ts` | scale 2.5: the same | hurts > 0 | 0 |
| `verify/.../human/legacy.test.ts` | side_emberwake, mid bot | won, 170.3 s, damage 43, kills 16, hash fdf0e588fb489944 | won, 156 s, damage 51, kills 13, hash d2bdecb39c98630b |
| same | side_emberwake, low bot | lost, 172.8 s, damage 218 | lost, 187.1 s, damage 220 |
| same | side_emberwake, high bot | won, 160.7 s, damage 46 | won, 155.2 s, damage 79 |
| same | top_lanternfox, low bot | lost, 150.4 s, damage 278 | lost, 148.8 s, damage 269 |
| same | top_lanternfox, high bot | won, 113.1 s, damage 90 | won, 112.7 s, damage 68 |
| `verify/.../human/bitbounce.test.ts` | judges the same fight with each difficulty's own player and window: harder the tougher the game | standard's first-try share at least tough's | standard 0.33, tough 0.67 |
| `verify/.../human/fight.test.ts` | gives up after the profile's patience (bossTries), or the tries asked for, or the deadline | the newcomer does not win (won = false) | won = true |
| `verify/.../human/plain.test.ts` | is off by default, and then the fight is exactly as before the option existed | digest 12bd3d48dd4406a0 | 15efa61d1c623211 |
| `verify/.../human/purse.test.ts` | the boss rush at standard: never calls a boss too hard short of its floors... | main run lost | won (the test's setting no longer arises) |
| `verify/.../human/lost-at-boss.test.ts` | is tuned by the human stage and then finished | main run lost at the Ink Warden | won (the test's setting no longer arises) |
| `verify/.../human/tough.test.ts` | Tick Tock Climb verified again as tough: inside the tough window... | first-try share <= 0.4 | 1 |
| `verify/.../human/fixtures.test.ts` | top_lanternfox: is deterministic | (timed out at 120 s; not a value change, likely load) | |

These agree with stream C's list from its own base (legacy 5 runs with the same numbers, bitbounce, fight, tough, lost-at-boss), plus dodge-tall's "walking into it hurts", plain's digest and purse's lost main run, which its list did not name.

**What it says.** With the body harmless outside its two body attacks, the scripted real player beats re-balanced Bit Bounce for the first time in five rounds: naive won all 3 of its runs at the first try, steady 3 of 5 tries (every run won), after 0 of 209 tries over rounds 1 to 4. The body's share of damage outside a body attack went from 62 to 83% to 0. The fight did not become a punching bag: every try was hurt, the narrowest win left 13% health, naive and steady still lose the shipped bundle A (hp x3.76) and spaced, which barely attacks, loses B. The one attack that never landed is slam. On the simulation side the human model now loses less health (Bit Bounce standard 55% to 44%), two stored bosses become "trivial" (drowned_regulator at relaxed, hoarfrost at tough), and 13 recorded tests move; none were re-recorded. My reading: the rule removes the fault that made Bit Bounce unwinnable for a person, and the evidence supports switching it on in the next round, with the tests above re-premised or re-recorded and the two trivial bosses re-tuned by the republish check.

### What was found on the way (and changed)

- **Each imperfection alone must not decide a fight.** First version: a reversal kept moving the old way for the latency, and a dodge not chosen well was any of four other plans; either alone turned fights the mid bot won comfortably into losses. Now a reversal stops first, a start from rest takes half the latency, and a poorer dodge is the second or third best plan. Ablation on both fixture bosses: each component alone costs one win in six; together they give practised 4/6, average 2/6, newcomer 0/6 at the first try on a boss the mid bot beats 6/6.
- **The person's clock is not the game's clock.** Timers inside the model used simulation ticks, which restart on every attempt; later attempts never attacked. They use the person's own count of ticks played.
- **A missed jump must not change the route.** Keeping the state after a mistimed jump left the bot in places its navigator could not leave (a false softlock on Emberwake's climb). A miss now costs the time of the fall and a retry; after five misses of one jump it is reported (`human.jump_tight`) and then made. The health a fall would cost is not counted.
- **Learning single warnings does not show between attempts**: all seven of Metastable's patterns present as two warning shapes, seen a dozen times within the first attempt. What carries over is knowledge of the fight as a whole (`Human.edge`, per attempt at that boss), acting on hit timing, movement lateness, reactions and the choice of a way out. Shipped boss, average player, mean boss health left by attempt: 42, 38, 38, 25, 32, 14%.
- **A budget in wall-clock time made results depend on machine load** (two fixture checks failed only while other tests ran). Steering is budgeted in simulated seconds (`HUMAN_FIGHT_SECONDS`); the clock is an outer limit (20 times the nominal budget, or the time left on the job when the caller gives it), and a boss it cuts is reported as `human.boss_unmeasured`.
- **The bot offers an attack only every 0.12 s**, so a person's real press gap is the profile's rounded up to the next offer (average 0.33 s becomes about 0.39 s) and a declined chance costs 0.12 s, less than `attackUptime` suggests. Known; the windows were set with it in.

### The fairness floor's proof (tall bosses) (2026-12-14, worker g-floor)

**The floor as it stands.** Side view, a boss on the ground that is tall for the player's jump (0.9 of its height above `FAIR.sideBodyTall` of the jump height): its body harms only within `FAIR.sideBodyClear` of the jump height above its feet (`harmBand`, the charge fix: a floor jump clears a charge, and the charge and dash_combo warnings show that band), and now also only within `harmHalfWidth` of its middle (`FAIR.sideBodyCross`, this round: a running floor jump crosses the harmful part while the feet are above the band, with a fifth to spare). Both are in `packages/sim/src/boss/helpers.ts`, applied by `contactDamage`, Infinity for every other boss (normal size, flying, top view, or already narrow enough for the player's run), so those fights replay byte for byte.

**The proof.** The sim's dodge proof (`dodge-suite.ts`: the telegraph-reading oracle survives each pattern for 1,500 ticks at attack speed 5) only ever ran a standing boss of normal size against a player with a dash and a double jump. `packages/sim/src/boss/dodge-tall.test.ts` adds the smallest kit a side-view player can have (walk and one jump, speed and jump tier 1, no dash, no double jump) against bosses at 1, 2 and 2.5 times the size (the compiler clamps `look.scale` to 0.8..2.5), standing and walking at the player (`stalk`). The oracle was taught what the player is told: the band and the width (it sees the warnings), and among plans hit at the same moment it now prefers the one that leaves the danger soonest. The normal suite runs the body-wide patterns at scale 2 standing, the crossing and corner tests, and scripted dodges where the oracle's look-ahead is too short; `GEN_DODGE_MATRIX=1` runs the whole table below (about 25 minutes) and fails on any gap not listed in `KNOWN_GAPS` with its reason.

The oracle's tie-break is held apart from the floors by `oracle-tiebreak.test.ts` (review note n1): on the dodge suite as it was (a normal-size boss against a dash and a double jump, where no floor applies), the oracle without the tie-break takes no hit in any of the 36 pattern and view cases, and with `GEN_DODGE_MATRIX=1` its path is the same with and without it in every case. So the tie-break loosens nothing the old proof proved; it only matters where the old oracle had no plan without a hit.

Hits the oracle took in 1,500 ticks, smallest kit; "a → b → c" is before (the charge fix only) → after the first round → after the second (fan and stalk, where it changed anything); "ok" is no hit.

| Pattern | stand x1 | stand x2 | stand x2.5 | stalk x1 | stalk x2 | stalk x2.5 |
|---|---|---|---|---|---|---|
| charge | ok | ok | ok | ok | ok | ok |
| slam | ok | ok | ok | 1 | 0 → 1 | 0 → 1 |
| fan | 2 → ok | 4 → 2 → ok | 3 → 1 → ok | 14 → 12 → 3 | 14 → 12 → 11 | 14 → 12 → 10 |
| ring | ok | ok | ok | 6 → 5 | 2 → 4 | 4 |
| spiral | ok | ok | ok | 2 | 2 | 2 |
| aimed_burst | ok | ok | ok | 1 | ok | ok |
| rain | ok | ok | ok | ok | ok | ok |
| summon | ok | ok | ok | 1 | 3 → ok | ok |
| laser_sweep | 11 → 4 | 11 → 7 | 4 → ok | 3 → 2 | 3 → 2 | 2 → 1 |
| leap | 4 → 3 | 7 → 8 | 7 | 4 → 2 | 10 | 10 |
| teleport_strike | ok | ok | ok | ok | ok | ok |
| wall | ok | ok | ok | ok | ok | ok |
| spikes | 1 → ok | 1 → ok | 1 → ok | 2 → ok | 1 → ok | 2 → ok |
| shield_phase | ok | ok | ok | ok | 1 → ok | 1 → 2 → ok |
| bomb_lob | ok | 4 → ok | 4 → ok | 2 | 3 → 1 | 7 → 2 |
| sweep_melee | ok | ok | ok | 1 → ok | 1 → ok | 1 → ok |
| dash_combo | ok | 1 → ok | 1 → ok | ok | 1 → ok | 1 → ok |
| enrage | ok | ok | ok | 1 → ok | 0 → 1 | 1 → ok |

**What failed, and what was fixed.**

| Found | Cause | Fix | Test |
|---|---|---|---|
| Nobody without a dash or a double jump can get past a standing boss at twice the size, so any corner it walks them into has no way out (the "body contact" of the scripted Bit Bounce fight) | At speed tier 1 a running jump crosses about 3 tiles while the feet are above the band; the body harmed across 3.8 (4.6 at 2.5) | `FAIR.sideBodyCross` 0.8 and `harmHalfWidth`: harm only within the width that jump crosses. Bosses it touches: scale above about 1.7 at speed tier 3, 1.9 at tier 4, 2.2 at tier 5 | `dodge-tall.test.ts`: a running jump carries the player over a standing boss at 2 and 2.5 (walking into it still hurts); cornered by a walking boss, a jump gets out over it. All four fail with the floor switched off |
| dash_combo at 2 and 2.5 hit a player who jumped it | The dash is short and stopped under the airborne player, who landed on the body | The same width floor (the player carries on across) | Oracle survives dash_combo at scale 2 |
| bomb_lob at 2 and 2.5: a bomb burst where nothing was marked, then two fire pools left no floor between them | A target beyond what an arc under the shot-speed cap reaches got a clamped launch speed and fell short. At every size for far targets; a tall boss throws from higher up and the scattered marks are farther | Targets move in to the farthest spot an arc under the cap reaches (`lobReachX` in `ai/archetypes/lobber.ts`), so each mark is where its bomb lands. Targets in reach are unchanged | `boss/bomb-marks.test.ts` (fails without the fix: bursts 1.3 to 4.3 tiles from the nearest mark) |
| spikes (1 hit at every size) | Oracle: a plan hit in the same tick as every other was chosen on cost alone | The oracle's tie-break (test-only) | Matrix |
| fan, side view, no dash and no double jump (every size; probably the "unlabelled hits" of the scripted Bit Bounce fight) | Seven shots 10 degrees apart (five at power 1 and 2, 15 degrees) leave gaps shorter than the player inside about 11 tiles, aimed at the player's middle: no single jump clears it | Second round, agreed with stream C: against a player with neither a dash nor a double jump the fan leaves out the shots that would cross the spot the player stood on when the aim locked within the player's height plus `FAIR.sideFanGap` (0.7, the side-view wall's margin) of where a full jump from there puts the body. Standing still is still hit; a jump timed to the volley goes through. With a dash or a double jump the fan is byte for byte as before (`fanGap` in `boss/patterns/fan.ts`) | `dodge-tall.test.ts`: the oracle survives the fan at 1, 2 and 2.5 with a standing boss, and a player standing still is hit |
| Cornered by a walking boss: sweep_melee (every size), shield_phase (2 and 2.5) | Their reach is measured from the boss's middle and grows with its width (`sweepR` = half-width + 2, `burstR` = half-width + 2.2); `stalk` stopped at 2.5 tiles plus half its width, middle to middle, leaving the player inside it, and crossing over the boss takes about the 0.5 s warning of attack speed 5 | Second round, agreed with stream C: a tall grounded boss (the height floor applies) that has sweep_melee or shield_phase in any phase, walking at a player with less room behind them than that reach, stops (measured across the floor) outside that reach plus the player's half-size plus `FAIR.sideStalkClear` (0.4) (`stalkClear` and `cornered` in `boss/movement.ts`). A player in the open is walked up to as before (third round, after review: keeping away from every player made a boss that only sweeps harmless to one who stands still). Every other boss keeps its distance | `dodge-tall.test.ts`: the oracle survives both with a walking boss at 2 and 2.5, and a stalking scale-2 or 2.5 boss with only a sweep still hits a player standing in the open; the matrix at every size |

No switch for the second round: with both changes on, nothing recorded moved (the whole sim package with its golden hashes, `packages/pipeline/src/elements`, `human/bitbounce.test.ts` and `human/legacy.test.ts` pass unchanged), so per stream C's condition both are on. The third-round change to the stalk distance (only a cornered player is kept out of reach) does move one recording: the Bit Bounce digests in `packages/verify/src/dynamic/human/plain.test.ts` ("is off by default": `26f3d8bc55b11189` becomes `12bd3d48dd4406a0` for the spec as written), because Metastable now walks up to a player in the open as it did before the second round. Not re-recorded; the lead decides between re-recording and a switch.

**What is left, and why it is not fixed here.**

- **fan with a walking boss (every size).** Fixed for a standing boss (below); with a walking boss the oracle still takes hits at every size, and it fails the fan with a walking boss with the full kit too, so these stay in `KNOWN_GAPS` as the oracle's.
- **leap and laser_sweep: the oracle's limits, not the game's.** A leap lands 0.6 s after its tell ends, beyond the plans the oracle compares; a person who runs from the mark once it stops following them gets out with room to spare (0.85 s to cover 3.6 tiles at 6 tiles a second; at 2.5, 4.1 tiles). The laser's beam at knee height is cleared by a jump started in the last fifth of the tell; the head-height one by standing. Both are proven by scripted dodges in `dodge-tall.test.ts` at 2 and 2.5.
- **slam, ring, spiral, bomb_lob, aimed_burst, summon, enrage while walking.** The oracle fails these at every size and with the full kit too (dash and double jump, tier 3: fan, ring, rain, laser, spikes, spiral and summon fail with a walking boss); the dodge suite never had a moving boss. Not a floor question; listed in `KNOWN_GAPS` so the matrix shows any new one.

**What a person is shown of the floors** (review note n2). The charge and dash_combo warnings are drawn as tall as the harm band, sitting on the boss's feet (`chargeBand`, drawn by `packages/runtime/src/render2d/telegraphs.ts` and `render3d/telegraphs.ts` like every warning). Nothing shows the band on a boss that stands or walks, and nothing shows the narrower harmful width (`harmHalfWidth`) at all: a person learns that the outer part of a big boss's body and the top of it are harmless only by touching them. The oracle is given both, so its proof is of what can be done, not of what a person can read. That is a gap for the visuals stream: a body outline or shading that shows the harmful part of a tall boss.

**Which stored games these fixes change, and how.** These are fairness fixes in the sim. They make some fights in games already published easier, and those games are not re-verified by them; the republish check (`reverify` in `packages/pipeline/src/rebalance.ts`) re-measures a game when it is republished and will show the change in its balance and its playtest line. What each fix touches:

- the height floor (the charge fix) and the width floor: a grounded side-view boss tall for the player's jump tier (and, for the width, too wide for the run speed tier), at any time in its fight;
- the fan gap: every side-view boss with `fan`, of any size, whenever the player has neither a dash nor a double jump at the volley;
- the bomb marks: every side-view boss with `bomb_lob`, of any size, when a target is farther than an arc under the shot-speed cap reaches;
- the stalk distance: a tall stalking boss with `sweep_melee` or `shield_phase`, while the player is cornered.

The table is printed by `pnpm --filter @gen/verify exec tsx packages/verify/scripts/floor-inventory.ts --md` over every stored bundle (`packages/pipeline/smoke-results/**`, `evals/**`, `docs/study/*/bundles`, `packages/verify/src/dynamic/**` fixtures) and the spec fixtures, listing each side-view boss any fix can touch. "Dash/double jump at the boss": "yes" when the player starts with it, "no" when nothing in the game grants it, "unknown" when an item or a `grant_ability` action grants it somewhere (whether before the boss is not derived). "unless dash or double jump picked up": the fan gap is on for that fight if the player has picked up neither by then.

| File | Game | Boss | Scale | Movement | Body | Jump/speed tier | Height floor | Width floor | Fan gap | bomb_lob marks | Stalk distance | Dash at the boss | Double jump at the boss |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| `packages/spec/src/fixtures/side_emberwake.ts` | Emberwake | rime_warden | 1.2 | stalk | ground | 3/3 |  |  | unless dash or double jump picked up |  |  | unknown | no |
| `packages/pipeline/smoke-results/a_boss_rush_against_the_four_seasons.json` | Turn of the Year | harrow | 1.8 | patrol | ground | 4/4 | yes |  |  |  |  | unknown | yes |
| `packages/pipeline/smoke-results/a_boss_rush_against_the_four_seasons.json` | Turn of the Year | hiemal | 1.6 | stalk | ground | 4/4 | yes |  |  |  | yes | unknown | yes |
| `packages/pipeline/smoke-results/flesh-a/make_minecraft.json` | Blockwild | king_grumblock | 2 | patrol | ground | 4/4 | yes | yes |  | far targets |  | no | yes |
| `packages/pipeline/smoke-results/flesh-b/a_side_scrolling_platformer_about_a_fox_who_coll.json` | Lanternfox | grimfeather | 2 | hover | flying | 3/3 |  |  | unless dash or double jump picked up |  |  | unknown | unknown |
| `packages/pipeline/smoke-results/open-d/an_open_world_fantasy_kingdom_where_you_ride_a_h.json` | Clover and the Crag | emberwing | 2 | hover | flying | 3/3 |  |  | unless dash or double jump picked up |  |  | unknown | unknown |
| `packages/pipeline/smoke-results/open-d/an_open_world_pirate_archipelago_where_you_sail.json` | Brine and Blade | the_kraken | 2 | hover | ground | 3/3 | yes | yes | unless dash or double jump picked up |  |  | unknown | unknown |
| `packages/pipeline/smoke-results/regional-check/a_boss_rush_against_the_four_seasons.json` | Four Crowns | old_harrow | 2 | stationary | ground | 3/4 | yes | yes |  |  |  | yes | yes |
| `packages/pipeline/smoke-results/regional-check/a_boss_rush_against_the_four_seasons.json` | Four Crowns | frost_marshal | 1.4 | patrol | ground | 3/4 | yes |  |  |  |  | yes | yes |
| `packages/pipeline/smoke-results/regional-check/a_hard_precision_platformer_about_a_paper_bird_e.json` | Kindling Wings | the_blaze | 2 | patrol | ground | 3/4 | yes | yes |  |  |  | yes | unknown |
| `packages/pipeline/smoke-results/regional-check/a_metroidvania_lite_in_a_sunken_clockwork_city.json` | Brassdeep | the_regulator | 2 | patrol | ground | 3/3 | yes | yes |  |  |  | yes | no |
| `packages/pipeline/smoke-results/regional-check/a_paper_boat_saves_the_books_of_a_library_that_i.json` | Paper Boat, Rising Tide | gloomwater | 2 | hover | flying | 3/3 |  |  | unless dash or double jump picked up |  |  | unknown | unknown |
| `packages/pipeline/smoke-results/regional-check/a_small_ember_spirit_carries_fire_up_a_frozen_mo.json` | Last Ember | frost_warden | 2 | stalk | ground | 3/3 | yes | yes | unless dash or double jump picked up |  | yes | unknown | unknown |
| `packages/pipeline/smoke-results/reliability-a/a_boss_rush_against_the_four_seasons.json` | Four Crowns | bloomwarden | 1.3 | stalk | ground | 3/4 | yes |  |  |  | yes | yes | unknown |
| `packages/pipeline/smoke-results/reliability-a/a_boss_rush_against_the_four_seasons.json` | Four Crowns | harvest_king | 1.8 | stalk | ground | 3/4 | yes |  |  |  |  | yes | unknown |
| `packages/pipeline/smoke-results/reliability-a/a_boss_rush_against_the_four_seasons.json` | Four Crowns | frost_regent | 1.6 | patrol | ground | 3/4 | yes |  |  |  |  | yes | unknown |
| `packages/pipeline/smoke-results/reliability-a/a_metroidvania_lite_in_a_sunken_clockwork_city.json` | The Drowned Mainspring | drowned_regulator | 2 | stalk | ground | 3/3 | yes | yes |  |  | yes | yes | no |
| `packages/pipeline/smoke-results/reliability-a/a_small_ember_spirit_carries_fire_up_a_frozen_mo.json` | Ember Climb | vorn | 2 | stalk | ground | 3/3 | yes | yes | unless dash or double jump picked up |  | yes | unknown | unknown |
| `packages/pipeline/smoke-results/reliability-b/a_boss_rush_against_the_four_seasons.json` | Four Crowns | bloom_stag | 1.3 | stalk | ground | 3/3 | yes |  |  |  |  | unknown | unknown |
| `packages/pipeline/smoke-results/reliability-b/a_metroidvania_lite_in_a_sunken_clockwork_city.json` | The Drowned Clock | the_tidewarden | 2 | patrol | ground | 3/3 | yes | yes |  |  |  | yes | no |
| `packages/pipeline/smoke-results/reliability-b/a_small_ember_spirit_carries_fire_up_a_frozen_mo.json` | Ember Climb | hoarfrost_warden | 2 | stalk | ground | 3/3 | yes | yes | unless dash or double jump picked up |  |  | unknown | unknown |
| `packages/pipeline/smoke-results/reliability-c/a_boss_rush_against_the_four_seasons.json` | Four Crowns | grimbark | 2 | stalk | ground | 3/4 | yes | yes |  |  | yes | yes | unknown |
| `packages/pipeline/smoke-results/reliability-c/a_boss_rush_against_the_four_seasons.json` | Four Crowns | queen_rime | 1.6 | patrol | ground | 3/4 | yes |  |  |  |  | yes | unknown |
| `packages/pipeline/smoke-results/reliability-c/a_hard_precision_platformer_about_a_paper_bird_e.json` | Paper Wings Burning | ashmaw | 2 | patrol | ground | 3/4 | yes | yes |  |  |  | unknown | unknown |
| `packages/pipeline/smoke-results/reliability-c/a_metroidvania_lite_in_a_sunken_clockwork_city.json` | Brassdeep | tidewarden | 2 | stalk | ground | 3/3 | yes | yes |  |  | yes | yes | no |
| `packages/pipeline/smoke-results/reliability-c/a_paper_boat_saves_the_books_of_a_library_that_i.json` | The Paper Boat | old_gush | 1.6 | hover | flying | 4/4 |  |  |  | far targets |  | no | yes |
| `packages/pipeline/smoke-results/reliability-c/a_rowing_adventure_across_foggy_islands_to_reach.json` | Last Light Rowing | clawback | 2 | stalk | ground | 3/3 | yes | yes | unless dash or double jump picked up |  | yes | unknown | unknown |
| `packages/pipeline/smoke-results/reliability-c/a_small_ember_spirit_carries_fire_up_a_frozen_mo.json` | Ember Climb | the_frost_warden | 2 | stalk | ground | 3/4 | yes | yes | unless dash or double jump picked up |  | yes | unknown | unknown |
| `packages/pipeline/smoke-results/savant-a/a_dungeon_crawler_where_you_are_a_goblin_account.json` | Quill and Coin | head_auditor_grumm | 1.5 | patrol | ground | 3/3 | yes |  | unless dash or double jump picked up |  |  | unknown | unknown |
| `packages/pipeline/smoke-results/savant-a/a_side_scrolling_platformer_about_a_fox_who_coll.json` | The Lantern Fox | owl_king_vane | 1.7 | stalk | flying | 4/3 |  |  | unless dash or double jump picked up |  |  | unknown | unknown |
| `packages/pipeline/smoke-results/text-after/a_metroidvania_lite_in_a_sunken_clockwork_city.json` | Brasswater | pump_warden | 1.5 | stalk | ground | 3/3 | yes |  |  |  |  | yes | no |
| `packages/pipeline/smoke-results/text-after/a_small_ember_spirit_carries_fire_up_a_frozen_mo.json` | Ember on the Peak | glacier_ram | 1.5 | stalk | ground | 3/3 | yes |  |  |  |  | unknown | unknown |
| `packages/pipeline/smoke-results/text-after/a_small_ember_spirit_carries_fire_up_a_frozen_mo.json` | Ember on the Peak | hoarfrost | 2 | hover | flying | 3/3 |  |  | unless dash or double jump picked up |  |  | unknown | unknown |
| `packages/pipeline/smoke-results/text-before/a_metroidvania_lite_in_a_sunken_clockwork_city.json` | The Stilled Hour | the_regulator | 1.8 | stalk | ground | 3/3 | yes | yes |  |  | yes | yes | no |
| `packages/pipeline/smoke-results/text-before/a_small_ember_spirit_carries_fire_up_a_frozen_mo.json` | Last Ember Up | hoarfrost_warden | 1.6 | stalk | ground | 3/3 | yes |  | unless dash or double jump picked up |  | yes | unknown | unknown |
| `packages/pipeline/smoke-results/text-check/a_small_ember_spirit_carries_fire_up_a_frozen_mo.json` | Kindle Peak | frost_warden | 2 | stalk | ground | 3/3 | yes | yes | unless dash or double jump picked up |  | yes | unknown | unknown |
| `packages/verify/src/dynamic/human/fixtures/bitbounce.v1.json` | Bit Bounce | metastable | 2 | stalk | ground | 3/3 | yes | yes | unless dash or double jump picked up |  | yes | unknown | unknown |

Side-view bosses: 53; touched by any fix: 37. Height floor: 30; width floor: 18; fan gap for certain: 0, if no dash or double jump is picked up first: 16; bomb_lob: 2; stalk distance: 13.

Bit Bounce: Metastable (scale 2, stalk, phases with sweep_melee, fan, charge, slam, rain, summon and dash_combo) against a speed 3, jump 3 player who starts with wall jump and stomp; the dash and double-jump chips exist in the game and the scripted fight in the real player had neither. So its fight changes through the height and width floors, the fan gap (while the player has neither chip) and the stalk distance (while cornered). Its republish check on this tip: the shipped version 1 (balance `bug_walker.damage` 1.25, `noise_flyer.damage` 1.25, `metastable.hp` 3.76, `metastable.damage` 0.5) re-balances to `bug_walker.damage` 1.25, `noise_flyer.damage` 1.25 with no Metastable multiplier; the live version 2 (no Metastable multiplier) stays at that balance. Both pass, with the line "Playtested for a balanced game: our average player beat Metastable on the first try and finished in about 2 minutes." (`reverify` notes for v2: "metastable: before none, after none (average player: ok, usually won at try 1)").


### Weak, and not done yet

- The profiles' numbers are researched where research exists (reaction, reading, lapses) and estimates elsewhere (attack uptime, wrong presses, learning, patience); `docs/feedback/research/human-play.md` marks which. Real play will correct them through the calibration file; until stream H's export has data they are the best available guess.
- Region falls, tight jumps, time per stage and shop prices come from one whole playthrough (one seed); boss fights from three.
- The whole-playthrough softlock of the profile is a warning (`human.stuck`), not an error: it may be the bot's limit under human inputs, not the game's.
- Fights use three bot seeds on the world seed the game ships with, which is the world people play.

### Evidence (rows of `docs/feedback/ACCEPTANCE.md` and rulings of design review 1)

Updated at each milestone. "Run" is the command; all are deterministic and need no model.

| Row | What was run | Result | Where |
|---|---|---|---|
| 6.1 profiles model the four things | `scripts/heavy.sh pnpm vitest run packages/verify/src/dynamic/human` | 75 tests pass: each behaviour on its own (`human.test.ts`), with the real sim (`fight.test.ts`), the old bots unchanged (`legacy.test.ts`) | `packages/verify/src/dynamic/human/` |
| 6.1 how the profiles fare on the reference games | `tsx packages/verify/scripts/human-table.ts` | The table under "Measured"; regional done, open worlds pending | this doc |
| 6.2 the cause, with numbers | `tsx packages/verify/scripts/bitbounce-repro.ts 10` | Finding 1 and the table "The Bit Bounce boss with the human profiles" | this doc |
| 6.2 a test holds the balance pass to the human profile | `bitbounce.test.ts` | As shipped: verdict hard for the standard profile. Re-verified: no boss multipliers, verdict ok, usual winning try within 1 to 3 | `human/bitbounce.test.ts` |
| 6.2 the live game re-balanced and replayed | Local end to end: the live v1 bundle seeded as an old-style record, re-verified and published through `publishVersion` (reason `rebalanced`) | Version 1 became version 2 with no Metastable multiplier and a `human` record; a second run changed nothing. On the live site: stream F's republish request (`"republish": ["z3kzksdssb3vbgi4"], "republishApply": true` in `infra/ops-request.json`) calls `reverify` from `@gen/pipeline` after the Milestone 1 deploy. The scripted fight in the real player: see "Deliverable 7"; not won in rounds 1 to 4 (0 of 209); won in round 5 with the body rule on (stream C, FEEL.bossBodyInAttackOnly): naive 3 of 3, steady 3 of 5 on the re-balanced bundle | `packages/pipeline/src/rebalance.ts` |
| 6.3 the sheet asks before generation | design, pipeline, server and web tests (621 pass); headless browser screenshots with the fixture pipeline | The question is on every sheet, the answer reaches `spec.meta.difficulty`, the label and the playtest line are shown | `g-shots/sheet-difficulty.png`, `progress-playtest-line.png`, `play-difficulty-tag.png`, `gallery-card-difficulty.png` |
| 6.3 a real-model run | `pnpm --filter @gen/pipeline gen "<a side-view platformer ... for my little sister who is new to games>" --no-images --answer difficulty=relaxed` (OpenAI stand-ins, $0.63, 145 s) | `meta.difficulty` relaxed; `bundle.human`: newcomer beat the boss on the first try in 49 s losing 52%, whole game 2.3 minutes, human stage 1.1 s. (The ladder simplified this game to its main path for navigation reasons of its own.) | scratch output, not committed |
| 6.4 the pass follows the difficulty | `bitbounce.test.ts` ("judges the same fight differently for each difficulty") and `fixtures.test.ts` | The shipped fight passes a relaxed game (the newcomer, with the engine's relaxed multipliers) and fails a standard and a tough one; both regional fixtures pass at all three with different multipliers | `human/` |
| 7.4 a reader of the telemetry files | `scripts/heavy.sh pnpm vitest run packages/pipeline/src/calibration.test.ts packages/verify/src/dynamic/human/calibrate.test.ts packages/verify/src/dynamic/human/calibrated.test.ts` | A non-empty file of H's shape moves detour, learning and timing error the right way and verify reports `human.calibrated`; the empty file returns the very same profile. The test against H's own aggregator output is in place and skipped until H's sample file is on the integration branch (it passed in a throwaway checkout of H's branch: 6 passed) | `packages/pipeline/src/calibration.ts`, `packages/verify/src/dynamic/human/calibrate.ts` |
| Review 8: same answer on a slow machine | `bitbounce.test.ts` ("finds the same numbers whatever the wall-clock budget"), `open/human.test.ts` (the same for the open-world pass) | Steering is budgeted in simulated seconds in both; the clock is an outer abort (20 times the nominal budget for regional games, 8 times for open worlds) and a measurement it cuts is the error `human.boss_unmeasured`, never a verdict. Found the hard way: under full-suite load a limit of 4 times still cut measurements and produced wrong verdicts | |
| Review 9: stored results before and after | `PIPELINE_HUMAN=0 tsx packages/pipeline/scripts/replay.ts packages/pipeline/smoke-results/a_*.json <new bundle> --ladder`, then the same without the switch | 6 stored regional results with specs: the same ladder path for each before and after (5 pass at the first run, the lighthouse cat goes to the last resort both times). Ladder time 26.9, 2.8, 7.6, 10.8, 1.7, 1.4 s before; 25.9, 3.7, 15.7, 9.9, 1.8, 1.6 s after | |
| Review 2: E's balance edits judged by the harness | `checkBossFight(spec, boss, balance)` exported from `@gen/verify`, tested in `bitbounce.test.ts` | E calls it; fails the shipped multipliers, passes none | `human/check.ts` |
| Review 3 and 22: one calibration type, through the host seam | same tests | `PlayCalibration` is removed; the reader takes H's `Calibration` (the blocks `pace`, `paceByDifficulty`, `bossesByDifficulty`, `fallsByDifficulty`); it reaches verify through `PipelineHost.playData?()` and `PIPELINE_TELEMETRY=0` switches it off; a host without the method (the identity test's) changes nothing | |
| Finding 6 of study round A | `human/tough.test.ts` | See Finding 2 | |
| The browser flow (rows 6.3 and 6.4 as a person sees them) | `scripts/heavy.sh --browser node apps/web/scripts/difficulty-flow.mjs --base <site with PIPELINE=fake> --out <dir>` | 5 of 5 steps pass on the merged code, about one minute | `g-shots/` |
| The replay gate | `scripts/replay-gate.sh run <out>` then `compare docs/feedback/replay/main-before.tsv <out>` | Milestone 1 commit (regional stage on, open-world pass opt-in): "34 unchanged, 1 fixed, 0 broken, 0 missing", exit 0; the fixed line is the fox courier on seed 1234 (was `playtest.timeout,balance.failed`). An earlier reading with the first open-world pass (wall-clock budget, loaded machine) broke two stored survival games with `human.boss_hard`; with the simulated-time budget both pass. Milestone 2 commit: see the hand-in note below | |
| Review 18: republish action | `packages/pipeline/src/rebalance.test.ts`, `rebalance.refuse.test.ts` (19 tests) | `rebalanceBundle(bundle, { difficulty? })` and `reverify(bundle, env)` (F's signature, with `codes` on failure) exported from `@gen/pipeline`: spec and assets byte-identical, new `balance` and `human`, `bias.*` keys carried, a refusal instead of a throw when the game would not ship. F's `republish.ts` and ops request do the publishing | |
| Review 26: PIPELINE.md says where the difficulty comes from | `docs/PIPELINE.md` | Done with the sheet work | |

### Open worlds (worker g-open, 2026-12-14)

What is built (`packages/verify/src/dynamic/open/human.ts`, `pace.ts`; the README's open-world section has the details): `OpenBot` takes an optional `Human`; the open stage runs `openHumanPass` after the mission playtests passed, with the profile for `spec.meta.difficulty`, inside `HUMAN_OPEN.budgetMs` (20 s), and puts a `HumanReport` on the report when no other stage made one. Bosses are fought by the profile from their saved start (chains, `HUMAN_SEEDS` seeds, stopped early when settled) and steered from the mid-bot balance; timers, nightfall and hunger are estimated from the bot's recorded stage seconds at the person's pace; one mission is replayed with a person to check the estimate.

Both reference games verified in full with `meta.difficulty` set to each value (`scripts/open-human.ts`, plain Node, the fixture's own seed; times are wall clock on the build machine with other work running):

| Game, difficulty (profile) | Mid-bot balance (hp, damage) | Profile before steering | Human balance | Profile after: tries, won share, seconds, health lost | Verdict | Pass ms | Verify ms |
|---|---|---|---|---|---|---|---|
| City, relaxed (newcomer) | 0.73, 0.5 | hard, 4 tries | 0.19, 0.17 | 1, 1.0, 64 s, 40% (2 seeds) | ok | 10,602 | 31,489 |
| City, standard (average) | 0.25, 0.25 | hard, 5 tries | 0.15, 0.18 | 1, 1.0, 36 s, 51% (2 seeds) | ok | 9,758 | 23,692 |
| City, tough (practised) | 0.19, 0.13 | trivial, 1 try | 0.19, 0.17 | 2, 1.0, 49 s, 71% (2 seeds) | ok | 10,841 | 27,566 |
| Survival, relaxed (newcomer) | none | hard, 4 tries | 0.35, 0.34 | 1, 1.0, 40 s, 41% (2 seeds) | ok | 20,213 | 41,721 |
| Survival, standard (average) | 0.79, 0.5 | hard, 5 tries | 0.52, 0.35 | 1, 1.0, 58 s, 121% (1 seed) | ok | 20,730 | 30,596 |
| Survival, tough (practised) | 0.86, 0.22 | trivial, 1 try | 0.86, 0.38 | 1, 1.0, 82 s, 141% (1 seed of 2 finished) | trivial (warning) | 18,941 | 35,445 |

What it says: the mid bot's balance is far from a person's in both games. A person needs the bosses at roughly half the mid bot's health multiplier and two thirds of its damage at standard; the practised player finds the mid-bot balance too easy. Health lost over 100% is healing during the fight. Steering is budget bound: an attempt costs 0.7 to 1.5 s of wall clock (about 2 ms a tick, a third of it the forward model's save and load), so the survival game's verdicts after steering often rest on one or two seeds (the report's `seeds` says how many).

Timers: the city's only timed story stage (`m5_relays` stage 1, timer tier 2) gave 42 s on the fixture's seed; the replay with a person used 29 to 33 s at every difficulty (9 to 13 s to spare). With the tier changed on seed 1 (the bot used 24 to 34 s): tier 1, 46 s, estimates 46 / 39 / 36 s for newcomer / average / practised; tier 2, 38 s, 46 / 39 / 36 (tight for relaxed and standard); tier 3, 32 s, 37 / 33 / 31 (tight for relaxed and standard); tiers 4 and 5 hit `MISSION.minTimer` (30 s), 29 / 26 / 25. The survival game has no timed stage; its first campfire comes long before nightfall at every pace; hunger was tight once for the newcomer on seed 1 (the story empties the bar 1.7 times, its food fills it 1.6 times).

The pace estimate against real replays (average profile, seed 1, every story mission without a boss, two replay seeds each): the city's missions took 0.85 of the estimate in all (0.45 to 1.16 per mission; the low ones are escapes and chases, whose length the law and the target set), the survival game's 1.18 (0.85 to 1.52; the person reads more guide lines than the bot's run shows, because the bot finishes some steps before a line is sampled).

Decisions:

- 2026-12-14: under pressure (at the wheel, a running clock, a tail, chase, escort, race or escape) the person reads on the move and does not stop to look around. Reason: deferring the pauses spent them all at once when the person left the car, and a taxi job's "get back in within 12 seconds" was lost to reading owed from the whole drive. Consequence: wayfinding at the wheel is not in the model (the person drives the bot's route); the estimate gives driving only the lapse factor to match.
- 2026-12-14: tails and escapes are paced by their target and the law, not the player; the estimate keeps the bot's seconds for them.
- 2026-12-14: a chain is played to one try past the difficulty's range, not to the profile's full patience (a practised player's ten tries would cost ten seconds a seed); a seed not won by then counts as not won within the patience.
- 2026-12-14: the budget is 20 s, not a third of `HUMAN_BUDGET_MS`: one judged boss alone takes 3 to 12 s.

Second round (2026-12-14, worker g-open):

- The pass is bounded by simulated time only: `HUMAN_OPEN.fightSeconds` (1,000 s of boss fighting per game, split as the regional stage splits `HUMAN_FIGHT_SECONDS`), fixed seeds and rounds, and a replay only for a mission a person finishes within `HUMAN_OPEN.replaySeconds` (180 s) by the estimate. The clock aborts at `abortFactor` (4) times `budgetMs` (25 s): a boss it cuts is `human.boss_unmeasured` (error), anything else `human.unproven`. Tested: identical balance and HumanReport at the default budget and at 100 times it; a zero budget gives `human.boss_unmeasured`.
- Judging and steering are the regional ones (`human/judge.ts`, moved out of `stage.ts` to break an import cycle), lean steering included. The mid bot no longer vetoes a boss made harder for the profile.
- The open ladder classes `human.boss_hard` and `human.boss_unmeasured` with `playtest.open_mission_lost` (soften the boss); `human.timer_tight` does not block.
- The two stored survival games the replay gate saw break (`make_minecraft.json`, `a_survival_game_on_a_frozen_island_where_you_hun.json`, flesh-d, seed 9153): the first pass's wall-clock budget cut steering after the first measurement on a loaded machine (both bosses measured "hard, usual try 5" before steering; the frozen island's second chain was cut by the clock). On an idle machine the old code passed them (Gloom King x0.64/x0.24, Pale Warden x1.05/x0.62). With the simulated budget both pass: Gloom King health x1.13, damage x0.25, usual try 2; Pale Warden x1.58/x0.88 (the mid-bot balance), usual try 1.5.

Pass wall clock after the change (plain Node, fixture's seed; fighting seconds used of 1,000):

| Game | Relaxed | Standard | Tough |
|---|---|---|---|
| City | 8.0 s (206) | 3.3 s (94) | 7.0 s (270) |
| Survival | 10.2 s (139) | 9.4 s (175) | 8.1 s (196) |

Cannery-row ("Fog and Rye", round A finding 6; `scripts/cannery-row.ts`):

| Row | Mid-bot balance | After the pass | Profile: tries, first-try share, health lost | 
|---|---|---|---|
| Shipped (tough, practised, no steering) | hp 1.34, dmg 0.32 | same | 1, 1.0, 83% (ok, leans easy: first-try share above 0.4) |
| Tough (practised) | 1.34, 0.32 | 1.34, 0.32 | 1, 1.0, 83% |
| Standard (average) | 1.38, 0.67 | 1.38, 0.87 | 1, 0.67, 359% |
| Relaxed (newcomer) | 1.92, 2.0 | 0.31, 0.43 | 1, 1.0, 62% |

Tough could not be made harder by multipliers: steering raised Victor Krall's damage x0.32 → 0.42 → 0.54 → 0.70 → 0.91 and the practised player still won every first try, losing 104% → 264% of their health (it heals through the fight with what it carries), so every step was the same miss and `steerHumanBoss` kept the first. What would: fewer or dearer heals before the finale, or a tie-break toward the last step in the lean's direction.

Open: the pipeline's reaction to `human.boss_hard` on an open world (the open repair ladder does not know it yet; the pass runs by default on every open-world verify); per-step pace calibration from H's file; regions outside boss fights are not measured with the profile in open worlds.

### Code review 4 (2026-12-14): what changed, what is modelled, what is deliberate

Fixes on the merged tree (`human/budget.test.ts` holds the first two):

- **A fight chain the budget cut is not judged** (finding 2). `humanFight` marks a chain stopped by the simulated-time purse or the clock (`cut`); `judgeBoss` judges complete chains only and says how many (`HumanBossResult.judged`); with none complete the boss is `unproven` and the issue is `human.unproven` with the numbers, never `human.boss_hard`. A purse overshoot is charged to the bosses that follow.
- **The creator's line says "finished" only after a won playthrough** (finding 3). Otherwise it says what happened ("... beat X on the second try in a test fight, but gave up on X after 6 tries when playing the whole game"; "... the whole game was not played through as that player for lack of time"). A playthrough that was lost, stuck or skipped makes `report.human.verdict` at least `unproven`, so nothing is borrowed from that game as proven.
- **Time** (findings 6 and 7). The stage's outer clock comes from the caller (`HumanOptions.clockMs`; the pipeline passes the time left on the job's deadline plus half the ladder's grace, at least 8 s), and is never more than 20 times the nominal budget (240 s). The whole playthrough is clock-gated in every case. `human.boss_unmeasured` (the clock ran out before or while a boss was fought) is a warning: the verdict is `unproven`, and no model repair or simplification rung is spent on it. Steering the clock cut short keeps the last complete measurement and says so. `REGIONAL_BUDGET.fullVerifyMs` is 30 s (was 20 s).
- **Measured cost** over the stored regional games (`packages/verify/scripts/human-cost.ts`, 9 games, the stage ran on the 6 that pass the earlier stages; build machine, idle): stage median 3.6 s, worst 28.7 s (a boss rush with four bosses); whole verify median 4.4 s, worst 37.2 s.
- **Region easing** (finding 8): once per enemy per run (the strongest easing any of its regions asks for, never the product), not below a multiplier of 0.35 (an absolute floor on the multiplier, not a share of what it was), the message states the final multiplier and that the game was not played again with it. A hard region makes the whole verdict `unproven`, not `hard`.
- **The sheet's help** (finding 10) is true for every game: "Sets how forgiving fights and timers are. The game is playtested at this level before you get it." For an open world on this milestone that means the bot plays every story mission with the level's settings; the human profile's pass for open worlds is not on by default yet (`HumanOptions.open`).
- **`PIPELINE_HUMAN=0`** (finding 12) is read from the host's environment in the pipeline's verify call; `process.env` remains the fallback for scripts.

What the shop fix and the region easing depend on: both happen only when the profile's whole playthrough ran and (for shops) was won. When the clock skipped it, the report says so and neither is applied.

**What the model does and does not do** (finding 9):

| The owner's words | Modelled | Not modelled |
|---|---|---|
| getting used to the controls | timing error and wrong presses are higher in the first minutes and for the first uses of each button, and fall with use | rebinding, or a control scheme that is itself confusing |
| not understanding the next step | time: reading each new instruction and line of dialogue, looking around and sometimes setting off the wrong way in a place not seen before | misunderstanding: the person always follows the engine's guide in the end; a wrong reading of an instruction is not simulated |
| a delay at each step | late starts and reversals, a person's press rate, pauses | |
| not playing perfectly | mistimed and wrong presses, lapses, panic at low health, a second-best dodge, learning a fight over attempts | a missed jump costs time and a retry, not health or a life (a deadly jump only warns: `human.jump_tight`) |
| limited patience | tries per boss before giving up; the whole game against its stated length (a warning) | `stuckMinutes` is defined and not yet used |

**Ways a game too hard for people can still ship, and which are deliberate:**

1. *The profile's whole playthrough was lost although the test fights passed.* Ships with `human.stuck` (a warning), verdict `unproven`, and a line that says what happened. Deliberate for now: the fights are measured on three seeds and the playthrough on one, so the playthrough alone is not treated as proof the game is broken. My recommendation for Milestone 2: send it back to the ladder's boss rung when the playthrough lost at a boss whose fights leaned hard, and keep it a warning otherwise; decide with round B's games.
2. *A boss the main playthrough never met.* Not measured. Not deliberate: issue #54, being fixed (`human.boss_unmet`, measured from an injected situation).
3. *The stage is skipped when earlier stages left errors.* Deliberate: such a game does not ship as it is; the ladder changes it and it is verified again.
4. *Open worlds.* The human pass is opt-in on this milestone, so an open world's bosses are balanced for the mid-skill bot as before. Not the end state: the pass with a simulated-time budget is ready for Milestone 2.

Stream E's revisions: a per-boss "harder" is to be accepted only when `checkBossFight` passes for the game's difficulty; the function is exported from `@gen/verify`, and E's production call arrives with E's own hand-in (it is not in this tree).

### Study issues #52, #53, #54 (2026-12-14, worker g-issues)

**#52: balance shrank the boss when its summons did the damage.** What was wrong, measured on Tick Tock Climb (`human/fixtures/clockwork-mouse.a.json`) with a new damage split per attempt (`human/split.ts`, from an optional `src` on the sim's `player_hurt` event, read through a new bot event tap so discarded trials do not count):

- At multiplier 1 the profile dies in phase 1 to the owl itself (the owlets come in phase 2); once it survives longer, the owlets deal 40 to 70% of the damage, and the shield they hold up (`shield_phase` with minion `owlet`) is 20 to 60% of the fight's time. The arena's own enemies (the region mix's owlets and turret) dealt nothing in these fights.
- The boss's `damage` multiplier reached the summons only until their first stagger: flyers, chargers, hoppers, ambushers and teleporters keep their contact damage aside at spawn (`ai.contact`) and restore it after a stagger, and `spawnMinion` scaled `dmg` after that copy was made. Not changed for the existing key (it would change shipped games); the new key below does not have the leak. Worth a decision by the lead.
- Health was cut to x0.4 in the first step because a single early loss extrapolates to a very long fight (the mean of `seconds / (1 - boss left)`, with fights the shield stalls at the cap counted as kill times of 700 s).

What changed: `<boss>.minions`, a new balance key the sim applies to the health and damage of that boss's summons only (and to their kept contact damage). Steering (`judge.ts`, `splitStep`) sends a damage cut to the adds first when they deal at least `HUMAN_ADDS.share` (0.35) of the damage, down to `HUMAN_ADDS.floor` (0.25), and weakens the minions first when their shield takes `HUMAN_ADDS.shieldShare` (0.25) of the fight; in a fight with adds the boss's health moves at most x`HUMAN_ADDS.hpStep` (0.8) a round, and the kill time is the median attempt (the winning attempts when inside the window). Enemies of the boss's region mix that no other region uses are steered through their own `<enemy>.damage`; shared ones are only named in the hint. New warning `human.boss_floor` (health x0.4 or damage x0.25 or less after steering), its hint naming what dealt the damage. A boss without adds is steered exactly as before.

Tick Tock Climb (`human-table.ts`, 3 seeds; before = this branch with adds steering off, which matches the table above):

| Difficulty | Before: hp, damage | Before: usual try, first try, seconds, lost | After: hp, damage, minions | After: usual try, first try, seconds, lost | Verify before, after |
|---|---|---|---|---|---|
| relaxed (newcomer) | x0.4, x0.41 | 1, 67%, 64 s, 48% | x0.64, x0.43, x0.44 | 1, 100%, 61 s, 71% | 17.9 s, 21.4 s |
| standard (average) | x0.4, x0.4 | 2, 33%, 49 s, 112% | x0.8, x0.16, none | 1, 67%, 104 s, 130% | 10.4 s, 17.3 s |
| tough (practised) | x0.4, x0.36 | 2, 33%, 45 s, 65% | x0.64, x0.4, x0.8 | 2, 33%, 57 s, 94% | 16.1 s, 52.3 s |

The owl keeps 1.6 to 2 times the health it had, and the difficulties stay in order (first-try share 100 / 67 / 33%). Standard is the weak row: its phase 1 is the owl's own attacks (74% of the damage in the hard measurement), so the cut went to the owl's damage (x0.16) and `human.boss_floor` warns. Tough costs more wall clock (five steering rounds of 100 s attempts; simulated time stays inside `HUMAN_FIGHT_SECONDS`).

Other games (`human-table.ts side_emberwake top_lanternfox bitbounce`, against this branch with adds steering off): Emberwake relaxed moved from health x0.4 (38 s, 28% lost) to x0.8 (69 s, 61% lost); Bit Bounce tough damage x0.53 to x0.55; every other row is identical. Rows of the table under "Measured" that differ from this branch's own numbers before this work (Emberwake standard damage x0.31, now x0.22; Lanternfox tough x0.91, now x0.77; Bit Bounce standard x1.26, now none; tough x2.42/x0.5, now x2.5/x0.53) moved with earlier commits, not this one.

Straw Sentinel (`pumpkin-watch`, its own difficulty standard): the stag deals all the damage in the profile's fights (176 of 176 points at standard; at tough a few from summoned field rats and the gourd mites of the waves), so adds steering changes nothing. The human stage judges it ok at multiplier 1 (usual try 1, 67% first try, 36 s, 18% lost): the "too easy" of the study was the old mid-bot window. At tough the damage reaches its ceiling (x4) and the fight still leans easy (67% first try) with no issue: a ceiling twin of `human.boss_floor` is missing.

**#53: a lost boss was answered by cutting places.** The order for a boss-class failure, before: rung 1 `bossFix` (toughness and attack tiers down, at most twice) and `weaponFix`; model round; rung 3 trim, open, (plain), layouts, softer (`bossFix` + counts + weapon), bare, spine (cuts middle regions), single (one region). No region was cut before `softer`, but every step before it simplified places, and nothing ever touched what the boss summons. After: `bossFix` also lowers by one tier the toughness and power of the enemies the boss summons when no other region or boss uses them; from the second boss round `summonFix` takes the `summon` attack out of a phase with at least two other attacks; rung 1 takes both from `bossRound`; in rung 3, when every blocking issue is boss-class, `softer` and then `summons` run first, before trim, open, layouts, bare and the spine (`bossFirst`); any other failure keeps the old order. Lines: `packages/pipeline/src/stages/fixes.ts` (bossFix's minion loop, new `ownMinions`, `summonFix`, `bossIds`, `bossRound`, `bossFirst`), `packages/pipeline/src/stages/repair.ts` (the import; rung 1's boss block now calls `bossRound`; one conditional `summons` step after `softer`; the step loop iterates `bossFirst(steps, blocking(v.report))`). Not done: keeping the region's flyers out of the boss room, and the place cuts that still follow the fight steps when those do not pass (stream L's part).

**#54: a boss the run never met shipped unproven.** `human/unmet.ts`: `requiredBosses` (the boss the win names, as the pipeline's `finalBoss`; main quests' `defeat` stages; boss gates) and `injectedStart`. After the met bosses, each required boss missing from `bossStarts` gets `human.boss_unmet` (error when the win names it, warning otherwise). When it has a placement it is fought from the run's latest stage start in its region, else its latest stage start anywhere (the player as far on as the run got), moved into the boss's area (its entrance unless already there), with every quest whose stage asks for the boss set to that stage; judged and steered like the others; `from: "injected"` on `report.human.bosses`. Chosen over the end-of-game state because the run keeps no end snapshot and the quests must stand at the boss's stage for the fight to count. The Drowned Archive at standard: `human.boss_unmet` (error); the Ink Warden as written was hard for the average profile (0 of 3 seeds within 5 tries), balanced to health x0.64, damage x0.4, minions x0.25: won on 2 of 3 seeds, usual try 2, 58 s. The pipeline classes `human.boss_unmet` as "other" (the model round gets the hint; no code fix removes a talk's `advance_quest`).

Tests: `human/split.test.ts` (the split, `splitStep`, `bossAdds`), `human/tough.test.ts` (Tick Tock Climb at three difficulties: health at least x0.6, ordered first-try shares, `brass_owl.minions` below 1), `human/unmet.test.ts` (Lanternfox with the miller's talk finishing the stage that asks for The Unread: the run wins without the fight, `human.boss_unmet` error, the boss fought from an injected situation; the plain fixture has none), `packages/sim/src/boss/boss.test.ts` (`<boss>.minions` scales a summon's health and damage, holds after a stagger, leaves other enemies and other bosses' keys alone), `packages/pipeline/src/stages/fixes.test.ts` ("a lost or too-hard boss is answered at the fight": with `human.boss_hard` the first fix is `bosses`, the minion is a tier softer, no place is cut; a shared minion is left alone; the second round drops the summon; rung 3 puts softer and summons first).

Entries for `docs/study/ROOT-CAUSES.md` (to be copied under their area headings):

```
### #52: Auto-balance shrinks the boss when minions do the damage, and ships when it misses the window
- **Seen in:** clockwork-mouse, pumpkin-watch, round A; severity major; area verify
- **Symptom:** Tick Tock Climb's owl shipped at health x0.38 and damage x0.13 while every death in its fight came from owlets or the turret.
- **Root cause:** the boss's balance measured all damage taken while the boss lived (`measureFight`, then the human stage's `humanAttempt`) and steered only `<boss>.hp` and `<boss>.damage` (`steerHumanBoss` in packages/verify/src/dynamic/human/judge.ts); it never knew who dealt the damage. The summons' share of `<boss>.damage` was lost at their first stagger (`spawnMinion` in packages/sim/src/boss/helpers.ts scaled `dmg` after flyer and charger archetypes kept their contact damage aside), and the minion-held shield made fights long, so health was cut too, on the mean of extrapolated kill times. No check said a fight's damage came mostly from adds.
- **Fix:** split damage by source (`player_hurt.src`, `human/split.ts`); `<boss>.minions` (sim: health and damage of that boss's summons, kept contact damage included); steering softens the adds first and moves boss health at most x0.8 a round in fights with adds (`splitStep`, `HUMAN_ADDS`); `human.boss_floor` warns when a boss fits only shrunk. Commit 728cef79.
- **Check:** packages/verify/src/dynamic/human/tough.test.ts ("is balanced at each difficulty without shrinking the boss to health x0.4": health was x0.4 at all three before); human/split.test.ts; packages/sim/src/boss/boss.test.ts ("<boss>.minions softens that boss's summons alone").
- **Round C:**

### #53: A lost boss fight was answered by cutting every place; the minions were never touched
- **Seen in:** clockwork-mouse, round A; severity major; area pipeline
- **Symptom:** with only a boss fault left, the ladder cut Pendulum Hall, Gear Works and Weight Shaft; the owl went to the floor of every tier and the owlets stayed as they were.
- **Root cause:** `bossFix` (packages/pipeline/src/stages/fixes.ts) lowered the boss's own tiers only; rung 3 of `verifyAndRepair` (packages/pipeline/src/stages/repair.ts) ran one fixed list whatever the failing class, with trim, open and layouts before the one fight step and the spine after it.
- **Fix:** `bossFix` softens the boss's own summons by a tier; `summonFix` drops a summon from crowded phases from the second boss round (`bossRound`); for a boss-only failure rung 3 runs softer and summons first (`bossFirst`). Commit 44e86bbf.
- **Check:** packages/pipeline/src/stages/fixes.test.ts, "a lost or too-hard boss is answered at the fight" (the minion was untouched and trim came first before).
- **Round C:**

### #54: A boss the build's playthrough never fought ships unbalanced and unproven
- **Seen in:** drowned-archive (and sky-shepherd), round A; severity major; area verify
- **Symptom:** the Ink Warden was never met by any build playthrough; fought as the quest describes it beats the low and mid bots; the shipped balance was `{}`.
- **Root cause:** the human stage (packages/verify/src/dynamic/human/stage.ts) fought only `main.bot.bossStarts`, the bosses the main run met; nothing compared them with the bosses the game requires, so a talk that advanced the main quest past its boss stage left the boss unmeasured and unreported.
- **Fix:** `requiredBosses` and `injectedStart` (human/unmet.ts); `human.boss_unmet` (error when the win names the boss); the boss is fought from an injected situation and balanced, `from: "injected"`. Commit 413aa960.
- **Check:** packages/verify/src/dynamic/human/unmet.test.ts ("is reported, fought from an injected situation and balanced like the others"); on the study bundle, verify reports `human.boss_unmet` for ink_warden.
- **Round C:**
```

### Milestone 2, morning of 2026-12-14 (lead)

- **No hard floor yet under a tough game; an honest label instead (Milestone 1, commit d4549768).** What limits easing today: the clamps on the multipliers, the tough window's first-try share (at most 40%, so steering pushes back up when the practised profile wins too easily) and the `human.boss_trivial` warning. Nothing refuses a game whose boss fits only at the clamp. Until the floor exists the creator's line says so: `HumanBossResult.eased` (additive) is set when the profile could not beat the fight as written and balance lowered its health or damage, and the line ends "<Boss> was made easier than written, because that player could not beat it as written." Not on the card: the card belongs to stream F and shows only the difficulty. Reason for the label rather than a refusal now: a refusal changes which games ship, which needs the replay gate and the ladder's answer, and neither fits before the Milestone 1 freeze.
- **The study-issue work is merged into the tip** (#52, #53, #54). An unmeasured boss stays a warning (the review-4 ruling), not the worker branch's error.
- **The summons test claims the fix, not a number**: the boss stays above the floor of its health (x0.4) at every difficulty. The earlier bound (x0.6) was a measurement of one tree; with the sim's fairness floor relaxed lands at x0.51.
- **The unmet-boss test changed its fault.** The sim now lets a conversation pass only the stage current when it opened (stream C, study issue #35), so a talk can no longer skip the boss stage. The test skips it with a rule on the talk's end, which still gets through; `human.boss_unmet` is the net for that.
- **Row 6.2 (a recorded real-player win on the fixed game) is not met.** Round 3 on the sim-fixed build: the floor jump clears the charge, the scripted player survives 25 to 45 s, no win in the first 26 tries. Body contact, the sweep and shots during the boss's moves still hit. A worker is extending the sim's dodge proof to tall bosses against a player with only a jump (branch `g-floor`).
- Tests on the merged tip (stream folders): 500 passed, 6 failed, of which four are the baselines waiting on stream C's fix (legacy x3, tough x1; not re-recorded on the lead's instruction) and two were the two points above, since fixed.

### Shop prices and wave sizes (#86, #116)

Part of deliverable 4. Both are judged in the human stage, on the difficulty's profile's whole playthrough: that is the run whose wallet and pace are a person's, and the stage knows the difficulty. The mid-bot balance stage only scales fights, and no balance key reaches a price or a wave's size (the sim reads prices from the spec; the generator lists each wave's enemies), so neither could be steered there.

**What is measured.** The bot (inert bookkeeping, no change to how it plays) now records in its wallet everything taken in (`earned`, purchases not subtracted) and a `want` mark the first time its plan goes to a shop for a good, with what was in hand then; and each wave it meets (its own size from the world's `w<n>_` spawns, seconds to clear against the wave's limit, health lost, falls). Numbers in `tuning.ts`: `HUMAN_SHOP` (shares of what the profile held or took in) and `HUMAN_WAVES` (windows for the late waves).

- Shops (`human/shops.ts`): a good the way needs (a `want`) that costs more than `HUMAN_SHOP.need` (relaxed 0.7, standard 0.85, tough 1) of what was in hand when first needed: `human.shop_unaffordable` (error) when it could not be paid at all, `human.shop_tight` (warning) otherwise; the price is lowered to that share, or the player gets a start purse when it held nothing (fixed). A good the brief or title screen names by its item name, costing more than `HUMAN_SHOP.named` (0.6, 0.8, 1) of what was taken in before the next boss after reaching the shop: `human.shop_named` (warning, lowered; won runs only). More than `HUMAN_SHOP.rich` (10) times every shop's stock taken in: `human.shop_cheap` (warning, never fixed: verification does not raise prices). The playtest stage's cheapest-item check stays for a catalogue nobody can buy from.
- Waves (`human/waves.ts`): per waves region, the last third of the waves the run met; thin (`human.waves_thin`, warning) when they take less than `clear[0]` of their time (relaxed 0.2, standard 0.35, tough 0.5) and cost less than `hpLost[0]` health (2, 5, 10%); too hard (`human.waves_hard`, warning) with more falls than `HUMAN_PASS.regionFalls` or more than `hpLost[1]` (30, 40, 55%) per late wave, eased through the existing `<enemy>.damage` once (as a hard region; verdict unproven). Thin waves are only reported, with a hint (region difficulty or size, tougher kinds later, shorter wave time): raising the wave enemies' health would also change fights the stage has already measured (in Straw Sentinel every wave enemy is also in the stag's arena).

**Root causes.** #86: `shopIssues` judged each shop's cheapest row only, against the peak held; nothing knew which goods the way needs or the brief names, and the wallet kept no income and no moment of need. #116: the waves beat sizes wave i as `min(8, 1 + count(2) + floor(i / 2))` (`packages/worldgen/src/top/beats.ts`, not changed here: worldgen golden hashes, and the issue's own fix), and nothing measured a waves game's density: the region checks leave out a region that also holds the boss, which a waves arena usually does.

**Numbers on the study games** (`packages/verify/scripts/econ-probe.ts`, the bundle's seed):

| Game | Difficulty | What the profile met | Finding |
|---|---|---|---|
| The Drowned Archive | relaxed (newcomer) | 5 pennies taken in before the Ink Warden, 9 in the whole run | `human.shop_named`: Steel Quill 60 lowered to 3 |
| The Drowned Archive | standard | not reached: the stage does not run (the mid bot loses the warden; `inject.quest_stage` error) | |
| The Drowned Archive | tough (practised) | 8 before the warden, 22 in all | `human.shop_named`: 60 lowered to 8 |
| Lanternfox, cellar key sold at 11 instead of given | standard / tough | 10 glim in hand when the key was first needed | `human.shop_unaffordable` (error, fixed): 11 lowered to 8 / 10; at a price of 10: `human.shop_tight` at relaxed and standard, nothing at tough |
| Straw Sentinel | relaxed (newcomer) | 6 waves of 3, 4, 4, 5, 5, 6; late waves 33 to 38% of their 35 s, 0% health | ok for a relaxed game |
| Straw Sentinel | standard | not reached: the mid bot softlocks in the waves (wave 2 never cleared, the next waves pile up to 7, 9, 11 on the field) | |
| Straw Sentinel | tough (practised) | 7 waves of 3, 4, 4, 5, 5, 6, 6; late waves 40% of their time, 0% health | `human.waves_thin` |
| Woolwind | | open world: not covered (the regional check skips open worlds; its economy is `open/economy.ts`) | |

Tests: `human/shops.test.ts` (the cheapest-item check misses each case; the error, the tight warning, the start purse and the named good at all three difficulties; the key found and fixed in a real verify at standard and tough; the study bundle at relaxed; `human.shop_cheap`; a game without shops says nothing), `human/waves.test.ts` (thin at tough and not at relaxed on the practised profile's recorded waves; hard and its easing; Straw Sentinel verified at tough and relaxed).

**Weak.** One playthrough on one seed decides each finding, as for regions and jumps. A `want` is the first time the plan went to a shop, so a good needed in several units is judged by one unit's price. "Named" is a match of the item's name in the brief's text; a purchase the prompt describes in other words is not found. The named target uses the takings before the next boss, so a shop in the last stretch is judged against the whole game's income. Thin waves are reported, not fixed: the density fix belongs in the generator (#116's own check) and a repair. Neither standard case on the study games could be measured, because earlier stages already fail them.

### The hard floor and the steering's cost (2026-12-14, worker g-floor2)

On the merged tip (56fb5728) Tick Tock Climb came out as follows. Relaxed: usual try 2, first try 33%, hp x0.64, dmg x0.1, minions x0.25, human stage 50.6 s. Standard: try 1, 100%, hp x0.8, dmg x0.17, minions x0.25, 28 s. Tough: try 2, 33%, hp x0.8, dmg x0.2, minions x0.42, 72 s. All three were "ok", and relaxed was the hardest of the three.

**Where the time went.** The purse was respected: 3,000 simulated seconds for the game, about 2,800 of them spent at relaxed and about 2,500 at tough. Nearly all of it went on rounds that changed nothing. At relaxed the boss's damage stepped down x0.26 → 0.2 → 0.15 → 0.12 → 0.1, and every seed played out the same (`L127,W36 | W59 | L180,W46`) each time: the fight is decided by the owlets and the shield they hold, so lowering the owl's damage does nothing. This game also costs 15 to 35 ms of wall clock per simulated second (the reference games cost 3 to 7). What changed (regional stage only; the open-world pass keeps its search):
- Steering stops when a step leaves every attempt exactly as before (who won, when, how much boss was left), or when the step only pushes against the clamps.
- A round starts only if the purse still holds what the last full measurement cost.
- No attempt starts on an empty purse, a seed's first one included.
- A round the purse cut short never replaces the best measurement.
- One boss spends at most `HUMAN_BOSS_SECONDS` (1,200; the reference bosses settle in under 900).

Spent now: relaxed 987 simulated seconds (15 s for the stage), standard 753 (11 s), tough 978 (29 s). Before: 2,779 / 1,015 / 2,468 simulated seconds and 51 / 28 / 72 s.

**One floor number.** The real clamp was steering's own: health 0.15 to 6, damage 0.1 to 4. `HUMAN_ADDS.bossFloor` (0.4 / 0.25) was only the threshold of the warning. Both are now `HUMAN_STEER` in `tuning.ts`; `bossFloor` is gone. Adds keep `HUMAN_ADDS.floor` (0.25). A boss is "at its floor" when its result rests on one of those values, or when steering stopped because an easing changed nothing.

**The hard floor.** At its floor, a boss whose first-try share is below `HUMAN_PASS[d].firstTry[0]` gets `human.boss_floor_hard`. It is an error, the boss's verdict becomes "hard", the creator's line says "usually beat X only on the Nth try (too late for a relaxed game)", and the hint names the summons. Inside the range it stays the `human.boss_floor` warning.
- The pipeline classes `human.boss_floor_hard` as a boss failure, and `bossRound` answers it with the summon step alone. `summonFix` now drops the summon and then a shield held by minions (each only while the phase keeps two other attacks); the boss's tiers come only if the game still fails after that.
- In rung 3, `bossFirst` puts summons before softer for this finding.
- Pylons in place of minions were not possible: the static check `boss.minion_missing` requires a minion on `shield_phase`.

**Tick Tock Climb, as written and repaired** (`human-table.ts`, 3 seeds):

| Difficulty | As written: usual try, first try, multipliers, verdict | Human stage | After the summon step: usual try, first try, multipliers, verdict | Human stage |
|---|---|---|---|---|
| relaxed | 2, 33%, hp x0.64 dmg x0.26 minions x0.25, **refused** (`human.boss_floor_hard`) | 15 s | 1, 67%, hp x0.8 dmg x0.4, ok | 8 s |
| standard | 5, 0% (won 33%), hp x1 dmg x0.4, **refused** (`human.boss_hard`: the purse held two measurements) | 11 s | 1, 100%, hp x1 dmg x0.2, ok | 10 s |
| tough | 1, 67%, hp x0.8 dmg x0.2 minions x0.25, ok with `human.boss_floor` | 29 s | 2, 33%, hp x0.8 dmg x0.24, ok | 14 s |

After the summon step the order is: usual try 1 / 1 / 2, and first-try share relaxed 67% and standard 100%, both at least tough's 33%. Relaxed does not beat standard on first-try share. Standard's range has no upper end, on purpose, and making relaxed demand 80% (3 of 3 seeds) did not converge in five rounds (noise of 3 seeds), so it was not kept.

Other games: `human-table.ts side_emberwake top_lanternfox bitbounce` gives every multiplier, try and share identical to the tip; only wall time moves. Replay-gate games with summoning bosses (the boss rush, the fox courier, three flesh games, the three study bundles), plus four relaxed paper-boat games outside the gate: every verdict and every blocking code is the same as on the tip. None is newly refused. The stored Tick Tock Climb bundle is tough and passes, with the floor warning.

Tests:
- `human/tough.test.ts`: as tough it is flagged at its floor with a summons hint; as written, relaxed is refused with `human.boss_floor_hard`.
- `pipeline/src/stages/floor.test.ts`: real verification of the fixture. Refused at relaxed, `bossRound` gives the summon step alone, nothing else moves; the ladder puts summons, then softer, before any cut. Repaired, it passes all three difficulties, each inside its range and in order.

Not done:
- The ordering claim is the weaker one (relaxed and standard each at least as easy as tough), not relaxed strictly easiest.
- `open/human.identity.test.ts` already failed on the tip (m5_relays, q4_iron; untouched).
- Tough's 29 s is this game's cost per simulated second, not the purse.

### Milestone 2, midday of 2026-12-14 (lead): what the non-planning player showed

- **Planning was not the main generosity.** With forward simulation taken away (`Human` option `plain`, `plainFight`), the average player still wins Bit Bounce as written at the first try on 4 of 5 seeds, and takes damage at about the same rate as the planner (about 2% of health a second). On the shipped multipliers it loses every try, as the scripted browser player did. So my statement to the integration lead that "a person who cannot plan is the missing judge" is only half right, and is corrected here and to the lead.
- **What separates the profile from the scripted browser player is hits landed while staying alive.** The plain average player lands about one attack a second (34 presses in 34 s, about 15 damage each, which is the boss's 512 health); the scripted "naive" player lands 0.7 a second and falls after 27 s with half the boss left; the scripted "spaced" player hardly attacks (5 presses a try). The script also flees every warning for 0.6 to 0.9 s whatever its direction and lands beside the boss after jumping a charge. Which of the two is nearer a person is not known from either: both are models. The only evidence that can settle it is people (stream H's play data, stream J's sessions after the deploy), and until then **row 6.2 stays open and the profile's hit rate is the first number to calibrate**: `HUMAN[profile].attackUptime` and the press gap, per fight, from H's file.
- **Decision.** The plain player is kept as a switch and a measuring tool (`scripts/plain-fight.ts`), not wired into the verdict today: on the evidence it would not have refused Bit Bounce as written, so wiring it in would add cost without changing the answer. What it is good for now: the health lost on the Stag doubles (29% to 66%), which is the direction the study saw.
- **The hard floor is in** (`human.boss_floor_hard`, error; the ladder answers with the summon step first). Tick Tock Climb as written is refused at relaxed and standard and, repaired by the summon step, passes at all three. Known and accepted for now: after the repair relaxed wins at the first try on 67% of seeds and standard on 100% (three seeds; standard's range has no upper end on purpose), and as written the tough game still ships with a warning although it leans easy (the floor refuses on the hard side only).
- **Sim floors for tall bosses** (agreed with stream C): the body's harmful width, the bomb marks, the fan's gap and the stalk distance are all on with no switch: built under C's condition (a switch if any recorded run moved), and none did. They are fairness fixes that make some stored fights easier without re-verifying them; see "Which stored games these fixes change" under "The fairness floor's proof (tall bosses)".

### Milestone 2 candidate (2026-12-14, 12:55 UTC): what was run on it

On 8069f0dc (the stream's work merged with the Milestone 1 tree 065061ef):

| Check | Result |
|---|---|
| Whole suite (`pnpm test`, once) | 460 files passed, 2 skipped; 5,912 tests passed, 116 skipped, 14 todo, 0 failed |
| Open-world acceptance (`GEN_OPEN_ACCEPTANCE=1`) | 2 of 2 (on 1e3d46e2; the commits after it touch three tests only) |
| Replay gate against `main-before.tsv` (on 1e3d46e2) | 19 unchanged, 1 fixed, 12 broken. Eleven carry only other streams' codes (`open.finale_open`, `open.win_not_finale`, `open.key_opens_nothing`, `playtest.open_finale_no_win`, `choice.decides_nothing`). One is this stream's: the boss rush, below |
| Replay gate against the Milestone 1 tip 244a3a26 | 11 unchanged, 8 fixed, 0 broken (fixed: The Drowned Archive, Pumpkin Watch, six open worlds whose `playtest.open_stage_unplayed` became a warning) |
| Browser flow (`apps/web/scripts/difficulty-flow.mjs`, fixture pipeline) | 5 of 5 |
| Proof on the round's base (`study-proof.test.ts` on f6758bc6) | 4 of 4 fail by assertion there, pass here (#51 partial) |

**The one stored game this stream turns from PASS to FAIL: `a_boss_rush_against_the_four_seasons` (seed 1234).** The mid bot now loses its main run at the second boss (on the Milestone 1 tree too, there as `inject.quest_stage`), and the human stage reports `human.boss_hard` for Solarch and Harrow and `human.boss_unmet` for Hiemal. Measured at the three difficulties: two of four bosses are "hard" at every difficulty (average profile: Solarch won on 33% of seeds, usual try 5, at health x0.8 and damage x0.4). **This verdict is weaker than it reads**: with four bosses sharing the fighting budget (3,000 simulated seconds, at most 1,200 a boss, fights of 60 to 140 s), steering stopped after two measurements, not at the bottom of the multipliers. In a build the ladder answers `human.boss_hard` by softening those bosses; the gate has no ladder. Not done: a budget that grows with the number of bosses, or "unproven" instead of "hard" when the search was cut before the floor.

Where the acceptance stands: the regression test and write-up (Bit Bounce) are there; the per-fixture table and verify time are in "Measured" and "The hard floor and the steering's cost"; the acceptance run passes. **Row 6.2 (a recorded real-player win on the fixed Bit Bounce) is not met**: 0 wins in 46 scripted tries on the build with the charge fix, measured before the body-width, fan-gap and stalk-distance floors; not run again since. The live republish and a person's session after the deploy are the next evidence.

### After the second independent read of the Milestone 2 tip (22:38 UTC): what waits for after round C

Fixed tonight (see the commits after 49173a4b): every cut path ships no numbers a complete measure found too hard and nothing harder than written; easeAfterLoss when its re-measure is still hard; the open-world pass's unmeasured and aborted bosses; the open-world line's four false sentences; the clause "made easier than written" when the loss was at the steered numbers.

On the list after round C, with the reader's numbers in docs/feedback/reviews/m2-difficulty-tip2.md:
- the creator's line repeats a clause when the playthrough was skipped and a boss was only partly tested, and can carry two "but"s;
- the web mock's line (apps/web/lib/mockApi.ts) drops "and finished in about M minutes" and says "finished it.", which the engine never writes; the stand-ins have no open-world line;
- neverHarder (pipeline rebalance.ts) treats lower as easier for every key: restrict it to the keys it knows (`<boss>.hp`, `.damage`, `.minions`, `<enemy>.damage`) and keep the published value for any other, with tests for a key absent from the published game and above x1 in the fresh one, a rising enemy or region key, and an open world;
- the idle rule should also cover an awake boss the player never hurt for the whole cap (human/fight.ts);
- the open-world replay is not bounded by the job clock, and its skip message;
- the regional stage keeps an aborted search's last measurement labelled "ok";
- floor_hard and the tries window (queen_munch at relaxed): a question for the integration lead.

Callers that run the open-world pass with no job clock, so it stops only at its own 200 s limit: packages/evals/src/suites/elements/index.ts:149 (stream A told), pipeline scripts elements.ts:393, replay.ts:117, ladder-debug.ts:28 and 33, and verify scripts acceptance.ts, econ-probe.ts, human-cost.ts, human-table.ts. Scripts are run by hand; the eval suite should pass `human: { open: false }` or a clock.

### Decisions

- 2026-12-14: the human model is a layer on the existing bots, not a rewrite. Reason: the bots' routing and quest logic is proven on ten rounds of study games; what is wrong is their execution and their knowledge.
- 2026-12-14: the mid bot stays as the cheap "is it finishable" proof; the profile is the difficulty proof. Reason: verification time; a softlock found by the mid bot does not need a slower player to find it again.
- 2026-12-14: an out-of-window boss for the profile is an error after balance, not a warning. Reason: finding 1, point 2.
- 2026-12-14: boss steering moved from the mid bot to the profile; the mid bot's boss window (40 to 120 s at its own hitting rate) is no longer used for regional games. Reason: it is the mechanism that broke Bit Bounce. The mid bot still replays from the first boss to confirm the game ends; where a tough game is beyond it, the profile's own playthrough is the proof.
- 2026-12-14: the profile's detour factor is the research's "with a marker" value (1.05 to 1.25), because the HUD always shows a waypoint.
- 2026-12-14: attack uptime is 0.55 / 0.7 / 0.85, above the research doc's estimate (0.4 / 0.55 / 0.7). Reason: the bot already only attacks in openings, so the lower values counted hesitation twice (ablation above).
- 2026-12-14: "tough" accepts a boss usually won at the first try (window try 1 to 5) unless every seed wins first try with little health lost. Reason: with three seeds a median of 1 against 2 is noise; the profile and the damage target (the first attempt should cost about all of the health) carry the difference.
- 2026-12-14: the human stage runs when the only blocking issues are a missed brief requirement or a stage replay that timed out in a game the main run won, as the pipeline's own shipping rule does.

### Calibration (as built)

- One type: stream H's `Calibration` (`packages/spec/src/telemetry.ts`); `PlayCalibration` is gone from `human.ts`. The reader (`fromTelemetry(cal, difficulty)` in `packages/verify/src/dynamic/human/calibrate.ts`) uses only H's simple blocks, `paceByDifficulty` (preferred) or `pace`, `bossesByDifficulty` and `fallsByDifficulty`; their ratios are people over the profile that proved the game, so no conversion. The empty file returns the very same profile. A moved profile adds an info issue `human.calibrated`.
- Delivery: `PipelineHost.playData?()` (H's signature, H implements the server side); `packages/pipeline/src/calibration.ts` passes `human.calibration` to every full verification when the file has data, unless `PIPELINE_TELEMETRY=0`. The fake and identity hosts give none, so the default path is unchanged.
- How far the profiles are from the mid bot (`packages/verify/scripts/pace-table.ts`, both regional fixtures, three bot seeds, summed seconds per kind; for information): go newcomer 2.5, average 1.9, practised 1.8; talk 44, 34, 27 (the bot answers at once, a person reads; three short stages); use 0.9, 1.4, 1.5; collect 1.4, 1.1, 1.3; boss stage with retries 2.3, 3.4, 2.0; whole game 2.3, 2.4, 1.8.

### A player who cannot plan (plain fights) (2026-12-14, worker g-plain)

**Why.** The scripted browser player of Deliverable 7 (react to a warning after 0.25 to 0.4 s, step out of it, jump a charge, no planning) lost the Bit Bounce boss 46 times out of 46, while the average profile wins it at the first try. The profile's dodge plays candidate inputs forward on a copy of the game (dodge.ts) and its quick planner scores every move against the predicted shapes of all warnings (combat.ts); a person does neither.

**What is built.** `new Human(profile, seed, { plain: true })` (default off) fights without planning; `plainFight(spec, world, ref, start, balance, profile, seed, hints, opts)` in `human/fight.ts` is `humanFight` with that switch on and returns the same `HumanFight`. It is not used by the human stage's verdict yet. The behaviour is in `human/plain.ts` (`PlainDodge`), called from `combat.ts` in place of the planners when the person is plain (and `dodge.ts` is never reached: the plain step reports no residual threat):

- A noticed warning (combat.ts's existing `notice`: the profile's chance to notice and its reaction time) is left by the shortest way the person can see from where they stand: along the axis in side view, of eight directions in top view, never through a wall, with a margin of 1.2 tiles because a person cannot judge where a drawn shape ends. A warning not yet familiar (familiarity under 0.5) is read as its whole reach around its origin, whatever its direction. The choice is made once per warning and kept, then kept for another 0.6 to 0.9 s after it is left (as the script fled); with the profile's wrong-press rate for a warning that familiar it is the wrong way.
- Side view: a charging body coming along the floor is waited for where the person stands and jumped when its near edge is 2 to 4 tiles away, pressing towards it (the script's rule). A floor band too wide to run out of before it lands, and low enough, is jumped as it lands. A shot coming at body height is jumped; in top view the person steps across its path.
- A hostile body on top of the player is walked away from; the hands (`Human.filter`) delay that by the movement latency like every other move.
- No platform or wall jumps, no dash dodges, no circle-strafing of volleys: none is learned from seeing it work (left out, the stricter choice).
- One button: a melee second weapon is not used, and a second weapon is never used to poke a boss from the edge of a warning. The script used one attack key; the planning bot pokes with Bit Bounce's pin from the edge of the boss's warnings.
- Attacks are the fight's usual offers (in reach, in the boss's openings) filtered by the profile's press gap and uptime.

Default off is byte-identical: the average person's fights on Bit Bounce (as written and as shipped) hash the same as on cb98d030, and the legacy and open-world identity tests do not move. `HumanAttempt` gains two optional diagnostic fields, `byAttack` (health taken by the boss attack under way when the hit landed, "contact" for its body with no attack under way, "minions", "world") and `presses` (attack presses that reached the game), filled only with `FightOptions.label`. No `@gen/spec` change.

**Measured** (`packages/verify/scripts/plain-fight.ts all 5 4`: 5 seeds, each one person making up to 4 tries, every try counted; the bot's situation at the boss from the main run; 180 s cap a try). "Average + lag" is the average person with 0.25 s added to reactions and movement, the input lag the browser script measured on itself.

| Bit Bounce boss | Player | Profile | Tries won | Won at try 1 | Seconds a try | Boss left on losses | Health lost on wins | Presses a try | Damage taken by source |
|---|---|---|---|---|---|---|---|---|---|
| as written (no boss multiplier) | scripted browser, spaced | | 0 / 15 | | 24 to 45 (mean 33) | 78 to 94% (87%) | | 5.3 | contact 31%, unlabelled 22%, sweep 21%, charge 15%, fan 10% |
| as written | scripted browser, naive | | 0 / 8 | | 22 to 32 (mean 27) | 34 to 64% (53%) | | 18.5 | fan 26%, sweep 26%, charge 21%, contact 15% |
| as written | plans (today) | newcomer | 5 / 15 | 0 / 5 | 27 to 45 (37) | 1 to 45% (19%) | 77% | 52 | contact 43%, charge 27%, dash combo 16% |
| as written | plain | newcomer | 4 / 16 | 0 / 5 | 29 to 49 (39) | 2 to 36% (18%) | 88% | 31 | contact 41%, charge 26%, dash combo 19%, fan 9% |
| as written | plans (today) | average | 5 / 5 | 5 / 5 | 26 to 38 (33) | | 71% | 58 | contact 45%, charge 26%, dash combo 14%, rain 11% |
| as written | plain | average | 5 / 6 | 4 / 5 | 31 to 40 (34) | 22% | 72% | 34 | contact 35%, charge 26%, dash combo 20%, fan 10% |
| as written | plain | average + lag | 5 / 5 | 5 / 5 | 30 to 36 (33) | | 77% | 36 | contact 43%, dash combo 31%, charge 23% |
| as written | plans (today) | practised | 5 / 5 | 5 / 5 | 19 to 27 (22) | | 40% | 54 | charge 33%, contact 27%, dash combo 27% |
| as written | plain | practised | 5 / 5 | 5 / 5 | 25 to 29 (27) | | 52% | 34 | contact 40%, dash combo 23%, charge 21%, fan 12% |
| shipped (hp x3.76, damage x0.5) | scripted browser, spaced | | 0 / 15 | | 49 to 100 (71) | 88 to 95% (92%) | | 11.7 | contact 31%, unlabelled 26%, sweep 19%, charge 13% |
| shipped | scripted browser, naive | | 0 / 8 | | 42 to 59 (51) | 63 to 74% (72%) | | 39.8 | sweep 25%, charge 23%, fan 20%, unlabelled 18% |
| shipped | plans (today) | newcomer | 0 / 20 | 0 / 5 | 39 to 104 (65) | 19 to 72% (53%) | | 97 | contact 56%, charge 32% |
| shipped | plain | newcomer | 0 / 20 | 0 / 5 | 54 to 90 (68) | 48 to 69% (61%) | | 54 | contact 39%, charge 36%, fan 22% |
| shipped | plans (today) | average | 5 / 16 | 0 / 5 | 54 to 84 (68) | 9 to 51% (21%) | 90% | 152 | contact 38%, charge 32%, dash combo 15% |
| shipped | plain | average | 0 / 20 | 0 / 5 | 47 to 107 (74) | 7 to 58% (40%) | | 82 | fan 38%, charge 31%, contact 18% |
| shipped | plain | average + lag | 1 / 20 | 0 / 5 | 61 to 96 (76) | 3 to 54% (33%) | 84% | 93 | contact 33%, charge 31%, fan 22% |
| shipped | plans (today) | practised | 5 / 7 | 3 / 5 | 49 to 74 (60) | 6 to 39% (23%) | 84% | 160 | contact 40%, charge 27%, dash combo 12%, fan 12% |
| shipped | plain | practised | 1 / 17 | 1 / 5 | 41 to 92 (66) | 2 to 54% (21%) | 76% | 110 | fan 34%, charge 20%, contact 18%, dash combo 10% |

The minion multipliers of the re-verified bundle B (`bug_walker.damage`, `noise_flyer.damage` x1.25) change nothing measurable in this fight (same numbers as no multipliers), so "as written" stands for B.

| Pumpkin Watch, the Stag (top view, waves live) | Player | Profile | Tries won | Won at try 1 | Seconds a try | Health lost on wins | Presses a try | Damage taken by source |
|---|---|---|---|---|---|---|---|---|
| shipped (hp x1.46, damage x1.05) | plans (today) | newcomer | 5 / 6 | 4 / 5 | 42 to 48 (45) | 38% | 124 | contact 60%, charge 18%, ring 17% |
| shipped | plain | newcomer | 5 / 5 | 5 / 5 | 42 to 80 (53) | 46% | 124 | charge 47%, summon 26%, contact 19% |
| shipped | plans (today) | average | 5 / 6 | 4 / 5 | 34 to 50 (45) | 29% | 121 | contact 48%, ring 32%, charge 19% |
| shipped | plain | average | 5 / 6 | 4 / 5 | 19 to 52 (44) | 66% | 114 | contact 37%, charge 30%, ring 23% |
| shipped | plain | average + lag | 5 / 6 | 4 / 5 | 43 to 74 (52) | 64% | 131 | charge 42%, contact 36%, ring 23% |
| shipped | plans (today) | practised | 5 / 6 | 4 / 5 | 33 to 57 (49) | 26% | 122 | contact 38%, ring 26%, charge 24% |
| shipped | plain | practised | 5 / 6 | 4 / 5 | 49 to 59 (53) | 49% | 126 | contact 41%, charge 32%, ring 10% |
| no multipliers | plain | average | 5 / 6 | 4 / 5 | 20 to 41 (34) | 21% | 84 | ring 34%, charge 27%, contact 26% |

(The scripted Pumpkin Watch player, which played the whole game without dodging, died 11 times in 317 s and lost its first Stag fight at 41.5 s with about a quarter of the boss left. These fights start at the Stag from the main run's situation at full health, so they are not the same measurement.)

**How close it is.**

- *Shipped Bit Bounce* (the fight people called almost unbeatable): the plain player is close to the scripted one. Average: 0 of 20 tries won against the planner's 5 of 16, 74 s a try against the script's 51 (naive) to 71 (spaced), boss left 40% on average against the script's 72 to 92%. The plain player turns the planner's "beaten on the fourth try" into "not beaten in four", which is what the browser showed.
- *Bit Bounce as written*: not close. The plain average player still wins at the first try 4 times in 5, in 34 s with 72% of its health lost, where the scripted player lost every try leaving 34 to 94% of the boss. Survival time is in the script's range (31 to 40 s against 22 to 45 s); what differs is offence. The plain player presses 34 times a try (about 1 a second) against the naive script's 18.5 (0.7 a second) and the spaced script's 5, and at about 15 damage a press that kills the 512-health boss in about 33 s. Damage taken a second is a little over half the naive script's (about 2.1% of health a second against 3.7%), and much less of it is the sweep and the fan (about 13% here against about half for the script).
- *Removing forward simulation alone changes little on this boss as written*: plain and planning players lose about the same share of health and need the same time. The planner's advantage shows on the long shipped fight, where its dodges add up.
- *The browser script's own input lag* (0.25 s more on reactions and movement) barely moves the plain player (average + lag row), so the gap is not the hands' speed.

**Which behaviour differs, so far as measured.** The scripted player (a) treats any warning whose origin is within its radius plus 1.5 tiles horizontally as aimed at it and runs for 0.6 to 0.9 s, so it is out of reach for a large share of the fight; (b) waits out a coming charge from as far as 6 tiles; (c) after jumping a charge lands next to the boss and takes the sweep that follows (spaced waits a second, naive does not); (d) only reads positions through its harness at a wall-clock poll. The plain player keeps the bot's spacing in the boss's openings (combat.ts closes to three quarters of the weapon's reach when the boss is open and stands off when it is not), steps back after each hit, and only leaves a warning it stands in. Those are visible-information tactics, not planning, but they are tidier than the script's. Making the plain player as cautious as the script would mean adding (a) and (c) as behaviour; that is a judgement about people, not about planning, and is left for the lead.

**Weak, and not done.**

- Not wired into the human stage's verdict (by design for this round; another worker is changing `judge.ts` and `stage.ts`).
- The learning of platform jumps, wall jumps and dash dodges after seeing them work is left out (never).
- `byAttack` labels a projectile hit by the boss's attack under way when it lands, which can be a later attack than the one that fired it; "contact" includes the body of a charge that has ended.
- Three or five seeds per row; the as-written rows sit near the edge (4 of 5 first-try wins), so a different seed set can move a row by one.
- `docs/feedback/research/human-play.md` has no value for how long a person keeps running from a warning; 0.6 to 0.9 s is the browser script's.

### Proof through the base's own seam (2026-12-14, worker g-proof)

The named checks of #124, #53, #51 and #54 import code the round's base commit `f6758bc6` did not have (`human/check.ts`, `bossRound`, `human/unmet.ts`), so the proof run cannot copy them onto the base. `packages/verify/src/dynamic/study-proof.test.ts` goes only through what the base had: `verify(spec, options)` from `packages/verify/src/pipeline.ts`, run on the study's stored bundles (copied to `packages/verify/src/dynamic/fixtures/study/`, since the base has no `docs/study`), reading only fields the base's `VerifyReport` had (`balance`, `issues[].code/hint`, `playtests[].outcome/bossFights`) through loose casts. The human stage's wall-clock budget is raised through an option the base ignores, so the tip's result does not depend on machine load. Run on a throwaway worktree of `f6758bc6` (`@gen/verify` type-checks there with the file in) and on this tip:

| Issue | Bundle | Assertion | Base `f6758bc6` | Tip |
|---|---|---|---|---|
| #124 | clockwork-mouse (Tick Tock Climb, tough) | `balance["brass_owl.damage"] >= 0.15` and `balance["brass_owl.hp"] >= 0.6` | fails by assertion (damage 0.13, hp 0.38: the shipped flattening) | passes (damage 0.2, hp 0.8) |
| #53 | clockwork-mouse | `balance["brass_owl.minions"] < 1`; an issue `human.boss_floor` or `human.boss_floor_hard` whose hint names the summon | fails by assertion (no minions key; only `playtest.lost` and `balance.boss_window`) | passes (minions 0.25, `human.boss_floor` with the summon hint) |
| #51 (partial) | cannery-row (Fog and Rye, open world, tough) | `balance["victor_krall.damage"] > 0.32` | fails by assertion (0.32, the mid-bot balance as shipped) | passes (0.53, hp 1.67) |
| #54 | drowned-archive (The Drowned Archive, boss ink_warden) | `playtests[0].bossFights.ink_warden` exists; `ink_warden.hp` and `.damage` below 1; a later playtest wins with `bossFights.ink_warden.won` | fails by assertion (the main run wins with no boss fight, balance `{}`, verify ok) | passes (main run lost at the Warden; hp 0.8, damage 0.71; later runs win) |

What this does not prove:
- #51 is not closed by this seam. The tip steers Victor Krall's damage up with the practised player (the assertion above), but the same report's human pass has the practised player winning the finale at the first try on 2 seeds of 3, above tough's range (it heals through the fight). Only the hard floor can close it; the test is labelled partial.
- #53's other half, the ladder answering a boss failure at the fight before any place cut, lives in the pipeline, which verify cannot import; the test proves the verify half (the summons are softened and named).
- On the tip the drowned-archive verify is not ok: `inject.quest_stage` is an error on this stored spec. The test does not assert `report.ok` for it. No `human.boss_unmet` appears, because the tip's main run now meets the Warden.

### Budget, clock and calibration (review 5) (2026-12-14, worker g-budget)

**Multi-boss games: the purse grows with the bosses, and a search the purse ended says so.** Four bosses shared `HUMAN_FIGHT_SECONDS` (3,000 simulated seconds), so each had 750 and steering stopped after two measurements; the boss was then reported "too hard even at health x0.8 and damage x0.4" although neither was at its floor. (a) The default purse is now max(`HUMAN_FIGHT_SECONDS`, bosses fought x `HUMAN_BOSS_SECONDS`) within `HUMAN_FIGHT_CAP` (4,800, new in `tuning.ts`): one and two bosses keep 3,000 exactly, three get 3,600, four or more 4,800, so each of four bosses has its full 1,200. A simulated second of fighting costs 5 to 10 ms on the build machine (the boss rush about 7), so the cap is 25 to 50 s of fighting, reached only by a boss rush; measured below, the boss rush's stage went from 30 / 21 / 19 s to 32 / 19 / 22 s (relaxed / standard / tough), because steering that converges stops early. (b) `steerHumanBoss` marks a search the purse ended (it could not pay for the next measurement, or cut one short) with the result still off its window and above the floor (`purseCut`). Decision: such a boss stays `human.boss_hard`, an error, and the message says where the search stopped: "at health x0.8 and damage x0.7, where the budget of simulated fighting time (1200 s for this boss) ended the search; easier numbers (down to health x0.15, damage x0.1) were not tried". Reason: unlike a chain the purse cut (where nothing is known, `human.unproven`), here the last measurement is complete, and it was taken at the multipliers the boss would ship with: a person was measured losing that fight at those numbers. Calling it unproven would ship a fight measured too hard; calling it hard sends it to the ladder, which softens the boss and verifies again, and a boss nobody could ease is the ladder's business. What changes is only that nobody may read "multipliers cannot ease this" into it. Also changed on the way: a boss the win names that a main run lost at an earlier boss never reached is `human.boss_unmet` as a warning, not an error (the error says the win is hollow, which a run that never got there cannot show); the run that confirms the eased numbers must meet it, or the error comes back (`hollow` in `stage.ts`). Tests: `human/purse.test.ts` (the purse by boss count; `purseCut` set when the purse ended the search and not at a floor; the boss rush at standard: every `human.boss_hard` message says where the search stopped, `human.boss_unmet` is a warning).

The boss rush (`a_boss_rush_against_the_four_seasons`, seed 1234; `human-table.ts`, 3 seeds; "before" is eddf3e4c):

| Difficulty | Boss | Before: usual try, won, first try, multipliers, verdict | After: usual try, won, first try, multipliers, verdict |
|---|---|---|---|
| relaxed | verdance | 4, 33%, 0%, hp x0.8 dmg x0.4, hard | 2, 100%, 33%, hp x0.64 dmg x0.15, ok |
| relaxed | solarch | 3, 67%, 0%, hp x0.8 dmg x0.4, hard | 3, 67%, 0%, hp x0.8 dmg x0.4, hard (purse ended the search) |
| relaxed | harrow | 3.5, 50%, 0%, hp x1 dmg x1, hard | 4, 33%, 0%, hp x1 dmg x1, hard (purse ended the search) |
| relaxed | hiemal | 1, 100%, 100%, hp x1 dmg x0.77, ok | same |
| standard | verdance | 1, 100%, 67%, hp x0.8 dmg x0.4, ok | same |
| standard | solarch | 5, 33%, 0%, hp x0.8 dmg x0.4, hard | 2, 100%, 0%, hp x0.64 dmg x0.28, ok |
| standard | harrow (injected) | 5, 33%, 0%, hp x0.8 dmg x0.7, hard | same, hard (purse ended the search) |
| standard | hiemal (injected) | 1, 100%, 100%, hp x1 dmg x0.44, ok | same |
| tough | verdance | 2, 100%, 33%, hp x0.8 dmg x0.4, ok | same |
| tough | solarch (injected) | 7, 0%, 0%, hp x0.8 dmg x0.4, hard | same, hard (purse ended the search) |
| tough | harrow (injected) | 7, 33%, 0%, hp x1 dmg x0.68, hard | 1, 100%, 67%, hp x1 dmg x0.48, ok |
| tough | hiemal (injected) | 2, 100%, 33%, hp x1 dmg x0.88, ok | same |
| | Human stage, verify (ms) | relaxed 30,165 / 40,271; standard 21,279 / 28,066; tough 18,608 / 23,655 | relaxed 32,498 / 41,551; standard 18,726 / 25,228; tough 22,240 / 27,183 |

Replay gate (`replay.ts`, the stored game alone, seed 1234): still **FAIL**, now with `inject.quest_stage` (the mid bot's stage replay of "Defeat Verdance" timed out; it lost its main run at Solarch at standard, as on the Milestone 1 tree) and `human.boss_hard` for Harrow alone: the average profile won 33% of seeds within 4 tries at health x0.8 and damage x0.7 (as written: 0%, usual try 5), where the purse ended the search. `human.boss_unmet` for Hiemal is now a warning, and Solarch is eased into the window. Is the game in truth too hard? By the profile, as written, yes: three of four bosses are lost on every seed by the average player at the written numbers, and Harrow still at x0.8/x0.7. The fights are long (an average attempt at Harrow is about 60 s, at Solarch about 100 s; three seeds of four tries cost about 1,000 simulated seconds), so one boss's 1,200 s pays for one measurement and one step. That is the purse's limit, not the model being harsh: the mid bot itself loses Solarch as written. In a build the ladder's boss rung would soften Harrow; the gate has no ladder. Not done: a per-boss share that scales with the length of the boss's fights (a 140 s fight needs about 1,300 s for one measurement), which would raise the cost of every long fight, including the ones that do not settle (Tick Tock Climb).

**e13: the clock on a revision, a reverify and inside the stage.** `HumanOptions.clockMs` now counts from the start of verification (`StageContext.startedAt`), not of the human stage, so the time the playtests and balance took is already spent. The bots take a wall-clock `deadline` (`BotOptions`, `PlayOptions`, `playFrom`); past it a run stops as a timeout with `bot.clockCut`. The mid bot's confirming replay is started only when the main run's cost fits and stops at the end; one the clock skipped or cut is `human.unproven` ("No time was left to confirm ..."), never `balance.failed`. The person's whole playthrough stops at the end, and a cut one is reported like a skipped one. `humanFight` starts no attempt past its deadline, a seed's first included (a chain with no attempt is cut, never judged; `steerHumanBoss` copes with an empty probe). A revision's direct proof (`revise/direct.ts`) and the republish check (`rebalance.ts`) now verify with a clock: the revision the build's (below), the republish check `fullVerifyMs` plus half the ladder's grace (60 s regional, 105 s open), since it has no job deadline. Tests: `human/clock.test.ts` (a playthrough stops at its deadline; with a slow stage before it and a 2 s clock, the stage finds the clock spent: "0 s from its start", and it fails on the old rule), `human/fight.test.ts` (a deadline already past starts no attempt), `pipeline/src/stages/verify-options.test.ts` (a revision's direct proof gets the clock and calibration).

**(c) and h11: a republish check reads the calibration a build reads.** `reverify(bundle, env, play?)` takes the host's play data (a third, optional argument of the server's `Reverify` seam; `republish.ts` passes `readPlayData(storage)`), and verifies with the same `playCalibration` a build uses, `PIPELINE_HUMAN` from the host's env (it read `process.env` only), and the clock above (`reverifyHuman`). A note says when play data moved the profile. Without it, once `telemetry/calibration.json` has data, every check would report new numbers and applying them would remove the calibration. Test: `pipeline/src/reverify.calibration.test.ts` (non-empty hand-made calibration: the options carry exactly what a build gets; the switches; a check with play data gives the same balance and human record as a re-balance given that calibration, and says so).

**(d) and h9: a late full run cannot overrun what run.ts reserved.** `verifyFull` gave the human stage max(8 s, remaining + grace/2), and `remaining()` is clamped at zero, so a full run the ladder started 59 s into its 60 s grace still got 30 s. One place now (`stages/verify-options.ts`): `humanClockMs` is the time to deadline + grace/2 (as before while the deadline holds), never under `HUMAN_CLOCK_FLOOR_MS` (8 s). The ladder starts no full run after its grace, so the stage ends by deadline + grace + 8 s at the latest, inside `WALL_SLACK_MS` (the 30 s run.ts keeps before the wall after the grace and the review's floor, now a named constant; a module-load check keeps the floor below it). `fullVerifyOptions` (clock, switch, calibration) serves the ladder and a revision alike. Test: `verify-options.test.ts` (the arithmetic for every start from 0 to the end of the grace, both budgets).

**(e) and h12: `gameBundle()`.** Unused anywhere (repo-wide grep, apps and server included): `finishGame` builds the bundle and `finishHuman` adds the human record. Removed with its README line; the difficulty test that called it now calls `finishHuman`.

**h6: the survival night is judged against nightfall.** `nightCheck` subtracted `CLOCK.duskWarning`, which another stream doubled to 60 s after the check was calibrated. Decision: the deadline a person plays to is nightfall. Nothing hostile comes before night; the warning is notice so a person can head home; the person's estimated pace already carries reading, lapses and detours, so subtracting the warning counted a margin twice and tied the check to a HUD number. `secondsToNightfall` holds the reason. Test: `open/human.night.test.ts` (a fire lit between the warning and nightfall is in time; after nightfall it is `human.timer_tight`).

**h7: only the finale may end "won".** `openHumanForStage` counted a story mission whose run ended with the game won as finished. Since only the finale wins, that is a wrong win (blocked by the static check), not a finished mission. `finished(r)`: done, or won by the finale. Test: same file.

h11 in code review 5 is the calibration item above (owners G and H); there is no separate h11 for this stream.

**Open-world boss balance off the knife edge** (found by the mechanics stream). `OPEN_TARGETS.samples` is 1, so `balanceOpenBosses` set a boss from one measured fight a step: with the bot's damage shifted a little (their #130 magazine fix), the city fixture's finale boss glass_queen was set to hp x0.69, damage x0.62 on one lucky fight, and the finale was then lost about half the time on bot seeds 4 and 11 to 15. Now `steerOpenBoss` steers as before and then plays the chosen numbers on `OPEN_CONFIRM.seeds` (2) further bot seeds (sample indices after steering's own, so deterministic for (spec, seed)); while any is lost it eases the boss (damage x0.8, health x0.9) and confirms again, at most `OPEN_CONFIRM.rounds` (2) times. It plays only the final numbers: 2 extra fights when they hold, at most 6. Not clock-gated, so the result does not depend on the machine; the regional `TARGETS` and `steerBoss` are untouched. Test: `open/balance.test.ts` (a stub fight the steering seed wins up to damage x0.65 and every other seed only to x0.5: the old rule keeps x0.62, the new one ends at x0.5 confirmed on both seeds; bounded; deterministic; a fight steering left lost is not confirmed). On this branch (without the #130 fix) glass_queen's numbers, fixture's acceptance script, seeds 1 to 5 (hp, damage), before and after: normal pass 0.33/0.18, 0.15/0.13, 0.21/0.13, 0.29/0.25, 0.15/0.1, unchanged; drill pass 0.65/0.24, 0.46/0.35, 0.44/0.18, 0.55/0.3, 0.15/0.13 before, and after the same except seed 2, 0.37/0.22 (two easing steps: the steering seed's numbers lost on the confirming seeds). The open-world acceptance run passes (2 of 2) and `open/human.identity.test.ts` did not move. Wall clock of a seed's run went up by 0 to 4 s (the confirming fights). Not measured here: the knife edge itself, which needs the mechanics stream's #130 change; the stub test models it.

Checks run (build machine at load 14 to 16, other agents' work running): typecheck of verify, spec, pipeline and server; the requested test set (human, open, pipeline stages, rebalance, revise, calibration, elements, the new reverify test) 629 passed and 3 timed out under load (`human/tough.test.ts` "verified again as tough", `stages/published-open.test.ts`, `revise/stored-open.test.ts`); run again alone, the two open-world ones pass, and the tough test passes in 130 s on this branch and 132 s on the base 0686164b (its limit is 180 s; it took 254 s when it shared the machine with the two open-world files). `open/human.identity.test.ts`, `human/legacy.test.ts`, `human/plain.test.ts` and `elements/identity.test.ts` did not move. Open-world acceptance (`GEN_OPEN_ACCEPTANCE=1`): 2 of 2.

### A revision keeps what it did not touch (2026-12-14, worker g-keep)

**Why.** A live revision of study game pumpkin-watch re-balanced its boss nobody asked about: health x1.46 to x2.31, damage x1.05 to x1.34. A full verification always steers from 1.0 (balance's `autoBalance`, the human stage's `steerHumanBoss`), so any edit re-tunes every fight. The lead's rule: keep the stored numbers of everything the edit did not touch while the stored game still passes with them; re-tune only what the edit touched or what fails; list every re-tune to the creator.

**Contract** (additive, `packages/spec/src/verify.ts`):

- `VerifyOptions.keep?: KeepBalance`, with `KeepBalance { balance: Record<string, number>; touched?: string[] }`. `balance` is the stored `GameBundle.balance` without the creator's `bias.*` keys; `touched` holds boss, enemy and region ids the edit changed (a region counts for its enemies and its boss).
- `VerifyReport.kept?: string[]` (sorted keys whose value came back as stored) and `VerifyReport.retuned?: Retune[]`, `Retune { key; before; after; why }` (a key absent on either side is 1; `why` is one plain sentence, e.g. "The average player could not beat Thiadoth Vetreir Stag at the stored numbers: 1 of 3 seeds won within 4 tries."). Both only with `keep` and only when playtests ran.
- New info code `human.kept` (a boss kept its stored numbers; it says how the person did, and says so when the fight was easy or not fully judged).

**What happens with `keep`** (regional games; `packages/verify/src/dynamic/keep.ts` holds the state and fills the report fields at the end of `createVerify`):

1. *Playtest stage*: the stored balance minus the touched refs' keys is `report.balance` from the start, and the main playthrough (every seed) is played with it.
2. *Balance stage*: a region the main run found too costly eases its enemies from their stored value (floor 0.35); an enemy the edit did not touch is never made harder; a touched enemy takes the fresh value as before. With the human stage off, a boss the main run beat is kept, otherwise steered from its stored numbers. The re-check runs only when something differs from the numbers the main run was played with.
3. *Human stage*: each untouched boss is judged once at its stored numbers by the difficulty's player (`judgeBoss`, the same purse share). Not "hard" (ok, trivial, or unproven) means kept, with a `human.kept` note; "hard", or a boss the main run lost to, is steered by `balanceHumanBoss` starting from the stored numbers. Region and wave easing for the person already start from the numbers it entered with; their reasons are recorded.
4. Anything else that differs at the end is listed too (a touched ref: "The edit changed X, so it was tuned again from the start.").

Without `keep` nothing changes: no stage reads anything new and the recorded tests (`human/legacy.test.ts`, `open/human.identity.test.ts`, `human/plain.test.ts`, the fixtures tests) did not move.

**For the revise stream**: `verifyKeeping(spec, storedBalance, touchedRefs, options?)` in `packages/pipeline/src/keep.ts` (exported from `@gen/pipeline`) returns `{ spec, report }`. It drops `bias.*` keys from what it passes (the caller carries them over, as `rebalanceBundle` does). `rebalanceBundle` and `reverify` do not use it: a re-balance is a deliberate re-tune.

**Pumpkin-watch** (`packages/verify/src/dynamic/keep.test.ts`, the spec and stored balance copied to `dynamic/fixtures/study/pumpkin-watch.json`; about 20 s a verification on a loaded machine):

| Stored balance | touched | Result |
|---|---|---|
| hp x1.46, damage x1.05 | none | kept exactly; the average player won at the first try on 3 of 3 seeds (41 s, 64% health lost) |
| hp x1.46, damage x1.05 | the boss | steered afresh: no multipliers (as a full verify finds today); both keys in `retuned`, "The edit changed Thiadoth Vetreir Stag, so it was tuned again from the start." |
| hp x4, damage x4 | none | the playtest bot lost at the stored numbers; steered from there (damage x1.6 in the test run), "The playtest bot lost to Thiadoth Vetreir Stag at the stored numbers." |

**Open worlds** are not changed: `keep` is ignored there (the open-world mission runs, `balanceOpenBosses` and the open human pass tune as before, and `report.balance` is not seeded with the stored numbers), and the report lists every key that differs from the stored balance with "Open worlds are tuned again in full on every verification." Wiring it in needs the stored numbers in the mission runs, the open human pass's judgement before steering, and `balanceOpenBosses`'s `base` (which another worker is changing now); not done.

**Not done.** A steered boss can come back with one key unchanged (x4 steered to damage x1.6 kept hp x4): keys are listed one by one, so that hp key is in `kept`. Injection and the opening check still run at 1.0, as in every verification. The revise stream wires `verifyKeeping` in and decides what goes in `touched`.

### Review of the Milestone 2 candidate: the second reader (2026-12-14, worker g-review5)

The reader's findings (`docs/feedback/reviews/m2-difficulty-verify.md`, line numbers on eddf3e4c) were checked against the tip (12f675a4, with g-budget's purse, `purseCut` and the clock work merged). One line per finding.

- **B1, fixed (reversing g-budget's `purseCut` decision).** "Too hard" now has to be proven. A search the purse or the round limit would end off its window and above the floor is extended once: what is left of `HUMAN_FIGHT_CAP` after the bosses still to come keep up to `HUMAN_BOSS_SECONDS` each (`SteerOptions.extend`; a purse the caller sets with `fightSeconds` is its own ceiling, so `--fight` and the budget tests mean what they say), plus as many rounds again. If it is still cut, a boss measured too hard is `unproven`: `human.unproven` with the numbers ("was not proven too hard ... at health xH and damage xD it won N% ... but the budget (S s, extended once by E s) ended the search; easier numbers (down to x0.15, x0.1) were not tried"), `report.human.verdict` unproven, and the creator's line names it as not fully tested. Why the reversal is right: g-budget's argument was that the last measurement was complete at the shipped numbers. That shows the numbers are wrong, not that the fight is. The ladder's answer is to soften the boss's tiers, and that answer is wrong for a boss that steering could have eased. The capped health step (`HUMAN_ADDS.hpStep`) now holds only while the adds deal `HUMAN_ADDS.share` of the damage, or hold a shield for `shieldShare` of the fight, and are above their floor, in the probe and the split step alike. Tests: `human/purse.test.ts` (a fake measure that drains the purse: unproven, never hard; an extension that brings nothing; one that pays for the search ends hard at the floors; a fight that fits only below where the purse ran out; the round limit), `human/split.test.ts`.
- **M1, fixed.** With seeds cut, `judgeBoss` says hard only if the complete chains stay hard when every cut seed is counted as a win at its next try, at once. Otherwise the verdict is unproven. Test: `human/budget.test.ts` (one win, one full loss and one seed cut before its first attempt: unproven; a third complete loss: hard; a cut seed whose next try is past the window: hard).
- **M2, fixed.** After a lost main run, the error was already a warning on the tip. It is now also removed when the confirming playthrough (the mid bot's or the person's) beats that boss. The injected fight now starts with what the bosses before it give (`earlierBossGrants` in `unmet.ts`): their certain drops, the `then` of their defeat stage, and unconditional rules on `boss_defeated`, covering abilities, items, flags and variables. Upgrades are left out because an injection cannot carry them. Tests: `human/purse.test.ts` (Hiemal after Verdance: glide, ground pound, five crowns; nothing twice; the boss rush's unmet findings are warnings and cleared once Hiemal is beaten).
- **M3, fixed: the repair is off.** The want mark records what was in hand at the first moment of need. Nothing records the saving that followed, so "saves up, then buys" cannot be told apart from "cannot reach it". `human.shop_unaffordable` and `human.shop_tight` are now warnings with the numbers and never change a price or the start purse. Both are monotonic in what was held. Tests: `human/shops.test.ts` (a key at 50 with 5 held is a warning and stays at 50; monotonic over 0 to 29 held; verify returns the price as given).
- **M4, fixed.** `humanOpenFight` starts no attempt on an empty purse or past the clock, the first attempt included, as in `fight.ts`. Every seed is a chain, and cut ones are marked, so M1's rule applies. An unproven open boss gets `human.unproven` with the numbers. The open pass gets no extension: it has no ceiling above its purse. Tests: `open/human.test.ts` (empty purse: no attempt, cut; `fightSeconds: 1`, 3 seeds: unproven, never hard).
- **M5, fixed.** `floor` is now true only with the boss's own health AND damage at their `HUMAN_STEER` floors (`clamped` serves the `human.boss_floor` warning). A step that eased the fight and changed nothing sends the next round to the floors, once. While the fight is still too hard (or leaning hard) with the damage at its floor, the health step is forced. The same numbers are never measured twice: the bisection and a repeat end the search as a stall, which is unproven above the floor. Hard at the floors is `human.boss_floor_hard`, and its "Multipliers cannot ease it further" is now true. Tests: `human/steer.test.ts`, the unbeatable fixture below. Tick Tock Climb at relaxed was the test that expected `floor_hard`. There only the owlets were at their floor (owl x0.64, x0.26), so the claim was false. On this tree it is now ok at health x0.4 and damage x0.52.
- **Trivial, decided and tested at unit level; deferred at stage level.** Rule: trivial when every seed wins at the first try losing under `trivialHpLost` (judgeBoss), or, where the first-try range has an upper end (tough), the share stays above it and steering cannot make the fight harder. "Cannot make it harder" means the damage is at its ceiling, or a harder step changed nothing, and no damage level was ever found too hard. The last clause is needed because the repaired Tick Tock Climb at tough bisects between 67% first-try wins at damage x0.43 and a loss at x0.46; that is the edge of the window, not a fight that cannot be made harder. A search the purse ended while leaning easy stays ok, because harder numbers were simply not tried. The dead `tries < pass.tries[0]` clause is gone. Not done: `human.boss_trivial` in a real verify. Fourteen deliberately weak variants of the Emberwake boss (one slow power-1 attack of each pattern, hovering, harmless summons, at tough, and at standard and relaxed with a small purse) were all either steered into the window or lost more health than the trivial line (the average player loses 50% or more against one slow rain). The sim's minimum of one point per hit and the boss's contact damage, both scaled by `<boss>.damage`, make a person-trivial fight close to unreachable. Tests: `human/steer.test.ts`.
- **Unbeatable fixture, added.** `human/fixtures/unbeatable.json` is Emberwake with one rule: at the boss's second phase the player loses all of its health. No multiplier reaches that rule. An invulnerable bot still wins, so the injection checks pass. `human/unbeatable.test.ts`: refused at standard with `human.boss_floor_hard` (error), health x0.15 and damage x0.1, won 0%. The proposed toughness-5, power-5 boss with fast attacks was tried (also with player health tier 1, toughness-5 summons in a difficulty-10 arena, and a hovering boss). Every variant was beaten well above the floors, so it cannot serve. The pipeline's `stages/floor.test.ts` now takes its floor finding from this fixture: the ladder answers with the summon step alone. It keeps Tick Tock Climb for "with the summon step, passes in order". At tough the repaired owl may now lean easy above the range's upper end, so that bound is dropped there, with a comment.
- **bitbounce.test.ts**: a comment says why the shipped boss no longer fails the standard profile (the sim's fairness floors, `FAIR.sideBodyClear`).
- **Removed or weakened checks (the reader's table)**: the Tick Tock tests now assert what holds on any tree. A floor finding implies the owl's own floors; hard implies `floor_hard`; never `boss_hard`; the tough result is inside the tough window or carries a floor hint; the summons key is used, and lowered where they deal much of the damage. Steering direction is tested again with stand-in fights (`steer.test.ts`). `human.test.ts` no longer reads one string twice; it checks a count change ("(2 left)" to "(1 left)") reads nothing. The open mid-bot check on harder steering stays removed by design: a person's own wins at the numbers are the proof, as in the regional stage, and the module comment now says so.
- **N1, fixed by M3.** The human stage edits no spec: shop findings are reported, the named good's price included (`shopPriceIssues` can still fix it for a caller that asks). Region and wave easing (balance keys) still happen only when the clock allows the person's playthrough. That gate is old, and a skipped playthrough is reported as unproven; deferred.
- **m4, fixed** (README; the open module comment). **m5, fixed**: waves in a boss region are reported, not eased. **m6, fixed**: `withAdds` floors the key itself at `HUMAN_ADDS.floor` and never raises one already under it. **m2**: by design, see above. **m3**: deliberate and documented (open pass on by default). **m7, deferred**: `tally.readSeconds` is diagnostic only; no verdict reads it. The weakening of `over_budget` and `timer_tight` is the reading model's intended behaviour and has its own test.

**Moved that was not re-recorded.** `human/plain.test.ts` "is off by default" fails with digest `12bd3d48dd4406a0` instead of `26f3d8bc55b11189`, on the base 12f675a4 as well as on this branch. It is not caused by this work (it fights with `humanFight`, which this branch does not change), so I did not re-record it. `human/legacy.test.ts`, `open/human.identity.test.ts` and the elements identity test did not move.

**Before and after** (`human-table.ts`, 3 seeds; `replay.ts`, the stored game alone):

| Game | Difficulty | Boss | Before (12f675a4): try, won, first, multipliers, verdict | After |
|---|---|---|---|---|
| Boss rush | relaxed | verdance | 2, 100%, 33%, hp x0.64 dmg x0.15, ok | 2, 100%, 0%, hp x0.4 dmg x0.31, ok |
| Boss rush | relaxed | solarch | 3, 67%, 0%, hp x0.8 dmg x0.4, **hard** | 1, 100%, 100%, hp x0.16 dmg x0.47, ok |
| Boss rush | relaxed | harrow | 4, 33%, 0%, hp x1 dmg x1, **hard** | 1, 100%, 100%, hp x0.27 dmg x0.86 minions x0.31, ok |
| Boss rush | relaxed | hiemal | 1, 100%, 100%, hp x1 dmg x0.77, ok | same |
| Boss rush | standard | verdance | 1, 100%, 67%, hp x0.8 dmg x0.4, ok | 1, 100%, 67%, hp x0.4 dmg x0.4, ok |
| Boss rush | standard | solarch | 2, 100%, 0%, hp x0.64 dmg x0.28, ok | 1, 67%, 67%, hp x0.4 dmg x0.4, ok |
| Boss rush | standard | harrow (injected) | 5, 33%, 0%, hp x0.8 dmg x0.7, **hard** | 2, 67%, 33%, hp x0.4 dmg x0.7, ok |
| Boss rush | standard | hiemal (injected) | 1, 100%, 100%, hp x1 dmg x0.4, ok | same; its `boss_unmet` cleared by the confirming run |
| Boss rush | tough | verdance | 2, 100%, 33%, hp x0.8 dmg x0.4, ok | 2, 100%, 33%, hp x1 dmg x0.38, ok |
| Boss rush | tough | solarch (injected) | 7, 0%, 0%, hp x0.8 dmg x0.4, **hard** | 2, 67%, 33%, hp x0.41 dmg x0.4, ok |
| Boss rush | tough | harrow (injected) | 1, 100%, 67%, hp x1 dmg x0.48, ok | 3, 100%, 0%, hp x1 dmg x0.53, ok |
| Boss rush | tough | hiemal (injected) | 2, 100%, 33%, hp x2.06 dmg x0.55, ok | 2, 100%, 33%, hp x1 dmg x1, ok |
| Tick Tock Climb | relaxed | brass_owl | 2, 100%, 33%, hp x0.64 dmg x0.26 minions x0.25, **floor_hard (false claim)** | 1, 100%, 67%, hp x0.4 dmg x0.52, ok |
| Tick Tock Climb | standard | brass_owl | 5, 33%, 0%, hp x1 dmg x0.4, **hard** | 1, 100%, 100%, hp x0.8 dmg x0.17 minions x0.25, ok (`boss_floor` warning) |
| Tick Tock Climb | tough | brass_owl | 1, 100%, 67%, hp x0.8 dmg x0.2 minions x0.25, ok | 2, 67%, 33%, hp x0.4 dmg x0.33, ok |

Replay gate: the boss rush went from **FAIL** (`human.boss_hard` for Harrow, plus `inject.quest_stage`) to **PASS** (the mid bot's confirming playthroughs won twice). Tick Tock Climb went from PASS to PASS. Human stage of the boss rush: 33 / 19 / 24 s before, 20 / 8 / 12 s after (relaxed / standard / tough). Bosses settle sooner once the probe may cut health by more than x0.8.

**What to watch.** Gating the health step on the adds' measured share (B1) has a cost. A newcomer's early losses at Tick Tock Climb never reach the owl's summoning phase, so the probe sees almost no damage from adds and shrinks the owl to x0.4 at relaxed and tough without touching the owlets. That is the shape study issue #52 complained of, and it is now reported as an ok fight rather than a refused one. It follows the lead's ruling. A fix would measure the share over the phases an attempt reached; not done.

Checks: typecheck of spec, verify and pipeline. The requested set (`human`, `open`, `keep.test.ts`, pipeline `stages`, `rebalance.test.ts`): 530 passed, 1 failed (the plain digest above, failing on the base too), 4 skipped.

### Lead review of this stream's head (2026-12-14, worker g-a5)

**What the human stage is, in the words we use.** The human stage plays each game with *our test player*: a simulated player that reacts later than a bot, makes mistakes (mistimed and wrong presses, lapses, pauses to read) and gets a limited number of tries at each boss, as set per difficulty (a newcomer for relaxed, an average player for standard, a practised one for tough; `HUMAN` and `HUMAN_PASS` in `tuning.ts`). Its result says how our test player did. It is not a claim that an average person, or any particular person, can beat a fight; real play corrects the profiles through the calibration file. Texts for creators and readers say "our test player", never that an average person can beat a fight.

**The open-world pass takes the job's clock (A5).** `openHumanPass` stopped at its own outer limit (`HUMAN_OPEN.budgetMs` x `abortFactor`, 200 s) whatever the job had left. The open-world playtest stage (`dynamic/open/stage.ts`) now passes the job's clock as the regional human stage computes it (the verify run's start, `StageContext.startedAt`, plus `HumanOptions.clockMs`) as `OpenHumanArgs.hardEnd`; the pass stops at whichever comes first. A boss it cuts is `human.boss_unmeasured` (warning), whose message names the job's clock when that is what ended it. And the rule "the shipped numbers are never ones a complete measure found too hard" now holds in the open pass: when the search was cut with its last complete measurement too hard (`measuredHard`), the boss ships with the next easier numbers the search would have tried (`easeAfterCut`: damage x0.7, the search's hard step, or health x0.7 once damage is at its floor; never below `HUMAN_STEER`), verdict unproven, and the creator reads "<Boss> was too hard in our last test, so we made it easier again; we ran out of time to test that version." Tests: `open/human.cut.test.ts`.

**A republish keeps a creator's bias (A8).** `rebalanceBundle` (and so `reverify`) kept the stored `bias.<boss>.hp|damage` keys but shipped verify's fresh numbers without them, so a republish silently undid "make this boss easier". Verify starts from no stored balance, so its fresh numbers carry no bias; `withCreatorBias` multiplies the bias back on (revise's `biasBalance`, within `REVISION_BALANCE`'s bounds) and keeps every stored `bias.*` key as it was, a removed boss's included. A second re-balance gives the same balance (the bias is not applied twice). Tests: `rebalance.refuse.test.ts` ("applies the creator's bias again"), `rebalance.test.ts` (Bit Bounce with a creator's x0.9 health: Metastable ships at health x0.9). Stored bundles: the Bit Bounce bundle in the repo (`dynamic/human/fixtures/bitbounce.v1.json`, version 1) has no `bias.*` key (`bug_walker.damage` 1.25, `noise_flyer.damage` 1.25, `metastable.hp` 3.76, `metastable.damage` 0.5); Heat Run is not in `docs/study/2026-12-14/bundles` (its only bundle in the repo is `packages/runtime/scripts/fixtures/heat-run.bundle.json`: `dorian_vance.hp` 1.6, `dorian_vance.damage` 0.76, no `bias.*` key). Neither game is in `docs/study/2026-12-14/bundles` or `-b/bundles`. The only stored bundle with bias keys is `docs/study/2026-12-14-b/data/clockwork-mouse/bundle-v3.json` (`bias.brass_owl.hp` 0.8, `bias.brass_owl.damage` 0.75).

### Fights in published games that the side-view floors change

Five sim changes in `packages/sim` have no switch: they hold for every game, published ones included, from the next build on. Each one only takes harm away from the player (a body that harms a smaller part of itself, shots left out of a volley, a bomb that lands where it was marked, a boss that stops farther from a cornered player), so each only makes a fight easier; none adds an attack, speeds one up or shortens a warning.

1. **Height floor** (`FAIR.sideBodyClear`, the charge fix): a grounded side-view boss tall for the player's jump harms only within half the jump height above its feet, so a floor jump clears its body and its charge.
2. **Width floor** (`FAIR.sideBodyCross`, `harmHalfWidth`): such a boss, too wide for the player's run, harms only within the width a running jump crosses.
3. **Fan gap** (`FAIR.sideFanGap`, `fanGap`): against a side-view player with neither a dash nor a double jump, a fan leaves out the shots that would cross where a full jump puts the player.
4. **Bomb marks** (`lobReachX`): a `bomb_lob` target beyond what an arc under the shot-speed cap reaches moves in, so each bomb lands on its mark.
5. **Stalk distance** (`FAIR.sideStalkClear`, `stalkClear`): a tall stalking boss with `sweep_melee` or `shield_phase` stops outside that attack's reach while the player is cornered.

Which stored side-view bosses each one touches is the table in "The fairness floor's proof (tall bosses)" (37 of 53 side-view bosses). What the replay gate found for stored games, from the tables above: on 1e3d46e2 (all five floors in, before the cornered-only stalk rule of 7de976b7), against `main-before.tsv`, 19 unchanged, 1 fixed, 12 broken, eleven of them by other streams' codes and the boss rush by this stream's human stage, not by a floor; against the Milestone 1 tip 244a3a26 (no floors), 11 unchanged, 8 fixed, 0 broken. On 12f675a4 (floors in, cornered-only stalk not yet), the boss rush went from FAIL to PASS and Tick Tock Climb stayed PASS. In those runs no stored game was turned from PASS to FAIL by a floor. The gate was not run again after 7de976b7. For Bit Bounce the floors turned the shipped numbers into a long fight rather than an unwinnable one (`human/bitbounce.test.ts` pins it; below).

### What a revision can change about a boss it did not touch

`verifyKeeping` (`packages/pipeline/src/keep.ts`) has no caller yet: a revision and a republish verify in full, and every boss is tuned again from 1.0. With the fixed seeds the human stage uses, the same spec gives the same numbers on a re-verify, unless the clock cuts the search at a different point (a job with less time left, a loaded machine reaching the outer limit). With the cut rule above (a search cut while its last complete measure was too hard ships the next easier numbers), a tighter clock can ship a boss easier than a full search would have, never harder; it is reported as unproven. The creator's own bias survives (A8).

### Contract note (this branch)

`@gen/spec` changes on this branch are additive for stored data (no field of a stored game, a bundle or a report was renamed or removed). Tuning constants removed from `HUMAN_OPEN` in `packages/spec/src/tuning.ts` against the integration branch `origin/claude/dazzling-turing-xmvez6` (none of them exist in the round's base f6758bc6, which has no `HUMAN_OPEN`): `overBudget` (1.25), `bossShare` (0.8), `minBossMs` (1500), `minReplayMs` (2500), and in `HUMAN_OPEN.steer`: `seeds` (2), `hardDamage` (0.7), `trivialDamage` (1.3), `secondsAt` (0.35), `hpStep` ([0.5, 2]), `hp` ([0.15, 6]), `damage` ([0.1, 4]). Changed: `HUMAN_OPEN.budgetMs` 20,000 to 25,000, `HUMAN_OPEN.steer.rounds` 3 to 4. Added: `HUMAN_OPEN.fightSeconds`, `replaySeconds`, `abortFactor`; `HUMAN_ADDS`, `HUMAN_STEER` (the bounds the removed `steer.hp` and `steer.damage` held, now shared with the regional stage), `HUMAN_SHOP`, `HUMAN_WAVES`, `HUMAN_BOSS_SECONDS`, `HUMAN_FIGHT_CAP`; the `FAIR.side*` floors. Nothing outside the repo reads tuning constants. This round adds no `@gen/spec` change.

**B1 follow-up: tries in which the boss never fought (stream L's scarecrow arena, a job that failed 15 times).** In this arena the boss, harvest_moon_stag, wakes only after the last of twelve waves (#68). The bot records a boss start at the boss's intro, which here comes after the waves (245 s into the main run). An injection carries no wave state, though, so every try replayed the waves, hit the 220 s cap with the Stag asleep at 100%, and was counted as a lost fight: 0 of 3 seeds, `human.boss_hard`. Two rules now apply.

1. A try that ends on its time cap with no win, no fall, and the boss never awake or never damaged is `idle`. The chain is cut there (`HumanFight.cut` "idle"), steering does not step on that measurement, and by B1 and M1 the boss is unproven unless the complete chains alone prove it hard. The open-world attempt follows the same rule.
2. `humanAttempt` wakes a boss that is held behind its arena's waves, using the sim's own injection for a held boss (`bossPhase` 0, which marks the waves done and begins the fight). This applies only in a boss region with waves, and only when the boss is not already in the area. The open path needs nothing: its starts are full saves taken at the intro, wave state included.

With rule 1 alone, the Stag at standard becomes unproven ("on 3 of 3 seeds a try ran out of time (220 s) before harvest_moon_stag was ever fought"). With both rules it is fought on every seed:

| Difficulty | Before | After |
|---|---|---|
| relaxed | not measured | as written trivial (100% first try in 13.6 s); steered to hp x2.5, damage x2.5: try 1, 100%, 100%, 27.8 s, ok |
| standard | 0 of 3 won, `human.boss_hard` (error) | as written trivial (14.8 s); steered to hp x2.5, damage x2.13: try 1, 100%, 67%, 33.3 s, ok |
| tough | not measured | as written trivial (16.7 s); steered to hp x2.5, damage x2.43: try 2, 100%, 33%, 38.1 s, ok |

Test: `human/arena.test.ts` (fixture `human/fixtures/scarecrow-arena.json`). It checks that every try meets the Stag within 120 s, and that verification judges it on real fights with no `human.boss_hard`. `human/legacy.test.ts`, `open/human.identity.test.ts` and the plain digests (12bd3d48dd4406a0 and 1f25084c13028fb5 on the head) did not move.

**The #52 side effect, tried and left as stated.** I measured the adds' share only over attempts that reached the boss's first summoning phase, so that summons nobody had met counted as deciding the fight. At relaxed it changes nothing: the owl summons from its first phase, so every attempt has "met" the owlets, and the newcomer's losses still show little damage from them. At tough it brought the owlets back down (hp x0.8, minions x0.33). The cost was a first-try share of 67%, above the tough range, and a human stage of 87 s instead of 10 s. Not committed. A real fix needs the share per phase the attempt was in, not per attempt.

**Cut with only too-hard measurements: the next easier step ships (integration ruling).** When the search ends on its rounds, its purse or the clock, and no complete measurement was inside the window, the boss does not ship at numbers a complete measurement found too hard. It ships at "the next step": the step a round would take from the last complete measurement (`step(fights, "hard")` in `judge.ts`).
- Health: target kill time over the measured kill time, clamped to x0.4 to x2.5 and never above 1. Kill time is each attempt's seconds over the share of the boss it took, averaged; with adds, the median.
- Damage: the first loss the window aims at over (measured hit rate × kill time × the health step), to the power 0.85, capped at x0.7.
- Adds: the damage cut goes to the adds first, as `splitStep` shares it.
- Each multiplier is then clamped to `HUMAN_STEER`. With the damage already at its floor, the health step is x0.7.
- If the step moves nothing, the floors are written.

The verdict stays unproven, and the issue and the creator's line say "<Boss> was too hard in our last test, so we made it easier again; we ran out of time to test that version." Since r6 this holds after any cut, an idle round and a stall included: the next easier step ships untested, no harder than written on either axis, and the sentence gives the true reason (an idle cut names the cut round's count of seeds that never reached the fight; a stall says the easing changed nothing). A whole playthrough lost at a boss whose re-measure is still too hard ships one more easier step, untested, and says so (`human/cuts.test.ts`). The open pass gets the same numbers through `steerHumanBoss`; open/human.ts was changed too (it caps and words its untested results; see the second-read section below). Test: `human/purse.test.ts`.

**A region the test player found too hard (integration ruling 4).** The creator's line now names such a region next to the boss sentence ("that player fell 4 times in the Pendulum Shaft"). Only the line part is done. The bot's per-region record (`run.regions`: seconds, damage, deaths) counts deaths without their cause. Telling a fall from a jump apart from a fall to an enemy would mean a new field in that record. The record is part of `run.result`, which `human/legacy.test.ts` hashes, so it is not a few lines.

What "eased" does and does not address: `human.region_hard` lowers the damage of the region's enemies (`<enemy>.damage`, not below 0.35, once per run, not played again). That addresses falls to enemies only. Falls from jumps are not addressed, and the issue says so. The jump the person keeps missing has its own finding, `human.jump_tight`.

The "eased from the first playthrough" sentence was taken out of the creator's line in r6: no caller reaches it (with the human stage on the balance stage writes no boss keys, and a stored balance comes only through `VerifyOptions.keep`, whose one caller `verifyKeeping` nothing outside tests calls).

### Second read on the hand-in (docs/feedback/reviews/m2-difficulty-tip3.md)

- **B-1.** `unprovenNoHarder` (human/stage.ts) now clamps every unproven result to at most x1 on both axes, keeping lower numbers, not only `untested` and `measuredHard` ones: a hard probe's step to health x2.5 whose measurement the purse cut no longer ships.
- **M-1.** `steerHumanBoss` (human/judge.ts) ships the last complete measurement when it came out ok or trivial and the best so far was too hard, whatever ended the search; `hardFrom` keeps the too-hard numbers, and the stage's sentence (`whereStopped`) says the shipped numbers were eased from them and that nothing between the two was tried.
- **M-2.** The open pass caps every unproven result at x1 on both axes (the mid bot's balance can be above x1, and a hard probe can raise health), keeping what was eased.
- **M-3.** In the open pass the clock passing after a complete measurement no longer makes the boss "unmeasured": an in-window result keeps its numbers, and the next step after a too-hard one ships untested and is said so ("the clock ended the search"). A boss the clock stopped mid-fight before any seed finished is said to have been fought (`HumanLineContext.fought`), never "had no time to fight".
- **m-2.** A re-measure after a lost playthrough replaces the search's untested sentence for that boss (`dropUntested`): one sentence per boss.
- **m-3.** When the next easier step moves nothing (adds at their floor, no damage of the boss's own), one easing step on damage (else health) ships, not the floors.
- Not done, with reasons: m-1 (a loss re-measure still too hard at both floors) changes how a floor proof is reported, which is the floor_hard work the lead deferred; m-4 is latent (`keep` has no production caller). Also seen and left: a search whose step moves nothing ends with no cut and can return "hard" above the floors (judge.ts, the `s.hpMul === 1 && s.dmgMul === 1 && s.addsMul === 1` break); reported, not changed in this round.
- Tests (each fails without its fix): `human/cuts.test.ts` (B-1, M-1 twice, m-2, m-3) and `open/human.cut.test.ts` (M-2 twice, M-3 twice, and the clock-abort test updated for M-3).
