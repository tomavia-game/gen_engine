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
import { MAX_ALTS, assetUrl, chooseSlot, slotEntry, slotPool, usesAlts, type SlotChoice } from "./slots";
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
  /** Library roles, e.g. "vertical" for held weapons drawn pointing up. */
  roles?: string[];
  /** Asset id, for debugging and alt choice tests. */
  id: string;
}

export { chooseSlot, type SlotChoice };

/** Kinds drawn as sprites at a known size, which can be resampled to what the screen needs. */
const SHRINK_KINDS = new Set(["prop", "item", "character", "enemy", "boss", "weapon", "projectile", "effect", "portrait", "backdrop", "creature"]);
const PX_PER_TILE = 112;

/**
 * How many libraries hold each URL through Pixi's shared `Assets` cache. Two libraries can
 * be alive at once (React StrictMode mounts the player twice; the shell switches between
 * the 3D and 2D renderers mid-game) and get the very same Texture for a URL, so a URL is
 * unloaded only when the last holder lets go; otherwise one library would destroy the
 * other's textures under it.
 */
const holders = new Map<string, number>();
function hold(url: string): void {
  holders.set(url, (holders.get(url) ?? 0) + 1);
}
function release(url: string): void {
  const n = (holders.get(url) ?? 1) - 1;
  if (n > 0) holders.set(url, n);
  else {
    holders.delete(url);
    void Assets.unload(url).catch(() => undefined);
  }
}

export class AssetLibrary {
  private textures = new Map<string, Texture>();
  private pending = new Map<string, Promise<Texture | null>>();
  private failed = new Set<string>();
  /** Destroyed: loads that finish late let go of their URL instead of keeping it. */
  private dead = false;
  private urlVisuals = new Map<string, string[]>();
  private assetOfUrl = new Map<string, Asset>();
  private shrunk = new Set<string>();
  private visuals = new Map<string, Visual>();
  private renderer: Renderer | null = null;
  private owned: Texture[] = [];

  constructor(readonly resolved: ResolvedAssets) {}

  setRenderer(r: Renderer): void {
    this.renderer = r;
  }

  /** Asset ids a slot may draw (primary and alternates in use), with their manifest entries. */
  pool(key: string): Asset[] {
    return slotPool(this.resolved, key).map((id) => this.resolved.assets[id]).filter((a): a is Asset => !!a);
  }

  has(key: string): boolean {
    return !!slotEntry(this.resolved, key);
  }

  choose(key: string, hx?: number, hy?: number): SlotChoice | null {
    return chooseSlot(this.resolved, key, hx, hy);
  }

  private urlFor(c: SlotChoice): string | null {
    return assetUrl(this.resolved.base, c);
  }

  /** Start (or join) loading the textures for these slot keys, including every alternate. */
  async preload(keys: Iterable<string>): Promise<void> {
    const jobs: Promise<unknown>[] = [];
    for (const key of keys) {
      const s = slotEntry(this.resolved, key);
      if (!s) continue;
      for (const id of [s.asset, ...(usesAlts(key) ? (s.alts ?? []).slice(0, MAX_ALTS) : [])]) {
        const asset = this.resolved.assets[id];
        const url = this.urlFor({ id, asset, url: id === s.asset ? s.url : undefined, hue: 0, scale: 1 });
        if (url) {
          if (asset) this.assetOfUrl.set(url, asset);
          jobs.push(this.loadUrl(url));
        }
      }
    }
    await Promise.all(jobs);
  }

  /**
   * Sprites are painted far larger than the screen ever shows them (a
   * 0.6-tile flower drawn from a 200-pixel cell). Resample each to about
   * PX_PER_TILE pixels per world tile, which covers a 1080p screen at high
   * DPI, so an area's art fits comfortably in GPU memory on phones too.
   */
  private downscale(url: string, t: Texture): Texture {
    const a = this.assetOfUrl.get(url);
    if (!a || !SHRINK_KINDS.has(a.kind) || typeof document === "undefined") return t;
    const f = a.frames.idle?.[0] ?? Object.values(a.frames)[0]?.[0];
    const fh = f?.h ?? a.h;
    const k = Math.min(1, (Math.max(0.4, a.tiles) * PX_PER_TILE) / Math.max(1, fh));
    if (k > 0.8) return t;
    const res = t.source.resource as CanvasImageSource | undefined;
    if (!res) return t;
    const c = document.createElement("canvas");
    c.width = Math.max(1, Math.round(t.source.pixelWidth * k));
    c.height = Math.max(1, Math.round(t.source.pixelHeight * k));
    const g = c.getContext("2d")!;
    g.imageSmoothingQuality = "high";
    g.drawImage(res, 0, 0, c.width, c.height);
    const small = Texture.from(c);
    this.shrunk.add(url);
    release(url);
    return small;
  }

