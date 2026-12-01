/**
 * Headless throughput benchmark: 200 active entities (chasers and shooters
 * swarming the player, with projectiles), measured in plain Node.
 * Run: `pnpm --filter @gen/sim perf`. Prints JSON {tps, active}.
 */
import { Button } from "@gen/spec";
import type { Entity } from "../src/entity";
import { spawnEnemy } from "../src/spawn";
import { input } from "../src/testing";
import { bareSpec, game, world } from "../src/test-utils";

const row = "#" + ".".repeat(34) + "#";
const map = ["#".repeat(36), ...Array.from({ length: 20 }, () => row), "#".repeat(36)].join("\n");
const g = game(bareSpec("top"), world({ map, anchors: { start: { x: 18, y: 11 } } }, "top"));
g.d.pl.godMode = true;
for (let i = 0; i < 199; i++) {
  const e = spawnEnemy(g, i % 2 ? "mill_rat" : "paper_wraith", 2 + (i % 20) * 1.6, 2 + Math.floor(i / 20) * 1.9, false)!;
  e.ai.aggro = 40;
  e.hp = e.maxHp = 1e9;
}
const frame = (t: number) => input({ moveX: Math.sin(t / 30), moveY: Math.cos(t / 40), buttons: t % 15 === 0 ? Button.Attack : 0 });
for (let t = 0; t < 600; t++) {
  g.step(frame(t));
  g.drainEvents();
}
const N = 5000;
let active = 0;
const t0 = performance.now();
for (let t = 0; t < N; t++) {
  g.step(frame(t));
  g.drainEvents();
}
const secs = (performance.now() - t0) / 1000;
for (const e of g.state.entities as Entity[]) if (e.active && e.alive) active++;
console.log(JSON.stringify({ tps: Math.round(N / secs), active }));
