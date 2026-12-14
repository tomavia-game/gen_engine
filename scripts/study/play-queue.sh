#!/usr/bin/env bash
# Play a list of games in the real player, one after another, each twice:
#   1. continuous: from a fresh start, following the guide like a person (live/)
#   2. stitched: every saved mission or area state from botplay, with injected jumps allowed,
#      so every part of the game is seen in the real renderer (live-states/)
# A playthrough counts as full only when the continuous run reaches the ending.
#   scripts/study/play-queue.sh <round> <continuous-minutes> <stitched-minutes> <per-state-sim-seconds> <states: all|missions> slug [slug...]
set -u
round="$1"; cont="$2"; st="$3"; per="$4"; which="$5"; shift 5
cd "$(dirname "$0")/../.."
for slug in "$@"; do
  dir="study-runs/$round/$slug"
  [ -f "$dir/state.json" ] || { echo "$slug: no run folder"; continue; }
  if [ ! -f "$dir/live/report.md" ]; then
    scripts/heavy.sh --browser node scripts/study/play-live.mjs "$dir" --mode guide --budget "$cont" > "$dir/live.log" 2>&1
    echo "$slug continuous exit $? $(date -u +%T)"
  fi
  if [ "$st" != 0 ] && [ ! -f "$dir/live-states/report.md" ]; then
    scripts/heavy.sh --browser node scripts/study/play-live.mjs "$dir" --mode tour --from-state "$which" --per-state "$per" --budget "$st" --out "$dir/live-states" > "$dir/live-states.log" 2>&1
    echo "$slug stitched exit $? $(date -u +%T)"
  fi
done
