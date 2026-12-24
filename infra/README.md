# gen_engine on AWS

The backend stack and how to deploy it. Day-to-day operation (releases, health, logs, limits, rollback) is in [docs/OPERATIONS.md](../docs/OPERATIONS.md).

| File | What |
|---|---|
| `stack.yaml` | The CloudFormation template |
| `deploy.sh` | Build, package, deploy, sync the library, write outputs |
| `deploy-policy.json` | IAM policy for the deploy user |
| `outputs.json` | Non-secret outputs of the live stack, rewritten by each deploy and read by the web app's build |
| `deploy-request` | A dated line pushed to `main` redeploys without a code change |
| `ops-request.json`, `ops-plan.mjs` | Operator requests and the plan that acts only on what changed in the file |

## The stack

One CloudFormation stack in `us-east-2`. An organization policy denies CloudFormation, DynamoDB and Lambda in the other regions; the `verify-secrets` workflow reports which are usable.

| Resource | What it does |
|---|---|
| S3 bucket (private) | `lib/` asset library, `games/<id>/` bundles, per-game assets and thumbnails |
| CloudFront distribution | Serves the bucket. Versioned and content-addressed keys are cached for a year, `lib/manifest.json` briefly. Everything in the bucket is public through it. |
| DynamoDB table (on demand) | Jobs, games, counters, build records, reference cards, raw play data. TTL attribute `ttl`; index `gsi1` lists published games. |
| API Lambda with a function URL | `handleApi` from `@gen/server`. No auth beyond the access code. |
| Worker Lambda | Runs the pipeline for one job. Invoked asynchronously, never retried. |
| Log groups | One for the API, one for the worker. |

Memory, timeouts and parameter defaults are in `stack.yaml`. Both functions are Node on `x86_64`. The pipeline uses `sharp`, which is kept out of the bundle and installed for Linux x64 beside it by `pnpm lambda:build` (`packages/server/scripts/build-lambda.mjs`).

The bucket and the table have `DeletionPolicy: Retain`, so games survive a mistaken stack delete.

## One-time setup

1. **Repository secrets**: `AWS_ACCESS_KEY_ID` and `AWS_SECRET_ACCESS_KEY` of the deploy user, `ANTHROPIC_API_KEY`, `OPENAI_API_KEY`, and `CREATE_ACCESS_CODE` (the code people enter to make a game; the first deploy of a new stack stops without it, a later deploy without it keeps the stack's code). Optional: `SUBQ_API_KEY` (switches the SubQ Savant model choice on).
2. **Deploy user**: an IAM user, or better a role for GitHub OIDC, with `deploy-policy.json`. The policy is scoped by name: the stack's resources start with the stack name, so adjust the patterns if you rename the stack.
3. **Repository variables** (not secrets) override stack parameters on the next deploy. The list is at the top of `deploy.sh`; unset means "keep the current value".

**The SubQ key.** Set, it is passed and Savant is on. Absent in CI, the workflow sets `SUBQ_OFF=1`, which clears a stored key. Unset by hand without `SUBQ_OFF`, the stack keeps the key it has.

## Deploying

- **CI**: a push to `main` that touches `packages/`, `infra/` (except `outputs.json` and this file) or `library/` runs `.github/workflows/deploy-aws.yml`. It prints the outputs as annotations and commits `infra/outputs.json` when an output changed.
- **By hand** (Linux x64, AWS CLI v2, `jq`, credentials in the environment):

  ```bash
  pnpm install
  ANTHROPIC_API_KEY=... OPENAI_API_KEY=... infra/deploy.sh
  ```

`deploy.sh` creates the artifact bucket if missing, builds the Lambda bundles, packages and deploys the stack, syncs `library/` to the bucket with immutable cache headers (`manifest.json` last, with a short cache) and writes `infra/outputs.json`. The sync never deletes.

The web app reads `infra/outputs.json` at build time (`apps/web/next.config.ts` rewrites `/api/*` to the API), so redeploy it after an output changes.

## Cost when idle

Nothing is provisioned per hour: Lambda, DynamoDB on demand and CloudFront bill per request. Idle cost is storage. Model spend is bounded by `DailySpendCapUsd`.

## Tear down

```bash
aws cloudformation delete-stack --stack-name gen-engine --region us-east-2
aws cloudformation wait stack-delete-complete --stack-name gen-engine --region us-east-2
```

The bucket and table are kept. To remove them too:

```bash
B=$(jq -r .bucket infra/outputs.json); T=$(jq -r .table infra/outputs.json)
aws s3 rm "s3://$B" --recursive && aws s3api delete-bucket --bucket "$B"
aws dynamodb delete-table --table-name "$T" --region us-east-2
```
