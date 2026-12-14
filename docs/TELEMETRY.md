# Play telemetry

How people really play the games made with gen_engine, recorded anonymously and fed back into later games. This page is the short reference: the rules, the constants and where each lives. The design, its decisions and the evidence are in [feedback/streams/h-telemetry.md](feedback/streams/h-telemetry.md); what is collected, how long it is kept and how to switch it off is in [OPERATIONS.md](OPERATIONS.md) ("Play telemetry"); the package is described in [`packages/telemetry/README.md`](../packages/telemetry/README.md) and in [ARCHITECTURE.md](ARCHITECTURE.md).

## The path

```
player shell (packages/runtime/src/telemetry) -> recorder (packages/telemetry/src/record)
  -> POST /api/telemetry (packages/server/src/telemetry.ts) -> private table, 90 days
  -> telemetry-export workflow (packages/server/scripts/telemetry-export.ts, packages/telemetry/src/aggregate)
  -> telemetry/ in the repository, and a private live copy in the table
  -> PipelineHost.playData -> the pipeline's design context, verification's human model, the reference ranking
```

## The rules

1. **Anonymous.** A batch holds a random id made for one play, the game and version, and events built from ids of the game's own spec, fixed words and small numbers. No account, name, free text, address or user agent. A beacon is a same-origin request, so the browser attaches the site's cookies to it like to any other; the site sets none for players, and the server never reads a cookie on this route. The contract is `TelemetryBatch` in `packages/spec/src/telemetry.ts`; it is strict, so a field that is not listed is refused.
2. **The player decides.** A line on the play page says play data is recorded; the pause menu switches it off; Do Not Track and Global Privacy Control count as off. Verification modes, drafts and games without an id are never recorded.
3. **Nothing a client sends is trusted.** Objective kinds and action names must be in the engine's vocabulary at the route. At the export every id is checked against the game's own published bundle (`sanitizeBatch`); what the game does not have is dropped, and the build id never reaches a file. Lessons name only vocabulary ids and fixed words, are written by code from numbers, and are checked again before they enter a prompt.
4. **One address on one day cannot move a game's numbers alone.** The route records at most two plays per sender address per game per day; later ones are answered and not stored. A play exists only if its first batch was accepted. The only thing kept about a sender is a counter under a keyed hash of the address (the key: the address, the UTC day, a random secret made for that day and held only in the table, and `TELEMETRY_SALT` when set); it expires with the counter after two days and never reaches the export, a log or a file. The stored record of a sender's first play of a game that day carries one anonymous bit, and the export adds those up as `people`: address-days, not proven people (the same person on another day or another network counts again; see "A file changes by a group").
5. **Scripted play is not people.** A browser driven by automation marks its batches `auto`. They are exported in their own section of a game's file and never count toward people, a floor or any number the pipeline reads. The mark is a label the client sets, not proof of scripted play, and is trusted only to lower what a session counts for.
6. **Raw data is private and expires; the files are aggregates.** Raw batches live in the private table for 90 days, never in the bucket, with the arrival time in whole minutes only (key, record and expiry). The export is incremental (a cursor in `telemetry/state.json`; it passes no batch younger than its settle window, three minutes, which covers a whole minute of arrival) and keeps each game's mergeable accumulator in the game's own file. Only the workflow's run on `main` (`TELEMETRY_EXPORT_WRITE=1`) writes production's private pending store, session guard and live copy, and only after its files are pushed (an outbox applied by `telemetry:export:commit`); any other run against production is a dry run.
7. **Play data belongs to a content epoch**: the versions of a game since its last publish that was not a controls save.
8. **Play data never starts a deploy.** The export commits under `telemetry/` only, with `[skip ci]`, and writes a private live copy that the running functions read through `PipelineHost.playData`. `PIPELINE_TELEMETRY=0` switches its use off; `TELEMETRY=0` switches collection off.

## A file changes by a group, never by one session

