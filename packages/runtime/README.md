# @gen/runtime

<!-- paths: packages/runtime/src -->

The browser player. `GamePlayer` takes a spec, resolved assets and balance multipliers, rebuilds the world with `@gen/worldgen`, runs `@gen/sim` in fixed ticks and presents it: a 2D or 3D renderer, a React HUD, keyboard, gamepad and touch input, synthesised audio.

## Entry points (`src/index.ts`)

- `GamePlayer` (`player/GamePlayer.tsx`): fills its parent. Props are `GamePlayerProps`. With `onShots` it runs in verification mode: no audio, scripted input, screenshots handed back.
- The four parts, each behind an interface in `contracts.ts`: `Renderer`, `InputSource`, `AudioEngine` and the HUD (`HudProps`). **They never reach into each other.** That is what lets a second renderer exist.

| Folder | Holds |
|---|---|
| `player/` | The shell and loop (fixed step with interpolation), HUD store, saves, a player's own controls, run worlds, screenshots |
| `render2d/` | PixiJS renderer: terrain, sky, lighting, entities, telegraphs, particles, weather, decor planning; `render2d/open/` for open worlds |
| `render3d/` | three.js renderers: the regional diorama and the open world (`render3d/open/`, with the camera rig and the `flesh/` layers) |
| `assets/` | Slot resolution, texture loading, hue recolouring, placeholders, retired library files |
| `drawn/` | The looks drawn by code (`look.art.family`: grit, ink, minimal): colours of a place (`look.ts`), the library that draws every slot (`library.ts`), sprite sheets and motion from a `Drawing` (`frames.ts`, `acting.ts`), surfaces (`material.ts`), side and top terrain, skies, streets, vehicles, title art and icons (`slots.ts`) |
| `scars/` | What a lasting change looks like, in both renderers and every family: colours (`tints.ts`), what lies about (`dress.ts`), its houses and trees (`art.ts`), its ground (`ground.ts`), its smoke (`smoke.ts`) |
| `ui/` | HUD, menus, dialogue, touch controls, themes; `ui/open/` for open worlds; `ui/kits/` for the HUD kits |
| `input/` | Keyboard and mouse, gamepad, touch; bindings compiled from the controls table |
| `audio/` | Sound effects by event and a generative music engine; no audio files |
| `presentation/` | The coverage table: every sim event, flag and visual state against each presenter |
| `telemetry/` | The browser shell around the play recorder in `@gen/telemetry` |

## Invariants

