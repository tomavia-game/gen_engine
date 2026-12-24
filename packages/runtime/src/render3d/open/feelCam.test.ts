import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { CAMERA, FEEL_HANDS, FEEL_LIMITS, FEEL_MODEL_IDS, resolveFeel, topWalkSpeed, type FeelModel, type FeelView, type SimEvent } from "@gen/spec";
import { OPEN_FIXTURES } from "@gen/spec/fixtures";
import { FeelCam } from "./feelCam";
import { CameraRig } from "./rig";
import { FeelHands } from "../feelHands";
import { handlingFor } from "../../feel";

const city = OPEN_FIXTURES.open_saltmarrow!;
const WALK = 6;
const DT = 1 / 60;
const view = (over: Partial<FeelView> = {}): FeelView => ({ stance: "stand", sprint: false, aim: 0, bloom: 0, kick: 0, rise: 0, draw: 1, z: 0, land: 0, ...over });
const cam = (m: FeelModel) => new FeelCam(resolveFeel({ model: m }));

function settle(c: FeelCam, seconds: number, v: FeelView, vx = 0, vy = 0, yawRate = 0) {
  let out = c.out;
  for (let t = 0; t < seconds; t += DT) out = c.step({ dt: DT, view: v, vx, vy, walk: WALK, heading: 0, yawRate, driving: false });
  return out;
}

function fovRange(m: FeelModel): [number, number] {
  const H = resolveFeel({ model: m });
  const still = settle(cam(m), 1, view()).fovFirst;
  const run = settle(cam(m), 3, view({ sprint: true }), WALK * H.move.sprint.mul, 0).fovFirst;
  const aimed = settle(cam(m), 2, view({ aim: 1 })).fovFirst;
  return [Math.min(still, aimed), Math.max(still, run)];
}

function bobTravel(m: FeelModel): number {
  const c = cam(m);
  let lo = Infinity, hi = -Infinity;
  for (let t = 0; t < 3; t += DT) {
    const o = c.step({ dt: DT, view: view(), vx: WALK, vy: 0, walk: WALK, heading: 0, yawRate: 0, driving: false });
    if (t > 1) {
      lo = Math.min(lo, o.bobY);
      hi = Math.max(hi, o.bobY);
    }
  }
  return hi - lo;
}

