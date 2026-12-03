import { describe, expect, it } from "vitest";
import { Button, type EntityView, type GameSpec, type OpenView, type SimState } from "@gen/spec";
import { FIXTURES, OPEN_FIXTURES } from "@gen/spec/fixtures";
import type { InputSource } from "../contracts";
import { entity, testState } from "../audio/testkit";
import { InputCore } from "./core";
import { readPads, type PadLike } from "./gamepad";
import { DRAG_RAD_PER_PX, readFrame, resolveIntent, rotateByYaw, type FrameContext } from "./camera";
import { DRIVE_TUNING, driveIntent, driveVector } from "./drive";
import { BACK_HOLD_MS, OPEN_CONTROL_TOKENS, controlLabel, type OpenAction } from "./openBindings";
import { Pad, bindingLabel } from "./bindings";
import { touchLayout } from "./touch";
import { openControlGroups } from "./reference";
import { relevantButtons } from "./relevance";

const city = OPEN_FIXTURES.open_saltmarrow!;
const vale = OPEN_FIXTURES.open_sundered_vale!;
const classicTop = FIXTURES.top_lanternfox!;

function openView(over: Partial<OpenView> = {}): OpenView {
  return {
    region: "", clock: { hour: 10, day: 1, phase: "day", sun: 0.8 }, wanted: null, vehicle: null, arsenal: null, build: null,
    recipes: [], menu: null, markers: [], waypoint: null, explored: "", edits: { rev: 0, cells: [] }, offer: null, failed: null,
    money: 0, rep: {}, ...over,
  };
}

function state(open: Partial<OpenView> = {}, entities: EntityView[] = [entity({})], inventory: Record<string, number> = {}): SimState {
  const s = testState({ entities, open: openView(open) });
  s.player.inventory = inventory;
  return s;
}

const car = (dir: number) => entity({ id: 9, kind: "vehicle", ref: "scooter", x: 10, y: 5, dir });
const inCar = (dir: number, speed = 0) => state({ vehicle: { entity: 9, ref: "scooter", name: "Scooter", kind: "bike", hp: 100, maxHp: 100, speed, maxSpeed: 14, owned: true, weapon: "" } }, [entity({}), car(dir)]);

function pad(opts: { axes?: number[]; pressed?: number[]; values?: Record<number, number> } = {}): PadLike {
  const buttons = Array.from({ length: 17 }, (_, i) => {
    const v = opts.values?.[i] ?? (opts.pressed?.includes(i) ? 1 : 0);
    return { pressed: v > 0.5, value: v };
  });
  return { connected: true, mapping: "standard", axes: opts.axes ?? [0, 0, 0, 0], buttons };
}

/** A renderer stub: a camera heading and a screen mapping of 10 px per tile. */
function renderer(yaw = 0, turn?: (r: number) => void): FrameContext["renderer"] {
  return {
    view: () => ({ yaw }),
    screenToWorld: (sx, sy) => ({ x: sx / 10, y: sy / 10 }),
    ...(turn ? { turnCamera: turn } : {}),
  };
}

const core = (twin = false) => new InputCore({ view: "top", twinStick: twin, profile: "open" });
const classicCore = () => new InputCore({ view: "top", twinStick: false });
const asSource = (c: InputCore) => c as unknown as InputSource;
const frame = (c: InputCore, spec: GameSpec, s: SimState, r = renderer()) => readFrame(asSource(c), { renderer: r, state: s, spec });

