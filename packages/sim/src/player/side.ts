import { Button, FLAT_FEEL_LIMITS, SIDE, SIDE_DASH_DISTANCE, Tile, type SideMoveFeel } from "@gen/spec";
import type { Game } from "../game";
import { setAnim } from "../entity";
import { FEEL } from "../feel";
import { approach, sign } from "../math";
import { HIT_D, HIT_L, HIT_R, moveBody, snapOntoLedge, supported, touchingWall } from "../world/collide";
import { emitMove, groundPoundImpact, hazardCheck, trackSafeSpot } from "./common";
import { dashAdvance, flat } from "../handling/flat";

function leaveGround(vx: number, run: number, tempo: number): number {
  const a = Math.abs(vx);
  return sign(vx) * Math.min(a / tempo, Math.max(a, run / tempo));
}

export function updateSidePlayer(g: Game): void {
  const e = g.player;
  const P = g.d.pl;
  const dt = g.dt;
  const grid = g.grid;
  const M = g.sideFeel ? g.sideFeel.move : null;
  const D = M ? flat(g) : null;
  const tempo = M ? M.tempo : 1;
  const G = g.env.gravity / (tempo * tempo);
  const v0 = g.jumpSpeed;
  const locked = P.hurtLock > 0 || e.stunT > 0;
  let mx = locked ? 0 : g.input.moveX;
  if (Math.abs(mx) < 0.2) mx = 0;
  mx = Math.max(-1, Math.min(1, mx));
  const my = locked ? 0 : g.input.moveY;
  const blocking = P.blockT >= 0;
  const chill = e.chillT > 0 ? FEEL.playerChillMul : 1;
  let run = g.moveSpeed * chill * (blocking ? FEEL.blockMoveMul : 1);

  P.dashCd -= dt;
  P.wallLock -= dt;
  P.hurtLock -= dt;
  e.dropT -= dt;
  if (D) {
    D.landT -= dt;
    D.restT -= dt;
    D.knockT -= dt;
  }

  const wasWater = P.inWater;
  P.inWater = grid.atf(e.x, e.y - e.h * 0.5) === Tile.Water;
  if (P.inWater !== wasWater) emitMove(g, "splash");
  if (P.inWater) run *= 0.7;

  if (e.grounded) {
    P.coyote = M ? M.coyote : SIDE.coyoteTime;
    P.airJumps = g.has("double_jump") ? 1 : 0;
    P.airDash = 1;
  } else P.coyote -= dt;

  e.wall = touchingWall(grid, e, -1) ? -1 : touchingWall(grid, e, 1) ? 1 : 0;
  const nearWall = e.grounded || !g.has("wall_jump") ? 0
    : e.wall !== 0 ? e.wall
    : touchingWall(grid, e, -1, SIDE.wallJumpReach) ? -1 : touchingWall(grid, e, 1, SIDE.wallJumpReach) ? 1 : 0;
  if (nearWall !== 0) {
    P.wallT = SIDE.coyoteTime;
    P.wallDir = nearWall;
  } else P.wallT -= dt;

  const col = Math.floor(e.x);
  const onLadder = grid.at(col, Math.floor(e.y - e.h * 0.5)) === Tile.Ladder || grid.at(col, Math.floor(e.y - 0.05)) === Tile.Ladder;
  const ladderBelow = grid.at(col, Math.floor(e.y + 0.05)) === Tile.Ladder;
  if (!P.climbing && P.dashT <= 0 && P.pound === 0 && !locked) {
    if ((onLadder && my < -0.5) || (ladderBelow && e.grounded && my > 0.5)) {
      P.climbing = true;
      if (D) D.air = true;
      e.x = col + 0.5;
      e.vx = e.vy = 0;
      if (ladderBelow && my > 0.5) e.dropT = 0.12;
    }
  }
  if (P.climbing) {
    if (P.jumpBuf > 0) {
      P.climbing = false;
      P.jumpBuf = 0;
      e.vy = -v0;
      P.jumping = true;
      P.cut = false;
      emitMove(g, "jump");
    } else if (!onLadder && !ladderBelow) {
      P.climbing = false;
    } else {
      e.vx = mx * SIDE.climbSpeed * 0.5;
      e.vy = my * SIDE.climbSpeed;
      if (my > 0) e.dropT = 0.05;
      const hits = moveBody(grid, g.platforms, e, e.vx * dt, e.vy * dt, 0);
      e.hits = hits;
      const r = Math.floor(e.y - 0.01);
      if (my < 0 && grid.at(col, Math.floor(e.y - e.h * 0.5)) !== Tile.Ladder && grid.at(col, r) === Tile.Ladder && grid.at(col, r - 1) !== Tile.Ladder) {
        e.y = r;
        e.vy = 0;
        P.climbing = false;
        e.grounded = true;
      } else if (hits & HIT_D && my > 0) P.climbing = false;
      else e.grounded = false;
      setAnim(e, "climb");
      if (my === 0 && mx === 0) e.animT = 0;
      finish(g);
      return;
    }
  }

  if (P.pound === 0 && !e.grounded && g.has("ground_pound") && my > 0.5 && g.d.slots[0]!.buf > 0 && P.dashT <= 0 && !locked) {
    g.d.slots[0]!.buf = 0;
    P.pound = 1;
    P.poundT = 0.12;
    P.swing = null;
  }
  if (P.pound === 1) {
    P.poundT -= dt;
    e.vx = 0;
    e.vy = 0;
    if (P.poundT <= 0) P.pound = 2;
    setAnim(e, "attack");
    finish(g);
    return;
  }
  if (P.pound === 2) {
    e.vx = 0;
    e.vy = SIDE.groundPoundSpeed;
    const hits = moveBody(grid, g.platforms, e, 0, e.vy * dt, 0);
    e.hits = hits;
    if (hits & HIT_D) {
      if (!groundPoundImpact(g)) {
        P.pound = 0;
        e.grounded = true;
        e.vy = 0;
      }
    }
    setAnim(e, "attack");
    hazardCheck(g);
    finish(g);
    return;
  }

  if (P.dashBuf > 0 && P.dashCd <= 0 && P.dashT <= 0 && g.has("dash") && !locked && (e.grounded || P.airDash > 0) && !(D && D.restT > 0)) {
    P.dashBuf = 0;
    P.dashT = M ? M.dash.time : SIDE.dashTime;
    P.dashDirX = mx !== 0 ? sign(mx) : e.facing;
    P.dashDirY = 0;
    if (!e.grounded) P.airDash = 0;
    P.dashCd = P.dashCdMax;
    P.climbing = false;
    P.swing = null;
    e.facing = P.dashDirX;
    emitMove(g, "dash");
  }
  if (P.dashT > 0) {
    if (P.jumpBuf > 0 && (e.grounded || P.coyote > 0)) {
      P.dashT = 0;
      if (M) e.vx = P.dashDirX * Math.min(Math.abs(e.vx), SIDE.dashSpeed);
    } else if (M && D) {
      const step = dashAdvance(M.dash, SIDE_DASH_DISTANCE, P.dashT, dt);
      e.vx = dt > 0 ? (P.dashDirX * step) / dt : 0;
      e.vy = 0;
      P.dashT -= dt;
      let hits = moveBody(grid, g.platforms, e, P.dashDirX * step, 0, 0);
      if (hits & (P.dashDirX > 0 ? HIT_R : HIT_L) && snapOntoLedge(grid, e, P.dashDirX, M.ledge)) hits &= ~(HIT_L | HIT_R);
      e.hits = hits;
      e.grounded = supported(grid, g.platforms, e);
      if (P.dashT <= 0) {
        e.vx = P.dashDirX * (e.grounded ? run * M.dash.carry : run / tempo);
        if (e.grounded && M.dash.rest > 0) D.restT = M.dash.rest;
        D.air = !e.grounded;
      }
      setAnim(e, "dash");
      finish(g);
      return;
    } else {
      const f = Math.min(1, P.dashT / Math.max(dt, 1e-6));
      e.vx = P.dashDirX * SIDE.dashSpeed;
      e.vy = 0;
      P.dashT -= dt;
      let hits = moveBody(grid, g.platforms, e, e.vx * dt * f, 0, 0);
      if (hits & (P.dashDirX > 0 ? HIT_R : HIT_L) && snapOntoLedge(grid, e, P.dashDirX, SIDE.dashLedgeSnap)) {
        hits &= ~(HIT_L | HIT_R);
        e.vx = P.dashDirX * SIDE.dashSpeed;
      }
      e.hits = hits;
      e.grounded = supported(grid, g.platforms, e);
      if (P.dashT <= 0) e.vx = P.dashDirX * run;
      setAnim(e, "dash");
      finish(g);
      return;
    }
  }

  if (P.jumpBuf > 0 && !locked) {
    if (P.inWater && g.has("swim")) {
      e.vy = -v0 * 0.6;
      P.jumpBuf = 0;
      emitMove(g, "jump");
    } else if (e.grounded || P.coyote > 0) {
      if (my > 0.5 && e.grounded && standingOnOneWay(g)) {
        e.dropT = 0.22;
        e.grounded = false;
        P.jumpBuf = 0;
      } else {
        e.vy = -v0;
        P.jumping = true;
        P.cut = false;
        P.coyote = 0;
        P.jumpBuf = 0;
        e.grounded = false;
        emitMove(g, "jump");
      }
    } else if (P.wallT > 0 && g.has("wall_jump")) {
      e.vx = (-P.wallDir * SIDE.wallJumpX) / tempo;
      e.vy = -v0;
      e.facing = -P.wallDir;
      P.wallLock = SIDE.wallJumpLock * tempo;
      P.wallT = 0;
      P.jumping = true;
      P.cut = false;
      P.jumpBuf = 0;
      emitMove(g, "wall_jump");
    } else if (P.airJumps > 0) {
      e.vy = -v0 * Math.sqrt(SIDE.doubleJumpMul);
      P.airJumps--;
      P.jumping = true;
      P.cut = false;
      P.jumpBuf = 0;
      emitMove(g, "double_jump");
    }
  }
  if (P.jumping && !g.held(Button.Jump) && e.vy < 0 && !P.cut) {
    e.vy *= M ? M.cut : SIDE.jumpCutMul;
    P.cut = true;
  }

  if (D) {
    if (e.grounded) D.air = false;
    else if (!D.air) {
      D.air = true;
      e.vx = leaveGround(e.vx, run, tempo);
    }
  }
  if (M && D) {
    if (P.wallLock <= 0 && D.knockT <= 0) e.vx = approach(e.vx, ...steer(M, D.landT > 0, D.restT > 0, e.grounded, e.vx, mx, run, dt));
  } else if (P.wallLock <= 0) {
    const target = mx * run;
    const accel = (run / SIDE.accelTime) * (e.grounded ? 1 : SIDE.airControl);
    const decel = (run / SIDE.decelTime) * (e.grounded ? 1 : SIDE.airControl);
    const speeding = target !== 0 && (e.vx === 0 || sign(target) === sign(e.vx)) && Math.abs(target) >= Math.abs(e.vx);
    e.vx = approach(e.vx, target, (speeding ? accel : decel) * dt);
  }
  if (mx !== 0 && !P.swing && P.wallLock <= 0) e.facing = sign(mx);

  let acc = e.vy < 0 ? G : G * SIDE.fallGravityMul;
  if (P.jumping && g.held(Button.Jump) && Math.abs(e.vy) < SIDE.apexHangSpeed / tempo) acc *= SIDE.apexHangMul;
  let maxFall: number = SIDE.maxFallSpeed / tempo;
  if (P.inWater && g.has("swim")) {
    acc *= 0.3;
    maxFall = 3 / tempo;
  }
  let dy = e.vy * dt + 0.5 * acc * dt * dt;
  e.vy += acc * dt;
  let wallSliding = false;
  if (g.has("glide") && g.held(Button.Jump) && e.vy > SIDE.glideFallSpeed / tempo && !e.grounded && P.jumpBuf <= 0) {
    e.vy = SIDE.glideFallSpeed / tempo;
    dy = e.vy * dt;
  }
  if (g.has("wall_jump") && !e.grounded && e.vy > SIDE.wallSlideSpeed / tempo && e.wall !== 0 && sign(mx) === e.wall) {
    e.vy = SIDE.wallSlideSpeed / tempo;
    dy = e.vy * dt;
    wallSliding = true;
  }
  if (e.vy > maxFall) {
    e.vy = maxFall;
    dy = Math.min(dy, maxFall * dt);
  }

  const wasGrounded = e.grounded;
  const fallSpeed = e.vy;
  const vx = e.vx;
  let hits = moveBody(grid, g.platforms, e, e.vx * dt, dy, SIDE.cornerCorrection);
  const into = mx > 0 ? HIT_R : mx < 0 ? HIT_L : 0;
  if (into && hits & into && !(hits & HIT_D) && fallSpeed > 0 && !P.inWater && snapOntoLedge(grid, e, sign(mx), M ? M.ledge : SIDE.ledgeSnap)) {
    hits = (hits & ~(HIT_L | HIT_R)) | HIT_D;
    e.vx = vx;
    e.vy = 0;
  }
  e.hits = hits;
  e.grounded = (hits & HIT_D) !== 0 || (e.vy >= 0 && supported(grid, g.platforms, e));
  if (e.grounded && !wasGrounded) {
    P.jumping = false;
    if (fallSpeed * tempo > 6) emitMove(g, "land");
    if (M && D && M.land.time > 0 && fallSpeed * tempo > FLAT_FEEL_LIMITS.hardFall) D.landT = M.land.time;
  }
  if (e.grounded && e.vy > 0) e.vy = 0;

  if (P.swing) setAnim(e, "attack");
  else if (e.hurtT < 12) setAnim(e, "hurt");
  else if (wallSliding) setAnim(e, "wall");
  else if (!e.grounded) setAnim(e, e.vy < 0 ? "jump" : "fall");
  else if (Math.abs(e.vx) > 0.4) setAnim(e, "move");
  else setAnim(e, "idle");

  trackSafeSpot(g);
  hazardCheck(g);
  finish(g);
}

