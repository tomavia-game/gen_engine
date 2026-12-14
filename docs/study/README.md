# The game study harness

Stream J's scripts for making games on the site, reading them, playing them with the bots and in
the real player, and keeping what reproduces each finding. The design and the rulings are in
[`docs/feedback/streams/j-study.md`](../feedback/streams/j-study.md); each game's write-up is
`docs/study/<date>/<slug>.md` (template: `2026-12-14/TEMPLATE.md`).

Everything runs from the repository root of any checkout of the study branch, with no
machine-specific paths. Node 22, `pnpm install --frozen-lockfile`, and for the browser steps
Playwright with Chromium (not a repo dependency: it resolves from the machine's global
`NODE_PATH`; on a new machine `npm i -g playwright && npx playwright install chromium` and
`export NODE_PATH=$(npm root -g)`).

## The steps

| Step | Script | Reads | Writes (in the run folder) |
|---|---|---|---|
| Make, through the pages | `scripts/study/make-web.mjs <config> [--out DIR] [--site URL] [--budget MIN]` | a config | `state.json`, `config.json`, `intake.json`, `plan-N.json`, `timeline.jsonl`, `job.json`, `game.json`, `bundle.json`, `assets.json`, the title card, `secret.json`, `web/NN-<step>.png`, `web/log.jsonl` |
| Make or resume, through the API | `NODE_USE_ENV_PROXY=1 node scripts/study/make.mjs <config> [--out DIR] [--site URL] [--resume] [--strict]` | a config, `state.json` | the same files without `web/` |
| Revise | `scripts/study/revise.mjs <run-dir> [--site URL] [--via web\|api] [--config FILE]` | `state.json`, `secret.json`, `config.json` | `revisions.json`, `bundle-v<N>.json`, `bundle-latest.json`, `web/rev<i>-*.png` |
| A whole round | `scripts/study/make-round-web.sh <round> [--site URL] [--only a,b] [--date D] [--no-revise\|--revise-only] [--via web\|api]` | `scripts/study/rounds/<round>/*.json` | all of the above per game, then `keep.sh` |
| Save controls | `scripts/study/controls-save.mjs <run-dir> [--via web\|api] [--action ID] [--key CODE] [--again]` | `state.json`, `secret.json` | `controls-save.json` (versions, controls before and after, the response verbatim), `web/controls-save-*.png` |
| Keep | `scripts/study/keep.sh <round> <date> [slug ...]` | `study-runs/<round>/*/` | `docs/study/<date>/data/<slug>/`, `docs/study/<date>/bundles/<slug>.json` |
| Read | `node_modules/.bin/tsx scripts/study/inspect.ts <run-dir> [--static-only]` | `bundle.json` | `inspect.md`, `inspect.json`: verify on the shipped spec, plain-text check, every player-facing string, regions, missions and stages, the asset table, world checks |
| Bot play | `node_modules/.bin/tsx scripts/study/botplay.ts <run-dir> [--seeds 1,2] [--skills low,mid,high] [--wall 300]` | `bundle.json` | `botplay.md`, `botplay.json`, `traces/`, `states/*.json` (sim saves at every mission, stage, area and boss, for the browser step) |
| Real player | `scripts/study/play-live.mjs` (below) | the run folder | `live/` |
| File issues | `node scripts/study/file-issues.mjs docs/study/<date>/issues-<round>.json [--dry]` | the round's issue list | GitHub issues, numbers written back |
| Fixture run | `node_modules/.bin/tsx scripts/study/fixture-run.ts <fixture> <dir>` | a fixture game | a run folder to try the Node steps on |

Wrap every browser step, test and type check in the machine gate when other agents share the
machine: `scripts/heavy.sh --browser node scripts/study/make-web.mjs …`,
`scripts/heavy.sh node_modules/.bin/tsx scripts/study/botplay.ts …`. One headless browser at a
time per study session. `make-round-web.sh` does this itself (`STUDY_NO_GATE=1` skips the gate on
a machine without `flock`). For a remote site, Node's own `fetch` (`make.mjs`, `revise.mjs`) needs
`NODE_USE_ENV_PROXY=1` behind the workspace proxy; the round script sets it.

