# @gen/telemetry

How people really play the games, recorded anonymously and turned into files under `telemetry/` at the repository root. The design is in `docs/feedback/streams/h-telemetry.md`; the wire format and every file format are contracts in `packages/spec/src/telemetry.ts`.

| Folder | What |
|---|---|
| `src/record/` | The pure recorder: sim state and events in, `TelemetryBatch`es out. Runs in the browser collector and under the headless bots. |
| `src/aggregate/` | The aggregator: raw batches folded into per-game accumulators, the files derived from them, and the export run. |
| `src/data.ts` | The committed files imported as JSON (`CALIBRATION`, `TELEMETRY_INDEX`, `LESSONS`, `lessonsFor`), for consumers that run where the repository is not on disk. Import it as `@gen/telemetry/data`; it is not re-exported from the index, so the browser bundle never carries it. |

## The accumulator, and why

Raw batches are kept privately for 90 days (`TELEMETRY_LIMITS.retentionDays`) and then deleted, but the files must describe every game ever played. So each game's file carries, last, an accumulator (`acc`): everything the export remembers about the game, kept per game version, because a revised game changes its stages. The export folds new batches into it and derives the readable part again; the accumulator is the only memory.

For that to work forever the fold is pure, additive and order-free (`aggregate/acc.ts`):

- Every field is a count, an integer sum (durations in tenths of a second, so float rounding cannot make the result depend on order), a log-spaced fixed-bucket histogram (`aggregate/hist.ts`: buckets a fifth apart from 0.5 s, so a median is within about 10% from half a second to three hours) or a sparse grid. Folding batches in any order, or folding two halves and merging (`mergeAcc`), gives the same accumulator.
- Nothing joins the batches of a session. What would need a join is carried in the events by the recorder: `n` on `stage`, `stage_done`, `again` and `boss`; `seq` 0 marks a new session and `begin` one that played; a `resume` cancels the latest `quit` and repeats its `played`, `boss` and stage, so the quit is taken back out exactly; a `quit` with `boss` (the page closed mid-fight) counts as walking away from that fight until a resume takes it back.
- Grids of one area with different shapes keep the smallest shape and count the others as dropped (a rule that gives the same result in any order).
- No session id is ever stored.

What is exact and what is estimated (each game file says so in `notes`): sessions, wins, how many reached and finished each stage, falls, stuck events, help opens and boss attempts are exact counts of what arrived. Medians come from the histograms. Minutes per session is the median time played when each session ended (the recorder sends no quit after an end), or else at its last quit not taken back; a session whose last batch never arrived is missing, and one that restarted after a loss counts twice. "Finished" is finishes capped at the sessions that reached a stage (`stage_done.n` is the start it finishes), so a stage played again after finishing it can count once too often. Stuck counts are reports: one long spell sends several, at doubling intervals. Rebinds are counted per change, as a share of sessions. Boss fights per attempt are exact up to attempt 8 (a fight has one event at each attempt number up to its last); attempts 9 and over share a slot. "Sessions that fought a boss" in the calibration is the game's most fought boss, a floor.

## Files

Written by `runExport`, two-space JSON with a stable key order and a trailing newline, numbers to three significant digits:

| File | Contract | Built by |
|---|---|---|
| `games/<id>.json` | `GameSummary`: `fared` (the index row), stages with reached, finished, median seconds, falls, retries, abandons, stuck, help and quits; bosses with wins by attempt; where people quit; what was replayed; stuck hotspots with where the guide pointed; a heat grid per area; devices; `cursor`; `acc` last | `summarizeGame` |
| `index.json` | `TelemetryIndex` | `buildIndex` |
| `lessons.json`, `LESSONS.md` | `Lessons`; the page groups them by topic | `buildLessons`, `lessonsMarkdown` |
| `calibration.json` | `Calibration`, for stream G's human model | `buildCalibration` |
| `state.json` | `{ v, cursor: { day, key } \| null, exports, lastExportAt }` | `runExport` |

