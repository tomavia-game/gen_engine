import { Tile, artFamilyOf, type Area, type GameSpec, type ScarKind } from "@gen/spec";
import { gradeOf, seeded, shapes, type Rand, type Tones } from "@gen/design";
import { makeCanvas } from "../assets/procedural";
import { areaTones } from "../drawn/look";
import type { ScarArt } from "./art";
import type { FlatPiece } from "./dress";
import { SCAR_TINTS } from "./tints";

export interface ScarGround {
  canvas: HTMLCanvasElement;
  px: number;
}

type G = CanvasRenderingContext2D;
interface Pen { g: G; px: number; r: Rand; t: Tones; crisp: boolean; tone: (c: string) => string }

const MAX_SIDE = 4096;
const PX = 32;

export function scarGround(spec: GameSpec, area: Area, origin: Area | undefined, art: ScarArt, flats: readonly FlatPiece[]): ScarGround | null {
  const kinds = area.scarred ?? [];
  if (!kinds.length || area.open) return null;
  const px = Math.min(PX, Math.floor(MAX_SIDE / Math.max(area.w, area.h)));
  const [canvas, g] = makeCanvas(area.w * px, area.h * px);
  const t = areaTones(spec, area), family = artFamilyOf(spec);
  const tone = (c: string) => (family === "storybook" ? c : gradeOf(t, c, null));
  for (const kind of kinds) {
    const p: Pen = { g, px, r: seeded(`${area.id}:${kind}:ground`), t, crisp: family === "ink" || family === "minimal", tone };
    if (area.view === "top") top(p, area, origin, kind, art, flats);
    else side(p, area, origin, kind);
  }
  return { canvas, px };
}

function blob(p: Pen, x: number, y: number, rx: number, ry: number, rough = 0.22): Path2D {
  const pts: shapes.Pt[] = [], n = 12;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2, k = 1 + p.r.between(-rough, rough);
    pts.push([(x + Math.cos(a) * rx * k) * p.px, (y + Math.sin(a) * ry * k) * p.px]);
  }
  return new Path2D(shapes.smooth(pts, 0.4));
}

function layer(p: Pen, area: Area, paint: (g: G) => void, inside: (x: number, y: number) => number): void {
  const [c, g] = makeCanvas(area.w * p.px, area.h * p.px), [m, mg] = makeCanvas(area.w * p.px, area.h * p.px);
  mg.fillStyle = "#000";
  for (let y = 0; y < area.h; y++) for (let x = 0; x < area.w; x++) {
    const a = inside(x, y);
    if (a <= 0) continue;
    mg.globalAlpha = a;
    mg.fillRect(x * p.px, y * p.px, p.px, p.px);
  }
  paint(g);
  g.globalAlpha = 1;
  g.globalCompositeOperation = "destination-in";
  if (!p.crisp) g.filter = `blur(${Math.round(p.px * 0.12)}px)`;
  g.drawImage(m, 0, 0);
  p.g.drawImage(c, 0, 0);
}

const covered = (v: number): number => (v === Tile.Water || v === Tile.Pit || v === Tile.Hazard ? 0 : v === Tile.Solid ? 0.86 : 1);

function top(p: Pen, area: Area, origin: Area | undefined, kind: ScarKind, art: ScarArt, flats: readonly FlatPiece[]): void {
  const s = SCAR_TINTS[kind], { px, r } = p, W = area.w, H = area.h;
  const at = (x: number, y: number) => area.tiles[y * W + x]!;
  layer(p, area, (g) => {
    g.fillStyle = p.tone(s.wash[0]);
    g.globalAlpha = s.wash[1];
    g.fillRect(0, 0, W * px, H * px);
    if (kind === "flooded") pools(p, g, area, s.cover);
    const n = kind === "flooded" ? 0 : Math.round((W * H * s.cover) / 16);
    for (let i = 0; i < n; i++) {
      const [c, a] = s.patches[i % s.patches.length]!, x = r() * W, y = r() * H, q = r.between(0.7, 2.3);
      const path = blob(p, x, y, q * 1.25, q * 0.85);
      const col = p.tone(c);
      if (!p.crisp) {
        const gr = g.createRadialGradient(x * px, y * px, 0, x * px, y * px, q * 1.4 * px);
        gr.addColorStop(0.35, col);
        gr.addColorStop(1, `${col}00`);
        g.fillStyle = gr;
      } else g.fillStyle = col;
      g.globalAlpha = a;
      g.fill(path);
    }
    if (kind === "burned") sparks(p, g, W, H);
    if (kind === "collapsed" || kind === "emptied") cracks(p, g, W, H, kind === "collapsed" ? 0.03 : 0.012);
  }, (x, y) => covered(at(x, y)));
  if (kind === "frozen" && origin) {
    layer(p, area, (g) => {
      g.fillStyle = p.tone("#a9d3e4");
      g.fillRect(0, 0, W * px, H * px);
      g.strokeStyle = "#ffffff";
      for (let i = 0; i < W * H * 0.25; i++) {
        const x = r() * W, y = r() * H, a = r() * 6.28, l = r.between(0.4, 1.6);
        g.globalAlpha = r.between(0.3, 0.8);
        g.lineWidth = r.between(0.02, 0.05) * px;
        g.beginPath();
        g.moveTo(x * px, y * px);
        g.lineTo((x + Math.cos(a) * l * 0.5 + 0.1) * px, (y + Math.sin(a) * l * 0.4) * px);
        g.lineTo((x + Math.cos(a) * l) * px, (y + Math.sin(a) * l) * px);
        g.stroke();
      }
    }, (x, y) => (origin.tiles[y * W + x] === Tile.Water && at(x, y) !== Tile.Water ? 1 : 0));
  }
  for (const f of flats) if (f.key.startsWith(`scar:${kind}:`)) art.paint(p.g, f.key, f.variant, f.x * px, f.y * px, px, f.flip);
}

