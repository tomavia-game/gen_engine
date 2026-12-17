/**
 * Long-range routes over an open area's road graph (`OpenArea.roads`): the map a
 * player reads from the minimap. The graph is one connected component and every
 * point-of-interest door is a node (packages/worldgen/README.md), so a route from
 * anywhere to anywhere is: walk to a nearby node, follow edges, walk off at the node
 * nearest the goal. Routes are only a guide for where to head; the local navigator
 * proves every step with the live collision.
 */
import { districtAt, Tile, type Area, type RoadEdge, type RoadGraph, type Vec2 } from "@gen/spec";
import { AStar } from "../grid";

/**
 * Who travels: on foot every edge but water lanes; a car prefers streets and avenues; a boat only water
 * lanes; a hover vehicle anything (it crosses water and land alike).
 */
export type Mover = "foot" | "car" | "boat" | "hover";

export interface Route {
  /** Points from the start to the goal (the start and goal themselves included). */
  points: Vec2[];
  /** Length in tiles along the points. */
  length: number;
}

interface Adj {
  to: number;
  len: number;
  kind: RoadEdge["kind"];
  w: number;
  /** Share of the edge's length over water or solid ground in the built map (0 for a bridge: road floor). */
  wet: number;
  /**
   * A walker can get through where this edge crosses solid ground, in the live world: the wall on its line has
   * been cut (a seal mined through, a barricade taken down), on the line or a step or two beside it. Set by
   * `RoadMap.refreshLive`; false until then, so an untouched world is routed exactly as the built map reads.
   */
  open: boolean;
  /**
   * The edge's line runs through a wall that stands: two or more solid cells in a row in the live world with no
   * cut beside them. The built map's share (`wet`) misses a thin wall on a long edge (two tiles of fifty are
   * under its threshold), and such an edge is no way for a walker however long it is. Set by `refreshLive`.
   */
  shut: boolean;
}

/** How far beside an edge's line a cut through a wall still counts as that edge's way through, in tiles. */
const CUT_BESIDE = 3;

const BUCKET = 16;

export class RoadMap {
  readonly nodes: Vec2[];
  readonly adj: Adj[][];
  private astar: AStar;
  private buckets = new Map<number, number[]>();
  private cols: number;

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

  /**
   * How much of a land edge runs over water or solid ground in the built map. Roads are drawn as floor, bridges
   * included, so a road edge is dry; an edge the generator drew across a river without a bridge (or through a
   * wall) is not walkable or drivable along its line, whatever its kind says.
   */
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

  /**
   * Reads the live world for the land edges that cross solid ground in the built map (wave 5c, Last Ferry Out:
   * the road through the Chained Gate the player had cut open cost as much as a road through a wall that still
   * stood, the shorter one won, and the walker paced at the wall until the playtest called the mission stuck).
   * An edge is open when every stretch of solid ground on its line has, at one sideways step of at most
   * `CUT_BESIDE` tiles, a CUT cell beside each of its cells: a cell that is solid in the built map and free now
   * (the cut may be a column beside the road's own line). Ground that was always free beside the line does not
   * count, so a world nobody has dug in is routed exactly as before. Water and pits on the line are never open.
   * The same walk marks an edge shut when a wall stands on its line (see `Adj.shut`).
   * Called when the world's blocks change.
   */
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
        // Offsets that still work for the stretch of blocked cells being walked; reset on a free cell.
        let ok: number[] | null = null;
        // Solid cells in a row with no cut beside them.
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

