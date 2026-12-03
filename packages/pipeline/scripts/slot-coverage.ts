/**
 * Slot coverage of the real library for specs on disk (smoke results, bundles) or
 * for the built-in fixtures, open-world ones included:
 *   tsx scripts/slot-coverage.ts <json files with .spec or .bundle.spec>...
 *   tsx scripts/slot-coverage.ts --fixtures [names...]
 * Open-world slots (vehicle:, ped:, creature:, block:, poi: and street terrain) are counted
 * like every other slot; `-v` lists every open-world pick.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseSpec, type AssetManifest, type GameSpec } from "@gen/spec";
import { FIXTURES, OPEN_FIXTURES } from "@gen/spec/fixtures";
import { allNeeds, resolveNeeds } from "../src/assets/offline";

const here = path.dirname(fileURLToPath(import.meta.url));
const manifest = JSON.parse(readFileSync(path.resolve(here, "../../../library/manifest.json"), "utf8")) as AssetManifest;
const byId = new Map(manifest.assets.map((a) => [a.id, a]));
const args = process.argv.slice(2).filter((a) => a !== "-v");
const verbose = process.argv.includes("-v");
const OPEN_HEADS = new Set(["vehicle", "ped", "creature", "block", "poi"]);
const OPEN_PARTS = new Set(["road", "marking", "sidewalk", "facade", "roof"]);
const isOpenKey = (k: string) => OPEN_HEADS.has(k.split(":")[0]!) || (k.startsWith("terrain:") && OPEN_PARTS.has(k.split(":")[2]!));

const specs: [string, GameSpec][] = [];
if (args[0] === "--fixtures") {
  const all = { ...FIXTURES, ...OPEN_FIXTURES } as Record<string, GameSpec>;
  const names = args.length > 1 ? args.slice(1) : Object.keys(all);
  for (const n of names) if (all[n]) specs.push([n, all[n]!]);
} else {
  for (const f of args) {
    const j = JSON.parse(readFileSync(f, "utf8"));
    const raw = j.spec ?? j.bundle?.spec;
    if (raw) specs.push([path.basename(f), parseSpec(raw)]);
  }
}

let total = 0;
let missing = 0;
let poor = 0;
for (const [name, spec] of specs) {
  const { needs, worldError } = allNeeds(spec);
  const picks = resolveNeeds(manifest, needs);
  const miss = needs.filter((n) => !picks.get(n.key)?.slot.asset);
  const weak = needs.filter((n) => !n.world && !n.sameAs && picks.get(n.key)?.poor);
  const fewAlts = needs.filter((n) => n.key.startsWith("prop:") && !(picks.get(n.key)?.slot.alts?.length));
  const open = needs.filter((n) => isOpenKey(n.key));
  total += needs.length;
  missing += miss.length;
  poor += weak.length;
  console.log(`${name.slice(0, 50).padEnd(50)} ${needs.length} slots (${open.length} open-world), ${miss.length} missing, ${weak.length} poor entity matches, ${fewAlts.length} decor slots without alts${worldError ? ` WORLD ERROR ${worldError}` : ""}`);
  for (const n of miss) console.log(`   missing ${n.key} (${n.kind}${n.role ? ` role ${n.role}` : ""}${n.biome ? ` biome ${n.biome}` : ""})`);
  for (const n of weak) {
    const a = byId.get(picks.get(n.key)!.slot.asset);
    console.log(`   poor ${n.key} "${n.text.slice(0, 50)}" -> ${a?.id} [${a?.roles.join(",")}] text ${picks.get(n.key)!.candidates[0]?.text.toFixed(1)}`);
  }
  if (verbose) {
    for (const n of needs) {
      const s = picks.get(n.key)?.slot;
      console.log(`   ${n.key.padEnd(34)} -> ${s?.asset ?? "-"}${s?.hue ? ` hue ${s.hue}` : ""}   "${n.text.slice(0, 60)}"`);
    }
  }
}
console.log(`\nTOTAL ${total} slots, ${missing} missing, ${poor} poor entity matches`);
