# HUD kits

A kit is a whole on-screen design: where health, ammo, the objective, the map or compass, prompts, money, the wanted level and notices sit (or that they stay hidden until they change), the shape of every panel, the typefaces, how things move, and how each full screen (title, pause, map, bag, weapon picker, dialogue, death) is built. Every game wears one kit. The HUD is presentation only: a kit never reads or changes the simulation, and the save hash ignores it.

## The kits

| Kit (`spec.meta.hud.kit`) | What a player sees | Type | Navigation | Screens |
|---|---|---|---|---|
| `ghost` | One line of objective text at the top, health as a thin line at the bottom centre. Health, ammo, money and the objective fade out a few seconds after they last changed. No panels at all. | Jost, light, wide tracking | Compass, or a round map when the game has vehicles | Blurred veil for pause, list for weapons, fade to black on death |
| `tactical` | Compass strip across the top, objective ticket with corner brackets top left, square map bottom left, health as ten cells bottom centre, ammo and speed as framed readouts. | Barlow Condensed capitals, JetBrains Mono numbers | Compass and map together | Drawer from the left for pause, numbered strip for weapons, radio line for dialogue |
| `arcade` | Striped health slab top left, objective on a slanted banner top centre, money and score top right in very large slanted numbers that pop when they change, toasts on the right. | Kanit, heavy italic | Round map | Stacked slabs for pause, ring for weapons, a slammed title on death |
| `diegetic` | No health widget: the screen edge darkens and reddens as health falls. Ammo sits by the crosshair (by the character in a 2D game), a wanted level lights the rim of the screen red and blue, the map is a tilted glass card. | Oxanium | Map | Side rail for pause, device frame for the map, subtitles for dialogue |
| `storybook` | Hearts top left, the objective on a pinned paper note top right, weapon and vehicle as paper tags bottom left, map bottom right. | Patrick Hand and Gochi Hand | Round map with a paper rim | An open book for pause, a hand of cards for weapons, a page for death |
| `pixel` | A status bar along the bottom holds hearts, weapon, wanted stars, money and the clock. Objective in a boxed window top left, square map top right. No tweens: things blink and step. | Jersey 15 and Press Start 2P | Square map | Menu windows for pause and weapons, a cartridge title |
| `classic` | The first HUD: boxed panels in the four corners (`ui/play/`, `ui/open/OpenHud.tsx`). Kept for comparison and for the layout scripts that measure it. Never chosen automatically. | System | Round map | The original screens |

Each kit has four layouts: open world and 2D, each for a keyboard or pad and for a touch screen. On a touch screen everything sits in a band along the top (three columns that cannot overlap) and, in some kits, one small readout at the bottom centre between the stick and the action buttons; nothing is placed on the stick or the buttons. On a phone narrower or lower than that band needs, `css/small.ts` arranges the same regions again: upright, the menu and the money take the first row, the map and the objective the second, and the bottom readout moves above the buttons; on its side at 400 px or lower a call takes the objective's place while it is up, and a mission banner does the same; at 345 px or lower the elements shrink too. The stick and buttons shrink together (`.gx-touch` in `ui/styles.ts`) so both always fit.

## The map screen

Each kit has a map screen of its own (`packages/runtime/src/ui/open/map/`). They share one model (`model.ts`: places, the next step, waypoints, zoom, the key) and nothing of the layout. Every one shows the same marker kinds, your position, the route to the next step, zoom, a key and a close button, and works with a keyboard, a pad, a mouse and touch.

| Kit | Map | Places |
|---|---|---|
| `ghost` | The map fills the screen and fades at the edges | Pins on the map; left and right step through them, the chosen one is named at the bottom |
| `tactical` | A round scope with a turning sweep | A numbered table with range and bearing; up and down |
| `arcade` | A framed stage under a large title | A ribbon of cards along the bottom |
| `diegetic` | A handheld device | One place at a time on a sheet, with arrows and a button |
| `storybook` | A folded paper map | Notes pinned in the margins, a thread from the chosen note to its place |
| `pixel` | A tile grid in a window | A square cursor moved over the map; a status line and a command menu |
| `classic` | The first panel | A list beside the map |

A `KitDef` names its plan in `mapScreen` (frame, form and place of the list, way to move, zoom, key, ink). A regional 2D game has no map screen.

## The field

`spec.meta.hud` (`packages/spec/src/hud.ts`, optional):

