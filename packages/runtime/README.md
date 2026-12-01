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

## Open worlds (docs/OPENWORLD.md, work package R2)

Everything here applies only to games with `spec.open`; every other game keeps its bindings, sounds and renderer exactly.

### Input

The shell calls `readFrame` (`src/input/camera.ts`) once per sim tick instead of `input.read`. For open worlds it switches the input to the **open binding profile** (`src/input/openBindings.ts`: every classic key keeps its meaning, the open world adds keys), rotates movement and stick aim from camera space into world space by `renderer.view().yaw` (clockwise from north, so "up" always walks away from the camera), sets `InputFrame.cursor` to the world point under the mouse (or the cell tapped in build mode), aims the mouse at that point, resolves menu keys into UI commands against the state (`resolveIntent`), and hands the camera-turn input to `renderer.turnCamera` when the renderer has one.

**Driving.** The vehicle model steers toward the world direction of `moveX/moveY`, length as throttle, more than 135 degrees behind meaning reverse. A stick (pad or touch) already says that after the camera rotation: point where to go. Keys and the pad triggers are an optional extra mode (`src/input/drive.ts`): W/RT accelerate along the heading, S/LT brake and then reverse, A/D or the stick steer up to 60 degrees off the nose (tail swings toward the steer side in reverse), steering with no pedal coasts a rolling vehicle. Both produce the same kind of world vector, so they mean the same in the north-up 2D view and behind the 3D chase camera. While driving, RT and LT are pedals and never fire.

| Action | Keyboard and mouse | Gamepad | Touch |
|---|---|---|---|
| Move (on foot) | WASD or arrows, camera-relative | Left stick (d-pad does not walk) | Left stick |
| Aim | Mouse (world point under it) | Right stick (twin-stick games) | Right stick (twin-stick games) |
| Fire / attack | LMB, J | X, RT | Attack button |
| Secondary, mine | RMB, K | LT | Secondary button; Mine in build layout |
| Special (thrown) | L, Q, middle mouse | Y | Special button |
| Sprint, dodge | Shift, Space | B | Dash button |
| Talk, use, get in and out | E | A | Context button; Get out while driving |
| Quick item | F | D-pad down | Item button |
| Reload | R | D-pad left | Reload button |
| Next / previous weapon (or block in build mode) | Wheel down / up, V | RB / LB | Swap (foot), Next / Prev (build) |
| Weapon wheel | Hold V | Hold RB | |
| Pick weapon or block | 1 to 9 | | |
| Map | M | Back (View) | Map (top row) |
| Crafting, or bag without recipes | C | D-pad up | Craft / Bag (top row) |
| Bag | I | | |
| Build mode on and off | B | D-pad right | Build / Done |
| Build target | Mouse | Cell in front | Tap the cell |
| Accelerate | W | RT (or push the stick) | Push the steering stick |
| Brake, reverse | S | LT | Brake button (hold) |
| Steer | A, D | Left stick | Steering stick (point where to go) |
| Handbrake | Space | B | Drift button |
| Horn | G | Right stick click | Horn button |
| Turn the 3D camera | Z, X | Right stick (when it does not aim) | |
| Pause | Esc, P | Start | Pause |
| What now? | H (Tab stays with the HUD) | Left stick click | ? |

The horn rides on the `Jump` bit, which the top-view sim does not otherwise use; on foot `readFrame` clears it. Touch layouts are data (`src/input/touch.ts`: foot, drive and build, with slot positions, bits, drive controls and intents); the HUD draws them through `GameInput.touch` (`tap`, `drive`, `intent` are new). The controls list for "What now?" is `openControlGroups` (`src/input/reference.ts`), grouped On foot, Driving, Building, Menus, current situation first; glyphs and hint tokens for the new actions come from `controlLabel(action, kind, view, input.profile)`.

### Audio

Every open-world event has a sound (`src/audio/sfx/openSounds.ts`, mapping in `sfx/mapping.ts`): vehicle enter, exit, wreck, horn, siren on and off, skid; crashes by speed; wanted up and down; crimes; gunshots for guns with ammo (enemy guns too in arsenal games), automatic and spray guns, weapon switch, reload, reloaded, empty; cash in and out; reputation; mission offer, start, pass, fail, retry; race gates and finish; dawn, day, dusk and night; discoveries; saves; mining hits, breaks and placing by block material (`sfx/materials.ts`); crafting; pickups of tools, blocks, materials, ammo, keys and blueprints. Continuous sounds follow state (`src/audio/open/loops.ts`): the engine of the vehicle driven (through the gears, voiced per vehicle kind), the nearest siren panned and faded by distance, crickets outdoors at night.

### 2D renderer

`src/render2d/open/` draws an area with `open`: chunk render textures (32 px per tile, 20 on low quality, at most 16 or 9 resident) for ground, roads with markings, sidewalks, water, cliffs, flat blocks and buildings (roof, south facade strip, cast shadow); trees, plants, stations, lamps and decor streamed per chunk as sorted sprites; vehicles from the `top` frame rotated by heading or a drawn top-down fallback in the look's paint; night from `clock.sun` with lamps, lit windows and headlights. Library textures are used when a slot resolves (`terrain:<biome>:road|sidewalk|facade|roof`, `block:<id>`, `vehicle:<id>`); otherwise flat deliberate fallbacks. `open/mock.ts` is a hand-built world and state for tests and the harness:

```bash
pnpm --filter @gen/runtime exec tsx scripts/open2d-assets.ts      # resolve library art for the open fixtures
scripts/heavy.sh --browser node packages/runtime/scripts/open2d-shots.mjs --out /tmp/open2d
```

## Gotchas

- `shots`, `player-check` and `dev-audio/render.mjs` launch headless Chromium through Playwright, which is not a dependency of this repo; it resolves from the machine's global `NODE_PATH`. Run only one at a time (memory). WebGL runs on SwiftShader there, so frame times are not representative of real devices.
- The renderer caps the device pixel ratio at 2.
- Everything the runtime draws comes from `ResolvedAssets`; anything missing draws a placeholder rather than blocking.
- `@gen/pipeline` and `@gen/assets` are dev dependencies used only by the harness (`dev/libraryResolve.ts`); library code in `src/` must not import them.
- A 3D renderer (`src/render3d`, three.js) is being built on another branch; see [docs/STATUS.md](../../docs/STATUS.md).
