/** Survey the real library and the slot keys worldgen emits for the fixtures: tsx scripts/library-survey.ts */
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type { AssetManifest } from "@gen/spec";
import { FIXTURES } from "@gen/spec/fixtures";
import { buildWorld, listSlots } from "@gen/worldgen";

const here = path.dirname(fileURLToPath(import.meta.url));
const m = JSON.parse(readFileSync(path.resolve(here, "../../../library/manifest.json"), "utf8")) as AssetManifest;
const count = (xs: string[]) => Object.entries(xs.reduce<Record<string, number>>((o, x) => ((o[x] = (o[x] ?? 0) + 1), o), {})).sort((a, b) => b[1] - a[1]);
console.log("kinds", count(m.assets.map((a) => a.kind)));
for (const k of ["character", "enemy", "boss", "prop", "texture", "cap", "backdrop", "item", "weapon", "projectile", "portrait", "effect"]) {
  const as = m.assets.filter((a) => a.kind === k);
  console.log(`\n${k} ${as.length} roles:`, count(as.flatMap((a) => a.roles)).slice(0, 40).map(([r, n]) => `${r}:${n}`).join(" "));
  console.log("  examples:", as.slice(0, 4).map((a) => `${a.id} [${a.roles.join(",")}] {${a.biomes.join(",")}} anims=${Object.keys(a.frames).join("/")}`).join(" | "));
}
for (const [name, spec] of Object.entries(FIXTURES)) {
  const keys = listSlots(buildWorld(spec, spec.meta.seed));
  console.log(`\n${name}: ${keys.length} world slots, e.g.`, keys.slice(0, 40).join(" "));
}
