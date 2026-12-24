import { readFileSync } from "node:fs";
import { parseSpec, Button } from "../../../../packages/spec/src/index.ts";
import { buildWorld } from "../../../../packages/worldgen/src/index.ts";
import { createSim } from "../../../../packages/sim/src/index.ts";
const D = "/home/user/gen_engine/study-runs/f/derelict-nine/repro/specs/";
function mk(f: string, start: any) {
  const spec = parseSpec(JSON.parse(readFileSync(D + f, "utf8")).spec);
  const w: any = buildWorld(spec, spec.meta.seed); const a = w.areas.docking_ring;
  a.anchors.start = start; a.spawns = a.spawns.filter((s: any) => s.kind !== "enemy");
  return createSim({ spec, world: w, seed: 1, autostart: true } as any);
}
const me = (s: any) => s.state.entities.find((e: any) => e.id === s.state.player.entity);
// 1. a chest and the seal's switch on one spot: press Interact ten times
{ const sim: any = mk("nosecret-s1.json", { x: 11, y: 13 });
  for (let i = 0; i < 20; i++) { for (let t = 0; t < 30; t++) { sim.step({ moveX: 0, moveY: 0, aimX: 0, aimY: 0, buttons: t < 4 ? Button.Interact : 0 } as any); for (const e of sim.drainEvents()) if (["object", "pickup", "toast", "flag"].includes(e.t)) console.log(i, JSON.stringify(e).slice(0, 160)); } }
  console.log("me", me(sim).x, me(sim).y, "seal flag", sim.state.flags?.docking_ring_seal_9, "prompt", JSON.stringify(sim.state.prompt ?? sim.state.interact ?? null)); }
// 2. the breakable wall in the doorway: what a gun does, standing and jumping
for (const mode of ["stand", "jump"]) { const sim: any = mk("base-s1.json", { x: 27.5, y: 13 }); let through = -1, low = -1, up = -1;
  for (let t = 0; t < 60 * 60; t++) { let b = 0; if (t % 12 < 6) b |= Button.Attack; if (mode === "jump" && t % 60 < 14) b |= Button.Jump;
    sim.step({ moveX: -1, moveY: 0, aimX: 0, aimY: 0, buttons: b } as any); sim.drainEvents();
    if (low < 0 && !sim.solidAt(23.5, 12.5)) low = t / 60; if (up < 0 && !sim.solidAt(23.5, 11.5)) up = t / 60; if (through < 0 && me(sim).x < 22) through = t / 60; }
  console.log(mode, { low, up, through, x: me(sim).x, y: me(sim).y, h: me(sim).h }); }