| Field | Values | Meaning |
|---|---|---|
| `kit` | `ghost`, `tactical`, `arcade`, `diegetic`, `storybook`, `pixel`, `classic` | The design. |
| `accent` | `#rrggbb` | The game's accent colour in the HUD. When absent it is the accent of the start region's palette, read when the game loads. |
| `nav` | `map`, `compass`, `none` | Open worlds only. When absent the kit decides (`hudNav` in `packages/design/src/hud.ts`). |
| `density` | `lean`, `full` | `full` keeps every element on screen and shows the step after next; `lean` also hides money, weapon, counters, experience and the objective until they change, and drops the clock. Absent: the kit's own rules. |
| `offers` | `instant`, `ask` | `ask` brings back the mission offer card. Absent means `instant`. |

## Selection

`chooseHud(spec, hint?)` in `packages/design/src/hud.ts` scores the six automatic kits from the game's genre (`GENRE_HUD`), its `look.uiTheme` and `look.treatment`, words in its tone and fantasy, its camera and whether it is mature. The kits within 1.5 points of the best score, at most three and at least two, are the candidates; a hash of the start region's id and the seed picks one, weighted by score. The same game always gets the same kit, and games of one genre spread over two or three kits.

- **A new game.** Compile writes `spec.meta.hud = { kit }` as its last step (`settleHud` in `packages/pipeline/src/compile/hud.ts`), with the job's genre and mature flag as hints. Only the kit is stored; accent and navigation are worked out at load, so a later change of palette carries through.
- **A stored game without the field.** The player calls `hudOf(spec)`, which runs the same function on the stored spec (the genre is read back from the spec by `guessGenre`). Nothing is written.
- **A revision.** The game keeps the kit its players already saw (`keepHud`): a stored `meta.hud` is carried through, and a game stored without the field gets `{ kit }` written only when the edit would otherwise move the choice (a change of look or tone can; a rename cannot, because the pick hashes the start region's id and the seed). A re-verification, a republish and a controls save do not touch `meta`.
- **Forcing a kit.** `?hud=<kit>` on any page that hosts the player overrides the choice for that visit.

- **The creator's choice.** The design sheet asks "How should the screen look?" under More options (`HUD_SHEET`: "Pick for me", the default, and the six automatic kits). A chosen kit travels as `axes.hud` and compile writes it instead of choosing; the answer is not shown to any model.

## Flow

The kits other than `classic` cut what stops play (`packages/runtime/src/ui/kits/flow.tsx`):

- The title screen starts the game with one press. The intro lines the director allows (`screen.intro`) play as captions over the first seconds of play instead of pages to click through.
- A mission offer is accepted at once and announced by a short banner over the game, which passes the director as a mission message; `offers: "ask"` restores the card.
- After death the retry button takes focus and accepts a press after 350 ms (`flowPlan`; 600 ms in `classic`). `packages/runtime/scripts/death-to-play.mjs` measures the whole way from the death to play in the real player.
- A failed mission is a bar at the bottom with Retry focused, not a panel over the middle.
- Pause, map, bag and the weapon picker open in 90 ms. Bottom rows hide while a dialogue line is up.

## Where the code is

| Path | Holds |
|---|---|
| `packages/spec/src/hud.ts` | Kit ids, the `HudSpec` schema. |
| `packages/design/src/hud.ts` | `chooseHud`, `hudOf`, the weights, `HUD_SHEET`. |
| `packages/pipeline/src/compile/hud.ts` | `settleHud`, `keepHud`. |
| `packages/runtime/src/ui/kits/defs.ts` | One `KitDef` per kit: the four layouts (which element in which region), the form of each element, what hides until it changes, type, fonts, panel shape, motion, the variant of each screen, flow. |
| `packages/runtime/src/ui/kits/runtime.ts` | `kitRuntime(spec, { touch, force })`: the kit, layout and forms one game uses. |
| `packages/runtime/src/ui/kits/KitHud.tsx`, `elements.tsx` | Regions and elements. An element holds no rule about which message exists or how it is worded: the objective draws the tracker and the side quests of `director.screen(state)` (`ui/director.ts`: title, line, next step, reason, fail conditions, progress, each empty when it is not to be drawn), cards, toasts, hints and barks come from the notice lanes the director fills, and numbers come from the simulation state. |
| `packages/runtime/src/ui/kits/css/` | `base.ts` (regions, elements, touch grid, motion), `screens.ts` (every screen variant), `maps.ts` (the map screens), `small.ts` (small phones, after the skins), one skin per kit. `&` stands for the kit's root selector. Each skin also shapes the crosshair and the hit marks (`ui/camera/Crosshair.tsx`, a sibling of the root), and the base moves the "Click to look around" line below the middle of the screen. |
| `packages/runtime/src/ui/camera/Crosshair.tsx` | The crosshair. Each piece says which part it is (`data-part`), so a skin never depends on their order. `feelCue` gives it the spread, the sights, a weapon change and a reload; each skin draws those in its own form, and so does each kit's weapon element. |
| `packages/runtime/fonts/` | The typefaces (OFL 1.1, each with its licence) and `packages/runtime/scripts/build-fonts.mjs`, which writes the modules the player loads for the kit in use. |

The root element carries `class="gx-root gk"`, `data-kit` and `data-enter` (the kit's entry motion); `.gx-ui` carries the variant of each screen (`data-title`, `data-pause`, `data-map`, `data-dead`, `data-talk`, `data-wheel`) and `data-now`, the live mode. Regions are `.gk-r.gk-<region>`, elements `.gk-el.gk-<id>[data-form]`. The screens keep their `gx-*` classes, which the browser flows use.

## Adding a kit

1. Add the id with a label and one line to `HUD_KITS` in `packages/spec/src/hud.ts`.
2. Write its `KitDef` in `packages/runtime/src/ui/kits/defs.ts`. Start from where things sit, not from colours: `kits.test.ts` fails a kit that shares too many placements, forms or screen variants with another, or a typeface, type scale, panel shape or entry motion with any.
3. Add a skin in `css/` and register it in `styles.ts`. A new form or screen variant needs its rules in `css/base.ts` or `css/screens.ts`.
4. A new typeface goes under `packages/runtime/fonts/<id>/` with its licence; add it to `packages/runtime/scripts/build-fonts.mjs` and run it.
5. Give it weights in `GENRE_HUD`, `THEME_HUD` and `TONE_HUD` (`packages/design/src/hud.ts`).
6. Look at it. Both commands write one sheet per scene with every kit side by side:

```bash
node packages/runtime/dev-ui/build.mjs
scripts/heavy.sh --browser node packages/runtime/scripts/hud-sheets.mjs --out <dir> --sizes desktop,phone,small,tall320,tall360 --check   # every HUD state and screen on the fixture scenes
scripts/heavy.sh --browser node packages/runtime/scripts/hud-real.mjs --out <dir> --games first,chase,side,top   # the real player: first-person city, chase-camera survival, side view, top view
scripts/heavy.sh --browser node packages/runtime/scripts/death-to-play.mjs --out <dir>   # milliseconds from a death to play, every kit
```

The sizes are 1280 x 720, 667 x 375, 568 x 320, 320 x 568 and 360 x 640. `--check` fails, and writes a table of the problems, when an element leaves the screen, covers another or sits on a touch control. `--scenes` and `--kits` narrow a run.

## Tests

| Test | Holds |
|---|---|
| `packages/runtime/src/ui/kits/kits.test.ts` | Any two kits differ in where elements sit (all four layouts), in forms, in screens, in type, shape and motion; every kit places what a game needs once; nothing sits on the touch controls; no two map screens share a view or any part of a plan. |
| `packages/runtime/src/ui/open/map/maps.test.ts` | Every map screen is complete and shares little markup with any other. |
| `packages/runtime/src/ui/kits/small.test.ts` | The stick and buttons fit the smallest phones; the small-screen rules come after the skins and only inside a size query. |
| `packages/runtime/src/ui/kits/flow.test.ts` | What each kit skips: the intro pages, the offer card, the wait after a death. |
| `packages/runtime/src/ui/camera/crosshair.test.ts` | The parts, the spread, the sights, a weapon change and a reload; no two kits draw a busy weapon the same way. |
| `packages/runtime/src/ui/kits/render.test.ts` | Every kit draws an open world and a 2D game for a keyboard and for a touch screen, each element inside the region its layout names; the objective draws the short line without a title at lean density and the whole tracker at full; no file under `ui/`, `classic` included, reads an instruction, a tutorial step or an event's text for itself. |
| `packages/design/src/hud.test.ts` | Selection is deterministic, never picks `classic`, and spreads the games of one genre over more than one kit. |
| `packages/pipeline/src/compile/hud.test.ts` | Compile writes the kit; the design sheet's answer reaches compile and no prompt; a stored game rebuilds as stored; a revision keeps the kit that was showing. |
| `packages/pipeline/src/elements/identity.test.ts` | The compiled spec of a default game is the recorded one apart from `meta.hud`, which holds the kit and nothing else. |
