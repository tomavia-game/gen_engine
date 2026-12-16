/** F1 camera rig: pose math, boom collision, every enabled mode has a rig, projection and facing. */
import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { CAMERA, CAMERA_MODES, type CameraMode } from "@gen/spec";
import { CameraRig, FREE_BOOM, HERO_H, REST_PITCH, boom, chasePose, firstPose, forward, heroOnScreen, lookHeading, nearYaws, pitchLimits, settledChase, snapRule, startYaw, type CamFrame } from "./rig";
import { yawFor } from "./orbitCam";
import { lookHeading as inputLookHeading } from "../../input/camera";
import { projectPoint } from "../project";
import { placeWaypoint } from "../../ui/waypoint";
import { viewFacing } from "../facing";

const B = { x: 0, y: 0, w: 200, h: 200 };
const enabled = (Object.keys(CAMERA_MODES) as CameraMode[]).filter((m) => (CAMERA_MODES[m] as { enabled?: boolean }).enabled !== false);

describe("rig math", () => {
  it("the look heading is the sim heading the camera faces, and yawFor inverts it", () => {
    for (const h of [0, 0.7, -1.2, Math.PI - 0.01, -Math.PI + 0.01]) {
      expect(lookHeading(yawFor(h))).toBeCloseTo(h, 9);
      expect(inputLookHeading(yawFor(h))).toBeCloseTo(h, 9);
    }
    // Yaw 0 looks north: the heading is -pi/2 (world -y), and forward points along -z in three's axes.
    expect(lookHeading(0)).toBeCloseTo(-Math.PI / 2, 9);
    const f = forward(0, 0);
    expect(f[0]).toBeCloseTo(0, 9);
    expect(f[2]).toBeCloseTo(-1, 9);
  });

  it("first person sits at eye height on foot and in the seat driving", () => {
    const p = firstPose({ x: 5, y: 7, h: 1, yaw: 0, pitch: 0, driving: false, speed: 0 });
    expect(p.pos).toEqual([5, 1 + CAMERA.eye.foot, 7]);
    const d = firstPose({ x: 5, y: 7, h: 1, yaw: 0, pitch: 0, driving: true, speed: 0 });
    expect(d.pos[1]).toBeCloseTo(1 + CAMERA.eye.drive, 9);
  });

  it("the chase camera stands behind and above, over the shoulder on foot, farther back when driving", () => {
    const yaw = yawFor(0); // looking east (+x)
    const p = chasePose({ x: 10, y: 10, h: 0, yaw, pitch: 0, driving: false, speed: 0 });
    expect(p.pos[0]).toBeLessThan(10 - CAMERA.chase.back + 0.01);
    expect(p.pos[1]).toBeGreaterThan(1);
    // Right of an east-facing player is south (+y, three's +z).
    expect(p.pivot[2]).toBeCloseTo(10 + CAMERA.shoulder, 6);
    const d = chasePose({ x: 10, y: 10, h: 0, yaw, pitch: 0, driving: true, speed: 20 });
    expect(10 - d.pos[0]).toBeGreaterThan(CAMERA.chase.backDrive);
    expect(d.pivot[2]).toBeCloseTo(10, 6);
  });

  it("on foot the chase camera keeps the hero a small figure (#29)", () => {
    // The hero's card is about 1.2 tiles tall (measured in the shell's screenshots).
    const HERO = 1.2;
    for (const yaw of [0, 1.1, 2.6, 4.4]) {
      const p = chasePose({ x: 20, y: 20, h: 0, yaw, pitch: REST_PITCH.chase, driving: false, speed: 0 });
      const cam = new THREE.PerspectiveCamera(CAMERA.fov.chase, 16 / 9, 0.1, 500);
      cam.position.set(...p.pos);
      cam.lookAt(...p.at);
      cam.updateMatrixWorld();
      const top = new THREE.Vector3(20, HERO, 20).project(cam);
      const foot = new THREE.Vector3(20, 0, 20).project(cam);
      const share = (top.y - foot.y) / 2;
      expect(share).toBeGreaterThan(0.08);
      expect(share).toBeLessThan(0.2);
      // Low in the frame: the street ahead fills the top.
      expect(top.y).toBeLessThan(0.1);
      expect(foot.y).toBeGreaterThan(-1);
    }
  });

  it("the boom stops short of a wall and is free in the open", () => {
    expect(boom([0, 1, 0], [-4, 1, 0], () => false)).toBe(1);
    const wall = (x: number) => x < -2;
    const k = boom([0, 1, 0], [-4, 1, 0], wall);
    expect(k).toBeGreaterThan(0.2);
    // The camera ends at least wallGap in front of the wall.
    expect(-4 * k).toBeGreaterThanOrEqual(-2 + CAMERA.wallGap - 1e-6);
    expect(-4 * k).toBeLessThan(-2 + CAMERA.wallGap + 0.25 + 1e-6);
  });

  it("pitch limits follow CAMERA.pitch", () => {
    const [lo, hi] = pitchLimits("first");
    expect(lo).toBeCloseTo((CAMERA.pitch.min * Math.PI) / 180, 9);
    expect(hi).toBeCloseTo((CAMERA.pitch.max * Math.PI) / 180, 9);
  });
});

