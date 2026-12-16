# Stream D: controls the user can edit, before and after generation

Branch `claude/dazzling-turing-xmvez6-controls`. Budget share: $2. Request 2 in [../../FEEDBACK.md](../../FEEDBACK.md).

## Goal

"Implement it so a user can edit the controls before a game is generated and after." Before: the creator sets the controls on the design sheet. After: the creator can change the game's default controls, and any player can rebind for themselves.

## What exists today (starting points; check them)

- Input: `packages/runtime/src/input/` (keyboard and mouse, gamepad, touch), behind `InputSource` in `packages/runtime/src/contracts.ts`. The sim takes an `InputFrame` (`packages/spec/src/sim.ts`); bindings are a runtime matter and must stay out of the sim.
- Hints: the sim's guide writes control tokens (`{jump}`, `{interact}`) and the HUD replaces them with the glyphs of the device in use (`packages/sim/src/guide/`, `packages/runtime/src/ui/`). The engine's tutorial and the "how" lines use the same tokens.
- The pause menu and HUD: `packages/runtime/src/ui/` (open-world layers in `ui/open/`). The camera choice is already remembered per game in the browser; follow that pattern for per-player settings.
- The design sheet: `apps/web/components/make/Onboarding.tsx`, `apps/web/lib/sheet.ts`; it is rendered from `Job.questions`. `StartJobRequest` in `packages/spec/src/api.ts`; `PipelineInput` in `packages/spec/src/pipeline.ts`; `compile()` in `packages/pipeline/src/compile/`.

## Deliverables

1. **`spec.controls`** (optional, additive; types in a new `packages/spec/src/controls.ts`): the creator's bindings per action for keyboard and mouse and for gamepad, and layout options for touch (at least which side the stick is on and button size). The list of actions comes from one table shared by the runtime, the sheet and the tests, with the default bindings per kind of game (side view, top view, open world on foot and in a vehicle).
2. **Before generation**: a Controls section on the design sheet: a few presets (for example WASD, arrow keys, left-handed; two gamepad layouts) and per-action rebinding, with conflicts shown and a reset. It shows the actions of the kind of game the sheet is about to make. It travels as one optional field on `StartJobRequest`, the server validates it against the action table, the pipeline carries it (`PipelineInput.controls`) and compile writes it to the spec. No model sees it, so it costs nothing and the default path's prompts do not change.
3. **After generation, for any player**: Pause, Controls: rebind any action for the device in use, see conflicts, reset to the game's defaults. Saved in the browser per game; a player's change never touches the game.
4. **After generation, for the creator**: "Save as this game's controls" on the play page, which publishes a new version of the game whose only difference is `spec.controls`. No model call, and it does not count against the three revision prompts. It goes through the one publish function stream F owns (see "Where the streams meet"); until that lands, develop against a local stub with the same shape.
5. **Every hint follows the bindings**: tracker hints, the tutorial, the "how" lines, the "What now?" panel and the touch buttons show the keys actually bound, for the creator's defaults and for a player's own changes.
6. **Safety**: a binding set that leaves a needed action unbound, or binds two actions of the same context to one key, is refused on the sheet and in the menu; the server refuses it too. Old games without `spec.controls` play exactly as today.

## Interfaces

- **F (gallery)** owns the publish function; **E (revise)** owns the Revise panel on the play page. Agree with E where the creator's controls button sits so the play page has one creator area.
- **G (difficulty)** adds a question to the sheet through `Job.questions`; you add a component. Neither restructures `Onboarding.tsx`.
- **H (telemetry)** would like to know which actions were rebound; expose a small read-only summary it can log.
- **B (visuals)** owns the renderers; stay in input and UI.

## Acceptance