The bot side of the calibration and the lessons is a plain `Baseline` per `"<game>@<version>"` (bot seconds per stage keyed `"<quest>:<stage>"`, per boss attempts and seconds, falls per ten minutes), usually from the record stream G writes on a game's bundle; `baselineFromAcc` derives one from bot sessions recorded through the recorder. Without a baseline the bot fields are null.

Lessons are produced only above a floor (`LESSON_FLOOR`: 20 players in 2 games; "ok" confidence from 30 in 3) and only when they say something: a stage type that loses clearly more players than the rest of its kind of game (at least 10 points and three standard errors), one that takes people clearly longer against the bot, bosses rarely won on the first try or never won, a first step many never finish, causes of knock-downs clearly more common than in other kinds of game, win rates by difficulty and by session length. They are ranked by distance from the norm and capped at 40. Each `text` is one plain sentence built from the numbers, naming no game or player.

## The export run

`runExport({ source, dir, now, settleMs?, baselines?, stepKind? })`:

1. Reads `state.json` (absent: start from `now` minus the retention days). If it is unreadable, the cursor is rebuilt from the game files, each of which records the cursor it was written at.
2. Walks the UTC days from the cursor to today, paging the source (`RawSource`, the shape of the server's `Storage.listTelemetry`), and folds each batch into its game's accumulator. Batches that fail `TelemetryBatch` are counted and skipped; batches a game file has already seen (a run that failed after writing game files but before `state.json`) are skipped. The walk stops at the first batch received within the settle window (two minutes by default), so the cursor never passes a batch that may still have earlier neighbours arriving.
3. A game enters the committed files only once it has `TELEMETRY_LIMITS.minSessionsForPositions` (3) sessions that began play, over all its versions: no file of its own, no row in the index, nothing in the lessons or the calibration before that. Until then its accumulator lives in a private `pending` store (`PendingStore`: load, save, remove; a save replaces the whole entry and carries the cursor, so repeating it is safe). Production backs it with the private table; without one the export keeps these in `dir/pending/`, for tests and local use only (ignored by git). A game is loaded from its file if it has one, else from the pending store; when it reaches the floor its file is written and its pending entry removed.
4. With nothing new, writes nothing, so the workflow makes no commit.
5. Otherwise builds every file in memory, then writes the game files that changed, `index.json`, `lessons.json`, `LESSONS.md`, `calibration.json` (these four only when a game file changed), the pending saves, and `state.json` last. An unreadable game file starts over from this run and the report says so; the export never crashes on a bad file.

`ExportReport` gives batches read and skipped, the games whose files were written and those still pending, new sessions, the new cursor, whether the walk stopped at the settle window, the files written and any problems.

## Privacy in the files

- A game with fewer than 3 sessions that began play appears in no committed file (see the export run).
- No session id, nothing typed, nothing per session; a test scans every written file for session ids and for any string that is neither an id or enum from the input nor written by the code.
- Positions (heat grid, stuck hotspots) appear in a game's file only from `TELEMETRY_LIMITS.minSessionsForPositions` sessions; below that they are also removed from the stored accumulator (counted as held back), so positions of one or two players never reach the repository.
- The heat grid is at most 32 cells on its longer side and each cell is a level from 1 to 9 relative to the busiest cell, not a count.
- Under `minSessionsForConfidence` sessions a summary is marked low confidence; every lesson and calibration row carries its sample size.

## Tests

`pnpm vitest run packages/telemetry`. `aggregate/testing.ts` makes synthetic sessions from a small description of a game and a seed (quests, stages with drop, fall, stuck and help rates, a boss with a win chance per attempt); the tests check the fold's order independence and merge, the summaries against the generator's numbers, the privacy floors, the index, lessons (a seeded bad objective is found with its numbers, nothing under the floors) and calibration, and the export run (cursor, settle window, exactly once across runs and after a failed run, corrupted files).
