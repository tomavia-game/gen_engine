import { atLuma, blend, lift, lumaOf, seeded, sink, type Rand, type Tones } from "@gen/design";
import type { BiomeLook, CapKind, Surface } from "../assets/biomes";
import { css } from "./look";
import { fade, grainTile } from "./paint";

export const R = 80;
export const PAD = 24;
export const CELL = R + PAD * 2;
export const PHASE = 6;
const B = 3;

export const N = 1, NE = 2, E = 4, SE = 8, S = 16, SW = 32, W = 64, NW = 128;

type G = CanvasRenderingContext2D;
type P = [number, number];

export interface CellKit {
  t: Tones;
  look: BiomeLook;
  mass: HTMLCanvasElement;
  wood: HTMLCanvasElement;
  brick: HTMLCanvasElement;
  base: string;
  hard: boolean;
  round: number;
  rough: number;
}

const TAU = Math.PI * 2;
const HARD: ReadonlySet<Surface> = new Set(["brick", "metal", "tiles", "wood"]);

export const isHard = (s: Surface): boolean => HARD.has(s);

const wave = (s: number, k: number): number => Math.sin((TAU * s) / PHASE + k) * 0.5 + Math.sin((TAU * 3 * s) / PHASE + k * 2.3) * 0.3 + Math.sin((TAU * 7 * s) / PHASE + k * 5.1) * 0.2;

interface Edge {
  pts: P[];
  nx: number;
  ny: number;
}

export interface CellShape {
  outline: P[];
  edges: Edge[];
  notches: P[];
}

export function cellShape(mask: number, px: number, py: number, k: CellKit): CellShape {
  const air = { n: !(mask & N), e: !(mask & E), s: !(mask & S), w: !(mask & W) };
  const rad = k.round * R, amp = k.rough * R;
  const outline: P[] = [];
  const edges: Edge[] = [];
  const sides: [boolean, boolean, boolean, number, number, (a: number, d: number) => P, number, number][] = [
    [air.n, air.w, air.e, px, 1, (a, d) => [a, d], 0, -1],
    [air.e, air.n, air.s, py, 2, (a, d) => [R - d, a], 1, 0],
    [air.s, air.e, air.w, px, 3, (a, d) => [R - a, R - d], 0, 1],
    [air.w, air.s, air.n, py, 4, (a, d) => [d, R - a], -1, 0],
  ];
  sides.forEach(([open, before, after, phase, seed, at, nx, ny], side) => {
    if (!open) {
      if (!before) outline.push(at(-B, -B));
      return;
    }
    const cornerIn = side === 0 ? mask & NW : side === 1 ? mask & NE : side === 2 ? mask & SE : mask & SW;
    const cornerOut = side === 0 ? mask & NE : side === 1 ? mask & SE : side === 2 ? mask & SW : mask & NW;
    const pts: P[] = [];
    const along = side < 2 ? (a: number) => phase + a / R : (a: number) => phase + 1 - a / R;
    const from = before ? rad : -B, to = after ? R - rad : R + B;
    if (before && rad > 0) for (let q = 0; q < 4; q++) {
      const an = Math.PI / 4 + (q / 4) * (Math.PI / 4);
      pts.push(at(rad - Math.cos(an) * rad, rad - Math.sin(an) * rad));
    }
    for (let i = 0; i <= 10; i++) {
      const a = from + ((to - from) * i) / 10;
      const tail = Math.min(1, before ? 1 : cornerIn ? Math.max(0, a) / (R * 0.3) : 1) * Math.min(1, after ? 1 : cornerOut ? Math.max(0, R - a) / (R * 0.3) : 1);
      pts.push(at(a, Math.max(-1.5, (0.4 + wave(along(a), seed) * 0.9) * amp * tail)));
    }
    if (after && rad > 0) for (let q = 1; q <= 4; q++) {
      const an = Math.PI / 2 - (q / 4) * (Math.PI / 4);
      pts.push(at(R - rad + Math.cos(an) * rad, rad - Math.sin(an) * rad));
    }
    outline.push(...pts);
    edges.push({ pts, nx, ny });
  });
  const notches: P[] = [];
  if (!air.n && !air.w && !(mask & NW)) notches.push([0, 0]);
  if (!air.n && !air.e && !(mask & NE)) notches.push([R, 0]);
  if (!air.s && !air.e && !(mask & SE)) notches.push([R, R]);
  if (!air.s && !air.w && !(mask & SW)) notches.push([0, R]);
  return { outline, edges, notches };
}

