/**
 * Uniform-grid spatial hash over live, active entities, rebuilt once per tick
 * with no allocation (linked lists in typed arrays).
 */
import type { Entity } from "../entity";

const CELL = 4;

export class Spatial {
  private cw: number;
  private ch: number;
  private head: Int32Array;
  private next: Int32Array;
  private list: Entity[] = [];

  constructor(w: number, h: number) {
    this.cw = Math.max(1, Math.ceil(w / CELL));
    this.ch = Math.max(1, Math.ceil(h / CELL));
    // Empty until the first rebuild: a query before it (during an area load) finds nothing
    // instead of following the zero-filled lists forever.
    this.head = new Int32Array(this.cw * this.ch).fill(-1);
    this.next = new Int32Array(256);
  }

  private cell(x: number, y: number): number {
    let cx = Math.floor(x / CELL);
    let cy = Math.floor(y / CELL);
    cx = cx < 0 ? 0 : cx >= this.cw ? this.cw - 1 : cx;
    cy = cy < 0 ? 0 : cy >= this.ch ? this.ch - 1 : cy;
    return cy * this.cw + cx;
  }

  rebuild(entities: readonly Entity[]): void {
    this.head.fill(-1);
    if (this.next.length < entities.length) this.next = new Int32Array(entities.length * 2);
    this.list = entities as Entity[];
    for (let i = 0; i < entities.length; i++) {
      const e = entities[i]!;
      if (!e.alive || !e.active || e.gone) continue;
      const c = this.cell(e.x, e.y);
      this.next[i] = this.head[c]!;
      this.head[c] = i;
    }
  }

  /** Entities whose position lies within the box expanded by one cell. Writes into `out`. */
  query(x0: number, y0: number, x1: number, y1: number, out: Entity[]): Entity[] {
    out.length = 0;
    const a = Math.max(0, Math.floor((x0 - 2) / CELL));
    const b = Math.min(this.cw - 1, Math.floor((x1 + 2) / CELL));
    const c = Math.max(0, Math.floor((y0 - 2) / CELL));
    const d = Math.min(this.ch - 1, Math.floor((y1 + 2) / CELL));
    for (let cy = c; cy <= d; cy++) {
      for (let cx = a; cx <= b; cx++) {
        for (let i = this.head[cy * this.cw + cx]!; i >= 0; i = this.next[i]!) {
          const e = this.list[i];
          if (e && e.alive && !e.gone) out.push(e);
        }
      }
    }
    return out;
  }
}
