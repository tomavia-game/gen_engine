/**
 * Plays the race missions of stored open worlds from each race's own start, with the bot, on this checkout's
 * code. Races are side activities in most games; the replay gate and the republish check report a side activity
 * as a warning only, so this names them one by one.
 *
 *   pnpm --filter @gen/verify exec tsx scripts/open-races.ts <spec, bundle or smoke result .json>... [--seed N]
 *
 * The seed is --seed when given, else the file's own (`seed`, `result.seed`, or `spec.meta.seed`). Prints one line
 * per race: file, seed, quest, outcome, simulated seconds; for a race not won, the bot's last log lines. Exit code 1
 * when any race is not won.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { parseSpec } from "@gen/spec";
import { buildWorld } from "@gen/worldgen";
import { missionPlan } from "../src/open/plan";
import { playMission } from "../src/dynamic/open/playtest";
import { derivedSideStarts } from "../src/dynamic/open/sides";

const args = process.argv.slice(2);
const si = args.indexOf("--seed");
const forced = si >= 0 ? Number(args[si + 1]) : undefined;
const files = args.filter((a, i) => !a.startsWith("--") && args[i - 1] !== "--seed");
let lost = 0;
let played = 0;
for (const file of files) {
  const j = JSON.parse(readFileSync(file, "utf8"));
  const spec = parseSpec(j.spec ?? j.result?.spec ?? j.bundle?.spec ?? j);
  if (!spec.open) continue;
  const seed = forced ?? j.seed ?? j.result?.seed ?? spec.meta.seed;
  const world = buildWorld(spec, seed);
  const plan = missionPlan(spec);
  for (const q of spec.quests) {
    if (!q.mission || !q.stages.some((s) => s.objective.type === "race")) continue;
    const start = plan.missions.find((m) => m.quest === q.id) ?? derivedSideStarts(spec, plan).starts.find((m) => m.quest === q.id);
    if (!start) {
      console.log(`${path.basename(file)} seed ${seed} ${q.id} ("${q.title}", ${q.mission.kind}): NO START in the built world`);
      lost++;
      continue;
    }
    const { run } = playMission(spec, world, seed, start, { balance: j.balance ?? {} });
    played++;
    if (run.outcome !== "done") lost++;
    console.log(`${path.basename(file)} seed ${seed} ${q.id} ("${q.title}", ${q.mission.kind}): ${run.outcome} in ${run.seconds}s, retries ${run.retries}${run.outcome === "done" ? "" : `\n    ${run.log.slice(-4).join("\n    ")}`}`);
  }
}
console.log(`${played} races played, ${lost} not won`);
process.exit(lost ? 1 : 0);
