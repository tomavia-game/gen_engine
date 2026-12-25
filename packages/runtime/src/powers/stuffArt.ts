import { Stuff } from "@gen/spec";
import { blend, lift, seeded, sink, type Tones } from "@gen/design";
import { makeCanvas } from "../assets/procedural";
import { fade, grainTile } from "../drawn/paint";
import type { StuffTone } from "./stuffTone";

type G = CanvasRenderingContext2D;

export type CellShape = "block" | "plank" | "floor" | "back" | "bars" | "tuft" | "gate";

export interface CellAsk {
  kind: number;
  shape: CellShape;
  mask: number;
  seed: number;
}

export const STUFF_PX = 64;
export const STUFF_PAD = 6;
const N = 1, E = 2, S = 4, W = 8;

export function cellArt(t: Tones, s: StuffTone, a: CellAsk): HTMLCanvasElement {
  const R = STUFF_PX, tall = a.shape === "tuft" ? 1.35 : 1;
  const [c, g] = makeCanvas(R + STUFF_PAD * 2, Math.round(R * tall) + STUFF_PAD * 2);
  g.translate(STUFF_PAD, STUFF_PAD + R * (tall - 1));
  g.lineJoin = "round";
  const r = seeded(`stuff:${a.kind}:${a.shape}:${a.seed}`);
  if (a.shape === "tuft") tuft(g, t, s, r, R);
  else if (a.shape === "bars") bars(g, t, s, a.mask, R);
  else if (a.shape === "gate") gate(g, t, a.mask, R);
  else if (a.kind === Stuff.Brush) thicket(g, t, s, a.mask, r, R);
  else if (a.kind === Stuff.Timber || a.kind === Stuff.Prop) boards(g, t, s, a, r, R);
  else if (a.kind === Stuff.Ice) ice(g, t, s, a, r, R);
  else if (a.kind === Stuff.Metal) plate(g, t, s, a, R);
  else if (a.kind === Stuff.Socket) socket(g, t, s, R);
  else if (a.kind === Stuff.Ash) ash(g, t, s, r, R, a.shape === "floor");
  return c;
}

const edgeW = (t: Tones) => (t.family === "ink" ? 5 : t.family === "grit" ? 3 : 4);

function sides(g: G, mask: number, R: number, color: string, w: number, h = R): void {
  g.strokeStyle = color;
  g.lineWidth = w;
  g.lineCap = "square";
  const line = (x0: number, y0: number, x1: number, y1: number) => {
    g.beginPath();
    g.moveTo(x0, y0);
    g.lineTo(x1, y1);
    g.stroke();
  };
  if (!(mask & N)) line(0, 0, R, 0);
  if (!(mask & E)) line(R, 0, R, h);
  if (!(mask & S)) line(R, h, 0, h);
  if (!(mask & W)) line(0, h, 0, 0);
}

function grain(g: G, t: Tones, R: number, h = R): void {
  if (t.family === "minimal") return;
  g.save();
  g.globalAlpha = t.family === "grit" ? 0.55 : t.family === "ink" ? 0.4 : 0.22;
  g.fillStyle = g.createPattern(grainTile(t.family === "ink" ? "hatch" : "scuff"), "repeat")!;
  if (t.family === "ink") g.fillRect(0, h * 0.62, R, h * 0.38);
  else g.fillRect(0, 0, R, h);
  g.restore();
}

