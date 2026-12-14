/**
 * Stream K's reproduction of round A's open-world findings on a stored bundle:
 * `tsx scripts/study-k/repro.ts <bundle.json>`. Chains the story missions and the finale as
 * verify does and reports (1) stages that passed without one playing tick, (2) the sim's mode
 * after the finale, (3) the world's tile census, (4) gates and unused keys.
 */
import { readFileSync } from "node:fs";
import { createSim } from "../../packages/sim/src/index.ts";
import { buildWorld } from "../../packages/worldgen/src/index.ts";
import type { GameSpec, Sim } from "../../packages/spec/src/index.ts";
import { missionPlan } from "../../packages/verify/src/open/plan.ts";
import { playMission, runOrder } from "../../packages/verify/src/dynamic/open/playtest.ts";

const file = process.argv[2]!;
const bundle = JSON.parse(readFileSync(file, "utf8"));
const spec: GameSpec = bundle.spec;
const seed: number = bundle.seed ?? bundle.meta?.seed ?? spec.meta.seed;
const balance = bundle.balance ?? {};
const world = buildWorld(spec, seed);
const plan = missionPlan(spec);
console.log(`# ${spec.meta.title} seed ${seed} win ${JSON.stringify(spec.win).slice(0, 120)} plan.won ${plan.won}`);

let prev: Sim | undefined;
for (const m of runOrder(plan).filter((x) => x.kind === "story" || x.kind === "finale")) {
  const qd = spec.quests.find((q) => q.id === m.quest)!;
  // Wrap step on a fresh or chained sim: count the playing ticks each stage was active for.
  const sim = prev ?? createSim({ spec, world, seed, autostart: true, balance });
  const ticks: number[] = qd.stages.map(() => 0);
  const step = sim.step.bind(sim);
  (sim as { step: Sim["step"] }).step = ((...a: Parameters<Sim["step"]>) => {
    const r = step(...a);
    const q = sim.state.quests.find((x) => x.id === m.quest);
    if (q?.state === "active") ticks[q.stage]!++;
    return r;
  }) as Sim["step"];
  let res;
  try {
    res = prev ? playMission(spec, world, seed, m, { balance }, sim) : playMission(spec, world, seed, m, { balance });
  } catch (e) {
    console.log(`${m.quest}: threw ${(e as Error).message}`);
    break;
  }
  (res.sim as { step: Sim["step"] }).step = step;
  const fresh = !prev;
  const never = fresh ? "(fresh start: ticks not counted)" : ticks.map((t, i) => (t === 0 ? `${i + 1}:${qd.stages[i]!.objective.type}` : "")).filter(Boolean).join(" ");
  console.log(`${m.kind} ${m.quest}: ${res.run.outcome} ${res.run.seconds.toFixed(0)}s stages ${qd.stages.length} never-active [${never}] mode ${res.sim.state.mode}${res.run.stuck ? " stuck " + JSON.stringify(res.run.stuck).slice(0, 200) : ""}`);
  if (res.run.outcome !== "done") break;
  prev = res.sim;
}
const a = world.areas.open!;
const census: Record<string, number> = {};
for (const t of a.tiles) census[String(t)] = (census[String(t)] ?? 0) + 1;
console.log("tiles", JSON.stringify(census), "size", a.w, a.h);
const gates = spec.regions.flatMap((r) => r.connections.filter((c) => c.gate).map((c) => `${r.id}->${c.to}:${JSON.stringify(c.gate)}`));
console.log("gates", gates.join(" | ") || "none");
