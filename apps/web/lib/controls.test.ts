import { describe, expect, it } from "vitest";
import { OPEN_WORLD_GENRES, type ControlsSpec, type OnboardingQuestion } from "@gen/spec";
import { OPEN_GENRES } from "@gen/design";
import {
  CONTROL_SELECTOR, SAVED_LINE, SAVE_FAILED_LINE, applyPreset, carryControls, inputLabel, nearestPreset, controlsBlockedLine, pointerCapture, controlRows, controlsBlocked, controlsForRequest, controlsSummaryLine, fitControls, issueLines,
  keyCapture, mouseCapture, padCapture, saveControlsLine, setTouch, sheetControls, sheetKind, slotCount, touchOptions, tryAssign, tryClear,
} from "./controls";
import { startRequest } from "./sheet";

const q = (id: string, options: string[], def: string): OnboardingQuestion => ({ id, text: id, options: options.map((o) => ({ id: o, label: o })), default: def });

describe("the kind the sheet is about to make", () => {
  it("follows the answers over intake's defaults, with a genre's fixed view first", () => {
    const fake = { questions: [q("view", ["side", "top", "open"], "side")] };
    expect(sheetKind(fake, {})).toBe("side");
    expect(sheetKind(fake, { view: "top" })).toBe("top");
    expect(sheetKind(fake, { view: "open" })).toBe("open");
    const real = { questions: [q("genre", ["action_platformer", "dungeon_crawler", "city_sandbox", "story_adventure"], "action_platformer"), q("view", ["side", "top"], "side")] };
    expect(sheetKind(real, {})).toBe("side");
    expect(sheetKind(real, { genre: "dungeon_crawler" })).toBe("top");
    expect(sheetKind(real, { genre: "city_sandbox" })).toBe("open");
    expect(sheetKind({ questions: [q("structure", ["stages", "open_world"], "open_world")] }, {})).toBe("open");
    expect(sheetKind({ questions: [] }, {})).toBe("side");
  });

  it("the server's list of open-world genres is design's", () => {
    expect([...OPEN_WORLD_GENRES].sort()).toEqual(Object.keys(OPEN_GENRES).sort());
  });
});

describe("rows per device", () => {
  it("groups the side view's keyboard rows and marks changes", () => {
    const groups = controlRows("side", "keyboard", { keyboard: { jump: ["KeyZ"] } });
    expect(groups.map((g) => g.label)).toEqual(["Move", "Actions", "Menus"]);
    const jump = groups[1]!.rows.find((r) => r.action.id === "jump")!;
    expect(jump).toMatchObject({ inputs: ["KeyZ"], labels: ["Z"], editable: true, changed: true });
    expect(slotCount(jump)).toBe(2);
    expect(groups[1]!.rows.find((r) => r.action.id === "dash")!.labels).toEqual(["Shift"]);
  });

  it("a controller moves with its stick and shows an open world's derived rows read-only", () => {
    const groups = controlRows("open", "gamepad", {});
    expect(groups[0]).toMatchObject({ id: "move", rows: [], note: "Move with the left stick." });
    const driving = groups.find((g) => g.id === "driving")!;
    expect(driving.rows.find((r) => r.action.id === "accelerate")).toMatchObject({ labels: ["RT"], editable: false, note: "Fixed on a controller" });
    // Design review 15: the handbrake, the horn and Get out are rows of their own, editable on both devices.
    expect(driving.rows.find((r) => r.action.id === "handbrake")).toMatchObject({ labels: ["B"], editable: true });
    expect(driving.rows.find((r) => r.action.id === "handbrake")!.note).toBeUndefined();
    expect(driving.rows.find((r) => r.action.id === "horn")).toMatchObject({ labels: ["RS"], editable: true });
    const building = groups.find((g) => g.id === "building")!;
    expect(building.rows.map((r) => [r.action.id, r.editable])).toEqual([["place", true], ["mine", true]]);
    // The pad has no Map button by default and cannot get one: no dead row.
    expect(groups.flatMap((g) => g.rows).some((r) => r.action.id === "map")).toBe(false);
    const keys = controlRows("open", "keyboard", { keyboard: { move_up: ["KeyI"] } });
    expect(keys.find((g) => g.id === "driving")!.rows.find((r) => r.action.id === "accelerate")).toMatchObject({ labels: ["I"], changed: true, note: "Same as Move up" });
    const exit = controlRows("open", "keyboard", { keyboard: { exit: ["KeyO"] } }).find((g) => g.id === "driving")!.rows.find((r) => r.action.id === "exit");
    expect(exit).toMatchObject({ labels: ["O"], editable: true, changed: true });
    // E on Talk and on Get out is no clash: they are never live together.
    expect(tryAssign("open", {}, "keyboard", "exit", 0, "KeyO")).toMatchObject({ ok: true, message: "Get out is now O.", controls: { keyboard: { exit: ["KeyO"] } } });
  });
});

