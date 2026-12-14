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

## Notes and log

(The lead of this stream writes here.)
