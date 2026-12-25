import { Texture } from "pixi.js";
import { isDrawn, type Area, type ArtFamily, type Asset, type Drawing, type GameSpec, type ResolvedAssets } from "@gen/spec";
import { blend, drawFallback, lumaOf, wield, type PoseName, type Take, type Tones } from "@gen/design";
import { AssetLibrary, type SlotChoice, type Visual, type VisualFrame } from "../assets/library";
import { hash2, hashStr } from "../assets/hash";
import type { ParticleShape } from "../assets/procedural";
import { drawnMote } from "./motes";
import type { PlaceholderArt } from "../assets/placeholders";
import { isRoom, type Surface } from "../assets/biomes";
import { areaLook, areaTones, css } from "./look";
import { Sheet, type DrawnRig } from "./frames";
import { materialCanvas, type Matter } from "./material";

const WARM = { budgetMs: 3, everyMs: 16, most: 80 } as const;
const VARIANTS: Record<string, number> = { prop: 5, landmark: 1 };
const DRAWN_KINDS = new Set(["player", "npc", "ped", "enemy", "boss", "creature", "vehicle", "weapon", "item", "proj", "object", "objtype", "prop", "landmark", "poi", "block"]);
const ROLE_OF: Record<string, string> = { tall: "tree", bush: "bush", rock: "rock", small: "grass", light: "light", structure: "building", container: "container", sign: "sign" };
const BEINGS = new Set(["player", "npc", "ped", "enemy", "boss", "creature"]);
const RIM: Partial<Record<ArtFamily, Record<string, number>>> = {
  grit: { player: 0.62, enemy: 0.42, boss: 0.42, npc: 0.3 },
  ink: { player: 0.95, enemy: 0.7, boss: 0.7, npc: 0.5 },
  minimal: { player: 0.7, enemy: 0.4, boss: 0.4 },
};
const ACTS: Record<string, readonly PoseName[]> = { player: ["idle", "run", "walk", "jump", "fall", "attack", "hurt"], enemy: ["idle", "walk", "tell", "attack", "hurt", "dead"], boss: ["idle", "walk", "tell", "attack"], npc: ["idle"], ped: ["idle", "walk"], creature: ["idle", "walk"] };
const FLAT: Record<string, "floor" | "wall" | "ground" | "path" | "wallTop" | "road" | "roof" | "platform"> = { floor: "floor", wall: "wall", ground: "ground", path: "path", platform: "platform", plaza: "path", sidewalk: "path", road: "road", roof: "roof" };

export interface DrawnVisual extends Visual {
  rig?: DrawnRig;
}

export function makeLibrary(spec: GameSpec, resolved: ResolvedAssets): AssetLibrary {
  return isDrawn(spec) ? new DrawnLibrary(spec, resolved) : new AssetLibrary(resolved);
}

interface Entry {
  key: string;
  visual: DrawnVisual;
  sheet: Sheet;
  textures: Texture[];
}

export class DrawnLibrary extends AssetLibrary {
  tones!: Tones;
  private area!: Area;
  private sig = "";
  private room = false;
  private entries = new Map<string, Entry>();
  private mats = new Map<string, { tex: Texture; key: string }>();
  private queue: (() => boolean)[] = [];
  private timer: ReturnType<typeof setTimeout> | null = null;
  private gone = false;

  constructor(readonly spec: GameSpec, resolved: ResolvedAssets) {
    super({ ...resolved, slots: {}, assets: {} });
    this.own = resolved.drawings ?? {};
    const first = spec.regions[0];
    if (first) this.enter({ biome: first.biome, palette: first.palette, lighting: first.lighting, layout: "side" } as unknown as Area);
  }

  private readonly own: Record<string, Drawing>;

  override enter(area: Area): void {
    this.area = area;
    this.tones = areaTones(this.spec, area);
    this.room = isRoom(area) || areaLook(this.spec, area).indoor || /dungeon|chambers/.test(area.layout);
    this.sig = `${this.room ? "room" : ""}${(area.scarred ?? []).join("+")}${this.tones.ground}${this.tones.dark}${this.tones.light}${this.tones.accent}${this.tones.key}`;
  }

  override mote(shape: ParticleShape): HTMLCanvasElement {
    return drawnMote(shape, this.tones.family) ?? super.mote(shape);
  }

