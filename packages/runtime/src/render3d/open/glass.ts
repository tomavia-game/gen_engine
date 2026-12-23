const G = 64;
export const ALPHA_WALL = 250;
export const ALPHA_GLASS = 205;
export const ALPHA_CURTAIN = 225;
export const ALPHA_PLAIN = 253;

export interface GlassFacade {
  mask: Uint8Array;
  curtain: boolean;
}

export function glassMask(px: Uint8ClampedArray | Uint8Array, size: number): Uint8Array | null {
  return glassFacade(px, size)?.mask ?? null;
}

export function glassFacade(px: Uint8ClampedArray | Uint8Array, size: number): GlassFacade | null {
  const cell = size / G;
  const rgb = new Float32Array(G * G * 3);
  for (let cy = 0; cy < G; cy++)
    for (let cx = 0; cx < G; cx++) {
      let r = 0, g = 0, b = 0, n = 0;
      for (let sy = 0; sy < 3; sy++)
        for (let sx = 0; sx < 3; sx++) {
          const x = Math.min(size - 1, Math.floor((cx + (sx + 0.5) / 3) * cell)), y = Math.min(size - 1, Math.floor((cy + (sy + 0.5) / 3) * cell));
          const k = (y * size + x) * 4;
          r += px[k]!;
          g += px[k + 1]!;
          b += px[k + 2]!;
          n++;
        }
      const o = (cy * G + cx) * 3;
      rgb[o] = r / n;
      rgb[o + 1] = g / n;
      rgb[o + 2] = b / n;
    }
  const median = (c: number) => {
    const v: number[] = [];
    for (let i = 0; i < G * G; i++) v.push(rgb[i * 3 + c]!);
    v.sort((a, b) => a - b);
    return v[v.length >> 1]!;
  };
  const wr = median(0), wg = median(1), wb = median(2);
  let m: Uint8Array = new Uint8Array(G * G);
  const frame = new Uint8Array(G * G);
  const glazing = new Uint8Array(G * G);
  const lumOf = (i: number) => 0.299 * rgb[i * 3]! + 0.587 * rgb[i * 3 + 1]! + 0.114 * rgb[i * 3 + 2]!;
  for (let i = 0; i < G * G; i++) {
    const r = rgb[i * 3]!, g = rgb[i * 3 + 1]!, b = rgb[i * 3 + 2]!;
    const lum = lumOf(i);
    const sat = Math.max(r, g, b) - Math.min(r, g, b);
    const d = Math.hypot(r - wr, g - wg, b - wb);
    frame[i] = lum > 200 && sat < 40 ? 1 : 0;
    m[i] = d > 48 && !frame[i] && lum > 22 ? 1 : 0;
    glazing[i] = d > WALL_NEAR || frame[i] || lum <= 22 ? 1 : 0;
  }
  m = majority(majority(m));
  let ca = 0, cb = 0, la = 0, lb = 0, na = 0;
  for (let i = 0; i < G * G; i++) {
    const cool = rgb[i * 3 + 2]! - rgb[i * 3]!;
    if (m[i]) (ca += cool), (la += lumOf(i)), na++;
    else (cb += cool), (lb += lumOf(i));
  }
  const nb = G * G - na;
  let curtain = false;
  if (na && nb && ca / na < cb / nb - 10 && la / na > lb / nb) {
    curtain = true;
    const inv = new Uint8Array(G * G);
    for (let i = 0; i < G * G; i++) inv[i] = m[i] || frame[i] ? 0 : 1;
    m = majority(majority(inv));
  }
  if (!curtain) m = wholeWindows(m, rgb, glazing);
  let share = 0;
  for (let i = 0; i < G * G; i++) share += m[i]!;
  share /= G * G;
  if (share < 0.03 || share > 0.75) return null;
  return { mask: m, curtain: curtain || share > 0.5 };
}

const WINDOW_SPAN = 0.6;
const FILL_PANES = 0.25;
const FILL_ONE = 0.6;
const WINDOW_MIN = 12;
const PANE_GAP = 6;
const PANE_COLOUR = 40;
const WALL_NEAR = 24;
const BAR_SHARE = 0.6;

