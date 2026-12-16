/**
 * Bridge from the shared AssetLibrary (which loads, downsamples and releases
 * library images as Pixi textures) to three.js textures. One three texture per
 * image source; frames become UV rectangles, so a pose sheet stays one upload.
 *
 * All three textures here use flipY = false (ImageBitmaps cannot be flipped on
 * upload), so UVs are measured from the top of the image.
 */
import * as THREE from "three";
import type { Texture as PixiTexture } from "pixi.js";
import type { AnimName } from "@gen/spec";
import type { AssetLibrary, Visual, VisualFrame } from "../assets/library";
import { recolorCanvas } from "../assets/recolor";
import { CharCache, type CharStats } from "../assets/derive";
import { glowCanvas, makeCanvas, particleCanvas, type ParticleShape } from "../assets/procedural";

/** A frame as three needs it: the texture plus its UV rect and pivot. */
export interface Frame3 {
  tex: THREE.Texture;
  /** UV rect: u0, v0 (top), du, dv. */
  uv: THREE.Vector4;
  /** Pivot as a fraction of the frame from the left and from the top. */
  ax: number;
  ay: number;
  /** Frame size in source pixels, for aspect. */
  w: number;
  h: number;
}

interface Entry {
  tex: THREE.Texture;
  gen: number;
}

export class TexBridge {
  private bySource = new Map<object, Entry>();
  private recolored = new Map<string, Entry>();
  private canvases = new Map<string, THREE.Texture>();
  /** Charred bakes of vehicle sheets (assets/derive.ts): the derived wreck stand-in. */
  private chars = new CharCache<THREE.Texture>((c) => {
    const t = new THREE.CanvasTexture(c);
    this.setup(t, false, true);
    return t;
  }, (t) => t.dispose());
  gen = 0;
  /**
   * Moves whenever this bridge disposes textures it handed out (an area change's sweep, destroy):
   * a layer holding frames from before (a burnt body's) must drop them and ask again.
   */
  epoch = 0;

  constructor(private lib: AssetLibrary, private anisotropy: number) {}

  private sourceOf(t: PixiTexture): { key: object; image: TexImageSource & { width: number; height: number } } | null {
    const src = t.source as unknown as { resource?: unknown; destroyed?: boolean };
    const res = src.resource as (TexImageSource & { width: number; height: number }) | undefined;
    if (!res || typeof res.width !== "number" || src.destroyed) return null;
    return { key: t.source as object, image: res };
  }

  /** The three texture behind a Pixi texture's source. */
  three(t: PixiTexture, opts: { repeat?: boolean; mips?: boolean } = {}): THREE.Texture | null {
    const s = this.sourceOf(t);
    if (!s) return null;
    let e = this.bySource.get(s.key);
    if (!e || (e.tex.image as unknown) !== s.image) {
      if (e) e.tex.dispose();
      const tex = new THREE.Texture(s.image as never);
      this.setup(tex, opts.repeat ?? false, opts.mips ?? true);
      e = { tex, gen: this.gen };
      this.bySource.set(s.key, e);
    }
    e.gen = this.gen;
    if (opts.repeat && e.tex.wrapS !== THREE.RepeatWrapping) {
      e.tex.wrapS = e.tex.wrapT = THREE.RepeatWrapping;
      e.tex.needsUpdate = true;
    }
    return e.tex;
  }

  private setup(tex: THREE.Texture, repeat: boolean, mips: boolean): void {
    tex.flipY = false;
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = this.anisotropy;
    tex.generateMipmaps = mips;
    tex.minFilter = mips ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter;
    tex.magFilter = THREE.LinearFilter;
    if (repeat) tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.needsUpdate = true;
  }

