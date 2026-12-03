/** F1 look input: mouse, stick and touch look; InputFrame.look and the cell in front; the camera key. */
import { describe, expect, it } from "vitest";
import { BLOCKS, Button, CAMERA, CAMERA_MODES, type CameraMode, type OpenView, type SimState } from "@gen/spec";
import { OPEN_FIXTURES } from "@gen/spec/fixtures";
import type { InputSource } from "../contracts";
import { entity, testState } from "../audio/testkit";
import { InputCore } from "./core";
import { lookCursor, lookHeading, readFrame, type FrameContext } from "./camera";
import { controlLabel, setLookLabels } from "./openBindings";
import { openControlGroups } from "./reference";
import { cameraModes, initialCamera, nextCamera } from "../player/camera";
import { hitMarker } from "../ui/camera/Crosshair";

const city = OPEN_FIXTURES.open_saltmarrow!;
const vale = OPEN_FIXTURES.open_sundered_vale!;

function openView(over: Partial<OpenView> = {}): OpenView {
  return {
    region: "", clock: { hour: 10, day: 1, phase: "day", sun: 0.8 }, wanted: null, vehicle: null, arsenal: null, build: null,
    recipes: [], menu: null, markers: [], waypoint: null, explored: "", edits: { rev: 0, cells: [] }, offer: null, failed: null,
    money: 0, rep: {}, ...over,
  };
}
const state = (): SimState => testState({ entities: [entity({ x: 10, y: 10 })], open: openView() });

/** A renderer stub with a rig: records look calls; 10 px per tile on screen. */
function rig(mode: CameraMode, yaw0 = 0) {
  const r = { yaw: yaw0, pitch: 0, rate: [0, 0] as [number, number], turned: 0 };
  const renderer: NonNullable<FrameContext["renderer"]> = {
    view: () => ({ yaw: r.yaw, pitch: r.pitch, mode }),
    screenToWorld: (sx, sy) => ({ x: sx / 10, y: sy / 10 }),
    turnCamera: (t) => { r.turned = t; },
    lookBy: (dy, dp) => { r.yaw += dy; r.pitch += dp; },
    lookRate: (y, p) => { r.rate = [y, p]; },
  };
  return { r, renderer };
}

const core = (twin = false) => new InputCore({ view: "top", twinStick: twin, profile: "open" });
const src = (c: InputCore) => c as unknown as InputSource;