describe("the camera of a handling model", () => {
  it("rests at the model's own field of view and eye height", () => {
    for (const m of FEEL_MODEL_IDS) {
      const H = resolveFeel({ model: m });
      const o = settle(cam(m), 1, view());
      expect(o.fovFirst).toBeCloseTo(H.camera.fov.first, 3);
      expect(o.fovChase).toBeCloseTo(H.camera.fov.chase, 3);
      expect(o.eye).toBeCloseTo(H.camera.eye.stand, 3);
      expect(o.bobY).toBeCloseTo(0, 4);
      expect(o.roll).toBeCloseTo(0, 4);
    }
  });

  it("gives the models field-of-view ranges a player can tell apart", () => {
    const r = Object.fromEntries(FEEL_MODEL_IDS.map((m) => [m, fovRange(m)])) as Record<FeelModel, [number, number]>;
    for (let i = 0; i < FEEL_MODEL_IDS.length; i++) {
      for (let j = i + 1; j < FEEL_MODEL_IDS.length; j++) {
        const a = r[FEEL_MODEL_IDS[i]!], b = r[FEEL_MODEL_IDS[j]!];
        expect(Math.max(Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1])), `${FEEL_MODEL_IDS[i]} and ${FEEL_MODEL_IDS[j]}`).toBeGreaterThanOrEqual(2);
      }
    }
    expect(r.arcade[1]).toBeGreaterThan(r.heavy[1] + 15);
    expect(r.momentum[1] - r.momentum[0]).toBeGreaterThan(8);
    expect(r.tactical[0]).toBeLessThan(r.tactical[1] * 0.75);
    expect(r.arcade[0]).toBeCloseTo(resolveFeel({ model: "arcade" }).camera.fov.first, 3);
  });

  it("widens the view in a sprint and narrows it down the sights", () => {
    const H = resolveFeel({ model: "momentum" });
    const run = settle(cam("momentum"), 3, view({ sprint: true }), WALK * H.move.sprint.mul, 0);
    expect(run.fovFirst).toBeCloseTo(H.camera.fov.first + H.camera.fov.sprint, 1);
    const T = resolveFeel({ model: "tactical" });
    const aimed = settle(cam("tactical"), 2, view({ aim: 1 }));
    expect(aimed.fovFirst).toBeCloseTo(T.camera.fov.first * T.weapons.sights!.fov, 2);
    expect(aimed.chaseBack).toBeCloseTo(T.camera.chase.back * T.camera.chase.aim, 3);
    expect(aimed.zoom).toBeLessThanOrEqual(FEEL_LIMITS.overheadZoomMax);
  });

  it("lowers the eye to crouch and to slide, and dips on a landing", () => {
    const H = resolveFeel({ model: "arcade" });
    expect(settle(cam("arcade"), 2, view({ stance: "crouch" })).eye).toBeCloseTo(H.camera.eye.crouch, 2);
    expect(settle(cam("arcade"), 2, view({ stance: "slide" })).eye).toBeCloseTo(H.camera.eye.slide, 2);
    const c = cam("tactical");
    settle(c, 0.2, view({ stance: "air", z: 0.3 }));
    expect(c.out.airborne).toBe(true);
    let low = Infinity;
    for (let t = 0; t < 0.4; t += DT) low = Math.min(low, c.step({ dt: DT, view: view(), vx: 0, vy: 0, walk: WALK, heading: 0, yawRate: 0, driving: false }).eye);
    const T = resolveFeel({ model: "tactical" });
    expect(T.camera.eye.stand - low).toBeGreaterThan(T.camera.land.dip * 0.8);
  });

  it("bobs by the model: heavy steps show, a tactical walk stays level", () => {
    const b = Object.fromEntries(FEEL_MODEL_IDS.map((m) => [m, bobTravel(m)])) as Record<FeelModel, number>;
    expect(b.heavy).toBeGreaterThan(b.tactical * 2);
    expect(b.momentum).toBeGreaterThan(b.arcade);
    for (const m of FEEL_MODEL_IDS) expect(b[m]).toBeCloseTo(resolveFeel({ model: m }).camera.bob.amp * 2, 2);
    expect(settle(cam("heavy"), 2, view({ aim: 1 }), WALK, 0).bobY).toBeLessThan(b.heavy / 2);
  });

  it("leans into a strafe and into a turn where the model says so", () => {
    const right = settle(cam("tactical"), 1.5, view(), 0, WALK);
    const left = settle(cam("tactical"), 1.5, view(), 0, -WALK);
    expect(Math.sign(right.roll)).toBe(-Math.sign(left.roll));
    const T = resolveFeel({ model: "tactical" }), A = resolveFeel({ model: "arcade" });
    expect(T.camera.lean.strafe).toBeGreaterThan(A.camera.lean.strafe);
    const flat = (m: FeelModel) => {
      const c = cam(m);
      let peak = 0;
      for (let t = 0; t < 1.5; t += DT) peak = Math.max(peak, Math.abs(c.step({ dt: DT, view: view({ stance: "air" }), vx: 0, vy: WALK, walk: WALK, heading: 0, yawRate: 0, driving: false }).roll));
      return peak;
    };
    expect(flat("tactical")).toBeGreaterThan(flat("arcade"));
  });

  it("kicks the view by the shot and settles, harder for the gunslinger than the arcade model", () => {
    const peak = (m: FeelModel) => {
      const c = cam(m);
      const H = resolveFeel({ model: m });
      c.kick(H.weapons.recoil.rise);
      const o = { ...c.step({ dt: DT, view: view({ rise: H.weapons.recoil.rise }), vx: 0, vy: 0, walk: WALK, heading: 0, yawRate: 0, driving: false }) };
      const after = settle(c, 3, view());
      expect(Math.abs(after.roll)).toBeLessThan(0.002);
      expect(after.back).toBeLessThan(0.002);
      return { pitch: o.pitch, back: o.back };
    };
    const g = peak("gunslinger"), a = peak("arcade");
    expect(g.pitch).toBeGreaterThan(a.pitch * 4);
    expect(g.back).toBeGreaterThan(a.back * 2);
  });

  it("flinches when hurt and punches in on a hit, by the model's impact row", () => {
    const flinch = (m: FeelModel) => {
      const c = cam(m);
      c.hurt();
      return c.step({ dt: DT, view: view(), vx: 0, vy: 0, walk: WALK, heading: 0, yawRate: 0, driving: false }).pitch;
    };
    expect(flinch("heavy")).toBeGreaterThan(flinch("arcade") * 2);
    const b = cam("brawler");
    b.hit(true);
    expect(b.step({ dt: DT, view: view(), vx: 0, vy: 0, walk: WALK, heading: 0, yawRate: 0, driving: false }).fovFirst).toBeLessThan(resolveFeel({ model: "brawler" }).camera.fov.first - 1);
    const t = cam("tactical");
    t.hit(true);
    expect(t.step({ dt: DT, view: view(), vx: 0, vy: 0, walk: WALK, heading: 0, yawRate: 0, driving: false }).fovFirst).toBeCloseTo(resolveFeel({ model: "tactical" }).camera.fov.first, 3);
  });

  it("keeps the overhead view no wider than the stored games' view", () => {
    for (const m of FEEL_MODEL_IDS) {
      const o = settle(cam(m), 1, view());
      expect(o.zoom).toBeLessThanOrEqual(1);
      expect(o.zoom).toBeGreaterThan(0.6);
    }
  });
});