function boards(g: G, t: Tones, s: StuffTone, a: CellAsk, r: () => number, R: number): void {
  const H = a.shape === "plank" ? R * 0.3 : R, dim = a.shape === "back" ? 0.45 : 0, wood = dim ? blend(s.timber, t.dark, dim) : s.timber;
  const pale = blend(wood, s.timberLight, 0.6), dark = blend(wood, t.dark, 0.6), n = a.shape === "plank" ? 1 : t.family === "minimal" ? 2 : 3;
  for (let i = 0; i < n; i++) {
    const y = (i * H) / n, h = H / n;
    g.fillStyle = blend(wood, i % 2 ? pale : dark, 0.14 + r() * 0.14);
    g.fillRect(0, y, R, h);
    if (t.family !== "minimal") {
      g.fillStyle = fade(pale, 0.5);
      g.fillRect(0, y + 2, R, 2.5);
      g.strokeStyle = fade(dark, 0.55);
      g.lineWidth = 1.6;
      for (let k = 0; k < 2; k++) {
        const yy = y + h * (0.35 + k * 0.3), x0 = r() * R * 0.5;
        g.beginPath();
        g.moveTo(x0, yy);
        g.quadraticCurveTo(x0 + R * 0.2, yy + 3 * (r() - 0.5), x0 + R * (0.25 + r() * 0.3), yy);
        g.stroke();
      }
    }
    g.fillStyle = dark;
    g.fillRect(0, y + h - 3, R, 3);
    if (n > 1 && t.family !== "minimal") {
      const jx = ((i * 37 + a.seed * 19) % 5) * R * 0.2;
      if (jx > 4) g.fillRect(jx, y, 3, h);
      for (const nx of [jx + 7, jx - 6]) if (nx > 2 && nx < R - 2) {
        g.beginPath();
        g.arc(nx, y + h / 2, 2, 0, Math.PI * 2);
        g.fill();
      }
    }
  }
  if (a.kind === Stuff.Prop) {
    const beam = (x0: number, y0: number, x1: number, y1: number) => {
      for (const [c, w] of [[dark, 13], [pale, 8]] as const) {
        g.strokeStyle = c;
        g.lineWidth = w;
        g.beginPath();
        g.moveTo(x0, y0);
        g.lineTo(x1, y1);
        g.stroke();
      }
    };
    g.save();
    g.beginPath();
    g.rect(0, 0, R, H);
    g.clip();
    beam(4, 4, R - 4, H - 4);
    beam(R - 4, 4, 4, H - 4);
    g.restore();
  }
  grain(g, t, R, H);
  if (dim) return;
  if (t.family !== "minimal") sides(g, a.shape === "plank" ? a.mask & (E | W) : a.mask, R, t.dark, edgeW(t), H);
}

function thicket(g: G, t: Tones, s: StuffTone, mask: number, r: () => number, R: number): void {
  g.fillStyle = blend(s.brush, t.dark, 0.55);
  g.fillRect(mask & W ? -1 : 2, mask & N ? -1 : 3, R + (mask & W ? 1 : -2) + (mask & E ? 1 : -2), R + 1 - (mask & N ? -1 : 3));
  for (let k = 0; k < (t.family === "minimal" ? 9 : 22); k++) {
    const x = r() * R, y = r() * R, a = -Math.PI / 2 + (r() - 0.5) * 2.2, l = 14 + r() * 18;
    g.strokeStyle = blend(s.brush, r() < 0.5 ? s.brushLight : t.dark, 0.2 + r() * 0.5);
    g.lineWidth = t.family === "minimal" ? 6 : 2.6 + r() * 2;
    g.beginPath();
    g.moveTo(x, y);
    g.quadraticCurveTo(x + Math.cos(a) * l * 0.6, y + Math.sin(a) * l * 0.4, x + Math.cos(a) * l, y + Math.sin(a) * l);
    g.stroke();
  }
  if (t.family === "ink" || t.family === "storybook") sides(g, mask, R, t.dark, 4);
}

