import { readFileSync } from "node:fs";
import { parseSpec } from "/home/user/gen_engine/packages/spec/src/index.ts";
import { buildWorld } from "/home/user/gen_engine/packages/worldgen/src/index.ts";
const spec = parseSpec(JSON.parse(readFileSync(process.argv[2]!, "utf8")).spec);
const w: any = buildWorld(spec, spec.meta.seed);
const a = w.areas.open; const o = a.open;
console.log("size", a.w, a.h, "tiles", a.tiles?.length, "materials", JSON.stringify(a.materials).slice(0, 600));
console.log("districts", JSON.stringify(o.districts.map((d: any) => ({ id: d.regionId, c: d.center, rect: d.rect, biome: d.biome, style: d.style }))));
console.log("pois", JSON.stringify(o.pois.map((p: any) => [p.id, p.kind, p.x, p.y, p.district, p.interior ?? ""])));
console.log("road kinds", JSON.stringify(o.roads.edges.reduce((m: any, e: any) => (m[e.kind] = (m[e.kind] ?? 0) + 1, m), {})));
const mill = o.buildings.filter((b: any) => Math.abs(b.rect.x + b.rect.w/2 - 240) < 8 && Math.abs(b.rect.y + b.rect.h/2 - 140) < 8);
console.log("mill building", JSON.stringify(mill));
console.log("exits near mill", JSON.stringify(a.exits.filter((e: any) => Math.abs(e.rect.x - 240) < 6 && Math.abs(e.rect.y - 143) < 6)));
console.log("secrets", o.secrets?.length, JSON.stringify(o.secrets?.reduce((m: any, s: any) => (m[s.kind + ":" + (s.item||"-")] = (m[s.kind + ":" + (s.item||"-")] ?? 0) + 1, m), {})));
// tile census
const cnt: Record<string, number> = {}; for (const t of a.tiles) cnt[t] = (cnt[t] ?? 0) + 1; console.log("tile census", JSON.stringify(cnt));
console.log("elev", o.elev ? (() => { const c: any = {}; for (const e of o.elev) c[e] = (c[e] ?? 0) + 1; return JSON.stringify(c); })() : "none");
console.log("storm crown area", w.areas.storm_crown.w, w.areas.storm_crown.h);
