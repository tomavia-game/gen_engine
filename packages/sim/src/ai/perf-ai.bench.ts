/**
 * Throughput of fifty active enemies of every archetype (mixed, aware of the
 * player, attacking), measured in plain Node like scripts/perf.ts.
 * Run: `node --import tsx src/ai/perf-ai.bench.ts`. Prints JSON {msPerTick, active}.
 */
import { ENEMY_ARCHETYPES } from "@gen/spec";
import type { Entity } from "../entity";
import { spawnEnemy } from "../spawn";
import { input } from "../testing";
import { arena, def } from "./test-arena";

const row = "#" + ".".repeat(38) + "#";
const map = ["#".repeat(40), ...Array.from({ length: 22 }, (_, i) => (i === 11 ? "#" + ".".repeat(19) + "P" + ".".repeat(18) + "#" : row)), "#".repeat(40)].join("\n");
const ids = Object.keys(ENEMY_ARCHETYPES);
const g = arena("top", map, [...ids.map((a) => def(`e_${a}`, a, { aggression: 5, minion: a === "spawner" || a === "splitter" ? "e_walker" : "", flying: a === "swarm" })), def("e_walker", "walker")]);
for (let i = 0; i < 50; i++) {
  const a = ids[i % ids.length]!;
  const e = spawnEnemy(g, `e_${a}`, 4 + (i % 10) * 3.4, 3 + Math.floor(i / 10) * 4.2, false)!;
  e.hp = e.maxHp = 1e9;
  e.ai.aggro = 30;
}
const frame = (t: number) => input({ moveX: Math.sin(t / 30) * 0.05, moveY: 0 });
for (let t = 0; t < 300; t++) {
  g.step(frame(t));
  g.drainEvents();
}
const N = 3000;
const t0 = performance.now();
for (let t = 0; t < N; t++) {
  g.step(frame(t));
  g.drainEvents();
}
const ms = (performance.now() - t0) / N;
let active = 0;
for (const e of g.state.entities as Entity[]) if (e.kind === "enemy" && e.active && e.alive) active++;
console.log(JSON.stringify({ msPerTick: ms, active }));
if (process.env.DBG) console.log((g.state.entities as Entity[]).filter((e) => e.kind === "enemy").map((e) => `${e.arch}:${e.active}:${e.alive}`).join(" "));
