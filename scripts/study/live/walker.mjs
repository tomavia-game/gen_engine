import { stepAlong } from "./nav.mjs";
import { routeLength } from "./travel.mjs";

const MAX_AVOID = 6;

export class Walker {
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
        const ax = p.x - tgt.x, ay = p.y - tgt.y, l = Math.hypot(ax, ay) || 1;
        const side = this.reroutesHere % 2 ? 1 : -1;
        const spot = { x: p.x + (ax / l + (-ay / l) * side) * 2.5, y: p.y + (ay / l + (ax / l) * side) * 2.5 };
        let r = await this.routeFn([{ x: p.x, y: p.y }, spot, 6, 400000, { noExits: true }]);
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
    for (const m of [d > 60 ? 24 : 14, 48, Math.max(140, d + 20)]) {
      r = await this.routeFn([from, to, m, 400000, opts]);
      if (r) break;
    }
    this.via = "walk";
    if (!r) {
      r = await this.routeFn([from, to, Math.max(48, d + 10), 400000, { ...opts, nearest: true }]);
      const end = r?.[r.length - 1];
      if (r && end && Math.hypot(end.x - p.x, end.y - p.y) < 1.2) r = null;
      this.via = r ? "nearest" : "";
    }
    if (!r && this.roadsFn) {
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
