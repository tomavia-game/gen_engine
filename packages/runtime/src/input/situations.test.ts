/**
 * Design review 15: Get out, the handbrake, the horn, Place and Mine have rows of their own.
 * The input core uses the button map of the situation in force (on foot, in a vehicle, in
 * build mode), a rebound row works there and its old key does not, the foot rows keep their
 * keys, and a key held while the situation changes does not fire the new situation's action
 * until it is pressed again. At the defaults nothing changes (compiled.test.ts holds the maps).
 */
import { describe, expect, it } from "vitest";
import { Button, resolveControls, type ControlsSpec } from "@gen/spec";
import { OPEN_FIXTURES } from "@gen/spec/fixtures";
import type { InputSource } from "../contracts";
import { entity, testState } from "../audio/testkit";
import { InputCore } from "./core";
import { readPads, type PadLike } from "./gamepad";
import { Pad } from "./bindings";
import { readFrame } from "./camera";

function pad(pressed: number[] = [], values: Record<number, number> = {}): PadLike {
  return {
    connected: true, mapping: "standard", axes: [0, 0, 0, 0],
    buttons: Array.from({ length: 17 }, (_, i) => {
      const v = values[i] ?? (pressed.includes(i) ? 1 : 0);
      return { pressed: v > 0.5, value: v };
    }),
  };
}

function open(controls?: ControlsSpec): InputCore {
  const c = new InputCore({ view: "top", twinStick: false, profile: "open" });
  if (controls) c.setBindings(resolveControls("open", controls));
  return c;
}

/** Press a key, read one frame, release it, read again: the frame's buttons. */
function tap(c: InputCore, code: string): number {
  c.keyDown(code);
  const b = c.read().buttons;
  c.keyUp(code);
  c.read();
  return b;
}

function padTap(c: InputCore, index: number, now: number): number {
  c.padUpdate(readPads([pad([index])], "top", c.bindings), now);
  const b = c.read().buttons;
  c.padUpdate(readPads([pad()], "top", c.bindings), now + 10);
  c.read();
  return b;
}

describe("a vehicle row of its own", () => {
  it("Get out moved to O: O gets out in a vehicle and E does not, while E still talks on foot", () => {
    const c = open({ keyboard: { exit: ["KeyO"] } });
    expect(tap(c, "KeyE") & Button.Interact).toBeTruthy();
    expect(tap(c, "KeyO") & Button.Interact).toBe(0);
    c.setDriving(true);
    expect(tap(c, "KeyO") & Button.Interact).toBeTruthy();
    expect(tap(c, "KeyE") & Button.Interact).toBe(0);
    c.setDriving(false);
    expect(tap(c, "KeyE") & Button.Interact).toBeTruthy();
  });

  it("the handbrake and the horn rebound: N brakes and H honks in a vehicle; Space, Shift and G do not, and still dash and jump on foot", () => {
    const c = open({ keyboard: { handbrake: ["KeyN"], horn: ["KeyH"], help: [] } });
    c.setDriving(true);
    expect(tap(c, "KeyN") & Button.Dash).toBeTruthy();
    expect(tap(c, "KeyH") & Button.Jump).toBeTruthy();
    expect(tap(c, "Space")).toBe(0);
    expect(tap(c, "ShiftLeft")).toBe(0);
    expect(tap(c, "KeyG")).toBe(0);
    c.setDriving(false);
    expect(tap(c, "ShiftLeft") & Button.Dash).toBeTruthy();
    expect(tap(c, "KeyG") & Button.Jump).toBeTruthy();
    expect(tap(c, "KeyN")).toBe(0);
  });

  it("at the defaults a vehicle gets the buttons of before: Space the handbrake, G the horn, J fires, E gets out", () => {
    const c = open();
    c.setDriving(true);
    expect(tap(c, "Space")).toBe(Button.Dash);
    expect(tap(c, "KeyG")).toBe(Button.Jump);
    expect(tap(c, "KeyJ")).toBe(Button.Attack);
    expect(tap(c, "KeyE")).toBe(Button.Interact);
    c.mouseMove(10, 10, 0);
    c.mouseButton(0, true, 0);
    expect(c.read().buttons).toBe(Button.Attack);
    c.mouseButton(0, false, 0);
  });

  it("a pad's horn off the right stick: LB honks in a vehicle, RS does not and still changes the camera on foot", () => {
    const c = open({ gamepad: { horn: ["LB"], prev: [] } });
    c.setDriving(true);
    expect(padTap(c, Pad.LB, 0) & Button.Jump).toBeTruthy();
    expect(padTap(c, Pad.RS, 100)).toBe(0);
    c.setDriving(false);
    expect(padTap(c, Pad.RS, 200)).toBe(0);
    expect(c.takeIntent()).toBe("view");
    expect(padTap(c, Pad.LB, 300)).toBe(0);
  });

  it("at the defaults the pad's right stick click is the horn in a vehicle, X fires, and the triggers are no buttons", () => {
    const c = open();
    c.setDriving(true);
    expect(padTap(c, Pad.RS, 0)).toBe(Button.Jump);
    expect(padTap(c, Pad.X, 100)).toBe(Button.Attack);
    expect(padTap(c, Pad.A, 200)).toBe(Button.Interact);
    c.padUpdate(readPads([pad([], { [Pad.RT]: 1, [Pad.LT]: 1 })], "top", c.bindings), 300);
    expect(c.read().buttons).toBe(0);
  });

  it("a pad's Get out moved to D-Up", () => {
    const c = open({ gamepad: { exit: ["Up"], craft: ["LB"], prev: [] } });
    c.setDriving(true);
    expect(padTap(c, Pad.Up, 0) & Button.Interact).toBeTruthy();
    expect(padTap(c, Pad.A, 100) & Button.Interact).toBe(0);
    c.setDriving(false);
    expect(padTap(c, Pad.A, 200) & Button.Interact).toBeTruthy();
  });
});

