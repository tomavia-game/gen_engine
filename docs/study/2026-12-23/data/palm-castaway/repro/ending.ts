// Take Tamo on the raft, or refuse him: which ending does the last talk with Dax give?
import { readFileSync } from "node:fs";
import { createSim } from "../../../../packages/sim/src/index";
import { buildWorld } from "../../../../packages/worldgen/src/index";
const b = JSON.parse(readFileSync("study-runs/f/palm-castaway/bundle.json", "utf8")); const spec = b.spec; const world: any = buildWorld(spec, spec.meta.seed);
const zero = { moveX: 0, moveY: 0, aimX: 0, aimY: 0, buttons: 0 };
for (const took of [true, false]) {
  const s: any = createSim({ spec, world, seed: spec.meta.seed, balance: b.balance } as any);
  s.load(JSON.parse(readFileSync("study-runs/f/palm-castaway/states/the_sail_of_magmaw-1.json", "utf8")).sim);
  const dax = world.areas.open.spawns.find((x: any) => x.ref === "dax");
  s.inject({ area: "open", pos: { x: dax.x + 1, y: dax.y + 0.5 }, quests: { the_sail_of_magmaw: 2 }, flags: { seat_decided: true, chose_take_tamo: took } });
  for (let i = 0; i < 30; i++) s.step(zero);
  console.log("took Tamo:", took, "| flag", s.state.flags.chose_take_tamo, "|", s.state.guide?.instruction, "| bag has a Sail:", s.state.player.inventory.sail ?? 0, "raft parts", s.state.player.inventory.raft_part);
  for (let i = 0; i < 400 && s.state.mode !== "won"; i++) s.step({ ...zero, buttons: i % 20 === 0 && !s.state.dialogue ? 32 : 0, ...(s.state.dialogue && i % 10 === 0 ? { ui: { type: "dialogue_advance" } } : {}) });
  console.log("  ", s.state.mode, JSON.stringify(s.state.end ?? s.state.endText ?? ""), Object.keys(s.state.flags).filter((f: string) => f.startsWith("ending")));
  for (const e of s.drainEvents()) if (e.t === "end") console.log("  ", JSON.stringify(e));
}
