// Which of the three seals of the island hold? Flood fill as packages/worldgen/src/check/open.ts does it.
import { readFileSync } from "node:fs";
import "../../../../packages/sim/src/index";
import { buildWorld } from "../../../../packages/worldgen/src/index";
import { Tile } from "../../../../packages/spec/src/index";
const spec = JSON.parse(readFileSync("study-runs/f/palm-castaway/bundle.json", "utf8")).spec;
for (const seed of [spec.meta.seed, 1, 2, 3, 4, 5]) {
  const w: any = buildWorld(spec, seed); const a = w.areas.open, o = a.open, W = a.w, H = a.h;
  const D = (i: number) => o.districts[o.districtMap[Math.floor(Math.floor(i / W) / o.districtCell) * Math.ceil(W / o.districtCell) + Math.floor((i % W) / o.districtCell)]]?.regionId;
  const sealOf: Record<string, number[]> = {};
  for (let i = 0; i < W * H; i++) { const b = w.blocks[o.block[i]]; if (b && /seal/.test(b)) (sealOf[b] ??= []).push(i); }
  const doors = a.spawns.filter((s: any) => s.kind === "object" && s.props?.gate);
  const st = a.anchors[w.startAnchor], start = Math.floor(st.y) * W + Math.floor(st.x);
  const flood = (openSeals: string[]) => {
    const seen = new Uint8Array(W * H), open = new Set(openSeals.flatMap((s) => sealOf[s] ?? [])), q = [start]; seen[start] = 1; const prev = new Int32Array(W * H).fill(-1);
    for (let k = 0; k < q.length; k++) { const i = q[k]!, x = i % W; for (const j of [x > 0 ? i - 1 : -1, x < W - 1 ? i + 1 : -1, i - W, i + W]) if (j >= 0 && j < W * H && !seen[j] && (a.tiles[j] === Tile.Empty || open.has(j))) { seen[j] = 1; prev[j] = i; q.push(j); } }
    return { seen, prev };
  };
  const count = (r: Uint8Array) => { const c: Record<string, number> = {}; r.forEach((v, i) => { if (v) c[D(i)!] = (c[D(i)!] ?? 0) + 1; }); return JSON.stringify(c); };
  console.log("seed", seed, "seal blocks", Object.fromEntries(Object.entries(sealOf).map(([k, v]) => [k, v.length + " @" + (v[0]! % W) + "," + Math.floor(v[0]! / W)])), "doors", doors.map((d: any) => `${d.ref}@${d.x | 0},${d.y | 0} ${JSON.stringify(d.props.gate)}`).join(" "));
  console.log("  nothing opened:", count(flood([]).seen)); console.log("  vine seal opened:", count(flood(["vine_seal"]).seen)); console.log("  both opened:", count(flood(["vine_seal", "basalt_seal"]).seen));
  if (seed === spec.meta.seed) { const f = flood(["vine_seal"]); let i = 72 * W + 130; for (let d = 0; d < 3 && !f.seen[i]; d++) i += W; if (f.seen[i]) { const p = []; for (let j = i; j >= 0; j = f.prev[j]!) p.push(j); p.reverse(); console.log("  path start -> Sunstone Ridge without the basalt seal:", p.length, "tiles via", p.filter((_, k) => k % 15 === 0).map((j) => `${j % W},${Math.floor(j / W)}(${D(j)!.slice(0, 4)})`).join(" ")); } }
}
