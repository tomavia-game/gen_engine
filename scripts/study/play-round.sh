#!/usr/bin/env bash
# Play published games of a study round in the real player on any machine of the round, and keep
# what the study needs in a folder that can be committed.
#
#   scripts/study/play-round.sh <date folder> <continuous minutes> slug [slug...]
#   e.g. scripts/study/play-round.sh 2026-12-14-b 60 tide-knight kitchen-titans
#
# Needs: this branch's scripts/study/, docs/study/<date folder>/data/<slug>/state.json (written by
# the machine that made the game; it holds the game id), the machine's global Playwright and
# Chromium, HTTPS_PROXY as the session has it. The game must be PUBLISHED (round B's are, at once):
# no edit token is used or needed here.
#
# Per game, one continuous run from a fresh start following the on-screen guide (a full playthrough
# only if it reaches the ending by play alone), through the machine's browser gate, one at a time.
# Screenshots stay in study-runs/play/<slug>/live/ (not committed); the report, the event log and
# WebP copies of the screenshots (at most 960 px wide) go to docs/study/<date folder>/data/<slug>/live/.
# Commit exactly that: git add docs/study/<date folder>/data/*/live && git commit && push to your
# own stream branch, then tell the study lead the commit. No response bodies, no tokens: the
# script copies only report.md, log.jsonl and images.
# A game already played here (report.md exists) is skipped; rerun the same command to continue.
set -u
date="$1"; minutes="$2"; shift 2
cd "$(dirname "$0")/../.."
site="${STUDY_SITE:-https://gen-engine-ten.vercel.app}"
for slug in "$@"; do
  data="docs/study/$date/data/$slug"; run="study-runs/play/$slug/live"
  id=$(node -p 'try{JSON.parse(require("fs").readFileSync(process.argv[1]+"/state.json","utf8")).gameId||""}catch{""}' "$data")
  [ -n "$id" ] || { echo "$slug: no game id in $data/state.json"; continue; }
  if [ ! -f "$run/report.md" ]; then
    mkdir -p "$run"
    scripts/heavy.sh --browser node scripts/study/play-live.mjs --url "$site/g/$id" --out "$run" --mode guide --budget "$minutes" > "study-runs/play/$slug/live.log" 2>&1
    echo "$slug played, exit $? $(date -u +%T)"
  fi
  [ -f "$run/report.md" ] || { echo "$slug: no report (see study-runs/play/$slug/live.log)"; continue; }
  mkdir -p "$data/live"
  cp "$run/report.md" "$run/log.jsonl" "$data/live/"
  node scripts/study/webp.mjs "$run" "$data/live" >/dev/null 2>&1 && sed -i 's/\.png/.webp/g' "$data/live/report.md" || echo "$slug: no image converter here; images not kept (report and log are)"
  if grep -rlE '"editToken"|gen\.(jobs|games)\.v1' "$data/live" >/dev/null 2>&1; then echo "$slug: a token-like string is in the kept files: do not commit, tell the study lead"; exit 1; fi
  echo "$slug: $(grep -aE '^- (Played|Ending|Deaths)' "$data/live/report.md" | tr '\n' ' ' | cut -c1-300)"
done
echo "Commit: git add docs/study/$date/data/*/live"
