import { describe, expect, it } from "vitest";
import { Button } from "@gen/spec";
import { FIXTURES } from "@gen/spec/fixtures";
import { InputCore } from "./core";
import { readPads, type PadLike } from "./gamepad";
import { radialDeadZone, stickDir } from "./stick";
import { relevantButtons } from "./relevance";
import { Pad, PAD_TUNING } from "./bindings";

function pad(opts: { axes?: number[]; pressed?: number[]; values?: Record<number, number> } = {}): PadLike {
  const buttons = Array.from({ length: 17 }, (_, i) => {
    const v = opts.values?.[i] ?? (opts.pressed?.includes(i) ? 1 : 0);
    return { pressed: v > 0.5, value: v };
  });
  return { connected: true, mapping: "standard", axes: opts.axes ?? [0, 0, 0, 0], buttons };
}

const side = () => new InputCore({ view: "side", twinStick: false });
const top = (twin = true) => new InputCore({ view: "top", twinStick: twin });

describe("radial dead zone", () => {
  it("zeroes small deflection and rescales the rest", () => {
    expect(radialDeadZone(0.1, 0.1, 0.2)).toEqual({ x: 0, y: 0 });
    const just = radialDeadZone(0.21, 0, 0.2, 1);
    expect(just.x).toBeGreaterThan(0);
    expect(just.x).toBeLessThan(0.02);
    expect(radialDeadZone(1, 0, 0.2, 0.9).x).toBeCloseTo(1);
  });
  it("keeps diagonals diagonal and caps at 1", () => {
    const d = radialDeadZone(0.9, 0.9, 0.2, 0.92);
    expect(d.x).toBeCloseTo(d.y);
    expect(Math.hypot(d.x, d.y)).toBeLessThanOrEqual(1 + 1e-9);
  });
  it("treats NaN as centred", () => {
    expect(radialDeadZone(Number.NaN, 0.5, 0.2)).toEqual({ x: 0, y: 0 });
  });
  it("picks a dominant direction for menus", () => {
    expect(stickDir(0.2, 0.1, 0.5)).toBeNull();
    expect(stickDir(-0.8, 0.3, 0.5)).toBe("left");
    expect(stickDir(0.1, 0.9, 0.5)).toBe("down");
  });
});

describe("keyboard", () => {
  it("maps keys to buttons and movement", () => {
    const c = side();
    c.keyDown("KeyD");
    c.keyDown("Space");
    c.keyDown("KeyJ");
    const f = c.read();
    expect(f.moveX).toBe(1);
    expect(f.buttons & Button.Jump).toBeTruthy();
    expect(f.buttons & Button.Attack).toBeTruthy();
    c.keyUp("Space");
    expect(c.read().buttons & Button.Jump).toBe(0);
  });
  it("keeps a tap shorter than one tick for exactly one read", () => {
    const c = side();
    c.keyDown("KeyE");
    c.keyUp("KeyE");
    expect(c.read().buttons & Button.Interact).toBeTruthy();
    expect(c.read().buttons & Button.Interact).toBe(0);
  });
  it("lets the most recent of two opposite keys win", () => {
    const c = side();
    c.keyDown("KeyA");
    c.keyDown("ArrowRight");
    expect(c.read().moveX).toBe(1);
    c.keyUp("ArrowRight");
    expect(c.read().moveX).toBe(-1);
  });
  it("normalises diagonals in top view only", () => {
    const t = top(false);
    t.keyDown("KeyW");
    t.keyDown("KeyD");
    const f = t.read();
    expect(Math.hypot(f.moveX, f.moveY)).toBeCloseTo(1);
    const s = side();
    s.keyDown("KeyS");
    s.keyDown("KeyD");
    expect(s.read().moveX).toBe(1);
  });
  it("reports unrelated keys as not handled", () => {
    expect(side().keyDown("KeyZ")).toBe(false);
    expect(side().keyDown("ArrowUp")).toBe(true);
  });
  it("releases everything on blur", () => {
    const c = side();
    c.keyDown("KeyD");
    c.keyDown("KeyJ");
    c.releaseAll();
    const f = c.read();
    expect(f.moveX).toBe(0);
    expect(f.buttons).toBe(0);
  });
});

