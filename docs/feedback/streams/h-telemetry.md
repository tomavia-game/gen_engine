# Stream H: how people really play, recorded and fed back

Branch `claude/dazzling-turing-xmvez6-telemetry`. Budget share: $1. Request 7 in [../../FEEDBACK.md](../../FEEDBACK.md).

## Goal

"For every game ever created by any user, implement a tracking system for their movements, where they get stuck, what parts they play through multiple times, what missions they get stuck on, etc. and store this in the codebase in files so that future games can be improved based on this feedback (this shouldn't be personalized to each user, but rather just we need a way to collect human data on how these games are played)."

## What exists today (starting points; check them)

- The player: `packages/runtime` (`GamePlayer`, the fixed-step loop, the HUD store); the sim emits `SimEvent`s and exposes `SimState` with the quest tracker, the guide's next step and target, areas and positions (`packages/spec/src/sim.ts`). Nothing about play reaches the server today.
- The API: `packages/server/src/handler.ts`, storage adapters in `storage/` (DynamoDB and S3 on AWS, files locally), guards in `guards.ts`. The stack: `infra/stack.yaml`; the bucket is served publicly through CloudFront, the table is private. Workflows that act on production with the repository's AWS secrets: `.github/workflows/ops-request.yml`, `deploy-aws.yml`.
- Bots that can produce realistic sessions headless: `packages/verify/src/dynamic/`.

## Deliverables

1. **The event schema** (a new `packages/spec/src/telemetry.ts`): a play session (a random id made for that play only, the game id and version, the kind of device, the difficulty, the build) and compact events: a stage or mission started and finished with times; a fall (what did it, where, during which stage); a retry or an abandon; **stuck** (no progress on the objective for a while, with where the player was, where the guide pointed, and whether they were circling, idle or far off); coarse position samples as a grid of counts per area; a region or mission entered again; a boss attempt and how it went; the "What now?" help opened (a sign of confusion); which actions were used and rebound; frame-rate bucket; quit (the last stage and time played); win. No account, no name, no free text, nothing typed by the player, no IP stored.
2. **The collector** in the runtime (`packages/runtime/src/telemetry/`): reads sim events and state, never writes to the sim, batches, sends on a timer and when the page is hidden (`sendBeacon`), within hard size limits, and never costs a frame. An off switch in the pause menu, remembered in the browser; honour the browser's "do not track" signal. Off in verification and screenshot modes.
3. **The route and storage**: `POST /api/telemetry`, open to players (no access code), validated against the schema, size-limited and rate-limited, dropping events for games that do not exist. Raw events must not be publicly readable: do not put them under a prefix the CDN serves. They expire after a set time. Local storage writes files under `.data/`.
4. **Files in the codebase**: an export that reads the raw events and writes, under `telemetry/` at the repository root: one summary per game (per stage: how many reached it, finished it, the median time, falls, retries, abandons; stuck hotspots; a downsampled heat grid per area; per boss the share won by attempt; where people quit; what was replayed), an all-games summary, **lessons** (findings across games by mechanic, objective kind, genre and difficulty, each with its numbers and sample size, as JSON and as a readable page), and the **calibration file** stream G reads (how much slower people are than the bot per kind of step, falls per boss by difficulty). A workflow runs it daily and on request and commits the files to `main` without starting CI or a deploy. Summaries are aggregates: a game with very few sessions is marked as low confidence, and nothing in the files can single out one player.
5. **The feedback paths**, each working when its file is absent:
   - G's human model takes the calibration file.
   - F's reference cards read how people fared in a game.
   - The pipeline's writing stages can receive the lessons as a short block in their retrieved context, only when lessons exist (with none, every request stays byte-identical).
   - A page or section on the site where a creator sees how their game is played (reached, finished, where people stop), if time allows.
6. **Privacy and operations** written down in `docs/OPERATIONS.md`: what is collected, what is not, how long it is kept, how to switch it off. A short notice on the play page.
7. **Tests and proof**: schema and size limits; the collector against a scripted sim; the aggregator on synthetic sessions made by running the bots headless through the collector's logic; the whole path locally (a game played in a headless browser against the local server, raw events stored, the export producing the files).

## Interfaces

- **G (difficulty)**: agree the calibration file's shape in the first hours.
- **F (gallery)**: agree what a reference card reads from a game's summary.
- **D (controls)** exposes which actions were rebound; **C (mechanics)** adds sim events that you will see without work.
- **B (visuals)** owns the renderers; the collector sits in the player shell beside them, not in them.
- **J (study)** plays the study's games in the real player; that play should be recorded like anyone's and is the first real data.
- **Infrastructure**: if the stack needs a change (a table attribute, a bucket prefix, a lifecycle rule, a permission for the export workflow), keep it small, say so to the lead before pushing, and remember the deploy user's policy is in `infra/deploy-policy.json` and only the owner can change what that user may do.

## Acceptance

- The local end-to-end proof above, with the produced files shown in this doc.
- After the first milestone deploy: a game played on the live site produces raw events, and the export workflow commits its summary to the repository.
- The player's frame time with the collector on, against off, on the reference games (headless measurements are relative, say so).

## Notes and log

Spend so far: **$0.00** of $1.

### Design (2026-12-14)

The path of one play, end to end:

