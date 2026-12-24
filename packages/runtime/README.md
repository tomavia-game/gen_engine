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
| `ui/` | HUD, menus, dialogue, touch controls, themes; `ui/open/` for open worlds; `ui/kits/` for the HUD kits |
| `input/` | Keyboard and mouse, gamepad, touch; bindings compiled from the controls table |
| `audio/` | Sound effects by event and a generative music engine; no audio files |
| `presentation/` | The coverage table: every sim event, flag and visual state against each presenter |
| `telemetry/` | The browser shell around the play recorder in `@gen/telemetry` |

## Invariants

- **The sim writes the words, the director decides which are shown, the HUD places them.** Instructions, targets, the next step, hints, death text and offer cards come from `SimState`. The message director (`ui/director.ts`) is the one place that decides which of them reach the screen and when, by the policy of the game's text density (`MESSAGE_POLICY`; a game without `spec.meta.text` is shown at `lean`): how many messages a minute, how many toasts at once, which cards, how many intro lines, and a tracker that at `lean` is one short line whose where and how appear only when the player stalls. Lessons a player already practised are remembered in the browser and not shown again. A HUD component or kit draws `director.screen(state)` and the notice lanes; it never composes an instruction and never reads instruction, tutorial or event text itself.
- **Every game wears a HUD kit** (`ui/kits/`, [docs/HUD.md](../../docs/HUD.md)): where each element sits in four layouts (open world and 2D, keyboard and touch), its form, what hides until it changes, the typefaces, the panel shape, the motion and the variant of each screen. `kitRuntime` reads `spec.meta.hud`, or chooses from the stored spec with `hudOf` when the field is absent; `?hud=<kit>` forces one. `classic` is the first HUD (`ui/play/PlayHud.tsx`, `ui/open/OpenHud.tsx`) and is never chosen automatically; the scripts that measure its positions load it with `hud=classic`. A kit decides where and how a message is drawn, never which message exists: its elements draw `director.screen(state)` and the notice lanes. `ui/kits/kits.test.ts` fails when two kits stop differing in structure.
- **Control tokens** such as `{jump}` become the key, pad button or touch button of the device in use (`ui/tokens.ts`).
- **One modal at a time** (`ui/screens/modal.ts`): each mode shows at most one card of its own; the pause menu or Help sits on top.
- **Cards queue in one lane** (`ui/notices.ts`) and wait while a dialogue, shop or call has the screen.
- **Everything drawn comes from `ResolvedAssets`.** Anything missing or not yet loaded draws a placeholder; a frame never waits.
- **Retired library files** (`assets/retired.ts`): a stored game's entry for a file that was overwritten is swapped for the replacement's full entry. `GamePlayer` applies it once; anything that creates a renderer or `Hud` directly must call `replaceRetiredFiles` too.
- **What is drawn matches what the sim does.** A solid cell reads as wall, decor that looks like loot is left out where nothing breaks (`readsAsLoot`), scenery in front of the hero fades.
- **Handling** ([docs/FEEL.md](../../docs/FEEL.md)): in an open world with `spec.feel` the camera (`render3d/open/feelCam.ts`), the held weapon (`render3d/feelHands.ts`), the look (`input/feelLook.ts`) and a few sounds follow the game's handling model. `feelCue` (`feel.ts`) gives the HUD the spread, sights and weapon change as one `FeelCue`, which each kit draws in its crosshair and weapon element. In a regional game the 2D camera, squash, dust and trails follow the model (`render2d/feel2d.ts`).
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
scripts/heavy.sh --browser pnpm --filter @gen/runtime player-check   # GamePlayer in headless Chromium
node packages/runtime/dev-ui/build.mjs      # the HUD dev page: packages/runtime/dev-ui/index.html?state=<scenario>
scripts/heavy.sh --browser node packages/runtime/scripts/hud-sheets.mjs --out /tmp/hud-sheets --sizes desktop,phone,small,tall320,tall360 --check   # every kit side by side on each dev page scene; reports cut text, overlaps and anything that covers health
scripts/heavy.sh --browser node packages/runtime/scripts/hud-real.mjs --out /tmp/hud-real   # every kit on the real player: first person, chase camera, side view, top view
node packages/runtime/scripts/build-fonts.mjs   # the kits' typefaces as modules, after a change under fonts/
node packages/runtime/dev-audio/render.mjs /tmp/audio   # offline audio render and loudness checks
```

Other checks in `packages/runtime/scripts/` are browser flows that take `--out` and print one `PASS` or `FAIL` line per step. Headless browsers resolve Playwright from the machine's global `NODE_PATH`; run one at a time, under `scripts/heavy.sh --browser`. WebGL runs in software there, so frame times mean nothing.
