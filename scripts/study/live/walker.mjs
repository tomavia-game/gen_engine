// The live player's walking decisions in one place, shared by act.mjs (in the page loop) and walk-check.ts
// (against the real sim in Node), so the check exercises exactly what the browser run does.
//
// Each slice: route (A* over the live tiles, nav.mjs routeTop) to the marker, follow it cell by cell
// (stepAlong); when the player does not move for a while, re-route around the cells that blocked it. What
// the round A and B passes taught (Rain Courier, stuck beside a companion and a wall):
//   - cells right beside the player are never avoided (avoiding them boxed the player in until no route was
//     left), and at most a few cells are avoided at all;
//   - a route "to the nearest reachable cell" that ends where the player already stands is no route;
//   - pinned in place through two re-routes: back off (away from the marker, then sideways) and forget the
//     avoided cells;
//   - no walkable route at all: follow the road route (what the minimap shows a person) instead of walking
//     straight at the marker.
import { stepAlong } from "./nav.mjs";
import { routeLength } from "./travel.mjs";

const MAX_AVOID = 6;

export class Walker {
  /**
   * @param route  async ([from, to, margin, maxCells, opts]) => points | null   (nav.mjs routeTop)
   * @param roads  async ([from, to]) => points | null                          (nav.mjs roadRoute; open worlds)
   * @param log    (record) => void
   */
  constructor(route, roads, log = () => {}) {
    this.routeFn = route;
    this.roadsFn = roads;
    this.log = log;
    this.reset();
  }

  reset() {
    this.route = null;
    this.for = "";
    this.age = 0;
    this.blocked = 0;
    this.last = null;
    this.avoid = { cells: [], ends: [] };
    this.reroutesHere = 0;
    this.backoff = null;
    this.noRoute = false;
    this.via = "";
  }

  /**
   * The next step toward tgt from p ({ x, y, tick }): { dx, dy, q, via, backoff }. `via` says how the route
   * was found: "walk" (A*), "nearest" (to the reachable cell nearest the marker), "roads" (the road route),
   * "straight" (nothing found).
   */
  async next(p, tgt, area = "") {
    const key = `${area}:${Math.round(tgt.x)}:${Math.round(tgt.y)}`;
    if (this.for !== key) {
      this.reset();
      this.for = key;
    }
    const moved = this.last ? Math.hypot(p.x - this.last.x, p.y - this.last.y) : 1;
    this.blocked = moved < 0.04 ? this.blocked + 1 : 0;
    if (moved > 0.6) this.reroutesHere = 0;
    this.last = { x: p.x, y: p.y };
    // Backing off: along a short route (doorways avoided) to a spot a few tiles away from the marker and to
    // the side, then route to the marker again.
    if (this.backoff) {
      const b = this.backoff;
      if (b.left-- > 0 && b.route) {
        const st = stepAlong({ x: p.x, y: p.y }, b.route, 0);
        return { ...st, via: "backoff", backoff: true };
      }
      this.backoff = null;
      this.route = null;
    }
    if (this.blocked >= 6) {
      this.reroutesHere++;
      const pc = [Math.floor(p.x), Math.floor(p.y)];
      const nearMe = (c) => Math.max(Math.abs(c[0] - pc[0]), Math.abs(c[1] - pc[1])) <= 1;
      const end = this.route?.[this.route.length - 1];
      if (end?.partial && Math.hypot(end.x - p.x, end.y - p.y) < 1.5) this.avoid.ends.push([Math.floor(end.x), Math.floor(end.y)]);
      else {
        for (const c of (this.route ?? []).slice(0, 3)) {
          const cell = [Math.floor(c.x), Math.floor(c.y)];
          if (!c.partial && Math.hypot(c.x - tgt.x, c.y - tgt.y) > 1 && !nearMe(cell)) this.avoid.cells.push(cell);
        }
      }
      this.avoid.cells = this.avoid.cells.slice(-MAX_AVOID);
      this.blocked = 0;
      this.route = null;
      if (this.reroutesHere >= 2) {
        // Pinned (a companion, a parked vehicle, a corner): step back from the marker, then sideways.
        const ax = p.x - tgt.x, ay = p.y - tgt.y, l = Math.hypot(ax, ay) || 1;
        const side = this.reroutesHere % 2 ? 1 : -1;
        const spot = { x: p.x + (ax / l + (-ay / l) * side) * 2.5, y: p.y + (ay / l + (ax / l) * side) * 2.5 };
        let r = await this.routeFn([{ x: p.x, y: p.y }, spot, 6, 400000, { noExits: true }]);
        // End on the last free cell of the route, not on the raw spot (which may sit in a wall or a doorway).
        if (r && r.length > 1) r = r.slice(0, -1);
        this.backoff = { route: r, left: 4 };
        this.avoid = { cells: [], ends: this.avoid.ends };
        this.log({ kind: "backoff", at: [+p.x.toFixed(2), +p.y.toFixed(2)], to: [+spot.x.toFixed(1), +spot.y.toFixed(1)], found: !!r, reroutes: this.reroutesHere, tick: p.tick });
        if (r) return { ...stepAlong({ x: p.x, y: p.y }, r, 0), via: "backoff", backoff: true };
        this.backoff = null;
      }
      this.log({ kind: "reroute", at: [+p.x.toFixed(2), +p.y.toFixed(2)], avoid: this.avoid, tick: p.tick });
    }
    if (!this.route || this.age++ > 12) await this.plan(p, tgt);
    const st = stepAlong({ x: p.x, y: p.y }, this.route, this.blocked);
    return { ...st, via: this.via };
  }

  async plan(p, tgt) {
    const d = Math.hypot(tgt.x - p.x, tgt.y - p.y);
    const opts = { avoid: this.avoid.cells, skipEnds: this.avoid.ends };
    const from = { x: p.x, y: p.y }, to = { x: tgt.x, y: tgt.y };
    let r = null;
    // A small window first (cheap in a big open world), then wider, then the whole reach of the marker.
    for (const m of [d > 60 ? 24 : 14, 48, Math.max(140, d + 20)]) {
      r = await this.routeFn([from, to, m, 400000, opts]);
      if (r) break;
    }
    this.via = "walk";
    if (!r) {
      r = await this.routeFn([from, to, Math.max(48, d + 10), 400000, { ...opts, nearest: true }]);
      // A "nearest reachable cell" where the player already stands is no route at all.
      const end = r?.[r.length - 1];
      if (r && end && Math.hypot(end.x - p.x, end.y - p.y) < 1.2) r = null;
      this.via = r ? "nearest" : "";
    }
    if (!r && this.roadsFn) {
      // What a person follows when the way is not obvious: the route the minimap draws, along the roads.
      const roads = await this.roadsFn([from, to]);
      if (roads && roads.length > 1) {
        r = roads;
        this.via = "roads";
      }
    }
    if (!r) {
      r = [to];
      this.via = "straight";
    }
    this.noRoute = this.via !== "walk";
    this.route = r;
    this.age = 0;
  }

  left(p) {
    return this.route ? routeLength({ x: p.x, y: p.y }, this.route) : Infinity;
  }
}
