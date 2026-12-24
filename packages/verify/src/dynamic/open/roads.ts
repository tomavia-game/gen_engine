import { districtAt, Tile, type Area, type RoadEdge, type RoadGraph, type Vec2 } from "@gen/spec";
import { AStar } from "../grid";

export type Mover = "foot" | "car" | "boat" | "hover";

export interface Route {
  points: Vec2[];
  length: number;
}

interface Adj {
  to: number;
  len: number;
  kind: RoadEdge["kind"];
  w: number;
  wet: number;
  open: boolean;
  shut: boolean;
}

const CUT_BESIDE = 3;

const BUCKET = 16;

export class RoadMap {
  readonly nodes: Vec2[];
  readonly adj: Adj[][];
  private astar: AStar;
  private buckets = new Map<number, number[]>();
  private cols: number;
  dry = false;

  constructor(readonly area: Area, graph: RoadGraph = area.open!.roads) {
    this.nodes = graph.nodes.map((n) => ({ x: n.x, y: n.y }));
    this.adj = this.nodes.map(() => []);
    for (const e of graph.edges) {
      const a = this.nodes[e.a];
      const b = this.nodes[e.b];
      if (!a || !b || e.a === e.b) continue;
      const len = Math.hypot(a.x - b.x, a.y - b.y);
      const wet = e.kind === "water" ? 1 : this.wetShare(a, b);
      this.adj[e.a]!.push({ to: e.b, len, kind: e.kind, w: e.w, wet, open: false, shut: false });
      this.adj[e.b]!.push({ to: e.a, len, kind: e.kind, w: e.w, wet, open: false, shut: false });
    }
    this.cols = Math.ceil(area.w / BUCKET);
    this.nodes.forEach((n, i) => {
      const k = Math.floor(n.y / BUCKET) * this.cols + Math.floor(n.x / BUCKET);
      const l = this.buckets.get(k);
      if (l) l.push(i);
      else this.buckets.set(k, [i]);
    });
    this.astar = new AStar(Math.max(1, this.nodes.length));
  }

  private wetShare(a: Vec2, b: Vec2): number {
    const area = this.area;
    const d = Math.hypot(b.x - a.x, b.y - a.y);
    const n = Math.max(1, Math.ceil(d / 0.5));
    let wet = 0;
    for (let i = 1; i < n; i++) {
      const x = Math.floor(a.x + ((b.x - a.x) * i) / n);
      const y = Math.floor(a.y + ((b.y - a.y) * i) / n);
      const t = x < 0 || y < 0 || x >= area.w || y >= area.h ? Tile.Solid : area.tiles[y * area.w + x]!;
      if (t === Tile.Water || t === Tile.Solid || t === Tile.Pit) wet++;
    }
    return wet / n;
  }

  refreshLive(solid: (x: number, y: number) => boolean): void {
    const area = this.area;
    const tile = (x: number, y: number) => (x < 0 || y < 0 || x >= area.w || y >= area.h ? Tile.Solid : area.tiles[Math.floor(y) * area.w + Math.floor(x)]!);
    const live = (x: number, y: number) => solid(Math.floor(x) + 0.5, Math.floor(y) + 0.5);
    const cut = (x: number, y: number) => tile(x, y) === Tile.Solid && !live(x, y);
    this.nodes.forEach((a, i) => {
      for (const e of this.adj[i]!) {
        if (e.kind === "water") continue;
        const b = this.nodes[e.to]!;
        const d = Math.hypot(b.x - a.x, b.y - a.y);
        const n = Math.max(1, Math.ceil(d));
        const px = -(b.y - a.y) / d;
        const py = (b.x - a.x) / d;
        let open = true;
        let shut = false;
        let ok: number[] | null = null;
        let wall = 0;
        for (let k = 1; k < n; k++) {
          const x = a.x + ((b.x - a.x) * k) / n;
          const y = a.y + ((b.y - a.y) * k) / n;
          const t = tile(x, y);
          if (t === Tile.Water || t === Tile.Pit) { open = false; ok = null; wall = 0; }
          else if (!live(x, y)) { ok = null; wall = 0; }
          else {
            const all: number[] = ok ?? Array.from({ length: 2 * CUT_BESIDE + 1 }, (_, j) => j - CUT_BESIDE).filter((o) => o !== 0);
            ok = all.filter((o) => cut(x + px * o, y + py * o));
            if (!ok.length) {
              open = false;
              if (++wall >= 2) shut = true;
            }
          }
        }
        e.open = open && e.wet > 0.05;
        e.shut = shut;
      }
    });
  }

