import { describe, expect, it } from "vitest";
import type { GuardSight } from "@gen/spec";
import { SightLayer } from "../render2d/sight";
import { T } from "../render2d/context";
import { Sight3 } from "../render3d/sight";
import { sightFan } from "./sight";

const sight = (over: Partial<GuardSight> = {}): GuardSight => ({ dir: 0, half: 0.6, range: 5, near: 1.5, alert: false, rays: [5, 5, 2, 5, 5], ...over });

describe("a guard's view on the floor", () => {
  it("starts at the guard and stops where each ray stops", () => {
    const p = sightFan(sight(), 10, 20);
    expect(p).toHaveLength(12);
    expect(p.slice(0, 2)).toEqual([10, 20]);
    expect(p[6]).toBeCloseTo(12);
    expect(p[7]).toBeCloseTo(20);
    for (const i of [1, 2, 4, 5]) expect(Math.hypot(p[i * 2]! - 10, p[i * 2 + 1]! - 20)).toBeCloseTo(5);
  });

  it("is drawn by the 2D renderer inside its reach", () => {
    const l = new SightLayer();
    l.begin();
    l.draw(sight(), 10, 20);
    const b = l.g.bounds;
    expect(b.maxX).toBeGreaterThan(14 * T);
    expect(b.maxX).toBeLessThan(15.2 * T);
    expect(b.minX).toBeGreaterThan(8 * T);
    l.begin();
    expect(l.g.bounds.width).toBe(0);
  });

  it("is drawn by the 3D renderer and hidden when no guard looks", () => {
    const l = new Sight3();
    l.begin();
    l.draw(sight({ alert: true }), 10, 20, 0.04);
    l.end();
    expect(l.group.children.map((c) => c.visible)).toEqual([true, true]);
    l.begin();
    l.end();
    expect(l.group.children.map((c) => c.visible)).toEqual([false, false]);
    l.dispose();
  });
});
