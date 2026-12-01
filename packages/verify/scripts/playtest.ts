/**
 * Play a game with the playtest bot and print a readable report.
 *
 *   pnpm --filter @gen/verify playtest <fixture|path/to/spec.json> [--seed n] [--skill low|mid|high]
 *        [--trace [file]] [--log] [--balance '{"boss.hp":1.2}'] [--verify]
 *
 * --trace writes the bot's positions (every half second) as JSON lines, to
 * <file> or to the OS temp directory. --log prints the bot's decision log.
 * --verify runs the whole verify() pipeline (static, playtest, injection,
 * balance) instead of a single playthrough and prints its report.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { parseSpec, type GameSpec } from "@gen/spec";
import { FIXTURES } from "@gen/spec/fixtures";
import { buildWorld } from "@gen/worldgen";
import { runStatic } from "../src/static";
import { planHints } from "../src/dynamic/shared";
import { playthrough } from "../src/dynamic/playtest";
import { verify } from "../src/pipeline";

const args = process.argv.slice(2);
const flag = (name: string) => args.includes(`--${name}`);
const opt = (name: string) => {
  const i = args.indexOf(`--${name}`);
  const v = i >= 0 ? args[i + 1] : undefined;
  return v && !v.startsWith("--") ? v : undefined;
};
const which = args.find((a, i) => !a.startsWith("--") && (i === 0 || !args[i - 1]!.startsWith("--") || ["trace", "log", "verify"].includes(args[i - 1]!.slice(2))));
if (!which) {
  console.error("usage: playtest.ts <fixture|spec.json> [--seed n] [--skill mid] [--trace [file]] [--log] [--balance json] [--verify]");
  process.exit(2);
}
const spec: GameSpec = FIXTURES[which] ?? parseBundleOrSpec(readFileSync(which, "utf8"));
const seed = opt("seed") ? Number(opt("seed")) : spec.meta.seed;
const skill = (opt("skill") ?? "mid") as "low" | "mid" | "high";
const pad = (s: string | number | boolean, n: number) => String(s).padEnd(n);

if (flag("verify")) {
  const t0 = performance.now();
  const { report } = await verify(spec, { seeds: opt("seed") ? [seed] : undefined });
  console.log(`verify ${spec.meta.title}: ok=${report.ok} in ${Math.round(performance.now() - t0)} ms`);
  console.log(`balance: ${JSON.stringify(report.balance)}`);
  for (const p of report.playtests) console.log(`playtest seed ${p.seed} ${p.skill}: ${p.outcome} in ${p.seconds}s, ${p.deaths} deaths, bosses ${JSON.stringify(p.bossFights)}${p.stuck ? `\n  stuck: ${JSON.stringify(p.stuck)}` : ""}`);
  for (const i of report.issues) if (i.severity !== "info" || i.code.startsWith("balance")) console.log(`${i.severity} ${i.code} ${i.path}: ${i.message}${i.hint ? `\n  hint: ${i.hint}` : ""}`);
  process.exit(report.ok ? 0 : 1);
}

const st = runStatic(spec, {});
const world = buildWorld(st.spec, seed);
const balance = opt("balance") ? (JSON.parse(opt("balance")!) as Record<string, number>) : undefined;
const t0 = performance.now();
const { run } = playthrough(st.spec, world, { seed, skill, balance, hints: planHints({ static: st }), trace: flag("trace") });
const ms = performance.now() - t0;
const r = run.result;
console.log(`${spec.meta.title} (seed ${seed}, ${skill} skill): ${r.outcome.toUpperCase()} after ${r.seconds}s of play, ${r.deaths} deaths, ${r.kills} kills, ${r.damageTaken} damage taken`);
console.log(`wall clock ${Math.round(ms)} ms, ${run.trials} tested jumps`);
console.log(`quests done: ${r.questsDone.join(", ") || "none"}`);
console.log("\nregion            seconds  damage  deaths");
for (const [id, g] of Object.entries(run.regions)) console.log(`${pad(id, 18)}${pad(g.seconds.toFixed(1), 9)}${pad(Math.round(g.damage), 8)}${g.deaths}`);
if (Object.keys(r.bossFights).length) {
  console.log("\nboss              won    seconds  hp lost  attempts");
  for (const [id, f] of Object.entries(r.bossFights)) console.log(`${pad(id, 18)}${pad(f.won, 7)}${pad(f.seconds, 9)}${pad(`${f.hpLostPct}%`, 9)}${f.attempts}`);
}
if (r.stuck) console.log(`\nSTUCK in ${r.stuck.area} at ${r.stuck.x},${r.stuck.y}\n  objective: ${r.stuck.objective}\n  note: ${r.stuck.note}`);
if (r.error) console.log(`\nERROR ${r.error}`);
if (flag("log")) console.log(`\n${run.log.join("\n")}`);
if (flag("trace")) {
  const file = opt("trace") ?? join(tmpdir(), `playtest_${which.replace(/[^a-z0-9_]/gi, "_")}_${seed}.jsonl`);
  writeFileSync(file, run.trace.map((p) => JSON.stringify(p)).join("\n") + "\n");
  console.log(`\ntrace: ${run.trace.length} points written to ${file}`);
}
process.exit(r.outcome === "won" ? 0 : 1);

function parseBundleOrSpec(text: string) {
  const raw = JSON.parse(text) as { spec?: unknown };
  return parseSpec(raw.spec ?? raw);
}
