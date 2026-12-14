# @gen/server

The HTTP API, the job runner and storage. `handleApi(request)` is a framework-agnostic handler on web-standard `Request` and `Response`; the same code runs inside Next.js locally, in the API Lambda, and in a small Node dev server.

## Entry points

- `@gen/server` (`src/index.ts`): `handleApi`, `createApiHandler`, `createDeps`, `loadConfig`, `runJob`, `LocalStorage`, `fakePipeline`, `selectPipeline`, and the storage types.
- `src/lambda/api.ts`, `src/lambda/worker.ts`: Lambda handlers, bundled by `scripts/build-lambda.mjs` into `dist/lambda/<name>/index.mjs`.
- `scripts/dev-server.ts`: the API alone on `node:http`.

| File | Does |
|---|---|
| `handler.ts` | Routes: `GET /api/health`, `POST /api/jobs`, `GET /api/jobs/:id`, `POST /api/jobs/:id/start` (alias `/answers`), `POST /api/jobs/:id/approve`, `POST /api/jobs/:id/shots`, `POST /api/jobs/:id/shots/started`, `GET /api/games`, `GET /api/games/:id`, `POST /api/games/:id/revise`, `POST /api/games/:id/publish` (only for drafts made before automatic publishing), `POST /api/games/:id/controls`, and `GET /api/files/<key>` with local storage |
| `config.ts` | Every setting, read from the environment once |
| `models.ts` | The job's model choice: which choice a new job really gets, and the `PipelineHost.env` for it |
| `guards.ts` | Access code, daily spend cap, per-IP daily limit |
| `mature.ts` | Mature themes on jobs: stored unconfirmed at intake, confirmed (with the time) at start only when themes exist |
| `jobs/host.ts` | `JobHost`, the `PipelineHost` for one job: progress, cost, per-game assets, screenshot hand-off |
| `publish.ts` | `publishVersion`: the one function that turns a finished bundle into the next published version of a game (versioned copy, record, gallery listing, reference card) |
| `jobs/run.ts` | `runJob`: runs the plan phase (stops in `review`) or the pipeline, publishes the finished game with `publishVersion`, stores what it reused from similar games as `job.reuse`, and stores the pipeline's list of what the build cut or simplified as `job.changes` when it has one; never throws |
| `jobs/revise.ts` | `runRevisionJob`: runs `pipeline.runRevision` for a revision job, publishes a proved result through `publishVersion` onto the version it started from, and counts the edit (published, unproven, unchanged) in the history; only a published result changes the game's version or files; never throws |
| `revise/lock.ts` | The per-game revision lock, a time-bucketed atomic counter |
| `revise/active.ts` | `activeRevision(deps, game)`: the revision job running on a game, or null after clearing a `revisingJobId` whose job is gone, ended or stale (`STALE_JOB_MS`, shared with `GET /api/jobs/:id`); for any route that refuses changes while a revision runs |
| `jobs/launcher.ts` | In-process launcher (local) or async Lambda invoke (AWS) |
| `pipeline/` | The only import of `@gen/pipeline`, plus the fixture pipeline |
| `storage/` | `LocalStorage` (files under `.data/`) and `AwsStorage` (DynamoDB single table and S3) |

## Mature content

Intake's mature themes are stored as `job.mature = { themes, confirmed: false }`. `POST /api/jobs/:id/start` takes `mature: true` (the creator's 18+ checkbox): it is honoured only when the job has themes, and then the job records `confirmed: true` and `confirmedAt`, and the pipeline gets `PipelineInput.mature`. On a job without themes it is ignored; a value that is not a boolean is a 400. No birth date or other personal detail is collected. The game record carries `mature` and `themes` when the game was made with the confirmation, for the play page's content notice and the gallery's Mature tag; published mature games are listed like any other. The fake pipeline reports themes for a few obvious words (gun, police, crime, drugs, gore, swearing).

## Design sheet and plan review

`POST /api/jobs` stores intake's notice (`IntakeOutput.notice`, for an idea the engine cannot make yet, such as tower defense) as `job.notice`, so the design sheet shows it before anything is built.

