# @gen/server

The HTTP API, the job runner and storage. `handleApi(request)` is a framework-agnostic handler on web-standard `Request` and `Response`; the same code runs inside Next.js locally, in the API Lambda, and in a small Node dev server.

## Entry points

- `@gen/server` (`src/index.ts`): `handleApi`, `createApiHandler`, `createDeps`, `loadConfig`, `runJob`, `LocalStorage`, `fakePipeline`, `selectPipeline`, and the storage types.
- `src/lambda/api.ts`, `src/lambda/worker.ts`: Lambda handlers, bundled by `scripts/build-lambda.mjs` into `dist/lambda/<name>/index.mjs`.
- `scripts/dev-server.ts`: the API alone on `node:http`.

| File | Does |
|---|---|
| `handler.ts` | Routes: `GET /api/health`, `POST /api/jobs`, `GET /api/jobs/:id`, `POST /api/jobs/:id/start` (alias `/answers`), `POST /api/jobs/:id/shots`, `GET /api/games`, `GET /api/games/:id`, `POST /api/games/:id/publish`, and `GET /api/files/<key>` with local storage |
| `config.ts` | Every setting, read from the environment once |
| `guards.ts` | Access code, daily spend cap, per-IP daily limit |
| `mature.ts` | Mature themes on jobs: stored unconfirmed at intake, confirmed (with the time) at start only when themes exist |
| `jobs/host.ts` | `JobHost`, the `PipelineHost` for one job: progress, cost, per-game assets, screenshot hand-off |
| `jobs/run.ts` | `runJob`: runs the pipeline, writes the draft bundle and game record; never throws |
| `jobs/launcher.ts` | In-process launcher (local) or async Lambda invoke (AWS) |
| `pipeline/` | The only import of `@gen/pipeline`, plus the fixture pipeline |
| `storage/` | `LocalStorage` (files under `.data/`) and `AwsStorage` (DynamoDB single table and S3) |

## Mature content

Intake's mature themes are stored as `job.mature = { themes, confirmed: false }`. `POST /api/jobs/:id/start` takes `mature: true` (the creator's 18+ checkbox): it is honoured only when the job has themes, and then the job records `confirmed: true` and `confirmedAt`, and the pipeline gets `PipelineInput.mature`. On a job without themes it is ignored; a value that is not a boolean is a 400. No birth date or other personal detail is collected. The game record carries `mature` and `themes` when the game was made with the confirmation, for the play page's content notice and the gallery's Mature tag; published mature games are listed like any other. The fake pipeline reports themes for a few obvious words (gun, police, crime, drugs, gore, swearing).

## Configuration

| Variable | Default | Meaning |
|---|---|---|
| `STORAGE` | `local` | `local` or `aws` |
| `PIPELINE` | `auto` | `real`, `fake` (fixture games, simulated progress) or `auto` (real when `@gen/pipeline` exports it, which it does) |
| `MAX_JOBS_PER_IP_PER_DAY` | 8 | |
| `DAILY_SPEND_CAP_USD` | 20 | |
| `CREATE_ACCESS_CODE` | unset | When set, creating a job needs it (`accessCode` in the body or `x-access-code` header) |
| `MAX_PROMPT_CHARS` | 600 | |
| `ALLOWED_ORIGIN` | empty | Comma-separated origins for the handler's CORS; empty disables it |
| `TRUST_FORWARDED_FOR` | true locally, false otherwise (the stack sets true) | Use `X-Forwarded-For` for the client IP |
| `SHOTS_WAIT_MS`, `SHOTS_POLL_MS` | 25000, 1000 | How long the visual check waits for client screenshots |
| `DATA_DIR`, `LIBRARY_DIR`, `PUBLIC_BASE_URL`, `PORT` | `.data/`, `library/`, `http://localhost:<PORT>`, 3000 | Local storage |
| `AWS_REGION`, `TABLE_NAME`, `BUCKET_NAME`, `CDN_BASE`, `WORKER_FUNCTION_NAME` | `us-east-2` | AWS storage and launcher (set by the stack) |
| `FAKE_PIPELINE_STEP_MS` | | Step delay of the fixture pipeline |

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
- Starting a job is a conditional write from `questions` to `running`: only one caller gets the edit token.
- Edit tokens are stored only as hashes; a token is returned when the job starts and to callers who present it.
- A running job with no update for 12 minutes is reported as failed.
- With `STORAGE=local` the library is read in place from `library/` and served at `/api/files/lib/`, and stored bundles at `/api/files/games/...`, so no CDN is needed.
- `src/lambda/api.ts` uses the Lambda's source IP as the client IP unless `TRUST_FORWARDED_FOR` is set; behind Vercel's proxy it must be set, or every user shares one IP's daily limit.
