/**
 * Chunk render textures for the 2D open world (docs/OPENWORLD.md, "Streaming in
 * the renderers"): each 32 x 32 tile chunk is painted once into a render texture
 * and drawn as one sprite. Only chunks near the view exist; they are built nearest
 * first within a small time budget per frame (all visible ones at once on the first
 * frame), rebuilt when an edit touches them, and the least recently seen beyond the
 * cap are freed.
 */
import { Container, Sprite, type RenderTexture } from "pixi.js";
import { T, type ViewRect } from "../context";
import { chunksFor } from "./classify";
import { paintChunk, type PaintEnv } from "./paint";

interface ChunkEntry {
  sprite: Sprite;
  rt: RenderTexture;
  seen: number;
  dirty: boolean;
}

export interface ChunkStats {
  resident: number;
  built: number;
  /** Chunks visible but not built yet (should be 0 after the first frame). */
  missing: number;
}

export class ChunkCache {
  readonly container = new Container();
  private entries = new Map<number, ChunkEntry>();
  private frame = 0;
  private builtTotal = 0;
  private missing = 0;

  constructor(private env: PaintEnv, private cap: number, private budgetMs: number) {}

  /** Keep chunks around the view, building what is missing. `first` builds every visible chunk now. */
  update(view: ViewRect, first: boolean): void {
    this.frame++;
    const { grid } = this.env;
    const visible = new Set(chunksFor(view, 1, grid.chunk, grid.cols, grid.rows));
    const wanted = chunksFor(view, grid.chunk * 0.4, grid.chunk, grid.cols, grid.rows);
    const t0 = now();
    let built = 0;
    this.missing = 0;
    for (const ci of wanted) {
      const e = this.entries.get(ci);
      if (e) e.seen = this.frame;
      const need = !e || e.dirty;
      if (!need) continue;
      // Visible chunks first: all at once on the first frame, else at least one a frame.
      const mustNow = first && visible.has(ci);
      const inBudget = built === 0 || now() - t0 < this.budgetMs;
      if (!mustNow && !inBudget) {
        if (visible.has(ci)) this.missing++;
        continue;
      }
      this.build(ci, e);
      built++;
    }
    for (const [ci, e] of this.entries) e.sprite.visible = visible.has(ci);
    this.evict();
  }

  /** Mark chunks for a rebuild (edits). */
  invalidate(chunks: Iterable<number>): void {
    for (const ci of chunks) {
      const e = this.entries.get(ci);
      if (e) e.dirty = true;
    }
  }

  get stats(): ChunkStats {
    return { resident: this.entries.size, built: this.builtTotal, missing: this.missing };
  }

  private build(ci: number, e: ChunkEntry | undefined): void {
    const { grid } = this.env;
    const cx = ci % grid.cols, cy = Math.floor(ci / grid.cols);
    const rt = paintChunk(this.env, cx, cy, e?.rt);
    this.builtTotal++;
    if (e) {
      e.dirty = false;
      e.seen = this.frame;
      return;
    }
    const sprite = new Sprite(rt);
    sprite.position.set(cx * grid.chunk * T, cy * grid.chunk * T);
    sprite.scale.set(T / this.env.ppt);
    this.container.addChild(sprite);
    this.entries.set(ci, { sprite, rt, seen: this.frame, dirty: false });
  }

  private evict(): void {
    if (this.entries.size <= this.cap) return;
    const old = [...this.entries.entries()].filter(([, e]) => e.seen < this.frame).sort((a, b) => a[1].seen - b[1].seen);
    for (const [ci, e] of old) {
      if (this.entries.size <= this.cap) break;
      e.sprite.destroy();
      e.rt.destroy(true);
      this.entries.delete(ci);
    }
  }

  destroy(): void {
    for (const e of this.entries.values()) {
      e.sprite.destroy();
      e.rt.destroy(true);
    }
    this.entries.clear();
    this.container.destroy({ children: true });
  }
}

const now = () => (typeof performance !== "undefined" ? performance.now() : Date.now());
