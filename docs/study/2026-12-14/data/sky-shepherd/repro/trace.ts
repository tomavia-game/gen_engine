// Temporary study trace (ringside-couriers); deleted after use. Plays the story chain and
// prints every stage change of the named missions with tick, player position, area and the
// events around it.
import { readFileSync } from "node:fs";
import { parseSpec } from "/home/user/gen_engine/packages/spec/src/index.ts";
import { buildWorld } from "/home/user/gen_engine/packages/worldgen/src/index.ts";
import { missionPlan } from "/home/user/gen_engine/packages/verify/src/open/plan";
import { playMission, runOrder } from "/home/user/gen_engine/packages/verify/src/dynamic/open/playtest";

const dir = process.argv[2]!;
const want = new Set(process.argv.slice(3));
const b = JSON.parse(readFileSync(`${dir}/bundle.json`, "utf8"));
const spec = parseSpec(b.spec);
const seed = spec.meta.seed;
const world = buildWorld(spec, seed);
const plan = missionPlan(spec);
let prev: any;
for (const m of runOrder(plan)) {
  const main = m.kind === "story" || m.kind === "finale";
  const trace: string[] = [];
  let last = "";
  const origRun = (globalThis as any).__x;
  void origRun;
  const { run, sim, bot } = (() => {
    // wrap: playMission calls bot.run(done) every step; we can't hook it directly, so sample via a proxy on sim.step
    return playMission(spec, world, seed, m, { balance: b.balance }, main ? prev : undefined);
  })();
  void bot;
  prev = main && run.outcome === "done" ? sim : undefined;
  console.log(`== ${m.quest} (${m.kind}) ${run.outcome} ${run.seconds}s`);
  if (want.has(m.quest) || want.has("all")) {
    console.log(run.log.join("\n"));
  }
  void trace; void last;
}
