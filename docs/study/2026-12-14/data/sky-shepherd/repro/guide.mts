import { readFileSync } from "node:fs";
import { parseSpec } from "/home/user/gen_engine/packages/spec/src/index.ts";
import { buildWorld } from "/home/user/gen_engine/packages/worldgen/src/index.ts";
import { createSim } from "/home/user/gen_engine/packages/sim/src/index.ts";
import { missionPlan } from "/home/user/gen_engine/packages/verify/src/open/plan.ts";
import { startInjection, startPlacement } from "/home/user/gen_engine/packages/verify/src/dynamic/open/start.ts";
import { missionDirector } from "/home/user/gen_engine/packages/verify/src/dynamic/open/director.ts";
import { OpenBot } from "/home/user/gen_engine/packages/verify/src/dynamic/open/bot.ts";
import { sideStarts } from "/home/user/gen_engine/scripts/study/node/open.ts";
const spec = parseSpec(JSON.parse(readFileSync(process.argv[2]!, "utf8")).spec);
const seed = spec.meta.seed; const quest = process.argv[3]!; const secs = Number(process.argv[4] ?? 14);
const world = buildWorld(spec, seed);
const { starts } = sideStarts(spec, missionPlan(spec));
const start = starts.find((m) => m.quest === quest)!;
const sim = createSim({ spec, world, seed, autostart: true });
const place = startPlacement(spec, world, start)!; const inj = startInjection(spec, start); inj.area = place.area; inj.pos = place.pos; sim.inject(inj); sim.drainEvents();
const bot = new OpenBot(sim, spec, { seed }); bot.quest = quest; bot.director = missionDirector(quest); bot.accept = (q) => q === quest;
let last = "";
const t0 = sim.state.tick;
bot.run(() => {
  const s: any = sim.state; const p = s.entities.find((e: any) => e.id === s.player.entity);
  const g = s.guide; const line = `${s.areaId} me=${p?.x.toFixed(0)},${p?.y.toFixed(0)} drv=${!!s.open?.vehicle} timer=${JSON.stringify(s.quests.find((q:any)=>q.id===quest)?.timer ?? null)} guide=${g?.instruction} target=${JSON.stringify(g?.target)}`;
  if ((s.tick - t0) % 15 === 0 && line !== last) { console.log(((s.tick - t0) / 60).toFixed(2), line); last = line; }
  return (s.tick - t0) > secs * 60;
}, secs + 5);