  /**
   * Hue recolour: the shared library only bakes recolours with a Pixi
   * renderer, which the 3D path does not have, so bake here on the CPU with
   * the same function and cache by (source, hue, tint).
   */
  private recolor(base: THREE.Texture, key: object, assetHue: number, hue: number, tint: number): THREE.Texture {
    const k = `${(key as { uid?: number }).uid ?? 0}|${hue}|${tint}`;
    let e = this.recolored.get(k);
    if (!e) {
      const img = base.image as CanvasImageSource & { width: number; height: number };
      const tex = new THREE.CanvasTexture(recolorCanvas(img, assetHue, hue, tint));
      this.setup(tex, false, true);
      e = { tex, gen: this.gen };
      this.recolored.set(k, e);
    }
    e.gen = this.gen;
    return e.tex;
  }

  /** A slot's visual (or placeholder) with frames in three form. */
  frames(v: Visual, key?: string, hx?: number, hy?: number): Partial<Record<AnimName, Frame3[]>> {
    const out: Partial<Record<AnimName, Frame3[]>> = {};
    let hueTex: THREE.Texture | null = null;
    if (key && !v.placeholder) {
      const c = this.lib.choose(key, hx, hy);
      if (c?.hue && c.asset) {
        const f0 = Object.values(v.frames)[0]?.[0];
        const s = f0 ? this.sourceOf(f0.tex) : null;
        const base = f0 ? this.three(f0.tex) : null;
        if (s && base) hueTex = this.recolor(base, s.key, c.asset.hue, c.hue, 0xffffff);
      }
    }
    for (const [name, list] of Object.entries(v.frames) as [AnimName, VisualFrame[]][]) {
      const fl: Frame3[] = [];
      for (const f of list) {
        const t = hueTex ?? this.three(f.tex);
        if (!t) continue;
        fl.push(frameOf(f, t));
      }
      if (fl.length) out[name] = fl;
    }
    return out;
  }

  /**
   * The same frames on a charred copy of their sheet, cached by asset and source texture (a
   * hue-shifted look bakes its own); null when the image cannot be read, undefined while the bake
   * waits for `pumpChars` (it is queued by this call). Frame rectangles and pivots are unchanged,
   * so the hulk keeps the vehicle's exact size and heading.
   */
  charred(frames: readonly Frame3[], assetId: string): Frame3[] | null | undefined {
    const f0 = frames[0];
    const img = f0?.tex.image as (CanvasImageSource & { width: number; height: number }) | null | undefined;
    if (!f0 || !img || typeof img.width !== "number") return null;
    // The bake plans each directional frame (where its glass, tyres and paint are) and leaves the night rim.
    const W = img.width, H = img.height;
    const cf = frames.map((f) => ({ x: Math.round(f.uv.x * W), y: Math.round(f.uv.y * H), w: Math.round(f.uv.z * W), h: Math.round(f.uv.w * H), wheels: frames.length >= 5 }));
    const t = this.chars.want(`${assetId}#${f0.tex.id}`, img, undefined, { frames: cf, rim: true });
    return t ? frames.map((f) => ({ ...f, tex: t })) : t;
  }

  /**
   * The night rim of the same frames' charred bake (assets/derive.ts `rimPixels`): a pale band inside each
   * silhouette on a small sheet with the same layout, so the frames' UVs hold. Undefined while the bake is
   * pending, null when there is none.
   */
  rimmed(frames: readonly Frame3[], assetId: string): Frame3[] | null | undefined {
    const f0 = frames[0];
    if (!f0) return null;
    const t = this.chars.rim(`${assetId}#${f0.tex.id}`);
    return t ? frames.map((f) => ({ ...f, tex: t })) : t;
  }

