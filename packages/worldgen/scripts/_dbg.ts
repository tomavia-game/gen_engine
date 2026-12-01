import { FIXTURES } from "@gen/spec/fixtures";
import { buildWorld } from "../src/index";
import { jumper } from "../src/physics";
import { sideReach } from "../src/check/side";
import { planWorld } from "../src/plan";
import { syntheticSpec } from "../src/synthetic";

const [fx = "side_emberwake", areaId = "frozen_stair", y0s = "60", y1s = "100", abs, x0s = "0"] = process.argv.slice(2);
const sp = fx.split(":");
const spec = fx.startsWith("synthetic:") ? syntheticSpec({ layout: sp[1]!, seed: Number(sp[2]), size: (sp[3] ?? "M") as "S", difficulty: Number(sp[4] ?? 5) }) : FIXTURES[fx]!;
const w = buildWorld(spec);
const a = w.areas[areaId]!;
const ab = abs && abs !== "-" ? abs.split(",") : planWorld(spec).regions.get(areaId)!.abilities;
console.log("abilities", ab.join(","));
const j = jumper(spec.player, ab);
const r = sideReach(a, j, { abilities: new Set(ab), closed: new Set() }, a.anchors.start ?? Object.entries(a.anchors).find(([k]) => k.startsWith("from:"))![1]);
const x0 = Number(x0s);
for (let y = Number(y0s); y < Number(y1s); y++) {
  let s = "";
  for (let x = x0; x < Math.min(a.w, x0 + 200); x++) {
    const t = a.tiles[y * a.w + x];
    s += r.stand.has(y * a.w + x) ? "S" : r.climb.has(y * a.w + x) ? "c" : t === 1 ? "#" : t === 2 ? "=" : t === 4 ? "^" : t === 3 ? "H" : t ? "?" : ".";
  }
  console.log(String(y).padStart(3), s);
}
