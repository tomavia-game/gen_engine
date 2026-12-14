# References on and off: the measurement of 14 December 2026

Design review: reuse of earlier games (stream F, `docs/REFERENCES.md`) ships switched on only if a measurement shows it does not make games worse. This is that measurement, run by stream A with the games suite's reference support (`packages/evals/src/suites/games/refs.ts`, `packages/evals/README.md`). Charged to stream F.

Files: `library.json`, `off.json`, `all.json` are the run results (the format is `packages/evals/src/record.ts`); `cards/` is the two-card library both arms used.

## What ran

All on commit `e2c8e86` (the integration branch with F's references merged), line-up `openai` (gpt-6-luna, gpt-6.2-sol, gpt-6.2-astra), prompts `side` and `top`, images off, one game at a time.

```bash
D=<scratch folder>
EVALS_DIR=$D/library EVALS_REFS_SAVE=$D/cards PIPELINE_REFERENCES=0 OPENAI_API_KEY=proxy-injected \
  pnpm --filter @gen/evals eval games --lineup openai --items side,top --reps 1   # 2 games -> library.json, cards/
EVALS_DIR=$D/off EVALS_REFS=$D/cards PIPELINE_REFERENCES=0   OPENAI_API_KEY=proxy-injected pnpm --filter @gen/evals eval games --lineup openai --items side,top --reps 2   # off.json
EVALS_DIR=$D/all EVALS_REFS=$D/cards PIPELINE_REFERENCES=all OPENAI_API_KEY=proxy-injected pnpm --filter @gen/evals eval games --lineup openai --items side,top --reps 2   # all.json
```

Spend: library $1.1062, off $2.4227, all $2.3090; total **$5.84**. That is over the $5.00 at which a third repetition was allowed, so there is none.

## The library had no "ok" card: `all` measured art reuse only

Neither library card carries `outcome.human`: the human stage of verification (stream G) is not in the integration branch yet, so no bundle has a human report, and set-ups are offered only from cards whose verdict is `ok`. In the `all` arm `setupsOffered` is 0 in every game: no prompt got the "Proven in similar games" block. **So `all` here is art reuse (plus the "names already used" block, which `0` switches off), not the set-ups.** Running more library games would not have helped; the set-ups can only be measured once G's human stage is merged.

## Results

Mean, then the individual games (side rep 1, rep 2; top rep 1, rep 2). `errorsShipped`, `warnsShipped` and `humanOk` are for shipped games only.

| | off: side | off: top | **off: overall** | all: side | all: top | **all: overall** |
|---|---|---|---|---|---|---|
| shipped | 0.5 (0, 1) | 1 (1, 1) | **0.75** (0, 1, 1, 1) | 1 (1, 1) | 1 (1, 1) | **1.00** (1, 1, 1, 1) |
| errorsBefore | 3.5 (5, 2) | 2.5 (1, 4) | **3.00** | 1.5 (2, 1) | 1.5 (3, 0) | **1.50** |
| errorsShipped | 0 (–, 0) | 0 (0, 0) | **0** | 0 (0, 0) | 0 (0, 0) | **0** |
| warnsShipped | 18 (–, 18) | 20 (17, 23) | **19.3** | 7.5 (10, 5) | 13 (20, 6) | **10.3** |
| cuts | 11.5 (9, 14) | 5 (0, 10) | **8.25** | 6 (12, 0) | 5 (10, 0) | **5.50** |
| seconds | 159.1 (187.7, 130.5) | 150.3 (119.9, 180.6) | **154.7** | 142.5 (176.0, 109.0) | 126.4 (140.4, 112.4) | **134.5** |
| dollars | 0.636 (0.663, 0.610) | 0.575 (0.554, 0.595) | **0.606** | 0.596 (0.625, 0.568) | 0.558 (0.563, 0.553) | **0.577** |
| humanOk | – | – | **–** (no human report) | – | – | **–** |
| art reused (characters, objects) | 0 | 0 | **0** | 0 (0, 0) | 0.5 (1, 0) | **0.25** |
| world art reused (slots) | 0 | 0 | **0** | 28 (0, 56) | 46.5 (36, 57) | **37.3** |
| set-ups offered | 0 | 0 | **0** | 0 | 0 | **0** |
| similar games used / cards offered | 0 / 0 | 0 / 0 | **0 / 0** | 1 / 2 | 1 / 2 | **1 / 2** |

The failed game (off, side rep 1) ended on a boss stage the bot could not finish after every ladder step (`playtest.softlock` on "Defeat Night Brake").

The library pass itself (references off, the same settings as the off arm): side shipped with 1 error before, 4 warnings, 0 cuts, 129 s, $0.60; top with 0, 6, 0, 103 s, $0.51.

World art reused is read from the reuse note's line ("Used the same ground and scenery art for 56 parts of the world."), which is the only place the pipeline reports it; the column `reusedWorldArt` was added after these runs, so it is not in the result files and was read from the raw records.

## Reading it

- **Defects shipped and cuts:** `all` is not worse. Errors shipped are 0 in both arms; warnings shipped (10.3 against 19.3) and cuts (5.5 against 8.25) are lower with `all`, and `all` shipped 4 of 4 against 3 of 4.
- **Time and cost:** `all` is within 10% or better: 134 s against 155 s (13% faster) and $0.577 against $0.606 (5% cheaper).
- On F's rule (not worse on defects shipped and cuts, within about 10% on time and cost), art reuse passes on this sample.

## Caveats: how little four games per arm can show

- Four games per arm (two per prompt). The spread between games of the same arm is large: standard deviations of about 6 cuts, 3 to 7 warnings, 31 to 34 seconds and $0.03 to $0.05. The standard error of a difference between two arms of four is about 0.7 of one standard deviation, so a difference is only clear at roughly twice that: about 8 cuts, 7 to 10 warnings, 45 seconds (about 30% of a game's time) and $0.06 (about 10% of its cost). Every difference in the table is smaller than that. The sample can rule out a large harm (doubling the cuts, a third slower, a fifth dearer); it cannot detect a 10% difference in time, or one or two cuts or warnings.
- A ship rate of 3/4 against 4/4 is one game: noise.
- The noise floor is visible inside one setting: the library pass and the off arm ran the same configuration, and the library pass had 0 cuts and 4 to 6 warnings against the off arm's 8.25 and 19.3. Treat the lower warnings and cuts with `all` as "not worse", not as "better".
- `errorsBefore` counts what the models wrote before any repair. Art reuse cannot change it (the writing prompts differ only by the names-to-avoid block), so its difference (1.5 against 3.0) is noise too, and a fair measure of how noisy these counts are.
- No human verdicts, so `humanOk` is empty and the set-ups were never offered: this says nothing about the "Proven in similar games" set-ups. Re-run the `all` arm against a library with "ok" cards once stream G's human stage is merged.
- The library is two cards, each a near copy of the prompt being measured (similarity 0.94 to 0.98). Real libraries hold more, less similar games: reuse here is close to its maximum.
- Images are off: sprite reuse (`reusedSprites`) is 0 by construction.
- Regional prompts only; open worlds were not measured.
