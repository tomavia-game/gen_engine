// One press at a time beside the Lion Rock Photo Blind: what each press does to the photo count.
import { readFileSync } from "node:fs";
import { createSim } from "../../../../packages/sim/src/index";
import { buildWorld } from "../../../../packages/worldgen/src/index";
import { NO_INPUT, Button } from "../../../../packages/spec/src/index";
const b = JSON.parse(readFileSync("study-runs/f/savanna-lens/bundle.json", "utf8")); const world: any = buildWorld(b.spec, b.spec.meta.seed);
for (const ref of ["lion_blind", "giraffe_blind", "elephant_blind"]) for (const have of [0, 2]) {
  const s: any = createSim({ spec: b.spec, world, seed: b.spec.meta.seed, balance: b.balance, autostart: true } as any);
  if (have) s.inject({ items: { wildlife_photo: have }, noTutorial: true });
  const g = world.areas.open.spawns.find((x: any) => x.ref === ref);
  s.inject({ area: "open", pos: { x: g.x, y: g.y + 1.2 } }); for (let i = 0; i < 30; i++) s.step(NO_INPUT); s.drainEvents();
  const n = () => s.state.player.inventory.wildlife_photo ?? 0;
  console.log(`== ${ref}, ${have} photos in the bag. Near:`, s.state.entities.filter((e: any) => e.kind !== "player" && Math.hypot(e.x - g.x, e.y - g.y) < 3).map((e: any) => `${e.kind}:${e.ref}:${e.variant}:${e.anim}`).join(", "));
  for (let k = 0; k < 4; k++) {
    s.step({ ...NO_INPUT, buttons: Button.Interact }); for (let i = 0; i < 30; i++) s.step(NO_INPUT);
    console.log(`press ${k + 1}: photos ${n()}`, s.drainEvents().filter((e: any) => !/move_fx|ambience/.test(e.t)).map((e: any) => JSON.stringify(e).slice(0, 170)).join(" "));
  }
}