describe("look mode input", () => {
  it("overhead leaves InputFrame.look absent and keeps the old turn path", () => {
    const c = core();
    const { r, renderer } = rig("overhead");
    c.keyDown("KeyX");
    const f = readFrame(src(c), { renderer, state: state(), spec: city });
    expect(f.look).toBeUndefined();
    expect(r.turned).toBe(1);
    expect(c.look).toBe(false);
  });

  it("chase and first fill look from the camera heading after this tick's mouse look", () => {
    for (const mode of ["chase", "first"] as const) {
      const c = core();
      const { r, renderer } = rig(mode, 0.3);
      readFrame(src(c), { renderer, state: state(), spec: city }); // enters look mode
      c.lookMove(100, -50);
      const f = readFrame(src(c), { renderer, state: state(), spec: city });
      expect(r.yaw).toBeCloseTo(0.3 + 100 * CAMERA.look.mouse, 9);
      expect(r.pitch).toBeCloseTo(50 * CAMERA.look.mouse, 9);
      expect(f.look).toBeCloseTo(lookHeading(r.yaw), 9);
      expect(f.aimX).toBe(0);
      expect(f.aimY).toBe(0);
    }
  });

  it("movement is relative to the look: W walks where the camera faces", () => {
    const c = core();
    const { renderer } = rig("first", 1.1);
    c.keyDown("KeyW");
    const f = readFrame(src(c), { renderer, state: state(), spec: city });
    expect(Math.atan2(f.moveY, f.moveX)).toBeCloseTo(f.look!, 6);
  });

  it("keys and the right stick give look rates; touch drags look by pixels", () => {
    const c = core();
    const { r, renderer } = rig("chase");
    readFrame(src(c), { renderer, state: state(), spec: city });
    c.keyDown("KeyZ");
    readFrame(src(c), { renderer, state: state(), spec: city });
    expect(r.rate[0]).toBeCloseTo(-CAMERA.look.key, 9);
    c.keyUp("KeyZ");
    c.touchLookMove(40, 0);
    const y0 = r.yaw;
    readFrame(src(c), { renderer, state: state(), spec: city });
    expect(r.yaw - y0).toBeCloseTo(40 * CAMERA.look.touch, 9);
  });

  it("mouse movement outside look mode or in a menu does not look", () => {
    const c = core();
    c.lookMove(100, 0);
    expect(c.controls().look).toEqual({ x: 0, y: 0 });
    c.setLook(true);
    c.setMode("menu");
    c.lookMove(100, 0);
    expect(c.controls().look).toEqual({ x: 0, y: 0 });
  });

  it("the right button is plain Secondary in look mode, a camera drag otherwise", () => {
    const c = core();
    c.setLook(true);
    c.mouseMove(100, 100, 0);
    c.mouseButton(2, true, 0);
    expect(c.read().buttons & Button.Secondary).toBe(Button.Secondary);
    const o = core();
    o.mouseMove(100, 100, 0);
    o.mouseButton(2, true, 0);
    expect(o.read().buttons & Button.Secondary).toBe(0);
  });

  it("the cursor is the cell in front, between one tile and the block reach", () => {
    expect(lookCursor(10, 10, 0, null)).toEqual({ x: 10 + BLOCKS.reach, y: 10 });
    const near = lookCursor(10, 10, 0, { x: 10.2, y: 10 });
    expect(near.x).toBeCloseTo(11, 9);
    const far = lookCursor(10, 10, Math.PI / 2, { x: 10, y: 30 });
    expect(far.y).toBeCloseTo(10 + BLOCKS.reach, 9);
    // Behind (looking up past the horizon hits nothing in front): straight ahead at reach.
    expect(lookCursor(10, 10, 0, { x: 5, y: 10 }).x).toBeCloseTo(10 + BLOCKS.reach, 9);

    const c = core();
    const { renderer } = rig("first", Math.PI / 2); // looking east
    const f = readFrame(src(c), { renderer, state: state(), spec: vale, viewSize: { w: 240, h: 200 } });
    // The stub maps the screen centre to (12, 10): two tiles east of the player.
    expect(f.cursor!.x).toBeCloseTo(12, 6);
    expect(f.cursor!.y).toBeCloseTo(10, 6);
  });

  it("the camera key asks the shell to cycle and is not a UI command", () => {
    const c = core();
    let n = 0;
    c.keyDown("KeyY");
    const f = readFrame(src(c), { renderer: rig("overhead").renderer, state: state(), spec: city, onCycleCamera: () => n++ });
    expect(n).toBe(1);
    expect(f.ui).toBeUndefined();
  });

  it("the controls list names mouse look and the camera key in look modes", () => {
    const spec3d = { ...city, meta: { ...city.meta, render: "3d" as const } };
    setLookLabels(true);
    try {
      expect(controlLabel("camera", "keyboard", "top", "open")).toContain("Mouse");
      const foot = openControlGroups(spec3d, state(), "keyboard", "top", ~0, false, "first").find((g) => g.title === "On foot")!;
      expect(foot.rows.some((r) => r.name === "Look and aim")).toBe(true);
      expect(foot.rows.find((r) => r.action === "view")!.labels).toEqual(["Y"]);
    } finally {
      setLookLabels(false);
    }
    expect(controlLabel("camera", "keyboard", "top", "open")).toEqual(["Z X"]);
  });
});

describe("camera choice", () => {
  it("offers only enabled modes, overhead first, and cycles through them", () => {
    const all = cameraModes();
    expect(all[0]).toBe("overhead");
    for (const m of all) expect((CAMERA_MODES[m] as { enabled?: boolean }).enabled).not.toBe(false);
    let m: CameraMode = "overhead";
    const seen = new Set<CameraMode>();
    for (let i = 0; i < all.length; i++) {
      seen.add(m);
      m = nextCamera(m);
    }
    expect(m).toBe("overhead");
    expect(seen.size).toBe(all.length);
  });

  it("starts in the remembered choice, else the game's, else overhead", () => {
    const first = { ...city, meta: { ...city.meta, camera: "first" as const } };
    expect(initialCamera(city, null)).toBe("overhead");
    expect(initialCamera(first, null)).toBe(cameraModes().includes("first") ? "first" : "overhead");
    expect(initialCamera(first, "overhead")).toBe("overhead");
    expect(initialCamera(city, "nonsense")).toBe("overhead");
  });

  it("the hit marker fades out after a hit", () => {
    expect(hitMarker(0, false).opacity).toBe(1);
    expect(hitMarker(1, false).opacity).toBe(0);
    expect(hitMarker(Number.POSITIVE_INFINITY, true).opacity).toBe(0);
  });
});