  nearest(x: number, y: number, k = 4, mover: Mover = "foot"): number[] {
    const out: { i: number; d: number }[] = [];
    const bx = Math.floor(x / BUCKET);
    const by = Math.floor(y / BUCKET);
    const maxR = Math.ceil(Math.max(this.area.w, this.area.h) / BUCKET);
    for (let r = 0; r <= maxR; r++) {
      for (let dy = -r; dy <= r; dy++)
        for (let dx = -r; dx <= r; dx++) {
          if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
          for (const i of this.buckets.get((by + dy) * this.cols + (bx + dx)) ?? []) {
            if (bx + dx < 0 || bx + dx >= this.cols) continue;
            if (!this.adj[i]!.some((a) => usable(a.kind, mover))) continue;
            const n = this.nodes[i]!;
            out.push({ i, d: Math.hypot(n.x - x, n.y - y) });
          }
        }
      if (out.length >= k && r >= 1) {
        out.sort((a, b) => a.d - b.d || a.i - b.i);
        if (out[k - 1]!.d <= r * BUCKET) break;
      }
    }
    out.sort((a, b) => a.d - b.d || a.i - b.i);
    return out.slice(0, k).map((o) => o.i);
  }

  route(ax: number, ay: number, bx: number, by: number, mover: Mover = "foot"): Route | null {
    const direct = Math.hypot(bx - ax, by - ay);
    const sameDistrict = (x: number, y: number) => {
      const list = this.nearest(x, y, 10, mover);
      if (!this.area.open) return list.slice(0, 4);
      const d = districtAt(this.area, x, y);
      const inDistrict = (l: number[]) => l.filter((i) => districtAt(this.area, this.nodes[i]!.x, this.nodes[i]!.y) === d);
      let same = inDistrict(list);
      if (!same.length) same = inDistrict(this.nearest(x, y, 80, mover));
      return (same.length ? same : list).slice(0, 4);
    };
    const starts = sameDistrict(ax, ay);
    const goals = sameDistrict(bx, by);
    if (!starts.length || !goals.length) return null;
    const offRoad = mover === "foot" ? 1.3 : 2.5;
    const goalCost = new Map<number, number>();
    const goalVia = new Map<number, Vec2 | undefined>();
    for (const g of goals) {
      const acc = this.access(bx, by, g, offRoad, mover);
      goalCost.set(g, acc.cost);
      goalVia.set(g, acc.via);
    }
    const n = this.nodes.length;
    let best: { path: number[]; cost: number; sVia?: Vec2; gVia?: Vec2 } | null = null;
    for (const s of starts) {
      const sAcc = this.access(ax, ay, s, offRoad, mover);
      const access = sAcc.cost;
      for (const [gi, gc] of goalCost) {
        if (best && access + gc >= best.cost) continue;
        const gx = this.nodes[gi]!.x;
        const gy = this.nodes[gi]!.y;
        const path = this.astar.search(s, (i) => i === gi, (i, push) => {
          for (const a of this.adj[i]!) {
            if (!usable(a.kind, mover)) continue;
            push(a.to, a.len * edgeCost(a, mover));
          }
        }, (i) => Math.hypot(this.nodes[i]!.x - gx, this.nodes[i]!.y - gy) * 0.85, n * 4);
        if (!path) continue;
        const cost = access + this.astar.cost(gi) + gc;
        if (!best || cost < best.cost) best = { path, cost, sVia: sAcc.via, gVia: goalVia.get(gi) };
      }
    }
    if (!best) return null;
    void direct;
    const mid = best.path.map((i) => ({ ...this.nodes[i]! }));
    const behind = (v: Vec2, a: Vec2, b: Vec2) => {
      const l1 = Math.hypot(a.x - v.x, a.y - v.y);
      const l2 = Math.hypot(b.x - a.x, b.y - a.y);
      return l1 > 1e-6 && l2 > 1e-6 && ((a.x - v.x) * (b.x - a.x) + (a.y - v.y) * (b.y - a.y)) / (l1 * l2) < -0.5;
    };
    const start = { x: ax, y: ay };
    const goal = { x: bx, y: by };
    if (best.sVia && mid.length && behind(best.sVia, mid[0]!, mid[1] ?? best.gVia ?? goal)) mid.shift();
    if (best.gVia && mid.length && behind(best.gVia, mid[mid.length - 1]!, mid[mid.length - 2] ?? best.sVia ?? start)) mid.pop();
    const points: Vec2[] = [{ x: ax, y: ay }, ...(best.sVia ? [best.sVia] : []), ...mid, ...(best.gVia ? [best.gVia] : []), { x: bx, y: by }];
    const pts = unbacktrack(simplify(points));
    return { points: pts, length: polyLength(pts) };
  }

