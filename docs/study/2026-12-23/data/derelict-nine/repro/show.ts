import { readFileSync } from "node:fs";
import { parseSpec, Tile } from "../../../../packages/spec/src/index.ts";
import { buildWorld, checkWorld } from "../../../../packages/worldgen/src/index.ts";
const [f, rid, seed] = process.argv.slice(2);
const spec = parseSpec(JSON.parse(readFileSync(f!, "utf8")).spec); if (seed) spec.meta.seed = Number(seed);
const w = buildWorld(spec, spec.meta.seed);
const issues = (checkWorld as any)(spec, w); console.log("checkWorld:", JSON.stringify(issues).slice(0, 1500));
const a: any = Object.values((w as any).areas).find((x: any) => x.id === rid || x.regionId === rid) ?? (w as any).areas[rid!];
const ch: Record<number, string> = {}; for (const [k, v] of Object.entries(Tile)) if (typeof v === "number") ch[v] = ({ Empty: " ", Solid: "#", OneWay: "=", Ladder: "H", Hazard: "^", Breakable: "%", Water: "~" } as any)[k] ?? k[0];
const g: string[][] = []; for (let y = 0; y < a.h; y++) g.push(Array.from({ length: a.w }, (_, x) => ch[a.tiles[y * a.w + x]] ?? "?"));
const list: string[] = [];
for (const s of a.spawns) { const c = s.kind === "enemy" ? "e" : s.kind === "npc" ? "N" : s.kind === "boss" ? "B" : s.objectType === "door" ? "D" : s.objectType === "switch" ? "S" : s.objectType === "chest" ? "C" : s.kind === "pickup" ? "p" : "o"; const y = Math.floor(s.y) - 1; if (g[y]) g[y]![Math.floor(s.x)] = c; if ("DSCNBo".includes(c)) list.push(`${c} ${s.uid} ${s.ref ?? ""} ${s.objectType ?? s.kind} (${s.x},${s.y}) ${JSON.stringify(s.props ?? {})}`); }
g.forEach((r, y) => console.log(String(y).padStart(3), r.join("")));
console.log(list.join("\n")); console.log("exits", JSON.stringify(a.exits)); console.log("anchors", JSON.stringify(a.anchors)); console.log("path", JSON.stringify(a.path ?? a.waypoints ?? []));
