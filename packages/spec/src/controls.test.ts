import { describe, expect, it } from "vitest";
import {
  CONTROL_ACTIONS, CONTROL_DEFAULTS, CONTROL_PRESETS, ControlsSpec, applyPreset, assignInput, boundActions, changedActions, clearInput,
  controlAction, controlActions, controlIssues, controlKind, controlKindOfAnswers, controlsEmpty, controlsSummary, fitControls, inputLabel, inputLabels, matchingPreset,
  mayHoldTogether, mergeControls, presetControls, reservedInput, resolveControls, setBinding, shareContext, sparseControls, validInput,
  type ControlDevice, type ControlKind,
} from "./controls";
import { FIXTURES } from "./fixtures";
import { parseSpec } from "./spec";

const KINDS: ControlKind[] = ["side", "top", "open"];
const DEVICES: ControlDevice[] = ["keyboard", "gamepad"];

describe("the action table", () => {
  it("has unique ids, and every derived row follows a real action of the same kinds", () => {
    const ids = CONTROL_ACTIONS.map((a) => a.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const a of CONTROL_ACTIONS) {
      if (!a.follows) continue;
      const f = CONTROL_ACTIONS.find((x) => x.id === a.follows)!;
      expect(f, a.id).toBeTruthy();
      expect(f.follows).toBeUndefined();
      for (const k of a.kinds) expect(f.kinds).toContain(k);
      expect(a.rebind).toEqual([]);
    }
  });

  it("gives every kind defaults for exactly its own actions, valid and free of issues", () => {
    for (const kind of KINDS) {
      const own = new Set(controlActions(kind).filter((a) => !a.follows).map((a) => a.id));
      for (const device of DEVICES) {
        for (const [id, inputs] of Object.entries(CONTROL_DEFAULTS[kind][device])) {
          expect(own.has(id), `${kind} ${device} ${id}`).toBe(true);
          for (const i of inputs) expect(validInput(device, i), `${kind} ${device} ${id} ${i}`).toBe(true);
        }
      }
      // Every keyboard-rebindable action of the kind has a keyboard default entry.
      for (const a of controlActions(kind)) if (a.rebind.includes("keyboard")) expect(a.id in CONTROL_DEFAULTS[kind].keyboard, `${kind} ${a.id}`).toBe(true);
      expect(controlIssues(kind, {})).toEqual([]);
      expect(controlIssues(kind, undefined)).toEqual([]);
    }
  });

  it("keeps the bindings every game has had", () => {
    expect(CONTROL_DEFAULTS.side.keyboard.jump).toEqual(["Space"]);
    expect(CONTROL_DEFAULTS.side.gamepad.interact).toEqual(["LT"]);
    expect(CONTROL_DEFAULTS.top.gamepad.interact).toEqual(["A"]);
    expect(CONTROL_DEFAULTS.open.keyboard.dash).toEqual(["ShiftLeft", "ShiftRight", "Space"]);
    expect(CONTROL_DEFAULTS.open.keyboard.jump).toEqual(["KeyG", "Space"]);
    expect(CONTROL_DEFAULTS.open.gamepad.secondary).toEqual(["LT"]);
  });

  it("names the kind of a game", () => {
    expect(controlKind(FIXTURES.side_emberwake)).toBe("side");
    expect(controlKind(FIXTURES.top_lanternfox)).toBe("top");
    expect(controlKind(FIXTURES.open_saltmarrow)).toBe("open");
  });
});