function tuft(g: G, t: Tones, s: StuffTone, r: () => number, R: number): void {
  const n = t.family === "minimal" ? 5 : 11;
  for (let pass = 0; pass < 2; pass++) for (let i = 0; i < n; i++) {
    const x = ((i + 0.2 + r() * 0.6) / n) * R, h = R * (0.42 + r() * 0.62), bend = (r() - 0.42) * 17, w = t.family === "minimal" ? 6 : 3.2 + r() * 1.6;
    g.fillStyle = pass ? blend(s.brush, s.brushLight, r() * 0.8) : blend(s.brush, t.dark, 0.5);
    g.beginPath();
    g.moveTo(x - w, R);
    g.quadraticCurveTo(x - w * 0.3 + bend * 0.2, R - h * 0.6, x + bend, R - h);
    g.quadraticCurveTo(x + w * 0.9 + bend * 0.3, R - h * 0.5, x + w, R);
    g.closePath();
    g.fill();
    if (t.family === "ink" && !pass) {
      g.strokeStyle = t.dark;
      g.lineWidth = 3;
      g.stroke();
    }
    if (pass && t.family !== "minimal" && r() < 0.3) {
      g.fillStyle = s.brushLight;
      g.beginPath();
      g.ellipse(x + bend, R - h, 2.4, 6, bend * 0.05, 0, Math.PI * 2);
      g.fill();
    }
  }
}

function ice(g: G, t: Tones, s: StuffTone, a: CellAsk, r: () => number, R: number): void {
  const solid = a.shape === "block", H = a.shape === "plank" ? R * 0.3 : R, { mask } = a;
  g.fillStyle = solid ? blend(s.ice, s.water, 0.34) : fade(s.ice, 0.72);
  g.fillRect(0, 0, R, H);
  g.save();
  g.beginPath();
  g.rect(0, 0, R, H);
  g.clip();
  const gr = g.createLinearGradient(0, H, R, 0);
  gr.addColorStop(0, fade(sink(s.water, 0.1), solid ? 0.6 : 0.2));
  gr.addColorStop(0.55, fade(s.ice, 0));
  gr.addColorStop(1, fade(s.iceEdge, 0.7));
  g.fillStyle = gr;
  g.fillRect(0, 0, R, H);
  g.fillStyle = fade(s.iceEdge, t.family === "ink" ? 0.95 : 0.5);
  for (let i = 0; i < 2; i++) {
    const x = (((a.seed * 23 + i * 31) % 64) / 64) * R, w = 5 + r() * 9;
    g.beginPath();
    g.moveTo(x, 0);
    g.lineTo(x + w, 0);
    g.lineTo(x + w - R * 0.5, H);
    g.lineTo(x - R * 0.5, H);
    g.fill();
  }
  g.restore();
  if (t.family !== "minimal") sides(g, mask, R, blend(s.water, t.dark, 0.6), edgeW(t) + 2, H);
  sides(g, mask, R, s.iceEdge, 3.5, H);
}

export function cracksArt(t: Tones, s: StuffTone): HTMLCanvasElement {
  const R = STUFF_PX, [c, g] = makeCanvas(R + STUFF_PAD * 2, R + STUFF_PAD * 2), r = seeded("thaw");
  g.translate(STUFF_PAD, STUFF_PAD);
  for (const [color, w] of [[blend(s.water, t.dark, 0.6), 5], [s.iceEdge, 1.8]] as const) {
    const q = seeded("thaw:lines");
    g.strokeStyle = color;
    g.lineWidth = w;
    for (let i = 0; i < 5; i++) {
      let x = R / 2, y = R / 2, a = (i / 5) * Math.PI * 2 + q();
      g.beginPath();
      g.moveTo(x, y);
      for (let k = 0; k < 4; k++) g.lineTo((x += Math.cos((a += (q() - 0.5) * 1.1)) * 10), (y += Math.sin(a) * 10));
      g.stroke();
    }
  }
  void r;
  return c;
}

