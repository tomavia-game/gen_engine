import { Phase, Tile, type PowerId, type SubstanceId } from "@gen/spec";
import { blend, lift, seeded, sink, type Tones } from "@gen/design";
import { makeCanvas } from "../assets/procedural";
import { fade, grainTile } from "../drawn/paint";
import type { PowerTone } from "./tone";

type G = CanvasRenderingContext2D;

export const CELL_PX = 80;
export const CELL_PAD = 8;

export function glyph(g: G, power: PowerId, substance: SubstanceId | undefined, x: number, y: number, r: number, color: string, w: number): void {
  g.save();
  g.translate(x, y);
  g.scale(r, r);
  g.strokeStyle = g.fillStyle = color;
  g.lineWidth = w / r;
  g.lineCap = g.lineJoin = "round";
  const line = (...p: number[]) => {
    g.beginPath();
    for (let i = 0; i < p.length; i += 2) g.lineTo(p[i]!, p[i + 1]!);
    g.stroke();
  };
  const ring = (rr: number, a0 = 0, a1 = Math.PI * 2, cx = 0, cy = 0) => {
    g.beginPath();
    g.arc(cx, cy, rr, a0, a1);
    g.stroke();
  };
  switch (power) {
    case "gravity_flip":
      line(-0.62, -0.32, 0, -0.95, 0.62, -0.32);
      line(-0.62, 0.32, 0, 0.95, 0.62, 0.32);
      line(-0.8, 0, 0.8, 0);
      break;
    case "time_stop":
      ring(0.86);
      line(0, -0.5, 0, 0, 0.42, 0.24);
      for (let i = 0; i < 4; i++) line(Math.cos((i * Math.PI) / 2) * 0.86, Math.sin((i * Math.PI) / 2) * 0.86, Math.cos((i * Math.PI) / 2) * 1.12, Math.sin((i * Math.PI) / 2) * 1.12);
      break;
    case "recall":
      ring(0.78, -Math.PI * 0.62, Math.PI * 0.92);
      line(-0.72, -0.98, -0.3, -0.72, -0.62, -0.32);
      g.beginPath();
      g.arc(0, 0, 0.17, 0, Math.PI * 2);
      g.fill();
      break;
    case "world_swap":
      g.strokeRect(-0.9, -0.9, 1.15, 1.15);
      g.globalAlpha *= 0.55;
      g.fillRect(-0.25, -0.25, 1.15, 1.15);
      g.globalAlpha /= 0.55;
      g.strokeRect(-0.25, -0.25, 1.15, 1.15);
      break;
    case "size_shift":
      g.fillRect(-0.3, -0.1, 0.6, 0.6);
      for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) line(a * 0.45, b * 0.95, a * 0.95, b * 0.95, a * 0.95, b * 0.45);
      break;
    default:
      substanceMark(g, substance ?? "water", line, ring);
  }
  g.restore();
}

function substanceMark(g: G, s: SubstanceId, line: (...p: number[]) => void, ring: (r: number, a0?: number, a1?: number, cx?: number, cy?: number) => void): void {
  if (s === "charge") return line(0.25, -1, -0.4, 0.08, 0.36, -0.06, -0.24, 1);
  if (s === "cold") {
    for (let i = 0; i < 3; i++) {
      const a = (i * Math.PI) / 3, c = Math.cos(a), q = Math.sin(a);
      line(-c, -q, c, q);
    }
    return ring(0.42);
  }
  if (s === "smoke") {
    ring(0.4, Math.PI * 0.8, Math.PI * 1.95, -0.38, 0.12);
    ring(0.52, Math.PI * 1.1, Math.PI * 2.1, 0.22, -0.14);
    return line(-0.75, 0.45, 0.8, 0.45);
  }
  g.beginPath();
  if (s === "fire") {
    g.moveTo(0, -1);
    g.bezierCurveTo(0.2, -0.45, 0.8, -0.2, 0.72, 0.36);
    g.bezierCurveTo(0.66, 0.78, 0.34, 1, 0, 1);
    g.bezierCurveTo(-0.34, 1, -0.68, 0.76, -0.7, 0.34);
    g.bezierCurveTo(-0.7, 0, -0.42, -0.14, -0.34, -0.46);
    g.bezierCurveTo(-0.12, -0.3, 0, -0.6, 0, -1);
  } else {
    g.moveTo(0, -1);
    g.bezierCurveTo(0.3, -0.45, 0.72, -0.08, 0.72, 0.34);
    g.arc(0, 0.32, 0.7, 0, Math.PI);
    g.bezierCurveTo(-0.72, -0.08, -0.3, -0.45, 0, -1);
  }
  g.stroke();
  if (s === "oil" || s === "fire") {
    g.beginPath();
    g.arc(0, 0.42, 0.3, 0, Math.PI * 2);
    g.fill();
  }
}

