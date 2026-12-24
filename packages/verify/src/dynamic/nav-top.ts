/**
 * Top-view navigation: grid A* over the live collision with door and gate
 * awareness, then string-pulled steering along the path with stuck recovery
 * (attack a breakable in the way, open a plain door, replan).
 */
import { Button, DT, NO_INPUT, Tile, TOP, type InputFrame } from "@gen/spec";
import { AStar, LiveGrid } from "./grid";
import type { GateRef } from "./knowledge";
import type { Drive, Point } from "./types";
import type { Bot } from "./bot";

export interface DoorCell {
  gate?: GateRef;
  ref: string;
  /** The room whose seal closes this door ("" for none). */
  room: string;
}

const BODY_HW = 0.35;
const BODY_HH = 0.3;
/**
 * Hazard routing (#99). A hazard cell costs as much as a long detour, and a cell beside one costs
 * a little more than open floor, so the path takes a free lane with room on both sides when one
 * exists instead of hugging spikes (where a corner, a knockback or a hazard return puts the body
 * back on them). Crossing a hazard stays possible when it is the only way.
 */
const HAZARD_COST = 40;
const NEAR_HAZARD_COST = 2;
const PUT_BACK = 0.3;

export class TopNav {
  grid!: LiveGrid;
  private astar: AStar;
  private path: Point[] = [];
  private idx = 0;
  private goal = { x: NaN, y: NaN, r: 0 };
  private planT = -999;
  private lastPos = { x: 0, y: 0, t: 0 };
  private seenAt: { x: number; y: number; t: number } | null = null;
  private stuckN = 0;
  /** Cells (index) the bot treats as blocked after getting stuck on them. */
  private avoid = new Map<number, number>();
  private sig = "";
  private doorCells = new Map<number, DoorCell>();
  /** Cells next to a hazard (8-neighbourhood), rebuilt with the grid. */
  private nearHazard = new Uint8Array(0);
  lastNote = "";
  private failAt: { x: number; y: number; t: number } | null = null;

  constructor(readonly bot: Bot) {
    const a = bot.area;
    this.astar = new AStar(a.w * a.h);
    this.refresh(true);
  }

  /** Rebuild the live grid when doors or walls change. */
  refresh(force = false): void {
    const a = this.bot.area;
    const sig = this.bot.doorSignature();
    if (!force && sig === this.sig) return;
    this.sig = sig;
    this.grid = new LiveGrid(a, this.bot.sim);
    this.doorCells = this.bot.doorCells();
    this.nearHazard = new Uint8Array(a.w * a.h);
    for (let i = 0; i < a.w * a.h; i++) {
      if (this.grid.t[i] !== Tile.Hazard) continue;
      const x = i % a.w;
      const y = (i - x) / a.w;
      for (let dy = -1; dy <= 1; dy++)
        for (let dx = -1; dx <= 1; dx++) {
          const nx = x + dx;
          const ny = y + dy;
          if (nx >= 0 && ny >= 0 && nx < a.w && ny < a.h) this.nearHazard[ny * a.w + nx] = 1;
        }
    }
    this.planT = -999;
  }

  private cost(i: number, gates: "open" | "any"): number {
    const t = this.grid.t[i]!;
    const door = this.doorCells.get(i);
    if (door) {
      if (t !== Tile.Solid) return 1;
      if (!door.gate) return 2; // a plain door: open it by hand
      if (gates === "any" || this.bot.canPassGate(door.gate)) return 3;
      return Infinity;
    }
    switch (t) {
      case Tile.Empty: case Tile.OneWay: case Tile.Ladder: return this.nearHazard[i] ? NEAR_HAZARD_COST : 1;
      case Tile.Hazard: return HAZARD_COST;
      case Tile.Breakable: return this.bot.canFight() ? 6 : Infinity;
      case Tile.Water: return this.bot.hasAbility("swim") ? 2 : Infinity;
      default: return Infinity;
    }
  }

