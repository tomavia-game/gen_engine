import { Button, FEEL_LIMITS, FEEL_RECOIL_CLIMB, Flag, type FeelView, type Handling } from "@gen/spec";
import type { Game } from "../game";
import { approach, deg } from "../math";
import { emitFeel, fl } from "./data";
import { gunInHand, settleFeel } from "./move";

export function tickArms(g: Game, H: Handling): void {
  const f = fl(g);
  const W = H.weapons;
  const dt = g.dt;
  if (f.holster > 0) {
    f.holster -= dt;
    if (f.holster <= 0) emitFeel(g, "draw", f.draw);
  } else if (f.draw > 0) f.draw -= dt;
  if (f.bloomT > 0) f.bloomT -= dt;
  else if (f.bloom > 0) f.bloom = Math.max(0, f.bloom - W.bloom.recover * dt);
  const settle = Math.min(1, (dt * 4) / Math.max(0.05, W.recoil.recover));
  f.kick -= f.kick * settle;
  f.rise -= f.rise * settle;
  f.shotT += dt;
  if (f.shotT > W.recoil.recover) f.shots = 0;
  const p = g.player;
  const away = !p.alive || (p.flags & Flag.Driving) !== 0;
  if (away) settleFeel(g);
  f.sprintOut = away ? 0 : Math.max(0, f.sprintOut - dt);
  const want =
    !!W.sights && g.held(Button.Secondary) && gunInHand(g) && !g.d.slots[1]!.id && !away && !g.d.state.open?.build &&
    f.stance !== "slide" && f.stance !== "mantle";
  if (want !== f.aiming) {
    f.aiming = want;
    emitFeel(g, want ? "aim" : "unaim");
  }
  if (W.sights) f.aim = approach(f.aim, want ? 1 : 0, dt / Math.max(0.01, W.sights.time));
  else f.aim = 0;
}

export function slotReady(g: Game, i: number): boolean {
  const f = fl(g);
  if (f.stance === "mantle") return false;
  if (i === 0) return f.holster <= 0 && f.draw <= 0 && (f.sprintOut <= 0 || !gunInHand(g));
  return true;
}

export function spreadNow(g: Game, H: Handling): number {
  const f = fl(g);
  const W = H.weapons;
  const p = g.player;
  const aim = W.sights ? f.aim : 0;
  const hip = W.hip * (1 + ((W.sights ? W.sights.spread : 1) - 1) * aim);
  const run = p.flags & Flag.Driving ? 0 : Math.min(1, Math.hypot(p.vx, p.vy) / Math.max(0.1, g.moveSpeed));
  const steady = f.stance === "crouch" ? W.bloom.crouch : 1;
  return (hip + W.bloom.move * run * (1 - FEEL_LIMITS.aimSteady * aim)) * steady + f.bloom + (f.stance === "air" ? W.bloom.air : 0);
}

export function feltShot(g: Game, H: Handling, dir: number): number {
  const f = fl(g);
  const W = H.weapons;
  const out = dir + f.kick + deg(spreadNow(g, H)) * (g.rand() * 2 - 1);
  const ease = 1 + ((W.sights ? W.sights.kick : 1) - 1) * (W.sights ? f.aim : 0);
  f.bloom = Math.min(W.bloom.max, f.bloom + W.bloom.shot * ease);
  f.bloomT = W.bloom.delay;
  let side = 0;
  const n = f.shots;
  if (W.recoil.pattern === "sway") side = (n % 2 ? 1 : -1) * Math.min(1, (n + 1) / 4);
  else if (W.recoil.pattern === "climb") side = FEEL_RECOIL_CLIMB[n % FEEL_RECOIL_CLIMB.length]!;
  else if (W.recoil.pattern === "buck") side = (g.rand() < 0.5 ? -1 : 1) * (0.6 + 0.4 * g.rand());
  f.kick += deg(W.recoil.kick * ease) * side;
  f.rise += W.recoil.rise * ease;
  f.shots = n + 1;
  f.shotT = 0;
  emitFeel(g, "kick", W.recoil.rise * ease);
  return out;
}

export function onSwitch(g: Game, H: Handling, from: string, quick: boolean): void {
  const f = fl(g);
  const W = H.weapons;
  f.last = from;
  const fast = quick && W.quick !== null;
  f.holster = fast ? 0 : W.holster;
  f.draw = fast ? W.quick! : W.draw;
  f.drawMax = f.draw;
  f.swap = f.holster + f.draw;
  f.bloom = 0;
  f.kick = 0;
  f.rise = 0;
  f.shots = 0;
  if (f.holster > 0) emitFeel(g, "holster", f.holster);
  else emitFeel(g, "draw", f.draw);
}

export function feelView(g: Game, H: Handling): FeelView {
  const f = fl(g);
  const r = (v: number, q = 1000) => Math.round(v * q) / q;
  const left = Math.max(0, f.holster) + Math.max(0, f.draw);
  return {
    stance: g.player.flags & Flag.Driving ? "stand" : f.stance,
    sprint: g.d.pl.sprinting,
    aim: r(f.aim),
    bloom: r(spreadNow(g, H), 100),
    kick: r(f.kick, 10000),
    rise: r(f.rise, 100),
    draw: f.swap > 0 ? r(1 - left / f.swap) : 1,
    z: r(g.player.z, 100),
    land: f.landMax > 0 ? r(Math.max(0, f.landT) / f.landMax) : 0,
  };
}
