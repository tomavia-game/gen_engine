import { buildWorld } from "../src/index";
import { syntheticSpec } from "../src/synthetic";
const spec = syntheticSpec({ layout: "side_linear", seed: 109, size: "M", difficulty: 10 });
const a = buildWorld(spec).areas.main!;
for (let y = 22; y < 28; y++) { let s = ""; for (let x = 60; x < 80; x++) s += a.tiles[y * a.w + x]; console.log(y, s); }