function steer(M: SideMoveFeel, landing: boolean, resting: boolean, grounded: boolean, vx: number, mx: number, run: number, dt: number): [number, number] {
  const speed = Math.abs(vx);
  const turning = vx !== 0 && mx !== 0 && sign(mx) !== sign(vx);
  if (grounded) {
    const target = resting ? 0 : mx * run * (landing ? M.land.slow : 1);
    const rate = target === 0 ? run / M.stop : turning ? (run / M.stop) * M.turn : Math.abs(target) >= speed ? run / M.start : run / M.stop;
    return [target, rate * dt];
  }
  const cap = run / M.tempo;
  const target = mx * cap;
  const gain = ((run / SIDE.accelTime) * SIDE.airControl) / (M.tempo * M.tempo);
  const loss = ((run / SIDE.decelTime) * SIDE.airControl) / (M.tempo * M.tempo);
  let rate = target === 0 ? loss * M.drift : turning ? loss * M.steer : Math.abs(target) >= speed ? gain * M.steer : loss;
  if (speed > cap + 1e-9) rate = Math.max(rate, loss);
  return [target, rate * dt];
}

function standingOnOneWay(g: Game): boolean {
  const e = g.player;
  if (e.groundRef) return true;
  const r = Math.floor(e.y + 0.02);
  const c0 = Math.floor(e.x - e.w / 2 + 1e-4);
  const c1 = Math.floor(e.x + e.w / 2 - 1e-4);
  let any = false;
  for (let c = c0; c <= c1; c++) {
    const t = g.grid.at(c, r);
    if (t === Tile.Solid || t === Tile.Breakable) return false;
    if (t === Tile.OneWay || (t === Tile.Ladder && g.grid.at(c, r - 1) !== Tile.Ladder)) any = true;
  }
  return any;
}

function finish(g: Game): void {
  const P = g.d.pl;
  P.jumpBuf -= g.dt;
  P.dashBuf -= g.dt;
}
