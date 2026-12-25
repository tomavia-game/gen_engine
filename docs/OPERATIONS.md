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

Everything is in `us-east-2`: an organization policy denies the stack's services elsewhere. Do not move the stack. `main` is the deployed branch.

## Workflows

| Workflow | Starts on | Does |
|---|---|---|
| `ci.yml` | Every push and pull request | Comment budget, docs check, typecheck and Lambda bundles in one job; the tests in three, a third of the files each |
| `deploy-aws.yml` | A push to `main` touching `packages/`, `infra/` or `library/`; manual dispatch | Builds the bundles, runs `infra/deploy.sh`, prints the outputs and the live health as annotations, commits `infra/outputs.json` |
| `ops-request.yml` | A push to `main` that changes `infra/ops-request.json` | Deletes games, publishes old drafts, re-verifies or republishes games, publishes or takes down variant sets |
| `logs-request.yml` | A push to `main` that changes `.github/ops/logs-request.json` | Prints requested lines of the live logs into the run's log, masked and read-only |
| `telemetry-export.yml` | Every four hours; a push to `main` that changes `telemetry/export-request`; manual dispatch | Sends the day's probe play through the site, folds raw play events into the files under `telemetry/` and commits them, opens or updates one `play-data` issue per game with a serious finding, and fails when a probe sent on an earlier day never arrived |
| `pipeline-smoke.yml` | A push that changes `packages/pipeline/smoke-request` on a branch the workflow lists; manual dispatch | Runs the real pipeline with Claude and commits the results |
| `evals.yml` | A push that changes `evals/request`; manual dispatch | Runs each requested eval with the repository's model keys and commits the run files, not `evals/index.json`. A run is cut at 60 minutes |
| `text-variants.yml` | A push that changes `variants/text-request`, on the branch the file names | Has the default models rewrite a variant set's text in the styles the file lists and commits the specs to the same branch |
| `verify-secrets.yml` | Manual dispatch; a push that changes the workflow | Checks that the secrets exist and work, without printing them |
| `deploy-request.yml` | A push to `v1` that changes `infra/deploy-request` | Kept for the history branch; not used for `main` |

**Request files.** A push that changes one of these files starts a workflow. Three rules:

- Push each in a small push of its own. A path filter reads only the first 300 changed files of a push, so a request inside a large push may not start.
- `evals/request`, `packages/pipeline/smoke-request` and `variants/text-request` run only on the branch their `@branch <name>` line names. Comment the run lines out again in the commit that records the results (for the text request, the commit that holds the rebuilt set): the file travels with merges, and a run costs money.
- A round of eval runs is made on one `packages/` tree: land the code, then change nothing under `packages/` or in the library manifest until the last run is in. A clean run on newer code leaves every earlier row unranked. A request line takes `--extend` to go on with an unfinished run; the file takes `@parallel N` and `@minutes M` (the header of `evals/request` has the format). After merging results, rebuild the index with `pnpm --filter @gen/evals index`.
- `infra/ops-request.json` acts only on what changed in the file (`infra/ops-plan.mjs`). A key left in the file does nothing on a later push; to repeat a request, first push the file without it.

| File | What a change does |
|---|---|
| `infra/deploy-request` | A dated line redeploys the AWS stack without a code change |
| `infra/ops-request.json` | `deleteGames` removes games and their reference cards. `publishDrafts` lists or publishes old private drafts. `republish` re-verifies the listed games (`"all"`: every published game, a check that never publishes); `republishApply` publishes what is proved; `republishMark` records the verdict for the creator; `republishSim` (named games only) brings each to the current simulation version. `publishVariants` (a list of sets, or `"all"`) says what publishing the built variants would do, and does it with `"publishVariantsApply": true`; `unpublishVariants` with `"unpublishVariantsApply": true` takes sets out of the gallery and keeps their records and files |
| `.github/ops/logs-request.json` | `group` (`worker` or `api`), `pattern` and `minutes` choose the lines; `"record": "<job id>"` adds that job's build record. Set it to `{ "note": "...", "skip": true }` when read |
| `telemetry/export-request` | A dated line runs the play-data export now |
| `variants/text-request` | One line per set: the set, the base bundle, the keys of the specs to write and a voice and density for each. The default models write each text and the run commits the specs; its annotations name the models, the cost and the word counts. `@cap <dollars>` stops a set before the next style once its spend reaches the cap. Then fetch, build the set again and publish it ([`variants/README.md`](../variants/README.md)) |

