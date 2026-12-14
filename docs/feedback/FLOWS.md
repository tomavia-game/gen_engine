# Combined browser flows

Each stream proves its own screens with its own tests. `scripts/flows.sh` runs every stream's browser flow one after another against **one** local site (the real API in process, the fixture pipeline, a fresh data folder, no model calls). It is what catches one stream's merge breaking another stream's screen.

```bash
scripts/flows.sh                  # all flows, one headless browser at a time
scripts/flows.sh revise gallery   # only these
FLOWS_BASE=http://localhost:3000 scripts/flows.sh   # against a site that is already running
```

The lead runs it after each merge into the integration branch and before every push to `main`. A stream runs it before handing in a milestone that touches `apps/web`, `packages/runtime` or `packages/server`.

## Rules for a flow script

1. It lives in `apps/web/scripts/` (site flows) or `packages/runtime/scripts/` (player-only checks).
2. It takes `--base URL` (a site that is already running with `PIPELINE=fake`; it does not start its own server when `--base` is given) and `--out DIR` for screenshots.
3. It prints one `PASS` or `FAIL` line per step and exits non-zero when a step fails.
4. It makes no model call and touches nothing but the local site. It finishes in about five minutes under software WebGL.
5. It checks what a person sees on the screen, not what is in the store, and it includes the awkward cases of its acceptance rows.
6. It is one line in the `FLOWS` list of `scripts/flows.sh`.

## The flows

| Name | Stream | Script | Covers (rows of `ACCEPTANCE.md`) | State |
|---|---|---|---|---|
| gallery | F | `apps/web/scripts/auto-gallery-check.mjs` | 5.1: a finished game is in the gallery with no publish step | listed |
| revise | E | `apps/web/scripts/revise-flow.mjs` | 3.1 to 3.4: three edits, each announced, the fourth refused, history, no creator area in a fresh browser | listed |
| controls | D | `apps/web/scripts/controls-flow.mjs` (with its hand-in) | 2.5, 2.6: bindings on the sheet, in the pause menu, saved for everyone, conflicts refused, vehicle rows | asked 07:57 UTC |
| difficulty | G | to come | 6.3, 6.4: the question on the sheet, the label on the card and play page, the playtest line | asked 07:57 UTC |
| evals | A | `apps/web/scripts/evals-check.mjs --base <url> --out <dir>` | 1.3, 1.4: the `/evals` pages with every category and honest empty states, at desktop and phone width | in `scripts/flows.sh` since 08:20 UTC |
| model | A | `node apps/web/scripts/model-choice-flow.mjs --base {base} --out {out}/model` | the model choice: the Savant switch (off by default), a default game with no tag, a Savant game tagged on the sheet, progress screen, job and record, a visitor's play bar and its gallery card, at 1280 and 390 wide. The site needs `SUBQ_API_KEY` set to any value (`proxy-injected`; the fixture pipeline sends nothing to SubQ) or the switch is not shown. It makes 2 games a run, against the default 8 per address a day | in `scripts/flows.sh` since 09:29 UTC |
| telemetry | H | `apps/web/scripts/telemetry-e2e.mjs` (`--data <the site's DATA_DIR>` adds the checks of what the server stored; `--full` without `--base` is the long form with the export) | 7.1, 7.2, 7.5: a fixture game is played and batches are sent; they hold only contract fields and nothing that names the player, the browser or the address; an automated browser is marked; the pause-menu switch, Do Not Track and Global Privacy Control stop sending; raw data is not served | in `scripts/flows.sh` since 08:50 UTC |
| state | B | `packages/runtime/scripts/state-flow.mjs --base {base} --out {out}/state` (own harness: Heat Run's bundle on the real sim and 3D renderer; `--base` ignored) | 2.2 and review 1 item 35: by pixels around the vehicle, every damage stage differs from every other above its noise floor, the blast flashes then leaves debris, smoke and a darker scorched ground, the wreck keeps the intact frame, mirror and long axis in two headings, in chase, overhead and first person, and a negative control (the legacy single-view wreck) makes the heading check fail. Stages are measured on the body mask (mean colour) and the fire region above it (share changed). Fails today on one pair: smoking against burning on the fire share (1.67 x burning's flicker floor; the body passes at 6.7 x), see `docs/feedback/streams/b-visuals/heat-run/README.md`. Not yet: the regional game's state visuals (2.1) | listed |
| motion | C | `packages/runtime/scripts/motion-check.mjs --flow` (own harness, with its hand-in) | 2.3, 2.4: measured movement, driving, camera and hit response inside their bands | asked 07:57 UTC |
| make | J | `scripts/study/make-web.mjs` | the whole creation path through the pages, as the study uses it | asked 07:57 UTC |

## Runs

| When (UTC) | Code | Result |
|---|---|---|
| 2026-12-14 07:58 | integration `0ced1e23` (controls, revise, gallery merged) | gallery 12 of 12 steps (72 s), revise 13 of 13 (110 s) |
| 2026-12-14 08:13 | integration `a5819f12` (plus the started signal and the shared finishing function) | gallery 12 of 12 steps (46 s), revise 13 of 13 (110 s) |
| 2026-12-14 08:22 | integration `f86feb6e` (evals merged) | failed at the first click: a dev cache left by a killed `next dev` made the home page reload in a loop. Not a product fault; the runner now starts from a clean cache and loads the first pages once. The real fault it pointed at (a prompt submitted before the page script has loaded is lost) was fixed by F in `106aeec` |
| 2026-12-14 08:32 | integration `9aa23696` (evals, controls fixes, the reference switch, the art library) | gallery 15 of 15 steps (87 s), revise 13 of 13 (113 s), evals 21 of 21 (67 s) |
| 2026-12-14 08:57 | integration `0e8c76ea` (open-world finale rules, the create form fix, play telemetry, the round B runner) | gallery 20 of 20 steps, revise 13 of 13, evals 21 of 21, telemetry 31 of 31 |
