export type Path = number[];

export const OP = { M: 0, L: 1, C: 2, Z: 3 } as const;
const SIZE = [3, 3, 7, 1] as const;

export type Map2 = (x: number, y: number) => readonly [number, number];

const TOKEN = /([MmLlHhVvCcSsQqTtAaZz])|(-?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?)/g;
const ARGS: Record<string, number> = { m: 2, l: 2, h: 1, v: 1, c: 6, s: 4, q: 4, t: 2, a: 7, z: 0 };

const parsed = new Map<string, Path>();

export function parsePath(d: string): Path {
  const have = parsed.get(d);
  if (have) return have;
  const out = parse(d);
  if (parsed.size > 20000) parsed.clear();
  parsed.set(d, out);
  return out;
}

function parse(d: string): Path {
  const out: Path = [];
  const toks: (string | number)[] = [];
  for (const m of d.matchAll(TOKEN)) toks.push(m[1] ?? Number(m[2]));
  let i = 0, cmd = "", x = 0, y = 0, sx = 0, sy = 0, px = 0, py = 0, prev = "";
  while (i < toks.length) {
    const t = toks[i]!;
    if (typeof t === "string") {
      cmd = t;
      i++;
    } else if (!cmd || cmd === "z" || cmd === "Z") break;
    const low = cmd.toLowerCase(), rel = cmd === low, n = ARGS[low]!;
    const a: number[] = [];
    while (a.length < n && typeof toks[i] === "number") a.push(toks[i++] as number);
    if (a.length < n) break;
    const ox = rel ? x : 0, oy = rel ? y : 0;
    if (low === "z") {
      out.push(OP.Z);
      x = sx;
      y = sy;
    } else if (low === "m") {
      x = sx = a[0]! + ox;
      y = sy = a[1]! + oy;
      out.push(OP.M, x, y);
      cmd = rel ? "l" : "L";
    } else if (low === "l" || low === "h" || low === "v") {
      if (low !== "v") x = a[0]! + ox;
      if (low === "l") y = a[1]! + oy;
      if (low === "v") y = a[0]! + oy;
      out.push(OP.L, x, y);
    } else if (low === "c" || low === "s") {
      const k = low === "c" ? 2 : 0;
      const c1x = low === "c" ? a[0]! + ox : /[cs]/.test(prev) ? 2 * x - px : x;
      const c1y = low === "c" ? a[1]! + oy : /[cs]/.test(prev) ? 2 * y - py : y;
      px = a[k]! + ox;
      py = a[k + 1]! + oy;
      x = a[k + 2]! + ox;
      y = a[k + 3]! + oy;
      out.push(OP.C, c1x, c1y, px, py, x, y);
    } else if (low === "q" || low === "t") {
      const qx = low === "q" ? a[0]! + ox : /[qt]/.test(prev) ? 2 * x - px : x;
      const qy = low === "q" ? a[1]! + oy : /[qt]/.test(prev) ? 2 * y - py : y;
      const k = low === "q" ? 2 : 0;
      const ex = a[k]! + ox, ey = a[k + 1]! + oy;
      out.push(OP.C, x + ((qx - x) * 2) / 3, y + ((qy - y) * 2) / 3, ex + ((qx - ex) * 2) / 3, ey + ((qy - ey) * 2) / 3, ex, ey);
      px = qx;
      py = qy;
      x = ex;
      y = ey;
    } else {
      const ex = a[5]! + ox, ey = a[6]! + oy;
      arc(out, x, y, Math.abs(a[0]!), Math.abs(a[1]!), (a[2]! * Math.PI) / 180, a[3]! !== 0, a[4]! !== 0, ex, ey);
      x = ex;
      y = ey;
    }
    prev = low;
  }
  return out;
}

function arc(out: Path, x1: number, y1: number, rx: number, ry: number, phi: number, large: boolean, sweep: boolean, x2: number, y2: number): void {
  if (rx < 1e-6 || ry < 1e-6) {
    out.push(OP.L, x2, y2);
    return;
  }
  const c = Math.cos(phi), s = Math.sin(phi);
  const dx = (x1 - x2) / 2, dy = (y1 - y2) / 2;
  const ux = c * dx + s * dy, uy = -s * dx + c * dy;
  const lam = (ux * ux) / (rx * rx) + (uy * uy) / (ry * ry);
  if (lam > 1) {
    rx *= Math.sqrt(lam);
    ry *= Math.sqrt(lam);
  }
  const den = rx * rx * uy * uy + ry * ry * ux * ux;
  const k = (large === sweep ? -1 : 1) * Math.sqrt(Math.max(0, (rx * rx * ry * ry - den) / (den || 1)));
  const cxp = (k * rx * uy) / ry, cyp = (-k * ry * ux) / rx;
  const cx = c * cxp - s * cyp + (x1 + x2) / 2, cy = s * cxp + c * cyp + (y1 + y2) / 2;
  const a0 = Math.atan2((uy - cyp) / ry, (ux - cxp) / rx);
  let da = Math.atan2((-uy - cyp) / ry, (-ux - cxp) / rx) - a0;
  if (sweep && da < 0) da += Math.PI * 2;
  if (!sweep && da > 0) da -= Math.PI * 2;
  const n = Math.max(1, Math.ceil(Math.abs(da) / (Math.PI / 2) - 1e-6));
  const st = da / n, h = (4 / 3) * Math.tan(st / 4);
  const at = (u: number, v: number): [number, number] => [cx + c * rx * u - s * ry * v, cy + s * rx * u + c * ry * v];
  for (let i = 0; i < n; i++) {
    const t0 = a0 + i * st, t1 = t0 + st;
    const c0 = Math.cos(t0), s0 = Math.sin(t0), c1 = Math.cos(t1), s1 = Math.sin(t1);
    const p1 = at(c0 - h * s0, s0 + h * c0), p2 = at(c1 + h * s1, s1 - h * c1);
    const p3 = i === n - 1 ? ([x2, y2] as const) : at(c1, s1);
    out.push(OP.C, p1[0], p1[1], p2[0], p2[1], p3[0], p3[1]);
  }
}

