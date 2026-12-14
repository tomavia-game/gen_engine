/**
 * Open sky between islands (`spec.open.layout: "islands"` with an airy biome,
 * packages/worldgen/src/open/islands.ts). The channel's tiles stay `Tile.Water`
 * for the simulation; their floor material is `terrain:<biome>:sky`, and that
 * material is the only signal a renderer gets. Every presentation layer that
 * would draw water there (3D chunks, the 2D chunk painter, the map, splashes,
 * wakes and boat shadows) asks this module instead of the tile alone.
 *
 * Pure and shared by the 3D renderer, the 2D renderer and the HUD map.
 */
import { Tile, type Area } from "@gen/spec";

/** Whether a floor material key names the open-sky void (`terrain:<biome>:sky`). */
export function isSkyFloor(key: string | undefined): boolean {
  return !!key && key.startsWith("terrain:") && key.endsWith(":sky");
}

const cache = new WeakMap<Area, Uint8Array | null>();

/**
 * 1 per tile that is open sky (water for the sim, the void for the eye), or null
 * when the area has none: a land world, a sea-islands world, a regional area.
 * Cached per area object; areas are immutable once built.
 */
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

/**
 * A test "is this point open sky" for an area, or null when it has none (the usual case: callers skip
 * the check). Used where something would sit on the water: the fishing line and bobber, the fishing
 * splash, a vehicle's ground shadow.
 */
export function skyTest(area: Area): ((x: number, y: number) => boolean) | null {
  const mask = skyMask(area);
  return mask ? (x, y) => skyAt(mask, area, x, y) : null;
}

/** Whether the tile under a point is open sky (false outside the area: the edge is drawn by each renderer). */
export function skyAt(mask: Uint8Array | null, area: Pick<Area, "w" | "h">, x: number, y: number): boolean {
  if (!mask) return false;
  const ix = Math.floor(x), iy = Math.floor(y);
  if (ix < 0 || iy < 0 || ix >= area.w || iy >= area.h) return false;
  return mask[iy * area.w + ix] === 1;
}
