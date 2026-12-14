#!/bin/bash
# The replay gate on a second worktree, beside the suite. usage: gate-f.sh <sha>
S=/path/to/scratch
cd /home/user/gen_engine/.claude/worktrees/base-main || exit 1
git checkout -q --detach "$1" || exit 1
sha=$(git rev-parse --short=8 HEAD)
echo "start $(date -u +%H:%M:%S) on $sha" > $S/gate-f.status
pnpm install --offline --frozen-lockfile > $S/gate-f.install 2>&1; echo "install exit=$?" >> $S/gate-f.status
scripts/replay-gate.sh run $S/gate-$sha.tsv > $S/gate-f.run 2>&1; echo "gate run exit=$? $(date -u +%H:%M:%S)" >> $S/gate-f.status
scripts/replay-gate.sh compare docs/feedback/replay/main-before.tsv $S/gate-$sha.tsv > $S/gate-f.compare 2>&1; echo "gate compare exit=$? $(date -u +%H:%M:%S)" >> $S/gate-f.status
echo done >> $S/gate-f.status
