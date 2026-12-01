/**
 * Full verification of an open-world fixture, with the cost of each stage.
 *
 *   pnpm --filter @gen/verify exec tsx scripts/open-verify.ts open_saltmarrow 1
 *
 * Also measures the bare sim tick (warm, no bot) on the same world for the budget.
 */
import { NO_INPUT, parseSpec } from "@gen/spec";
import { OPEN_FIXTURES } from "@gen/spec/fixtures";
import { createSim } from "@gen/sim";
import { buildWorld } from "@gen/worldgen";
import { enableOpenVocab } from "../src/open/testkit";
import { verify } from "../src/index";
import { dynForDebug } from "../src/dynamic/shared";

enableOpenVocab();
const [name = "open_saltmarrow", seedArg = "1"] = process.argv.slice(2);
const spec = parseSpec(OPEN_FIXTURES[name]);
const seeds = seedArg.split(",").map(Number);

// Bare tick cost: 600 warm-up ticks, then 3,600 measured, walking in a circle.
{
  const world = buildWorld(spec, seeds[0]!);
  const sim = createSim({ spec, world, seed: seeds[0]!, autostart: true });
  sim.inject({ godMode: true });
  for (let i = 0; i < 600; i++) sim.step(NO_INPUT);
  const c0 = process.cpuUsage();
  for (let i = 0; i < 3600; i++) sim.step({ ...NO_INPUT, moveX: Math.cos(i / 300), moveY: Math.sin(i / 300) });
  const c = process.cpuUsage(c0);
  console.log(`sim tick: ${((c.user + c.system) / 1000 / 3600).toFixed(3)} ms CPU (warm, 3600 ticks, ${sim.state.entities.length} entities at the end)`);
}

const t0 = performance.now();
const c0 = process.cpuUsage();
const { report } = await verify(spec, { seeds });
const c = process.cpuUsage(c0);
console.log(`verify: ${Math.round(performance.now() - t0)} ms wall, ${Math.round((c.user + c.system) / 1000)} ms CPU, ok ${report.ok}`);
console.log(`stages: ${JSON.stringify(dynForDebug()?.stageMs ?? {})}`);
for (const p of report.playtests) console.log(`  playtest ${p.questsDone.join(",") || "-"} ${p.outcome} ${p.seconds}s ${p.stuck ? JSON.stringify(p.stuck) : ""}`);
for (const i of report.issues) if (i.code.startsWith("playtest") || i.severity === "error") console.log(`  ${i.severity} ${i.code} ${i.path}: ${i.message}`);
