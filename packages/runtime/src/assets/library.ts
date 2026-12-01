/**
 * Runtime asset access: slot keys -> loaded, recoloured textures with frames.
 *
 * Resolution goes through `ResolvedAssets`. A slot may carry alternates; the
 * renderer picks one by a hash of the world position so a forest gets varied
 * trees that stay put between runs. Anything unresolved, unloaded or failed
 * falls back to a placeholder supplied by the caller, so drawing never waits
 * and never shows a hole.
 */
import { Assets, Rectangle, Texture, type Renderer } from "pixi.js";
import type { AnimName, Asset, ResolvedAssets } from "@gen/spec";
import { hash2, hashStr } from "./hash";
import { hex } from "./color";
import { bakeRecolor } from "./recolor";
import type { PlaceholderArt } from "./placeholders";

export interface VisualFrame {
  tex: Texture;
  /** Anchor (pivot) as a fraction of the frame. */
  ax: number;
  ay: number;
}

export interface Visual {
  /** Whole texture, for tiling fills and backdrops. */
  texture: Texture;
  frames: Partial<Record<AnimName, VisualFrame[]>>;
  /** Drawn height in tiles at scale 1 (before the slot's scale). */
  tiles: number;
  facing: "right" | "front" | "none";
  /** Multiplied over the sprite at draw time. */
  tint: number;
  scale: number;
  light?: { r: number; color: string };
  /** Tiles seamlessly: "xy" or "x". */
  tile?: "xy" | "x";
  placeholder: boolean;
  /** Asset id, for debugging and alt choice tests. */
  id: string;
}

export interface SlotChoice {
  id: string;
  asset?: Asset;
  url?: string;
  hue: number;
  tint?: string;
  scale: number;
}

/** Pick the asset for a slot. Alternates are chosen by a stable hash of the position. */
export function chooseSlot(resolved: ResolvedAssets, key: string, hx?: number, hy?: number): SlotChoice | null {
  const s = resolved.slots[key];
  if (!s) return null;
  let id = s.asset;
  if (s.alts && s.alts.length && hx !== undefined) {
    const pool = [s.asset, ...s.alts];
    id = pool[hash2(Math.floor(hx * 4), Math.floor((hy ?? 0) * 4), hashStr(key)) % pool.length]!;
  }
  return { id, asset: resolved.assets[id], url: id === s.asset ? s.url : undefined, hue: s.hue ?? 0, tint: s.tint, scale: s.scale ?? 1 };
}

export class AssetLibrary {
  private textures = new Map<string, Texture>();
  private pending = new Map<string, Promise<Texture | null>>();
  private failed = new Set<string>();
  private visuals = new Map<string, Visual>();
  private renderer: Renderer | null = null;
  private owned: Texture[] = [];

  constructor(readonly resolved: ResolvedAssets) {}

  setRenderer(r: Renderer): void {
    this.renderer = r;
  }

  has(key: string): boolean {
    return !!this.resolved.slots[key];
  }

  choose(key: string, hx?: number, hy?: number): SlotChoice | null {
    return chooseSlot(this.resolved, key, hx, hy);
  }

  private urlFor(c: SlotChoice): string | null {
    if (c.url) return c.url;
    if (!c.asset) return null;
    const base = this.resolved.base.endsWith("/") || !this.resolved.base ? this.resolved.base : this.resolved.base + "/";
    return base + c.asset.file;
  }

  /** Start (or join) loading the textures for these slot keys, including every alternate. */
  async preload(keys: Iterable<string>): Promise<void> {
    const jobs: Promise<unknown>[] = [];
    for (const key of keys) {
      const s = this.resolved.slots[key];
      if (!s) continue;
      for (const id of [s.asset, ...(s.alts ?? [])]) {
        const asset = this.resolved.assets[id];
        const url = this.urlFor({ id, asset, url: id === s.asset ? s.url : undefined, hue: 0, scale: 1 });
        if (url) jobs.push(this.loadUrl(url));
      }
    }
    await Promise.all(jobs);
  }

  private loadUrl(url: string): Promise<Texture | null> {
    const have = this.textures.get(url);
    if (have) return Promise.resolve(have);
    if (this.failed.has(url)) return Promise.resolve(null);
    let p = this.pending.get(url);
    if (!p) {
      p = Assets.load<Texture>(url)
        .then((t) => {
          this.textures.set(url, t);
          return t;
        })
        .catch(() => {
          this.failed.add(url);
          return null;
        });
      this.pending.set(url, p);
    }
    return p;
  }