function plate(g: G, t: Tones, s: StuffTone, a: CellAsk, R: number): void {
  const base = a.shape === "floor" || a.shape === "back" ? blend(s.metal, t.dark, a.shape === "back" ? 0.5 : 0.25) : s.metal;
  g.fillStyle = base;
  g.fillRect(-0.5, -0.5, R + 1, R + 1);
  g.fillStyle = fade(s.metalLight, 0.5);
  g.beginPath();
  g.moveTo(R * 0.55, 0);
  g.lineTo(R * 0.8, 0);
  g.lineTo(R * 0.25, R);
  g.lineTo(0, R);
  g.fill();
  if (a.shape === "floor" && t.family !== "minimal") {
    g.fillStyle = fade(s.metalLight, 0.5);
    for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) {
      g.save();
      g.translate((x + 0.5) * (R / 4), (y + 0.5) * (R / 4));
      g.rotate((x + y) % 2 ? 0.8 : -0.8);
      g.fillRect(-4.5, -1.4, 9, 2.8);
      g.restore();
    }
  }
  if (a.shape !== "floor") {
    g.fillStyle = fade(t.dark, 0.4);
    g.fillRect(0, R - 9, R, 9);
  }
  grain(g, t, R);
  g.fillStyle = blend(base, t.dark, 0.6);
  g.fillRect(-0.5, 0, 2.5, R);
  g.fillRect(0, -0.5, R, 2.5);
  if (t.family !== "minimal") for (const [x, y] of [[9, 9], [R - 7, 9], [9, R - 9], [R - 7, R - 9]] as const) {
    g.fillStyle = t.dark;
    g.beginPath();
    g.arc(x, y + 1, 3.6, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = s.metalLight;
    g.beginPath();
    g.arc(x, y, 2.4, 0, Math.PI * 2);
    g.fill();
  }
  sides(g, a.mask, R, t.family === "minimal" ? s.metalLight : t.dark, t.family === "minimal" ? 3 : edgeW(t));
}

function bars(g: G, t: Tones, s: StuffTone, mask: number, R: number): void {
  const n = 3;
  for (let i = 0; i < n; i++) {
    const x = ((i + 0.5) * R) / n;
    g.fillStyle = t.dark;
    g.fillRect(x - 8, -1, 16, R + 2);
    g.fillStyle = s.metal;
    g.fillRect(x - 5.5, -1, 11, R + 2);
    g.fillStyle = s.metalLight;
    g.fillRect(x + 1, -1, 3, R + 2);
  }
  if (!(mask & N) || !(mask & S)) for (const y of [!(mask & N) ? 0 : -1, !(mask & S) ? R - 12 : -1]) if (y >= 0) {
    g.fillStyle = t.dark;
    g.fillRect(0, y, R, 14);
    g.fillStyle = s.metalLight;
    g.fillRect(0, y + 3, R, 6);
  }
}

function gate(g: G, t: Tones, mask: number, R: number): void {
  const body = blend(t.ground, t.dark, 0.55), pale = blend(body, t.light, 0.35);
  g.fillStyle = body;
  g.fillRect(-0.5, -0.5, R + 1, R + 1);
  g.fillStyle = blend(body, t.dark, 0.5);
  for (let i = 0; i < 4; i++) g.fillRect(0, i * (R / 4) + R / 4 - 5, R, 5);
  g.fillStyle = pale;
  for (let i = 0; i < 4; i++) g.fillRect(0, i * (R / 4) + 1, R, 3);
  g.save();
  g.beginPath();
  g.rect(R / 2 - 9, 0, 18, R);
  g.clip();
  g.fillStyle = t.dark;
  g.fillRect(0, 0, R, R);
  g.fillStyle = t.accent;
  for (let y = -R; y < R * 2; y += 16) {
    g.beginPath();
    g.moveTo(R / 2 - 9, y);
    g.lineTo(R / 2 + 9, y - 12);
    g.lineTo(R / 2 + 9, y - 4);
    g.lineTo(R / 2 - 9, y + 8);
    g.fill();
  }
  g.restore();
  grain(g, t, R);
  sides(g, mask, R, t.family === "minimal" ? pale : t.dark, edgeW(t));
}

