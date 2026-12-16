#!/bin/bash
# Runs the named combined flows in the probe worktree at a given commit (its own port and data folder),
# so the stack stays free for merges. Usage: flows3-run.sh <sha> <tag> <flow>...
S=/path/to/scratch
P=/home/user/gen_engine/.claude/worktrees/probe
sha=$1; tag=$2; shift 2
cd $P || exit 1
echo "start $(date -u +%H:%M:%S) want $sha flows: $*" > $S/flows3-$tag.status
git checkout -q --detach $sha || { echo "checkout failed" >> $S/flows3-$tag.status; exit 1; }
echo "on $(git rev-parse --short=8 HEAD)" >> $S/flows3-$tag.status
pnpm install --offline --frozen-lockfile > $S/flows3-$tag.install 2>&1; echo "install exit=$?" >> $S/flows3-$tag.status
rm -rf $S/flows-out3-$tag
FLOWS_PORT=3210 FLOWS_OUT=$S/flows-out3-$tag scripts/flows.sh "$@" > $S/flows3-$tag.run 2>&1; echo "flows exit=$? $(date -u +%H:%M:%S)" >> $S/flows3-$tag.status
echo done >> $S/flows3-$tag.status
