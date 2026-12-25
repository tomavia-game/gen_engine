# @gen/sim architecture

<!-- paths: packages/sim/src -->

The simulation that plays every `GameSpec` against a `BuiltWorld`. It implements `Sim` from `packages/spec/src/sim.ts`: fixed 60 Hz ticks, deterministic, headless.

## Data model

- **`GameData`** (`data.ts`) is the whole mutable state as one plain-data tree. `save()` is `JSON.stringify` of it; `load()` parses it and rebuilds caches. Never store a function or a reference to another entity in it: refer to entities by id.
- **Entities** (`entity.ts`) are plain objects that satisfy `EntityView`. Every entity is created by `makeEntity` with all fields initialised.
- **Caches on `Game`** are derived and never saved: the mutable tile grid, the spatial hash (rebuilt each tick), the room grid, lookups by id, resolved weapon stats.
- **Random numbers** come from `g.rand()` only. Nothing reads the clock.
- **Units** are tiles and seconds. `g.dt` is the scaled tick length: 0 during hit-stop, shorter in slow motion.
- **Positions.** Side view, `(x, y)` is the bottom centre of the box (the feet). Top view, it is the centre of the footprint. `centerY` gives the body centre in both.

## One tick (`Game.step`)

1. Modes (`modes.ts`): title, intro, dialogue, shop, transition, death, the end. Area loads happen here, never in the middle of a world tick. UI commands are consumed here.
2. If the mode is `playing`, the world tick, in this order: input buffers; hit-stop and slow motion; rooms and the spatial hash; platforms; the player controller; weapons, then the interact pass; every other active entity in list order (tells advance first); contact damage; logic (rules, waves, quests, win and lose); camera; removal of dead entities.
3. Views are synced and the guide is refreshed.

Events are pushed with `g.emit` and returned by `drainEvents()`. The order of step 2 is part of every replay: moving a step changes what stored games do.

## Files

| Area | Files |
|---|---|
| Kernel | `game.ts`, `data.ts`, `entity.ts`, `area.ts`, `rooms.ts`, `spawn.ts`, `stats.ts`, `feel.ts`, `rng.ts`, `world/` |
| Player | `player/controller.ts`, `player/side.ts`, `player/top.ts` |
| Combat | `combat/damage.ts`, `combat/weapons.ts`, `combat/aim.ts`, `combat/projectiles.ts`, `combat/zones.ts`, `combat/elements.ts` |
| Enemies | `ai/kernel.ts`, `ai/registry.ts`, `ai/helpers.ts`, `ai/archetypes/` |
| Bosses | `boss/machine.ts`, `boss/registry.ts`, `boss/helpers.ts`, `boss/movement.ts`, `boss/patterns/` |
| Objects | `objects/index.ts`, `logic/gates.ts`, `logic/items.ts` |
| Logic | `logic/index.ts` (rules), `logic/quests.ts`, `logic/dialogue.ts`, `logic/shop.ts`, `logic/progression.ts`, `logic/waves.ts`, `logic/defend.ts`, `logic/behaviors.ts` |
| Guide | `guide/` |
| Open worlds | `open/` ([docs/OPENWORLD.md](../../docs/OPENWORLD.md)) |
| Testing | `testing.ts`: `asciiWorld`, `asciiArea`, `run`, `until`, `tap`, `stateHash` |
| Parity | `parity/`: measured behaviours held to ranges ([README](src/parity/README.md)) |

Every vocabulary id is implemented through a table keyed by id (`WEAPON_IMPLS`, `OBJECT_IMPLS`, `OBJECTIVE_IMPLS`, `TRIGGER_IMPLS`, `COND_IMPLS`, `ACTION_IMPLS`, `GATE_IMPLS`, `ARCHETYPES`, `BOSS_PATTERN_IMPLS`, `BOSS_MOVES` and the rest). `coverage.test.ts` checks every table against the vocabulary.

## Collision

`moveBody` (`world/collide.ts`) sweeps in sub-steps so nothing tunnels, resolves X then Y, and returns which sides hit. What blocks depends on the entity's `mask` (`world/grid.ts`):