export const N4 = 1, E4 = 2, S4 = 4, W4 = 8;

interface Skin {
  body: string;
  low: string;
  edge: string;
  mark: string;
}

export function phaseSkin(t: Tones, tone: PowerTone, phase: number): Skin {
  const c = phase === Phase.Second ? tone.other : tone.main;
  const deep = t.family === "ink" ? 0.8 : t.family === "minimal" ? 0.18 : t.family === "grit" ? 0.66 : 0.46;
  const body = blend(c, t.dark, deep);
  return { body, low: sink(body, 0.34), edge: t.family === "minimal" ? lift(c, 0.25) : blend(c, t.light, 0.3), mark: blend(body, c, 0.6) };
}

const outer = (mask: number, w: number, h: number): [number, number, number, number][] => [
  ...(mask & N4 ? [] : [[0, 0, w, 0] as [number, number, number, number]]),
  ...(mask & E4 ? [] : [[w, 0, w, h] as [number, number, number, number]]),
  ...(mask & S4 ? [] : [[w, h, 0, h] as [number, number, number, number]]),
  ...(mask & W4 ? [] : [[0, h, 0, 0] as [number, number, number, number]]),
];

function strokeEdges(g: G, list: [number, number, number, number][], color: string, w: number, dash: number[] = []): void {
  g.strokeStyle = color;
  g.lineWidth = w;
  g.lineCap = dash.length ? "butt" : "square";
  g.setLineDash(dash);
  for (const [x0, y0, x1, y1] of list) {
    g.beginPath();
    g.moveTo(x0, y0);
    g.lineTo(x1, y1);
    g.stroke();
  }
  g.setLineDash([]);
}

export interface BlockAsk {
  tile: number;
  mask: number;
  phase: number;
  ghost: boolean;
  h?: number;
}

export function blockArt(t: Tones, tone: PowerTone, a: BlockAsk): HTMLCanvasElement {
  const R = CELL_PX, H = Math.round(R * (a.h ?? 1));
  const [c, g] = makeCanvas(R + CELL_PAD * 2, H + CELL_PAD * 2);
  g.translate(CELL_PAD, CELL_PAD);
  const s = phaseSkin(t, tone, a.phase), f = t.family;
  const lines = f === "ink" ? 6 : f === "minimal" ? 5 : 4;
  if (a.tile === Tile.Hazard) return spikesInto(c, g, s, t, a.ghost, R, H);
  if (a.tile === Tile.Pit || a.tile === Tile.Water) return pitInto(c, g, s, t, a, R);
  const hh = a.tile === Tile.OneWay ? R * 0.3 : H;
  const edges = outer(a.tile === Tile.OneWay ? a.mask & (E4 | W4) : a.mask, R, hh);
  if (a.ghost) {
    g.fillStyle = fade(s.edge, f === "minimal" ? 0.16 : 0.1);
    g.fillRect(0, 0, R, hh);
    stripes(g, R, hh, fade(s.edge, 0.16), a.phase, f === "ink" ? 5 : 3);
    strokeEdges(g, edges, fade(s.edge, 0.62), lines * 0.8, [R / 8, R / 8]);
    return c;
  }
  g.save();
  g.beginPath();
  g.rect(a.mask & W4 ? -1 : 0, a.mask & N4 ? -1 : 0, R + (a.mask & E4 ? 1 : 0) + (a.mask & W4 ? 1 : 0), hh + (a.mask & S4 ? 1 : 0) + (a.mask & N4 ? 1 : 0));
  g.clip();
  g.fillStyle = s.body;
  g.fillRect(-1, -1, R + 2, hh + 2);
  if (f !== "minimal") stripes(g, R, hh, fade(s.mark, f === "ink" ? 0.9 : 0.5), a.phase, f === "ink" ? 4 : 7);
  if (!(a.mask & S4) || !(a.mask & W4)) {
    const gr = g.createLinearGradient(0, 0, 0, hh);
    gr.addColorStop(0.3, fade(s.low, 0));
    gr.addColorStop(1, fade(s.low, a.mask & S4 ? 0 : f === "minimal" ? 0.5 : 0.85));
    g.fillStyle = gr;
    g.fillRect(-1, -1, R + 2, hh + 2);
  }
  if (f === "grit" || f === "storybook") {
    g.globalAlpha = f === "grit" ? 0.5 : 0.25;
    g.fillStyle = g.createPattern(grainTile(f === "grit" ? "scuff" : "speck"), "repeat")!;
    g.fillRect(-1, -1, R + 2, hh + 2);
    g.globalAlpha = 1;
  }
  g.restore();
  const inset = edges.map(([x0, y0, x1, y1]) => {
    const k = lines / 2, nx = Math.sign(y1 - y0), ny = -Math.sign(x1 - x0);
    return [x0 - nx * k, y0 - ny * k, x1 - nx * k, y1 - ny * k] as [number, number, number, number];
  });
  if (f !== "minimal") strokeEdges(g, edges, t.dark, lines + 3);
  strokeEdges(g, inset, s.edge, lines);
  return c;
}