function pools(p: Pen, out: G, area: Area, cover: number): void {
  const { px, r } = p, n = Math.round((area.w * area.h * cover) / 16);
  const [c, g] = makeCanvas(area.w * px, area.h * px);
  const list = Array.from({ length: n }, () => {
    const x = r() * area.w, y = r() * area.h, q = r.between(0.8, 2.3);
    return { x, y, q, path: blob(p, x, y, q * 1.25, q * 0.85, 0.14) };
  });
  g.lineJoin = "round";
  for (const [color, w] of [[p.t.family === "ink" ? p.t.dark : p.tone("#1f3138"), 0.22], [p.tone("#9cc4cd"), 0.1]] as const) {
    g.strokeStyle = color;
    g.lineWidth = w * px;
    for (const b of list) g.stroke(b.path);
  }
  g.fillStyle = p.tone("#3f7286");
  for (const b of list) g.fill(b.path);
  g.fillStyle = p.tone("#4c8598");
  for (const b of list) if (b.q > 1.4) g.fill(blob(p, b.x, b.y, b.q * 0.7, b.q * 0.4, 0.14));
  g.strokeStyle = p.tone("#cfe6ea");
  g.lineWidth = 0.04 * px;
  g.globalAlpha = 0.55;
  g.beginPath();
  for (const b of list) for (let i = 0; i < 2; i++) {
    const x = (b.x + r.between(-0.7, 0.2) * b.q) * px, y = (b.y + r.between(-0.45, 0.45) * b.q) * px;
    g.moveTo(x, y);
    g.lineTo(x + r.between(0.25, 0.6) * b.q * px, y);
  }
  g.stroke();
  out.globalAlpha = 0.88;
  out.drawImage(c, 0, 0);
}

function sparks(p: Pen, g: G, W: number, H: number): void {
  for (let i = 0; i < W * H * 0.05; i++) {
    const x = p.r() * W * p.px, y = p.r() * H * p.px, q = p.r.between(0.02, 0.055) * p.px;
    g.fillStyle = "#ff7a2e";
    g.globalAlpha = 0.22;
    g.beginPath();
    g.arc(x, y, q * 3.4, 0, 7);
    g.fill();
    g.fillStyle = "#ffb45a";
    g.globalAlpha = 0.95;
    g.beginPath();
    g.arc(x, y, q, 0, 7);
    g.fill();
  }
}

function cracks(p: Pen, g: G, W: number, H: number, share: number): void {
  g.strokeStyle = p.t.family === "storybook" ? "#3b342c" : p.t.dark;
  for (let i = 0; i < W * H * share; i++) {
    let x = p.r() * W, y = p.r() * H, a = p.r() * 6.28;
    g.globalAlpha = 0.6;
    g.lineWidth = p.r.between(0.03, 0.08) * p.px;
    g.beginPath();
    g.moveTo(x * p.px, y * p.px);
    for (let k = 0; k < 5; k++) {
      a += p.r.between(-0.8, 0.8);
      x += Math.cos(a) * 0.5;
      y += Math.sin(a) * 0.4;
      g.lineTo(x * p.px, y * p.px);
    }
    g.stroke();
  }
}

const CAP: { readonly [K in ScarKind]: { color: string; over: number; depth: number; body: [string, number] } } = {
  burned: { color: "#1a1512", over: 0.1, depth: 0.42, body: ["#1d1714", 0.5] },
  flooded: { color: "#3f7286", over: 0.12, depth: 0.16, body: ["#26343a", 0.38] },
  collapsed: { color: "#a3978a", over: 0.14, depth: 0.24, body: ["#8a7f70", 0.32] },
  frozen: { color: "#f4f9fc", over: 0.18, depth: 0.42, body: ["#a9c4d4", 0.42] },
  overgrown: { color: "#3f7a2a", over: 0.16, depth: 0.5, body: ["#2f5424", 0.34] },
  emptied: { color: "#7f7768", over: 0.05, depth: 0.2, body: ["#6b6559", 0.36] },
  rebuilt: { color: "#7dbb4a", over: 0.06, depth: 0.2, body: ["#e8cf9a", 0.1] },
  occupied: { color: "#3a2d24", over: 0.05, depth: 0.28, body: ["#33271f", 0.42] },
};