  /**
   * The visual for a slot, or the placeholder if the slot is unresolved or
   * not loaded yet. A missing texture starts loading in the background, so a
   * later call returns the real art.
   */
  visual(key: string, fallbackKey: string, fallback: () => PlaceholderArt, hx?: number, hy?: number): Visual {
    const choice = this.choose(key, hx, hy);
    if (choice) {
      const url = this.urlFor(choice);
      if (url) {
        const tex = this.textures.get(url);
        if (tex) return this.assetVisual(choice, tex);
        if (!this.failed.has(url)) void this.loadUrl(url);
      }
    }
    return this.placeholder(fallbackKey, fallback, choice);
  }

  private assetVisual(c: SlotChoice, base: Texture): Visual {
    const tintNum = c.tint ? hex(c.tint) : 0xffffff;
    const k = `a|${c.id}|${c.hue}|${c.tint ?? ""}|${c.scale}`;
    const have = this.visuals.get(k);
    if (have) return have;
    let tex = base;
    let tint = tintNum;
    if (c.hue && this.renderer && c.asset) {
      tex = bakeRecolor(this.renderer, base, c.asset.hue, c.hue, tintNum);
      this.owned.push(tex);
      tint = 0xffffff;
    }
    const a = c.asset;
    const frames: Partial<Record<AnimName, VisualFrame[]>> = {};
    if (a && Object.keys(a.frames).length) {
      for (const [name, list] of Object.entries(a.frames) as [AnimName, NonNullable<Asset["frames"][AnimName]>][]) {
        frames[name] = list.map((f) => ({
          tex: new Texture({ source: tex.source, frame: new Rectangle(f.x, f.y, Math.min(f.w, tex.width - f.x), Math.min(f.h, tex.height - f.y)) }),
          ax: f.px / f.w,
          ay: f.py / f.h,
        }));
      }
    } else {
      frames.idle = [{ tex, ax: 0.5, ay: 1 }];
    }
    const v: Visual = {
      texture: tex,
      frames,
      tiles: a?.tiles || 1.5,
      facing: a?.facing ?? "none",
      tint,
      scale: c.scale,
      light: a?.light,
      tile: a?.tile,
      placeholder: false,
      id: c.id,
    };
    this.visuals.set(k, v);
    return v;
  }

  private placeholder(fallbackKey: string, make: () => PlaceholderArt, choice: SlotChoice | null): Visual {
    const k = `p|${fallbackKey}|${choice?.tint ?? ""}|${choice?.scale ?? 1}`;
    const have = this.visuals.get(k);
    if (have) return have;
    const art = make();
    const tex = Texture.from(art.canvas);
    this.owned.push(tex);
    const frames: Partial<Record<AnimName, VisualFrame[]>> = {};
    for (const [name, list] of Object.entries(art.frames) as [AnimName, NonNullable<PlaceholderArt["frames"][AnimName]>][]) {
      frames[name] = list.map((f) => ({
        tex: f.x === 0 && f.y === 0 && f.w === art.canvas.width && f.h === art.canvas.height ? tex : new Texture({ source: tex.source, frame: new Rectangle(f.x, f.y, f.w, f.h) }),
        ax: f.px / f.w,
        ay: f.py / f.h,
      }));
    }
    const v: Visual = {
      texture: tex,
      frames,
      tiles: art.tiles,
      facing: art.facing,
      tint: choice?.tint ? hex(choice.tint) : 0xffffff,
      scale: choice?.scale ?? 1,
      light: art.light,
      placeholder: true,
      id: fallbackKey,
    };
    this.visuals.set(k, v);
    return v;
  }

  /** A canvas-backed texture cached under a key (procedural textures). */
  canvasTexture(key: string, make: () => HTMLCanvasElement): Texture {
    const k = `c|${key}`;
    const have = this.visuals.get(k);
    if (have) return have.texture;
    const tex = Texture.from(make());
    this.owned.push(tex);
    this.visuals.set(k, { texture: tex, frames: {}, tiles: 1, facing: "none", tint: 0xffffff, scale: 1, placeholder: true, id: k });
    return tex;
  }

  /** Loaded texture for a slot (whole image), or null. Used for terrain and backdrops. */
  texture(key: string, hx?: number, hy?: number): { tex: Texture; choice: SlotChoice } | null {
    const c = this.choose(key, hx, hy);
    if (!c) return null;
    const url = this.urlFor(c);
    if (!url) return null;
    const t = this.textures.get(url);
    if (!t) return null;
    if (c.hue && this.renderer && c.asset) return { tex: this.assetVisual(c, t).texture, choice: c };
    return { tex: t, choice: c };
  }

  destroy(): void {
    for (const t of this.owned) t.destroy(true);
    this.owned = [];
    this.visuals.clear();
  }
}
