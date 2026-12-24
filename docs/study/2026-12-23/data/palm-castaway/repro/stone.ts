// The first mission's stone: which rock the guide marks from the camp, and the nearest rock the player can reach with both seals shut.
import { readFileSync } from "node:fs";
import { createSim } from "../../../../packages/sim/src/index";
import { buildWorld } from "../../../../packages/worldgen/src/index";
import { Tile } from "../../../../packages/spec/src/index";
const b = JSON.parse(readFileSync("study-runs/f/palm-castaway/bundle.json", "utf8")); const spec = b.spec; const world: any = buildWorld(spec, spec.meta.seed);
const a = world.areas.open, o = a.open, W = a.w, H = a.h, st = a.anchors[world.startAnchor];
const D = (x: number, y: number) => o.districts[o.districtMap[Math.floor(y / o.districtCell) * Math.ceil(W / o.districtCell) + Math.floor(x / o.districtCell)]]?.regionId;
const seen = new Int32Array(W * H).fill(-1), q = [Math.floor(st.y) * W + Math.floor(st.x)]; seen[q[0]!] = 0;
for (let k = 0; k < q.length; k++) { const i = q[k]!, x = i % W; for (const j of [x > 0 ? i - 1 : -1, x < W - 1 ? i + 1 : -1, i - W, i + W]) if (j >= 0 && j < W * H && seen[j]! < 0 && a.tiles[j] === Tile.Empty) { seen[j] = seen[i]! + 1; q.push(j); } }
const rocks: any[] = [];
for (let i = 0; i < W * H; i++) if (world.blocks[o.block[i]] === "gray_stone") { const x = i % W, y = Math.floor(i / W); const steps = Math.min(...[i - 1, i + 1, i - W, i + W].map((j) => (seen[j]! >= 0 ? seen[j]! : 1e9))); rocks.push({ x, y, d: Math.round(Math.hypot(x - 72, y - 92)), steps, in: D(x, y) }); }
rocks.sort((p, r) => p.d - r.d); console.log("nearest by straight line", JSON.stringify(rocks.slice(0, 4))); rocks.sort((p, r) => p.steps - r.steps); console.log("nearest on foot, seals shut", JSON.stringify(rocks.slice(0, 3)));
const s: any = createSim({ spec, world, seed: spec.meta.seed, balance: b.balance } as any);
const step = (e: any = {}) => s.step({ moveX: 0, moveY: 0, aimX: 0, aimY: 0, buttons: 0, ...e });
for (let k = 0; k < 6; k++) for (let i = 0; i < 12; i++) step(i === 0 ? { ui: { type: k ? "dialogue_advance" : "start" } } : {});
for (const [px, py, inv] of [[76, 96, { log: 4 }], [76, 96, { wood_pick: 1, log: 4 }], [76, 96, { wood_pick: 1, plank: 4, fibre: 4 }], [76, 96, { wood_pick: 1, plank: 8, fibre: 4, workbench_item: 1 }], [110, 90, { wood_pick: 1, plank: 8, fibre: 4 }], [90, 120, { wood_pick: 1, plank: 8, fibre: 4 }], [90, 145, { wood_pick: 1, plank: 8, fibre: 4 }]] as const) {
  s.inject({ area: "open", pos: { x: px, y: py }, items: inv, inventory: inv, quests: { tools_from_driftwood: 1 } }); for (let i = 0; i < 30; i++) step();
  const g = s.state.guide; console.log(px, py, JSON.stringify(inv), "->", g.instruction, "|", g.reason, "|", g.how, "|", JSON.stringify(g.target), "| after", JSON.stringify(g.after));
}
let near = [1e9, 0, 0]; for (let i = 0; i < W * H; i++) if (seen[i]! >= 0) { const d = Math.hypot((i % W) - 125, Math.floor(i / W) - 79); if (d < near[0]!) near = [d, i % W, Math.floor(i / W)]; }
console.log("closest a person can get to the marked rock:", near.map((v) => Math.round(v * 10) / 10).join(" "), "tiles");
const N = Object.entries(Tile).filter(([, v]) => typeof v === "number"); for (let y = 72; y < 86; y++) { let r = ""; for (let x = 100; x < 132; x++) { const i = y * W + x; r += seen[i]! >= 0 ? "." : world.blocks[o.block[i]] === "gray_stone" ? "S" : o.block[i] ? "b" : a.tiles[i] === Tile.Empty ? "," : a.tiles[i] === Tile.Water ? "~" : "#"; } console.log(y, r); }
