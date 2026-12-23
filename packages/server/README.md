# @gen/server

The HTTP API, the job runner and storage. `handleApi(request)` is a framework-agnostic handler on web-standard `Request` and `Response`; the same code runs inside Next.js locally, in the API Lambda, and in a small Node dev server.

## Entry points

- `@gen/server` (`src/index.ts`): `handleApi`, `createApiHandler`, `createDeps`, `loadConfig`, `runJob`, `LocalStorage`, `fakePipeline`, `selectPipeline`, and the storage types.
- `src/lambda/api.ts`, `src/lambda/worker.ts`: Lambda handlers, bundled by `scripts/build-lambda.mjs` into `dist/lambda/<name>/index.mjs`.
- `scripts/dev-server.ts`: the API alone on `node:http`.

| File | Does |
|---|---|
| `handler.ts` | Routes: `GET /api/health`, `POST /api/jobs`, `GET /api/jobs/:id`, `POST /api/jobs/:id/start` (alias `/answers`), `POST /api/jobs/:id/approve`, `POST /api/jobs/:id/shots`, `POST /api/jobs/:id/shots/started`, `GET /api/games`, `GET /api/games/:id`, `POST /api/games/:id/revise`, `POST /api/games/:id/publish` (only for drafts made before automatic publishing), `POST /api/games/:id/controls`, `POST /api/telemetry`, and `GET /api/files/<key>` with local storage |
| `config.ts` | Every setting, read from the environment once |
| `models.ts` | The job's model choice: which choice a new job really gets, and the `PipelineHost.env` for it |
| `guards.ts` | Access code, daily spend cap, per-IP daily limit |
| `telemetry.ts` | `POST /api/telemetry`: batches in any order, each `seq` of a play once, every answer counted per UTC day for `/api/health` (`telemetryCounts`) (`docs/TELEMETRY.md`, "The route") |
| `playData.ts` | The live play data the job host gives the pipeline (`PipelineHost.playData`): the export's private copy, cached ten minutes per instance |
| `telemetryExport.ts` | What the export script needs from storage: a game version's closed set (`bundleAreas`), its content epochs (`epochStarts`), storing the live copy |
| `playRoutes.ts`, `telemetryDocs.ts` | The owner's private play data: `GET /api/play-data` and `GET /api/play-data/:id` (the feedback key), read from the documents the export writes per game (summary, traces, brief) |
| `telemetryProbe.ts`, `scripts/telemetry-probe.ts` | The probe play that proves the path: `telemetry:probe send --base <site>` posts a marked play through the site, `telemetry:probe check --dir <telemetry>` fails when one sent on an earlier day is not in `probe.json` |
| `telemetryExportRun.ts`, `telemetryOutbox.ts` | One export run, and its private writes (pending store, session guard, live copy) recorded in order and written to an outbox that `scripts/telemetry-export-commit.ts` applies after the files are pushed |
| `mature.ts` | Mature themes on jobs: stored unconfirmed at intake, confirmed (with the time) at start only when themes exist |
| `jobs/host.ts` | `JobHost`, the `PipelineHost` for one job: progress, cost, per-game assets, screenshot hand-off |
| `publish.ts` | `publishVersion`: the one function that turns a finished bundle into the next published version of a game (versioned copy, record, gallery listing, reference card) |
| `jobs/run.ts` | `runJob`: runs the plan phase (stops in `review`) or the pipeline, publishes the finished game with `publishVersion`, stores what it reused from similar games as `job.reuse`, the playtests' sentence for the chosen difficulty as `job.playtest` (`playtestOf`, from `report.human`), and stores the pipeline's list of what the build cut or simplified as `job.changes` when it has one; never throws |
| `jobs/revise.ts` | `runRevisionJob`: runs `pipeline.runRevision` for a revision job, publishes a proved result through `publishVersion` onto the version it started from, and counts the edit (published, unproven, unchanged) in the history; only a published result changes the game's version or files; never throws |
| `revise/lock.ts` | The per-game revision lock, a time-bucketed atomic counter |
| `revise/end.ts` | The edit count in atomic counters (`revused#`, `revjobs#`), `refundable`, and `endRevisionJob`: the one way a revision job ends (claim `revend#<jobId>`) |
| `revise/active.ts` | `activeRevision(deps, game)`: the revision job running on a game, or null after clearing a `revisingJobId` whose job is gone, ended or stale (`STALE_JOB_MS`, shared with `GET /api/jobs/:id`); for any route that refuses changes while a revision runs |
| `jobs/launcher.ts` | In-process launcher (local) or async Lambda invoke (AWS) |
| `pipeline/` | The only import of `@gen/pipeline`, plus the fixture pipeline |
| `storage/` | `LocalStorage` (files under `.data/`) and `AwsStorage` (DynamoDB single table and S3), including raw play telemetry |

