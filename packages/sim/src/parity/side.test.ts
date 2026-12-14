/**
 * Side-view movement parity (docs/feedback/research/mechanics-reference.md section 5.4, and the
 * stream brief). Every number is measured by driving the real controller with scripted input on a
 * hand-made room; thresholds are SIDE_REF in ./reference.ts.
 *
 * Behaviours that would change `sideEnvelope` or what generated levels require (jump height, fall
 * speed, the arc the world generator models) are kept as documented `it.todo`s with the measured
 * value: generated levels and the bots are built on that envelope.
 */
import { afterAll, describe, expect, it, beforeAll } from "vitest";
import { Button, Flag, SIDE, type SimEvent } from "@gen/spec";
import type { Game } from "../game";
import { hurtPlayer } from "../combat/damage";
import { run, until } from "../testing";
import { bareSpec, FLAT_SIDE, game, world } from "../test-utils";
import { SIDE_REF, within } from "./reference";

// The dash's ledge pop and the wider wall-jump reach are built but off by default (SIDE.dashLedgeSnap 0,
// SIDE.wallJumpReach at the old 0.06) until the bots are re-proven with them: this file measures the built
// behaviour, so it switches them on for itself.
const BUILT_SIDE = { dashLedgeSnap: 0.25, wallJumpReach: 0.2 };
const sideWas = { dashLedgeSnap: 0, wallJumpReach: 0 };
beforeAll(() => {
  const t = SIDE as unknown as typeof BUILT_SIDE;
  (sideWas.dashLedgeSnap = t.dashLedgeSnap), (sideWas.wallJumpReach = t.wallJumpReach);
  Object.assign(t, BUILT_SIDE);
});
afterAll(() => void Object.assign(SIDE as unknown as typeof BUILT_SIDE, sideWas));

const side = (abilities: string[] = [], map = FLAT_SIDE): Game =>
  game(bareSpec("side", (s) => {
    s.player.abilities = abilities as never;
  }), world({ map }));

const jumped = (ev: SimEvent[], fx = "jump") => ev.some((e) => e.t === "move_fx" && e.fx === fx);
const invulnerable = (g: Game) => (g.state.entities.find((e) => e.id === g.player.id)!.flags & Flag.Invulnerable) !== 0;

/** Measured values, printed once at the end for the parity table. */
const measured: Record<string, number> = {};
const note = (k: string, v: number) => ((measured[k] = Math.round(v * 1000) / 1000), v);
afterAll(() => console.log("side parity measured", JSON.stringify(measured)));

/* -------------------------------------------------------------- measures */

function runToTopFrames(): number {
  const g = side();
  run(g, 5);
  let n = 0;
  while (g.player.vx < g.moveSpeed - 1e-6 && n < 120) {
    run(g, 1, { moveX: 1 });
    n++;
  }
  return n;
}

function stopFrames(): number {
  const g = side();
  run(g, 5);
  run(g, 30, { moveX: 1 });
  let n = 0;
  while (Math.abs(g.player.vx) > 1e-6 && n < 120) {
    run(g, 1);
    n++;
  }
  return n;
}

/** One tick of full input from standing still: on the ground, then in the air at the apex. */
function airAccelShare(): number {
  const g = side();
  run(g, 5);
  run(g, 1, { moveX: 1 });
  const ground = g.player.vx;
  const a = side();
  run(a, 5);
  run(a, 10, { buttons: Button.Jump });
  a.player.vx = 0;
  run(a, 1, { moveX: 1, buttons: Button.Jump });
  return a.player.vx / ground;
}

const LEDGE = `
  ##############################
  #............................#
  #............................#
  #............................#
  #............................#
  #............................#
  #............................#
  #.P..........................#
  ######.......................#
  #............................#
  #............................#
  ##############################`;

/** Most airborne frames after walking off a ledge on which a jump press still jumps. */
function coyoteFrames(): number {
  let best = 0;
  for (let k = 1; k <= 16; k++) {
    const g = side([], LEDGE);
    run(g, 5);
    until(g, () => !g.player.grounded, 200, { moveX: 1 });
    run(g, k - 1, { moveX: 1 });
    if (!jumped(run(g, 1, { moveX: 1, buttons: Button.Jump }))) break;
    best = k;
  }
  return best;
}

/** Most frames between a jump press in the air and the take-off it produces on landing. */
function bufferFrames(): number {
  const fall = () => {
    const g = side();
    run(g, 10);
    run(g, 20, { buttons: Button.Jump });
    return g;
  };
  const ref = fall();
  let land = 0;
  while (!ref.player.grounded && land < 200) {
    run(ref, 1);
    land++;
  }
  // Landing on tick `land` after release; the take-off comes on the next tick.
  let best = 0;
  for (let p = land; p >= 2; p--) {
    const g = fall();
    run(g, p - 1);
    const ev = run(g, 1, { buttons: Button.Jump }).concat(run(g, land - p + 3));
    if (!jumped(ev)) break;
    best = land + 1 - p;
  }
  return best;
}