describe("resolving", () => {
  it("is the defaults with nothing set, and layers win action by action", () => {
    const base = resolveControls("side");
    expect(base.keyboard).toEqual(CONTROL_DEFAULTS.side.keyboard);
    expect(base.touch).toEqual({ stick: "left", size: "medium" });
    const r = resolveControls("side", { keyboard: { jump: ["KeyZ"] }, touch: { size: "large" } }, { keyboard: { jump: ["KeyX"], interact: ["KeyR"] }, touch: { stick: "right" } });
    expect(r.keyboard.jump).toEqual(["KeyX"]);
    expect(r.keyboard.interact).toEqual(["KeyR"]);
    expect(r.keyboard.attack).toEqual(["KeyJ", "Mouse0"]);
    expect(r.touch).toEqual({ stick: "right", size: "large" });
  });

  it("ignores entries the kind does not bind, and never shares arrays with the table", () => {
    const r = resolveControls("side", { keyboard: { map: ["KeyM"], nonsense: ["KeyN"] } });
    expect("map" in r.keyboard).toBe(false);
    r.keyboard.jump!.push("KeyZ");
    expect(CONTROL_DEFAULTS.side.keyboard.jump).toEqual(["Space"]);
  });

  it("keeps only what differs from the defaults", () => {
    expect(sparseControls("side", { keyboard: { jump: ["Space"], attack: ["KeyZ"], map: ["KeyM"] }, touch: { stick: "left", size: "large" } }))
      .toEqual({ keyboard: { attack: ["KeyZ"] }, touch: { size: "large" } });
    expect(controlsEmpty(sparseControls("top", { keyboard: { jump: ["Space"] } }))).toBe(true);
    expect(changedActions("side", "keyboard", { keyboard: { attack: ["KeyZ"] } })).toEqual(["attack"]);
    expect(mergeControls({ keyboard: { a: ["KeyA"] } }, null, { keyboard: { b: ["KeyB"] } })).toEqual({ keyboard: { a: ["KeyA"], b: ["KeyB"] } });
  });
});

describe("issues", () => {
  const codes = (kind: ControlKind, c: ControlsSpec) => controlIssues(kind, c).map((i) => i.code);

  it("refuses two actions on one key, with a sentence that names both", () => {
    const issues = controlIssues("side", { keyboard: { jump: ["KeyE"] } });
    expect(issues).toHaveLength(1);
    expect(issues[0]).toMatchObject({ code: "conflict", device: "keyboard", input: "KeyE" });
    expect(issues[0]!.message).toBe("Jump and Talk and use are both on E.");
  });

  it("refuses a needed action left without a key, and allows an optional one", () => {
    expect(codes("side", { keyboard: { jump: [] } })).toEqual(["unbound"]);
    expect(codes("top", { keyboard: { jump: [] } })).toEqual([]);
    expect(codes("open", { keyboard: { inventory: [] } })).toEqual([]);
    expect(codes("side", { keyboard: { pause: [] } })).toEqual([]);
  });

  it("refuses unknown actions, unknown inputs, reserved inputs and fixed actions", () => {
    expect(codes("side", { keyboard: { map: ["KeyM"] } })).toEqual(["unknown_action"]);
    expect(codes("open", { keyboard: { accelerate: ["KeyW"] } })).toEqual(["unknown_action"]);
    expect(codes("side", { keyboard: { jump: ["Escape"] } })).toEqual(["bad_input"]);
    expect(codes("side", { keyboard: { jump: ["ControlLeft"] } })).toEqual(["bad_input"]);
    expect(codes("open", { keyboard: { jump: ["Digit1"] } })).toEqual(["reserved"]);
    expect(codes("side", { keyboard: { item: ["Digit1"] } })).toEqual([]);
    expect(codes("side", { gamepad: { jump: ["Start"] } })).toEqual(["reserved"]);
    expect(codes("side", { gamepad: { item: ["Up"] } })).toEqual(["reserved"]);
    expect(codes("open", { gamepad: { item: ["RT"] } })).toContain("reserved");
    expect(codes("open", { gamepad: { map: ["RS"] } })).toEqual(["unknown_action"]);
    expect(codes("side", { keyboard: { move_up: ["Mouse0"] } })).toContain("bad_input");
    expect(codes("side", { keyboard: { jump: ["KeyZ", "KeyZ"] } })).toEqual(["duplicate"]);
  });

  it("lets the pairs the engine shares stay on one input, and only those", () => {
    expect(codes("open", {})).toEqual([]);
    expect(codes("open", { keyboard: { jump: ["Space"] } })).toEqual([]);
    expect(codes("open", { keyboard: { attack: ["KeyT", "Mouse0"] } })).toEqual(["conflict"]);
    // Place a block came along when it got a row of its own (design review 15); a set stored before keeps meaning the same.
    expect(codes("open", { gamepad: { option: ["Y"], option2: ["X"], attack: ["Y", "RT"], special: ["X"], place: ["Y", "RT"] } })).toEqual([]);
    expect(fitControls("open", { gamepad: { option: ["Y"], option2: ["X"], attack: ["Y", "RT"], special: ["X"] } }).gamepad?.place).toEqual(["Y", "RT"]);
    expect(codes("side", { keyboard: { dash: ["Space"] } })).toEqual(["conflict"]);
  });

  it("checks what a player ends up with on top of the game's own", () => {
    const game: ControlsSpec = { keyboard: { jump: ["KeyZ"] } };
    const player: ControlsSpec = { keyboard: { interact: ["KeyZ"] } };
    expect(controlIssues("side", player)).toEqual([]);
    expect(codes("side", mergeControls(game, player))).toEqual(["conflict"]);
  });
});