describe("camera-relative input", () => {
  it("rotates by the camera yaw, clockwise from north, keeping length", () => {
    expect(rotateByYaw(0, -1, 0)).toEqual({ x: 0, y: -1 });
    const east = rotateByYaw(0, -1, Math.PI / 2);
    expect(east.x).toBeCloseTo(1);
    expect(east.y).toBeCloseTo(0);
    const south = rotateByYaw(0, -1, Math.PI);
    expect(south.y).toBeCloseTo(1);
    const right = rotateByYaw(1, 0, Math.PI / 2);
    expect(right.y).toBeCloseTo(1);
    const d = rotateByYaw(0.6, -0.8, 1.234);
    expect(Math.hypot(d.x, d.y)).toBeCloseTo(1);
  });

  it("moves away from the camera when up is held, whatever the yaw", () => {
    for (const yaw of [0, 0.7, Math.PI / 2, Math.PI, -2.1]) {
      const c = core();
      c.keyDown("KeyW");
      const f = frame(c, city, state(), renderer(yaw));
      expect(f.moveX).toBeCloseTo(Math.sin(yaw));
      expect(f.moveY).toBeCloseTo(-Math.cos(yaw));
    }
  });

  it("rotates pad stick aim with the camera", () => {
    const c = core(true);
    c.padUpdate(readPads([pad({ axes: [0, 0, 0, -1] })], "top", "open"), 0);
    const f = frame(c, city, state(), renderer(Math.PI / 2));
    expect(f.aimX).toBeGreaterThan(0.9);
    expect(Math.abs(f.aimY)).toBeLessThan(0.05);
  });

  it("aims a mouse at the world point under it and sends it as the cursor", () => {
    const c = core(true);
    c.mouseMove(150, 50, 0);
    // The player stands at (10, 5): the cursor (15, 5) is due east.
    const f = readFrame(asSource(c), { renderer: renderer(0.9), state: state(), spec: city, aimFrom: { x: 100, y: 50 } });
    expect(f.cursor).toEqual({ x: 15, y: 5 });
    expect(f.aimX).toBeCloseTo(5);
    expect(f.aimY).toBeCloseTo(0);
  });

  it("leaves games without spec.open exactly as before", () => {
    const a = classicCore(), b = classicCore();
    for (const c of [a, b]) {
      c.keyDown("KeyW");
      c.keyDown("Space");
      c.keyDown("KeyR");
    }
    const viaShell = readFrame(asSource(a), { renderer: renderer(1.2), state: testState(), spec: classicTop });
    expect(viaShell).toEqual(b.read());
    expect(viaShell.buttons).toBe(Button.Jump);
    expect(viaShell.moveY).toBe(-1);
    expect(a.profile).toBe("classic");
  });

  it("hands the camera-turn input to a renderer that can turn", () => {
    const turns: number[] = [];
    const c = core();
    c.keyDown("KeyX");
    frame(c, city, state(), renderer(0, (r) => turns.push(r)));
    c.keyUp("KeyX");
    c.keyDown("KeyZ");
    frame(c, city, state(), renderer(0, (r) => turns.push(r)));
    c.keyUp("KeyZ");
    // Without twin-stick aim the right stick turns the camera instead of aiming.
    c.padUpdate(readPads([pad({ axes: [0, 0, 0.9, 0] })], "top", "open"), 0);
    const f = frame(c, city, state(), renderer(0, (r) => turns.push(r)));
    expect(turns[0]).toBe(1);
    expect(turns[1]).toBe(-1);
    expect(turns[2]).toBeGreaterThan(0.5);
    expect(f.aimX).toBe(0);
  });
});

describe("right-button drag turns the camera", () => {
  const withDrag = (by: number[]): FrameContext["renderer"] => ({ ...renderer(0, () => {})!, turnCameraBy: (r: number) => void by.push(r) });

  it("a sideways drag turns the camera and never presses Secondary", () => {
    const c = core();
    const by: number[] = [];
    c.mouseMove(100, 100, 0);
    c.mouseButton(2, true, 0);
    c.mouseMove(130, 102, 10);
    c.mouseMove(160, 101, 20);
    const f = readFrame(asSource(c), { renderer: withDrag(by), state: state(), spec: city });
    expect(f.buttons & Button.Secondary).toBe(0);
    expect(by.length).toBe(1);
    expect(by[0]).toBeCloseTo(60 * DRAG_RAD_PER_PX);
    // The timer firing later does not turn a drag into a press.
    c.commitRightButton();
    c.mouseButton(2, false, 30);
    expect(readFrame(asSource(c), { renderer: withDrag(by), state: state(), spec: city }).buttons & Button.Secondary).toBe(0);
  });

  it("held still it is Secondary (mining), and a quick click still counts once", () => {
    const c = core();
    c.mouseMove(100, 100, 0);
    c.mouseButton(2, true, 0);
    expect(frame(c, city, state()).buttons & Button.Secondary).toBe(0);
    c.commitRightButton();
    expect(frame(c, city, state()).buttons & Button.Secondary).toBeTruthy();
    expect(frame(c, city, state()).buttons & Button.Secondary).toBeTruthy();
    c.mouseButton(2, false, 300);
    expect(frame(c, city, state()).buttons & Button.Secondary).toBe(0);
    const d = core();
    d.mouseMove(100, 100, 0);
    d.mouseButton(2, true, 0);
    d.mouseButton(2, false, 50);
    expect(frame(d, city, state()).buttons & Button.Secondary).toBeTruthy();
  });

  it("classic games keep the right button as an instant Secondary", () => {
    const c = classicCore();
    c.mouseMove(100, 100, 0);
    c.mouseButton(2, true, 0);
    expect(c.read().buttons & Button.Secondary).toBeTruthy();
  });
});

