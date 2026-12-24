import { hash2 } from "./hash";

export const WRECK_CRUMPLE = { squash: 0.88, lean: 0.025, sink: 0.04, belly: 0.03 } as const;

export interface CharFrame {
  x: number;
  y: number;
  w: number;
  h: number;
  wheels: boolean;
}

export interface FramePlan extends CharFrame {
  top: number;
  bottom: number;
  paintLum: number;
  colourful: boolean;
  holes: boolean;
}

export interface CharOptions {
  seed?: number;
  cell?: number;
  frames?: readonly CharFrame[];
  plan?: readonly FramePlan[];
  rim?: boolean;
  rimOnly?: boolean;
}

export const CHAR_LOOK = {
  burnt: [84, 76, 68],
  ash: [196, 190, 180],
  rust: [124, 62, 34],
  soot: [22, 19, 18],
  hole: [40, 35, 32],
  rim: [226, 220, 210],
  wheelBand: 0.26,
  glassBelow: 0.7,
  rimShare: 0.05,
} as const;

const lum3 = (r: number, g: number, b: number) => 0.299 * r + 0.587 * g + 0.114 * b;
const sat3 = (r: number, g: number, b: number) => {
  const max = Math.max(r, g, b);
  return max > 0 ? (max - Math.min(r, g, b)) / max : 0;
};

export function defaultPlan(f: CharFrame): FramePlan {
  return { ...f, top: f.y, bottom: f.y + f.h - 1, paintLum: 0.45, colourful: true, holes: true };
}

export function planFrames(d: Uint8ClampedArray | Uint8Array, sw: number, sh: number, scale: number, frames: readonly CharFrame[]): FramePlan[] {
  return frames.map((f) => {
    const x0 = Math.max(0, Math.floor(f.x * scale)), x1 = Math.min(sw, Math.ceil((f.x + f.w) * scale));
    const y0 = Math.max(0, Math.floor(f.y * scale)), y1 = Math.min(sh, Math.ceil((f.y + f.h) * scale));
    let top = -1, bottom = -1;
    const col = new Uint32Array(64), all = new Uint32Array(64);
    let nc = 0, na = 0;
    for (let y = y0; y < y1; y++)
      for (let x = x0; x < x1; x++) {
        const i = (y * sw + x) * 4;
        if (d[i + 3]! < 128) continue;
        if (top < 0) top = y;
        bottom = y;
        const r = d[i]! / 255, g = d[i + 1]! / 255, b = d[i + 2]! / 255;
        const l = lum3(r, g, b);
        if (l < 0.1) continue;
        const bin = Math.min(63, Math.floor(l * 64));
        all[bin]!++;
        na++;
        if (sat3(r, g, b) >= 0.28) col[bin]!++, nc++;
      }
    if (top < 0) return defaultPlan(f);
    const colourful = nc >= na / 3;
    const hist = colourful ? col : all, n = colourful ? nc : na;
    let paintLum = 0.45;
    if (n) {
      let acc = 0, k = 0;
      while (k < 63 && acc + hist[k]! <= n / 2) acc += hist[k++]!;
      paintLum = (k + 0.5) / 64;
    }
    return {
      ...f,
      top: Math.max(f.y, Math.floor(top / scale)),
      bottom: Math.min(f.y + f.h - 1, Math.ceil((bottom + 1) / scale) - 1),
      paintLum,
      colourful,
      holes: paintLum >= 0.22,
    };
  });
}

class Noise {
  private cx = NaN;
  private cy = NaN;
  private a = 0;
  private b = 0;
  private c = 0;
  private e = 0;
  private inv: number;
  constructor(size: number, private seed: number) {
    this.inv = 1 / size;
  }
  private h(x: number, y: number): number {
    return (hash2(x, y, this.seed) & 1023) / 1023;
  }
  at(x: number, y: number): number {
    const fx = x * this.inv, fy = y * this.inv;
    const cx = Math.floor(fx), cy = Math.floor(fy);
    if (cx !== this.cx || cy !== this.cy) {
      this.cx = cx;
      this.cy = cy;
      this.a = this.h(cx, cy);
      this.b = this.h(cx + 1, cy);
      this.c = this.h(cx, cy + 1);
      this.e = this.h(cx + 1, cy + 1);
    }
    const tx = fx - cx, ty = fy - cy;
    const sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
    return this.a + (this.b - this.a) * sx + (this.c - this.a) * sy + (this.a - this.b - this.c + this.e) * sx * sy;
  }
}

