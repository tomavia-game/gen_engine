import type { Graphics } from "pixi.js";
import { T } from "../context";
import { flat, roundLoop, toShapes, traceLoops } from "./contours";

const LAYERS = [[4, 0.12], [2, 0.14], [1, 0.15]] as const;
const DEEPEST = LAYERS[0][0];

export function rimDepth(w: number, h: number, mass: Uint8Array): Uint8Array {
  const depth = new Uint8Array(w * h);
  const joined = new Uint8Array(w * h);
  for (let seed = 0; seed < w * h; seed++) {
    if (!mass[seed] || joined[seed]) continue;
    const own: number[] = [seed];
    joined[seed] = 1;
    let x0 = w, y0 = h, x1 = 0, y1 = 0;
    for (let i = 0; i < own.length; i++) {
      const c = own[i]!, x = c % w, y = (c - x) / w;
      x0 = Math.min(x0, x);
      y0 = Math.min(y0, y);
      x1 = Math.max(x1, x);
      y1 = Math.max(y1, y);
      for (const n of [x > 0 ? c - 1 : -1, x < w - 1 ? c + 1 : -1, y > 0 ? c - w : -1, y < h - 1 ? c + w : -1]) {
        if (n < 0 || !mass[n] || joined[n]) continue;
        joined[n] = 1;
        own.push(n);
      }
    }
    const bw = x1 - x0 + 3, bh = y1 - y0 + 3;
    const local = (c: number) => (Math.floor(c / w) - y0 + 1) * bw + (c % w) - x0 + 1;
    const inside = new Uint8Array(bw * bh);
    for (const c of own) inside[local(c)] = 1;
    const steps = new Uint8Array(bw * bh).fill(255);
    const around = (c: number, visit: (n: number) => void) => {
      const x = c % bw, y = (c - x) / bw;
      for (let ny = Math.max(0, y - 1); ny <= Math.min(bh - 1, y + 1); ny++)
        for (let nx = Math.max(0, x - 1); nx <= Math.min(bw - 1, x + 1); nx++) visit(ny * bw + nx);
    };
    const queue: number[] = [0];
    steps[0] = 0;
    for (let i = 0; i < queue.length; i++)
      around(queue[i]!, (n) => {
        if (inside[n] || steps[n] === 0) return;
        steps[n] = 0;
        queue.push(n);
      });
    for (let i = 0; i < queue.length; i++) {
      const next = steps[queue[i]!]! + 1;
      if (next > DEEPEST) continue;
      around(queue[i]!, (n) => {
        if (steps[n]! <= next) return;
        steps[n] = next;
        queue.push(n);
      });
    }
    for (const c of own) {
      const s = steps[local(c)]!;
      depth[c] = s > DEEPEST ? 0 : s;
    }
  }
  return depth;
}

export function drawWallRim(g: Graphics, w: number, h: number, mass: Uint8Array, color: number): void {
  const depth = rimDepth(w, h, mass);
  for (const [reach, alpha] of LAYERS)
    for (const s of toShapes(traceLoops(w, h, (x, y) => depth[y * w + x]! > 0 && depth[y * w + x]! <= reach))) {
      g.poly(flat(roundLoop(s.outer, 0.45, 4), T)).fill({ color, alpha });
      if (!s.holes.length) continue;
      for (const hole of s.holes) g.poly(flat(roundLoop(hole, 0.45, 4), T));
      g.cut();
    }
}
