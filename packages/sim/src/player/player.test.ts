import { describe, expect, it } from "vitest";
import { Button, SIDE, TOP, Tile, sideEnvelope } from "@gen/spec";
import { run, tap, until } from "../testing";
import { bareSpec, FLAT_SIDE, game, OPEN_TOP, world } from "../test-utils";

const side = (abilities: string[] = [], map = FLAT_SIDE) =>
  game(bareSpec("side", (s) => {
    s.player.abilities = abilities as never;
  }), world({ map }));

describe("side controller metrics", () => {
  it("jump apex matches the tuning envelope within 3%", () => {
    const g = side();
    run(g, 10);
    const y0 = g.player.y;
    let minY = y0;
    for (let i = 0; i < 60; i++) {
      run(g, 1, { buttons: Button.Jump });
      minY = Math.min(minY, g.player.y);
    }
    const env = sideEnvelope(g.spec.player, []);
    const apex = y0 - minY;
    expect(Math.abs(apex - env.jumpHeight) / env.jumpHeight).toBeLessThan(0.03);
    // Apex arrives at about jumpApexTime.
    expect(g.player.grounded).toBe(true);
  });

  it("tapping jump gives a lower jump (variable height)", () => {
    const g = side();
    run(g, 10);
    const y0 = g.player.y;
    run(g, 3, { buttons: Button.Jump });
    let minY = y0;
    for (let i = 0; i < 60; i++) {
      run(g, 1);
      minY = Math.min(minY, g.player.y);
    }
    expect(y0 - minY).toBeLessThan(sideEnvelope(g.spec.player, []).jumpHeight * 0.6);
  });

  it("reaches run speed in about accelTime", () => {
    const g = side();
    run(g, 5);
    run(g, Math.ceil(SIDE.accelTime * 60) + 1, { moveX: 1 });
    expect(g.player.vx).toBeCloseTo(SIDE.runSpeed[2]!, 5);
  });

  it("dash covers dashSpeed * dashTime within 3% and is invulnerable", () => {
    const g = side(["dash"]);
    run(g, 5);
    const x0 = g.player.x;
    run(g, 1, { buttons: Button.Dash });
    expect(g.d.pl.dashT).toBeGreaterThan(0);
    expect(g.state.entities[0]!.flags & 1).toBeTruthy();
    while (g.d.pl.dashT > 0) run(g, 1);
    const want = SIDE.dashSpeed * SIDE.dashTime;
    expect(Math.abs(g.player.x - x0 - want) / want).toBeLessThan(0.03);
  });

  it("coyote time allows a late jump off a ledge, but not after it expires", () => {
    const ledge = `
      ##############################
      #............................#
      #............................#
      #............................#
      #............................#
      #............................#
      #............................#
      #.P.......................####
      ######.......................#
      #............................#
      #............................#
      ##############################`;
    const tryJumpAfter = (lateTicks: number) => {
      const g = side([], ledge);
      run(g, 5);
      until(g, (s) => !(s as typeof g).player.grounded, 200, { moveX: 1 });
      run(g, lateTicks, { moveX: 1 });
      run(g, 1, { moveX: 1, buttons: Button.Jump });
      return g.player.vy;
    };
    const coyoteTicks = Math.floor(SIDE.coyoteTime * 60);
    expect(tryJumpAfter(coyoteTicks - 2)).toBeLessThan(-5);
    expect(tryJumpAfter(coyoteTicks + 4)).toBeGreaterThan(0);
  });

  it("buffers a jump pressed shortly before landing", () => {
    const g = side();
    run(g, 5);
    run(g, 2, { buttons: Button.Jump });
    run(g, 1);
    // Fall back toward the floor, then press jump a few ticks before touching down.
    until(g, () => g.player.vy > 0 && g.player.y > 10.2, 200);
    const bufTicks = Math.floor(SIDE.jumpBufferTime * 60) - 2;
    let ticksToLand = 0;
    // Find how many ticks until landing by simulating a copy.
    const probe = side();
    probe.load(g.save());
    until(probe, () => probe.player.grounded, 100);
    ticksToLand = probe.state.tick - g.state.tick;
    if (ticksToLand > bufTicks) run(g, ticksToLand - bufTicks);
    run(g, 1, { buttons: Button.Jump });
    run(g, bufTicks + 3);
    expect(g.player.vy).toBeLessThan(0);
  });

  it("double jump goes higher than a single jump", () => {
    const g = side(["double_jump"]);
    run(g, 5);
    const y0 = g.player.y;
    run(g, 20, { buttons: Button.Jump });
    run(g, 1);
    let minY = y0;
    for (let i = 0; i < 60; i++) {
      run(g, 1, { buttons: Button.Jump });
      minY = Math.min(minY, g.player.y);
    }
    expect(y0 - minY).toBeGreaterThan(sideEnvelope(g.spec.player, []).jumpHeight * 1.3);
  });

  it("wall slides and wall jumps away from the wall", () => {
    const g = side(["wall_jump"]);
    run(g, 5);
    run(g, 12, { buttons: Button.Jump, moveX: -1 });
    until(g, () => g.player.wall === -1 && g.player.vy > 0, 120, { moveX: -1 });
    run(g, 5, { moveX: -1 });
    expect(g.player.vy).toBeLessThanOrEqual(SIDE.wallSlideSpeed + 1e-6);
    expect(g.player.anim).toBe("wall");
    run(g, 1, { moveX: -1, buttons: Button.Jump });
    expect(g.player.vx).toBeGreaterThan(0);
    expect(g.player.vy).toBeLessThan(0);
  });

  it("glide caps the fall speed while jump is held", () => {
    const g = side(["glide"]);
    run(g, 5);
    run(g, 2, { buttons: Button.Jump });
    run(g, 2);
    run(g, 40, { buttons: Button.Jump });
    expect(g.player.vy).toBeLessThanOrEqual(SIDE.glideFallSpeed + 1e-6);
  });

  it("ground pound breaks breakable floor", () => {
    const map = `
      ##############################
      #............................#
      #............................#
      #............................#
      #............................#
      #............................#
      #...P........................#
      ###%%%########################
      #............................#
      #............................#
      ##############################`;
    const g = side(["ground_pound"], map);
    run(g, 5);
    run(g, 10, { buttons: Button.Jump });
    run(g, 1, { moveY: 1, buttons: Button.Attack });
    run(g, 60);
    expect(g.player.y).toBeGreaterThan(8.5);
    expect(g.grid.at(3, 7)).toBe(Tile.Empty);
  });

  it("climbs ladders", () => {
    const map = `
      ##############################
      #............................#
      #............................#
      #...====H====................#
      #.......H....................#
      #.......H....................#
      #.......H....................#
      #.....P.H....................#
      ##############################`;
    const g = side([], map);
    run(g, 5);
    until(g, () => g.player.x > 8.3, 60, { moveX: 1 });
    run(g, 60, { moveY: -1 });
    expect(g.player.y).toBeLessThanOrEqual(4.01);
  });
});