describe("pause and UI commands", () => {
  it("reports a pause request exactly once", () => {
    const c = side();
    c.keyDown("Escape");
    expect(c.consumePause()).toBe(true);
    expect(c.consumePause()).toBe(false);
  });
  it("ignores key repeat for pause", () => {
    const c = side();
    c.keyDown("Escape", true);
    expect(c.consumePause()).toBe(false);
  });
  it("delivers one queued UI command per read, in order", () => {
    const c = side();
    c.pushUi({ type: "start" });
    c.pushUi({ type: "dialogue_choice", index: 1 });
    expect(c.read().ui).toEqual({ type: "start" });
    expect(c.read().ui).toEqual({ type: "dialogue_choice", index: 1 });
    expect(c.read().ui).toBeUndefined();
  });
  it("delivers UI commands in menu mode with zeroed game input", () => {
    const c = side();
    c.setMode("menu");
    c.keyDown("KeyD");
    c.keyDown("KeyJ");
    c.pushUi({ type: "dialogue_advance" });
    const f = c.read();
    expect(f).toMatchObject({ moveX: 0, buttons: 0, ui: { type: "dialogue_advance" } });
  });
  it("caps the queue so a click storm cannot flood the sim", () => {
    const c = side();
    for (let i = 0; i < 50; i++) c.pushUi({ type: "close" });
    let n = 0;
    while (c.read().ui) n++;
    expect(n).toBeLessThanOrEqual(8);
  });
});

describe("menu mode", () => {
  it("turns keys into navigation instead of pause", () => {
    const c = side();
    const nav: string[] = [];
    c.onNav((n) => nav.push(n));
    c.setMode("menu");
    c.keyDown("ArrowDown");
    c.keyDown("ArrowDown", true);
    c.keyDown("Enter");
    c.keyDown("Enter", true);
    c.keyDown("Escape");
    expect(nav).toEqual(["down", "down", "confirm", "back"]);
    expect(c.consumePause()).toBe(false);
  });
  it("swallows a button held across leaving a menu until it is released", () => {
    const c = side();
    c.setMode("menu");
    c.keyDown("Space"); // confirms the last dialogue line
    c.setMode("game");
    expect(c.read().buttons & Button.Jump).toBe(0);
    c.keyUp("Space");
    c.read();
    c.keyDown("Space");
    expect(c.read().buttons & Button.Jump).toBeTruthy();
  });
  it("does not swallow buttons pressed after the menu closed", () => {
    const c = side();
    c.setMode("menu");
    c.setMode("game");
    c.keyDown("KeyJ");
    expect(c.read().buttons & Button.Attack).toBeTruthy();
  });
});

