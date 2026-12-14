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
| controls | D | `apps/web/scripts/controls-flow.mjs` | 2.5, 2.6: bindings on the sheet (a taken key swaps and says so, Undo), the server refuses one key on two actions, the built game holds and obeys them, hints name the new key, the pause menu changes and keeps them, saved for everyone as a new version without restarting the game, a fresh browser gets them and no creator tools, the driving rows of an open world, a player's save survives the creator's new controls | in `scripts/flows.sh` since 09:40 UTC |
| difficulty | G | `apps/web/scripts/difficulty-flow.mjs` | 6.3, 6.4: the question on the sheet (Relaxed, Balanced, Tough) with its help line, the answer on the game card and the play page, the playtest line the creator reads | in `scripts/flows.sh` since 09:29 UTC |
| evals | A | `apps/web/scripts/evals-check.mjs --base <url> --out <dir>` | 1.3, 1.4: the `/evals` pages with every category and honest empty states, at desktop and phone width | in `scripts/flows.sh` since 08:20 UTC |
| model | A | `node apps/web/scripts/model-choice-flow.mjs --base {base} --out {out}/model` | the model choice: the Savant switch (off by default), a default game with no tag, a Savant game tagged on the sheet, progress screen, job and record, a visitor's play bar and its gallery card, at 1280 and 390 wide. The site needs `SUBQ_API_KEY` set to any value (`proxy-injected`; the fixture pipeline sends nothing to SubQ) or the switch is not shown. It makes 2 games a run, against the default 8 per address a day | in `scripts/flows.sh` since 09:29 UTC |
| telemetry | H | `apps/web/scripts/telemetry-e2e.mjs` (`--data <the site's DATA_DIR>` adds the checks of what the server stored; `--full` without `--base` is the long form with the export) | 7.1, 7.2, 7.5: a fixture game is played and batches are sent; they hold only contract fields and nothing that names the player, the browser or the address; an automated browser is marked; the pause-menu switch, Do Not Track and Global Privacy Control stop sending; raw data is not served | in `scripts/flows.sh` since 08:50 UTC |
| state | B | `packages/runtime/scripts/state-flow.mjs --base {base} --out {out}/state` (own harness: Heat Run's bundle on the real sim and 3D renderer; `--base` ignored) | 2.2 and review 1 item 35: by pixels around the vehicle, every damage stage differs from every other above its noise floor, the blast flashes then leaves debris, smoke and a darker scorched ground, the wreck keeps the intact frame, mirror and long axis in two headings, in chase, overhead and first person, and a negative control (the legacy single-view wreck) makes the heading check fail. Stages are measured on the body mask (mean colour) and the fire region above it (share changed). In chase it also checks that the charred sheet was baked ahead and in slices (review 5 f8: the longest slice one frame paid under the whole bake's time). Then the regional step (2.1), `state-regional-flow.mjs` with its own harness (Lantern Fox's mill cellars, art resolved from the library by `scripts/build-games.ts`, the real sim frozen and the real 2D renderer; about 30 s; also runnable alone, and skipped with `--no-regional`): by pixels inside the entity's own silhouette (the union of its pixels in both states, each against the same instant without it), each pair differs by more than twice the larger noise floor (two averaged captures of one state): a hurt enemy against the same enemy unhurt (the hurt flash), an opened chest against the closed one, a door open (its art's open frame) and the same door with that frame taken away, drawn ajar by the stand-in of `assets/stateLook.ts` | in `scripts/flows.sh` since 10:06 UTC |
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
| 2026-12-14 10:00 | integration `debaf979` (mechanics with driving and wrecks, the human stage, references, the model choice, the code review 3 fixes) | all seven pass in 18 minutes: gallery 20 of 20 steps (103 s), revise 13 of 13 (109 s), evals 21 of 21 (68 s), telemetry 31 of 31 (179 s), difficulty 5 of 5 (78 s), model 15 of 15 (166 s), controls 18 of 18 (346 s). Seen in the screenshots and passed on: the play-data notice in the creator's top bar is cut short at phone width ("Turn it off in the pause me…"); the telemetry stream fixes it and adds a step that fails when it is clipped |
| 2026-12-14 10:35 | integration `d0c4776b` (the final tips of the mechanics, gallery, revise, controls, evals, open-world, difficulty and visuals streams) | all eight pass in 25 minutes: gallery 20 of 20 steps (136 s), revise 15 of 15 (186 s; the flow now also sends an unsupported and an unproven request and checks what each says about the edit count, saves the game's controls between two edits and checks they are still in the revised version), evals 21 of 21 (79 s), state 12 of 12 (256 s; its first combined run), telemetry 31 of 31 (177 s), difficulty 5 of 5 (57 s), model 15 of 15 (122 s), controls 18 of 18 (452 s) |
| 2026-12-14 11:20 | integration `8857f0b1` (the review fixes of the mechanics, open-world, regional and difficulty streams) | six of eight pass: gallery (182 s), revise (197 s), state (255 s), telemetry (243 s), difficulty (72 s), model (217 s). Evals failed one page load while the whole test suite ran beside it and passes alone (21 of 21): load, not the product. **Controls fails one step twice, also alone: 17 of 18.** After the creator saves new controls, a returning player's Continue button cannot be pressed. A probe added to a copy of the flow named the element on top of the button: the play-data notice card, which the telemetry stream had placed over the lower middle of the stage. With one button on the title screen the card missed it; with a save there are two and the upper one was under the card. Each flow passed alone on its own stream's branch |
| 2026-12-14 11:53 | stack `cab7ff9f` (the notice card moved to the band under the bar; four files from the telemetry stream) | the two flows concerned, run alone: telemetry 66 of 66 (245 s), now with six steps that assert at 1280 by 800, 1366 by 650 and 390 by 780, for a visitor and for the creator, that the card touches no title-screen button or text and that every button is the top element at its own centre; controls 18 of 18 (210 s), the step with a save included. Seen in the phone screenshot and passed on to the study stream to check on the live site: with the creator's bar at 390 px wide the bar's own items overlap |
