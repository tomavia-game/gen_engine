import { Button, TOP, TOP_DASH_DISTANCE, Tile } from "@gen/spec";
import type { Game } from "../game";
import { setAnim } from "../entity";
import { FEEL } from "../feel";
import { approach, sign } from "../math";
import { HIT_D, HIT_L, HIT_R, HIT_U, moveBody, slideCorner } from "../world/collide";
import { emitMove, hazardCheck, trackSafeSpot } from "./common";
import { faceLook } from "../combat/aim";
import { skyAt } from "../world/sky";
import { feltMove } from "../handling/move";
import { dashAdvance, flat, topFlatMove } from "../handling/flat";

export function updateTopPlayer(g: Game): void {
  const e = g.player;
  const P = g.d.pl;
  const dt = g.dt;
  const locked = P.hurtLock > 0 || e.stunT > 0;
  let mx = locked ? 0 : g.input.moveX;
  let my = locked ? 0 : g.input.moveY;
  const mag = Math.hypot(mx, my);
  if (mag < 0.15) mx = my = 0;
  else if (mag > 1) {
    mx /= mag;
    my /= mag;
  }
  P.dashCd -= dt;
  P.hurtLock -= dt;
  const F = g.topFeel;

  const wasWater = P.inWater;
  P.inWater = g.grid.atf(e.x, e.y) === Tile.Water;
  if (P.inWater !== wasWater) {
    const wx = P.inWater ? e.x : e.x - e.vx * dt;
    const wy = P.inWater ? e.y : e.y - e.vy * dt;
    if (!skyAt(g.area, Math.floor(wx), Math.floor(wy))) emitMove(g, "splash");
  }

  let speed = g.moveSpeed * (e.chillT > 0 ? FEEL.playerChillMul : 1) * (P.blockT >= 0 ? FEEL.blockMoveMul : 1) * (P.inWater ? 0.6 : 1);

  if (P.dashBuf > 0 && P.dashCd <= 0 && P.dashT <= 0 && g.has("dash") && !locked && !(F && flat(g).restT > 0)) {
    P.dashBuf = 0;
    P.dashT = F ? F.move.dash.time : TOP.dashTime;
    const a = mx !== 0 || my !== 0 ? Math.atan2(my, mx) : e.dir;
    P.dashDirX = Math.cos(a);
    P.dashDirY = Math.sin(a);
    P.dashCd = P.dashCdMax;
    P.swing = null;
    if (Math.abs(P.dashDirX) > 0.1) e.facing = sign(P.dashDirX);
    emitMove(g, "dash");
  }
  if (P.dashT > 0 && F) {
    const d = F.move.dash;
    const step = dashAdvance(d, TOP_DASH_DISTANCE, P.dashT, dt);
    e.vx = dt > 0 ? (P.dashDirX * step) / dt : 0;
    e.vy = dt > 0 ? (P.dashDirY * step) / dt : 0;
    P.dashT -= dt;
    e.hits = moveBody(g.grid, null, e, P.dashDirX * step, P.dashDirY * step, 0);
    if (P.dashT <= 0) {
      e.vx = P.dashDirX * speed * d.carry;
      e.vy = P.dashDirY * speed * d.carry;
      if (d.rest > 0) flat(g).restT = d.rest;
    }
    setAnim(e, "dash");
    P.dashBuf -= dt;
    hazardCheck(g);
    return;
  }
  if (P.dashT > 0) {
    const f = Math.min(1, P.dashT / Math.max(dt, 1e-6));
    e.vx = P.dashDirX * TOP.dashSpeed;
    e.vy = P.dashDirY * TOP.dashSpeed;
    P.dashT -= dt;
    e.hits = moveBody(g.grid, null, e, e.vx * dt * f, e.vy * dt * f, 0);
    if (P.dashT <= 0) {
      e.vx = P.dashDirX * speed;
      e.vy = P.dashDirY * speed;
    }
    setAnim(e, "dash");
    P.dashBuf -= dt;
    hazardCheck(g);
    return;
  }

  let placed = false;
  if (g.handling) placed = feltMove(g, g.handling, mx, my, speed, locked);
  else if (F) topFlatMove(g, F, mx, my, speed);
  else {
    P.sprinting = g.has("sprint") && g.held(Button.Dash) && (mx !== 0 || my !== 0);
    if (P.sprinting) speed *= TOP.sprintMul;

    const accel = speed / TOP.accelTime;
    const decel = speed / TOP.decelTime;
    const tx = mx * speed;
    const ty = my * speed;
    const fx = tx !== 0 && (e.vx === 0 || sign(tx) === sign(e.vx)) && Math.abs(tx) >= Math.abs(e.vx);
    const fy = ty !== 0 && (e.vy === 0 || sign(ty) === sign(e.vy)) && Math.abs(ty) >= Math.abs(e.vy);
    const knocked = !g.spec.open && P.hurtLock > FEEL.playerHurtLock - TOP.knockbackHold;
    if (!knocked) {
      e.vx = approach(e.vx, tx, (fx ? accel : decel) * dt);
      e.vy = approach(e.vy, ty, (fy ? accel : decel) * dt);
    }
  }
  if (!placed) e.hits = moveBody(g.grid, null, e, e.vx * dt, e.vy * dt, 0);
  if (!g.spec.open && e.hits) {
    const step = speed * dt;
    if (mx !== 0 && my === 0 && e.hits & (HIT_L | HIT_R)) slideCorner(g.grid, e, "x", sign(mx), FEEL.cornerSlide, step);
    else if (my !== 0 && mx === 0 && e.hits & (HIT_U | HIT_D)) slideCorner(g.grid, e, "y", sign(my), FEEL.cornerSlide, step);
  }

  if (Math.abs(mx) > 0.1) e.facing = sign(mx);
  if (mx !== 0 || my !== 0) e.dir = Math.atan2(my, mx);
  const look = g.input.look;
  if (look !== undefined && Number.isFinite(look)) faceLook(e, look);

  if (P.swing) setAnim(e, "attack");
  else if (e.hurtT < 12) setAnim(e, "hurt");
  else if (Math.hypot(e.vx, e.vy) > 0.4) setAnim(e, "move");
  else setAnim(e, "idle");

  P.dashBuf -= dt;
  P.jumpBuf -= dt;
  trackSafeSpot(g);
  hazardCheck(g);
}
