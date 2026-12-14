/**
 * Render open-world fixtures (or a bundle) to PNG maps and print the world check.
 *
 *   pnpm --filter @gen/worldgen exec tsx scripts/preview-open.ts [open_saltmarrow|open_sundered_vale|all|path/to/bundle.json] [seeds, e.g. 1,2,3] [outDir] [scale] [islands]
 *
 * A fifth argument `islands` builds each spec with `open.layout = "islands"`.
 *
 * Writes <outDir>/<spec>_s<seed>.png for the open area and <spec>_s<seed>_<area>.png
 * for interiors and special regions (needs ImageMagick `convert`).
 */
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import { tmpdir } from "node:os";
import { parseSpec, type GameSpec } from "@gen/spec";
import { OPEN_FIXTURES } from "@gen/spec/fixtures";
import { buildWorld, checkWorld, renderPpm } from "../src/index";
import { renderOpenPpm } from "../src/open/preview";

const [which = "all", seedArg = "", outArg, scaleArg, layoutArg] = process.argv.slice(2);
const out = outArg ?? join(tmpdir(), "worldgen-open");
const scale = Number(scaleArg ?? 3);
mkdirSync(out, { recursive: true });

const specs: [string, GameSpec][] = [];
if (which === "all") for (const [k, v] of Object.entries(OPEN_FIXTURES)) specs.push([k, v]);
else if (which.endsWith(".json")) {
  const raw = JSON.parse(readFileSync(which, "utf8"));
  specs.push([basename(dirname(which)), parseSpec(raw.spec ?? raw)]);
} else specs.push([which, OPEN_FIXTURES[which]!]);
if (layoutArg === "islands") for (const s of specs) { s[1] = structuredClone(s[1]); s[1].open!.layout = "islands"; s[0] += "_islands"; }

const png = (base: string, ppm: Buffer) => {
  writeFileSync(`${base}.ppm`, ppm);
  try { execFileSync("convert", [`${base}.ppm`, `${base}.png`]); execFileSync("rm", [`${base}.ppm`]); } catch { console.warn("convert failed; PPM left in place"); }
};

for (const [name, spec] of specs) {
  const seeds = seedArg ? seedArg.split(",").map(Number) : [spec.meta.seed];
  const kinds = Object.fromEntries((spec.blocks ?? []).map((b) => [b.id, b.kind]));
  for (const seed of seeds) {
    const t0 = performance.now();
    const world = buildWorld(spec, seed);
    const ms = performance.now() - t0;
    const open = world.areas.open!;
    png(join(out, `${name}_s${seed}`), renderOpenPpm(world, open, scale, kinds));
    for (const a of Object.values(world.areas)) if (a.id !== "open") png(join(out, `${name}_s${seed}_${a.id}`), renderPpm(a, 8));
    const o = open.open!;
    console.log(`${name} seed ${seed}: ${ms.toFixed(0)} ms, ${open.w}x${open.h}, districts ${o.districts.length}, pois ${o.pois.length}, buildings ${o.buildings.length}, road nodes ${o.roads.nodes.length} edges ${o.roads.edges.length}, spawns ${open.spawns.length}, decor ${open.decor.length}, areas ${Object.keys(world.areas).join(" ")}`);
    const rep = checkWorld(spec, world);
    console.log(rep.ok ? "  check: ok" : `  check: ${rep.issues.length} issues`);
    for (const i of rep.issues.slice(0, 30)) console.log(`    [${i.area}] ${i.kind}: ${i.what}`);
  }
}
