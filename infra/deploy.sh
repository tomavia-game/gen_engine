#!/usr/bin/env bash
# Deploys the gen_engine stack: build Lambda bundles, package, deploy, sync the
# library, write non-secret outputs to infra/outputs.json.
#
# Required env:  ANTHROPIC_API_KEY, OPENAI_API_KEY (and AWS credentials)
# Optional env:  STACK_NAME (gen-engine), AWS_REGION (us-east-2), ARTIFACT_BUCKET,
#                SKIP_BUILD=1, and stack parameters by their env names:
#                ALLOWED_ORIGIN, CREATE_ACCESS_CODE, MAX_JOBS_PER_IP_PER_DAY,
#                MAX_REVISIONS_PER_IP_PER_DAY,
#                DAILY_SPEND_CAP_USD, MAX_PROMPT_CHARS, MODEL_SMALL, MODEL_MID,
#                MODEL_TOP, MODEL_IMAGE, MODEL_IMAGE_FAST, MAX_IMAGES_PER_GAME,
#                MAX_USD_PER_GAME, PIPELINE_MODE, TRUST_FORWARDED_FOR, OPEN_WORLDS,
#                REVISIONS ("0" switches revising games off)
#                SUBQ_API_KEY: the SubQ key that switches the "savant" model choice on
#                SUBQ_OFF=1:   clear the stored SubQ key (switches Savant off)
#                REQUIRE_ACCESS_CODE=1: refuse to create a stack without CREATE_ACCESS_CODE
# Parameters left unset keep their current stack value (or the template default). An unset
# SUBQ_API_KEY keeps the stored key; SUBQ_OFF=1 clears it. The deploy workflow sets SUBQ_OFF=1
# whenever the repository secret is absent, so in CI Savant is on exactly when the secret exists.
# An unset CREATE_ACCESS_CODE keeps the code the stack has. A stack that does not exist yet has
# none, so anyone could create games: the deploy workflow sets REQUIRE_ACCESS_CODE=1, which stops
# such a deploy before anything is created.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

STACK_NAME="${STACK_NAME:-gen-engine}"
export AWS_REGION="${AWS_REGION:-us-east-2}"
export AWS_DEFAULT_REGION="$AWS_REGION"

for var in ANTHROPIC_API_KEY OPENAI_API_KEY; do
  if [[ -z "${!var:-}" ]]; then
    echo "error: $var is not set" >&2
    exit 1
  fi
done

ACCOUNT_ID="$(aws sts get-caller-identity --query Account --output text)"
ARTIFACT_BUCKET="${ARTIFACT_BUCKET:-gen-engine-artifacts-${ACCOUNT_ID}-${AWS_REGION}}"

# `cloudformation deploy` reuses a parameter's previous value only on a stack it updates:
# one that exists, is past REVIEW_IN_PROGRESS and already has the parameter.
stack_keeps() { # <ParameterKey>
  aws cloudformation describe-stacks --stack-name "$STACK_NAME" --output json 2>/dev/null \
    | jq -e --arg key "$1" '.Stacks[0] | .StackStatus != "REVIEW_IN_PROGRESS" and any(.Parameters[]?; .ParameterKey == $key)' >/dev/null 2>&1
}
if [[ -n "${CREATE_ACCESS_CODE:-}" ]]; then
  ACCESS_STATE="set: CREATE_ACCESS_CODE given, creating a game needs that code"
elif stack_keeps CreateAccessCode; then
  ACCESS_STATE="unchanged: no CREATE_ACCESS_CODE given, the stack keeps the code it has"
elif [[ "${REQUIRE_ACCESS_CODE:-}" == "1" ]]; then
  NO_CODE="CREATE_ACCESS_CODE is not set and stack $STACK_NAME has no code to keep (a first deploy), so anyone could create games. Add the repository secret CREATE_ACCESS_CODE (Settings > Secrets and variables > Actions) and deploy again."
  echo "error: $NO_CODE" >&2
  if [[ -n "${GITHUB_ACTIONS:-}" ]]; then echo "::error title=No access code::$NO_CODE"; fi
  exit 1
else
  ACCESS_STATE="none: no CREATE_ACCESS_CODE given and no stack to keep one from, anyone can create games"
