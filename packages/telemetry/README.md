# @gen/telemetry

How people really play the games, recorded anonymously and turned into files under `telemetry/` at the repository root. The design is in `docs/feedback/streams/h-telemetry.md`; the wire format and every file format are contracts in `packages/spec/src/telemetry.ts`.

| Folder | What |
|---|---|
| `src/record/` | The pure recorder: sim state and events in, `TelemetryBatch`es out. Runs in the browser collector and under the headless bots. |
| `src/aggregate/` | The aggregator: raw batches folded into per-game accumulators, the files derived from them, and the export run. |
| `src/data.ts` | The committed files imported as JSON (`CALIBRATION`, `TELEMETRY_INDEX`, `LESSONS`) and the pure `lessonsFor(query, max, from)`, for tools and tests. The pipeline and the server do not read play data from here: they get it through the pipeline host seam, from the copy the export hands back (`ExportReport.live`). Import it as `@gen/telemetry/data`; it is not re-exported from the index, so the browser bundle never carries it. |
| `src/aggregate/fixtures/` | `calibration.sample.json`, `index.sample.json`, `lessons.sample.json`, and `game.sample.json` (the file of one city game, with its `missions` section): the aggregator's real output on nine synthetic games over every floor (`aggregate/samples.ts`), for the readers' tests (stream G, stream F, the pipeline). `samples.test.ts` regenerates them and fails when they drift; rewrite them after a deliberate change with `UPDATE_SAMPLES=1`. |

## The closed-set rule

The ingest route is an anonymous write channel, and the export commits what it folds to the repository and, through lessons, into model prompts. So **nothing a client sent reaches a committed file or a prompt unless it is a member of a closed set the code already knows** (design review 1, ruling 7).

- `closedSetFromSpec(spec, areaIds)` (`aggregate/closed.ts`) reads, from the game version's own stored bundle, its quests with the objective type of each stage, which are main, which are missions and of what kind, its areas (and for an open world its districts), bosses, and what can knock the player down (enemies, bosses, vehicles, creatures, passers-by, objects), plus the kind and difficulty. The caller builds the world for `areaIds`; this module imports nothing but `@gen/spec`.
- `sanitizeBatch(batch, closed)` returns a `SanitizedBatch` (a branded type; `foldBatch` accepts nothing else): an event naming a quest, stage, area, boss, mission or re-entry the game does not have is dropped and counted; optional stage and area fields that do not name one are removed; `k`, `main`, `mk`, the header's `kind` and `diff` are written from the closed set, never taken from the client; a fall's `by` outside the game's causes and `FALL_WORDS` becomes "unknown"; `acts` and `rebound` keep only `TELEMETRY_ACTIONS`; grids of unknown areas go; `build` goes (no file holds it); durations are clamped to 3 hours (a session's `played` to 12), counters to 99, presses per batch to 5000.
- `runExport` needs `closed(game, version)`. A version without one (bundle missing, game deleted) is skipped (`report.unknown`), and so is every batch of an unpublished draft (`gv` 0, `report.drafts`). Closed sets are cached per version within a run.
- Lesson subjects are vocabulary ids or fixed words per topic (`isLessonSubject`), texts are fixed templates over the vocabulary's own words and numbers in a plain character set (`LESSON_TEXT`); `parseLessons` rejects anything else, and `lessonsFor` checks both again where a prompt block is built.

`aggregate/hostile.test.ts` is the proof: a marker string and invented ids in every string field, numbers at the schema's bounds and a build id appear in no written byte; one sender flooding a game with 500 sessions of three-hour stages and bosses never won moves the calibration's G blocks at most to the edge of the honest games' range (and they are absent with fewer than three games); automated sessions change nothing in the index, lessons or calibration; content epochs merge and start over as they should.

## Automated play

A batch with `auto: true` (the collector sets it when `navigator.webdriver` is on: the study's harness and the end-to-end proof) is folded into a second per-version section of the accumulator (`acc.auto`). A game's file shows it apart (`automated`: sessions, wins, stages, bosses, quits, no positions); every other section is people's play only, and automated sessions never reach `fared`, the index, lessons, calibration or any confidence. A game leaves the pending store at 3 people's sessions or 3 automated ones, so scripted play can prove the export end to end; a game with only automated play gets its file with `fared.sessions` 0 and confidence "none", and no row in `index.json`.

## Content epochs

The accumulator stays per version, but a game's numbers come from its latest **content epoch**: the versions since the last publish whose reason was not a controls save (ruling 11). `runExport({ epochs })` takes the versions that begin an epoch, per game (default `[1]`, one epoch). `summarizeGame`, `fared` (with `fared.epoch`, the epoch's first version, and `fared.version`, the newest with data), the index row, lessons and calibration use the merged accumulator of that epoch (`aggregate/epoch.ts`), so a controls-only version does not reset a game's numbers and a revised boss does not inherit the old one's. Baselines are looked up per version, the newest in the epoch that has one. `all` still totals every version.

## Floors and robust statistics

