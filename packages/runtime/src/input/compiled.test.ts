/**
 * Compiling the defaults of each kind gives the static tables every game used before
 * (bindings.ts, openBindings.ts), field by field: a game without `spec.controls` and a
 * player without changes get exactly the input of before.
 */
import { describe, expect, it } from "vitest";
import { Button, resolveControls } from "@gen/spec";
import { compileBindings, defaultBindings } from "./compiled";
import { KEY_BACK, KEY_BUTTONS, KEY_CONFIRM, KEY_MOVE, KEY_PAUSE, MOUSE_BUTTONS, Pad, isGameKey, padButtons } from "./bindings";
import {
  OPEN_KEY_BUTTONS, OPEN_KEY_INTENTS, OPEN_KEY_TURN, OPEN_MOUSE_BUTTONS, OPEN_PAD_BUTTONS, OPEN_PAD_INTENTS,
} from "./openBindings";

/** The non-zero entries of a key table: `KeyQ: 0` in the open table means "owned, no button". */
const nonZero = (t: Readonly<Record<string, number>>) => Object.fromEntries(Object.entries(t).filter(([, v]) => v !== 0));
const sortPairs = <T>(xs: ReadonlyArray<readonly [number, T]>) => xs.map(([i, v]) => `${i}:${String(v)}`).sort();

/** Every key code the legacy tables mention. */
const LEGACY_CODES = new Set([
  ...Object.keys(KEY_BUTTONS), ...Object.keys(KEY_MOVE), ...KEY_PAUSE, ...KEY_CONFIRM, ...KEY_BACK,
  ...Object.keys(OPEN_KEY_BUTTONS), ...Object.keys(OPEN_KEY_INTENTS), ...Object.keys(OPEN_KEY_TURN), "KeyH", "KeyP", "KeyZ", "Tab",
]);

describe("compiled defaults equal the legacy tables", () => {
  for (const view of ["side", "top"] as const) {
    it(`classic ${view} view`, () => {
      const c = compileBindings(resolveControls(view));
      expect(c.profile).toBe("classic");
      expect(c.keyButtons).toEqual(KEY_BUTTONS);
      expect(c.keyMove).toEqual(KEY_MOVE);
      expect(c.pauseKeys).toEqual(KEY_PAUSE);
      expect(c.confirmKeys).toEqual(KEY_CONFIRM);
      expect(c.backKeys).toEqual(KEY_BACK);
      expect(c.mouseButtons).toEqual(MOUSE_BUTTONS);
      expect(sortPairs(c.padButtons)).toEqual(sortPairs(padButtons(view)));
      expect(c.keyIntents).toEqual({});
      expect(c.keyTurn).toEqual({});
      expect(c.padIntents).toEqual([]);
      expect([...c.keyJump]).toEqual([]);
      expect([...c.padJump]).toEqual([]);
      expect(c.padOptions).toEqual([]);
      expect(c.padSneak).toEqual([]);
      expect(c.padView).toEqual([]);
      for (const code of LEGACY_CODES) expect(c.ownedKeys.has(code), code).toBe(isGameKey(code));
    });
  }

  it("the top view keeps Space as Jump on the keyboard and no jump on a pad", () => {
    const c = defaultBindings("top");
    expect(c.keyButtons.Space).toBe(Button.Jump);
    expect(c.padButtons.some(([, bit]) => bit === Button.Jump)).toBe(false);
    expect(c.padButtons).toContainEqual([Pad.A, Button.Interact]);
  });

  it("open worlds", () => {
    const c = compileBindings(resolveControls("open"));
    expect(c.profile).toBe("open");
    // Same buttons; KeyQ is owned (Sneak) and gives no button, as `KeyQ: 0` did.
    expect(c.keyButtons).toEqual(nonZero(OPEN_KEY_BUTTONS));
    expect(OPEN_KEY_BUTTONS.KeyQ).toBe(0);
    expect(c.keyButtons.KeyQ).toBeUndefined();
    expect(c.ownedKeys.has("KeyQ")).toBe(true);
    expect(c.keyMove).toEqual(KEY_MOVE);
    expect(c.pauseKeys).toEqual(KEY_PAUSE);
    expect(c.confirmKeys).toEqual(KEY_CONFIRM);
    expect(c.backKeys).toEqual(KEY_BACK);
    expect(c.mouseButtons).toEqual(OPEN_MOUSE_BUTTONS);
    expect(c.keyIntents).toEqual(OPEN_KEY_INTENTS);
    expect(c.keyTurn).toEqual(OPEN_KEY_TURN);
    expect(sortPairs(c.padButtons)).toEqual(sortPairs(OPEN_PAD_BUTTONS));
    expect(sortPairs(c.padIntents)).toEqual(sortPairs(OPEN_PAD_INTENTS));
    // The rules core.ts applied to Space, B, X, Y and the stick clicks.
    expect([...c.keyJump]).toEqual(["Space"]);
    expect([...c.padJump]).toEqual([Pad.B]);
    expect(c.padOptions).toEqual([{ index: Pad.X, n: 1, bit: Button.Attack }, { index: Pad.Y, n: 2, bit: Button.Special }]);
    expect(c.padSneak).toEqual([Pad.LS]);
    expect(c.padView).toEqual([Pad.RS]);
    // Owned keys: what isGameKey owned plus the open tables (core.ts isOurKey before).
    const legacyOwned = (code: string) => isGameKey(code) || code in OPEN_KEY_BUTTONS || code in OPEN_KEY_INTENTS || code in OPEN_KEY_TURN;
    for (const code of LEGACY_CODES) expect(c.ownedKeys.has(code), code).toBe(legacyOwned(code));
    for (const code of c.ownedKeys) expect(legacyOwned(code), code).toBe(true);
  });
});

