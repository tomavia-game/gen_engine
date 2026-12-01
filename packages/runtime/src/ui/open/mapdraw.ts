/**
 * Canvas drawing shared by the minimap and the map screen. The ground is drawn from
 * one small offscreen canvas per chunk (pixels from geo.ts), built on first use and
 * rebuilt only for chunks the player's edits touch. Markers, the route and the player
 * are drawn on top in screen space so they stay upright and the same size at any zoom.
 */
import type { Area, BuiltWorld, GameSpec } from "@gen/spec";
import { blockKinds, chunkGrid, chunkPixels, chunksOfCells, editMap, isExplored, type MapPalette, type Pt } from "./geo";
import type { MarkerStyle } from "./markers";

/** Pixels per tile in the cached chunk images. */
const PPT = 3;

export class ChunkCanvases {
  private cache = new Map<number, HTMLCanvasElement>();
  private rev = -1;
  private cells: readonly number[] = [];
  private edits = new Map<number, [number, number]>();
  private kinds: string[];

  constructor(readonly area: Area, world: BuiltWorld, spec: GameSpec, readonly pal: MapPalette) {
    this.kinds = blockKinds(world, spec);
  }

  /** Apply the sim's edits; only chunks whose cells changed are redrawn. */
  sync(edits: { rev: number; cells: number[] } | undefined): void {
    if (!edits || edits.rev === this.rev) return;
    const stale = chunksOfCells(this.area, this.cells);
    for (const c of chunksOfCells(this.area, edits.cells)) stale.add(c);
    this.rev = edits.rev;
    this.cells = edits.cells.slice();
    this.edits = editMap(this.cells);
    for (const c of stale) this.cache.delete(c);
  }

  get(chunk: number): HTMLCanvasElement | null {
    const hit = this.cache.get(chunk);
    if (hit) return hit;
    if (typeof document === "undefined") return null;
    const px = chunkPixels(this.area, this.kinds, this.pal, chunk, PPT, this.edits);
    const c = document.createElement("canvas");
    c.width = px.w;
    c.height = px.h;
    const ctx = c.getContext("2d");
    if (!ctx) return null;
    ctx.putImageData(new ImageData(px.data, px.w, px.h), 0, 0);
    this.cache.set(chunk, c);
    return c;
  }
}

const caches = new WeakMap<Area, Map<MapPalette, ChunkCanvases>>();

/** One chunk cache per area and palette, shared by the minimap and the map screen. */
export function chunkCanvases(area: Area, world: BuiltWorld, spec: GameSpec, pal: MapPalette): ChunkCanvases {
  let m = caches.get(area);
  if (!m) caches.set(area, (m = new Map()));
  let c = m.get(pal);
  if (!c) m.set(pal, (c = new ChunkCanvases(area, world, spec, pal)));
  return c;
}

/** A view of the map: centre in tiles, CSS pixels per tile, rotation and the canvas size in CSS pixels. */
export interface Cam {
  cx: number;
  cy: number;
  scale: number;
  /** Radians the world is turned on screen (minus the camera yaw). */
  rot: number;
  w: number;
  h: number;
}

export function toScreen(cam: Cam, x: number, y: number): Pt {
  const dx = x - cam.cx, dy = y - cam.cy;
  const c = Math.cos(cam.rot), s = Math.sin(cam.rot);
  return { x: cam.w / 2 + (dx * c - dy * s) * cam.scale, y: cam.h / 2 + (dx * s + dy * c) * cam.scale };
}

export function toWorld(cam: Cam, sx: number, sy: number): Pt {
  const dx = (sx - cam.w / 2) / cam.scale, dy = (sy - cam.h / 2) / cam.scale;
  const c = Math.cos(-cam.rot), s = Math.sin(-cam.rot);
  return { x: cam.cx + dx * c - dy * s, y: cam.cy + dx * s + dy * c };
}

/** Ground chunks in view, with fog over unexplored ones. */
export function drawGround(ctx: CanvasRenderingContext2D, cam: Cam, cc: ChunkCanvases, explored: Uint8Array | null, fog: string): void {
  const area = cc.area;
  const { size, cols, rows } = chunkGrid(area);
  const reach = Math.hypot(cam.w, cam.h) / 2 / cam.scale + size;
  ctx.save();
  ctx.translate(cam.w / 2, cam.h / 2);
  ctx.rotate(cam.rot);
  ctx.scale(cam.scale, cam.scale);
  ctx.translate(-cam.cx, -cam.cy);
  ctx.imageSmoothingEnabled = cam.scale < PPT * 1.2;
  const c0 = Math.max(0, Math.floor((cam.cx - reach) / size)), c1 = Math.min(cols - 1, Math.floor((cam.cx + reach) / size));
  const r0 = Math.max(0, Math.floor((cam.cy - reach) / size)), r1 = Math.min(rows - 1, Math.floor((cam.cy + reach) / size));
  // A hair of overlap hides seams between chunk images at fractional scales.
  const ov = 0.6 / cam.scale;
  for (let r = r0; r <= r1; r++) {
    for (let c = c0; c <= c1; c++) {
      const i = r * cols + c;
      const w = Math.min(size, area.w - c * size), h = Math.min(size, area.h - r * size);
      if (explored && !isExplored(explored, i)) {
        ctx.fillStyle = fog;
        ctx.fillRect(c * size - ov, r * size - ov, w + 2 * ov, h + 2 * ov);
        continue;
      }
      const img = cc.get(i);
      if (img) ctx.drawImage(img, 0, 0, w * PPT, h * PPT, c * size - ov, r * size - ov, w + 2 * ov, h + 2 * ov);
    }
  }
  ctx.restore();
}