The design sheet (docs/FLESHOUT.md, O1) is the job's `questions`, written by intake: each has a `kind` (`one`, `many`, `text`), a `group`, a one-line `help` and, for the ones under "More options", `advanced`. `parseAnswers` validates by kind: one takes an option id, many takes option ids joined with commas (each an option, at most `max`, stored in option order; `""` means none), text takes trimmed text of at most `max` characters. Missing answers take the default.

`POST /api/jobs/:id/start` also takes `notes` (the creator's free text, at most `PLAN_LIMITS.notesChars`; the answer to the sheet's text question counts the same) and `review`. A note is checked with the pipeline's `checkNotes` before the job starts: a refusal is a `422` with code `refused` and the reason, and the job stays in `questions`; mature themes it finds join `job.mature.themes`, confirmed only when the creator ticked the 18+ box. The note is stored once, as `job.notes`, and passed as `PipelineInput.notes`.

`POST /api/jobs/:id/start` also takes `controls` (`StartJobRequest.controls`, the bindings set on the design sheet; docs/feedback/streams/d-controls.md). `parseStartControls` in `validate.ts` checks it against the action table for the kind the answers lead to (`controlKindOfAnswers` in `@gen/spec`, which the sheet uses too): a set with an issue is a `400` with the issue in plain words ("Jump and Talk and use are both on E."), before the note's check, so it costs nothing. The server cannot read a genre's fixed view, so a regional set is accepted when it is clean for the side or the top view. It is stored on the job record only (`StoredJob.controls`, never in the public job) and passed as `PipelineInput.controls` to the plan phase and the build, so a plan review keeps it. The fixture pipeline fits it to the fixture's kind and writes `spec.controls`, as the real pipeline does.