function stripes(g: G, w: number, h: number, color: string, phase: number, lw: number): void {
  g.save();
  g.beginPath();
  g.rect(0, 0, w, h);
  g.clip();
  g.strokeStyle = color;
  g.lineWidth = lw;
  const d = phase === Phase.Second ? -1 : 1;
  for (let k = -h; k < w + h; k += CELL_PX / 4) {
    g.beginPath();
    g.moveTo(d > 0 ? k : k + h, 0);
    g.lineTo(d > 0 ? k + h : k, h);
    g.stroke();
  }
  g.restore();
}

function pitInto(c: HTMLCanvasElement, g: G, s: Skin, t: Tones, a: BlockAsk, R: number): HTMLCanvasElement {
  const edges = outer(a.mask, R, R);
  if (a.ghost) {
    stripes(g, R, R, fade(s.edge, 0.2), a.phase, 3);
    strokeEdges(g, edges, fade(s.edge, 0.7), 5, [R / 8, R / 8]);
    return c;
  }
  g.fillStyle = sink(t.dark, 0.6);
  g.fillRect(-0.5, -0.5, R + 1, R + 1);
  if (!(a.mask & N4)) {
    const gr = g.createLinearGradient(0, 0, 0, R * 0.55);
    gr.addColorStop(0, s.mark);
    gr.addColorStop(1, fade(s.low, 0));
    g.fillStyle = gr;
    g.fillRect(-0.5, 0, R + 1, R * 0.55);
  }
  strokeEdges(g, edges, s.edge, 5);
  return c;
}

function spikesInto(c: HTMLCanvasElement, g: G, s: Skin, t: Tones, ghost: boolean, R: number, H: number): HTMLCanvasElement {
  for (let i = 0; i < 4; i++) {
    const x = (i * R) / 4, w = R / 4, top = H * (i % 2 ? 0.34 : 0.22);
    g.beginPath();
    g.moveTo(x, H);
    g.lineTo(x + w / 2, top);
    g.lineTo(x + w, H);
    g.closePath();
    if (ghost) {
      g.strokeStyle = fade(s.edge, 0.55);
      g.lineWidth = 3;
      g.setLineDash([9, 8]);
      g.stroke();
    } else {
      g.fillStyle = s.body;
      g.fill();
      g.strokeStyle = t.family === "minimal" ? s.edge : t.dark;
      g.lineWidth = 3;
      g.stroke();
      g.fillStyle = s.edge;
      g.beginPath();
      g.moveTo(x + w / 2, top);
      g.lineTo(x + w * 0.74, H * 0.62);
      g.lineTo(x + w / 2, H * 0.62);
      g.fill();
    }
  }
  return c;
}

export type SpanLook = "on" | "tell" | "spawn" | "off";

