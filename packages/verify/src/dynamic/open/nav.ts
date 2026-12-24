import { Button, NO_INPUT, districtAt, type Area, type InputFrame, type Sim } from "@gen/spec";
import { along, project, RoadMap, type Route } from "./roads";
import { WIN, Window, windowPath } from "./window";

export interface NavHost {
  readonly sim: Sim;
  readonly tick: number;
  me(): { x: number; y: number };
  hasAbility(a: string): boolean;
  canFight(): boolean;
}

export type NavResult =
  | { kind: "move"; input: InputFrame }
  | { kind: "arrived" }
  | { kind: "unreachable"; note: string };

const BODY = 0.33;
const LOOKAHEAD = 34;
const ROUTE_SLACK = 6;

export class OpenNav {
  roads: RoadMap | null;
  private win: Window | null = null;
  private path: { x: number; y: number }[] = [];
  private idx = 0;
  private complete = false;
  private goal = { x: NaN, y: NaN, r: 0 };
  private route: Route | null = null;
  private routeT = -999;
  private planT = -999;
  private last = { x: 0, y: 0, t: 0 };
  private stuckN = 0;
  get stuck(): number {
    return this.stuckN;
  }
  private avoid = new Map<number, number>();
  private sig = "";
  private failT = -1;
  private roadUntil = -1;
  private progress: { route: Route | null; at: number; sub?: { x: number; y: number; at: number } } = { route: null, at: 0 };
  private roadGoal = { x: 0, y: 0 };
  private liveRev = -1;
  private free = false;
  lastNote = "";
  sub = { x: 0, y: 0 };

  constructor(readonly host: NavHost, readonly area: Area) {
    this.roads = area.open ? new RoadMap(area) : null;
  }

  private doorsBut(x: number, y: number): Set<number> {
    const out = new Set<number>();
    const w = this.area.w;
    this.doorRects = [];
    const pad = this.beside ? 0 : 1.5;
    for (const ex of this.area.exits) {
      const r = ex.rect;
      if (x >= r.x - pad && x <= r.x + r.w + pad && y >= r.y - pad && y <= r.y + r.h + pad) continue;
      for (let cy = Math.floor(r.y); cy < Math.ceil(r.y + r.h); cy++) for (let cx = Math.floor(r.x); cx < Math.ceil(r.x + r.w); cx++) out.add(cy * w + cx);
      this.doorRects.push(r);
    }
    return out;
  }
  private doors = new Set<number>();
  private doorRects: { x: number; y: number; w: number; h: number }[] = [];

  private offDoors(p: { x: number; y: number }, wp: { x: number; y: number }, input: InputFrame): InputFrame {
    if (!this.doorRects.length) return input;
    const dx = wp.x - p.x;
    const dy = wp.y - p.y;
    const d = Math.hypot(dx, dy);
    if (d < 1e-6) return input;
    const on = (x: number, y: number) => this.doorRects.some((r) => x >= r.x - 0.2 && x <= r.x + r.w + 0.2 && y >= r.y - 0.2 && y <= r.y + r.h + 0.2);
    const hits = (ux: number, uy: number) => on(p.x + ux * 0.3, p.y + uy * 0.3) || on(p.x + ux * 0.6, p.y + uy * 0.6);
    if (on(p.x, p.y) || !hits(dx / d, dy / d)) return input;
    const sx = Math.sign(dx);
    const sy = Math.sign(dy);
    const tries: [number, number][] = Math.abs(dx) >= Math.abs(dy) ? [[sx, 0], [0, sy]] : [[0, sy], [sx, 0]];
    for (const [ux, uy] of tries) {
      if ((ux || uy) && !hits(ux, uy)) return { ...input, moveX: ux, moveY: uy };
    }
    return input;
  }
  beside = false;
  hold = false;

  get currentRoute(): Route | null {
    return this.route;
  }

  get routeLeft(): number | null {
    const r = this.progress.route;
    return r && r === this.route ? Math.max(0, r.length - this.progress.at) : null;
  }

  invalidate(): void {
    this.win = null;
    this.planT = -999;
    this.free = true;
  }

  release(): void {
    this.free = true;
  }

  private window(p: { x: number; y: number }, t: number): Window {
    const w = this.win;
    const drift = w ? Math.hypot(p.x - (w.ox + w.w / 2), p.y - (w.oy + w.h / 2)) : Infinity;
    const small = this.area.w <= WIN && this.area.h <= WIN;
    if (!w || (!small && drift > 18) || t - w.builtAt > 240) {
      this.win = new Window(this.area, this.host.sim, p.x, p.y, t, { swim: this.host.hasAbility("swim"), breakable: this.host.canFight() });
    }
    return this.win!;
  }

