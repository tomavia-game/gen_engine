#!/bin/bash
# In the probe worktree at <sha>, apply a sed expression to tuning.ts (not committed), verify the two stored games, restore.
# usage: try.sh <sha> <tag> <sed expression>
S=/path/to/scratch
P=/home/user/gen_engine/.claude/worktrees/probe
cd $P || exit 1
git checkout -q -- . ; git checkout -q --detach "$1" || exit 1
pnpm install --offline --frozen-lockfile > $S/try.install 2>&1
sed -i "$3" packages/spec/src/tuning.ts
echo "=== $(git rev-parse --short=8 HEAD) [$2] $(date -u +%H:%M:%S) diff: $(git diff --stat -- packages/spec/src/tuning.ts | tail -1)" >> $S/try.out
git diff -U0 -- packages/spec/src/tuning.ts | grep -E '^[-+] ' | cut -c1-120 >> $S/try.out
scripts/heavy.sh pnpm --filter @gen/pipeline exec tsx $S/reverify/from.mts $P \
  $P/packages/pipeline/smoke-results/flesh-b/a_survival_game_on_a_frozen_island_where_you_hun.json \
  $P/docs/study/2026-12-14/bundles/ringside-couriers.json 2>&1 | grep -E "^###|lost|softlock|stuck|BLOCKING playtest" | cut -c1-330 >> $S/try.out
git checkout -q -- packages/spec/src/tuning.ts
echo "done [$2] $(date -u +%H:%M:%S)" >> $S/try.out
