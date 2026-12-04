# gen_engine on AWS

The backend stack and how to deploy it. Day-to-day operation (health checks, logs, limits, rollback, known gaps) is in [docs/OPERATIONS.md](../docs/OPERATIONS.md).

| File | What |
|---|---|
| `stack.yaml` | The CloudFormation template |
| `deploy.sh` | Build, package, deploy, sync the library, write outputs |
| `deploy-request` | Append a line and push to `v1` to deploy the current `v1` commit |
| `deploy-policy.json` | IAM policy for the deploy user |
| `outputs.json` | Non-secret outputs of the live stack, rewritten by each deploy and read by the web app's build |

`stack.yaml` is one CloudFormation stack (default name `gen-engine`, region `us-east-2`):

> **Region.** The stack deploys to `us-east-2`. The AWS account sits under an organization service control policy that explicitly denies CloudFormation, DynamoDB and Lambda in every other region tested (15 of 16), even for a user with `AdministratorAccess`. The `verify-secrets` workflow reports which regions are usable.


| Resource | What it does |
|---|---|
| S3 bucket (private) | `lib/` asset library, `games/<id>/...` bundles, per-game assets and thumbnails |
| CloudFront distribution | Serves the bucket through origin access control. Versioned and content-addressed keys are cached for a year; `lib/manifest.json` for 60 s. CORS and `Cross-Origin-Resource-Policy: cross-origin` on every response. |
| DynamoDB table (on demand) | Jobs, games, per-IP daily counters, daily spend counter, screenshots. TTL attribute `ttl`. GSI `gsi1` lists published games. |
| API Lambda + function URL | `@gen/server` `handleApi`. No auth; CORS for `AllowedOrigin`. 1 GB, 30 s. |
| Worker Lambda | Runs the pipeline for one job (async invoke, no retries). 3008 MB, 600 s. |
| Log groups | `/gen-engine/<stack>/api` and `/worker`, 14-day retention. |

Both functions are Node 22 on `x86_64`. The pipeline uses `sharp`, which is kept out of the bundle and installed for Linux x64 next to it by `pnpm lambda:build` (see `packages/server/scripts/build-lambda.mjs`).

## One-time setup

### 1. Repository secrets

Settings > Secrets and variables > Actions > New repository secret:

| Secret | Value |
|---|---|
| `AWS_ACCESS_KEY_ID` | Access key of the deploy user (below) |
| `AWS_SECRET_ACCESS_KEY` | Its secret |
| `ANTHROPIC_API_KEY` | Anthropic key for the pipeline |
| `OPENAI_API_KEY` | OpenAI key (moderation, images) |
| `SUBQ_API_KEY` | Optional. SubQ key; with it the site offers the "SubQ Savant" model choice. Absent: the choice is off and the deploy still succeeds |

The keys reach the stack as `NoEcho` parameters:

| Parameter | From | Effect |
|---|---|---|
| `AnthropicApiKey` | `ANTHROPIC_API_KEY` (required) | `ANTHROPIC_API_KEY` on both functions |
| `OpenAIApiKey` | `OPENAI_API_KEY` (required) | `OPENAI_API_KEY` on both functions |
| `SubqApiKey` | `SUBQ_API_KEY` (optional, default empty) | When non-empty, `SUBQ_API_KEY` on both functions and `GET /api/health` lists `models: ["savant"]`. When empty the variable is left off both functions (a condition with `AWS::NoValue`), not set to an empty string |

