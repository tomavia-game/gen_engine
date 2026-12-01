/**
 * Fields: farmland districts and the land around a village get fenced plots of
 * crops beside their roads and paths. A low fence rings each plot with a gate
 * gap facing the nearest road; rows of crops are decor on field floor.
 */
import { Tile, slot } from "@gen/spec";
import { S, type OpenGen } from "./gen";

export function plantFields(g: OpenGen): void {
  const { N } = g;
  for (const d of g.districts) {
    if (d.style !== "farmland" && d.style !== "village") continue;
    const rng = g.rng.fork("fields", d.id);
    const area = d.cells * g.cell * g.cell;
    const want = Math.round(area / (d.style === "farmland" ? 700 : 1600));
    const biome = d.region.biome;
    let made = 0;
    for (let tries = 0; tries < want * 12 && made < want; tries++) {
      const w = rng.int(10, 18), h = rng.int(7, 12);
      const x = rng.int(d.x0 + 2, d.x1 - w - 2), y = rng.int(d.y0 + 2, d.y1 - h - 2);
      let ok = true;
      let road = 0;
      for (let yy = y - 1; yy <= y + h && ok; yy++)
        for (let xx = x - 1; xx <= x + w; xx++) {
          if (!g.inner(xx, yy)) { ok = false; break; }
          const i = yy * N + xx;
          const edge = xx === x - 1 || yy === y - 1 || xx === x + w || yy === y + h;
          if (edge) { if (g.net[i]) road++; continue; }
          if (g.owner[i] !== d.idx || g.tile[i] !== Tile.Empty || g.keep[i] || g.surf[i] !== S.Ground) { ok = false; break; }
        }
      if (!ok) continue;
      // A gate gap on the side nearest the middle of the plot's long edge.
      const gx = x + (w >> 1), gy = y + h - 1;
      for (let yy = y; yy < y + h; yy++)
        for (let xx = x; xx < x + w; xx++) {
          const i = yy * N + xx;
          const rim = xx === x || yy === y || xx === x + w - 1 || yy === y + h - 1;
          if (rim && !(Math.abs(xx - gx) <= 1 && yy === gy) && !(xx === x && yy === y + (h >> 1))) { g.tile[i] = Tile.Low; g.surf[i] = S.Yard; }
          else { g.surf[i] = S.Field; g.keep[i] = 1; }
        }
      for (let yy = y + 2; yy < y + h - 2; yy += 2) g.deco(slot.prop(biome, "small"), x + w / 2, yy + 0.5, 1, { scale: 1.1, sway: true });
      if (road || rng.chance(0.5)) g.deco(slot.prop(biome, "sign"), gx + 1.6, gy + 1.2, 2, { scale: 0.8 });
      made++;
    }
  }
}
