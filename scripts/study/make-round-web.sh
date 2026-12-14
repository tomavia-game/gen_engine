#!/usr/bin/env bash
# Make a round's games through the site's own pages, one game at a time, in file order, then revise
# each and keep its results in the committed layout. Safe to rerun: a finished game is skipped, a
# job that was started is resumed through make.mjs, never created twice (each POST /api/jobs spends
# one of the site's eight games per IP per UTC day), and a recorded revision is never sent again.
#
#   scripts/study/make-round-web.sh <round> [--site URL] [--only slug,slug] [--date YYYY-MM-DD]
#                                   [--no-revise | --revise-only] [--via web|api] [--api URL] [--budget MIN]
#
# For each scripts/study/rounds/<round>/*.json (file order):
#   1. make: scripts/heavy.sh --browser node scripts/study/make-web.mjs (skipped when
#      study-runs/<round>/<slug>/state.json says done or failed; resumed with make.mjs --resume
#      when it has a job that did not end);
#   2. revise: scripts/study/revise.mjs when the config has `revisions` (not with --no-revise;
#      --revise-only skips step 1 and revises the games that are done; --via api posts to the
#      API instead of typing into the play page's Revise panel);
#   3. keep: scripts/study/keep.sh <round> <date> <slug> into docs/study/<date>/data/<slug>/.
# Then one line per game: status, build seconds, cost, changes count, model asked and offered,
# screenshots uploaded for the visual check, published and version, revisions.
#
# The round stops, leaving the rest for another machine or day, when the site answers 429 (this
# IP's games for today are spent) or 503 (the day's budget is spent), or when the site's security
# checkpoint answers a page load instead of the app (never retried). Games are paced: at least
# STUDY_GAP seconds (default 20) between two games that touched the site. The scripts' own API
# calls go to the API's own address (--api, STUDY_API, or infra/outputs.json for the live site).
# Env: STUDY_ACCESS_CODE (the site's access code), STUDY_SITE (default site), STUDY_ROUNDS_DIR
# (default scripts/study/rounds), STUDY_RUNS_DIR (default study-runs), STUDY_DOCS_DIR (default
# docs/study); the last three let a test run use scratch folders. STUDY_NO_GATE=1 runs the browser
# steps without scripts/heavy.sh (a machine without flock, or with no other agents).
set -u
round="${1:?usage: make-round-web.sh <round> [--site URL] [--only a,b] [--date YYYY-MM-DD] [--no-revise|--revise-only]}"; shift
site="${STUDY_SITE:-https://gen-engine-ten.vercel.app}"; only=""; date=$(date -u +%F); revise=1; make=1; budget=30; via=web; api=""
while [ $# -gt 0 ]; do
  case "$1" in
    --site) site="$2"; shift 2 ;;
    --only) only=",$2,"; shift 2 ;;
    --date) date="$2"; shift 2 ;;
    --budget) budget="$2"; shift 2 ;;
    --via) via="$2"; shift 2 ;;
    --api) api="$2"; shift 2 ;;
    --no-revise) revise=0; shift ;;
    --revise-only) make=0; shift ;;
    *) echo "unknown option $1" >&2; exit 2 ;;
  esac