export type CharClass = "ink" | "hole" | "tyre" | "hub" | "shell";
const INK = 0, HOLE = 1, TYRE = 2, HUB = 3, SHELL = 4;
const CLASS_NAMES: readonly CharClass[] = ["ink", "hole", "tyre", "hub", "shell"];

type ClassPlan = Pick<FramePlan, "paintLum" | "colourful" | "holes" | "wheels">;

function classOf(r: number, g: number, b: number, l: number, t: number, p: ClassPlan): number {
  if (l < 0.1) return INK;
  const max = r > g ? (r > b ? r : b) : g > b ? g : b, min = r < g ? (r < b ? r : b) : g < b ? g : b;
  const s = max > 0 ? (max - min) / max : 0;
  if (p.wheels && t > 1 - CHAR_LOOK.wheelBand && s < 0.3) return l < 0.38 ? TYRE : HUB;
  if (p.holes && (!p.wheels || t < CHAR_LOOK.glassBelow) && s < 0.28 && l < 0.72 && l < p.paintLum - (p.colourful ? 0.04 : 0.18)) return HOLE;
  return SHELL;
}

export function charClass(r: number, g: number, b: number, t: number, p: ClassPlan): CharClass {
  return CLASS_NAMES[classOf(r, g, b, lum3(r, g, b), t, p)]!;
}