interface Piece {
  cells: number[];
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  r: number;
  g: number;
  b: number;
}

function wholeWindows(m: Uint8Array, rgb: Float32Array, glazing: Uint8Array): Uint8Array {
  const pieces: Piece[] = [];
  const seen = new Uint8Array(G * G);
  const stack: number[] = [];
  for (let start = 0; start < G * G; start++) {
    if (!m[start] || seen[start]) continue;
    const p: Piece = { cells: [], x0: G, y0: G, x1: -1, y1: -1, r: 0, g: 0, b: 0 };
    stack.push(start);
    seen[start] = 1;
    while (stack.length) {
      const i = stack.pop()!;
      const x = i % G, y = (i - x) / G;
      p.cells.push(i);
      p.r += rgb[i * 3]!;
      p.g += rgb[i * 3 + 1]!;
      p.b += rgb[i * 3 + 2]!;
      if (x < p.x0) p.x0 = x;
      if (x > p.x1) p.x1 = x;
      if (y < p.y0) p.y0 = y;
      if (y > p.y1) p.y1 = y;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= G || ny >= G) continue;
        const j = ny * G + nx;
        if (m[j] && !seen[j]) (seen[j] = 1), stack.push(j);
      }
    }
    const n = p.cells.length;
    p.r /= n;
    p.g /= n;
    p.b /= n;
    pieces.push(p);
  }
  const parent = pieces.map((_, i) => i);
  const root = (i: number): number => (parent[i] === i ? i : (parent[i] = root(parent[i]!)));
  for (let a = 0; a < pieces.length; a++)
    for (let b = a + 1; b < pieces.length; b++) if (panesOfOne(pieces[a]!, pieces[b]!, m, glazing)) parent[root(a)] = root(b);
  const groups = new Map<number, { cells: number[]; pieces: number }>();
  for (let i = 0; i < pieces.length; i++) {
    const r = root(i);
    const g = groups.get(r);
    if (g) g.cells.push(...pieces[i]!.cells), g.pieces++;
    else groups.set(r, { cells: [...pieces[i]!.cells], pieces: 1 });
  }
  const out = new Uint8Array(G * G);
  for (const { cells, pieces: n } of groups.values()) {
    if (cells.length < 4) continue;
    let x0 = G, y0 = G, x1 = -1, y1 = -1;
    for (const i of cells) {
      const x = i % G, y = (i - x) / G;
      if (x < x0) x0 = x;
      if (x > x1) x1 = x;
      if (y < y0) y0 = y;
      if (y > y1) y1 = y;
    }
    const glass = cells.length;
    const w = x1 - x0 + 1, h = y1 - y0 + 1;
    if (glass >= WINDOW_MIN && Math.min(w, h) >= 3 && w <= G * WINDOW_SPAN && h <= G * WINDOW_SPAN && glass >= w * h * (n > 1 ? FILL_PANES : FILL_ONE)) {
      const has = new Uint8Array(G * G);
      for (const i of cells) has[i] = 1;
      const ix = Math.min(2, (x1 - x0) >> 2), iy = Math.min(2, (y1 - y0) >> 2);
      const cornerGlass = (cx: number, cy: number, sx: number, sy: number) => {
        for (let dy = 0; dy <= iy; dy++) for (let dx = 0; dx <= ix; dx++) if (has[(cy + sy * dy) * G + cx + sx * dx]) return true;
        return false;
      };
      const round = !cornerGlass(x0, y0, 1, 1) && !cornerGlass(x1, y0, -1, 1) && !cornerGlass(x0, y1, 1, -1) && !cornerGlass(x1, y1, -1, -1);
      const mx = (x0 + x1) / 2, my = (y0 + y1) / 2, rx = w / 2, ry = h / 2;
      for (let y = y0; y <= y1; y++)
        for (let x = x0; x <= x1; x++) {
          if (round && ((x - mx) / rx) ** 2 + ((y - my) / ry) ** 2 > 1) continue;
          out[y * G + x] = 1;
        }
    } else for (const i of cells) out[i] = 1;
  }
  return out;
}

