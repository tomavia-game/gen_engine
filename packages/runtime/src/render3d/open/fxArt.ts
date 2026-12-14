/**
 * Painted effects in the 3D open world (docs/feedback/streams/b-visuals.md, Design 4): when a
 * bundle resolves `fx:explosion` (eight frames in `frames.idle`) or `fx:debris_metal` (pieces in
 * `frames.idle`), fx.ts plays them through this sink instead of its procedural stand-ins. Cards
 * are upright billboards in one instanced draw per sheet (crowd.ts DynCards), so they read in all
 * three cameras. `fx:fire` (a six-frame loop) stands as flames on a burning vehicle and `fx:smoke`
 * (a six-frame puff) plays once per smoke puff, each in one more instanced draw (flipSprites.ts).
 */
import * as THREE from "three";
import type { AssetLibrary } from "../../assets/library";
import { creatureArt } from "../../assets/placeholders";
import type { SharedUniforms } from "../billboard";
import type { FxArtSink } from "../fx";
import type { Frame3, TexBridge } from "../textures";
import { DynCards } from "./crowd";
import { FlipLayer } from "./flipSprites";
import { flameWobble, loopFrame, seqFrame, smokeArtTint } from "./wreckPlan";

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

/** A painted smoke puff: rises, drifts, grows, and plays its six frames once over its life. */
interface Puff {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  size: number;
  life: number;
  t: number;
  tint: number;
  alpha: number;
  flip: boolean;
}

/** Painted puffs alive at once: past it the oldest gives way (the procedural pool does the same). */
export const SMOKE_ART_CAP = { low: 96, high: 220 } as const;

/** The painted puff is denser than the procedural one: it draws at this share of the stage's alpha. */
const SMOKE_ART_ALPHA = 0.6;

/** Fewest frames a slot needs to count as a flipbook (a single painted burst is not one). */
const MIN_FLIP = 4;

export class FxArt3 implements FxArtSink {
  readonly cards: DynCards;
  /** Everything this sink draws: the cards and the two flipbook layers. */
  readonly group: THREE.Group;
  readonly fire: FlipLayer;
  readonly smoke: FlipLayer;
  private flames: { x: number; y: number; z: number; h: number; phase: number; alpha: number }[] = [];
  private puffs: Puff[] = [];
  private time = 0;
  private books: Book[] = [];
  private chunks: Chunk[] = [];
  private cache = new Map<string, Frame3[] | null>();
  /**
   * `TexBridge.epoch` when `cache` was filled. The bridge disposes its textures on an area change's sweep and
   * on destroy; frames read before must not be drawn after (vehicles.ts drops its frames the same way).
   * Today an area change also rebuilds this sink, so this guards a sink that outlives a sweep.
   */
  private epoch = -1;
  private n = 0;
  /** Mirror every other flame and puff (the art reads less repeated). The browser proof (dev/wreck.ts) turns it off to compare. */
  mirror = true;

  constructor(private lib: AssetLibrary, private tex: TexBridge, shared: SharedUniforms, private ground: (x: number, y: number) => number, private quality: "low" | "high" = "high") {
    this.cards = new DynCards(shared, { lean: 0.2, castShadow: false });
    this.fire = new FlipLayer(shared, "fire");
    this.smoke = new FlipLayer(shared, "smoke");
    this.group = new THREE.Group();
    this.group.add(this.cards.group, this.smoke.mesh, this.fire.mesh);
  }

  /** The loaded frames of an `fx:<name>` slot when it has at least MIN_FLIP of them. */
  private frames(name: string): Frame3[] | null {
    const key = `fx:${name}`;
    if (this.epoch !== this.tex.epoch) {
      // Read again after a dispose; what is in flight (explosion books, debris) held old frames too.
      this.cache.clear();
      this.books.length = 0;
      this.chunks.length = 0;
      this.epoch = this.tex.epoch;
    }
    if (this.cache.has(key)) return this.cache.get(key)!;
    if (!this.lib.has(key)) return null;
    const v = this.lib.visual(key, `ph:${key}`, () => creatureArt("npc", key, { accent: 0xffffff, tint: 0xffffff }));
    if (v.placeholder) return null;
    const f = this.tex.frames(v, key).idle ?? null;
    const ok = f && f.length >= MIN_FLIP ? f : null;
    this.cache.set(key, ok);
    return ok;
  }

