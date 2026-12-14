#!/usr/bin/env bash
# The ranked matrix that runs in the build workspace: three repetitions (each suite's default) of every
# suite on the models reachable here. The Claude models run in Actions from evals/request instead.
# Every run must be on one clean tree, or the ranking rule will not rank them together, so this
# refuses to start with uncommitted changes under packages/ or in the library manifest.
#
#   OPENAI_API_KEY=proxy-injected SUBQ_API_KEY=proxy-injected packages/evals/scripts/ranked.sh [suite ...]
#
# With no argument it runs every suite. --resume keeps finished items of an interrupted run made on
# the same code and library. Expected spend is printed first; see docs/feedback/streams/a-evals.md.
# The match suite is skipped (and the script exits 3 at the end) while its gold set has stale slots
# (scripts/gold-diff.ts --strict): a ranked run on a gold set the library has moved away from would
# compare agreement over fewer slots than older runs. EVALS_ALLOW_STALE=1 runs it anyway.
set -u
cd "$(dirname "$0")/../../.."
if [ -n "$(git status --porcelain -- packages library/manifest.json)" ]; then
  echo "uncommitted changes under packages/ or in library/manifest.json: commit first" >&2
  exit 1
fi
suites=("$@")
[ ${#suites[@]} -eq 0 ] && suites=(image-gen vector match elements games)
refused=0
gold_fresh() {
  local out rc
  out=$(cd packages/evals && pnpm exec tsx scripts/gold-diff.ts --brief --strict 2>&1); rc=$?
  echo "$out" | tail -1
  return $rc
}
run() { scripts/heavy.sh pnpm --filter @gen/evals eval "$@" --resume 2>&1 | grep -E "ok,|FAILED|rror" | cut -c1-260; }
for s in "${suites[@]}"; do
  case "$s" in
    image-gen)
      # The two models the product uses get every item, sprite edits included; the older model the sheets only.
      for m in gpt-image-2.6-flare gpt-image-2.6-sunburst; do run image-gen --model "$m"; done
      run image-gen --model gpt-image-2.5-flare --items character,enemy,boss,vehicle,props,texture,effects,items,backdrop ;;
    match)
      if [ "${EVALS_ALLOW_STALE:-0}" != 1 ] && ! gold_fresh; then
        echo "not running match: the gold set is stale (relabel it, or set EVALS_ALLOW_STALE=1)" >&2
        refused=1
        continue
      fi
      for m in gpt-6-luna gpt-6.2-sol gpt-6.2-astra subq-savant-1.4; do run match --model "$m"; done ;;
    vector|elements) for m in gpt-6-luna gpt-6.2-sol gpt-6.2-astra subq-savant-1.4; do run "$s" --model "$m"; done ;;
    games) run games --lineup openai --items side,top ;;
    *) echo "unknown suite $s" >&2; exit 2 ;;
  esac
done
pnpm --filter @gen/evals index | tail -1
[ "$refused" = 0 ] || exit 3