  private access(x: number, y: number, i: number, offRoad: number, mover: Mover): { cost: number; via?: Vec2 } {
    const n = this.nodes[i]!;
    let best: { cost: number; via?: Vec2 } = { cost: Math.hypot(n.x - x, n.y - y) * offRoad * this.blockedMul(x, y, n.x, n.y, mover) };
    for (const a of this.adj[i]!) {
      if (!usable(a.kind, mover)) continue;
      const m = this.nodes[a.to]!;
      const dx = m.x - n.x;
      const dy = m.y - n.y;
      const l2 = dx * dx + dy * dy;
      if (l2 < 1) continue;
      const t = ((x - n.x) * dx + (y - n.y) * dy) / l2;
      if (t <= 0 || t >= 1) continue;
      const q = { x: n.x + dx * t, y: n.y + dy * t };
      const cost = Math.hypot(q.x - x, q.y - y) * offRoad * this.blockedMul(x, y, q.x, q.y, mover) + Math.sqrt(l2) * t * edgeCost(a, mover);
      if (cost < best.cost) best = { cost, via: q };
    }
    return best;
  }

  private blockedMul(ax: number, ay: number, bx: number, by: number, mover: Mover): number {
    const a = this.area;
    const d = Math.hypot(bx - ax, by - ay);
    const n = Math.ceil(d / 0.5);
    let blocked = 0;
    let water = 0;
    for (let i = 1; i < n; i++) {
      const x = Math.floor(ax + ((bx - ax) * i) / n);
      const y = Math.floor(ay + ((by - ay) * i) / n);
      const t = x < 0 || y < 0 || x >= a.w || y >= a.h ? Tile.Solid : a.tiles[y * a.w + x]!;
      if (t === Tile.Solid || t === Tile.Water || t === Tile.Low || t === Tile.Pit) blocked++;
      if (t === Tile.Water) water++;
    }
    if ((mover === "car" || (mover === "foot" && this.dry)) && water > 2) return 25;
    return blocked > 2 ? 4 : 1;
  }

  distance(ax: number, ay: number, bx: number, by: number, mover: Mover = "foot"): number {
    return this.route(ax, ay, bx, by, mover)?.length ?? Infinity;
  }
}

const usable = (kind: RoadEdge["kind"], mover: Mover): boolean => (mover === "hover" ? true : mover === "boat" ? kind === "water" : kind !== "water");

