import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { CAMERA, type SimState } from "@gen/spec";
import { testState } from "../../audio/testkit";
import { CameraRig, FACE_NEAR, HERO_H, faceYaw, yawTo, REST_PITCH } from "./rig";
import { StartFace } from "./startFace";

const B = { x: 0, y: 0, w: 200, h: 200 };
const ME = { x: 70.5, y: 91.5 };
const ROSA = { x: 72.5, y: 91.5 };

const opened = (mode: "chase" | "first" | "overhead", aspect = 16 / 9, blocked: CameraRig["blocked"] = () => false) => {
  const rig = new CameraRig();
  rig.resize(Math.round(720 * aspect), 720);
  rig.pickYaw = () => 0;
  rig.blocked = blocked;
  rig.setMode(mode);
  rig.snap(ME.x, ME.y, B, false);
  return rig;
};
const onScreen = (rig: CameraRig, p: { x: number; y: number }) => {
  rig.cam.updateMatrixWorld();
  const v = new THREE.Vector3(p.x, HERO_H * 0.8, p.y).project(rig.cam);
  return { x: (v.x + 1) / 2, ok: v.z < 1 && Math.abs(v.x) < 0.9 && Math.abs(v.y) < 1 };
};

describe("#348: the first frame shows the first person to talk to", () => {
  for (const mode of ["chase", "first", "overhead"] as const)
    for (const [name, aspect] of [["16:9", 16 / 9], ["a phone upright", 390 / 844]] as const)
      it(`${mode}, ${name}: the giver two tiles east of the start is in the picture`, () => {
        const rig = opened(mode, aspect);
        if (mode === "first") expect(onScreen(rig, ROSA).ok).toBe(false);
        rig.face(ROSA, true);
        expect(onScreen(rig, ROSA).ok).toBe(true);
        if (mode === "chase") expect(Math.abs(onScreen(rig, ROSA).x - onScreen(rig, ME).x)).toBeGreaterThan(0.05);
      });

  it("turns over the blend when play has begun on screen, and stands there after it", () => {
    const rig = opened("first");
    expect(rig.face(ROSA, false)).toBe(true);
    rig.update(1 / 60, ME.x, ME.y, 0, 0, B, false);
    expect(onScreen(rig, ROSA).ok).toBe(false);
    for (let i = 0; i < CAMERA.blend * 60 + 2; i++) rig.update(1 / 60, ME.x, ME.y, 0, 0, B, false);
    expect(onScreen(rig, ROSA).x).toBeCloseTo(0.5, 1);
  });

  it("a heading that shows the target already is kept; a target behind a wall or far away leaves the camera alone", () => {
    const i = { ...ME, h: 0, pitch: REST_PITCH.chase };
    const t = { ...ROSA, h: 0 };
    const free = () => false;
    expect(faceYaw(yawTo(ME, ROSA) - Math.PI / 4, i, t, "chase", 16 / 9, free)).toBe(yawTo(ME, ROSA) - Math.PI / 4);
    expect(faceYaw(0, i, t, "first", 16 / 9, (x) => x > 71.2 && x < 71.8)).toBeNull();
    expect(faceYaw(0, i, { x: ME.x + FACE_NEAR + 1, y: ME.y, h: 0 }, "first", 16 / 9, free)).toBeNull();
    const rig = opened("first", 16 / 9, (x) => x > 71.2 && x < 71.8);
    expect(rig.face(ROSA, true)).toBe(false);
    expect(rig.yaw).toBe(0);
  });

  it("chase takes a heading whose boom is free: a wall behind the straight line turns it to one side", () => {
    const wall = (x: number, _h: number, z: number) => x < 69 && z < 92.5;
    const yaw = faceYaw(-Math.PI / 2, { ...ME, h: 0, pitch: REST_PITCH.chase }, { ...ROSA, h: 0 }, "chase", 16 / 9, wall)!;
    expect(yaw).not.toBeNull();
    expect(yaw).toBeLessThan(yawTo(ME, ROSA));
  });

  const area = { id: "open" };
  const state = (mode: SimState["mode"], tick: number) => ({
    ...testState({}), mode, tick, areaId: "open", entities: [],
    guide: mode === "playing" ? { instruction: "Talk to Captain Rosa.", reason: "", target: { area: "open", ...ROSA, label: "Captain Rosa" } } : null,
  }) as SimState;

  it("asks once, when play begins after the title and the intro", () => {
    const f = new StartFace();
    expect(f.step(state("title", 10), area, ME, false)).toBeNull();
    expect(f.step(state("intro", 400), area, ME, false)).toBeNull();
    expect(f.step(state("playing", 900), area, ME, false)).toMatchObject(ROSA);
    expect(f.step(state("playing", 901), area, ME, false)).toBeNull();
    expect(new StartFace().step(state("playing", 0), area, ME, false)).toMatchObject(ROSA);
  });

  it("never turns the player's own camera: not after a look, a step, a loaded save elsewhere or a renderer started mid-game", () => {
    const looked = new StartFace();
    looked.step(state("title", 10), area, ME, false);
    looked.step(state("intro", 20), area, ME, true);
    expect(looked.step(state("playing", 30), area, ME, false)).toBeNull();
    const loaded = new StartFace();
    loaded.step(state("title", 10), area, ME, false);
    expect(loaded.step(state("playing", 9000), area, { x: 20, y: 20 }, false)).toBeNull();
    expect(new StartFace().step(state("playing", 9000), area, ME, false)).toBeNull();
    const rig = opened("first");
    rig.setLookRate(0, 0);
    expect(rig.looked).toBe(false);
    rig.lookBy(0.1, 0);
    expect(rig.looked).toBe(true);
  });
});
