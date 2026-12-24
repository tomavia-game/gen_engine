import type { Raster } from "@gen/assets/raster";

export const MIN_OPAQUE_SHARE = 0.01;
export const MIN_CLEAR_BORDER = 0.75;
export const MIN_CLEAR_IN_BOX = 0.5;
export const MAX_ASPECT_RATIO = 1.5;
export const MAX_AREA_RATIO = 1.6;
export const MIN_SOLIDITY_RATIO = 0.85;
export const MAX_OUTLINE_RATIO = 1.35;

const CLEAR = 8;
const OPAQUE = 128;

export interface Silhouette {
  aspect: number;
  area: number;
  clearInBox: number;
  solidity: number;
  outline: number;
}

export function silhouette(r: Raster): Silhouette | undefined {
  let x0 = r.w, y0 = r.h, x1 = -1, y1 = -1;
  const a = (x: number, y: number) => r.data[(y * r.w + x) * 4 + 3]!;
  for (let y = 0; y < r.h; y++) for (let x = 0; x < r.w; x++) if (a(x, y) > CLEAR) {
    if (x < x0) x0 = x;
    if (x > x1) x1 = x;
    if (y < y0) y0 = y;
    if (y > y1) y1 = y;
  }
  if (x1 < 0) return undefined;
  const w = x1 - x0 + 1, h = y1 - y0 + 1;
  const on = (x: number, y: number) => x >= 0 && y >= 0 && x < r.w && y < r.h && a(x, y) > OPAQUE;
  let opaque = 0, clear = 0, edge = 0;
  const pts: [number, number][] = [];
  for (let y = y0; y <= y1; y++) {
    let first = -1, last = -1;
    for (let x = x0; x <= x1; x++) {
      if (a(x, y) <= CLEAR) clear++;
      if (!on(x, y)) continue;
      opaque++;
      if (first < 0) first = x;
      last = x;
      if (!on(x + 1, y) || !on(x - 1, y) || !on(x, y + 1) || !on(x, y - 1)) edge++;
    }
    if (first >= 0) pts.push([first, y], [last + 1, y], [first, y + 1], [last + 1, y + 1]);
  }
  if (!opaque) return undefined;
  return { aspect: w / h, area: opaque / (h * h), clearInBox: clear / (w * h), solidity: opaque / Math.max(1, hullArea(pts)), outline: edge / Math.sqrt(opaque) };
}

function hullArea(input: [number, number][]): number {
  const pts = [...input].sort((p, q) => p[0] - q[0] || p[1] - q[1]);
  if (pts.length < 3) return 0;
  const cross = (o: [number, number], p: [number, number], q: [number, number]) => (p[0] - o[0]) * (q[1] - o[1]) - (p[1] - o[1]) * (q[0] - o[0]);
  const half = (list: [number, number][]) => {
    const out: [number, number][] = [];
    for (const p of list) {
      while (out.length >= 2 && cross(out[out.length - 2]!, out[out.length - 1]!, p) <= 0) out.pop();
      out.push(p);
    }
    return out.slice(0, -1);
  };
  const hull = [...half(pts), ...half([...pts].reverse())];
  let s = 0;
  for (let i = 0; i < hull.length; i++) {
    const p = hull[i]!, q = hull[(i + 1) % hull.length]!;
    s += p[0] * q[1] - q[0] * p[1];
  }
  return Math.abs(s) / 2;
}

function clearBorder(r: Raster): number {
  let n = 0, clear = 0;
  const at = (x: number, y: number) => (n++, r.data[(y * r.w + x) * 4 + 3]! <= CLEAR && clear++);
  for (let x = 0; x < r.w; x++) (at(x, 0), r.h > 1 && at(x, r.h - 1));
  for (let y = 1; y < r.h - 1; y++) (at(0, y), r.w > 1 && at(r.w - 1, y));
  return n ? clear / n : 0;
}

const ratio = (a: number, b: number) => (b > 0 ? a / b : Infinity);
const within = (a: number, b: number, max: number) => ratio(a, b) <= max && ratio(b, a) <= max;
const f2 = (x: number) => x.toFixed(2);

export interface StateImageVerdict {
  rejected?: string;
  pose?: Silhouette;
  base?: Silhouette;
}

