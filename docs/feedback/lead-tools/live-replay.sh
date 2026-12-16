#!/bin/bash
# Replay the published bundles (as stored, shipped seed) through verify on a tree. usage: live-replay.sh <worktree> <sha|-> <tag>
S=/path/to/scratch
B=$S/live-bundles
cd "$1" || exit 1
if [ "$2" != "-" ]; then git checkout -q --detach "$2" || exit 1; pnpm install --offline --frozen-lockfile > $S/live-replay-$3.install 2>&1 || exit 1; fi
sha=$(git rev-parse --short=8 HEAD)
out=$S/live-replay-$3.out
echo "tree $sha start $(date -u +%H:%M:%S)" > $out
scripts/heavy.sh pnpm --filter @gen/pipeline exec tsx scripts/replay.ts $B/z3kzksdssb3vbgi4-v2.json $B/pkui4nxjqzkerj8t-v3.json $B/jxkh2ypzuwx9u2r3-v3.json $B/ecdsffnywgtx937j-v1.json $B/arhg8c3druvcv2ef-v2.json $B/aga5muf6ksydf9gb-v1.json $B/py2vam2ki6zbnduu-v1.json $B/rpcrzhsdpczbrktn-v2.json >> $out 2>&1
echo "exit=$? $(date -u +%H:%M:%S)" >> $out
