/**
 * Test-only "oracle" dodge bot. It sees what a player sees: telegraphs (and
 * how fast they fill), projectiles in flight, damaging zones and hostile
 * bodies. It does not see the future of the world. To pick a move it plays
 * candidate input plans on a ghost copy of the game that holds only the
 * player (so its own movement, jumps and dashes are exact physics), and
 * checks each path against the danger predicted from what is visible now.
 *
 * How it reads telegraphs: a telegraph lands when its fill reaches 1 (the
 * fill rate is measured while watching); one that is still moving is
 * tracking the player and is ignored until it settles; a thin line is a
 * shot's path (danger arrives at up to the FAIR speed cap); a wide line is a
 * body's dash path (danger sweeps along it); a huge cone is a sweep area
 * (only discouraged). In side view it looks one step further for the best
 * safe plans so it does not jump into a bad landing.
 *
 * Used by the boss dodge tests: a pattern the oracle cannot dodge is a
 * pattern that is not readable or not avoidable.
 */
import { Button, FAIR, Flag, type InputFrame } from "@gen/spec";
import type { Entity, Tell } from "../entity";
import { Team } from "../entity";
import { Game } from "../game";
import { angDiff } from "../math";
import { input } from "../testing";
import { maxShotSpeed } from "../ai/kit";
import { harmBand, harmHalfWidth } from "./helpers";

interface Seen {
  tick: number;
  t: number;
  /** Last tick its position, size or direction changed (it is tracking while this is recent). */
  moved: number;
  key: string;
}

interface Remembered {
  shape: Tell["shape"];
  x: number;
  y: number;
  r: number;
  w: number;
  dir: number;
  until: number;
  /** Tick the telegraph ended (memory only). */
  end?: number;
}

interface Box {
  x: number;
  cy: number;
  hw: number;
  hh: number;
  safe: boolean;
  air: boolean;
}

type Plan = (k: number) => Partial<InputFrame>;

const MARGIN = 0.12;

export interface OracleOpts {
  /** Ticks simulated per candidate. */
  horizon?: number;
  /** Ticks between decisions. */
  every?: number;
  /** Preferred distance from the boss (or nearest hostile). */
  keep?: number;
  /**
   * Among plans hit at the same moment, prefer the one that leaves the danger soonest (default on). Off gives
   * the oracle as it was before the tall-boss proof; oracle-tiebreak.test.ts runs the old suite both ways.
   */
  tieBreak?: boolean;
}

export class Oracle {
  private ghost: Game;
  private seen = new WeakMap<object, Seen>();
  private live = new Set<Tell>();
  private geo = new Map<Tell, Remembered>();
  private memory: Remembered[] = [];
  private plan: Plan = () => ({});
  private planAt = 0;
  private tick = 0;
  readonly horizon: number;
  readonly every: number;
  readonly keep: number;
  readonly tieBreak: boolean;
  /** Last decision's verdict, for debugging. */
  lastHitAt = Infinity;

  constructor(private g: Game, o: OracleOpts = {}) {
    this.horizon = o.horizon ?? 36;
    this.every = o.every ?? 3;
    this.keep = o.keep ?? (g.side ? 7 : 5.5);
    this.tieBreak = o.tieBreak ?? true;
    this.ghost = new Game({ spec: g.spec, world: g.world, seed: 7, autostart: true });
  }

  /** Call once per tick before `decide`: tracks telegraph progress and remembers ones that just ended. */
  observe(): void {
    const g = this.g;
    this.tick++;
    const now = new Set<Tell>();
    for (const e of g.state.entities as Entity[]) {
      if (!e.alive || e.team !== Team.Hostile || (e.kind !== "enemy" && e.kind !== "boss")) continue;
      for (const tg of e.telegraphs) {
        now.add(tg);
        const key = `${tg.x.toFixed(2)},${tg.y.toFixed(2)},${tg.r.toFixed(2)},${tg.dir.toFixed(3)}`;
        const s = this.seen.get(tg);
        if (!s) this.seen.set(tg, { tick: this.tick, t: tg.t, moved: this.tick, key });
        else if (s.key !== key) {
          s.key = key;
          s.moved = this.tick;
        }
        this.geo.set(tg, { shape: tg.shape, x: tg.x, y: tg.y, r: tg.r, w: tg.w, dir: tg.dir, until: 0 });
      }
    }
    for (const tg of this.live) {
      if (now.has(tg)) continue;
      const m = this.geo.get(tg);
      if (m && !(m.shape === "cone" && m.r > 12)) {
        // Thin lines usually carry a stream of shots: treat them as live a little longer.
        m.until = this.tick + (m.shape === "line" && m.w < 1 ? 60 : 26);
        m.end = this.tick;
        this.memory.push(m);
      }
      this.geo.delete(tg);
    }
    this.live = now;
    this.memory = this.memory.filter((m) => m.until > this.tick);
  }

