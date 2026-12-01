/** Decor volume per area: total, per 10 floor tiles, and by category. tsx scripts/decor-count.ts [fixture] */
import { FIXTURES } from "@gen/spec/fixtures";
import { Tile } from "@gen/spec";
import { buildWorld } from "../src/index";

for (const name of process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(FIXTURES)) {
  const spec = FIXTURES[name]!;
  const world = buildWorld(spec);
  for (const a of Object.values(world.areas)) {
    let floor = 0;
    for (let i = 0; i < a.tiles.length; i++) {
      const t = a.tiles[i];
      if (a.view === "top" ? t === Tile.Empty : t === Tile.Empty && i + a.w < a.tiles.length && (a.tiles[i + a.w] === Tile.Solid || a.tiles[i + a.w] === Tile.OneWay)) floor++;
    }
    const cats = new Map<string, number>();
    for (const d of a.decor) { const c = d.key.split(":").slice(-1)[0]!; cats.set(c, (cats.get(c) ?? 0) + 1); }
    console.log(`${name}/${a.id} ${a.w}x${a.h}: ${a.decor.length} decor, ${((a.decor.length / Math.max(1, floor)) * 10).toFixed(2)} per 10 floor tiles;`, [...cats].map(([k, v]) => `${k} ${v}`).join(", "));
  }
}