function side(p: Pen, area: Area, origin: Area | undefined, kind: ScarKind): void {
  const s = CAP[kind], { g, px } = p, W = area.w, H = area.h;
  const at = (x: number, y: number) => (x < 0 || y < 0 || x >= W || y >= H ? Tile.Solid : area.tiles[y * W + x]!);
  const solid = (x: number, y: number) => at(x, y) === Tile.Solid;
  const iced = (x: number, y: number) => kind === "frozen" && origin?.tiles[y * W + x] === Tile.Water && solid(x, y);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (!solid(x, y)) continue;
    const ice = iced(x, y);
    g.globalAlpha = ice ? 0.85 : s.body[1];
    g.fillStyle = p.tone(ice ? "#9fcde0" : s.body[0]);
    g.fillRect(x * px, y * px, px, px);
  }
  g.globalAlpha = 1;
  for (let y = 1; y < H; y++) for (let x = 0; x < W; x++) {
    if (!solid(x, y) || solid(x, y - 1) || at(x, y - 1) === Tile.Water) continue;
    let end = x;
    while (end + 1 < W && solid(end + 1, y) && !solid(end + 1, y - 1) && at(end + 1, y - 1) !== Tile.Water) end++;
    edge(p, kind, x, end + 1, y, s);
    x = end;
  }
  if (kind === "frozen" || kind === "overgrown") for (let y = 0; y < H - 1; y++) for (let x = 0; x < W; x++) if (solid(x, y) && at(x, y + 1) === Tile.Empty) hang(p, kind, x, y + 1);
  g.globalAlpha = 1;
}

function edge(p: Pen, kind: ScarKind, x0: number, x1: number, y: number, s: { color: string; over: number; depth: number }): void {
  const { g, px, r } = p, step = 0.25;
  const up: shapes.Pt[] = [], down: shapes.Pt[] = [];
  for (let x = x0; x <= x1 + 1e-6; x += step) {
    up.push([x * px, (y - s.over * r.between(kind === "frozen" ? 0.7 : 0.3, 1.1)) * px]);
    down.push([x * px, (y + s.depth * r.between(0.5, 1.15)) * px]);
  }
  const poly = [...up, ...down.reverse()];
  const path = new Path2D(p.crisp && p.t.family === "minimal" ? shapes.poly([up[0]!, up[up.length - 1]!, down[0]!, down[down.length - 1]!]) : shapes.smooth(poly, 0.25));
  g.fillStyle = p.tone(s.color);
  g.globalAlpha = kind === "flooded" ? 0.8 : 0.96;
  g.fill(path);
  if (p.t.family === "ink" || p.t.family === "storybook") {
    g.strokeStyle = p.t.dark;
    g.lineWidth = 0.05 * px;
    g.globalAlpha = kind === "burned" ? 0 : 0.65;
    g.stroke(path);
  }
  if (kind === "burned") for (let x = x0; x < x1; x += 0.6) if (r() < 0.4) {
    g.fillStyle = r() < 0.4 ? "#ff8a3a" : p.tone("#756b63");
    g.globalAlpha = 0.9;
    g.beginPath();
    g.ellipse((x + r()) * px, (y + r.between(0, 0.2)) * px, r.between(0.03, 0.09) * px, r.between(0.02, 0.05) * px, 0, 0, 7);
    g.fill();
  }
  if (kind === "collapsed" || kind === "emptied") for (let x = x0; x < x1; x += 0.5) if (r() < (kind === "collapsed" ? 0.6 : 0.25)) {
    const q = r.between(0.08, 0.24), cx = x + r() * 0.5;
    g.fillStyle = p.tone(r() < 0.5 ? "#857a6b" : "#b8ad9c");
    g.globalAlpha = 1;
    g.fill(new Path2D(shapes.poly([[(cx - q) * px, y * px], [(cx - q * 0.5) * px, (y - q) * px], [(cx + q * 0.6) * px, (y - q * 0.8) * px], [(cx + q) * px, y * px]])));
  }
}

function hang(p: Pen, kind: ScarKind, x: number, y: number): void {
  const { g, px, r } = p;
  for (let i = 0; i < 3; i++) {
    if (r() < 0.35) continue;
    const cx = x + (i + r()) / 3, l = r.between(0.2, kind === "frozen" ? 0.7 : 1.1);
    g.globalAlpha = 0.95;
    if (kind === "frozen") {
      g.fillStyle = p.tone("#d5ecf5");
      g.fill(new Path2D(shapes.poly([[(cx - 0.09) * px, y * px], [(cx + 0.09) * px, y * px], [cx * px, (y + l) * px]])));
      continue;
    }
    g.strokeStyle = g.fillStyle = p.tone("#3f7a2a");
    g.lineWidth = 0.05 * px;
    g.beginPath();
    g.moveTo(cx * px, y * px);
    g.quadraticCurveTo((cx + 0.12) * px, (y + l / 2) * px, cx * px, (y + l) * px);
    g.stroke();
    for (let k = 0.15; k < l; k += 0.2) {
      g.beginPath();
      g.ellipse((cx + (r() - 0.5) * 0.2) * px, (y + k) * px, 0.09 * px, 0.05 * px, r() * 3, 0, 7);
      g.fill();
    }
  }
}
