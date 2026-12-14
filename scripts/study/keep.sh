#!/usr/bin/env bash
# Copy what reproduces a round's findings from study-runs/<round>/ (not committed) into
# docs/study/<date>/data/<slug>/ (committed): the config, the job record, the sheet, plans, the
# timeline, the game record, the bundle and each revised version's bundle (bundle-v<N>.json),
# revisions.json, the harness reports, the saved states (states.tar.gz), the web maker's log
# (web/log.jsonl) and its screenshots as WebP at most 960 px wide (web/*.webp; skipped with a note
# when neither sharp nor cwebp is on the machine). A flat copy of the first version's bundle goes
# to docs/study/<date>/bundles/<slug>.json for the replay gate.
# Never the edit token: secret.json is never copied, and the run stops with an error if the token,
# the "editToken" field or the creator's localStorage payload (gen.jobs.v1 / gen.games.v1) shows
# up anywhere under data/ or bundles/.
#   scripts/study/keep.sh <round> <date> [slug ...]
# STUDY_RUNS_DIR (default study-runs) and STUDY_DOCS_DIR (default docs/study) move both ends, for tests.
set -eu
round="$1"; date="$2"; shift 2
cd "$(dirname "$0")/../.."
runs="${STUDY_RUNS_DIR:-study-runs}"; docs="${STUDY_DOCS_DIR:-docs/study}"
if [ $# -gt 0 ]; then dirs=(); for s in "$@"; do dirs+=("$runs/$round/$s/"); done; else dirs=("$runs/$round"/*/); fi
for dir in "${dirs[@]}"; do
  [ -d "$dir" ] || { echo "keep: no $dir" >&2; continue; }
  slug=$(basename "$dir"); out="$docs/$date/data/$slug"; mkdir -p "$out"
  for f in config.json job.json state.json intake.json game.json timeline.jsonl bundle.json assets.json inspect.md botplay.md revisions.json; do
    [ -f "$dir$f" ] && cp "$dir$f" "$out/"
  done
  # A flat copy named by slug for the lead's replay gate (scripts/replay-gate.sh names a game by its file).
  [ -f "$dir"bundle.json ] && mkdir -p "$docs/$date/bundles" && cp "$dir"bundle.json "$docs/$date/bundles/$slug.json"
  # The real-player runs: the report and the event log (screenshots stay out; evidence images go to img/).
  for l in live live-states live2; do [ -f "$dir$l/report.md" ] && mkdir -p "$out/$l" && cp "$dir$l/report.md" "$dir$l/log.jsonl" "$out/$l/" 2>/dev/null || true; done
  cp "$dir"plan-*.json "$dir"bundle-v*.json "$out/" 2>/dev/null || true
  [ -d "$dir/states" ] && tar -czf "$out/states.tar.gz" -C "$dir" states
  [ -d "$dir/local-standin" ] && tar -czf "$out/local-standin.tar.gz" -C "$dir" --exclude=assets local-standin
  [ -d "$dir/repro" ] && cp -r "$dir/repro" "$out/"
  if [ -d "$dir/web" ]; then
    mkdir -p "$out/web"
    [ -f "$dir/web/log.jsonl" ] && cp "$dir/web/log.jsonl" "$out/web/"
    node scripts/study/webp.mjs "$dir/web" "$out/web" || echo "keep: $slug: screenshots not kept (no converter)"
  fi
done
# The token guard: field names, the localStorage keys, and every token value this round holds.
leak=0
grep -rlE '"editToken"|gen\.(jobs|games)\.v1' "$docs/$date/data" "$docs/$date/bundles" 2>/dev/null && leak=1
for s in "$runs/$round"/*/secret.json; do
  [ -f "$s" ] || continue
  tok=$(node -e 'try{const s=JSON.parse(require("fs").readFileSync(process.argv[1],"utf8"));if(s.editToken)console.log(s.editToken)}catch{}' "$s")
  [ -n "$tok" ] && grep -rlF -- "$tok" "$docs/$date" 2>/dev/null && leak=1
done
if [ "$leak" = 1 ]; then echo "an edit token or the creator's storage was copied under $docs/$date: remove it" >&2; exit 1; fi
du -sh "$docs/$date/data"
