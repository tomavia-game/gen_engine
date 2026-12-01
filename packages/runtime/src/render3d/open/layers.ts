/**
 * Every surface of an open world in one texture array: ground materials,
 * roads, sidewalks, lane paint, facades, roofs, trim, rock and block faces.
 * One array means one material and so one draw call per chunk, whatever mix of
 * districts the chunk holds. Layers start as procedural fallbacks and switch to
 * library art when its slot resolves and loads (`refresh`), re-uploading only
 * the layers that changed.
 *
 * Art is accepted only when it is what the slot asks for: a texture whose
 * roles name the part ("road", "facade", "block"...). A slot that resolved to
 * something else keeps the fallback, so a road never shows a brick wall.
 */
import * as THREE from "three";
import type { AssetLibrary } from "../../assets/library";

export interface LayerSpec {
  id: string;
  /** Library slot whose art replaces the fallback, if any. */
  slot?: string;
  /** Roles of which the art must carry one. */
  roles?: string[];
  /**
   * Art repeats this many times across the layer (facade art is one tile wide; the facade
   * layer spans FACADE_W tiles). Art layers with a repeat are marked by alpha 250 so the
   * shader knows their windows are not on the fallback grid.
   */
  repeatX?: number;
  make(size: number): HTMLCanvasElement;
}

/** Pixel source behind a Pixi texture (ImageBitmap, image or canvas) and its frame. */
function imageOf(t: { source: unknown; frame: { x: number; y: number; width: number; height: number } }): { img: CanvasImageSource; x: number; y: number; w: number; h: number } | null {
  const src = t.source as { resource?: unknown; destroyed?: boolean } | null;
  if (!src) return null;
  const res = src.resource as (CanvasImageSource & { width: number }) | undefined;
  if (!res || typeof res.width !== "number" || src.destroyed) return null;
  return { img: res, x: t.frame.x, y: t.frame.y, w: t.frame.width, h: t.frame.height };
}

/** Share of a facade's pixels that look like glass (dark and cool) for it to count as glazed. */
export const GLASS_MIN_SHARE = 0.05;

/** Share of pixels that read as window glass: dark (luma under about 0.3) and no warmer than they are blue. */
export function glassShare(px: Uint8ClampedArray | Uint8Array): number {
  let n = 0, g = 0;
  for (let k = 0; k < px.length; k += 16) {
    n++;
    const r = px[k]!, gg = px[k + 1]!, b = px[k + 2]!;
    const l = 0.299 * r + 0.587 * gg + 0.114 * b;
    if (l < 78 && b + 5 >= r) g++;
  }
  return n ? g / n : 0;
}

export class LayerSet {
  readonly tex: THREE.DataArrayTexture;
  private index = new Map<string, number>();
  private art = new Set<number>();
  private data: Uint8Array;
  private canvas: HTMLCanvasElement;
  private g: CanvasRenderingContext2D;
  /** Seconds until the next look for newly loaded art. */
  private wait = 0;
  private uploaded = false;

  constructor(readonly size: number, readonly specs: LayerSpec[], private lib: AssetLibrary, anisotropy: number) {
    const n = Math.max(1, specs.length);
    this.data = new Uint8Array(size * size * 4 * n);
    this.canvas = document.createElement("canvas");
    this.canvas.width = this.canvas.height = size;
    this.g = this.canvas.getContext("2d", { willReadFrequently: true })!;
    specs.forEach((s, i) => {
      this.index.set(s.id, i);
      this.write(i, s.make(size));
    });
    const t = new THREE.DataArrayTexture(this.data, size, size, n);
    t.format = THREE.RGBAFormat;
    t.type = THREE.UnsignedByteType;
    t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.magFilter = THREE.LinearFilter;
    t.minFilter = THREE.LinearMipmapLinearFilter;
    t.generateMipmaps = true;
    t.anisotropy = anisotropy;
    t.needsUpdate = true;
    // Partial layer uploads are only valid once the whole array is on the GPU: before that,
    // three would allocate the storage and upload just the listed layers, leaving the rest black.
    t.onUpdate = () => (this.uploaded = true);
    this.tex = t;
  }

  /** Layer of an id; unknown ids get layer 0 (always a neutral ground). */
  layer(id: string): number {
    return this.index.get(id) ?? 0;
  }

  has(id: string): boolean {
    return this.index.has(id);
  }

  /** GPU bytes of the array with its mip chain. */
  get bytes(): number {
    return Math.round(this.data.length * 4 / 3);
  }

  /** How many layers show library art (the rest are fallbacks). */
  get artCount(): number {
    return this.art.size;
  }

  private write(i: number, src: CanvasImageSource, sx = 0, sy = 0, sw?: number, sh?: number, repeatX = 1, mark = false): void {
    const s = this.size;
    this.g.clearRect(0, 0, s, s);
    this.g.imageSmoothingQuality = "high";
    const w = s / repeatX;
    for (let k = 0; k < repeatX; k++) {
      if (sw && sh) this.g.drawImage(src, sx, sy, sw, sh, k * w, 0, w, s);
      else this.g.drawImage(src, k * w, 0, w, s);
    }
    const px = this.g.getImageData(0, 0, s, s).data;
    if (mark) {
      // Library facades carry a flag in alpha for the world shader: 250 has glass windows to light at
      // night, 244 has none worth lighting (brick, timber, metal sheds), so they never sparkle.
      const a = glassShare(px) >= GLASS_MIN_SHARE ? 250 : 244;
      for (let k = 3; k < px.length; k += 4) px[k] = Math.min(px[k]!, a);
    }
    this.data.set(px, i * s * s * 4);
  }

  /** Slot keys this set may draw from, for preloading. */
  slots(): string[] {
    return [...new Set(this.specs.map((s) => s.slot).filter((k): k is string => !!k && this.lib.has(k)))];
  }

  /** Swap in art that has loaded since the last call. Returns true when layers changed. */
  refresh(dt: number): boolean {
    this.wait -= dt;
    if (this.wait > 0) return false;
    this.wait = 0.5;
    let changed = false;
    this.specs.forEach((s, i) => {
      if (!s.slot || this.art.has(i)) return;
      const c = this.lib.choose(s.slot);
      const a = c?.asset;
      if (!a || a.kind !== "texture" || (s.roles && !s.roles.some((r) => a.roles.includes(r)))) return;
      const t = this.lib.texture(s.slot);
      if (!t) return;
      const im = imageOf(t.tex as never);
      if (!im) return;
      this.write(i, im.img, im.x, im.y, im.w, im.h, s.repeatX ?? 1, !!s.repeatX);
      this.art.add(i);
      if (this.uploaded) this.tex.addLayerUpdate(i);
      changed = true;
    });
    if (changed) this.tex.needsUpdate = true;
    return changed;
  }

  /** Mean colour of each layer as "id r,g,b,a art" lines, for checking uploads. */
  report(): string[] {
    const s = this.size * this.size * 4;
    return this.specs.map((sp, i) => {
      const m = [0, 0, 0, 0];
      for (let k = i * s; k < (i + 1) * s; k += 4 * 37) for (let c = 0; c < 4; c++) m[c]! += this.data[k + c]!;
      const n = Math.ceil(s / (4 * 37));
      return `${sp.id} ${m.map((v) => Math.round(v / n)).join(",")}${this.art.has(i) ? " art" : ""}`;
    });
  }

  dispose(): void {
    this.tex.dispose();
  }
}