  drawing(key: string, variant = 0): Drawing | null {
    const own = this.own[key];
    if (own) {
      if (key === "player" && !own.parts.some((p) => p.id === "held")) {
        const w = this.weapon(this.spec.player.primary);
        return w ? this.holding(own, w) : own;
      }
      return own;
    }
    if (this.room && /^(prop:[^:]+:(light|tall|bush|structure)|landmark:[^:]+)$/.test(key)) key = `${key}:room`;
    return drawFallback(variant ? `${key}#${variant}` : key, this.spec);
  }

  private held = new Map<string, Drawing>();
  private holding(d: Drawing, w: Drawing): Drawing {
    let out = this.held.get(d.parts[0]!.id + d.w);
    if (!out) this.held.set(d.parts[0]!.id + d.w, (out = wield(d, w)));
    return out;
  }

  weapon(id: string | null | undefined): Drawing | null {
    return id ? this.drawing(`weapon:${id}`) : null;
  }

  private kindOf(key: string): string {
    return key.split(":")[0]!;
  }

  private drawable(key: string): boolean {
    const kind = this.kindOf(key);
    if (!DRAWN_KINDS.has(kind)) return false;
    if (kind === "object") return this.spec.objects.some((o) => key === `object:${o.id}`) || !!this.own[key];
    if (kind === "proj") return !key.endsWith(":") && this.drawing(key) !== null;
    return true;
  }

  private part(key: string): string | null {
    const [kind, , part] = key.split(":");
    return kind === "terrain" && part && FLAT[part] ? part : null;
  }

  override has(key: string): boolean {
    return this.drawable(key) || this.part(key) !== null;
  }

  private variants(key: string): number {
    if (this.own[key]) return 1;
    return VARIANTS[this.kindOf(key)] ?? 1;
  }

  private stub(key: string, i: number): Asset {
    const bits = key.split(":");
    const terrain = bits[0] === "terrain";
    const d = terrain ? null : this.drawing(key, i);
    const cat = bits[0] === "prop" ? (bits[2] ?? "") : "";
    const roles = terrain ? [bits[2]!] : bits[0] === "block" ? ["sprite"] : ROLE_OF[cat] ? [ROLE_OF[cat]!] : [];
    return {
      id: `drawn:${key}#${i}`, kind: terrain ? "texture" : "prop", name: key, tags: [], desc: "", biomes: [], file: "", w: 256, h: 256, frames: {}, tiles: terrain ? 4 : (d?.tiles ?? 1), facing: "none", hue: 0, hueShare: 0, colors: [], roles,
      ...(terrain ? { tile: "xy" as const } : {}), source: { model: "", sheet: "", batch: "" },
    };
  }

  override pool(key: string): Asset[] {
    if (!this.has(key) || key.startsWith("vehicle:")) return [];
    return Array.from({ length: this.variants(key) }, (_, i) => this.stub(key, i));
  }

  private pick(key: string, hx?: number, hy?: number, force?: string): number {
    const n = this.variants(key);
    if (n < 2) return 0;
    const forced = force ? /#(\d+)$/.exec(force) : null;
    if (forced) return Number(forced[1]) % n;
    return hx === undefined ? 0 : hash2(Math.floor(hx * 4), Math.floor((hy ?? 0) * 4), hashStr(key)) % n;
  }

  override choose(key: string, hx?: number, hy?: number): SlotChoice | null {
    if (!this.has(key)) return null;
    const asset = this.stub(key, this.pick(key, hx, hy));
    return { id: asset.id, asset, hue: 0, scale: 1 };
  }

  override visual(key: string, fallbackKey: string, fallback: () => PlaceholderArt, hx?: number, hy?: number, force?: string): Visual {
    const scarred = this.scarVisual(key, hx, hy);
    if (scarred) return scarred;
    if (!this.drawable(key)) return super.visual(key, fallbackKey, fallback, hx, hy);
    return this.entry(key, this.pick(key, hx, hy, force))?.visual ?? super.visual(key, fallbackKey, fallback, hx, hy);
  }