  /** Up to `k` nodes nearest a point (straight-line), nearest first, usable by the mover. */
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
      // Every node within r buckets is found once the ring beyond the k-th is searched.
      if (out.length >= k && r >= 1) {
        out.sort((a, b) => a.d - b.d || a.i - b.i);
        if (out[k - 1]!.d <= r * BUCKET) break;
      }
    }
    out.sort((a, b) => a.d - b.d || a.i - b.i);
    return out.slice(0, k).map((o) => o.i);
  }

  /**
   * Shortest route by road from (ax, ay) to (bx, by). Walking onto and off the graph
   * counts at a penalty (open ground is slower and may be blocked), so the route uses
   * roads wherever they help. Null when the graph has no usable nodes.
   */
  route(ax: number, ay: number, bx: number, by: number, mover: Mover = "foot"): Route | null {
    const direct = Math.hypot(bx - ax, by - ay);
    // Nodes on the far side of a district border (a wall, a river) are near but useless: keep the same district when possible.
    const sameDistrict = (x: number, y: number) => {
      const list = this.nearest(x, y, 10, mover);
      if (!this.area.open) return list.slice(0, 4);
      const d = districtAt(this.area, x, y);
      const inDistrict = (l: number[]) => l.filter((i) => districtAt(this.area, this.nodes[i]!.x, this.nodes[i]!.y) === d);
      let same = inDistrict(list);
      // A point under a border wall can have its ten nearest nodes all on the far side (a furnace put down in the
      // meadow below the caves: the route back ran from a cave road straight through the wall). Look further for
      // the district's own roads before settling for the far side.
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
    // A virtual start: node costs are seeded through a first relax from a dummy index.
    const n = this.nodes.length;
    let best: { path: number[]; cost: number; sVia?: Vec2; gVia?: Vec2 } | null = null;
    // Every start and goal pair: the cheapest total (access, road, walk off) wins, not the first goal reached.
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
    // Joined an edge part-way and the road then runs back along it: skip the node behind. Only clearly back:
    // a road that turns a right angle at the node (a node a hundredth of a tile off square) is not behind, and
    // dropping its node sent the route straight through the block on the inside of the corner.
    const behind = (v: Vec2, a: Vec2, b: Vec2) => {
      const l1 = Math.hypot(a.x - v.x, a.y - v.y);
      const l2 = Math.hypot(b.x - a.x, b.y - a.y);
      return l1 > 1e-6 && l2 > 1e-6 && ((a.x - v.x) * (b.x - a.x) + (a.y - v.y) * (b.y - a.y)) / (l1 * l2) < -0.5;
    };
    // With one node between the two joins (start and goal on the same street, or on two streets that meet there),
    // what comes after it is the goal's join: a node beyond both is a trip to the corner and back.
    const start = { x: ax, y: ay };
    const goal = { x: bx, y: by };
    if (best.sVia && mid.length && behind(best.sVia, mid[0]!, mid[1] ?? best.gVia ?? goal)) mid.shift();
    if (best.gVia && mid.length && behind(best.gVia, mid[mid.length - 1]!, mid[mid.length - 2] ?? best.sVia ?? start)) mid.pop();
    const points: Vec2[] = [{ x: ax, y: ay }, ...(best.sVia ? [best.sVia] : []), ...mid, ...(best.gVia ? [best.gVia] : []), { x: bx, y: by }];
    const pts = unbacktrack(simplify(points));
    return { points: pts, length: polyLength(pts) };
  }

  /**
   * The cost of getting from an off-road point onto the road graph at node i: straight to the node, or square
   * onto one of its edges and along that edge to it. A car parked in the gap between two blocks reaches the
   * street at the gap's end, not the junction behind a building. `via` is the foot point on the edge, if used.
   */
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

  /**
   * The access leg between a node and an off-road point: a straight line through
   * walls or water is a detour on foot (a fenced yard entered from its far side), so
   * it costs several times its length. Water in the way of a car is priced like a road edge that runs through
   * water: a car cannot cross it, and the way round can be far (a canal between two dead-end roads where a bridge
   * is not open yet sent the car into the bank, four times eight tiles being cheaper than the drive round).
   */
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
    // A few blocked cells are usually the target's own tile or a lamp post.
    if (mover === "car" && water > 2) return 25;
    return blocked > 2 ? 4 : 1;
  }

  /** Road distance between two points (tiles), Infinity when no route exists. */
  distance(ax: number, ay: number, bx: number, by: number, mover: Mover = "foot"): number {
    return this.route(ax, ay, bx, by, mover)?.length ?? Infinity;
  }
}

const usable = (kind: RoadEdge["kind"], mover: Mover): boolean => (mover === "hover" ? true : mover === "boat" ? kind === "water" : kind !== "water");

function edgeCost(a: Adj, mover: Mover): number {
  if (mover === "boat" || mover === "hover") return 1;
  // A land edge that crosses water or walls along its line is no way for a walker or a car: priced so a route
  // takes it only when nothing else connects (the graph stays one component, so routes still exist).
  // On foot, a wall on the line that has been cut through in the live world is a way again (refreshLive).
  // And a wall that stands on the line shuts it for a walker, however small its share of the edge.
  const wet = (a.wet > 0.05 && !(a.open && mover === "foot")) || (a.shut && mover === "foot") ? 25 : 1;
  if (mover !== "car") return wet;
  // Cars are faster on wide roads; paths are narrow and slow.
  return wet * (a.kind === "path" ? 2.2 : a.kind === "avenue" ? 0.9 : 1);
}

export function polyLength(p: readonly Vec2[]): number {
  let s = 0;
  for (let i = 1; i < p.length; i++) s += Math.hypot(p[i]!.x - p[i - 1]!.x, p[i]!.y - p[i - 1]!.y);
  return s;
}

/**
 * Drop a short first or last leg that doubles back (a dead-end node just behind the
 * start, such as the tip of a pier): turning round there is what gets vehicles stuck.
 */
function unbacktrack(p: Vec2[]): Vec2[] {
  const back = (a: Vec2, b: Vec2, c: Vec2) => {
    const l1 = Math.hypot(b.x - a.x, b.y - a.y);
    const l2 = Math.hypot(c.x - b.x, c.y - b.y);
    if (l1 > 8 || l1 < 1e-6 || l2 < 1e-6) return false;
    return ((b.x - a.x) * (c.x - b.x) + (b.y - a.y) * (c.y - b.y)) / (l1 * l2) < -0.5;
  };
  while (p.length > 3 && back(p[0]!, p[1]!, p[2]!)) p.splice(1, 1);
  // The start lies on the road the route comes back along (it walked out to a node and back past the start):
  // join that road where the start is instead. Same for the end.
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

/** Drop repeated points. */
function simplify(p: Vec2[]): Vec2[] {
  const out: Vec2[] = [];
  for (const q of p) {
    const l = out[out.length - 1];
    if (l && Math.abs(l.x - q.x) < 0.01 && Math.abs(l.y - q.y) < 0.01) continue;
    out.push(q);
  }
  return out;
}

/** The point `dist` tiles along a polyline from its start (its end when shorter). */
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

/** Distance along a polyline of the point on it nearest to (x, y), and how far off it that point is. */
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