export function charPixels(d: Uint8ClampedArray, w: number, h: number, o: CharOptions = {}, oy = 0): Uint8ClampedArray {
  const seed = o.seed ?? 0;
  const cell = Math.max(1, Math.round(o.cell ?? 3));
  const plans = o.plan ?? (o.frames ?? []).map(defaultPlan);
  const loose = defaultPlan({ x: 0, y: 0, w, h: Number.MAX_SAFE_INTEGER, wheels: false });
  const C = CHAR_LOOK;
  const rustN = new Noise(cell * 14, seed), ashN = new Noise(cell * 10, seed + 7), sootN = new Noise(cell * 9, seed + 5);
  let last: FramePlan = loose;
  for (let row = 0; row < h; row++) {
    const y = row + oy;
    for (let x = 0; x < w; x++) {
      const i = (row * w + x) * 4;
      if (d[i + 3]! < 3) continue;
      let p = last;
      if (p === loose || !(x >= p.x && x < p.x + p.w && y >= p.y && y < p.y + p.h)) {
        p = loose;
        for (const q of plans)
          if (x >= q.x && x < q.x + q.w && y >= q.y && y < q.y + q.h) {
            p = q;
            break;
          }
        last = p;
      }
      const r = d[i]! / 255, g = d[i + 1]! / 255, b = d[i + 2]! / 255;
      const l = 0.299 * r + 0.587 * g + 0.114 * b;
      const t = p === loose ? 0.5 : Math.max(0, Math.min(1, (y - p.top) / Math.max(1, p.bottom - p.top)));
      const grain = (hash2(x, y, seed + 1) & 255) / 255;
      const k = classOf(r, g, b, l, t, p);
      let o0: number, o1: number, o2: number;
      if (k === INK) {
        (o0 = C.soot[0] * 0.7), (o1 = C.soot[1] * 0.7), (o2 = C.soot[2] * 0.7);
      } else if (k === HOLE) {
        const v = 0.8 + 0.4 * grain;
        (o0 = C.hole[0] * v), (o1 = C.hole[1] * v), (o2 = C.hole[2] * v);
      } else if (k === TYRE) {
        const m = 0.25 * grain;
        o0 = C.burnt[0] * 0.55 + (C.rust[0] * 0.55 - C.burnt[0] * 0.55) * m;
        o1 = C.burnt[1] * 0.55 + (C.rust[1] * 0.55 - C.burnt[1] * 0.55) * m;
        o2 = C.burnt[2] * 0.55 + (C.rust[2] * 0.55 - C.burnt[2] * 0.55) * m;
      } else if (k === HUB) {
        const m = 0.35 * grain;
        o0 = C.burnt[0] * 0.5 + (C.rust[0] - C.burnt[0] * 0.5) * m;
        o1 = C.burnt[1] * 0.5 + (C.rust[1] - C.burnt[1] * 0.5) * m;
        o2 = C.burnt[2] * 0.5 + (C.rust[2] - C.burnt[2] * 0.5) * m;
      } else {
        const shade = Math.max(0.45, Math.min(1.25, 0.55 + 0.45 * (l / Math.max(0.12, p.paintLum))));
        const v = shade * (0.9 + 0.15 * grain);
        (o0 = C.burnt[0] * v), (o1 = C.burnt[1] * v), (o2 = C.burnt[2] * v);
        const rn = rustN.at(x, y);
        if (rn > 0.42) {
          const m = Math.min(0.9, (rn - 0.42) * 3.5);
          (o0 += (C.rust[0] * v - o0) * m), (o1 += (C.rust[1] * v - o1) * m), (o2 += (C.rust[2] * v - o2) * m);
        }
        if (t < 0.62) {
          const an = ashN.at(x, y);
          if (an > 0.56) {
            const m = Math.min(0.4, (an - 0.56) * 3) * Math.min(1, (0.62 - t) * 6);
            (o0 += (C.ash[0] * v - o0) * m), (o1 += (C.ash[1] * v - o1) * m), (o2 += (C.ash[2] * v - o2) * m);
          }
        }
        let soot = 0;
        if (p.wheels && t > 0.55) soot = Math.min(0.35, ((t - 0.55) / 0.3) * 0.35);
        const sn = sootN.at(x, y);
        if (sn > 0.52) soot = Math.max(soot, (sn - 0.52) * 2.4);
        if (soot > 0) {
          const m = Math.min(0.9, soot);
          (o0 += (C.soot[0] - o0) * m), (o1 += (C.soot[1] - o1) * m), (o2 += (C.soot[2] - o2) * m);
        }
        if (grain > 0.94) (o0 += (C.rust[0] - o0) * 0.6), (o1 += (C.rust[1] - o1) * 0.6), (o2 += (C.rust[2] - o2) * 0.6);
      }
      d[i] = o0;
      d[i + 1] = o1;
      d[i + 2] = o2;
    }
  }
  return d;
}