const trace = (g: G, pts: readonly P[], close = false): void => {
  g.beginPath();
  pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  if (close) g.closePath();
};

function band(g: G, edges: readonly Edge[], w: number, color: string, a: number): void {
  g.lineJoin = "round";
  g.lineCap = "round";
  g.strokeStyle = color;
  g.lineWidth = w;
  g.globalAlpha = a;
  for (const e of edges) {
    trace(g, e.pts);
    g.stroke();
  }
  g.globalAlpha = 1;
}

function soft(g: G, edges: readonly Edge[], w: number, color: string, a: number): void {
  for (let i = 1; i <= 4; i++) band(g, edges, (w * 2 * i) / 4, color, a / 3);
}

function lay(g: G, tex: HTMLCanvasElement, px: number, py: number): void {
  const S4 = PHASE * R;
  for (let y = py ? 0 : -1; y <= (py === PHASE - 1 ? 1 : 0); y++) for (let x = px ? 0 : -1; x <= (px === PHASE - 1 ? 1 : 0); x++) g.drawImage(tex, x * S4 - px * R, y * S4 - py * R);
}

export function paintSolid(g: G, mask: number, px: number, py: number, k: CellKit, cap: CapKind): void {
  const { t } = k;
  const shape = cellShape(mask, px, py, k);
  const lit = shape.edges.filter((e) => e.ny < 0), side = shape.edges.filter((e) => e.nx > 0), dim = shape.edges.filter((e) => e.nx < 0 || e.ny > 0);
  const line = t.family === "minimal" ? 0 : (t.family === "ink" ? 2.2 + t.line * 2.4 : 1.2 + t.line * 1.8);
  if (line > 0) band(g, shape.edges, line * 2, t.dark, 1);
  g.save();
  trace(g, shape.outline, true);
  g.clip();
  lay(g, k.mass, px, py);
  if (t.family === "grit") {
    soft(g, dim, R * 0.3, t.dark, 0.5);
    soft(g, side, R * 0.14, blend(k.base, t.key, 0.5), 0.22);
    band(g, side, 3.4, blend(k.base, t.key, 0.62), 0.75);
    soft(g, lit, R * 0.2, blend(k.base, t.key, 0.55), 0.3);
    band(g, lit, 5, blend(k.base, t.key, 0.72), 0.9);
  } else if (t.family === "ink") {
    soft(g, dim, R * 0.4, t.dark, 1);
    band(g, dim, R * 0.2, t.dark, 1);
    hatchUnder(g, lit, t.dark);
    band(g, lit, 9, blend(k.base, t.light, 0.78), 1);
    band(g, side, 5, blend(k.base, t.light, 0.6), 1);
  }
  if (t.family !== "minimal") for (const [x, y] of shape.notches) {
    g.fillStyle = t.family === "grit" ? fade(t.dark, 0.35) : t.dark;
    g.beginPath();
    g.arc(x, y, R * (y === 0 ? 0.06 : 0.14), 0, TAU);
    g.fill();
  }
  g.restore();
  if (!(mask & N)) paintCap(g, mask, px, py, k, cap, shape.edges.find((e) => e.ny < 0)!.pts);
}

function hatchUnder(g: G, edges: readonly Edge[], color: string): void {
  g.strokeStyle = color;
  g.lineWidth = 3;
  for (const e of edges) for (let i = 0; i < 10; i++) {
    const x = i * 8 + 3, y = e.pts[Math.min(e.pts.length - 1, i + 1)]![1] + 16, h = 15 + ((i * 5) % 7) * 5;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x - h * 0.42, y + h);
    g.stroke();
  }
}

