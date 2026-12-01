// Top-down PPM preview of the open worlds the 3D harness uses (mock or real), for checking a world
// before rendering it. Usage: npx tsx scripts/open-preview.ts <outdir>
import { writeFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { OPEN_FIXTURES } from "@gen/spec/fixtures";
import { Tile } from "@gen/spec";
import { openWorldFor } from "./open-world";

const out = process.argv[2] ?? "/tmp/open-preview";
mkdirSync(out, { recursive: true });
for (const [name, spec] of Object.entries(OPEN_FIXTURES)) {
  const t0 = performance.now();
  const { world, mock } = openWorldFor(spec);
  const ms = performance.now() - t0;
  const a = world.areas[world.startArea]!;
  const o = a.open!;
  const N = a.w;
  const px = new Uint8Array(N * a.h * 3);
  const isBuilding = new Uint8Array(N * a.h);
  for (const b of o.buildings) for (let y = b.rect.y; y < b.rect.y + b.rect.h; y++) for (let x = b.rect.x; x < b.rect.x + b.rect.w; x++) isBuilding[y * N + x] = Math.min(255, b.floors * 20);
  for (let i = 0; i < N * a.h; i++) {
    const key = a.materials[a.floor?.[i] ?? 0]?.key ?? "";
    let c = [90, 140, 70];
    if (key.endsWith(":road")) c = [60, 60, 66];
    else if (key.endsWith(":sidewalk")) c = [150, 150, 150];
    else if (key.endsWith(":path")) c = [170, 140, 90];
    if (a.tiles[i] === Tile.Water) c = [50, 100, 170];
    if (a.tiles[i] === Tile.Solid) c = [110, 100, 90];
    if (isBuilding[i]) c = [180 - isBuilding[i]!, 120, 90];
    if (o.block[i]) c = [30 + (o.block[i]! * 37) % 200, 90 + (o.block[i]! * 53) % 120, 40];
    const e = o.elev?.[i] ?? 0;
    const k = 0.8 + Math.max(-0.3, Math.min(0.4, e * 0.04));
    px.set(c.map((v) => Math.max(0, Math.min(255, v * k))), i * 3);
  }
  writeFileSync(join(out, `${name}.ppm`), Buffer.concat([Buffer.from(`P6 ${N} ${a.h} 255\n`), Buffer.from(px)]));
  console.log(`${name}: ${mock ? "mock" : "worldgen"} ${N}x${a.h} in ${ms.toFixed(0)} ms, ${o.buildings.length} buildings, ${o.roads.edges.length} road edges, ${a.decor.length} decor, ${a.spawns.length} spawns, ${o.block.filter((b) => b).length} blocks`);
}
