import { readFileSync } from "node:fs";
import { parseSpec, Tile } from "../../../../packages/spec/src/index.ts";
import { buildWorld, checkWorld } from "../../../../packages/worldgen/src/index.ts";
for (const f of process.argv.slice(2)) { const j = JSON.parse(readFileSync(f, "utf8")); const spec = parseSpec(j.spec ?? j);
  let worlds = 0, faces = 0, blocked = 0, hubsBad = 0, stacked = 0, sw = 0, bad = 0;
  for (let seed = 1; seed <= 40; seed++) { const w: any = buildWorld(spec, seed); worlds++; if (!(checkWorld as any)(spec, w).ok) bad++;
    for (const r of spec.regions) if (r.layout === "side_hub") { const a = w.areas[r.id]; const at = (x: number, y: number) => a.tiles[y * a.w + x]; let hb = false;
      for (let y = 1; y < a.h - 1; y++) for (let x = 1; x < a.w - 1; x++) if (at(x, y) === Tile.Breakable && at(x, y + 1) === Tile.Breakable) { faces++;
        const open = (d: number) => [1, 2].every((k) => at(x + d * k, y) !== Tile.Solid && at(x + d * k, y + 1) !== Tile.Solid); if (open(-1) && open(1)) { blocked++; hb = true; } }
      if (hb) hubsBad++;
      for (const s of a.spawns) if (s.objectType === "switch" && s.props?.flag?.includes("_seal_")) { sw++; if (a.spawns.some((c: any) => c.objectType === "chest" && Math.abs(c.x - s.x) < 0.6 && c.y === s.y)) stacked++; } } }
  console.log(f.split("/").pop(), `worlds ${worlds}, checkWorld not ok ${bad}; secret faces ${faces}, standing in an open doorway ${blocked} (${hubsBad} hub areas); seal switches ${sw}, on a chest's spot ${stacked}`); }
