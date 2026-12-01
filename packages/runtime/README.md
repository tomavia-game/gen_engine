# @gen/runtime

The browser player. `GamePlayer` takes a spec, resolved assets and balance multipliers, builds the world with `@gen/worldgen`, runs `@gen/sim` in fixed 60 Hz ticks, and draws it with a PixiJS renderer, a React HUD, keyboard, gamepad and touch input, and synthesised audio.

## Entry points

`@gen/runtime` (`src/index.ts`):

- `GamePlayer` (React component, `src/player/GamePlayer.tsx`): fills its parent. Props in `src/contracts.ts` (`GamePlayerProps`). With `onShots`, it runs in verification mode: no audio, scripted input, and three screenshots (`start`, `traverse`, `fight`) handed back (`src/player/shots.ts`).
- `createRenderer2D`, `createInput`, `createAudio`, `Hud`: the four parts, each behind an interface in `src/contracts.ts` (`Renderer`, `InputSource`, `AudioEngine`, HUD props). They never reach into each other.

| Folder | Holds |
|---|---|
| `src/player/` | Shell and loop (`controller.ts`, `loop.ts` fixed step with interpolation), HUD store, screenshots |
| `src/render2d/` | PixiJS renderer: terrain contours and surfaces, sky and parallax, lighting, entities, telegraphs, particles, weather, post-process treatments, decor planning |
| `src/assets/` | Slot resolution, texture loading, hue recolouring, placeholders, biome fallbacks |
| `src/ui/` | HUD, menus, dialogue, touch controls, six themes |
| `src/input/` | Keyboard and mouse, gamepad, touch stick, bindings |
| `src/audio/` | Sound effects (four kits, event mapping) and a generative music engine (twelve moods); no audio files |

## Commands

```bash
pnpm --filter @gen/runtime typecheck
pnpm vitest run packages/runtime
pnpm --filter @gen/runtime harness          # build the dev harness and serve it on http://localhost:5178
pnpm --filter @gen/runtime harness:watch    # rebuild on change (run serve separately)
pnpm --filter @gen/runtime exec tsx scripts/build-games.ts   # bundles for the harness from fixtures and the real library
pnpm --filter @gen/runtime shots            # screenshot harness scenes in headless Chromium
pnpm --filter @gen/runtime player-check     # exercise GamePlayer in headless Chromium
node packages/runtime/dev-audio/render.mjs /tmp/audio   # offline audio render and loudness checks
node packages/runtime/dev-ui/build.mjs      # HUD dev page
```

The harness serves `dev/` and the repo's `library/` (at `/library/`), so it uses real art without a CDN.

## Player guidance in the HUD

A first-time player must always see the goal, the next step and which way to go. The sim writes the words (`QuestView.instruction` and `target`, `SimState.guide`, hints with control tokens); the HUD only places them:

- **Tracker** (`ui/play/Widgets.tsx`): each active quest's `instruction` (stage title only as a fallback), main quest first, with a progress bar for counts. When the guide differs from the main stage, a highlighted **Next** line shows it with its reason.
- **Waypoint** (`ui/play/Waypoint.tsx`, geometry in `ui/waypoint.ts`): follows the guide's target, else the main quest's, through `HudProps.project`. A bobbing marker over an on-screen target; an edge arrow with label and rough distance for an off-screen one, slid clear of HUD widgets; faded near the player. Skipped without `project`. The shell (`player/controller.ts`) projects through whichever renderer is active.
- **Goal**: `spec.text.goal` (falling back to the synopsis) on the title screen, on the briefing card shown when play starts ("Your goal" and "First"), in the pause menu and in **What now?** (`ui/screens/Help.tsx`: H or Tab, the left stick click on a pad, the ? button), which pauses the game and lists the goal, next step, every objective and the controls for the device.
- **Cards** (`ui/notices.ts`): banners, objective changes and the briefing share one lane, so they queue rather than stack; the lane is held while a dialogue, shop or level-up panel is open.
- **Tokens** (`ui/tokens.ts`, `ui/TokenText.tsx`): `{jump}`, `{interact}` and the other control tokens become the key, pad button or touch button for the device in use, and change with it. Unknown tokens show as plain words.

The HUD dev page (`node packages/runtime/dev-ui/build.mjs`, then open `packages/runtime/dev-ui/index.html`) has a scenario for each: `guide`, `marker`, `briefing`, `help`, `objective`, `dlgquest`, `hints`. `node packages/runtime/dev-ui/flows.cjs` drives them with keyboard, a fake gamepad and touch; `dev-ui/shoot.cjs` takes screenshots.

## Open worlds in 3D (`src/render3d/open/`)

`Renderer3D` hands an area with `open` (docs/OPENWORLD.md) to `OpenWorld3D`; every other area renders exactly as before.

