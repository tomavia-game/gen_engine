# Handling models

How a game handles (how the player moves, how the camera behaves, how weapons come up, kick and reload, how a hit lands) is data in the spec. A game carries one optional field, `spec.feel`, that names a handling model. The simulation and the player both read it. A game without the field handles exactly as every game did before the field existed, which is how stored and published games keep playing as the bots proved them.

There are three sets of models, and a game can hold one from its own set only (`feelFitsGame`); a model of another set reads as no field at all:

| Game | Models | Tables | Read through |
|---|---|---|---|
| Open world (`spec.open`) | `FEEL_MODELS`, seven | `packages/spec/src/feel.ts` | `handlingOf` |
| Regional game in side view | `SIDE_FEEL_MODELS`, five | `packages/spec/src/feel2d.ts` | `sideHandlingOf` |
| Regional game in top view | `TOP_FEEL_MODELS`, five | `packages/spec/src/feel2d.ts` | `topHandlingOf` |

The sections up to "Side view and top view" describe the open-world set; that section describes the other two. How a game gets its model is the same for all three.

## The field

```json
{ "model": "tactical", "camera": "heavy", "kick": 4 }
```

| Field | Meaning |
|---|---|
| `model` | One of the seven models below. It sets all four axes. |
| `move`, `camera`, `weapons`, `impact` | Optional. Each names a model whose row replaces that one axis. `{ "model": "tactical", "camera": "heavy" }` moves and shoots like the tactical model and sees like the heavy one. |
| `weight` | Optional tier 1 to 5, default 3. Scales how long the body takes to start, stop, turn, reach a sprint, land and climb over. |
| `kick` | Optional tier 1 to 5, default 3. Scales recoil and how far a shot opens the spread. |

Specs and models hold names and tiers only. Every number is in a table in `packages/spec/src/feel.ts`: `FEEL_MOVE`, `FEEL_CAMERA`, `FEEL_WEAPONS`, `FEEL_IMPACT` (one row per model), `FEEL_TIERS` (what a tier multiplies), `FEEL_LIMITS` (bounds that hold for every model), `FEEL_VIEW` and `FEEL_HANDS` (constants of the camera and the held weapon). `resolveFeel` turns the field into one `Handling` record, and nothing else reads the tables.

## The models

| Model | Shown to a creator as | What a player notices |
|---|---|---|
| `heavy` | Heavy and deliberate | A slow walk that takes a third of a second to get going, a short sprint only straight ahead, no jump, a narrow view with a deep step bob. Weapons hang low, take most of a second to change, are wild from the hip and steady only when aimed. Getting hurt throws the view. |
| `arcade` | Fast and loose | Stops and starts at once, sprints in any direction, slides from a sprint, jumps high and steers in the air. A wide view. Weapons swap in a tenth of a second, shoot straight from the hip and have no sights; you can fire while sprinting. |
| `tactical` | Careful and precise | Measured movement, a lean into every strafe, a hard landing. Sights zoom the view by a third and steady the aim; recoil climbs in a fixed pattern; changing weapons takes almost a second. No freeze on a hit. |
| `momentum` | Running and vaulting | A sprint that keeps building for over a second and coasts a long way when you let go, long slides, a fast vault over low walls that keeps your speed, a view that widens as you run. |
| `gunslinger` | Slow draw, hard kick | A steady walk, a slow draw, single shots that buck the view hard and open the spread wide, rounds loaded one at a time. Firing interrupts the reload. |
| `brawler` | Close and punchy | Quick feet, a long lunge into every swing, blows that stop the world for a beat and shake the screen. |
| `steady` | Natural and steady | An even walk with a natural bob, a plain jump and climb, sights when you want them. The mildest change from a game without the field. |

What each axis holds:

- **move**: walking speed, time to start and stop, how fast the body turns and how much speed a turn keeps, strafing and backing speed, the sprint (speed, time to build, how far off straight ahead it holds, how long before a gun can fire again, how far it coasts), crouch, slide, jump (height, time, steering in the air, speed kept and stagger on landing) and climbing over a low obstacle.
- **camera**: field of view in first person and behind the shoulder, how much it widens in a sprint, eye height standing, crouched and sliding, step bob and roll, weapon sway behind the look, lean into strafes and turns, landing dip, look response (smoothing, acceleration and curve for a stick or touch, sensitivity for a mouse, a slower look down the sights), the view's kick from a shot, the chase camera's distance, height, shoulder offset and lag, and the overhead camera's zoom and look-ahead.
- **weapons**: holster and draw times and whether a quick swap to the last weapon exists, sights (time to raise, walking speed, zoom, steadier spread and recoil) or hip only, spread from the hip and how it opens with each shot, with moving, in the air and closes again, the recoil pattern, the reload speed and whether rounds go in one at a time, the melee lunge and swing time, and where the weapon sits on screen.
- **impact**: how long a hit freezes the world, the freeze when the player is hurt, screen shake, the view's punch on a hit and its flinch when hurt.

## What the simulation does with it

`Game.handling` (`packages/sim/src/game.ts`) is the resolved record, or nothing. Each behaviour reads it in one place:

| Behaviour | Where |
|---|---|
| On-foot velocity, stances, hop, slide, climbing over | `feltMove` in `packages/sim/src/handling/move.ts`, called from `packages/sim/src/player/top.ts` |
| Holster and draw, sights, spread, recoil, sprint-to-fire delay | `packages/sim/src/handling/arms.ts`, called from `packages/sim/src/combat/weapons.ts` |
| Reload time and round-by-round loading, the quick swap | `packages/sim/src/open/crime/arsenal.ts` |
| Hit freeze and shake | `Game.hitstop` and `Game.shake` |
| Walking and sprint speed that other rules build on | `topWalkSpeed` and `topSprintMul` in `packages/spec/src/feel.ts` (the fair projectile speed, mission and job timers, the driving floor, the bots' speed estimate) |

The state is saved with the game (`g.d.fl`), uses the game's seeded generator for spread and recoil, and is published each tick as `state.feel` (`FeelView`: stance, sprinting, how far the sights are up, the spread in degrees, recoil, how far a weapon change has got, height off the ground, landing). Moments are sent as `feel` events (`crouch`, `stand`, `slide`, `slide_end`, `mantle`, `hard_land`, `aim`, `unaim`, `holster`, `draw`, `round`, `kick`). For the HUD, `feelCue` in `packages/runtime/src/feel.ts` turns the spec and the state into one `FeelCue` (`packages/runtime/src/contracts.ts`): the spread in degrees and the model's spread at rest for a crosshair that opens, how far the sights are up and whether the model has any, how far a weapon change has got and whether the weapon is ready, the stance and the sprint. Hit markers need nothing new: the `hit` event carries its source, whether it was critical and whether it killed, and the `feel` event `kick` marks each shot.

No new buttons exist. Aiming down sights is the Secondary button when the model has sights, a gun is in hand and the game gives no second weapon. Crouch and slide are the Sneak button. The quick swap is Previous weapon. Jump hops; where Jump and Sprint share one press (a gamepad), a tap hops and a hold sprints, and a dodge ability keeps the press.

Rules that hold under every model: the fairness floors (`FAIR`, `OPEN_FAIR`) are computed from the model's own walking speed; climbing over needs a low obstacle one tile thick with open ground behind it and never passes a wall, water or a pit; nothing a mission needs requires a hop, a slide or a climb over; a push at an angle into a wall slides along it as fast as in a game without the field; in a vehicle seat the body is at rest (no stance, no sprint-to-fire delay, no running spread); the overhead camera never shows more of the world than a game without the field.

## What the player does with it

| Part | Where |
|---|---|
| Camera: field of view, eye height, bob, lean, landing dip, recoil, flinch, chase distance and lag, overhead zoom | `FeelCam` in `packages/runtime/src/render3d/open/feelCam.ts`, applied by the rig (`rig.ts`, `orbitCam.ts`) |
| The held weapon in first person: where it sits, the holster and draw, sights, recoil, the sprint pose, stances, rounds going in | `FeelHands` in `packages/runtime/src/render3d/feelHands.ts`, applied by `viewmodel.ts` |
| Looking: stick curve, acceleration and smoothing, mouse sensitivity, slower look down the sights; the jump press; standing up out of a crouch | `packages/runtime/src/input/feelLook.ts` and `readFrame` in `input/camera.ts` |
| Which buttons the controls list and the touch layout show | `input/relevance.ts`, `input/reference.ts`, `input/touch.ts` |
| Sounds of crouching, sliding, climbing over, a hard landing, raising sights, holstering, drawing and loading a round | `packages/runtime/src/audio/sfx/feelSounds.ts`, mapped in `mapping.ts` |

All three cameras read the model. First person shows it most; behind the shoulder the camera's distance, lag, zoom while aiming and field of view change; from above the zoom and the look-ahead change, and the movement itself is the same in every camera.

## Side view and top view

A regional game's field is `{ "model": "side_heavy", "camera": "side_slick", "weight": 4, "kick": 3 }`: a model, optionally another model of the same view for one of three axes (`move`, `camera`, `impact`), and the two tiers. There is no `weapons` axis.

| Model | Shown to a creator as | What a player notices |
|---|---|---|
| `side_crisp` | Tight and exact | Starts, stops and turns at once. Quick jumps, and a tap gives a small hop. |
| `side_floaty` | Light and floaty | Slow jumps that steer easily, a glide to a stop, a ledge that catches a near miss, a camera that trails. |
| `side_heavy` | Heavy and grounded | Slow to get going, a stumble after a long fall, a pause after a dash, long freezes and a strong shake on a hit. |
| `side_slick` | Fast and sliding | Speed that builds, slides through turns, drift in the air, a camera that looks far ahead. |
| `side_punchy` | Quick and hard-hitting | Fast jumps, a dash that is soon ready again, a step into each swing, hits that freeze the game and throw enemies back. |
| `top_crisp` | Sharp and direct | Moves, stops and turns at once. |
| `top_glide` | Smooth and gliding | Eases up to speed, swings wide through turns, coasts to a stop, a long dodge. |
| `top_heavy` | Heavy and deliberate | Slow to start and turn, a pause after each dodge, long freezes. |
| `top_scrappy` | Quick and scrappy | Quick feet, a big step into each swing, a dodge that is soon ready again. |
| `top_runner` | Builds to a run | Walking on one way builds to a run; sharp turns lose it. |

**A model never changes where the player can get.** The generator places jumps by `sideEnvelope`, which does not read the field. A side-view model scales time in the air (`tempo`): gravity, jump speed and air speed change together, so a held jump keeps its height and a running jump its length. A dash covers the same distance under every model (`SIDE_DASH_DISTANCE`, `TOP_DASH_DISTANCE`) and only its time and curve differ. Coyote time, jump buffer and dash time are never worse than without the field (`FLAT_FEEL_LIMITS`).

| Behaviour | Where |
|---|---|
| Running, jumping, landing and dashing in side view | `packages/sim/src/player/side.ts` |
| Moving and dodging in top view | `topFlatMove` in `packages/sim/src/handling/flat.ts`, called from `packages/sim/src/player/top.ts` |
| Hit freeze, shake, recoil, knockback of enemies, the step into a swing | `packages/sim/src/combat/damage.ts`, `packages/sim/src/combat/weapons.ts` |
| Camera look-ahead, dead zone, smoothing, landing drop, shake and tilt | `packages/runtime/src/render2d/camera.ts` |
| Squash, dust, skid marks, speed streaks, dash trail | `packages/runtime/src/render2d/entities.ts`, `packages/runtime/src/render2d/fx.ts` |

The bots allow for the slide to a stop, for the time in the air and for the dash of the game's model (`packages/verify/src/dynamic/combat.ts`, `nav-side.ts`, `push.ts` in the same folder). With an invulnerable player (the check that a boss phase can be won) the bot in a side-view game with the field does not dodge. In a game without the field the bots decide exactly as before.

`chooseFlatFeel` in `packages/design/src/feel2d.ts` makes the automatic choice from the game's words, abilities, weapons, layouts and speed, with the same rules as for an open world: a seeded pick among the close models, a second model that can take the camera or the impact axis, and tiers from 2 to 4. The design sheet asks the question when the genre has one view.

When a new regional game fails its proof under its model, the repair ladder first plays the same game without the field (`plainHandlingFix` in `packages/pipeline/src/stages/fixes.ts`), before it cuts anything. If that game passes it ships and the creator is told; if it fails too, the handling was not the fault and the game keeps its model for the rest of the ladder. An edited or stored game keeps what it holds.

## How a game gets its model

Compile writes `spec.feel` into every new game (`settleFeel` in `packages/pipeline/src/compile/feel.ts`). For an open world the choice is made by `chooseFeel` in `packages/design/src/feel.ts` from the game's own content:

1. Each model gets a score: a prior for the game's family (`FEEL_PRIOR`: a city leans to `arcade`, `tactical` and `momentum`; survival to `steady` and `brawler`), two points for each of its words found in the game's title, tagline, synopsis, tone, brief, goal, place names and weapon names (`FEEL_WORDS`, at most four words count), and points for what the game holds: no guns at all, long guns, automatic weapons, a tailing mission or a sneak ability, rooftops, hunger, mounts.
2. A model built around guns (`gunslinger`, `tactical`) is never chosen for a game without one.
3. Among the models within one point of the best, the game's seed and words pick one. So the same job always gets the same model, a game with a clear theme gets the model that fits it, and two games of one genre with nothing telling them apart do not always get the same one.
4. When a second model also has real signals and scores at least 60% of the chosen one, it takes the camera or the impact axis.
5. `weight` goes up or down one tier for words about a heavy or a light body, `kick` for hard-kicking or soft weapons. Compile writes tiers 2 to 4 only.

A creator can choose instead: the design sheet asks "How should it handle?" under More options (`handling` in `packages/design/src/onboarding.ts`), with "Choose for me" as the default. The answer travels as `axes.handling` and wins over the automatic choice.

A stored game keeps what it holds. Editing a game after generation, re-verifying and republishing pass the stored value through (`feel` on the pipeline's `Sections`); a game stored without the field stays without it. `PIPELINE_FEEL=0` switches the step off for new games.

## Proof

| Check | Command |
|---|---|
| The models differ measurably and keep their character; fairness floors hold under each | `scripts/heavy.sh pnpm vitest run packages/sim/src/handling` (`FEEL_TABLE=<file>` also writes the measured table) |
| A game without the field plays to the same state hash as before the field existed | `scripts/heavy.sh pnpm vitest run packages/verify/src/dynamic/open/feel.identity.test.ts` |
| The bots prove both reference worlds under every model and the rules a new game gets (`SIM_VERSION`): every story mission, the finale, the escapes and the survival ladder on every seed in `FEEL_SEEDS`; a failure lists every mission lost | `GEN_OPEN_ACCEPTANCE=1 GEN_ACCEPT_FEEL=1 scripts/heavy.sh pnpm vitest run packages/verify/src/dynamic/open/open.acceptance.test.ts` |
| One first-person city under every model, each proved by the variants build with the test player | `variants/feel-city/set.json`; `scripts/heavy.sh pnpm --filter @gen/pipeline variants build feel-city` (`variants/README.md`) |
| Camera, held weapon and look differ per model; a game without the field keeps the stored camera | `scripts/heavy.sh pnpm vitest run packages/runtime/src/render3d/open/feelCam.test.ts packages/runtime/src/input/feelLook.test.ts` |
| Selection is deterministic, follows content and spreads | `scripts/heavy.sh pnpm vitest run packages/design/src/feel.test.ts packages/pipeline/src/compile/feel.test.ts` |
| Side and top view: the models differ measurably, and each makes every jump the generator assumes at every speed, jump tier and ability kit tested (`FEEL2D_TABLE=<file>` and `FEEL2D_REACH=<file>` also write the tables) | `scripts/heavy.sh pnpm vitest run packages/sim/src/handling/flat.test.ts` |
| Side and top view: a regional game without the field plays and is played by the bots to the same hashes as before | `scripts/heavy.sh pnpm vitest run packages/verify/src/dynamic/feel2d.identity.test.ts` |
| Side and top view: the bot finishes both regional fixtures under every model on at least six of eight seeds | `scripts/heavy.sh pnpm vitest run packages/verify/src/dynamic/feel2d.play.test.ts` |
| Side and top view: stored regional games verified under every model | `scripts/heavy.sh node --import tsx packages/pipeline/scripts/replay.ts --sim 3 --feel all <game files>` |
| Side and top view: key presses in the real player page give the same steps as the simulation in Node, and the measured differences reach the screen | `scripts/heavy.sh --browser node --import tsx packages/runtime/scripts/feel2d-check.mjs --out <folder>` |
| Side and top view as variant sets | `variants/feel-side/set.json`, `variants/feel-top/set.json` |
| The same first-person moment under each model, as pictures and a table | `node --import tsx packages/runtime/scripts/build-open3d.ts open_saltmarrow`, then `scripts/heavy.sh --browser node packages/runtime/scripts/feel-shots.mjs --out <folder>` |

The open-world bot aims down sights after a shot when the model has them (`packages/verify/src/dynamic/open/steady.ts`). It does not hop, slide or climb over on purpose, which is why no mission may need those moves. In a game that carries the field it also keeps the route it follows on foot against a longer fresh plan and plans no leg across water it cannot swim (`packages/verify/src/dynamic/open/nav.ts`, `packages/verify/src/dynamic/open/roads.ts`), turns round when the car it tails comes head-on (`packages/verify/src/dynamic/open/tail.ts`) and never takes that car as its ride (`packages/verify/src/dynamic/open/drive.ts`). In a game without the field the bot decides exactly as before, so a stored game's proof does not move. Only a new game carries the field, and a new game is compiled with the current `SIM_VERSION`, so that is the version the handling proof runs under.

To try a model on a game by hand: `node --import tsx packages/verify/scripts/open-playtest.ts open_saltmarrow 1 all --feel=momentum`, or the dev harness with `harnessOpen.html?game=open_saltmarrow&sim=1&camera=first&feel=momentum`.

## Adding a model

1. Add its id, name and one-line description to `FEEL_MODELS` and a row to each of `FEEL_MOVE`, `FEEL_CAMERA`, `FEEL_WEAPONS` and `FEEL_IMPACT` in `packages/spec/src/feel.ts`. The name and description are shown to creators: plain words, no name of an existing game.
2. Add its words to `FEEL_WORDS` and its priors to `FEEL_PRIOR` in `packages/design/src/feel.ts`, and a case to `packages/design/src/feel.test.ts`.
3. Run the handling tests. They fail until the new model differs from every other by at least a fifth on four measures and from a game without the field on three.
4. Run the acceptance run with `GEN_ACCEPT_FEEL=1`. A model the bots cannot finish the reference worlds with does not ship: change the row, or teach the bot.
5. Run `feel-shots.mjs` and look at the strip in all three cameras (`--camera chase`, `--camera overhead`).

A side-view or top-view model goes into `SIDE_FEEL_MODELS` or `TOP_FEEL_MODELS`, the matching move table, `FLAT_FEEL_IMPACT` and `FLAT_FEEL_CAMERA` in `packages/spec/src/feel2d.ts`, and gets its words and signals in `packages/design/src/feel2d.ts`. The tests in `flat.test.ts` and `feel2d.play.test.ts` pick it up by themselves; then run `feel2d-check.mjs` and look at the sheets.

A new move (a new stance, a new way over an obstacle) also needs: its state in `FeelData` (`packages/sim/src/handling/data.ts`), its value in `FeelStance` or `FeelFx`, a row in the presentation coverage table (`packages/runtime/src/presentation/coverage.ts`) and a sound, and either a bot skill or the rule that no mission needs it.