fi
echo "Access code: $ACCESS_STATE"
if [[ -n "${GITHUB_ACTIONS:-}" ]]; then echo "::notice title=Access code::$ACCESS_STATE"; fi

# 1. Artifact bucket for `cloudformation package` (private, expires old uploads).
if ! aws s3api head-bucket --bucket "$ARTIFACT_BUCKET" 2>/dev/null; then
  echo "Creating artifact bucket $ARTIFACT_BUCKET"
  if [[ "$AWS_REGION" == "us-east-1" ]]; then
    aws s3api create-bucket --bucket "$ARTIFACT_BUCKET" >/dev/null
  else
    aws s3api create-bucket --bucket "$ARTIFACT_BUCKET" \
      --create-bucket-configuration "LocationConstraint=$AWS_REGION" >/dev/null
  fi
  aws s3api put-public-access-block --bucket "$ARTIFACT_BUCKET" --public-access-block-configuration \
    BlockPublicAcls=true,IgnorePublicAcls=true,BlockPublicPolicy=true,RestrictPublicBuckets=true
  aws s3api put-bucket-lifecycle-configuration --bucket "$ARTIFACT_BUCKET" --lifecycle-configuration \
    '{"Rules":[{"ID":"expire-artifacts","Status":"Enabled","Filter":{"Prefix":""},"Expiration":{"Days":30}}]}'
fi

# 2. Lambda bundles (sharp for linux-x64 is installed next to them).
if [[ "${SKIP_BUILD:-}" != "1" ]]; then
  pnpm --filter @gen/server build:lambda
fi
for fn in api worker; do
  [[ -f packages/server/dist/lambda/$fn/index.mjs ]] || { echo "error: missing bundle for $fn; run pnpm lambda:build" >&2; exit 1; }
done

# 3. Package and deploy.
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT

# Under GitHub Actions, turn a failure into annotations: which step failed, the tail of its
# output, and the reasons CloudFormation gives for any resource that failed. Account ids are masked.
STEP="setup"
annotate_failure() {
  local code=$?
  [[ -n "${GITHUB_ACTIONS:-}" ]] || return $code
  # The failing command's stdout may be redirected (the trap runs in its context), so write
  # the annotations to the script's original stdout, saved as fd 3.
  exec 1>&3
  local mask='s/[0-9]{12}/<account>/g'
  echo "::error title=Deploy failed::step: $STEP (exit $code)"
  if [[ -s "$TMP/step.log" ]]; then
    tail -c 1800 "$TMP/step.log" | tr '\n' ' ' | sed -E "$mask" | sed 's/^/::error title=Deploy output::/'
    echo
  fi
  aws cloudformation describe-stack-events --stack-name "$STACK_NAME" --max-items 40 \
    --query "StackEvents[?contains(ResourceStatus,'FAILED')].[LogicalResourceId,ResourceStatus,ResourceStatusReason]" \
    --output text 2>/dev/null | head -8 | sed -E "$mask" | cut -c1-600 | sed 's/^/::error title=Stack event::/' || true
  return $code
}
# errtrace: the ERR trap must also fire for failures inside run().
set -E
exec 3>&1
trap annotate_failure ERR
run() { # run a command, keeping its combined output for annotate_failure
  "$@" 2>&1 | tee "$TMP/step.log"
}

STEP="cloudformation package"
run aws cloudformation package \
  --template-file infra/stack.yaml \
  --s3-bucket "$ARTIFACT_BUCKET" \
  --s3-prefix "$STACK_NAME" \
  --output-template-file "$TMP/packaged.yaml" >/dev/null

