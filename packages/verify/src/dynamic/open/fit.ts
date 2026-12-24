import { Tile, type Area, type EntityView, type Sim, type Vec2 } from "@gen/spec";
import { AStar } from "../grid";
import { polyLength, type Route } from "./roads";

const Q = 2;
const TIGHT = 2;
const DIAGONAL = Math.SQRT2;

const stops = (t: number, kind: string): boolean =>
  t === Tile.Solid || t === Tile.Breakable || t === Tile.Hazard || (t === Tile.Low && kind !== "mount") || ((t === Tile.Water || t === Tile.Pit) && kind !== "hover");

export interface Fit {
  x: number;
  y: number;
  size: number;
  kind: string;
}

function footing(area: Area, sim: Sim, to: Vec2, steps: number): Set<number> {
  const first = Math.floor(to.y) * area.w + Math.floor(to.x);
  const seen = new Set([first]);
  let ring = [first];
  for (let n = 0; n < steps && ring.length; n++) {
    const next: number[] = [];
    for (const i of ring)
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
        const x = (i % area.w) + dx;
        const y = Math.floor(i / area.w) + dy;
        const j = y * area.w + x;
        if (x < 0 || y < 0 || x >= area.w || y >= area.h || seen.has(j) || stops(area.tiles[j]!, "walker") || sim.solidAt(x + 0.5, y + 0.5)) continue;
        seen.add(j);
        next.push(j);
      }
    ring = next;
  }
  return seen;
}

export function fitRoute(area: Area, sim: Sim, from: Fit, to: Vec2, within: number, parked: readonly EntityView[] = []): Route | null {
  const W = area.w * Q + 1;
  const H = area.h * Q + 1;
  const sum = new Int32Array((area.w + 1) * (area.h + 1));
  const at = (x: number, y: number) => y * (area.w + 1) + x;
  for (let y = 0; y < area.h; y++)
    for (let x = 0; x < area.w; x++) {
      const t = area.tiles[y * area.w + x]!;
      const live = sim.solidAt(x + 0.5, y + 0.5);
      const wall = t === Tile.Solid || t === Tile.Breakable;
      const shut = live || (!wall && stops(t, from.kind));
      sum[at(x + 1, y + 1)] = sum[at(x, y + 1)]! + sum[at(x + 1, y)]! - sum[at(x, y)]! + (shut ? 1 : 0);
    }
  const clear = (x: number, y: number, size: number): boolean => {
    const r = size / 2 - 1e-4;
    const x0 = Math.floor(x - r);
    const y0 = Math.floor(y - r);
    const x1 = Math.floor(x + r) + 1;
    const y1 = Math.floor(y + r) + 1;
    if (x0 < 0 || y0 < 0 || x1 > area.w || y1 > area.h) return false;
    return sum[at(x1, y1)]! - sum[at(x0, y1)]! - sum[at(x1, y0)]! + sum[at(x0, y0)]! === 0;
  };
  const beside = (x: number, y: number) => parked.some((e) => Math.max(Math.abs(e.x - x), Math.abs(e.y - y)) < (Math.max(e.w, e.h) + from.size) / 2);
  const state = new Uint8Array(W * H);
  const open = (i: number): boolean => {
    if (!state[i]) state[i] = clear((i % W) / Q, Math.floor(i / W) / Q, from.size) && !beside((i % W) / Q, Math.floor(i / W) / Q) ? 1 : 2;
    return state[i] === 1;
  };
  let start = -1;
  let sd = Infinity;
  for (let y = Math.floor((from.y - 1.5) * Q); y <= (from.y + 1.5) * Q; y++)
    for (let x = Math.floor((from.x - 1.5) * Q); x <= (from.x + 1.5) * Q; x++) {
      if (x < 0 || y < 0 || x >= W || y >= H) continue;
      const d = Math.hypot(x / Q - from.x, y / Q - from.y);
      if (d < sd && open(y * W + x)) (sd = d), (start = y * W + x);
    }
  if (start < 0) return null;
  const left = (i: number) => Math.max(0, Math.hypot((i % W) / Q - to.x, Math.floor(i / W) / Q - to.y) - within);
  const near = footing(area, sim, to, within * 1.5 + 2);
  const ends = (i: number) => left(i) === 0 && near.has(Math.min(area.h - 1, Math.floor(i / W / Q)) * area.w + Math.min(area.w - 1, Math.floor((i % W) / Q)));
  const path = new AStar(W * H).search(start, ends, (i, push) => {
    const x = i % W;
    const y = Math.floor(i / W);
    for (let dy = -1; dy <= 1; dy++)
      for (let dx = -1; dx <= 1; dx++) {
        if ((!dx && !dy) || x + dx < 0 || y + dy < 0 || x + dx >= W || y + dy >= H) continue;
        const j = i + dy * W + dx;
        if (!open(j) || (dx && dy && (!open(i + dx) || !open(i + dy * W)))) continue;
        const roomy = clear((x + dx) / Q, (y + dy) / Q, from.size + 1.5);
        push(j, ((dx && dy ? DIAGONAL : 1) / Q) * (roomy ? 1 : TIGHT));
      }
  }, left, W * H);
  if (!path) return null;
  const points: Vec2[] = [{ x: from.x, y: from.y }];
  path.forEach((i, k) => {
    const a = path[k - 1];
    const b = path[k + 1];
    if (a !== undefined && b !== undefined && i - a === b - i) return;
    points.push({ x: (i % W) / Q, y: Math.floor(i / W) / Q });
  });
  return { points, length: polyLength(points) };
}