## Mature content

Intake's mature themes are stored as `job.mature = { themes, confirmed: false }`. `POST /api/jobs/:id/start` takes `mature: true` (the creator's 18+ checkbox): it is honoured only when the job has themes, and then the job records `confirmed: true` and `confirmedAt`, and the pipeline gets `PipelineInput.mature`. On a job without themes it is ignored; a value that is not a boolean is a 400. No birth date or other personal detail is collected. The game record carries `mature` and `themes` when the game was made with the confirmation, for the play page's content notice and the gallery's Mature tag; published mature games are listed like any other. The fake pipeline reports themes for a few obvious words (gun, police, crime, drugs, gore, swearing).

The fake pipeline's sheet asks the difficulty like the real one (default "tough" for "hard" or "brutal", "relaxed" for "easy" or "for my kid", else "standard"), writes the answer to the fixture's `meta.difficulty`, and reports a stand-in `HumanReport` (`fakeHumanReport`) in the report and the bundle, so `job.playtest` and the progress line can be seen without the verify stage.

## Design sheet and plan review

`POST /api/jobs` stores intake's notice (`IntakeOutput.notice`, for an idea the engine cannot make yet, such as tower defense) as `job.notice`, so the design sheet shows it before anything is built.

The design sheet (docs/FLESHOUT.md, O1) is the job's `questions`, written by intake: each has a `kind` (`one`, `many`, `text`), a `group`, a one-line `help` and, for the ones under "More options", `advanced`. `parseAnswers` validates by kind: one takes an option id, many takes option ids joined with commas (each an option, at most `max`, stored in option order; `""` means none), text takes trimmed text of at most `max` characters. Missing answers take the default.

`POST /api/jobs/:id/start` also takes `notes` (the creator's free text, at most `PLAN_LIMITS.notesChars`; the answer to the sheet's text question counts the same) and `review`. A note is checked with the pipeline's `checkNotes` before the job starts: a refusal is a `422` with code `refused` and the reason, and the job stays in `questions`; mature themes it finds join `job.mature.themes`, confirmed only when the creator ticked the 18+ box. The note is stored once, as `job.notes`, and passed as `PipelineInput.notes`.

`POST /api/jobs/:id/start` also takes `controls` (`StartJobRequest.controls`, the bindings set on the design sheet; docs/feedback/streams/d-controls.md). `parseStartControls` in `validate.ts` checks it against the action table for the kind the answers lead to (`controlKindOfAnswers` in `@gen/spec`, which the sheet uses too): a set with an issue is a `400` with the issue in plain words ("Jump and Talk and use are both on E."), before the note's check, so it costs nothing. The server cannot read a genre's fixed view, so a regional set is accepted when it is clean for the side or the top view. It is stored on the job record only (`StoredJob.controls`, never in the public job) and passed as `PipelineInput.controls` to the plan phase and the build, so a plan review keeps it. The fixture pipeline fits it to the fixture's kind and writes `spec.controls`, as the real pipeline does.