  /**
   * The night rim of painted wreck art (a game's `vehicle:_wreck_<class>` or own `#wreck` frames), which is
   * burnt already and never charred: the same small sheet as `rimmed`, made once in one slice of the bake
   * queue. Undefined while it is pending, null when there is none.
   */
  rimOf(frames: readonly Frame3[], assetId: string): Frame3[] | null | undefined {
    const f0 = frames[0];
    const img = f0?.tex.image as (CanvasImageSource & { width: number; height: number }) | null | undefined;
    if (!f0 || !img || typeof img.width !== "number") return null;
    const W = img.width, H = img.height;
    const cf = frames.map((f) => ({ x: Math.round(f.uv.x * W), y: Math.round(f.uv.y * H), w: Math.round(f.uv.z * W), h: Math.round(f.uv.w * H), wheels: frames.length >= 5 }));
    const key = `rimonly:${assetId}#${f0.tex.id}`;
    if (this.chars.want(key, img, undefined, { frames: cf, rim: true, rimOnly: true }) === undefined) return undefined;
    const t = this.chars.rim(key);
    return t ? frames.map((f) => ({ ...f, tex: t })) : t;
  }

  /** Bake queued charred sheets for a few milliseconds (once a frame, off the draw of any vehicle). */
  pumpChars(budgetMs?: number): number {
    return this.chars.pump(budgetMs);
  }

  /** Moves when a charred bake finishes: a vehicle waiting on one looks again. */
  get charVersion(): number {
    return this.chars.version;
  }

  /** Bake timings (assets/derive.ts CharStats), for the harness. */
  get charStats(): Readonly<CharStats> {
    return this.chars.stats;
  }

  /** Whole-image texture of a slot for tiling surfaces, or null when not loaded. */
  surface(key: string): { tex: THREE.Texture; tiles: number } | null {
    const t = this.lib.texture(key);
    if (!t) return null;
    const tex = this.three(t.tex, { repeat: true });
    if (!tex) return null;
    const a = t.choice.asset;
    return { tex, tiles: a?.tiles && a.kind === "texture" ? Math.max(2, a.tiles) : 4 };
  }

  /** Procedural canvas texture cached by key (never released before destroy). */
  canvas(key: string, make: () => HTMLCanvasElement, repeat = false): THREE.Texture {
    let t = this.canvases.get(key);
    if (!t) {
      t = new THREE.CanvasTexture(make());
      this.setup(t, repeat, true);
      this.canvases.set(key, t);
    }
    return t;
  }

  /** Dispose GPU copies of library images not used since `gen` (after an area change). */
  sweep(keepGen: number): void {
    for (const [k, e] of this.bySource) if (e.gen < keepGen) {
      e.tex.dispose();
      this.bySource.delete(k);
    }
    for (const [k, e] of this.recolored) if (e.gen < keepGen) {
      e.tex.dispose();
      this.recolored.delete(k);
    }
    // Charred bakes are cheap to redo; an area change lets them all go.
    this.chars.clear();
    this.epoch++;
  }

  /**
   * The keys of the GPU copies last used at `gen`: taken when the open world is parked (#132), they
   * are what its chunks and cards still hold while the player is inside one of its buildings.
   */
  keysAt(gen: number): Set<unknown> {
    const out = new Set<unknown>();
    for (const [k, e] of this.bySource) if (e.gen === gen) out.add(k);
    for (const [k, e] of this.recolored) if (e.gen === gen) out.add(k);
    return out;
  }

  /**
   * Issue #132: dispose GPU copies last used after `gen`: leaving a building for the open world kept
   * while indoors drops the room's art and keeps the street's (used at the world's own generation).
   * `keep` (from `keysAt` when the world was parked) is art the street still holds that the room
   * touched again (the player, a shared prop): it stays, tagged with `gen` once more, since the
   * street's materials keep that very texture and would otherwise upload a second copy.
   */
  sweepAbove(gen: number, keep?: ReadonlySet<unknown>): void {
    for (const [k, e] of this.bySource) if (e.gen > gen) {
      if (keep?.has(k)) {
        e.gen = gen;
        continue;
      }
      e.tex.dispose();
      this.bySource.delete(k);
    }
    for (const [k, e] of this.recolored) if (e.gen > gen) {
      if (keep?.has(k)) {
        e.gen = gen;
        continue;
      }
      e.tex.dispose();
      this.recolored.delete(k);
    }
    this.epoch++;
  }

