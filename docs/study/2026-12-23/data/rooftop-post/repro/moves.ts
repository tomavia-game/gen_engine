// Where each move, letter and stamp lies, and where the first tiles of each street are.
import { readFileSync } from "node:fs";
import { buildWorld } from "../../../../packages/worldgen/src/index";
const spec = JSON.parse(readFileSync("study-runs/f/rooftop-post/bundle.json", "utf8")).spec;
const w: any = buildWorld(spec, spec.meta.seed);
for (const a of Object.values(w.areas) as any[]) {
  console.log("==", a.id, `${a.w}x${a.h}`, "start", JSON.stringify(a.start ?? a.entry ?? ""), "exits", JSON.stringify(a.exits ?? a.portals)?.slice(0, 400));
  const cnt: Record<string, number> = {};
  for (const s of a.spawns) { const k = s.kind + ":" + (s.objectType ?? s.ref); cnt[k] = (cnt[k] ?? 0) + 1; }
  console.log(JSON.stringify(cnt));
  console.log(a.spawns.map((s: any) => `${s.ref || s.objectType}@${s.x | 0},${s.y | 0}${s.props ? JSON.stringify(s.props) : ""}`).join("  "));
}
