#!/usr/bin/env bash
# Make every game of a round, N at a time (default 2), each into study-runs/<round>/<slug>.
#   scripts/study/make-round.sh a [parallel]
# Reruns are safe: a game with a state file is resumed, never created twice.
set -u
round="$1"; par="${2:-2}"
cd "$(dirname "$0")/../.."
mkdir -p "study-runs/$round"
ls scripts/study/rounds/"$round"/*.json | xargs -P "$par" -I{} sh -c '
  slug=$(basename {} .json | sed "s/^[0-9]*-//")
  out="study-runs/'"$round"'/$slug"
  mkdir -p "$out"
  NODE_USE_ENV_PROXY=1 node scripts/study/make.mjs {} --out "$out" $( [ -f "$out/state.json" ] && echo --resume ) >> "$out/make.log" 2>&1
  echo "$slug exit $?"'
