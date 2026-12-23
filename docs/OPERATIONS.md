# Operations

How gen_engine is deployed, configured, watched and rolled back. The non-secret identifiers of the live deployment are in [`infra/outputs.json`](../infra/outputs.json), rewritten by every AWS deploy. The stack itself is described in [`infra/README.md`](../infra/README.md).

## What runs where

| Piece | Where | Defined in |
|---|---|---|
| Web app | Vercel, root directory `apps/web` | `scripts/deploy-vercel.sh` |
| API | AWS Lambda with a public function URL | `ApiFunction` in `infra/stack.yaml` |
| Worker | AWS Lambda, invoked once per job, no retries | `WorkerFunction` |
| Database | One DynamoDB table | `Table` |
| Files | A private S3 bucket behind CloudFront | `Bucket`, `Distribution` |
| Logs | CloudWatch groups for the API and the worker | `ApiLogGroup`, `WorkerLogGroup` |

Everything is in `us-east-2`: an organization policy denies the stack's services elsewhere. Do not move the stack.

`main` is the deployed branch.

## Workflows

| Workflow | Starts on | Does |
|---|---|---|
| `ci.yml` | Every push and pull request | Comment budget, docs check, typecheck, tests, Lambda bundles |
| `deploy-aws.yml` | A push to `main` touching `packages/`, `infra/` or `library/`; manual dispatch | Builds the bundles, runs `infra/deploy.sh`, prints the outputs and the live health as annotations, commits `infra/outputs.json` |
| `ops-request.yml` | A push to `main` that changes `infra/ops-request.json` | Deletes games, publishes old drafts, re-verifies or republishes games |
| `logs-request.yml` | A push to `main` that changes `.github/ops/logs-request.json` | Prints requested lines of the live logs into the run's log, masked and read-only |
| `telemetry-export.yml` | Daily; a push to `main` that changes `telemetry/export-request`; manual dispatch | Folds raw play events into the files under `telemetry/` and commits them |
| `pipeline-smoke.yml` | A push that changes `packages/pipeline/smoke-request` on a branch the workflow lists; manual dispatch | Runs the real pipeline with Claude and commits the results |
| `evals.yml` | A push that changes `evals/request`; manual dispatch | Runs each requested eval with the repository's model keys and commits the results |
| `verify-secrets.yml` | Manual dispatch; a push that changes the workflow | Checks that the secrets exist and work, without printing them |
| `deploy-request.yml` | A push to `v1` that changes `infra/deploy-request` | Kept for the history branch; not used for `main` |

**Request files.** A push that changes one of these files starts a workflow. Three rules:

- Push each in a small push of its own. A path filter reads only the first 300 changed files of a push, so a request inside a large push may not start.
- `evals/request` and `packages/pipeline/smoke-request` run only on the branch their `@branch <name>` line names. Comment the run lines out again in the commit that records the results: the file travels with merges, and a run costs money.
- `infra/ops-request.json` acts only on what changed in the file (`infra/ops-plan.mjs`). A key left in the file does nothing on a later push; to repeat a request, first push the file without it.

| File | What a change does |
|---|---|
| `infra/deploy-request` | A dated line redeploys the AWS stack without a code change |
| `infra/ops-request.json` | `deleteGames` removes games and their reference cards. `publishDrafts` lists or publishes old private drafts. `republish` re-verifies the listed games (`"all"`: every published game, a check that never publishes); `republishApply` publishes what is proved; `republishMark` records the verdict for the creator; `republishSim` (named games only) brings each to the current simulation version |
| `.github/ops/logs-request.json` | `group` (`worker` or `api`), `pattern` and `minutes` choose the lines; `"record": "<job id>"` adds that job's build record. Set it to `{ "note": "...", "skip": true }` when read |
| `telemetry/export-request` | A dated line runs the play-data export now |

## Secrets and settings