`POST /api/games/:id/controls` (`SaveControlsRequest`: `controls`; the edit token in the `x-edit-token` header only, code review 5: a token in the body or the query is ignored, so a request without the header is a `401`) makes the creator's bindings the game's own: a wrong token is a `403`, then `controls/save.ts` loads the newest bundle (the published version's, else the draft), checks the controls against the game's kind with `parseControls` (an empty object removes `spec.controls`), and writes a bundle whose only difference is `spec.controls`. A published game gets it as its next version through `publishVersion` (`publish.ts`, the one publish function; a contended publish is a `409`); an unpublished draft is rewritten and stays unpublished. It returns `{ game }`, makes no model call, spends nothing and is not one of the game's revisions.

With `review: true` the worker runs `runPlan` (phase `plan`), stores `job.plan` and the opaque plan state, and the job waits in status `review`. `POST /api/jobs/:id/approve` needs the edit token returned by start. Without `changes` it builds the plan (`PipelineInput.plan = { state }`). With `changes` (at most `PLAN_LIMITS.changesChars`, checked with `checkNotes` like the note, at most `PLAN_LIMITS.rounds` revisions, then `409`) the worker revises the plan and the job comes back to `review` with `planRound` one higher. A change the plan phase refuses, or a revision that fails, keeps the plan shown and sets `planNote`; it does not use up a round. If the very first plan cannot be written, the game is built without one. A job in `review` is never reported stale. The spend cap applies to start and approve; the fake pipeline has stand-ins for both (`fakeRunPlan`, `fakeCheckNotes`: "refuse" in a note or change is refused by the check, "veto" in a change by the plan phase).

## Revising a game

`POST /api/games/:id/revise { editToken, prompt }` (docs/feedback/streams/e-revise.md; types in `@gen/spec` `revision.ts`) changes a finished game. Checks, in order: `503 revisions_off` when `REVISIONS=0` (or `off`); `404` no game; `401` no token (body `editToken` or header `x-edit-token`; never the query string; the web app sends both); `403` wrong token; `400` an empty or too long request (`REVISION_LIMITS.promptChars`); `409 revision_limit` when the game has used its `REVISION_LIMITS.perGame` edits; `409 revision_broken` ("This game has had the most edit attempts it allows. Edits that were not published did not use your 3 edits, but every attempt counts toward this limit.") once `REVISION_LIMITS.jobsPerGame` revision jobs have started (GET reports them as `revisions.attempts` / `attemptLimit`); `409 revision_running` when `activeRevision` finds a revision running (a dead one is ended here); `429 rate_limited` after `REVISION_LIMITS.attemptsPerDay` requests for this game today (counter `revtry#<gameId>#<day>`, every request that reaches the content check counts, whatever its outcome); `503 budget_exhausted` over the daily spend cap; `429 rate_limited` after `MAX_REVISIONS_PER_IP_PER_DAY` requests from this address today across games; `422 refused` when `checkNotes` refuses the request (its cost is charged, the day's attempt counts, no edit is used); `409 revision_running` when another request holds the lock. Then, under the lock (code review 5, finding 3: no step can lose an edit or give one away, see `revise/end.ts` "Why slots"): a count kept on a record from before the counters (`revisions.used`) is seeded into `revused#<gameId>`; the job takes its slot (`revjobs#<gameId>` +1, never given back; over nine `revision_broken`); the job is written reserved (`revisionReserved`, `revisionSlot`, `revisionLock`, server-only; the worker never runs a reserved job); the game's `revisingJobId` is set through `updateGame`; the edit is taken (`revslot#<gameId>#<slot>` +1) and the sum read (over three: the job is ended, `409 revision_limit`); the job is made runnable (`revision: { gameId, n }` with `n` the edits used including this one) and the worker launched. Once the job exists every failure ends it through `endRevisionJob` (code review 5, finding 4): a failing `updateGame` answers `503 unavailable` ("We could not start your edit. Your game is unchanged and this did not use one of your edits. Please try again in a minute.") with the lock given back once. The answer is `{ job, game }`, the game with `revisions`.

The lock (`revise/lock.ts`) is `revlock#<gameId>#<floor(now / 20 min)>`: a request adds 1 and holds it when the result is 1 and the previous bucket is 0, otherwise takes its 1 back. The job stores the bucket (`revisionLock`, server-only). A revision job is ended by exactly one writer (`endRevisionJob` in `revise/end.ts`): the caller that moves `revend#<jobId>` from 0 to 1 gives the lock back, gives the edit back when the ending does not count, clears the game's `revisingJobId`, and only then writes the job's end with `putJob(job, { ifStatus: "running" })`, so a job declared failed never turns back to done and nothing is released twice. The writers that may try are the worker, the route (a launch that fails, a job it could not start), the stale check (`failStaleJob`, a job not updated for 17 minutes, a reserved one for 5, reached from `GET /api/jobs/:id`, `GET /api/games/:id` with the token and the revise route). Before ending a dead job the stale check reads the game (`publishedBy`, code review 5 finding 5): when the job's revision was published (a history entry carries the job id, or the publish history has a `revised` version made after the job started), the job ends `done`/`published`, the edit stays used and a missing history entry is added. Progress writes of a revision job are conditional on it still running (`JobHost.onlyWhileRunning`). A lock left by a dead worker stops mattering after at most two buckets.

`runJob` hands a job with `revision` to `runRevisionJob` (ordinary jobs run exactly as before). A job already ended does nothing. It loads the game's current bundle (`draftKey`) and keeps the version it read, calls `runRevision` with a `JobHost` that takes no screenshots, and on `published` re-reads its job (a job declared dead does not publish) and the game (moved on: dropped) and calls `publishVersion` (reason `revised`, `expectedVersion` the version it read, the pipeline's reference card, the game's mature tag kept; a `contended` publish is retried once, a `stale` one is not). It appends a history entry (`{ n, at, prompt, version, changes, areas, outcome?, reason? }` plus the server-only `jobId`, stripped before the creator sees it; changes capped to `REVISION_LIMITS.changeLines` lines of `changeChars`) through `updateGame` for a published revision, at most once per job. A game still unpublished (a draft from before automatic publishing) stays private: `publishVersion` decides that. Counting (the rule since 2026-12-14; `refundable` in `revise/end.ts`): only `published` keeps the edit (`REVISION_COUNTED` in `@gen/spec`); every other ending gives it back once, whatever the pipeline's `worked`, `preexisting` or `uncounted` say, and is not listed in the history. The job records `revisionRefunded` (server-only) and `revision.counted` (public; the drawer reads it). Every outcome but `published` ends the job `failed` with a plain `error`, `revision.outcome` and `revision.suggestions`, and leaves the game's version and files untouched.

`GET /api/games/:id` adds `revisions: { used, limit, history, activeJobId? }` only when the request presents the game's edit token and revising is on (`used` from the counter, or the record's old count when larger; `history` from the record); otherwise the record is exactly as before. The fixture pipeline's `fakeRunRevision` reads hooks in the request: "impossible" (unsupported, with suggestions), "unproven", "nothing" (unchanged), "explode" (throws), "latelimit" (refused after the rewrite and a playtest, `worked`: uses an edit), "oldfault" (unsupported after work, `preexisting`: uses none); anything else publishes the game with " (edit <n>)" on its tagline.

## Model choice

`CreateJobRequest.model` picks the text models of a game (`MODEL_CHOICES` in `@gen/spec`: `default` or `savant`, SubQ Savant). The server offers `savant` only when it holds a SubQ key (`SUBQ_API_KEY` non-empty, read once into `config.models`), and then `GET /api/health` reports `models: ["savant"]`; without a key the field is absent.

`POST /api/jobs` validates `model`: absent or `null` is the default, anything that is not one of `MODEL_CHOICES` is a `400`. A known choice the server does not offer is ignored and the job runs on the default. `job.model` is stored, and returned on every read, only when the job really runs on Savant; `"default"` is never stored. The choice is fixed at creation: `jobEnv` in `models.ts` derives each phase's `PipelineHost.env` from the stored job, adding `MODEL_PRESET: "savant"` for a Savant job and passing the server's environment unchanged for any other. Intake, the note and change-request checks (`intakeHost`), and the plan and build (`JobHost`, also in the worker Lambda, which loads the job from storage) all use it. Savant jobs count against the per-IP limit and the daily spend cap like any other. The fixture pipeline shows the preset it was given (`(preset savant)` in the intake summary, the plan's stage note and the build's reveal note), so the web flow can be walked without model calls (`PIPELINE=fake SUBQ_API_KEY=x`).

## Play telemetry

`POST /api/telemetry` takes one `TelemetryBatch` (`packages/spec/src/telemetry.ts`; design in [docs/feedback/streams/h-telemetry.md](../../docs/feedback/streams/h-telemetry.md)) from the player. It is open to players: no access code, no edit token. The content type is not looked at, so `navigator.sendBeacon` (text/plain) and `fetch(..., { keepalive: true })` (application/json) both work.

| Case | Answer | Stored |
|---|---|---|
| Valid batch for a published game, `gv` between 1 and the game's version | `204`, no body | the parsed batch, exactly |
| `TELEMETRY=0` | `204` | nothing |
| `gv` 0 (a draft), or a game that is not published | `204` | nothing, and nothing counted |
| Body over `TELEMETRY_LIMITS.batchBytes` (24 kB) | `413 payload_too_large` | nothing |
| Not JSON / not the schema (a field not listed, free text where an id belongs, too many events, wrong `v`) | `400 invalid_json` / `400 invalid_telemetry`, generic message | nothing |
| An event's `k` that is not a key of `OBJECTIVES`, or an `acts`/`rebound` name that is not a lower-cased `Button` key | `400 invalid_telemetry` | nothing |
| No such game, or `gv` above the game's version | `404 unknown_game` | nothing |
| Over the sender's daily batches, or everyone's daily batches | `429 rate_limited` | nothing |
| Over the sender's sessions of this game today, a repeated first batch, a later batch of a session that was not accepted, a repeated batch number, or over a per-game cap | `204` | nothing; checked in that order, so a batch dropped for its sender's or session's own reasons spends no per-game or global counter |
| Storage failed | `503 unavailable`, one log line without the body | nothing |

- **Nothing about the sender is stored.** The stored document is the parsed batch: no IP, user agent or headers. The IP is used only for the per-sender counters `tel#<h>#<day>` (batches) and `telses#<h>#<game>#<day>` (sessions), where `h` is the first 16 hex characters of sha256 of `ip|day|salt`; the counters expire after two days. The salt is sha256 of the day's random secret (`storage.getOrCreateDailySecret(day)`: 32 random bytes made on first use with a conditional put, so every API instance gets the same one; AWS `pk = telsalt#<day>`, `sk = salt`, ttl two days; locally `.data/db/telsalt/<day>.json`) and `TELEMETRY_SALT` when set. It is cached per instance for the day. Nothing in the repository (the table name included) can reproduce it. The global counter is `telall#<day>`. A sender's batches for unknown games count against its limit too, so made-up ids cannot be used to spend storage reads.
- **Game check.** Known ids are cached per API instance (at most 2,000; "exists at version n" for an hour, "missing" for a minute). A batch whose `gv` is above the cached version reads the game again before it is refused, so a publish is seen at once.
- **Batch content is never logged.**
- `GET /api/health` reports `telemetry: true` while collection is on; the web app shows the notice and records play only then.

Storage, one record per batch, ordered by arrival:

| | Where | Key | Expiry |
|---|---|---|---|
| AWS | DynamoDB, the app's table: `pk = tel#<UTC day>`, `sk = <arrival minute in ms, 13 digits>#<8 random>`, `doc` = the batch as JSON; put with `attribute_not_exists`, so a suffix taken in that minute draws a new one | `sk` | `ttl` = arrival minute + `TELEMETRY_LIMITS.retentionDays` (90 days); reads skip items past it, since TTL deletion is lazy |
| Local | `.data/telemetry/<day>/<same key>.json`, holding `{ receivedAt, batch }` (`receivedAt` the arrival minute), created with `link` so a taken name draws a new suffix | file name | reads skip records older than 90 days; nothing deletes them |

The arrival time is kept in whole minutes only (`telemetryKey`, `telemetryMinute` in `src/storage/types.ts`; code review 3, m9). Keys order by minute and in no order inside one; the export's settle window (three minutes in the script, never under 90 s against AWS) covers a whole minute, the API's 30 s timeout and clock skew, so its cursor never passes a key that a later batch could fall below. Keys from before the change hold milliseconds; they have the same width and 13-digit time prefix, so they sort with the new ones, and `listTelemetry` reports every `receivedAt` truncated to the minute.

Raw telemetry is never written to S3 (the whole bucket is public through CloudFront) and locally sits outside `.data/files/`, so `/api/files/` cannot serve it. `storage.listTelemetry(day, afterKey, limit)` returns a day's batches strictly after a key, in arrival order, for the export.

### The live copy of the play data

The export (`scripts/telemetry-export.ts`, the run in `src/telemetryExportRun.ts`) writes the aggregate files to `telemetry/` in the repository and, when they changed, stores a private copy of lessons, calibration and index with `storage.putPlayData`. With `STORAGE=aws` it writes the pending store and the live copy only when `TELEMETRY_EXPORT_WRITE=1` (the workflow on `main`); otherwise it is a dry run (`exportMode` in `src/telemetryExport.ts`): files only into a `TELEMETRY_DIR` that is not the repository's `telemetry/` (else none), pending numbers in that folder's `pending/` or in memory, no live copy. Local storage is always written. On AWS that is items under `pk = teldata`: each part's JSON (non-ASCII escaped, so characters are bytes) in chunks of at most 300 kB (`sk = <part>#<3-digit index>`, each carrying the set's generation), then a head item (`sk = head`: generation, `at`, chunk counts) written last; chunks the new set no longer needs are deleted afterwards. A reader whose chunks do not all match the head's generation reads again and then gives null, so it never assembles a half-written set. Locally the copy is `.data/db/teldata.json`, written by rename. Never in the bucket.

