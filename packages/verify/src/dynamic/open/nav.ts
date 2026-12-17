/**
 * On-foot navigation across an open world: a road route for the long way (roads.ts),
 * grid A* in a window around the bot for the next stretch (window.ts), string-pulled
 * steering along it, and recovery when the body stops moving (avoid the cell, replan,
 * swing at what is in the way). Works the same in interiors and special regions,
 * where the window covers the whole area and there are no roads.
 */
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
/** How far along the road route the local goal sits. */
const LOOKAHEAD = 34;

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
  /** Half-seconds in a row the walker has not moved (0 when moving). */
  get stuck(): number {
    return this.stuckN;
  }
  private avoid = new Map<number, number>();
  private sig = "";
  private failT = -1;
  private roadUntil = -1;
  /** How far along the road route the walker is (`at`), and the last subgoal aimed at along it (`sub`, at `sub.at`). */
  private progress: { route: Route | null; at: number; sub?: { x: number; y: number; at: number } } = { route: null, at: 0 };
  private roadGoal = { x: 0, y: 0 };
  /** The block-edit revision the roads' live reading was made at (-1: never). */
  private liveRev = -1;
  lastNote = "";
  /** Last local goal (for logs). */
  sub = { x: 0, y: 0 };

  constructor(readonly host: NavHost, readonly area: Area) {
    this.roads = area.open ? new RoadMap(area) : null;
  }

  /**
   * Cells of this area's exits (building doors, region entrances) other than the one the goal is on: stepping
   * on one takes the player into that place, so a path to somewhere else never crosses one (a warehouse door
   * beside the way to the docks had the bot walking in and out of it).
   */
  private doorsBut(x: number, y: number): Set<number> {
    const out = new Set<number>();
    const w = this.area.w;
    this.doorRects = [];
    // Someone standing beside a door is not the door: only a goal on the doorway itself keeps it open then.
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
  /** The rectangles of the doorways in `doors` (the sim takes the player in when their centre is inside one). */
  private doorRects: { x: number; y: number; w: number; h: number }[] = [];

  /**
   * The path goes round a doorway cell by cell, but the walker cuts corners between waypoints and can clip
   * the doorway's edge on the way. A step that would carry it onto one is bent along one axis instead.
   */
  private offDoors(p: { x: number; y: number }, wp: { x: number; y: number }, input: InputFrame): InputFrame {
    if (!this.doorRects.length) return input;
    const dx = wp.x - p.x;
    const dy = wp.y - p.y;
    const d = Math.hypot(dx, dy);
    if (d < 1e-6) return input;
    const on = (x: number, y: number) => this.doorRects.some((r) => x >= r.x - 0.2 && x <= r.x + r.w + 0.2 && y >= r.y - 0.2 && y <= r.y + r.h + 0.2);
    const hits = (ux: number, uy: number) => on(p.x + ux * 0.3, p.y + uy * 0.3) || on(p.x + ux * 0.6, p.y + uy * 0.6);
    if (on(p.x, p.y) || !hits(dx / d, dy / d)) return input;
    // The larger part of the move first; whichever axis stays off the doorway.
    const sx = Math.sign(dx);
    const sy = Math.sign(dy);
    const tries: [number, number][] = Math.abs(dx) >= Math.abs(dy) ? [[sx, 0], [0, sy]] : [[0, sy], [sx, 0]];
    for (const [ux, uy] of tries) {
      if ((ux || uy) && !hits(ux, uy)) return { ...input, moveX: ux, moveY: uy };
    }
    return input;
  }
  /**
   * The goal is a person or a thing to stand beside, not a place to walk onto (set by the bot around such a
   * walk): a doorway next to them is kept out of the path like any other. A giver posted at the door of the
   * boss's den had the bot stepping in and out of the den on its way to talk to him.
   */
  beside = false;

  /** The current road route (for driving and reports). */
  get currentRoute(): Route | null {
    return this.route;
  }

  /**
   * Tiles left along the road route the walker is following, or null off one. On a way round (a seal wall, a
   * river, a large world) the straight distance to the goal grows for a long stretch; this still shrinks.
   */
  get routeLeft(): number | null {
    const r = this.progress.route;
    return r && r === this.route ? Math.max(0, r.length - this.progress.at) : null;
  }

  /** Forget the plan (something changed: a door opened, a block was mined). */
  invalidate(): void {
    this.win = null;
    this.planT = -999;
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

  /** The road route from here to the goal, refreshed when the goal moves or the bot strays from it. */
  routeTo(x: number, y: number, force = false): Route | null {
    if (!this.roads) return null;
    const p = this.host.me();
    const t = this.host.tick;
    const r = this.route;
    const end = r?.points[r.points.length - 1];
    // The world's blocks changed (a seal cut, a barricade placed): which walls on the roads have a way through
    // is read again, and the route with it.
    const rev = this.host.sim.state?.open?.edits.rev ?? 0;
    const edited = rev !== this.liveRev;
    if (edited) {
      this.liveRev = rev;
      this.roads.refreshLive((ax, ay) => this.host.sim.solidAt(ax, ay));
    }
    const stale = edited || !r || !end || Math.hypot(end.x - x, end.y - y) > 3 || t - this.routeT > 600 || project(r.points, p.x, p.y).off > 14;
    if (force || stale) {
      this.route = this.roads.route(p.x, p.y, x, y, "foot");
      this.routeT = t;
    }
    return this.route;
  }

  /** Where the window planner aims: the goal itself when it is near, else a point some way along the road route. */
  private localGoal(x: number, y: number, win: Window, byRoad = false): { x: number; y: number; final: boolean } {
    if (!byRoad && (win.inside(x, y, 2) || (!this.roads && win.inside(x, y)))) return { x, y, final: true };
    const p = this.host.me();
    const route = this.routeTo(x, y);
    if (!route) return { x, y, final: false };
    // Progress along the route only moves forward a little per plan: a route that doubles back (out to a junction
    // and back down a parallel road) passes close to the walker twice, and projecting onto whichever leg is nearer
    // flips the aim between them, so the walker paces between two subgoals.
    // A fresh route starts where the walker stands.
    let prev = this.progress.route === route ? this.progress.at : 0;
    // Standing at the last subgoal is progress to it, wherever the walker came from: a route that leaves by a
    // junction behind a wall and comes back along the far side of it (a cliff beside the road) is cut short by
    // a walker who goes round the wall's end, and nearest-leg projection within the next stretch never sees it
    // pass the junction, so the aim stayed on the subgoal it already stood at (survival reference, seed 10).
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
    // Following the roads round an obstacle (below): keep doing so for a while, or the straight attempt and the
    // road detour take turns and the walker paces between them.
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
      // The road stretch is blocked: aim straight at the goal instead, within one district only (across a
      // district border the straight line leads to a river or a wall, never to the crossing).
      res = windowPath(win, p.x, p.y, x, y, r, extra);
    }
    if (lg.final && (!res || !res.complete) && this.roads && Math.hypot(p.x - x, p.y - y) > 6) {
      // The goal is near as the crow flies but not this way (a river, a sealed border): follow the roads round.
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

  /**
   * Cells of the window the bot can walk to now (flood from its cell), as a test on
   * area points. Rebuilt with the window.
   */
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

  /**
   * Is a point of the window open ground (walkable, whether or not the bot can get to it)? Null outside the
   * window, where the planner does not know.
   */
  walkable(): (x: number, y: number) => boolean | null {
    const p = this.host.me();
    const win = this.window(p, this.host.tick);
    return (x, y) => {
      const c = win.cell(x, y);
      return c < 0 ? null : win.at(c) !== Infinity;
    };
  }

  /** Is a point inside the current planning window (where reachable() knows the answer)? */
  inWindow(x: number, y: number): boolean {
    return !!this.win && this.win.inside(x, y);
  }

  /** Steer toward (x, y) in the current area until within r. */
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
    // A goal that just proved unreachable is not planned again every tick.
    if (!moved && this.failT >= 0 && t - this.failT < 45) {
      return dist < 1.8 ? { kind: "move", input: toward(p, x, y) } : { kind: "unreachable", note: this.lastNote };
    }
    if (moved || t - this.planT > 50 || this.idx >= this.path.length) {
      this.goal = { x, y, r };
      const why = this.plan(x, y, r);
      this.failT = why ? t : -1;
      if (why) {
        this.lastNote = why;
        // Rebuild the window next time: a live change (a door) may be the reason.
        this.win = null;
        if (dist < 1.8) return { kind: "move", input: toward(p, x, y) };
        return { kind: "unreachable", note: why };
      }
    }
    // Stuck: not moving for half a second.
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
    // A waypoint is reached near its centre, or anywhere in its cell: a walker held off the centre (the edge of a
    // doorway's trigger runs through the cell, and stepping off it bends every move sideways) would otherwise
    // pace beside a waypoint it already stands on.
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
    // Running is free in these games (sprint is held on Dash only where the player has it).
    if (this.stuckN > 1) {
      input.aimX = wp.x - p.x;
      input.aimY = wp.y - p.y;
      if ((t & 15) === 0) input.buttons |= Button.Attack;
      // A door or a switch in the way opens with Interact; next to a vehicle the press would board it instead.
      const veh = (this.host.sim.state?.entities ?? []).some((e) => e.kind === "vehicle" && Math.hypot(e.x - p.x, e.y - p.y) < 2.6);
      if ((t & 31) === 8 && !veh) input.buttons |= Button.Interact;
    }
    this.lastNote = "";
    return { kind: "move", input };
  }

  /** Is the straight move between two points clear for the body, at walk cost? */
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
