/**
 * Library audit: what games ask for against what the library has.
 *   tsx scripts/art-audit.ts [--fixtures] [json files with .spec or .bundle.spec]... [--md]
 * With no files it reads every stored result under smoke-results/ plus the fixtures.
 *
 * Per kind of game (side, top, open city, open survival) and per slot head it counts slots and
 * poor matches (an entity slot whose best asset shares almost no words with the look, or lacks the
 * role the slot wants). For open worlds it also counts world slots that did not resolve from the
 * district's own biome (street terrain and set pieces of points of interest that fell back to
 * another biome's art or to a generic texture), which slot-coverage does not show.
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseSpec, type AssetManifest, type GameSpec } from "@gen/spec";
import { FIXTURES, OPEN_FIXTURES } from "@gen/spec/fixtures";
import { allNeeds, resolveNeeds } from "../src/assets/offline";
import type { OpenNeed } from "../src/assets/open";
import { SETTINGS, settingOf } from "../src/assets/setting";

const here = path.dirname(fileURLToPath(import.meta.url));
// GEN_MANIFEST: measure another manifest (the library before a round of new art) with today's resolver.
const manifest = JSON.parse(readFileSync(process.env.GEN_MANIFEST ?? path.resolve(here, "../../../library/manifest.json"), "utf8")) as AssetManifest;
const byId = new Map(manifest.assets.map((a) => [a.id, a]));
const args = process.argv.slice(2);
const files = args.filter((a) => !a.startsWith("--"));

function walk(dir: string, out: string[] = []): string[] {
  for (const f of readdirSync(dir)) {
    const p = path.join(dir, f);
    if (statSync(p).isDirectory()) walk(p, out);
    else if (f.endsWith(".json") && !f.startsWith("_") && !f.startsWith("intake")) out.push(p);
  }
  return out;
}

const specs: [string, GameSpec][] = [];
const add = (name: string, raw: unknown) => { try { if (raw) specs.push([name, parseSpec(raw)]); } catch { /* a stored failure without a valid spec */ } };
if (!files.length || args.includes("--fixtures")) for (const [n, s] of Object.entries({ ...FIXTURES, ...OPEN_FIXTURES })) specs.push([`fixture:${n}`, s as GameSpec]);
for (const f of files.length ? files : walk(path.resolve(here, "../smoke-results"))) {
  const j = JSON.parse(readFileSync(f, "utf8"));
  add(path.relative(path.resolve(here, ".."), f), j.spec ?? j.bundle?.spec);
}

const family = (s: GameSpec) => (s.open ? `open ${s.open.family}` : `${s.meta.view} regional`);
type Row = { games: number; slots: number; poor: number; fallback: number; heads: Record<string, [number, number]> };
const rows: Record<string, Row> = {};
const poorTexts: Record<string, Record<string, number>> = {};
const fallbacks: Record<string, number> = {};
const biomeUse: Record<string, Record<string, number>> = {};
const styleUse: Record<string, number> = {};
let wrong = 0;
const places = { all: 0, kind: 0, biome: 0, foreign: 0 };
const bump = (o: Record<string, number>, k: string, n = 1) => (o[k] = (o[k] ?? 0) + n);

for (const [, spec] of specs) {
  const fam = family(spec);
  const row = (rows[fam] ??= { games: 0, slots: 0, poor: 0, fallback: 0, heads: {} });
  row.games++;
  for (const r of spec.regions) {
    bump((biomeUse[fam] ??= {}), r.biome);
    if (spec.open && r.district?.style) bump(styleUse, `${r.district.style}/${r.biome}`);
  }
  const { needs } = allNeeds(spec);
  const picks = resolveNeeds(manifest, needs);
  const setting = spec.open ? settingOf(spec) : undefined;
  for (const n of needs) {
    if (n.sameAs) continue;
    const head = n.key.split(":")[0]!;
    const h = (row.heads[head] ??= [0, 0]);
    h[0]++;
    row.slots++;
    const p = picks.get(n.key);
    if (!n.world && p?.poor) {
      h[1]++;
      row.poor++;
      bump((poorTexts[head] ??= {}), n.text.toLowerCase().replace(/[^a-z ]/g, " "));
    }
    // World slots of open worlds: did the district's own biome answer, or a fallback?
    const steps = (n as OpenNeed).steps;
    // A named place's own picture (`landmark:<id>` of a point of interest): counted on its own, below.
    if (head === "landmark" && steps?.length && n.biome) {
      const a = byId.get(p?.slot.asset ?? "");
      const kind = n.prefer[0]!;
      places.all++;
      if (a?.roles.includes(kind)) places.kind++;
      else if (a && a.roles.includes("structure") && a.biomes.includes(n.biome)) places.biome++;
      if (a && setting && SETTINGS.some((x) => x !== setting && a.roles.includes(x))) places.foreign++;
      h[1] += a && (a.roles.includes(kind) || (a.roles.includes("structure") && a.biomes.includes(n.biome))) ? 0 : 1;
      continue;
    }
    if (n.world && steps?.length && n.biome) {
      const a = byId.get(p?.slot.asset ?? "");
      // Own art: the right kind of thing, made for the district's biome or for the game's setting
      // (a frontier saloon in a frontier game's mountain district). Anything else is a fallback.
      const parts0 = n.key.split(":");
      const kindOk = !!a && (head !== "poi" ? a.roles.includes(parts0[2]!) : parts0[1] === "landmark" ? a.roles.includes("structure") || a.roles.includes("landmark") : a.roles.includes(parts0[1]!));
      const placeOk = !!a && (a.biomes.includes(n.biome) || (!!setting && a.roles.includes(setting)));
      const hit = kindOk && placeOk ? 0 : kindOk ? 1 : -1;
      if (hit !== 0) {
        row.fallback++;
        h[1]++;
        const parts = n.key.split(":");
        const wrongKind = head === "poi" && hit < 0;
        if (wrongKind) wrong++;
        bump(fallbacks, head === "poi" ? `poi ${parts[1]} in ${n.biome}${wrongKind ? " (not that kind of place)" : ""}` : `${parts[2]} in ${n.biome}`);
      }
    }
  }
}