/** Highest rise of the feet with jump held for `hold` ticks, and the vertical speed of every tick. */
function jumpArc(hold: number, ticks = 120): { apex: number; vys: number[]; apexTick: number; landTick: number } {
  const g = side();
  run(g, 10);
  const y0 = g.player.y;
  let minY = y0, apexTick = 0, landTick = 0;
  const vys: number[] = [g.player.vy];
  for (let i = 1; i <= ticks; i++) {
    run(g, 1, i <= hold ? { buttons: Button.Jump } : {});
    vys.push(g.player.vy);
    if (g.player.y < minY) {
      minY = g.player.y;
      apexTick = i;
    }
    if (i > 2 && g.player.grounded && !landTick) landTick = i;
  }
  return { apex: y0 - minY, vys, apexTick, landTick };
}

function terminal(): { max: number; jumpSpeed: number } {
  const rows = ["##############################", "#.P..........................#"];
  for (let i = 0; i < 40; i++) rows.push("#............................#");
  rows.push("##############################");
  const g = side([], rows.join("\n"));
  let max = 0;
  for (let i = 0; i < 120; i++) {
    run(g, 1);
    max = Math.max(max, g.player.vy);
  }
  return { max, jumpSpeed: g.env.jumpSpeed };
}

const CEILING = `
  ##############################
  #............................#
  #............................#
  #............................#
  #............................#
  ####.........................#
  #............................#
  #............................#
  #............................#
  ##############################`;

/** Largest overlap of the head with a ceiling corner (in body widths) that the jump slides past. */
function headCornerBodies(): number {
  let best = 0;
  const w = side([], CEILING).player.w;
  for (let o = 0.01; o < w; o += 0.01) {
    const g = side([], CEILING);
    run(g, 3);
    g.player.x = 4 + w / 2 - o;
    let minY = g.player.y;
    for (let i = 0; i < 40; i++) {
      run(g, 1, { buttons: Button.Jump });
      minY = Math.min(minY, g.player.y);
    }
    if (minY >= 6.5) break;
    best = o;
  }
  return best / w;
}

const STEP = `
  ##############################
  #............................#
  #............................#
  #............................#
  #............................#
  #............................#
  #............................#
  #...........##################
  #...........##################
  #.P.........##################
  #...........##################
  ##############################`;

/** How far below a ledge top (tiles) the feet may be, falling and pressing toward it, and still get on. */
function ledgeSnapTiles(): number {
  let best = 0;
  for (let d = 0.02; d < 0.8; d += 0.02) {
    const g = side([], STEP);
    run(g, 3);
    const p = g.player;
    p.x = 12 - p.w / 2 - 0.05;
    p.y = 7 + d;
    p.vx = g.moveSpeed;
    p.vy = 2;
    p.grounded = false;
    g.d.pl.coyote = -1;
    run(g, 20, { moveX: 1 });
    if (!(p.grounded && Math.abs(p.y - 7) < 1e-6 && p.x > 12)) break;
    best = d;
  }
  return best;
}

/** Wall slide on the left wall of the flat room (wall_jump ability). */
function onWall(): Game {
  const g = side(["wall_jump"]);
  run(g, 5);
  run(g, 12, { buttons: Button.Jump, moveX: -1 });
  until(g, () => g.player.wall === -1 && g.player.vy > 0, 120, { moveX: -1 });
  run(g, 5, { moveX: -1 });
  return g;
}

/** Ticks, from the wall jump on, during which holding toward the wall does not slow the kick. */
function wallJumpLockFrames(): number {
  const g = onWall();
  run(g, 1, { moveX: -1, buttons: Button.Jump });
  const kick = g.player.vx;
  let n = 1;
  while (g.player.vx === kick && n < 60) {
    run(g, 1, { moveX: -1, buttons: Button.Jump });
    if (g.player.vx === kick) n++;
  }
  return n;
}

/** Furthest gap (tiles) between body and wall from which a falling player can wall jump. */
function wallJumpReachTiles(): number {
  let best = 0;
  for (let d = 0.01; d < 1; d += 0.01) {
    const g = side(["wall_jump"]);
    run(g, 3);
    const p = g.player;
    p.x = 1 + p.w / 2 + d;
    p.y = 7;
    p.vx = 0;
    p.vy = 1;
    p.grounded = false;
    g.d.pl.coyote = -1;
    g.d.pl.wallT = -1;
    if (!jumped(run(g, 1, { buttons: Button.Jump }), "wall_jump")) break;
    best = d;
  }
  return best;
}