export function mapPath(p: Path, f: Map2): Path {
  const out: Path = new Array<number>(p.length);
  for (let i = 0; i < p.length; ) {
    const op = p[i]!, n = SIZE[op as 0]!;
    out[i] = op;
    for (let k = 1; k < n; k += 2) {
      const [x, y] = f(p[i + k]!, p[i + k + 1]!);
      out[i + k] = x;
      out[i + k + 1] = y;
    }
    i += n;
  }
  return out;
}

export function thinPath(p: Path, every: number): Path {
  const out: Path = [];
  for (let i = 0, seen = 0; i < p.length; ) {
    const op = p[i]!, n = SIZE[op as 0]!;
    if (op === OP.M || op === OP.Z || ++seen % every !== 0) out.push(...p.slice(i, i + n));
    i += n;
  }
  return out;
}

export interface PathSink {
  moveTo(x: number, y: number): void;
  lineTo(x: number, y: number): void;
  bezierCurveTo(a: number, b: number, c: number, d: number, x: number, y: number): void;
  closePath(): void;
}

export function tracePath(p: Path, g: PathSink, dx = 0, dy = 0): void {
  for (let i = 0; i < p.length; ) {
    const op = p[i]!;
    if (op === OP.M) g.moveTo(p[i + 1]! + dx, p[i + 2]! + dy);
    else if (op === OP.L) g.lineTo(p[i + 1]! + dx, p[i + 2]! + dy);
    else if (op === OP.C) g.bezierCurveTo(p[i + 1]! + dx, p[i + 2]! + dy, p[i + 3]! + dx, p[i + 4]! + dy, p[i + 5]! + dx, p[i + 6]! + dy);
    else g.closePath();
    i += SIZE[op as 0]!;
  }
}

const num = (n: number): string => String(Math.round(n * 10) / 10);

export function toD(p: Path): string {
  let s = "";
  for (let i = 0; i < p.length; ) {
    const op = p[i]!, n = SIZE[op as 0]!;
    s += "MLCZ"[op];
    for (let k = 1; k < n; k++) s += (k > 1 ? " " : "") + num(p[i + k]!);
    i += n;
  }
  return s;
}

export function polygons(p: Path, steps = 6): [number, number][][] {
  const out: [number, number][][] = [];
  let cur: [number, number][] = [];
  let x = 0, y = 0;
  for (let i = 0; i < p.length; ) {
    const op = p[i]!;
    if (op === OP.M) {
      if (cur.length > 2) out.push(cur);
      x = p[i + 1]!;
      y = p[i + 2]!;
      cur = [[x, y]];
    } else if (op === OP.L) {
      x = p[i + 1]!;
      y = p[i + 2]!;
      cur.push([x, y]);
    } else if (op === OP.C) {
      const [a, b, c, d, ex, ey] = [p[i + 1]!, p[i + 2]!, p[i + 3]!, p[i + 4]!, p[i + 5]!, p[i + 6]!];
      for (let k = 1; k <= steps; k++) {
        const t = k / steps, u = 1 - t;
        cur.push([u * u * u * x + 3 * u * u * t * a + 3 * u * t * t * c + t * t * t * ex, u * u * u * y + 3 * u * u * t * b + 3 * u * t * t * d + t * t * t * ey]);
      }
      x = ex;
      y = ey;
    }
    i += SIZE[op as 0]!;
  }
  if (cur.length > 2) out.push(cur);
  return out;
}

export interface Box {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

export const emptyBox = (): Box => ({ x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity });

export function grow(b: Box, p: Path): Box {
  for (const poly of polygons(p, 4))
    for (const [x, y] of poly) {
      if (x < b.x0) b.x0 = x;
      if (x > b.x1) b.x1 = x;
      if (y < b.y0) b.y0 = y;
      if (y > b.y1) b.y1 = y;
    }
  return b;
}

export const boundsOf = (...ps: Path[]): Box => ps.reduce(grow, emptyBox());

export function area(p: Path): number {
  let a = 0;
  for (const poly of polygons(p)) {
    let s = 0;
    for (let i = 0; i < poly.length; i++) {
      const [x0, y0] = poly[i]!, [x1, y1] = poly[(i + 1) % poly.length]!;
      s += x0 * y1 - x1 * y0;
    }
    a += Math.abs(s) / 2;
  }
  return a;
}

export function cutPath(p: Path, dx: number, dy: number): Path {
  const b = boundsOf(p);
  const pad = 40 + Math.abs(dx) + Math.abs(dy);
  const out: Path = [0, b.x0 - pad, b.y0 - pad, 1, b.x1 + pad, b.y0 - pad, 1, b.x1 + pad, b.y1 + pad, 1, b.x0 - pad, b.y1 + pad, 3];
  for (let i = 0; i < p.length; ) {
    const op = p[i]!, n = op === 2 ? 7 : op === 3 ? 1 : 3;
    out.push(op);
    for (let k = 1; k < n; k += 2) out.push(p[i + k]! + dx, p[i + k + 1]! + dy);
    i += n;
  }
  return out;
}
