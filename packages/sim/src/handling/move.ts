import { Button, FEEL_LIMITS, Flag, Tile, type Handling } from "@gen/spec";
import type { Game } from "../game";
import { approach, sign } from "../math";
import { emitMove } from "../player/common";
import { emitFeel, fl, type FeelData } from "./data";

const L = FEEL_LIMITS;
const GUNS = new Set(["ranged_shot", "ranged_auto", "ranged_charge", "ranged_spray"]);

export function gunInHand(g: Game): boolean {
  const slot = g.d.slots[0];
  return !!slot && GUNS.has(slot.kind);
}

function lowAhead(g: Game, ux: number, uy: number): boolean {
  const p = g.player;
  return g.grid.atf(p.x + ux * L.mantleReach, p.y + uy * L.mantleReach) === Tile.Low;
}

export function mantleTarget(g: Game, ux: number, uy: number): { x: number; y: number } | null {
  if (!lowAhead(g, ux, uy)) return null;
  const c = Math.cos(L.mantleSquare), s = Math.sin(L.mantleSquare);
  if (!lowAhead(g, ux * c - uy * s, ux * s + uy * c) || !lowAhead(g, ux * c + uy * s, -ux * s + uy * c)) return null;
  const p = g.player;
  const max = L.mantleReach + L.mantleGap + 0.6;
  for (let d = L.mantleReach + 0.1; d <= max; d += 0.1) {
    const x = p.x + ux * d, y = p.y + uy * d;
    const t = g.grid.atf(x, y);
    if (t === Tile.Low) continue;
    if (t !== Tile.Empty) return null;
    if (g.grid.atf(x - 0.3, y) !== Tile.Empty || g.grid.atf(x + 0.3, y) !== Tile.Empty || g.grid.atf(x, y - 0.3) !== Tile.Empty || g.grid.atf(x, y + 0.3) !== Tile.Empty) continue;
    return { x, y };
  }
  return null;
}

function setStance(g: Game, f: FeelData, to: FeelData["stance"]): void {
  if (f.stance === to) return;
  const from = f.stance;
  f.stance = to;
  if (to === "crouch" && from !== "slide") emitFeel(g, "crouch");
  else if (to === "stand" && (from === "crouch" || from === "slide")) emitFeel(g, "stand");
}

export function settleFeel(g: Game): void {
  const f = fl(g);
  if (f.air <= 0 && !f.mantle && f.stance === "stand") return;
  f.air = 0;
  f.mantle = null;
  f.stance = "stand";
  f.sprintT = 0;
  g.player.z = 0;
}

export function clearJump(g: Game): void {
  g.d.pl.jumpBuf = 0;
  const f = fl(g);
  f.tapT = 0;
  f.air = 0;
  if (f.stance === "air" || f.stance === "slide") f.stance = "stand";
}

function tickMantle(g: Game, f: FeelData): void {
  const e = g.player;
  const m = f.mantle!;
  m.t += g.dt;
  const k = Math.min(1, m.t / m.dur);
  e.x = m.fx + (m.tx - m.fx) * k;
  e.y = m.fy + (m.ty - m.fy) * k;
  e.z = 4 * L.mantleArc * k * (1 - k);
  e.vx = e.vy = 0;
  e.hits = 0;
  if (k < 1) return;
  f.mantle = null;
  e.x = m.tx;
  e.y = m.ty;
  e.z = 0;
  e.vx = m.vx;
  e.vy = m.vy;
  f.stance = "stand";
  emitMove(g, "land");
}

function wantsJump(g: Game, f: FeelData, locked: boolean): boolean {
  const P = g.d.pl;
  if (g.pressed(Button.Jump) && g.pressed(Button.Dash)) {
    P.jumpBuf = 0;
    if (!g.has("dash") && g.has("sprint")) f.tapT = L.tap;
  }
  let jump = P.jumpBuf > 0;
  if (f.tapT > 0) {
    f.tapT -= g.dt;
    if (!g.held(Button.Jump)) {
      f.tapT = 0;
      jump = true;
    }
  }
  if (!jump || locked || P.inWater) return false;
  P.jumpBuf = 0;
  return true;
}