function socket(g: G, t: Tones, s: StuffTone, R: number): void {
  g.fillStyle = blend(s.metal, t.dark, 0.45);
  g.fillRect(0, 0, R, R);
  g.strokeStyle = t.dark;
  g.lineWidth = 5;
  g.strokeRect(2, 2, R - 4, R - 4);
  g.fillStyle = t.dark;
  g.beginPath();
  g.arc(R / 2, R / 2, 21, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = s.metalLight;
  g.lineWidth = 4;
  g.stroke();
  g.fillStyle = s.charge;
  bolt(g, R / 2, R / 2, 14);
}

export function bolt(g: G, x: number, y: number, k: number): void {
  g.beginPath();
  for (const [px, py] of [[0.3, -1], [-0.62, 0.16], [-0.06, 0.16], [-0.3, 1], [0.62, -0.2], [0.06, -0.2]] as const) g.lineTo(x + px * k, y + py * k);
  g.closePath();
  g.fill();
}

function ash(g: G, t: Tones, s: StuffTone, r: () => number, R: number, flat: boolean): void {
  for (let i = 0; i < 9; i++) {
    const x = r() * R, y = flat ? r() * R : R - r() * 6, w = 8 + r() * 16;
    g.fillStyle = fade(i % 3 ? s.ash : blend(s.ash, t.light, 0.3), 0.55);
    g.beginPath();
    g.ellipse(x, y, w, flat ? w * 0.6 : 3 + r() * 4, 0, 0, Math.PI * 2);
    g.fill();
  }
}

export const FLAME_FRAMES = 8;
export const FLAME = { w: 64, h: 96 } as const;

export function flameArt(t: Tones, s: StuffTone, frame: number, variant: number): HTMLCanvasElement {
  const { w, h } = FLAME, [c, g] = makeCanvas(w, h), f = t.family, p = (frame / FLAME_FRAMES) * Math.PI * 2;
  const tongues = f === "minimal" ? 2 : 3;
  const shape = (k: number, up: number) => {
    const base = h - 2, half = w * 0.46 * k, top: [number, number][] = [];
    for (let i = 0; i < tongues; i++) {
      const u = i / (tongues - 1), tall = (i === 1 || tongues === 2 && i === variant % 2 ? 0.95 : 0.6) + 0.16 * Math.sin(p + i * 2.3 + variant * 1.7);
      top.push([w / 2 + (u - 0.5) * half * 1.35 + Math.sin(p + i * 1.4 + variant) * 5 * k, base - h * 0.9 * tall * up * k]);
    }
    g.beginPath();
    g.moveTo(w / 2 - half, base);
    let px = w / 2 - half, py = base - h * 0.1;
    top.forEach(([x, y], i) => {
      g.bezierCurveTo(px - 3, py - (py - y) * 0.45, x - 7 * k, y + (base - y) * 0.42, x, y);
      const n = top[i + 1], vx = n ? (x + n[0]) / 2 : w / 2 + half, vy = n ? base - (base - Math.min(y, n[1])) * 0.38 : base - h * 0.1;
      g.bezierCurveTo(x + 8 * k, y + (vy - y) * 0.5, vx - 2, vy - 9 * k, vx, vy);
      px = vx;
      py = vy;
    });
    g.lineTo(w / 2 + half, base);
    g.quadraticCurveTo(w / 2, base + 5, w / 2 - half, base);
    g.closePath();
  };
  if (f === "ink" || f === "storybook") {
    shape(1, 1);
    g.strokeStyle = f === "ink" ? t.dark : fade(s.fireLow, 0.9);
    g.lineWidth = f === "ink" ? 5 : 4;
    g.stroke();
  }
  if (f === "grit") {
    g.filter = "blur(2.4px)";
    shape(1, 1);
    const gr = g.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, fade(s.fireLow, 0.2));
    gr.addColorStop(0.45, fade(s.fire, 0.8));
    gr.addColorStop(1, s.fire);
    g.fillStyle = gr;
    g.fill();
    shape(0.68, 0.86);
    g.fillStyle = fade(lift(s.fire, 0.3), 0.85);
    g.fill();
    shape(0.38, 0.72);
    g.fillStyle = s.fireCore;
    g.fill();
    g.filter = "none";
    return c;
  }
  shape(1, 1);
  g.fillStyle = f === "ink" ? s.fire : f === "minimal" ? s.fire : s.fireLow;
  g.fill();
  shape(0.7, 0.84);
  g.fillStyle = f === "storybook" ? s.fire : lift(s.fire, 0.3);
  g.fill();
  shape(0.4, 0.68);
  g.fillStyle = s.fireCore;
  g.fill();
  return c;
}

