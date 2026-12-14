import { readFileSync } from "node:fs";
import { buildWorld } from "/home/user/gen_engine/packages/worldgen/src/index.ts";
import { parseSpec } from "/home/user/gen_engine/packages/spec/src/index.ts";
const b = JSON.parse(readFileSync(process.argv[2]!, "utf8"));
const spec = parseSpec(b.spec);
const w = buildWorld(spec, spec.meta.seed);
for (const id in w.areas) {
  const a = w.areas[id]!;
  const sp = a.spawns.filter((s: any) => s.kind === "npc" || s.kind === "boss" || (id !== "open" && s.kind === "object")).map((s: any) => `${s.kind}:${s.ref}@${Math.round(s.x)},${Math.round(s.y)}`);
  if (sp.length) console.log(id, a.regionId, sp.join(" "));
}
const open = w.areas.open as any;
for (const p of open.open?.pois ?? []) console.log("poi", p.id, p.kind, p.name, p.regionId ?? p.district, Math.round(p.x), Math.round(p.y));
console.log("vehicles", open.spawns.filter((s: any) => s.kind === "vehicle").map((s: any) => `${s.ref}@${Math.round(s.x)},${Math.round(s.y)}`).join(" "));
console.log("objects", open.spawns.filter((s: any) => s.kind === "object").map((s: any) => `${s.ref}@${Math.round(s.x)},${Math.round(s.y)}`).join(" "));