/** The GPS route as a thick line with a dark casing, in screen space. */
export function drawRoute(ctx: CanvasRenderingContext2D, cam: Cam, pts: readonly Pt[], color: string, width: number): void {
  if (pts.length < 2) return;
  ctx.save();
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  ctx.beginPath();
  pts.forEach((p, i) => {
    const s = toScreen(cam, p.x, p.y);
    if (i) ctx.lineTo(s.x, s.y);
    else ctx.moveTo(s.x, s.y);
  });
  ctx.strokeStyle = "rgba(0,0,0,.55)";
  ctx.lineWidth = width + 3;
  ctx.stroke();
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.stroke();
  ctx.restore();
}

/** The wanted search circle. */
export function drawSearch(ctx: CanvasRenderingContext2D, cam: Cam, c: { x: number; y: number; r: number }, on: boolean): void {
  const s = toScreen(cam, c.x, c.y);
  ctx.save();
  ctx.beginPath();
  ctx.arc(s.x, s.y, c.r * cam.scale, 0, Math.PI * 2);
  ctx.fillStyle = on ? "rgba(239,68,68,.22)" : "rgba(59,130,246,.18)";
  ctx.fill();
  ctx.setLineDash([6, 5]);
  ctx.lineWidth = 2;
  ctx.strokeStyle = on ? "rgba(248,113,113,.95)" : "rgba(147,197,253,.9)";
  ctx.stroke();
  ctx.restore();
}

const paths = new Map<string, Path2D>();
function path2d(d: string): Path2D | null {
  if (typeof Path2D === "undefined") return null;
  let p = paths.get(d);
  if (!p) paths.set(d, (p = new Path2D(d)));
  return p;
}

/** A marker: a coloured disc with a white outline and its icon. `r` is the disc radius in CSS pixels. */
export function drawMarker(ctx: CanvasRenderingContext2D, st: MarkerStyle, x: number, y: number, r: number, ring = false): void {
  ctx.save();
  if (ring) {
    ctx.beginPath();
    ctx.arc(x, y, r + 4, 0, Math.PI * 2);
    ctx.strokeStyle = st.color;
    ctx.globalAlpha = 0.6;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = st.color;
  ctx.shadowColor = "rgba(0,0,0,.5)";
  ctx.shadowBlur = 3;
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.lineWidth = Math.max(1.2, r * 0.18);
  ctx.strokeStyle = "rgba(255,255,255,.92)";
  ctx.stroke();
  const p = path2d(st.path);
  if (p) {
    const k = (r * 1.25) / 24;
    ctx.translate(x - 12 * k, y - 12 * k);
    ctx.scale(k, k);
    ctx.lineWidth = 2.4;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    // Light discs (race checkpoints, the target) need a dark icon to read.
    ctx.strokeStyle = st.color === "#f8fafc" || st.color === "#ffd23f" ? "#1a1408" : "#fff";
    ctx.stroke(p);
  }
  ctx.restore();
}

/** The player: an arrow pointing along `angle` (screen radians, 0 = right). */
export function drawPlayer(ctx: CanvasRenderingContext2D, x: number, y: number, angle: number, r: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.beginPath();
  ctx.moveTo(r * 1.15, 0);
  ctx.lineTo(-r * 0.8, r * 0.78);
  ctx.lineTo(-r * 0.35, 0);
  ctx.lineTo(-r * 0.8, -r * 0.78);
  ctx.closePath();
  ctx.fillStyle = "#fff";
  ctx.shadowColor = "rgba(0,0,0,.6)";
  ctx.shadowBlur = 4;
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.lineWidth = 2;
  ctx.strokeStyle = "#0b1220";
  ctx.stroke();
  ctx.restore();
}

/** Text with a dark halo, for district names and labels on the map. */
export function drawLabel(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, font: string, color = "#fff"): void {
  ctx.save();
  ctx.font = font;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.lineJoin = "round";
  ctx.lineWidth = 4;
  ctx.strokeStyle = "rgba(0,0,0,.7)";
  ctx.strokeText(text, x, y);
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
  ctx.restore();
}

/** Size a canvas's backing store to its CSS box at the device pixel ratio; true when it changed. */
export function fitCanvas(c: HTMLCanvasElement): { w: number; h: number; dpr: number; changed: boolean } {
  const dpr = Math.min(2, (typeof window !== "undefined" && window.devicePixelRatio) || 1);
  const w = c.clientWidth, h = c.clientHeight;
  const bw = Math.max(1, Math.round(w * dpr)), bh = Math.max(1, Math.round(h * dpr));
  const changed = c.width !== bw || c.height !== bh;
  if (changed) {
    c.width = bw;
    c.height = bh;
  }
  return { w, h, dpr, changed };
}