export function rimPixels(d: Uint8ClampedArray | Uint8Array, sw: number, sh: number, scale: number, frames: readonly CharFrame[]): Uint8ClampedArray {
  const out = new Uint8ClampedArray(sw * sh * 4);
  const C = CHAR_LOOK.rim;
  for (const f of frames.length ? frames : [{ x: 0, y: 0, w: sw / scale, h: sh / scale, wheels: false }]) {
    const x0 = Math.max(0, Math.floor(f.x * scale)), x1 = Math.min(sw, Math.ceil((f.x + f.w) * scale));
    const y0 = Math.max(0, Math.floor(f.y * scale)), y1 = Math.min(sh, Math.ceil((f.y + f.h) * scale));
    const fw = x1 - x0, fh = y1 - y0;
    if (fw <= 0 || fh <= 0) continue;
    const R = Math.max(1.5, f.w * scale * CHAR_LOOK.rimShare);
    const lim = Math.ceil(R) + 1;
    const dist = new Uint8Array(fw * fh).fill(255);
    const q: number[] = [];
    for (let y = 0; y < fh; y++)
      for (let x = 0; x < fw; x++) {
        const opaque = d[((y + y0) * sw + x + x0) * 4 + 3]! >= 128;
        if (!opaque) continue;
        let edge = x === 0 || y === 0 || x === fw - 1 || y === fh - 1;
        for (let dy = -1; dy <= 1 && !edge; dy++)
          for (let dx = -1; dx <= 1; dx++) if (d[((y + y0 + dy) * sw + x + x0 + dx) * 4 + 3]! < 128) edge = true;
        if (edge) {
          dist[y * fw + x] = 1;
          q.push(y * fw + x);
        }
      }
    for (let qi = 0; qi < q.length; qi++) {
      const p = q[qi]!;
      const dv = dist[p]!;
      if (dv >= lim) continue;
      const x = p % fw, y = (p - x) / fw;
      for (let dy = -1; dy <= 1; dy++)
        for (let dx = -1; dx <= 1; dx++) {
          const X = x + dx, Y = y + dy;
          if (X < 0 || Y < 0 || X >= fw || Y >= fh) continue;
          const n = Y * fw + X;
          if (dist[n] !== 255 || d[((Y + y0) * sw + X + x0) * 4 + 3]! < 128) continue;
          dist[n] = dv + 1;
          q.push(n);
        }
    }
    for (let y = 0; y < fh; y++)
      for (let x = 0; x < fw; x++) {
        const dv = dist[y * fw + x]!;
        if (dv === 255) continue;
        const a = dv - 0.5 <= R * 0.5 ? 1 : Math.max(0, 1 - (dv - 0.5 - R * 0.5) / (R * 0.5));
        if (a <= 0) continue;
        const i = ((y + y0) * sw + x + x0) * 4;
        out[i] = C[0];
        out[i + 1] = C[1];
        out[i + 2] = C[2];
        out[i + 3] = Math.round(255 * a * Math.min(1, d[i + 3]! / 255));
      }
  }
  return out;
}

type ImageLike = CanvasImageSource & { width: number; height: number };

export interface CharRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

function charLook(w: number, o: CharOptions): CharOptions {
  return { cell: Math.max(2, Math.round(w / 500)), ...o };
}

export const SCAN_W = 512;
export function scanSize(w: number, h: number): { w: number; h: number; scale: number } {
  const scale = Math.min(1, SCAN_W / Math.max(1, w));
  return { w: Math.max(1, Math.round(w * scale)), h: Math.max(1, Math.round(h * scale)), scale };
}

export function charCanvas(img: ImageLike, o: CharOptions = {}, rect?: CharRect): HTMLCanvasElement {
  const r = rect ?? { x: 0, y: 0, w: img.width, h: img.height };
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(r.w));
  c.height = Math.max(1, Math.round(r.h));
  const g = c.getContext("2d", { willReadFrequently: true })!;
  g.drawImage(img, r.x, r.y, r.w, r.h, 0, 0, c.width, c.height);
  const data = g.getImageData(0, 0, c.width, c.height);
  charPixels(data.data, c.width, c.height, charLook(c.width, o));
  g.putImageData(data, 0, 0);
  return c;
}

export function charKey(assetId: string, frame?: CharRect | string): string {
  if (frame === undefined) return `char|${assetId}`;
  return typeof frame === "string" ? `char|${assetId}|${frame}` : `char|${assetId}|${frame.x},${frame.y},${frame.w},${frame.h}`;
}

export const CHAR_BUDGET_MS = 3;
const CHAR_BAND_PX = 16384;
const CHAR_PROBE_PX = 2048;

export type CanvasMaker = (w: number, h: number) => HTMLCanvasElement | null;
const domCanvas: CanvasMaker = (w, h) => {
  if (typeof document === "undefined") return null;
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return c;
};

interface CharJob {
  key: string;
  img: ImageLike;
  rect: CharRect;
  o: CharOptions;
  c?: HTMLCanvasElement;
  g?: CanvasRenderingContext2D;
  planned?: boolean;
  small?: { data: ImageData; c: HTMLCanvasElement; g: CanvasRenderingContext2D; scale: number };
  pxMs?: number;
  rim?: HTMLCanvasElement | null;
  y: number;
  ms: number;
}

