// What Kai carries at the first tick, where the first mission's stone marker points, and whether that spot can be reached.
import { readFileSync } from "node:fs";
import { createSim } from "../../../../packages/sim/src/index";
import { buildWorld } from "../../../../packages/worldgen/src/index";
const b = JSON.parse(readFileSync("study-runs/f/palm-castaway/bundle.json", "utf8")); const spec = b.spec; const world: any = buildWorld(spec, spec.meta.seed);
const s: any = createSim({ spec, world, seed: spec.meta.seed, balance: b.balance } as any);
const step = (o: any = {}) => s.step({ moveX: 0, moveY: 0, aimX: 0, aimY: 0, buttons: 0, ...o });
step(); console.log("start", s.state.mode, JSON.stringify(s.state.player.inventory), "weapons", JSON.stringify(s.state.player.weapons));
for (let k = 0; k < 6; k++) for (let i = 0; i < 12; i++) step(i === 0 ? { ui: { type: k ? "dialogue_advance" : "start" } } : {});
console.log("playing", s.state.mode, JSON.stringify(s.state.player.inventory), JSON.stringify(s.state.guide).slice(0, 500));
console.log(JSON.stringify(s.state.quests.map((q: any) => [q.id, q.state])));
