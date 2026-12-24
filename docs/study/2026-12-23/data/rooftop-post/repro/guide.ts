// What the guide tells the player as each delivery begins (from the bot's own states, area by area).
import { readFileSync } from "node:fs";
import { createSim } from "../../../../packages/sim/src/index";
import { buildWorld } from "../../../../packages/worldgen/src/index";
const b = JSON.parse(readFileSync("study-runs/f/rooftop-post/bundle.json", "utf8")); const spec = b.spec; const world: any = buildWorld(spec, spec.meta.seed);
const zero = { moveX: 0, moveY: 0, aimX: 0, aimY: 0, buttons: 0 };
for (const f of ["start", "area-market_awnings", "area-laundry_lanes", "area-lighthouse_pier", "area-clock_tower"]) {
  const s: any = createSim({ spec, world, seed: spec.meta.seed, balance: b.balance } as any);
  s.load(JSON.parse(readFileSync(`study-runs/f/rooftop-post/states/${f}.json`, "utf8")).sim);
  for (let i = 0; i < 120; i++) s.step(zero);
  const g = s.state.guide; console.log(`${f}: ${g?.instruction} | ${g?.reason} | target ${JSON.stringify(g?.target)} | letters ${s.state.player.inventory.letter} | after ${JSON.stringify(g?.after)}`);
}
// Beside the Washline Mailbox with letters in the bag, and without the Sail Jacket.
const s: any = createSim({ spec, world, seed: spec.meta.seed, balance: b.balance } as any);
s.load(JSON.parse(readFileSync(`study-runs/f/rooftop-post/states/area-laundry_lanes.json`, "utf8")).sim);
s.inject({ area: "laundry_lanes", pos: { x: 12.5, y: 23 } }); for (let i = 0; i < 60; i++) s.step(zero);
const show = (t: string) => console.log(t, s.state.guide?.instruction, "|", s.state.guide?.reason, "|", JSON.stringify(s.state.guide?.target), JSON.stringify(s.state.player.abilities), JSON.stringify(s.state.player.inventory));
show("beside the mailbox:"); s.drainEvents(); for (let i = 0; i < 4; i++) s.step({ ...zero, buttons: 32 }); for (let i = 0; i < 60; i++) s.step(zero);
console.log(JSON.stringify(s.drainEvents().filter((e: any) => /toast|object|quest|hint/.test(e.t)).map((e: any) => e.text ?? e.t + ":" + (e.ref ?? "")))); show("after one press of E:");