  private loadUrl(url: string): Promise<Texture | null> {
    const have = this.textures.get(url);
    if (have) return Promise.resolve(have);
    if (this.failed.has(url)) return Promise.resolve(null);
    let p = this.pending.get(url);
    if (!p) {
      hold(url);
      p = Assets.load<Texture>(url)
        .then((loaded) => {
          if (this.dead || loaded.destroyed) {
            release(url);
            return null;
          }
          const t = this.downscale(url, loaded);
          this.textures.set(url, t);
          return t;
        })
        .catch(() => {
          this.failed.add(url);
          release(url);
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
  visual(key: string, fallbackKey: string, fallback: () => PlaceholderArt, hx?: number, hy?: number, force?: string): Visual {
    const choice = chooseSlot(this.resolved, key, hx, hy, force);
    if (choice) {
      const url = this.urlFor(choice);
      if (url) {
        const tex = this.textures.get(url);
        if (tex) return this.assetVisual(choice, tex, url);
        if (!this.failed.has(url)) void this.loadUrl(url);
      }
    }
    return this.placeholder(fallbackKey, fallback, choice);
  }

  private assetVisual(c: SlotChoice, base: Texture, url?: string): Visual {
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
    // The texture may have been resampled smaller than the file; frames are in file pixels.
    const sk = a && a.w ? tex.width / a.w : 1;
    const frames: Partial<Record<AnimName, VisualFrame[]>> = {};
    if (a && Object.keys(a.frames).length) {
      for (const [name, list] of Object.entries(a.frames) as [AnimName, NonNullable<Asset["frames"][AnimName]>][]) {
        frames[name] = list.map((f) => ({
          tex: new Texture({ source: tex.source, frame: new Rectangle(f.x * sk, f.y * sk, Math.min(f.w * sk, tex.width - f.x * sk), Math.min(f.h * sk, tex.height - f.y * sk)) }),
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
      roles: a?.roles,
      placeholder: false,
      id: c.id,
    };
    this.visuals.set(k, v);
    if (url) {
      const list = this.urlVisuals.get(url) ?? [];
      list.push(k);
      this.urlVisuals.set(url, list);
    }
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
    if (c.hue && this.renderer && c.asset) return { tex: this.assetVisual(c, t, url).texture, choice: c };
    return { tex: t, choice: c };
  }

  /** Library URLs a set of slot keys can draw from (primary and alternates). */
  private urlsFor(keys: Iterable<string>): Set<string> {
    const out = new Set<string>();
    for (const key of keys) {
      const s = slotEntry(this.resolved, key);
      if (!s) continue;
      for (const id of [s.asset, ...(usesAlts(key) ? (s.alts ?? []).slice(0, MAX_ALTS) : [])]) {
        const url = this.urlFor({ id, asset: this.resolved.assets[id], url: id === s.asset ? s.url : undefined, hue: 0, scale: 1 });
        if (url) out.add(url);
      }
    }
    return out;
  }

  /**
   * Release every library texture the given slot keys (plus the player and
   * weapons, which travel between areas) do not use. Called after an area
   * change so only one area's art is resident: a whole game's library
   * images can run to hundreds of megabytes, which phones cannot hold.
   */
  retainOnly(keys: Iterable<string>): void {
    const keep = this.urlsFor([...keys, ...Object.keys(this.resolved.slots).filter((k) => k === "player" || k.startsWith("weapon:") || k.startsWith("portrait:"))]);
    for (const [url, tex] of [...this.textures]) {
      if (keep.has(url)) continue;
      this.textures.delete(url);
      this.pending.delete(url);
      for (const vk of this.urlVisuals.get(url) ?? []) {
        const v = this.visuals.get(vk);
        if (v && v.texture !== tex) {
          v.texture.destroy(true);
          this.owned = this.owned.filter((t) => t !== v.texture);
        }
        this.visuals.delete(vk);
      }
      this.urlVisuals.delete(url);
      if (this.shrunk.delete(url)) tex.destroy(true);
      else release(url);
    }
  }

  /** Number of library images currently resident (for tests and the harness). */
  get residentCount(): number {
    return this.textures.size;
  }

  destroy(): void {
    this.dead = true;
    for (const t of this.owned) t.destroy(true);
    this.owned = [];
    this.visuals.clear();
    for (const [url, t] of this.textures) {
      if (this.shrunk.has(url)) t.destroy(true);
      else release(url);
    }
    this.shrunk.clear();
    this.textures.clear();
    this.pending.clear();
  }
}