export function spanArt(t: Tones, tone: PowerTone, w: number, h: number, look: SpanLook): HTMLCanvasElement {
  const R = 64, W = Math.round(w * R), H = Math.round(h * R);
  const [c, g] = makeCanvas(W, H);
  const f = t.family, s = phaseSkin(t, tone, Phase.First);
  const here = look === "on" || look === "tell";
  const plate = f === "minimal" ? tone.main : blend(tone.main, blend(t.ground, t.light, 0.25), 0.5);
  const r = f === "minimal" ? 12 : 3, m = 3;
  const box = () => {
    g.beginPath();
    g.roundRect(m, m, W - m * 2, H - m * 2, r);
  };
  if (!here) {
    g.fillStyle = fade(tone.main, look === "spawn" ? 0.3 : 0.07);
    box();
    g.fill();
    g.setLineDash([12, 10]);
    g.strokeStyle = fade(look === "spawn" ? tone.light : tone.main, look === "spawn" ? 0.95 : 0.42);
    g.lineWidth = look === "spawn" ? 5 : 3;
    box();
    g.stroke();
    return c;
  }
  g.fillStyle = plate;
  box();
  g.fill();
  g.save();
  box();
  g.clip();
  const n = Math.max(2, Math.round((W >= H ? W : H) / 32));
  for (let i = 1; i < n; i++) {
    g.fillStyle = fade(t.dark, f === "minimal" ? 0.14 : 0.45);
    if (W >= H) g.fillRect((i * W) / n - 1.5, 0, 3, H);
    else g.fillRect(0, (i * H) / n - 1.5, W, 3);
  }
  if (f === "grit" || f === "ink") {
    g.globalAlpha = f === "ink" ? 0.35 : 0.6;
    g.fillStyle = g.createPattern(grainTile(f === "ink" ? "hatch" : "scuff"), "repeat")!;
    g.fillRect(0, H * (f === "ink" ? 0.55 : 0), W, H);
    g.globalAlpha = 1;
  }
  g.fillStyle = fade(s.low, f === "minimal" ? 0.4 : 0.6);
  g.fillRect(0, H - Math.max(6, H * 0.18), W, H);
  g.restore();
  g.strokeStyle = f === "minimal" ? tone.light : t.dark;
  g.lineWidth = f === "ink" ? 6 : 4;
  box();
  g.stroke();
  g.strokeStyle = tone.light;
  g.lineWidth = f === "ink" ? 4 : 3;
  g.beginPath();
  g.moveTo(8, 7);
  g.lineTo(W - 8, 7);
  g.stroke();
  if (look === "tell") {
    const q = seeded(`span:${w}:${h}`);
    g.strokeStyle = t.dark;
    g.lineWidth = 4;
    for (let i = 0; i < Math.max(2, n / 2); i++) {
      let x = q() * W, y = 0;
      g.beginPath();
      g.moveTo(x, y);
      while (y < H) g.lineTo((x += (q() - 0.5) * 30), (y += 10 + q() * 16));
      g.stroke();
    }
    g.fillStyle = fade(t.accent, 0.42);
    box();
    g.fill();
  }
  return c;
}

export const POST = { w: 72, h: 200, tiles: 2.35 } as const;

export function postArt(t: Tones, tone: PowerTone, power: PowerId, substance: SubstanceId | undefined, lit: boolean): HTMLCanvasElement {
  const [c, g] = makeCanvas(POST.w, POST.h);
  const f = t.family, w = POST.w, h = POST.h;
  const stone = f === "minimal" ? blend(t.dark, t.ground, 0.3) : f === "ink" ? t.dark : blend(t.ground, t.dark, f === "grit" ? 0.5 : 0.36);
  const pale = f === "minimal" ? lift(stone, 0.2) : f === "ink" ? t.light : blend(stone, t.key, 0.4);
  const shape = (x: number) => {
    g.beginPath();
    g.moveTo(10 + x, h);
    g.lineTo(15 + x, 18);
    g.lineTo(w / 2 + x, 4);
    g.lineTo(w - 15 + x, 18);
    g.lineTo(w - 10 + x, h);
    g.closePath();
  };
  shape(0);
  g.fillStyle = stone;
  g.fill();
  g.save();
  g.clip();
  g.fillStyle = fade(pale, f === "ink" ? 1 : 0.55);
  g.fillRect(w - (f === "ink" ? 19 : 23), 0, 20, h);
  if (f === "grit" || f === "storybook") {
    g.globalAlpha = f === "grit" ? 0.8 : 0.35;
    g.fillStyle = g.createPattern(grainTile("scuff"), "repeat")!;
    g.fillRect(0, 0, w, h);
    g.globalAlpha = 1;
  }
  const low = g.createLinearGradient(0, h * 0.4, 0, h);
  low.addColorStop(0, fade(t.dark, 0));
  low.addColorStop(1, fade(t.dark, f === "minimal" ? 0.2 : 0.7));
  g.fillStyle = low;
  g.fillRect(0, 0, w, h);
  g.restore();
  if (f !== "minimal") {
    shape(0);
    g.strokeStyle = t.dark;
    g.lineWidth = f === "ink" ? 6 : 4;
    g.stroke();
  }
  const on = lit ? tone.light : blend(stone, pale, 0.35);
  if (lit) {
    const gl = g.createRadialGradient(w / 2, 62, 4, w / 2, 62, 34);
    gl.addColorStop(0, fade(tone.main, 0.75));
    gl.addColorStop(1, fade(tone.main, 0));
    g.fillStyle = gl;
    g.fillRect(0, 26, w, 72);
  }
  glyph(g, power, substance, w / 2, 62, 16, on, 4.5);
  g.fillStyle = lit ? tone.main : fade(pale, 0.3);
  for (const y of [100, 118, 136]) g.fillRect(w / 2 - 11 + (y - 100) / 9, y, 22 - (y - 100) / 4.5, 6);
  return c;
}