## Secrets and settings

Repository secrets: `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `ANTHROPIC_API_KEY`, `OPENAI_API_KEY`, `CREATE_ACCESS_CODE` and optionally `SUBQ_API_KEY`. The model keys and the access code reach the functions as `NoEcho` stack parameters. Vercel holds no secrets.

**The access code** is written in no file. A deploy with the `CREATE_ACCESS_CODE` secret sets the code. A deploy without it leaves the code the stack has. The first deploy of a new stack has no code to keep, so without the secret it stops before it creates anything (`REQUIRE_ACCESS_CODE` in `infra/deploy.sh`). To change the code, set the secret and deploy. After each deploy the workflow warns when the live API asks for no code.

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

Two repository variables belong to the play-data export, not the stack: `PLAY_DATA_ISSUES` (`1` lets the export open and update issues; anything else leaves that step a dry run that lists what it would do) and `SITE_URL` (the site the probe play is sent through; the workflow holds a default).

**SubQ Savant.** With the `SUBQ_API_KEY` secret the site offers a model switch and `GET /api/health` lists `"models": ["savant"]`. Delete the secret and deploy to switch it off. A Savant job measures its own pace and stretches its deadline up to the worker's limit; on a slow day it makes an open world as a regional game and says so.

## Releasing

**The API goes first, then the site.** The API's request schemas are strict, so a newer site can send a field an older API refuses.

1. Push to `main`. Wait for the AWS deploy and read `/api/health`: `"ok": true`, `"telemetry": true`, and `telemetryCounts` is there.
2. Push `infra/ops-request.json` with `"republish": "all"` and `"republishMark": false`, in a push of its own. It checks every published game on the new build and publishes nothing. Read every line of the result, in the job's log. A published game that fails holds the site back until the cause is known. `"all"` leaves the variant games out: after a change to the simulation, the generator or the checks, build the published sets again (step 3).
3. When a variant set is new or was built again: build it on the released tree and commit its `built/` folder ([`variants/README.md`](../variants/README.md)), then push `infra/ops-request.json` with `"publishVariants"` naming the sets. Read the dry run, then push again with `"publishVariantsApply": true`. A variant whose built file is missing or no longer matches its set is refused.
4. Deploy the site: `scripts/deploy-vercel.sh` (`--preview` for a preview), with `VERCEL_ORG_ID` and `VERCEL_PROJECT_ID` set. It deploys a `git archive` export of `HEAD`, so commit first, and uploads it as one compressed archive: uploaded file by file, a release that changes a few hundred files is refused by Vercel's upload protection. If the command ends with "This request requires a challenge to be completed", the upload may have gone through all the same: read the state of the newest deployment in Vercel before starting another. If the AWS outputs changed, the site must be redeployed to pick them up.
5. Prove the play-data path on the live site: the four steps of "Proving the live path" in [TELEMETRY.md](TELEMETRY.md#proving-the-live-path).

Before the push, run what the table "Checks before a release" in `CLAUDE.md` asks for.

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

A job id is also its check-run id. The deploy, ops, export and smoke workflows write their results as annotations, at most ten notices a step; beyond that read the job's log.

## Logs and build records

- **Logs.** The worker logs one line per finished job and the full error of a failed one. The AWS credentials in a build session are not valid for the account, so read logs through `.github/ops/logs-request.json`.
- **Build records.** Every job the worker finishes or fails leaves a record (`packages/server/src/jobs/record.ts`): the verify report, repair rounds, the ladder, notes, timings, cost, and the game as written, so a failed game can be replayed without a model call. It is operator-only: an item in the table (`pk = "build#<job id>"`), never in the bucket, because the CDN serves every key of the bucket. Read one with `"record": "<job id>"` in the logs request, then `scripts/ops/read-build-record.sh <the run's log> > record.json`.

