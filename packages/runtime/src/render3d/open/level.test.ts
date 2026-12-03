/** D2: the cameras, the cutaway's samples and the entities follow the player's level (a roof, a ladder, a jump). */
import { describe, expect, it } from "vitest";
import { CAMERA } from "@gen/spec";
import { CameraRig, climbTilt, followLift } from "./rig";
import { standOn } from "../entities";
import { horizonFar } from "./OpenWorld3D";

const B = { x: 0, y: 0, w: 200, h: 200 };

const run = (rig: CameraRig, frames: number, x = 50, y = 50, vx = 0, vy = 0) => {
  for (let i = 0; i < frames; i++) rig.update(1 / 60, x, y, vx, vy, B, false);
};

describe("camera on a roof", () => {
  it("first person puts the eye at the player's height above the street", () => {
    const rig = new CameraRig();
    rig.resize(1280, 720);
    rig.setMode("first");
    rig.lift = 5.8;
    rig.snap(50, 50, B, false);
    run(rig, 30);
    expect(rig.cam.position.y).toBeCloseTo(5.8 + CAMERA.eye.foot, 2);
  });

  it("the eye rides a ladder: it follows the climb closely", () => {
    const rig = new CameraRig();
    rig.resize(1280, 720);
    rig.setMode("first");
    rig.snap(50, 50, B, false);
    // Climb 3.8 tiles in about 0.9 s.
    for (let i = 0; i <= 54; i++) {
      rig.lift = (3.8 * i) / 54;
      rig.update(1 / 60, 50, 50, 0, 0, B, false);
    }
    expect(rig.cam.position.y).toBeGreaterThan(3.8 + CAMERA.eye.foot - 0.35);
  });

  it("the chase camera stands above and behind a player on a roof, not down in the street", () => {
    const rig = new CameraRig();
    rig.resize(1280, 720);
    rig.setMode("chase");
    rig.lift = 4;
    rig.snap(50, 50, B, false);
    run(rig, 60);
    expect(rig.cam.position.y).toBeGreaterThan(4 + 1);
  });

  it("the overhead camera looks at the roof, not the street under it", () => {
    const street = new CameraRig();
    street.resize(1280, 720);
    street.snap(50, 50, B, false);
    run(street, 30);
    const roof = new CameraRig();
    roof.resize(1280, 720);
    roof.lift = 6;
    roof.snap(50, 50, B, false);
    run(roof, 30);
    expect(roof.cam.position.y - street.cam.position.y).toBeCloseTo(6, 1);
  });

  it("a vehicle ignores the lift (the renderer sends 0 while driving)", () => {
    const rig = new CameraRig();
    rig.resize(1280, 720);
    rig.setMode("first");
    rig.drive = { heading: 0, speed: 0 };
    rig.lift = 7;
    rig.snap(50, 50, B, false);
    run(rig, 30);
    expect(rig.cam.position.y).toBeCloseTo(CAMERA.eye.drive, 2);
  });
});

describe("climbTilt and followLift", () => {
  it("tilts up the ladder and down on a drop, more in first person, not on level ground or a zip line", () => {
    expect(climbTilt("first", 4, 0, 5)).toBeGreaterThan(0.3);
    expect(climbTilt("first", -6, 0.5, 5)).toBeLessThan(-0.3);
    expect(climbTilt("chase", 4, 0, 5)).toBeCloseTo(climbTilt("first", 4, 0, 5) / 2, 9);
    expect(climbTilt("first", 0.1, 0, 5)).toBe(0);
    // A zip line runs mostly sideways.
    expect(climbTilt("first", -1.5, 11, 5)).toBe(0);
    // The player just looked around: their view is left alone.
    expect(climbTilt("first", 4, 0, 0.3)).toBe(0);
  });

  it("follows closely in first person, softer in chase, and snaps on a teleport", () => {
    const f = followLift(0, 4, 1 / 60, "first");
    const c = followLift(0, 4, 1 / 60, "chase");
    expect(f).toBeGreaterThan(c);
    expect(c).toBeGreaterThan(0);
    expect(followLift(0, 9, 1 / 60, "chase")).toBe(9);
    expect(followLift(2, 5, 0, "first")).toBe(5);
  });
});

describe("standOn", () => {
  it("stands a raised entity on the roof deck even where the sim's height falls short of it", () => {
    expect(standOn(0.2, 3.92, true, 4.3)).toEqual({ foot: 4.3, base: 4.3 });
    // In the air over the roof (a jump) the feet are above the deck; the shadow is on the deck.
    expect(standOn(1, 5, true, 4.3)).toEqual({ foot: 6, base: 4.3 });
  });

  it("leaves everything on the ground as before", () => {
    expect(standOn(1, 0.5, false, 4.3)).toEqual({ foot: 1.5, base: 1 });
    expect(standOn(1, 0.5, true, null)).toEqual({ foot: 1.5, base: 1 });
  });
});

describe("horizonFar", () => {
  it("puts the far plane just past the fog, where nothing shows anyway", () => {
    expect(horizonFar(86.4)).toBeGreaterThan(86.4);
    expect(horizonFar(86.4)).toBeLessThan(100);
  });
});