- Solid and Breakable block everything.
- OneWay and ladder tops (side view) hold a mover that was above them, unless it is dropping through.
- Hazard never blocks the player: touching it costs health and returns the player to the last safe ground. Walkers avoid it.
- Water blocks unless the mask passes water. Pit (top view) swallows the player unless dashing. Low blocks walking, not flying.

Doors, breakables, push blocks and ladders write into the live grid; `restore()` re-applies them after a load.

## Feel

Numbers a tier selects are in `packages/spec/src/tuning.ts`. Everything else is in `feel.ts` (`FEEL`): buffers, combo window, hit-stop and shake amounts, spawn grace, stagger. Do not inline a new constant.

Movement forgiveness (coyote time, jump buffer, corner correction, ledge snap) only adds reach on top of `sideEnvelope`, which is what the generator assumes the player can do. A change that moves the envelope changes which levels are possible and needs a generator version.

## Fairness, enforced in code

- **Every attack has a telegraph.** `startTell` (`ai/helpers.ts`) raises every telegraph to `FAIR.minTell`. `endTell` opens a short delivery window, and `enemyShot` and `strike` refuse to fire outside it. An attack cannot exist without a completed tell.
- **Projectile speed** is capped by `fairShotSpeed`.
- **Bosses** recover for `FAIR.minRecovery` after every attack, keep at most `FAIR.maxMinions` (`spawnMinion`), lose their projectiles on a phase change, and are harmless through the intro and a phase change.
- **A boss's body is not an attack** (`bodyRule` in `boss/helpers.ts`, from `SIM_BOSS_BODY`): the body hurts only while a pattern marked `body: true` strikes, after its tell, and the tell covers the whole path (`dashLine`). A stored game without the version keeps the old rule bit for bit.
- **Side view**: a tall grounded boss harms only within a band a floor jump clears, and a `fan` leaves a gap for a player without a dash or double jump.
- **Enemies spawn harmless** for `FEEL.enemySpawnTime`.

## The signature power

`spec.signature` gives a game one power (`src/mechanics/power/`) and the places that need it (`src/mechanics/sites/`). Both register through `src/mechanics/register.ts` and do nothing without the field.

- **Framework.** `power/core.ts` reads the Power button, the use, the limit, the price, the second power and the region's twist, and writes `SimState.power`. A power is one file that calls `registerPower` with the `PowerImpl` hooks it needs (`power/types.ts`): `on`, `off`, `tick`, `afterPlayer`, `frozen`, `settle`, `load`, `view`. A `switch` power stays on until it is pressed again; a `pulse` power acts once.
- **Settling.** A respawn or a new area puts the power at rest (`settle`), so every place a player comes back to is a place they can stand in with the power off. While the power is away from rest inside a site, or gravity is turned, no safe spot is recorded.
- **Refusal.** A swap, a growth or a turn that would leave the player in a wall or falling into open sky does nothing and sends a `power` event with state `empty`.
- **Sites.** `area.tiles` holds a site as it is once it is solved. Until then the simulation paints `site.cells` over it and spawns `site.spawns`. Crossing the line of `site.goal` solves it for good, from either end, and the way stays open in both directions. A lasting change replaces the area while a site is open: `load(g, true)` paints the site, the version and the power's state onto the new grid. Cells and spans that come and go never become a safe spot.
- **Materials.** `src/mechanics/stuff/` keeps a grid of what each cell is made of (`Area.stuff`, `SimState.stuff`): brush, timber, oil, water, ice, metal, ash, sockets. It runs on `STUFF.step` in any area that has stuff, with or without a signature. Only lit, charged, smoky, wet and timed cells are visited, so a still area costs nothing. `react.ts` is the table of what each substance does to each material, `steps.ts` moves fire, charge, fluids and smoke, `contact.ts` lets weapons, abilities and zones with an element act on it, and `bodies.ts` applies damage, slipping and falls. A cell warns for at least `FAIR.minTell` before it burns or carries charge (a value below `STUFF_LIVE` is the warning).
- **Links.** `Area.links` wire materials to the level: a socket opens a gate, a rope holds a slab, an eye shuts a gate while it sees the player, a torch relights itself. Numbers are in `packages/spec/src/stuffTuning.ts`.
- **Pour.** `power/pour.ts` throws the substance. In a pour site the player holds what that site needs (`site.substance`, then `site.second`); elsewhere two substances take turns. `stuff/reset.ts` puts a site back when the player falls in it or waits at its entry, and settles it once the site is solved. A lasting change (`src/scars/`) keeps what is burning and drops what lay on ground that changed; a repeating day (`forgetStuff`) puts everything back.
- **Traps.** `site.traps` are rooms the player can leave only with the power. If it cannot take them out for `SITE_TUNING.trapped` seconds, the site starts again with the player at its entry.
- **The finale.** Winning is held until the area named `<region>__finale` is passed (`sites/finale.ts`). An escape has a front that eats the floor behind the player and starts again at the current site's entry after a hit; a duel's opponent is shielded except for `DUEL_TUNING.open` seconds after the power is used within reach. In the finale the mechanic's `guide` hook writes the instruction in place of the quest's.