describe("CameraRig", () => {
  it("every enabled camera mode has a rig that places a finite camera", () => {
    expect(enabled).toContain("overhead");
    for (const m of enabled) {
      const rig = new CameraRig();
      rig.resize(1280, 720);
      rig.setMode(m);
      rig.snap(50, 50, B, false);
      for (let i = 0; i < 30; i++) rig.update(1 / 60, 50 + i * 0.05, 50, 3, 0, B, false);
      const p = rig.cam.position;
      expect(Number.isFinite(p.x) && Number.isFinite(p.y) && Number.isFinite(p.z), m).toBe(true);
      expect(rig.mode).toBe(m);
      if (m === "overhead") expect(rig.cam.fov).toBe(46);
      else expect(rig.cam.fov).toBeCloseTo(CAMERA.fov[m], 6);
    }
  });

  it("first person puts the camera at the eye over the player, chase behind it", () => {
    const rig = new CameraRig();
    rig.resize(1280, 720);
    rig.setMode("first");
    rig.snap(20, 30, B, false);
    for (let i = 0; i < 60; i++) rig.update(1 / 60, 20, 30, 0, 0, B, false);
    expect(rig.cam.position.x).toBeCloseTo(20, 3);
    expect(rig.cam.position.z).toBeCloseTo(30, 3);
    expect(rig.cam.position.y).toBeCloseTo(CAMERA.eye.foot, 2);
    expect(rig.boomLength).toBe(0);
    rig.setMode("chase");
    for (let i = 0; i < 60; i++) rig.update(1 / 60, 20, 30, 0, 0, B, false);
    expect(rig.boomLength).toBeGreaterThan(2);
  });

  it("looking turns and tilts within the limits; overhead ignores the tilt", () => {
    const rig = new CameraRig();
    rig.setMode("first");
    const y0 = rig.yaw;
    rig.lookBy(0.5, 0);
    for (let i = 0; i < 6; i++) rig.lookBy(0, 0.5);
    expect(rig.yaw).toBeCloseTo(y0 + 0.5, 9);
    expect(rig.viewPitch).toBeCloseTo(pitchLimits("first")[1], 9);
    rig.setMode("overhead");
    expect(rig.viewPitch).toBe(0);
  });

  it("a change of mode blends over CAMERA.blend rather than cutting", () => {
    const rig = new CameraRig();
    rig.resize(1280, 720);
    rig.snap(50, 50, B, false);
    for (let i = 0; i < 10; i++) rig.update(1 / 60, 50, 50, 0, 0, B, false);
    const before = rig.cam.position.clone();
    rig.setMode("first");
    rig.update(1 / 60, 50, 50, 0, 0, B, false);
    const mid = rig.cam.position.clone();
    // One frame in, the camera has moved only a little way toward the eye.
    expect(mid.distanceTo(before)).toBeLessThan(before.distanceTo(new THREE.Vector3(50, CAMERA.eye.foot, 50)) * 0.2);
    for (let i = 0; i < Math.ceil(CAMERA.blend * 60) + 2; i++) rig.update(1 / 60, 50, 50, 0, 0, B, false);
    expect(rig.cam.position.distanceTo(new THREE.Vector3(50, CAMERA.eye.foot, 50))).toBeLessThan(0.05);
  });

  it("the chase boom pulls in when a wall stands behind the player", () => {
    const rig = new CameraRig();
    rig.resize(1280, 720);
    rig.setMode("chase");
    rig.yaw = yawFor(0); // looking east: the boom reaches west
    rig.carried = true;
    rig.blocked = (x) => x < 48;
    rig.snap(50, 50, B, false);
    for (let i = 0; i < 30; i++) rig.update(1 / 60, 50, 50, 0, 0, B, false);
    expect(rig.cam.position.x).toBeGreaterThan(48);
  });
});

