import { readdir, readFile, stat } from "node:fs/promises";
import path from "node:path";
import { parseSpec, type GameSpec } from "@gen/spec";
import { fingerprint, fingerprintLine, samenessOf } from "@gen/design";

async function filesIn(p: string): Promise<string[]> {
  if (!(await stat(p)).isDirectory()) return [p];
  const names = (await readdir(p, { recursive: true })).filter((f) => f.endsWith(".json") && !f.includes("node_modules"));
  return names.sort().map((f) => path.join(p, f));
}

function specsOf(raw: unknown, name: string): [string, GameSpec][] {
  const o = raw as Record<string, unknown> | null;
  if (!o || typeof o !== "object") return [];
  const found = [o, o.spec].find((x) => !!x && typeof x === "object" && "quests" in x && "regions" in x && "meta" in x);
  if (found) return [[name, parseSpec(found)]];
  return Object.entries(o).flatMap(([k, v]) => (v && typeof v === "object" && "quests" in v && "regions" in v ? [[k, parseSpec(v)] as [string, GameSpec]] : []));
}

const args = process.argv.slice(2).filter((a) => a !== "--");
if (!args.length) {
  console.error("usage: sameness <folder or files>");
  process.exit(2);
}
const root = process.env.INIT_CWD ?? process.cwd();
const games: [string, GameSpec][] = [];
for (const a of args) for (const f of await filesIn(path.resolve(root, a))) {
  const label = path.basename(f, ".json");
  games.push(...specsOf(JSON.parse(await readFile(f, "utf8")), /^(bundle|spec)/.test(label) ? path.basename(path.dirname(f)) : label));
}
const prints = games.map(([, s]) => fingerprint(s));
games.forEach(([name], i) => console.log(`${name.padEnd(22)} ${fingerprintLine(prints[i]!)}`));
const all = samenessOf(prints);
console.log(`\n${all.games} games: mean sameness ${all.mean}, each game to its nearest ${all.nearest}`);
console.log(Object.entries(all.parts).map(([k, v]) => `  ${k.padEnd(10)} ${v}`).join("\n"));
console.log("closest pairs");
for (const p of all.closest) console.log(`  ${p.sameness}  ${games[p.a]![0]} / ${games[p.b]![0]}`);
