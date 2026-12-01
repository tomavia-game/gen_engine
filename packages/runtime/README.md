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

## Open-world HUD and saves (U1)

Games with `spec.open` (docs/OPENWORLD.md) get an extra layer, all in `src/ui/open/`; a game without `state.open` renders exactly the HUD above. Every word about what to do still comes from the sim (`QuestView.instruction`, `fails`, `timeLeft`, `MissionOfferView`, `OpenView.failed.why`); the HUD places it.

| Piece | File | What it shows |
|---|---|---|
| Mission panel | `OpenHud.tsx` | Replaces the tracker: one active mission with its kind, title, step, the engine instruction, a timer (red under 15 s), race checkpoints or counts, its fail conditions, and the guide's **Next** line when something is in the way. With no mission, the next step and a pointer to the map. |
| Minimap cluster | `OpenHud.tsx`, `Minimap.tsx` | Circular minimap (turns with `HudProps.view().yaw`, zooms out with speed), the district, the route chip (target and distance, the same straight-line distance as the on-screen marker), wanted stars with the escape fill and what to do, clock with the dusk warning, money with a rising +n, Map / Items or Crafting / Build / Weapons buttons. Bottom-left; top-left on touch. |
| Gauges | `OpenHud.tsx` | Vehicle (speed, condition), current weapon (magazine, spare, reload ring; tap for the wheel), the build bar (block hotbar, and the reason when the ghost is red). |
| Offer, failed, sleep | `MissionCards.tsx` | Mode `offer`: kind, giver, description, the first step and where, the reward, Accept / Not now. Mode `failed`: why, Retry (from the step's start) and Abandon, each explained. Mode `sleep`. |
| Map | `MapScreen.tsx` | Menu `map`: drag, wheel or pinch to zoom, click or tap to set a waypoint; a list of the next step, missions on offer (with kind and district) and places found, which centres the map on focus and sets the waypoint on choose; legend; fog over unexplored chunks. |
| Items and crafting | `BagScreen.tsx` | Menus `inventory` and `craft`: item grid with counts and a Place button for blocks; recipes by station (by hand, stations in reach, the rest), ready first, with "You need 2 more Stone" or "Needs a Furnace nearby", Make 1 / Make 5. |
| Weapon wheel | `WeaponWheel.tsx` | Menu `weapons`. |
| Title | `Title.tsx` | Continue (where and when it was saved) and New game, which asks first. |
| Notices | `status.ts` | Mission passed (with the reward), checkpoints, discoveries, crafted items, weapon pickups, night and dawn, through the existing lanes. |

Pure helpers have tests in `open/open.test.ts`: `geo.ts` (which map to show, the explored bitset, the road route by A*, chunk pixels), `markers.ts` (icon, colour and legend name per marker), `missions.ts`, `crafting.ts`, `status.ts`. The map ground is drawn from one cached canvas per 32-tile chunk (`mapdraw.ts`), rebuilt only for chunks the player's edits touch.

Menus open with M (map), C or I (items and crafting), B (build mode), V (weapon wheel) and the right stick click (map) through `open/keys.tsx`, a HUD-local listener like the "What now?" key, until the input layer (R2) binds them.

**Saves** (`player/saves.ts`): on the sim's `save` event the shell writes a `SaveGame` to local storage under `gen:save:<game id>` (`GamePlayerProps.gameId`, else a slug of the title), keeping the previous one as `:backup`, and adds a "Saved" toast when the write worked. A save whose `specHash` or `seed` differs from the running game is never loaded. Storage that is missing, blocked or full only means no saves. `HudProps.saves` gives the title screen Continue.

Dev page scenarios (`?state=ow_city`, `ow_offer`, `ow_drive`, `ow_race`, `ow_failed`, `ow_wheel`, `ow_map`, `ow_passed`, `ow_interior`, `ow_dusk`, `ow_craft`, `ow_items`, `ow_build`, `ow_sleep`, `ow_title`; `&game=city|survival`) run on hand-built worlds (`dev-ui/openWorld.ts`) and mock states (`dev-ui/openMocks.ts`) until the world generator and the open-world sim land. `dev-ui/flows.cjs` drives them.

## Gotchas

- `shots`, `player-check` and `dev-audio/render.mjs` launch headless Chromium through Playwright, which is not a dependency of this repo; it resolves from the machine's global `NODE_PATH`. Run only one at a time (memory). WebGL runs on SwiftShader there, so frame times are not representative of real devices.
- The renderer caps the device pixel ratio at 2.
- Everything the runtime draws comes from `ResolvedAssets`; anything missing draws a placeholder rather than blocking.
- `@gen/pipeline` and `@gen/assets` are dev dependencies used only by the harness (`dev/libraryResolve.ts`); library code in `src/` must not import them.
- A 3D renderer (`src/render3d`, three.js) is being built on another branch; see [docs/STATUS.md](../../docs/STATUS.md).
