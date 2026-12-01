/**
 * Slot coverage of the real library for specs on disk (smoke results, bundles):
 *   tsx scripts/slot-coverage.ts <json files with .spec or .bundle.spec>...
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseSpec, type AssetManifest } from "@gen/spec";
import { allNeeds, resolveNeeds } from "../src/assets/offline";

const here = path.dirname(fileURLToPath(import.meta.url));
const manifest = JSON.parse(readFileSync(path.resolve(here, "../../../library/manifest.json"), "utf8")) as AssetManifest;
const byId = new Map(manifest.assets.map((a) => [a.id, a]));
let total = 0;
let missing = 0;
let poor = 0;
for (const f of process.argv.slice(2)) {
  const j = JSON.parse(readFileSync(f, "utf8"));
  const raw = j.spec ?? j.bundle?.spec;
  if (!raw) continue;
  const spec = parseSpec(raw);
  const { needs, worldError } = allNeeds(spec);
  const picks = resolveNeeds(manifest, needs);
  const miss = needs.filter((n) => !picks.get(n.key)?.slot.asset);
  const weak = needs.filter((n) => !n.world && !n.sameAs && picks.get(n.key)?.poor);
  const fewAlts = needs.filter((n) => n.key.startsWith("prop:") && !(picks.get(n.key)?.slot.alts?.length));
  total += needs.length;
  missing += miss.length;
  poor += weak.length;
  console.log(`${path.basename(f).slice(0, 50).padEnd(50)} ${needs.length} slots, ${miss.length} missing, ${weak.length} poor entity matches, ${fewAlts.length} decor slots without alts${worldError ? ` WORLD ERROR ${worldError}` : ""}`);
  for (const n of miss) console.log(`   missing ${n.key} (${n.kind}${n.role ? ` role ${n.role}` : ""}${n.biome ? ` biome ${n.biome}` : ""})`);
  for (const n of weak) {
    const a = byId.get(picks.get(n.key)!.slot.asset);
    console.log(`   poor ${n.key} "${n.text.slice(0, 50)}" -> ${a?.id} [${a?.roles.join(",")}] text ${picks.get(n.key)!.candidates[0]?.text.toFixed(1)}`);
  }
}
console.log(`\nTOTAL ${total} slots, ${missing} missing, ${poor} poor entity matches`);