Repository secrets: `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `ANTHROPIC_API_KEY`, `OPENAI_API_KEY`, and optionally `SUBQ_API_KEY` and `CREATE_ACCESS_CODE`. The model keys reach the functions as `NoEcho` stack parameters. Vercel holds no secrets.

| Setting | Stack parameter | Enforced by |
|---|---|---|
| Games one address may start per UTC day | `MaxJobsPerIpPerDay` | API, 429 |
| Revision requests one address may send per UTC day | `MaxRevisionsPerIpPerDay` | API, 429 |
| Model spend per UTC day, all jobs | `DailySpendCapUsd` | API refuses new jobs with 503; running jobs finish |
| Images per game | `MaxImagesPerGame` | Pipeline |
| Spend per game before new images stop | `MaxUsdPerGame` | Pipeline (images only) |
| Prompt length | `MaxPromptChars` | API |
| Access code to create games | `CreateAccessCode` | API, 401 without it |
| Open worlds on or off | `OpenWorlds` | Pipeline; `0` makes open-world requests regional games |
| Editing games on or off | `Revisions` | API, 503 when off |
| Pipeline mode | `PipelineMode` | `real`, `fake` (fixture games, no spend) or `auto` |
| Model ids | `ModelSmall`, `ModelMid`, `ModelTop`, `ModelImage`, `ModelImageFast` | Pipeline |

Defaults are in `infra/stack.yaml`. `infra/deploy.sh` maps environment variables to parameters (the list is at the top of the script) and leaves an unset parameter at its current value. In CI, repository variables of the same names take effect on the next deploy.

**SubQ Savant.** With the `SUBQ_API_KEY` secret the site offers a model switch and `GET /api/health` lists `"models": ["savant"]`. Delete the secret and deploy to switch it off. A Savant job measures its own pace and stretches its deadline up to the worker's limit; on a slow day it makes an open world as a regional game and says so.

## Releasing

**The API goes first, then the site.** The API's request schemas are strict, so a newer site can send a field an older API refuses.

1. Push to `main`. Wait for the AWS deploy and read `/api/health`: `"ok": true` and `"telemetry": true`.
2. Push `infra/ops-request.json` with `"republish": "all"` and `"republishMark": false`, in a push of its own. It checks every published game on the new build and publishes nothing. Read every line of the result (the job's log; annotations show only ten). A published game that fails holds the site back until the cause is known.
3. Deploy the site: `scripts/deploy-vercel.sh` (`--preview` for a preview), with `VERCEL_ORG_ID` and `VERCEL_PROJECT_ID` set. It deploys a `git archive` export of `HEAD`, so commit first. If the AWS outputs changed, the site must be redeployed to pick them up.

Before the push: the replay gate after a change to the simulation, generator, checks, bots or balance (`scripts/replay-gate.sh`), and the browser flows after a change to the site, the player or the server (`scripts/flows.sh`).

**Rolling back** runs the other way: the site first (Vercel's instant rollback, or deploy an older commit), then the API (revert on `main`, or dispatch `deploy-aws.yml` on a branch at the older commit). A rollback never touches data: bundles are immutable and spec changes are additive, and the bucket and table are kept on stack deletion.

## Checking health

```bash
curl -s "$(jq -r .apiUrl infra/outputs.json)api/health"
curl -sI "$(jq -r .cdnBase infra/outputs.json)/lib/manifest.json" | head -1
```

`GET /api/jobs/<id>` shows each stage's status, duration and note, and the cost so far. A job with no update for `STALE_JOB_MS` is reported as failed on the next read.

Reading CI from a session:

```bash
gh api "repos/{owner}/{repo}/actions/runs?branch=main&per_page=10" \
  --jq '.workflow_runs[] | [.name, .head_sha[0:7], .status, .conclusion, .id] | @tsv'
gh api repos/{owner}/{repo}/actions/runs/<run id>/jobs \
  --jq '.jobs[] | .name, .id, (.steps[] | "  \(.number) \(.name) \(.conclusion)")'
