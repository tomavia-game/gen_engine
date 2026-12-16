#!/bin/bash
# Verify the two stored games whose gate line changed, on each given commit, in the probe worktree.
# usage: bis.sh <sha>...   (results appended to bis.out)
S=/path/to/scratch
P=/home/user/gen_engine/.claude/worktrees/probe
cd $P || exit 1
for sha in "$@"; do
  git checkout -q --detach "$sha" || { echo "checkout $sha failed" >> $S/bis.out; continue; }
  pnpm install --offline --frozen-lockfile > $S/bis.install 2>&1
  echo "=== $(git rev-parse --short=8 HEAD) $(date -u +%H:%M:%S)" >> $S/bis.out
  scripts/heavy.sh pnpm --filter @gen/pipeline exec tsx $S/reverify/from.mts $P \
    $P/packages/pipeline/smoke-results/flesh-b/a_survival_game_on_a_frozen_island_where_you_hun.json \
    $P/docs/study/2026-12-14/bundles/ringside-couriers.json 2>&1 | grep -E "^###|lost|softlock|stuck|BLOCKING playtest" | cut -c1-420 >> $S/bis.out
done
echo "done $(date -u +%H:%M:%S)" >> $S/bis.out
