#!/bin/bash
# Replay one published bundle on a tree. usage: one-replay.sh <worktree> <sha> <bundle file name>
S=/path/to/scratch
cd "$1" || exit 1
git checkout -q --detach "$2" || exit 1
pnpm install --offline --frozen-lockfile > $S/one-replay.install 2>&1 || { echo "install failed"; exit 1; }
sha=$(git rev-parse --short=8 HEAD)
echo "== tree $sha $(date -u +%H:%M:%S)"
scripts/heavy.sh pnpm --filter @gen/pipeline exec tsx scripts/replay.ts $S/live-bundles/$3 2>&1 | grep -E "seed [0-9]+:" | cut -c1-1500