## Adding an enemy archetype

1. Create `ai/archetypes/<id>.ts` exporting an `Archetype` with `init` and `update`. `ai/archetypes/lobber.ts` is a small model to copy.
2. Register it in `ARCHETYPES` (`ai/registry.ts`) and in the coverage test.
3. Test both views: a `tell` event at least `FAIR.minTell` before any hit.

The kernel (`ai/kernel.ts`) already does spawn grace, stun and stagger, sensing the player, gravity, collision, contact damage from `e.dmg` and death bookkeeping. Attack through `startTell`, `tellReady`, `endTell`, then `enemyShot` or `strike`. Fields set from tiers at spawn are in `spawn.ts`.

## Adding a boss pattern

1. Create `boss/patterns/<id>.ts` exporting a `BossPatternModule`: `start` begins the tell, `update` runs each tick until it returns true, `end` cleans up and also runs on a phase change. Pattern state is plain data in `b.boss.pat`.
2. Register it in `BOSS_PATTERN_IMPLS` (`boss/registry.ts`) and in the coverage test.
3. Each volley needs its own tell. If the body itself is the attack, mark the module `body: true` and raise the damage with `bodyStrike` only after the tell has run.

`passive: true` patterns (like `enrage`) apply when their phase begins and never enter the rotation. Phase numbers in views, events and triggers are 1-based; the state bag's `phase` is 0-based.

## Logic

- Triggers arrive through `g.signal`; polled ones run in the logic tick. Rule chains re-enter to a bounded depth. Area changes are deferred to the transition mode.
- **Quests** re-evaluate on every signal and every tick, so a stage whose objective already holds completes as soon as it is active. A completed stage never reverts.
- `collect` counts what is held, plus what was gained and used up on the spot. `deliver` counts the hand-ins of its own stage. `activate` counts uses by object, and every usable object counts.
- A conversation's `advance_quest` completes only the stage that was current when the conversation opened, and never a `defeat`, `survive`, `defend` or `clear` stage.
- `survive` in a game with waves counts waves cleared, never seconds. `defend` time counts only while a hostile is near the target.
- **Behaviours** (`logic/behaviors.ts`) are interpreted with a step budget per tick; any error disables the behaviour and the archetype takes over.
- In an open world, a mission stage counts only what happens after it begins ([docs/OPENWORLD.md](../../docs/OPENWORLD.md#missions)).

## The guide

The engine, not the model, tells the player what to do. Everything in `guide/` reads names from the spec and positions from the built world. No spec id ever reaches a sentence (`guide/words.ts`, `guide/names.ts`).

- **Knowledge** (`guide/knowledge.ts`), built once per game and never saved: where every item, ability and flag can come from.
- **Planner** (`guide/plan.ts`) turns a want into one imperative sentence and a spot. For the guide it works back through what is in the way: a closed exit, a locked door, an item the stage needs first, to a bounded depth. The innermost reason wins. When a shut way cannot be opened the next source is tried, and with nothing at all the guide falls back to the stage's own instruction.
- **How lines** (`guide/how.ts`): `registerHow` keyed by objective type, gate kind or step. The verb matches the prompt the player sees.
- **Refresh** (`guide/index.ts`): recomputed when something changed and on a slow timer. Its state lives in `GameData`, so a loaded save continues exactly.
- **Death text** (`guide/death.ts`): what knocked the player down, where, and what to try.

**A change to the guide is a change to play.** The test player and the guide-following bot walk to the guide's target, so new text or a new target changes how stored games are verified. It needs the replay gate like any simulation rule.