  private plan(gx: number, gy: number, r: number): { ok: boolean; blockers: GateRef[] } {
    const a = this.bot.area;
    const p = this.bot.me();
    const w = a.w;
    const start = Math.floor(p.y) * w + Math.floor(p.x);
    const gcx = Math.floor(gx);
    const gcy = Math.floor(gy);
    const rr = Math.max(0.5, r);
    const goal = (i: number) => Math.hypot((i % w) + 0.5 - gx, Math.floor(i / w) + 0.5 - gy) <= rr + 0.2 || (i % w === gcx && Math.floor(i / w) === gcy);
    const run = (gates: "open" | "any") => this.astar.search(start, goal, (i, push) => {
      const x = i % w;
      const y = (i - x) / w;
      for (let dy = -1; dy <= 1; dy++)
        for (let dx = -1; dx <= 1; dx++) {
          if (!dx && !dy) continue;
          const nx = x + dx;
          const ny = y + dy;
          if (nx < 0 || ny < 0 || nx >= w || ny >= a.h) continue;
          const j = ny * w + nx;
          let c = this.cost(j, gates);
          if (c === Infinity) continue;
          if (this.avoid.has(j)) c += 40;
          if (dx && dy) {
            if (this.cost(y * w + nx, gates) === Infinity || this.cost(ny * w + x, gates) === Infinity) continue;
            if (this.grid.t[y * w + nx] === Tile.Hazard || this.grid.t[ny * w + x] === Tile.Hazard) c = Math.max(c, HAZARD_COST);
            c *= 1.414;
          }
          push(j, c);
        }
    }, (i) => Math.hypot((i % w) - gcx, Math.floor(i / w) - gcy) * 0.99, 60_000);
    let cells = run("open");
    const blockers: GateRef[] = [];
    if (!cells) {
      const any = run("any");
      if (any) for (const c of any) {
        const d = this.doorCells.get(c);
        if (d?.gate && !this.bot.canPassGate(d.gate) && !blockers.some((b) => b.kind === d.gate!.kind && b.ref === d.gate!.ref)) blockers.push(d.gate);
      }
      if (!any || !blockers.length) return { ok: false, blockers };
      cells = null;
    }
    if (!cells) return { ok: false, blockers };
    this.path = cells.map((i) => ({ x: (i % w) + 0.5, y: Math.floor(i / w) + 0.5 }));
    this.idx = 0;
    return { ok: true, blockers };
  }

  /** Is the straight move between two points clear for the body? */
  private clear(a: Point, b: Point): boolean {
    const d = Math.hypot(b.x - a.x, b.y - a.y);
    const n = Math.ceil(d / 0.25);
    for (let i = 1; i <= n; i++) {
      const x = a.x + ((b.x - a.x) * i) / n;
      const y = a.y + ((b.y - a.y) * i) / n;
      for (const [ox, oy] of [[-BODY_HW, -BODY_HH], [BODY_HW, -BODY_HH], [-BODY_HW, BODY_HH], [BODY_HW, BODY_HH]] as const) {
        const c = Math.floor(y + oy) * this.grid.w + Math.floor(x + ox);
        const t = this.grid.t[c];
        if (t === undefined || this.cost(c, "open") > 1) return false;
      }
    }
    return true;
  }