```
browser: GamePlayer ── state + events ──► recorder (pure, @gen/telemetry)
                                            │ take() every 30 s and on page hide
                                            ▼
          collector (runtime/src/telemetry) ── sendBeacon / fetch keepalive ──► POST /api/telemetry
API: parse (TelemetryBatch) ─► game exists? ─► rate limits ─► private table item, 90-day TTL
                                                               (local: .data/telemetry/<day>/…json)
workflow telemetry-export (daily, or on request): read raw batches after the cursor
   ─► fold into per-game accumulators ─► telemetry/games/<id>.json, index.json,
      lessons.json + LESSONS.md, calibration.json, state.json ─► commit to main [skip ci]
consumers: G reads calibration.json, F reads index.json, the pipeline reads lessons.json,
           the site shows a game's summary. Each treats an empty file as "no data".
```

**Contracts** (all additive; `packages/spec/src/telemetry.ts`, exported from the spec's index):

- `TelemetryBatch`: the wire format. A header (random session id made for one play, game id and version, device class, input kind, kind of game, difficulty, renderer, camera, build) and compact events: `begin`, `stage`, `stage_done`, `quest_done`, `mission`, `fall`, `stuck`, `again`, `boss`, `help`, `quit`, `resume`, `restart`, `end`; plus per batch a position grid per area (counts on coarse cells), presses per action, rebound actions and seconds per frame-rate bucket. Only spec ids, enums and small integers: the schema is strict, so a field that is not listed is rejected. No account, name, free text, IP or user agent.
- `TELEMETRY_LIMITS`: 24 kB per batch, 240 events, 400 batches per session, a flush every 30 s, 90 days of raw retention, positions in files only from 3 sessions, low confidence under 10.
- File formats: `Calibration` (for G), `GameFared` and `TelemetryIndex` (for F and the gallery), `Lesson` and `Lessons` (for the pipeline). Each has an `EMPTY_…` value and a `parse…` that returns it for anything unreadable, so a consumer cannot fail on the file.

**Decisions and their reasons**

1. *Raw events go in the DynamoDB table, not the bucket.* The whole bucket is served by CloudFront, so nothing under any S3 prefix is private; the table is private, has TTL, and both the API role and the deploy user (which the export workflow uses) can already write and query it. **No stack change is needed.** Items: `pk = tel#<UTC day>`, `sk = <received ms, zero padded>#<random>`, `doc` (the validated batch as JSON), `ttl` = 90 days. Keys ordered by arrival time are what make the export incremental.
2. *The export is incremental and the files are the memory.* Raw batches expire, but "every game ever" must stay. So each game's file holds a mergeable accumulator (counts, sums, fixed-bucket histograms for medians, sparse grids) and the numbers derived from it. `telemetry/state.json` holds the cursor (day and last sort key). An export reads only batches after the cursor (leaving the last two minutes for late writers), folds them in and moves the cursor; a failed run commits nothing and repeats. Every aggregate is a pure fold over events, never a join across a session's batches: the recorder puts what would need a join into the event itself (the attempt number in `boss`, the visit count in `again`, `quit` cancelled by a later `resume`).
3. *A new package `@gen/telemetry`* (imports `@gen/spec` only) holds the recorder and the aggregator, so the same recorder runs in the browser and under the headless bots, and the server, the export script and the tests share one aggregator. The browser collector (`packages/runtime/src/telemetry/`) is only the shell: session id, opt-out, do-not-track, transport, wiring. The committed files are imported as JSON through `@gen/telemetry/data` (not re-exported from the index, so the browser bundle never carries them); an import works in the Lambda bundle, where reading the repository at run time would not. "Absent" therefore means "the empty file committed with the code".
4. *Bot baselines come from the same recorder.* The calibration compares people with the bot. The export plays the mid-skill bot through the recorder on a game's published bundle (once per game version, only for games with enough human sessions, cached in `telemetry/baselines/`), which gives per-stage bot seconds in exactly the units of the human data. The same harness makes the synthetic sessions the aggregator is tested on.
5. *Rate limits without storing an IP.* Per batch: the game must exist (ids cached in the Lambda), `seq` is bounded, one counter per day keyed by a hash of (IP, day) caps a single sender, one global counter per day caps the table's cost. The hash is in a counter that expires in two days and is never written next to an event; events carry nothing that links to it.
6. *Privacy rules in the files.* Session ids never leave the raw store. A game appears in the committed files (its own file, the index, lessons, calibration) only from 3 plays on (acceptance row 7.5); until then its accumulator is kept privately by the export (`telacc#<game>` in the table, `.data/db/telpending/` locally). Under 10 sessions everything is marked low confidence. Lessons and calibration rows carry their sample sizes.
7. *The off switch* is one row in the pause menu, remembered in `localStorage` (`gx.telemetry`), and the browser's do-not-track or Global Privacy Control signal counts as off. Nothing is recorded in verification (`onShots`) or without a game id.
8. *Commits by the workflow* touch only `telemetry/**`, which no deploy workflow watches, and carry `[skip ci]`.

**Order and workers** (Opus sub-agents in their own worktrees; the lead wrote the contract and the package skeleton first so they can run in parallel):

| Package of work | What | Where |
|---|---|---|
| W1 recorder | The pure recorder: stage and mission tracking, falls with their cause, stuck detection (idle, circling, far, wander), boss attempts, re-entries, the grid, action counts, frame-rate buckets, batch limits; tests against scripted state and the fixture games played by the bots | `packages/telemetry/src/record/` |
| W2 route and storage | `POST /api/telemetry`, validation, limits, `putTelemetry` and `listTelemetry` on both storage adapters, tests | `packages/server/` |
| W3 collector | The browser shell, the pause-menu switch, do-not-track, the notice on the play page, wiring in the player controller and the web app | `packages/runtime/src/telemetry/`, `apps/web` |
| W4 aggregator and export | Accumulators, per-game summaries, the index, lessons (JSON and a readable page), calibration, bot baselines, the export script and workflow | `packages/telemetry/src/aggregate/`, `packages/server/scripts/`, `.github/workflows/telemetry-export.yml` |
| Then | The lessons block in the pipeline (byte-identical when empty), the creator's "how your game is played" section, the local end-to-end proof in a headless browser, the frame-time measurement, `docs/OPERATIONS.md` | |

**Touches outside this stream's own files** (announced to the lead): one export line in `packages/spec/src/index.ts`; one dependency line in the `package.json` of runtime, server and pipeline; optional props on `GamePlayerProps` and `HudProps` (`packages/runtime/src/contracts.ts`); one row in the pause menu (stream D also edits that menu); two methods on the server's `Storage` interface; a new workflow file. Nothing in `infra/`.

### After design review 1 (rulings 3, 4, 7, 11, 22, 27): what changed in the design

All six rulings were accepted and built; none was disputed.

- **Ruling 7, nothing a client sends is trusted.** At the route: strict schema, objective kinds and action names from the engine's vocabulary, the game must be published, a cap of sessions per sender per game per day (20) beside the daily caps. At the export: every batch goes through `sanitizeBatch` against a `ClosedSet` built from the game version's own published bundle (quests and stages, areas of the rebuilt world, bosses, what can cause a fall); events naming anything else are dropped, a stage's objective kind and a quest's "main" come from the bundle, the header's kind and difficulty are overwritten from the bundle, the build id is removed. `foldBatch` only accepts the branded `SanitizedBatch`, so an unchecked batch cannot be folded by mistake. Lessons: the subject must be a vocabulary id or fixed word (`isLessonSubject`, enforced by `parseLessons`), the sentence is written by code from fixed templates and numbers and may use only a plain character set, and the pipeline checks subject, floors (30 sessions, 3 games), confidence, length and characters again before a lesson enters a prompt (`trustedLesson`). Numbers that cross games are medians of per-game medians, clamped, with a floor of three distinct games before the blocks G reads are written at all.
- **Ruling 4, scripted play is marked.** The header has an optional `auto`, set by the collector from `navigator.webdriver`. Such sessions are folded into a separate section of the accumulator and shown under `automated` in the game's file; they never count toward the game's own figures, the index, lessons or calibration. A game with three or more of them still gets its file, so scripted play proves the export.
- **Ruling 11, content epochs.** The accumulator stays per version; summaries, the index row, lessons and calibration use the versions of the game's latest content epoch (since the last publish whose reason is not "controls", read from the game record's history).
- **Ruling 22, delivery.** The three aggregate files reach the pipeline through `PipelineHost.playData` (optional). The export stores a private copy in the table (`teldata`, chunked), the server's job host reads it with a ten-minute cache (30 seconds when it read nothing), and locally the committed files are read. `PIPELINE_TELEMETRY=0` switches every use off. No play data starts a deploy. The committed files remain the record in the codebase.
- **Ruling 27.** The sender hash is salted with a random value per UTC day kept in the table (`telsalt#<day>`, two-day TTL), plus `TELEMETRY_SALT` when set. Drafts and unpublished games are neither stored nor exported, and the collector sends nothing for a draft.
- **Ruling 3.** `Calibration` is the file's only type. For G it also carries `baseline` ("profile": the bot side of every ratio is the human profile that proved the game, from `GameBundle.human`), `pace` and `paceByDifficulty` keyed by G's `paceKind`, `bossesByDifficulty` and `fallsByDifficulty`. A sample produced by the aggregator is committed for G's and F's tests (`packages/telemetry/src/aggregate/fixtures/`), kept identical to the aggregator by `samples.test.ts`.

