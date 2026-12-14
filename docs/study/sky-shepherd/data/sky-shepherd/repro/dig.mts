// Study dig for sky-shepherd: chain the story, then the two failing activities, with full logs and probes.
import { OpenBot } from "/home/user/gen_engine/packages/verify/src/dynamic/open/bot.ts";
import { readFileSync } from "node:fs";
import { parseSpec } from "/home/user/gen_engine/packages/spec/src/index.ts";
import { buildWorld } from "/home/user/gen_engine/packages/worldgen/src/index.ts";
import { missionPlan } from "/home/user/gen_engine/packages/verify/src/open/plan.ts";
import { playMission, runOrder } from "/home/user/gen_engine/packages/verify/src/dynamic/open/playtest.ts";
import { sideStarts } from "/home/user/gen_engine/scripts/study/node/open.ts";

const bundle = JSON.parse(readFileSync(process.argv[2]!, "utf8"));
const spec = parseSpec(bundle.spec);
const seed = Number(process.argv[3] ?? spec.meta.seed);
const want = (process.argv[4] ?? "").split(",").filter(Boolean);
const world = buildWorld(spec, seed);
const plan = missionPlan(spec);
const main = runOrder(plan).filter((m) => m.kind === "story" || m.kind === "finale");
const probe = (sim: any, tag: string) => {
  const s = sim.state;
  const ents = s.entities.filter((e: any) => ["dot", "fennel", "rook", "barley", "rumble", "tamsin", "pip"].includes(e.ref) || e.kind === "boss");
  console.log(`  [${tag}] area=${s.areaId} mode=${s.mode} hp=${s.player.hp}/${s.player.maxHp} inv=${JSON.stringify(s.player.inventory)} weapons=${JSON.stringify(s.player.weapons)} ending=${JSON.stringify(s.open?.ending ?? s.ending ?? null)}`);
  for (const e of ents) console.log(`    ent ${e.kind} ${e.ref} at ${e.x.toFixed(1)},${e.y.toFixed(1)} hp=${e.hp ?? "?"} flags=${e.flags}`);
};
let prev: any;
for (const m of main) {
  const { run, sim } = playMission(spec, world, seed, m, {}, prev);
  console.log(`== ${m.quest} ${run.outcome} ${run.seconds}s retries ${run.retries} deaths ${run.deaths}`);
  if (want.includes(m.quest) || want.includes("all")) console.log(run.log.join("\n"));
  probe(sim, m.quest);
  prev = run.outcome === "done" ? sim : undefined;
  if (!prev) break;
}
const { starts } = sideStarts(spec, plan);
for (const m of starts) {
  if (want.length && !want.includes(m.quest) && !want.includes("all")) continue;
  const { run, sim } = playMission(spec, world, seed, m, {});
  console.log(`== side ${m.quest} ${run.outcome} ${run.seconds}s retries ${run.retries}`);
  console.log(run.log.slice(0, 120).join("\n"));
  probe(sim, m.quest);
}

if (process.env.AFTER && prev) {
  
  const sim = prev;
  console.log("== after finale: mode", sim.state.mode);
  console.log("guide:", JSON.stringify(sim.state.guide));
  console.log("boss:", JSON.stringify(sim.state.boss ?? null));
  console.log("quests:", JSON.stringify(sim.state.quests.filter((q:any)=>q.state!=="done").map((q:any)=>[q.id,q.state])));
  const bot = new OpenBot(sim, spec, { seed });
  bot.director = (b:any) => { const g = (sim.state as any).guide; const boss = sim.state.entities.find((e:any)=>e.kind==="boss"); return boss ? { goal: { kind: "boss", why: "boss", ref: boss.ref, area: sim.state.areaId, x: boss.x, y: boss.y } as any, label: "boss" } : { goal: { kind: "stuck", why: "no boss", note: "" }, label: "x" }; };
  const res = bot.run(() => sim.state.mode === "won", 240);
  console.log("after-finale bot:", res.outcome, res.seconds, "deaths", res.deaths, JSON.stringify(res.stuck ?? null));
  console.log(res.log.slice(-40).join("\n"));
  probe(sim, "after");
}
