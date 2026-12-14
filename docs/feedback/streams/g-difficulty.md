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

(The lead of this stream writes here.)
