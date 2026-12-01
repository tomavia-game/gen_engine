# @gen/worldgen

Seeded level generators. `buildWorld(spec, seed)` turns each spec region into one playable `Area` (collision grid, materials, rooms, spawns, decor, anchors, exits) using the generator for its layout. Geometry never comes from a model. Deterministic: same spec and seed, same world, which matters because the browser rebuilds the world that verification played.

## Entry point

`@gen/worldgen` (`src/index.ts`):

- `buildWorld`, `GENERATORS`: the nine layouts (`side_linear`, `side_vertical`, `side_hub`, `side_arena`, `top_dungeon`, `top_overworld`, `top_arena`, `top_chambers`, `top_town`).
- `planWorld`: region order, abilities on entry to each region, exits and arrivals.
- `checkWorld`, `checkArea`: reachability, jump-envelope and spawn checks on a built world.
- `listSlots`: the art slot keys a world uses.
- `renderAscii`, `renderPpm`: previews.
- `jumper`, `canJump`, `SAFE`: the jump physics shared with the checks.
- `@gen/worldgen/synthetic`: `syntheticSpec`, test specs per layout.

Layout code: `src/side/` (chunk tables per beat, linear, vertical, hub, arena) and `src/top/` (rooms, dungeon, overworld, arena, chambers, town, decor).

## Commands

```bash
pnpm --filter @gen/worldgen typecheck
pnpm vitest run packages/worldgen
pnpm --filter @gen/worldgen preview side_emberwake 1 /tmp/wg   # PNG per area (needs ImageMagick `convert`) and the check report
pnpm --filter @gen/worldgen exec tsx scripts/stress.ts 40 side_hub   # many synthetic specs per layout
```

## Rules and gotchas

- Use the seeded `Rng` in `src/rng.ts`, never `Math.random`.
- Side-view required jumps stay within about 80% of `sideEnvelope` for the abilities the player holds at that point (`planWorld` computes them).
- A key or ability is placed before the gate that needs it.
- Decor is visual only. Generators currently emit about three times more than the renderer draws; the runtime's decor planner thins it.
- `WG_TRACE=1` makes `side_linear` print the chunk it picks for each beat.