  routeTo(x: number, y: number, force = false): Route | null {
    if (!this.roads) return null;
    const p = this.host.me();
    const t = this.host.tick;
    const r = this.route;
    const end = r?.points[r.points.length - 1];
    const rev = this.host.sim.state?.open?.edits.rev ?? 0;
    const edited = rev !== this.liveRev;
    if (edited) {
      this.liveRev = rev;
      this.roads.refreshLive((ax, ay) => this.host.sim.solidAt(ax, ay));
    }
    const stale = edited || !r || !end || Math.hypot(end.x - x, end.y - y) > 3 || project(r.points, p.x, p.y).off > 14;
    if (force || stale || t - this.routeT > 600) {
      this.roads.dry = this.hold && !this.host.hasAbility("swim");
      const next = this.roads.route(p.x, p.y, x, y, "foot");
      const left = force || stale || this.free || !r || !this.hold ? Infinity : r.length - (this.progress.route === r ? this.progress.at : project(r.points, p.x, p.y).at);
      if (!next || next.length <= left + ROUTE_SLACK) this.route = next;
      this.routeT = t;
      this.free = false;
    }
    return this.route;
  }

  private localGoal(x: number, y: number, win: Window, byRoad = false): { x: number; y: number; final: boolean } {
    if (!byRoad && (win.inside(x, y, 2) || (!this.roads && win.inside(x, y)))) return { x, y, final: true };
    const p = this.host.me();
    const route = this.routeTo(x, y);
    if (!route) return { x, y, final: false };
    let prev = this.progress.route === route ? this.progress.at : 0;
    const last = this.progress.sub;
    if (this.progress.route === route && last && Math.hypot(last.x - p.x, last.y - p.y) < 3) prev = Math.max(prev, last.at);
    const at = Math.max(prev, project(route.points, p.x, p.y, prev + 12).at);
    this.progress = { route, at };
    for (let ahead = LOOKAHEAD; ahead >= 6; ahead -= 4) {
      const q = along(route.points, at + ahead);
      if (win.inside(q.x, q.y, 3)) {
        this.progress.sub = { x: q.x, y: q.y, at: at + ahead };
        return { ...q, final: false };
      }
    }
    const q = along(route.points, at + 6);
    this.progress.sub = { x: q.x, y: q.y, at: at + 6 };
    return { ...q, final: false };
  }

  private plan(x: number, y: number, r: number): string {
    const p = this.host.me();
    const t = this.host.tick;
    const win = this.window(p, t);
    const lg = t < this.roadUntil && Math.hypot(x - this.roadGoal.x, y - this.roadGoal.y) < 3 ? this.localGoal(x, y, win, true) : this.localGoal(x, y, win);
    this.sub = { x: lg.x, y: lg.y };
    this.doors = this.doorsBut(x, y);
    const extra = (i: number) => {
      const pt = win.point(i);
      const c = Math.floor(pt.y) * this.area.w + Math.floor(pt.x);
      return this.doors.has(c) ? 1e6 : this.avoid.has(c) ? 30 : 0;
    };
    let res = windowPath(win, p.x, p.y, lg.x, lg.y, lg.final ? r : 2.5, extra);
    if (!res && !lg.final && (!this.area.open || districtAt(this.area, p.x, p.y) === districtAt(this.area, x, y))) {
      res = windowPath(win, p.x, p.y, x, y, r, extra);
    }
    if (lg.final && (!res || !res.complete) && this.roads && Math.hypot(p.x - x, p.y - y) > 6) {
      const rg = this.localGoal(x, y, win, true);
      const alt = windowPath(win, p.x, p.y, rg.x, rg.y, 2.5, extra);
      if (alt && (alt.complete || !res)) {
        this.roadUntil = t + 12 * 60;
        this.roadGoal = { x, y };
        this.sub = { x: rg.x, y: rg.y };
        res = alt;
        this.planT = t;
        this.path = res.points;
        this.idx = 0;
        this.complete = false;
        return "";
      }
    }
    this.planT = t;
    if (!res) {
      this.path = [];
      return `no walkable path from ${p.x.toFixed(1)},${p.y.toFixed(1)} toward ${x.toFixed(1)},${y.toFixed(1)} in ${this.area.id}`;
    }
    this.path = res.points;
    this.idx = 0;
    this.complete = res.complete && lg.final;
    return "";
  }