  get count(): number {
    return this.bySource.size + this.recolored.size;
  }

  /** Estimated GPU bytes of the textures held here (RGBA with mip chains). */
  get bytes(): number {
    let b = 0;
    const add = (t: THREE.Texture) => {
      const im = t.image as { width?: number; height?: number } | null;
      if (im?.width && im.height) b += im.width * im.height * 4 * (t.generateMipmaps ? 4 / 3 : 1);
    };
    for (const e of this.bySource.values()) add(e.tex);
    for (const e of this.recolored.values()) add(e.tex);
    for (const t of this.canvases.values()) add(t);
    return Math.round(b);
  }

  destroy(): void {
    for (const e of this.bySource.values()) e.tex.dispose();
    for (const e of this.recolored.values()) e.tex.dispose();
    for (const t of this.canvases.values()) t.dispose();
    this.chars.clear();
    this.bySource.clear();
    this.recolored.clear();
    this.canvases.clear();
    this.epoch++;
  }
}

export function frameOf(f: VisualFrame, t: THREE.Texture): Frame3 {
  const fr = f.tex.frame;
  const sw = f.tex.source.width || 1, sh = f.tex.source.height || 1;
  return {
    tex: t,
    uv: new THREE.Vector4(fr.x / sw, fr.y / sh, fr.width / sw, fr.height / sh),
    ax: f.ax,
    ay: f.ay,
    w: fr.width,
    h: fr.height,
  };
}

/* ------------------------------------------------- shared procedural art */

export const PARTICLE_SHAPES: ParticleShape[] = ["dot", "spark", "ring", "smoke", "leaf", "petal", "flake", "streak", "star", "slash", "square", "bubble", "shard"];
/** Atlas cell of each particle shape (4x4 grid, cell 15 is the soft glow). */
export const PCELL: Record<ParticleShape | "glow", number> = Object.fromEntries([...PARTICLE_SHAPES.map((s, i) => [s, i]), ["glow", 15]]) as Record<ParticleShape | "glow", number>;

export function particleAtlas(): HTMLCanvasElement {
  const [c, g] = makeCanvas(256, 256);
  PARTICLE_SHAPES.forEach((s, i) => g.drawImage(particleCanvas(s), (i % 4) * 64, Math.floor(i / 4) * 64, 64, 64));
  g.drawImage(glowCanvas(64), 3 * 64, 3 * 64, 64, 64);
  return c;
}

/** Soft round contact shadow. */
export function blobCanvas(): HTMLCanvasElement {
  const [c, g] = makeCanvas(128, 128);
  const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, "rgba(0,0,0,0.85)");
  gr.addColorStop(0.45, "rgba(0,0,0,0.55)");
  gr.addColorStop(0.8, "rgba(0,0,0,0.15)");
  gr.addColorStop(1, "rgba(0,0,0,0)");
  g.fillStyle = gr;
  g.fillRect(0, 0, 128, 128);
  return c;
}

export function gradientCanvas(stops: [number, string][], h = 256): HTMLCanvasElement {
  const [c, g] = makeCanvas(2, h);
  const gr = g.createLinearGradient(0, 0, 0, h);
  for (const [o, col] of stops) gr.addColorStop(o, col);
  g.fillStyle = gr;
  g.fillRect(0, 0, 2, h);
  return c;
}

export function markerCanvas(accent: string): HTMLCanvasElement {
  const [c, g] = makeCanvas(64, 80);
  g.fillStyle = "#1a1020";
  g.beginPath();
  g.moveTo(32, 78);
  g.lineTo(20, 56);
  g.lineTo(44, 56);
  g.closePath();
  g.fill();
  g.beginPath();
  g.arc(32, 32, 27, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = accent;
  g.beginPath();
  g.arc(32, 32, 22, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = "#1a1020";
  g.fillRect(28, 15, 8, 21);
  g.beginPath();
  g.arc(32, 45, 4.5, 0, Math.PI * 2);
  g.fill();
  return c;
}