# Parameter overrides as Key=Value arguments. Unset or empty variables are skipped,
# so the stack keeps its current value.
PARAMS=()
add_param() { # <ParameterKey> <ENV_NAME>
  local value="${!2:-}"
  if [[ -n "$value" ]]; then PARAMS+=("$1=$value"); fi
}
add_param AnthropicApiKey ANTHROPIC_API_KEY
add_param OpenAIApiKey OPENAI_API_KEY
add_param AllowedOrigin ALLOWED_ORIGIN
add_param CreateAccessCode CREATE_ACCESS_CODE
add_param MaxJobsPerIpPerDay MAX_JOBS_PER_IP_PER_DAY
add_param MaxRevisionsPerIpPerDay MAX_REVISIONS_PER_IP_PER_DAY
add_param DailySpendCapUsd DAILY_SPEND_CAP_USD
add_param MaxPromptChars MAX_PROMPT_CHARS
add_param ModelSmall MODEL_SMALL
add_param ModelMid MODEL_MID
add_param ModelTop MODEL_TOP
add_param ModelImage MODEL_IMAGE
add_param ModelImageFast MODEL_IMAGE_FAST
add_param MaxImagesPerGame MAX_IMAGES_PER_GAME
add_param MaxUsdPerGame MAX_USD_PER_GAME
add_param PipelineMode PIPELINE_MODE
add_param TrustForwardedFor TRUST_FORWARDED_FOR
add_param OpenWorlds OPEN_WORLDS
add_param Revisions REVISIONS

# SubQ Savant is optional. The key itself is never printed, only whether one was given.
# An empty SubqApiKey makes the stack leave SUBQ_API_KEY off both functions (stack.yaml).
if [[ -n "${SUBQ_API_KEY:-}" ]]; then
  PARAMS+=("SubqApiKey=$SUBQ_API_KEY")
  SUBQ_STATE="on: SUBQ_API_KEY given, the API offers the savant model choice"
elif [[ "${SUBQ_OFF:-}" == "1" ]]; then
  PARAMS+=("SubqApiKey=")
  SUBQ_STATE="off: no SUBQ_API_KEY and SUBQ_OFF=1, any stored SubQ key is cleared"
else
  SUBQ_STATE="unchanged: no SUBQ_API_KEY, the stack keeps its current SubQ key (none on a first deploy)"
fi
echo "SubQ Savant: $SUBQ_STATE"
if [[ -n "${GITHUB_ACTIONS:-}" ]]; then echo "::notice title=SubQ Savant::$SUBQ_STATE"; fi

echo "Deploying stack $STACK_NAME in $AWS_REGION"
STEP="cloudformation deploy"
run aws cloudformation deploy \
  --template-file "$TMP/packaged.yaml" \
  --stack-name "$STACK_NAME" \
  --capabilities CAPABILITY_IAM \
  --no-fail-on-empty-changeset \
  --parameter-overrides "${PARAMS[@]}" \
  --tags project=gen-engine

output() {
  aws cloudformation describe-stacks --stack-name "$STACK_NAME" \
    --query "Stacks[0].Outputs[?OutputKey=='$1'].OutputValue" --output text
}
BUCKET="$(output BucketName)"

# 4. Library: files are immutable (new art gets new names); the manifest is short-lived.
if [[ -d library ]]; then
  echo "Syncing library/ to s3://$BUCKET/lib/"
  STEP="library sync"
  run aws s3 sync library/ "s3://$BUCKET/lib/" \
    --exclude "_spike/*" --exclude "manifest.json" --exclude ".*" --exclude "*/.*" \
    --cache-control "public, max-age=31536000, immutable" \
    --only-show-errors
  if [[ -f library/manifest.json ]]; then
    aws s3 cp library/manifest.json "s3://$BUCKET/lib/manifest.json" \
      --cache-control "public, max-age=60" --content-type application/json --only-show-errors
  fi
fi

STEP="write outputs"
# 5. Non-secret outputs for the web app and humans.
aws cloudformation describe-stacks --stack-name "$STACK_NAME" --output json \
  | jq --arg region "$AWS_REGION" --arg stack "$STACK_NAME" '
      (.Stacks[0].Outputs | map({key: .OutputKey, value: .OutputValue}) | from_entries) as $o
      | {
          stack: $stack,
          region: $region,
          apiUrl: $o.ApiUrl,
          cdnBase: ("https://" + $o.CdnDomain),
          cdnDomain: $o.CdnDomain,
          distributionId: $o.DistributionId,
          bucket: $o.BucketName,
          table: $o.TableName,
          apiFunction: $o.ApiFunctionName,
          workerFunction: $o.WorkerFunctionName
        }' > infra/outputs.json

echo "Wrote infra/outputs.json:"
cat infra/outputs.json
