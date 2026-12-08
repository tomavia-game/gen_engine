/**
 * #28: in a top-view game, pushing straight past a corner the body only clips slides around it
 * instead of snagging; a block square in the way still stops the player.
 */
import { describe, expect, it } from "vitest";
import { FEEL } from "../feel";
import { run } from "../testing";
import { bareSpec, game, world } from "../test-utils";

// One crate at (10, 2) sticks into the lane the player walks along row 3.
const LANE = `
  ##############################
  #............................#
  #.........#..................#
  #...P........................#
  #............................#
  #............................#
  ##############################`;

/** Walk right from x = 6 with the body's centre at `y`; returns the final x and the ticks spent pushing without moving. */
function walk(y: number, ticks = 150) {
  const g = game(bareSpec("top"), world({ map: LANE }, "top"));
  run(g, 2);
  const p = g.player;
  p.x = 6;
  p.y = y;
  let stuck = 0;
  for (let i = 0; i < ticks; i++) {
    const x0 = p.x;
    run(g, 1, { moveX: 1 });
    if (p.x - x0 < 1e-4 && p.x < 20) stuck++;
  }
  return { x: p.x, y: p.y, stuck, hh: p.h / 2 };
}

describe("top-view corners (#28)", () => {
  const hh = walk(3.5, 1).hh;
  /** Centre y that puts the body's top edge `clip` tiles inside the crate's row. */
  const clipping = (clip: number) => 3 + hh - clip;

  it("slides past a crate the body only clips", () => {
    const r = walk(clipping(0.6 * FEEL.cornerSlide));
    expect(r.x).toBeGreaterThan(15);
    expect(r.stuck).toBeLessThanOrEqual(3);
  });

  it("still stops at a crate squarely in the way", () => {
    const r = walk(clipping(Math.min(2 * hh - 0.05, 1.5 * FEEL.cornerSlide)));
    expect(r.x).toBeLessThan(10);
    expect(r.stuck).toBeGreaterThan(100);
  });

  it("does not move a body that walks in the clear", () => {
    const r = walk(4.5);
    expect(r.y).toBe(4.5);
    expect(r.stuck).toBe(0);
  });
});