export function emberArt(s: StuffTone): HTMLCanvasElement {
  const R = STUFF_PX, [c, g] = makeCanvas(R * 2, R * 2), r = seeded("ember");
  const gr = g.createRadialGradient(R, R, R * 0.1, R, R, R * 0.95);
  gr.addColorStop(0, fade(s.ember, 0.75));
  gr.addColorStop(0.5, fade(s.ember, 0.34));
  gr.addColorStop(1, fade(s.ember, 0));
  g.fillStyle = gr;
  g.fillRect(0, 0, R * 2, R * 2);
  for (let i = 0; i < 18; i++) {
    const x = R + (r() - 0.5) * R, y = R + (r() - 0.5) * R;
    g.fillStyle = fade(i % 3 ? s.fire : s.fireCore, 0.9);
    g.fillRect(x, y, 2 + r() * 4, 2 + r() * 3);
  }
  return c;
}

export function smokeArt(t: Tones, s: StuffTone, variant: number): HTMLCanvasElement {
  const R = 128, [c, g] = makeCanvas(R, R), r = seeded(`smoke:${variant}`), hard = t.family === "ink" || t.family === "minimal" || t.family === "storybook";
  const blobs = Array.from({ length: hard ? 5 : 9 }, (_, i) => ({ x: R / 2 + (r() - 0.5) * R * 0.42, y: R / 2 + (r() - 0.5) * R * 0.38, k: R * (0.17 + r() * 0.13) * (i ? 1 : 1.4) }));
  if (!hard) {
    for (const b of blobs) {
      const gr = g.createRadialGradient(b.x, b.y, 0, b.x, b.y, b.k * 1.25);
      gr.addColorStop(0, fade(s.smoke, 0.5));
      gr.addColorStop(1, fade(s.smokeLow, 0));
      g.fillStyle = gr;
      g.fillRect(0, 0, R, R);
    }
    return c;
  }
  const fill = (color: string, d: number, k: number) => {
    g.fillStyle = color;
    g.beginPath();
    for (const b of blobs) g.moveTo(b.x + b.k * k, b.y + d), g.arc(b.x, b.y + d, b.k * k, 0, Math.PI * 2);
    g.fill();
  };
  if (t.family === "ink") fill(t.dark, 0, 1.16);
  fill(s.smokeLow, 0, 1);
  fill(s.smoke, t.family === "minimal" ? 0 : -5, t.family === "minimal" ? 1 : 0.84);
  return c;
}

export function globArt(t: Tones, s: StuffTone, substance: string): HTMLCanvasElement {
  const [c, g] = makeCanvas(56, 56), f = t.family;
  const [body, core] = substance === "fire" ? [s.fire, s.fireCore] : substance === "water" ? [s.water, s.waterLight] : substance === "cold" ? [s.ice, "#ffffff"]
    : substance === "charge" ? [s.charge, s.chargeCore] : substance === "oil" ? [s.oil, s.oilSheen] : [s.smoke, lift(s.smoke, 0.4)];
  g.beginPath();
  if (substance === "charge") for (let i = 0; i < 16; i++) g.lineTo(28 + Math.cos((i / 16) * Math.PI * 2) * (i % 2 ? 12 : 24), 28 + Math.sin((i / 16) * Math.PI * 2) * (i % 2 ? 12 : 24));
  else if (substance === "cold") for (let i = 0; i < 6; i++) g.lineTo(28 + Math.cos((i / 6) * Math.PI * 2) * 20, 28 + Math.sin((i / 6) * Math.PI * 2) * 20);
  else {
    g.moveTo(6, 28);
    g.bezierCurveTo(16, 18, 24, 11, 34, 11);
    g.arc(34, 28, 17, -Math.PI / 2, Math.PI / 2);
    g.bezierCurveTo(24, 45, 16, 38, 6, 28);
  }
  g.closePath();
  g.fillStyle = body;
  g.fill();
  if (f !== "minimal") {
    g.strokeStyle = f === "ink" ? t.dark : blend(body, t.dark, 0.6);
    g.lineWidth = f === "ink" ? 5 : 3;
    g.stroke();
  }
  g.fillStyle = core;
  g.beginPath();
  g.ellipse(36, 24, 7, 5, -0.4, 0, Math.PI * 2);
  g.fill();
  return c;
}