A writing run does not write the private state as it goes: it records the pending saves and removals, the session guard and the live copy in order (`recordingPrivate` in `src/telemetryOutbox.ts`). With `TELEMETRY_PRIVATE_OUTBOX` (the workflow sets it to a file under `$RUNNER_TEMP`, outside the repository) it writes them there, and `pnpm --filter @gen/server telemetry:export:commit` (`scripts/telemetry-export-commit.ts`) applies them after the workflow pushed the files: it refuses an outbox whose cursor is not the committed `state.json`'s, applies in order (puts and deletes, so twice is safe) and deletes the file. Without it (local runs) the run applies them itself after the files. The session guard has its own storage pair, `getTelemetryGuard`/`putTelemetryGuard`: AWS `pk = telguard`, chunks `sk = chunk#<3 digits>` and a head `sk = state` written last (30-day ttl), locally `.data/db/telguard.json`. It used to sit in the pending store under the game-shaped id `sessionguard0`; a leftover guard state there is read once as the starting state, never as a game's entry, and deleted by the next writing run. A dry run keeps its guard copy in its folder's `pending/session-guard.json`.

`JobHost.playData()` (`src/playData.ts`) hands it to the pipeline: read from storage at most once per ten minutes per server instance, null on any failure. With `STORAGE=local` and no stored copy it reads `<repo>/telemetry/{lessons,calibration,index}.json`, so local development sees the committed files. The pipeline's switch is `PIPELINE_TELEMETRY=0`.