### Talking to the live site

The live site's pages sit behind Vercel's security checkpoint, which answered 403 to a machine
that polled pages and `/api` with plain requests. The rules (`scripts/study/site.mjs`):

- The scripts' own API calls (`make.mjs`; the game reads in `make-web.mjs`; polling and
  `--via api` in `revise.mjs`; `controls-save.mjs`) go to the API's own address: `--api URL`,
  else `STUDY_API`, else `apiUrl` in `infra/outputs.json` when the site is the live one. A local site
  serves its API itself. The pages a headless browser opens keep calling the site, as the product
  does. CDN bundles are fetched from the CDN. No forwarding header is ever sent: the Lambda takes
  the client address from the connection.
- Page loads are paced like a person's: a few seconds between navigations, no reload loops, and at
  least `STUDY_GAP` seconds (default 20) between two games of a round.
- A page that answers 403 or 429, or a page that is not the app (a challenge), stops the run
  (exit 6) with a clear message. It is never retried.
- A POST that writes (intake, start, approve, revise, controls) is never retried. A failure is
  recorded with its status and body verbatim.

`scripts/study/live-checks.md` has the post-deploy checks of a controls save and a revision on an
old game.

### make-web.mjs

Makes one game the way a person does: the home page (prompt, access code, the model switch), the
design sheet (answers, the Controls section, the 18+ box, "Show me the plan first"), the plan
review, the progress screen (which renders the draft and uploads the screenshots the build's
visual check needs), then "Play now" to the play page's title screen. It screenshots every page,
and records in `state.json`:

