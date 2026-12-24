# @gen/server

<!-- paths: packages/server/src -->

The HTTP API, the job runner and storage. `handleApi(request)` is a framework-agnostic handler on web-standard `Request` and `Response`: the same code runs inside Next.js locally, in the API Lambda and in a small Node dev server.

## Entry points

- `@gen/server` (`src/index.ts`): `handleApi`, `createApiHandler`, `createDeps`, `loadConfig`, `runJob`, `LocalStorage`, `fakePipeline`, `selectPipeline`.
- `lambda/api.ts`, `lambda/worker.ts`: the Lambda handlers, bundled by `packages/server/scripts/build-lambda.mjs`.
- `packages/server/scripts/dev-server.ts`: the API alone.

| File | Does |
|---|---|
| `handler.ts` | Routes |
| `config.ts` | Every setting, read from the environment once |
| `guards.ts` | Access code, daily spend cap, per-address daily limit |
| `validate.ts` | Request bodies: answers by question kind, notes, controls |
| `models.ts` | The job's model choice and the pipeline environment for it |
| `mature.ts` | Mature themes on a job: stored unconfirmed at intake, confirmed at start only when themes exist |
| `jobs/run.ts` | `runJob`: the plan phase or the pipeline, then publish. Never throws |
| `jobs/host.ts` | `JobHost`, the `PipelineHost` of one job: progress, cost, per-game assets, screenshots, references, play data |
| `jobs/record.ts` | The operator-only build record of a job |
| `jobs/revise.ts`, `revise/` | The revision job, its lock, its counters and the one way it ends |
| `controls/save.ts` | Saving a creator's controls as the next version |
| `publish.ts` | `publishVersion`: the one function that makes the next published version of a game |
| `references.ts` | Reference cards: loading, lazy back-fill, upkeep |
| `republish.ts` | Re-verifying a stored game for a republish |
| `variants/` | Publishing a built variant set as separate games with fixed ids (`publishVariants`), taking one down (`unpublishVariants`), the list for the site, the thumbnail badge |
| `telemetry.ts`, `playData.ts`, `playRoutes.ts`, `telemetryDocs.ts`, `telemetryProbe.ts`, the `telemetryExport` files | The play-data route, the live copy the pipeline reads, the owner's private play-data routes, the probe play, the export ([docs/TELEMETRY.md](../../docs/TELEMETRY.md)) |
| `pipeline/` | The only import of `@gen/pipeline`, and the fixture pipeline |
| `storage/` | `LocalStorage` (files under the data folder) and `AwsStorage` (one table and one bucket) |

## Routes

| Route | Does |
|---|---|
| `GET /api/health` | `ok`, storage, pipeline mode, whether an access code is set, the model choices, whether play data is on, and how many play-data batches were stored, repeated and refused today and yesterday (`telemetryCounts`) |
| `POST /api/jobs` | Intake inside the request. Answers with the design sheet's questions, or a refusal |
| `GET /api/jobs/:id` | Status, stages, cost, the plan, the result. A job with no update for `STALE_JOB_MS` reads as failed; that time must stay above the worker's timeout in `infra/stack.yaml` |
| `POST /api/jobs/:id/start` | Answers, notes, `mature`, `review`, `controls`. Returns the edit token, once |
| `POST /api/jobs/:id/approve` | Builds the reviewed plan, or revises it from a change request |
| `POST /api/jobs/:id/shots`, `/shots/started` | Screenshots from the creator's browser for the visual check |
| `GET /api/games`, `GET /api/games/:id` | The published games, newest first, in pages (`limit`, `before`; `variants=0` leaves variant games out, which is what the gallery asks for), and one game. With the edit token, also its revisions |
| `POST /api/games/:id/revise` | A creator's change in their own words |
| `POST /api/games/:id/controls` | A creator's bindings as the game's own. The token is read from the `x-edit-token` header only |
| `POST /api/games/:id/publish` | Publishes an old private draft |
| `GET /api/variants` | The published variant sets, each with its games in order |
| `POST /api/games/:id/feedback`, `GET /api/feedback` | A player's stars and text; the private list |
| `POST /api/telemetry` | One batch of anonymous play data. `204` stored, `200 { stored: false, why }` refused for a reason in `TELEMETRY_REFUSALS` |
| `GET /api/play-data`, `GET /api/play-data/:id` | The owner's private play data: every game with plays, and one game's summary, traces and brief (the feedback key) |

Job status is one of `questions`, `running`, `needs_shots`, `review`, `done`, `failed`. Types are in `packages/spec/src/api.ts`.

## Storage

| What | Bucket key (public through the CDN) |
|---|---|
| A published version | `games/<id>/v<n>/bundle.json` and `assets.json`, written once |
| A draft | `games/<id>/draft/<hash>/`, content-addressed |
| Per-game images | `games/<id>/a/<hash>-<name>` |
| The library | `lib/` |