- A game enters the committed files from 3 sessions (people's or automated); its row in the index, and its part in lessons and calibration, from 3 people's sessions in its latest epoch.
- A game is used across games (the index's "ok" rows, lessons, calibration and G's blocks; decided once, in `playedGames`) only when its own confidence is "ok": `minSessionsForConfidence` (10) sessions and `minPeopleForConfidence` (5) people, people being the route's `newSender` bit (distinct senders, once per game per day; automated sessions never add).
- Calibration rows and lessons are "ok" only with `minSessionsForConfidence` (10) sessions and `minGamesForConfidence` (3) distinct games (lessons: 30 players in 3 games, and they exist only from 20 players in 2). The blocks stream G acts on (`pace`, `paceByDifficulty`, `bossesByDifficulty`, `fallsByDifficulty`, `readingByDifficulty`) leave a key out below those floors. Step rows carry `readS`, the quartiles over games of each game's median reading time (null without readings).
- Every pooled number is a per-game value first (a median over the game's stages, a share of its fights, its falls per ten minutes) and then the median across games, never a pooled mean over sessions; people-over-bot ratios are clamped to [0.25, 8] and shares to [0, 1]. `bossesByDifficulty.wonByAttempt` is the per-slot median, scaled so it and `quit` sum to 1.
- The calibration says what its bot side is (`baseline`: "profile" for the proving profile from the bundle, "bot" for `baselineFromAcc`), and gives `pace` per difficulty too, since each difficulty has its own profile.

## The accumulator, and why

Raw batches are kept privately for 90 days (`TELEMETRY_LIMITS.retentionDays`) and then deleted, but the files must describe every game ever played. So each game's file carries, last, an accumulator (`acc`): everything the export remembers about the game, kept per game version, because a revised game changes its stages. The export folds new batches into it and derives the readable part again; the accumulator is the only memory.

For that to work forever the fold is pure, additive and order-free (`aggregate/acc.ts`):

- Every field is a count, an integer sum (durations in tenths of a second, so float rounding cannot make the result depend on order), a log-spaced fixed-bucket histogram (`aggregate/hist.ts`: buckets a fifth apart from 0.5 s, so a median is within about 10% from half a second to three hours) or a sparse grid. Folding batches in any order, or folding two halves and merging (`mergeAcc`), gives the same accumulator.
- Nothing joins the batches of a session. What would need a join is carried in the events by the recorder: `n` on `stage`, `stage_done`, `again` and `boss`; `seq` 0 marks a new session and `begin` one that played; a `resume` cancels the latest `quit` and repeats its `played`, `boss` and stage, so the quit is taken back out exactly; a `quit` with `boss` (the page closed mid-fight) counts as walking away from that fight until a resume takes it back.
- Grids of one area with different shapes keep the smallest shape and count the others as dropped (a rule that gives the same result in any order).
- No session id is ever stored.

What is exact and what is estimated (each game file says so in `notes`): sessions, wins, how many reached and finished each stage, falls, stuck events, help opens and boss attempts are exact counts of what arrived. Medians come from the histograms. Minutes per session is the median time played when each session ended (the recorder sends no quit after an end), or else at its last quit not taken back; a session whose last batch never arrived is missing, and one that restarted after a loss counts twice. "Finished" is finishes capped at the sessions that reached a stage (`stage_done.n` is the start it finishes), so a stage played again after finishing it can count once too often. Stuck counts are reports: one long spell sends several, at doubling intervals. Rebinds are counted per change, as a share of sessions. Boss fights per attempt are exact up to attempt 8 (a fight has one event at each attempt number up to its last); attempts 9 and over share a slot. "Sessions that fought a boss" in the calibration is the game's most fought boss, a floor. Mission counts are counts of mission events, not sessions (a mission offered or failed twice in a session counts twice; given up after a fail it counts as failed and abandoned); mission events from players before the recorder remembered the last stage name no stage for an abandon, and the notes give how many. Reading time (`stage_done.read`, simulated seconds of play from a stage becoming current to the first step with movement or a button press, capped at the stage's `dt`) sits in a histogram per stage whose lowest bucket is under half a second, so readings below 0.5 s are only told apart roughly.

## Files

Written by `runExport`, two-space JSON with a stable key order and a trailing newline, numbers to three significant digits:

| File | Contract | Built by |
|---|---|---|
| `games/<id>.json` | `GameSummary`: `fared` (the index row), stages with reached, finished, median seconds, falls, retries, abandons, stuck, help and quits; bosses with wins by attempt; where people quit; for a game with missions, `missions` (every mission of the version's closed set in spec order, with its events by state and per stage reached, finished, failed, abandoned, stuck and the median time; also under `automated`); what was replayed; stuck hotspots with where the guide pointed; a heat grid per area; devices; `cursor`; `acc` last | `summarizeGame` |
| `index.json` | `TelemetryIndex` | `buildIndex` |
| `lessons.json`, `LESSONS.md` | `Lessons`; the page groups them by topic | `buildLessons`, `lessonsMarkdown` |
| `calibration.json` | `Calibration`, for stream G's human model | `buildCalibration` |
| `state.json` | `{ v, cursor: { day, key } \| null, exports, lastExportAt }` | `runExport` |

The bot side of the calibration and the lessons is a plain `Baseline` per `"<game>@<version>"` (bot seconds per stage keyed `"<quest>:<stage>"`, per boss attempts and seconds, falls per ten minutes), usually from the record stream G writes on a game's bundle; `baselineFromAcc` derives one from bot sessions recorded through the recorder. Without a baseline the bot fields are null.

Lessons are produced only above a floor (`LESSON_FLOOR`: 20 players in 2 games; "ok" confidence from 30 in 3) from per-game rates and their median across games, and only when they say something: a stage type that loses clearly more players than the rest of its kind of game (at least 10 points and three standard errors), one that takes people clearly longer against the bot, bosses rarely won on the first try or never won, a first step many never finish, causes of knock-downs clearly more common than in other kinds of game, win rates by difficulty and by session length, and in open worlds a mission stage type whose attempts end in a fail or an abandon clearly more often than other mission stages (an abandon right after a fail is the same attempt, estimated as fails not followed by a retry; when it shares an id with a drop-off finding the stronger one stays). They are ranked by distance from the norm and capped at 40. Each `text` is one plain sentence built from the numbers, naming no game or player.

## The export run

`runExport({ source, dir, now, closed, epochs?, settleMs?, baselines?, stepKind?, baselineKind?, pending? })`:

1. Reads `state.json` (absent: start from `now` minus the retention days). If it is unreadable, the cursor is rebuilt from the game files, each of which records the cursor it was written at.
2. Walks the UTC days from the cursor to today, paging the source (`RawSource`, the shape of the server's `Storage.listTelemetry`), sanitises each batch against its version's closed set and folds it into its game's accumulator. Batches that fail `TelemetryBatch`, drafts and versions without a closed set are counted and skipped; batches a game file has already seen (a run that failed after writing game files but before `state.json`) are skipped. The walk stops at the first batch received within the settle window (two minutes by default), so the cursor never passes a batch that may still have earlier neighbours arriving.
3. A game enters the committed files only once it has `TELEMETRY_LIMITS.minSessionsForPositions` (3) people's sessions and `minPeopleForGame` (3) people over all its versions, or 3 automated sessions: no file of its own, no row in the index, nothing in the lessons or the calibration before that. Until then its accumulator lives in a private `pending` store (`PendingStore`: load, save, remove; a save replaces the whole entry and carries the cursor, so repeating it is safe). Production backs it with the private table; without one the export keeps these in `dir/pending/`, for tests and local use only (ignored by git). A game is loaded from its file if it has one, else from the pending store; when it reaches the floor its file is written and its pending entry removed. People's numbers are written into the file only when its latest epoch has 3 sessions and 3 people (`humanAtFloor`); a file that exists for its automated play while people's play is under that floor has empty people's sections and an accumulator without people's versions, which wait in the pending store (saved at the same cursor) until they pass.
4. With nothing new, writes nothing, so the workflow makes no commit.
5. Otherwise builds every file in memory, then writes the game files that changed, `index.json`, `lessons.json`, `LESSONS.md`, `calibration.json` (these four only when a game file changed), the pending saves, and `state.json` last. An unreadable game file starts over from this run and the report says so; the export never crashes on a bad file.

`ExportReport` gives batches read and skipped (and of those, drafts and unknown versions), events dropped by the closed-set check, the games whose files were written and those still pending, new sessions, the new cursor, whether the walk stopped at the settle window, the files written, any problems, and `live`: the index, lessons and calibration exactly as written (null when they were not), for the caller to store where the running server reads them.

## Privacy in the files

- A game with fewer than 3 sessions that began play appears in no committed file (see the export run).
- No session id, nothing typed, nothing per session; a test scans every written file for session ids and for any string that is neither an id or enum from the input nor written by the code.
- Positions (heat grid, stuck hotspots) appear in a game's file only from `TELEMETRY_LIMITS.minSessionsForPositions` sessions; below that they are also removed from the stored accumulator (counted as held back), so positions of one or two players never reach the repository.
- The heat grid is at most 32 cells on its longer side and each cell is a level from 1 to 9 relative to the busiest cell, not a count.
- Under `minSessionsForConfidence` sessions or `minPeopleForConfidence` people a summary is marked low confidence (`fared.people` gives the count); every lesson and calibration row carries its sample size.

## Tests

`pnpm vitest run packages/telemetry`. `aggregate/testing.ts` makes synthetic sessions (and `closedFor(game)`, `foldThrough`, `accOf`, `synthFromSpec` so tests fold through a closed set like the export) from a small description of a game and a seed (quests, stages with drop, fall, stuck and help rates, missions with fail, give-up and abandon rates, a reading time, a boss with a win chance per attempt; missions and reading times draw from a second generator per session and ride in existing batches, so adding them changes no other number); the tests check the fold's order independence and merge, the summaries against the generator's numbers, the privacy floors, the index, lessons (a seeded bad objective is found with its numbers, nothing under the floors) and calibration, and the export run (cursor, settle window, exactly once across runs and after a failed run, corrupted files).