function capDepth(kind: CapKind, s: number): number {
  const w = wave(s, 9);
  switch (kind) {
    case "snow": case "frosting": return 0.24 + w * 0.1;
    case "grass": case "moss": case "leaves": return 0.13 + w * 0.07;
    case "sand": return 0.15 + w * 0.05;
    case "crust": case "rock": return 0.1 + w * 0.04;
    case "metal": return 0.15;
    default: return 0;
  }
}

function paintCap(g: G, mask: number, px: number, py: number, k: CellKit, kind: CapKind, top: readonly P[]): void {
  const { t, look } = k;
  if (kind === "none") return;
  const r = seeded(`cap${px}${kind}`);
  const base = css(look.cap);
  const f = t.family;
  const col = f === "ink" ? (kind === "snow" ? t.light : blend(base, t.dark, 0.18)) : f === "minimal" ? blend(base, blend(t.ground, t.light, 0.55), 0.55) : base;
  const bottom: P[] = [];
  const n = 12;
  const x0 = top[0]![0], x1 = top[top.length - 1]![0];
  const last = Math.max(...top.map((p) => p[1]));
  for (let i = n; i >= 0; i--) {
    const x = x0 + ((x1 - x0) * i) / n;
    let d = capDepth(kind, px + x / R) * R;
    if (f === "minimal") d = R * 0.12;
    const near = Math.min(!(mask & W) ? (x - x0) / (R * 0.25) : 1, !(mask & E) ? (x1 - x) / (R * 0.25) : 1);
    bottom.push([x, Math.min(R * 0.5, d * (0.35 + 0.65 * Math.min(1, Math.max(0, near)))) + Math.min(last, 3)]);
  }
  const puff = kind === "snow" || kind === "frosting" ? 5 : kind === "metal" ? 0 : 1.5;
  const body: P[] = [...top.map(([x, y]): P => [x, y - puff]), ...bottom];
  const line = f === "ink" ? 2.2 + t.line * 2.4 : f === "grit" ? 1 + t.line * 1.4 : 0;
  const ends = (mask & W ? 0 : 1) + (mask & E ? 0 : 1);
  if (line) {
    g.save();
    if (ends < 2) {
      g.beginPath();
      g.rect(mask & W ? -B : -PAD, -PAD, R + (mask & W ? B : PAD) + (mask & E ? B : PAD), CELL);
      g.clip();
    }
    trace(g, body, true);
    g.lineWidth = line * 2;
    g.lineJoin = "round";
    g.strokeStyle = t.dark;
    g.stroke();
    g.restore();
  }
  if (kind === "grass" || kind === "moss" || kind === "leaves") blades(g, r, k, col, top, f === "minimal" ? 0 : kind === "moss" ? 5 : 9, kind === "moss" ? 7 : 15);
  trace(g, body, true);
  g.fillStyle = col;
  g.fill();
  g.save();
  trace(g, body, true);
  g.clip();
  const hi = f === "ink" ? (kind === "snow" ? "#ffffff" : blend(col, t.light, 0.7)) : f === "grit" ? blend(col, t.key, 0.55) : lift(blend(col, t.light, 0.4), 0.05);
  if (f !== "minimal") {
    trace(g, bottom);
    g.strokeStyle = f === "ink" ? t.dark : sink(col, 0.45);
    g.lineWidth = f === "ink" ? 8 : 10;
    g.globalAlpha = f === "ink" ? 1 : 0.55;
    g.stroke();
    g.globalAlpha = 1;
  }
  trace(g, top.map(([x, y]): P => [x, y - puff]));
  g.strokeStyle = hi;
  g.lineWidth = f === "minimal" ? 0 : f === "ink" ? 7 : 6;
  g.globalAlpha = f === "grit" ? 0.85 : 1;
  if (f !== "minimal") g.stroke();
  g.globalAlpha = 1;
  if (f === "grit") {
    g.globalAlpha = 0.2 + t.grain * 0.3;
    g.fillStyle = g.createPattern(grainTile("speck"), "repeat")!;
    g.fillRect(-PAD, -PAD, CELL, CELL);
    g.globalAlpha = 1;
  }
  if (kind === "metal" && f !== "minimal") {
    g.fillStyle = f === "ink" ? t.dark : sink(col, 0.5);
    for (let x = 10; x < R; x += 20) g.fillRect(x, R * 0.06, 3, 3);
    g.fillRect(((px * 37) % 60) + 8, 0, 2, R * 0.15);
  }
  g.restore();
  if (kind === "leaves" && f !== "minimal") for (let i = 0; i < 4; i++) {
    const x = r() * R;
    g.fillStyle = r() < 0.5 ? t.accent : blend(col, t.light, 0.35);
    g.beginPath();
    g.ellipse(x, -1 + r() * 7, 5, 2.4, r() * 3, 0, TAU);
    g.fill();
  }
  if (!k.hard && f === "grit" && r() < 0.35) {
    const x = 14 + r() * (R - 28), s = 4 + r() * 6;
    g.fillStyle = sink(css(look.rock), 0.2);
    g.beginPath();
    g.moveTo(x - s, 1);
    g.lineTo(x - s * 0.5, -s * 0.8);
    g.lineTo(x + s * 0.4, -s);
    g.lineTo(x + s, 1);
    g.fill();
    g.fillStyle = blend(css(look.rock), t.key, 0.4);
    g.beginPath();
    g.moveTo(x - s * 0.5, -s * 0.8);
    g.lineTo(x + s * 0.4, -s);
    g.lineTo(x + s * 0.7, -s * 0.3);
    g.lineTo(x, -s * 0.4);
    g.fill();
  }
}