describe("build mode rows of their own", () => {
  it("Place on U and Mine on N in build mode; Attack and Second weapon keep J and K on foot", () => {
    const c = open({ keyboard: { place: ["KeyU", "Mouse0"], mine: ["KeyN"], option2: [] } });
    c.setBuilding(true);
    expect(tap(c, "KeyU") & Button.Attack).toBeTruthy();
    expect(tap(c, "KeyN") & Button.Secondary).toBeTruthy();
    expect(tap(c, "KeyJ")).toBe(0);
    expect(tap(c, "KeyK")).toBe(0);
    c.setBuilding(false);
    expect(tap(c, "KeyJ") & Button.Attack).toBeTruthy();
    expect(tap(c, "KeyK") & Button.Secondary).toBeTruthy();
    expect(tap(c, "KeyU")).toBe(0);
    expect(tap(c, "KeyN")).toBe(0);
  });

  it("readFrame sets build mode from the game state", () => {
    const c = open({ keyboard: { place: ["KeyU"], option2: [] } });
    const city = OPEN_FIXTURES.open_saltmarrow!;
    const s = testState({ entities: [entity({})] });
    s.open = { build: { item: "brick" } } as unknown as typeof s.open;
    const ctx = { renderer: null, state: s, spec: city };
    readFrame(c as unknown as InputSource, ctx);
    c.keyDown("KeyU");
    expect(readFrame(c as unknown as InputSource, ctx).buttons & Button.Attack).toBeTruthy();
    c.keyUp("KeyU");
    readFrame(c as unknown as InputSource, { ...ctx, state: testState({ entities: [entity({})], open: { ...s.open!, build: null } }) });
    c.keyDown("KeyU");
    expect(c.read().buttons & Button.Attack).toBe(0);
  });
});

describe("a key held while the situation changes", () => {
  it("does not fire the new situation's action until it is pressed again", () => {
    // E talks on foot and is the horn in a vehicle (Get out moved to O).
    const c = open({ keyboard: { exit: ["KeyO"], horn: ["KeyE"] } });
    c.keyDown("KeyE");
    expect(c.read().buttons & Button.Interact).toBeTruthy();
    c.setDriving(true);
    expect(c.read().buttons).toBe(0);
    c.keyDown("KeyE", true); // the browser's key repeat
    expect(c.read().buttons).toBe(0);
    c.keyUp("KeyE");
    c.read();
    expect(tap(c, "KeyE") & Button.Jump).toBeTruthy();
  });

  it("a key that does nothing on foot does nothing in the vehicle either until pressed again (Get out on O)", () => {
    const c = open({ keyboard: { exit: ["KeyO"] } });
    c.keyDown("KeyO");
    expect(c.read().buttons).toBe(0);
    c.setDriving(true);
    c.keyDown("KeyO", true);
    expect(c.read().buttons & Button.Interact).toBe(0);
    c.keyUp("KeyO");
    c.read();
    expect(tap(c, "KeyO") & Button.Interact).toBeTruthy();
  });

  it("a key that means the same keeps its hold: Shift from a sprint into the handbrake, at the defaults", () => {
    const c = open();
    c.keyDown("ShiftLeft");
    expect(c.read().buttons).toBe(Button.Dash);
    c.setDriving(true);
    expect(c.read().buttons).toBe(Button.Dash);
  });

  it("a mouse button held into build mode places only once pressed again when Place is elsewhere", () => {
    const c = open({ keyboard: { place: ["KeyU", "Mouse2"], mine: ["KeyN"], option2: [] } });
    c.mouseMove(10, 10, 0);
    c.setLook(true); // the right button is a plain button in look mode
    c.mouseButton(2, true, 0);
    expect(c.read().buttons).toBe(Button.Secondary);
    c.setBuilding(true);
    expect(c.read().buttons).toBe(0);
    c.mouseButton(2, false, 0);
    c.read();
    c.mouseButton(2, true, 0);
    expect(c.read().buttons).toBe(Button.Attack);
  });

  it("a pad button held into a vehicle (Y talks on foot, honks in a vehicle) waits for a new press", () => {
    const c = open({ gamepad: { interact: ["Y"], special: ["A"], option2: ["A"], horn: ["Y"], view: ["RS"] } });
    c.padUpdate(readPads([pad([Pad.Y])], "top", c.bindings), 0);
    expect(c.read().buttons).toBe(Button.Interact);
    c.setDriving(true);
    c.padUpdate(readPads([pad([Pad.Y])], "top", c.bindings), 10);
    expect(c.read().buttons).toBe(0);
    c.padUpdate(readPads([pad()], "top", c.bindings), 20);
    c.read();
    expect(padTap(c, Pad.Y, 30)).toBe(Button.Jump);
  });

  it("an accelerator held while getting out does not fire, as before", () => {
    const c = open();
    c.setDriving(true);
    c.padUpdate(readPads([pad([], { [Pad.RT]: 1 })], "top", c.bindings), 0);
    expect(c.read().buttons).toBe(0);
    c.setDriving(false);
    c.padUpdate(readPads([pad([], { [Pad.RT]: 1 })], "top", c.bindings), 10);
    expect(c.read().buttons).toBe(0);
    c.padUpdate(readPads([pad()], "top", c.bindings), 20);
    c.read();
    expect(padTap(c, Pad.RT, 30)).toBe(Button.Attack);
  });
});
