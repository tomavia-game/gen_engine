/**
 * Bindings the creator or the player changed (docs/feedback/streams/d-controls.md): the new
 * key works and the old one does not, the shared keys follow the data, a rebinding screen
 * can capture a press, and every label names what is bound.
 */
import { afterEach, describe, expect, it } from "vitest";
import { Button, presetControls, resolveControls } from "@gen/spec";
import { InputCore } from "./core";
import { readPads, type PadLike } from "./gamepad";
import { Pad, bindingLabel } from "./bindings";
import { OPEN_CONTROL_TOKENS, controlLabel, openBindingLabel, setLookLabels, type OpenAction } from "./openBindings";
import { boundLabels, helpKeys, setBindingsInForce, wheelInputs } from "./inForce";
import { CONTROL_TOKENS, plainText } from "../ui/tokens";

function pad(pressed: number[] = []): PadLike {
  return { connected: true, mapping: "standard", axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: pressed.includes(i), value: pressed.includes(i) ? 1 : 0 })) };
}
const side = () => new InputCore({ view: "side", twinStick: false });
const open = () => new InputCore({ view: "top", twinStick: false, profile: "open" });

afterEach(() => {
  setBindingsInForce(null);
  setLookLabels(false);
});

describe("a rebound key works and the old one does not", () => {
  it("side view: Jump moved to Z", () => {
    const c = side();
    c.setBindings(resolveControls("side", { keyboard: { jump: ["KeyZ"] } }));
    expect(c.keyDown("KeyZ")).toBe(true);
    expect(c.read().buttons & Button.Jump).toBeTruthy();
    c.keyUp("KeyZ");
    c.keyDown("Space");
    expect(c.read().buttons & Button.Jump).toBe(0);
    // Space still confirms in menus (fixed).
    const nav: string[] = [];
    c.onNav((n) => nav.push(n));
    c.setMode("menu");
    c.keyDown("KeyZ");
    c.keyUp("KeyZ");
    expect(nav).toEqual([]);
    c.keyUp("Space");
    c.keyDown("Space");
    expect(nav).toEqual(["confirm"]);
  });

  it("open world: Talk and use moved to O; E no longer talks on foot", () => {
    const c = open();
    c.setBindings(resolveControls("open", { keyboard: { interact: ["KeyO"] } }));
    c.keyDown("KeyO");
    expect(c.read().buttons & Button.Interact).toBeTruthy();
    c.keyUp("KeyO");
    // Design review 15: E is still the game's key (Get out has a row of its own now), but on foot it gives nothing.
    expect(c.keyDown("KeyE")).toBe(true);
    expect(c.read().buttons & Button.Interact).toBe(0);
  });

  it("bindings of another kind wait for their profile: an open world's apply once the profile is open", () => {
    const c = new InputCore({ view: "top", twinStick: false });
    c.setBindings(resolveControls("open", { keyboard: { interact: ["KeyO"] } }));
    expect(c.keyDown("KeyO")).toBe(false);
    c.setProfile("open");
    c.keyDown("KeyO");
    expect(c.read().buttons & Button.Interact).toBeTruthy();
  });

  it("a pad rebinding: Jump on RB and Second weapon on A, whichever table readPads was given", () => {
    const c = side();
    c.setBindings(resolveControls("side", { gamepad: { jump: ["RB"], secondary: ["A"] } }));
    c.padUpdate(readPads([pad([Pad.RB])], "side", c.bindings), 0);
    let f = c.read();
    expect(f.buttons & Button.Jump).toBeTruthy();
    expect(f.buttons & Button.Secondary).toBe(0);
    c.padUpdate(readPads([pad([])], "side"), 16);
    c.padUpdate(readPads([pad([Pad.A])], "side"), 32);
    f = c.read();
    expect(f.buttons & Button.Secondary).toBeTruthy();
    expect(f.buttons & Button.Jump).toBe(0);
  });

  it("the key shared by Jump and Dash follows the bindings: N is Dash, and Jump while a climb is offered", () => {
    const c = open();
    c.setBindings(resolveControls("open", { keyboard: { jump: ["KeyG", "KeyN"], dash: ["ShiftLeft", "ShiftRight", "KeyN"] } }));
    c.keyDown("KeyN");
    let f = c.read();
    expect(f.buttons & Button.Dash).toBeTruthy();
    expect(f.buttons & Button.Jump).toBe(0);
    c.keyUp("KeyN");
    c.setPromptContext({ jump: true, padOptions: 0 });
    c.keyDown("KeyN");
    f = c.read();
    expect(f.buttons & Button.Jump).toBeTruthy();
    expect(f.buttons & Button.Dash).toBe(0);
    c.keyUp("KeyN");
    // Space no longer dashes or jumps.
    c.keyDown("Space");
    expect(c.read().buttons & (Button.Jump | Button.Dash)).toBe(0);
  });

  it("the pad button shared by Jump and Dash, moved from B to LB", () => {
    const c = open();
    c.setBindings(resolveControls("open", { gamepad: { jump: ["LB"], dash: ["LB"], prev: [] } }));
    c.padUpdate(readPads([pad([Pad.LB])], "top", c.bindings), 0);
    expect(c.read().buttons & Button.Dash).toBeTruthy();
    c.setPromptContext({ jump: true, padOptions: 0 });
    c.padUpdate(readPads([pad([Pad.LB])], "top", c.bindings), 16);
    const f = c.read();
    expect(f.buttons & Button.Jump).toBeTruthy();
    expect(f.buttons & Button.Dash).toBe(0);
    c.padUpdate(readPads([pad([])], "top", c.bindings), 32);
    c.padUpdate(readPads([pad([Pad.B])], "top", c.bindings), 48);
    expect(c.read().buttons & (Button.Jump | Button.Dash)).toBe(0);
  });

  it("the prompt's second choice moved to its own pad button leaves X a pure Attack", () => {
    const c = open();
    c.setBindings(resolveControls("open", { gamepad: { option: ["RS"], view: [] } }));
    c.setPromptContext({ jump: false, padOptions: 2 });
    c.padUpdate(readPads([pad([Pad.X])], "top", c.bindings), 0);
    expect(c.read().buttons & Button.Attack).toBeTruthy();
    expect(c.takeIntent()).toBeNull();
    c.padUpdate(readPads([pad([Pad.RS])], "top", c.bindings), 16);
    expect(c.takeIntent()).toBe("option:1");
  });

  it("open-world menu keys and camera keys follow the bindings", () => {
    const c = open();
    c.setBindings(resolveControls("open", { keyboard: { map: ["KeyN"], camera_left: ["Comma"], camera_right: ["Period"] } }));
    c.keyDown("KeyN");
    expect(c.takeIntent()).toBe("map");
    c.keyDown("KeyM");
    expect(c.takeIntent()).toBeNull();
    c.keyDown("Comma");
    expect(c.controls().turnKeys).toBe(-1);
    c.keyDown("Digit2");
    expect(c.takeIntent()).toBe("select:1");
  });

  it("null goes back to the defaults", () => {
    const c = side();
    c.setBindings(resolveControls("side", { keyboard: { jump: ["KeyZ"] } }));
    c.setBindings(null);
    c.keyDown("Space");
    expect(c.read().buttons & Button.Jump).toBeTruthy();
  });
});