export function feltMove(g: Game, H: Handling, mx: number, my: number, base: number, locked: boolean): boolean {
  const e = g.player;
  const P = g.d.pl;
  const f = fl(g);
  const M = H.move;
  const dt = g.dt;
  if (f.mantle) {
    tickMantle(g, f);
    P.sprinting = false;
    return true;
  }
  if (f.slideCd > 0) f.slideCd -= dt;
  if (f.landT > 0) f.landT -= dt;
  const moving = mx !== 0 || my !== 0;
  const mag = Math.hypot(mx, my) || 1;
  const ux = mx / mag, uy = my / mag;
  const look = g.input.look;
  let fwd = 1;
  if (moving && look !== undefined && Number.isFinite(look)) fwd = ux * Math.cos(look) + uy * Math.sin(look);
  const dirMul = fwd >= 0 ? M.strafe + (1 - M.strafe) * fwd : M.strafe + (M.back - M.strafe) * -fwd;
  const sneakHeld = g.held(Button.Sneak);
  const sp = Math.hypot(e.vx, e.vy);
  const jump = wantsJump(g, f, locked);

  if (M.mantle && moving && !locked && !P.inWater && f.stance !== "slide") {
    const to = mantleTarget(g, ux, uy);
    f.pushT = to ? f.pushT + dt : 0;
    if (to && (jump || f.air > 0 || f.pushT >= M.mantle.hold)) {
      const keep = Math.max(sp, base * 0.5) * M.mantle.keep;
      f.mantle = { t: 0, dur: Math.max(L.mantleMin, M.mantle.time), fx: e.x, fy: e.y, tx: to.x, ty: to.y, vx: ux * keep, vy: uy * keep };
      f.pushT = 0;
      f.air = 0;
      f.stance = "mantle";
      P.swing = null;
      emitFeel(g, "mantle", f.mantle.dur);
      emitMove(g, "jump");
      tickMantle(g, f);
      P.sprinting = false;
      return true;
    }
  } else f.pushT = 0;

  if (f.air > 0) {
    f.air -= dt;
    const k = 1 - Math.max(0, f.air) / f.airT;
    e.z = 4 * f.airH * k * (1 - k);
    if (f.air <= 0) {
      e.z = 0;
      const J = M.jump;
      const keep = J ? J.keep : 1;
      e.vx *= keep;
      e.vy *= keep;
      f.landT = f.landMax = J ? J.land : 0;
      emitMove(g, "land");
      if (f.landMax >= L.hardLand) emitFeel(g, "hard_land", f.landMax);
      f.stance = "stand";
      setStance(g, f, sneakHeld && M.crouch ? "crouch" : "stand");
    }
  } else if (jump && M.jump) {
    if (f.stance === "slide") {
      f.slideCd = M.slide ? M.slide.cooldown : 0;
      emitFeel(g, "slide_end");
    }
    f.air = f.airT = M.jump.time;
    f.airH = M.jump.height;
    f.stance = "air";
    emitMove(g, "jump");
  }

  if (f.stance === "slide") {
    const S = M.slide!;
    f.slideT += dt;
    let v = sp;
    if (moving && v > 0.01) {
      const cur = Math.atan2(e.vy, e.vx);
      let d = Math.atan2(uy, ux) - cur;
      while (d > Math.PI) d -= Math.PI * 2;
      while (d < -Math.PI) d += Math.PI * 2;
      const a = cur + Math.max(-S.steer * dt, Math.min(S.steer * dt, d));
      e.vx = Math.cos(a) * v;
      e.vy = Math.sin(a) * v;
    }
    v = Math.max(0, sp - S.friction * dt);
    if (sp > 0.001) {
      e.vx *= v / sp;
      e.vy *= v / sp;
    }
    const floor = base * (M.crouch ? M.crouch.speed : L.slideFloor);
    if (v <= floor || f.slideT >= S.time || !sneakHeld || e.hits !== 0 || locked) {
      f.slideCd = S.cooldown;
      emitFeel(g, "slide_end");
      setStance(g, f, sneakHeld && M.crouch ? "crouch" : "stand");
    }
    P.sprinting = false;
    return false;
  }

  if (f.stance !== "air") {
    if (M.slide && g.pressed(Button.Sneak) && f.slideCd <= 0 && !locked && sp >= g.moveSpeed * M.slide.min) {
      f.stance = "slide";
      f.slideT = 0;
      e.vx *= M.slide.boost;
      e.vy *= M.slide.boost;
      e.hits = 0;
      emitFeel(g, "slide", Math.hypot(e.vx, e.vy));
      P.sprinting = false;
      return false;
    }
    setStance(g, f, sneakHeld && M.crouch ? "crouch" : "stand");
  }

  const crouched = f.stance === "crouch";
  const cone = M.sprint.cone >= 180 || fwd >= Math.cos((M.sprint.cone * Math.PI) / 180);
  const firing = M.sprint.out > 0 && gunInHand(g) && (g.held(Button.Attack) || g.d.slots[0]!.buf > 0);
  const sprinting = g.has("sprint") && g.held(Button.Dash) && moving && cone && !crouched && !firing && f.aim <= 0 && !locked;
  if (sprinting) f.sprintT = Math.min(M.sprint.ramp, f.sprintT + dt);
  else f.sprintT = Math.max(0, f.sprintT - dt * L.sprintFade);
  const sk = M.sprint.ramp > 0 ? f.sprintT / M.sprint.ramp : sprinting ? 1 : 0;
  if (sprinting && M.sprint.out > 0) f.sprintOut = M.sprint.out;
  else if (f.sprintOut > 0) f.sprintOut -= dt;
  P.sprinting = sprinting;

  const sights = H.weapons.sights;
  const ref = base * (1 + (M.sprint.mul - 1) * sk);
  let top = ref * dirMul;
  if (crouched && M.crouch && !(e.flags & Flag.Sneaking)) top *= M.crouch.speed;
  if (sights && f.aim > 0) top *= 1 + (sights.move - 1) * f.aim;
  if (f.landT > 0 && f.landMax > 0) top *= 1 - L.landSlow * (f.landT / f.landMax);

  const air = f.stance === "air" && M.jump ? M.jump.air : 1;
  if (air < 1 && !moving) return false;
  const tx = mx * top;
  const ty = my * top;
  const accel = (ref / M.accel) * air;
  const decel = (ref / M.stop) * air;
  const fx = tx !== 0 && (e.vx === 0 || sign(tx) === sign(e.vx)) && Math.abs(tx) >= Math.abs(e.vx);
  const fy = ty !== 0 && (e.vy === 0 || sign(ty) === sign(e.vy)) && Math.abs(ty) >= Math.abs(e.vy);
  e.vx = approach(e.vx, tx, (fx ? accel : decel) * dt);
  e.vy = approach(e.vy, ty, (fy ? accel : decel) * dt);
  return false;
}
