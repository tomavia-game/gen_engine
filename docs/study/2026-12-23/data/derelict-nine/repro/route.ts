import { readFileSync } from "node:fs";
import { parseSpec } from "../../../../packages/spec/src/index.ts";
import { buildWorld } from "../../../../packages/worldgen/src/index.ts";
import { createSim } from "../../../../packages/sim/src/index.ts";
import { Bot } from "../../../../packages/verify/src/dynamic/bot.ts";
import { runStatic } from "../../../../packages/verify/src/static.ts";
const [f, stopAt] = process.argv.slice(2);
const st = runStatic(parseSpec(JSON.parse(readFileSync(f!, "utf8")).spec), {}); const spec = st.spec;
const w = buildWorld(spec, spec.meta.seed); const sim: any = createSim({ spec, world: w, seed: spec.meta.seed });
const step = sim.step.bind(sim); let last = ""; const presses: string[] = [];
sim.step = (i: any) => { step(i); const m = sim.state.entities.find((e: any) => e.id === sim.state.player.entity); const t = (sim.state.tick / 60);
  const fl = Object.entries(sim.state.flags ?? {}).filter(([, v]) => v).map(([k]) => k).join(","); if (fl !== last) { presses.push(`${t.toFixed(1)}s at ${m.x.toFixed(1)},${m.y.toFixed(1)} flags: ${fl}`); last = fl; } };
const bot: any = new Bot(sim, spec, { seed: spec.meta.seed, skill: "mid", maxSeconds: Number(stopAt ?? 300) } as any);
const run = bot.run(); console.log(presses.join("\n")); console.log(run.result.outcome, JSON.stringify(run.result.stuck));
const nav: any = bot.nav ?? bot.side ?? Object.values(bot).find((x: any) => x?.constructor?.name === "SideNav"); console.log(Object.keys(bot).join(" ")); 
if (nav?.segs) { const cur = nav.current(); console.log("cur", cur, JSON.stringify(nav.segs[cur])); const seen = new Set([cur]); const q = [cur]; while (q.length) for (const e of nav.edges(q.shift())) if (!seen.has(e.to)) { seen.add(e.to); q.push(e.to); }
  console.log("reach", [...seen].map((i) => nav.segs[i as number]).filter(Boolean).map((s: any) => `y${s.y}:${s.x0}-${s.x1}`).join(" ")); console.log("not", nav.segs.filter((s: any) => !seen.has(s.id)).map((s: any) => `y${s.y}:${s.x0}-${s.x1}`).join(" ")); console.log("failed", nav.failedEdges?.size, [...(nav.failedEdges?.keys?.() ?? [])].slice(0, 20).map((k: string) => k.split(">").map((i) => { const s = nav.segs[Number(i)]; return s ? `y${s.y}:${s.x0}-${s.x1}` : i; }).join("->")).join("  ")); }
for (const a of [w.areas.docking_ring as any]) for (const s of a.spawns) if (s.objectType === "door") { const x = Math.floor(s.x), y = s.y - 1; console.log("door", s.uid, s.x, s.y, JSON.stringify(s.props), "solid", sim.solidAt(x + 0.5, y + 0.5), sim.solidAt(x + 0.5, y - 0.5), sim.solidAt(x + 0.5, y - 1.5), "nav", nav.grid.at(x, y), nav.grid.at(x, y - 1), "canPass", s.props?.gate && bot.canPassGate(s.props.gate)); }