| What | Table partition (private) |
|---|---|
| Jobs, games | `job#<id>`, `game#<id>`; published games are listed through the index |
| Counters | `ctr#<name>` |
| Build records | `build#<job id>` |
| Screenshots | `shots#<job id>` |
| Reference cards | `refs` |
| Feedback | `feedback` |
| Play data | Raw batches by day, the pending store, the session guard, the live copy |

**Everything in the bucket is public.** Anything private (build records, raw play data, feedback) lives in the table. A table item holds at most 400 KB, so a build record (`RECORD_MAX_BYTES`), a screenshot (`SHOT_LIMITS`) and a chunk of play data (`PLAY_DATA_CHUNK`) are each capped under it. Locally the same split holds: only the data folder's `files/` and the library are served.

## Invariants

- **`runJob` never throws.** It records a failure on the job, so the asynchronous invoke is never retried into a second paid run.
- **Starting a job is a conditional write** from `questions` to `running`: only one caller gets the edit token. Edit tokens are stored only as hashes.
- **One publish function.** A version number is claimed with a conditional write, and only the claimant writes that version's files. Any ending but a proved new version leaves the published game untouched.
- **Mature confirmation** is honoured only when the job has themes. No birth date or other personal detail is stored.
- **A set of controls with issues is refused** before a job starts. A controls save changes only `spec.controls`, makes no model call and uses none of the three edits.
- **Revisions.** Limits are `REVISION_LIMITS` in `packages/spec/src/revision.ts` and `MAX_REVISIONS_PER_IP_PER_DAY`. The count lives in atomic counters, never on the game record. Only a published edit uses one of the three; `endRevisionJob` is the one way a revision job ends, and gives the edit and the lock back. A request is refused while another revision of the game runs. Counter names: [docs/OPERATIONS.md](../../docs/OPERATIONS.md#revisions).
- **The model choice is fixed at creation.** `savant` is offered only when the server holds a SubQ key; a choice the server does not offer runs on the default.
- **Play data**: nothing about the sender is stored with a batch, batch content is never logged, and a draft's play is not stored.
- **A republish never ships a harder number** and keeps the simulation version a game holds unless asked by name.
- **A variant is a comparison copy.** A game with `variant` on its record gets no reference card and no edit token, and is left out of `"republish": "all"`, the drafts back-fill and what the play-data export pools across games. Publishing refuses a built file that no longer matches its set.
- Behind a proxy `TRUST_FORWARDED_FOR` must be set, or every user shares one address's daily limit.

## Configuration

`config.ts` reads everything once. Defaults are there; the live values are stack parameters ([docs/OPERATIONS.md](../../docs/OPERATIONS.md#secrets-and-settings)).

| Variable | Meaning |
|---|---|
| `STORAGE` | `local` or `aws` |
| `PIPELINE` | `real`, `fake` (fixture games, no model calls) or `auto` |
| `CREATE_ACCESS_CODE` | When set, creating a job needs it |
| `MAX_JOBS_PER_IP_PER_DAY`, `MAX_REVISIONS_PER_IP_PER_DAY`, `DAILY_SPEND_CAP_USD`, `MAX_PROMPT_CHARS` | The guards |
| `ALLOWED_ORIGIN`, `TRUST_FORWARDED_FOR` | CORS and the client address |
| `REVISIONS`, `TELEMETRY` | `0` switches editing, or play data, off |
| `FEEDBACK_KEY` | The key of the private feedback list; the access code when unset |
| `SUBQ_API_KEY` | When set, the `savant` model choice is offered |
| `DATA_DIR`, `LIBRARY_DIR`, `PUBLIC_BASE_URL`, `PORT` | Local storage |
| `TABLE_NAME`, `BUCKET_NAME`, `CDN_BASE`, `WORKER_FUNCTION_NAME` | AWS storage and the launcher, set by the stack |

The whole environment is also passed to the pipeline as its host's `env` ([docs/PIPELINE.md](../../docs/PIPELINE.md#models-and-environment)).

## Commands

```bash
pnpm --filter @gen/server typecheck
pnpm vitest run packages/server
PIPELINE=fake pnpm --filter @gen/server dev     # the API on :8787
pnpm lambda:build                               # Lambda bundles
STORAGE=local pnpm --filter @gen/server telemetry:export
pnpm --filter @gen/server telemetry:probe send --base <site> --ledger <file>   # a marked play through the site
pnpm --filter @gen/server telemetry:probe check --dir <telemetry folder>       # fails when an earlier probe never arrived
pnpm --filter @gen/server exec tsx scripts/republish.ts <game id> [--apply] [--sim]
pnpm --filter @gen/server variants publish <set> [--apply]                     # also unpublish <set>; without --apply it only says what it would do
```

With `STORAGE=local` the library is read in place and served at `/api/files/lib/`, so no CDN is needed.
