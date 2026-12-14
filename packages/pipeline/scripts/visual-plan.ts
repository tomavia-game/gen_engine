/**
 * Prints the visual plan of the reference games and of stored pipeline results, with no model calls.
 *
 *   tsx scripts/visual-plan.ts [result.json | results dir]... [--fixtures] [--manifest library.json] [--items]
 *
 * With no paths: the four fixtures and every stored result under smoke-results/ that holds a spec. Stored
 * results keep only slot counts, so each game's slots are resolved again offline (the asset stage's offline
 * pass plus its state-slot post-process); the effect and wreck slots are exactly what the stage resolves,
 * while a frame state may differ where the matching model picked another sprite. `--manifest` plans against
 * another library manifest (stream I's art branch, for example); `--items` lists every state.
 */
import { readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseSpec, type AssetManifest, type GameSpec } from "@gen/spec";
import { FIXTURES } from "@gen/spec/fixtures";
import { resolveAssetsOffline } from "../src/assets/offline";
import { resolveStateSlots } from "../src/assets/states";
import { planVisuals } from "../src/visuals/plan";

const here = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const opt = (name: string) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : undefined;
};
const manifestPath = opt("manifest") ?? path.resolve(here, "../../../library/manifest.json");
const manifest = JSON.parse(readFileSync(manifestPath, "utf8")) as AssetManifest;
const showItems = args.includes("--items");
const paths = args.filter((a, i) => !a.startsWith("--") && args[i - 1] !== "--manifest");

function* jsonFiles(p: string): Generator<string> {
  if (statSync(p).isDirectory()) for (const f of readdirSync(p).sort()) yield* jsonFiles(path.join(p, f));
  else if (p.endsWith(".json")) yield p;
}

const games: [string, GameSpec][] = [];
if (!paths.length || args.includes("--fixtures")) games.push(...Object.entries(FIXTURES));
for (const p of paths.length ? paths : [path.resolve(here, "../smoke-results")]) {
  for (const f of jsonFiles(p)) {
    let j: { spec?: unknown; bundle?: { spec?: unknown } };
    try {
      j = JSON.parse(readFileSync(f, "utf8"));
    } catch {
      continue;
    }
    const raw = j.spec ?? j.bundle?.spec;
    if (!raw) continue;
    try {
      games.push([`${path.basename(path.dirname(f)).slice(0, 12)}/${path.basename(f, ".json").slice(0, 32)}`, parseSpec(raw)]);
    } catch (err) {
      console.error(`skip ${f}: ${String((err as Error).message).slice(0, 100)}`);
    }
  }
}

console.log(`manifest: ${path.relative(process.cwd(), manifestPath)} (${manifest.assets.length} assets)\n`);
const head = ["game", "kind", "reachable", "matched", "derived", "generated", "missing", "plan ms", "resolve ms"];
const rows: string[][] = [];
for (const [name, spec] of games) {
  const t0 = performance.now();
  const assets = resolveAssetsOffline(spec, manifest, "");
  const t1 = performance.now();
  resolveStateSlots(spec, manifest, assets.slots);
  const states = performance.now() - t1;
  const c = planVisuals(spec, assets, manifest);
  rows.push([name, spec.open ? `open ${spec.open.family}` : spec.meta.view, ...[c.reachable, c.matched, c.derived, c.generated, c.missing].map(String), (c.ms ?? 0).toFixed(2), `${(t1 - t0).toFixed(0)} (+${states.toFixed(2)} states)`]);
  if (showItems) for (const i of c.items) console.log(`  ${name}  ${i.state.padEnd(18)} ${i.subject.padEnd(22)} ${i.how}${i.slot ? ` ${i.slot}` : ""}`);
}
const w = head.map((h, i) => Math.max(h.length, ...rows.map((r) => r[i]!.length)));
const line = (r: string[]) => r.map((c, i) => (i < 2 ? c.padEnd(w[i]!) : c.padStart(w[i]!))).join("  ");
console.log(line(head));
for (const r of rows) console.log(line(r));
