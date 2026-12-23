export interface CutBox {
  x0: number;
  z0: number;
  x1: number;
  z1: number;
  lo: number;
  top: number;
}

export type P3 = readonly [number, number, number];

export const CUT_RIM = 0.9;

export function segHitsBox(a: P3, b: P3, box: CutBox): boolean {
  let t0 = 0, t1 = 1;
  const lo = [box.x0, box.lo, box.z0], hi = [box.x1, box.top, box.z1];
  for (let k = 0; k < 3; k++) {
    const d = b[k]! - a[k]!;
    if (Math.abs(d) < 1e-9) {
      if (a[k]! < lo[k]! || a[k]! > hi[k]!) return false;
      continue;
    }
    let ta = (lo[k]! - a[k]!) / d, tb = (hi[k]! - a[k]!) / d;
    if (ta > tb) [ta, tb] = [tb, ta];
    if (ta > t0) t0 = ta;
    if (tb < t1) t1 = tb;
    if (t0 > t1) return false;
  }
  return true;
}

export function focusSamples(fx: number, fz: number, ground: number, cam: P3, half = 1.1): P3[] {
  let rx = -(cam[2] - fz), rz = cam[0] - fx;
  const l = Math.hypot(rx, rz) || 1;
  rx /= l;
  rz /= l;
  const bx = (cam[0] - fx) / l, bz = (cam[2] - fz) / l;
  return [
    [fx, ground + 0.25, fz],
    [fx, ground + 1.6, fz],
    [fx + rx * half, ground + 0.8, fz + rz * half],
    [fx - rx * half, ground + 0.8, fz - rz * half],
    [fx + bx * 0.9, ground + 0.4, fz + bz * 0.9],
  ];
}

export function occluders(samples: readonly P3[], cam: P3, boxes: readonly { id: number; box: CutBox }[]): number[] {
  const out: number[] = [];
  for (const b of boxes) {
    for (const s of samples) {
      if (s[0] > b.box.x0 && s[0] < b.box.x1 && s[2] > b.box.z0 && s[2] < b.box.z1) continue;
      if (segHitsBox(s, cam, b.box)) {
        out.push(b.id);
        break;
      }
    }
  }
  return out;
}

const ease = (t: number) => t * t * (3 - 2 * t);

export class Cutaway {
  private level = new Map<number, number>();
  private boxes = new Map<number, CutBox>();

  update(dt: number, inWay: readonly { id: number; box: CutBox }[]): void {
    const hit = new Set<number>();
    for (const b of inWay) {
      hit.add(b.id);
      this.boxes.set(b.id, b.box);
      if (!this.level.has(b.id)) this.level.set(b.id, 0);
    }
    for (const [id, l] of this.level) {
      const next = hit.has(id) ? Math.min(1, l + dt * 5) : Math.max(0, l - dt * 1.6);
      if (next <= 0 && !hit.has(id)) {
        this.level.delete(id);
        this.boxes.delete(id);
      } else this.level.set(id, next);
    }
  }

  cuts(max: number, pad = 0.25): { rect: [number, number, number, number]; h: number }[] {
    const list = [...this.level].sort((a, b) => b[1] - a[1]).slice(0, max);
    return list.map(([id, l]) => {
      const b = this.boxes.get(id)!;
      const rim = b.lo + CUT_RIM, full = b.top + 0.8;
      return { rect: [b.x0 - pad, b.z0 - pad, b.x1 + pad, b.z1 + pad], h: full + (rim - full) * ease(l) };
    });
  }

  get count(): number {
    return this.level.size;
  }

  clear(): void {
    this.level.clear();
    this.boxes.clear();
  }
}
