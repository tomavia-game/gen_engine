/**
 * Blind pairs for judging the library by eye, not by word overlap:
 *   tsx scripts/art-pairs.ts <manifest before> <out dir> [--per 24] [--seed 7]
 *
 * Every stored game (smoke-results/ and the fixtures) is resolved twice, against the manifest
 * given (the library before a round of new art) and against the library as it is. For slots
 * whose picture changed it writes sheets of pairs: the look the game asked for, and the two
 * pictures as A and B in an order drawn from the seed. `key.json` holds which side is which
 * and is not shown to the judge; `score` reads the judges' answers:
 *   tsx scripts/art-pairs.ts score <out dir> <answers.json>...
 * An answers file is { "<pair id>": "A" | "B" | "tie" }.
 */
import { mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
import { parseSpec, type Asset, type AssetManifest, type GameSpec } from "@gen/spec";
import { FIXTURES, OPEN_FIXTURES } from "@gen/spec/fixtures";
import { allNeeds, resolveNeeds } from "../src/assets/offline";
import { settingOf } from "../src/assets/setting";

const here = path.dirname(fileURLToPath(import.meta.url));
// sharp is a dependency of @gen/assets, not of this package: load the copy that package installs.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const sharp = createRequire(path.resolve(here, "../../assets/package.json"))("sharp") as (...a: any[]) => any;
const library = path.resolve(here, "../../../library");
const args = process.argv.slice(2);
const opt = (name: string, d: number) => { const i = args.indexOf(`--${name}`); return i >= 0 ? Number(args[i + 1]) : d; };

interface Pair { id: string; head: string; game: string; key: string; text: string; before: string; after: string; a: "before" | "after" }

if (args[0] === "score") {
  const key = JSON.parse(readFileSync(path.join(args[1]!, "key.json"), "utf8")) as Pair[];
  const votes = new Map<string, string[]>();
  for (const f of args.slice(2)) for (const [id, v] of Object.entries(JSON.parse(readFileSync(f, "utf8")) as Record<string, string>)) votes.set(id, [...(votes.get(id) ?? []), v]);
  const tally: Record<string, { after: number; before: number; tie: number }> = {};
  for (const p of key) {
    const vs = votes.get(p.id);
    if (!vs) continue;
    // One verdict per pair: the majority of its judges, a tie when they split evenly.
    let s = 0;
    for (const v of vs) s += v === "tie" ? 0 : (v === "A") === (p.a === "after") ? 1 : -1;
    const t = (tally[p.head] ??= { after: 0, before: 0, tie: 0 });
    if (s > 0) t.after++; else if (s < 0) t.before++; else t.tie++;
  }
  let A = 0, B = 0, T = 0;
  console.log("| Slot | Pairs | New picture fits better | Old fits better | No difference |\n|---|---|---|---|---|");
  for (const [h, t] of Object.entries(tally).sort()) { console.log(`| ${h} | ${t.after + t.before + t.tie} | ${t.after} | ${t.before} | ${t.tie} |`); A += t.after; B += t.before; T += t.tie; }
  console.log(`| **all** | ${A + B + T} | ${A} (${Math.round((100 * A) / (A + B + T))}%) | ${B} (${Math.round((100 * B) / (A + B + T))}%) | ${T} |`);
  process.exit(0);
}

const before = JSON.parse(readFileSync(args[0]!, "utf8")) as AssetManifest;
const after = JSON.parse(readFileSync(path.join(library, "manifest.json"), "utf8")) as AssetManifest;
const out = args[1]!;
const per = opt("per", 24);
mkdirSync(out, { recursive: true });
const byId = new Map(after.assets.map((a) => [a.id, a]));

/** Seeded generator (mulberry32): the same seed gives the same sample and the same sides. */
function rng(seed: number) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const rand = rng(opt("seed", 7));

function walk(dir: string, o: string[] = []): string[] {
  for (const f of readdirSync(dir)) { const p = path.join(dir, f); if (statSync(p).isDirectory()) walk(p, o); else if (f.endsWith(".json") && !f.startsWith("_") && !f.startsWith("intake")) o.push(p); }
  return o;
}
const specs: [string, GameSpec][] = Object.entries({ ...FIXTURES, ...OPEN_FIXTURES }).map(([n, s]) => [`fixture ${n}`, s as GameSpec]);
for (const f of walk(path.resolve(here, "../smoke-results"))) { try { const j = JSON.parse(readFileSync(f, "utf8")); const raw = j.spec ?? j.bundle?.spec; if (raw) specs.push([path.basename(f, ".json"), parseSpec(raw)]); } catch { /* no valid spec */ } }

const HEADS = new Set(["boss", "enemy", "npc", "player", "ped", "vehicle", "weapon", "proj", "creature", "block", "poi", "item"]);
const changed: Record<string, Omit<Pair, "id" | "a">[]> = {};
const seen = new Set<string>();
for (const [game, spec] of specs) {
  const { needs } = allNeeds(spec);
  const b = resolveNeeds(before, needs), a = resolveNeeds(after, needs);
  const setting = spec.open ? settingOf(spec) : undefined;
  for (const n of needs) {
    const head = n.key.split(":")[0]!;
    if (!HEADS.has(head) || n.sameAs) continue;
    const x = b.get(n.key)?.slot.asset, y = a.get(n.key)?.slot.asset;
    if (!x || !y || x === y) continue;
    // What the judge is told: the look the game wrote, and for a place its kind and where it stands.
    const text = head === "poi" ? `${n.text} (a ${n.key.split(":")[1]} in a ${n.biome} district${setting ? ` of a ${setting} world` : ""})` : head === "proj" ? `${n.text} (a projectile)` : n.text;
    const dedupe = `${head}|${text}|${x}|${y}`;
    if (seen.has(dedupe)) continue;
    seen.add(dedupe);
    (changed[head] ??= []).push({ head, game, key: n.key, text, before: x, after: y });
  }
}

const pairs: Pair[] = [];
for (const [head, list] of Object.entries(changed).sort()) {
  // Seeded shuffle, then the first `per`.
  for (let i = list.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [list[i], list[j]] = [list[j]!, list[i]!]; }
  list.slice(0, per).forEach((p, i) => pairs.push({ ...p, id: `${head}-${i + 1}`, a: rand() < 0.5 ? "before" : "after" }));
  console.log(`${head}: ${list.length} changed slots, ${Math.min(per, list.length)} sampled`);
}

const CELL = 260, ROW = CELL + 46, COLS = 2, PER_SHEET = 6;
const esc = (s: string) => s.replace(/[<>&"']/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;", "'": "&apos;" })[c]!);
async function picture(id: string): Promise<Buffer> {
  const a = byId.get(id) as Asset;
  const f = (a.frames.idle ?? Object.values(a.frames)[0])![0]!;
  return sharp(path.join(library, a.file)).extract({ left: f.x, top: f.y, width: f.w, height: f.h }).resize(CELL - 16, CELL - 16, { fit: "inside" }).png().toBuffer();
}
const sheets: Record<string, string[]> = {};
for (let s = 0; s * PER_SHEET < pairs.length; s++) {
  const page = pairs.slice(s * PER_SHEET, (s + 1) * PER_SHEET);
  const W = COLS * (CELL * 2 + 24), H = Math.ceil(page.length / COLS) * ROW;
  const comp: { input: Buffer; left: number; top: number }[] = [];
  let svg = "";
  for (let i = 0; i < page.length; i++) {
    const p = page[i]!;
    const x0 = (i % COLS) * (CELL * 2 + 24), y0 = Math.floor(i / COLS) * ROW;
    const ids = p.a === "before" ? [p.before, p.after] : [p.after, p.before];
    for (let k = 0; k < 2; k++) {
      const buf = await picture(ids[k]!);
      const m = await sharp(buf).metadata();
      comp.push({ input: buf, left: x0 + k * CELL + Math.floor((CELL - m.width!) / 2), top: y0 + 44 + Math.floor((CELL - m.height!) / 2) });
      svg += `<text x="${x0 + k * CELL + 10}" y="${y0 + 62}" font-family="sans-serif" font-size="20" font-weight="bold" fill="#111">${k ? "B" : "A"}</text>`;
    }
    const t = p.text.length > 92 ? p.text.slice(0, 91) + "…" : p.text;
    svg += `<text x="${x0 + 8}" y="${y0 + 18}" font-family="sans-serif" font-size="13" font-weight="bold" fill="#111">${esc(p.id)}</text><text x="${x0 + 8}" y="${y0 + 36}" font-family="sans-serif" font-size="12" fill="#111">${esc(t)}</text>`;
    svg += `<rect x="${x0 + 2}" y="${y0 + 2}" width="${CELL * 2 + 16}" height="${ROW - 4}" fill="none" stroke="#555" stroke-width="1"/>`;
  }
  comp.push({ input: Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">${svg}</svg>`), left: 0, top: 0 });
  const name = `pairs_${String(s + 1).padStart(2, "0")}.png`;
  await sharp({ create: { width: W, height: H, channels: 4, background: "#8a8f98" } }).composite(comp).png().toFile(path.join(out, name));
  sheets[name] = page.map((p) => p.id);
}
writeFileSync(path.join(out, "key.json"), JSON.stringify(pairs, null, 1));
writeFileSync(path.join(out, "sheets.json"), JSON.stringify(sheets, null, 1));
console.log(`${pairs.length} pairs on ${Object.keys(sheets).length} sheets in ${out}`);