export function puddleArt(t: Tones, s: StuffTone, oil: boolean, mask: number): HTMLCanvasElement {
  const R = STUFF_PX, [c, g] = makeCanvas(R, R), r = seeded(`puddle:${mask}`), body = oil ? s.oil : s.water, shine = oil ? s.oilSheen : s.waterLight;
  const q = R * 0.36, at = (n: number) => (n ? 0 : q), pad = 3;
  const [n, e, b, w] = [mask & N, mask & E, mask & S, mask & W];
  const x0 = w ? 0 : pad, x1 = e ? R : R - pad, y0 = n ? 0 : pad, y1 = b ? R : R - pad;
  g.beginPath();
  g.roundRect(x0, y0, x1 - x0, y1 - y0, [at(n | w), at(n | e), at(b | e), at(b | w)]);
  g.fillStyle = fade(body, oil ? 0.95 : 0.78);
  g.fill();
  g.save();
  g.clip();
  for (let i = 0; i < 3; i++) {
    g.fillStyle = fade(i ? shine : oil ? "#ffffff" : shine, i ? 0.35 : 0.5);
    g.beginPath();
    g.ellipse(R * (0.2 + r() * 0.6), R * (0.2 + r() * 0.6), 6 + r() * 12, 2 + r() * 4, -0.2, 0, Math.PI * 2);
    g.fill();
  }
  g.restore();
  g.strokeStyle = fade(shine, 0.8);
  g.lineWidth = 2.5;
  if (!n) {
    g.beginPath();
    g.moveTo(x0 + at(w), y0 + 1);
    g.lineTo(x1 - at(e), y0 + 1);
    g.stroke();
  }
  void t;
  return c;
}

export function arcArt(s: StuffTone, variant: number): HTMLCanvasElement {
  const R = 64, [c, g] = makeCanvas(R, R), r = seeded(`arc:${variant}`);
  const pts = Array.from({ length: 6 }, (_, i) => [4 + (i / 5) * (R - 8), R / 2 + (r() - 0.5) * R * 0.75] as const);
  for (const [color, w, a] of [[s.charge, 9, 0.35], [s.charge, 5, 1], [s.chargeCore, 2.2, 1]] as const) {
    g.strokeStyle = fade(color, a);
    g.lineWidth = w;
    g.lineJoin = "round";
    g.beginPath();
    for (const [x, y] of pts) g.lineTo(x, y);
    g.stroke();
  }
  return c;
}

export function chargedArt(s: StuffTone): HTMLCanvasElement {
  const R = STUFF_PX, [c, g] = makeCanvas(R, R);
  g.fillStyle = fade(s.charge, 0.35);
  g.fillRect(0, 0, R, R);
  g.strokeStyle = s.charge;
  g.lineWidth = 7;
  g.strokeRect(3, 3, R - 6, R - 6);
  return c;
}

export function strip(frames: readonly HTMLCanvasElement[]): HTMLCanvasElement {
  const { width, height } = frames[0]!, [c, g] = makeCanvas(width * frames.length, height);
  frames.forEach((f, i) => g.drawImage(f, i * width, 0));
  return c;
}
