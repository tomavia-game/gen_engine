import { describe, expect, it } from "vitest";
import { Camera, FLOOR_MARGIN, type CamBounds } from "./camera";

/** The clamp as it was before the floor margin: the reference for every case that must not change. */
function oldClamp(cam: Camera, x: number, y: number, b: CamBounds) {
  const hw = cam.viewW / 2, hh = cam.viewH / 2;
  return {
    x: b.w <= cam.viewW ? b.x + b.w / 2 : Math.max(b.x + hw, Math.min(b.x + b.w - hw, x)),
    y: b.h <= cam.viewH ? b.y + b.h / 2 : Math.max(b.y + hh, Math.min(b.y + b.h - hh, y)),
  };
}

const SIZES: [number, number, string][] = [[1280, 720, "desktop"], [960, 540, "laptop"], [844, 390, "phone sideways"], [1024, 768, "tablet"]];
const AREA = { x: 0, y: 0, w: 240, h: 32 };

function cam(view: "side" | "top", w: number, h: number, hudBottom = 0): Camera {
  const c = new Camera(view);
  c.resize(w, h);
  c.limit = AREA;
  c.hudBottom = hudBottom;
  return c;
}

/** How far the room's floor (its bounds' bottom) sits above the view's bottom edge, tiles, for a camera centred at y. */
const floorClear = (c: Camera, y: number, b: CamBounds) => y + c.viewH / 2 - (b.y + b.h);

/** A camera that wants to look low (a grounded player frames the floor ~72% down; anything lower is clamped). */
const LOW = 1e4;

describe("Camera2D clamp: side-view rooms short enough to pin the camera", () => {
  for (const [w, h, name] of SIZES) {
    for (const [hk, label] of [[0.8, "shorter than the view"], [1, "as tall as the view"], [1.1, "slightly taller"], [1.24, "a quarter taller"]] as const) {
      it(`${name}: a room ${label} keeps its floor a margin above the bottom edge`, () => {
        const c = cam("side", w, h);
        const b = { x: 100, y: 2, w: 20, h: c.viewH * hk };
        const p = c.clamp(110, LOW, b);
        expect(floorClear(c, p.y, b)).toBeGreaterThanOrEqual(c.viewH * FLOOR_MARGIN - 1e-9);
        // The old clamp put it on (or within a hair of) the edge.
        expect(floorClear(c, oldClamp(c, 110, LOW, b).y, b)).toBeLessThan(c.viewH * FLOOR_MARGIN);
        // The room's top stays reachable: a player high up can still be followed to the ceiling.
        const up = c.clamp(110, -LOW, b);
        expect(up.y - c.viewH / 2).toBeLessThanOrEqual(b.y + 1e-9);
        // The x axis is untouched.
        expect(p.x).toBeCloseTo(oldClamp(c, 110, LOW, b).x, 9);
      });
    }

    it(`${name}: a bottom HUD band adds its height to the margin`, () => {
      const band = 90;
      const c = cam("side", w, h, band);
      const b = { x: 100, y: 2, w: 20, h: c.viewH * 0.95 };
      const p = c.clamp(110, LOW, b);
      expect(floorClear(c, p.y, b)).toBeGreaterThanOrEqual(c.viewH * FLOOR_MARGIN + band / c.ppt - 1e-9);
      const plain = cam("side", w, h);
      expect(floorClear(c, p.y, b)).toBeGreaterThan(floorClear(plain, plain.clamp(110, LOW, b).y, b));
    });
  }

  it("never reaches past the area's bottom to clear a floor", () => {
    const c = cam("side", 1280, 720);
    // The room's floor is one tile above the area's bottom: the view may go down one tile, no more.
    const b = { x: 10, y: AREA.h - 1 - c.viewH * 0.9, w: 20, h: c.viewH * 0.9 };
    const p = c.clamp(20, LOW, b);
    expect(p.y + c.viewH / 2).toBeLessThanOrEqual(AREA.h + 1e-9);
  });

  it("a grounded player in a boss room settles with the floor clear of the bottom edge (update, not just clamp)", () => {
    for (const [w, h] of SIZES) {
      const c = cam("side", w, h);
      const floor = 26;
      const b = { x: 100, y: floor - 14, w: 30, h: 14 };
      const feet = { x: 112, y: floor };
      c.snap(feet.x, feet.y - c.viewH * 0.22, b);
      for (let i = 0; i < 240; i++) c.update(1 / 60, feet, { x: 0, y: 0 }, 1, true, b);
      expect(floorClear(c, c.y, b)).toBeGreaterThanOrEqual(c.viewH * FLOOR_MARGIN - 1e-6);
    }
  });
});

describe("Camera2D clamp: no change where the camera already behaved", () => {
  const cases = (c: Camera): CamBounds[] => [
    { x: 0, y: 0, w: 60, h: c.viewH * 0.6 },
    { x: 5, y: 3, w: c.viewW, h: c.viewH },
    { x: 5, y: 3, w: c.viewW * 1.1, h: c.viewH * 1.1 },
    { x: 0, y: 0, w: 200, h: c.viewH * 3 },
  ];
  const probes = [[-50, -50], [0, 0], [30, 9], [500, 500]];

  it("top view: every room size, both axes", () => {
    for (const [w, h] of SIZES) {
      const c = cam("top", w, h, 120);
      for (const b of cases(c)) for (const [x, y] of probes) expect(c.clamp(x!, y!, b)).toEqual(oldClamp(c, x!, y!, b));
    }
  });

  it("side view: the whole area (bounds end at the area's bottom), and tall scrolling rooms", () => {
    for (const [w, h] of SIZES) {
      const c = cam("side", w, h, 120);
      const whole = { x: 0, y: 0, w: AREA.w, h: AREA.h };
      for (const [x, y] of probes) expect(c.clamp(x!, y!, whole)).toEqual(oldClamp(c, x!, y!, whole));
      const tall = { x: 0, y: 0, w: 200, h: Math.min(AREA.h, c.viewH * 1.5) };
      const tallInArea = { ...tall, h: tall.h - 0.5 };
      for (const b of [tall, tallInArea, { x: 0, y: 0, w: 60, h: c.viewH * 3 }])
        for (const [x, y] of probes) expect(c.clamp(x!, y!, b)).toEqual(oldClamp(c, x!, y!, b));
    }
  });

  it("a room smaller than the view is still centred across (x)", () => {
    const c = cam("side", 1280, 720);
    const b = { x: 10, y: 5, w: c.viewW * 0.5, h: c.viewH * 0.8 };
    expect(c.clamp(-99, LOW, b).x).toBe(b.x + b.w / 2);
  });
});