describe("open-world buttons", () => {
  it("adds reload, weapon cycling, handbrake and horn keys in the open profile only", () => {
    const c = core();
    c.setProfile("open");
    c.keyDown("KeyR");
    c.keyDown("KeyV");
    c.keyDown("Space");
    const f = c.read();
    expect(f.buttons & Button.Reload).toBeTruthy();
    expect(f.buttons & Button.Next).toBeTruthy();
    expect(f.buttons & Button.Dash).toBeTruthy();
    expect(f.buttons & Button.Jump).toBe(0);
    const classic = classicCore();
    expect(classic.keyDown("KeyR")).toBe(false);
  });

  it("cycles weapons with the mouse wheel, one notch per tap", () => {
    const c = core();
    c.setProfile("open");
    expect(c.wheel(100, 1000)).toBe(true);
    expect(c.read().buttons & Button.Next).toBeTruthy();
    expect(c.read().buttons & Button.Next).toBe(0);
    c.wheel(-100, 2000);
    expect(c.read().buttons & Button.Prev).toBeTruthy();
    // Small deltas (a touchpad) accumulate to a notch.
    c.wheel(15, 3000);
    expect(c.read().buttons).toBe(0);
    c.wheel(30, 3010);
    expect(c.read().buttons & Button.Next).toBeTruthy();
    expect(classicCore().wheel(100, 0)).toBe(false);
  });

  it("maps the pad: bumpers cycle, d-pad reloads and uses items, Back is the map", () => {
    const c = core();
    c.setProfile("open");
    c.padUpdate(readPads([pad({ pressed: [Pad.RB, Pad.Left, Pad.Down] })], "top", "open"), 0);
    const f = c.read();
    expect(f.buttons & Button.Next).toBeTruthy();
    expect(f.buttons & Button.Reload).toBeTruthy();
    expect(f.buttons & Button.Item).toBeTruthy();
    // The d-pad no longer walks in the open profile.
    expect(f.moveX).toBe(0);
    expect(f.moveY).toBe(0);
    // G2: a tap of Back is the map (on release); held, it is "What now?" (the HUD's), not the map.
    c.padUpdate(readPads([pad({ pressed: [Pad.Back] })], "top", "open"), 100);
    expect(c.consumePause()).toBe(false);
    expect(c.takeIntent()).toBe(null);
    c.padUpdate(readPads([pad()], "top", "open"), 200);
    expect(c.takeIntent()).toBe("map");
    c.padUpdate(readPads([pad({ pressed: [Pad.Back] })], "top", "open"), 300);
    c.padUpdate(readPads([pad()], "top", "open"), 300 + BACK_HOLD_MS + 50);
    expect(c.takeIntent()).toBe(null);
  });

  it("uses the triggers as fire on foot and as pedals while driving", () => {
    const c = core();
    c.setProfile("open");
    c.padUpdate(readPads([pad({ values: { [Pad.RT]: 1 } })], "top", "open"), 0);
    expect(frame(c, city, state()).buttons & Button.Attack).toBeTruthy();
    c.padUpdate(readPads([pad()], "top", "open"), 10);
    c.read();
    c.padUpdate(readPads([pad({ values: { [Pad.RT]: 1 } })], "top", "open"), 20);
    const f = frame(c, city, inCar(0));
    expect(f.buttons & Button.Attack).toBe(0);
    expect(f.moveX).toBeCloseTo(1);
  });

  it("drops the jump bit on foot and keeps it as the horn in a vehicle", () => {
    // Without exploration (the reference city has it since R2, and there Jump climbs on foot too).
    const flat = { ...city, open: { ...city.open!, explore: undefined } } as typeof city;
    const c = core();
    c.keyDown("KeyG");
    expect(frame(c, flat, state()).buttons & Button.Jump).toBe(0);
    expect(frame(c, flat, inCar(0)).buttons & Button.Jump).toBeTruthy();
  });
});

