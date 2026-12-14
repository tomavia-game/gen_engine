#!/usr/bin/env bash
# Replay gate: does a change to the simulation, the generator, the checks or the
# bots break a game that passed before?
#
# Every generated game stored under packages/pipeline/smoke-results (and its
# flesh-* folders) and every game the study shipped (docs/study/<date>/bundles)
# is verified again, with no model calls, by the code of this checkout. The
# result is one line per game and seed:
#
#   <file> seed <seed> #<occurrence>   PASS|FAIL   <blocking issue ids>
#
#   scripts/replay-gate.sh run OUT.tsv [extra result dirs...]   verify and write the verdicts (about 15 minutes)
#   scripts/replay-gate.sh verdicts < replay-output.txt         turn replay.ts output into verdict lines
#   scripts/replay-gate.sh compare BEFORE.tsv AFTER.tsv         list what changed; exit 1 when a PASS became a FAIL
#
# The verdicts of main before the feedback round are in
# docs/feedback/replay/main-before.tsv. A game that already failed there may
# keep failing; a game that passed there must still pass, or the change that
# broke it has to be explained in docs/feedback/replay/README.md.
set -euo pipefail

root="$(cd "$(dirname "$0")/.." && pwd)"

verdicts() {
  awk '
    function flush() { if (have) print cur "\t" res "\t" ids; have = 0 }
    /^### / { flush(); name = $2; next }
    /^[ \t]*seed [0-9]+: (PASS|FAIL)/ {
      flush()
      s = $2; sub(/:$/, "", s)
      key = name " seed " s
      cur = key " #" (++seen[key])
      res = $3; ids = ""; have = 1
      next
    }
    /^    [a-z_]+\.[a-z_.]+ / {
      if (have && index("," ids ",", "," $1 ",") == 0) ids = ids (ids == "" ? "" : ",") $1
    }
    END { flush() }
  '
}

case "${1:-}" in
  run)
    out="${2:?usage: replay-gate.sh run OUT.tsv [extra dirs]}"
    shift 2
    raw="${out%.tsv}.txt"
    (
      cd "$root/packages/pipeline"
      dirs=(smoke-results)
      for d in smoke-results/flesh-*; do [ -d "$d" ] && dirs+=("$d"); done
      # The study's shipped games (docs/study/<date>/bundles/<slug>.json), every round.
      for d in "$root"/docs/study/*/bundles; do [ -d "$d" ] && dirs+=("$d"); done
      "$root/scripts/heavy.sh" pnpm exec tsx scripts/replay.ts "${dirs[@]}" "$@"
    ) > "$raw" 2>&1 || { echo "replay failed, see $raw" >&2; exit 2; }
    verdicts < "$raw" > "$out"
    echo "$(grep -c "	PASS	" "$out" || true) pass, $(grep -c "	FAIL	" "$out" || true) fail -> $out (full output in $raw)"
    ;;
  verdicts)
    verdicts
    ;;
  compare)
    before="${2:?usage: replay-gate.sh compare BEFORE.tsv AFTER.tsv}"
    after="${3:?usage: replay-gate.sh compare BEFORE.tsv AFTER.tsv}"
    awk -F '\t' '
      FNR == NR { was[$1] = $2; why[$1] = $3; next }
      {
        seen[$1] = 1
        if (!($1 in was)) { print "NEW       " $1 "  " $2 "  " $3; next }
        if (was[$1] == "PASS" && $2 == "FAIL") { print "BROKEN    " $1 "  " $3; broken++ }
        else if (was[$1] == "FAIL" && $2 == "PASS") { print "FIXED     " $1 "  (was " why[$1] ")"; fixed++ }
        else if ($2 == "FAIL" && why[$1] != $3) { print "CHANGED   " $1 "  " why[$1] " -> " $3 }
        else same++
      }
      END {
        for (k in was) if (!(k in seen)) { print "MISSING   " k; missing++ }
        printf "%d unchanged, %d fixed, %d broken, %d missing\n", same, fixed, broken, missing
        exit (broken || missing) ? 1 : 0
      }
    ' "$before" "$after"
    ;;
  *)
    sed -n '2,20p' "$0" | sed 's/^# \{0,1\}//'
    exit 64
    ;;
esac