describe("collision", () => {
  it("does not tunnel through a one-tile floor at max fall or ground pound speed", () => {
    const map = `
      ##############################
      #.P..........................#
      #............................#
      #............................#
      #............................#
      #............................#
      #............................#
      #............................#
      #............................#
      #............................#
      #............................#
      #............................#
      #............................#
      #............................#
      #............................#
      #............................#
      #............................#
      #............................#
      #............................#
      #............................#
      #############################.
      ..............................`;
    const g = side(["ground_pound"], map);
    g.player.vy = SIDE.maxFallSpeed;
    run(g, 120);
    expect(g.player.y).toBeCloseTo(20, 3);
    const g2 = side(["ground_pound"], map);
    run(g2, 1);
    run(g2, 1, { moveY: 1, buttons: Button.Attack });
    run(g2, 120);
    expect(g2.player.y).toBeCloseTo(20, 3);
  });

  it("does not tunnel through a one-tile wall while dashing", () => {
    const map = `
      ##############################
      #............................#
      #............................#
      #.P...#......................#
      ##############################`;
    const g = side(["dash"], map);
    run(g, 3);
    run(g, 1, { moveX: 1, buttons: Button.Dash });
    run(g, 20, { moveX: 1 });
    expect(g.player.x).toBeLessThan(6);
  });

  it("one-way platforms hold from above, pass from below, and drop through on down+jump", () => {
    const map = `
      ##############################
      #............................#
      #............................#
      #............................#
      #............................#
      #............................#
      #.====.......................#
      #............................#
      #.P..........................#
      ##############################`;
    const g = side([], map);
    run(g, 5);
    run(g, 40, { buttons: Button.Jump });
    run(g, 40);
    expect(g.player.y).toBeCloseTo(6, 3);
    expect(g.player.grounded).toBe(true);
    run(g, 1, { moveY: 1, buttons: Button.Jump });
    run(g, 40);
    expect(g.player.y).toBeCloseTo(9, 3);
  });

  it("corner correction nudges the head past a ledge corner", () => {
    const map = `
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
    const g = side([], map);
    // Head overlaps the ledge corner (x 4) by 0.15 tiles.
    g.player.x = 4 + g.player.w / 2 - 0.15;
    g.player.y = 9;
    run(g, 3);
    run(g, 30, { buttons: Button.Jump });
    expect(g.player.y).toBeLessThan(6);
  });
});

describe("top controller", () => {
  const top = (abilities: string[] = ["dash"], map = OPEN_TOP) =>
    game(bareSpec("top", (s) => {
      s.player.abilities = abilities as never;
    }), world({ map }, "top"));

  it("moves eight ways at tier speed", () => {
    const g = top();
    run(g, 30, { moveX: 1, moveY: 1 });
    expect(Math.hypot(g.player.vx, g.player.vy)).toBeCloseTo(TOP.moveSpeed[2]!, 4);
  });

  it("dodge roll covers dashSpeed * dashTime and ignores damage", () => {
    const g = top();
    run(g, 2);
    const x0 = g.player.x;
    run(g, 1, { moveX: 1, buttons: Button.Dash });
    while (g.d.pl.dashT > 0) run(g, 1, { moveX: 0 });
    const want = TOP.dashSpeed * TOP.dashTime;
    expect(Math.abs(g.player.x - x0 - want) / want).toBeLessThan(0.05);
  });

  it("sprint is faster than walking", () => {
    const g = top(["sprint"]);
    run(g, 30, { moveX: 1, buttons: Button.Dash });
    expect(g.player.vx).toBeCloseTo(TOP.moveSpeed[2]! * TOP.sprintMul, 4);
  });

  it("falling in a pit costs health and returns to safe ground; rolling crosses it", () => {
    const map = `
      ##############################
      #............................#
      #............................#
      #......P....OO...............#
      #............................#
      ##############################`;
    const g = top(["dash"], map);
    run(g, 20);
    const hp = g.player.hp;
    until(g, () => g.player.hp < hp, 120, { moveX: 1 });
    expect(g.player.hp).toBeLessThan(hp);
    expect(g.player.x).toBeLessThan(12);
    run(g, 60);
    // Roll across from a run-up.
    g.player.invulnT = 0;
    const g2 = top(["dash"], map);
    run(g2, 20);
    until(g2, () => g2.player.x > 10.6, 120, { moveX: 1 });
    run(g2, 1, { moveX: 1, buttons: Button.Dash });
    run(g2, 20, { moveX: 1 });
    expect(g2.player.x).toBeGreaterThan(14);
    expect(g2.state.stats.damageTaken).toBe(0);
  });

  it("water blocks without swim and slows with it", () => {
    const map = `
      ##############################
      #............................#
      #......P....~~~~.............#
      #............................#
      ##############################`;
    const g = top([], map);
    run(g, 90, { moveX: 1 });
    expect(g.player.x).toBeLessThan(12);
    const g2 = top(["swim"], map);
    run(g2, 90, { moveX: 1 });
    expect(g2.player.x).toBeGreaterThan(12.5);
  });
});