describe("projectPoint", () => {
  const cam = new THREE.PerspectiveCamera(60, 2, 0.1, 100);
  cam.position.set(0, 1, 0);
  cam.lookAt(0, 1, -10);
  cam.updateMatrixWorld();
  it("projects a point in front to the screen", () => {
    const p = projectPoint(new THREE.Vector3(0, 1, -5), cam, 800, 400);
    expect(p.behind).toBe(false);
    expect(p.x).toBeCloseTo(400, 3);
    expect(p.y).toBeCloseTo(200, 3);
  });
  it("clamps a point behind the camera to the bottom edge on its side (D2)", () => {
    const left = projectPoint(new THREE.Vector3(-3, 1, 5), cam, 800, 400);
    expect(left.behind).toBe(true);
    expect(left.y).toBe(400);
    expect(left.x).toBeLessThan(400);
    expect(left.x).toBeGreaterThanOrEqual(0);
    const right = projectPoint(new THREE.Vector3(3, 1, 5), cam, 800, 400);
    expect(right.x).toBeGreaterThan(400);
    expect(right.x).toBeLessThanOrEqual(800);
    // Straight behind: the middle of the bottom edge; far to one side: the corner.
    expect(projectPoint(new THREE.Vector3(0, 1, 5), cam, 800, 400).x).toBeCloseTo(400, 6);
    expect(projectPoint(new THREE.Vector3(-50, 1, 1), cam, 800, 400).x).toBe(0);
  });
  it("places the HUD's arrow on the bottom edge for a target behind (waypoint)", () => {
    const p = projectPoint(new THREE.Vector3(-3, 1, 5), cam, 800, 400);
    const w = placeWaypoint({ target: { ...p, visible: !p.behind }, origin: { x: 400, y: 400 }, width: 800, height: 400, insets: { top: 20, right: 20, bottom: 20, left: 20 } });
    expect(w.mode).toBe("edge");
  });
});

describe("viewFacing", () => {
  it("shows the back of a creature walking away and its front walking toward the camera", () => {
    const yaw = 0; // camera looks north
    const away = viewFacing(-Math.PI / 2, yaw); // walking north
    const toward = viewFacing(Math.PI / 2, yaw); // walking south
    expect(away.view).not.toBe(toward.view);
  });
  it("flips a sideways walker by which way it crosses the view", () => {
    const yaw = 0;
    const right = viewFacing(0, yaw); // walking east: crosses to the right
    const left = viewFacing(Math.PI, yaw);
    expect(right.flip).not.toBe(left.flip);
  });
});

/**
 * #252: the chase camera's first frame. The HUD's bottom band (the place and route chips, the hint line)
 * is taken as the bottom BAND of the view; the hero's head and feet must be inside the view and above it.
 */