describe("gamepad", () => {
  it("applies dead zones to sticks", () => {
    const s = readPads([pad({ axes: [0.1, -0.12, 0.05, 0] })], "side");
    expect(s.move).toEqual({ x: 0, y: 0 });
    expect(s.aimMag).toBe(0);
    expect(s.active).toBe(false);
  });
  it("maps A to jump in side view and interact in top view", () => {
    expect(readPads([pad({ pressed: [Pad.A] })], "side").buttons).toBe(Button.Jump);
    expect(readPads([pad({ pressed: [Pad.A] })], "top").buttons).toBe(Button.Interact);
    expect(readPads([pad({ pressed: [Pad.LT] })], "side").buttons).toBe(Button.Interact);
  });
  it("counts analog triggers past the threshold", () => {
    expect(readPads([pad({ values: { [Pad.RT]: PAD_TUNING.trigger - 0.1 } })], "side").buttons).toBe(0);
    expect(readPads([pad({ values: { [Pad.RT]: 0.8 } })], "side").buttons).toBe(Button.Attack);
  });
  it("lets the d-pad override the stick", () => {
    const s = readPads([pad({ axes: [-1, 0, 0, 0], pressed: [Pad.Right] })], "side");
    expect(s.move.x).toBe(1);
  });
  it("merges two pads", () => {
    const s = readPads([pad({ pressed: [Pad.X] }), pad({ axes: [0, 1, 0, 0] })], "side");
    expect(s.buttons & Button.Attack).toBeTruthy();
    expect(s.move.y).toBeGreaterThan(0.9);
  });
  it("aims with the right stick", () => {
    const c = top();
    c.padUpdate(readPads([pad({ axes: [0, 0, 0.9, 0] })], "top"), 0);
    expect(c.read().aimX).toBeGreaterThan(0.9);
  });
  it("Start requests pause in play and navigates in menus", () => {
    const c = side();
    c.padUpdate(readPads([pad({ pressed: [Pad.Start] })], "side"), 0);
    expect(c.consumePause()).toBe(true);
    // Still held: no second request.
    c.padUpdate(readPads([pad({ pressed: [Pad.Start] })], "side"), 16);
    expect(c.consumePause()).toBe(false);
    const nav: string[] = [];
    c.onNav((n) => nav.push(n));
    c.setMode("menu");
    c.padUpdate(readPads([pad()], "side"), 32);
    c.padUpdate(readPads([pad({ pressed: [Pad.Start] })], "side"), 48);
    expect(nav).toEqual(["pause"]);
  });
  it("repeats menu navigation while the stick is held", () => {
    const c = side();
    const nav: string[] = [];
    c.onNav((n) => nav.push(n));
    c.setMode("menu");
    const down = readPads([pad({ axes: [0, 0.9, 0, 0] })], "side");
    c.padUpdate(down, 0);
    c.padUpdate(down, 100);
    c.padUpdate(down, PAD_TUNING.navDelay + 1);
    c.padUpdate(down, PAD_TUNING.navDelay + PAD_TUNING.navRepeat + 2);
    expect(nav).toEqual(["down", "down", "down"]);
  });
  it("needs a held stick to be released before it navigates a menu that just opened", () => {
    const c = side();
    const nav: string[] = [];
    c.onNav((n) => nav.push(n));
    const right = readPads([pad({ axes: [0.9, 0, 0, 0] })], "side");
    c.padUpdate(right, 0);
    c.setMode("menu");
    c.padUpdate(right, 2000);
    expect(nav).toEqual([]);
    c.padUpdate(readPads([pad()], "side"), 2016);
    c.padUpdate(right, 2032);
    expect(nav).toEqual(["right"]);
  });
  it("A held when a menu opens does not confirm", () => {
    const c = side();
    const nav: string[] = [];
    c.onNav((n) => nav.push(n));
    const a = readPads([pad({ pressed: [Pad.A] })], "side");
    c.padUpdate(a, 0);
    c.setMode("menu");
    c.padUpdate(a, 16);
    expect(nav).toEqual([]);
  });
});

describe("device switching", () => {
  it("follows the most recent device and notifies once per change", () => {
    const c = side();
    const seen: string[] = [];
    c.onKindChange((k) => seen.push(k));
    c.padUpdate(readPads([pad({ pressed: [Pad.A] })], "side"), 0);
    c.padUpdate(readPads([pad({ pressed: [Pad.A] })], "side"), 16);
    c.keyDown("KeyD");
    c.keyDown("KeyJ");
    c.touchButton(Button.Jump, true);
    expect(seen).toEqual(["gamepad", "keyboard", "touch"]);
  });
  it("does not switch to gamepad on stick drift", () => {
    const c = side();
    c.padUpdate(readPads([pad({ axes: [0.3, 0.2, 0.25, 0] })], "side"), 0);
    expect(c.kind).toBe("keyboard");
  });
  it("does not switch to gamepad while a button is merely still held", () => {
    const c = side();
    c.padUpdate(readPads([pad({ pressed: [Pad.X] })], "side"), 0);
    c.keyDown("KeyD");
    c.padUpdate(readPads([pad({ pressed: [Pad.X] })], "side"), 16);
    expect(c.kind).toBe("keyboard");
  });
  it("ignores emulated mouse events right after a touch", () => {
    const c = new InputCore({ view: "top", twinStick: true, initialKind: "keyboard" });
    c.touchActivity(1000);
    c.mouseMove(10, 10, 1050);
    c.mouseButton(0, true, 1060);
    expect(c.kind).toBe("touch");
    expect(c.read().buttons).toBe(0);
    c.mouseMove(20, 20, 3000);
    expect(c.kind).toBe("keyboard");
  });
  it("ignores mouse moves that did not move", () => {
    const c = new InputCore({ view: "side", twinStick: false, initialKind: "gamepad" });
    c.mouseMove(5, 5, 0, false);
    expect(c.kind).toBe("gamepad");
  });
});