function blades(g: G, r: Rand, k: CellKit, col: string, top: readonly P[], n: number, h: number): void {
  const f = k.t.family;
  const x0 = top[0]![0] + 3, x1 = top[top.length - 1]![0] - 3;
  for (let i = 0; i < n; i++) {
    const x = x0 + ((i + r()) / n) * (x1 - x0), hh = h * (0.5 + r() * 0.8), lean = (r() - 0.4) * 10, w = f === "ink" ? 3 : 2.1;
    g.fillStyle = f === "ink" ? k.t.dark : r() < 0.4 ? blend(col, k.t.key, 0.4) : sink(col, 0.2 + r() * 0.25);
    g.beginPath();
    g.moveTo(x - w, 5);
    g.quadraticCurveTo(x - w * 0.3, -hh * 0.5, x + lean, -hh);
    g.quadraticCurveTo(x + w * 0.9, -hh * 0.4, x + w, 5);
    g.fill();
  }
}

export function paintPlatform(g: G, left: boolean, right: boolean, px: number, k: CellKit): void {
  const { t, look } = k;
  const metal = k.hard && k.look.groundStyle !== "brick" && k.look.groundStyle !== "wood" && k.look.groundStyle !== "tiles";
  const col = metal ? css(look.cap) : css(look.wood);
  const f = t.family, H = f === "minimal" ? R * 0.2 : R * 0.23;
  const x0 = left ? 3 : -B, x1 = right ? R - 3 : R + B;
  const line = f === "minimal" ? 0 : f === "ink" ? 2.2 + t.line * 2 : 1.2 + t.line * 1.6;
  const brace = (x: number, dir: number) => {
    g.beginPath();
    g.moveTo(x, H - 1);
    g.lineTo(x + dir * 22, H - 1);
    g.lineTo(x, H + 22);
    g.closePath();
    if (line) {
      g.strokeStyle = t.dark;
      g.lineWidth = line * 2;
      g.stroke();
    }
    g.fillStyle = f === "ink" ? t.dark : sink(col, 0.4);
    g.fill();
  };
  if (f !== "minimal") {
    if (left) brace(9, 1);
    if (right) brace(R - 9, -1);
  }
  if (line) {
    g.fillStyle = t.dark;
    g.fillRect(x0 - (left ? line : 0), -line, x1 - x0 + (left ? line : 0) + (right ? line : 0), H + line * 2);
  }
  if (f === "minimal") {
    const r = H / 2;
    g.beginPath();
    g.roundRect(x0, 0, x1 - x0, H, [left ? r : 0, right ? r : 0, right ? r : 0, left ? r : 0]);
    g.fillStyle = blend(col, t.light, 0.35);
    g.fill();
    return;
  }
  g.fillStyle = col;
  g.fillRect(x0, 0, x1 - x0, H);
  if (metal) {
    g.fillStyle = f === "ink" ? t.dark : sink(col, 0.55);
    for (let x = 8; x < R; x += 16) g.fillRect(x, H * 0.44, 9, H * 0.32);
  } else {
    g.save();
    g.beginPath();
    g.rect(x0, 0, x1 - x0, H);
    g.clip();
    g.drawImage(k.wood, -px * R, -(px % 2) * R);
    g.fillStyle = f === "ink" ? t.dark : sink(col, 0.6);
    g.fillRect(((px * 29) % 50) + 14, 0, 2.4, H);
    g.restore();
  }
  g.fillStyle = f === "ink" ? blend(col, t.light, 0.8) : fade(blend(col, t.key, 0.7), 0.85);
  g.fillRect(x0, 0, x1 - x0, f === "ink" ? 4 : 2.6);
  g.fillStyle = f === "ink" ? t.dark : fade(t.dark, 0.45);
  g.fillRect(x0, H * (f === "ink" ? 0.72 : 0.78), x1 - x0, H * (f === "ink" ? 0.28 : 0.22));
}