**A crash of our own test player** is logged once per job, also when the game was finished on another world: `job <id> engine fault`, with the message and the top frames. The build record holds the same under `pipeline.crashes`.

## The gallery

- Every finished game is published when its job finishes, through `publishVersion`. A failed job leaves no game, no listing and no reference card.
- **Removing a game**: list its id under `deleteGames` in `infra/ops-request.json`. There is no unpublish button.
- **Variant sets** are published and taken down through the same request file (`publishVariants`, `unpublishVariants`). Each variant is its own published game with a fixed id; publishing a rebuilt one makes its next version. The gallery's shelves and the home page leave variants out (`GET /api/games?variants=0`): the gallery lists each set once, below the shelves, with a link to its block on `/variants`. A set taken down keeps its records and files; `deleteGames` with the ids the take-down prints removes them.
- **Republishing** (`packages/server/scripts/republish.ts`, normally through the ops request): verifies a stored game again on the current build without a model call and, when asked, publishes what is proved as the next version. A game that is not proved is left exactly as it is. A republish never ships a harder number, and it keeps the simulation version the game holds unless `republishSim` names the game.
- **Old drafts** stay private unless their creator publishes them or the owner asks for the back-fill (`packages/server/scripts/publish-drafts.ts`).

## Library files never change

The deploy uploads `library/` to the CDN as immutable, and every published game carries its own copy of each picture's frame list, so a redraw gets a new file name. To take a picture out of circulation: draw it again under a new name, add a row to `packages/runtime/src/assets/retired.ts`, deploy, then the owner may invalidate the old path at the CDN.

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

- Raw batches are items in the private table, never in the bucket. They expire after 90 days; the committed files are the lasting record.
- `TELEMETRY=0` on the API function stops recording. Disabling `telemetry-export.yml` stops the export.
- The export runs every four hours and only on `main`: a dispatch on another branch starts a run whose job is skipped.
- **Is play arriving?** `/api/health` carries `telemetryCounts` (batches accepted, sent twice and refused, with the reasons, today and yesterday), and the private page `/play-data` on the site (the feedback key) shows the same with the last export, the last probe, and every game's plays and worst finding.
- **The probe.** The first run of a day sends one marked play through the site, and every run looks for earlier days' probes in the export. A run that fails on "a probe play sent on an earlier day never reached the export" means the path from the play page to `telemetry/` is broken.
- **A run that stops with "the export's private position ..."** found the committed `telemetry/state.json` and the private position apart. Start the workflow by hand on `main` with its `resume` input set to `next-day`: it goes on from the day after the one in `state.json`, and what arrived later on that day is not counted.
- **Issues.** With `PLAY_DATA_ISSUES` set to `1` the export keeps one issue per game with a serious finding, labelled `play-data`. An issue quotes the game's title and objective lines to everyone who can read the repository's issues; leave the variable unset to keep the step a dry run.

## Player feedback

`POST /api/games/:id/feedback` stores stars and a short text privately with the game's id and version and nothing about the sender (`FEEDBACK_LIMITS` in `packages/spec/src/feedback.ts`). Read it at `/feedback` on the site with `FEEDBACK_KEY`, or the access code when no key is set.

## Known gaps

- The API function URL is public. A direct caller needs the access code to create a game but can spoof `X-Forwarded-For` around the per-address limits. The daily cap still bounds spend.
- No alarms or dashboards. The daily spend counter is the only cost guard, and it counts the pipeline's estimate, not the provider's bill.
- Model keys are Lambda environment variables, not in a secrets manager.
- Intake runs inside the API request, with little margin under its timeout.
- The library sync also uploads generation records under `library/` to the public CDN. They hold no secrets.
- **The host can refuse the job poll.** Vercel's checkpoint sits in front of the site's `/api` rewrite and can answer `GET /api/jobs/:id` with a 403 of its own (#295). The progress page says that it cannot reach the server, offers Reload and keeps asking; the build is not affected. Whether the poll should pass the checkpoint is the owner's decision.