describe("the situation maps at the defaults give the buttons of before (design review 15)", () => {
  // Before the split one table served every situation; in a vehicle the pad's triggers were
  // left out (`driveButtons`), the right stick click was the horn, and no key or pad button
  // jumped (Space and B stayed Dash, the handbrake).
  const legacyVehiclePad = [...OPEN_PAD_BUTTONS.filter(([i]) => i !== Pad.LT && i !== Pad.RT), [Pad.RS, Button.Jump] as const];

  it("on foot is the one table", () => {
    const c = defaultBindings("open");
    expect(c.situations.foot.keyButtons).toEqual(c.keyButtons);
    expect(c.situations.foot.padButtons).toEqual(c.padButtons);
    expect(c.situations.foot.mouseButtons).toEqual(OPEN_MOUSE_BUTTONS);
  });

  it("in a vehicle: the same keys and mouse buttons, Space the handbrake, G the horn, RS the horn, X fires, no triggers", () => {
    const v = defaultBindings("open").situations.vehicle;
    expect(v.keyButtons).toEqual(nonZero(OPEN_KEY_BUTTONS));
    expect(v.keyButtons.Space).toBe(Button.Dash);
    expect(v.keyButtons.ShiftLeft).toBe(Button.Dash);
    expect(v.keyButtons.KeyG).toBe(Button.Jump);
    expect(v.keyButtons.KeyE).toBe(Button.Interact);
    expect(v.keyButtons.KeyJ).toBe(Button.Attack);
    expect([...v.keyJump]).toEqual([]);
    expect(v.mouseButtons).toEqual(OPEN_MOUSE_BUTTONS);
    expect(sortPairs(v.padButtons)).toEqual(sortPairs(legacyVehiclePad));
    expect(v.padButtons).toContainEqual([Pad.X, Button.Attack]);
    expect(v.padButtons).toContainEqual([Pad.RS, Button.Jump]);
    expect(v.padButtons).toContainEqual([Pad.B, Button.Dash]);
    expect(v.padButtons).toContainEqual([Pad.A, Button.Interact]);
    expect(v.padButtons.some(([i]) => i === Pad.LT || i === Pad.RT)).toBe(false);
    expect([...v.padJump]).toEqual([]);
  });

  it("in build mode: exactly the foot map (Place and Mine sit on Attack's and Second weapon's inputs)", () => {
    const c = defaultBindings("open");
    const b = c.situations.build;
    expect(b.keyButtons).toEqual(c.keyButtons);
    expect([...b.keyJump]).toEqual(["Space"]);
    expect(b.mouseButtons).toEqual(OPEN_MOUSE_BUTTONS);
    expect(sortPairs(b.padButtons)).toEqual(sortPairs(OPEN_PAD_BUTTONS));
    expect([...b.padJump]).toEqual([Pad.B]);
    expect(b.padOptions).toEqual(c.padOptions);
  });

  it("side and top view games have one map", () => {
    for (const kind of ["side", "top"] as const) {
      const c = defaultBindings(kind);
      expect(c.situations.vehicle).toBe(c.situations.foot);
      expect(c.situations.build).toBe(c.situations.foot);
    }
  });

  it("rebinding a vehicle or build row moves only that situation's button", () => {
    const c = compileBindings(resolveControls("open", {
      keyboard: { exit: ["KeyO"], handbrake: ["KeyN"], horn: ["KeyH"], help: [], place: ["KeyU"], mine: ["KeyP"], pause: [], option2: [] },
      gamepad: { horn: ["LB"], prev: [], exit: ["Up"], craft: [] },
    }));
    const { foot, vehicle, build } = c.situations;
    expect(foot.keyButtons.KeyE).toBe(Button.Interact);
    expect(vehicle.keyButtons.KeyE).toBeUndefined();
    expect(vehicle.keyButtons.KeyO).toBe(Button.Interact);
    expect(vehicle.keyButtons.KeyN).toBe(Button.Dash);
    expect(vehicle.keyButtons.Space).toBeUndefined();
    expect(vehicle.keyButtons.KeyH).toBe(Button.Jump);
    expect(vehicle.keyButtons.KeyG).toBeUndefined();
    expect(build.keyButtons.KeyU).toBe(Button.Attack);
    expect(build.keyButtons.KeyJ).toBeUndefined();
    expect(build.keyButtons.KeyP).toBe(Button.Secondary);
    expect(foot.keyButtons.KeyJ).toBe(Button.Attack);
    expect(build.mouseButtons).toEqual({ 1: Button.Special });
    expect(foot.mouseButtons).toEqual(OPEN_MOUSE_BUTTONS);
    expect(vehicle.padButtons).toContainEqual([Pad.LB, Button.Jump]);
    expect(vehicle.padButtons.some(([i]) => i === Pad.RS)).toBe(false);
    expect(vehicle.padButtons).toContainEqual([Pad.Up, Button.Interact]);
    expect(vehicle.padButtons.some(([i]) => i === Pad.A)).toBe(false);
    for (const k of ["KeyO", "KeyN", "KeyH", "KeyU", "KeyP"]) expect(c.ownedKeys.has(k), k).toBe(true);
  });
});