done
cd "$(dirname "$0")/../.."
rounds="${STUDY_ROUNDS_DIR:-scripts/study/rounds}"; runs="${STUDY_RUNS_DIR:-study-runs}"
export STUDY_RUNS_DIR="$runs" STUDY_DOCS_DIR="${STUDY_DOCS_DIR:-docs/study}"
# Node's fetch (make.mjs, revise.mjs) reaches a remote site through the workspace proxy only with this.
proxy_env="NODE_USE_ENV_PROXY=1 NODE_NO_WARNINGS=1"
# The machine-wide browser gate (CLAUDE.md); STUDY_NO_GATE=1 skips it on a machine without flock.
gate="scripts/heavy.sh --browser"; [ "${STUDY_NO_GATE:-}" = 1 ] && gate=""
shopt -s nullglob
cfgs=("$rounds/$round"/*.json)
[ ${#cfgs[@]} -gt 0 ] || { echo "no configs in $rounds/$round" >&2; exit 2; }
mkdir -p "$runs/$round"

# state.json -> none | started | done | failed
phase() { node -e '
  const fs = require("fs"); const f = process.argv[1];
  if (!fs.existsSync(f)) { console.log("none"); process.exit(); }
  const s = JSON.parse(fs.readFileSync(f, "utf8"));
  if (!s.jobId) console.log("none");
  else if (s.status === "done" || s.status === "failed") console.log(s.status);
  else console.log("started");' "$1"; }

stop=""
lines=()
busy=0   # whether the game before touched the site: then wait before the next, as a person would
for cfg in "${cfgs[@]}"; do
  slug=$(node -e 'const c=require(require("path").resolve(process.argv[1]));console.log(c.slug||"")' "$cfg")
  [ -n "$slug" ] || slug=$(basename "$cfg" .json | sed 's/^[0-9]*-//')
  [ -n "$only" ] && [[ "$only" != *",$slug,"* ]] && continue
  out="$runs/$round/$slug"; mkdir -p "$out"
  if [ "$busy" = 1 ]; then echo "(pausing ${STUDY_GAP:-20} s between games)"; sleep "${STUDY_GAP:-20}"; fi
  busy=0
  echo "== $slug ($(basename "$cfg"))"
  if [ "$make" = 1 ]; then
    case $(phase "$out/state.json") in
      none)
        busy=1
        $gate node scripts/study/make-web.mjs "$cfg" --out "$out" --site "$site" ${api:+--api "$api"} --budget "$budget" 2>&1 | tee -a "$out/make.log"
        code=${PIPESTATUS[0]} ;;
      started)
        busy=1
        echo "$slug: a job exists that did not end; resuming it through the API"
        cp "$cfg" "$out/config.json"
        env $proxy_env node scripts/study/make.mjs "$cfg" --out "$out" --site "$site" ${api:+--api "$api"} --resume 2>&1 | tee -a "$out/make.log"
        code=${PIPESTATUS[0]} ;;
      *) echo "$slug: already $(phase "$out/state.json"), not made again"; code=0 ;;
    esac
    [ "$code" = 4 ] && stop="the site answered 429: this IP's games for today are spent"
    [ "$code" = 5 ] && stop="the site answered 503: the day's budget is spent"
    [ "$code" = 6 ] && stop="the site's security checkpoint answered instead of the app (see the log): do not retry from this machine now"
  fi
  if [ -z "$stop" ] && [ "$revise" = 1 ] && [ "$(phase "$out/state.json")" = done ] \
     && node -e 'process.exit((require(require("path").resolve(process.argv[1])).revisions||[]).length?0:1)' "$cfg"; then
    env $proxy_env $gate node scripts/study/revise.mjs "$out" --site "$site" ${api:+--api "$api"} --config "$cfg" --via "$via" 2>&1 | tee -a "$out/revise.log"
    rcode=${PIPESTATUS[0]}; busy=1
    [ "$rcode" = 6 ] && stop="the site's security checkpoint answered instead of the app during a revision: do not retry from this machine now"
    [ "$rcode" = 4 ] && echo "$slug: this game's revision attempts for today are spent; the rest wait for a rerun"
    [ "$rcode" = 5 ] && stop="the site answered 503 to a revision: the day's budget is spent"
  fi
  if [ -f "$out/state.json" ] && ! scripts/study/keep.sh "$round" "$date" "$slug" >/dev/null; then
    echo "STOP: keep.sh refused $slug (see above): nothing more is kept until that is fixed" >&2; exit 1
  fi
  line=$(node -e '
    const fs = require("fs"); const [dir, docs] = process.argv.slice(1); const j = (f) => { try { return JSON.parse(fs.readFileSync(f, "utf8")); } catch { return null; } };
    const s = j(dir + "/state.json") || {}; const r = j(dir + "/revisions.json"); const g = j(dir + "/game.json") || {};
    const kept = fs.existsSync(docs + "/web") ? fs.readdirSync(docs + "/web").filter((f) => f.endsWith(".webp")).length : 0;
    const revs = r ? r.entries.map((e) => e.outcome ? `${e.outcome}${e.version ? " v" + e.version : ""}` : "pending").join(",") : "-";
    console.log([
      (s.slug || "?").padEnd(20), (s.status || (s.intakeStatus ? "HTTP " + s.intakeStatus : "not made")).padEnd(7),
      (s.jobId ? `${Math.round((s.buildMs || 0) / 1000)}s` : "-").padStart(5), `$${(s.cost?.usd ?? 0).toFixed(2)}`.padStart(6) + (r ? ` +$${r.entries.reduce((a, e) => a + (e.cost || 0), 0).toFixed(2)} revising` : ""),
      `changes ${s.changes?.length ?? 0}`, `model ${s.model || "default"}${s.modelOffered === false && s.model === "savant" ? " (NOT offered)" : s.modelOffered ? " (switch offered)" : ""}${s.jobModel && s.jobModel !== (s.model || "default") ? " ran " + s.jobModel : ""}`,
      `shots ${s.shots?.uploaded ?? 0}/${s.shots?.asked ?? 0}`, `published ${s.published ?? g.published ?? "?"} v${s.version ?? g.version ?? "?"}${r?.entries?.some((e) => e.gameVersion) ? " now v" + Math.max(...r.entries.map((e) => e.gameVersion || 0)) : ""}`,
      `revisions ${revs}`, `kept ${kept} webp`,
    ].join("  "));' "$out" "$STUDY_DOCS_DIR/$date/data/$slug")
  lines+=("$line")
  echo "$line"
  if [ -n "$stop" ]; then echo "STOP: $stop. Rerun the same command on another machine or after 00:00 UTC to make the rest." >&2; break; fi
done
echo
echo "== round $round ($site), results"
printf '%s\n' "${lines[@]}"
[ -z "$stop" ] || exit 4