  reachable(): (x: number, y: number) => boolean {
    const p = this.host.me();
    const win = this.window(p, this.host.tick);
    const seen = new Uint8Array(win.w * win.h);
    let start = win.cell(p.x, p.y);
    if (start >= 0 && win.at(start) === Infinity) start = win.nearestFree(p.x, p.y, 2);
    if (start >= 0) {
      const q = [start];
      seen[start] = 1;
      while (q.length) {
        const i = q.pop()!;
        const x = i % win.w;
        const y = (i - x) / win.w;
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
          const nx = x + dx;
          const ny = y + dy;
          if (nx < 0 || ny < 0 || nx >= win.w || ny >= win.h) continue;
          const j = ny * win.w + nx;
          if (seen[j] || win.at(j) === Infinity) continue;
          seen[j] = 1;
          q.push(j);
        }
      }
    }
    return (x, y) => {
      const c = win.cell(x, y);
      return c >= 0 && seen[c] === 1;
    };
  }

  walkable(): (x: number, y: number) => boolean | null {
    const p = this.host.me();
    const win = this.window(p, this.host.tick);
    return (x, y) => {
      const c = win.cell(x, y);
      return c < 0 ? null : win.at(c) !== Infinity;
    };
  }

  inWindow(x: number, y: number): boolean {
    return !!this.win && this.win.inside(x, y);
  }

  drive(x: number, y: number, r: number): NavResult {
    const p = this.host.me();
    const t = this.host.tick;
    const dist = Math.hypot(p.x - x, p.y - y);
    if (dist <= r) return { kind: "arrived" };
    const sig = this.host.sim.state.open?.edits.rev ?? 0;
    if (`${sig}` !== this.sig) {
      this.sig = `${sig}`;
      this.win = null;
    }
    const moved = Math.abs(x - this.goal.x) > 1 || Math.abs(y - this.goal.y) > 1;
    if (!moved && this.failT >= 0 && t - this.failT < 45) {
      return dist < 1.8 ? { kind: "move", input: toward(p, x, y) } : { kind: "unreachable", note: this.lastNote };
    }
    if (moved || t - this.planT > 50 || this.idx >= this.path.length) {
      this.goal = { x, y, r };
      const why = this.plan(x, y, r);
      this.failT = why ? t : -1;
      if (why) {
        this.lastNote = why;
        this.win = null;
        if (dist < 1.8) return { kind: "move", input: toward(p, x, y) };
        return { kind: "unreachable", note: why };
      }
    }
    if (t - this.last.t >= 30) {
      const m = Math.hypot(p.x - this.last.x, p.y - this.last.y);
      this.last = { x: p.x, y: p.y, t };
      if (m < 0.2) {
        this.stuckN++;
        const next = this.path[Math.min(this.idx + 1, this.path.length - 1)];
        if (next) this.avoid.set(Math.floor(next.y) * this.area.w + Math.floor(next.x), t);
        if (this.stuckN > 2) this.win = null;
        this.planT = -999;
      } else this.stuckN = 0;
    }
    for (const [c, at] of this.avoid) if (t - at > 900) this.avoid.delete(c);
    const reached = (q: { x: number; y: number }) => Math.hypot(q.x - p.x, q.y - p.y) < 0.4 || (Math.floor(q.x) === Math.floor(p.x) && Math.floor(q.y) === Math.floor(p.y));
    while (this.idx < this.path.length - 1 && reached(this.path[this.idx]!)) this.idx++;
    let k = this.idx;
    for (let j = Math.min(this.path.length - 1, this.idx + 10); j > this.idx; j--) {
      if (this.clear(p, this.path[j]!)) {
        k = j;
        break;
      }
    }
    this.idx = k;
    const last = this.idx >= this.path.length - 1;
    const wp = last && this.complete ? { x, y } : this.path[k] ?? { x, y };
    const input = this.offDoors(p, wp, toward(p, wp.x, wp.y));
    if (this.stuckN > 1) {
      input.aimX = wp.x - p.x;
      input.aimY = wp.y - p.y;
      if ((t & 15) === 0) input.buttons |= Button.Attack;
      const veh = (this.host.sim.state?.entities ?? []).some((e) => e.kind === "vehicle" && Math.hypot(e.x - p.x, e.y - p.y) < 2.6);
      if ((t & 31) === 8 && !veh) input.buttons |= Button.Interact;
    }
    this.lastNote = "";
    return { kind: "move", input };
  }

  private clear(a: { x: number; y: number }, b: { x: number; y: number }): boolean {
    const win = this.win;
    if (!win) return false;
    const d = Math.hypot(b.x - a.x, b.y - a.y);
    const n = Math.ceil(d / 0.3);
    for (let i = 1; i <= n; i++) {
      const x = a.x + ((b.x - a.x) * i) / n;
      const y = a.y + ((b.y - a.y) * i) / n;
      for (const [ox, oy] of [[-BODY, -BODY], [BODY, -BODY], [-BODY, BODY], [BODY, BODY]] as const) {
        const c = win.cell(x + ox, y + oy);
        if (c < 0 || win.at(c) > 1) return false;
        const pt = win.point(c);
        const ac = Math.floor(pt.y) * this.area.w + Math.floor(pt.x);
        if (this.avoid.has(ac) || this.doors.has(ac)) return false;
      }
    }
    return true;
  }
}

export function toward(p: { x: number; y: number }, x: number, y: number): InputFrame {
  const dx = x - p.x;
  const dy = y - p.y;
  const d = Math.hypot(dx, dy) || 1;
  const s = d < 0.3 ? d / 0.3 : 1;
  return { ...NO_INPUT, moveX: (dx / d) * s, moveY: (dy / d) * s, buttons: 0 };
}
