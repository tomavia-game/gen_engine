// Build open-world bundles for the 3D harness: the open fixtures, their world (the real
// generator's once it builds open areas, else dev/openMock.ts) and assets resolved offline
// from the real library. Writes dev/dist/open3d/<name>.json.
// Usage: npx tsx scripts/build-open3d.ts [name ...]
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import type { AssetManifest, GameSpec, ResolvedAssets } from "@gen/spec";
import { OPEN_FIXTURES } from "@gen/spec/fixtures";
import { listSlots } from "@gen/worldgen";
import { entitySlots, type SlotNeed } from "@gen/pipeline/assets/slots";
import { referencedAssets, resolveNeeds } from "@gen/pipeline/assets/offline";
import { openWorldFor } from "./open-world";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const manifest = JSON.parse(readFileSync(join(root, "../../library/manifest.json"), "utf8")) as AssetManifest;
const out = join(root, "dev/dist/open3d");
mkdirSync(out, { recursive: true });

/** Open-world biomes without library sets yet borrow a neighbour's art (OPENWORLD-ASSETS.md: "else city's"). */
const ALIAS: Record<string, string> = { downtown: "city", harbor: "city", suburbs: "village" };
/** Texture parts the library has no art for yet: the renderer draws its own until A1 delivers them. */
const NEW_PARTS = new Set(["road", "marking", "sidewalk", "facade", "roof"]);

function worldNeeds(keys: string[]): SlotNeed[] {
  const needs: SlotNeed[] = [];
  for (const key of keys) {
    const [head, a = "", b = ""] = key.split(":");
    const biome = ALIAS[a] ?? a;
    const w = (n: Omit<SlotNeed, "key" | "world" | "genPriority" | "prefer">) => needs.push({ key, world: true, genPriority: 0, prefer: n.role ? [n.role] : [], ...n });
    if (head === "terrain") {
      if (!NEW_PARTS.has(b)) w({ kind: "texture", text: `${biome} ${b}`, biome, role: b });
    } else if (head === "prop") w({ kind: "prop", text: `${biome} ${b}`, biome, role: b });
  }
  return needs;
}

const want = process.argv.slice(2);
for (const [name, spec0] of Object.entries(OPEN_FIXTURES)) {
  if (want.length && !want.includes(name)) continue;
  const spec: GameSpec = { ...spec0, meta: { ...spec0.meta, render: "3d" } };
  const t0 = performance.now();
  const { world, mock } = openWorldFor(spec);
  const ms = performance.now() - t0;
  const needs = [...entitySlots(spec), ...worldNeeds(listSlots(world))];
  const picks = resolveNeeds(manifest, needs);
  const slots: ResolvedAssets["slots"] = {};
  for (const [key, p] of picks) if (p.slot.asset) slots[key] = p.slot;
  const assets: ResolvedAssets = { base: "/library/", slots, assets: referencedAssets(manifest, slots) };
  writeFileSync(join(out, `${name}.json`), JSON.stringify({ spec, world, assets }));
  const a = world.areas[world.startArea]!;
  console.log(`${name}: ${mock ? "mock world" : "worldgen"} ${a.w}x${a.h} in ${ms.toFixed(0)} ms, ${a.open?.buildings.length ?? 0} buildings, ${Object.keys(slots).length} slots resolved`);
}
