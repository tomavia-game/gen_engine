// What Hollow Orbit says on the way into the Reactor Core and in the Hive Heart's second phase, and what is there.
import { readFileSync } from "node:fs";
import { createSim } from "../../../../packages/sim/src/index";
import { buildWorld } from "../../../../packages/worldgen/src/index";
import { NO_INPUT, Button } from "../../../../packages/spec/src/index";
const R = "study-runs/f/derelict-nine/"; const b = JSON.parse(readFileSync(R + "bundle.json", "utf8"));
const st = JSON.parse(readFileSync(R + "states/boss-hive_heart.json", "utf8"));
const s: any = createSim({ spec: b.spec, world: buildWorld(b.spec, b.spec.meta.seed), seed: b.spec.meta.seed, balance: b.balance, autostart: true } as any);
s.load(st.sim);
const say = () => { for (const e of s.drainEvents()) if (!/move_fx|hit|anim|shot|step|ambience/.test(e.t)) console.log((s.state.tick / 60).toFixed(1), JSON.stringify(e).slice(0, 260)); };
const boss0 = s.state.entities.find((e: any) => e.kind === "boss"); const me0 = s.state.entities.find((e: any) => e.kind === "player");
console.log("boss", boss0?.x, boss0?.y, "player", me0.x, me0.y, s.state.mode);
if (boss0) s.inject({ pos: { x: boss0.x - 8, y: 20 } });
let hit = false;
for (let i = 0; i < 60 * 30; i++) {
  s.step({ ...NO_INPUT, moveX: i < 20 ? 0.3 : 0, buttons: i % 10 < 5 ? Button.Attack : 0 }); say();
  const p = s.state.entities.find((e: any) => e.kind === "player"), h = s.state.entities.find((e: any) => e.kind === "boss");
  p.hp = p.maxHp;
  if (h && !hit && i > 300) { h.hp = h.maxHp * 0.68; hit = true; console.log("-- its health set to 68%, then shot as a player would"); }
  if (h && hit && i % 300 === 0) console.log(s.state.mode, s.state.areaId, p.x.toFixed(0), "minions alive:", s.state.entities.filter((e: any) => e.kind === "enemy" && Math.abs(e.x - h.x) < 30).length, "shield:", JSON.stringify(s.state.boss ?? {}).slice(0, 200), "hp", h.hp);
}
