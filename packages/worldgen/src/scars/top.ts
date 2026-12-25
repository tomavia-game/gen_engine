import { SCARS, Tile, slot, type Decor } from "@gen/spec";
import { at, attempt, free, put, type Sketch } from "./sketch";
import type { TopLabels } from "./topProof";

const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const;

export interface TopWork extends Sketch {
  base: TopLabels;
  lived: ReadonlySet<number>;
  loose: Uint8Array;
}

const open = (s: TopWork, x: number, y: number) => at(s, x, y) === Tile.Empty && free(s, x, y) && s.lived.has(s.base[0]![y * s.area.w + x]!);
const wall = (s: Sketch, x: number, y: number) => at(s, x, y) === Tile.Solid && free(s, x, y);
const inner = (s: Sketch, x: number, y: number) => x >= 2 && y >= 2 && x < s.area.w - 2 && y < s.area.h - 2;

function spot(s: TopWork): [number, number] {
  return [s.rng.int(2, s.area.w - 3), s.rng.int(2, s.area.h - 3)];
}

function edges(s: TopWork): [number, number, number, number][] {
  const out: [number, number, number, number][] = [];
  for (let y = 2; y < s.area.h - 2; y++) for (let x = 2; x < s.area.w - 2; x++) {
    if (!open(s, x, y)) continue;
    for (const [dx, dy] of DIRS) if (wall(s, x + dx, y + dy) && open(s, x + Math.abs(dy), y + Math.abs(dx))) out.push([x, y, dx, dy]);
  }
  return s.rng.shuffle(out);
}

function steps(s: TopWork, x0: number, y0: number): Int32Array {
  const { w, h } = s.area;
  const far = new Int32Array(w * h).fill(-1);
  const q = [y0 * w + x0];
  far[q[0]!] = 0;
  for (let k = 0; k < q.length; k++) {
    const i = q[k]!;
    const x = i % w, y = (i - x) / w;
    for (const [dx, dy] of DIRS) {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
      const n = ny * w + nx;
      if (far[n] !== -1 || at(s, nx, ny) !== Tile.Empty || !s.base[0]![n]) continue;
      far[n] = far[i]! + 1;
      q.push(n);
    }
  }
  return far;
}

interface Cut {
  a: [number, number];
  b: [number, number];
  cells: [number, number][];
  far: Int32Array;
  saves: number;
}

function bestCut(s: TopWork): Cut | null {
  const { w } = s.area;
  let best: Cut | null = null;
  let walks = 0;
  for (const [x, y, dx, dy] of edges(s)) {
    if (walks >= SCARS.shortcutTries) break;
    const [px, py] = [Math.abs(dy), Math.abs(dx)];
    const cells: [number, number][] = [];
    let k = 1;
    while (k <= SCARS.shortcutWall && [0, 1].every((o) => wall(s, x + dx * k + px * o, y + dy * k + py * o) && inner(s, x + dx * k + px * o, y + dy * k + py * o))) {
      for (const o of [0, 1]) cells.push([x + dx * k + px * o, y + dy * k + py * o]);
      k++;
    }
    const [bx, by] = [x + dx * k, y + dy * k];
    if (k < 2 || !open(s, bx, by) || !open(s, bx + px, by + py)) continue;
    if (s.base.some((l) => l[y * w + x] !== l[by * w + bx])) continue;
    walks++;
    const far = steps(s, x, y);
    const saves = far[by * w + bx]! - k;
    if (saves >= SCARS.shortcutSaves && saves > (best?.saves ?? 0)) best = { a: [x, y], b: [bx, by], cells, far, saves };
  }
  return best;
}

export function shortcut(s: TopWork, closeOld: boolean): boolean {
  const cut = bestCut(s);
  if (!cut) return false;
  const done = attempt(s, () => {
    for (const [x, y] of cut.cells) put(s, x, y, Tile.Empty);
    const [x, y] = cut.cells[Math.floor(cut.cells.length / 2)]!;
    s.opens.push({ what: "shortcut", x: x + 0.5, y: y + 0.5 });
    return true;
  });
  if (done && closeOld) closeWay(s, cut);
  return done;
}

function closeWay(s: TopWork, cut: Cut): void {
  const { w } = s.area;
  const path: [number, number][] = [];
  let [x, y] = cut.b;
  while (cut.far[y * w + x]! > 0) {
    const next = DIRS.map(([dx, dy]) => [x + dx, y + dy] as [number, number]).find(([nx, ny]) => cut.far[ny * w + nx] === cut.far[y * w + x]! - 1);
    if (!next) return;
    [x, y] = next;
    path.push([x, y]);
  }
  for (const [cx, cy] of s.rng.shuffle(path).slice(0, SCARS.shortcutTries)) {
    for (const [px, py] of [[1, 0], [0, 1]] as const) {
      const run: [number, number][] = [];
      for (const way of [1, -1]) for (let k = way === 1 ? 0 : 1; k <= SCARS.closeWidth; k++) {
        const c: [number, number] = [cx + px * k * way, cy + py * k * way];
        if (at(s, ...c) === Tile.Solid) break;
        run.push(c);
      }
      if (run.length > SCARS.closeWidth || run.some(([rx, ry]) => !open(s, rx, ry))) continue;
      if (attempt(s, () => {
        for (const [rx, ry] of run) put(s, rx, ry, Tile.Solid);
        s.closes.push({ what: "way", x: cx + 0.5, y: cy + 0.5 });
        return true;
      })) return;
    }
  }
}