/** The nouns poor looks ask for most: a rough view of what the library lacks. */
const STOP = new Set("a an the of with and in on small large big tall short round long thin dark light bright pale glowing old little tiny huge giant red blue green yellow orange black white grey gray brown purple pink gold golden silver none projectile fire ice poison its his her for to from two one eyes body face head hat coat".split(" "));
function topWords(head: string, k = 30): string {
  const c: Record<string, number> = {};
  for (const [t, n] of Object.entries(poorTexts[head] ?? {})) for (const w of new Set(t.split(/\s+/))) if (w.length > 2 && !STOP.has(w)) bump(c, w, n);
  return Object.entries(c).sort((a, b) => b[1] - a[1]).slice(0, k).map(([w, n]) => `${w} ${n}`).join(", ");
}

const heads = [...new Set(Object.values(rows).flatMap((r) => Object.keys(r.heads)))].sort();
console.log(`Library: ${manifest.assets.length} assets. Games: ${specs.length}.\n`);
console.log(`| Kind of game | Games | Slots | Poor entity matches | World fallbacks | Poor per game |`);
console.log(`|---|---|---|---|---|---|`);
let T = { g: 0, s: 0, p: 0, f: 0 };
for (const [fam, r] of Object.entries(rows).sort()) {
  console.log(`| ${fam} | ${r.games} | ${r.slots} | ${r.poor} | ${r.fallback} | ${((r.poor + r.fallback) / r.games).toFixed(1)} |`);
  T = { g: T.g + r.games, s: T.s + r.slots, p: T.p + r.poor, f: T.f + r.fallback };
}
console.log(`| **all** | ${T.g} | ${T.s} | ${T.p} | ${T.f} | ${((T.p + T.f) / T.g).toFixed(1)} |`);

console.log(`\n| Slot | ${Object.keys(rows).sort().join(" | ")} | all |`);
console.log(`|---|${Object.keys(rows).map(() => "---|").join("")}---|`);
for (const h of heads) {
  let a = 0, b = 0;
  const cells = Object.keys(rows).sort().map((f) => { const x = rows[f]!.heads[h]; if (!x) return "-"; a += x[0]; b += x[1]; return `${x[1]}/${x[0]}`; });
  if (b) console.log(`| ${h} | ${cells.join(" | ")} | ${b}/${a} (${Math.round((100 * b) / a)}%) |`);
}

console.log(`\nWorld fallbacks (open worlds), most frequent (${wrong} set pieces are not even the right kind of place):`);
for (const [k, n] of Object.entries(fallbacks).sort((a, b) => b[1] - a[1]).slice(0, 40)) console.log(`  ${n}  ${k}`);
console.log(`\nNamed places (the picture a point of interest wears in the 3D world): ${places.all}; ${places.kind} a set piece of their kind, ${places.biome} a building of their biome found by name, ${places.all - places.kind - places.biome} neither; ${places.foreign} wear another setting's building.`);
console.log(`\nDistrict style / biome in open worlds:`);
console.log("  " + Object.entries(styleUse).sort((a, b) => b[1] - a[1]).map(([k, n]) => `${k} ${n}`).join(", "));
console.log(`\nBiomes per kind of game:`);
for (const [f, o] of Object.entries(biomeUse).sort()) console.log(`  ${f}: ` + Object.entries(o).sort((a, b) => b[1] - a[1]).map(([k, n]) => `${k} ${n}`).join(", "));
console.log(`\nWords in poor looks:`);
for (const h of Object.keys(poorTexts).sort()) console.log(`  ${h}: ${topWords(h)}`);
