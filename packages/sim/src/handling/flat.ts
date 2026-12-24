import { Button, FLAT_FEEL_LIMITS, TOP, dashTravelled, type DashFeel, type TopHandling } from "@gen/spec";
import type { Game } from "../game";

export interface FlatData {
  air: boolean;
  landT: number;
  restT: number;
  knockT: number;
  ramp: number;
}

export function flat(g: Game): FlatData {
  return (g.d.f2 ??= { air: false, landT: 0, restT: 0, knockT: 0, ramp: 0 });
}

export function dashAdvance(d: DashFeel, distance: number, left: number, dt: number): number {
  const u0 = 1 - left / d.time;
  const u1 = u0 + dt / d.time;
  return distance * (dashTravelled(d.curve, u1) - dashTravelled(d.curve, u0));
}

export function flatStop(ticks: number, mul: number): number {
  return Math.max(0, Math.min(ticks + FLAT_FEEL_LIMITS.stopAdd, Math.round(ticks * mul)));
}

export function knockPlayer(g: Game, hold: number): void {
  const d = flat(g);
  d.knockT = hold;
  d.air = true;
  d.ramp = 0;
}

export function topFlatMove(g: Game, F: TopHandling, mx: number, my: number, speed: number): void {
  const e = g.player;
  const P = g.d.pl;
  const d = flat(g);
  const M = F.move;
  const dt = g.dt;
  const pushing = mx !== 0 || my !== 0;
  P.sprinting = g.has("sprint") && g.held(Button.Dash) && pushing;
  const sp = Math.hypot(e.vx, e.vy);
  const want = Math.hypot(mx, my);
  const along = sp > 1e-6 && want > 1e-6 ? (e.vx * mx + e.vy * my) / (sp * want) : 1;

  let top = speed;
  if (P.sprinting) {
    top *= TOP.sprintMul;
    d.ramp = 0;
  } else if (M.run) {
    const steady = pushing && sp > speed * 0.8 && along > Math.cos((M.run.turn * Math.PI) / 180);
    d.ramp = Math.max(0, Math.min(1, d.ramp + (steady ? dt / M.run.ramp : -dt * 4)));
    top *= 1 + (M.run.mul - 1) * d.ramp * d.ramp;
  }
  if (d.restT > 0) {
    d.restT -= dt;
    top = 0;
  }
  if (d.knockT > 0) {
    d.knockT -= dt;
    return;
  }
  const tx = mx * top;
  const ty = my * top;
  const tmag = Math.hypot(tx, ty);
  let rate: number;
  if (tmag < 1e-6) rate = speed / M.stop;
  else if (sp > tmag + 1e-6 && along > 0.99) rate = speed / M.stop;
  else {
    rate = (speed / M.start) * (1 + (M.grip - 1) * (1 - along) * 0.5);
    if (along < 0) rate = Math.max(rate, speed / M.stop);
  }
  const dx = tx - e.vx;
  const dy = ty - e.vy;
  const gap = Math.hypot(dx, dy);
  const step = rate * dt;
  if (gap <= step || gap < 1e-9) {
    e.vx = tx;
    e.vy = ty;
  } else {
    e.vx += (dx / gap) * step;
    e.vy += (dy / gap) * step;
  }
}
