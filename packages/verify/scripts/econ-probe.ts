/**
 * What the difficulty's profile earned at each shop and how each wave went (study issues #86, #116; stream G).
 *   pnpm --filter @gen/verify exec tsx scripts/econ-probe.ts <bundle.json|fixture> [--difficulty=standard]
 */
import { readFileSync } from "node:fs";
import { parseSpec, type Difficulty, type GameSpec } from "@gen/spec";
import { FIXTURES } from "@gen/spec/fixtures";
import { verify } from "../src/pipeline";
import { dynForDebug } from "../src/dynamic/shared";

const args = process.argv.slice(2).filter((a) => !a.startsWith("--"));
const only = process.argv.find((a) => a.startsWith("--difficulty="))?.split("=")[1] as Difficulty | undefined;
const load = (a: string): GameSpec => FIXTURES[a] ? structuredClone(FIXTURES[a]!) : parseSpec(JSON.parse(readFileSync(a, "utf8")).spec ?? JSON.parse(readFileSync(a, "utf8")));
for (const a of args) {
  for (const difficulty of only ? [only] : (["relaxed", "standard", "tough"] as const)) {
    const spec = load(a);
    spec.meta.difficulty = difficulty;
    const t = performance.now();
    const { report } = await verify(spec);
    const d = dynForDebug();
    console.log(`\n## ${a} ${difficulty}: ok=${report.ok} ${Math.round(performance.now() - t)} ms, stages ${JSON.stringify(d?.stageMs)}`);
    for (const [who, bot] of [["mid", d?.main?.bot], ["person", d?.person?.bot]] as const) {
      if (!bot) continue;
      const w = bot.wallet;
      console.log(`${who}: ${w.currency} peak ${w.peak} earned ${w.earned}; marks ${w.marks.map((m) => `${m.kind}:${m.id}@${m.peak}/${m.earned}${m.kind === "want" ? ` held ${m.held} price ${m.price} t${Math.round(m.seconds ?? 0)}` : ""}`).join(" ")}`);
      for (const x of bot.waves) console.log(`  wave ${x.region} ${x.n}/${x.of} size ${x.size} ${x.cleared ? "cleared" : "OPEN"} ${x.seconds.toFixed(1)}/${x.limit}s lost ${Math.round(x.hpLostPct)}% falls ${x.falls}`);
    }
    for (const p of report.playtests) console.log(`  playtest ${p.skill} ${p.profile ?? ""} ${p.outcome} ${p.seconds}s deaths ${p.deaths}`);
    for (const i of report.issues) if (i.severity === "error" || /shop|wave|human\.(stuck|region)|balance\.failed/.test(i.code)) console.log(`  ${i.severity}${i.fixed ? " fixed" : ""} ${i.code} ${i.path}: ${i.message.slice(0, 300)}`);
  }
}
