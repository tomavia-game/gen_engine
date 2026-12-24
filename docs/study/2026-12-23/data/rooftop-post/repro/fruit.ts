// At the Fruit Stall Mailbox with the Sneakers in hand: press E from where the real player stood, on each side.
import { readFileSync } from "node:fs";
import { createSim } from "../../../../packages/sim/src/index"; import { buildWorld } from "../../../../packages/worldgen/src/index";
const b = JSON.parse(readFileSync("study-runs/f/rooftop-post/bundle.json", "utf8")); const spec = b.spec; const world: any = buildWorld(spec, spec.meta.seed);
const zero = { moveX: 0, moveY: 0, aimX: 0, aimY: 0, buttons: 0 };
for (const x of [235.5, 236.3, 237.5, 238.5, 239.7]) {
  const s: any = createSim({ spec, world, seed: spec.meta.seed, balance: b.balance } as any);
  s.load(JSON.parse(readFileSync("study-runs/f/rooftop-post/states/area-market_awnings.json", "utf8")).sim);
  s.inject({ area: "market_awnings", pos: { x, y: 26 }, items: { spring_sneakers: 1 } }); for (let i = 0; i < 60; i++) s.step(zero);
  const g0 = s.state.guide?.instruction; s.drainEvents(); for (let i = 0; i < 4; i++) s.step({ ...zero, buttons: 32 }); for (let i = 0; i < 30; i++) s.step(zero);
  console.log(x, "|", g0, "|", JSON.stringify(s.state.player.inventory), "|", JSON.stringify(s.drainEvents().filter((e: any) => e.text).map((e: any) => e.text)));
}