describe("fitting", () => {
  it("drops what a kind lacks and what clashes, and keeps the rest", () => {
    const sheet: ControlsSpec = { keyboard: { jump: ["KeyZ"], map: ["KeyN"], interact: ["KeyJ"] }, touch: { stick: "right" } };
    // Open world: all of it fits but interact on J, which is Attack's key.
    expect(fitControls("open", { keyboard: { jump: ["KeyN", "Space"], map: ["KeyO"] } })).toEqual({ keyboard: { jump: ["KeyN", "Space"], map: ["KeyO"] } });
    const fit = fitControls("side", sheet);
    expect(fit).toEqual({ keyboard: { jump: ["KeyZ"] }, touch: { stick: "right" } });
    expect(controlIssues("side", fit)).toEqual([]);
  });

  it("returns nothing for garbage and never throws", () => {
    expect(fitControls("side", null)).toEqual({});
    expect(fitControls("side", { keyboard: "wasd" } as unknown as ControlsSpec)).toEqual({});
    expect(fitControls("side", { keyboard: { jump: ["Escape"] } })).toEqual({});
    expect(fitControls("top", { gamepad: { interact: [] } })).toEqual({});
  });

  it("leaves every kind free of issues for any mix of presets", () => {
    for (const kind of KINDS) {
      for (const a of CONTROL_PRESETS) {
        for (const b of CONTROL_PRESETS) {
          const c = applyPreset(kind, applyPreset(kind, {}, a.id), b.id);
          expect(controlIssues(kind, c), `${kind} ${a.id} ${b.id}`).toEqual([]);
          expect(fitControls(kind, c)).toEqual(c);
        }
      }
    }
  });
});

describe("presets", () => {
  it("are recognised, and the defaults are the first of each device", () => {
    for (const kind of KINDS) {
      expect(matchingPreset(kind, "keyboard", {})).toBe("wasd");
      expect(matchingPreset(kind, "gamepad", {})).toBe("pad_standard");
      for (const p of CONTROL_PRESETS) expect(matchingPreset(kind, p.device, applyPreset(kind, {}, p.id)), `${kind} ${p.id}`).toBe(p.id);
      expect(matchingPreset(kind, "keyboard", { keyboard: { item: ["KeyZ"] } })).toBe(kind === "open" ? null : null);
    }
  });

  it("change what they say", () => {
    expect(resolveControls("side", presetControls("arrows", "side")).keyboard.move_up).toEqual(["ArrowUp"]);
    expect(resolveControls("open", presetControls("left_handed", "open")).keyboard.move_left).toEqual(["KeyJ"]);
    const swapped = resolveControls("side", presetControls("pad_swapped", "side")).gamepad;
    expect(swapped.jump).toEqual(["B"]);
    expect(swapped.dash).toEqual(["A"]);
    expect(swapped.attack).toEqual(["Y", "RT"]);
    // A preset for one device leaves the other and the touch options alone.
    const c = applyPreset("side", { gamepad: { jump: ["B"], dash: ["A"] }, touch: { size: "small" } }, "arrows");
    expect(c.gamepad).toEqual({ jump: ["B"], dash: ["A"] });
    expect(c.touch).toEqual({ size: "small" });
  });
});