describe("capture", () => {
  it("hands the next key to the rebinding screen and nothing else", () => {
    const c = side();
    const nav: string[] = [];
    c.onNav((n) => nav.push(n));
    c.setMode("menu");
    const got: (string | null)[] = [];
    c.capture("keyboard", (i) => got.push(i));
    expect(c.capturing).toBe("keyboard");
    expect(c.keyDown("Enter")).toBe(true);
    expect(got).toEqual(["Enter"]);
    expect(nav).toEqual([]);
    expect(c.capturing).toBeNull();
    // The next press is the menu's again.
    c.keyUp("Enter");
    c.keyDown("Enter");
    expect(nav).toEqual(["confirm"]);
  });

  it("takes a mouse button, and Escape cancels without pausing", () => {
    const c = open();
    const got: (string | null)[] = [];
    c.capture("keyboard", (i) => got.push(i));
    c.mouseButton(2, true, 5000);
    c.mouseButton(2, false, 5010);
    c.capture("keyboard", (i) => got.push(i));
    c.keyDown("Escape");
    expect(got).toEqual(["Mouse2", null]);
    expect(c.consumePause()).toBe(false);
    expect(c.read().buttons & Button.Secondary).toBe(0);
  });

  it("takes a fresh pad button, ignores one already held, and Start cancels", () => {
    const c = side();
    c.padUpdate(readPads([pad([Pad.A])], "side"), 0);
    const nav: string[] = [];
    c.onNav((n) => nav.push(n));
    c.setMode("menu");
    const got: (string | null)[] = [];
    c.capture("gamepad", (i) => got.push(i));
    c.padUpdate(readPads([pad([Pad.A])], "side"), 16);
    expect(got).toEqual([]);
    c.padUpdate(readPads([pad([Pad.A, Pad.RB])], "side"), 32);
    expect(got).toEqual(["RB"]);
    c.capture("gamepad", (i) => got.push(i));
    c.padUpdate(readPads([pad([Pad.Start])], "side"), 48);
    expect(got).toEqual(["RB", null]);
    expect(nav).toEqual([]);
    expect(c.consumePause()).toBe(false);
  });

  it("the returned function cancels without calling back", () => {
    const c = side();
    const got: (string | null)[] = [];
    const cancel = c.capture("keyboard", (i) => got.push(i));
    cancel();
    c.keyDown("KeyZ");
    expect(got).toEqual([]);
  });
});

