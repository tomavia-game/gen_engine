/**
 * Render every area of a fixture (or synthetic spec) to PNG for inspection.
 *
 *   pnpm --filter @gen/worldgen preview [fixture|synthetic:<layout>|path/to/bundle.json] [seed] [outDir]
 *
 * Writes <outDir>/<spec>_<area>.png (via ImageMagick `convert`) and prints
 * the check report. outDir defaults to <os tmpdir>/worldgen-preview.
 */
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import { tmpdir } from "node:os";
import { parseSpec, type GameSpec } from "@gen/spec";
import { FIXTURES } from "@gen/spec/fixtures";
import { buildWorld, checkWorld, renderAscii, renderPpm } from "../src/index";
import { syntheticSpec } from "../src/synthetic";

const [which = "all", seedArg, outArg] = process.argv.slice(2);
const out = outArg ?? join(tmpdir(), "worldgen-preview");
mkdirSync(out, { recursive: true });

const specs: [string, GameSpec][] = [];
if (which === "all") for (const [k, v] of Object.entries(FIXTURES)) specs.push([k, v]);
else if (which.startsWith("synthetic:")) {
  const layout = which.slice("synthetic:".length);
  specs.push([`syn_${layout}`, syntheticSpec({ layout, seed: Number(seedArg ?? 1), size: "M", difficulty: 5 })]);
} else if (which.endsWith(".json")) {
  const raw = JSON.parse(readFileSync(which, "utf8"));
  specs.push([basename(dirname(which)), parseSpec(raw.spec ?? raw)]);
} else specs.push([which, FIXTURES[which]!]);

for (const [name, spec] of specs) {
  const seed = seedArg !== undefined ? Number(seedArg) : spec.meta.seed;
  const world = buildWorld(spec, seed);
  for (const area of Object.values(world.areas)) {
    const base = join(out, `${name}_${area.id}`);
    writeFileSync(`${base}.ppm`, renderPpm(area, area.view === "side" ? 5 : 7));
    writeFileSync(`${base}.txt`, renderAscii(area));
    try {
      execFileSync("convert", [`${base}.ppm`, `${base}.png`]);
    } catch {
      console.warn("convert failed; PPM left in place");
    }
    console.log(`${base}.png  ${area.layout} ${area.w}x${area.h} spawns=${area.spawns.length} decor=${area.decor.length}`);
  }
  const rep = checkWorld(spec, world);
  console.log(rep.ok ? "check: ok" : `check: ${rep.issues.length} issues`);
  for (const i of rep.issues.slice(0, 40)) console.log(`  [${i.area}] ${i.kind}: ${i.what}`);
}
