/**
 * Upright things of the 2D open world, streamed per chunk: trees, plants,
 * stations and lamps from the block layer, and the generator's decor (street
 * lights, benches, scatter). They are sprites sorted with entities by their foot
 * line, created when their chunk comes near the view and destroyed when it leaves,
 * so a big world never holds thousands of sprites. Lights of the props near the
 * view are collected for the light map.
 */
import { Sprite, type Container } from "pixi.js";
import type { Area, Decor } from "@gen/spec";
import { hex, mix } from "../../assets/color";
import { hashStr } from "../../assets/hash";
import { objectArt, propArt } from "../../assets/placeholders";
import { T, type SceneCtx, type ViewRect } from "../context";
import { categoryOf } from "../decor";
import type { TerrainLight } from "../terrain/side";
import { chunksFor } from "./classify";
import type { OpenGrid } from "./classify";
import { isUrban, openBiomeLook } from "./looks";

interface Prop {
  sprite: Sprite;
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  sway: number;
  phase: number;
}

interface ChunkProps {
  props: Prop[];
  lights: TerrainLight[];
  windows: TerrainLight[];
}

/** Drawn height in tiles of upright block kinds. */
const BLOCK_HEIGHT: Record<string, number> = { tree: 2.7, plant: 0.8, station: 1.1, light: 1.2 };
const BLOCK_CATEGORY: Record<string, string> = { tree: "tall", plant: "bush", station: "container", light: "light" };

export class PropLayer {
  private chunks = new Map<number, ChunkProps>();
  readonly lights: TerrainLight[] = [];
  /** Lit windows on building fronts, shown only after dark. */
  readonly windows: TerrainLight[] = [];

  constructor(private ctx: SceneCtx, private area: Area, private grid: OpenGrid, private blockIds: string[], private layer: Container) {}

  update(t: number, view: ViewRect, player: { x: number; y: number } | null): void {
    const { grid } = this;
    const keep = new Set(chunksFor(view, grid.chunk * 0.75, grid.chunk, grid.cols, grid.rows));
    for (const ci of chunksFor(view, 4, grid.chunk, grid.cols, grid.rows)) if (!this.chunks.has(ci)) this.chunks.set(ci, this.build(ci));
    for (const [ci, c] of this.chunks) if (!keep.has(ci)) this.free(ci, c);
    this.lights.length = 0;
    this.windows.length = 0;
    for (const c of this.chunks.values()) {
      for (const l of c.lights) this.lights.push(l);
      for (const l of c.windows) this.windows.push(l);
      for (const p of c.props) {
        const vis = p.x1 > view.x0 && p.x0 < view.x1 && p.y1 > view.y0 && p.y0 < view.y1;
        p.sprite.visible = vis;
        if (!vis) continue;
        if (p.sway) p.sprite.skew.x = Math.sin(t * 1.3 + p.phase) * p.sway;
        if (player) {
          // A canopy over the player turns see-through so they are never lost under a tree.
          const over = player.x > p.x0 && player.x < p.x1 && player.y > p.y0 && player.y < p.y1 - 0.3;
          const want = over ? 0.45 : 1;
          p.sprite.alpha += (want - p.sprite.alpha) * 0.2;
        }
      }
    }
  }

  /** Rebuild the props of edited chunks (a tree felled, a torch placed). */
  invalidate(chunks: Iterable<number>): void {
    for (const ci of chunks) {
      const c = this.chunks.get(ci);
      if (c) {
        this.free(ci, c);
        this.chunks.set(ci, this.build(ci));
      }
    }
  }

  get count(): number {
    let n = 0;
    for (const c of this.chunks.values()) n += c.props.length;
    return n;
  }

  private free(ci: number, c: ChunkProps): void {
    for (const p of c.props) if (!p.sprite.destroyed) p.sprite.destroy();
    this.chunks.delete(ci);
  }

  private build(ci: number): ChunkProps {
    const { grid, area, ctx } = this;
    const out: ChunkProps = { props: [], lights: [], windows: [] };
    const C = grid.chunk;
    const cx = (ci % grid.cols) * C, cy = Math.floor(ci / grid.cols) * C;
    // Some windows of each building front are lit at night (a hash picks which).
    for (const bi of grid.chunkBuildings[ci] ?? []) {
      const b = area.open!.buildings[bi]!;
      const fx = b.rect.x + b.rect.w / 2, fy = b.rect.y + b.rect.h;
      if (Math.floor(fx / C) * C !== cx || Math.floor((fy - 0.5) / C) * C !== cy) continue;
      for (let wx = b.rect.x + 1; wx < b.rect.x + b.rect.w - 0.5; wx += 2.5) {
        if (hashStr(`${wx}:${b.rect.y}`) % 100 < 45) continue;
        out.windows.push({ x: wx, y: fy + 0.2, r: 1.5 + Math.min(1.5, b.floors * 0.15), color: hashStr(`${b.rect.y}:${wx}`) % 3 ? 0xffd08a : 0xcfe4ff });
      }
    }
    for (let y = cy; y < Math.min(grid.h, cy + C); y++) for (let x = cx; x < Math.min(grid.w, cx + C); x++) {
      const bi = grid.block[y * grid.w + x]!;
      if (!bi) continue;
      const kind = grid.blockKinds[bi] ?? "";
      const h = BLOCK_HEIGHT[kind];
      if (!h) continue;
      const id = this.blockIds[bi] ?? "";
      const biome = this.biomeAt(x, y);
      const look = openBiomeLook(biome);
      const cat = BLOCK_CATEGORY[kind]!;
      const block = ctx.spec.blocks?.find((b) => b.id === id);
      const seedKey = `${id}:${x % 5}:${y % 3}`;
      const v = kind === "station"
        ? ctx.lib.visual(`block:${id}`, `ph:station:${id}`, () => objectArt(stationType(block?.look.tags ?? id), look, hex(ctx.palette.accent)), x, y)
        : ctx.lib.visual(`block:${id}`, `ph:block:${biome}:${cat}:${hashStr(seedKey) % 4}`, () => propArt(cat, look, seedKey), x, y);
      const jitter = ((hashStr(`${x},${y}`) % 100) / 100 - 0.5) * 0.3;
      this.add(out, v, x + 0.5 + jitter, y + 0.85, h * (0.9 + 0.2 * ((hashStr(`${y},${x}`) % 100) / 100)), kind === "tree" || kind === "plant" ? (kind === "tree" ? 0.02 : 0.05) : 0, x % 2 === 1);
      if (block?.light || v.light) out.lights.push({ x: x + 0.5, y: y + 0.4, r: kind === "light" ? 5 : 3.5, color: hex(v.light?.color, 0xffb45a) });
    }
    for (const di of area.open!.chunkDecor[ci] ?? []) {
      const d = area.decor[di];
      if (d) this.addDecor(out, d);
    }
    return out;
  }

