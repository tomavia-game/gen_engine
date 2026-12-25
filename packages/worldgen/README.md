# @gen/worldgen

<!-- paths: packages/worldgen/src -->

Seeded level generators. `buildWorld(spec, seed)` turns each spec region into one playable `Area` (collision grid, materials, rooms, spawns, decor, anchors, exits) with the generator for its layout. Geometry never comes from a model.

## Entry points (`src/index.ts`)

- `buildWorld`, `GENERATORS`: one generator per layout. The `top_open` districts of an open-world game build together.
- `planWorld`: region order, the abilities held on entry to each region, exits and arrivals.
- `checkWorld`, `checkArea`, `checkOpenWorld`: reachability, jump-envelope and spawn checks on a built world.
- `listSlots`: the art slot keys a world uses.
- `renderAscii`, `renderPpm`, `renderOpenPpm`: previews.
- `jumper`, `canJump`: the jump physics shared with the checks.
- `@gen/worldgen/synthetic`: test specs per layout.

| Folder | Holds |
|---|---|
| `side/` | Side-view layouts built from chunk tables per pacing beat |
| `top/` | Top-view layouts: rooms, dungeon, overworld, arena, chambers, town |
| `open/` | The seamless open world ([docs/OPENWORLD.md](../../docs/OPENWORLD.md#generation)) |
| `check/` | The world checks |
| `density.ts` | Tops a region up to a minimum of enemies along the route (`RAMP`) |

## Rules

- **Determinism.** Use the seeded `Rng` in `rng.ts`. Never `Math.random`, never the clock. The browser rebuilds the world from `(spec, seed)`, so a nondeterministic generator would make the world people play differ from the one the bots verified.
- **Each step forks its own RNG stream**, so a new step does not shift the output of existing ones. A step added for an optional spec field runs only when the field is set.
- **Geometry fits the player.** A required side-view jump stays within about 80% of `sideEnvelope` for the abilities the player holds at that point.
- **A key or ability is placed before the gate that needs it.**
- **People are seen.** From `GEN_PEOPLE_SEEN` on the world check reports a person covered by a building or a prop, and a dungeon's way out that stands in the way back (`crossedWays`).
- **A change that alters a stored game's built world** goes behind the next generator version ([docs/SPEC.md](../../docs/SPEC.md#versions)).
- **Decor is visual only.** Generators emit more than the renderer draws; the runtime's decor planner thins it.

## Signature sites

With `spec.signature`, `src/mechanics/sites/` puts places that need the power on the main route of every region.

- A kind (`sites/kinds/`) draws a `Cut` in local coordinates: forward and up in side view, forward and across in top view. `pieceOf` turns it into a `Piece`, and `placeSlab` sets one or more pieces into an area as a new slab at the arrival edge, or part of the way along a `side_linear` level. Existing rooms are not carved.
- `siteEnv` holds the widest gap, highest rise and longest dash the player can ever have in that game, with every ability it hands out. A kind uses it to be impassable without the power and returns `null` when it cannot be; the next kind is tried. A region takes the kinds the game has shown least.
- The first region teaches, later ones test or twist, and the finale is an area of its own, `<region>__finale`. `buildFinale` picks its shape from `signature.finale`.
- `registerSiteMaker(power, make)` adds the sites of another power: return a `Piece` for a region and a role.
- `siteLab(spec, { kind, seed })` builds a world with one site, for tests.
- **Pour.** `src/mechanics/pour/` is the site maker for `pour`. A kind in `side.ts` or `top.ts` draws a `Stamp` of tiles, materials and links; `table.ts` lists the kinds with their substance, second substance, views and roles. `pourLab(spec, kind, seed)` builds one alone.
- **Materials everywhere else.** With `pour`, `pour/scatter.ts` lays brush, planks, metal, oil and puddles by the region's look (`dressFor`), away from exits, people, sites and boss rooms. A pond can freeze only when the ice reaches no new ground. `spentIssues` checks the world again with everything burnt and melted, and loose planks go if the way would not hold.
- With `world_swap`, `src/mechanics/versions.ts` also puts enemies on the open road in one version or the other, never one a quest names or one in a locked room, and only on cells that hold no tile, because a phase cell takes its tile out of the other version.
- A heist's ways in never open inside a site (`waysOf`), and each starts beyond a site of the region outside when there is room (`beforeSites`), so every way in needs the power. Lasting changes leave sites and the finale area alone.

## Open worlds: what the sim, renderers and bots rely on

- **Exactness.** Nothing in `open/` uses transcendental `Math` functions, `**`, the clock or `Math.random` (`open/hygiene.test.ts`). Golden hashes in `open/open.test.ts` pin both reference worlds.
- **Districts.** `OpenArea.districtMap` is authoritative; `districtAt` reads it. A sealed district's barrier lies entirely inside its own cells.
- **Crossings.** A district behind a gate is sealed along its whole border with one crossing per connected neighbour, on the road between their centres.
- **Doors.** A building with an interior has its entrance cell inside the footprint with an `Exit` whose trigger reaches a little into the street (`doorTrigger` in `open/pois.ts`), so walking into the facade at the door goes in. Interiors are wired both ways.
- **Roads.** `OpenArea.roads` is one connected graph and every POI door is a node.
- **Vehicles.** Parked vehicles stand on road tiles with `props.dir` in radians (x right, y down, 0 is east).
- **Spawns.** Authored objects stand clear of people, so Interact by a giver talks to the giver.
- **Elevation** is visual only.
- **Exploration** runs last on its own fork and only with `open.explore`, so a world without it is byte for byte unchanged.

## Commands

```bash
pnpm --filter @gen/worldgen typecheck
pnpm vitest run packages/worldgen
pnpm --filter @gen/worldgen preview side_emberwake 1 /tmp/wg                      # image per area and the check report
pnpm --filter @gen/worldgen exec tsx scripts/stress.ts 40 side_hub                # many synthetic specs per layout
pnpm --filter @gen/worldgen exec tsx scripts/preview-open.ts all 1,2,3 /tmp/ow    # maps of both reference worlds, with timings
```

`WG_TRACE=1` makes `side_linear` print the chunk it picks for each beat.
