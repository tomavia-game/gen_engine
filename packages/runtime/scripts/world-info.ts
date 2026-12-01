// Summarise what @gen/worldgen produces for the fixtures: sizes, materials,
// decor and backdrop keys. Usage: npx tsx scripts/world-info.ts
import { FIXTURES } from "@gen/spec/fixtures";
import { resolveBuildWorld } from "../src/player/deps";

const build = resolveBuildWorld();
if (!build) {
  console.log("buildWorld is not available yet");
  process.exit(0);
}
for (const name of Object.keys(FIXTURES)) {
  const w = build(FIXTURES[name]!, 1);
  for (const a of Object.values(w.areas)) {
    const decor = [...new Set(a.decor.map((d) => `${d.key}@${d.layer}`))];
    console.log(`${name} ${a.id} ${a.layout} ${a.view} ${a.w}x${a.h} biome=${a.biome} palette=${a.palette} lighting=${a.lighting} weather=${a.weather}`);
    console.log(`  materials ${JSON.stringify(a.materials)}`);
    console.log(`  backdrop ${a.backdrop.join(", ")}`);
    console.log(`  decor ${a.decor.length}: ${decor.slice(0, 14).join(" ")}`);
    console.log(`  spawns ${a.spawns.length}: ${[...new Set(a.spawns.map((s) => `${s.kind}:${s.objectType ?? s.ref}`))].join(" ")}`);
    console.log(`  rooms ${a.rooms.length} floor=${!!a.floor} anchors=${Object.keys(a.anchors).join(",")}`);
  }
}
