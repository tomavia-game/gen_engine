import { cutPath, seeded, tracePath, type Op, type Paint, type Path, type Pic, type Tones } from "@gen/design";
import { makeCanvas } from "../assets/procedural";

type G = CanvasRenderingContext2D;

const paths = new WeakMap<Path, Path2D>();

export function path2d(p: Path): Path2D {
  let q = paths.get(p);
  if (!q) {
    q = new Path2D();
    tracePath(p, q);
    paths.set(p, q);
  }
  return q;
}

export function styleOf(g: G, p: Paint): string | CanvasGradient {
  if (typeof p === "string") return p;
  const gr = p.r !== undefined ? g.createRadialGradient(p.x0, p.y0, 0, p.x0, p.y0, p.r) : g.createLinearGradient(p.x0, p.y0, p.x1, p.y1);
  for (const [o, c, a] of p.stops) gr.addColorStop(Math.max(0, Math.min(1, o)), a >= 1 ? c : fade(c, a));
  return gr;
}

export function fade(c: string, a: number): string {
  const n = parseInt(c.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}

export function paintOps(g: G, ops: readonly Op[]): void {
  for (const o of ops) {
    const clip = o.clip;
    if (clip || o.dx || o.dy) g.save();
    if (clip) g.clip(path2d(clip));
    g.globalAlpha = o.a ?? 1;
    if (o.cut) {
      g.fillStyle = styleOf(g, o.fill!);
      const q = new Path2D();
      tracePath(cutPath(o.p, o.dx ?? 0, o.dy ?? 0), q);
      g.fill(q, "evenodd");
    } else {
      if (o.dx || o.dy) g.translate(o.dx ?? 0, o.dy ?? 0);
      const q = path2d(o.p);
      if (o.fill) {
        g.fillStyle = styleOf(g, o.fill);
        g.fill(q);
      }
      if (o.stroke) {
        g.strokeStyle = o.stroke;
        g.lineWidth = o.w ?? 1;
        g.lineJoin = "round";
        g.lineCap = "round";
        g.stroke(q);
      }
    }
    if (clip || o.dx || o.dy) g.restore();
  }
  g.globalAlpha = 1;
}

export function picCanvas(pic: Pic, scale: number, view = { x: 0, y: 0, w: pic.w, h: pic.h }): HTMLCanvasElement {
  const [c, g] = makeCanvas(Math.max(1, Math.ceil(view.w * scale)), Math.max(1, Math.ceil(view.h * scale)));
  g.scale(scale, scale);
  g.translate(-view.x, -view.y);
  paintOps(g, pic.ops);
  return c;
}

const grains = new Map<string, HTMLCanvasElement>();

export function grainTile(kind: "speck" | "scuff" | "hatch" | "dots"): HTMLCanvasElement {
  const have = grains.get(kind);
  if (have) return have;
  const S = 256;
  const [c, g] = makeCanvas(S, S);
  const r = seeded(`grain:${kind}`);
  if (kind === "speck") {
    const im = g.createImageData(S, S);
    for (let i = 0; i < S * S; i++) {
      const v = r() - 0.5;
      const on = Math.abs(v) > 0.16;
      im.data[i * 4] = im.data[i * 4 + 1] = im.data[i * 4 + 2] = v > 0 ? 255 : 0;
      im.data[i * 4 + 3] = on ? Math.abs(v) * 210 : 0;
    }
    g.putImageData(im, 0, 0);
  } else if (kind === "scuff") {
    for (let i = 0; i < 130; i++) {
      const x = r() * S, y = r() * S, l = 6 + r() * 34, a = -0.5 + r() * 1.1;
      g.strokeStyle = r() < 0.5 ? `rgba(0,0,0,${0.1 + r() * 0.35})` : `rgba(255,255,255,${0.06 + r() * 0.2})`;
      g.lineWidth = 0.6 + r() * 1.5;
      for (const ox of [-S, 0, S]) for (const oy of [-S, 0, S]) {
        g.beginPath();
        g.moveTo(x + ox, y + oy);
        g.lineTo(x + ox + Math.cos(a) * l, y + oy + Math.sin(a) * l);
        g.stroke();
      }
    }
  } else if (kind === "hatch") {
    g.strokeStyle = "#000";
    g.lineWidth = 2.2;
    for (let k = -S; k < S * 2; k += 8) {
      g.beginPath();
      g.moveTo(k, 0);
      g.lineTo(k + S, S);
      g.stroke();
    }
  } else {
    g.fillStyle = "#000";
    for (let y = 0; y < S; y += 8)
      for (let x = 0; x < S; x += 8) {
        g.beginPath();
        g.arc(x + ((y / 8) % 2 ? 6 : 2), y + 4, 2.1, 0, Math.PI * 2);
        g.fill();
      }
  }
  grains.set(kind, c);
  return c;
}

export function finish(g: G, x: number, y: number, w: number, h: number, t: Tones, k = 1): void {
  if (t.family === "minimal") return;
  g.save();
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.beginPath();
  g.rect(x, y, w, h);
  g.clip();
  g.globalCompositeOperation = "source-atop";
  if (t.family === "grit") {
    const low = g.createLinearGradient(0, y, 0, y + h);
    low.addColorStop(0, fade(t.key, 0.05));
    low.addColorStop(0.45, fade(t.dark, 0));
    low.addColorStop(1, fade(t.dark, 0.34 * k));
    g.fillStyle = low;
    g.fillRect(x, y, w, h);
    g.globalAlpha = (0.12 + t.grain * 0.3) * k;
    g.fillStyle = g.createPattern(grainTile("speck"), "repeat")!;
    g.fillRect(x, y, w, h);
    g.globalAlpha = (0.2 + t.grain * 0.5) * k;
    g.fillStyle = g.createPattern(grainTile("scuff"), "repeat")!;
    g.fillRect(x, y, w, h);
  }
  g.restore();
}

export function hatchInto(g: G, x: number, y: number, w: number, h: number, color: string, alpha: number, from: "low" | "left", scale = 1): void {
  const [c, q] = makeCanvas(Math.max(1, Math.ceil(w)), Math.max(1, Math.ceil(h)));
  const pat = q.createPattern(grainTile("hatch"), "repeat")!;
  pat.setTransform(new DOMMatrix([scale, 0, 0, scale, 0, 0]));
  q.fillStyle = pat;
  q.fillRect(0, 0, w, h);
  q.globalCompositeOperation = "source-in";
  q.fillStyle = color;
  q.fillRect(0, 0, w, h);
  q.globalCompositeOperation = "destination-in";
  const gr = from === "low" ? q.createLinearGradient(0, h, 0, 0) : q.createLinearGradient(0, h, w, 0);
  gr.addColorStop(0, "rgba(0,0,0,1)");
  gr.addColorStop(0.55, "rgba(0,0,0,0)");
  q.fillStyle = gr;
  q.fillRect(0, 0, w, h);
  g.save();
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.globalCompositeOperation = "source-atop";
  g.globalAlpha = alpha;
  g.drawImage(c, x, y);
  g.restore();
}
