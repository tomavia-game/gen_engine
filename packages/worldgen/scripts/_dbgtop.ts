import { FIXTURES } from "@gen/spec/fixtures";
import { buildWorld } from "../src/index";
import { syntheticSpec } from "../src/synthetic";
import { topReach } from "../src/check/top";
import { planWorld } from "../src/plan";
// usage: _dbgtop.ts <fixture|layout> <seed> <area> [size] [difficulty]
const [which = "top_town", seedS = "2", area = "main", size = "M", diff = "5"] = process.argv.slice(2);
const fixture = FIXTURES[which];
const spec = fixture ?? syntheticSpec({ layout: which, seed: Number(seedS), size: size as "M", difficulty: Number(diff) });
const w = buildWorld(spec, fixture ? Number(seedS) : undefined);
const a = w.areas[area]!;
const rp = planWorld(spec).regions.get(area)!;
const closed = new Set(a.spawns.filter((s) => s.props?.gate).map((s) => s.uid));
const seen = topReach(a, { abilities: new Set(rp.abilities), closed }, a.anchors.start ?? a.anchors[`from:${rp.from}`]!);
for (const s of a.spawns) if (s.props?.gate) console.log("gated", s.uid, s.ref, s.x, s.y, JSON.stringify(s.props));
for (let y = 0; y < a.h; y++) {
  let s = "";
  for (let x = 0; x < a.w; x++) {
    const t = a.tiles[y * a.w + x];
    const sp = a.spawns.find((q) => Math.floor(q.x) === x && Math.floor(q.y) === y);
    s += sp ? (sp.props?.gate ? "D" : sp.kind[0]!.toUpperCase()) : seen[y * a.w + x] ? "+" : t === 1 ? "#" : t === 0 ? "." : String(t);
  }
  console.log(String(y).padStart(3), s);
}
