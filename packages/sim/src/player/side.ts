/**
 * Side-view player controller. Every number comes from tuning.ts SIDE (or the
 * sideEnvelope derived from it), so the world generator's envelope holds:
 * gravity and jump speed are exactly the envelope's, integrated exactly for
 * constant acceleration within a tick.
 */
import { Button, SIDE, Tile } from "@gen/spec";
import type { Game } from "../game";
import { setAnim } from "../entity";
import { FEEL } from "../feel";
import { approach, sign } from "../math";
import { HIT_D, HIT_L, HIT_R, moveBody, snapOntoLedge, supported, touchingWall } from "../world/collide";
import { emitMove, groundPoundImpact, hazardCheck, trackSafeSpot } from "./common";

export function updateSidePlayer(g: Game): void {
  const e = g.player;
  const P = g.d.pl;
  const dt = g.dt;
  const grid = g.grid;
  const G = g.env.gravity;
  const v0 = g.env.jumpSpeed;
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

  // Water
  const wasWater = P.inWater;
  P.inWater = grid.atf(e.x, e.y - e.h * 0.5) === Tile.Water;
  if (P.inWater !== wasWater) emitMove(g, "splash");
  if (P.inWater) run *= 0.7;

  if (e.grounded) {
    P.coyote = SIDE.coyoteTime;
    P.airJumps = g.has("double_jump") ? 1 : 0;
    P.airDash = 1;
  } else P.coyote -= dt;

  // Walls
  e.wall = touchingWall(grid, e, -1) ? -1 : touchingWall(grid, e, 1) ? 1 : 0;
  // A wall jump reaches a little further than the slide: a press just off the wall still counts.
  const nearWall = e.grounded || !g.has("wall_jump") ? 0
    : e.wall !== 0 ? e.wall
    : touchingWall(grid, e, -1, SIDE.wallJumpReach) ? -1 : touchingWall(grid, e, 1, SIDE.wallJumpReach) ? 1 : 0;
  if (nearWall !== 0) {
    P.wallT = SIDE.coyoteTime;
    P.wallDir = nearWall;
  } else P.wallT -= dt;

  // Ladders
  const col = Math.floor(e.x);
  const onLadder = grid.at(col, Math.floor(e.y - e.h * 0.5)) === Tile.Ladder || grid.at(col, Math.floor(e.y - 0.05)) === Tile.Ladder;
  const ladderBelow = grid.at(col, Math.floor(e.y + 0.05)) === Tile.Ladder;
  if (!P.climbing && P.dashT <= 0 && P.pound === 0 && !locked) {
    if ((onLadder && my < -0.5) || (ladderBelow && e.grounded && my > 0.5)) {
      P.climbing = true;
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
      // Climbed out of the top: stand on the ladder's top.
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

  // Ground pound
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

  // Dash
  if (P.dashBuf > 0 && P.dashCd <= 0 && P.dashT <= 0 && g.has("dash") && !locked && (e.grounded || P.airDash > 0)) {
    P.dashBuf = 0;
    P.dashT = SIDE.dashTime;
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
    // Dash-jump: a grounded jump cancels the dash and keeps its momentum briefly.
    if (P.jumpBuf > 0 && (e.grounded || P.coyote > 0)) {
      P.dashT = 0;
    } else {
      const f = Math.min(1, P.dashT / Math.max(dt, 1e-6));
      e.vx = P.dashDirX * SIDE.dashSpeed;
      e.vy = 0;
      P.dashT -= dt;
      let hits = moveBody(grid, g.platforms, e, e.vx * dt * f, 0, 0);
      // Dash corner correction: clipping the lip of a ledge pops up onto it and keeps dashing.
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

  // Jumps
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
      e.vx = -P.wallDir * SIDE.wallJumpX;
      e.vy = -v0;
      e.facing = -P.wallDir;
      P.wallLock = SIDE.wallJumpLock;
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
    e.vy *= SIDE.jumpCutMul;
    P.cut = true;
  }

  // Horizontal
  if (P.wallLock <= 0) {
    const target = mx * run;
    const accel = (run / SIDE.accelTime) * (e.grounded ? 1 : SIDE.airControl);
    const decel = (run / SIDE.decelTime) * (e.grounded ? 1 : SIDE.airControl);
    const speeding = target !== 0 && (e.vx === 0 || sign(target) === sign(e.vx)) && Math.abs(target) >= Math.abs(e.vx);
    // Knockback and dash carry-over decay at the normal deceleration.
    e.vx = approach(e.vx, target, (speeding ? accel : decel) * dt);
  }
  if (mx !== 0 && !P.swing && P.wallLock <= 0) e.facing = sign(mx);

  // Gravity
  let acc = e.vy < 0 ? G : G * SIDE.fallGravityMul;
  if (P.jumping && g.held(Button.Jump) && Math.abs(e.vy) < SIDE.apexHangSpeed) acc *= SIDE.apexHangMul;
  let maxFall: number = SIDE.maxFallSpeed;
  if (P.inWater && g.has("swim")) {
    acc *= 0.3;
    maxFall = 3;
  }
  let dy = e.vy * dt + 0.5 * acc * dt * dt;
  e.vy += acc * dt;
  let wallSliding = false;
  if (g.has("glide") && g.held(Button.Jump) && e.vy > SIDE.glideFallSpeed && !e.grounded && P.jumpBuf <= 0) {
    e.vy = SIDE.glideFallSpeed;
    dy = e.vy * dt;
  }
  if (g.has("wall_jump") && !e.grounded && e.vy > SIDE.wallSlideSpeed && e.wall !== 0 && sign(mx) === e.wall) {
    e.vy = SIDE.wallSlideSpeed;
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
  // Ledge forgiveness: falling into a wall just below its top while pressing toward it lands on it.
  const into = mx > 0 ? HIT_R : mx < 0 ? HIT_L : 0;
  if (into && hits & into && !(hits & HIT_D) && fallSpeed > 0 && !P.inWater && snapOntoLedge(grid, e, sign(mx), SIDE.ledgeSnap)) {
    hits = (hits & ~(HIT_L | HIT_R)) | HIT_D;
    e.vx = vx;
    e.vy = 0;
  }
  e.hits = hits;
  e.grounded = (hits & HIT_D) !== 0 || (e.vy >= 0 && supported(grid, g.platforms, e));
  if (e.grounded && !wasGrounded) {
    P.jumping = false;
    if (fallSpeed > 6) emitMove(g, "land");
  }
  if (e.grounded && e.vy > 0) e.vy = 0;

  // Animation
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