function panesOfOne(a: Piece, b: Piece, m: Uint8Array, glazing: Uint8Array): boolean {
  const gx = Math.max(a.x0, b.x0) - Math.min(a.x1, b.x1) - 1, gy = Math.max(a.y0, b.y0) - Math.min(a.y1, b.y1) - 1;
  if (gx > PANE_GAP || gy > PANE_GAP) return false;
  if (Math.hypot(a.r - b.r, a.g - b.g, a.b - b.b) > PANE_COLOUR) return false;
  const span = (gap: number, a0: number, a1: number, b0: number, b1: number): [number, number] =>
    gap > 0 ? [Math.min(a1, b1) + 1, Math.max(a0, b0) - 1] : [Math.max(a0, b0), Math.min(a1, b1)];
  if (gx <= 0 && gy <= 0) return true;
  const [sx0, sx1] = span(gx, a.x0, a.x1, b.x0, b.x1), [sy0, sy1] = span(gy, a.y0, a.y1, b.y0, b.y1);
  let bars = 0, all = 0;
  for (let y = sy0; y <= sy1; y++)
    for (let x = sx0; x <= sx1; x++) {
      const i = y * G + x;
      all++;
      if (glazing[i] || m[i]) bars++;
    }
  return all > 0 && bars >= all * BAR_SHARE;
}

function majority(m: Uint8Array): Uint8Array {
  const n = new Uint8Array(G * G);
  for (let y = 0; y < G; y++)
    for (let x = 0; x < G; x++) {
      let c = 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) c += m[((y + dy + G) % G) * G + ((x + dx + G) % G)]!;
      n[y * G + x] = c >= 5 ? 1 : 0;
    }
  return n;
}

export const GLASS_GRID = G;
export const WINDOW_IDS = 12;
export const ALPHA_GLASS_MIN = ALPHA_GLASS - 2 * WINDOW_IDS + 1;

export function windowIds(mask: Uint8Array): Uint8Array {
  const out = new Uint8Array(G * G).fill(255);
  const ux = new Int32Array(G * G);
  let next = 0;
  const stack: number[] = [];
  for (let start = 0; start < G * G; start++) {
    if (!mask[start] || out[start] !== 255) continue;
    const cells: number[] = [];
    out[start] = 0;
    ux[start] = start % G;
    stack.push(start);
    while (stack.length) {
      const i = stack.pop()!;
      cells.push(i);
      const y = Math.floor(i / G);
      for (let dy = -2; dy <= 2; dy++)
        for (let dx = -2; dx <= 2; dx++) {
          const ny = y + dy;
          if (ny < 0 || ny >= G) continue;
          const nux = ux[i]! + dx;
          const j = ny * G + (((nux % G) + G) % G);
          if (!mask[j] || out[j] !== 255) continue;
          out[j] = 0;
          ux[j] = nux;
          stack.push(j);
        }
    }
    let left = Infinity;
    for (const i of cells) left = Math.min(left, ux[i]!);
    const id = next++ % WINDOW_IDS;
    for (const i of cells) out[i] = id + WINDOW_IDS * Math.min(1, Math.floor(ux[i]! / G) - Math.floor(left / G));
  }
  return out;
}

export function writeGlassAlpha(px: Uint8ClampedArray | Uint8Array, size: number, mask: Uint8Array | null, curtain = false): void {
  const cell = size / G;
  const ids = mask && !curtain ? windowIds(mask) : null;
  for (let y = 0; y < size; y++) {
    const row = Math.min(G - 1, Math.floor(y / cell)) * G;
    for (let x = 0; x < size; x++) {
      const k = (y * size + x) * 4 + 3;
      const c = row + Math.min(G - 1, Math.floor(x / cell));
      const glass = mask ? mask[c]! : 0;
      px[k] = Math.min(px[k]!, !mask ? ALPHA_PLAIN : glass ? (curtain ? ALPHA_CURTAIN : ALPHA_GLASS - ids![c]!) : ALPHA_WALL);
    }
  }
}
