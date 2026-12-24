import { Tile, type Area } from "@gen/spec";

export interface NaturalWallMask {
  mass: Uint8Array;
  bare: Uint8Array;
  footprint: Uint8Array;
}

const isSetPiece = (key: string) => key.startsWith("landmark:") || key.startsWith("objtype:") || /:structure$/.test(key);

export function naturalWallMask(area: Pick<Area, "w" | "h" | "tiles" | "decor">): NaturalWallMask {
  const { w, h } = area;
  const solid = (x: number, y: number) => x >= 0 && y >= 0 && x < w && y < h && area.tiles[y * w + x] === Tile.Solid;
  const bare = new Uint8Array(w * h);
  const footprint = new Uint8Array(w * h);
  for (const d of area.decor) {
    if (!isSetPiece(d.key)) continue;
    const obj = d.key.startsWith("objtype:");
    const rw = obj ? 1 : 2.6 * (d.scale || 1), rh = obj ? 2 : 4.5 * (d.scale || 1);
    const x0 = Math.max(0, Math.floor(d.x - rw)), x1 = Math.min(w - 1, Math.floor(d.x + rw));
    const y0 = Math.max(0, Math.floor(d.y - rh)), y1 = Math.min(h - 1, Math.floor(d.y + 0.5));
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) bare[y * w + x] = 1;
    const bx = Math.floor(d.x), by = Math.floor(d.y - 0.01);
    if (!solid(bx, by)) continue;
    const stack = [by * w + bx];
    while (stack.length) {
      const k = stack.pop()!;
      if (footprint[k]) continue;
      const x = k % w, y = (k - x) / w;
      if (x < x0 || x > x1 || y < y0 || y > y1 || !solid(x, y)) continue;
      footprint[k] = 1;
      stack.push(k + 1, k - 1, k + w, k - w);
    }
  }
  const mass = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) if (area.tiles[i] === Tile.Solid && !footprint[i]) mass[i] = 1;
  return { mass, bare, footprint };
}