| Module | Does |
|---|---|
| `OpenWorld3D.ts` | Orchestrates: streaming, day and night, vehicles, edits, lamps, build ghost |
| `streamer.ts` | Chunks within the draw radius (96 tiles high, 64 low), nearest first, one build per frame in a 3 ms slice, released beyond radius plus a chunk (keeps about 40) |
| `chunk.ts` | One chunk's geometry as arrays: smooth ground with elevation, water beds and surfaces, cliffs, buildings (plinth, storeys, cornice, parapet, roof boxes), block cubes, lane paint and zebra crossings. One draw for the opaque part, one for water |
| `heights.ts` | Ground height on tile corners from `OpenArea.elev`; entities, shadows, particles and telegraphs stand on it |
| `layers.ts`, `fallbackArt.ts` | Every surface in one texture array (256 px high, 128 low). Procedural asphalt, pavers, paint, facades with a window grid, roofs, rock and block faces until art loads; art replaces a layer only when its roles name the part |
| `worldMaterial.ts` | Lambert patched for the texture array, decal cut-out, windows lit at night by a hash per window, glowing blocks, see-through hole in buildings in front of the player; animated water |
| `daynight.ts`, `sky.ts` | `state.open.clock.hour` to sky, sun and moon, fog, hemisphere and key light, street lamps, windows and headlights |
| `vehicles.ts`, `vehicleModel.ts` | Directional billboards (5 drawn frames, 3 mirrored, chosen from heading against camera yaw) when `vehicle:<id>` has `frames.dir`; otherwise low-poly models in the vehicle's colour with glass, wheels, lights and siren bars. Light pools, siren flashes, wrecks burn |
| `glows.ts` | One instanced additive batch for lamp halos, headlights and ground light pools |
| `orbitCam.ts` | Orbit camera: pitch 50 on foot, 40 driving, trails the vehicle heading, pulls back with speed; `Renderer.view().yaw` reports it, `Renderer3D.turnCamera(rad)` turns it |
| `build.ts` | Ghost block at `BuildView` (green or red) and crack shells on mined blocks |

Art (docs/ASSETS.md, "Open-world art"): directional sheets are scaled by their shared frame scale with `tiles` as the vehicle's length; wrecks draw from `vehicle:_wreck_car|heavy|bike`; square facade art (one storey per tile) is repeated every two tiles of wall and lights its windows by bay on dark, cool pixels; `marking` strips tile along the centre lines; stations are cubes until their prop loads, then cards. `OpenWorld3D.artReady` resolves when that art has loaded.

On-screen extent of the orbit camera at 16:9 (ground at the focus height): on foot about 17 tiles ahead, 6 behind and 21 to each side at the far edge; driving at speed up to 45 ahead and 49 to each side. It turns with the camera, so anything that must happen off screen should use a radius (about 28 tiles on foot, 66 driving), not a fixed box.

The renderer choice lives in `player/deps.ts` (`chooseRenderer`): open worlds draw in 3D unless WebGL2 is missing or the device reports under 2 GB; `SlowFrameWatch` is the 120-frame, 30 ms rule for the shell's fallback to 2D.

Dev harness for open worlds (mocked world and state until the generator and the sim's open core land):

```bash
npx tsx packages/runtime/scripts/build-open3d.ts      # bundles in dev/dist/open3d (real buildWorld when it makes open areas, else dev/openMock.ts)
scripts/heavy.sh --browser node packages/runtime/scripts/shots-open3d.mjs --out /tmp/open-shots   # screenshots and perf counters
npx tsx packages/runtime/scripts/open-preview.ts /tmp/open-preview                                  # top-down PPM of the worlds
```

Harness query (`dev/harnessOpen.html`): `game=open_saltmarrow|open_sundered_vale`, `hour=`, `sweep=<hours per second>`, `drive=1`, `chase=1`, `build=1`, `yaw=<degrees>`, `quality=low`, `perf=<frames>`, `sim=1` (real sim instead of `dev/openState.ts`).

## Gotchas

- `shots`, `player-check` and `dev-audio/render.mjs` launch headless Chromium through Playwright, which is not a dependency of this repo; it resolves from the machine's global `NODE_PATH`. Run only one at a time (memory). WebGL runs on SwiftShader there, so frame times are not representative of real devices.
- The renderer caps the device pixel ratio at 2.
- Everything the runtime draws comes from `ResolvedAssets`; anything missing draws a placeholder rather than blocking.
- `@gen/pipeline` and `@gen/assets` are dev dependencies used only by the harness (`dev/libraryResolve.ts`); library code in `src/` must not import them.
- A 3D renderer (`src/render3d`, three.js) is being built on another branch; see [docs/STATUS.md](../../docs/STATUS.md).
