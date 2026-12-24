import { readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseSpec, type GameSpec } from "@gen/spec";
import { collectText } from "@gen/verify";
import { decompile } from "../src/compile/decompile";
import { build } from "../src/stages/repair";
import { keyForPath } from "../src/text/keys";
import { diffSpecs } from "../src/revise/diff";
import { carryOver, pinText } from "../src/revise/pin";
import type { Sections } from "../src/stages/context";

const here = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const pin = args.includes("--pin");
const showPaths = args.includes("--paths");
const roots = args.filter((a) => !a.startsWith("--"));
const files: string[] = [];
const walk = (p: string) => {
  if (statSync(p).isDirectory()) for (const f of readdirSync(p).sort()) walk(path.join(p, f));
  else if (p.endsWith(".json") && !path.basename(p).startsWith("_") && !path.basename(p).startsWith("intake_")) files.push(p);
};
for (const r of roots.length ? roots : [path.join(here, "../smoke-results")]) walk(r);

function diffPaths(a: unknown, b: unknown, p: string, out: string[]): void {
  if (JSON.stringify(a) === JSON.stringify(b)) return;
  if ((a === undefined && Array.isArray(b) && !b.length) || (b === undefined && Array.isArray(a) && !a.length)) return;
  if (a && b && typeof a === "object" && typeof b === "object" && Array.isArray(a) === Array.isArray(b)) {
    for (const k of new Set([...Object.keys(a as object), ...Object.keys(b as object)])) diffPaths((a as Record<string, unknown>)[k], (b as Record<string, unknown>)[k], p ? `${p}.${k}` : k, out);
    return;
  }
  out.push(`${p}: ${JSON.stringify(a)?.slice(0, 90)} -> ${JSON.stringify(b)?.slice(0, 90)}`);
}
function withoutArt(spec: GameSpec): GameSpec {
  const s: GameSpec = JSON.parse(JSON.stringify(spec));
  const strip = (l?: { asset?: string; hue?: number }) => { if (l) { delete l.asset; delete l.hue; } };
  for (const x of [s.player, ...s.enemies, ...s.bosses, ...s.npcs, ...s.items, ...s.weapons, ...s.objects, ...(s.vehicles ?? []), ...(s.peds ?? []), ...(s.blocks ?? []), ...(s.creatures ?? [])]) strip((x as { look?: { asset?: string } }).look);
  delete s.look.titleCard;
  return s;
}
const kindOf = (line: string) => line.split(":")[0]!.replace(/\.\d+/g, "");

function noop(spec: GameSpec, withPin: boolean): GameSpec {
  const d = decompile(spec);
  let s: Sections = { brief: d.brief, skeleton: d.skeleton, narrative: d.narrative, encounters: d.encounters, tables: d.tables, ...(d.open ? { open: d.open } : {}), text: d.text };
  const run = { seed: spec.meta.seed, axes: d.axes };
  if (!withPin) return build(run, s).spec;
  s = pinText(spec, s, build(run, s).spec);
  return carryOver(spec, build(run, s).spec);
}

if (args.includes("--rate")) {
  const { rebuildGate } = await import("../src/revise/run");
  let all = 0, sections = 0;
  const byDir = new Map<string, [number, number]>();
  for (const f of files) {
    let j: { spec?: unknown; ok?: boolean; assets?: unknown };
    try { j = JSON.parse(readFileSync(f, "utf8")); } catch { continue; }
    if (!j.spec || !(j.ok || j.assets)) continue;
    let spec: GameSpec;
    try { spec = parseSpec(j.spec); } catch { continue; }
    const d = decompile(spec);
    const s: Sections = { brief: d.brief, skeleton: d.skeleton, narrative: d.narrative, encounters: d.encounters, tables: d.tables, ...(d.open ? { open: d.open } : {}), text: d.text };
    const r = await rebuildGate({ seed: spec.meta.seed, axes: d.axes }, spec, s);
    all++;
    if (r.ok) sections++;
    const dir = path.relative(path.join(here, "../smoke-results"), path.dirname(f)) || ".";
    const row = byDir.get(dir) ?? [0, 0];
    byDir.set(dir, [row[0] + 1, row[1] + (r.ok ? 1 : 0)]);
    console.log(`${r.ok ? "every revision" : "direct only   "}  ${path.relative(path.join(here, ".."), f)}${r.ok ? "" : `  (${r.paths.slice(0, 3).join("; ")}${r.paths.length > 3 ? `; ${r.paths.length - 3} more` : ""})`}`);
  }
  for (const [dir, [n, ok]] of [...byDir].sort()) console.log(`  ${dir}: ${ok} of ${n} take every revision`);
  console.log(`\n## ${all} stored games: ${sections} take every revision (section path allowed), ${all - sections} direct edits only`);
  process.exit(0);
}

const kinds = new Map<string, number>();
let measured = 0, identical = 0, textSame = 0, quiet = 0, failed = 0;
for (const f of files) {
  let j: { spec?: unknown; ok?: boolean; assets?: unknown };
  try {
    j = JSON.parse(readFileSync(f, "utf8"));
  } catch {
    continue;
  }
  if (!j.spec || !(j.ok || j.assets)) continue;
  const name = path.relative(path.join(here, ".."), f);
  let spec: GameSpec, out: GameSpec;
  try {
    spec = parseSpec(j.spec);
    out = noop(spec, pin);
  } catch (err) {
    failed++;
    console.log(`\n### ${name}: build failed: ${String((err as Error).message).slice(0, 200)}`);
    continue;
  }
  measured++;
  const lines: string[] = [];
  diffPaths(withoutArt(spec), withoutArt(out), "", lines);
  const texts = (s: GameSpec) => new Map(collectText(s).filter((t) => !t.path.startsWith("brief.")).map((t) => [keyForPath(s, t.path), t.text]));
  const was = texts(spec), now = texts(out);
  const textLines = [...new Set([...was.keys(), ...now.keys()])].filter((k) => was.get(k) !== now.get(k)).map((k) => `text ${k}: ${JSON.stringify(was.get(k))?.slice(0, 70)} -> ${JSON.stringify(now.get(k))?.slice(0, 70)}`);
  const textDiff = textLines.length;
  const said = diffSpecs(spec, out);
  if (!lines.length) identical++;
  if (!textDiff) textSame++;
  if (!said.length) quiet++;
  const ks = [...new Set(lines.map(kindOf))];
  for (const k of ks) kinds.set(k, (kinds.get(k) ?? 0) + 1);
  console.log(`\n### ${name}${spec.open ? " (open)" : ""}: ${lines.length} differing paths, ${textDiff} text lines differ, diffSpecs says ${said.length} lines`);
  for (const l of showPaths ? lines.slice(0, 80) : ks.slice(0, 30)) console.log(`  ${l}`);
  if (showPaths) for (const l of textLines.slice(0, 40)) console.log(`  ${l}`);
  for (const l of said) console.log(`  > ${l}`);
}
console.log(`\n## ${measured} games measured${failed ? ` (${failed} failed to build)` : ""}${pin ? ", with pin" : ""}: ${identical} identical, ${textSame} with every text line the same, ${quiet} where diffSpecs says nothing`);
for (const [k, n] of [...kinds].sort((a, b) => b[1] - a[1])) console.log(`  ${String(n).padStart(3)}  ${k}`);