export async function checkStateImage(pose: Uint8Array, baseFile: Uint8Array): Promise<StateImageVerdict> {
  const { decode, trim, resize } = await import("@gen/assets/raster");
  const raw = await decode(pose);
  let opaque = 0;
  for (let i = 3; i < raw.data.length; i += 4) if (raw.data[i]! > OPAQUE) opaque++;
  if (opaque < MIN_OPAQUE_SHARE * raw.w * raw.h) return { rejected: `empty: ${f2((100 * opaque) / (raw.w * raw.h))}% of the picture is opaque` };
  const border = clearBorder(raw);
  if (border < MIN_CLEAR_BORDER) return { rejected: `the background is not transparent: ${Math.round(border * 100)}% of the border is clear` };
  const baseImg = trim(await decode(baseFile));
  const base = silhouette(baseImg);
  if (!base) return {};
  const t = trim(raw);
  const s = baseImg.h / t.h;
  const p = silhouette(await resize(t, Math.max(1, t.w * s), baseImg.h));
  if (!p) return { rejected: "empty: no opaque figure", base };
  const out = { pose: p, base };
  if (p.clearInBox < MIN_CLEAR_IN_BOX * base.clearInBox)
    return { ...out, rejected: `the background is not transparent: ${Math.round(p.clearInBox * 100)}% of the figure's box is clear, the base sprite's ${Math.round(base.clearInBox * 100)}%` };
  if (!within(p.aspect, base.aspect, MAX_ASPECT_RATIO)) return { ...out, rejected: `another shape: box aspect ${f2(p.aspect)} against the base's ${f2(base.aspect)}` };
  if (!within(p.area, base.area, MAX_AREA_RATIO)) return { ...out, rejected: `another shape: opaque area ${f2(p.area)} against the base's ${f2(base.area)} (per height squared)` };
  if (p.solidity < MIN_SOLIDITY_RATIO * base.solidity || p.outline > MAX_OUTLINE_RATIO * base.outline)
    return { ...out, rejected: `another body: solidity ${f2(p.solidity)} against the base's ${f2(base.solidity)}, outline ${f2(p.outline)} against ${f2(base.outline)} (limbs or parts the sprite does not have)` };
  return out;
}

export const MAX_SECOND_FIGURE = 0.35;
const COUNT_SIDE = 128;

function figureAreas(r: Raster): number[] {
  const seen = new Uint8Array(r.w * r.h);
  const on = (i: number) => r.data[i * 4 + 3]! > OPAQUE;
  const areas: number[] = [];
  const stack: number[] = [];
  for (let s = 0; s < r.w * r.h; s++) {
    if (seen[s] || !on(s)) continue;
    let area = 0;
    seen[s] = 1;
    stack.push(s);
    while (stack.length) {
      const i = stack.pop()!;
      area++;
      const x = i % r.w, y = (i - x) / r.w;
      for (const [nx, ny] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]] as const) {
        if (nx < 0 || ny < 0 || nx >= r.w || ny >= r.h) continue;
        const j = ny * r.w + nx;
        if (!seen[j] && on(j)) (seen[j] = 1, stack.push(j));
      }
    }
    areas.push(area);
  }
  return areas.sort((a, b) => b - a);
}

export async function checkBaseSprite(image: Uint8Array, opts: { oneBody: boolean }): Promise<{ rejected?: string }> {
  const { decode, trim, resize } = await import("@gen/assets/raster");
  const raw = await decode(image);
  let opaque = 0;
  for (let i = 3; i < raw.data.length; i += 4) if (raw.data[i]! > OPAQUE) opaque++;
  if (opaque < MIN_OPAQUE_SHARE * raw.w * raw.h) return { rejected: `empty: ${f2((100 * opaque) / (raw.w * raw.h))}% of the picture is opaque` };
  const border = clearBorder(raw);
  if (border < MIN_CLEAR_BORDER) return { rejected: `the background is not transparent: ${Math.round(border * 100)}% of the border is clear` };
  if (opts.oneBody) {
    const t = trim(raw);
    const s = COUNT_SIDE / Math.max(t.w, t.h);
    const areas = figureAreas(s < 1 ? await resize(t, Math.max(1, Math.round(t.w * s)), Math.max(1, Math.round(t.h * s))) : t);
    if (areas.length > 1 && areas[1]! >= MAX_SECOND_FIGURE * areas[0]!) return { rejected: `more than one figure: a second separate shape ${Math.round((100 * areas[1]!) / areas[0]!)}% the size of the first` };
  }
  return {};
}