export interface CharStats {
  bakes: number;
  lastBakeMs: number;
  maxPumpMs: number;
  lastBakeFrames: number;
  maxStepMs: { copy: number; scan: number; plan: number; band: number };
}

export class CharCache<T = HTMLCanvasElement> {
  private map = new Map<string, T | null>();
  private queue: CharJob[] = [];
  version = 0;
  epoch = 0;
  readonly stats: CharStats = { bakes: 0, lastBakeMs: 0, maxPumpMs: 0, lastBakeFrames: 0, maxStepMs: { copy: 0, scan: 0, plan: 0, band: 0 } };
  private stepMax(kind: keyof CharStats["maxStepMs"], ms: number): void {
    if (ms > this.stats.maxStepMs[kind]) this.stats.maxStepMs[kind] = ms;
  }
  private frames = new Map<string, number>();

  constructor(
    private wrap: (c: HTMLCanvasElement) => T = (c) => c as unknown as T,
    private drop: (t: T) => void = () => undefined,
    private canvasOf: CanvasMaker = domCanvas,
    private now: () => number = () => (typeof performance !== "undefined" ? performance.now() : Date.now()),
  ) {}

  get(assetId: string, img: ImageLike, frame?: CharRect, o: CharOptions = {}): T | null {
    const k = charKey(assetId, frame);
    if (this.map.has(k)) return this.map.get(k)!;
    let job = this.queue.find((j) => j.key === k);
    if (job) this.queue.splice(this.queue.indexOf(job), 1);
    else job = this.job(k, assetId, img, frame, o);
    while (!this.step(job, Infinity));
    return this.map.get(k) ?? null;
  }

  want(assetId: string, img: ImageLike, frame?: CharRect, o: CharOptions = {}): T | null | undefined {
    const k = charKey(assetId, frame);
    if (this.map.has(k)) return this.map.get(k)!;
    if (!this.queue.some((j) => j.key === k)) this.queue.push(this.job(k, assetId, img, frame, o));
    return undefined;
  }

  rim(assetId: string, frame?: CharRect): T | null | undefined {
    const k = charKey(assetId, frame);
    if (!this.map.has(k)) return undefined;
    return this.map.get(`rim|${k}`) ?? null;
  }

  pump(budgetMs = CHAR_BUDGET_MS): number {
    if (!this.queue.length) return 0;
    const t0 = this.now();
    const until = t0 + budgetMs;
    let done = 0;
    for (const j of this.queue) this.frames.set(j.key, (this.frames.get(j.key) ?? 0) + 1);
    while (this.queue.length && this.now() < until) {
      const j = this.queue[0]!;
      if (this.step(j, until)) {
        this.queue.shift();
        done++;
      }
    }
    this.stats.maxPumpMs = Math.max(this.stats.maxPumpMs, this.now() - t0);
    return done;
  }

  get pending(): number {
    return this.queue.length;
  }

  private job(key: string, assetId: string, img: ImageLike, frame: CharRect | undefined, o: CharOptions): CharJob {
    return { key, img, rect: frame ?? { x: 0, y: 0, w: img.width, h: img.height }, o: { seed: seedOf(assetId), ...o }, y: 0, ms: 0 };
  }

