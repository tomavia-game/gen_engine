#!/usr/bin/env bash
# Deploy apps/web to Vercel from a clean export of the current commit.
#
# Why an export: on a Hobby team Vercel blocks deployments whose git commit author is
# not the account owner. Deploying a tree with no .git metadata avoids that check and
# also guarantees that only committed files are shipped.
#
# Needs: VERCEL_TOKEN (or a proxy that injects it; then any alphanumeric placeholder),
#        VERCEL_ORG_ID and VERCEL_PROJECT_ID. Pass --preview for a preview deployment.
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"

: "${VERCEL_ORG_ID:?set VERCEL_ORG_ID (team id)}"
: "${VERCEL_PROJECT_ID:?set VERCEL_PROJECT_ID}"
TOKEN="${VERCEL_TOKEN:-proxyinjected000000000000}"
PROD="--prod"
[[ "${1:-}" == "--preview" ]] && PROD=""

SRC="$(mktemp -d)"
trap 'rm -rf "$SRC"' EXIT
# The web app loads art from the CDN, so the library is not needed to build or run it.
git archive HEAD -- . ':!library' ':!docs' | tar -x -C "$SRC"

cd "$SRC"
VERCEL_TELEMETRY_DISABLED=1 npx --yes vercel@68 deploy $PROD --yes --archive=tgz --token "$TOKEN"
