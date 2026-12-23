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
| `src/ui/` | HUD, menus, dialogue, touch controls, six themes; the HUD kits in `src/ui/kits/` (docs/HUD.md) |
| `src/input/` | Keyboard and mouse, gamepad, touch stick, bindings |
| `src/audio/` | Sound effects (four kits, event mapping) and a generative music engine (twelve moods); no audio files |

Regional drawing details that keep what is seen and what the sim does in step:

- **Natural walls** (`render2d/terrain/walls.ts`, `naturalWallMask`): in an outdoor top-view area every solid cell is drawn as wall mass (planted, or shaded near a set piece) except a set piece's own footprint, so a tree-line cell next to a landmark or bridge never reads as grass the hero stops against.
- **Scenery over the hero** (`render2d/cover.ts`, #209): in a regional top-view area, planted boundary sprites, hedges and mid decor that sort in front of the player, a hostile on screen or a boss and cover a share of its drawn box ease to alpha 0.38 while they cover it and back after (a 2-tile bucket index, so only nearby sprites are tested; the first frame of an area is set outright). The player's ghost is shown only while something hides them, dark ink over bright cover and pale over dark, stronger behind wall strips (which are not faded). Harness `off=cover` switches it off. Proof: `scripts/cover-shots.mjs`, `docs/feedback/streams/b-visuals/cover/`.
- **No false loot** (`readsAsLoot` in `render2d/decorPlan.ts`, also used by `render3d/decor.ts`): container decor on walkable ground in a regional top-view area is left out, since it would look like a breakable that never breaks.
- **Room pieces** (`assets/slots.ts`, `slotEntry`): a `prop:<biome>:<category>:<place>` slot a bundle does not resolve draws its category's slot, so games built before room pieces look as they did.
- **Retired library files** (`assets/retired.ts`, `replaceRetiredFiles`): a stored game's asset entry whose `file` was overwritten in the library (today `character/chr_chef.webp`) is swapped for the full entry of the file that now holds the picture, so its stored frames match the file it loads. Applied once in `GamePlayer` (the dev harnesses call it before `renderer.init`); anything that calls `createRenderer2D`/`createRenderer3D` or `Hud` directly must call it too. Add a row only when a library file is overwritten in place.

## Commands

```bash
pnpm --filter @gen/runtime typecheck
pnpm vitest run packages/runtime
pnpm --filter @gen/runtime harness          # build the dev harness and serve it on http://localhost:5178
pnpm --filter @gen/runtime harness:watch    # rebuild on change (run serve separately)
pnpm --filter @gen/runtime exec tsx scripts/build-games.ts   # bundles for the harness from fixtures and the real library
pnpm --filter @gen/runtime shots            # screenshot harness scenes in headless Chromium
pnpm --filter @gen/runtime player-check     # exercise GamePlayer in headless Chromium
scripts/heavy.sh --browser node packages/runtime/scripts/controls-check.mjs --game all --out /tmp/controls   # rebinding end to end in the real player
scripts/heavy.sh --browser node packages/runtime/scripts/boss-hud-check.mjs --out /tmp/boss-hud       # #126: the classic HUD never covers the player in a boss fight
scripts/heavy.sh --browser node packages/runtime/scripts/hud-layout.mjs --out /tmp/hud-layout          # #141, #140: classic HUD text whole and boxes apart (dev page)
scripts/heavy.sh --browser node packages/runtime/scripts/hud-sheets.mjs --out /tmp/hud-sheets --sizes desktop,phone   # every kit side by side on each dev page scene
scripts/heavy.sh --browser node packages/runtime/scripts/hud-real.mjs --out /tmp/hud-real               # every kit on the real player: first person, chase camera, side view, top view
node packages/runtime/scripts/build-fonts.mjs   # the kits' typefaces as modules (after a change under fonts/)
node packages/runtime/dev-audio/render.mjs /tmp/audio   # offline audio render and loudness checks
node packages/runtime/dev-ui/build.mjs      # HUD dev page
```

The harness serves `dev/` and the repo's `library/` (at `/library/`), so it uses real art without a CDN.

## HUD kits (docs/HUD.md)

Every game wears one of seven kits (`src/ui/kits/`): `ghost`, `tactical`, `arcade`, `diegetic`, `storybook`, `pixel`, and `classic`, the first HUD. A kit decides where each element sits in four layouts (open world and 2D, keyboard and touch), the form each element takes, what stays hidden until it changes, the typefaces, the panel shape, the entry motion and the variant of each screen. `kitRuntime(spec, { touch, force })` reads `spec.meta.hud`, or chooses a kit from the stored spec with `hudOf` (`@gen/design`) when the field is absent; `?hud=<kit>` on the page forces one. `classic` renders through `ui/play/PlayHud.tsx` and `ui/open/OpenHud.tsx`; the others through `ui/kits/KitHud.tsx`, which places the kit's elements (`ui/kits/elements.tsx`) in its regions and reuses the notice, boss, wave, prompt and flesh components. The sections below describe the parts every kit shares; where they name a position, it is the classic kit's. The scripts that measure positions (`hud-layout.mjs`, `boss-hud-check.mjs`, `flesh-hud.mjs`, `dev-ui/flows*.cjs`) load the page with `hud=classic`.

## Player guidance in the HUD

A first-time player must always see the goal, the next step and which way to go. The sim writes the words (`QuestView.instruction` and `target`, `SimState.guide`, hints with control tokens); the HUD only places them:

- **Tracker** (`ui/play/Widgets.tsx`): each active quest's `instruction` (stage title only as a fallback), main quest first, with a progress bar for counts. A quest title wraps (two lines at `PLAIN_LIMITS.questTitle` in every theme, #141) instead of ending in an ellipsis; the lines under it move down. When the guide differs from the main stage, a highlighted **Next** line shows it with its reason.
- **Waypoint** (`ui/play/Waypoint.tsx`, geometry in `ui/waypoint.ts`): follows the guide's target, else the main quest's, through `HudProps.project`. A bobbing marker over an on-screen target; an edge arrow with label and rough distance for an off-screen one, slid clear of HUD widgets; faded near the player. Skipped without `project`. The shell (`player/controller.ts`) projects through whichever renderer is active. The marker over an on-screen target stands a little above the top of the sprite as drawn (`Renderer.drawnTop`, optional; `pinAnchorY`), not on its face; a renderer that does not report it keeps the older anchor, half the collider above the feet.
- **Goal**: `spec.text.goal` (falling back to the synopsis) on the title screen, on the briefing card shown when play starts ("Your goal" and "First"), in the pause menu and in **What now?** (`ui/screens/Help.tsx`: H or Tab, the left stick click on a pad (Back held in open worlds), the ? button), which pauses the game and lists the goal, next step, every objective and the controls for the device.
- **Cards** (`ui/notices.ts`): banners, objective changes and the briefing share one lane, so they queue rather than stack; the lane is held while a dialogue, shop or level-up panel is open, and while an open world's phone call is on screen (`cardsWait`, #140: the call card shares the top centre; a card waits behind it with its clock stopped). In open worlds the act banner is a card in that lane too, so it waits for the goal card; the hint lane is held while a card is up (`cardsHoldHints`); and the opening lesson waits until no card or hint is on screen (`teachingBusy`): one overlay teaches at a time.
- **One modal at a time** (`ui/screens/modal.ts`, `modalStack`): each mode shows at most one card of its own (title, intro, dialogue, shop, level-up, the down card, the end card, an open world's screens) and the pause menu or **What now?** sits on top; over a full-screen death or end card only the pause menu shows. The play page mounts no end card of its own.
- **Title and intro** (`ui/screens/TitleIntro.tsx`): a permadeath game says so on the title screen (`PERMADEATH_NOTE`; a game with run worlds, `RUNS_NOTE`).
- **Run worlds** (#220, `player/runs.ts`): in a game with `meta.runs`, "Play again" after a fall builds the next run world (`runSeed` of the play seed; the sim gets the same seed) and mounts the renderer of the kind in use again on it; a restart without a fall plays the same world. Regional games keep no browser save, so a page reload (and a shared link) starts at run 0. The intro pager pages through `introLines(spec)` (`ui/objectives.ts`): the intro without blank lines, repeats, or a line that restates the goal (one carrying at least 70% of the goal's content words), since the title and the goal card already show it.
- **Death screen** (`ui/deathText.ts`): the sim's heading (`SimState.deathTitle`: "You fell" for a real fall, "Knocked down" for anything else) over its death line (`SimState.deathText`: what knocked the player down, where, what to try and, in an open world, what it cost), else "Knocked down" and the game's lose text for older builds; the count under them is "Knocked down N times", never "falls" (#134).
- **End card** (`ui/screens/endStats.ts`, `endGate.ts`): only the numbers that fit the game played (no foes defeated or damage dealt in a game without fights, #134); "Play again" takes only a fresh press made after the card has been up 1.5 s and drawn ten times, judged by the keydown's own timestamp, so a key pressed for the last conversation never restarts (#154).
- **Weapon card and wheel** (`ui/open/ammo.ts`): rounds for a gun, "3 left" for a counted throwable, nothing about ammo for a weapon without an ammo item (#157).
- **Last foes** (`ui/play/WaveMarkers.tsx`): when `WAVE_MARK` or fewer enemies of a wave (`state.wave.ids`), or of a room the player is shut in (`SimState.sealFoes`), are left, each gets a pin on screen or an edge arrow off it, drawn like the waypoint.
- **Boss bar** (`ui/play/Widgets.tsx`, slot chosen by `bossSlot` in `ui/play/layout.ts`, #126): in side view, and on touch in any view, the boss bar and the bark caption head the top-centre column (`.gx-tc`) above the wave counter and the hint, and the centre banners start below that column; top view with keys or a pad keeps them in the bottom-centre slot. A locked side-view boss room is framed with its floor on the bottom edge (the 2D camera clamps to the room), so a bottom stack hid the player. `scripts/boss-hud-check.mjs` opens the real player on the study's Tick Tock Climb fight (`scripts/fixtures/study/`, spec and saved state from the 2026-12-14 study) and on top_lanternfox's boss, at 1280x800 and a phone held sideways (844x390, touch), stands the player at places across the room and checks from DOM rects and `__genPlayer.project` that no HUD box covers it, then puts the boss bar, a caption, a region banner, a hint, a wave counter and a timer up at once and checks that none of them, the tracker or the pause and help buttons intersect (`--games clockwork,lanternfox`, `--sizes desktop,phone`, `--samples 8`, `--out DIR`; one PASS or FAIL line per step, screenshots at device scale 1).
- **Tokens** (`ui/tokens.ts`, `ui/TokenText.tsx`): `{jump}`, `{interact}` and the other control tokens become the key, pad button or touch button for the device in use, and change with it. Unknown tokens show as plain words.

The HUD dev page (`node packages/runtime/dev-ui/build.mjs`, then open `packages/runtime/dev-ui/index.html`) has a scenario for each: `guide`, `marker`, `briefing`, `help`, `objective`, `dlgquest`, `hints`. `&qtitle=<text>` sets the main quest's title and `&synopsis=<text>` the synopsis. `scripts/hud-layout.mjs` measures the dev page in headless Chromium: with a title of `PLAIN_LIMITS.questTitle` characters (read from `@gen/verify`) in each of the six themes at 1280x720 and 844x390 (touch), no text in the tracker lies outside a box that clips it (an ellipsis or a line clamp fails) and each title ends above its instruction (`--only tracker`, `--themes`, `--sizes`, `--out DIR`; one PASS or FAIL line per step). `--only title` puts a synopsis near the spec's 400-character limit on the title screen (shown whole, never cut; short screens leave it out). `--only open` (#140) opens `?state=ow_busy` (a phone call, an "Objective complete" card and a region banner waiting, three toasts, the collectible chip and a NEXT panel with a long "Then" line) and `?state=ow_inside` (inside the "Velvet Room"), at 1280x720 and 844x390 (touch), fails on any two HUD boxes that intersect or any text cut, hangs up the call and checks the queued cards one at a time. `ui/wrap.test.ts` pins the rules that keep these lines whole. `node packages/runtime/dev-ui/flows.cjs` drives them with keyboard, a fake gamepad and touch; `dev-ui/shoot.cjs` takes screenshots.

## Pause, Controls (docs/feedback/streams/d-controls.md)

When the shell passes `HudProps.controls` (a `ControlsChoice`), the pause menu gains a **Controls** button (`data-gx-controls-open`); without it the pause menu is unchanged. The button opens `ui/screens/Controls.tsx`:

- Tabs for Keyboard and mouse, Controller and Touch (`data-gx-ctl-tab`), opening on the device in use. The rows are the action table's actions of the game's kind (`controlRows` in `ui/controlsEdit.ts`), grouped Move, Actions, Menus, Camera, Driving, Building, with their inputs as key caps or pad buttons. Rows a game cannot use are left out where that is cheap to know (`usedActions`: classic buttons by the HUD's button mask and the spec; open worlds without vehicles, blocks or an arsenal). Derived rows (Accelerate, Brake, Steer) are read-only and say which action they follow; Get out, Handbrake, Horn, Place a block and Mine are editable rows of their own; a pad's stick, Start and Back rows are read-only.
- **Change** (`data-gx-ctl-change`) and **+** (`data-gx-ctl-add`, a second or third key) start `controls.capture(device)`: the row shows "Press a key" (`data-gx-ctl-capture` on the panel), the press is placed with `assignInput`, and the status line (`data-gx-ctl-status`, `ok` or `bad`) says what moved ("Jump is now E. Talk and use moved to Space."). Escape (Start on a pad) stops. **x** (`data-gx-ctl-remove="action:input"`) takes a key off. An edit with issues changes nothing and shows the first issue's message. After a rebind, a removed key or a preset the status line offers **Undo** (`data-gx-ctl-undo`), which puts the player's controls back as they were before that one change (`undoFor`, `undoEdit` in `ui/controlsEdit.ts`); it goes away on the next change.
- Presets of the device (`data-gx-ctl-preset`, the matching one pressed), **Reset to this game's controls** (`data-gx-ctl-reset`, `set({})`), the Touch tab's stick side (`data-gx-ctl-stick`) and button size (`data-gx-ctl-size`), and for the game's creator (`controls.saveAsGame`) **Save as this game's controls** (`data-gx-ctl-save`, `busy` while saving; the answer in `data-gx-ctl-saved`). **Back** is `data-gx-ctl-back`.
- The screen edits the merged set (game, then player) with the `@gen/spec` helpers and hands `set` the player's layer that reproduces it on top of the game's (`playerLayer`).

Touch options: `TouchControls.tsx` and `open/OpenTouch.tsx` read `controls.resolved().touch` (`useTouchOptions`). With the stick on the right the move stick zone and the button cluster swap sides (twin-stick games swap the two sticks; the build layout's tap-to-target layer moves with the buttons); small and large scale the button slots and the buttons by 0.85 and 1.2 (`touchPlace.ts`, so spacing keeps its proportions). Left and medium give the old inline styles exactly.

Large touch buttons grow only as far as the screen has room (`touchFitSize`, a font size on each button): the widest cluster (`TOUCH_REACH_EM`) stays inside the safe area, and without a twin-stick aim stick under the buttons it keeps clear of the move stick's resting spot, never shrinking below medium for that. On a 320 px phone held upright large buttons come out about medium-sized; in landscape they are full size.

Tests: `ui/controlsEdit.test.ts`, `ui/touchPlace.test.ts`, `ui/screens/controls.test.ts`, against the in-memory `ControlsChoice` in `dev-ui/controlsMock.ts`. On the HUD dev page add `&controls=1` (or `&controls=creator`) and open the pause menu (`?state=pause&controls=1`).

## Open-world HUD and saves (U1)

Games with `spec.open` (docs/OPENWORLD.md) get an extra layer, all in `src/ui/open/`; a game without `state.open` renders exactly the HUD above. Every word about what to do still comes from the sim (`QuestView.instruction`, `fails`, `timeLeft`, `MissionOfferView`, `OpenView.failed.why`); the HUD places it.

| Piece | File | What it shows |
|---|---|---|
| Mission panel | `OpenHud.tsx` | Replaces the tracker: one active mission with its kind, title, step, the engine instruction, a timer (red under 15 s), race checkpoints or counts, its fail conditions, and the guide's **Next** line when something is in the way. With no mission, the next step and a pointer to the map. |
| Minimap cluster | `OpenHud.tsx`, `Minimap.tsx` | Circular minimap (turns with `HudProps.view().yaw`, zooms out with speed), the district, the route chip (target and distance, the same straight-line distance as the on-screen marker), wanted stars with the escape fill and what to do, clock with the dusk warning, money with a rising +n, Map / Items or Crafting / Build / Weapons buttons. Bottom-left; top-left on touch. |
| Gauges | `OpenHud.tsx` | Vehicle (speed, condition), current weapon (magazine, spare, reload ring; tap for the wheel), the build bar (block hotbar, and the reason when the ghost is red). |
| Offer, failed, sleep | `MissionCards.tsx` | Mode `offer`: kind, giver, description, the first step and where, the reward, the time limit (`timeText`: which step is timed and for how long, "from when you step outside" when the card is shown indoors) and what fails it, Accept / Not now. **What now?** offers Abandon for a running mission (`AbandonMission`), not only the failed card. Mode `failed`: why, Retry (from the step's start) and Abandon, each explained. Mode `sleep`. |
| Map | `MapScreen.tsx` | Menu `map`: drag, wheel or pinch to zoom, click or tap to set a waypoint; a list of the next step, missions on offer (with kind and district) and places found, which centres the map on focus and sets the waypoint on choose; legend; fog over unexplored chunks. |
| Items and crafting | `BagScreen.tsx` | Menus `inventory` and `craft`: item grid with counts and a Place button for blocks; recipes by station (by hand, stations in reach, the rest), ready first, with "You need 2 more Stone" or "Needs a Furnace nearby", Make 1 / Make 5. |
| Weapon wheel | `WeaponWheel.tsx` | Menu `weapons`. |
| Title | `Title.tsx` | Continue (where and when it was saved) and New game, which asks first. |
| Notices | `status.ts` | Mission passed (with the reward), checkpoints, discoveries, crafted items, weapon pickups, night and dawn, through the existing lanes. |

Pure helpers have tests in `open/open.test.ts`: `geo.ts` (which map to show, the explored bitset, the road route by A*, chunk pixels), `markers.ts` (icon, colour and legend name per marker), `missions.ts`, `crafting.ts`, `status.ts`. The map ground is drawn from one cached canvas per 32-tile chunk (`mapdraw.ts`), rebuilt only for chunks the player's edits touch.

Controls come from the input layer ("Open worlds" below): it turns the map, crafting, bag and build keys into UI commands, and the HUD names them with `controlLabel(action, kind, view, input.profile)` (glyphs, hint tokens such as `{map}`, `{reload}`, `{build}` in open-world games, and the What now? list from `openControlGroups`). The HUD itself only opens the weapon wheel when Next is held (V or RB, `open/keys.tsx`). On touch it draws the input layer's `touchLayout` (`open/OpenTouch.tsx`: the foot layout's extras, the drive layout with Brake, Drift, Get out and Horn, the build layout with Place, Mine and tap-to-target) and its top row beside the minimap.

**Saves** (`player/saves.ts`): on the sim's `save` event the shell writes a `SaveGame` to local storage under `gen:save:<game id>` (`GamePlayerProps.gameId`, else a slug of the title), keeping the previous one as `:backup`, and adds a "Saved" toast when the write worked. A save whose `specHash` or `seed` differs from the running game is never loaded. Storage that is missing, blocked or full only means no saves. `HudProps.saves` gives the title screen Continue.

Dev page scenarios (`?state=ow_city`, `ow_offer`, `ow_drive`, `ow_race`, `ow_failed`, `ow_wheel`, `ow_map`, `ow_passed`, `ow_interior`, `ow_dusk`, `ow_craft`, `ow_items`, `ow_build`, `ow_sleep`, `ow_title`, and for #140 `ow_busy` and `ow_inside`; `&game=city|survival`) run on hand-built worlds (`dev-ui/openWorld.ts`) and mock states (`dev-ui/openMocks.ts`), reading input through `readFrame` as the shell does. `node packages/runtime/dev-ui/flows-open.cjs` drives them by keyboard, gamepad and touch. `open/live.test.ts` runs the HUD on the real sim core (S1) and its test world.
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
| Special (thrown) | L, middle mouse | Y (unless Y is a prompt choice) | Special button |
| Sprint, dodge | Shift, Space | B | Dash button |
| Talk, use, get in and out | E | A | Context button; the prompt's first line; Get out while driving |
| Second choice at a prompt | T | X while the prompt shows one on foot (else Attack) | Tap the line |
| Third choice at a prompt | U | Y while the prompt shows one on foot (else Special) | Tap the line |
| Jump, climb, zip line, drop, vault (games with exploration) | G; Space while the prompt offers it | B while the prompt offers it | Jump button; the prompt's line |
| Sneak, on and off (with the `sneak` ability) | Q | Left stick click | Sneak button |
| Change the camera (3D) | Y | Right stick click on foot | View (top row) |
| Quick item | F | D-pad down | Item button |
| Reload | R | D-pad left | Reload button |
| Next / previous weapon (or block in build mode) | Wheel down / up, V | RB / LB | Swap (foot), Next / Prev (build) |
| Weapon wheel | Hold V | Hold RB | |
| Pick weapon or block | 1 to 9 | | |
| Map | M | Back (View), tapped | Map (top row) |
| Crafting, or bag without recipes | C | D-pad up | Craft / Bag (top row) |
| Bag | I | | |
| Build mode on and off | B | D-pad right | Build / Done |
| Build target | Mouse | Cell in front | Tap the cell |
| Accelerate | W | RT (or push the stick) | Push the steering stick |
| Brake, reverse | S | LT | Brake button (hold) |
| Steer | A, D | Left stick | Steering stick (point where to go) |
| Handbrake | Shift, Space (the same keys as Dash, so a tip may name either) | B | Drift button |
| Horn | G | Right stick click | Horn button |
| Turn the 3D camera | Z, X | Right stick (when it does not aim) | |
| Pause | Esc, P | Start | Pause |
| What now? | H (Tab stays with the HUD) | Back held (left stick click in regional games) | ? |

The horn rides on the `Jump` bit. On foot `readFrame` keeps Jump only in games with exploration (`spec.open.explore`), where it climbs, jumps across roofs, rides zip lines, drops and vaults; elsewhere it clears it.

**One prompt stack (G2).** Every system's "what you can do here" (the core's interact target, the explore prompt, the wild prompt, the nearby acts, the city's buy, start and stop) is one ordered list, `promptStack` (`src/input/prompts.ts`), which the input layer and the HUD (`ui/open/flesh/PromptStack.tsx`) both read, so each control has at most one owner and the screen shows which: Interact goes to the first claim in the order the sim serves a press, Jump to the explore prompt, and the next two lines to the second and third choices (T and U; X and Y on a pad, which keep Attack and Special when no choice is shown and while driving). Further lines are buttons only. `readFrame` hands the stack's context (`jump`, `padOptions`) to the input core with `setPromptContext` every tick. Touch layouts are data (`src/input/touch.ts`: foot, drive and build, with slot positions, bits, drive controls and intents); the HUD draws them through `GameInput.touch` (`tap`, `drive`, `intent` are new). The controls list for "What now?" is `openControlGroups` (`src/input/reference.ts`), grouped On foot, Driving, Building, Menus, current situation first; glyphs and hint tokens for the new actions come from `controlLabel(action, kind, view, input.profile)`.

### Controls a player can change (docs/feedback/streams/d-controls.md)

Bindings are data. `@gen/spec` controls.ts holds the action table and the defaults of each
kind (side, top, open); `input/compiled.ts` `compileBindings(resolved)` turns the bindings in
force into the tables `InputCore` and `readPads` act on. Compiling the defaults gives the old
static tables exactly (`compiled.test.ts`), so a game without `spec.controls` plays as before.
The shared inputs come from the data too: a key or pad button bound to Jump and Dash is Dash,
and Jump while the prompt offers a jump; a pad button bound to a prompt choice and Attack or
Special is the choice while the prompt shows it. Escape, Tab, Enter, the number keys, the
wheel, Start, Back and the pedals are fixed.

Situations (design review 15): an open world compiles one button map per situation, on foot,
in a vehicle and in build mode (`CompiledBindings.situations`), from the actions live there
(`ControlAction.contexts` in `@gen/spec`). Get out, Handbrake, Horn, Place a block and Mine
are rows of their own on both devices, on the keys they had (E and A; Shift, Space and B; G
and the right stick click; J, the left mouse button, X and RT; K, the right mouse button and
LT), and give the sim the buttons it reads there (Interact, Dash, Jump, Attack, Secondary).
Accelerate, Brake and the steering still follow the move keys (the pad's triggers and stick).
`readFrame` sets `setDriving` and `setBuilding` from the state each tick; on a change every
held key, mouse button and pad button gives the new map's button, and one whose button
changed does nothing until it is pressed again (a key that means the same, such as Shift from
a sprint into the handbrake, keeps its hold). In a vehicle the triggers are never buttons. At
the defaults the three maps give exactly the buttons of before (`compiled.test.ts`); the
situation tests are `situations.test.ts`.

- `GameInput.bindings` / `setBindings(resolved | null)` / `capture(device, fn)`: the
  rebinding screen gets the next key, mouse button (only on the game surface, never on HUD
  UI) or fresh pad button as an input string; Escape or Start cancels with null.
- `input/inForce.ts`: the bindings in force for the labels (module state, set by the player
  shell). `controlLabel` returns the old labels for actions at their default and derives the
  rest from what is bound (Accelerate from Move up; Handbrake, Horn, Get out, Place and Mine
  from their own bindings). The weapon-wheel hold and the "What now?" keys follow `next` and `help`.
- `player/controls.ts` `PlayerControls`: the game's layer (`spec.controls`, fitted) and the
  player's (localStorage `gx.controls:<saveKey>`, fitted on load against the game's; the
  player's clashing entries are dropped, never the game's). It implements `ControlsChoice`
  (`HudProps.controls`); `saveAsGame` exists only with `GamePlayerProps.onSaveControls`.
  `PlayerController.controlsSummary()` says which actions were rebound, without keys.

### Audio

Every open-world event has a sound (`src/audio/sfx/openSounds.ts`, mapping in `sfx/mapping.ts`): vehicle enter, exit, wreck, horn, siren on and off, skid; crashes by speed; wanted up and down; crimes; gunshots for guns with ammo (enemy guns too in arsenal games), automatic and spray guns, weapon switch, reload, reloaded, empty; cash in and out; reputation; mission offer, start, pass, fail, retry; race gates and finish; dawn, day, dusk and night; discoveries; saves; mining hits, breaks and placing by block material (`sfx/materials.ts`); crafting; pickups of tools, blocks, materials, ammo, keys and blueprints. Continuous sounds follow state (`src/audio/open/loops.ts`): the engine of the vehicle driven (through the gears, voiced per vehicle kind), the nearest siren panned and faded by distance, crickets outdoors at night.

### 2D renderer

`src/render2d/open/` draws an area with `open`: chunk render textures (32 px per tile, 20 on low quality, at most 16 or 9 resident) for ground, roads with markings, sidewalks, water, cliffs, flat blocks and buildings (roof, south facade strip, cast shadow); trees, plants, stations, lamps and decor streamed per chunk as sorted sprites; vehicles from the `top` frame rotated by heading or a drawn top-down fallback in the look's paint; night from `clock.sun` with lamps, lit windows and headlights. Library textures are used when a slot resolves (`terrain:<biome>:road|sidewalk|facade|roof`, `block:<id>`, `vehicle:<id>`); otherwise flat deliberate fallbacks. `open/mock.ts` is a hand-built world and state for tests and the harness:

```bash
pnpm --filter @gen/runtime exec tsx scripts/open2d-assets.ts      # resolve library art for the open fixtures
scripts/heavy.sh --browser node packages/runtime/scripts/open2d-shots.mjs --out /tmp/open2d
# the fleshed-out systems: flesh=1, plus sneak=1 or roof=1
scripts/heavy.sh --browser node packages/runtime/scripts/open2d-shots.mjs --out /tmp/open2d --q "city_flesh:game=open_saltmarrow&hour=12&flesh=1"
```

The systems of docs/FLESHOUT.md are drawn by `render2d/open/flesh2d/`, simply and cheaply (every shape built once, then moved, tinted and faded):

| What | How it reads in 2D |
|---|---|
| `EntityView.say`, `say` | A white bubble with the sim's line over the speaker (at most six, nearest first), fading in and out; above the overlay's lighting so it reads at night |
| Companions, `Flag.Ally`, `companion` | A green ring at the feet and a green chevron overhead; a red ring and red cross while a companion is down; a burst when one joins or gets up |
| `Flag.Tame`, `tame` | A pink collar ring and a heart overhead; a burst of pink stars when tamed |
| `open.stealth`, `stealth` | Sight cones on the ground from amber to red with each watcher's notice, "?" over a watcher that noticed, a pulsing "!" over one that spotted; a marker over a tail target (green, amber when too close or behind) |
| `Flag.Sneaking` | The body dimmed and crouched |
| `Flag.Raised`, `climb` | Roofs are painted flat, so a raised body stays on its roof with a small lift, a larger body and a drop shadow to the south-east instead of being drawn its height up the screen; dust and a ring on a climb up or down, a pale streak on a zip, a scuff on a vault |
| `open.event`, `world_event` | A pulsing blue ring and a "!" marker where the street event is |
| `building` | A warm flash of light at the door on entering or leaving |
| `block` | Chips in the block's colour and a crack over the tile that deepens with progress (hit); debris, dust and a small shake (mined); a puff (placed) |
| `needs.crops`, `grown` | Each crop on tilled soil with stalks by stage (shoots, green heads, gold heads when ripe); a sparkle when grown |
| `needs.fishing`, `fish` | A line from the player to a bobber that turns red and dips on a bite, with a splash; a burst of droplets and stars on a catch |
| `race`, `secret` | A gold ring burst at the gate; a glint burst and a light where the secret was |

`plan.ts` (what to draw for a state), `events.ts` (the effects of an event, through the shared `render2d/fx.ts` emitters) and `look.ts` (the top-view look of raised and sneaking bodies, applied by `render2d/entities.ts`) are pure and unit-tested; `layer.ts` draws them. The open scene gets the effects, the HUD overlay and the frame's events from `Renderer2D`. Interiors are separate areas without the layer. `flesh2d/mock.ts` adds one of everything to the mock state; proofs are in `docs/feedback/streams/b-visuals/open2d/`.

#### Vehicle damage and wrecks in 2D

Vehicles in the fallback go through the same stages as in 3D (`@gen/spec` `damageStage`; the rates are `render3d/open/wreckPlan.ts`'s `stageFx`, which `render2d/open/wreck2d.ts` re-exports, so the two renderers cannot drift):

| stage | 2D look |
|---|---|
| dented | the paint dulls; light grey wisps from the engine end (the front) |
| smoking | dark smoke (never black), sparks, at most a small flicker |
| burning (`Flag.Wrecking`) | the body charred in place in its heading, large flames over it, dark smoke, a flickering fire light, lamps off |
| wreck (`Flag.Wrecked` or anim `dead`) | the charred body a little shrunken in the same heading, thin smoke dying over 20 s, lamps off, a scorch mark under it; on `destruct` "gone" it fades out over a second |

The burnt body's art (`wreckArt2d`, pure): `vehicle:<id>#wreck` with a `top` frame, else the class wreck `vehicle:_wreck_<class>` with a `top` frame, else the vehicle's own `top` frame charred by `assets/derive.ts` (`CharCache`), and a single three-quarter picture only for a vehicle with no top art at all (else its drawn stand-in, charred). The heading never changes at a state change. The blast (`vehfx.ts`, on `destruct` "wreck" or an `explosion` from a vehicle, whichever comes first, once; `Fx.claimExplosion` keeps the generic burst off it): flash, the `fx:explosion` flipbook or a layered fireball, shock rings, sparks, 6 to 10 debris pieces that fly out and stop (`fx:debris_metal` frames when resolved), a smoke column, a light, shake and a scorch mark. `crash` throws sparks off the surface hit and dust, scaled by speed; a `vehicle` skid leaves tyre smoke and two dark marks. Scorch and skid marks are a pooled decal layer under the entities (scorch: 24, 12 at low quality, full for 60 s then a 20 s fade; `fx:scorch` frames when resolved, else a mark drawn in code). Effects spawn on time and only the nearest four vehicles get full fire and smoke. Painted fire and smoke (`DRAWN_FX.open`): with `fx:fire` a burning vehicle carries 3 to 6 looping flames along its body by its length (one fewer at low quality), smoking one small flicker, a fresh husk embers that die out over four seconds (`flamePlan` in `render3d/open/wreckPlan.ts`, shared with 3D), upright on the screen, added over the body, each on its own phase with a slight wobble, with a quarter of the procedural flames kept as embers; with `fx:smoke` each stage puff plays its six frames once while it drifts up the screen, tinted by multiply (`smokeArtTint`: the light grey sheet times the tint gives the stage's colour), pooled (160, 72 at low quality). Without the slots the procedural flames and puffs draw as before (harness `fireart=none`).

```bash
# harness: stage=intact|dented|smoking|burning|wreck|all, blast=<frames before the shot>, crash=1, wreckart=derived
pnpm --filter @gen/runtime exec tsx scripts/open2d-assets.ts   # bundle with the state slots (class wrecks, fx:*)
node packages/runtime/scripts/open2d-shots.mjs --q "wreck:game=open_saltmarrow&at=40,63&stage=wreck&frames=150"
```

Proofs: `docs/feedback/streams/b-visuals/open2d/veh_*.webp`.

## Open worlds in 3D (`src/render3d/open/`)

`Renderer3D` hands an area with `open` (docs/OPENWORLD.md) to `OpenWorld3D`; every other area renders exactly as before.

| Module | Does |
|---|---|
| `OpenWorld3D.ts` | Orchestrates: streaming, day and night, vehicles, pedestrians, edits, lamps, cutaway, POI fronts, build ghost |
| `streamer.ts` | Chunks within the draw radius (96 tiles high, 64 low), nearest first, one build per frame in a 3 ms slice, released beyond radius plus a chunk (keeps about 40) |
| `chunk.ts` | One chunk's geometry as arrays (its culling box covers the buildings that reach into neighbouring chunks, whose ground leaves their tiles to them): smooth ground with elevation, water beds and surfaces, cliffs, buildings (plinth, storeys, cornice, parapet and roof boxes, or a hipped roof on low buildings outside the city centre, `roofRise`; a floor inside for the cutaway), block cubes, lane paint and zebra crossings. One draw for the opaque part, one for water |
| `heights.ts` | Ground height on tile corners from `OpenArea.elev`; entities, shadows, particles and telegraphs stand on it |
| `layers.ts`, `fallbackArt.ts` | Every surface in one texture array (256 px high, 128 low). Procedural asphalt, pavers, paint, facades with a window grid, roofs, rock and block faces until art loads; art replaces a layer only when its roles name the part. Library facades fill a whole layer once (two tiles of wall, so 128 px per tile on high, 64 on low) and the shader repeats them |
| `glass.ts` | Where a library facade's windows are, found once when the art loads (wall colour by median, cells far from it, curtain walls inverted, majority filter, implausible shares rejected) and written into the layer's alpha; facades without windows (sheds, siding the detector cannot separate) never light; punched glass also carries its window's id (`windowIds`: cells within two of each other are one window, across the image's edge too) |
| `windowCell.ts` | Which lit-window decision a facade pixel belongs to: the window glass.ts found, read unfiltered (`texelFetch`) at the u the colour was sampled at, per copy of the art and storey. `litCell` is the TypeScript mirror of the shader's `winCell`; `windowCell.test.ts` checks one-window, two-window, edge-cut and round art |
| `worldMaterial.ts` | Lambert patched for the texture array (both faces), decal cut-out, glowing blocks, the see-through hole in buildings in front of the player. Night windows by facade kind (`glass.ts` alpha): punched windows one decision per window the art draws, per storey (`windowCell.ts`; per bay of one tile before, which split the street art's single centred window in two); towers (seven storeys or more, facade kind 1.4) dark glass with a few whole floors lit, split into panes, and a faint sheen on the rest; art with no glass found lights a window rhythm of its own on homes and shops (facade kind 1.25, `litWithoutGlass` in `chunk.ts`) and stays dark on works, sheds and the harbour. The cutaway: walls discarded above the cut, a pale cap along the cut edge, darker inner faces, a plank floor shaded toward the walls. Water: depth from the shore distance the chunk writes into `aUvw.x` (shallow, lighter and see-through by the bank with lapping foam; deep and dark four tiles out), ripples, drifting streaks, fresnel and glint |
| `cutaway.ts` | Buildings between the camera and the player (segments from feet, head and both sides to the camera against each building's box) drop to a low rim and grow back when the view clears; the start heading is the clearest of eight, preferring to look at the building the player starts beside |
| `crowd.ts` | `DynCards`: moving cards in per-texture instanced batches refilled each frame; `Peds3` draws pedestrians with it (walk cycle, facing, hurt flash by tint, shadow). Vehicles with directional art use the same batches, so a crowd costs one draw per look |
| `poiFronts.ts` | A POI that is a building wears its set piece (`landmark:<id>`, else `poi:<kind>:<biome>`) flat on the wall with the door, lit a little at night, and opens with the see-through hole when it stands between the camera and the player; POIs in the open keep their card (at most 4.2 tiles tall) |
| `gates.ts`, `gatePlan.ts` | Locked crossings (`planGates`: gate doors from `spawns`, a lifting bridge when the door sits over a channel; seal walls as connected seal blocks). A raised bridge draws two striped leaves up, open water between quays in its gap (`ChunkEnv.gap`) and red lamps blinking on its posts; every locked crossing has a padlock beacon 4.2 tiles up, drawn over buildings so it shows from a distance, and a pulsing light on the ground. Open (door entity open, its flag set, or three seal tiles broken) the leaves come down, the gap is road again and the beacon goes out. The HUD marks the same crossings on the minimap and map (`ui/open/locks.ts`, icon `locked`) |
| `daynight.ts`, `sky.ts` | `state.open.clock.hour` to sky, sun and moon, fog, hemisphere and key light, street lamps, windows and headlights |
| `vehicles.ts`, `vehicleModel.ts` | Directional billboards (5 drawn frames, 3 mirrored, chosen from heading against camera yaw) when `vehicle:<id>` has `frames.dir`; otherwise low-poly models in the vehicle's colour with glass, wheels, lights and siren bars. Light pools, siren flashes, and damage by stage (below) |
| `wreckPlan.ts`, `decals.ts`, `fxArt.ts` | Vehicle destruction (docs/feedback/streams/b-visuals.md): the stage from `damageStage` (`vehicleStage`), what each stage emits (`stageFx`: dented light grey smoke from the engine end, darkening as hp falls; smoking dark smoke, sparks, a small flicker; burning the body charred in place, large flames, a smoke column, a flickering light and halo, the ground darkening; wreck the charred, crumpled husk, thin smoke dying over 20 s, no lights), emitted on time and in full for the nearest four vehicles; the burnt body's art (`wreckArt`: `vehicle:<id>#wreck`, else `vehicle:_wreck_<class>` with five views, else the vehicle's own frames charred in the browser by `assets/derive.ts`, a single-view wreck only for a vehicle without directional art, else the model charred and squashed), so the heading never changes; scorch marks (24, 12 on low quality, full for 60 s then a 20 s fade, one draw); painted `fx:explosion` flipbooks and `fx:debris_metal` chunks when the bundle has them; painted `fx:fire` flames standing on a burning body (3 to 6 by its length, a flicker when smoking, embers on a fresh husk; `flamePlan`) and `fx:smoke` puffs that play once while they rise, tinted by multiply (`smokeArtTint`) and fading at the lens in first person, in two instanced draws (`flipSprites.ts`: flames bright-blended and upright, turning only about the vertical axis; smoke alpha-blended); the procedural flames and puffs stand in without the art. A husk the sim removes sinks away. The blast is `render3d/fx.ts` `vehicleBlast` (flash of a frame or two, fireball, shock ring, 6 to 10 chunks with one bounce, a smoke column a few frames later, a light, shake by camera, a scorch mark; constants in `BLAST`), chosen when an explosion's `source` or a `destruct` "wreck" names a vehicle, or a burning one stood there; other explosions get the fuller generic `explosion` |
| `glows.ts` | One instanced additive batch for lamp halos, headlights and ground light pools |
| `orbitCam.ts` | Orbit camera: pitch 50 on foot, 40 driving, trails the vehicle heading, pulls back with speed, stays 2.5 tiles above the ground behind it; `Renderer.view().yaw` reports it; `turnCamera(rate)` takes the held input (-1..1, 2.2 rad/s), `turnCameraBy(rad)` a drag |
| `build.ts` | Ghost block at `BuildView` (green or red), crack shells on mined blocks that shake on each hit, a progress ring above the block (never hidden by it) and chips from each hit |
| `rig.ts` | F1 `CameraRig` (extends the orbit camera): `overhead` is the orbit camera unchanged; `chase` stands behind the right shoulder on foot and high behind the vehicle driving, its boom sampled every quarter tile against buildings, blocks, rocks and the ground (`blocked`) and stopped `CAMERA.wallGap` short; `first` sits at `CAMERA.eye` on foot or in the seat. Mouse, stick and drag look (`lookBy`, `setLookRate`), pitch limits from `CAMERA.pitch`, a vehicle camera that swings back behind the heading `CAMERA.recentre` seconds after the last look, a walk bob in first person, and a `CAMERA.blend` blend on a change of mode or getting in or out |

Art (docs/ASSETS.md, "Open-world art"): directional sheets are scaled by their shared frame scale with `tiles` as the vehicle's length; wrecks draw as `wreckPlan.wreckArt` says (painted wreck art is darkened while the fire is fresh); square facade art (one storey per tile) is repeated every two tiles of wall and lights its windows on its glass mask; `marking` strips tile along the centre lines; stations are cubes until their prop loads, then cards; street lights take the lamp from a light slot's pool (signs, clocks and vending machines stand in for one light in seven). `OpenWorld3D.artReady` resolves when that art has loaded.

On-screen extent of the orbit camera (`scripts/view-extent.ts`, ground at the focus height, farthest visible ground point from the player): on foot 27 tiles at 16:9, 31 on a phone held sideways (19.5:9), 28 upright (9:19.5, where the camera pulls back); driving at 22 tiles per second 68, 76 and 63. It turns with the camera, so anything that must happen off screen should use a radius, not a fixed box.

**Renderer choice and fallback** (`player/controller.ts`, `player/deps.ts`): open worlds draw in 3D unless WebGL2 is missing or the device reports under 2 GB (`chooseRenderer`), the host forces one (`GamePlayerProps.renderer`), or the player chose 2D in the pause menu (Graphics: 3D or 2D, remembered on the device as `gx.renderer`; `HudProps.graphics`). An automatic 3D choice is watched for its first 120 frames after ten of warm-up (`SlowFrameWatch`, frame-to-frame time): over 30 ms on average the shell switches to the 2D open-world renderer and shows one line, "3D was running slowly here, so the game switched to 2D", with Back to 3D. A switch keeps the sim, input, audio and HUD; only the canvas and renderer change, and the new renderer opens on the area the sim is in. A 3D renderer that fails to start plays in 2D the same way. The shell also follows an area change that came without its event (a loaded save, an injection).

**Cameras (F1)**: a 3D open world plays in one of `CAMERA_MODES`: `overhead` (below), `chase` or `first`. It starts in `spec.meta.camera` (absent means overhead) unless the player chose one for this game on this device (`gx.camera:<save key>`, per game, `player/camera.ts`); the pause menu has a Camera row beside Graphics (touch too) and Y cycles the modes. Movement held through a door (an area change) is ignored until it is let go (`input/camera.ts`), because the camera on the other side faces another way and the same key would walk the player back in. In chase and first person:

- **Look**: a click on the game captures the mouse (pointer lock; that click never attacks), Esc frees it, a menu or dialogue frees it and closing it takes it back; the right stick and Z and X look at `CAMERA.look` rates; on touch a drag on the right of the screen looks (the twin-stick right stick turns the view and fires). The right button is plain Secondary. Pitch belongs to the renderer only.
- **Input** (`input/camera.ts`): `InputFrame.look` is the camera heading (`lookHeading(yaw)`), movement is rotated by the yaw, stick and mouse aim are zeroed (the sim aims along `look` with a small assist cone), and `cursor` is the cell under the crosshair held between one tile and `BLOCKS.reach` along the look, so mining and building target what the player looks at. With the overhead camera nothing changes and `look` stays absent.
- **Drawing**: fog matched to the draw radius and the sky filling the view; entities, pedestrians and vehicles fade over `CAMERA.fadeBand` inside `OPEN_FAIR.view` with a dither (and their shadows with them); no cutaway and no tilt-shift; cards stay upright and pick a front, back or side frame from their heading against the camera (`facing.ts`), else a mirrored flip; telegraphs keep their ground decal and add an upright warning sign; the player is hidden in first person (the shadow stays), the own vehicle too. `worldToScreen` puts a point behind the camera far below the screen on its side (`project.ts`), so edge markers point the right way.
- **First person** (`viewmodel.ts`): low-poly hands (forearm, cuff, palm, four fingers and a thumb, curled round a grip or into a fist) and the held thing drawn in an overlay pass after the world with its own depth, so they never clip a wall. `heldKind` picks fists, a pistol, a long gun (rifle, shotgun, carbine and the like, by name), a bow, a sling stone, a bomb, a blade or a club, a pick, axe or shovel (the tool for the block last hit, else the best carried), the rod while a line is out, or the wheel; long guns, bows and big tools take both hands (`twoHanded`). Motion: a walk bob and sway with the speed, a melee or mining swing (also when the sprite starts an attack without an event), a kick and muzzle flash for shots, a dip when the held thing changes, hand over hand on a ladder and both hands up on a zip line (`actPose`, from the `climb` event and the player's height), a push on a vault, a food item raised to the mouth on `eat` (its library picture through `Renderer3D.handArt`), and the wheel turning with the steering. The hands are lit like the world with a floor so they read at night; a crosshair with a hit marker and a "Click to look around" line (`ui/camera/Crosshair.tsx`).
- **Roofs and climbing (D2)**: the rig follows the player's height above the ground (`rig.lift`, from the drawn entity's feet: a roof, a ladder, a zip line, a jump; 0 while driving) through `followLift` (close in first person, softer in chase, a snap on a teleport) and tilts the drawn view up a ladder and down a drop (`climbTilt`) unless the player just looked around. The cutaway, the lantern, the see-through hole and the overhead focus use the feet's height; a raised entity stands on the roof deck (`standOn`, `OpenWorld3D.deckAt`) with its shadow on the deck; a walkable roof is solid to the chase boom only below its deck and is never cut away from under the player.
- **Look feel (D2)**: one look move over `LOOK_SPIKE` radians (a browser's jump of the cursor as pointer lock starts or ends) is dropped; held look rates are per second and mouse moves are per pixel, so look is the same at any frame rate (`feel.test.ts`); the vehicle recentre eases in over `RECENTRE_EASE` seconds and turns at most `RECENTRE_MAX` radians a second (`recentreStep`).
- **Far plane**: chase and first person draw to just past the fog (`horizonFar`), the sky dome scaled inside it; markers far off are brought in along the line of sight (`flesh/view3.ts` `withinFar`).
- **Interiors**: walls at `ROOM_H` and a ceiling (`terrain.ts`, `TerrainOptions.room`), with a rig of their own whose chase boom stops short of walls and the ceiling; the yaw carries between the street and the room.

**Camera control in the shell** (overhead): Z and X (or the right stick when it does not aim) turn the camera at 2.2 rad/s; a right-button drag turns it by 0.0065 rad per pixel (the right button waits 110 ms or 6 px of sideways movement to tell a drag from Secondary, and a click still counts once). Movement and stick aim are rotated by `view().yaw`; the minimap turns by the same yaw. On touch the camera turns only by recentring behind the walk.

Dev harness and checks for open worlds:

```bash
npx tsx packages/runtime/scripts/build-open3d.ts      # bundles in dev/dist/open3d (real buildWorld when it makes open areas, else dev/openMock.ts)
scripts/heavy.sh --browser node packages/runtime/scripts/shots-open3d.mjs --out /tmp/open-shots   # screenshots and perf counters
scripts/heavy.sh --browser node packages/runtime/scripts/open-shell.mjs --game open_saltmarrow --seed 1 --out /tmp/shell   # the real shell: real world, sim and HUD
scripts/heavy.sh --browser node packages/runtime/scripts/motion-check.mjs --bundle heat-run.json --out /tmp/motion   # motion as the player sees it (below)
scripts/heavy.sh --browser node packages/runtime/scripts/motion-check.mjs --flow --out /tmp/motion-flow             # its short PASS/FAIL check
npx tsx packages/runtime/scripts/view-extent.ts                                                     # ground the camera shows per aspect
npx tsx packages/runtime/scripts/open-preview.ts /tmp/open-preview                                  # top-down PPM of the worlds
```

`--camera overhead|chase|first` sets the camera as the player's remembered choice (the shot names get the mode; survival adds a "mine" shot at the nearest block). `--flesh` on `build-open3d.ts` also writes `<game>_flesh.json` (every fleshing-out system on, `dev/flesh.ts`), and on `shots-open3d.mjs` shoots it (`flesh=1` and `camera=` in the harness query).

`scripts/flesh-shots.mjs` (D2) shoots the flesh variant on the real player page in all three cameras, the sim held still for each scene (`--game`, `--out`, `--modes overhead,chase,first`, `--only <scene,...>`, `--fakeart`, `--seed`, `--size`): the city start, a companion and a street event, the foot of a ladder, half way up, on the roof, riding a zip line and its end, a drop, the property and side-job signs, night, an interior from below and looking up, and an interior at night; the vale start, animals and night with a torch. It writes `<tag>_<scene>_<mode>.png` and `<tag>_report.json` with the renderer counters. `player.html?fakeart=1` maps each creature without art to a stand-in library sprite so the art path can be seen before real animal art resolves.

Open sky between floating islands (`spec.open.layout: "islands"` with a `sky_islands` district): a tile whose floor is `terrain:<biome>:sky` is water for the sim and the void for the eye (`src/assets/skyFloor.ts`). The 3D chunk draws nothing on it and hangs a rock underside from the land around it, thin decks with parapets on bridges (`render3d/open/skyVoid.ts`), with a cloud deck below (`skyClouds.ts`); the 2D painter draws sky with the island's rim and rock face (`render2d/open/paint.ts`); the map draws sky, not water. `scripts/heavy.sh --browser node packages/runtime/scripts/sky-check.mjs` (after building a `sky_probe` bundle, see `docs/feedback/streams/b-visuals/islands/README.md`) writes screenshots there and passes when the channel is not the water render's colour and the bridge stands out from it.

Door check (issue #132): `scripts/heavy.sh --browser node packages/runtime/scripts/doorway-check.mjs [--cameras overhead,chase] [--r2d] [--handin --tag after]` (page `dev/doorway.html`) drives the real sim and renderer like the play page's controller on Fog and Rye's study bundle, walks into a building and out again, and fails when the street is not drawn (non-black) within 2 frames of the exit or the room within 0.6 s of sim time of the entry; pictures and numbers in `docs/feedback/streams/b-visuals/interior-exit/`. The 3D renderer keeps an open world (parked, `render3d/open/park.ts`) while the player is inside one of its rooms.

Vehicle destruction shots: `scripts/heavy.sh --browser node packages/runtime/scripts/wreck-shots.mjs [--bundle <bundle.json>] [--art <git ref>] [--cameras overhead,chase,first] [--old] [--perf-only]` (page `dev/wreck.html`) puts a vehicle of the game's own beside the player on the real sim and drives it through intact, dented, smoking, burning, the blast (about 80 and 300 ms in) and the wreck, as WebP files in `docs/feedback/streams/b-visuals/open3d/`, then prints the cost at low quality with it burning. The sim cannot set a vehicle's health from outside, so the vehicle and its `destruct` and `explosion` events are added on the way to the renderer only; `--art` injects state art from a branch of the library by URL.

Harness query (`dev/harnessOpen.html`): `game=open_saltmarrow|open_sundered_vale`, `hour=`, `sweep=<hours per second>`, `drive=1`, `chase=1`, `build=1`, `yaw=<degrees>`, `quality=low`, `perf=<frames>`, `sim=1` (real sim instead of `dev/openState.ts`), `crowd=<n>` (n extra pedestrians and cars in the state the renderer draws, never the sim's, to measure the renderer at the sim's entity cap), `at=<x,y>` and `veh=<id>` (with `sim=1`: put the player there, in a vehicle). `nosky=1` turns every `terrain:<biome>:sky` floor back into a plain floor (open sky drawn as water, as before it existed; also on `dev/open2d.html`, which takes `bundle=<open3d bundle>` for a world of its own). `OPEN_SEED=<n> npx tsx scripts/build-open3d.ts` writes another seed's world as `<game>_s<n>`.

`scripts/motion-check.mjs` measures motion as the player sees it (docs/feedback/streams/c-mechanics/motion-after.md). It loads an open-world city game (`--game <fixture>` or `--bundle <file with spec and assets>`, art from the repo library) in the real shell, puts the player in a car on the longest clear straight road and, per camera (`--views chase,first,overhead,2d`), drives a scripted course with real key events: accelerate, cruise, a full-lock turn, straight, a slalom, a handbrake turn, brake. It runs in virtual time: once the car is placed the shell's requestAnimationFrame loop is stopped and its frame function is called with exact 1000/60 ms timestamps (and 1000/144 and 1000/50 for a straight run, `--rates`), and GL drawing is skipped except on captured frames, so the numbers do not depend on how slow software WebGL is. The in-page probe (`scripts/motion-probe.mjs`) records per frame the sim pose, the drawn pose and directional view (the vehicle cards added), the camera, and every sim step's input; `scripts/motion-metrics.mjs` (tested in `src/render3d/open/motionMetrics.test.ts`) turns that into heading jumps per second, position and camera jitter, repeated and skipped frames per display rate, camera lag, overshoot and smoothness, and input delay, written as `<out>/motion-<game>-<label>.json` and `.md` (`--raw` adds every frame record, `--strips DIR` a WebP of 12 slalom frames per camera). Traffic and walls differ a little from run to run (the scene is set up in real time before the clock is taken over); city streets are too narrow for the full-lock turn, so crashes are counted and the frames around them left out of the heading numbers. With `--flow` it runs `scripts/motion-flow.mjs` instead: about half a minute on open_saltmarrow (chase camera) and top_lanternfox (2D), one `PASS <step>: <value> (band lo..hi)` or `FAIL` line per step (acceleration shape, footbrake, repeated frames at 50 Hz, the drawn heading and directional views in a turn, the camera's largest step, lag and overshoot, a glance along a wall, a crash into a parked car with its shake, and walking start and stop in a top-view game), screenshots in `--out`, a non-zero exit when a step fails. What the renderers do about motion is in `src/render3d/open/smooth.ts` (MOTION).

`scripts/controls-check.mjs` proves rebinding in the real `<GamePlayer>` for `side_emberwake` and `open_saltmarrow` (`--game side_emberwake|open_saltmarrow|all`, `--out DIR`, `--only main,shipped,touch,pad,vehicle`, `--renderer 2d|3d|auto` for the open world, default 2d, `--phone WxH`: default 390x844 for the side-view game, 320x568 for the open world). It prints one PASS or FAIL line per step and exits non-zero on a FAIL: the default key works (side view Space jumps, seen as the player rising; open world M opens the map, `state.open.menu`); in Pause, Controls, Escape during a capture only stops the capture; Change and a new key (Z, N) rebind; the key that ends a capture triggers nothing else (H, P, an arrow, Space, Enter); the screen works by keyboard alone; the new key works and the old does not; the pause list (at once), "What now?" and token hints show the new key (the open world also rebinds Talk and use to O and reads the "how" line); a reload keeps it (`gx.controls:*`, `controlsSummary()`); a taken key swaps with no shared key left, and removing a needed action's last key is refused; Reset brings the default back. Side view also loads the game with its own controls (`player.html?controls=<JSON>`, dev page only: `spec.controls` jump on X), plays a player's change over it and resets to X; rebinds Jump on a stubbed controller (`navigator.getGamepads`) by capture. Step 0 checks the handle the study's harness reads: one `[data-gen-player]` element whose `__genPlayer` has `state`, `controls`, `controlsSummary()` and `saves`. The open world's step 11 (`vehicle`): in Pause, Controls, Get out, Handbrake and Horn are editable rows on E, Shift and Space, and G, Accelerate and Brake read-only (Building rows only in a game with blocks); Get out rebound to O is stored and shown while Talk and use keeps E; Undo puts it back and goes away on the next change; then the player is put beside a stopped vehicle (`sim.inject`), gets in with E, and in the vehicle E does not get out and O does. Both games set the touch stick right and large buttons on a touch phone held upright (side view 390x844, the open world 320x568) and check the buttons stay on screen, apart and off the stick's resting spot (compared with the default layout). A full `--game all` run takes about ten minutes when the machine is quiet.

`scripts/open-shell.mjs` mounts the real `<GamePlayer>` (`dev/player.html?bundle=../open3d/<game>&seed=<n>&renderer=3d`) and plays it by keyboard: the start, a check that "up" walks away from the camera at four headings, a minute of walking to the guide's target steered by turning the camera, dusk and night, driving along a road and at night (city), an interior entered through its door. With `--beats` it plays the first ten minutes of docs/OPENWORLD.md instead (`scripts/open-beats.mjs`): the title and intro, walking to the giver along the road route, the offer card and accepting, then for the city the target, getting into the van, the wanted stars and pursuit (driving by W, A, D and S along the road graph), losing the stars, delivering, the map; for the vale chopping the guided tree (a tap of the attack key per swing), crafting, build mode green and red, torches, the dusk warning, night and sleeping in a placed bed, the map; then night where the player stands (and downtown and the suburbs in the city), and every locked crossing near and from 22 tiles. Each beat is recorded in the report as reached or not with what the state showed. `--touch` with a phone size (`--size 390x844` or `844x390`) emulates touch and switches the HUD to its touch layout. It waits on sim ticks and renderer counters, never the clock, and writes `<game>_s<seed>_report.json` with the counters at each shot. `renderer=auto` shows the slow-frame fallback (software GL is always slow).

## Presentation coverage (`src/presentation/`)

`coverage.ts` is a table with one row per thing the sim can do that a player should see or hear: every `SimEvent` kind (one row per value of its `state`, `fx`, `phase`, `result` or `stage`), every `Flag` bit, every `Anim` value (per entity kind where it matters) and every row of `VISUAL_STATES`, with a cell for each presenter (`r2d`, `r3d`, `open3d`, `open2d`, `audio`, `hud`). A cell is a probe (`probes.ts` feeds the row's sample into the real effect handler, sound mapper or notice queue with a recording sink), a source check (a handling site in a named file), a waiver with its reason, or a known gap. `coverage.test.ts` reads the contract from the text of `packages/spec/src/sim.ts`, so a new event kind, value, flag or anim fails it until it has a row; rows marked `planned` wait for their contract change. Gaps are reported, and fail with `PRESENTATION_STRICT=1` (or the constant in `coverage.ts`). `pnpm --filter @gen/runtime exec tsx scripts/presentation-report.ts` prints the table; its output is kept in `docs/feedback/streams/b-visuals/coverage-report.md`.

## Play telemetry (`src/telemetry/`)

Anonymous play data for improving future games (docs/feedback/streams/h-telemetry.md). The
recorder that turns sim state and events into batches is pure and lives in `@gen/telemetry`;
this folder is only the browser shell around it.

- **Props.** `GamePlayerProps.telemetry = { endpoint, build? }` switches it on (the web app passes
  `{ endpoint: "/api/telemetry", build }` on the play page only). Absent or `false`: off.
  Nothing is ever recorded with `onShots` (verification and screenshots) or without a `gameId`
  the API would accept.
- **Collector** (`collector.ts`). Created by the controller after the sim, world and input exist.
  Per sim step it hands the recorder the `InputFrame` that was stepped, per drawn frame (playing,
  not paused or hidden) the state, the frame's events and its length. It sends on a
  `setInterval` of `TELEMETRY_LIMITS.flushSeconds`, never from the frame loop, and with
  `sendBeacon` when the page is hidden or closed and when the player unmounts. It also passes on
  Restart, "What now?" opened (`HudProps.onHelp`), and changes of input device, renderer and
  camera. Any exception in the recorder or the transport switches it off for the session (one
  `console.warn`); the game never sees it.
- **Session** (`session.ts`). One random 22-character id per mount of a game, kept in memory only;
  a Restart is an event inside it. The header carries device class (pointer and screen size, no
  user agent), input, kind of game, difficulty, renderer, camera and the numeric version (draft = 0).
- **Transport** (`transport.ts`). `fetch` with `keepalive` and no credentials, or the beacon;
  fire and forget, no retries; it stops for the session after three failures in a row, or at
  once on 404, 410 or 429.
- **Off switch** (`consent.ts`, `ui/screens/TelemetryRow.tsx`). One row in the pause menu,
  remembered as `localStorage["gx.telemetry"] = "off"`, the only thing stored on the device.
  Switching off stops sending at once; switching on starts a new session. The browser's
  do-not-track or Global Privacy Control signal always counts as off, and then the row says so
  and cannot be switched on.
- **Rebound actions.** The seam is `signal({ t: "rebound", actions })` in the controller's
  `startTelemetry`; the controls rebinding feeds it.

## Gotchas

- `shots`, `player-check` and `dev-audio/render.mjs` launch headless Chromium through Playwright, which is not a dependency of this repo; it resolves from the machine's global `NODE_PATH`. Run only one at a time (memory). WebGL runs on SwiftShader there, so frame times are not representative of real devices.
- The renderer caps the device pixel ratio at 2.
- Everything the runtime draws comes from `ResolvedAssets`; anything missing draws a placeholder rather than blocking.
- `@gen/pipeline` and `@gen/assets` are dev dependencies used only by the harness (`dev/libraryResolve.ts`); library code in `src/` must not import them.
- A 3D renderer (`src/render3d`, three.js) is being built on another branch; see [docs/STATUS.md](../../docs/STATUS.md).
