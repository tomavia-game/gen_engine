// Build open-world bundles for the 3D harness: the open fixtures, their world (the real
// generator's once it builds open areas, else dev/openMock.ts) and assets resolved offline
// from the real library. Writes dev/dist/open3d/<name>.json.
// Usage: npx tsx scripts/build-open3d.ts [name ...] [--flesh]
//        --flesh also writes <name>_flesh.json: the dev variant with every fleshing-out system on
//        (dev/flesh.ts), its world built by the real generator (harnessOpen.html?flesh=1)
//        npx tsx scripts/build-open3d.ts --spec <file.json> <name>   (a spec, or any file with a `spec`
//        field such as a pipeline smoke result; its art is resolved offline from the library like the fixtures')
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import type { AssetManifest, GameSpec, ResolvedAssets } from "@gen/spec";
import { OPEN_FIXTURES } from "@gen/spec/fixtures";
import { listSlots } from "@gen/worldgen";
import type { SlotNeed } from "@gen/pipeline/assets/slots";
import { referencedAssets, resolveAssetsOffline, resolveNeeds } from "@gen/pipeline/assets/offline";
import { openWorldFor } from "./open-world";
import { fleshVariant } from "../dev/flesh";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
// GEN_MANIFEST: resolve against another manifest (the library before a round of new art), for before and after frames.
const manifest = JSON.parse(readFileSync(process.env.GEN_MANIFEST ?? join(root, "../../library/manifest.json"), "utf8")) as AssetManifest;
const out = join(root, "dev/dist/open3d");
mkdirSync(out, { recursive: true });

/** No aliases needed now that the open-world biomes have their own sets. */
const ALIAS: Record<string, string> = {};
/** Street parts come from the pipeline's open-world needs (pipeline/src/assets/open.ts). */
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
const specs: Record<string, GameSpec> = { ...OPEN_FIXTURES };
const flesh = process.argv.includes("--flesh");
let want = process.argv.slice(2).filter((a) => !a.startsWith("--"));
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
  // OPEN_SEED=<n> builds the world of another seed into <name>_s<n>.json.
  const seed = process.env.OPEN_SEED ? Number(process.env.OPEN_SEED) : spec0.meta.seed;
  const spec: GameSpec = { ...spec0, meta: { ...spec0.meta, render: "3d", seed } };
  const t0 = performance.now();
  const { world, mock } = openWorldFor(spec);
  const ms = performance.now() - t0;
  // Entity and open-world slots (vehicles, wrecks, peds, blocks, street textures) as the pipeline resolves them;
  // then the stand-in world's own terrain and decor keys the pipeline's world pass does not list.
  const base = resolveAssetsOffline(spec, manifest, "/library/");
  const slots: ResolvedAssets["slots"] = { ...base.slots };
  const picks = resolveNeeds(manifest, worldNeeds(listSlots(world).filter((k) => !slots[k])));
  for (const [key, p] of picks) if (p.slot.asset) slots[key] = p.slot;
  const assets: ResolvedAssets = { base: "/library/", slots, assets: referencedAssets(manifest, slots) };
  writeFileSync(join(out, `${name}${process.env.OPEN_SEED ? `_s${seed}` : ""}.json`), JSON.stringify({ spec, world, assets }));
  const a = world.areas[world.startArea]!;
  console.log(`${name}: ${mock ? "mock world" : "worldgen"} ${a.w}x${a.h} in ${ms.toFixed(0)} ms, ${a.open?.buildings.length ?? 0} buildings, ${Object.keys(slots).length} slots resolved`);
}
