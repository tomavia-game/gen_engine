#!/bin/bash
# Typecheck, whole suite and acceptance run on the review worktree's tree. usage: chk-f.sh <sha>
S=/path/to/scratch
cd /home/user/gen_engine/.claude/worktrees/review-4 || exit 1
git checkout -q --detach "$1" || exit 1
echo "start $(date -u +%H:%M:%S) on $(git rev-parse --short=8 HEAD)" > $S/chk-f.status
pnpm install --offline --frozen-lockfile > $S/chk-f.install 2>&1; echo "install exit=$?" >> $S/chk-f.status
scripts/heavy.sh pnpm typecheck > $S/chk-f.tc 2>&1; echo "typecheck exit=$? $(date -u +%H:%M:%S)" >> $S/chk-f.status
scripts/heavy.sh pnpm vitest run > $S/chk-f.test 2>&1; echo "tests exit=$? $(date -u +%H:%M:%S)" >> $S/chk-f.status
GEN_OPEN_ACCEPTANCE=1 scripts/heavy.sh pnpm vitest run packages/verify/src/dynamic/open/open.acceptance.test.ts > $S/chk-f.acc 2>&1; echo "acceptance exit=$? $(date -u +%H:%M:%S)" >> $S/chk-f.status
echo done >> $S/chk-f.status
