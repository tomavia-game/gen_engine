# Operations

How gen_engine is deployed, configured, watched and rolled back. The non-secret identifiers of the live deployment (API URL, CDN domain, bucket, table, function names) are in [`infra/outputs.json`](../infra/outputs.json), rewritten by every AWS deploy. The infrastructure reference, including the deploy user's IAM policy and tear-down steps, is [`infra/README.md`](../infra/README.md).

## What runs where

| Piece | Where | Defined in |
|---|---|---|
| Web app (Next.js) | Vercel project `gen-engine`, root directory `apps/web`, production alias `gen-engine-ten.vercel.app` | `apps/web`, `scripts/deploy-vercel.sh` |
| API | AWS Lambda with a public function URL (1 GB, 30 s), Node 22, x86_64 | `infra/stack.yaml` `ApiFunction` |
| Worker | AWS Lambda invoked asynchronously per job (3008 MB, 900 s, no retries) | `WorkerFunction` |
| Database | DynamoDB, one on-demand table, TTL attribute `ttl`, index `gsi1` for published games, partition `pk="refs"` for reference cards | `Table` |
| Files | S3 bucket (private) behind CloudFront with origin access control | `Bucket`, `Distribution` |
| Logs | CloudWatch log groups `/gen-engine/<stack>/api` and `/gen-engine/<stack>/worker`, 14-day retention | `LogRetentionDays` |

Everything is in `us-east-2`. The AWS account is under an organization policy that denies CloudFormation, DynamoDB and Lambda in every other region tested; the `verify-secrets` workflow reports which regions are usable.

## Workflows