The floors decide whether a game has a file. They would not stop a day with one play from showing as that day's change to the file, and the repository keeps every version. So new play waits in the private store and is released into the game's file only in groups, counted per version of the game (the file carries each version's numbers): a version's people's play when that version has at least 3 new "people" and 3 new sessions since it was last released, its scripted play from 3 new automated sessions. `index.json`, `lessons.json`, `LESSONS.md` and `calibration.json` are built from released play only, and are rewritten only in a run that released something. The committed files say which day the export read to and never the minute: the exact position is private.

**What a group is, exactly.** The export cannot count people. It counts a sender address on a UTC day (rule 4): the route marks a sender's first play of a game on a day, and nothing that links a sender across days is kept (the hash key changes every day and is thrown away). So a group is **at least three address-days**, not three proven people. The limit, named: one person who plays on three days, or from three networks, makes a group alone; a creator who tests their own game on three days writes its first file alone. Tightening this would need a link between a person's days, which this system deliberately does not keep.

**Held play of a version nobody else plays.** A version's held play that never reaches three address-days is never released and never folded into another version. It stays in the private store as long as the game's entry there is rewritten (each run that touches the game), and expires with that entry 365 days after the game's last counted batch. It can be lost earlier in one case: when a run released another version of the game, its files were pushed, and its private writes then failed. The next run finds the file one release ahead of the held entry, cannot know what of that entry went into the file, and drops the game's held play whole, the versions that were not released included. Nothing is counted twice and nothing held is published; that play is gone.

## What a run reveals

To someone who can read the repository and its Actions (nobody else can see any of this), a run that released nothing gives away two things: **that at least one batch arrived since the last run** (the run commits `state.json`, whose export number goes up; even a draft's batch that is then left out does this) and **the day** it read to. Not which game, not how much, not when in the day.

Beyond the committed files, for completeness:

- **Times.** `generatedAt` in the files and `lastExportAt` in `state.json` are the day of the export run, nothing finer. The commit carries git's own time, as every commit must: that is when the run ran, not when anyone played. The commit message has the date only.
- **The run's notice line** (an annotation in Actions, not a file) prints totals of that run: batches read, new sessions, games released, games with play held back (every game that still holds play after the run, also one that released another version), drafts and unknown games left out, events dropped. One session moves these totals.
- **Warnings that name a game** (annotations): a game file that could not be read, and held play that was dropped after a lost private write (above). An unreadable `games/<id>.json` with nothing to release is removed, and that removal is a commit that names the game.
- **The automated line** (also an annotation) names a game that got scripted batches in the run, also while its play is held back, with its scripted totals. A game with only people's batches in the run is not named.
- **A release** changes a game's file by a group (above), and the derived files with it.
- **History.** The first export (2026-12-14, before the position became private) committed a cursor key in `state.json`: the minute its last batch arrived and eight random characters the server made. Nothing in it comes from a person or a client. It remains in git history, and the `state.json` on `main` keeps that key and a full ISO `lastExportAt` until the next run that reads a batch rewrites the file in the day-only form.

## The one private write before the push

The rule from code review 5 stands: the export's private state (held play, the per-session guard, the live copy) is written only after the files are pushed, through the outbox. One item bends it on purpose and should not be "fixed" back: the export's exact position (`telacc#cursor`) is written by the export itself before the push. It has to be: the committed files may name only the day, so nothing committed can tell the next run where exactly the last one stopped. The item cannot put the private state ahead of the files because it is only ever read against `state.json`:

- it holds the run's number, where the run ended and where it **started**;
- the same number as `state.json`: the run was pushed, reading goes on after its end;
- one ahead of `state.json`: the push failed, the run is made again from its start. A second failed push writes the same number and the same start, so the position never moves forward twice on work that was not pushed;
- `state.json`'s number is written last, and the workflow commits it in the one commit that carries the files it describes;
- anything else (more than one ahead, behind, missing beside a `state.json` that names only a day) means a table was restored or a commit reverted. The run stops with "the export's private position ..." and reads nothing; a person decides. The decision the workflow offers is its `resume` input set to `next-day` on a manual run: go on from the day after the committed one, counting nothing twice and losing what arrived later on that day.

Tests: `packages/telemetry/src/aggregate/export.test.ts` ("two failed pushes in a row", "stops and reads nothing", "writes state.json's new number only together with the files") and `packages/server/src/telemetryOutbox.test.ts` (the workflow's one commit).

## Release order

The API is deployed before the site, and rolled back after it (`docs/OPERATIONS.md`, "Release order"). The API refuses a batch with a field it does not know (rule 3), and a newer player can send one: today `read` on `stage_done`. Every field added to the contract after its first release is optional, and `withoutNewerFields` in `packages/runtime/src/telemetry/transport.ts` lists them: a batch refused with 400 is sent once more without them, and the play goes on in the older form. A new such field is added there in the release that adds it to `@gen/spec`.

## The floors

All in `TELEMETRY_LIMITS` (`packages/spec/src/telemetry.ts`), and nowhere else:

| Constant | Value | What it gates |
|---|---|---|
| `minSessionsForPositions` | 3 | A game's own numbers appear in its file only from this many plays that began (scripted plays: the same number, for the automated section) |
| `minPeopleForGame` | 3 | and from this many address-days: a sender address counted once per UTC day, per version of the game, since that version was last released. Not proven people: one person on three days or three networks counts three times |
| `minSessionsForConfidence` | 10 | A game's numbers are "ok" (used by the index ranking, lessons and calibration) only from this many plays |
| `minPeopleForConfidence` | 5 | and this many address-days |
| `minGamesForConfidence` | 3 | A number that crosses games (a lesson, a calibration row, the blocks verification reads) is "ok" only from this many distinct games |

A session contributes each first reach, first finish and boss attempt once (the export deduplicates per session before folding, and the route stores each batch number of a session once), so with at most two recorded plays per sender per day and five address-days needed, one address on one day is at most two of six finishes of a stage, under half, and a median stays inside the range of the honest plays. An address counts once per UTC day and again on every other day: the same address on five days counts five times, so one person on five days, or on five networks, reaches the five alone. The pipeline applies a second, stricter check where a lesson enters a prompt (`packages/pipeline/src/lessons.ts`).

What stays possible, on purpose stated: a sender who returns on several days or uses several addresses counts as several; someone who knows a published game's ids can send false outcomes for it inside these caps.

## The caps at the route

Environment variables of the API function, with their defaults: `TELEMETRY_MAX_SESSIONS_PER_SENDER_PER_GAME_PER_DAY` 2, `TELEMETRY_MAX_AUTO_SESSIONS_PER_SENDER_PER_GAME_PER_DAY` 40, `TELEMETRY_MAX_BATCHES_PER_SENDER_PER_DAY` 3000, `TELEMETRY_MAX_BATCHES_PER_GAME_PER_DAY` 6000, `TELEMETRY_MAX_SESSIONS_PER_GAME_PER_DAY` 300, `TELEMETRY_MAX_AUTO_SESSIONS_PER_GAME_PER_DAY` 200, `TELEMETRY_MAX_BATCHES_PER_DAY` 20000. Beyond a per-sender batch cap or the daily total the answer is 429; beyond a per-game cap or a per-sender session cap it is 204 and nothing is stored. A batch is at most 24 kB, a play at most 400 batches (`TELEMETRY_LIMITS`). A `begin` event only on a play's first batch (`seq` 0) and at most one there; at most one `end` in any batch; otherwise 400. The per-game and global counters are spent only by a batch its own sender and session were allowed (the sender's plays of the game, a repeated first batch, a play that never began, a repeated batch number are checked first), so one address cannot use up a game's plays for the day.

A caller who talks to the API's public address directly can present any sender address (the sender is the leftmost `X-Forwarded-For` entry), so the per-sender caps and the `people` count resist accident and casual misuse, not a determined caller. What bounds such a caller is the per-game and global caps, the closed sets and the floors of distinct games. Closing it needs a secret shared by the site and the API, which is not set up yet.

Worst case with every cap reached, per day (DynamoDB on-demand, assumed $0.625 per million write units and $0.25 per GB-month): 20,000 stored batches of at most 24 kB at 24 write units each (0.48 million units, 0.48 GB) and at most six one-unit counter writes each (0.12 million), so about 0.6 million write units, about $0.38 a day. Kept 90 days, the batches level off at about 43 GB, about $11 a month; with the writes about $22 a month in all (about 75 cents a day), and only if the caps are filled every day. Refused requests are not bounded by the caps: each costs up to five one-unit counter writes (about $3 per million) and a Lambda invocation, limited only by the rate the function URL accepts. `docs/OPERATIONS.md` ("Play telemetry") has the breakdown.

## The export's per-session memory

The export counts each first reach, first finish and boss attempt once per play by remembering what each play already sent (`SessionGuard`, `packages/telemetry/src/aggregate/session.ts`). That memory is private (the table's `telguard` items, a key no game id can equal) and cut to 2,000,000 bytes (`SESSION_GUARD_MAX_BYTES`, stored in chunks), oldest play first; plays idle for 36 hours are dropped. Measured in `session.size.test.ts`: a two-minute play of one stage costs 157 bytes, a bot's full play of `top_lanternfox` 363 and of `side_emberwake` 399, an open-world play of four `open_saltmarrow` missions 737. So the memory holds about 12,700 short, 5,000 regional or 2,700 open-world plays: about 3,300 regional or 1,800 open-world plays a day deduplicated exactly. A play it forgot that sends again adds at most one more first reach and first finish per stage and `SESSION_CAPS` once more. One play's share of it is capped: revisits are counted per place and a play is remembered by at most 600 things (`SESSION_CAPS.keys`), so the worst a hostile play can make it keep is 6,092 bytes on `open_saltmarrow` (57 areas, a boss and 13 missions), about eight times an honest open-world play; about 330 such plays would be needed to fill the memory. `docs/OPERATIONS.md` ("Play telemetry") says what to do past these numbers.

## The files

`telemetry/games/<id>.json` (one game: per stage reached, finished, median time, falls, retries, stuck; bosses by attempt; where people stop; for open worlds a `missions` section, one row per mission with its offers, starts, passes, fails, retries and abandons and per stage where people failed, gave up or got stuck; a heat grid; scripted play apart), `telemetry/index.json` (one row per game), `telemetry/lessons.json` and `LESSONS.md` (findings across games), `telemetry/calibration.json` (people against the profile that proved each game), `telemetry/state.json` (the export's cursor). Formats: `GameSummary`, `TelemetryIndex`, `Lessons`, `Calibration` in `packages/spec/src/telemetry.ts`. Reading time (the seconds from a stage starting to the player's first move or button press, `stage_done.read`) reaches the calibration as `readS` per step row and `readingByDifficulty`.

## Checking it

- `scripts/heavy.sh pnpm vitest run packages/telemetry packages/server/src/telemetry.test.ts packages/server/src/telemetry.path.test.ts packages/pipeline/src/lessons.test.ts packages/pipeline/src/lessons.seam.test.ts`
- The browser flow: `scripts/flows.sh telemetry`, or the long form with the export: `scripts/heavy.sh --browser node apps/web/scripts/telemetry-e2e.mjs --full --out <dir>`.
- The export by hand: `STORAGE=local pnpm --filter @gen/server telemetry:export`; on the live data: append a dated line to `telemetry/export-request` on `main`. A look at the live data without writing it: the same with `STORAGE=aws` (and the table, bucket and CDN variables) and `TELEMETRY_DIR` set to a scratch folder, without `TELEMETRY_EXPORT_WRITE`: a dry run (`docs/OPERATIONS.md`, "Running the export"). Every run also prints one line ("automated play of <game>, all runs so far: N batches, N sessions began, N won, N stages with data") for every game that got automated batches in that run, also under the floor: scripted sessions are not people, so their counts may be shown, and it is how a scripted run on the live site is checked to have arrived whole. A game with only people's batches in the run gets no such line.
- The dry run and the raw keys: `scripts/heavy.sh pnpm vitest run packages/server/src/telemetryExport.test.ts packages/server/src/telemetry.path.test.ts packages/server/src/storage/aws.test.ts`.
- The outbox and the guard's storage: `scripts/heavy.sh pnpm vitest run packages/server/src/telemetryOutbox.test.ts packages/server/src/storage/aws.test.ts`; the guard's memory: `scripts/heavy.sh pnpm vitest run packages/telemetry/src/aggregate/session.size.test.ts --silent=false` prints the measured numbers.
