/**
 * Open-world tick cost (docs/OPENWORLD.md: at most 0.3 ms per tick with 220 live
 * entities, about 3,300 ticks per second). Run in plain Node, not vitest, whose module
 * transform slows cross-module calls:
 *
 *   node --import tsx packages/sim/src/open/core/perf-open.ts [fixture id]
 *
 * Plays each open fixture on the hand-built test world loaded past the entity cap:
 * standing where streaming fills the cap; standing in a worst-case crowd topped up to
 * OPEN.maxEntities with enemies all around the player (the ones near enough wake and
 * fight); and driving across the map at top car speed (streaming in and out the whole
 * way). Prints one JSON line per fixture.
 */
import { OPEN } from "@gen/spec";
import { OPEN_FIXTURES } from "@gen/spec/fixtures";
import { Game } from "../../game";
import { input } from "../../testing";
import { spawnEnemy } from "../../spawn";
import { openTestWorld } from "./testworld";

const ids = process.argv[2] ? [process.argv[2]] : Object.keys(OPEN_FIXTURES);
const console_warn = console.warn;
console.warn = () => {};

for (const id of ids) {
  const spec = OPEN_FIXTURES[id]!;
  const world = openTestWorld(spec, 1, { filler: 30, camps: 8 });
  const g = new Game({ spec, world, seed: 1, autostart: true });
  g.inject({ godMode: true });
  const N = g.area.w;
  const idle = input({});
  // The middle of the map, on a road crossing, away from home's safe circle.
  g.inject({ pos: { x: Math.floor(N / 64) * 32 + 2.5, y: Math.floor(N / 64) * 32 + 2.5 } });
  for (let i = 0; i < 300; i++) g.step(idle);

  // Standing in a full crowd.
  let t0 = performance.now();
  let liveSum = 0;
  const STAND = 6000;
  for (let i = 0; i < STAND; i++) {
    g.step(idle);
    g.drainEvents();
    liveSum += g.state.entities.length;
  }
  const standMs = (performance.now() - t0) / STAND;
  const standLive = liveSum / STAND;

  // Worst case: top up to exactly OPEN.maxEntities with enemies around the player, all awake.
  const foes = spec.regions.flatMap((r) => r.enemies.map((m) => m.enemy));
  let k = 0;
  while (g.state.entities.length < OPEN.maxEntities && k < 1000) {
    const ang = k * 2.399;
    const r = 4 + (k % 12);
    spawnEnemy(g, foes[k % foes.length]!, g.player.x + Math.cos(ang) * r, g.player.y + Math.sin(ang) * r, false);
    k++;
  }
  t0 = performance.now();
  liveSum = 0;
  let crowdMax = 0;
  const CROWD = 3000;
  for (let i = 0; i < CROWD; i++) {
    g.step(idle);
    g.drainEvents();
    liveSum += g.state.entities.length;
    crowdMax = Math.max(crowdMax, g.state.entities.length);
  }
  const crowdMs = (performance.now() - t0) / CROWD;
  const crowdLive = liveSum / CROWD;

  if (!g.area.open) throw new Error("perf-open: the player left the open area");
  // Driving across the map at 25 tiles per second.
  const speed = 25 / 60;
  const path = [{ x: 10, y: 10 }, { x: N - 10, y: N - 10 }, { x: 10, y: N - 10 }, { x: N - 10, y: 10 }];
  let ticks = 0;
  let max = 0;
  let min = Infinity;
  const samples: number[] = [];
  t0 = performance.now();
  for (let leg = 1; leg < path.length; leg++) {
    const a = path[leg - 1]!;
    const b = path[leg]!;
    const len = Math.hypot(b.x - a.x, b.y - a.y);
    for (let t = 0; t < len; t += speed) {
      g.player.x = a.x + ((b.x - a.x) * t) / len;
      g.player.y = a.y + ((b.y - a.y) * t) / len;
      g.step(idle);
      g.drainEvents();
      ticks++;
      const n = g.state.entities.length;
      if (ticks > OPEN.streamEvery) {
        max = Math.max(max, n);
        min = Math.min(min, n);
      }
      if (ticks % 120 === 0) samples.push(n);
    }
  }
  const driveMs = (performance.now() - t0) / ticks;
  if (!g.area.open) throw new Error("perf-open: the drive left the open area");
  console.log(
    JSON.stringify({
      id,
      stand: { msPerTick: +standMs.toFixed(4), tps: Math.round(1000 / standMs), live: Math.round(standLive) },
      crowd: { msPerTick: +crowdMs.toFixed(4), tps: Math.round(1000 / crowdMs), live: Math.round(crowdLive), max: crowdMax },
      drive: { msPerTick: +driveMs.toFixed(4), tps: Math.round(1000 / driveMs), ticks, live: { min, max }, samples },
    }),
  );
}
console.warn = console_warn;
