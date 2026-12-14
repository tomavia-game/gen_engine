/** Motion helpers: interpolation across frames that ran several sim steps, the camera's heading follow, directional views with hysteresis. */
import { describe, expect, it } from "vitest";
import { MOTION, dirView, followAngle, isJump, prevAngle, prevPose, sectorView, ticksSince, viewAngle, wrapAngle, type DirView } from "./smooth";
import { dirFrame } from "./vehicles";

const DEG = Math.PI / 180;

describe("interpolation between sim steps", () => {
  it("draws every frame one frame's travel further on, whether a frame ran 0, 1 or 2 steps", () => {
    // A car at 1 tile per tick, a 50 Hz display over a 60 Hz sim: frames run 1, 1, 1, 1, 2 steps.
    const frame = 1 / 50, dt = 1 / 60;
    let acc = 0, tick = 0, last = 0, px = 0, cx = 0;
    const drawn: number[] = [];
    for (let f = 0; f < 50; f++) {
      acc += frame;
      while (acc >= dt - 1e-12) (acc -= dt), tick++;
      if (tick !== last) {
        const n = ticksSince(last, tick);
        px = prevPose(cx, tick, n);
        cx = tick;
        last = tick;
      }
      drawn.push(px + (cx - px) * (acc / dt));
    }
    const steps = drawn.slice(1).map((d, i) => d - drawn[i]!);
    // Each frame covers 1.2 ticks; a frame that ran two steps no longer shows the same place twice.
    for (const s of steps.slice(2)) expect(s).toBeCloseTo(1.2, 6);
  });

  it("estimates the heading one tick back the short way round", () => {
    expect(wrapAngle(prevAngle(3, -3, 1) - 3)).toBeCloseTo(0, 9);
    const p = prevAngle(Math.PI - 0.1, -Math.PI + 0.1, 2);
    expect(wrapAngle(p - Math.PI)).toBeCloseTo(0, 9);
    expect(prevPose(10, 14, 2)).toBe(12);
    expect(ticksSince(5, 5)).toBe(1);
  });

  it("snaps a teleport, scaled by the steps the frame ran", () => {
    expect(isJump(5, 1)).toBe(true);
    expect(isJump(5, 2)).toBe(false);
    expect(isJump(MOTION.snapPerTick * 0.9, 1)).toBe(false);
  });
});

describe("the camera's heading follow", () => {
  const turn = (fps: number, t: number) => {
    // A car turning at 80 degrees a second for 2 s, then straight for 2 s.
    const f = { v: 0, rate: 0 };
    const rate = 80 * DEG;
    let h = 0, lagMax = 0, over = 0, d2 = 0, prevStep = 0;
    for (let i = 0; i < fps * 4; i++) {
      const dt = 1 / fps;
      if (i < fps * 2) h += rate * dt;
      const before = f.v;
      followAngle(f, h, dt, t);
      const step = f.v - before;
      if (i > 0) d2 = Math.max(d2, Math.abs(step - prevStep) * fps * fps);
      prevStep = step;
      if (i < fps * 2) lagMax = Math.max(lagMax, h - f.v);
      else over = Math.max(over, f.v - h);
    }
    return { lagMax, over, end: h - f.v, d2 };
  };

  it("trails a steady turn by about twice its smooth time and never overshoots when the turn ends", () => {
    for (const t of [MOTION.follow.first, MOTION.follow.chase, MOTION.follow.overhead]) {
      const r = turn(60, t);
      expect(r.lagMax).toBeLessThan(80 * DEG * 2 * t * 1.05);
      expect(r.over).toBeLessThanOrEqual(1e-9);
      expect(Math.abs(r.end)).toBeLessThan(0.5 * DEG);
    }
  });

  it("is the same at 30, 60 and 144 frames a second", () => {
    const a = turn(30, MOTION.follow.chase), b = turn(144, MOTION.follow.chase), c = turn(60, MOTION.follow.chase);
    expect(a.lagMax).toBeCloseTo(b.lagMax, 1);
    expect(c.lagMax).toBeCloseTo(b.lagMax, 1);
  });

  it("goes the short way round", () => {
    const f = { v: Math.PI - 0.05, rate: 0 };
    for (let i = 0; i < 60; i++) followAngle(f, -Math.PI + 0.05, 1 / 60, 0.1);
    expect(wrapAngle(f.v - (-Math.PI + 0.05))).toBeCloseTo(0, 3);
    expect(f.v).toBeGreaterThan(Math.PI - 0.06);
  });

  it("never turns faster than the cap", () => {
    const f = { v: 0, rate: 0 };
    let max = 0;
    for (let i = 0; i < 120; i++) {
      const v0 = f.v;
      followAngle(f, 3, 1 / 60, 0.05, (MOTION.maxCamTurn * Math.PI) / 180);
      max = Math.max(max, Math.abs(f.v - v0) * 60);
    }
    expect(max).toBeLessThanOrEqual((MOTION.maxCamTurn * Math.PI) / 180 + 1e-9);
    expect(f.v).toBeCloseTo(3, 3);
  });

  it("does not pass the target in one long frame", () => {
    const f = { v: 0, rate: 0 };
    followAngle(f, 1, 0.5, 0.03);
    expect(f.v).toBeLessThanOrEqual(1);
  });
});

