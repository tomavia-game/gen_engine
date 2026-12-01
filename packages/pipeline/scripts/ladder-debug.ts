/**
 * Full verification of a spec, then the last-resort simplification, printing blocking issues:
 *   tsx scripts/ladder-debug.ts <spec or bundle json> | --fixture <name> [--no-fills]
 */
import { readFileSync } from "node:fs";
import { FIXTURES } from "@gen/spec/fixtures";
import { parseSpec, type GameSpec } from "@gen/spec";
import { runVerify } from "../src/adapters/verify";
import { compile } from "../src/compile/compile";
import { decompile } from "../src/compile/decompile";
import { blocking, lastResortFix, verdict } from "../src/stages/fixes";

const args = process.argv.slice(2);
let spec: GameSpec;
if (args[0] === "--fixture") {
  const d = decompile(FIXTURES[args[1]!]!);
  const noFills = args.includes("--no-fills");
  spec = compile({ seed: Number(process.env.SEED ?? 1), axes: d.axes, brief: d.brief, skeleton: d.skeleton, narrative: noFills ? null : d.narrative, encounters: noFills ? null : d.encounters, tables: noFills ? null : d.tables }).spec;
} else {
  const j = JSON.parse(readFileSync(args[0]!, "utf8"));
  spec = parseSpec(j.spec ?? j.bundle?.spec ?? j);
}
const show = (label: string, r: Awaited<ReturnType<typeof runVerify>>, ms: number) => {
  console.log(`\n== ${label}: pass ${verdict(r.report).pass}, ${ms} ms, playtests ${r.report.playtests.map((p) => `${p.outcome}@${p.seconds}s`).join(" ")}, balance ${JSON.stringify(r.report.balance)}`);
  for (const i of blocking(r.report)) console.log(`  ${i.code} ${i.path}: ${i.message.slice(0, 300)}`);
};
let t = Date.now();
const v = await runVerify(spec, {});
show("full", v, Date.now() - t);
const lr = lastResortFix.apply(v.spec);
console.log(lr.changes);
t = Date.now();
show("last resort", await runVerify(lr.spec, {}), Date.now() - t);
