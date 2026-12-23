import { isSkyFloor, type Area } from "@gen/spec";

const masks = new WeakMap<Area, Uint8Array | null>();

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

export function skyAt(a: Area, tx: number, ty: number): boolean {
  const m = skyMask(a);
  if (!m || tx < 0 || ty < 0 || tx >= a.w || ty >= a.h) return false;
  return m[ty * a.w + tx] === 1;
}

export function forgetSky(a: Area): void {
  masks.delete(a);
}
