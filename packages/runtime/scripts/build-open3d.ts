import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import type { AssetManifest, GameSpec, ResolvedAssets } from "@gen/spec";
import { OPEN_FIXTURES, OPEN_SHAPE_FIXTURES } from "@gen/spec/fixtures";
import { listSlots } from "@gen/worldgen";
import type { SlotNeed } from "@gen/pipeline/assets/slots";
import { referencedAssets, resolveAssetsOffline, resolveNeeds } from "@gen/pipeline/assets/offline";
import { openWorldFor } from "./open-world";
import { fleshVariant } from "../dev/flesh";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const manifest = JSON.parse(readFileSync(process.env.GEN_MANIFEST ?? join(root, "../../library/manifest.json"), "utf8")) as AssetManifest;
const out = join(root, "dev/dist/open3d");
mkdirSync(out, { recursive: true });

const ALIAS: Record<string, string> = {};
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

const sp = process.argv.indexOf("--spec");
const flesh = process.argv.includes("--flesh");
let want = process.argv.slice(2).filter((a) => !a.startsWith("--"));
const specs: Record<string, GameSpec> = { ...OPEN_FIXTURES, ...(want.length ? OPEN_SHAPE_FIXTURES : {}) };
if (sp >= 0) {
  const raw = JSON.parse(readFileSync(process.argv[sp + 1]!, "utf8")) as { spec?: GameSpec } & GameSpec;
  const name = process.argv[sp + 2] ?? "generated";
  specs[name] = raw.spec ?? raw;
  want = [name];
}
const jobs: [string, GameSpec][] = [];
for (const [name, spec0] of Object.entries(specs)) {
  if (want.length && !want.includes(name)) continue;
  jobs.push([name, spec0]);
  if (flesh && spec0.open) jobs.push([`${name}_flesh`, fleshVariant(spec0)]);
}
for (const [name, spec0] of jobs) {
  const seed = process.env.OPEN_SEED ? Number(process.env.OPEN_SEED) : spec0.meta.seed;
  const spec: GameSpec = { ...spec0, meta: { ...spec0.meta, render: "3d", seed } };
  const t0 = performance.now();
  const { world, mock } = openWorldFor(spec);
  const ms = performance.now() - t0;
  const base = resolveAssetsOffline(spec, manifest, "/library/");
  const slots: ResolvedAssets["slots"] = { ...base.slots };
  const picks = resolveNeeds(manifest, worldNeeds(listSlots(world).filter((k) => !slots[k])));
  for (const [key, p] of picks) if (p.slot.asset) slots[key] = p.slot;
  const assets: ResolvedAssets = { base: "/library/", slots, assets: referencedAssets(manifest, slots) };
  writeFileSync(join(out, `${name}${process.env.OPEN_SEED ? `_s${seed}` : ""}.json`), JSON.stringify({ spec, world, assets }));
  const a = world.areas[world.startArea]!;
  console.log(`${name}: ${mock ? "mock world" : "worldgen"} ${a.w}x${a.h} in ${ms.toFixed(0)} ms, ${a.open?.buildings.length ?? 0} buildings, ${Object.keys(slots).length} slots resolved`);
}
