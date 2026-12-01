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

## Gotchas

- `shots`, `player-check` and `dev-audio/render.mjs` launch headless Chromium through Playwright, which is not a dependency of this repo; it resolves from the machine's global `NODE_PATH`. Run only one at a time (memory). WebGL runs on SwiftShader there, so frame times are not representative of real devices.
- The renderer caps the device pixel ratio at 2.
- Everything the runtime draws comes from `ResolvedAssets`; anything missing draws a placeholder rather than blocking.
- `@gen/pipeline` and `@gen/assets` are dev dependencies used only by the harness (`dev/libraryResolve.ts`); library code in `src/` must not import them.
- A 3D renderer (`src/render3d`, three.js) is being built on another branch; see [docs/STATUS.md](../../docs/STATUS.md).
