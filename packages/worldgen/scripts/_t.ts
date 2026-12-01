import { buildWorld } from "../src/index";
import { syntheticSpec } from "../src/synthetic";
const [layout = "side_hub", seed = "9", area = "main"] = process.argv.slice(2);
const spec = syntheticSpec({ layout, seed: Number(seed), size: "M", difficulty: 5 });
const w = buildWorld(spec);
const a = w.areas[area]!;
console.log(spec.regions[0]!.beats.map((b) => b.beat + (b.ref ? ":" + b.ref : "")).join(" "), "| abil", spec.player.abilities.join(","), "| conn", JSON.stringify(spec.regions[0]!.connections));
for (const s of a.spawns) if (s.props?.gate || s.props?.flag || s.props?.item || s.kind === "pickup") console.log(s.uid, s.kind, s.objectType ?? s.ref, s.x, s.y, JSON.stringify(s.props ?? {}));
