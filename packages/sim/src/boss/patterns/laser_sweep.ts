/**
 * laser_sweep: a telegraphed beam. The live beam is a chain of hostile
 * "beam" segments (static orbit-kind projectiles the pattern moves every
 * tick), so it is drawn, hurts on touch and is cleared on phase change.
 *
 * Top view: a cone telegraph shows the arc the beam will cover (aimed at the
 * player, locked at 70% of the tell) and a line marks the edge it starts from; the beam then sweeps across it at a
 * fixed angular speed. Outrun it round the boss, leave the cone, or dash
 * through the thin beam.
 *
 * Side view: a horizontal beam toward the player at one of two heights,
 * shown by a line telegraph: knee height (jump it) or head height (stay on
 * the ground under it). The beam shoots out to the wall, holds briefly and
 * goes out. Power 4+ fires a second beam at the other height.
 */
import { Team } from "../../entity";
import type { BossPatternModule } from "../registry";
import { aimAtPlayer, halt, sense, tellReady } from "../../ai/helpers";
import { mainTell } from "../../ai/kit";
import { MASK } from "../../world/grid";
import { arenaOf, bcy, bossFloor, bossShot, endAll, tellMany } from "../kit";
import type { Entity } from "../../entity";
import type { Game } from "../../game";
import type { BossAttack } from "@gen/spec";

export const BEAM_R = 0.28;
const SEG = 0.5;
const SPAN = 1.6;
const GROW = 80;
const HOLD = 0.2;
/** Side-view beam centre heights above the floor. */
export const LOW_BEAM = 0.45;
export const HIGH_BEAM = 1.98;

const r0 = (b: Entity) => b.w * 0.5 + 0.3;

function reach(b: Entity, g: Game, dir: number, y: number): number {
  const a = arenaOf(b, g);
  return Math.min(Math.hypot(a.w, a.h), g.grid.castDist(b.x, y, dir, 30, MASK.projectile));
}

function sideTell(b: Entity, g: Game, atk: BossAttack, mul: number): void {
  const p = b.boss!.pat;
  sense(b, g);
  p.dir = (b.ai.pdx ?? 0) >= 0 ? 0 : Math.PI;
  const y = bossFloor(b, g) - (p.low ? LOW_BEAM : HIGH_BEAM);
  p.y = y;
  tellMany(g, b, atk, [["line", b.x + Math.cos(p.dir) * r0(b), y, reach(b, g, p.dir, y) - r0(b), BEAM_R * 2 + 0.5, p.dir]], mul);
}

function clearBeam(g: Game, b: Entity): void {
  const p = b.boss!.pat;
  for (const id of (p.seg ?? []) as number[]) {
    const s = g.get(id);
    if (s) g.remove(s);
  }
  p.seg = [];
}

function place(g: Game, b: Entity, s: Entity, x: number, y: number, vx: number, vy: number): void {
  s.x = x;
  s.y = g.side ? y + BEAM_R : y;
  s.vx = vx;
  s.vy = vy;
  s.team = Team.Hostile;
  if (s.proj) s.proj.team = Team.Hostile;
}

function segment(b: Entity, g: Game, atk: BossAttack, x: number, y: number): number {
  const s = bossShot(b, g, atk, 0, { x, y, kind: "orbit", speed: 0, range: 99, r: BEAM_R, variant: "beam", kb: 4 });
  return s ? s.id : 0;
}

export const laser_sweep: BossPatternModule = {
  start(b, atk, g) {
    halt(b, g);
    sense(b, g);
    const spin = g.rand() < 0.5 ? -1 : 1;
    b.boss!.pat = { st: "tell", aim: aimAtPlayer(b), spin, t: 0, seg: [], low: g.rand() < 0.5, n: 0, vol: atk.power >= 4 ? 2 : 1, wait: 0 };
    if (g.side) sideTell(b, g, atk, 1);
    else {
      const a = arenaOf(b, g);
      const L = Math.hypot(a.w, a.h);
      // The cone is the area swept; the line marks the edge where the beam starts.
      tellMany(g, b, atk, [["cone", b.x, b.y, L, SPAN / 2, b.boss!.pat.aim], ["line", b.x, b.y, L, BEAM_R * 2, b.boss!.pat.aim - (spin * SPAN) / 2]]);
    }
    b.anim = "tell";
  },
  update(b, atk, g) {
    const p = b.boss!.pat;
    halt(b, g);
    const dt = g.dt;
    const tg = mainTell(b);
    if (p.st === "tell") {
      if (!tg) return true;
      if (!g.side && tg.t < 0.7) {
        p.aim = aimAtPlayer(b);
        tg.dir = p.aim;
        const edge = b.telegraphs[1];
        if (edge) edge.dir = p.aim - (p.spin * SPAN) / 2;
      }
      if (!tellReady(tg)) return false;
      endAll(b, 0.3);
      p.st = "beam";
      p.t = 0;
      b.anim = "cast";
      return false;
    }
    if (p.st === "beam") {
      b.armedT = Math.max(b.armedT, 0.1);
      p.t += dt;
      if (g.side) {
        const L = reach(b, g, p.dir, p.y);
        const tip = Math.min(L, r0(b) + GROW * p.t);
        const want = Math.max(0, Math.floor((tip - r0(b)) / SEG) + 1);
        while ((p.seg as number[]).length < want) {
          const d = r0(b) + (p.seg as number[]).length * SEG;
          (p.seg as number[]).push(segment(b, g, atk, b.x + Math.cos(p.dir) * d, p.y));
        }
        (p.seg as number[]).forEach((id, i) => {
          const s = g.get(id);
          if (s) place(g, b, s, b.x + Math.cos(p.dir) * (r0(b) + i * SEG), p.y, 0, 0);
        });
        if (tip >= L && p.t >= (L - r0(b)) / GROW + HOLD) {
          clearBeam(g, b);
          p.n++;
          if (p.n >= p.vol) return true;
          p.st = "gap";
          p.wait = 0.3;
          p.low = !p.low;
        }
        return false;
      }
      const omega = (0.7 + 0.07 * atk.speed) * (b.boss!.enraged ? 1.1 : 1);
      const ang = p.aim - (p.spin * SPAN) / 2 + p.spin * omega * p.t;
      const L = reach(b, g, ang, bcy(g, b));
      const n = Math.max(1, Math.ceil((Math.hypot(arenaOf(b, g).w, arenaOf(b, g).h) - r0(b)) / SEG));
      while ((p.seg as number[]).length < n) (p.seg as number[]).push(segment(b, g, atk, b.x, b.y));
      const c = Math.cos(ang);
      const s = Math.sin(ang);
      (p.seg as number[]).forEach((id, i) => {
        const e = g.get(id);
        if (!e) return;
        const d = Math.min(L, r0(b) + i * SEG);
        place(g, b, e, b.x + c * d, b.y + s * d, -s * omega * d * p.spin, c * omega * d * p.spin);
      });
      if (omega * p.t >= SPAN) {
        clearBeam(g, b);
        return true;
      }
      return false;
    }
    // Between the two side-view beams.
    p.wait -= dt;
    if (p.wait <= 0) {
      p.st = "tell";
      sideTell(b, g, atk, 0.7);
    }
    return false;
  },
  end(b, _atk, g) {
    clearBeam(g, b);
  },
};