  /** The input for this tick. */
  decide(): InputFrame {
    const k = this.tick - this.planAt;
    if (k >= this.every || this.tick === 1) {
      this.choose();
      return input(this.plan(0));
    }
    return input(this.plan(k));
  }

  private candidates(): { f: Plan; effort: number }[] {
    const out: { f: Plan; effort: number }[] = [];
    if (this.g.side) {
      for (const mx of [-1, 0, 1]) {
        for (const jump of [-1, 0, 6, 12, 18]) {
          for (const kind of jump === 0 ? ["full", "short", "double"] : ["full"]) {
            for (const dash of jump < 0 ? [-1, 0, 8, 16] : [-1, 0, 10]) {
              out.push({ effort: (dash >= 0 ? 0.4 : 0) + (jump >= 0 ? 0.05 : 0), f: (k) => {
                let b = 0;
                if (jump >= 0) {
                  if (kind === "short" ? k >= jump && k < jump + 5 : kind === "double" ? (k >= jump && k < jump + 14) || (k >= jump + 16 && k < jump + 40) : k >= jump && k < jump + 26) b |= Button.Jump;
                }
                if (k === dash) b |= Button.Dash;
                return { moveX: mx, buttons: b };
              } });
            }
          }
        }
      }
      return out;
    }
    for (let i = -1; i < 8; i++) {
      const mx = i < 0 ? 0 : Math.round(Math.cos((i * Math.PI) / 4) * 1000) / 1000;
      const my = i < 0 ? 0 : Math.round(Math.sin((i * Math.PI) / 4) * 1000) / 1000;
      for (const dash of i < 0 ? [-1] : [-1, 0, 8]) {
        for (const stopAt of [99, 10]) out.push({ effort: dash >= 0 ? 0.4 : 0, f: (k) => ({ moveX: k < stopAt ? mx : 0, moveY: k < stopAt ? my : 0, buttons: k === dash ? Button.Dash : 0 }) });
      }
    }
    return out;
  }

  private sync(): void {
    const real = this.g;
    const gh = this.ghost;
    const list = gh.state.entities as Entity[];
    const snap = JSON.parse(JSON.stringify(real.player)) as Entity;
    list.length = 0;
    list.push(gh.player);
    Object.assign(gh.player, snap);
    gh.d.pl = JSON.parse(JSON.stringify(real.d.pl));
    gh.d.prevButtons = real.d.prevButtons;
    gh.d.hitstop = 0;
    gh.d.slowT = 0;
    gh.d.state.mode = "playing";
    gh.d.bossId = 0;
    gh.drainEvents();
  }

  private path(plan: Plan, len = this.horizon): Box[] {
    this.sync();
    const gh = this.ghost;
    const p = gh.player;
    const out: Box[] = [];
    for (let k = 0; k < len; k++) {
      gh.step(input(plan(k)));
      gh.drainEvents();
      out.push({
        x: p.x, cy: gh.side ? p.y - p.h / 2 : p.y, hw: p.w / 2, hh: p.h / 2,
        safe: gh.d.pl.dashT > 0 || p.invulnT > 0 || gh.d.pl.pound === 2,
        air: gh.side && !p.grounded,
      });
    }
    return out;
  }