describe("aiming", () => {
  it("aims from the player toward the mouse in twin-stick top view", () => {
    const c = top();
    c.mouseMove(300, 100, 0);
    const f = c.read({ x: 100, y: 100 });
    expect(f.aimX).toBe(200);
    expect(f.aimY).toBe(0);
  });
  it("does not mouse-aim without twin-stick or in side view", () => {
    const c = top(false);
    c.mouseMove(300, 100, 0);
    expect(c.read({ x: 100, y: 100 }).aimX).toBe(0);
    const s = new InputCore({ view: "side", twinStick: true });
    s.mouseMove(300, 100, 0);
    expect(s.read({ x: 100, y: 100 }).aimX).toBe(0);
  });
  it("touch aim stick aims and attacks while held", () => {
    const c = top();
    c.touchAimStick(0, -1, true);
    let f = c.read();
    expect(f.aimY).toBe(-1);
    expect(f.buttons & Button.Attack).toBeTruthy();
    c.touchAimStick(0, 0, false);
    f = c.read();
    expect(f.buttons & Button.Attack).toBe(0);
  });
  it("touch aim stick inside its dead zone aims nothing and does not fire", () => {
    const c = top();
    c.touchAimStick(0.05, 0, true);
    expect(c.read().buttons & Button.Attack).toBe(0);
  });
  it("clamps combined movement from several devices", () => {
    const c = top();
    c.keyDown("KeyD");
    c.touchStick(1, 0);
    expect(c.read().moveX).toBe(1);
  });
});

describe("relevant buttons", () => {
  it("side fixture: jump, attack, secondary, interact; dash once earned", () => {
    const spec = FIXTURES.side_emberwake!;
    const player = { weapons: { primary: "watch_blade", secondary: "ember_shot", special: "" }, abilities: ["wall_jump"], quickItem: "" };
    const bits = relevantButtons(spec, player);
    expect(bits & Button.Jump).toBeTruthy();
    expect(bits & Button.Secondary).toBeTruthy();
    expect(bits & Button.Dash).toBe(0);
    expect(bits & Button.Special).toBe(0);
    expect(relevantButtons(spec, { ...player, abilities: ["dash"], quickItem: "warm_tea" }) & (Button.Dash | Button.Item)).toBe(Button.Dash | Button.Item);
  });
  it("top fixture has no jump", () => {
    const spec = FIXTURES.top_lanternfox!;
    const bits = relevantButtons(spec, { weapons: { primary: "lantern_swing", secondary: "", special: "" }, abilities: ["dash"], quickItem: "" });
    expect(bits & Button.Jump).toBe(0);
    expect(bits & Button.Dash).toBeTruthy();
  });
  it("passive weapons need no attack button", () => {
    const spec = { ...FIXTURES.top_lanternfox!, weapons: [{ ...FIXTURES.top_lanternfox!.weapons[0]!, id: "orb", kind: "orbit" as const }] };
    expect(relevantButtons(spec, { weapons: { primary: "orb", secondary: "", special: "" }, abilities: [], quickItem: "" }) & Button.Attack).toBe(0);
  });
});