- Unit tests for the action table, binding resolution, conflict rules, validation and persistence; `apps/web` tests for the sheet section.
- In the real player in a headless browser, for a side-view fixture and an open-world fixture: rebind jump or interact in the pause menu, the new key works, the old one does not, the on-screen hint shows the new key, and the choice survives a reload.
- The web flow with the fixture pipeline (`PIPELINE=fake`): controls set on the sheet arrive in the built game's spec and in its hints.
- A game with no `spec.controls` behaves as before (the fixtures' tests are unchanged).

## Design (2026-12-14, stream lead)

### What the code looks like today, in one paragraph

Bindings are static tables in `packages/runtime/src/input/bindings.ts` (classic) and `openBindings.ts` (open worlds), read by `InputCore` (`core.ts`), `readPads` (`gamepad.ts`) and a few HUD listeners (`ui/open/keys.tsx` for the weapon-wheel hold, `ui/HelpGlyph.tsx` for "What now?"). Every key or button a player *reads* comes from one function, `controlLabel(action, kind, view, profile)`: glyphs, `TokenText` (the sim's `{jump}` tokens), the controls list in Pause and "What now?", `OpenKey`. The sim never sees a key. So: make the tables per-instance data compiled from one shared action table, make `controlLabel` read the bindings in force, and every hint follows.

### The contract (`packages/spec/src/controls.ts`, new)

- `ControlKind = "side" | "top" | "open"` (`controlKind(spec)`: `open` when `spec.open`, else `spec.meta.view`).
- `CONTROL_ACTIONS`: one table. Each row: `id`, `name` (plain words), `kinds` it exists in, `context` (`foot`, `vehicle`, `build`, `menu`), `required`, per device whether it can be rebound, and for derived rows `follows` (an open world's driving rows are the same physical control as a foot row: Accelerate follows Move up, Brake Move down, the steering Move left and right; on a pad Accelerate and Brake are the analog triggers and are fixed). Since design review 15 Get out, Handbrake, Horn, Place and Mine are rows of their own, and each action has `contexts` (see "Own rows for the vehicle and build actions").
- `CONTROL_DEFAULTS[kind]`: the keyboard-and-mouse and gamepad bindings as they are today, exactly. Inputs are strings: `KeyboardEvent.code` (`"KeyW"`, `"Space"`), `"Mouse0".."Mouse2"`, pad button names (`"A"`, `"RB"`, `"LT"`, `"Up"`).
- `ControlsSpec` (zod, all optional): `{ keyboard?: Record<actionId, string[]>, gamepad?: Record<actionId, string[]>, touch?: { stick?: "left" | "right", size?: "small" | "medium" | "large" } }`. **Sparse**: only actions that differ from the kind's defaults. At most three inputs per action. This one shape is used for `spec.controls` (the creator's defaults), `StartJobRequest.controls`, `PipelineInput.controls` and a player's own overrides in the browser.
- `resolveControls(kind, game?, player?)`: defaults, then the game's, then the player's. `controlIssues(kind, controls)`: unknown action or input, an action that cannot be rebound on that device, a reserved input (Escape, Tab, Enter), a required action left with nothing, two actions of one context on one input. Pairs the engine already shares on purpose are listed in the table and allowed (open worlds: Space and the pad's B are Dash and, while a climb or jump is offered, Jump; the pad's X and Y are Attack and Special and, while a prompt shows choices, the second and third choice).
- `fitControls(kind, controls)`: what is kept for a kind (entries for actions the kind lacks and entries that raise an issue are dropped), used by compile and by the player for stored overrides, so a stale or foreign entry can never break input.
- `CONTROL_PRESETS`: keyboard "WASD" (default), "Arrow keys", "Left-handed" (IJKL with the actions on the left hand); gamepad "Standard" and "Southpaw-style alternate" (bumpers and triggers swapped with face buttons where it matters). `inputLabel(input)` gives the cap text ("W", "Space", "LMB", "RB").
- Single optional fields elsewhere: `GameSpec.controls`, `StartJobRequest.controls`, `PipelineInput.controls`, and exports in `index.ts`. No change to `sim.ts`. One new API route type (`SaveControlsRequest`) in `api.ts`.

### Runtime (`packages/runtime`)

- `input/compiled.ts` (new): `compileBindings(kind, resolved)` produces what the core needs (key to button bit, key to direction, pause keys, intent keys, camera-turn keys, mouse buttons, pad button list, pad intents, the shared-key rules). A test proves that compiling the defaults gives the tables of today field for field, so a game without `spec.controls` and a player without overrides get exactly today's input; the existing input tests stay as they are.
- `InputCore.setBindings(compiled)`, used by key, mouse and pad paths in place of the static tables; `GameInput.capture(fn)` hands the next key, mouse button or pad button to the rebinding screen without it reaching the game or the menu navigation.
- `controlLabel` asks the bindings in force. For an action whose binding is the default it returns today's labels unchanged; for a changed one it derives the labels from the inputs (and the derived rows from the rows they follow). The weapon-wheel hold and the "What now?" key read the same bindings.
- `player/controls.ts` (new): the player's overrides per game in `localStorage` (`gx.controls:<saveKey>`, the camera choice's pattern), fitted on load; `controlsSummary()` for stream H (which actions were rebound, per device, and the touch options; no key names).
- Pause, Controls (`ui/screens/Controls.tsx`, new): the list for the device in use, grouped as today; choose a row, press the new key; a conflict names the other action and offers to swap; presets; "Reset to this game's controls"; touch options (stick side, button size). Saved at once. With the creator's callback present it also shows "Save as this game's controls".
- Touch (`ui/TouchControls.tsx`, `ui/open/OpenTouch.tsx`): stick side mirrors the layout, size scales the buttons.

### Before generation (`apps/web`, `packages/server`, `packages/pipeline`)

- `apps/web/components/make/ControlsSection.tsx` and `apps/web/lib/controls.ts`: a folded "Controls" section on the sheet (one line in `Onboarding.tsx`, nothing restructured): presets, per-action rebinding by pressing a key or a pad button, conflicts shown, reset. It shows the actions of the kind the sheet's answers lead to. Sent only when something differs from the defaults.
- Server: `parseControls` in `validate.ts` refuses a request with issues (400 with the issue in plain words); the job record carries it to the build (also through the plan review).
- Pipeline: `PipelineInput.controls`; `applyControls(spec, controls)` in `packages/pipeline/src/compile/controls.ts` fits it to the kind of the game that was actually built and writes `spec.controls`, once, on the final spec. Absent input writes nothing, so the default path stays byte-identical (`identity.test.ts` untouched). The fixture pipeline does the same.

### After generation, for the creator

`POST /api/games/:id/controls { controls }` with the edit token in the `x-edit-token` header (only there since code review 5): validates against the game's kind, loads the newest bundle of the game, replaces `spec.controls` and publishes the result as the next version through stream F's publish function. No model call; not a revision. Until F's function lands, a stub of the same shape lives in `packages/server/src/controls/publish-stub.ts`: `publishVersion(deps, game, bundle, { reason: "controls" }) -> StoredGame`. The play page's creator area gets one button, "Save as this game's controls", next to E's Revise entry.

### Decisions and their reasons

1. **Sparse overrides, not full maps.** A stored game keeps following engine defaults for everything its creator did not touch, and a player's override survives the creator saving new defaults.
2. **Vehicle and build rows follow foot rows in this round.** Driving reads the move keys through `drive.ts`; splitting them is a second input model for little gain. The table has the rows and the context, so splitting later is a data change. *Superseded in part by design review 15 (see "Own rows for the vehicle and build actions" below): Get out, Handbrake, Horn, Place and Mine have rows of their own; Accelerate, Brake and the steering still follow Move.*
3. **Fixed: Escape (pause and back), Tab, Enter, mouse wheel, the number keys' weapon slots, the pad's Start, Back and analog triggers while driving.** They are either browser-sensitive or carry tap-and-hold meanings.
4. **Labels are a module-level view of the bindings in force** (as `setLookLabels` already is), set by the player shell. Two live players on one page would share it; the site never does that (the screenshot taker is hidden and takes no input).
5. **The server validates against the kind the answers lead to; compile fits again to the kind that was built.** A game that falls back from open world to top view must not ship bindings for actions it lacks.
6. **Touch "bindings" are layout options**, since a touch button is its own label.

### Order and workers

| Step | Who | What |
|---|---|---|
| 0 | lead | `spec/controls.ts` with tests, the optional fields, the interface additions in `runtime/src/contracts.ts` and `input/dom.ts` as types |
| 1 | worker A | Runtime input: compiled bindings, core, pad, capture, labels, wheel and help keys, persistence, summary |
| 1 | worker B | Runtime UI: Pause Controls screen, touch options (against the step 0 interface) |
| 1 | worker C | Web sheet section, server validation and route, pipeline carry and `applyControls`, fixture pipeline, play page button, publish stub |
| 2 | lead | Merge, review, fix |
| 3 | worker D | Headless checks: side-view and open-world fixtures in the real player (rebind, new key works, old does not, hint shows it, survives reload); the web flow with `PIPELINE=fake` |
| 4 | lead | Whole suite, docs, hand-in |

### Spend

$0 so far. Nothing in this stream needs a model call.

## Notes and log

- 2026-12-14: design written and pushed.
- 2026-12-14: step 0 done and pushed (`6952d0a`): `packages/spec/src/controls.ts` with 24 tests (the table, resolution, issues, fitting, presets, editing, labels, the spec field), the optional fields on `GameSpec`, `StartJobRequest`, `PipelineInput`, `SaveControlsRequest`, and the `ControlsChoice` seam in `packages/runtime/src/contracts.ts`. `GameSpec.controls` is read as absent when it does not parse, so a stored game can never fail to load because of it. Lead, F, E and H were told (publish function shape, the creator area, the summary).
- 2026-12-14: workers A (input), B (pause screen, touch) and C (sheet, server, pipeline, play page) started, each in its own worktree.
- 2026-12-14: workers A, B and C merged (`b246b8f`, pushed), on top of the lead's first integration. What is in:
  - A: `input/compiled.ts` (the core's tables compiled from the resolved bindings; a test holds the compiled defaults of side, top and open to the tables they replaced), per-instance bindings and a capture mode in `InputCore` and `dom.ts`, labels that follow the bindings in force (`input/inForce.ts`), the weapon-wheel hold and the "What now?" key following `next` and `help`, `player/controls.ts` (per-game browser store `gx.controls:<saveKey>`, fitted on load; `PlayerController.controlsSummary()` for H). No existing input test was edited.
  - B: `ui/screens/Controls.tsx` (Pause, Controls: tabs per device, rows by group, capture, swap with a plain line, presets, reset, touch options, the creator's save button), `ui/controlsEdit.ts`, `ui/touchPlace.ts` (stick side mirrors, size scales; the default layout's style is unchanged).
  - C: `ControlsSection` on the sheet with `apps/web/lib/controls.ts`, `parseControls` and `StoredJob.controls` on the server, `POST /api/games/:id/controls` (`controls/save.ts`), `applyControls` in the pipeline (called once on the final spec; `identity.test.ts` not re-recorded) and in the fixture pipeline, the creator's "Controls" entry on the play page. Additive in `controls.ts`: `controlKindOfAnswers`, `OPEN_WORLD_GENRES`.
  - Lead: the route uses stream F's `publishVersion` (`packages/server/src/publish.ts`); the stub is gone. Saving the game's controls no longer reloads the game on the creator's page (it restarted play; the creator already plays with those bindings, and the next visit loads the new version).
  - Tests after the merge: runtime 751, server 63, web 74 plus the pipeline compile and identity tests; type checks of spec, runtime, server, pipeline and web pass.
- Known and accepted for now: the server cannot read a genre's fixed view, so for a regional game it accepts a set that is clean for side or for top and compile fits it to the game that was built; a retry after a failed job does not carry the sheet's controls; "Reset to this game's controls" resets every device at once.
- 2026-12-14: worker D started: headless checks in the real player (side and open fixtures).
- 2026-12-14 07:40 to 09:05 UTC: design review 1 and code review 1 worked through; study issue #49 taken on at the lead's request; hand-ins 1 (`44cf6167`, merged) and 2 (`6a4e248c`).
  - Saves: the browser save's spec hash leaves `spec.controls` out, so a controls-only version keeps every player's save (`player/saves.ts`, test in `saves.test.ts`).
  - The controls route (`packages/server/src/controls/save.ts`): an unchanged save publishes nothing; it passes `expectedVersion` to `publishVersion` and answers 409 with a plain line when the game moved on; 409 while a revision runs; at most 20 saves per game per day, then 429 with a plain line; its own draft branch is gone (`publishVersion` keeps an old private draft private).
  - A revision keeps the creator's saved controls: stream E's `finishGame` calls `applyControls(spec, input.controls ?? previous.spec.controls)`.
  - Key names are plain in the one shared table (`inputLabel`: "Right Shift", "Up arrow", "Page Up").
  - Worker D's headless check found and fixed four faults in the runtime: focus lost after a capture; a resting mouse stealing menu focus during keyboard navigation (`ui/nav.tsx`, every menu); the remove button on the merged Shift cap removing the wrong key; large touch buttons off screen on a 320 px phone.
  - Study #49: see [d-controls-promises.md](d-controls-promises.md).

### Own rows for the vehicle and build actions (design review 15, worker V)

- **Which rows are their own now:** `exit` (Get out), `handbrake`, `horn`, `place` (Place a block), `mine`, rebindable on keyboard and pad, required in open worlds, with defaults equal to the keys they had: exit E / A, handbrake Shift, Space / B, horn G / RS, place J, LMB / X, RT, mine K, RMB / LT. **Which still follow:** `accelerate`, `brake`, `steer_left`, `steer_right` follow the move rows (the pad's triggers and left stick, fixed), shown read-only as "Same as Move up".
- **Contexts.** Each action has `contexts` (`foot`, `vehicle`, `build`), checked against the input layer and the sim: Talk and use, Dash, Jump and Sneak are live on foot and in build mode; Attack and Second weapon on foot and in a vehicle (build mode places and mines with their buttons); Get out, Handbrake, Horn and the driving rows only in a vehicle; Place and Mine only in build mode; movement, Special, Use item, Reload, the weapon keys, the prompt's choices, the menus, pause, "What now?" and the camera everywhere (listing more contexts than the sim uses only reports more conflicts). In a side or top view game everything is on foot.
- **Conflicts by context.** `controlIssues` reports two actions on one input only when they share a context and are not a `CONTROL_SHARED` pair (`mayHoldTogether`); `assignInput` swaps by the same rule. E is Talk and Get out, J Attack and Place, without a conflict. Two pairs were added to `CONTROL_SHARED` for the pad (additive): `option` / `place` (as `option` / `attack`, in build mode) and `horn` / `view` (the right stick click changes the camera on foot and honks in a vehicle; on a keyboard the camera key works in a vehicle too, so it conflicts there).
- **Stored sets from before.** They could not name the five rows and stay valid. `fitControls` reads one as it was meant: when one of the five, at its default, clashes with such a set, it gets what it followed then (Talk moved to O and Use item put on E: Get out goes to O) instead of the set losing an entry.
- **Input layer.** Three button maps per device (`CompiledBindings.situations`), the core picks the one of the situation (`setDriving`, new `setBuilding`, both set by `readFrame`); a held input whose button changes with the situation waits for a new press; the pad's horn is the vehicle map's binding, no longer a hard-coded check. At the defaults every input gives the button of before in every situation (`compiled.test.ts`). One deliberate difference: holding the right stick click while getting in no longer honks once (a held input must not fire the new situation's action).
- **Presets** move the rows with the rows they came from: Arrow keys and Left-handed put Place and Mine on Attack's and Second weapon's keys, Left-handed Get out on Talk's U and the horn on Jump's N; Swapped face buttons swaps Get out and the handbrake (A and B) and Place (Y).

## Evidence

One entry per row of `docs/feedback/ACCEPTANCE.md` this stream owns, and per study issue.

| Row | What was run | Result | Where |
|---|---|---|---|
| 2.6 (pause menu, reload, hints) | `scripts/heavy.sh --browser node packages/runtime/scripts/controls-check.mjs --game all` on `6a4e248c` (09:02 UTC) | 31 of 31 steps passed in 632 s: side_emberwake (369 s) and open_saltmarrow (264 s, 2D renderer). Rebind in Pause, Controls; the new key works and the old does not; the pause list, "What now?" and a token hint ("Walk up to Rook and press O.") show the new key; it survives a reload (`gx.controls:<saveKey>`); a clash swaps with a plain line; a needed action's last key is refused; reset; a game that ships its own controls; touch stick right and large buttons on 390x844 and 320x568; a pad rebind by capture (side view, a faked pad) | the script; screenshots are not committed |
| 2.6 (a save survives a controls version) | `saves.test.ts`: the spec hash is the same with and without `controls` | passes | `packages/runtime/src/player/saves.test.ts` |
| 2.6 (creator saves for everyone) | `packages/server/src/controls/controls.test.ts` (12 tests): token checks, validation, version n+1 differing only in `spec.controls`, unchanged save makes no version, 409 on a stale save and during a revision, the daily cap, an old draft stays private | passes | the test file |
| 2.5, 2.6 in a browser on the site | `scripts/heavy.sh --browser node apps/web/scripts/controls-flow.mjs --serve fake` on `c7b7c09e` (09:10 UTC); in the combined flows as `node apps/web/scripts/controls-flow.mjs --base {base} --out {out}/controls` | 18 of 18 steps passed in 249 s: two bindings set on the sheet by key presses arrive in the built game's `spec.controls`, Z jumps and Space does not, the pause list names Z; a taken key swaps with a plain line and Undo; the server refuses one key on two actions with a 400 naming both; a pause-menu rebind holds after a reload; the creator's save makes version 2 without restarting the game and an unchanged save makes none; a fresh browser gets the saved controls and no creator tools; an open world shows its Driving rows on the sheet and in the game; a player's save survives a controls version (Continue loads). Keyboard only; the save in the last step is written through the runtime's own save writer | `apps/web/scripts/controls-flow.mjs`; screenshots are not committed |
| 2.5 (sheet to spec) | server test "valid controls arrive in the built spec" (side and open), pipeline `compile/controls.test.ts` and `run.test.ts` | pass | `packages/server/src/controls/controls.test.ts`, `packages/pipeline/src/compile/controls.test.ts` |
| A game without `spec.controls` behaves as before | `input/compiled.test.ts` holds the compiled defaults of side, top and open to the tables they replaced; no existing input test was edited; `identity.test.ts` not re-recorded | pass (runtime 760 tests) | `packages/runtime/src/input/compiled.test.ts` |
| Design review 15, 31; code review 5 (worker V, branch `controls-v`) | `scripts/heavy.sh pnpm vitest run packages/spec packages/runtime` (900 tests), `... apps/web packages/server` (301); `scripts/heavy.sh --browser node packages/runtime/scripts/controls-check.mjs --game open_saltmarrow`; `scripts/heavy.sh --browser node apps/web/scripts/controls-flow.mjs --serve fake` | all pass; controls-check 19 of 19 in 312 s (step 0: the `__genPlayer` handle; 11a to 11d: the Driving rows editable, Get out on O stored and shown, Undo, and in a real vehicle E does not get out and O does); controls-flow 18 of 18 in 354 s (the creator's save now sends the token in the header) | `compiled.test.ts`, `situations.test.ts`, `controls.test.ts` (spec), `controlsEdit.test.ts`, `handle.test.ts`, `controls/controls.test.ts` (server), the two scripts |
| Study #49 | `promises.test.ts`, `peace.test.ts` on the shipped specs of three round A games; `scripts/replay-gate.sh` compare: 35 unchanged, 0 broken; ladder replays of 13 specs: 12 pass before and after, peaceful games with fights 4 to 0; open-world acceptance passed | pass | [d-controls-promises.md](d-controls-promises.md) |

## What is left (after hand-in 2)

- Accelerate, Brake and the steering still follow the move rows (the pad's triggers and stick are fixed); own rows for them would need a second driving input model in `drive.ts`.
- The 409 during a revision reads `game.revisingJobId`; switch to stream E's `activeRevision()` when it is on the integration branch.
- Study issues #50, #114, #115.
- Known limits: "Reset to this game's controls" resets every device at once; the open world's touch top row is not mirrored; the side-view game's pause button is off screen on a 320 px phone held upright (older than this work).

## Spend

$5.14, over this stream's share of $2, and $4.06 of it was a mistake of mine:

- $1.08: one real-model game through the smoke workflow, asked for on purpose (the Hotel Heron prompt, `packages/pipeline/smoke-results/feedback-d-peace/`).
- $4.06: when I put `packages/pipeline/smoke-request` back to the integration branch's content (`1ea92f11`) so that merging this branch would not repeat my prompt, that edit was itself a push that touched the file, and the workflow ran the old request it now held: "make GTA" ($2.11, 243 s) and "make minecraft" ($1.94, 193 s). Both passed. Their results had overwritten `smoke-results/flesh-f/`; that commit is reverted and the two results are kept as `smoke-results/feedback-d-openworlds/` (two open worlds on this branch's code of 09:24 UTC). Lesson, also told to the lead: any push that changes a request file starts a paid run, restoring it included; restore a request file only together with a `[skip ci]` in the head commit's message, or leave the request file with comments only.
- A run of stream A's evals fired by accident on this branch at 08:51 UTC ($3.79, booked to stream A; its trigger is narrowed and its result files were reverted here).

## Study issues after hand-in 3

- #49, the prompt half (`0185d05f`): a game whose sheet says no fighting gets one more line in its design axes (`NO_FIGHTING` in `packages/pipeline/src/prompts/stages.ts`) telling every stage what that rules out. Added only when combat is none, so every other game's prompts are byte-identical and `identity.test.ts` stands as recorded.
- One real-model game after the change (`smoke-results/feedback-d-peace/`, the Hotel Heron prompt of round A with combat none; 126 s, $1.08): the game has no fighting (the only weapon is of kind none, no boss, no enemies placed, won by its quest), and the no-fighting line of the checklist is met. But the regional ladder went to its last resort and kept the spine only: two of five rooms, two of seven people, no accusation choice. The four broken promises are each told to the creator in a plain sentence ("You asked for ...; the game has two people to meet, because the playtest could not finish the game with it."). So the peace promise holds and nothing is hidden; that a detective story of rooms and talk cannot be proved by the bot beyond its spine is the regional ladder's problem (stream L, #38 and the like), not fixed here. Before: round A's game from the same prompt shipped banners about a Night Porter patrolling and a balanced enemy that was never placed.
- #114 (`098fa631`): `flagUses` in `packages/verify/src/dialogue.ts` now counts reads in `npcs[].barks[].if` and `open.story.endings[].if`; test `packages/verify/src/flags.test.ts`.

## Milestone 1, as handed in (2026-12-14, 09:10 to 11:35 UTC)

Everything below is on the integration branch (the lead's merges of `fa888f89`, `306062de` and `7feb10a7`).

- Hand-in 3 (`c7b7c09e`): the site flow `apps/web/scripts/controls-flow.mjs` (in `scripts/flows.sh` as `controls`), 18 of 18 steps; the sheet fixes from stream J's drive (the summary names the nearest preset, the status line says what the other action ended with and offers Undo, plain key names, a rebind that would leave a needed action without a key is refused, a retry carries the sheet's controls, 44 px tap targets).
- Second tip (`306062de`), design review 15 and 31, code review 5: leaving a vehicle, handbrake, horn, place and remove are rows of their own (`ControlAction.contexts`: foot, vehicle, build; a clash is two actions of one context on one input; the defaults are today's keys, held to the old tables by `compiled.test.ts`); accelerate, brake and steering still follow the move rows. Undo in the in-game Controls screen. A test that pins `[data-gen-player].__genPlayer` (source and types; the live handle is step 0 of the player check). The controls route takes the edit token from the `x-edit-token` header only; a page that still sends it in the body is told "This page is out of date. Reload it, then save the controls again." Checked on that tip: the site flow 18 of 18 (247 s); the player check 19 of 19 on the open world, with a real vehicle (after Get out is rebound to O, E no longer gets out and O does), and 18 of 18 on the side view.
- The controls route asks stream E's `activeRevision()` whether a revision is really running (E made that edit in `save.ts` with my agreement).
- No fighting, after the reviews of the merged tree: where a regional game's boss stood, hazards and jumps stand instead (`53a658a1`); an item a quest or gate needs that only an enemy dropped goes into a chest (`ce2b9c20`); the request's core and the "cut to make the game playable" lines are measured from `peaceBase(authored)`, the written game without the fights the promise removes, so no rung is refused for lost fights and playability is not blamed for what peace took out (`7feb10a7`).
- Found by the flow and not mine: stream H's play-data notice card covered the title screen's Continue button (step i1 of the flow failed on the merged tree until H fixed it).

## Milestone 2 list

- Study #50 (text promises what the game lacks) and #115 (two verify false alarms), and the ladder-level test of a no-fighting game reaching the third rung: one worker, started 11:35 UTC.
- Routed from the real-player passes: #126 (in a side-view boss fight the boss bar and caption cover the floor), #140 (open-world HUD boxes overlap or cut their text), #141 (the tracker cuts long quest titles). They need screenshot tests at 1280x800 and phone size; started after the worker above, when the browser pool is free of round B's plays.
- Still as listed under "What is left": building rows unchecked in a browser (the open-world fixture used has no blocks), the open world's touch top row is not mirrored, per-device reset.

## Milestone 2 tip (2026-12-14, 19:50 to 23:00 UTC)

What is in it, beside Milestone 1 and the two earlier hand-ins of Milestone 2 (the promise checks with the repair off, the HUD work):

- **Stage lines** (the step 1 reader's MAJOR 1): one rule, `stageLineFits` in verify, used by the check and by the text pass. Detail and what changes in default games: `d-controls-promises.md`.
- **Mechanic promises, step 2** (worker R, merged with the repair off for every detector): each finding says whether it is certain; `MECHANIC_REPAIR.kinds` is empty and a test holds it; the hits file lists every finding on every stored spec for judging. Not judged yet: that is the next milestone's work, and nothing is switched on.
- **The lost-game case** (for the edit gate, at the lead's request): `lostGameHits`. Table and findings on round B's edited games: `d-controls-edit-hits.md`.
- **The review of the HUD hand-in**: `d-controls-hud.md`, "After the review of hand-in 2" (A1 fixed and checked at three more sizes; what is not fixed is listed there with sizes).
- **Live sheet**: the Controls section clears the sticky top bar; Reset reads as a button on the paper sheet (site flow step a5, desktop and phone).
- **Level-up draft**: names the confirm input. **Vehicle card**: the name wraps. **Act chip**: not drawn over an open dialogue.
- "Our average player" or a promise that people can beat a game: none in this stream's pages (checked by search: the sheet's Controls section, the in-game Controls screen, the controls contract and route). The phrase is still in `packages/server/src/pipeline/fake.ts` and `apps/web/lib/mockApi.ts`, which are not this stream's.

Contract changes in `@gen/spec` in this tip: none.

The order of steps on this tree (asked by the lead, to compare the five streams that touch `stages/repair.ts`):

- `build()`: compile, the stored text fixes (`applyTextFixes`), the plain-text pass (`enforcePlainText`, which ends with the stage-line rule; skipped in measure mode), `parseSpec`, protected names renamed.
- The ladder: static phase (the peace repair `peaceFix` when no fighting was promised, re-applied after every model round; the code fixes of `staticCodeFix`; promised abilities kept), first full verification, fix rounds and the model repair, then the rungs, each refused or played against the core of the game after peace (`coreOf(peaceBase(authored))`) with a kept promise it would break logged; then `finishResult`: shop rows deduped, `refreshText` (stale names, final mission text, the mechanic repair which is off, unkept promises dropped, the plain-text pass again, leftovers as warnings), the creator's change list (`creatorChanges`, with the promise notes), the pace note, the leftovers added once (`notReported`), and last `coreFailures`, which fails the job when the no-fighting promise is broken.

Leftovers, unchanged from before unless listed in the HUD doc: building rows unchecked in a browser; the open-world touch top row not mirrored; no per-device reset; companion orders still in the centre prompt stack; `Camera.hudBottom` (stream B's field) not yet set by the HUD; the hits of rounds A and B not yet marked true or false.

### The hand-in (23:00 UTC)

Code as tested: `fe916641`. It holds the integration branch at `03835a71` (with stream K's final tip and stream L's tip `256ff435`), stream G's hand-in candidate `49173a4b` (not G's final: its own suite and a reader were still on it), and this stream's commits up to `e1ef7c58` (the review of the tip: open-world verbs in open worlds only, the lost-game case narrowed, the revision test, the smaller points). In the merge with G every file that is not this stream's was taken from G whole (the bot, the solver, `rebalance.ts`, `verify/src/pipeline.ts`, `fixes.test.ts`, the server's `Reverify` type and `republish.ts`); this stream's one line there is the `notReported` import in `stages/repair.ts`. `docs/study/ROOT-CAUSES.md` keeps both sides' entries and has one heading twice; stream J orders it.

Checks on `fe916641`:

- Typecheck of every package: clean.
- Suites of verify, pipeline, server, runtime, spec and the web app: 436 files (434 pass, 2 skipped), 4,716 tests, 4,709 pass, 6 skipped, 1 todo, 0 failed.
- Controls site flow: 19 of 19 steps. Difficulty flow (stream G's, failing two heads earlier on the new test-player line): passes with G's fix.
- Boss HUD check at five sizes (1280x800, phone 844x390, 960x1080, 800x600, 1024x768), two games: 32 of 32 steps. Column at 960x1080: 326 px, status [21,19,103,78], tracker [607,19,269,126].
- In-game controls check: see the log line below.

Not run on `fe916641`: the whole suite (`pnpm test`) and the other six browser flows. The last whole-suite run is on `15028919` (three merges earlier: 552 files, 550 pass, 2 skipped; 6,628 tests, 6,498 pass, 116 skipped, 14 todo, 0 failed); the last run of all eight flows is on `1d1235bc` (seven pass; difficulty failed there for the reason above). A whole-suite run on `ec55f4c9` was stopped at 22:21 to make the merge the lead asked for.

## After round C (this stream's list, most important first)

1. **Promise findings shown to the creator** (with stream F, who owns the notes on the finished job). Today a `text.promise_unkept` finding reaches the stored report and the reference card's `openCodes` and nobody reads it. One line under "How it reads", per certain finding, in words a creator knows (the per-detector sentences are in `d-controls-promises.md`; "defend stage" and "rule" must go from them first).
2. **Judge the hits** of every detector on the stored specs and on rounds A, B and C (`d-controls-mechanic-hits.md`, the verdict column), then switch on the repair for the detectors with no false hit, one at a time, each with its own replay-gate run.
3. **A conversation node whose every choice is off** (shared with stream L, who has the general case): the sim lets the player leave, and the HUD has to say how. The HUD's part is this stream's.
4. **The lost-game case, the rest**: the sign's "Keep one alive or you lose." (the sentence names nothing; needs the sentence before it) and a lose text that blames a thing no rule can lose.
5. **HUD, from the review of hand-in 2** (sizes in `d-controls-hud.md`): A3 and A4 (the status column clips chips under a burst of toasts), A5 (the open-world centre cap in near-square windows: move the centre line, not a floor), A6 and A7 (bark, hint and banner at the top on touch and with a two-line bark).
6. **Browser checks that do not exist**: an open-world boss bar on touch (A2 is held by a rule test only), the survival meters, a street-event card, a running mission panel with a timer, a top-view boss fight in the diorama renderer, the building rows of the Controls screen, the tall-window status column with a full-width toast.
7. **`Camera.hudBottom`** (stream B's field): the HUD passes its bottom band through `contracts.ts` so a short side-view room's floor stays above the touch buttons. Additive contract change in runtime; tell B the field name first.
8. **Controls, leftovers**: the open-world touch top row is not mirrored for a left-handed stick; no per-device reset; companion orders still sit in the centre prompt stack.
9. **The plurals in `mentions`**: measure what "-es" and "-ies" change in `compile/open/consistency.ts` and `stages/leftovers.ts` on the stored specs, which this tip did not.