describe("driving", () => {
  it("keyboard: W drives along the heading, S reverses, A and D steer", () => {
    for (const heading of [0, 1.1, -2.5]) {
      const c = core();
      c.keyDown("KeyW");
      let f = frame(c, city, inCar(heading), renderer(0.8));
      expect(Math.atan2(f.moveY, f.moveX)).toBeCloseTo(heading);
      c.keyDown("KeyD");
      f = frame(c, city, inCar(heading), renderer(0.8));
      expect(angleDiff(Math.atan2(f.moveY, f.moveX), heading)).toBeCloseTo(DRIVE_TUNING.steer);
      c.keyUp("KeyW");
      c.keyUp("KeyD");
      c.keyDown("KeyS");
      f = frame(c, city, inCar(heading));
      expect(Math.abs(angleDiff(Math.atan2(f.moveY, f.moveX), heading))).toBeCloseTo(Math.PI);
    }
  });

  it("reverses with the tail swinging toward the steer side and stays more than 135 degrees behind", () => {
    const v = driveVector({ throttle: -1, steer: 1, source: "keyboard" }, { heading: 0, speed: 3, maxSpeed: 14 });
    const off = angleDiff(Math.atan2(v.y, v.x), 0);
    expect(Math.abs(off)).toBeGreaterThan((3 * Math.PI) / 4);
    expect(v.y).toBeGreaterThan(0);
  });

  it("coasts and steers a rolling vehicle without throttle, and leaves a stopped one", () => {
    const rolling = driveVector({ throttle: 0, steer: -1, source: "keyboard" }, { heading: 0, speed: 7, maxSpeed: 14 });
    expect(Math.hypot(rolling.x, rolling.y)).toBeCloseTo(0.5);
    expect(rolling.y).toBeLessThan(0);
    expect(driveVector({ throttle: 0, steer: 1, source: "keyboard" }, { heading: 0, speed: 0, maxSpeed: 14 })).toEqual({ x: 0, y: 0 });
  });

  it("lets a stick without triggers point where to go, camera-relative", () => {
    const c = core();
    c.padUpdate(readPads([pad({ axes: [0, -1, 0, 0] })], "top", "open"), 0);
    const f = frame(c, city, inCar(2), renderer(Math.PI / 2));
    expect(f.moveX).toBeGreaterThan(0.9);
    expect(driveIntent(c.controls())).toBeNull();
  });

  it("touch brake reverses", () => {
    const c = core();
    c.touchDrive("brake", true);
    const f = frame(c, city, inCar(0));
    expect(f.moveX).toBeCloseTo(-1);
  });
});

describe("menu keys", () => {
  it("toggles the map and picks crafting or the bag", () => {
    expect(resolveIntent("map", state(), city)).toEqual({ type: "menu", menu: "map" });
    expect(resolveIntent("map", state({ menu: "map" }), city)).toEqual({ type: "menu", menu: "" });
    expect(resolveIntent("craft", state(), vale)).toEqual({ type: "menu", menu: "craft" });
    expect(resolveIntent("craft", state(), city)).toEqual({ type: "menu", menu: "inventory" });
  });

  it("enters and leaves build mode with the first block item, and number keys pick", () => {
    const s = state({}, [entity({})], { plank_wall_item: 4, torch_item: 2 });
    expect(resolveIntent("build", s, vale)).toEqual({ type: "build", item: "plank_wall_item" });
    expect(resolveIntent("build", state(), vale)).toBeNull();
    const building = state({ build: { item: "plank_wall_item", block: "plank_wall", x: 1, y: 1, ok: true, why: "" } }, [entity({})], { plank_wall_item: 4, torch_item: 2 });
    expect(resolveIntent("build", building, vale)).toEqual({ type: "build", item: "" });
    expect(resolveIntent("select:1", building, vale)).toEqual({ type: "build", item: "torch_item" });
    const armed = state({ arsenal: { weapons: ["fists", "pistol"], current: 0, mag: -1, magMax: -1, reserve: {}, reload: 1 } });
    expect(resolveIntent("select:1", armed, city)).toEqual({ type: "select_weapon", weapon: "pistol" });
    expect(resolveIntent("select:5", armed, city)).toBeNull();
  });

  it("delivers key presses as UI commands through the frame, and closes menus from inside them", () => {
    const c = core();
    c.keyDown("KeyM");
    expect(frame(c, city, state()).ui).toEqual({ type: "menu", menu: "map" });
    c.keyUp("KeyM");
    c.setMode("menu");
    c.keyDown("KeyM");
    expect(frame(c, city, state({ menu: "map" })).ui).toEqual({ type: "menu", menu: "" });
  });

  it("targets the tapped cell in build mode", () => {
    const c = core();
    c.touchTap(42, 77);
    const building = state({ build: { item: "plank_wall_item", block: "plank_wall", x: 1, y: 1, ok: true, why: "" } });
    expect(frame(c, vale, building).cursor).toEqual({ x: 4.2, y: 7.7 });
    expect(frame(c, vale, state()).cursor).toBeUndefined();
  });
});