describe("editing", () => {
  it("sets and clears", () => {
    const c = setBinding("side", {}, "keyboard", "jump", ["KeyZ"]);
    expect(c).toEqual({ keyboard: { jump: ["KeyZ"] } });
    expect(setBinding("side", c, "keyboard", "jump", ["Space"])).toEqual({});
    expect(clearInput("side", {}, "keyboard", "attack", "Mouse0")).toEqual({ keyboard: { attack: ["KeyJ"] } });
  });

  it("assigning a key another action holds swaps the two", () => {
    // Jump takes E; Talk and use gets Space, which Jump gave up.
    const c = assignInput("side", {}, "keyboard", "jump", 0, "KeyE");
    const r = resolveControls("side", c).keyboard;
    expect(r.jump).toEqual(["KeyE"]);
    expect(r.interact).toEqual(["Space"]);
    expect(controlIssues("side", c)).toEqual([]);
  });

  it("assigning a free key just replaces the slot, and a new slot appends", () => {
    expect(resolveControls("side", assignInput("side", {}, "keyboard", "attack", 0, "KeyZ")).keyboard.attack).toEqual(["KeyZ", "Mouse0"]);
    expect(resolveControls("side", assignInput("side", {}, "keyboard", "jump", 1, "KeyZ")).keyboard.jump).toEqual(["Space", "KeyZ"]);
    // Moving an action's own second key to the first slot does not duplicate it.
    expect(resolveControls("side", assignInput("side", {}, "keyboard", "attack", 0, "Mouse0")).keyboard.attack).toEqual(["Mouse0"]);
  });

  it("never leaves two actions on the input, whatever is assigned", () => {
    for (const kind of KINDS) {
      for (const device of DEVICES) {
        const actions = boundActions(kind, device).filter((a) => a.rebind.includes(device));
        const inputs = [...new Set(Object.values(CONTROL_DEFAULTS[kind][device]).flat())].filter((i) => !reservedInput(kind, device, i));
        for (const a of actions) {
          for (const input of inputs) {
            if (input.startsWith("Mouse") && a.type !== "button") continue;
            const c = assignInput(kind, {}, device, a.id, 0, input);
            const conflicts = controlIssues(kind, c).filter((i) => i.code === "conflict");
            expect(conflicts, `${kind} ${device} ${a.id} <- ${input}`).toEqual([]);
          }
        }
      }
    }
  });
});

describe("labels", () => {
  it("reads like a key cap", () => {
    expect(inputLabel("keyboard", "KeyW")).toBe("W");
    expect(inputLabel("keyboard", "Digit3")).toBe("3");
    expect(inputLabel("keyboard", "Mouse2")).toBe("RMB");
    expect(inputLabel("keyboard", "ArrowUp")).toBe("Up arrow");
    expect(inputLabel("gamepad", "Left")).toBe("D-Left");
    expect(inputLabel("gamepad", "RB")).toBe("RB");
    expect(inputLabels("keyboard", ["ShiftLeft", "ShiftRight", "Space"])).toEqual(["Shift", "Space"]);
    expect(inputLabels("keyboard", ["ShiftRight"])).toEqual(["Right Shift"]);
  });
});

describe("the spec field", () => {
  it("is absent from every fixture, parses when set and reads as absent when malformed", () => {
    for (const f of Object.values(FIXTURES)) expect("controls" in f).toBe(false);
    const withControls = parseSpec({ ...FIXTURES.side_emberwake, controls: { keyboard: { jump: ["KeyZ"] } } });
    expect(withControls.controls).toEqual({ keyboard: { jump: ["KeyZ"] } });
    const broken = parseSpec({ ...FIXTURES.side_emberwake, controls: { keyboard: "wasd" } });
    expect(broken.controls).toBeUndefined();
    expect(broken.meta.title).toBe(FIXTURES.side_emberwake.meta.title);
  });

  it("summarises what was changed without the keys", () => {
    const s = controlsSummary("side", { keyboard: { jump: ["KeyZ"] } }, { gamepad: { dash: ["A"], jump: ["B"] }, touch: { stick: "right" } });
    expect(s).toEqual({ kind: "side", game: { keyboard: ["jump"], gamepad: [], touch: false }, player: { keyboard: [], gamepad: ["jump", "dash"], touch: true } });
    expect(JSON.stringify(s)).not.toContain("KeyZ");
  });
});

