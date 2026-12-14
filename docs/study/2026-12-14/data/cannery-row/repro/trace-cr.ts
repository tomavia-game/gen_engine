// Scratch (cannery-row study): replay one mission from a saved state with the verify bot and log stage changes and events.
import { readFileSync } from "node:fs";
import { createSim } from "/home/user/gen_engine/packages/sim/src/index.ts";
import { buildWorld } from "/home/user/gen_engine/packages/worldgen/src/index.ts";
import { parseSpec } from "/home/user/gen_engine/packages/spec/src/index.ts";
import { missionPlan } from "/home/user/gen_engine/packages/verify/src/open/plan.ts";
import { playMission, runOrder } from "/home/user/gen_engine/packages/verify/src/dynamic/open/playtest.ts";
import { sideStarts } from "/home/user/gen_engine/scripts/study/node/open.ts";

const [dir, quest, stateName] = process.argv.slice(2) as [string, string, string | undefined];
const b = JSON.parse(readFileSync(`${dir}/bundle.json`, "utf8"));
const spec = parseSpec(b.spec);
const seed = spec.meta.seed;
const world = buildWorld(spec, seed);
const balance = b.balance ?? {};
const sim = createSim({ spec, world, seed, autostart: true, ...(Object.keys(balance).length ? { balance } : {}) });
const st = JSON.parse(readFileSync(`${dir}/states/${stateName ?? quest}.json`, "utf8"));
sim.load(st.sim);
const realStep = sim.step.bind(sim);
const realDrain = sim.drainEvents.bind(sim);
let last = "";
const t = () => (sim.state.tick / 60).toFixed(1);
const pl = () => { const p = (sim.state as any).player; return p ? `${sim.state.areaId}@${Math.round(p.pos?.x ?? p.x)},${Math.round(p.pos?.y ?? p.y)}` : ""; };
(sim as any).step = (i: any) => {
  realStep(i);
  const q = sim.state.quests.find((x: any) => x.id === quest) as any;
  const k = q ? `${q.state}/${q.stage}/${q.progress}` : "";
  if (k !== last) { console.log(`[${t()}] ${pl()} quest ${quest} -> ${k}  instr: ${JSON.stringify(q?.instruction ?? "")}`); last = k; }
};
(sim as any).drainEvents = () => {
  const ev = realDrain();
  for (const e of ev as any[]) if (!/^(sfx|hit|shot|step|fx|anim|proj|sound)/.test(e.t)) console.log(`[${t()}] ${pl()} ev ${JSON.stringify(e).slice(0, 260)}`);
  return ev;
};
const plan = missionPlan(spec);
const m = runOrder(plan).find((x) => x.quest === quest) ?? sideStarts(spec, plan).starts.find((x) => x.quest === quest)!;
const { run } = playMission(spec, world, seed, m, { balance }, sim);
console.log(JSON.stringify({ outcome: run.outcome, seconds: run.seconds, deaths: run.deaths }));
console.log((run.log ?? []).slice(-60).join("\n"));