export function paintLadder(g: G, top: boolean, k: CellKit): void {
  const { t, look } = k;
  const metal = isHard(look.groundStyle) && look.groundStyle !== "wood";
  const f = t.family;
  const col = f === "minimal" ? blend(css(look.wood), t.light, 0.4) : metal ? css(look.cap) : css(look.wood);
  const line = f === "minimal" ? 0 : f === "ink" ? 2 + t.line * 1.6 : 1 + t.line;
  const y0 = top ? -16 : 0;
  const bar = (x: number, y: number, w: number, h: number, c: string) => {
    if (line) {
      g.fillStyle = t.dark;
      g.fillRect(x - line, y - (h > w ? 0 : line), w + line * 2, h + (h > w ? 0 : line * 2));
    }
    g.fillStyle = c;
    g.fillRect(x, y, w, h);
    if (f !== "minimal") {
      g.fillStyle = f === "ink" ? blend(c, t.light, 0.7) : fade(blend(c, t.key, 0.7), 0.7);
      if (h > w) g.fillRect(x + w - 2, y, 2, h);
      else g.fillRect(x, y, w, 2);
    }
  };
  for (let i = 0; i < 3; i++) bar(R * 0.24, 8 + i * (R / 3), R * 0.52, 5.5, f === "minimal" ? col : sink(col, 0.12));
  bar(R * 0.18, y0, 7, R - y0, col);
  bar(R * 0.73, y0, 7, R - y0, col);
}