function dash(air: boolean, hold: boolean): { dist: number; frames: number } {
  const g = side(["dash"]);
  run(g, 5);
  if (air) run(g, 10, { buttons: Button.Jump });
  const x0 = g.player.x;
  run(g, 1, { buttons: Button.Dash });
  let frames = 1;
  while (g.d.pl.dashT > 0 && frames < 120) {
    run(g, 1, hold ? { buttons: Button.Dash } : {});
    frames++;
  }
  return { dist: g.player.x - x0, frames };
}

/** Seconds between the starts of two dashes when Dash is tapped every other tick. */
function dashCooldown(): number {
  const g = side(["dash"]);
  run(g, 5);
  const starts: number[] = [];
  for (let i = 0; i < 120 && starts.length < 2; i++) {
    const ev = run(g, 1, { buttons: i % 2 === 0 ? Button.Dash : 0 });
    if (jumped(ev, "dash")) starts.push(i);
  }
  return (starts[1]! - starts[0]!) / 60;
}

function hurtInvulnSeconds(): number {
  const g = side();
  run(g, 5);
  hurtPlayer(g, 1, { source: 0, element: "none", kb: 0, dirX: 1, dirY: 0, kind: "contact" });
  // Ticks from the hit on during which the view carries the Invulnerable flag (hit-stop included).
  let n = 0;
  run(g, 1);
  while (invulnerable(g) && n < 600) {
    run(g, 1);
    n++;
  }
  return (n + 1) / 60;
}

/* ----------------------------------------------------------------- tests */

