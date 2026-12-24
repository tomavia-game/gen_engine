// A person at the foot of the Blue Door's ladder (Docking Ring, x 94), with and without the Blue Access Card: hold Up.
import { readFileSync } from "node:fs";
import { createSim } from "../../../../packages/sim/src/index";
import { buildWorld } from "../../../../packages/worldgen/src/index";
import { NO_INPUT } from "../../../../packages/spec/src/index";
const R = "study-runs/f/derelict-nine/"; const b = JSON.parse(readFileSync(R + "bundle.json", "utf8"));
for (const [name, items, abilities] of [["no card", {}, []], ["blue card, no boots", { blue_access_card: 1 }, []], ["blue card and boots", { blue_access_card: 1 }, ["wall_jump"]]] as const) {
  const s: any = createSim({ spec: b.spec, world: buildWorld(b.spec, b.spec.meta.seed), seed: b.spec.meta.seed, balance: b.balance, autostart: true } as any);
  s.inject({ items, abilities, noTutorial: true } as any);
  s.inject({ area: "docking_ring", pos: { x: 94.5, y: 39 } });
  let t = 0; const p = () => s.state.entities.find((e: any) => e.kind === "player");
  let min = 99;
  for (; t < 1500 && s.state.areaId === "docking_ring"; t++) { s.step({ ...NO_INPUT, moveY: -1 }); min = Math.min(min, p().y); }
  console.log(name, "->", s.state.areaId, "after", (t / 60).toFixed(1), "s; highest y", min.toFixed(1), "hp", p().hp, s.drainEvents().filter((e: any) => e.t === "hint" && e.about === "locked").map((e: any) => e.text).slice(0, 1));
  if (s.state.areaId === "cargo_shaft") {
    for (let i = 0; i < 2400; i++) s.step({ ...NO_INPUT, moveY: -1 });
    console.log("   guide:", s.state.guide?.instruction, "| quest", s.state.quests.map((q: any) => `${q.id}:${q.stage}`).join(" "), p().x.toFixed(1), p().y.toFixed(1));
  }
}
