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
 *
 * Every game also gets the base-art part: each entity slot classed matched, poor, wrong_kind, generated,
 * reused or none (packages/pipeline/src/visuals/base.ts and kind.ts), with the non-fits listed under the table
 * (`--base` lists them for every game, otherwise only for bundles).
 *
 *   tsx scripts/visual-plan.ts --bundle bundle.json [--bundle other.json ...]
 *
 * plans a shipped bundle as it is (its own resolved slots and embedded generated assets, no re-resolution):
 * how the study's games were checked. A stored bundle has no job, so poor fits are recomputed offline as the
 * offline picker scores them, and "why no image" cannot say what the job's allowance was.
 */
import { readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseSpec, type AssetManifest, type GameSpec, type ResolvedAssets } from "@gen/spec";
import { FIXTURES } from "@gen/spec/fixtures";
import { resolveAssetsOffline } from "../src/assets/offline";
import { resolveStateSlots } from "../src/assets/states";
import { planVisuals } from "../src/visuals/plan";
import { baseCoverage } from "../src/visuals/base";

const here = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const opt = (name: string) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : undefined;
};
const manifestPath = opt("manifest") ?? path.resolve(here, "../../../library/manifest.json");
const manifest = JSON.parse(readFileSync(manifestPath, "utf8")) as AssetManifest;
const showItems = args.includes("--items");
const showBase = args.includes("--base");
const bundles = args.filter((_, i) => args[i - 1] === "--bundle");
const paths = args.filter((a, i) => !a.startsWith("--") && args[i - 1] !== "--manifest" && args[i - 1] !== "--bundle");

function* jsonFiles(p: string): Generator<string> {
  if (statSync(p).isDirectory()) for (const f of readdirSync(p).sort()) yield* jsonFiles(path.join(p, f));
  else if (p.endsWith(".json")) yield p;
}

const games: [string, GameSpec, ResolvedAssets?][] = [];
if ((!paths.length && !bundles.length) || args.includes("--fixtures")) games.push(...Object.entries(FIXTURES));
for (const b of bundles) {
  const j = JSON.parse(readFileSync(b, "utf8")) as { spec: unknown; assets: ResolvedAssets };
  games.push([path.basename(b, ".json").slice(0, 32), parseSpec(j.spec), j.assets]);
}
for (const p of paths.length ? paths : bundles.length ? [] : [path.resolve(here, "../smoke-results")]) {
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
const head = ["game", "kind", "reachable", "matched", "derived", "generated", "missing", "plan ms", "resolve ms", "base ok", "poor", "wrong", "made", "none", "needs art"];
const rows: string[][] = [];
const lists: string[] = [];
for (const [name, spec, stored] of games) {
  const t0 = performance.now();
  const assets = stored ?? resolveAssetsOffline(spec, manifest, "");
  const t1 = performance.now();
  if (!stored) resolveStateSlots(spec, manifest, assets.slots);
  const states = performance.now() - t1;
  const lib = stored ? { ...manifest, assets: [...manifest.assets, ...Object.values(stored.assets).filter((a) => !manifest.assets.some((m) => m.id === a.id))] } : manifest;
  const base = baseCoverage(spec, assets, lib);
  const c = planVisuals(spec, assets, lib, { base });
  rows.push([
    name, spec.open ? `open ${spec.open.family}` : spec.meta.view, ...[c.reachable, c.matched, c.derived, c.generated, c.missing].map(String), (c.ms ?? 0).toFixed(2),
    stored ? "stored" : `${(t1 - t0).toFixed(0)} (+${states.toFixed(2)} states)`, ...[base.matched, base.poor, base.wrong_kind ?? 0, base.generated + base.reused, base.none, c.needsNewArt ?? 0].map(String),
  ]);
  if (showItems) for (const i of c.items) console.log(`  ${name}  ${i.state.padEnd(18)} ${i.subject.padEnd(22)} ${i.how}${i.slot ? ` ${i.slot}` : ""}`);
  if (stored || showBase) for (const i of base.all.filter((x) => x.how === "wrong_kind" || x.how === "poor" || x.how === "none")) lists.push(`  ${name}  ${i.how.padEnd(10)} ${i.slot.padEnd(30)} ${(i.asset ?? "-").padEnd(28)} ${i.why ?? ""}`);
}
const w = head.map((h, i) => Math.max(h.length, ...rows.map((r) => r[i]!.length)));
const line = (r: string[]) => r.map((c, i) => (i < 2 ? c.padEnd(w[i]!) : c.padStart(w[i]!))).join("  ");
console.log(line(head));
for (const r of rows) console.log(line(r));
if (lists.length) console.log(`\nbase slots that are not a fit (most prominent first):\n${lists.join("\n")}`);