  /** Steer toward (x, y) until within r. */
  drive(x: number, y: number, r: number, _exit = false): Drive {
    this.refresh();
    const bot = this.bot;
    const p = bot.me();
    const dist = Math.hypot(p.x - x, p.y - y);
    if (dist <= r) return { kind: "arrived" };
    const t = bot.tick;
    const seen = this.seenAt;
    if (seen && Math.hypot(p.x - seen.x, p.y - seen.y) > PUT_BACK + (t - seen.t) * TOP.dashSpeed * DT) this.planT = -999;
    this.seenAt = { x: p.x, y: p.y, t };
    // A goal that just proved unreachable is not planned again every tick (a whole-map A* twice).
    if (this.failAt && Math.abs(this.failAt.x - x) < 0.5 && Math.abs(this.failAt.y - y) < 0.5 && t - this.failAt.t < 45) {
      return dist < 1.6 ? this.straight(x, y) : { kind: "unreachable", note: this.lastNote };
    }
    if (Math.abs(x - this.goal.x) > 0.5 || Math.abs(y - this.goal.y) > 0.5 || t - this.planT > 45 || this.idx >= this.path.length) {
      this.goal = { x, y, r };
      this.planT = t;
      const res = this.plan(x, y, r);
      if (!res.ok) {
        this.path = [];
        this.lastNote = res.blockers.length ? `blocked by ${res.blockers.map((b) => `${b.kind} ${b.ref}`).join(", ")}` : `no walkable path from ${p.x.toFixed(1)},${p.y.toFixed(1)} to ${x.toFixed(1)},${y.toFixed(1)}`;
        bot.reportBlockers(res.blockers);
        this.failAt = { x, y, t };
        // Close enough that the rest is a straight walk (for example onto an object's own cell).
        if (dist < 1.6) return this.straight(x, y);
        return { kind: "unreachable", note: this.lastNote };
      }
      bot.reportBlockers([]);
    }
    // Stuck: not moving for a while.
    if (t - this.lastPos.t >= 30) {
      const moved = Math.hypot(p.x - this.lastPos.x, p.y - this.lastPos.y);
      this.lastPos = { x: p.x, y: p.y, t };
      if (moved < 0.25) {
        this.stuckN++;
        const next = this.path[Math.min(this.idx, this.path.length - 1)];
        if (next) this.avoid.set(Math.floor(next.y) * this.grid.w + Math.floor(next.x), t);
        this.planT = -999;
      } else this.stuckN = 0;
    }
    for (const [c, at] of this.avoid) if (t - at > 600) this.avoid.delete(c);
    // Advance along the path, skipping to the farthest clearly visible waypoint.
    while (this.idx < this.path.length && Math.hypot(this.path[this.idx]!.x - p.x, this.path[this.idx]!.y - p.y) < 0.35) this.idx++;
    let k = this.idx;
    for (let j = Math.min(this.path.length - 1, this.idx + 8); j > this.idx; j--) {
      if (this.clear(p, this.path[j]!)) {
        k = j;
        break;
      }
    }
    this.idx = k;
    const wp = this.path[k] ?? { x, y };
    const input = this.toward(wp.x, wp.y);
    // Something solid right ahead: a breakable to smash or a plain door to open.
    const ahead = this.blockAhead(p, wp);
    if (ahead) {
      const door = this.doorCells.get(ahead.cell);
      if (door && !door.gate && (t & 15) === 0) input.buttons |= Button.Interact;
      if (ahead.tile === Tile.Breakable || this.stuckN > 1) {
        input.aimX = wp.x - p.x;
        input.aimY = wp.y - p.y;
        if ((t & 7) === 0) input.buttons |= Button.Attack;
      }
    }
    return { kind: "move", input };
  }

  private straight(x: number, y: number): Drive {
    return { kind: "move", input: this.toward(x, y) };
  }

  private toward(x: number, y: number): InputFrame {
    const p = this.bot.me();
    const dx = x - p.x;
    const dy = y - p.y;
    const d = Math.hypot(dx, dy) || 1;
    const s = d < 0.3 ? d / 0.3 : 1;
    return { ...NO_INPUT, moveX: (dx / d) * s, moveY: (dy / d) * s, buttons: 0 };
  }

  private blockAhead(p: Point, wp: Point): { cell: number; tile: number } | null {
    const dx = wp.x - p.x;
    const dy = wp.y - p.y;
    const d = Math.hypot(dx, dy);
    if (d < 0.01) return null;
    const x = p.x + (dx / d) * 0.8;
    const y = p.y + (dy / d) * 0.8;
    const cell = Math.floor(y) * this.grid.w + Math.floor(x);
    const tile = this.grid.t[cell];
    if (tile === undefined) return null;
    if (tile === Tile.Breakable || tile === Tile.Solid) return { cell, tile };
    return null;
  }

  /** Grid A* distance in cells (for planning decisions); Infinity when unreachable. */
  distance(x: number, y: number): number {
    const res = this.plan(x, y, 0.5);
    this.planT = -999;
    return res.ok ? this.path.length : Infinity;
  }
}