- **The sim writes the words, the director decides which are shown, the HUD places them.** Instructions, targets, the next step, hints, death text and offer cards come from `SimState`. The message director (`ui/director.ts`) decides which of them reach the screen and when, by the policy of the game's text density (`MESSAGE_POLICY`; a game without `spec.meta.text` is shown at `lean`). Lessons a player already practised are remembered in the browser and not shown again. A HUD component or kit draws `director.screen(state)` and the notice lanes; it never composes an instruction and never reads instruction, tutorial or event text itself.
- **A game with `meta.guidance: "goal"` hides the route.** `RouteVeil` (`ui/veil.ts`) gives the HUD and the renderers a copy of the state with the goal in place of the step and no target. It points the way, then shows the exact spot, when the player asks (the help key, or holding the map key) or has gone without progress for the times in `REVEAL_POLICY`; progress hides the route again. The simulation's own guide is unchanged.
- **Every game wears a HUD kit** (`ui/kits/`, [docs/HUD.md](../../docs/HUD.md)). `kitRuntime` reads `spec.meta.hud`, or chooses from the stored spec with `hudOf` when the field is absent; `?hud=<kit>` forces one. `classic` is the first HUD (`ui/play/PlayHud.tsx`, `ui/open/OpenHud.tsx`), never chosen automatically; the scripts that measure its positions load it with `hud=classic`.
- **Words fixed in `ui/`, `input/` and `player/`** pass the checks for machine writing (`packages/verify/src/fixed-text.test.ts`). Longer words can overflow: run `hud-sheets.mjs --check` after changing them.
- **Control tokens** such as `{jump}` become the key, pad button or touch button of the device in use (`ui/tokens.ts`).
- **One modal at a time** (`ui/screens/modal.ts`): each mode shows at most one card of its own; the pause menu or Help sits on top.
- **Cards queue in one lane** (`ui/notices.ts`) and wait while a dialogue, shop or call has the screen.
- **Everything drawn comes from `ResolvedAssets`.** Anything missing or not yet loaded draws a placeholder; a frame never waits.
- **A drawn family loads nothing painted.** With `look.art.family` set to grit, ink or minimal, `makeLibrary` returns a `DrawnLibrary` that ignores the painted slots and draws each one from `ResolvedAssets.drawings`, or from `drawFallback` in `@gen/design` when no model drew it; `drawnSlots` does the same for the title art, portraits and icons of the HUD. Without `look.art`, or with `storybook`, none of this runs (`drawn/drawn.test.ts`). `look-sheets.mjs` logs an error when a drawn game asks for a library picture.
- **A cell of drawn terrain can be changed on its own**: `setCell(x, y, style)` on the `field` that `buildDrawnSide` and `buildDrawnTop` return takes a `CellStyle` (`tint`, `alpha`, `visible`, `tile`) without building the scene again.
- **3D ground changes a cell at a time too**: `setCell` on the 3D terrain (`render3d/liveCells.ts`) cuts one cell and its four neighbours out of the fixed mesh and draws them again.
- **A power and its substances are drawn from the state, in every family.** `powers/` holds what both renderers share: `LiveGround` (cells a power or a solved site changed), `PowerMood` (how the whole picture reacts, gentler with reduced motion), `areaMarks` (the marks at a place that needs the power), `StuffPlan` and `readCell` (what a cell of `SimState.stuff` is about to do), and `powerReaction` and `stuffReaction` (effects per event). `render2d/` and `render3d/` only place them.
- **Night in a drawn game keeps its ground readable**: `GROUND_FLOOR` in `render2d/lighting.ts` and `shadowLift` in `drawn/grade.ts`.
- **A lasting change is drawn from `Area.scarred`**, the kinds `scarredArea` applied. An area without it gets the same objects back from `scars/` and is drawn as before.
- **Retired library files** (`assets/retired.ts`): a stored game's entry for a file that was overwritten is swapped for the replacement's full entry. `GamePlayer` applies it once; anything that creates a renderer or `Hud` directly must call `replaceRetiredFiles` too.
- **What is drawn matches what the sim does.** A solid cell reads as wall, decor that looks like loot is left out where nothing breaks (`readsAsLoot`), scenery in front of the hero fades.
- **Handling** ([docs/FEEL.md](../../docs/FEEL.md)): in an open world with `spec.feel` the camera (`render3d/open/feelCam.ts`), the held weapon (`render3d/feelHands.ts`), the look (`input/feelLook.ts`) and a few sounds follow the game's handling model. `feelCue` (`feel.ts`) gives the HUD the spread, sights and weapon change as one `FeelCue`. In a regional game the 2D camera, squash, dust and trails follow the model (`render2d/feel2d.ts`).
- **Bindings are data.** `input/compiled.ts` compiles the controls in force into the tables the input layer acts on; compiling the defaults gives the static tables exactly, so a game without `spec.controls` plays as before. An open world compiles one button map per situation (on foot, in a vehicle, building). A player's own changes stay in their browser (`player/controls.ts`), layered on the game's.
- **Open worlds read one prompt stack** (`input/prompts.ts`): the input layer and the HUD read the same ordered list of what can be done here.
- **Movement is camera-relative in 3D**: the input layer rotates it by the renderer's yaw before it reaches the sim.
- **Saves** (`player/saves.ts`): written on the sim's `save` event with a backup. A save whose spec hash or seed differs is never loaded. The hash ignores `controls` and `meta.hud`, so a controls save or a change of kit keeps players' saves.
- **Play data** (`telemetry/`): off with `onShots`, without a game id, or when the player switched it off in the pause menu. A player's own choice wins; without one, Do Not Track or Global Privacy Control counts as off. The play page shows whether reports are arriving. Any exception in it switches it off for the session; the game never sees it. Rules: [docs/TELEMETRY.md](../../docs/TELEMETRY.md).
- Library code in `src/` must not import `@gen/pipeline` or `@gen/assets`: they are dev dependencies of the harness only.

## Commands

```bash
pnpm --filter @gen/runtime typecheck
pnpm vitest run packages/runtime
pnpm --filter @gen/runtime harness          # build the dev harness and serve it on :5178, with real library art
pnpm --filter @gen/runtime harness:watch
pnpm --filter @gen/runtime exec tsx scripts/build-games.ts   # bundles for the harness from the fixtures
scripts/heavy.sh --browser pnpm --filter @gen/runtime shots          # screenshots of harness scenes
scripts/heavy.sh --browser node packages/runtime/scripts/look-sheets.mjs --out /tmp/look   # the drawn looks: figures, things, places, covers, fixture scenes and the real player in each family
scripts/heavy.sh --browser node packages/runtime/scripts/tape-sheets.mjs --out /tmp/tape --families grit,ink --measure --shot "name|bundle|60,120|render=3d"   # a bundle in the harness at given ticks; --measure reads how light the ground and the hero are, --strict fails below the floor; the query `site=area/id` plays a place's own plan
scripts/heavy.sh --browser pnpm --filter @gen/runtime player-check   # GamePlayer in headless Chromium
node packages/runtime/dev-ui/build.mjs      # the HUD dev page: packages/runtime/dev-ui/index.html?state=<scenario>
scripts/heavy.sh --browser node packages/runtime/scripts/hud-sheets.mjs --out /tmp/hud-sheets --sizes desktop,phone,small,tall320,tall360 --check   # every kit side by side on each dev page scene; reports cut text, overlaps and anything that covers health
scripts/heavy.sh --browser node packages/runtime/scripts/hud-real.mjs --out /tmp/hud-real   # every kit on the real player: first person, chase camera, side view, top view
node packages/runtime/scripts/build-fonts.mjs   # the kits' typefaces as modules, after a change under fonts/
node packages/runtime/dev-audio/render.mjs /tmp/audio   # offline audio render and loudness checks
```

Other checks in `packages/runtime/scripts/` are browser flows that take `--out` and print one `PASS` or `FAIL` line per step. Headless browsers resolve Playwright from the machine's global `NODE_PATH`; run one at a time, under `scripts/heavy.sh --browser`. WebGL runs in software there, so frame times mean nothing.