describe("compiling changed bindings", () => {
  it("moves a key, keeps the fixed keys, and confirm follows interact and attack", () => {
    const c = compileBindings(resolveControls("side", { keyboard: { jump: ["KeyZ"], interact: ["KeyO"], attack: ["Mouse0", "KeyN"] } }));
    expect(c.keyButtons.KeyZ).toBe(Button.Jump);
    expect(c.keyButtons.Space).toBeUndefined();
    expect(c.confirmKeys).toEqual(new Set(["Enter", "NumpadEnter", "Space", "KeyO", "KeyN"]));
    expect(c.pauseKeys.has("Escape")).toBe(true);
    expect(c.ownedKeys.has("Space")).toBe(true); // still confirms in menus
  });

  it("a key bound only to Jump in an open world is Jump always; one shared with Dash is Dash", () => {
    const c = compileBindings(resolveControls("open", { keyboard: { jump: ["KeyN", "KeyG"], dash: ["ShiftLeft", "KeyG"] } }));
    expect(c.keyButtons.KeyN).toBe(Button.Jump);
    expect(c.keyButtons.KeyG).toBe(Button.Dash);
    expect(c.keyButtons.Space).toBeUndefined();
    expect([...c.keyJump]).toEqual(["KeyG"]);
  });

  it("a pad option on its own button is a plain intent; on Attack's button it gives up Attack", () => {
    const c = compileBindings(resolveControls("open", { gamepad: { option: ["RS"], view: [] } }));
    expect(c.padOptions).toEqual([{ index: Pad.RS, n: 1, bit: 0 }, { index: Pad.Y, n: 2, bit: Button.Special }]);
    expect(c.padView).toEqual([]);
  });
});