| Workflow | Runs on | Does |
|---|---|---|
| `ci.yml` | every push and pull request, except pushes to the stream branches of the feedback round (`claude/dazzling-turing-xmvez6-*`, see [FEEDBACK.md](FEEDBACK.md)) | `pnpm install --frozen-lockfile`, `pnpm typecheck`, `pnpm test`, then bundles the Lambdas without `sharp` |
| `deploy-aws.yml` | push to `main` touching `packages/`, `infra/` (except `outputs.json` and `README.md`), `library/` or the workflow; manual dispatch; called by `deploy-request.yml` | builds the Lambda bundles on Linux x64, runs `infra/deploy.sh`, prints the outputs, whether the optional SubQ key is present and the live `/api/health` (with its model choices) as annotations, commits `infra/outputs.json` back with `[skip ci]` |
| `deploy-request.yml` | push to `v1` that changes `infra/deploy-request` | calls `deploy-aws.yml` for the current `v1` commit (history: `v1` is no longer deployed; on `main` a change to `infra/deploy-request` starts `deploy-aws.yml` directly, because the file is under `infra/`) |
| `pipeline-smoke.yml` | push to one of the branches listed in the workflow (`openworld`, `reliability`, `fixing_text-pipeline`, `v1-pipeline`, and the feedback round's branches `claude/dazzling-turing-xmvez6*`) that changes `packages/pipeline/smoke-request`; manual dispatch | runs the real pipeline with Claude for each prompt and commits results back to the branch (see [PIPELINE.md](PIPELINE.md)), but only when the request file names that branch (`@branch <branch name>`); on any other branch it runs nothing, so a request that arrives with a merge costs nothing. To run it from a new topic branch, add the branch to the workflow's list on that branch |
| `ops-request.yml` | push to `v1` or `main` that changes `infra/ops-request.json` | deletes the games listed in that file from the table and the bucket |
| `logs-request.yml` | push to `main` or a branch of the feedback round that changes `.github/ops/logs-request.json` | prints the requested lines of the live worker or API log into the run's log (read-only; account ids and anything shaped like a key are masked) |
| `telemetry-export.yml` | every day at 05:17 UTC; manual dispatch; push to `main` (or the feedback round's integration and telemetry branches) that changes `telemetry/export-request` | reads the raw play events after the cursor in `telemetry/state.json` from the table, folds them into the aggregate files under `telemetry/` and commits them with `[skip ci]`; no commit when nothing is new (see "Play telemetry") |
| `verify-secrets.yml` | push to `v1` or `main` that changes the workflow; manual dispatch | checks the four secrets exist and work, the optional SubQ key when it is set, and which regions allow the stack's services, without printing them |

`main` is the deployed branch. `v1` is the branch the first version was built on and is kept as history.

## Secrets and variables

Repository secrets (Settings, Secrets and variables, Actions): `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY` (the deploy user, policy in `infra/deploy-policy.json`), `ANTHROPIC_API_KEY`, `OPENAI_API_KEY`, and optionally `SUBQ_API_KEY` (see "SubQ Savant" below). The model keys are passed to the stack as `NoEcho` parameters and end up as Lambda environment variables, encrypted at rest but readable by anyone with `lambda:GetFunctionConfiguration`.

### SubQ Savant (optional)

`SUBQ_API_KEY` is the key for SubQ Savant, a small low-cost model on an OpenAI-compatible API (`api.subq.ai`). With it the site offers a model switch: `GET /api/health` lists `"models": ["savant"]`, the create form shows the switch, and a game made with it (`POST /api/jobs` with `"model": "savant"`, stored as `job.model`) runs every text stage of intake, the note and change checks, the plan and the build on Savant (`MODEL_PRESET=savant` for that job only). Images and moderation still use OpenAI, so `OPENAI_API_KEY` is needed either way. Savant jobs count against the per-IP limit and the daily spend cap like any other.

- **Switch on:** add the repository secret `SUBQ_API_KEY` and deploy (a dated line in `infra/deploy-request`). **Switch off:** delete the secret and deploy; the workflow then clears the stored key (`SUBQ_OFF=1`). A deploy without the secret never fails.
- **Check:** the deploy run's annotations say whether the key was present ("SubQ key", "SubQ Savant") and what the live API offers ("Live model choices"). By hand: `curl -s "$(jq -r .apiUrl infra/outputs.json)api/health" | jq .models` prints `["savant"]` when it is on and `null` when it is off. `verify-secrets.yml` lists SubQ's models with the key, reported as absent, or as an error when the key is rejected.
- **Smoke runs:** `pipeline-smoke.yml` passes the secret through, so `@env MODEL_PRESET=savant` in `packages/pipeline/smoke-request` runs the prompts after it on Savant.
- **Speed.** Savant's speed moves from day to day (140 output tokens a second when its profile was tuned on 2026-12-03, 45 to 55 on 2026-12-14), and a Savant job adapts to it without an operator: it measures its pace from its own calls, stretches what is left of its call caps and deadline up to the worker's 900 s wall, keeps fewer calls open when slow (6 down to 2), makes an open world as a regional game when the open world would not finish in time (the creator sees a progress note and a line under "What we changed"), and fails at once with a plain message when not even a regional game would finish (docs/PIPELINE.md, "Provider specifics"). On a slow day a regional game takes 8 to 13 minutes.
- **What the worker log shows** for a Savant job: `[models] subq pace=55 tok/s scale=2.5 open=3 plan=regional (open world would need ~1270 s, 810 s left)` before the brief (`(assumed)` after the pace when nothing was measured yet: intake's 24 s call usually times out on a slow day), `[models] subq pace=... after the brief: scale=... deadline=... s, regional needs ~... s more, ... s left` after it, and `[models] call failed: provider=subq ... error=timeout|HTTP 429|...` for each failed call. A timeout reads "with no reply text (still thinking)" when the call thought past its cap and "the reply stopped for N s while writing" when the stream went quiet. `plan=fail` means the job stopped early with "The writing model is running too slowly right now to finish a game in time".
- **Knobs**, read from the function's environment on Savant jobs only: `SUBQ_CALL_SCALE` and `SUBQ_DEADLINE_SCALE` (1 to 8) fix a scale and override the measured one; `SUBQ_MAX_OPEN` caps the calls one job keeps open (useful when several Savant jobs or an eval share the account); `PIPELINE_WALL_MS` restates the worker's wall if its timeout changes. The stack does not set any of them today (infra/stack.yaml); setting one on the live function by hand lasts only until the next deploy.

Vercel holds no secrets. Its only project variable is `NEXT_PUBLIC_SITE_URL` (used for absolute share-image URLs). The API and CDN URLs come from `infra/outputs.json` at build time.

## Limits and spend caps

| Limit | Stack parameter | Default | Enforced by |
|---|---|---|---|
| Games one client IP may start per UTC day | `MaxJobsPerIpPerDay` | 8 | API, per-IP counter (429 when exceeded) |
| Global model spend per UTC day | `DailySpendCapUsd` | $50 | API refuses new jobs and starts with 503 once reached; running jobs finish |
| Images per game (title card included) | `MaxImagesPerGame` | 6 | pipeline |
| Spend per game before new images stop | `MaxUsdPerGame` | $4 | pipeline (images only; text stages still run) |
| Prompt length | `MaxPromptChars` | 600 | API |
| Revisions of one game | none (`REVISION_LIMITS` in `@gen/spec`) | 3 published, 8 requests per game per UTC day, 400 characters | API (`409 revision_limit`, `429`); a revision job counts toward the daily spend cap like a new game (503 when reached) but takes no per-IP slot and needs no access code (the edit token stands for the creator) |
| Access code to create jobs | `CreateAccessCode` | set by the deploy workflow | API: `POST /api/jobs` answers 401 without it (body `accessCode` or header `x-access-code`; letter case and surrounding spaces are ignored). `GET /api/health` reports `accessCode: true`, and the create form then shows an "Access code" field and remembers the code in the browser |
| CORS origin for the function URL | `AllowedOrigin` | `*` | the function URL's CORS configuration (the handler's own CORS is left off on AWS to avoid duplicate headers) |
| Trust `X-Forwarded-For` for the client IP | `TrustForwardedFor` | `true` | API (needed behind the Vercel proxy; spoofable by direct callers) |
| Pipeline | `PipelineMode` | `real` | `real`, `fake` (fixture games, no model spend) or `auto` |
| Open worlds | `OpenWorlds` | `1` | pipeline; `0` makes open-world requests regional games |
| Model ids | `ModelSmall`, `ModelMid`, `ModelTop`, `ModelImage`, `ModelImageFast` | Haiku 5.5, Sonnet 5.5, Opus 5.5, `gpt-image-2.6-sunburst`, `gpt-image-2.6-flare` | pipeline |

**How to change them.** `infra/deploy.sh` maps environment variables to parameters (`DAILY_SPEND_CAP_USD` to `DailySpendCapUsd` and so on; the full list is at the top of the script) and leaves any unset parameter at its current stack value. In CI, five can be set as repository *variables* (not secrets) and take effect on the next deploy: `ALLOWED_ORIGIN`, `DAILY_SPEND_CAP_USD`, `MAX_JOBS_PER_IP_PER_DAY`, `PIPELINE_MODE`, `OPEN_WORLDS`. The access code comes from the repository secret `CREATE_ACCESS_CODE` when one is set, else from the default written in the same step of `deploy-aws.yml`; to change it, set the secret (or edit the default) and redeploy. To keep the code out of the repository, set the secret and delete the default. To switch the code off, deploy once with `CreateAccessCode` set to an empty string by hand (an empty value from CI keeps the stack's current value). Changing any other parameter from CI (model ids, the image caps) needs a matching `env:` line added to the "Deploy stack and sync library" step of `deploy-aws.yml`, or a manual `infra/deploy.sh` run with AWS credentials.

## Deploying

**AWS from `main`.** A push to `main` that touches `packages/`, `infra/` or `library/` deploys by itself. To redeploy the current commit without such a change, append a dated line to `infra/deploy-request` saying why, commit, and push to `main`. Then watch the run:

```bash
gh api "repos/{owner}/{repo}/actions/runs?branch=main&per_page=5" \
  --jq '.workflow_runs[] | [.name, .head_sha[0:7], .status, .conclusion, .id] | @tsv'
gh api repos/{owner}/{repo}/actions/runs/<run id>/jobs --jq '.jobs[] | .name, .id, (.steps[] | "  \(.number) \(.name) \(.conclusion)")'
gh api repos/{owner}/{repo}/check-runs/<job id>/annotations --jq '.[] | .message'
```

A successful deploy prints the outputs as notice annotations. A failed one prints the failing step, the tail of its output and the reasons CloudFormation gave, with account ids masked. Later deploys take about two minutes; the first took five to ten (CloudFront). The workflow commits `infra/outputs.json` back to the branch only when an output changed.

What `infra/deploy.sh` does: creates the artifact bucket if missing, builds the Lambda bundles (`pnpm lambda:build`; `sharp` for Linux x64 is installed next to the worker bundle), packages and deploys the stack, syncs `library/` to `s3://<bucket>/lib/` with immutable cache headers (excluding `_spike/`), uploads `manifest.json` last with a 60-second cache, and writes `infra/outputs.json`. The sync never deletes, so removed library files stay in the bucket.

**Vercel.** From a clean checkout of the commit you want live, with `VERCEL_ORG_ID` and `VERCEL_PROJECT_ID` set (neither is in the repo; take them from the Vercel project settings or ask the owner):

```bash
scripts/deploy-vercel.sh            # production
scripts/deploy-vercel.sh --preview  # preview deployment
```

The script deploys a `git archive` export of `HEAD` without `library/` and `docs/`, because the Vercel Hobby plan blocks deployments whose git author is not the account owner, and an export has no git metadata; it also guarantees only committed files ship. In the build workspace the Vercel token is injected by the proxy. If the AWS outputs changed, redeploy Vercel so the new `infra/outputs.json` is baked into the build.

## Checking health

```bash
curl -s https://gen-engine-ten.vercel.app/api/health          # through Vercel's rewrite
curl -s "$(jq -r .apiUrl infra/outputs.json)api/health"       # the API Lambda directly
# both should print {"ok":true,"storage":"aws","pipeline":"real"}, plus "accessCode":true when a code is set
# and "models":["savant"] when the SubQ key is deployed
curl -s "https://gen-engine-ten.vercel.app/api/games?limit=10" | jq '.games[] | {id, title}'
curl -sI "$(jq -r .cdnBase infra/outputs.json)/lib/manifest.json" | head -1
```

A job's own record is the best diagnostic of a generation: `GET /api/jobs/<id>` shows each stage's status, duration and note, and the cost so far. A job stuck in `running` or `needs_shots` with no update for 12 minutes is reported as failed on the next read.

## Build records

Every job the worker finishes or fails leaves a **build record** (`packages/server/src/jobs/record.ts`, issue #47): for a finished game the final verify report (issues with codes and paths, playtests, balance), the repair rounds and the simplification ladder (steps, runs, fixes, codes), the run's notes, timings, cost and the creator's change list; for a failed job the failure (`Job.failure`) and what the error carried (the ladder, the blocking issues, the notes and the last game played). Both hold **the game as written** (the authored sections), so a cut or failed game can be rebuilt and replayed through verification (a failed record also holds the last spec played, `pipeline.spec`; `packages/pipeline/scripts/replay.ts` does not read records yet). A record is capped at 350 KB: the largest parts go first and are listed in `dropped`.

It is operator-only data and is never public:

- **AWS:** a DynamoDB item in the job table, `pk = "build#<job id>"`, `sk = "build"`, the record as JSON text in `json`, expiring with the job (30 days). It is deliberately not in the bucket: the CDN's default behaviour serves every key of the bucket (the bucket policy lets CloudFront read `/*`), so a `builds/` prefix there would be public to anyone with a job id. Read one with the deploy user's credentials: `aws dynamodb get-item --region us-east-2 --table-name <table> --key '{"pk":{"S":"build#<job id>"},"sk":{"S":"build"}}' --query Item.json.S --output text | jq .`
- **Local:** `<DATA_DIR>/db/builds/<job id>.json`, next to the job records; `/api/files/` serves only `files/` and the library.

Saving a record never fails a job: an error is logged (`build record not kept`) and the job goes on. The worker logs `build record kept (<bytes> bytes)` for each one.

## Logs

Both functions log to CloudWatch (`/gen-engine/gen-engine/api` and `/gen-engine/gen-engine/worker`). The worker logs one line per finished job (`job <id> done in <ms> ms, $<cost>, report ok=<bool>`) and the full error for failed ones; the API logs unexpected errors with method and path. There is no access to them from a build session: the AWS credentials in the workspace are not valid for the account. Read them in the AWS console, with the AWS CLI and the deploy user's credentials (`aws logs tail /gen-engine/gen-engine/worker --since 1h --region us-east-2`), or from a build session with the `logs-request` workflow: put the group (`worker` or `api`), a job id or a word as `pattern`, how many `minutes` back to look and `"context": true` (to also get the other lines of the same invocation) in `.github/ops/logs-request.json`, push it, and read the run's log with `gh api repos/{owner}/{repo}/actions/jobs/<job id>/logs` between the `LOGS BEGIN` and `LOGS END` lines. A push that changes only that file starts no CI run and no deploy. The deploy user's policy allows `logs:*` on `/gen-engine/*`.

## Rolling back

- **Backend.** Deploys are a full CloudFormation update from a commit, so rolling back means deploying an older commit: revert the offending commit on `main` (the push deploys it), or start `deploy-aws.yml` by hand on a branch that points at the older commit (`gh workflow run deploy-aws.yml --ref <branch>`). CloudFormation itself rolls back a deploy that fails partway.
- **Web app.** Use instant rollback to a previous production deployment in the Vercel dashboard, or check out the older commit and run `scripts/deploy-vercel.sh`.
- **Data.** Rollbacks never touch data. Published bundles and per-game images are immutable and stay valid across versions, because `@gen/spec` changes are additive only. The bucket and table have `DeletionPolicy: Retain`.

## The gallery

Every finished game is published when its job finishes; nobody has to press a button. The worker's `runJob` calls `publishVersion` (`packages/server/src/publish.ts`) as soon as the pipeline returns and before it marks the job done. That call writes the bundle to `games/<id>/v<n>/` on the CDN, points the game record at it, lists the game in the gallery (index `gsi1`) and stores the game's reference card. A job that fails never gets that far, so it leaves no game, no listing and no card. Revisions and other new versions of a game go through the same function and get the next version number.

- **Versions.** The game item carries a `ver` attribute, the published version number. A new version is claimed with a conditional write on it, so two publishes at once get different numbers and a version's files are written once. Records written before this change have no `ver`; the first conditional write adds it.
- **Republishing a game.** To fix a published game in place after the engine's verification or balance changed, `packages/server/scripts/republish.ts <game id>[,<game id>...]` verifies each stored game again on the current build (balance and the human profile of its difficulty, no model call) and, with `--apply`, publishes what is proved as the game's next version with reason `rebalanced` through `publishVersion`. A game that is not proved is left exactly as it is, the old version stays on the CDN, and a change made to the game while it was being verified wins (the request is then run again). Against the live stack: add `"republish": ["<game id>"]` to `infra/ops-request.json` and push to `main` for a dry run; add `"republishApply": true` to do it. Without apply it is a check that writes nothing and prints one annotation per game: passes (the game is already what this build would publish), passes with new numbers (balance or the human profile's figures changed), fails (with what verification said) or skipped, each with the seconds it took; `"republish": "all"` checks every published game (at most 200, newest first) and can never publish. No edit token is involved, so none is ever committed. As of 2026-12-14 the plumbing is tested on local storage with the fixture pipeline; the real verification function (`reverify` exported from `@gen/pipeline`) is stream G's and the workflow step has not run in Actions.
- **Reference cards.** One card per published game, describing what it is and what it used (no names or story text), so later games of a similar kind can reuse art and proven combinations. In AWS they are items `pk="refs"`, `sk=<game id>` in the same table, with the card as a JSON string in `doc`; locally they are files in `.data/db/refs/<game id>.json`. A card that cannot be stored is logged and does not fail the publish. To see them: `aws dynamodb query --table-name <table> --key-condition-expression 'pk = :p' --expression-attribute-values '{":p":{"S":"refs"}}' --region us-east-2`.
- **Cards for games published before cards existed.** Nothing to run: each job that loads the reference library writes cards for up to four published games that have none, newest first, from their published bundles (`packages/server/src/references.ts`). Unpublished drafts never get a card.
- **Old drafts.** Games finished before automatic publishing are private drafts (`published: false`, version 0) unless their creator published them. They stay private: they open only in the browser that made them, that browser can still publish one with `POST /api/games/:id/publish`, and a revision or a controls save changes the draft without publishing it. The only other way one becomes public is the back-fill, which the owner has to ask for: `packages/server/scripts/publish-drafts.ts` lists the drafts (the default, a dry run) or publishes them through `publishVersion` with reason `backfill` (`--apply`), each keeping its creator, picture and mature tag and becoming version 1. Against the live stack it runs only from `infra/ops-request.json`: `"publishDrafts": "dry-run"` prints one annotation per draft and their count; `"publishDrafts": ["<id>", ...]` publishes the named ones; `"publishDrafts": "apply"` publishes all of them and also needs `"publishDraftsCount": <the count the dry run printed>`, and publishes nothing if the count no longer matches. It reads the drafts with a table scan, so the workflow's credentials need `dynamodb:Scan`. As of 2026-12-14 this is tested on local storage only and has never run against the live stack.
- **How an ops request runs.** `ops-request.yml` acts only on what changed in `infra/ops-request.json` compared with the commit before the push (`infra/ops-plan.mjs`, tested in `packages/server/src/ops-plan.test.ts`): newly listed `deleteGames`, a changed `publishDrafts` or `publishDraftsCount`, a changed `republish` or `republishApply`. A line left in the file from an earlier request does nothing on later pushes. The AWS keys are in the environment of the steps that call AWS only; dependencies are installed in a step without them and with package scripts off.
- **What a job reused** from similar games is on the job as `job.reuse` (plain lines and counts) and is shown to the creator on the progress screen and the play page.

## Mature content

Creators of ideas with mature themes can confirm they are 18 or older (docs/OPENWORLD.md, "Mature content"). What is stored: on the job, `mature.themes`, `mature.confirmed` and `mature.confirmedAt` (a timestamp); on the game record, `mature` and `themes`. Nothing else about the creator is collected. Mature games are listed in the public gallery with a Mature tag, and their play page shows a content notice before play. Intake refusals now cover only sexual content, minors, real people, real-world harm instructions, hate or harassment and self-harm; a prompt about crime, guns or drugs that used to be declined now makes a game (toned down unless the creator confirms). To find mature games in the table, look for `"mature":true` in the stored game documents.

## Open worlds

Open-world games are made by default when a prompt or the onboarding answer asks for one. They cost more than regional games (about $0.50 to $1.20 with Claude against $0.35 to $1.00) and their verification plays every story mission, so the daily spend cap covers fewer of them. To switch them off without a code change, set the repository variable `OPEN_WORLDS` to `0` (Settings, Variables) and redeploy (a dated line in `infra/deploy-request`): the stack parameter `OpenWorlds` sets `PIPELINE_OPEN_WORLD=0` on both functions, an open-world request is then made as a regional top-view adventure and the job notes say so. Set it back to `1` and redeploy to switch them on again. Open-world saves live in the player's browser only (`localStorage`, one slot per game; a save loads only into the same game content, so a version that differs only in its controls keeps it and a revised game starts fresh); nothing about a player's progress reaches the server.

## Revisions

A revision (`POST /api/games/:id/revise`) runs as an ordinary job on the worker Lambda: same entry point (`{ jobId }`), same 900 s limit, no retries; the worker recognises it by `job.revision`. Its cost is the request check (charged in the API request) plus the revision pipeline's text calls (no generated images), all on the daily spend counter. A failed revision leaves the published version untouched.

A stuck lock: the lock is the counter `revlock#<gameId>#<bucket>` (bucket = epoch milliseconds / 1,200,000, floored), DynamoDB item `pk = "ctr#revlock#<gameId>#<bucket>"`, locally `.data/db/counters/revlock%23<gameId>%23<bucket>.json`. A value of 1 in the current or previous bucket means a revision is running or its worker died; it clears itself within 40 minutes at most because the key moves with time. The job that holds it is the game record's `revisingJobId`. To free it at once, set that counter item's `n` to 0.

## Play telemetry

Every play of a game with an id is recorded anonymously so later games can learn from how people really play (design: [feedback/streams/h-telemetry.md](feedback/streams/h-telemetry.md); formats: `packages/spec/src/telemetry.ts`).

**What is collected.** Per play, under a random id made for that play only: the game id and version, the class of device (desktop, tablet or phone), the kind of input (keyboard, gamepad, touch), the renderer and camera, the site's build id, and compact events: play began; a quest stage or mission started and finished, with times; a fall, with what caused it and the tile it happened on; a spell with no progress ("stuck": where the player was, where the guide pointed, and whether they stood still, went in circles or were far off); an area or mission entered again; a boss attempt and how it ended; the "What now?" help opened; the page hidden or closed; restart; win or loss. Per half minute also: how long the player stood in each coarse cell of the map, how often each action was pressed, which actions are rebound, and time per frame-rate bucket.

**What is not.** No account, name, email or cookie; nothing the player typed; no free text of any kind (the schema is strict and accepts only ids from the game's own spec, fixed words and small numbers); no IP address, user agent, screen size or language is stored with an event. The session id is not kept in the browser, so two plays by one person cannot be joined. The rate limiter keeps counters under a hash of the sender's IP and the day, salted with a random secret made for that UTC day (32 random bytes, created by the first API instance to need it and shared through the private table: `pk = telsalt#<day>`, kept two days; locally `.data/db/telsalt/`) and, when the deploy sets one, the secret `TELEMETRY_SALT`. Nothing in the repository can reproduce the hash, the secret is forgotten with the counters after two days, and nothing derived from the address is stored except those counter keys, which are not stored with, or linkable from, any event.

**Where it lives.** Raw batches are items in the private DynamoDB table (`pk = tel#<UTC day>`), never in the bucket (everything in the bucket is public through the CDN). They expire after 90 days (`TELEMETRY_LIMITS.retentionDays`, the table's TTL). Locally they are files under `.data/telemetry/`, which `/api/files/` does not serve. The `telemetry-export` workflow turns them into aggregates under `telemetry/` in the repository: one file per game, `index.json`, `lessons.json` with `LESSONS.md`, and `calibration.json`. The files hold counts, medians and shares only; a game's people's numbers (and its position data) are written from three plays by three different senders on, and anything under ten plays or five senders is marked low confidence and not used by the pipeline.

**The player's choice.** The play page says in one line that anonymous play data is recorded. The pause menu has the switch "Share anonymous play data"; the choice is remembered in that browser (`localStorage` key `gx.telemetry`). A browser that sends Do Not Track or Global Privacy Control is never recorded. Verification and screenshot runs (`onShots`), and games without an id, are never recorded.

**Switching it off for everyone.** Set `TELEMETRY=0` on the API function: `POST /api/telemetry` then answers 204 and stores nothing, and `GET /api/health` stops reporting `telemetry: true`. (The stack has no parameter for it yet; until one is added, set the variable in the Lambda console or add the parameter to `infra/stack.yaml`.) To stop the export, disable the `telemetry-export` workflow. To delete what was collected, delete the table's items whose `pk` begins with `tel#`; the aggregates are ordinary files in git.

**Limits.** 24 kB per batch, a batch every 30 seconds per play, 400 batches per play, 3,000 batches per sender per day and 300,000 batches per day in all (`TELEMETRY_MAX_BATCHES_PER_SENDER_PER_DAY`, `TELEMETRY_MAX_BATCHES_PER_DAY`; 429 beyond each). Two recorded plays (sessions) per sender per game per UTC day (`TELEMETRY_MAX_SESSIONS_PER_SENDER_PER_GAME_PER_DAY`, default 2) and, for plays marked `auto` (an automated browser), a separate 40 (`TELEMETRY_MAX_AUTO_SESSIONS_PER_SENDER_PER_GAME_PER_DAY`): a play beyond them is answered 204 and silently not recorded, nor are its later batches, so a player who plays a game five times in a day sees no error. A session exists only if its first batch (`seq` 0) was accepted: a later batch is stored only when that first batch was (a `telok#` counter per game, kind of play and session, two-day TTL), and a repeated first batch is dropped. Batches for a game that does not exist are refused (404). An event's objective kind must be an objective of the vocabulary and an action name an input button, or the batch is refused (400): nothing a client sends reaches a committed file or a prompt unless the code already knows it; the other ids (areas, quests, enemies) are checked against the game version's own bundle at export. At those limits a day costs well under a dollar of DynamoDB writes.

**Drafts and unpublished games.** A batch with version 0 (a draft) or for a game that is not published is answered 204 and not stored or counted, so play of drafts never reaches the export.

**How fresh data reaches the live site.** The export writes the aggregate files to the repository (the record in the codebase, committed with `[skip ci]`) and, when they changed, stores a private copy of `lessons.json`, `calibration.json` and `index.json` in the table (`pk = teldata`: chunks of at most 300 kB and a head item written last, so a reader never assembles a half-written set; locally `.data/db/teldata.json`; never in the bucket). The running server reads that copy through the pipeline's host (`PipelineHost.playData`) and keeps it for ten minutes per instance, so a job sees play data at most ten minutes stale. Play data therefore starts no deploy and needs none; a code deploy does not change it either. The pipeline re-checks every lesson before it reaches a prompt (a vocabulary subject, at least 30 plays in 3 games, a short plain sentence). `PIPELINE_TELEMETRY=0` in the worker's environment switches every use of play data off; the requests are then byte-identical to a run without any. With `STORAGE=local` and no stored copy the server reads the committed files.

**What a client cannot do.** The route is open to anyone, and the export commits files that later reach model prompts, so nothing a client sends is trusted (design review ruling 7). At the route: the strict schema, objective kinds and action names from the engine's own vocabulary, a published game, limits per sender and per sender and game. At the export: every id in a batch is checked against the game's own published bundle (its quests and stages, areas, bosses and what can knock the player down); events that name anything else are dropped, the objective kind of a stage is taken from the bundle and not from the client, and the build id never reaches a file. The route records two plays per sender per game per day and stores one anonymous bit with a sender's first play of a game that day (`newSender`; nothing that links two plays or names a sender), from which the export counts people. A game's numbers appear from three plays by three senders on, and are used by the pipeline (the index's "ok" rows, lessons, calibration) only from ten plays by five senders: one sender is then at most 2 of 6 plays, under half, so a median stays inside the range of the honest plays. A number that crosses games (lessons, calibration) is a median of per-game medians, clamped, and needs a minimum of plays and of three distinct games before anyone acts on it. Lessons name only vocabulary ids and fixed words, their sentences are written by code from numbers, and the pipeline checks all of that again before a lesson enters a prompt. What remains possible: someone who knows a published game's ids can send false outcomes for that game inside the caps; on one day from one address that is two plays, a minority of any game the pipeline uses. A sender who comes back on several days or from several addresses counts as several people, so with enough days or addresses they can still move that game's own numbers and, with enough games, a median. `auto` is what the client says; it can only lower what counts (automated plays never count as people).

**Scripted play.** A browser driven by automation (`navigator.webdriver`: the study's harness, the end-to-end flow) marks its batches `auto`. They are stored and exported in an `automated` section of the game's file, and never count as people: not in the game's own figures, the index, lessons or calibration.

**Versions.** Play data belongs to a content epoch: the versions of a game since its last publish that was not a controls save. A controls-only version keeps the game's numbers; a revised or re-balanced version starts new ones.

**Running the export.** It runs daily. To run it now, append a dated line to `telemetry/export-request` and push it to `main`. Its result is in the run's annotations ("Telemetry export"). Locally: `STORAGE=local pnpm --filter @gen/server telemetry:export` reads `.data/telemetry/` and writes `telemetry/`.

## Known operational gaps

- **Making games needs the access code; everything else is public.** Anyone with the URL can browse the gallery and play published games. The API function URL is public and allows any origin; a direct caller still needs the code to create a job, and can spoof `X-Forwarded-For` to get around the per-IP limit (the daily cap still bounds spend). The code is one shared word, not an account: anyone who has it can pass it on.
- **No unpublish button.** Every finished game goes to the gallery. To remove a game, list its id in `infra/ops-request.json` and push to `main` (`ops-request.yml` deletes it from the table and the bucket). The test games from the first deploys were removed this way. The workflow also deletes the game's reference card (`pk="refs"`, `sk=<game id>`), so a removed game is never a reference for a later one.
- **No alarms or dashboards.** Nothing alerts on errors, failed jobs or spend approaching the cap. The daily spend counter is the only cost guard, and it counts the pipeline's metered estimate, not the provider's bill.
- **Keys as Lambda environment variables** rather than in Secrets Manager.
- **Intake runs inside the 30-second API request.** Its model call is capped at 30 seconds by its own deadline, which leaves little margin under the Lambda timeout and Vercel's proxy.
- **The library sync uploads** `library/_jobs/` and `library/ledger.jsonl` to the public CDN along with the art. They contain no secrets, only generation records and costs.
- **Stale comment.** `deploy-aws.yml` says branches other than `main` use `auto` "while @gen/pipeline is not merged yet"; the pipeline is merged, and `auto` now selects the real pipeline.