describe("editing", () => {
  it("a clash swaps and says so in one line", () => {
    const r = tryAssign("side", {}, "keyboard", "jump", 0, "KeyE");
    expect(r.ok).toBe(true);
    expect(r.message).toBe("Jump is now E. Talk and use moved to Space.");
    expect(r.controls).toEqual({ keyboard: { jump: ["KeyE"], interact: ["Space"] } });
    expect(issueLines("side", r.controls)).toEqual([]);
  });

  it("refuses an input kept for the menus and leaves the controls as they were", () => {
    const r = tryAssign("open", {}, "keyboard", "jump", 0, "Digit1");
    expect(r).toMatchObject({ ok: false, controls: {} });
    expect(r.message).toMatch(/kept for the menus/);
  });

  it("removing the only key of a needed action is refused; an extra key can go", () => {
    expect(tryClear("side", {}, "keyboard", "jump", "Space")).toMatchObject({ ok: false, message: "Jump needs a key." });
    const r = tryClear("side", {}, "keyboard", "attack", "Mouse0");
    expect(r).toMatchObject({ ok: true, message: "Attack is now J.", controls: { keyboard: { attack: ["KeyJ"] } } });
  });

  it("issues block the sheet until fixed", () => {
    const bad: ControlsSpec = { keyboard: { jump: ["KeyE"] } };
    const job = { questions: [q("view", ["side", "top"], "side")] };
    expect(issueLines("side", bad)).toEqual(["Jump and Talk and use are both on E."]);
    expect(controlsBlocked(job, {}, bad)).toBe(true);
    expect(controlsBlocked(job, {}, {})).toBe(false);
  });

  it("presets, touch options and the summary line", () => {
    expect(controlsSummaryLine("side", {})).toBe("The usual controls");
    const arrows = applyPreset("side", {}, "arrows");
    expect(controlsSummaryLine("side", arrows)).toBe("Arrow keys");
    expect(controlsSummaryLine("side", { keyboard: { jump: ["KeyZ"], item: ["KeyR"] } })).toBe("WASD, 2 changes");
    const touch = setTouch("side", {}, { stick: "right" });
    expect(touch).toEqual({ touch: { stick: "right" } });
    expect(touchOptions(touch)).toEqual({ stick: "right", size: "medium" });
    expect(setTouch("side", touch, { stick: "left" })).toEqual({});
    expect(controlsSummaryLine("side", { ...applyPreset("side", {}, "pad_swapped"), touch: { size: "large" } })).toBe("Swapped face buttons, large touch buttons");
  });

  it("a kind change refits; the request carries only what differs", () => {
    const open: ControlsSpec = { keyboard: { map: ["KeyN"], jump: ["KeyZ", "Space"] } };
    expect(fitControls("side", open)).toEqual({ keyboard: { jump: ["KeyZ", "Space"] } });
    expect(controlsForRequest("side", { keyboard: { jump: ["Space"] } })).toBeUndefined();
    const job = { questions: [q("view", ["side", "top", "open"], "open")] };
    expect(sheetControls(job, {}, open)).toEqual({ keyboard: { map: ["KeyN"], jump: ["KeyZ", "Space"] } });
  });
});

describe("capture", () => {
  it("keys: Escape cancels, shortcuts and unknown keys are ignored", () => {
    expect(keyCapture({ code: "KeyZ" })).toEqual({ input: "KeyZ" });
    expect(keyCapture({ code: "Escape" })).toEqual({ cancel: true });
    expect(keyCapture({ code: "KeyC", ctrlKey: true })).toBeNull();
    expect(keyCapture({ code: "F5" })).toBeNull();
    expect(keyCapture({ code: "Enter" })).toBeNull();
  });

  it("mouse buttons only for held-button actions; pad buttons by standard index", () => {
    expect(mouseCapture(2, "attack")).toEqual({ input: "Mouse2" });
    expect(mouseCapture(0, "map")).toBeNull();
    expect(mouseCapture(4, "attack")).toBeNull();
    const none = Array(16).fill(false);
    const rb = [...none];
    rb[5] = true;
    expect(padCapture(none, rb)).toEqual({ input: "RB" });
    expect(padCapture(rb, rb)).toBeNull();
    const start = [...none];
    start[9] = true;
    expect(padCapture(none, start)).toEqual({ cancel: true });
  });
});

describe("the sheet's request and the creator's save", () => {
  it("startRequest sends controls only when not empty", () => {
    const job = { questions: [q("view", ["side", "top"], "side")] };
    expect(startRequest(job, { view: "side" }, { mature: false, review: false, controls: { keyboard: { jump: ["KeyZ"] } } })).toEqual({
      answers: { view: "side" },
      controls: { keyboard: { jump: ["KeyZ"] } },
    });
    expect(startRequest(job, { view: "side" }, { mature: false, review: false, controls: {} })).toEqual({ answers: { view: "side" } });
  });

  it("saveControlsLine says it plainly, with the server's message on a refusal", async () => {
    const calls: unknown[] = [];
    const ok = { saveControls: async (...a: unknown[]) => void calls.push(a) };
    expect(await saveControlsLine(ok, "g1", "tok", { keyboard: { jump: ["KeyZ"] } })).toEqual({ ok: true, message: SAVED_LINE });
    expect(calls).toEqual([["g1", "tok", { keyboard: { jump: ["KeyZ"] } }]]);
    const refusing = {
      saveControls: async () => {
        const e = new Error("Jump and Attack are both on Space.");
        e.name = "ApiError";
        throw e;
      },
    };
    expect(await saveControlsLine(refusing, "g1", "tok", {})).toEqual({ ok: false, message: "Jump and Attack are both on Space." });
    expect(await saveControlsLine({ saveControls: async () => { throw new TypeError("network"); } }, "g1", "tok", {})).toEqual({ ok: false, message: SAVE_FAILED_LINE });
  });
});

