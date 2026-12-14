/**
 * Painted effects in the 3D open world (docs/feedback/streams/b-visuals.md, Design 4): when a
 * bundle resolves `fx:explosion` (eight frames in `frames.idle`) or `fx:debris_metal` (pieces in
 * `frames.idle`), fx.ts plays them through this sink instead of its procedural stand-ins. Cards
 * are upright billboards in one instanced draw per sheet (crowd.ts DynCards), so they read in all
 * three cameras.
 */
import type { AssetLibrary } from "../../assets/library";
import { creatureArt } from "../../assets/placeholders";
import type { SharedUniforms } from "../billboard";
import type { FxArtSink } from "../fx";
import type { Frame3, TexBridge } from "../textures";
import { DynCards } from "./crowd";

/** A flipbook frame index after `ms` milliseconds with per-frame hold times, or -1 once it has played. */
export function flipFrame(holdMs: readonly number[], ms: number): number {
  let t = 0;
  for (let i = 0; i < holdMs.length; i++) {
    t += holdMs[i]!;
    if (ms < t) return i;
  }
  return -1;
}

interface Book {
  frames: Frame3[];
  hold: readonly number[];
  x: number;
  y: number;
  z: number;
  size: number;
  ms: number;
}

interface Chunk {
  f: Frame3;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  size: number;
  life: number;
  t: number;
  bounced: boolean;
  flip: boolean;
}

/** Fewest frames a slot needs to count as a flipbook (a single painted burst is not one). */
const MIN_FLIP = 4;

export class FxArt3 implements FxArtSink {
  readonly cards: DynCards;
  private books: Book[] = [];
  private chunks: Chunk[] = [];
  private cache = new Map<string, Frame3[] | null>();
  private n = 0;

  constructor(private lib: AssetLibrary, private tex: TexBridge, shared: SharedUniforms, private ground: (x: number, y: number) => number) {
    this.cards = new DynCards(shared, { lean: 0.2, castShadow: false });
  }

  /** The loaded frames of an `fx:<name>` slot when it has at least MIN_FLIP of them. */
  private frames(name: string): Frame3[] | null {
    const key = `fx:${name}`;
    if (this.cache.has(key)) return this.cache.get(key)!;
    if (!this.lib.has(key)) return null;
    const v = this.lib.visual(key, `ph:${key}`, () => creatureArt("npc", key, { accent: 0xffffff, tint: 0xffffff }));
    if (v.placeholder) return null;
    const f = this.tex.frames(v, key).idle ?? null;
    const ok = f && f.length >= MIN_FLIP ? f : null;
    this.cache.set(key, ok);
    return ok;
  }

  has(name: "explosion" | "debris"): boolean {
    return !!this.frames(name === "debris" ? "debris_metal" : name);
  }

  /** Frames of any `fx:` slot (scorch marks, for the decal layer). */
  slot(name: string): Frame3[] | null {
    const key = `fx:${name}`;
    if (!this.lib.has(key)) return null;
    const v = this.lib.visual(key, `ph:${key}`, () => creatureArt("npc", key, { accent: 0xffffff, tint: 0xffffff }));
    if (v.placeholder) return null;
    return this.tex.frames(v, key).idle ?? null;
  }

  flipbook(name: "explosion", x: number, y: number, z: number, size: number, holdMs: readonly number[]): void {
    const frames = this.frames(name);
    if (frames) this.books.push({ frames, hold: holdMs, x, y, z, size, ms: 0 });
  }

  chunk(x: number, y: number, z: number, vx: number, vy: number, vz: number, size: number, life: number): void {
    const frames = this.frames("debris_metal");
    if (!frames) return;
    const i = this.n++;
    this.chunks.push({ f: frames[i % frames.length]!, x, y, z, vx, vy, vz, size, life, t: 0, bounced: false, flip: (i & 1) === 1 });
  }

  /** Advance and draw; once per frame. */
  update(dt: number): void {
    this.cards.begin();
    for (let i = this.books.length - 1; i >= 0; i--) {
      const b = this.books[i]!;
      b.ms += dt * 1000;
      const k = flipFrame(b.hold, b.ms);
      if (k < 0) {
        this.books.splice(i, 1);
        continue;
      }
      const f = b.frames[Math.min(b.frames.length - 1, Math.round((k * (b.frames.length - 1)) / Math.max(1, b.hold.length - 1)))]!;
      const h = (b.size * f.h) / f.w;
      this.cards.add(f.tex, { x: b.x, y: b.y, z: this.ground(b.x, b.y) + Math.max(b.z, h * f.ay * 0.9), w: b.size, h, uv: f.uv, ax: f.ax, ay: f.ay, flip: false, r: 1, g: 1, b: 1 });
    }
    for (let i = this.chunks.length - 1; i >= 0; i--) {
      const c = this.chunks[i]!;
      c.t += dt;
      if (c.t >= c.life) {
        this.chunks.splice(i, 1);
        continue;
      }
      c.vz -= 20 * dt;
      c.x += c.vx * dt;
      c.y += c.vy * dt;
      c.z += c.vz * dt;
      if (c.z <= 0) {
        // One bounce, then it lies where it lands.
        c.z = 0;
        if (c.bounced) c.vx = c.vy = c.vz = 0;
        else (c.vz = -c.vz * 0.3), (c.vx *= 0.5), (c.vy *= 0.5), (c.bounced = true);
      }
      const h = (c.size * c.f.h) / c.f.w;
      const fade = Math.min(1, (c.life - c.t) / 0.4);
      this.cards.add(c.f.tex, { x: c.x, y: c.y, z: this.ground(c.x, c.y) + c.z, w: c.size, h, uv: c.f.uv, ax: c.f.ax, ay: 1, flip: c.flip, r: fade, g: fade, b: fade });
    }
    this.cards.end();
  }

  clear(): void {
    this.books.length = 0;
    this.chunks.length = 0;
  }

  dispose(): void {
    this.clear();
    this.cards.dispose();
  }
}
