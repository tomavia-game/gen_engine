import { Tile, isSkyFloor, type Area } from "@gen/spec";

export { isSkyFloor };

const cache = new WeakMap<Area, Uint8Array | null>();

export function skyMask(area: Area): Uint8Array | null {
  if (cache.has(area)) return cache.get(area)!;
  let out: Uint8Array | null = null;
  const floor = area.floor;
  const sky = area.materials.map((m) => isSkyFloor(m?.key));
  if (floor && sky.some(Boolean)) {
    const n = area.w * area.h;
    const m = new Uint8Array(n);
    let any = false;
    for (let i = 0; i < n; i++) {
      if (area.tiles[i] === Tile.Water && sky[floor[i] ?? 0]) {
        m[i] = 1;
        any = true;
      }
    }
    if (any) out = m;
  }
  cache.set(area, out);
  return out;
}

export function skyTest(area: Area): ((x: number, y: number) => boolean) | null {
  const mask = skyMask(area);
  return mask ? (x, y) => skyAt(mask, area, x, y) : null;
}

export function skyAt(mask: Uint8Array | null, area: Pick<Area, "w" | "h">, x: number, y: number): boolean {
  if (!mask) return false;
  const ix = Math.floor(x), iy = Math.floor(y);
  if (ix < 0 || iy < 0 || ix >= area.w || iy >= area.h) return false;
  return mask[iy * area.w + ix] === 1;
}