  private score(f: Plan, len: number, danger: ReturnType<Oracle["snapshot"]>, effort: number): { hit: number; cost: number } {
    const boxes = this.path(f, len);
    let hit = Infinity;
    for (let k = 0; k < boxes.length; k++) {
      if (!boxes[k]!.safe && danger(boxes[k]!, (k + 1) / 60)) {
        hit = k;
        break;
      }
    }
    let soft = 0;
    for (let k = 0; k < boxes.length; k += 3) soft += danger.soft(boxes[k]!, (k + 1) / 60);
    // Among plans hit at the same moment, prefer the one that leaves the danger soonest: the prediction of
    // when an attack lands can be early, and walking out is then the dodge.
    if (hit !== Infinity && this.tieBreak) for (let k = hit; k < boxes.length && !boxes[k]!.safe && danger(boxes[k]!, (k + 1) / 60); k++) soft += 0.5;
    // A dash is a scarce escape: only spend it when it buys real time over walking.
    if (hit !== Infinity && effort >= 0.4) hit -= 8;
    return { hit, cost: this.cost(boxes[boxes.length - 1]!) + soft + effort };
  }

  private choose(): void {
    const plans = this.candidates();
    const danger = this.snapshot();
    const H = this.horizon;
    const scored = plans.map((p) => ({ p, ...this.score(p.f, H, danger, p.effort) }));
    const better = (a: { hit: number; cost: number }, b: { hit: number; cost: number }) => a.hit > b.hit || (a.hit === b.hit && a.cost < b.cost);
    let best = scored[0]!;
    for (const s of scored) if (better(s, best)) best = s;
    // Side view: look one step further for the most promising safe plans, so a jump
    // that is safe now but lands somewhere bad later loses to one that lands well.
    if (this.g.side) {
      const safe = scored.filter((s) => s.hit === Infinity).sort((a, b) => a.cost - b.cost).slice(0, 6);
      if (safe.length > 1) {
        let top: { p: (typeof scored)[number]["p"]; hit: number; cost: number } | null = null;
        for (const s of safe) {
          for (const c of CONTINUATIONS) {
            const f: Plan = (k) => (k < H ? s.p.f(k) : c(k - H));
            const r = this.score(f, H + 30, danger, s.p.effort);
            if (!top || better(r, top)) top = { p: s.p, ...r };
          }
        }
        if (top) best = { p: top.p, hit: top.hit, cost: top.cost };
      }
    }
    this.lastHitAt = best.hit;
    this.plan = best.p.f;
    this.planAt = this.tick;
  }

  /** Where it would like to stand: some distance from the nearest hostile body, off the walls, not dashing for nothing. */
  private cost(b: Box): number {
    const g = this.g;
    let c = 0;
    let nd = Infinity;
    let nx = 0;
    let rush = false;
    let ny = 0;
    for (const e of g.state.entities as Entity[]) {
      if (!e.alive || (e.kind !== "boss" && e.kind !== "enemy")) continue;
      const ey = g.side ? e.y - e.h / 2 : e.y;
      const d = Math.hypot(e.x - b.x, ey - b.cy);
      if (fast(e) || e.telegraphs.some((t) => t.shape === "line" && t.w > 1)) rush = true;
      // Side view: ending up ahead of a body rushing along the floor means meeting it on landing.
      if (g.side && fast(e) && (b.x - e.x) * e.vx > 0) c += 3;
      if (d < nd) {
        nd = d;
        nx = e.x;
        ny = ey;
      }
    }
    if (nd < Infinity) c += g.side ? Math.abs(Math.abs(nx - b.x) - this.keep) : Math.abs(nd - this.keep);
    // Side view: still in the air when a body is rushing (or about to rush) along the floor means landing blind.
    if (g.side && b.air && rush) c += 2;
    void ny;
    const a = g.d.bossId ? g.get(g.d.bossId)?.boss?.arena : null;
    const r = a ?? { x: 0, y: 0, w: g.area.w, h: g.area.h };
    const dw = Math.min(b.x - r.x, r.x + r.w - b.x, g.side ? 99 : b.cy - r.y, g.side ? 99 : r.y + r.h - b.cy);
    if (dw < 3) c += (3 - dw) * 3;
    return c;
  }