describe("found by the controls browser flow", () => {
  const press = (over: Partial<Parameters<typeof pointerCapture>[0]>) =>
    pointerCapture({ device: "keyboard", action: "attack", pointerType: "mouse", button: 0, onSlot: false, onControl: false, ...over });

  it("a click on another control while a key is awaited stops the capture and binds nothing", () => {
    expect(press({ onControl: true })).toEqual({ do: "pass" });
    expect(press({ onControl: true, button: 2 })).toEqual({ do: "pass" });
    expect(press({ onSlot: true, onControl: true })).toEqual({ do: "stop" });
    expect(press({})).toEqual({ do: "bind", input: "Mouse0" });
    expect(press({ button: 2 })).toEqual({ do: "bind", input: "Mouse2" });
    expect(press({ action: "map" })).toEqual({ do: "cancel" });
    expect(press({ pointerType: "touch" })).toEqual({ do: "cancel" });
    expect(press({ device: "gamepad" })).toEqual({ do: "cancel" });
    expect(CONTROL_SELECTOR).toContain("[role=tab]");
  });

  it("the submit button's line says why the sheet cannot be sent", () => {
    const job = { questions: [q("view", ["side", "top", "open"], "side")] };
    expect(controlsBlockedLine(job, {}, { keyboard: { jump: ["KeyZ"] } })).toBeNull();
    const line = controlsBlockedLine(job, {}, { keyboard: { jump: ["KeyZ"], attack: ["KeyZ"] } });
    expect(line).toBe("Fix the controls first (Controls, above): Jump and Attack are both on Z.");
  });

  it("a retry carries the sheet's controls, fitted to the new sheet's kind", () => {
    const job = { questions: [q("view", ["side", "top", "open"], "side")] };
    expect(carryControls(job, {}, undefined)).toBeUndefined();
    expect(carryControls(job, { view: "side" }, { keyboard: { jump: ["KeyZ"], attack: ["KeyX", "Mouse0"] } })).toEqual({ keyboard: { jump: ["KeyZ"], attack: ["KeyX", "Mouse0"] } });
    // An open world's Map has no place in a side view; nothing is left, so nothing is sent.
    expect(carryControls(job, { view: "side" }, { keyboard: { map: ["KeyN"] } })).toBeUndefined();
    expect(carryControls(job, { view: "side" }, { keyboard: { jump: ["KeyZ"], attack: ["KeyZ"] } })).toBeUndefined();
  });
});

describe("found by stream J's harness", () => {
  it("the summary names the preset the set was built from and counts only changes from it", () => {
    const arrows = applyPreset("side", {}, "arrows");
    expect(controlsSummaryLine("side", arrows)).toBe("Arrow keys");
    const one = tryAssign("side", arrows, "keyboard", "jump", 0, "KeyZ");
    expect(controlsSummaryLine("side", one.controls)).toBe("Arrow keys, 1 change");
    expect(controlsSummaryLine("side", { keyboard: { jump: ["KeyZ"], attack: ["KeyX", "Mouse0"] } })).toBe("WASD, 2 changes");
    expect(nearestPreset("side", "gamepad", { gamepad: { jump: ["Y"] } })).toMatchObject({ id: "pad_standard", changes: 1 });
    expect(controlsSummaryLine("side", { gamepad: { jump: ["Y"], special: ["A"] } })).toBe("Controller, 2 changes");
  });

  it("a rebind onto a taken key always says what the other action ended with", () => {
    expect(tryAssign("open", {}, "keyboard", "map", 0, "KeyZ").message).toBe("Map is now Z. Turn the camera left moved to M.");
    expect(tryAssign("open", {}, "keyboard", "map", 1, "KeyZ").message).toBe("Map is now M and Z. Turn the camera left has no key now.");
  });

  it("a rebind that would leave a needed action with no key is refused, not done", () => {
    const r = tryAssign("open", {}, "keyboard", "jump", 1, "KeyE");
    expect(r.ok).toBe(false);
    expect(r.message).toBe("Talk and use needs a key.");
    expect(r.controls).toEqual({});
  });

  it("each key is named through the shared labels, both shifts included", () => {
    expect(inputLabel("keyboard", "ShiftRight")).toBe("Right Shift");
    const dash = controlRows("side", "keyboard", {}).flatMap((g) => g.rows).find((r) => r.action.id === "dash")!;
    expect(dash.inputs.map((i) => inputLabel("keyboard", i))).toEqual(["Left Shift", "Right Shift"]);
  });
});
