import { SCARS, Tile, type Area, type Decor, type GameSpec, type ScarChange, type ScarWay, type Spawn } from "@gen/spec";
import type { Rng } from "../rng";

export interface Sketch {
  area: Area;
  spec: GameSpec;
  rng: Rng;
  id: string;
  tiles: Map<number, number>;
  hide: Set<string>;
  hideDecor: Set<number>;
  spawns: Spawn[];
  decor: Decor[];
  opens: ScarWay[];
  closes: ScarWay[];
  taken: Uint8Array;
  hosts: Map<string, { x: number; y: number }>;
  stands: (x: number, y: number) => boolean;
  proof: (s: Sketch) => boolean;
}

export const at = (s: Pick<Sketch, "area" | "tiles">, x: number, y: number): number => {
  const { w, h, tiles } = s.area;
  if (x < 0 || y < 0 || x >= w || y >= h) return Tile.Solid;
  const i = y * w + x;
  return s.tiles.get(i) ?? tiles[i]!;
};

export const free = (s: Sketch, x: number, y: number): boolean => x >= 0 && y >= 0 && x < s.area.w && y < s.area.h && !s.taken[y * s.area.w + x];

export function put(s: Sketch, x: number, y: number, t: number): void {
  s.tiles.set(y * s.area.w + x, t);
}

export function attempt(s: Sketch, propose: () => boolean): boolean {
  const tiles = new Map(s.tiles);
  const spawns = s.spawns.length;
  const decor = s.decor.length;
  const opens = s.opens.length;
  const closes = s.closes.length;
  if (propose() && s.proof(s)) return true;
  s.tiles = tiles;
  s.spawns.length = spawns;
  s.decor.length = decor;
  s.opens.length = opens;
  s.closes.length = closes;
  return false;
}

export function mark(area: Area, taken: Uint8Array, x: number, y: number, r: number): void {
  for (let yy = Math.floor(y) - r; yy <= Math.floor(y) + r; yy++)
    for (let xx = Math.floor(x) - r; xx <= Math.floor(x) + r; xx++) if (xx >= 0 && yy >= 0 && xx < area.w && yy < area.h) taken[yy * area.w + xx] = 1;
}

const FIGHTS = new Set(["boss", "miniboss", "ambush", "waves", "gauntlet", "puzzle", "hold"]);

export function protectedCells(area: Area, fights = FIGHTS): Uint8Array {
  const taken = new Uint8Array(area.w * area.h);
  const r = SCARS.keepClear;
  for (const s of area.spawns) {
    const hw = Math.ceil((s.props?.w ?? 1) / 2);
    const h = Math.ceil(s.props?.h ?? 1);
    for (let dy = -h; dy <= (area.view === "top" ? h : 0); dy++) for (let dx = -hw; dx <= hw; dx++) mark(area, taken, s.x + dx, s.y + dy, r);
    for (const p of s.props?.path ?? []) mark(area, taken, p.x, p.y, r);
    const path = s.props?.path;
    if (path && path.length > 1) for (let k = 1; k < path.length; k++) {
      const [a, b] = [path[k - 1]!, path[k]!];
      const n = Math.ceil(Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y)));
      for (let q = 0; q <= n; q++) mark(area, taken, a.x + ((b.x - a.x) * q) / Math.max(1, n), a.y + ((b.y - a.y) * q) / Math.max(1, n), r);
    }
  }
  for (const [name, p] of Object.entries(area.anchors)) mark(area, taken, p.x, p.y, name === "start" || name.startsWith("from:") || name.startsWith("to:") ? SCARS.arrivalClear : r);
  for (const e of area.exits) for (let y = e.rect.y; y < e.rect.y + e.rect.h; y++) for (let x = e.rect.x; x < e.rect.x + e.rect.w; x++) mark(area, taken, x, y, r + 1);
  for (const p of area.pads ?? []) mark(area, taken, p.x, p.y, r);
  for (const { rect, plan } of area.sites ?? []) {
    for (let y = rect.y; y < rect.y + rect.h; y++) for (let x = rect.x; x < rect.x + rect.w; x++) mark(area, taken, x, y, 1);
    for (const p of plan) mark(area, taken, p.x, p.y, r);
  }
  for (const l of area.links ?? []) for (const i of l.cells) mark(area, taken, i % area.w, Math.floor(i / area.w), 1);
  for (let i = 0; i < taken.length; i++) if (area.tiles[i] === Tile.Breakable) mark(area, taken, i % area.w, Math.floor(i / area.w), 1);
  for (const room of area.rooms) {
    if (!fights.has(room.beat) && !(room.seal && fights === FIGHTS)) continue;
    const { x, y, w, h } = room.rect;
    for (let yy = Math.floor(y) - 1; yy <= y + h; yy++) for (let xx = Math.floor(x) - 1; xx <= x + w; xx++) mark(area, taken, xx, yy, 0);
  }
  return taken;
}

export function nearestOf(area: Area, list: readonly number[], x: number, y: number, ok: (i: number) => boolean): number {
  for (let r = 1; r < 8; r++)
    for (let dy = -r; dy <= r; dy++)
      for (let dx = -r; dx <= r; dx++) {
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= area.w || ny >= area.h) continue;
        const i = ny * area.w + nx;
        if (list[i] && ok(i)) return list[i]!;
      }
  return list.find((m, i) => m && ok(i)) ?? 0;
}

export function settle(s: Sketch, kind: ScarChange["kind"], mood: Pick<ScarChange, "lighting" | "weather">): ScarChange {
  const { area } = s;
  const tiles: [number, number][] = [];
  const mat: [number, number][] = [];
  const floor: [number, number][] = [];
  for (const [i, t] of [...s.tiles].sort((a, b) => a[0] - b[0])) {
    if (area.tiles[i] === t) continue;
    tiles.push([i, t]);
    const x = i % area.w, y = Math.floor(i / area.w);
    const m = t === Tile.Empty || t === Tile.Water || t === Tile.Pit || t === Tile.Hazard ? 0 : nearestOf(area, area.mat, x, y, (k) => area.tiles[k] === (t === Tile.OneWay || t === Tile.Ladder ? Tile.OneWay : Tile.Solid)) || nearestOf(area, area.mat, x, y, () => true);
    if (m !== area.mat[i]) mat.push([i, m]);
    if (area.floor && !area.floor[i] && t !== Tile.Solid && t !== Tile.Pit) floor.push([i, nearestOf(area, area.floor, x, y, () => true)]);
  }
  const changed = new Set(tiles.map(([i]) => i));
  area.decor.forEach((d, i) => {
    const x = Math.floor(d.x), y = Math.floor(d.y - 0.01);
    if (d.layer !== "far" && (changed.has(y * area.w + x) || changed.has((y + 1) * area.w + x))) s.hideDecor.add(i);
  });
  return {
    kind, tiles, mat, hide: [...s.hide].sort(), spawns: s.spawns, opens: s.opens, closes: s.closes,
    ...(floor.length ? { floor } : {}), ...(s.decor.length ? { decor: s.decor } : {}), ...(s.hideDecor.size ? { hideDecor: [...s.hideDecor].sort((a, b) => a - b) } : {}), ...mood,
  };
}