function drive(rig: CameraRig, frames: number, v: FeelView | undefined, events: SimEvent[] = []) {
  for (let i = 0; i < frames; i++) {
    rig.feed(v, i === 0 ? events : [], 1);
    rig.update(DT, 20 + i * 0.05, 20, 3, 0, { x: 0, y: 0, w: 200, h: 200 }, false);
  }
}

describe("the rig with and without a handling model", () => {
  it("is the stored camera when the game has no feel field", () => {
    expect(handlingFor(city)).toBeNull();
    for (const mode of ["first", "chase", "overhead"] as const) {
      const a = new CameraRig(), b = new CameraRig();
      b.setFeel(null, topWalkSpeed(city));
      for (const r of [a, b]) {
        r.resize(1280, 720);
        r.setMode(mode);
        r.snap(20, 20, { x: 0, y: 0, w: 200, h: 200 }, false);
      }
      drive(a, 30, undefined);
      drive(b, 30, view());
      expect(b.cam.fov).toBe(a.cam.fov);
      expect(b.cam.position.toArray()).toEqual(a.cam.position.toArray());
      expect(b.cam.quaternion.toArray()).toEqual(a.cam.quaternion.toArray());
      if (mode !== "overhead") expect(a.cam.fov).toBe(CAMERA.fov[mode]);
    }
  });

  it("takes the field of view, eye height and distance from the model in all three cameras", () => {
    const seen: Record<string, number[]> = { first: [], chase: [], overhead: [] };
    for (const m of FEEL_MODEL_IDS) {
      const spec = { ...city, feel: { model: m } };
      const H = handlingFor(spec)!;
      for (const mode of ["first", "chase", "overhead"] as const) {
        const r = new CameraRig();
        r.setFeel(H, topWalkSpeed(spec));
        r.resize(1280, 720);
        r.setMode(mode);
        r.snap(20, 20, { x: 0, y: 0, w: 200, h: 200 }, false);
        for (let i = 0; i < 90; i++) {
          r.feed(view(), [], 1);
          r.update(DT, 20, 20, 0, 0, { x: 0, y: 0, w: 200, h: 200 }, false);
        }
        if (mode === "first") {
          expect(r.cam.fov).toBeCloseTo(H.camera.fov.first, 1);
          expect(r.cam.position.y).toBeCloseTo(H.camera.eye.stand, 1);
          seen.first!.push(r.cam.fov);
        } else if (mode === "chase") {
          expect(r.cam.fov).toBeCloseTo(H.camera.fov.chase, 1);
          seen.chase!.push(Math.hypot(r.cam.position.x - 20, r.cam.position.z - 20));
        } else seen.overhead!.push(r.cam.position.y);
      }
    }
    for (const k of ["first", "chase", "overhead"]) expect(new Set(seen[k]!.map((v) => v.toFixed(2))).size, k).toBeGreaterThanOrEqual(5);
  });

  it("does not tilt the view as if on a stair during a hop", () => {
    const spec = { ...city, feel: { model: "arcade" as const } };
    const r = new CameraRig();
    r.setFeel(handlingFor(spec), topWalkSpeed(spec));
    r.resize(1280, 720);
    r.setMode("first");
    r.snap(20, 20, { x: 0, y: 0, w: 200, h: 200 }, false);
    const base = new CameraRig();
    base.resize(1280, 720);
    base.setMode("first");
    base.snap(20, 20, { x: 0, y: 0, w: 200, h: 200 }, false);
    const dir = new THREE.Vector3();
    const B = { x: 0, y: 0, w: 200, h: 200 };
    r.feed(view(), [], 1);
    r.update(DT, 20, 20, 0, 0, B, false);
    base.update(DT, 20, 20, 0, 0, B, false);
    const rest = r.cam.getWorldDirection(dir).y, restBase = base.cam.getWorldDirection(dir).y;
    let tilt = 0, stair = 0;
    for (let i = 0; i < 24; i++) {
      const k = i / 24;
      r.lift = base.lift = 4 * 0.5 * k * (1 - k);
      r.feed(view({ stance: "air", z: r.lift }), [], 1);
      r.update(DT, 20 + i * 0.1, 20, 6, 0, { x: 0, y: 0, w: 200, h: 200 }, false);
      base.update(DT, 20 + i * 0.1, 20, 6, 0, { x: 0, y: 0, w: 200, h: 200 }, false);
      tilt = Math.max(tilt, Math.abs(r.cam.getWorldDirection(dir).y - rest));
      stair = Math.max(stair, Math.abs(base.cam.getWorldDirection(dir).y - restBase));
    }
    expect(stair).toBeGreaterThan(0.02);
    expect(tilt).toBeLessThan(0.01);
  });
});

