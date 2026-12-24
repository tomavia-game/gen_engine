// From the Vine Temple back to Rosa with the vine seal broken: can the player walk it?
import { readFileSync } from "node:fs";
import { createSim } from "../../../../packages/sim/src/index"; import { buildWorld } from "../../../../packages/worldgen/src/index";
const b = JSON.parse(readFileSync("study-runs/f/palm-castaway/bundle.json", "utf8")); const spec = b.spec; const world: any = buildWorld(spec, spec.meta.seed);
const s: any = createSim({ spec, world, seed: spec.meta.seed, balance: b.balance } as any); s.load(JSON.parse(readFileSync("study-runs/f/palm-castaway/states/break_the_basalt.json", "utf8")).sim);
s.step({ moveX: 0, moveY: 0, aimX: 0, aimY: 0, buttons: 0 });
const a = world.areas.open, W = a.w, H = a.h; const seen = new Int32Array(W * H).fill(-1); const pl = s.state.entities.find((e: any) => e.kind === "player"), p = { x: pl.x, y: pl.y };
const solid = (x: number, y: number) => (s.solidAt ? s.solidAt(x, y) : a.tiles[y * W + x] !== 0);
const q = [Math.floor(p.y) * W + Math.floor(p.x)]; seen[q[0]!] = 0;
for (let k = 0; k < q.length; k++) { const i = q[k]!, x = i % W; for (const j of [x > 0 ? i - 1 : -1, x < W - 1 ? i + 1 : -1, i - W, i + W]) if (j >= 0 && j < W * H && seen[j]! < 0 && !solid(j % W, Math.floor(j / W))) { seen[j] = seen[i]! + 1; q.push(j); } }
console.log("from", p, "tiles reached", q.length, "steps to Rosa", seen[92 * W + 72], seen[91 * W + 73], "| methods", Object.keys(s).join(" "));
console.log("doors", JSON.stringify(s.state.entities.filter((e: any) => /door|seal/.test(e.id + e.ref)).map((e: any) => [e.id, e.pos ?? [e.x, e.y], e.state, e.open])).slice(0, 700));
