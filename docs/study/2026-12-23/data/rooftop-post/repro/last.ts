// A state beside the Bell Mailbox with the last Letter, to see the ending in the real player; and what the ending says in Node.
import { readFileSync, writeFileSync } from "node:fs";
import { createSim } from "../../../../packages/sim/src/index"; import { buildWorld } from "../../../../packages/worldgen/src/index";
const b = JSON.parse(readFileSync("study-runs/f/rooftop-post/bundle.json", "utf8")); const spec = b.spec; const world: any = buildWorld(spec, spec.meta.seed);
const f = JSON.parse(readFileSync("study-runs/f/rooftop-post/states/area-clock_tower.json", "utf8")); const zero = { moveX: 0, moveY: 0, aimX: 0, aimY: 0, buttons: 0 };
const s: any = createSim({ spec, world, seed: spec.meta.seed, balance: b.balance } as any); s.load(f.sim); for (let i = 0; i < 120; i++) s.step(zero);
s.inject({ area: "clock_tower", pos: { x: 14.5, y: 23 }, quests: { main_route: 6 } }); for (let i = 0; i < 90; i++) s.step(zero);
console.log(s.state.areaId, s.state.entities.find((e: any) => e.kind === "player")?.x, s.state.guide?.instruction, s.state.mode);
writeFileSync("study-runs/f/rooftop-post/states-last.json", JSON.stringify({ ...f, label: "beside the Bell Mailbox", tick: s.state.tick, sim: s.save() }));
s.drainEvents(); for (let i = 0; i < 200 && s.state.mode !== "won"; i++) s.step({ ...zero, moveX: i < 20 ? -1 : 0, buttons: i > 30 && i % 20 < 3 ? 32 : 0 });
console.log(s.state.mode, JSON.stringify(s.state.player.inventory), JSON.stringify(s.drainEvents().filter((e: any) => e.t === "end")));