- `answers` (what the form held when sent), `answersNotOffered` (answers, layouts and keys the sheet
  did not offer: never fatal; the sheet's default stays, as for a person), `difficultyOffered`;
- `model` (the config's), `modelOffered` (the site showed the switch), `modelSent`, `jobModel`;
- `controls`: each step taken in the Controls section and what its status line said, then the
  section's `summary`, `status` and `issues` (if it shows issues, the script presses "Reset to the
  usual controls", as a person must to start, and says so in `resetBecauseOfIssues`);
- `startBody` and `controlsSent`: the body the page sent to `/start` (never the access code);
- `shots`: whether the visual check's screenshots were uploaded in time;
- `play`: the title screen and how long it took, `published` and `version` from `GET /api/games/<id>`,
  and which creator panels the play page offered (`reviseButton`, `controlsSave`, `inGallery`,
  `galleryNote`, `contentNotice`).

It refuses to run when the folder already has a job: finish that one with `make.mjs --resume`.
Before closing it leaves the page for `about:blank` and waits a second so the player's telemetry
batches are sent. It never hides that it is automated (the user agent ends in `gen-study-harness`;
it does not mask `navigator.webdriver` or set Do Not Track).

Exit codes: 0 done, 1 failed, 2 refused to run, 3 the config asks for Savant and the site shows no
switch (stopped before a slot was spent), 4 the site said 429, 5 the site said 503.

### revise.mjs

Applies the config's `revisions` (one to three prompts) in order, each after the one before ended.
`--via web` (the default) opens the play page in headless Chromium with the creator's localStorage
restored exactly as `make-web.mjs` left it (`secret.json`), opens "Edit game", types the request
into the Revise panel, presses "Make this edit" and waits for the page's banner or its "unchanged"
note; without a Revise panel on the page it falls back to the API and records that.
`--via api` posts `POST /api/games/:id/revise` and polls the job. Per revision `revisions.json`
holds the prompt, the job id, the outcome (`published`, `refused`, `unsupported`, `unchanged`,
`unproven`, `failed`, or `limit` when every edit is used), seconds, cost, the "what changed" lines
(the job's, and via web the ones the banner and the history showed), the reason and suggestions
when nothing changed, and the new version, whose bundle is saved as `bundle-v<N>.json` and
`bundle-latest.json` (`bundle.json` stays version 1). A recorded revision is never sent again; one
with a job but no outcome is polled, not re-sent. Revisions do not spend the games-per-IP slots;
each request counts against the game's eight attempts a day (429), and only a published revision
uses one of its three edits.

### make-round-web.sh

Runs a round folder in file order, one game at a time: make (skipped when `state.json` says done
or failed; resumed through `make.mjs --resume` when a job was started but did not end), revise
(unless `--no-revise`; `--revise-only` revises the games already made), keep. It prints one line
per game: status, build seconds, cost (+ revision cost), how many changes the build made, the
model asked and whether the switch was offered, visual-check screenshots uploaded, published and
version (and the version after revising), each revision's outcome, and how many screenshots were
kept. It stops the round, leaving the rest for another machine or day, when the site answers 429
(this IP's eight games for the UTC day are spent) or 503 (the day's budget is spent), and when
`keep.sh` refuses a game (a token where it must not be). Rerunning the same command carries on.

Environment: `STUDY_ACCESS_CODE`, `STUDY_SITE`, and for tests `STUDY_ROUNDS_DIR`,
`STUDY_RUNS_DIR`, `STUDY_DOCS_DIR` (scratch folders instead of `scripts/study/rounds`,
`study-runs`, `docs/study`).

### play-live.mjs (to be confirmed: on branch `study-live`, not merged here yet)

From its header: plays a generated game in the real player on the live play page in headless
Chromium, with keyboard input following the on-screen guide, and records what a person would see.

```bash
scripts/heavy.sh --browser node scripts/study/play-live.mjs <run-dir> [options]
scripts/heavy.sh --browser node scripts/study/play-live.mjs --url https://gen-engine-ten.vercel.app/g/<id> --out DIR
```

It takes the game id from `state.json` and the edit token from `secret.json` (put in the page's
storage before it loads; never printed). Options include `--budget MIN` (default 40),
`--camera overhead|chase|first`, `--renderer 3d|2d|auto`, `--from-state X` (botplay's saved states:
a file, a folder, names under `<run-dir>/states/`, `missions` or `all`, each played for
`--per-state` sim seconds), `--mode guide|tour` (tour jumps ahead by injection when stuck, logged as
such), `--touch`, `--shot-every`, `--max-shots`, `--stuck`, `--choice first|vary`, `--sim-limit`,
`--trace`. Writes `live/NNN-<beat>.png`, `live/log.jsonl`, `live/report.md`. Waits are on sim
ticks: software WebGL plays far below real time. A run that starts from saved states is "stitched"
and does not count as a full playthrough (ruling 32).

## Config fields

```jsonc
{
  "slug": "dry-gulch",                       // the run folder's name
  "prompt": "…",                             // the home page's idea, verbatim
  "answers": { "camera": "first", "difficulty": "standard" },  // question id -> option id ("a,b" for pick-many)
  "mature": true,                            // tick the 18+ box when the sheet shows it
  "notes": "…",                              // the sheet's free-text note
  "review": true,                            // "Show me the plan first" (make-web: on unless false)
  "changes": ["…"],                          // plan change requests, one per plan round, then build
  "model": "savant",                         // switch the home page's model switch on
  "controls": {
    "preset": "arrows",                      // keyboard layout: wasd | arrows | left_handed
    "gamepadPreset": "pad_swapped",          // controller layout: pad_standard | pad_swapped
    "rebind": { "item": "KeyN", "interact": "KeyF" },  // after the preset, in order; KeyboardEvent.code,
                                             // or { "key": "KeyF", "slot": 1 }; "Mouse0"/"Mouse2" for mouse buttons
    "touch": { "stick": "right", "size": "large" }
  },
  "revisions": ["…", "…"]                    // 1 to 3 edit prompts, applied after the game is made
}
```

`difficulty` is found wherever the sheet puts it (up front, under "More options", or under another
id whose question is about difficulty). Unknown ids are recorded in `answersNotOffered`.

Keyboard actions a config can rebind (`packages/spec/src/controls.ts`, actions with a keyboard
binding of their own; the driving and building rows follow other actions and cannot be rebound):

| Kind | Actions |
|---|---|
| side and top | `move_up` `move_down` `move_left` `move_right` `jump` `attack` `secondary` `special` `dash` `interact` `item` `help` `pause` |
| open world | the above plus `reload` `next` `prev` (no default key: slot 0 adds one) `sneak` `option` `option2` `map` `craft` `inventory` `build` `view` `camera_left` `camera_right` |

Pick a key the chosen preset leaves free, or move the key's old action first (the sheet moves a
taken key off its old action without a word, and the summary then reads "WASD, n changes" rather
than the preset's name). Keys nobody can bind: Escape, Tab, Enter, and the number keys in an open
world. Letter keys each preset leaves free (computed from `resolveControls`):

| Kind | `wasd` | `arrows` | `left_handed` |
|---|---|---|---|
| side, top | B C G I M N O R T U V X Y Z | B C G I J K L M N O R T U V W X Y Z | A B C E G M N Q R T V W X Y Z |
| open world | N O | J K L N O W | A G W X Z |

Check a set with `applyPreset` and `assignInput` from `@gen/spec` and `controlIssues` (empty means
the sheet accepts it).

## Folder layout

```
scripts/study/rounds/<round>/NN-<slug>.json   configs (committed), run in file order
study-runs/<round>/<slug>/                    a run folder (NOT committed: bundles, screenshots, secret.json)
  secret.json                                 the edit token and the creator's localStorage entries: never commit
  state.json config.json job.json game.json intake.json plan-N.json timeline.jsonl
  bundle.json bundle-v<N>.json bundle-latest.json assets.json titlecard.*
  revisions.json make.log revise.log
  web/NN-<step>.png web/rev<i>-*.png web/log.jsonl
  inspect.md botplay.md states/ traces/ live/
docs/study/<date>/                            committed
  <slug>.md                                   the game's write-up
  img/                                        small WebP evidence picked for the write-ups
  data/<slug>/                                what reproduces it: config, state, job, game, intake, plans,
                                              timeline, bundle(s), assets, revisions.json, reports,
                                              states.tar.gz, web/log.jsonl, web/*.webp (<= 960 px)
  bundles/<slug>.json                         version 1's bundle, flat, for scripts/replay-gate.sh
```

**Never committed:** `secret.json`, any edit token, the creator's localStorage payload
(`gen.jobs.v1`, `gen.games.v1`), the access code. `keep.sh` never copies `secret.json` and fails if
the word `"editToken"`, either storage key, or any token value of the round appears anywhere under
`docs/study/<date>/`. Screenshots are kept only as WebP at most 960 px wide (sharp from
`node_modules/.pnpm`, else `cwebp`; with neither they are skipped with a note).

## The site's limits

- Making a game needs the access code (`accessCode`; set `STUDY_ACCESS_CODE`, otherwise the
  scripts use the default in `.github/workflows/deploy-aws.yml`).
- **8 games per IP per UTC day**, taken at intake (`POST /api/jobs`) whatever happens next. So a
  job is never created twice: every script writes `state.json` the moment it has a job id and
  resumes from it. The ninth gets 429.
- **$50 a day** across all users; past it every new job gets 503.
- Revisions: 3 published per game, 8 requests per game per day; they do not use the IP slots.

## Round B: the command the lead runs

On a machine whose daily slots are unspent, in a checkout of the study branch:

```bash
git pull && pnpm install --frozen-lockfile
export STUDY_ACCESS_CODE=…            # optional; the default is the site's shared code
# 1. make every game (version 1), one at a time, without revising yet, and keep it
scripts/study/make-round-web.sh b --date 2026-12-15 --no-revise
#    (stops at the eighth game's 429: rerun the same command on another machine or after 00:00 UTC)
# 2. after version 1 has been played: apply the configs' revisions and keep again
scripts/study/make-round-web.sh b --date 2026-12-15 --revise-only
# 3. commit the kept results (never study-runs/)
git add docs/study/2026-12-15/data docs/study/2026-12-15/bundles && git commit -m "study: round B results"
```

Without `--no-revise` one pass makes and revises each game in turn. `--only slug,slug` limits a
pass to some games. Use the same `--date` on every machine so the results land in one folder.