  private entry(key: string, variant: number): Entry | null {
    const id = `${this.sig}|${key}#${variant}`;
    const have = this.entries.get(id);
    if (have) return have;
    const d = this.drawing(key, variant);
    if (!d) return null;
    const textures: Texture[] = [];
    const kind = this.kindOf(key);
    const px = kind === "proj" ? 128 : kind === "item" ? 112 : d.tiles > 5 ? 48 : d.tiles > 2.7 ? 68 : 92;
    const rim = this.rimOf(kind, d);
    const sheet = new Sheet(d, this.tones, { px, ...(rim ? { rim } : {}), still: kind === "prop" || kind === "landmark" || kind === "poi" || kind === "weapon" || kind === "proj" || kind === "item" || kind === "block" || kind === "vehicle" }, (t) => textures.push(t), (asked, pose, take) => this.foresee(`${this.sig}|${key}`, kind, asked, pose, take));
    const being = BEINGS.has(kind);
    const frames: Visual["frames"] = {};
    const lazy = (name: "idle" | "walk" | "top" | "wreck", get: () => VisualFrame[]) => {
      let list: VisualFrame[] | null = null;
      Object.defineProperty(frames, name, { enumerable: true, get: () => (list ??= get()) });
    };
    if (kind === "vehicle") {
      lazy("top", () => this.still(`${key}#top`, textures));
      lazy("idle", () => sheet.strip("idle").slice(0, 1));
      lazy("wreck", () => this.still(`${key}#wreck`, textures));
    } else {
      lazy("idle", () => sheet.strip("idle"));
      if (being) lazy("walk", () => sheet.strip("walk"));
    }
    const glowing = d.parts.some((p) => p.id === "glow" || p.shapes.some((s) => s.fill === "glow"));
    const lamp = glowing && (/:light\b/.test(key) || /torch|campfire|lamp|lantern|brazier/.test(key));
    const visual: DrawnVisual = {
      get texture() {
        return sheet.strip("idle")[0]!.tex;
      },
      frames,
      get tiles() {
        return sheet.strip("idle")[0]!.tiles;
      },
      facing: being || kind === "proj" || kind === "vehicle" ? "right" : "none",
      tint: 0xffffff,
      scale: 1,
      ...(lamp ? { light: { r: Math.max(2.4, d.tiles * 1.7), color: d.colors.glow ?? this.tones.key } } : {}),
      placeholder: false,
      roles: kind === "prop" ? [ROLE_OF[key.split(":")[2] ?? ""] ?? "prop"] : [],
      id: `drawn:${id}`,
      ...(kind === "vehicle" ? {} : { rig: sheet }),
    };
    const e: Entry = { key, visual, sheet, textures };
    this.entries.set(id, e);
    return e;
  }

  private rimOf(kind: string, d: Drawing): { color: string; alpha: number } | null {
    const t = this.tones, a = RIM[t.family]?.[kind];
    if (a && t.family === "minimal" && kind === "player" && lumaOf(d.colors?.cloth ?? "#888888") > 0.45) return { color: blend(t.dark, t.ground, 0.2), alpha: 0.55 };
    return a ? { color: kind === "enemy" || kind === "boss" ? blend(t.accent, t.light, 0.25) : t.light, alpha: a } : null;
  }

  private still(ref: string, textures: Texture[]): VisualFrame[] {
    const d = drawFallback(ref, this.spec);
    return d ? new Sheet(d, this.tones, { px: 72, still: true }, (t) => textures.push(t)).strip("idle") : [];
  }

  material(part: string, biome: string, seed = ""): HTMLCanvasElement | null {
    const look = areaLook(this.spec, { ...this.area, biome });
    const kind = FLAT[part];
    if (!kind) return null;
    const tile: [Matter, number] = kind === "floor" ? [look.floorStyle, look.floor] : kind === "path" ? [part === "plaza" ? "plaza" : part === "sidewalk" ? "slab" : look.pathStyle, look.path]
      : kind === "wall" ? [look.wallStyle, look.wall] : kind === "road" ? ["asphalt", mixDown(look.path)] : kind === "roof" ? ["roof", look.wallTop] : kind === "platform" ? ["wood", look.wood] : [look.groundStyle, look.ground];
    return materialCanvas(this.tones, tile[0] as Surface, css(tile[1]), 512, `${biome}:${part}${seed}`);
  }

  override surfaceArt(style: Surface, color: number, seed: string, size: number): HTMLCanvasElement {
    return materialCanvas(this.tones, style, css(color), size, seed);
  }

