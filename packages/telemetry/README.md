# @gen/telemetry

How people play the games, recorded without names and turned into the files under `telemetry/` at the repository root. The system as a whole is in `docs/TELEMETRY.md`; the wire format and every file format are contracts in `packages/spec/src/telemetry.ts`.

| Folder | What |
|---|---|
| `src/record/` | The pure recorder: sim state, sim events and signals from the page in, `TelemetryBatch`es out. Runs in the browser collector and under the headless bots (`botSession.ts`) |
| `src/aggregate/` | The export: raw batches checked against a game's closed set, folded into per-game accumulators and per-play traces, and the files derived from them |
| `src/brief/` | Briefs: findings from a game's traces and summary, their markdown, the index across games, the issue planner |
| `scripts/` | The commands `brief`, `repro` and `issues` |
| `src/data.ts` | The committed index, lessons and calibration as imports, for tools and tests (`@gen/telemetry/data`; never in the browser bundle) |
| `src/aggregate/fixtures/` | The aggregator's real output on nine synthetic games, for the readers' tests. `samples.test.ts` fails when they drift; `UPDATE_SAMPLES=1` rewrites them |

## Commands

```bash
pnpm --filter @gen/telemetry brief <gameId> [--dir telemetry] [--json]
pnpm --filter @gen/telemetry brief --all
pnpm --filter @gen/telemetry repro <gameId> --quest <id> --stage <n> [--area <id> --at <x>,<y>] [--seed <n>] [--seconds <n>]
pnpm --filter @gen/telemetry repro <gameId> --finding <n>
pnpm --filter @gen/telemetry issues --dir telemetry [--dry-run]
```

`brief` and `repro` find the game's bundle in the fixture games, then in the local data folder (`.data` or `DATA_DIR`), then on the published API; `--bundle <file>`, `--data <folder>` and `--base <site>` name another source. `repro` rebuilds the world, brings the game to the stage, puts the player on the tile and plays twice: a bot that knows the world, then a bot that follows only the guide. Its exit code is 0 when the first bot finished. `issues` reads `briefs/` and calls `gh`; it needs `GH_TOKEN`.

## The recorder

`createRecorder({ spec, world, header })` is fed every frame (`frame(state, events, ms)`), every input frame (`input`) and what only the page knows (`signal`: hidden, visible, paused, a panel, a fault, a lost batch, the device). It emits nothing before play begins. `flush()` returns the next batch.

- **Stuck** (`stuck.ts`): a spell without progress on the current objective is reported after 45 seconds of play, then at doubling windows up to six minutes; the open part of a spell is reported when the player leaves. Each report says how the player moved: `idle`, `pushing` (a direction held half the time or more while getting nowhere), `circling`, `far` from the guide's target, or `wander`. Dialogue, menus, a hidden page and boss fights do not count.
- **Places**: tiles, never finer. The path (`path.ts`) is one point every five seconds, thinned to 24 points per batch.
- **What was used**: presses per action, seconds per vehicle, attacks per weapon, health lost per source, panels opened and for how long (`panels.ts`), seconds hidden, idle and in menus.
- **Faults**: named from `FAULT_WORDS` by the page; the recorder never sees an error message.

## The closed-set rule

Nothing a client sent reaches a committed file or a prompt unless it is a member of a closed set the code already knows.

- `closedSetFromSpec(spec, areaIds, areaSizes)` (`aggregate/closed.ts`) reads from the game version's own bundle its quests with each stage's objective type, its areas and their sizes, bosses, missions, vehicles, weapons, and what can hurt the player.
- `sanitizeBatch(batch, closed)` returns a `SanitizedBatch`, the only thing `foldBatch` and the traces accept. An event naming something the game does not have is dropped and counted; optional fields that name nothing are removed; kinds and difficulty are written from the closed set; tiles are clamped to the area; durations and counters are clamped; `build` is removed.
- A trace is built from sanitized batches only, and its id is a hash of the game and the play's id (`traceIdOf`).
- Briefs, issue titles and bodies are written by code from ids of the bundle, fixed words and numbers (`brief/clean.ts` checks every string again).
- Lesson subjects are vocabulary ids or fixed words, and their texts are fixed templates; `parseLessons` rejects anything else.

`aggregate/hostile.test.ts` is the proof: marker strings and invented ids in every string field, numbers at the schema's bounds and a build id appear in no written byte of any file, trace or brief; one sender flooding a game cannot move the calibration beyond the honest games' range; scripted and probe plays change nothing people's numbers rest on.

## The export run

`runExport(options)` (`aggregate/export.ts`):

1. Reads `state.json` and the private position, and decides where to read from. A private position one ahead of `state.json` means the last run's files never landed: that run is made again from its start.
2. Walks the days from there, pages the source, sanitizes each batch, passes it through the per-play guard (`session.ts`: each first reach, first finish and boss attempt counts once per play) and folds it into its game's accumulator and trace. It stops at the first batch younger than the settle window and at the row budget.
3. Writes every game that got a batch: `games/<id>.json` (`summarizeGame`) and `traces/<id>.json` (`mergeGameTraces`: the newest 60 plays of people and 12 scripted ones; a long play keeps its first 100 and last 500 events and says how many were cut). Probe batches go only to the probe file (`mergeProbes`).
4. Rebuilds `index.json`, `lessons.json`, `LESSONS.md` and `calibration.json` from every game's file, and writes `state.json` last.
5. With nothing new it writes nothing.

`writeBriefs({ fs, dir, catalog })` (`brief/write.ts`) then writes `briefs/<id>.json` and `.md` for every game with findings, the index across games (`briefs/index.json` and its readable twin), and removes the brief of a game that has none left. The server calls both (`packages/server/src/telemetryExportRun.ts`) and holds every private write in an outbox until the files are pushed.

The accumulator at the end of a game's file (`acc`) is the export's only memory of the game once raw batches expire. The fold is additive and order-free: counts, integer sums, log-spaced histograms and sparse grids, so batches in any order give the same file.

## Floors

A game's file, traces and brief start with one play. A game is used across games (lessons, calibration, the index's `ok` rows) only from 10 sessions by 5 address-days, and a number that crosses games needs 3 such games. Pooled numbers are a per-game value first and then the median across games, never a mean over sessions.

## Briefs

`buildBrief({ traces, summary, catalog })` (`brief/brief.ts`):

- `facts.ts` turns each trace into per-objective facts: seconds stalled, knock-downs by cause, boss attempts, help and map opens, how the play ended and where.
- `findings.ts` makes a finding where the facts cross a threshold in `thresholds.ts`, counts the sessions it hurt out of those that reached the place, and ranks serious findings first, then by sessions hurt.
- `causes.ts` reads a likely cause from the numbers: tiers against the region's difficulty, the guide's distance from the player, a guide target outside the area's grid, the same trouble at one tile, the test player's own time.
- `read.ts`, `repro.ts` and `prove.ts` add the code to read, the reproduce command and what a fix must prove.
- `across.ts` builds the index and names trouble seen in more than one game, which points at the engine.
- `issues.ts` plans one issue per game with a serious finding: create, update, reopen or close, found again by a marker in the body.

## Tests

`scripts/heavy.sh pnpm vitest run packages/telemetry`. `aggregate/testing.ts` makes synthetic sessions from a small description of a game and a seed; `brief/testkit.ts` makes traces. The tests cover the recorder against scripted states, the fold's order independence, the summaries against the generator's numbers, the export run (position, settle window, exactly once across runs and after a failed run, corrupted files), the traces, the hostile inputs, the findings and their causes, the reproduce command on planted faults, and the issue planner.
