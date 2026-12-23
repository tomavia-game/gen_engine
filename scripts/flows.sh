#!/usr/bin/env bash
# Combined browser flows: every stream's browser flow, one after another, against ONE local
# site running the real API with the fixture pipeline (no model calls, a fresh data folder).
#
# Each stream's own tests prove its own screens. This run is what catches one stream's merge
# breaking another stream's screen. The lead runs it after each merge into the integration
# branch and before every push to main; anyone can run it before handing in a milestone.
#
#   scripts/flows.sh                  # all flows
#   scripts/flows.sh revise gallery   # only these
#   FLOWS_PORT=3200 FLOWS_OUT=/tmp/gen-flows scripts/flows.sh
#   FLOWS_BASE=http://localhost:3000 scripts/flows.sh   # a site that is already running
#
# A flow is one line in FLOWS below: a name and a command, where {base} is the site and {out}
# a folder for its screenshots. A flow script takes --base and --out, prints one PASS or FAIL
# line per step, exits non-zero when a step fails, and makes no model call
# (docs/feedback/FLOWS.md has the rules and what each flow covers).
#
# One headless browser at a time: each flow runs under scripts/heavy.sh --browser.
set -uo pipefail

root="$(cd "$(dirname "$0")/.." && pwd)"
port="${FLOWS_PORT:-3200}"
out="${FLOWS_OUT:-${TMPDIR:-/tmp}/gen-flows}"
base="${FLOWS_BASE:-http://localhost:$port}"

FLOWS=(
  "gallery|node apps/web/scripts/auto-gallery-check.mjs --base {base} --out {out}/gallery"
  "revise|node apps/web/scripts/revise-flow.mjs --base {base} --out {out}/revise"
  "evals|node apps/web/scripts/evals-check.mjs --base {base} --out {out}/evals"
  "state|node packages/runtime/scripts/state-flow.mjs --base {base} --out {out}/state"
  "telemetry|node apps/web/scripts/telemetry-e2e.mjs --base {base} --out {out}/telemetry --data {out}/data --shots"
  "difficulty|node apps/web/scripts/difficulty-flow.mjs --base {base} --out {out}/difficulty"
  "model|node apps/web/scripts/model-choice-flow.mjs --base {base} --out {out}/model"
  "controls|node apps/web/scripts/controls-flow.mjs --base {base} --out {out}/controls"
  "variants|node apps/web/scripts/variants-flow.mjs --base {base} --out {out}/variants --data {out}/data"
)

mkdir -p "$out"
server_pid=""
stop_server() {
  if [ -n "$server_pid" ]; then
    # next dev starts children; stop the whole group this script started, nothing else.
    kill -TERM -- "-$server_pid" 2>/dev/null || kill -TERM "$server_pid" 2>/dev/null || true
  fi
}
trap stop_server EXIT

if [ -z "${FLOWS_BASE:-}" ]; then
  data="$out/data"
  rm -rf "$data"
  mkdir -p "$data"
  # A dev cache left by a killed `next dev` makes the home page reload in a loop, and every flow
  # then times out on its first click. Start from a clean one.
  rm -rf "$root/apps/web/.next/dev"
  (
    cd "$root/apps/web"
    # The API in process with the fixture pipeline; SUBQ_API_KEY set so the model switch is shown
    # (the fixture pipeline calls no model whatever the choice).
    # Every flow makes games from this one address: the daily limit per address is lifted for the run.
    exec env -u NEXT_PUBLIC_MOCK_API PIPELINE=fake FAKE_PIPELINE_STEP_MS="${FLOWS_STEP_MS:-400}" \
      DATA_DIR="$data" PORT="$port" SUBQ_API_KEY=proxy-injected MAX_JOBS_PER_IP_PER_DAY=100 \
      setsid pnpm exec next dev -p "$port"
  ) > "$out/server.log" 2>&1 &
  server_pid=$!
  echo "starting the site on $base (log: $out/server.log)"
  for _ in $(seq 1 90); do
    if curl -sf -m 5 "$base/api/health" > /dev/null 2>&1; then break; fi
    if ! kill -0 "$server_pid" 2>/dev/null; then echo "the site stopped while starting; see $out/server.log" >&2; exit 2; fi
    sleep 2
  done
  curl -sf -m 10 "$base/api/health" > /dev/null || { echo "the site did not answer on $base; see $out/server.log" >&2; exit 2; }
  # The dev server compiles a page on its first request; load the first pages once so a flow's
  # first click does not race that compile.
  for page in / /gallery /evals /variants; do curl -s -m 120 -o /dev/null "$base$page" || true; done
fi
echo "site: $(curl -s -m 10 "$base/api/health")"

failed=0
summary=()
for entry in "${FLOWS[@]}"; do
  name="${entry%%|*}"
  cmd="${entry#*|}"
  if [ "$#" -gt 0 ]; then
    case " $* " in *" $name "*) ;; *) continue ;; esac
  fi
  cmd="${cmd//\{base\}/$base}"
  cmd="${cmd//\{out\}/$out}"
  echo
  echo "=== $name: $cmd"
  start=$(date +%s)
  # shellcheck disable=SC2086
  (cd "$root" && "$root/scripts/heavy.sh" --browser $cmd) > "$out/$name.log" 2>&1
  code=$?
  secs=$(( $(date +%s) - start ))
  grep -E '^(PASS|FAIL)|^ *(✓|✗|ok |not ok )' "$out/$name.log" | cut -c1-200 || true
  if [ "$code" -eq 0 ]; then
    summary+=("PASS  $name (${secs}s)")
  else
    summary+=("FAIL  $name (${secs}s, exit $code, log $out/$name.log)")
    failed=1
    tail -15 "$out/$name.log" | cut -c1-240
  fi
done

echo
echo "=== combined browser flows"
printf '%s\n' "${summary[@]}"
exit "$failed"