## Configuration

| Variable | Default | Meaning |
|---|---|---|
| `STORAGE` | `local` | `local` or `aws` |
| `PIPELINE` | `auto` | `real`, `fake` (fixture games, simulated progress) or `auto` (real when `@gen/pipeline` exports it, which it does) |
| `MAX_JOBS_PER_IP_PER_DAY` | 8 | |
| `MAX_REVISIONS_PER_IP_PER_DAY` | 12 | Revision requests one address may send per UTC day, across every game (stack parameter `MaxRevisionsPerIpPerDay`) |
| `DAILY_SPEND_CAP_USD` | 50 | |
| `CREATE_ACCESS_CODE` | unset | When set, creating a job needs it (`accessCode` in the body or `x-access-code` header) |
| `MAX_PROMPT_CHARS` | 600 | |
| `ALLOWED_ORIGIN` | empty | Comma-separated origins for the handler's CORS; empty disables it |
| `TRUST_FORWARDED_FOR` | true locally, false otherwise (the stack sets true) | Use `X-Forwarded-For` for the client IP |
| `SHOTS_WAIT_MS`, `SHOTS_POLL_MS` | 25000, 1000 | How long the visual check waits for client screenshots |
| `SHOTS_SLOW_WAIT_MS` | 90000 | Once the browser has posted `/shots/started`: how long, from the request, the check keeps waiting (defaults from `SHOTS_LIMITS` in `@gen/spec`) |
| `DATA_DIR`, `LIBRARY_DIR`, `PUBLIC_BASE_URL`, `PORT` | `.data/`, `library/`, `http://localhost:<PORT>`, 3000 | Local storage |
| `AWS_REGION`, `TABLE_NAME`, `BUCKET_NAME`, `CDN_BASE`, `WORKER_FUNCTION_NAME` | `us-east-2` | AWS storage and launcher (set by the stack) |
| `FAKE_PIPELINE_STEP_MS` | | Step delay of the fixture pipeline |
| `TELEMETRY` | on | `0` switches play telemetry off: the route answers `200 { stored: false, why: "off" }` and stores nothing, health stops reporting it |
| `TELEMETRY_MAX_BATCHES_PER_SENDER_PER_DAY` | 3000 | Telemetry batches one sender (daily IP hash) may send per UTC day |
| `TELEMETRY_MAX_BATCHES_PER_DAY` | 20000 | Telemetry batches stored per UTC day from everyone (429 beyond it) |
| `TELEMETRY_MAX_BATCHES_PER_GAME_PER_DAY` | 6000 | Telemetry batches per game per UTC day whatever the sender; beyond it `200 { stored: false, why: "game_cap" }` |
| `TELEMETRY_MAX_SESSIONS_PER_GAME_PER_DAY` | 300 | People's plays per game per UTC day whatever the sender; beyond it `game_cap` |
| `TELEMETRY_MAX_AUTO_SESSIONS_PER_GAME_PER_DAY` | 200 | The same for plays marked `auto` |
| `TELEMETRY_MAX_PROBE_SESSIONS_PER_GAME_PER_DAY` | 100 | The same for plays marked `probe` |
| `TELEMETRY_MAX_SESSIONS_PER_SENDER_PER_GAME_PER_DAY` | 20 | Plays recorded per sender per game per UTC day (a play is admitted by the first of its batches to arrive); later plays are answered `200 { stored: false, why: "session_cap" }`, and so are their later batches |
| `TELEMETRY_MAX_AUTO_SESSIONS_PER_SENDER_PER_GAME_PER_DAY` | 40 | The same for plays marked `auto`, on a separate counter |
| `TELEMETRY_MAX_PROBE_SESSIONS_PER_SENDER_PER_GAME_PER_DAY` | 50 | The same for plays marked `probe`, on a separate counter |
| `TELEMETRY_SALT` | unset | Optional deploy-time secret mixed into the sender hash's salt, on top of the random daily secret |
| `SUBQ_API_KEY` | unset | When set and not blank, the server offers the `savant` model choice (see below). Under the build workspace's proxy the placeholder `proxy-injected` is enough; the same rule holds with `PIPELINE=fake` |