describe("touch layouts", () => {
  it("switches between foot, driving and build layouts", () => {
    expect(touchLayout(state(), city).mode).toBe("foot");
    const drive = touchLayout(inCar(0), city);
    expect(drive.stick).toBe("steer");
    expect(drive.buttons.map((b) => b.id)).toEqual(expect.arrayContaining(["brake", "handbrake", "exit", "horn"]));
    const building = state({ build: { item: "plank_wall_item", block: "plank_wall", x: 1, y: 1, ok: true, why: "" } }, [entity({})], { plank_wall_item: 3, torch_item: 1 });
    const build = touchLayout(building, vale);
    expect(build.tapToTarget).toBe(true);
    expect(build.buttons.map((b) => b.id)).toEqual(expect.arrayContaining(["place", "mine", "leave"]));
  });

  it("never puts two buttons of a layout on the same spot", () => {
    const armed = state({ arsenal: { weapons: ["fists", "pistol"], current: 0, mag: 6, magMax: 6, reserve: {}, reload: 1 } });
    for (const layout of [touchLayout(armed, city), touchLayout(inCar(0), city), touchLayout(state({}, [entity({})], { plank_wall_item: 1 }), vale)]) {
      for (const group of [layout.buttons, layout.top]) {
        for (let i = 0; i < group.length; i++) for (let j = i + 1; j < group.length; j++) {
          const a = group[i]!.at, b = group[j]!.at;
          expect(Math.hypot(a[0] - b[0], a[1] - b[1]), `${group[i]!.id} vs ${group[j]!.id}`).toBeGreaterThan(3.5);
        }
      }
      for (const b of [...layout.buttons, ...layout.top]) expect(Number(!!b.bit) + Number(!!b.drive) + Number(!!b.intent)).toBe(1);
    }
  });
});

describe("controls reference", () => {
  it("labels every open-world action on every device", () => {
    for (const kind of ["keyboard", "gamepad", "touch"] as const) {
      for (const a of [...OPEN_CONTROL_TOKENS, "select", "target"] as OpenAction[]) {
        expect(controlLabel(a, kind, "top", "open").length, `${a} ${kind}`).toBeGreaterThan(0);
      }
    }
    // Classic labels are unchanged by default and in the classic profile.
    expect(bindingLabel("secondary", "gamepad", "top")).toEqual(["RB"]);
    expect(controlLabel("secondary", "gamepad", "top", "open")).toEqual(["LT"]);
  });

  it("lists driving and building for the fixtures, current situation first", () => {
    for (const spec of [city, vale]) {
      for (const kind of ["keyboard", "gamepad", "touch"] as const) {
        const relevant = relevantButtons(spec, state().player);
        const groups = openControlGroups(spec, state(), kind, "top", relevant, false);
        expect(groups[0]!.title).toBe("On foot");
        for (const g of groups) for (const r of g.rows) expect(r.labels.length, `${g.title} ${r.name}`).toBeGreaterThan(0);
      }
    }
    expect(openControlGroups(city, inCar(0), "keyboard", "top", 0, false)[0]!.title).toBe("Driving");
    expect(openControlGroups(vale, state(), "gamepad", "top", 0, false).some((g) => g.title === "Building")).toBe(true);
  });

  it("marks the arsenal buttons relevant only in open worlds", () => {
    const p = state().player;
    expect(relevantButtons(city, p) & Button.Reload).toBeTruthy();
    expect(relevantButtons(classicTop, p) & (Button.Reload | Button.Next | Button.Prev)).toBe(0);
  });
});

function angleDiff(a: number, b: number): number {
  let d = a - b;
  while (d > Math.PI) d -= 2 * Math.PI;
  while (d < -Math.PI) d += 2 * Math.PI;
  return d;
}