  override texture(key: string, hx?: number, hy?: number): { tex: Texture; choice: SlotChoice } | null {
    const choice = this.choose(key, hx, hy);
    if (!choice) return null;
    const part = this.part(key);
    if (!part) {
      if (key.startsWith("block:")) return null;
      const e = this.entry(key, this.pick(key, hx, hy));
      return e ? { tex: e.visual.texture, choice } : null;
    }
    const id = `${this.sig}|${key}`;
    let m = this.mats.get(id);
    if (!m) {
      const c = this.material(part, key.split(":")[1]!);
      if (!c) return null;
      const tex = Texture.from(c, true);
      tex.source.style.addressMode = "repeat";
      this.mats.set(id, (m = { tex, key }));
    }
    return { tex: m.tex, choice };
  }

  override async preload(keys: Iterable<string>): Promise<void> {
    let mark = performance.now();
    const breathe = async () => {
      if (performance.now() - mark < 24) return;
      await new Promise((r) => setTimeout(r, 0));
      mark = performance.now();
    };
    for (const key of keys) {
      if (this.gone) return;
      if (!this.drawable(key) || key.startsWith("prop:") || key.startsWith("block:")) continue;
      const e = this.entry(key, 0);
      if (!e) continue;
      const acts = ACTS[this.kindOf(key)];
      if (!acts) {
        void e.visual.texture;
        await breathe();
        continue;
      }
      e.sheet.strip("idle");
      await breathe();
      for (const a of acts.slice(1)) this.later(`${this.sig}|${key}`, e.sheet, a);
    }
    this.pump();
  }

  private pump(): void {
    if (this.timer || this.gone || !this.queue.length) return;
    this.timer = setTimeout(() => {
      this.timer = null;
      const until = performance.now() + WARM.budgetMs;
      while (this.queue.length && performance.now() < until) if (this.queue[0]!()) this.queue.shift();
      this.pump();
    }, WARM.everyMs);
  }

  private later(id: string, sheet: Sheet, pose: PoseName, take?: Partial<Take>): void {
    this.queue.push(() => !this.living(id) || sheet.warm(pose, take));
  }

  private living(id: string): boolean {
    for (const k of this.entries.keys()) if (k.startsWith(`${id}#`)) return true;
    return false;
  }

  private foresee(id: string, kind: string, sheet: Sheet, pose: PoseName, take: Partial<Take> | undefined): void {
    if (!BEINGS.has(kind) || this.queue.length >= WARM.most) return;
    const next = { idle: ["walk"], walk: ["run"] } as Partial<Record<PoseName, PoseName[]>>;
    for (const p of next[pose] ?? []) if (p !== "run" || kind === "player" || kind === "enemy") this.later(id, sheet, p, take);
    if (kind === "player" && take && !take.turn && (pose === "idle" || pose === "walk")) for (const turn of ["front", "back"] as const) this.later(id, sheet, pose, { ...take, turn });
    if (kind === "player" && pose === "attack") this.later(id, sheet, pose, { ...take, combo: (take?.combo ?? 0) % 2 ? 0 : 1 });
    this.pump();
  }

  settle(): void {
    for (const job of this.queue.splice(0)) while (!job());
  }

  override retainOnly(keys: Iterable<string>): void {
    const keep = new Set(keys);
    for (const [id, e] of [...this.entries]) {
      const now = id.startsWith(this.sig);
      if (now && (keep.has(e.key) || e.key === "player" || e.key.startsWith("weapon:") || (e.key.startsWith("prop:") && keep.has(e.key)))) continue;
      this.entries.delete(id);
      for (const t of e.textures) t.destroy(true);
    }
    for (const [id, m] of [...this.mats]) {
      if (id.startsWith(this.sig) && keep.has(m.key)) continue;
      this.mats.delete(id);
      m.tex.destroy(true);
    }
  }

  override get residentCount(): number {
    return this.entries.size + this.mats.size;
  }

  override destroy(): void {
    this.gone = true;
    if (this.timer) clearTimeout(this.timer);
    this.queue = [];
    for (const e of this.entries.values()) for (const t of e.textures) t.destroy(true);
    for (const m of this.mats.values()) m.tex.destroy(true);
    this.entries.clear();
    this.mats.clear();
    super.destroy();
  }
}

const mixDown = (c: number): number => (((c >> 16) & 255) * 0.5 << 16) | (((c >> 8) & 255) * 0.5 << 8) | ((c & 255) * 0.52);
