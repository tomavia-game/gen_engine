/**
 * Verify games at each difficulty and print what the human stage found and what it cost (stream G).
 *   pnpm --filter @gen/verify exec tsx scripts/human-table.ts [fixture|bundle.json ...] [--off]
 * Default: the four fixture games and the Bit Bounce spec as it was written.
 */
import { readFileSync } from "node:fs";
import { parseSpec, type Difficulty, type GameSpec } from "@gen/spec";
import { FIXTURES } from "@gen/spec/fixtures";
import { verify } from "../src/pipeline";
import { dynForDebug } from "../src/dynamic/shared";

const args = process.argv.slice(2).filter((a) => !a.startsWith("--"));
const off = process.argv.includes("--off");
const fight = Number(process.argv.find((a) => a.startsWith("--fight="))?.split("=")[1] ?? 0);
const only = process.argv.find((a) => a.startsWith("--difficulty="))?.split("=")[1] as Difficulty | undefined;
const bit = () => parseSpec(JSON.parse(readFileSync(new URL("../src/dynamic/human/fixtures/bitbounce.v1.json", import.meta.url), "utf8")).spec);
const games: [string, GameSpec][] = args.length
  ? args.map((a) => [a, FIXTURES[a] ?? (a === "bitbounce" ? bit() : parseSpec(JSON.parse(readFileSync(a, "utf8")).spec ?? JSON.parse(readFileSync(a, "utf8"))))])
  : [...Object.entries(FIXTURES), ["bitbounce", bit()]];
console.log("| Game | Difficulty | Profile | Boss | Usual try | Won | First try | Seconds | Health lost | Verdict | Multipliers | Minutes | Human stage ms | Verify ms |");
console.log("|---|---|---|---|---|---|---|---|---|---|---|---|---|---|");
for (const [name, base] of games) {
  for (const difficulty of only ? [only] : (["relaxed", "standard", "tough"] as const)) {
    const spec = structuredClone(base);
    spec.meta.difficulty = difficulty;
    const t = performance.now();
    const { report } = await verify(spec, { human: { off, ...(fight ? { fightSeconds: fight } : {}) } });
    const ms = Math.round(performance.now() - t);
    const h = report.human;
    const stage = dynForDebug()?.stageMs ?? {};
    const mult = (ref: string) => `hp x${report.balance[`${ref}.hp`] ?? 1}, dmg x${report.balance[`${ref}.damage`] ?? 1}${report.balance[`${ref}.minions`] !== undefined ? `, minions x${report.balance[`${ref}.minions`]}` : ""}`;
    if (!h) console.log(`| ${name} | ${difficulty} | - | - | - | - | - | - | - | ${report.ok ? "no human report" : "verify failed"} | ${JSON.stringify(report.balance)} | - | ${stage.human ?? "-"} | ${ms} |`);
    else if (!h.bosses.length) console.log(`| ${name} | ${difficulty} | ${h.profile} | (none) | - | - | - | - | - | ${h.verdict} | - | ${h.minutes} | ${h.ms} | ${ms} |`);
    for (const b of h?.bosses ?? []) console.log(`| ${name} | ${difficulty} | ${h!.profile} | ${b.ref} | ${b.tries} | ${Math.round(b.wonShare * 100)}% | ${Math.round(b.firstTryShare * 100)}% | ${b.seconds} | ${b.hpLostPct}% | ${b.verdict} | ${mult(b.ref)} | ${h!.minutes} | ${h!.ms} | ${ms} |`);
    if (process.argv.includes("--issues")) {
      console.log(`  ok=${report.ok} stages ${JSON.stringify(stage)} line: ${h?.line ?? ""}`);
      for (const i of report.issues) if (i.severity !== "info" || i.code.startsWith("human") || i.code.startsWith("balance")) console.log(`  ${i.severity} ${i.code} ${i.path}: ${i.message.slice(0, 700)}`);
      for (const p of report.playtests) console.log(`  playtest ${p.skill} ${p.outcome} ${p.seconds}s deaths ${p.deaths} ${JSON.stringify(p.bossFights)}`);
    }
  }
}