export function pocket(s: TopWork, item: string): boolean {
  let tries = 0;
  for (const [x, y, dx, dy] of edges(s)) {
    if (tries >= SCARS.pocketTries) return false;
    const [px, py] = [Math.abs(dy), Math.abs(dx)];
    let solid = true;
    for (let k = 1; k <= SCARS.pocketDepth + 1 && solid; k++) for (let o = -1; o <= 2; o++) {
      const [cx, cy] = [x + dx * k + px * o, y + dy * k + py * o];
      const shell = k > SCARS.pocketDepth || o < 0 || o > 1;
      if (shell ? at(s, cx, cy) !== Tile.Solid : !wall(s, cx, cy)) solid = false;
      if (!inner(s, cx, cy)) solid = false;
    }
    if (!solid) continue;
    tries++;
    if (attempt(s, () => {
      for (let k = 1; k <= SCARS.pocketDepth; k++) for (const o of [0, 1]) put(s, x + dx * k + px * o, y + dy * k + py * o, Tile.Empty);
      const [cx, cy] = [x + dx * SCARS.pocketDepth + 0.5, y + dy * SCARS.pocketDepth + 0.5];
      if (item) chest(s, cx, cy, item);
      s.opens.push({ what: "secret", x: cx, y: cy });
      return true;
    })) return true;
  }
  return false;
}

export function chest(s: Sketch, x: number, y: number, item: string): void {
  const uid = `s:${s.id}:${s.spawns.length}`;
  s.spawns.push({ uid, kind: "object", ref: `${s.area.regionId}_chest_${s.id}`, objectType: "chest", x, y, props: { item } });
}

export function blobs(s: TopWork, n: number, tile: number, shape: "small" | "low"): number {
  let done = 0;
  for (let t = 0; t < n * 6 && done < n; t++) {
    const [x, y] = spot(s);
    const [bw, bh] = shape === "low" ? [s.rng.int(1, 2), 1] : s.rng.pick([[2, 1], [1, 2], [2, 2]] as const);
    let ok = true;
    for (let yy = y; yy < y + bh; yy++) for (let xx = x; xx < x + bw; xx++) if (!open(s, xx, yy)) ok = false;
    if (!ok) continue;
    if (attempt(s, () => {
      for (let yy = y; yy < y + bh; yy++) for (let xx = x; xx < x + bw; xx++) put(s, xx, yy, tile);
      return true;
    })) done++;
  }
  return done;
}

export function pools(s: TopWork, n: number): number {
  let done = 0;
  for (let t = 0; t < n * 6 && done < n; t++) {
    const [x, y] = spot(s);
    if (!open(s, x, y)) continue;
    const size = s.rng.int(SCARS.poolMin, SCARS.poolMax);
    const cells: [number, number][] = [[x, y]];
    const seen = new Set([y * s.area.w + x]);
    for (let k = 0; k < cells.length && cells.length < size; k++) {
      for (const [dx, dy] of DIRS) {
        const [nx, ny] = [cells[k]![0] + dx, cells[k]![1] + dy];
        const i = ny * s.area.w + nx;
        if (seen.has(i) || cells.length >= size || !open(s, nx, ny) || s.rng.chance(0.2)) continue;
        seen.add(i);
        cells.push([nx, ny]);
      }
    }
    if (cells.length < SCARS.poolMin) continue;
    if (attempt(s, () => {
      for (const c of cells) put(s, ...c, Tile.Water);
      return true;
    })) done++;
  }
  return done;
}

export function swap(s: TopWork, from: number, to: number): number {
  const { w, h } = s.area;
  const seen = new Uint8Array(w * h);
  let done = 0;
  for (let i = 0; i < w * h; i++) {
    if (seen[i] || at(s, i % w, Math.floor(i / w)) !== from) continue;
    const body = [i];
    seen[i] = 1;
    for (let k = 0; k < body.length; k++) {
      const x = body[k]! % w, y = (body[k]! - x) / w;
      for (const [dx, dy] of DIRS) {
        const n = (y + dy) * w + x + dx;
        if (x + dx < 0 || y + dy < 0 || x + dx >= w || y + dy >= h || seen[n] || at(s, x + dx, y + dy) !== from) continue;
        seen[n] = 1;
        body.push(n);
      }
    }
    if (attempt(s, () => {
      let some = false;
      for (const c of body) if (!s.taken[c]) (s.tiles.set(c, to), (some = true));
      return some;
    })) done++;
  }
  return done;
}

export function lamps(s: Sketch, n: number, category: "light" | "bush" | "small", glow: boolean): void {
  let done = 0;
  for (let t = 0; t < n * 12 && done < n; t++) {
    const x = s.rng.int(2, s.area.w - 3), y = s.rng.int(2, s.area.h - 3);
    if (at(s, x, y) !== Tile.Empty || at(s, x, y - 1) !== Tile.Solid || !free(s, x, y)) continue;
    const d: Decor = { key: slot.prop(s.area.biome, category), x: x + 0.5, y: y + 0.5, layer: "mid", scale: 1, flip: s.rng.chance(0.5) };
    if (glow) d.light = { r: 5, color: "#ffd28a" };
    s.decor.push(d);
    done++;
  }
}