export function carvedArt(t: Tones, tone: PowerTone, power: PowerId, substance: SubstanceId | undefined): HTMLCanvasElement {
  const S = 96;
  const [c, g] = makeCanvas(S, S);
  const f = t.family;
  if (f !== "minimal") glyph(g, power, substance, S / 2 + 1.5, S / 2 + 2.5, 32, fade(t.dark, 0.85), f === "ink" ? 14 : 11);
  glyph(g, power, substance, S / 2, S / 2, 32, tone.main, f === "ink" ? 7 : 6);
  return c;
}

export function sourceArt(t: Tones, tone: PowerTone, power: PowerId, substance: SubstanceId | undefined): HTMLCanvasElement {
  const [c, g] = makeCanvas(112, 128);
  const f = t.family, stone = f === "minimal" ? t.dark : blend(t.ground, t.dark, 0.5);
  g.fillStyle = stone;
  g.strokeStyle = f === "minimal" ? fade(t.dark, 0) : t.dark;
  g.lineWidth = f === "ink" ? 6 : 4;
  g.lineJoin = "round";
  for (const [x0, y0, x1, y1] of [[16, 104, 96, 126], [30, 84, 82, 106]] as const) {
    g.beginPath();
    g.roundRect(x0, y0, x1 - x0, y1 - y0, f === "minimal" ? 8 : 2);
    g.fill();
    g.stroke();
  }
  const gl = g.createRadialGradient(56, 48, 6, 56, 48, 48);
  gl.addColorStop(0, fade(tone.light, 0.9));
  gl.addColorStop(0.45, fade(tone.main, 0.5));
  gl.addColorStop(1, fade(tone.main, 0));
  g.fillStyle = gl;
  g.fillRect(0, 0, 112, 100);
  g.fillStyle = blend(tone.main, t.dark, 0.25);
  g.beginPath();
  for (const [x, y] of [[56, 8], [84, 40], [74, 78], [38, 78], [28, 40]] as const) g.lineTo(x, y);
  g.closePath();
  g.fill();
  if (f !== "minimal") g.stroke();
  glyph(g, power, substance, 56, 48, 17, tone.light, 5);
  return c;
}

export function shotArt(t: Tones, tone: PowerTone, held: boolean): HTMLCanvasElement {
  const [c, g] = makeCanvas(96, 64);
  const f = t.family, body = f === "ink" ? t.dark : blend(t.accent, t.dark, 0.45);
  if (!held) for (const [y, l, a] of [[20, 34, 0.5], [32, 44, 0.8], [44, 34, 0.5]] as const) {
    g.fillStyle = fade(t.accent, a * 0.7);
    g.beginPath();
    g.moveTo(44, y - 5);
    g.lineTo(44 - l, y);
    g.lineTo(44, y + 5);
    g.fill();
  }
  g.beginPath();
  g.roundRect(38, 10, 48, 44, f === "minimal" ? 14 : 5);
  g.fillStyle = body;
  g.fill();
  g.strokeStyle = held ? tone.light : f === "minimal" ? t.accent : t.dark;
  g.lineWidth = held ? 6 : 5;
  g.stroke();
  g.fillStyle = held ? tone.main : lift(t.accent, 0.25);
  g.fillRect(50, 26, 24, 12);
  return c;
}