What stays possible and is written in `docs/OPERATIONS.md`: someone who knows a published game's real ids can send false outcomes for that game inside the caps, which moves that game's own numbers and, by faking about half the games of a kind, a cross-game median. `auto` is self-declared.

### One sender cannot move a game's summary alone (after design review 1, the integration lead's requirement)

Everything is decided at the route, the only place that knows the sender, and reaches the export as one anonymous bit per session, so nothing that identifies or links a sender is stored.

- The route records at most **two** people's sessions per sender per game per UTC day (`TELEMETRY_MAX_SESSIONS_PER_SENDER_PER_GAME_PER_DAY`); a later one is answered 204 and not stored, and neither are its later batches (a batch with `seq` > 0 is stored only when its session's first batch was accepted). Scripted sessions (`auto`) have their own cap of 40 and never count as people.
- The first batch of a sender's first people's session of a game on a day is stored with `newSender: true` (AWS attribute `ns`). The export adds it to a per-version `people` count: distinct senders, once per day.
- Floors in `TELEMETRY_LIMITS`: a game's people's numbers appear in its file from 3 sessions and 3 people (`minPeopleForGame`), and the game is "ok", so used in the index's ok rows, lessons and calibration, only from 10 sessions and 5 people (`minPeopleForConfidence`).
- Arithmetic: with two sessions per sender per day and five senders needed, one sender is at most 2 of 6 sessions, under half, so a median stays inside the range of the honest plays.
- The lead's case, 20 sessions from one sender against 3 real plays: 18 are not stored, the 2 stored are a minority of 5 (the median stage time stays a real play's; `hostile.test.ts` shows it), and the game, with 4 people, is not used by the pipeline until five senders played.
- The limit, stated: a sender returning on several days or from several addresses counts as several people. `auto` is what the client says, so it can only remove a session from what counts, never add one.

### After code review 3 (the independent read of the route and the export)

The reader found no client string reaching a file or a prompt, and found integrity and abuse weak. Every finding was accepted. What was fixed, and where:

| Finding | Fix | Proof |
|---|---|---|
| M1: one batch could invent any number of sessions (every `begin`, `end` and first stage reach in a batch was counted) | Route: a `begin` only in a `seq` 0 batch, at most one; at most one `end` per batch; otherwise 400. Export: `sanitizeBatch` keeps one `begin` (only at `seq` 0), one `end`, one first reach and one first finish per stage, one `boss` per attempt, and caps every other event kind per batch (`BATCH_CAPS`); the fold counts `began` only from `seq` 0; wins and losses are capped at sessions that began | `packages/server/src/telemetry.test.ts`; `packages/telemetry/src/aggregate/integrity.test.ts`: the review's batch (`seq` 1, 240 `begin`) adds nothing; a `seq` 0 batch with 240 of everything adds exactly one session |
| M3: grid shapes and positions came from the client (a 1 by 1 grid erased honest grids; a file could grow to tens of megabytes) | The closed set holds each area's size; the only grid kept is the recorder's own shape for that area (one rule, `gridShape`, shared by the recorder and the export); positions are clamped into the area or the event dropped; caps on stuck hot cells (400 per area) and guide targets (8 per cell) | `integrity.test.ts`: after a hostile day of 3,000 invented sessions with the largest allowed grids, the game file is 166 kB (asserted under 600 kB) and every cell honest sessions touched still shows |
| m1: an id such as `constructor` crashed the fold | Every id-keyed map in the accumulator and the closed set has no prototype, including accumulators read back from files and the pending store (`loadAcc`); `__proto__` is left out of every closed set | `integrity.test.ts`: a game with quests, bosses, enemies and areas named `constructor`, `toString`, `valueOf`, `hasOwnProperty` goes through two export runs with the right counts |
| m5: a storage error made the export skip a game's batches for good | Only "no such bundle" is null; any read error fails the run before the cursor moves | `packages/server/src/telemetryExport.test.ts` |
| M2: a direct caller of the API's public address can present any sender address | Not closable without a secret shared by the site and the API (the owner's to set). Until then: caps that hold whatever the sender (per game per day: 6,000 stored batches, 300 sessions, 200 scripted sessions; in all: 20,000 stored batches a day), the worst case written in `docs/OPERATIONS.md` (about 75 cents a day with every cap filled), and the docs say the per-sender caps and the people count resist accident and casual misuse, not a determined caller | `telemetry.test.ts`: the per-game caps hold with every request from a different address |
| m3: the collector started whatever the site's health said | The play page passes the telemetry prop and shows the notice only when `/api/health` reports telemetry on | `apps/web` tests |
| m4: game and session ids readable in counter names | Session counters and the accepted-session mark are keyed hashes (HMAC with the day's secret) | `telemetry.test.ts` |
| m7, m8: two claims in docs and comments | `auto` is a label the client sets, trusted only to lower what a session counts for; a beacon carries the site's cookies like any same-origin request, the site sets none for players and the route reads none | docs |

Left for Milestone 2 by the lead's ruling: a `missions` section per mission and stage with the recorder remembering the last active stage (m6).

Done in Milestone 2:

| Finding | Fix | Proof |
|---|---|---|
| m2: an export run from another branch wrote production's pending store and live copy | The workflow's push trigger is `main` only, and the script is safe by itself: with `STORAGE=aws` it writes the pending store and stores the live copy only with `TELEMETRY_EXPORT_WRITE=1`, which the workflow sets only on `refs/heads/main`. Otherwise it is a dry run (`exportMode`): it reads production, computes everything, writes files only into a `TELEMETRY_DIR` that is not the repository's `telemetry/` (pending numbers in that folder's `pending/`), never on the repository's own folder, stores no live copy and prints a notice. The workflow skips its commit step off `main`. Local storage is not shared and is always written | `packages/server/src/telemetryExport.test.ts` (the decision; the dry-run pending store never writes the storage); `telemetry.path.test.ts`: a dry run on a storage that throws on `putTelemetryPending`, `deleteTelemetryPending` and `putPlayData` exports a game over the floor, leaves the repository folder byte for byte and production's pending entry in place; then the writing run stores both |
| m9: the raw key held the arrival time to the millisecond | Key, record and expiry hold the arrival minute (`telemetryKey`, `telemetryMinute`); a suffix taken in that minute draws a new one instead of overwriting. Keys order by minute only, so the script's settle window is three minutes (never under 90 s against AWS): a whole minute, the API's 30 s timeout and clock skew. Old millisecond keys sort with the new ones (same width and prefix) | `telemetry.test.ts`, `storage/aws.test.ts`: names and keys on the minute, a mix of old and new keys listed in order and paged by cursor, a collision kept as two batches; `telemetryExport.test.ts`: the settle window |

**m6, done (Milestone 2).** The recorder remembers the last stage each quest had active, so a mission's `failed`, `retry` and `abandoned` events name their stage (`i`) even when the quest has already reset or gone back to the map; an abandon also ends the stage in progress there, unfinished. At export a mission event naming a stage its quest does not have is dropped whole. Each game file of an open world gains `missions`: one row per mission of the game's bundle in spec order (kind; offered, started, passed, failed, retried and abandoned as counts of events; per stage reached, finished, failed, abandoned, stuck and the median time), people's play, with the same section under `automated`; `notes` says the mission counts are events, not sessions, and how many abandons from older players named no stage. Lessons gain one finding under topic "objective": for an objective type in an open world, the share of mission stage attempts that end in a fail or an abandon against the other mission stages (an abandon right after a fail is the same attempt; it is estimated as fails not followed by a retry). Mission events pass the per-session guard like every other event: per session a mission is passed once, offered and started once plus once after each abandon kept, and a stage fails or is abandoned at most 1 + `replaysPerStage` times and retried at most `replaysPerStage` times; one session sending 300 batches of fails and abandons for one stage moves its mission's row by exactly those caps (failed +4, retried +3, abandoned +4, offered +5, started +5, passed +1). By the lead's ruling the guard takes a session's first admitted `stage_done` of a stage as its finish whatever its `n` (and its first admitted start as its reach), so a stage finished only after failing it enters the median, the reading time and the calibration count, with the time of the attempt that finished it. Proof: `packages/telemetry/src/record/recorder.test.ts`, `aggregate/missions.test.ts`, `aggregate/export.test.ts`, the gated `open_saltmarrow` drill in `record/botSession.test.ts`, and `aggregate/fixtures/game.sample.json`.