describe("directional views", () => {
  it("without a previous view, pick what the renderer always picked", () => {
    // The renderer's choice before hysteresis (vehicles.ts dirFrame as it was).
    const before = (heading: number, camYaw: number) => {
      const fx = Math.sin(camYaw), fy = -Math.cos(camYaw), rx = Math.cos(camYaw), ry = Math.sin(camYaw);
      const hx = Math.cos(heading), hy = Math.sin(heading);
      const a = Math.atan2(hx * rx + hy * ry, -(hx * fx + hy * fy));
      const sector = Math.round(Math.abs(a) / (Math.PI / 4));
      return { i: Math.min(4, sector), flip: a < 0 && sector > 0 && sector < 4 };
    };
    for (let h = -Math.PI; h < Math.PI; h += 0.07) {
      for (const yaw of [0, 0.9, -2.2]) {
        expect(sectorView(viewAngle(h, yaw))).toEqual(before(h, yaw));
        expect(dirFrame(h, yaw)).toEqual(before(h, yaw));
      }
    }
  });

  it("hold a view across a boundary until the heading is clearly into the next", () => {
    // Away from the camera, wobbling across the 157.5 degree boundary between "away" and "away-right".
    let v: DirView | null = null;
    let changes = 0, changesRaw = 0, raw: DirView | null = null;
    for (let i = 0; i < 120; i++) {
      const a = (157.5 + 5 * Math.sin(i * 0.4)) * DEG;
      const n = dirView(a, v);
      if (v && (n.i !== v.i || n.flip !== v.flip)) changes++;
      v = n;
      const r = sectorView(a);
      if (raw && (r.i !== raw.i || r.flip !== raw.flip)) changesRaw++;
      raw = r;
    }
    expect(changesRaw).toBeGreaterThan(10);
    expect(changes).toBe(0);
    // A real turn still changes view, once.
    let w: DirView = { i: 4, flip: false };
    let k = 0;
    for (let d = 180; d >= 90; d -= 2) {
      const n = dirView(d * DEG, w);
      if (n.i !== w.i) k++;
      w = n;
    }
    expect(w.i).toBe(2);
    expect(k).toBe(2);
  });

  it("treat 'away' as one view on both sides of the line behind the vehicle", () => {
    expect(dirView(-179 * DEG, { i: 4, flip: false })).toEqual({ i: 4, flip: false });
    expect(dirView(-150 * DEG, { i: 4, flip: false })).toEqual({ i: 4, flip: false });
    expect(dirView(-140 * DEG, { i: 4, flip: false })).toEqual({ i: 3, flip: true });
  });
});

describe("drawn heading", () => {
  it("turns at most the limit per frame, the short way, and leaves ordinary steering alone", async () => {
    const { limitTurn } = await import("./smooth");
    const step = ((MOTION.maxDrawnTurn * Math.PI) / 180) / 60;
    // A 30 degree swing from a wall glance takes several frames.
    let d = 0;
    let frames = 0;
    while (Math.abs(d - 30 * DEG) > 1e-9 && frames < 100) (d = limitTurn(d, 30 * DEG, step)), frames++;
    expect(frames).toBeGreaterThan(2);
    expect(frames).toBeLessThan(8);
    // Steering at 200 degrees a second is drawn exactly.
    expect(limitTurn(0, (200 * DEG) / 60, step)).toBeCloseTo((200 * DEG) / 60, 12);
    expect(limitTurn(Math.PI - 0.01, -Math.PI + 0.01, step)).toBeCloseTo(-Math.PI + 0.01, 9);
    expect(limitTurn(undefined, 2, step)).toBe(2);
    expect(limitTurn(0, 2, step, true)).toBe(2);
  });
});