  private addDecor(out: ChunkProps, d: Decor): void {
    const { ctx } = this;
    const biome = this.biomeAt(Math.floor(d.x), Math.floor(d.y));
    const look = openBiomeLook(biome);
    const cat = categoryOf(d.key);
    // Street lights in towns: a lamp post from the pool, never a hanging sign; else a plain lamp.
    let force: string | undefined;
    let fallbackKey = `ph:open:${biome}:${cat}:${hashStr(d.key + d.x + d.y) % 4}`;
    if (cat === "light" && isUrban(biome)) {
      const lamps = ctx.lib.pool(d.key).filter((a) => /lamp|lantern|street.?light/.test(`${a.id} ${a.name}`.toLowerCase()) && !/sign|arrow|neon|hanging|string|jelly|fish|mushroom|crystal|skull|candle|paper|torch/.test(`${a.id} ${a.name} ${a.tags.join(" ")}`.toLowerCase()));
      force = lamps.length ? lamps[hashStr(`${d.x},${d.y}`) % lamps.length]!.id : "-";
      fallbackKey = "ph:open:streetlamp";
    }
    const v = ctx.lib.visual(force === "-" ? `${d.key}:none` : d.key, fallbackKey, () => (cat === "light" ? streetLampArt() : propArt(cat, look, `${d.key}:${Math.round(d.x)}:${Math.round(d.y)}`)), d.x, d.y, force === "-" ? undefined : force);
    const hTiles = (cat === "light" ? 1.9 : cat === "tall" ? 2.8 : cat === "structure" ? 2.4 : 1) * (d.scale || 1);
    this.add(out, v, d.x, d.y, hTiles, d.sway || cat === "tall" ? 0.02 : 0, d.flip);
    const light = d.light ?? v.light;
    if (light) out.lights.push({ x: d.x, y: d.y - hTiles * 0.8, r: light.r, color: hex(light.color, 0xffd9a0) });
  }

  private add(out: ChunkProps, v: ReturnType<SceneCtx["lib"]["visual"]>, x: number, y: number, hTiles: number, sway: number, flip: boolean): void {
    const f = v.frames.idle?.[0];
    if (!f) return;
    const s = new Sprite(f.tex);
    s.anchor.set(f.ax, f.ay);
    const k = (hTiles * T) / f.tex.height;
    s.scale.set(flip ? -k : k, k);
    s.position.set(x * T, y * T);
    s.zIndex = y * T;
    s.tint = mix(v.tint, hex(this.ctx.palette.near), 0.05);
    const wTiles = (f.tex.width * k) / T;
    this.layer.addChild(s);
    out.props.push({ sprite: s, x0: x - wTiles * f.ax, y0: y - hTiles * f.ay, x1: x + wTiles * (1 - f.ax), y1: y + hTiles * (1 - f.ay), sway, phase: (x * 0.7 + y * 0.3) % 6.28 });
  }

  private biomeAt(x: number, y: number): string {
    const g = this.grid;
    const d = g.district[Math.max(0, Math.min(g.h - 1, y)) * g.w + Math.max(0, Math.min(g.w - 1, x))]!;
    return this.area.open!.districts[d]?.biome ?? this.area.biome;
  }

  destroy(): void {
    for (const [ci, c] of this.chunks) this.free(ci, c);
  }
}

/** The object placeholder that best fits a station's look words. */
function stationType(tags: string): string {
  const t = tags.toLowerCase();
  if (/furnace|forge|oven|kiln/.test(t)) return "campfire";
  if (/anvil|altar/.test(t)) return "altar";
  return "chest";
}

let lampCanvas: HTMLCanvasElement | null = null;

/** A plain modern street lamp: a dark post with a lit head, for city light decor without art. */
function streetLampArt() {
  if (!lampCanvas) {
    const c = document.createElement("canvas");
    c.width = 64;
    c.height = 256;
    const g = c.getContext("2d")!;
    g.fillStyle = "#2c3038";
    g.fillRect(28, 40, 8, 212);
    g.fillRect(20, 244, 24, 10);
    g.fillRect(28, 36, 26, 7);
    g.fillStyle = "#fff1c8";
    g.beginPath();
    g.ellipse(50, 46, 12, 6, 0, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = "#1a1c22";
    g.lineWidth = 3;
    g.stroke();
    lampCanvas = c;
  }
  return { canvas: lampCanvas, frames: { idle: [{ x: 0, y: 0, w: 64, h: 256, px: 32, py: 252 }] }, tiles: 2, facing: "none" as const, light: { r: 4.5, color: "#ffd9a0" } };
}