describe("contexts: on foot, in a vehicle, in build mode (design review 15)", () => {
  const ctx = (id: string) => controlAction(id)!.contexts;
  const codes = (c: ControlsSpec) => controlIssues("open", c).map((i) => i.code);

  it("says where each action is live", () => {
    for (const a of CONTROL_ACTIONS) expect(a.contexts.length, a.id).toBeGreaterThan(0);
    for (const id of ["interact", "dash", "jump", "sneak"]) expect(ctx(id), id).toEqual(["foot", "build"]);
    for (const id of ["exit", "handbrake", "horn", "accelerate", "brake", "steer_left", "steer_right"]) expect(ctx(id), id).toEqual(["vehicle"]);
    for (const id of ["place", "mine"]) expect(ctx(id), id).toEqual(["build"]);
    for (const id of ["attack", "secondary"]) expect(ctx(id), id).toEqual(["foot", "vehicle"]);
    for (const id of ["move_up", "special", "item", "reload", "next", "prev", "option", "option2", "map", "craft", "inventory", "build", "help", "pause", "view", "camera_left", "camera_right"]) {
      expect(ctx(id), id).toEqual(["foot", "vehicle", "build"]);
    }
  });

  it("gives Get out, Handbrake, Horn, Place and Mine rows of their own on today's keys; driving keeps following Move", () => {
    const k = CONTROL_DEFAULTS.open.keyboard;
    const p = CONTROL_DEFAULTS.open.gamepad;
    expect(k.exit).toEqual(k.interact);
    expect(k.handbrake).toEqual(k.dash);
    expect(k.horn).toEqual(["KeyG"]);
    expect(k.place).toEqual(k.attack);
    expect(k.mine).toEqual(k.secondary);
    expect(p.exit).toEqual(p.interact);
    expect(p.handbrake).toEqual(["B"]);
    expect(p.horn).toEqual(["RS"]);
    expect(p.place).toEqual(p.attack);
    expect(p.mine).toEqual(p.secondary);
    for (const id of ["exit", "handbrake", "horn", "place", "mine"]) {
      const a = controlAction(id)!;
      expect(a.follows, id).toBeUndefined();
      expect(a.rebind, id).toEqual(["keyboard", "gamepad"]);
      expect(a.required, id).toEqual(["open"]);
    }
    for (const id of ["accelerate", "brake", "steer_left", "steer_right"]) expect(controlAction(id)!.follows, id).toBeTruthy();
    expect(boundActions("open", "keyboard").map((a) => a.id)).toEqual(expect.arrayContaining(["exit", "handbrake", "horn", "place", "mine"]));
    expect(boundActions("side", "keyboard").map((a) => a.id)).not.toContain("exit");
  });

  it("reports a conflict only between actions that share a context", () => {
    // E is Talk on foot and Get out in a vehicle; J is Attack and Place.
    expect(shareContext("open", "interact", "exit")).toBe(false);
    expect(mayHoldTogether("open", "keyboard", "attack", "place")).toBe(true);
    expect(codes({})).toEqual([]);
    // E on Talk and on Dash: both on foot.
    expect(codes({ keyboard: { dash: ["KeyE"] } })).toEqual(["conflict"]);
    // A vehicle key on another vehicle key.
    const both = controlIssues("open", { keyboard: { horn: ["KeyE"] } });
    expect(both).toHaveLength(1);
    expect(both[0]).toMatchObject({ code: "conflict", input: "KeyE" });
    expect([both[0]!.action, both[0]!.other].sort()).toEqual(["exit", "horn"]);
    // A vehicle key on a key that works everywhere (the map).
    expect(codes({ keyboard: { exit: ["KeyM"] } })).toEqual(["conflict"]);
    // Get out moved to O; E is Talk alone.
    expect(codes({ keyboard: { exit: ["KeyO"] } })).toEqual([]);
    // Place on a free key is fine; on Talk's key it is not (Talk works in build mode); Mine on Place's key is not.
    expect(codes({ keyboard: { place: ["KeyO"] } })).toEqual([]);
    expect(codes({ keyboard: { place: ["KeyE"] } })).toEqual(["conflict"]);
    expect(codes({ keyboard: { mine: ["KeyJ"] } })).toEqual(["conflict"]);
    // A side view game is all on foot: nothing changes there.
    expect(shareContext("side", "interact", "exit")).toBe(true);
    expect(controlIssues("side", { keyboard: { dash: ["KeyE"] } }).map((i) => i.code)).toEqual(["conflict"]);
  });

  it("needs a key for each of the five, and the pad's triggers stay the pedals", () => {
    expect(codes({ keyboard: { exit: [] } })).toEqual(["unbound"]);
    expect(codes({ gamepad: { horn: [] } })).toEqual(["unbound"]);
    expect(codes({ gamepad: { exit: ["RT"] } })).toContain("reserved");
    // Off the right stick: the horn and the camera button are no longer on one button.
    expect(codes({ gamepad: { horn: ["LB"] } })).toEqual(["conflict"]);
    expect(codes({ gamepad: { horn: ["Up"], craft: ["RB"], next: ["LB"], prev: [] } })).toEqual([]);
    expect(codes({ gamepad: { horn: ["Left"], reload: ["LB"], prev: [] } })).toEqual([]);
  });

  it("assigning swaps only with an action live at the same time", () => {
    // Get out takes O: nothing else moves.
    let c = assignInput("open", {}, "keyboard", "exit", 0, "KeyO");
    expect(c).toEqual({ keyboard: { exit: ["KeyO"] } });
    // Get out takes J (Attack's, also live in a vehicle): Attack cannot take E, which Get out
    // gave up (Talk has it on foot), so it keeps the mouse; Place keeps J, never live with Get out.
    c = assignInput("open", {}, "keyboard", "exit", 0, "KeyJ");
    const r = resolveControls("open", c).keyboard;
    expect(r.exit).toEqual(["KeyJ"]);
    expect(r.attack).toEqual(["Mouse0"]);
    expect(r.place).toEqual(["KeyJ", "Mouse0"]);
    expect(controlIssues("open", c)).toEqual([]);
    // Talk takes G (Jump's and the horn's): Jump swaps to E, the horn keeps G.
    c = assignInput("open", {}, "keyboard", "interact", 0, "KeyG");
    expect(resolveControls("open", c).keyboard.horn).toEqual(["KeyG"]);
    expect(resolveControls("open", c).keyboard.jump).toEqual(["KeyE", "Space"]);
    expect(controlIssues("open", c)).toEqual([]);
  });

  it("reads a set stored before the split as it was meant", () => {
    // Talk moved to O and Use item put on E: Get out followed Talk to O then, so it goes there.
    const old: ControlsSpec = { keyboard: { interact: ["KeyO"], item: ["KeyE"] } };
    expect(codes(old)).toEqual(["conflict"]);
    const fit = fitControls("open", old);
    expect(fit).toEqual({ keyboard: { interact: ["KeyO"], item: ["KeyE"], exit: ["KeyO"] } });
    expect(controlIssues("open", fit)).toEqual([]);
    // Jump moved to N and G given to Use item: the horn was N then.
    expect(fitControls("open", { keyboard: { jump: ["KeyN", "Space"], item: ["KeyG"] } }).keyboard).toEqual({ jump: ["KeyN", "Space"], item: ["KeyG"], horn: ["KeyN"] });
    // A set that names none of the five and clashes with none is kept as it is.
    expect(fitControls("open", { keyboard: { interact: ["KeyO"] } })).toEqual({ keyboard: { interact: ["KeyO"] } });
  });

  it("presets move the five with the rows they came from", () => {
    const left = resolveControls("open", presetControls("left_handed", "open")).keyboard;
    expect(left.exit).toEqual(left.interact);
    expect(left.place).toEqual(left.attack);
    expect(left.mine).toEqual(left.secondary);
    expect(left.horn).toEqual(["KeyN"]);
    const arrows = resolveControls("open", presetControls("arrows", "open")).keyboard;
    expect(arrows.place).toEqual(arrows.attack);
    expect(arrows.mine).toEqual(arrows.secondary);
    const pad = resolveControls("open", presetControls("pad_swapped", "open")).gamepad;
    expect(pad.exit).toEqual(["B"]);
    expect(pad.handbrake).toEqual(["A"]);
    expect(pad.place).toEqual(["Y", "RT"]);
    expect(pad.horn).toEqual(["RS"]);
  });
});

describe("the kind a design sheet's answers lead to", () => {
  it("reads open worlds, a genre's fixed view, then the view answer", () => {
    expect(controlKindOfAnswers({ view: "open" })).toBe("open");
    expect(controlKindOfAnswers({ genre: "city_sandbox", view: "side" })).toBe("open");
    expect(controlKindOfAnswers({ genre: "action_platformer", structure: "open_world" })).toBe("open");
    expect(controlKindOfAnswers({ view: "top" })).toBe("top");
    expect(controlKindOfAnswers({ genre: "dungeon_crawler", view: "side" }, (g) => (g === "dungeon_crawler" ? "top" : undefined))).toBe("top");
    expect(controlKindOfAnswers({ genre: "story_adventure", view: "side" }, () => undefined)).toBe("side");
    expect(controlKindOfAnswers({ genre: "story_adventure" })).toBeNull();
    expect(controlKindOfAnswers({})).toBeNull();
  });
});