**Reading time (asked by stream G).** `stage_done` carries an optional `read`: simulated seconds of play from the stage becoming current to the first input step with movement or a button press (all of the stage when none came), at most `dt`; absent when the host feeds the recorder no input. Calibration step rows gain `readS` (quartiles over games of each game's median) and the file `readingByDifficulty` (the median of per-game medians and the readings behind it, under the same floors as the other blocks G reads).

### After code review 5

| Finding | Fix | Proof |
|---|---|---|
| 1 (major): one accepted session could repeat its first reaches and finishes in every later batch and set a game's medians | Fixed in 5f6abf8c: the route stores each batch number of a session once (`telsq#` mark); the export deduplicates per session before folding (`SessionGuard`, `packages/telemetry/src/aggregate/session.ts`: each first reach, first finish, boss attempt and re-entry once, everything else up to `SESSION_CAPS`); medians are over first finishes | `packages/server/src/telemetry.test.ts` (a repeated seq stores once); `packages/telemetry/src/aggregate/session.test.ts` (300 batches of every first finish from one session are one finish of six) |
| 3: per-game counters were spent before the sender's and session's own checks, so one address could use up a game's 300 sessions of the day | `packages/server/src/telemetry.ts`: the sender's daily batches, the game (cached), then the sender's sessions of the game and a repeated first batch (first batches) or the accepted-session mark and the per-(session, seq) mark (later batches), only then the per-game batch and session counters and the global one, then the first batch's session mark and the store | `telemetry.test.ts`: "spends no per-game counter on a batch its own sender or session refused" (1,000 first batches from one address leave the game's session counter at 2, another address still starts sessions, repeated first batches and seqs move no per-game counter) and "leaves no session mark for a first batch the per-game cap dropped" |
| 4: a failed push after the script wrote the private state left it ahead of the committed cursor | Two phases: with `TELEMETRY_PRIVATE_OUTBOX` the export records its private writes in order in an outbox outside the repository (`packages/server/src/telemetryOutbox.ts`); `scripts/telemetry-export-commit.ts` (`telemetry:export:commit`) applies it after the workflow's push, checking the outbox's cursor against the committed `state.json`; `.github/workflows/telemetry-export.yml` runs export, commit and push, then "Apply private state". A failed apply after a good push costs that run's batches for games under the floor and leaves the live copy one run stale (`docs/OPERATIONS.md`) | `packages/server/src/telemetryOutbox.test.ts`: no private write during the export; the storage receives exactly the outbox's writes in order; the commit script applied twice gives the same state; after a failed push the next run records the same writes and a stale outbox is refused; a dry run writes no outbox |
| The guard's memory bound, measured | 157 bytes for a short play, 363 to 399 for a bot's regional playthrough, 737 for an open-world play of four missions: about 12,700, 5,000 and 2,700 plays fit in the 2,000,000 bytes kept (about 3,300 regional or 1,800 open-world plays a day deduplicated exactly). A forgotten play sending again adds at most one more first reach and finish per stage. A hostile play on `open_saltmarrow` could make the guard keep 161,505 bytes (a key per area, boss and mission at every visit count), so two pushed every honest play out; fixed in the guard: revisits are counted per place with a cap (`SESSION_CAPS.againPerPlace`) and a play is remembered by at most `SESSION_CAPS.keys` things, which brings the worst case to 6,092 bytes | `packages/telemetry/src/aggregate/session.size.test.ts` (prints the numbers with `--silent=false`); `docs/TELEMETRY.md` ("The export's per-session memory"), `docs/OPERATIONS.md` |
| The guard's reserved key `sessionguard0` matched the game id pattern | `Storage.getTelemetryGuard`/`putTelemetryGuard`: AWS `pk = telguard` (chunks, head `sk = state` written last), local `db/telguard.json`; used through the dry run's folder (`pending/session-guard.json`) and the outbox. A leftover guard state under `telacc#sessionguard0` is read once as the starting state, never as a game's, and deleted by the next writing run | `storage/aws.test.ts` and `telemetry.test.ts` (both adapters, a game called `sessionguard0` beside the guard); `telemetryOutbox.test.ts` (the leftover item) |

### Where client-sent data is handled (for a security read)

A batch is the only thing a client sends. Its path, with the one place each rule lives:

| Step | File | What is checked or done there |
|---|---|---|
| 1. The contract | `packages/spec/src/telemetry.ts` (`TelemetryBatch`, `TelemetryEvent`, strict objects) | Every string is an id by pattern (`[A-Za-z0-9_.:#-]{1,48}`), a session id by pattern, or an enum; every number is bounded; unknown fields are rejected. The only free-form strings a batch can hold are those ids and `build`. |
| 2. The route | `packages/server/src/telemetry.ts` (`createTelemetryRoute`, `batchInVocabulary`) | Body limit 24 kB (`readJson`), `parseTelemetryBatch`, objective kinds must be keys of `OBJECTIVES` and action names members of `TELEMETRY_ACTIONS`; the game must exist, be published and not be behind the batch's version; drafts are answered and dropped; counters: per sender per day, per sender per game per day (two people's sessions, 40 `auto` ones, on separate counters; beyond them 204 and not stored), global per day; a later batch only for a session whose first batch was accepted (`telok#`), a repeated first batch dropped. The sender is a hash of the address with a daily random secret from storage (`getOrCreateDailySecret`); the address and the hash are never stored with a batch or logged. The only thing stored about the sender is `newSender` (true on the first batch of a sender's first non-`auto` session of a game that day). A batch's content is never logged. |
| 3. The raw store | `packages/server/src/storage/aws.ts`, `local.ts` (`putTelemetry`, `listTelemetry`) | The stored document is exactly the parsed batch. Table items `tel#<day>`, 90-day TTL; locally `.data/telemetry/`, outside the folder `/api/files/` serves. Read back through `parseTelemetryBatch` again. |
| 4. The closed set | `packages/telemetry/src/aggregate/closed.ts` (`closedSetFromSpec`, `sanitizeBatch`), fed by `packages/server/src/telemetryExport.ts` (`closedFromStorage`, `bundleAreas`) | **The one gate between client strings and files.** Built from the game version's own published bundle. Events with ids the game does not have are dropped; `k`, `main`, `mk`, the header's `kind` and `diff` are overwritten from the bundle; `by` is a bundle id, one of `FALL_WORDS`, or "unknown"; action names are filtered to `TELEMETRY_ACTIONS`; `build` is removed; durations and counters are clamped. The result is the branded `SanitizedBatch`. |
| 5. The fold | `packages/telemetry/src/aggregate/acc.ts` (`foldBatch`), `export.ts` (`runExport`) | Accepts only `SanitizedBatch`. Batches of drafts and of versions with no bundle are skipped. Automated sessions go to their own section. `newSender` adds one to the version's `people` (people's section only). Games under three plays or three people stay in the private pending store; a game is used across games only from 10 sessions and 5 people (`playedGames`). |
| 6. The files | `aggregate/summary.ts`, `catalog.ts`, `lessons.ts`, `calibration.ts` | Keys and string values in the written files are closed-set ids, vocabulary ids and words the code writes. Lesson sentences come from fixed templates, vocabulary names and numbers. Cross-game numbers: per-game medians, then the median across games, clamped, with floors of sessions and of three distinct games. `parseLessons` (spec) refuses a file whose lesson has a subject outside `isLessonSubject`, an id that does not match, or text outside `LESSON_TEXT`. |
| 7. The live copy | `packages/server/scripts/telemetry-export.ts` (`storeLive`), `storage` (`putPlayData`, `getPlayData`), `packages/server/src/playData.ts` | The three aggregate objects as the export wrote them, in the private table; read by the job host with a cache. |
| 8. The prompt | `packages/pipeline/src/lessons.ts` (`loadRunLessons`, `trustedLesson`, `lessonsBlock`), one call in `stages/design.ts` | `parseLessons`, then per lesson again: subject in the vocabulary for its topic, confidence "ok", at least 30 sessions and 3 games, text at most 240 characters from the plain set; at most 6 lines and 1,600 characters; off with `PIPELINE_TELEMETRY=0`; only the `context` part of the brief and skeleton requests. The numbers inside a sentence are the only client-influenced content that can reach a prompt. |
| Other readers | G: `packages/verify` human calibration (through `parseCalibration`); F: reference ranking (through `parseTelemetryIndex`) | Numbers only; each clamps on its own side. |

Tests that try to break it: `packages/telemetry/src/aggregate/hostile.test.ts`, `packages/server/src/telemetry.test.ts`, `packages/pipeline/src/lessons.test.ts` (hostile lessons), `packages/pipeline/src/lessons.seam.test.ts`.

### Evidence (acceptance rows 7.1 to 7.5)

Commands are run from the repository root; the browser flow is `scripts/heavy.sh --browser node apps/web/scripts/telemetry-e2e.mjs --full --out <dir>` (it starts its own site with the fixture pipeline; `--base <url>` uses a running one).

| Row | What was run | Result |
|---|---|---|
| 7.1 every game, old ones too | The browser flow: the fixture game "Emberwake" (a spec written long before this round) made by the fixture pipeline and played in headless Chromium on the real play page. Recording lives in the player shell (`packages/runtime/src/telemetry/`), not in the game. | Three visits sent 12 batches seen by the script and 15 stored (the three last ones leave by beacon as the page unloads); one `begin` and one stage start per visit. |
| 7.2 movements, stuck, repeats, missions | The same run, and `packages/telemetry` tests. Movements: a coarse position grid per area in every batch, a heat grid per area in the game file. Stuck: `stuck` events with place, where the guide pointed and how (idle, circling, far, wander). Repeats: `again` (areas, missions, bosses) and `n` on stage starts. Missions and stages: `stage`, `stage_done`, `mission` (failed, retry, abandoned), `quit` with the stage. | Browser run: 5 falls, 4 stuck reports (3 "far", 1 "idle") on stage `wake_the_flame#0`, 1 help open; the game file shows reached 3, finished 0, quits 3 at that stage. Bot sessions through the recorder (`record/botSession.test.ts`, `aggregate/bot.test.ts`): a `stage`/`stage_done` pair for every main stage, boss attempts numbered, mission fail and retry on `open_saltmarrow`. |
| 7.3 files in the codebase | The export in the browser flow wrote `games/<id>.json`, `index.json`, `lessons.json`, `LESSONS.md`, `calibration.json`, `state.json`; a second export wrote nothing. The `telemetry-export` workflow ran from this branch against the live table (run 49238047968): read 0 batches, no commit (the route is not deployed yet). | The run on real play from the study is still owed: it needs the milestone deploy. |
| 7.4 future games improve | The pipeline reads lessons through the host seam: `packages/pipeline/src/lessons.seam.test.ts` (with three valid lessons only the brief's `context` changes; with `PIPELINE_TELEMETRY=0` or no data every request is byte-identical; `elements/identity.test.ts` hashes unchanged). | G's reader and F's ranking each test on the committed sample files; those tests are theirs. |
| 7.5 not personal | `packages/server/src/telemetry.test.ts` (the stored record is exactly the batch; counter names hold no address; drafts dropped), `packages/telemetry/src/aggregate/hostile.test.ts` (a marker string in every string field, invented ids, a build id: none of it in any written byte; a flood of 500 sessions on one game leaves the cross-game numbers inside the two honest games' range), `packages/server/src/telemetry.path.test.ts` (two plays leave only `state.json`; the third creates the file; no session id or address in any file), the browser flow. | Browser flow: only contract fields in a batch, no user agent, address, host or cookie; nothing sent after the pause-menu switch is turned off, on a later visit, with Do Not Track or with Global Privacy Control; scripted sessions marked `auto` and kept out of the index and calibration. |

Frame time (the stream's own acceptance): in the browser flow the median frame interval was 50.0 ms with the collector on and 50.0 ms with it off (p90 66.7 ms both; headless software WebGL, so the absolute numbers mean little and only the comparison counts). The recorder itself measures 1.8 microseconds per frame on real bot play (`record/botSession.test.ts`, budget 100).

What the first full browser run produced, for the record (game `qpscw4x6ta77224f`, three scripted visits):

```
automated: { sessions: 3, wins: 0,
  stages: [ { quest: "wake_the_flame", stage: 0, objective: "reach", main: true, reached: 3, finished: 0,
              falls: 7, stuck: 4, stuckBy: { far: 3, idle: 1 }, help: 1, quits: 3 } ],
  quits: [ { quest: "wake_the_flame", stage: 0, count: 3, share: 1 } ] }
fared: { sessions: 0, confidence: "none", epoch: 1, version: 1, kind: "side", difficulty: "standard" }
index.json: { sessions: 0, games: [] }      calibration.json: { sessions: 0, baseline: "profile", steps: [], pace: {} ... }
```

### Evidence after Milestone 1 went live and for Milestone 2 (2026-12-14)

| What | Where it ran | Result |
|---|---|---|
| The browser flow against the live site (`--base https://gen-engine-ten.vercel.app --game z3kzksdssb3vbgi4 --shots`), 12:58 UTC, Milestone 1 code (`main` a93d2e8e) | the live site, an existing published game, no game made, no model call | 41 PASS, 0 FAIL. Health says telemetry on; the notice sits on no title-screen button at 1280, 1366 and 390 px; batches name game and version and are marked `auto`; only contract fields, no cookie; nothing sent after the pause-menu switch, on a later visit, with Do Not Track or Global Privacy Control; a batch with an extra field gets 400. |
| The first export on `main` (run 49295975961, 13:21 UTC), Milestone 1 code | GitHub Actions against the live table | Read 23 batches (0 skipped), 3 new sessions, 0 game files, 2 games still under the floor, 0 drafts, 0 unknown, 0 dropped. Commit 5a3f79c2 changes `telemetry/state.json` only. Correct: all stored play was scripted and no game had three automated sessions. |
| The long-form browser flow with the export (`--full`), 12:16 UTC, on 7ca71c70 (the Milestone 2 telemetry code before the last merges) | own site, fixture pipeline | 80 PASS, 0 FAIL. The export read 15 batches, 3 new sessions, wrote the game file, `index.json`, `lessons.json`, `LESSONS.md`, `calibration.json`, `state.json`; no session id in any file; a second export wrote nothing. |
| `pnpm typecheck` and the whole suite, 13:14 UTC, on a5149034 (`main` a93d2e8e merged) | build machine | Typecheck clean. 453 files passed, 2 skipped; 5,859 tests passed, 7 skipped, 14 todo, 0 failed. |
| `packages/telemetry` and the server's telemetry tests, typecheck of both, on faab7687 (the Milestone 2 tip) | build machine | 22 files, 200 passed, 1 skipped; typechecks clean. The whole suite and the browser flows were not rerun on faab7687; it differs from a5149034 in three telemetry files (the per-game automated line), one comment and the integration branch's merges. |

Three earlier long-form runs failed with a page that reloaded in a loop. The cause was a dev cache left by a killed `next dev`, not the telemetry code; the script's own-site mode now clears it as `scripts/flows.sh` does.

Not proved yet: the Milestone 2 code on the live site (it is not deployed); the outbox's "Apply private state" step in a real workflow run; a game file, lesson or calibration number made from people's play (no person's session is stored yet); the per-game automated line on live data. The live table cannot be read from a build session (the AWS credentials there are not valid), so what the store holds is known only through an export run's annotations and the files it commits.

Known limit, recorded with the lead: `auto` is a label the client sets. A scripted play that hides `navigator.webdriver` is stored as a person; it is then bounded only by the two sessions per sender per game per day and by the people floors.

### After the review of the Milestone 2 tip (`docs/feedback/reviews/m2-telemetry.md`, 2026-12-14)

| Finding | What changed |
|---|---|
| M1, a new player against an older API | The release rule is written down (`docs/OPERATIONS.md` "Release order", `docs/TELEMETRY.md` "Release order"): API first, site second, the reverse on a rollback. The player also recovers by itself without asking the server anything first: a batch refused with 400 that carries a newer optional field is sent once more without it, and the play goes on in the older form (`transport.ts`, `withoutNewerFields`). Not recovered: the newer fields' values for that play, and a closing-page beacon when no earlier batch of the play had shown the server to be older. |
| M2, one person's play by difference | New play is held privately and released into a game's file only when 3 new people arrived in its latest epoch since the file was written (automated play: 3 new automated sessions). Committed cursors name the day only; the exact position is the private item `telacc#cursor`. Test: `export.test.ts` "a released file changes only when three new people have arrived". After the second read (`m2-telemetry-tip2.md`, MJ2) the group is counted per version of the game: a play on another version no longer rides along; held play of a version that never reaches the floor stays private. A group is three address-days, not three proven people (MJ1); the docs and comments now say so. |
| m1, the automated line | Printed only for games that got automated batches in the run. A single client-labelled session is still printed (the lead's ruling was the first half only). |
| m2, automated missions | They use the closed set of the version the automated sessions played. |
| m3, a dispatch on another branch | The workflow header and `OPERATIONS.md` say what happens: the job is skipped. |
| N2, no bound on a run | 25,000 rows per run (`TELEMETRY_EXPORT_MAX_ROWS`), stopping at a cursor. |
| The lead's item 5, DeleteItem never run live | A probe at the start of a writing run: a delete of `telacc#probe` and the guard's query; a refusal stops the run before anything is read. The exact position's put, made before the push, is also the first PutItem of a run. |
| Missing tests | The automated line's text and when it appears; the outbox path inside the repository (`outboxPathProblem`); the probe; the outbox's export number. |

One private write now happens before the push, against code review 5's rule that private state moves after it: the exact position. It is safe because it carries the run's number and is used only when `state.json` carries the same number; a position whose run was never pushed sends the next run back to where that run started.

`@gen/spec` change, additive: `GameSummary.releases` (optional integer).

### Evidence for the Milestone 2 hand-in, 42a821fc (2026-12-14)

42a821fc contains the integration branch at 82c7f027 (with the open-world stream's final tip, code at 60933249, and the gallery, art and evals tips) and `main` at 5a3f79c2. All three runs below are on exactly that commit.

| What | Result |
|---|---|
| `pnpm typecheck` | clean |
| `pnpm test` (whole suite), 21:14 UTC | 487 files passed, 2 skipped; 6,168 tests passed, 7 skipped, 14 todo, 0 failed |
| The long-form browser flow with the export (`telemetry-e2e.mjs --full`), 21:25 UTC | 80 PASS, 0 FAIL. Export line: "read 15 batches (0 skipped), 3 new sessions; 1 game files written, 0 games with play held back; 0 draft and 0 unknown-game batches left out, 0 events with ids the game does not have dropped; read up to 2026-12-14", then "automated play of <game>, all runs so far: 15 batches, 3 sessions began, 0 won, 1 stages with data" |

Not proved: this code on the live site (not deployed yet); the outbox's Apply step, the permission probe and the private position against the real table (only against the local storage and a mocked DynamoDB client); a release made of people's play on live data (no person's session is stored yet). Stream L's sixteen stages per quest: nothing here assumes eight (maps keyed by quest and index; the only cap that grows with stages is `SESSION_CAPS.keys`, 600 per play).

### Log

- 2026-12-14: contract, package skeleton, empty files and this design pushed.
- 2026-12-14: W2 (route and raw storage) and W3 (browser collector, pause-menu switch, play-page wiring) merged; server 66 tests, runtime and web tests and typechecks pass. Known limit of the raw store: one table partition per day, so a burst above about 40 full batches a second could be throttled and lost; the daily cap is about 3.5 a second.
- 2026-12-14: W1 (recorder) and W4 (aggregator, export run) merged; the export script, the lessons block in the pipeline's design context, the route-to-files test on bot sessions and the browser proof script written. Integration branch merged (controls, revisions, gallery); rebound actions now come from stream D's controls summary.
- 2026-12-14: the `telemetry-export` workflow ran from this branch against the live table (run 49238047968): install, credentials, the query and the no-commit path work; it read 0 batches because the route is not deployed yet. An earlier run on a commit without the script also ended green, so the workflow now fails when the export does not report what it read.
- 2026-12-14: design review 1 (rulings 3, 4, 7, 11, 22, 27) taken on: two workers are building the closed-set rule for everything a client sends, automated sessions kept apart, content epochs, the private live copy read through `PipelineHost.playData`, the daily random salt and the per-sender-per-game cap.
- 2026-12-14: Milestone 1 hand-in 6c7d0965 merged by the lead. Follow-ups: 4b9181e0 (two recorded plays per sender per game per day, people floors) and the fixes for code review 3 (invented sessions, grid shapes, prototype ids, storage errors, per-game caps, the lower global cap).
- 2026-12-14: Milestone 1 live (`main` a93d2e8e). Live-site flow passed (41 steps); the first export on `main` committed the cursor only (5a3f79c2). Milestone 2 tip faab7687 handed in: missions section, reading time, the outbox, the guard under `telguard`, a counts-only line per game for automated play. Deploy order for it: the API with or before the site.
- 2026-12-14: the independent read of faab7687 (`docs/feedback/reviews/m2-telemetry.md`) taken on: grouped releases and the private position, the older-server resend in the player, the row budget, the permission probe, the automated line only for games with automated batches, the automated missions' version.
- 2026-12-14: second independent read (faab7687..42a821fc) taken on: releases per version, "address-days" wording, masked error text in annotations (`safeErrorText`, `mask-aws-account-id`), the stop line and Apply error reworded, "What a run reveals" in `docs/TELEMETRY.md`.