describe("the hands of a handling model", () => {
  const step = (h: FeelHands, v: FeelView, over: Partial<Parameters<FeelHands["step"]>[0]> = {}) =>
    h.step({ dt: DT, view: v, speed: 0, walk: WALK, yawRate: 0, pitchRate: 0, long: false, gun: true, ...over });
  const hands = (m: FeelModel) => new FeelHands(resolveFeel({ model: m }));
  const ev = (fx: "holster" | "draw" | "kick" | "round", n: number): SimEvent => ({ t: "feel", fx, id: 1, x: 0, y: 0, n });

  it("lowers the old weapon for the holster time and raises the new one for the draw time", () => {
    const H = resolveFeel({ model: "tactical" });
    const h = hands("tactical");
    h.event(ev("holster", H.weapons.holster), 1);
    expect(h.holstering).toBe(true);
    let t = 0;
    while (h.holstering && t < 2) {
      step(h, view({ draw: 0 }));
      t += DT;
    }
    expect(t).toBeCloseTo(H.weapons.holster, 1);
    expect(h.drop).toBeGreaterThan(0.9);
    h.event(ev("draw", H.weapons.draw), 1);
    let up = 0;
    while (h.drop > 0.02 && up < 2) {
      step(h, view());
      up += DT;
    }
    expect(up).toBeGreaterThan(H.weapons.draw * 0.7);
    expect(up).toBeLessThanOrEqual(H.weapons.draw + DT * 2);
  });

  it("shows a swap that takes about as long as the model says, from instant to slow", () => {
    const shown = (m: FeelModel) => {
      const H = resolveFeel({ model: m });
      const h = hands(m);
      let t = 0;
      if (H.weapons.holster > 0) {
        h.event(ev("holster", H.weapons.holster), 1);
        while (h.holstering) {
          step(h, view());
          t += DT;
        }
      }
      h.event(ev("draw", H.weapons.draw), 1);
      while (h.drop > 0.02) {
        step(h, view());
        t += DT;
      }
      return t;
    };
    expect(shown("arcade")).toBeLessThan(0.15);
    expect(shown("heavy")).toBeGreaterThan(0.7);
    expect(shown("tactical")).toBeGreaterThan(shown("momentum") * 2);
  });

  it("ignores another entity's events", () => {
    const h = hands("heavy");
    h.event(ev("holster", 0.3), 2);
    expect(h.holstering).toBe(false);
  });

  it("holds the weapon where the model says and brings it to the eye down the sights", () => {
    const rest = Object.fromEntries(FEEL_MODEL_IDS.map((m) => {
      const h = hands(m);
      let o = step(h, view());
      for (let i = 0; i < 60; i++) o = step(h, view());
      return [m, { x: o.x, y: o.y, rx: o.rx, rz: o.rz }];
    })) as Record<FeelModel, { x: number; y: number; rx: number; rz: number }>;
    expect(rest.heavy.y).toBeLessThan(rest.arcade.y - 0.05);
    expect(rest.heavy.rx).toBeLessThan(rest.arcade.rx - 0.1);
    expect(rest.gunslinger.rz).toBeLessThan(-0.1);
    const keys = new Set(FEEL_MODEL_IDS.map((m) => `${rest[m].x.toFixed(2)} ${rest[m].y.toFixed(2)} ${rest[m].rx.toFixed(2)} ${rest[m].rz.toFixed(2)}`));
    expect(keys.size).toBe(FEEL_MODEL_IDS.length);
    const t = hands("tactical");
    let o = step(t, view({ aim: 1 }));
    for (let i = 0; i < 60; i++) o = step(t, view({ aim: 1 }));
    expect(o.x).toBeLessThan(-0.1);
    expect(o.y).toBeGreaterThan(0.04);
    expect(Math.abs(o.rz)).toBeLessThan(0.01);
    expect(o.bob).toBeLessThan(0.3);
  });

  it("kicks the weapon by the shot and lowers it in a sprint that blocks firing", () => {
    const kick = (m: FeelModel) => {
      const H = resolveFeel({ model: m });
      const h = hands(m);
      const rest = step(h, view()).rx;
      h.event(ev("kick", H.weapons.recoil.rise), 1);
      return step(h, view({ rise: H.weapons.recoil.rise })).rx - rest;
    };
    expect(kick("gunslinger")).toBeGreaterThan(kick("arcade") * 3);
    const lowered = (m: FeelModel) => {
      const H = resolveFeel({ model: m });
      const h = hands(m);
      const rest = step(h, view()).y;
      let o = h.out;
      for (let i = 0; i < 90; i++) o = step(h, view({ sprint: true }), { speed: WALK * H.move.sprint.mul });
      return rest - o.y;
    };
    expect(lowered("heavy")).toBeGreaterThan(FEEL_HANDS.sprint.drop * 0.5);
    expect(lowered("heavy")).toBeGreaterThan(lowered("brawler"));
    expect(lowered("arcade")).toBeCloseTo(0, 3);
  });

  it("dips for each round loaded one at a time", () => {
    const h = hands("gunslinger");
    const rest = step(h, view()).y;
    h.event(ev("round", 3), 1);
    expect(step(h, view()).y).toBeLessThan(rest - 0.01);
  });
});