`POST /api/games/:id/controls` (`SaveControlsRequest`: `editToken`, `controls`) makes the creator's bindings the game's own: the same token checks and errors as publishing, then `controls/save.ts` loads the newest bundle (the published version's, else the draft), checks the controls against the game's kind with `parseControls` (an empty object removes `spec.controls`), and writes a bundle whose only difference is `spec.controls`. A published game gets it as its next version through `publishVersion` (`publish.ts`, the one publish function; a contended publish is a `409`); an unpublished draft is rewritten and stays unpublished. It returns `{ game }`, makes no model call, spends nothing and is not one of the game's revisions.

With `review: true` the worker runs `runPlan` (phase `plan`), stores `job.plan` and the opaque plan state, and the job waits in status `review`. `POST /api/jobs/:id/approve` needs the edit token returned by start. Without `changes` it builds the plan (`PipelineInput.plan = { state }`). With `changes` (at most `PLAN_LIMITS.changesChars`, checked with `checkNotes` like the note, at most `PLAN_LIMITS.rounds` revisions, then `409`) the worker revises the plan and the job comes back to `review` with `planRound` one higher. A change the plan phase refuses, or a revision that fails, keeps the plan shown and sets `planNote`; it does not use up a round. If the very first plan cannot be written, the game is built without one. A job in `review` is never reported stale. The spend cap applies to start and approve; the fake pipeline has stand-ins for both (`fakeRunPlan`, `fakeCheckNotes`: "refuse" in a note or change is refused by the check, "veto" in a change by the plan phase).

## Revising a game

`POST /api/games/:id/revise { editToken, prompt }` (docs/feedback/streams/e-revise.md; types in `@gen/spec` `revision.ts`) changes a finished game. Checks, in order: `404` no game; `401` no token (body `editToken`, header `x-edit-token` or `?editToken=`); `403` wrong token; `400` an empty or too long request (`REVISION_LIMITS.promptChars`); `409 revision_limit` when the game has used its `REVISION_LIMITS.perGame` edits; `409 revision_running` when `activeRevision` finds a revision running (a stale `revisingJobId` is cleared here); `429 rate_limited` after `REVISION_LIMITS.attemptsPerDay` requests for this game today (counter `revtry#<gameId>#<day>`, every request that reaches the content check counts, whatever its outcome); `503 budget_exhausted` over the daily spend cap; `409 revision_running` when another revision of this game holds the lock; `422 refused` when `checkNotes` refuses the request (its cost is charged, the attempt counts, no edit is used). Then a job is written (`status: "running"`, `revision: { gameId, n }`, the game's edit-token hash and its creating job's model choice, the revision stage list) and the worker launched. The answer is `{ job, game }`, the game with `revisions`.

The lock (`revise/lock.ts`) is `revlock#<gameId>#<floor(now / 20 min)>`: a request adds 1 and holds it when the result is 1 and the previous bucket is 0, otherwise takes its 1 back. The job stores the bucket (`revisionLock`, server-only) and the worker gives it back when the job ends; a lock left by a dead worker stops mattering after at most two buckets. The hard limit is in the worker: it publishes, or counts an unpublished attempt, only when the game's `revisions.used` is still `n - 1`, so even a leaked lock cannot make a fourth counted edit.

`runJob` hands a job with `revision` to `runRevisionJob` (ordinary jobs run exactly as before). It loads the game's current bundle (`draftKey`) and keeps the version it read, calls `runRevision` with a `JobHost` that takes no screenshots, and on `published` calls `publishVersion` (reason `revised`, `expectedVersion` the version it read, the game's mature tag kept; a `contended` publish is retried once, a `stale` one is not) and then writes `revisions` (`used`, `history` of `{ n, at, prompt, version, changes, areas, outcome?, reason? }`, changes capped to `REVISION_LIMITS.changeLines` lines of `changeChars`). A game still unpublished (a draft from before automatic publishing) stays private: `publishVersion` decides that and replaces the draft in place. When the game moved on while the job ran (another publish or a controls save), the result is dropped: outcome `failed`, `REVISION_SUPERSEDED`, nothing counted. Counting (design-review-1 ruling 17, `revisionCounts` in `@gen/spec`): `published`, `unproven` and `unchanged` use one of the three edits; for `unproven` and `unchanged` the worker writes only the history entry (the outcome, the reason, the game's unchanged version), conditional on `used` still being `n - 1`. `failed` (a throw, a lost race, a dead worker) is refunded, and `unsupported` and `refused` count nothing. Every outcome but `published` ends the job `failed` with a plain `error`, `revision.outcome` and `revision.suggestions`, and leaves the game's version and files untouched. The game's `revisingJobId` (server-only) is reported as `revisions.activeJobId` while that job runs, and cleared when it ends or is found dead. `publishVersion` carries `revisions` and `revisingJobId` across every publish, so a controls save does not reset the count.

`GET /api/games/:id` adds `revisions: { used, limit, history, activeJobId? }` only when the request presents the game's edit token; otherwise the record is exactly as before. The fixture pipeline's `fakeRunRevision` reads hooks in the request: "impossible" (unsupported, with suggestions), "unproven", "nothing" (unchanged), "explode" (throws); anything else publishes the game with " (edit <n>)" on its tagline.

## Model choice

`CreateJobRequest.model` picks the text models of a game (`MODEL_CHOICES` in `@gen/spec`: `default` or `savant`, SubQ Savant). The server offers `savant` only when it holds a SubQ key (`SUBQ_API_KEY` non-empty, read once into `config.models`), and then `GET /api/health` reports `models: ["savant"]`; without a key the field is absent.

`POST /api/jobs` validates `model`: absent or `null` is the default, anything that is not one of `MODEL_CHOICES` is a `400`. A known choice the server does not offer is ignored and the job runs on the default. `job.model` is stored, and returned on every read, only when the job really runs on Savant; `"default"` is never stored. The choice is fixed at creation: `jobEnv` in `models.ts` derives each phase's `PipelineHost.env` from the stored job, adding `MODEL_PRESET: "savant"` for a Savant job and passing the server's environment unchanged for any other. Intake, the note and change-request checks (`intakeHost`), and the plan and build (`JobHost`, also in the worker Lambda, which loads the job from storage) all use it. Savant jobs count against the per-IP limit and the daily spend cap like any other. The fixture pipeline shows the preset it was given (`(preset savant)` in the intake summary, the plan's stage note and the build's reveal note), so the web flow can be walked without model calls (`PIPELINE=fake SUBQ_API_KEY=x`).

## Configuration

| Variable | Default | Meaning |
|---|---|---|
| `STORAGE` | `local` | `local` or `aws` |
| `PIPELINE` | `auto` | `real`, `fake` (fixture games, simulated progress) or `auto` (real when `@gen/pipeline` exports it, which it does) |
| `MAX_JOBS_PER_IP_PER_DAY` | 8 | |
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
