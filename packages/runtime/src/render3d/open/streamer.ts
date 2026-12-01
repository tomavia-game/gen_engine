/**
 * Which terrain chunks to have built, as plain bookkeeping (docs/OPENWORLD.md,
 * "Streaming in the renderers"): chunks whose nearest point is within the draw
 * radius of the focus are wanted, nearest first; at most one is built per
 * frame within a time slice; chunks beyond the radius plus one chunk are
 * released, least recently wanted first, once more than `keep` are held.
 * Edits mark chunks dirty so only those rebuild.
 */
export interface StreamPlan {
  /** Chunk indexes to build now, nearest first. */
  build: number[];
  /** Chunk indexes to dispose. */
  drop: number[];
}

export class ChunkStreamer {
  readonly cols: number;
  readonly rows: number;
  /** Built chunks and the frame each was last wanted on. */
  private held = new Map<number, number>();
  private dirty = new Set<number>();
  private frame = 0;

  constructor(readonly w: number, readonly h: number, readonly chunk: number, public radius: number, readonly keep = 40) {
    this.cols = Math.ceil(w / chunk);
    this.rows = Math.ceil(h / chunk);
  }

  /** Distance from a point to the nearest point of a chunk, in tiles. */
  dist(i: number, x: number, y: number): number {
    const cx = (i % this.cols) * this.chunk, cy = Math.floor(i / this.cols) * this.chunk;
    const dx = Math.max(cx - x, 0, x - (cx + this.chunk)), dy = Math.max(cy - y, 0, y - (cy + this.chunk));
    return Math.hypot(dx, dy);
  }

  /** Chunks within `r` of a point, nearest first. */
  within(x: number, y: number, r: number): number[] {
    const out: { i: number; d: number }[] = [];
    const c0 = Math.max(0, Math.floor((x - r) / this.chunk)), c1 = Math.min(this.cols - 1, Math.floor((x + r) / this.chunk));
    const r0 = Math.max(0, Math.floor((y - r) / this.chunk)), r1 = Math.min(this.rows - 1, Math.floor((y + r) / this.chunk));
    for (let cy = r0; cy <= r1; cy++)
      for (let cx = c0; cx <= c1; cx++) {
        const i = cy * this.cols + cx;
        const d = this.dist(i, x, y);
        if (d <= r) out.push({ i, d });
      }
    return out.sort((a, b) => a.d - b.d).map((o) => o.i);
  }

  markDirty(i: number): void {
    if (this.held.has(i)) this.dirty.add(i);
  }

  isHeld(i: number): boolean {
    return this.held.has(i);
  }

  get heldCount(): number {
    return this.held.size;
  }

  /** Plan this frame. `budget` is how many chunks may be built (the caller also watches its time slice). */
  plan(x: number, y: number, budget = 1): StreamPlan {
    this.frame++;
    const want = this.within(x, y, this.radius);
    const build: number[] = [];
    for (const i of want) {
      if (this.held.has(i)) this.held.set(i, this.frame);
      if ((!this.held.has(i) || this.dirty.has(i)) && build.length < budget) build.push(i);
    }
    // Dirty chunks out of range rebuild when next wanted; drop the dirt now.
    const drop: number[] = [];
    const far = this.radius + this.chunk;
    const out = [...this.held.keys()].filter((i) => this.dist(i, x, y) > far);
    if (this.held.size > this.keep || out.some((i) => this.dist(i, x, y) > far + this.chunk * 2)) {
      out.sort((a, b) => this.held.get(a)! - this.held.get(b)! || this.dist(b, x, y) - this.dist(a, x, y));
      let n = this.held.size;
      for (const i of out) {
        if (n <= this.keep && this.dist(i, x, y) <= far + this.chunk * 2) break;
        drop.push(i);
        n--;
      }
    }
    return { build, drop };
  }

  /** Record that a chunk was built (or rebuilt). */
  built(i: number): void {
    this.held.set(i, this.frame);
    this.dirty.delete(i);
  }

  dropped(i: number): void {
    this.held.delete(i);
    this.dirty.delete(i);
  }

  clear(): void {
    this.held.clear();
    this.dirty.clear();
  }
}
