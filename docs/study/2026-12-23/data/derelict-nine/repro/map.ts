// Print one area of the built world. tsx map.ts <area> [x0 x1 y0 y1]
import { readFileSync } from "node:fs";
import { buildWorld } from "../../../../packages/worldgen/src/index";
const slug = process.env.SLUG ?? "derelict-nine";
const b = JSON.parse(readFileSync(`study-runs/f/${slug}/bundle.json`, "utf8"));
const w: any = buildWorld(b.spec, b.spec.meta.seed);
const [id, x0 = "0", x1 = "999", y0 = "0", y1 = "999"] = process.argv.slice(2);
const a = w.areas[id] ?? w.areas.get?.(id);
console.log(Object.keys(w), Object.keys(a), a.w, a.h);
const W = a.w ?? a.width, H = a.h ?? a.height;
const t = a.tiles ?? a.grid ?? a.collision;
const pal = a.palette ?? null;
const at = (x: number, y: number) => t[y * W + x];
const seen = new Map<any, number>();
for (const v of t) seen.set(v, (seen.get(v) ?? 0) + 1);
console.log("codes", [...seen], pal ?? "");
const marks = new Map<string, string>(); const legend: string[] = []; const L = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
let n = 0;
for (const s of [...(a.spawns ?? []), ...(a.exits ?? []).map((e: any) => ({ ...e, kind: "exit" })), ...(a.anchors ?? []).map?.((e: any) => ({ ...e, kind: "anchor" })) ?? []]) { const c = L[n++ % L.length]!; marks.set(`${Math.floor(s.x)},${Math.floor(s.y)}`, c); legend.push(`${c} ${s.kind} ${s.ref ?? s.id ?? s.to ?? ""} ${Math.floor(s.x)},${Math.floor(s.y)} ${JSON.stringify(s.gate ?? s.props ?? "").slice(0, 100)}`); }
for (let y = +y0; y < Math.min(H, +y1); y++) { let r = String(y).padStart(3) + " "; for (let x = +x0; x < Math.min(W, +x1); x++) { const v = at(x, y); r += marks.get(`${x},${y}`) ?? (v === 0 ? "." : v < 10 ? String(v) : String.fromCharCode(87 + v)); } console.log(r); }
console.log(legend.join("\n"));
