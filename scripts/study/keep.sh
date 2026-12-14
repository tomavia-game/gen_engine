#!/usr/bin/env bash
# Copy what reproduces a round's findings from study-runs/<round>/ (not committed) into
# docs/study/<date>/data/<slug>/ (committed): the job record, the sheet, plans, the timeline,
# the game record, the bundle, the harness reports and the saved states (states.tar.gz).
# Never the edit token (secret.json) and never screenshots (evidence images go to img/ as WebP).
#   scripts/study/keep.sh a 2026-12-14
set -eu
round="$1"; date="$2"
cd "$(dirname "$0")/../.."
for dir in study-runs/"$round"/*/; do
  slug=$(basename "$dir"); out="docs/study/$date/data/$slug"; mkdir -p "$out"
  for f in job.json state.json intake.json game.json timeline.jsonl bundle.json assets.json inspect.md botplay.md; do
    [ -f "$dir$f" ] && cp "$dir$f" "$out/"
  done
  # A flat copy named by slug for the lead's replay gate (scripts/replay-gate.sh names a game by its file).
  [ -f "$dir"bundle.json ] && mkdir -p "docs/study/$date/bundles" && cp "$dir"bundle.json "docs/study/$date/bundles/$slug.json"
  cp "$dir"plan-*.json "$out/" 2>/dev/null || true
  [ -d "$dir/states" ] && tar -czf "$out/states.tar.gz" -C "$dir" states
  [ -d "$dir/local-standin" ] && tar -czf "$out/local-standin.tar.gz" -C "$dir" --exclude=assets local-standin
  [ -d "$dir/repro" ] && cp -r "$dir/repro" "$out/"
done
if grep -rl '"editToken"' "docs/study/$date/data" 2>/dev/null; then echo "an edit token was copied: remove it" >&2; exit 1; fi
du -sh "docs/study/$date/data"
