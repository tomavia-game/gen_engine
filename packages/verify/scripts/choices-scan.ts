/**
 * Lists the stored games the choice checks fire on (issue #36):
 *   tsx scripts/choices-scan.ts <spec, bundle or smoke result .json | dir>...
 * With no arguments, the fixture games. Prints each `choice.decides_nothing` and `choice.label_spoils` hit.
 */
import { readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { parseSpec, type GameSpec } from "@gen/spec";
import { FIXTURES } from "@gen/spec/fixtures";
import { runStatic } from "../src/static";

const files: string[] = [];
for (const a of process.argv.slice(2)) {
  if (!statSync(a).isDirectory()) files.push(a);
  else for (const f of readdirSync(a)) if (f.endsWith(".json") && !f.startsWith("_")) files.push(path.join(a, f));
}
const games: [string, unknown][] = files.length
  ? files.map((f) => [f, JSON.parse(readFileSync(f, "utf8"))])
  : Object.entries(FIXTURES).map(([k, v]) => [`fixture ${k}`, v]);
for (const [name, raw] of games) {
  const r = raw as { spec?: unknown; meta?: unknown };
  const sp = r.meta ? r : r.spec;
  if (!sp) { console.log(`${name}: no spec`); continue; }
  let spec: GameSpec;
  try { spec = parseSpec(sp); } catch (e) { console.log(`${name}: does not parse (${String(e).slice(0, 80)})`); continue; }
  const hits = runStatic(spec).issues.filter((i) => i.code.startsWith("choice."));
  console.log(`${name}: ${hits.length ? "" : "clean"}`);
  for (const h of hits) console.log(`  ${h.severity} ${h.code} ${h.path}: ${h.message}`);
}
