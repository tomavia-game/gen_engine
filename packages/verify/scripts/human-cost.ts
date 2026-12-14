/**
 * What the human stage costs in wall-clock time over stored games (regional ones; open worlds are skipped).
 *   pnpm --filter @gen/verify exec tsx scripts/human-cost.ts <result.json | bundle.json>...
 * Prints one line per game and the median and worst of the stage's time and of the whole verify.
 */
import { readFileSync } from "node:fs";
import { parseSpec, type GameSpec } from "@gen/spec";
import { verify } from "../src/pipeline";

const rows: { name: string; human: number; total: number; verdict: string }[] = [];
for (const file of process.argv.slice(2)) {
  let spec: GameSpec;
  try {
    const raw = JSON.parse(readFileSync(file, "utf8"));
    spec = parseSpec(raw.spec ?? raw.bundle?.spec ?? raw.result?.spec ?? raw);
  } catch {
    continue;
  }
  if (spec.open) continue;
  const t = performance.now();
  const { report } = await verify(spec);
  const total = Math.round(performance.now() - t);
  const name = file.split("/").slice(-2).join("/");
  rows.push({ name, human: report.human?.ms ?? 0, total, verdict: report.human?.verdict ?? (report.ok ? "no human report" : "failed before the stage") });
  console.log(`${name}: human stage ${report.human?.ms ?? "-"} ms, verify ${total} ms, ${rows[rows.length - 1]!.verdict}`);
}
const med = (xs: number[]) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)] ?? 0;
const ran = rows.filter((r) => r.human > 0);
console.log(`\n${rows.length} regional games, the stage ran on ${ran.length}: stage median ${med(ran.map((r) => r.human))} ms, worst ${Math.max(0, ...ran.map((r) => r.human))} ms; whole verify median ${med(rows.map((r) => r.total))} ms, worst ${Math.max(0, ...rows.map((r) => r.total))} ms`);
