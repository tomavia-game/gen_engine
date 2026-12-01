/**
 * Open-world playtests from the command line.
 *
 *   pnpm --filter @gen/verify exec tsx scripts/open-playtest.ts open_saltmarrow 1 [mission|all|ladder] [--log]
 *
     (the first argument may also be a path to a spec, bundle or smoke result .json)
 *
 * Prints each run's outcome, simulated seconds and CPU milliseconds; --log prints the
 * bot's decision log of runs that did not pass.
 */
import { readFileSync } from "node:fs";
import { parseSpec } from "@gen/spec";
import { OPEN_FIXTURES } from "@gen/spec/fixtures";
import { buildWorld } from "@gen/worldgen";
import { missionPlan } from "../src/open/plan";
import { playMission, runOrder } from "../src/dynamic/open/playtest";
import { runLadder } from "../src/dynamic/open/ladder";

const [name = "open_saltmarrow", seedArg = "1", which = "all"] = process.argv.slice(2).filter((a) => !a.startsWith("--"));
const log = process.argv.includes("--log");
// A fixture name, or a path to a spec, bundle or smoke result (.json).
const spec = parseSpec(name.endsWith(".json") ? ((j) => j.spec ?? j.bundle?.spec ?? j)(JSON.parse(readFileSync(name, "utf8"))) : OPEN_FIXTURES[name]);
const seeds = seedArg.split(",").map(Number);
const plan = missionPlan(spec);
let cpu = 0;
let sim = 0;
for (const seed of seeds) {
  const world = buildWorld(spec, seed);
  if (which === "ladder") {
    const r = runLadder(spec, world, seed);
    if (!r) continue;
    console.log(`${name} seed ${seed} ladder ${r.outcome} ${r.seconds}s cpu ${r.cpuMs}ms reached ${JSON.stringify(r.at)} missions ${r.missions.join(",")} ${r.stuck ? JSON.stringify(r.stuck) : ""}`);
    if (log && r.outcome !== "done") console.log(r.log.slice(-60).join("\n"));
    cpu += r.cpuMs;
    sim += r.seconds;
    continue;
  }
  let prev: import("@gen/spec").Sim | undefined;
  const chain = process.argv.includes("--chain");
  for (const m of runOrder(plan)) {
    if (which !== "all" && which !== m.quest) continue;
    const main = m.kind === "story" || m.kind === "finale";
    const { run, sim: s } = playMission(spec, world, seed, m, {}, chain && main ? prev : undefined);
    prev = main && run.outcome === "done" ? s : undefined;
    cpu += run.cpuMs;
    sim += run.seconds;
    console.log(`${name} seed ${seed} ${m.quest} (${m.kind}${run.chained ? ", chained" : ""}) ${run.outcome} ${run.seconds}s cpu ${run.cpuMs}ms drove ${run.drove}s retries ${run.retries} deaths ${run.deaths} ${run.stuck ? JSON.stringify(run.stuck) : ""}${run.error ? ` ${run.error}` : ""}`);
    if (log && run.outcome !== "done") console.log(run.log.slice(-60).join("\n"));
  }
}
console.log(`total: ${Math.round(sim)} simulated s, ${cpu} ms CPU`);