function edgeCost(a: Adj, mover: Mover): number {
  if (mover === "boat" || mover === "hover") return 1;
  const wet = (a.wet > 0.05 && !(a.open && mover === "foot")) || (a.shut && mover === "foot") ? 25 : 1;
  if (mover !== "car") return wet;
  return wet * (a.kind === "path" ? 2.2 : a.kind === "avenue" ? 0.9 : 1);
}

export function polyLength(p: readonly Vec2[]): number {
  let s = 0;
  for (let i = 1; i < p.length; i++) s += Math.hypot(p[i]!.x - p[i - 1]!.x, p[i]!.y - p[i - 1]!.y);
  return s;
}

function unbacktrack(p: Vec2[]): Vec2[] {
  const back = (a: Vec2, b: Vec2, c: Vec2) => {
    const l1 = Math.hypot(b.x - a.x, b.y - a.y);
    const l2 = Math.hypot(c.x - b.x, c.y - b.y);
    if (l1 > 8 || l1 < 1e-6 || l2 < 1e-6) return false;
    return ((b.x - a.x) * (c.x - b.x) + (b.y - a.y) * (c.y - b.y)) / (l1 * l2) < -0.5;
  };
  while (p.length > 3 && back(p[0]!, p[1]!, p[2]!)) p.splice(1, 1);
  const onSeg = (q: Vec2, a: Vec2, b: Vec2) => {
    const vx = b.x - a.x;
    const vy = b.y - a.y;
    const l2 = vx * vx + vy * vy;
    if (l2 < 1e-6) return false;
    const t = ((q.x - a.x) * vx + (q.y - a.y) * vy) / l2;
    return t > 0 && t < 1 && Math.hypot(a.x + vx * t - q.x, a.y + vy * t - q.y) < 3;
  };
  while (p.length > 3 && onSeg(p[0]!, p[1]!, p[2]!)) p.splice(1, 1);
  while (p.length > 3 && onSeg(p[p.length - 1]!, p[p.length - 2]!, p[p.length - 3]!)) p.splice(p.length - 2, 1);
  while (p.length > 3 && back(p[p.length - 1]!, p[p.length - 2]!, p[p.length - 3]!)) p.splice(p.length - 2, 1);
  return p;
}

function simplify(p: Vec2[]): Vec2[] {
  const out: Vec2[] = [];
  for (const q of p) {
    const l = out[out.length - 1];
    if (l && Math.abs(l.x - q.x) < 0.01 && Math.abs(l.y - q.y) < 0.01) continue;
    out.push(q);
  }
  return out;
}

export function along(p: readonly Vec2[], dist: number): Vec2 {
  let left = dist;
  for (let i = 1; i < p.length; i++) {
    const a = p[i - 1]!;
    const b = p[i]!;
    const d = Math.hypot(b.x - a.x, b.y - a.y);
    if (d >= left && d > 0) return { x: a.x + ((b.x - a.x) * left) / d, y: a.y + ((b.y - a.y) * left) / d };
    left -= d;
  }
  return { ...p[p.length - 1]! };
}

export function project(p: readonly Vec2[], x: number, y: number, maxAt = Infinity): { at: number; off: number } {
  let best = { at: 0, off: Infinity };
  let acc = 0;
  for (let i = 1; i < p.length && acc <= maxAt; i++) {
    const a = p[i - 1]!;
    const b = p[i]!;
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const l2 = dx * dx + dy * dy;
    const len = Math.sqrt(l2);
    const tMax = len > 0 ? Math.min(1, (maxAt - acc) / len) : 0;
    const t = l2 > 0 ? Math.max(0, Math.min(tMax, ((x - a.x) * dx + (y - a.y) * dy) / l2)) : 0;
    const off = Math.hypot(a.x + dx * t - x, a.y + dy * t - y);
    if (off < best.off) best = { at: acc + Math.sqrt(l2) * t, off };
    acc += Math.sqrt(l2);
  }
  return best;
}