const BAND = 0.12;
const VIEWS: [string, number][] = [["844x390", 844 / 390], ["1280x720", 16 / 9]];

/** The hero's feet and head on screen through the rig's real camera, as shares from the top (and the feet from the left). */
const framed = (rig: CameraRig, x: number, y: number, h = 0) => {
  rig.cam.updateMatrixWorld();
  const f = new THREE.Vector3(x, h, y).project(rig.cam), t = new THREE.Vector3(x, h + HERO_H, y).project(rig.cam);
  return { feetY: (1 - f.y) / 2, headY: (1 - t.y) / 2, feetX: (f.x + 1) / 2, ok: f.z < 1 && t.z < 1 };
};
const inside = (s: { feetY: number; headY: number; feetX: number }) => s.headY > 0 && s.feetY < 1 - BAND && s.feetX > 0.05 && s.feetX < 0.95;

describe("#252 chase camera: settled pose and snap rule", () => {
  it("the settled framing puts the feet low (about four fifths down), the whole body in view, above the HUD's bottom band, on a phone and on 16:9", () => {
    for (const [, aspect] of VIEWS)
      for (const yaw of [0, 1.1, 2.6, 4.4]) {
        const p = settledChase({ x: 20, y: 20, h: 0, yaw, pitch: REST_PITCH.chase, driving: false, speed: 0 }, () => false);
        expect(p.boom).toBe(1);
        const s = heroOnScreen(p, [20, 0, 20], CAMERA.fov.chase, aspect);
        expect(s.behind).toBe(false);
        expect(s.feetY).toBeGreaterThan(0.6);
        expect(s.feetY).toBeLessThan(1 - BAND);
        expect(s.headY).toBeGreaterThan(0.55);
        // A little left of the middle: the camera is over the right shoulder.
        expect(s.feetX).toBeGreaterThan(0.35);
        expect(s.feetX).toBeLessThan(0.5);
      }
  });

  it("a boom pressed against a wall puts the hero under the bottom edge: the fault the snap avoids", () => {
    const wallBehind = (_x: number, h: number, z: number) => z > 21 && h < 8;
    const p = settledChase({ x: 20, y: 20, h: 0, yaw: 0, pitch: REST_PITCH.chase, driving: false, speed: 0 }, wallBehind);
    expect(p.boom).toBeLessThan(FREE_BOOM);
    const s = heroOnScreen(p, [20, 0, 20], CAMERA.fov.chase, 16 / 9);
    expect(s.headY).toBeGreaterThan(1 - BAND);
  });

  it("startYaw keeps the first free heading, else the longest boom", () => {
    expect(startYaw([0, 1, 2], () => 1)).toBe(0);
    expect(startYaw([0, 1, 2], (y) => (y === 2 ? 1 : 0.3))).toBe(2);
    expect(startYaw([0, 1, 2], (y) => [0.2, 0.5, 0.4][y]!)).toBe(1);
    expect(nearYaws(0.5)[0]).toBe(0.5);
    expect(nearYaws(0.5)).toHaveLength(8);
  });

  it("snapRule: the first frame, an area change and a respawn far away snap; a camera switch and a vehicle blend; walking and driving follow", () => {
    const a: CamFrame = { area: "open", x: 50, y: 50, mode: "chase", driving: false };
    expect(snapRule(null, a)).toBe("snap");
    expect(snapRule(a, { ...a, area: "inn_1" })).toBe("snap");
    expect(snapRule(a, { ...a, x: 140, y: 12 }, 1 / 60, 4)).toBe("snap");
    expect(snapRule(a, { ...a, x: 50.07 }, 1 / 60, 4)).toBe("follow");
    // A fast car on a long frame covers several tiles: still a follow.
    expect(snapRule({ ...a, driving: true }, { ...a, driving: true, x: 57 }, 0.25, 28)).toBe("follow");
    expect(snapRule(a, { ...a, mode: "first" })).toBe("blend");
    expect(snapRule(a, { ...a, mode: "overhead" })).toBe("blend");
    expect(snapRule(a, { ...a, driving: true })).toBe("blend");
  });

  /** The start of redline-canyon: the player at a garage door, the building north, the overhead pick facing it (yaw 0). */
  const atDoor = (mode: "chase" | "first" | "overhead", aspect: number) => {
    const rig = new CameraRig();
    rig.resize(Math.round(390 * aspect), 390);
    rig.pickYaw = () => 0;
    rig.blocked = (_x, h, z) => z < 49 && h < 9;
    rig.setMode(mode);
    rig.snap(50, 50, B, false);
    return rig;
  };

  it("frame 1 at a door: the chase camera stands on the street side, the hero whole and above the bottom band, and frame 30 frames them the same", () => {
    for (const [name, aspect] of VIEWS) {
      const rig = atDoor("chase", aspect);
      const f1 = framed(rig, 50, 50);
      expect(inside(f1), `${name} frame 1 ${JSON.stringify(f1)}`).toBe(true);
      // Facing the door the guide names (yaw 0 looks north, at the building).
      expect(Math.cos(rig.yaw)).toBeGreaterThan(0.9);
      for (let i = 0; i < 29; i++) rig.update(1 / 60, 50, 50, 0, 0, B, false);
      const f30 = framed(rig, 50, 50);
      expect(Math.abs(f30.feetY - f1.feetY), name).toBeLessThan(0.02);
      expect(Math.abs(f30.headY - f1.headY), name).toBeLessThan(0.02);
    }
  });

  it("a respawn far away starts at the settled pose there, turned off a wall behind it, without a blend across the map", () => {
    const rig = atDoor("chase", 16 / 9);
    for (let i = 0; i < 10; i++) rig.update(1 / 60, 50, 50, 0, 0, B, false);
    // The clinic: a wall right behind the current heading (the camera's side, south).
    rig.blocked = (_x, h, z) => (z < 49 && h < 9) || (z > 151 && z < 160 && h < 9);
    rig.update(1 / 60, 150, 150, 0, 0, B, false);
    const f = framed(rig, 150, 150);
    expect(inside(f), JSON.stringify(f)).toBe(true);
    expect(Math.hypot(rig.cam.position.x - 150, rig.cam.position.z - 150)).toBeLessThan(CAMERA.chase.back + 0.5);
    for (let i = 0; i < 29; i++) rig.update(1 / 60, 150, 150, 0, 0, B, false);
    const g = framed(rig, 150, 150);
    expect(Math.abs(g.feetY - f.feetY)).toBeLessThan(0.02);
  });

  it("switching to chase with a wall behind turns to the nearest free heading, and the blend ends with the hero framed", () => {
    for (const [name, aspect] of VIEWS) {
      const rig = new CameraRig();
      rig.resize(Math.round(390 * aspect), 390);
      rig.pickYaw = () => 0;
      rig.snap(50, 50, B, false);
      for (let i = 0; i < 10; i++) rig.update(1 / 60, 50, 50, 0, 0, B, false);
      rig.blocked = (_x, h, z) => z > 51 && h < 9;
      rig.setMode("chase");
      for (let i = 0; i < Math.ceil(CAMERA.blend * 60) + 2; i++) rig.update(1 / 60, 50, 50, 0, 0, B, false);
      const f = framed(rig, 50, 50);
      expect(inside(f), `${name} ${JSON.stringify(f)}`).toBe(true);
    }
  });

  it("first person and overhead frame the start without a change: the eye over the player, the overhead camera looking down at them", () => {
    const first = atDoor("first", 16 / 9);
    expect(first.cam.position.x).toBeCloseTo(50, 6);
    expect(first.cam.position.y).toBeCloseTo(CAMERA.eye.foot, 6);
    const over = atDoor("overhead", 16 / 9);
    const f = framed(over, 50, 50);
    expect(inside(f), JSON.stringify(f)).toBe(true);
  });
});
