// A state beside Dax for the last talk (Tamo's seat taken), to see the ending in the real player.
import { readFileSync, writeFileSync } from "node:fs";
import { createSim } from "../../../../packages/sim/src/index"; import { buildWorld } from "../../../../packages/worldgen/src/index";
const b = JSON.parse(readFileSync("study-runs/f/palm-castaway/bundle.json", "utf8")); const spec = b.spec; const world: any = buildWorld(spec, spec.meta.seed);
const zero = { moveX: 0, moveY: 0, aimX: 0, aimY: 0, buttons: 0 };
const f = JSON.parse(readFileSync("study-runs/f/palm-castaway/states/the_sail_of_magmaw-1.json", "utf8"));
const s: any = createSim({ spec, world, seed: spec.meta.seed, balance: b.balance } as any); s.load(f.sim);
const dax = world.areas.open.spawns.find((x: any) => x.ref === "dax");
s.inject({ area: "open", pos: { x: dax.x + 3, y: dax.y + 0.5 }, quests: { the_sail_of_magmaw: 2 }, flags: { seat_decided: true, chose_take_tamo: true } }); for (let i = 0; i < 60; i++) s.step(zero);
writeFileSync("study-runs/f/palm-castaway/state-last.json", JSON.stringify({ ...f, stage: 3, label: "beside Dax, Magmaw beaten, Tamo's seat taken", tick: s.state.tick, sim: s.save() })); console.log(s.state.guide?.instruction, s.state.open?.clock?.hour);
