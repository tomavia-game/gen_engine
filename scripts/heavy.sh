#!/usr/bin/env bash
# Machine-wide gate for heavy commands, so several agents working in separate
# worktrees cannot exhaust the build machine's memory between them.
#
#   scripts/heavy.sh pnpm vitest run packages/sim/src/open
#   scripts/heavy.sh pnpm --filter @gen/sim typecheck
#   scripts/heavy.sh --browser node packages/runtime/scripts/shots.mjs
#
# Three pools, each with its own limit across every checkout on the machine:
# test commands (GEN_HEAVY_SLOTS, default 3), type checks (GEN_TSC_SLOTS,
# default 2) and, with --browser, headless browsers (GEN_BROWSER_SLOTS, default
# 2). The rest wait their turn. The pools are separate so short type checks and
# tests never sit behind a long browser run. The locks live outside the repo so
# every worktree shares them.
set -u

browser=0
if [ "${1:-}" = "--browser" ]; then
  browser=1
  shift
fi
if [ $# -eq 0 ]; then
  echo "usage: scripts/heavy.sh [--browser] <command...>" >&2
  exit 2
fi

dir="${GEN_HEAVY_DIR:-/tmp/gen-heavy}"
pool=slot
slots="${GEN_HEAVY_SLOTS:-3}"
case " $* " in
  *" typecheck "*|*" tsc "*) pool=tsc; slots="${GEN_TSC_SLOTS:-2}" ;;
esac
mkdir -p "$dir"

if [ "$browser" = 1 ]; then
  # Headless Chromium with software WebGL is slow (a scripted run can take most
  # of an hour), so browser commands have their own pool (GEN_BROWSER_SLOTS,
  # default 2) and do not hold a test slot while they run.
  pool=browser
  slots="${GEN_BROWSER_SLOTS:-2}"
fi

waited=0
while true; do
  for i in $(seq 1 "$slots"); do
    exec 9>"$dir/$pool-$i.lock"
    if flock -n 9; then
      [ "$waited" -gt 0 ] && echo "heavy.sh: waited ${waited}s for a slot" >&2
      "$@"
      exit $?
    fi
    exec 9>&-
  done
  sleep 3
  waited=$((waited + 3))
done