How `deploy.sh` treats the SubQ key: set and non-empty, it is passed and Savant is on; `SUBQ_OFF=1` with no key passes an empty value, which clears a stored key and switches Savant off; unset or empty without `SUBQ_OFF`, the parameter is not passed and the stack keeps its current key (none on a first deploy, since the parameter's default is empty). The script prints which of the three happened, never the key. The deploy workflow sets `SUBQ_OFF=1` whenever the `SUBQ_API_KEY` secret is absent, so from CI Savant is on exactly when the secret exists: add the secret and deploy to switch it on, delete it and deploy to switch it off.

Optional repository *variables* (not secrets) override stack parameters on the next deploy: `ALLOWED_ORIGIN` (for example `https://your-app.vercel.app`), `DAILY_SPEND_CAP_USD`, `MAX_JOBS_PER_IP_PER_DAY`, `PIPELINE_MODE` (`real`, `fake`, `auto`). Unset means "keep the current value".

### 2. Deploy user

Create an IAM user (or better, a role for GitHub OIDC) with this policy (also saved as `infra/deploy-policy.json`, ready to paste into the IAM console). It is scoped to the stack's resources by name where CloudFormation allows; CloudFront and the IAM roles it creates have generated names, so those statements are broader.

```json
{
  "Version": "2012-10-17",
  "Statement": [
    { "Sid": "Identity", "Effect": "Allow", "Action": "sts:GetCallerIdentity", "Resource": "*" },
    { "Sid": "Stack", "Effect": "Allow",
      "Action": ["cloudformation:*"],
      "Resource": ["arn:aws:cloudformation:us-east-2:*:stack/gen-engine/*", "arn:aws:cloudformation:us-east-2:aws:transform/*"] },
    { "Sid": "StackRead", "Effect": "Allow",
      "Action": ["cloudformation:ValidateTemplate", "cloudformation:GetTemplateSummary", "cloudformation:ListStacks"], "Resource": "*" },
    { "Sid": "Buckets", "Effect": "Allow", "Action": "s3:*",
      "Resource": ["arn:aws:s3:::gen-engine-*", "arn:aws:s3:::gen-engine-*/*"] },
    { "Sid": "Table", "Effect": "Allow", "Action": "dynamodb:*",
      "Resource": "arn:aws:dynamodb:us-east-2:*:table/gen-engine-*" },
    { "Sid": "Functions", "Effect": "Allow", "Action": "lambda:*",
      "Resource": "arn:aws:lambda:us-east-2:*:function:gen-engine-*" },
    { "Sid": "Logs", "Effect": "Allow", "Action": "logs:*",
      "Resource": "arn:aws:logs:us-east-2:*:log-group:/gen-engine/*" },
    { "Sid": "Roles", "Effect": "Allow",
      "Action": ["iam:CreateRole", "iam:DeleteRole", "iam:GetRole", "iam:PassRole", "iam:PutRolePolicy",
                 "iam:DeleteRolePolicy", "iam:GetRolePolicy", "iam:TagRole", "iam:UntagRole", "iam:UpdateAssumeRolePolicy"],
      "Resource": "arn:aws:iam::*:role/gen-engine-*" },
    { "Sid": "Cdn", "Effect": "Allow", "Action": "cloudfront:*", "Resource": "*" }
  ]
}
```

The bucket, table, functions and roles get names starting with the stack name (`gen-engine-...`), and the artifact bucket is `gen-engine-artifacts-<account>-<region>`, which is what the name patterns above rely on. If you rename the stack, adjust them.

## Deploy

- **CI:** every push to `main` that touches `packages/**`, `infra/**` (except `outputs.json` and this file), `library/**` or the workflow runs `.github/workflows/deploy-aws.yml`. It can also be started by hand (Actions > deploy-aws > Run workflow). It prints the outputs as annotations and commits `infra/outputs.json` with `[skip ci]` when an output changed.
- **From `v1`:** append a dated line to `infra/deploy-request` and push it to `v1`; `.github/workflows/deploy-request.yml` runs the same deploy job for the current `v1` commit. This is how every deploy so far has been made (`main` holds only the initial stub).
- **Parameters from CI:** the workflow passes the two model keys, the optional SubQ key (or clears it when the secret is absent) and, from repository variables, `ALLOWED_ORIGIN`, `DAILY_SPEND_CAP_USD`, `MAX_JOBS_PER_IP_PER_DAY`, `PIPELINE_MODE` and `OPEN_WORLDS` (`0` switches open-world games off). Other parameters (model ids, image caps, `CREATE_ACCESS_CODE`, ...) keep their current stack value unless you add them to the workflow's `env:` or deploy by hand.
- **By hand** (Linux x64, AWS CLI v2, `jq`, credentials in the environment):

  ```bash
  pnpm install
  ANTHROPIC_API_KEY=... OPENAI_API_KEY=... infra/deploy.sh
  ```

`deploy.sh` creates the artifact bucket if missing, runs `pnpm lambda:build`, `aws cloudformation package` and `deploy`, syncs `library/` to `s3://<bucket>/lib/` (immutable cache headers, `_spike/` excluded, `manifest.json` uploaded last with a 60 s cache) and writes the non-secret outputs to `infra/outputs.json`. The first deploy takes 5 to 10 minutes (CloudFront); later ones about 2.

Library files are cached as immutable, so a changed image needs a new file name; only `manifest.json` is replaced in place.

The web app picks the new endpoints up from `infra/outputs.json` at build time (`apps/web/next.config.ts` rewrites `/api/*` to `apiUrl`), so redeploy it on Vercel after an output changes. Set `ALLOWED_ORIGIN` to the web app's origin to stop pages on other sites from calling the function URL from a browser; CORS does not stop direct, non-browser calls.

## What it costs when idle

Nothing is provisioned per hour: Lambda, DynamoDB on demand and CloudFront bill per request. Idle cost is S3 storage (the library, a few hundred MB: about $0.01 to $0.05 a month), CloudWatch log storage (cents) and a few cents of artifact uploads. Expect well under $1 a month before traffic. Model API spend is bounded by `DailySpendCapUsd` (default $50 a day).

## Notes and limits

- The API keys are `NoEcho` parameters stored as Lambda environment variables (encrypted at rest, visible to anyone with `lambda:GetFunctionConfiguration`). Move them to Secrets Manager if that matters.
- `TrustForwardedFor` defaults to `true` so per-IP limits work behind the web app's proxy. Direct callers of the function URL can spoof `X-Forwarded-For`; the daily spend cap and the optional `CreateAccessCode` still apply.
- A job whose worker dies (timeout) is reported as failed by `GET /api/jobs/:id` after 12 minutes without updates.

## Tear down

```bash
aws cloudformation delete-stack --stack-name gen-engine --region us-east-2
aws cloudformation wait stack-delete-complete --stack-name gen-engine --region us-east-2
```

The bucket and table are kept on delete (`DeletionPolicy: Retain`) so games survive a mistaken delete. To remove them too:

```bash
B=$(jq -r .bucket infra/outputs.json); T=$(jq -r .table infra/outputs.json)
aws s3 rm "s3://$B" --recursive && aws s3api delete-bucket --bucket "$B"
aws dynamodb delete-table --table-name "$T" --region us-east-2
# Optional: the deployment artifact bucket
A=gen-engine-artifacts-$(aws sts get-caller-identity --query Account --output text)-us-east-2
aws s3 rm "s3://$A" --recursive && aws s3api delete-bucket --bucket "$A"
```
