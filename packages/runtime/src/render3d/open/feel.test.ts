/** D2: input feel in the 3D cameras: no jump from pointer lock, frame-rate independent look, a smooth recentre behind a vehicle. */
import { describe, expect, it } from "vitest";
import { CameraRig, LOOK_SPIKE, RECENTRE_MAX, lookSpike, recentreStep } from "./rig";

const B = { x: 0, y: 0, w: 200, h: 200 };

const rigIn = (mode: "chase" | "first") => {
  const r = new CameraRig();
  r.resize(1280, 720);
  r.setMode(mode);
  r.snap(50, 50, B, false);
  return r;
};

describe("pointer lock", () => {
  it("drops one huge move (the lock starting or ending) and keeps real flicks", () => {
    expect(lookSpike(LOOK_SPIKE + 0.1, 0)).toBe(true);
    expect(lookSpike(0.3, 0.2)).toBe(false);
    const r = rigIn("first");
    const y0 = r.yaw;
    r.lookBy(2.5, 0);
    expect(r.yaw).toBe(y0);
    r.lookBy(0.2, 0);
    expect(r.yaw).toBeCloseTo(y0 + 0.2, 9);
  });
});

describe("look rate", () => {
  it("turns the same in a second at 30 and at 144 frames a second", () => {
    const turn = (fps: number) => {
      const r = rigIn("chase");
      const y0 = r.yaw;
      r.setLookRate(1.5, 0.4);
      for (let i = 0; i < fps; i++) r.update(1 / fps, 50, 50, 0, 0, B, false);
      return [r.yaw - y0, r.lookPitch];
    };
    const a = turn(30), b = turn(144);
    expect(a[0]).toBeCloseTo(1.5, 6);
    expect(b[0]).toBeCloseTo(1.5, 6);
    expect(a[1]).toBeCloseTo(b[1]!, 6);
  });
});

describe("vehicle recentre", () => {
  it("is capped, eases in and is gone at a standstill", () => {
    expect(Math.abs(recentreStep(Math.PI, 1 / 60, 10, 1))).toBeLessThanOrEqual(RECENTRE_MAX / 60 + 1e-9);
    expect(recentreStep(Math.PI, 1 / 60, 10, 0)).toBe(0);
    expect(recentreStep(1, 1 / 60, 0, 1)).toBe(0);
    expect(recentreStep(0.1, 1 / 60, 10, 1)).toBeGreaterThan(0);
  });

  it("swings round behind the car smoothly, the same at 30 and 144 frames a second", () => {
    const swing = (fps: number) => {
      const r = rigIn("chase");
      r.drive = { heading: 0, speed: 8 };
      r.update(1 / fps, 50, 50, 0, 0, B, false);
      r.lookBy(0.8, 0);
      r.lookBy(0.8, 0);
      let maxStep = 0;
      let prev = r.yaw;
      for (let i = 0; i < fps * 5; i++) {
        r.update(1 / fps, 50, 50, 0, 0, B, false);
        maxStep = Math.max(maxStep, Math.abs(r.yaw - prev) * fps);
        prev = r.yaw;
      }
      return { yaw: r.yaw, maxStep };
    };
    const a = swing(30), b = swing(144);
    // No whip: the turn rate stays under the cap.
    expect(a.maxStep).toBeLessThanOrEqual(RECENTRE_MAX + 1e-6);
    expect(b.maxStep).toBeLessThanOrEqual(RECENTRE_MAX + 1e-6);
    expect(a.yaw).toBeCloseTo(b.yaw, 1);
  });
});

describe("following a turning vehicle (motion-check.mjs)", () => {
  // A car turning at 80 degrees a second for 3 s, then straight: the camera's yaw against yawFor(heading).
  const drive = (mode: "chase" | "first", fps: number, look = 0) => {
    const r = rigIn(mode);
    let h = 0;
    r.drive = { heading: h, speed: 12 };
    r.update(1 / fps, 50, 50, 0, 0, B, false);
    if (look) r.lookBy(look, 0);
    let lag = 0, over = 0, maxStep = 0, prev = r.yaw;
    for (let i = 0; i < fps * 4; i++) {
      if (i < fps * 3) h += (80 * Math.PI) / 180 / fps;
      r.drive = { heading: h, speed: 12 };
      r.update(1 / fps, 50, 50, 0, 0, B, false);
      const err = h + Math.PI / 2 + look - r.yaw;
      if (i > fps && i < fps * 3) lag = Math.max(lag, Math.abs(err));
      if (i >= fps * 3) over = Math.max(over, -err);
      maxStep = Math.max(maxStep, Math.abs(r.yaw - prev));
      prev = r.yaw;
    }
    return { lag: (lag * 180) / Math.PI, over: (over * 180) / Math.PI, maxStep: (maxStep * 180) / Math.PI };
  };

  it("first person turns with the seat; the chase camera trails a little; neither overshoots", () => {
    const f = drive("first", 60), c = drive("chase", 60);
    expect(f.lag).toBeLessThan(6);
    expect(c.lag).toBeLessThan(15);
    expect(c.lag).toBeGreaterThan(f.lag);
    expect(f.over).toBeLessThan(0.01);
    expect(c.over).toBeLessThan(0.01);
    // No snap: never more than a couple of degrees in one frame at this turn rate.
    expect(c.maxStep).toBeLessThan(2);
  });

  it("is nearly the same at 30 and 144 frames a second", () => {
    // Within a degree and a half: the closed form is exact for a fixed target, close for a moving one.
    expect(Math.abs(drive("chase", 30).lag - drive("chase", 144).lag)).toBeLessThan(1.5);
  });

  it("keeps the player's look offset while the car turns, until the recentre", () => {
    const r = rigIn("first");
    r.drive = { heading: 0, speed: 12 };
    r.update(1 / 60, 50, 50, 0, 0, B, false);
    r.lookBy(0.6, 0);
    let h = 0;
    for (let i = 0; i < 60; i++) {
      h += 0.01;
      r.drive = { heading: h, speed: 12 };
      r.update(1 / 60, 50, 50, 0, 0, B, false);
    }
    // A second in: still looking 0.6 rad off the nose (the recentre waits CAMERA.recentre seconds).
    expect(r.yaw - (h + Math.PI / 2)).toBeCloseTo(0.6, 1);
  });
});