  /** Freeze what is visible now into a danger test over future time. */
  private snapshot(): ((b: Box, t: number) => boolean) & { soft: (b: Box, t: number) => number } {
    const g = this.g;
    const side = g.side;
    const tick = this.tick;
    const shots: { x: number; y: number; vx: number; vy: number; gr: number; r: number; life: number }[] = [];
    const blasts: { x: number; y: number; r: number; at: number }[] = [];
    const zones: { x: number; y: number; r: number; life: number }[] = [];
    const bodies: { x: number; y: number; vx: number; vy: number; hw: number; hh: number; agile: number; top: number }[] = [];
    const tells: { m: Remembered; from: number; to: number; tracking?: boolean; mem?: boolean }[] = [];
    const vcap = maxShotSpeed(g);
    for (const e of g.state.entities as Entity[]) {
      if (!e.alive || e.gone || e.team !== Team.Hostile) continue;
      if (e.kind === "projectile" && e.proj) {
        const p = e.proj;
        const cy = side ? e.y - p.r : e.y;
        if (p.kind === "lob" && p.ft > 0) blasts.push({ x: p.tx, y: p.ty, r: Math.max(0.6, p.blast), at: p.ft - p.ftT });
        else if (p.kind === "bomb") blasts.push({ x: e.x, y: cy, r: Math.max(0.6, p.blast), at: p.life });
        else shots.push({ x: e.x, y: cy, vx: e.vx, vy: e.vy, gr: p.grav, r: p.r, life: p.kind === "orbit" ? 0.4 : p.life });
        continue;
      }
      if (e.kind === "zone" && e.zone) {
        if (e.zone.dmg > 0 && e.zone.period > 0) zones.push({ x: e.x, y: side ? e.y - e.zone.r : e.y, r: e.zone.r, life: e.zone.life });
        continue;
      }
      if (e.kind !== "enemy" && e.kind !== "boss") continue;
      if (e.dmg > 0 && e.spawnT <= 0 && !(e.flags & Flag.Hidden)) {
        bodies.push({ x: e.x, y: side ? e.y - e.h / 2 : e.y, vx: e.vx * e.speedMul, vy: e.vy * e.speedMul, hw: Math.min((e.w * 0.8) / 2, harmHalfWidth(g, e)), hh: (e.h * 0.8) / 2, agile: e.kind === "enemy" ? (e.ai.speed ?? 0) * 0.6 : 0, top: e.y - harmBand(g, e) });
      }
      for (const tg of e.telegraphs) {
        const s = this.seen.get(tg);
        let rem: number;
        if (s && tick > s.tick && tg.t > s.t) rem = ((1 - tg.t) * (tick - s.tick)) / (tg.t - s.t) / 60;
        else rem = (1 - tg.t) * FAIR.minTell;
        // A very long cone marks the area a sweep will travel through, not an instant hit:
        // it only discourages standing there; the moving beam itself is a visible danger.
        const sweep = tg.shape === "cone" && tg.r > 12;
        // A telegraph still following the player will follow it anywhere: its current
        // geometry means nothing yet, so it only counts once it has settled.
        const tracking = !!s && tick - s.moved < 4 && tg.t < 0.9;
        tells.push({ m: { shape: tg.shape, x: tg.x, y: tg.y, r: tg.r, w: tg.w, dir: tg.dir, until: 0 }, from: rem - 0.12, to: sweep || tracking ? -9 : rem + 0.36, tracking });
      }
    }
    for (const m of this.memory) tells.push({ m, from: ((m.end ?? tick) - tick) / 60, to: (m.until - tick) / 60, mem: true });

    const soft = (b: Box, t: number) => {
      // Standing inside any telegraph that has not landed yet is discouraged early, not just at impact.
      const pr = Math.max(b.hw, b.hh) * 0.8 + MARGIN;
      let c = 0;
      for (const { m, from } of tells) if (t <= from + 0.12 && inShape(m, b.x, b.cy, pr)) c += 0.15;
      // In side view, hanging in the air while an attack is about to land leaves no way out.
      if (b.air) for (const { from, tracking } of tells) if (t <= from + 0.12) {
        c += tracking ? 0.4 : 0.1;
        break;
      }
      for (const z of zones) if (Math.hypot(b.x - z.x, b.cy - z.y) <= z.r + pr + 0.5) c += 0.1;
      return c;
    };
    const hit = (b: Box, t: number) => {
      const pr = Math.max(b.hw, b.hh) * 0.8 + MARGIN;
      for (const s of shots) {
        if (t > s.life) continue;
        const x = s.x + s.vx * t;
        const y = s.y + s.vy * t + 0.5 * s.gr * t * t;
        const nx = Math.max(b.x - b.hw, Math.min(x, b.x + b.hw));
        const ny = Math.max(b.cy - b.hh, Math.min(y, b.cy + b.hh));
        if ((nx - x) ** 2 + (ny - y) ** 2 <= (s.r + MARGIN) ** 2) return true;
      }
      const ar = Math.max(b.hw, b.hh) * 0.7 + MARGIN;
      for (const z of blasts) {
        if (Math.abs(t - z.at) > 0.12) continue;
        if (Math.hypot(b.x - z.x, b.cy - z.y) <= z.r + ar) return true;
      }
      for (const z of zones) {
        if (t > z.life) continue;
        if (Math.hypot(b.x - z.x, b.cy - z.y) <= z.r + ar) return true;
      }
      for (const o of bodies) {
        // A moving body may stop anywhere along its way (a dash ending): test the whole swept path.
        const tt = Math.min(t, 0.4);
        const u = Math.min(1.2, o.agile * t);
        const ex = b.hw * 0.8 + o.hw + MARGIN + u;
        const ey = b.hh * 0.8 + o.hh + MARGIN + u;
        // A tall grounded boss harms only near the ground and its middle (FAIR.sideBodyClear, sideBodyCross):
        // feet above that band pass over it, and `hw` is the harmful half-width.
        if (b.cy + b.hh < o.top - MARGIN) continue;
        for (let k = 0; k <= 4; k++) {
          const f = (k / 4) * tt;
          if (Math.abs(b.x - (o.x + o.vx * f)) <= ex && Math.abs(b.cy - (o.y + o.vy * f)) <= ey) return true;
        }
      }
      for (const { m, from, to, mem, tracking } of tells) {
        if (m.shape === "line" && m.w < 1) {
          // A thin line is a shot's path: danger arrives with the shots, at most at the
          // FAIR speed cap from the line's start, and keeps coming for a burst.
          if (tracking) continue;
          const along = (b.x - m.x) * Math.cos(m.dir) + (b.cy - m.y) * Math.sin(m.dir);
          const arrive = from + (mem ? 0.12 : 0.12) + Math.max(0, along - 1) / vcap;
          if (t < arrive - 0.1 || t > arrive + 0.3) continue;
          if (inShape(m, b.x, b.cy, pr)) return true;
          continue;
        }
        if (m.shape === "line") {
          // A wide line is a body's dash path: it sweeps past each point quickly, sooner near its start.
          const along = (b.x - m.x) * Math.cos(m.dir) + (b.cy - m.y) * Math.sin(m.dir);
          const d = Math.max(0, along);
          if (t < from + 0.1 + d / 22 - 0.08 || t > from + 0.12 + d / 9 + 0.3) continue;
          if (inShape(m, b.x, b.cy, pr)) return true;
          continue;
        }
        if (t < from || t > to) continue;
        if (inShape(m, b.x, b.cy, pr)) return true;
      }
      return false;
    };
    return Object.assign(hit, { soft });
  }
}

