// Count upgrade choices and level-ups in each run world of a roguelite (#220, #221): node_modules/.bin/tsx scripts/study/node/room-choices.ts <bundle.json> [sim version]
import { readFileSync } from "node:fs";
import { createSim } from "../../../packages/sim/src/index.ts";
import { buildWorld } from "../../../packages/worldgen/src/index.ts";
import { parseSpec, runWorldSeed } from "../../../packages/spec/src/index.ts";
import { runStatic } from "../../../packages/verify/src/static.ts";
import { planHints, playCap } from "../../../packages/verify/src/dynamic/shared.ts";
import { Bot } from "../../../packages/verify/src/dynamic/bot.ts";
const b = JSON.parse(readFileSync(process.argv[2], "utf8"));
const spec = parseSpec({ ...b.spec, meta: { ...b.spec.meta, sim: Number(process.argv[3] ?? b.spec.meta.sim) } });
const hints = planHints({ static: runStatic(spec, {}) });
for (const run of [0, 1, 2]) {
  const seed = runWorldSeed(spec, run);
  const world = buildWorld(spec, seed);
  const sim = createSim({ spec, world, seed, balance: b.balance ?? {} });
  const counts: Record<string, number> = {};
  const real = sim.drainEvents.bind(sim);
  (sim as any).drainEvents = () => { const ev = real(); for (const e of ev as any[]) { if (["upgrade", "levelup", "level", "draft", "room", "area"].includes(e.t) || /upgrade|draft|room/.test(e.t)) counts[e.t] = (counts[e.t] ?? 0) + 1; } return ev; };
  const bot = new Bot(sim, spec, { seed, skill: "mid", maxSeconds: playCap(spec), hints });
  const r = bot.run().result;
  console.log(`run ${run} seed ${seed}: ${r.outcome} in ${Math.round(r.seconds)}s, kills ${r.kills}, events`, JSON.stringify(counts));
}
