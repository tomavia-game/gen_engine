import { readFileSync } from "node:fs";
import { buildWorld } from "../../../../packages/worldgen/src/index";
import { Tile } from "../../../../packages/spec/src/index";
const spec = JSON.parse(readFileSync("study-runs/f/rooftop-post/bundle.json", "utf8")).spec; const w: any = buildWorld(spec, spec.meta.seed);
const [area, x0, x1, y0, y1] = [process.argv[2], ...process.argv.slice(3).map(Number)] as any; const a = w.areas[area];
const T = Object.fromEntries(Object.entries(Tile).filter(([, v]) => typeof v === "number").map(([k, v]) => [v, k]));
for (let y = y0; y < y1; y++) { let r = ""; for (let x = x0; x < x1; x++) { const s = a.spawns.find((s: any) => Math.floor(s.x) === x && Math.floor(s.y) === y); const t = T[a.tiles[y * a.w + x]]!; r += s ? (s.objectType === "chest" ? "C" : s.objectType === "sign" ? "s" : s.kind === "npc" ? "N" : s.objectType === "saw" ? "*" : s.kind === "pickup" ? "o" : "O") : t === "Empty" ? "." : t === "Solid" ? "#" : t[0]; } console.log(String(y).padStart(3), r); }