export function paintSpikes(g: G, dir: number, px: number, py: number, k: CellKit): void {
  const { t, look } = k;
  const f = t.family, kind = look.hazard;
  const r = seeded(`sp${px}${py}${dir}`);
  g.save();
  g.translate(R / 2, R / 2);
  g.rotate((dir * Math.PI) / 2);
  g.translate(-R / 2, -R / 2);
  const thorn = kind === "thorns", ice = kind === "ice";
  const col = f === "minimal" ? t.accent : ice ? blend("#cfe4ee", t.light, 0.3) : thorn ? sink(css(look.foliage), 0.25) : f === "ink" ? "#b9bcc4" : "#8f8d89";
  const line = f === "minimal" ? 0 : f === "ink" ? 2.2 + t.line * 1.8 : 1.2 + t.line * 1.4;
  const n = f === "minimal" ? 3 : thorn ? 6 : 4;
  const tris: P[][] = [];
  for (let i = 0; i < n; i++) {
    const a = ((i + 0.5) / n) * R, w = (R / n) * (thorn ? 0.36 : f === "minimal" ? 0.5 : 0.4), h = R * (f === "minimal" ? 0.5 : thorn ? 0.35 + r() * 0.42 : 0.6 + (r() - 0.5) * 0.2);
    tris.push([[a - w, R + 2], [a + (thorn ? (r() - 0.5) * 22 : 0), R - h], [a + w, R + 2]]);
  }
  if (line) for (const q of tris) {
    trace(g, q, true);
    g.strokeStyle = t.dark;
    g.lineJoin = "round";
    g.lineWidth = line * 2;
    g.stroke();
  }
  for (const q of tris) {
    trace(g, q, true);
    g.fillStyle = f === "grit" && !thorn && !ice ? sink(col, 0.12) : col;
    g.fill();
    if (f === "minimal") continue;
    trace(g, [q[0]!, q[1]!, [(q[0]![0] + q[2]![0]) / 2 - 1, R + 2]], true);
    g.fillStyle = f === "ink" ? t.dark : fade(t.dark, 0.5);
    g.fill();
    if (f === "grit" && !thorn) {
      const [x, y] = q[1]!;
      g.fillStyle = fade(ice ? "#ffffff" : t.accent, ice ? 0.5 : 0.55);
      trace(g, [[x - 2.6, y + 15], [x, y], [x + 2.6, y + 15]], true);
      g.fill();
    }
  }
  if (!thorn && !ice && f !== "minimal") {
    g.fillStyle = t.dark;
    g.fillRect(-1, R - 6, R + 2, 8);
    g.fillStyle = blend(t.dark, t.light, 0.25);
    g.fillRect(-1, R - 6, R + 2, 1.6);
  }
  g.restore();
}

export function paintBreakable(g: G, px: number, py: number, k: CellKit): void {
  const { t } = k;
  const f = t.family, p = 2;
  const col = blend(k.base, t.light, f === "minimal" ? 0.28 : 0.18);
  const r = seeded(`br${px}${py}`);
  if (f !== "minimal") {
    g.fillStyle = t.dark;
    g.fillRect(p - 2, p - 2, R - p * 2 + 4, R - p * 2 + 4);
  }
  g.save();
  g.beginPath();
  g.roundRect(p, p, R - p * 2, R - p * 2, f === "minimal" ? 12 : 3);
  g.clip();
  if (f === "minimal") {
    g.fillStyle = col;
    g.fillRect(0, 0, R, R);
    g.fillStyle = blend(col, t.dark, 0.14);
    for (let i = 0; i < 3; i++) g.fillRect(R * 0.3 + i * R * 0.2 - 4, R * 0.5 - 4, 8, 8);
  } else {
    lay(g, k.brick, px, py);
    g.fillStyle = fade(blend(col, t.key, 0.6), 0.9);
    g.fillRect(0, 0, R, f === "ink" ? 6 : 4);
    g.fillRect(R - 5, 0, 5, R);
    g.fillStyle = fade(t.dark, f === "ink" ? 1 : 0.45);
    g.fillRect(0, R - 9, R, 9);
    g.fillRect(0, 0, 6, R);
    g.strokeStyle = t.dark;
    g.lineWidth = f === "ink" ? 4.5 : 3;
    g.lineJoin = "round";
    for (const s of [0, 1]) {
      let x = R * (0.35 + r() * 0.3), y = s ? R : 0;
      g.beginPath();
      g.moveTo(x, y);
      for (let i = 0; i < 4; i++) {
        x += (r() - 0.5) * 30;
        y += (s ? -1 : 1) * R * 0.14;
        g.lineTo(x, y);
      }
      g.stroke();
    }
  }
  g.restore();
}

export const massColor = (t: Tones, look: BiomeLook): string => {
  const c = css(look.ground);
  return t.family === "ink" ? blend(c, t.dark, 0.2) : t.family === "minimal" ? atLuma(blend(t.ground, atLuma(c, lumaOf(t.ground)), 0.18), Math.max(0.16, Math.min(0.3, lumaOf(t.ground) * 0.62))) : c;
};