gh api repos/{owner}/{repo}/check-runs/<job id>/annotations --jq '.[] | "\(.path):\(.start_line) \(.message)"'
gh api repos/{owner}/{repo}/actions/jobs/<job id>/logs | grep -E 'FAIL|×|Error' | head -40
```

The deploy, ops and smoke workflows write their results as annotations, so the annotations call is usually enough.

## Logs and build records

- **Logs.** The worker logs one line per finished job and the full error of a failed one. The AWS credentials in a build session are not valid for the account, so read logs through `.github/ops/logs-request.json`.
- **Build records.** Every job the worker finishes or fails leaves a record (`packages/server/src/jobs/record.ts`): the verify report, repair rounds, the ladder, notes, timings, cost, and the game as written, so a failed game can be replayed without a model call. It is operator-only: an item in the table (`pk = "build#<job id>"`), never in the bucket, because the CDN serves every key of the bucket. Read one with `"record": "<job id>"` in the logs request, then `scripts/ops/read-build-record.sh <the run's log> > record.json`.

## The gallery

- Every finished game is published when its job finishes, through `publishVersion`. A failed job leaves no game, no listing and no reference card.
- **Removing a game**: list its id under `deleteGames` in `infra/ops-request.json`. There is no unpublish button.
- **Republishing** (`packages/server/scripts/republish.ts`, normally through the ops request): verifies a stored game again on the current build without a model call and, when asked, publishes what is proved as the next version. A game that is not proved is left exactly as it is. A republish never ships a harder number, and it keeps the simulation version the game holds unless `republishSim` names the game.
- **Old drafts** stay private unless their creator publishes them or the owner asks for the back-fill (`packages/server/scripts/publish-drafts.ts`).

## Library files never change

The deploy uploads `library/` to the CDN as immutable, and every published game carries its own copy of each picture's frame list. A file in `library/files.lock` never changes its bytes and never disappears; a redraw gets a new file name. To take a picture out of circulation: draw it again under a new name, add a row to `packages/runtime/src/assets/retired.ts`, deploy, then the owner may invalidate the old path at the CDN.

## Revisions

A revision runs as an ordinary worker job. Its limits are `REVISION_LIMITS` in `packages/spec/src/revision.ts`. The counts live in atomic counters (`pk = "ctr#<name>"`), never on the game record:

| Counter | Holds |
|---|---|
| `revjobs#<gameId>` | Revision jobs ever started; a job's value is its slot |
| `revslot#<gameId>#<slot>` | The edit of the job in that slot: 1 while it holds one, 0 once given back |
| `revend#<jobId>` | The claim that makes exactly one writer end a revision job |
| `revlock#<gameId>#<bucket>` | The lock; the key moves with time, so a dead worker's lock clears itself |
| `revip#<ip>#<day>` | Requests per address per day |

Only a published edit uses one of the three; every other ending gives it back. To free a stuck lock at once, or to give an edit back by hand, set that counter's `n` to 0. To switch editing off, set the repository variable `REVISIONS` to `0` and redeploy.

## Play data

What is collected, the privacy rules and the export are in [TELEMETRY.md](TELEMETRY.md). For an operator:

- Raw batches are items in the private table, never in the bucket.
- `TELEMETRY=0` on the API function stops recording. Disabling `telemetry-export.yml` stops the export.
- Only a run on `main` writes the export's private state; a dispatch on another branch is a dry run.

## Player feedback

`POST /api/games/:id/feedback` stores stars and a short text privately with the game's id and version and nothing about the sender (`FEEDBACK_LIMITS` in `packages/spec/src/feedback.ts`). Read it at `/feedback` on the site with `FEEDBACK_KEY`, or the access code when no key is set.

## Known gaps

- The API function URL is public. A direct caller needs the access code to create a game but can spoof `X-Forwarded-For` around the per-address limits. The daily cap still bounds spend.
- No alarms or dashboards. The daily spend counter is the only cost guard, and it counts the pipeline's estimate, not the provider's bill.
- Model keys are Lambda environment variables, not in a secrets manager.
- Intake runs inside the API request, with little margin under its timeout.
- The library sync also uploads generation records under `library/` to the public CDN. They hold no secrets.