describe("labels follow the bindings in force", () => {
  const devices = ["keyboard", "gamepad", "touch"] as const;
  const classic = [...CONTROL_TOKENS, "pause", "confirm", "back", "aim"] as const;
  const opens = [...OPEN_CONTROL_TOKENS, "select", "target"] as OpenAction[];

  /** Every label of every action on every device, for comparing whole sets. */
  function all(view: "side" | "top", profile: "classic" | "open"): string {
    const out: string[] = [];
    for (const d of devices) {
      for (const a of classic) out.push(`${d}:${a}=${controlLabel(a, d, view, profile).join("|")}`);
      if (profile === "open") for (const a of opens) out.push(`${d}:${a}=${controlLabel(a, d, view, profile).join("|")}`);
    }
    return out.join("\n");
  }

  it("are exactly those of before at the defaults, for every kind", () => {
    const before = { side: all("side", "classic"), top: all("top", "classic"), open: all("top", "open") };
    for (const kind of ["side", "top", "open"] as const) {
      setBindingsInForce(resolveControls(kind));
      expect(all("side", "classic")).toBe(before.side);
      expect(all("top", "classic")).toBe(before.top);
      expect(all("top", "open")).toBe(before.open);
    }
    setLookLabels(true);
    const look = all("top", "open");
    setBindingsInForce(resolveControls("open"));
    expect(all("top", "open")).toBe(look);
  });

  it("classic: a rebound jump reads Z in glyphs and tokens; the rest are unchanged", () => {
    const attack = bindingLabel("attack", "keyboard", "side");
    setBindingsInForce(resolveControls("side", { keyboard: { jump: ["KeyZ"] }, gamepad: { jump: ["RB"], secondary: ["A"] } }));
    expect(controlLabel("jump", "keyboard", "side", "classic")).toEqual(["Z"]);
    expect(plainText("Press {jump} to leap.", "keyboard", "side")).toBe("Press Z to leap.");
    expect(controlLabel("jump", "gamepad", "side", "classic")).toEqual(["RB"]);
    expect(controlLabel("secondary", "gamepad", "side", "classic")).toEqual(["A"]);
    expect(bindingLabel("attack", "keyboard", "side")).toEqual(attack);
    // Another kind's labels are not touched.
    expect(controlLabel("jump", "keyboard", "top", "open")).toEqual(["Space", "G"]);
  });

  it("move reads the four keys of a layout", () => {
    setBindingsInForce(resolveControls("side", presetControls("left_handed", "side")));
    expect(controlLabel("move", "keyboard", "side", "classic")).toEqual(["I J K L"]);
    setBindingsInForce(resolveControls("side", presetControls("arrows", "side")));
    expect(controlLabel("move", "keyboard", "side", "classic")).toEqual(["Arrows"]);
  });

  it("open world: derived rows follow the action they follow; the vehicle and build rows keep their own", () => {
    setBindingsInForce(resolveControls("open", {
      keyboard: {
        interact: ["KeyO"], move_up: ["KeyI"], move_down: ["KeyK"], move_left: ["KeyJ"], move_right: ["KeyL"],
        attack: ["KeyF", "Mouse0"], secondary: ["KeyD", "Mouse2"], special: ["KeyS", "Mouse1"], item: ["Semicolon"],
        jump: ["KeyN", "Space"], next: ["KeyB"], build: ["KeyV"], camera_left: ["Comma"], camera_right: ["Period"],
      },
      gamepad: { interact: ["Y"], special: ["A"], option2: ["A"] },
    }));
    const k = (a: Parameters<typeof controlLabel>[0]) => controlLabel(a, "keyboard", "top", "open");
    expect(k("interact")).toEqual(["O"]);
    // Design review 15: Get out, Place, Mine and the horn have rows of their own and stay on their keys.
    expect(k("exit")).toEqual(["E"]);
    expect(k("move")).toEqual(["I J K L"]);
    expect(k("steer")).toEqual(["J L"]);
    expect(k("accelerate")).toEqual(["I"]);
    expect(k("brake")).toEqual(["K"]);
    expect(k("place")).toEqual(["LMB", "J"]);
    expect(k("mine")).toEqual(["RMB", "K"]);
    expect(k("jump")).toEqual(["N", "Space"]);
    expect(k("horn")).toEqual(["G"]);
    // Dash and the handbrake did not change.
    expect(k("dash")).toEqual(["Shift", "Space"]);
    expect(k("handbrake")).toEqual(["Shift", "Space"]);
    expect(k("next")).toEqual(["Wheel", "B"]);
    expect(k("wheel")).toEqual(["Hold B"]);
    expect(k("build")).toEqual(["V"]);
    expect(k("camera")).toEqual([", ."]);
    setLookLabels(true);
    expect(k("camera")).toEqual(["Mouse", ", ."]);
    expect(k("pause")).toEqual(["Esc"]);
    expect(k("select")).toEqual(["1-9"]);
    expect(plainText("Press {exit} to get out.", "keyboard", "top", undefined, "open")).toBe("Press E to get out.");
    const p = (a: Parameters<typeof controlLabel>[0]) => controlLabel(a, "gamepad", "top", "open");
    expect(p("interact")).toEqual(["Y"]);
    expect(p("exit")).toEqual(["A"]);
    expect(p("special")).toEqual(["A"]);
    expect(p("option2")).toEqual(["A"]);
    // Fixed on a pad: the pedals and the map. The horn is RS until it is rebound.
    expect(p("accelerate")).toEqual(["RT"]);
    expect(p("horn")).toEqual(["RS"]);
    expect(p("map")).toEqual(["Back"]);
    // Touch keeps its button names.
    expect(openBindingLabel("exit", "touch")).toEqual(["Get out"]);
  });

  it("an action left without a key says so", () => {
    setBindingsInForce(resolveControls("open", { keyboard: { view: [] }, gamepad: { view: [] } }));
    expect(controlLabel("view", "keyboard", "top", "open")).toEqual(["No key"]);
    expect(controlLabel("view", "gamepad", "top", "open")).toEqual(["No button"]);
  });

  it("the pad's bag button follows the crafting button while the bag has none", () => {
    setBindingsInForce(resolveControls("open", { gamepad: { craft: ["Right"], build: ["Up"] } }));
    expect(controlLabel("inventory", "gamepad", "top", "open")).toEqual(["D-Right"]);
    expect(controlLabel("build", "gamepad", "top", "open")).toEqual(["D-Up"]);
  });

  it("What now? and the weapon wheel follow the help and next bindings", () => {
    expect(helpKeys("side")).toEqual(new Set(["KeyH", "Tab"]));
    expect(boundLabels("help", "keyboard", "side")).toBeNull();
    expect(wheelInputs()).toEqual({ keys: new Set(["KeyV"]), pad: ["RB"] });
    setBindingsInForce(resolveControls("side", { keyboard: { help: ["KeyO"] } }));
    expect(helpKeys("side")).toEqual(new Set(["KeyO", "Tab"]));
    expect(boundLabels("help", "keyboard", "side")).toEqual(["O", "Tab"]);
    setBindingsInForce(resolveControls("side", { keyboard: { help: [] } }));
    expect(boundLabels("help", "keyboard", "side")).toEqual(["Tab"]);
    setBindingsInForce(resolveControls("open", { keyboard: { next: ["KeyN"] }, gamepad: { next: ["LB"], prev: ["RB"] } }));
    expect(wheelInputs()).toEqual({ keys: new Set(["KeyN"]), pad: ["LB"] });
    expect(controlLabel("wheel", "gamepad", "top", "open")).toEqual(["Hold LB"]);
  });
});