The whole environment is also passed to the pipeline as `PipelineHost.env` (model ids, keys, caps; see [docs/PIPELINE.md](../../docs/PIPELINE.md)).

## Commands

```bash
pnpm --filter @gen/server typecheck
pnpm vitest run packages/server
PIPELINE=fake pnpm --filter @gen/server dev     # http://localhost:8787/api (sets ALLOWED_ORIGIN=* by default)
pnpm lambda:build                               # Lambda bundles; SKIP_SHARP=1 to skip installing sharp
```

## Gotchas

- `runJob` records failures on the job and never throws, so the asynchronous Lambda invoke is never retried into a second paid run (the stack also sets retries to 0).
- Starting a job is a conditional write from `questions` to `running`: only one caller gets the edit token. Answering a plan is a conditional write from `review`.
- Edit tokens are stored only as hashes; a token is returned when the job starts and to callers who present it.
- A running job with no update for 12 minutes is reported as failed.
- With `STORAGE=local` the library is read in place from `library/` and served at `/api/files/lib/`, and stored bundles at `/api/files/games/...`, so no CDN is needed.
- `src/lambda/api.ts` uses the Lambda's source IP as the client IP unless `TRUST_FORWARDED_FOR` is set; behind Vercel's proxy it must be set, or every user shares one IP's daily limit.
