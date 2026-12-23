import { readFileSync } from "node:fs";
import { parseSpec, Tile, Button } from "../../../../packages/spec/src/index.ts";
import { buildWorld } from "../../../../packages/worldgen/src/index.ts";
import { createSim } from "../../../../packages/sim/src/index.ts";
const D = "/home/user/gen_engine/study-runs/f/derelict-nine/repro/specs/";
function run(kind: string, mode: string) {
  const spec = parseSpec(JSON.parse(readFileSync(D + "base-s1.json", "utf8")).spec);
  spec.weapons[0]!.kind = kind as any;
  const w: any = buildWorld(spec, 1); const a = w.areas.docking_ring;
  a.anchors.start = { x: 27.5, y: 13 }; a.spawns = a.spawns.filter((s: any) => s.kind !== "enemy");
  const sim = createSim({ spec, world: w, seed: 1 } as any);
  const tile = (y: number) => a.tiles && (sim.state as any) && sim.solidAt(23.5, y + 0.5);
  let gone11 = -1, gone12 = -1, past = -1;
  for (let t = 0; t < 60 * 30; t++) {
    const me: any = sim.state.entities?.find?.((e: any) => e.id === (sim.state.player as any).id) ?? (sim.state as any).player;
    let buttons = 0; const x = me.x ?? 0;
    if (mode === "bot") { if ((t & 7) === 0) buttons |= Button.Attack; }
    if (mode === "hold") { if (t % 90 < 80) buttons |= Button.Attack; }
    if (mode === "jump") { if (t % 90 < 80) buttons |= Button.Attack; if (t % 90 > 72 && t % 90 < 88) buttons |= Button.Jump; }
    if (mode === "jumptap") { if (t % 40 < 14) buttons |= Button.Jump; if (t % 4 === 0) buttons |= Button.Attack; }
    sim.step({ moveX: -1, moveY: 0, aimX: 0, aimY: 0, buttons } as any); sim.drainEvents();
    if (gone11 < 0 && !tile(11)) gone11 = t / 60; if (gone12 < 0 && !tile(12)) gone12 = t / 60;
    if (past < 0 && x && x < 22) past = t / 60;
  }
  console.log(kind, mode, "upper tile broken at", gone11, "lower tile broken at", gone12, "player through at", past);
}
for (const k of ["ranged_charge", "ranged_shot", "melee_swing", "boomerang", "beam"]) for (const m of ["bot", "hold", "jump", "jumptap"]) try { run(k, m); } catch (e) { console.log(k, m, (e as Error).message.slice(0, 200)); }