  private step(j: CharJob, until: number): boolean {
    const t0 = this.now();
    try {
      if (!j.g) {
        const w = Math.max(1, Math.round(j.rect.w)), h = Math.max(1, Math.round(j.rect.h));
        const c = this.canvasOf(w, h);
        const g = c?.getContext("2d", { willReadFrequently: true }) as CanvasRenderingContext2D | null | undefined;
        if (!c || !g) return this.settle(j, null, t0);
        g.drawImage(j.img, j.rect.x, j.rect.y, j.rect.w, j.rect.h, 0, 0, w, h);
        j.c = c;
        j.g = g;
        j.o = charLook(w, j.o);
        const dt = this.now() - t0;
        this.stepMax("copy", dt);
        j.ms += dt;
        return false;
      }
      const { width: w, height: h } = j.c!;
      if (!j.planned && !j.small) {
        const s = scanSize(w, h);
        const sc = this.canvasOf(s.w, s.h);
        const sg = sc?.getContext("2d", { willReadFrequently: true }) as CanvasRenderingContext2D | null | undefined;
        if (sc && sg) {
          sg.drawImage(j.c!, 0, 0, w, h, 0, 0, s.w, s.h);
          j.small = { data: sg.getImageData(0, 0, s.w, s.h), c: sc, g: sg, scale: s.scale };
        } else j.planned = true;
        const dt = this.now() - t0;
        this.stepMax("scan", dt);
        j.ms += dt;
        return false;
      }
      const frames = j.o.frames?.length ? j.o.frames : [{ x: 0, y: 0, w, h, wheels: false }];
      if (!j.planned && !j.o.plan && !j.o.rimOnly) {
        const small = j.small!.data;
        j.o = { ...j.o, plan: planFrames(small.data, small.width, small.height, j.small!.scale, frames) };
        const dt = this.now() - t0;
        this.stepMax("plan", dt);
        j.ms += dt;
        return false;
      }
      if (!j.planned) {
        j.planned = true;
        const sm = j.small!;
        j.small = undefined;
        const small = sm.data;
        if (j.o.rim) {
          small.data.set(rimPixels(small.data, small.width, small.height, sm.scale, frames));
          sm.g.putImageData(small, 0, 0);
          j.rim = sm.c;
        }
        this.stepMax("plan", this.now() - t0);
        if (j.o.rimOnly) {
          const rim = j.rim ? this.wrap(j.rim) : null;
          this.map.set(`rim|${j.key}`, rim);
          return this.settle(j, null, t0);
        }
        j.ms += this.now() - t0;
        return false;
      }
      const most = Math.max(1, Math.floor(CHAR_BAND_PX / w));
      let at = t0;
      do {
        const left = until - at;
        const fit = j.pxMs ? Math.floor(left / (j.pxMs * w)) : Math.floor(CHAR_PROBE_PX / w);
        const n = Math.min(Number.isFinite(left) ? Math.max(1, Math.min(most, fit)) : most, h - j.y);
        const data = j.g.getImageData(0, j.y, w, n);
        charPixels(data.data, w, n, j.o, j.y);
        j.g.putImageData(data, 0, j.y);
        j.y += n;
        const t = this.now();
        this.stepMax("band", t - at);
        const per = (t - at) / (n * w);
        j.pxMs = j.pxMs ? j.pxMs * 0.5 + per * 0.5 : per;
        at = t;
      } while (j.y < h && at < until);
      if (j.y < h) {
        j.ms += this.now() - t0;
        return false;
      }
      if (j.rim) this.map.set(`rim|${j.key}`, this.wrap(j.rim));
      return this.settle(j, this.wrap(j.c!), t0);
    } catch {
      return this.settle(j, null, t0);
    }
  }

  private settle(j: CharJob, out: T | null, t0: number): true {
    j.ms += this.now() - t0;
    this.map.set(j.key, out);
    this.version++;
    this.stats.bakes++;
    this.stats.lastBakeMs = j.ms;
    this.stats.lastBakeFrames = this.frames.get(j.key) ?? 1;
    this.frames.delete(j.key);
    return true;
  }

  has(assetId: string, frame?: CharRect): boolean {
    return this.map.has(charKey(assetId, frame));
  }

  get size(): number {
    let n = 0;
    for (const k of this.map.keys()) if (!k.startsWith("rim|")) n++;
    return n;
  }

  clear(): void {
    for (const t of this.map.values()) if (t) this.drop(t);
    this.map.clear();
    this.queue = [];
    this.frames.clear();
    this.epoch++;
  }
}

export function seedOf(id: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 0x01000193);
  return h >>> 0;
}

export function crumpleOf(id: number): { squash: number; lean: number; sink: number; belly: number } {
  return { squash: WRECK_CRUMPLE.squash, lean: id % 2 ? WRECK_CRUMPLE.lean : -WRECK_CRUMPLE.lean, sink: WRECK_CRUMPLE.sink, belly: WRECK_CRUMPLE.belly };
}
