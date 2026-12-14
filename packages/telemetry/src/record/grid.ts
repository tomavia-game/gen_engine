/**
 * Where the player stood: one sample a second, counted on a coarse grid per area. A batch
 * carries the cells touched since the last batch. Bounded per batch: at most
 * TELEMETRY_LIMITS.gridAreas areas and gridCells cells per area; samples that would go
 * past either are dropped (positions are the least valuable data a batch carries).
 */
import { TELEMETRY_LIMITS, type BuiltWorld, type TelemetryGrid } from "@gen/spec";
import { RECORD } from "./constants";
import { clampInt, safeId } from "./ids";

export interface GridShape {
  /** Tiles per cell side, and the grid's size in cells. */
  cs: number;
  w: number;
  h: number;
}

/** Cell size so the longer side has at most RECORD.gridSide cells, never under RECORD.gridMinCell tiles. */
export function gridShape(areaW: number, areaH: number): GridShape {
  const side = Math.max(1, areaW, areaH);
  const cs = clampInt(Math.max(RECORD.gridMinCell, Math.ceil(side / RECORD.gridSide)), 1, 64);
  return { cs, w: clampInt(Math.ceil(Math.max(1, areaW) / cs), 1, 512), h: clampInt(Math.ceil(Math.max(1, areaH) / cs), 1, 512) };
}

export class PositionGrid {
  private readonly shapes = new Map<string, GridShape | null>();
  private cells = new Map<string, Map<number, number>>();
  /** Samples dropped for room since the recorder began. */
  dropped = 0;

  constructor(private readonly world: BuiltWorld) {}

  shape(area: string): GridShape | null {
    let s = this.shapes.get(area);
    if (s === undefined) {
      const a = this.world.areas[area];
      s = a ? gridShape(a.w, a.h) : null;
      this.shapes.set(area, s);
    }
    return s;
  }

  add(area: string, x: number, y: number): void {
    const s = this.shape(area);
    if (!s) return;
    let m = this.cells.get(area);
    if (!m) {
      if (this.cells.size >= TELEMETRY_LIMITS.gridAreas) {
        this.dropped++;
        return;
      }
      m = new Map();
      this.cells.set(area, m);
    }
    const cx = clampInt(x / s.cs, 0, s.w - 1);
    const cy = clampInt(y / s.cs, 0, s.h - 1);
    const i = cy * s.w + cx;
    const n = m.get(i);
    if (n !== undefined) m.set(i, n + 1);
    else if (m.size < TELEMETRY_LIMITS.gridCells) m.set(i, 1);
    else this.dropped++;
  }

  get empty(): boolean {
    return this.cells.size === 0;
  }

  /**
   * The grids touched since the last call, the most-sampled cells first in each, and clears
   * them. `budget` is how many characters of JSON they may take; cells past it are dropped.
   */
  drain(budget: number): TelemetryGrid[] {
    const out: TelemetryGrid[] = [];
    let left = budget;
    for (const [area, m] of this.cells) {
      const s = this.shapes.get(area);
      if (!s || !m.size) continue;
      const head = JSON.stringify({ a: safeId(area), cs: s.cs, w: s.w, h: s.h, c: [] }).length + 1;
      if (left < head + 8) break;
      left -= head;
      const pairs = [...m].sort((p, q) => q[1] - p[1] || p[0] - q[0]);
      const c: number[] = [];
      for (const [i, n] of pairs) {
        const cost = String(i).length + String(n).length + 2;
        if (cost > left) {
          this.dropped++;
          continue;
        }
        left -= cost;
        c.push(i, n);
      }
      if (c.length) out.push({ a: safeId(area), cs: s.cs, w: s.w, h: s.h, c });
    }
    this.cells = new Map();
    return out;
  }
}