describe("side-view movement parity (research 5.4)", () => {
  it("#1 reaches full run speed in 3-12 frames", () => {
    expect(within(note("runToTopFrames", runToTopFrames()), SIDE_REF.runToTopFrames)).toBe(true);
  });

  it("#1 stops from full speed in under 0.15 s with no input", () => {
    expect(within(note("stopFrames", stopFrames()), SIDE_REF.stopFrames)).toBe(true);
  });

  it("#2 keeps 50-100% of ground acceleration in the air", () => {
    expect(within(note("airAccelShare", airAccelShare()), SIDE_REF.airAccelShare)).toBe(true);
  });

  it("#3 coyote time: a jump 4-8 frames after leaving a ledge still jumps", () => {
    expect(within(note("coyoteFrames", coyoteFrames()), SIDE_REF.coyoteFrames)).toBe(true);
  });

  it("#4 jump buffer: a press 4-8 frames before landing jumps on landing", () => {
    expect(within(note("bufferFrames", bufferFrames()), SIDE_REF.bufferFrames)).toBe(true);
  });

  it("#5 an early release gives 25-50% of the full jump height", () => {
    const full = jumpArc(90).apex;
    const tap = jumpArc(1).apex;
    expect(within(note("minHopShare", tap / full), SIDE_REF.minHopShare)).toBe(true);
  });

  it("#6 gravity near the apex is about halved while jump is held", () => {
    const { vys } = jumpArc(90);
    const rise = (vys[2]! - vys[1]!) * 60;
    let hang = Infinity;
    for (let i = 1; i < vys.length; i++) if (vys[i - 1]! < 0 && vys[i - 1]! > -SIDE.apexHangSpeed) hang = Math.min(hang, (vys[i]! - vys[i - 1]!) * 60);
    expect(within(note("apexHangShare", hang / rise), SIDE_REF.apexHangShare)).toBe(true);
  });

  // Measured: the band is |vy| < 2.2 tiles/s, 0.12 of the tier-3 jump speed (Celeste 0.38).
  // Widening it raises the real jump above sideEnvelope.jumpHeight (about +13% at 0.4), which
  // the generator, the reachability checker and the bots' route estimates read as exact.
  it.todo("#6 the hang band covers |vy| under 25-50% of the jump speed (measured 0.12; widening it raises the jump above sideEnvelope)");

  it("falling gravity is 1.5-2.5x rising gravity, and the rise takes at least as long as the fall (#7)", () => {
    const { vys, apexTick, landTick } = jumpArc(90);
    const rise = (vys[2]! - vys[1]!) * 60;
    let fall = 0;
    for (let i = 1; i < vys.length && !fall; i++) if (vys[i - 1]! > SIDE.apexHangSpeed && vys[i]! > vys[i - 1]! && vys[i]! < SIDE.maxFallSpeed) fall = (vys[i]! - vys[i - 1]!) * 60;
    expect(within(note("fallGravityMul", fall / rise), SIDE_REF.fallGravityMul)).toBe(true);
    note("riseFrames", apexTick);
    note("fallFrames", landTick - apexTick);
    expect(apexTick).toBeGreaterThanOrEqual(landTick - apexTick);
  });

  it("#8 fall speed is capped", () => {
    const t = terminal();
    note("terminal", t.max);
    expect(t.max).toBeCloseTo(SIDE.maxFallSpeed, 6);
  });

  // Measured: cap 24 tiles/s over a tier-3 jump speed of 18 = 1.33 (tier 1: 1.85, tier 5: 1.04).
  // Raising maxFallSpeed changes the worldgen arc model (worldgen/src/physics.ts reads it), so
  // generated geometry would change; holding down for a faster fall is not in the controller.
  it.todo("#8 terminal fall speed is 1.5-2.3x the jump speed, and holding down raises it (measured 1.33 at jump tier 3; the cap is read by worldgen)");

  it("#9 a head overlapping a ceiling corner by up to half a body width slides round it", () => {
    expect(within(note("headCornerBodies", headCornerBodies()), SIDE_REF.headCornerBodies)).toBe(true);
  });

  // Implemented (SIDE.ledgeSnap, collide.ts snapOntoLedge) but off: switched on, the guide-following
  // bot in verify ends up on a one-way platform above the side_emberwake seed-2 boss and never
  // drops down to it. Measured with it off: 0 tiles; with 0.25: 0.2 tiles.
  it.todo("landing a few pixels short of a ledge top while pressing toward it snaps up onto it (implemented, off until the bot drops through to a boss below it)");

  it("the fall ledge snap, when switched on, catches a ledge a few pixels short", () => {
    const tuning = SIDE as { ledgeSnap: number };
    const was = tuning.ledgeSnap;
    tuning.ledgeSnap = 0.25;
    try {
      expect(within(ledgeSnapTiles(), SIDE_REF.ledgeSnapTiles)).toBe(true);
    } finally {
      tuning.ledgeSnap = was;
    }
    note("ledgeSnapTiles", ledgeSnapTiles());
  });

  it("#10 a wall jump locks input toward the wall for 4-12 frames", () => {
    expect(within(note("wallJumpLockFrames", wallJumpLockFrames()), SIDE_REF.wallJumpLockFrames)).toBe(true);
  });

  it("#10 a wall jump is allowed up to about 3/8 of a body width off the wall", () => {
    const w = side().player.w;
    expect(within(note("wallJumpReachBodies", wallJumpReachTiles() / w), SIDE_REF.wallJumpReachBodies)).toBe(true);
  });

  it("#11 wall slide speed is capped at a small share of the terminal fall speed", () => {
    const g = onWall();
    expect(g.player.anim).toBe("wall");
    expect(within(note("wallSlideShare", g.player.vy / SIDE.maxFallSpeed), SIDE_REF.wallSlideShare)).toBe(true);
  });

  // The slide holds one speed; Celeste eases it toward the full fall speed over 1.2 s. A faster
  // slide would make generated wall-jump shafts harder than the envelope the bots proved.
  it.todo("#11 the wall slide speeds up toward the full fall speed over about 1.2 s (measured: constant)");

  it("#12 dash: a fixed length, ground or air, tap or hold, in a short burst with a short cooldown", () => {
    const a = dash(false, false);
    const b = dash(true, false);
    const c = dash(false, true);
    note("dashTiles", a.dist);
    note("dashFrames", a.frames);
    expect(within(a.dist, SIDE_REF.dashTiles)).toBe(true);
    expect(within(a.frames, SIDE_REF.dashFrames)).toBe(true);
    expect(b.dist).toBeCloseTo(a.dist, 6);
    expect(c.dist).toBeCloseTo(a.dist, 6);
    expect(within(note("dashCooldown", dashCooldown()), SIDE_REF.dashCooldown)).toBe(true);
  });

  it("#12 a dash that clips the lip of a ledge pops up onto it (dash corner correction)", () => {
    const g = side(["dash"], STEP);
    run(g, 3);
    const p = g.player;
    p.x = 9;
    p.y = 7 + 0.6 * SIDE_REF.ledgeSnapTiles[0] + 0.4 * SIDE.dashLedgeSnap;
    p.vy = 0;
    p.grounded = false;
    g.d.pl.coyote = -1;
    run(g, 1, { moveX: 1, buttons: Button.Dash });
    run(g, 20, { moveX: 1 });
    expect(p.x).toBeGreaterThan(13);
    expect(p.y).toBeCloseTo(7, 6);
  });

  it("the dash is invulnerable throughout (the brief asks whether it grants i-frames: it does)", () => {
    const g = side(["dash"]);
    run(g, 5);
    run(g, 1, { buttons: Button.Dash });
    let frames = 0, safe = 0;
    while (g.d.pl.dashT > 0) {
      frames++;
      if (invulnerable(g)) safe++;
      run(g, 1);
    }
    expect(safe).toBe(frames);
  });

  it("a hit gives 0.75-1.5 s of flagged invulnerability", () => {
    expect(within(note("hurtInvuln", hurtInvulnSeconds()), SIDE_REF.hurtInvuln)).toBe(true);
  });
});