/** Second-stage plans: hold, walk either way, or hop. */
const CONTINUATIONS: Plan[] = [
  () => ({}),
  () => ({ moveX: -1 }),
  () => ({ moveX: 1 }),
  (k) => ({ buttons: k < 20 ? Button.Jump : 0 }),
  (k) => ({ moveX: -1, buttons: k < 20 ? Button.Jump : 0 }),
  (k) => ({ moveX: 1, buttons: k < 20 ? Button.Jump : 0 }),
];

const fast = (e: Entity) => Math.hypot(e.vx, e.vy) > 8;

function inShape(m: Remembered, px: number, py: number, pr: number): boolean {
  const dx = px - m.x;
  const dy = py - m.y;
  const d = Math.hypot(dx, dy);
  switch (m.shape) {
    case "circle":
      return d <= m.r + pr;
    case "ring":
      return Math.abs(d - m.r) <= m.w / 2 + pr;
    case "cone":
      return d <= m.r + pr && (d < pr || Math.abs(angDiff(Math.atan2(dy, dx), m.dir)) <= m.w + Math.atan2(pr, d));
    default: {
      const c = Math.cos(m.dir);
      const s = Math.sin(m.dir);
      const along = dx * c + dy * s;
      return along >= -pr && along <= m.r + pr && Math.abs(-dx * s + dy * c) <= m.w / 2 + pr;
    }
  }
}