  has(name: "explosion" | "debris" | "fire" | "smoke"): boolean {
    if (name === "fire") return !!this.frames("fire");
    if (name === "smoke") return !!this.frames("smoke");
    return !!this.frames(name === "debris" ? "debris_metal" : name);
  }

  /** One painted flame standing this frame with its foot at world height `z`, `h` tiles tall (vehicles.ts asks each frame). */
  flame(x: number, y: number, z: number, h: number, phase: number, alpha = 1): void {
    this.flames.push({ x, y, z, h, phase, alpha });
  }

  /** One painted smoke puff (fx.ts `stagePuff`): like the procedural one, tinted by multiply with `color`. */
  puff(x: number, y: number, z: number, size: number, rise: number, life: number, color: number, alpha: number, vx = 0, vy = 0): void {
    if (this.puffs.length >= SMOKE_ART_CAP[this.quality]) this.puffs.shift();
    const j = (this.n++ * 0.618) % 1;
    this.puffs.push({ x, y, z: this.ground(x, y) + z, vx: vx + (j - 0.5) * 0.5, vy, vz: rise * (0.75 + j * 0.5), size, life: life * (0.9 + j * 0.2), t: 0, tint: smokeArtTint(color), alpha, flip: j > 0.5 });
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
    this.time += dt;
    this.drawFlipbooks(dt);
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

  /** The painted flames asked for this frame and the live smoke puffs, one draw each. */
  private drawFlipbooks(dt: number): void {
    const fire = this.flames.length ? this.frames("fire") : null;
    this.fire.begin(fire?.[0]?.tex ?? null);
    if (fire) {
      for (const f of this.flames) {
        const fr = fire[loopFrame(fire.length, this.time, f.phase)]!;
        const h = f.h * flameWobble(this.time, f.phase);
        const w = (h * fr.w) / fr.h;
        this.fire.add({ x: f.x, y: f.y, z: f.z, w: this.mirror && f.phase > 0.5 ? -w : w, h, ay: fr.ay, uv: fr.uv, color: 0xffffff, alpha: f.alpha });
      }
    }
    this.flames.length = 0;
    this.fire.end();
    const smoke = this.puffs.length ? this.frames("smoke") : null;
    this.smoke.begin(smoke?.[0]?.tex ?? null);
    for (let i = this.puffs.length - 1; i >= 0; i--) {
      const p = this.puffs[i]!;
      p.t += dt;
      if (p.t >= p.life || !smoke) {
        this.puffs.splice(i, 1);
        continue;
      }
      const k = Math.exp(-0.6 * dt);
      p.vx *= k;
      p.vy *= k;
      p.vz *= k;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      const u = p.t / p.life;
      const fr = smoke[seqFrame(smoke.length, p.t, p.life)]!;
      // Grows to about 2.2 times its birth size; fades in fast and out over the second half.
      const s = p.size * (1 + 1.2 * u) * 1.25;
      const a = p.alpha * Math.min(1, u * 8) * (u < 0.5 ? 1 : 1 - (u - 0.5) * 2);
      // Lifted by a third of its size so a fresh puff rises off the body instead of hiding it.
      this.smoke.add({ x: p.x, y: p.y, z: p.z + s * 0.35, w: this.mirror && p.flip ? -s : s, h: s, ay: fr.ay, uv: fr.uv, color: p.tint, alpha: a * SMOKE_ART_ALPHA });
    }
    this.smoke.end();
  }

  /** Draws the two flipbook layers issued last frame (for the perf readout). */
  get flipDraws(): number {
    return (this.fire.mesh.visible ? 1 : 0) + (this.smoke.mesh.visible ? 1 : 0);
  }

  clear(): void {
    this.books.length = 0;
    this.chunks.length = 0;
    this.flames.length = 0;
    this.puffs.length = 0;
  }

  dispose(): void {
    this.clear();
    this.cards.dispose();
    this.fire.dispose();
    this.smoke.dispose();
  }
}
