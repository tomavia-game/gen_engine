#!/bin/bash
# usage: stack-merge.sh <worktree> <sha> [keep-evals]
# Starts a merge without committing, leaves accidental eval result files out, prints what needs a look.
set -u
wt=$1; sha=$2; keep=${3:-}
cd "$wt" || exit 1
if [ -n "$(git status --porcelain | head -1)" ]; then echo "worktree not clean"; git status --short | head; exit 2; fi
git merge --no-commit --no-ff "$sha" > /path/to/scratch/merge.out 2>&1; rc=$?
echo "merge rc=$rc $(git rev-parse --short=8 HEAD) <- $(git rev-parse --short=8 "$sha")"
grep -E 'CONFLICT|Automatic merge failed|Already up to date' /path/to/scratch/merge.out | head -20
if [ -z "$keep" ]; then
  a=$(git diff --cached --name-only --diff-filter=A HEAD -- evals/ apps/web/public/eval-samples | wc -l)
  m=$(git diff --cached --name-only --diff-filter=M HEAD -- evals/ apps/web/public/eval-samples | wc -l)
  d=$(git diff --cached --name-only --diff-filter=D HEAD -- evals/ apps/web/public/eval-samples | wc -l)
  echo "eval paths: added $a modified $m deleted $d"
  if [ "$a" -gt 0 ]; then git diff --cached --name-only -z --diff-filter=A HEAD -- evals/ apps/web/public/eval-samples | xargs -0 git rm -q -f --; fi
  if [ "$m" -gt 0 ] || [ "$d" -gt 0 ]; then git diff --cached --name-only -z --diff-filter=MD HEAD -- evals/ apps/web/public/eval-samples | xargs -0 git checkout -q HEAD --; fi
  echo "eval paths after cleanup: $(git diff --cached --name-only HEAD -- evals/ apps/web/public/eval-samples | wc -l)"
else
  echo "eval paths kept as merged:"; git diff --cached --stat HEAD -- evals/ apps/web/public/eval-samples | tail -3
fi
echo "evals/request run lines: $(grep -cvE '^\s*(#|$)' evals/request 2>/dev/null)"
echo "smoke-request @branch lines: $(grep -c '^@branch' packages/pipeline/smoke-request 2>/dev/null)"
echo "spec index duplicate lines: $(sort packages/spec/src/index.ts | uniq -d | grep -c 'export')"
echo "infra/workflow changes:"; git diff --cached --stat HEAD -- infra .github scripts/deploy-vercel.sh | tail -8
echo "unmerged:"; git diff --name-only --diff-filter=U | head -20
echo "files changed: $(git diff --cached --name-only HEAD | wc -l)"
