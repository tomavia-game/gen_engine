/**
 * Open sky in an islands world whose biome is airy (worldgen `open/islands.ts`):
 * the channel between islands stays `Tile.Water` for collision, and its floor
 * material is `terrain:<biome>:sky` (`isSkyFloor` in @gen/spec). Sky is not water
 * for anything that needs water to be water: no fishing, no splash, no boats.
 *
 * The mask is built once per area from the pristine floor (never saved, a cache);
 * an area with no sky floor material has no mask and every query is one lookup.
 */
import { isSkyFloor, type Area } from "@gen/spec";

const masks = new WeakMap<Area, Uint8Array | null>();

/** One byte per tile, 1 on open sky; null when the area has none. */
export function skyMask(a: Area): Uint8Array | null {
  let m = masks.get(a);
  if (m !== undefined) return m;
  m = null;
  const floor = a.floor;
  if (floor && a.materials.some((x) => isSkyFloor(x?.key))) {
    const sky = a.materials.map((x) => isSkyFloor(x?.key));
    m = new Uint8Array(a.w * a.h);
    for (let i = 0; i < m.length; i++) if (sky[floor[i] ?? 0]) m[i] = 1;
  }
  masks.set(a, m);
  return m;
}

/** Is tile (tx, ty) of the area open sky? */
export function skyAt(a: Area, tx: number, ty: number): boolean {
  const m = skyMask(a);
  if (!m || tx < 0 || ty < 0 || tx >= a.w || ty >= a.h) return false;
  return m[ty * a.w + tx] === 1;
}

/** Drop the cached mask (a test or tool that rewrites an area's floor after the first query). */
export function forgetSky(a: Area): void {
  masks.delete(a);
}
