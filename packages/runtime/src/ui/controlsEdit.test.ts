/**
 * Pause, Controls: the player's layer on top of the game's, the rows listed per kind and
 * device, and edits through an in-memory ControlsChoice (rebind with a swap, a refused
 * edit, removing a key, presets, touch options, reset).
 */
import { describe, expect, it } from "vitest";
import { FIXTURES, OPEN_FIXTURES } from "@gen/spec/fixtures";
import { Button, CONTROL_DEFAULTS, controlIssues, mergeControls, resolveControls, type ControlsSpec } from "@gen/spec";
import { capGroups, controlRows, focusAfterEdit, playerLayer, presetEdit, rebind, setTouch, tabFor, unbind, unbindAll, undoEdit, undoFor, usedActions } from "./controlsEdit";
import { memoryControls } from "../../dev-ui/controlsMock";

const ids = (groups: ReturnType<typeof controlRows>) => groups.flatMap((g) => g.rows.map((r) => r.id));
const row = (groups: ReturnType<typeof controlRows>, id: string) => groups.flatMap((g) => g.rows).find((r) => r.id === id);

describe("playerLayer", () => {
  it("is empty when nothing differs from the game's controls", () => {
    const game: ControlsSpec = { keyboard: { jump: ["KeyN"] } };
    expect(playerLayer("side", game, mergeControls(game))).toEqual({});
    expect(playerLayer("side", undefined, {})).toEqual({});
  });

  it("holds an action the game changed and the player put back to the engine default", () => {
    const game: ControlsSpec = { keyboard: { jump: ["KeyN"] } };
    const merged: ControlsSpec = {};
    const layer = playerLayer("side", game, merged);
    expect(layer).toEqual({ keyboard: { jump: ["Space"] } });
    expect(resolveControls("side", game, layer).keyboard.jump).toEqual(["Space"]);
  });

  it("reproduces the merged set on top of the game for every device and the touch options", () => {
    const game: ControlsSpec = { keyboard: { item: ["KeyR"] }, gamepad: { dash: ["LB"], item: ["RB"], secondary: ["Y"], special: ["B"] }, touch: { stick: "right" } };
    const merged: ControlsSpec = { keyboard: { jump: ["KeyN"] }, gamepad: { dash: ["B"] }, touch: { size: "large" } };
    const layer = playerLayer("side", game, merged);
    const want = resolveControls("side", merged);
    const got = resolveControls("side", game, layer);
    expect(got).toEqual(want);
    expect(layer.touch).toEqual({ stick: "left", size: "large" });
    // Only the actions that differ are in the layer.
    expect(Object.keys(layer.keyboard ?? {}).sort()).toEqual(["item", "jump"]);
  });
});

describe("rows per kind and device", () => {
  const side = FIXTURES.side_emberwake!;
  const top = FIXTURES.top_lanternfox!;
  const city = FIXTURES.open_saltmarrow!;

  it("side view, keyboard: moves and the game's buttons, all editable; no open-world rows", () => {
    const g = controlRows("side", "keyboard", resolveControls("side"), usedActions(side, Button.Jump | Button.Attack | Button.Interact));
    expect(g.map((x) => x.id)).toEqual(["move", "actions", "menus"]);
    expect(ids(g)).toEqual(expect.arrayContaining(["move_up", "move_left", "jump", "attack", "interact", "help", "pause"]));
    expect(ids(g)).not.toContain("reload");
    expect(row(g, "jump")).toMatchObject({ inputs: ["Space"], labels: ["Space"], editable: true });
    expect(row(g, "dash")!.labels).toEqual(["Shift"]);
  });

  it("side view, controller: one read-only stick row, Start for pause, editable buttons", () => {
    const g = controlRows("side", "gamepad", resolveControls("side"), usedActions(side, -1));
    expect(row(g, "move")).toMatchObject({ editable: false, labels: ["Left stick", "D-pad"] });
    expect(row(g, "move_up")).toBeUndefined();
    expect(row(g, "pause")).toMatchObject({ editable: false, labels: ["Start"] });
    expect(row(g, "jump")).toMatchObject({ editable: true, labels: ["A"] });
    expect(row(g, "interact")!.labels).toEqual(["LT"]);
  });

  it("top view hides Jump when the game has no use for it", () => {
    const used = usedActions(top, Button.Attack | Button.Interact);
    expect(ids(controlRows("top", "keyboard", resolveControls("top"), used))).not.toContain("jump");
    expect(ids(controlRows("top", "gamepad", resolveControls("top"), used))).not.toContain("jump");
  });

  it("open world: derived rows follow the action they copy, read-only, and fixed pad controls show", () => {
    const res = resolveControls("open", { keyboard: { move_up: ["KeyI"] } });
    const used = usedActions(city, -1);
    const kb = controlRows("open", "keyboard", res, used);
    expect(kb.map((x) => x.id)).toContain("driving");
    expect(row(kb, "accelerate")).toMatchObject({ editable: false, labels: ["I"], follows: "Move up", note: "Same as Move up." });
    expect(row(kb, "exit")!.labels).toEqual(["E"]);
    const pad = controlRows("open", "gamepad", resolveControls("open"), used);
    expect(row(pad, "accelerate")!.labels).toEqual(["RT"]);
    expect(row(pad, "map")).toMatchObject({ editable: false, labels: ["Back"] });
    expect(row(pad, "craft")).toMatchObject({ editable: true, labels: ["D-Up"] });
    // City has no blocks: no building rows.
    if (!(city.blocks?.length)) expect(kb.map((x) => x.id)).not.toContain("building");
  });

  it("open world: Get out, Handbrake, Horn, Place and Mine are editable rows on both devices (design review 15)", () => {
    const vale = OPEN_FIXTURES.open_sundered_vale!;
    const used = usedActions(vale, -1);
    for (const device of ["keyboard", "gamepad"] as const) {
      const g = controlRows("open", device, resolveControls("open"), used);
      for (const id of ["exit", "handbrake", "horn", "place", "mine"]) expect(row(g, id), `${device} ${id}`).toMatchObject({ editable: true });
      for (const id of ["accelerate", "brake"]) expect(row(g, id), `${device} ${id}`).toMatchObject({ editable: false });
      expect(row(g, "exit")!.follows).toBeUndefined();
    }
    const kb = controlRows("open", "keyboard", resolveControls("open"), used);
    expect(row(kb, "exit")!.labels).toEqual(["E"]);
    expect(row(kb, "handbrake")!.labels).toEqual(["Shift", "Space"]);
    expect(row(kb, "horn")!.labels).toEqual(["G"]);
    expect(row(kb, "place")!.labels).toEqual(["J", "LMB"]);
    expect(row(kb, "mine")!.labels).toEqual(["K", "RMB"]);
    // Moving Get out leaves Talk and use on E; the line says only what moved.
    const e = rebind("open", null, null, "keyboard", "exit", 0, "KeyO");
    expect(e.issues).toEqual([]);
    expect(e.player).toEqual({ keyboard: { exit: ["KeyO"] } });
    expect(e.message).toBe("Get out is now O.");
  });

  it("every editable row of a kind is an action with its own binding on that device", () => {
    for (const kind of ["side", "top", "open"] as const) {
      for (const device of ["keyboard", "gamepad"] as const) {
        for (const r of controlRows(kind, device, resolveControls(kind)).flatMap((g) => g.rows)) {
          if (r.editable) expect(r.id in CONTROL_DEFAULTS[kind][device], `${kind} ${device} ${r.id}`).toBe(true);
        }
      }
    }
  });

  it("the tab follows the device in use", () => {
    expect(tabFor("keyboard")).toBe("keyboard");
    expect(tabFor("gamepad")).toBe("gamepad");
    expect(tabFor("touch")).toBe("touch");
  });
});

describe("editing through a ControlsChoice", () => {
  it("rebinds Jump to E, moves Talk and use to Space and says so", () => {
    const c = memoryControls("side");
    const e = rebind(c.kind, c.game(), c.player(), "keyboard", "jump", 0, "KeyE");
    expect(e.issues).toEqual([]);
    expect(e.message).toBe("Jump is now E. Talk and use moved to Space.");
    expect(c.set(e.player)).toEqual([]);
    expect(c.resolved().keyboard.jump).toEqual(["KeyE"]);
    expect(c.resolved().keyboard.interact).toEqual(["Space"]);
  });

  it("works on top of the game's own controls", () => {
    const c = memoryControls("side", { game: { keyboard: { jump: ["KeyN"] } } });
    const e = rebind(c.kind, c.game(), c.player(), "keyboard", "jump", 1, "Space");
    expect(c.set(e.player)).toEqual([]);
    expect(c.resolved().keyboard.jump).toEqual(["KeyN", "Space"]);
    expect(e.message).toBe("Jump is now N or Space.");
  });

  it("refuses an input an action cannot take and changes nothing", () => {
    const c = memoryControls("side");
    const e = rebind(c.kind, c.game(), c.player(), "keyboard", "move_up", 0, "Mouse0");
    expect(e.issues.length).toBeGreaterThan(0);
    expect(e.message).toBe("Move up needs a key, not a mouse button.");
    // The choice refuses the same layer.
    expect(c.set(e.player).length).toBeGreaterThan(0);
    expect(c.player()).toEqual({});
  });

  it("a needed action keeps its last key", () => {
    const c = memoryControls("side");
    const e = unbind(c.kind, c.game(), c.player(), "keyboard", "jump", "Space");
    expect(e.message).toBe("Jump needs a key.");
    expect(c.set(e.player).map((i) => i.code)).toContain("unbound");
    const ok = unbind(c.kind, c.game(), c.player(), "keyboard", "attack", "Mouse0");
    expect(ok.issues).toEqual([]);
    expect(ok.message).toBe("Removed LMB from Attack. Attack is now J.");
  });

  it("says when the input is already there", () => {
    const c = memoryControls("side");
    expect(rebind(c.kind, c.game(), c.player(), "keyboard", "jump", 0, "Space").message).toBe("Jump is already Space.");
  });

  it("presets replace one device and are marked as in use", () => {
    const c = memoryControls("open");
    const e = presetEdit(c.kind, c.game(), c.player(), "arrows");
    expect(e.issues).toEqual([]);
    expect(c.set(e.player)).toEqual([]);
    expect(c.resolved().keyboard.move_up).toEqual(["ArrowUp"]);
    const pad = presetEdit(c.kind, c.game(), c.player(), "pad_swapped");
    expect(c.set(pad.player)).toEqual([]);
    expect(c.resolved().keyboard.move_up).toEqual(["ArrowUp"]);
    expect(c.resolved().gamepad.interact).toEqual(["B"]);
    // Back to WASD: the keyboard part of the layer goes away.
    expect(c.set(presetEdit(c.kind, c.game(), c.player(), "wasd").player)).toEqual([]);
    expect(c.player().keyboard).toBeUndefined();
  });

  it("every preset is accepted for every kind", () => {
    for (const kind of ["side", "top", "open"] as const) {
      for (const id of ["wasd", "arrows", "left_handed", "pad_standard", "pad_swapped"]) {
        const e = presetEdit(kind, {}, {}, id);
        expect(e.issues, `${kind} ${id}`).toEqual([]);
        expect(controlIssues(kind, mergeControls(e.player))).toEqual([]);
      }
    }
  });

  it("touch options and reset", () => {
    const c = memoryControls("top", { game: { touch: { size: "small" } } });
    const e = setTouch(c.kind, c.game(), c.player(), { stick: "right" });
    expect(e.message).toBe("The stick is on the right, the buttons on the left.");
    expect(c.set(e.player)).toEqual([]);
    expect(c.resolved().touch).toEqual({ stick: "right", size: "small" });
    expect(c.set(setTouch(c.kind, c.game(), c.player(), { size: "large" }).player)).toEqual([]);
    expect(c.resolved().touch).toEqual({ stick: "right", size: "large" });
    // Reset goes back to the game's own controls.
    expect(c.set({})).toEqual([]);
    expect(c.resolved().touch).toEqual({ stick: "left", size: "small" });
  });

  it("capture hands one press to its callback, and a cancel hands null", () => {
    const c = memoryControls("side");
    const got: (string | null)[] = [];
    c.capture("keyboard", (i) => got.push(i));
    expect(c.capturing()).toBe("keyboard");
    expect(c.press("KeyN")).toBe(true);
    expect(c.press("KeyM")).toBe(false);
    c.capture("gamepad", (i) => got.push(i));
    c.press(null);
    expect(got).toEqual(["KeyN", null]);
  });

  it("the creator's save gets what is in force, sparse", async () => {
    let saved: ControlsSpec | null = null;
    const c = memoryControls("side", { game: { keyboard: { item: ["KeyR"] } }, creator: async (s) => { saved = s; return { ok: true, message: "Saved." }; } });
    c.set(rebind(c.kind, c.game(), c.player(), "keyboard", "jump", 0, "KeyN").player);
    expect(await c.saveAsGame!()).toEqual({ ok: true, message: "Saved." });
    expect(saved).toEqual({ keyboard: { item: ["KeyR"], jump: ["KeyN"] } });
  });
});

describe("focus after an edit", () => {
  it("goes back to the button that started the capture, then the row's Change, then a remove button", () => {
    expect(focusAfterEdit("jump", 0)).toEqual(['[data-gx-ctl-change="jump"]', '[data-gx-ctl-row="jump"] [data-gx-ctl-remove]']);
    expect(focusAfterEdit("map", 1)).toEqual(['[data-gx-ctl-add="map"]', '[data-gx-ctl-change="map"]', '[data-gx-ctl-row="map"] [data-gx-ctl-remove]']);
  });
});

describe("caps and the inputs under them", () => {
  it("both Shift keys are one cap whose remove button takes both off; other caps stand for one input", () => {
    expect(capGroups("keyboard", ["ShiftLeft", "ShiftRight", "Space"])).toEqual([
      { label: "Shift", inputs: ["ShiftLeft", "ShiftRight"] }, { label: "Space", inputs: ["Space"] },
    ]);
    expect(capGroups("keyboard", ["ShiftRight", "KeyQ"])).toEqual([{ label: "Right Shift", inputs: ["ShiftRight"] }, { label: "Q", inputs: ["KeyQ"] }]);
    // Every row's caps are its labels, and between them they hold every input once.
    for (const kind of ["side", "top", "open"] as const) {
      for (const device of ["keyboard", "gamepad"] as const) {
        for (const g of controlRows(kind, device, resolveControls(kind))) {
          for (const r of g.rows.filter((x) => x.editable)) {
            expect(r.capInputs!.length, `${kind} ${device} ${r.id}`).toBe(r.labels.length);
            expect(r.capInputs!.flat().sort()).toEqual([...r.inputs].sort());
          }
        }
      }
    }
  });

  it("the open world's Dash row: removing Space takes Space off, not the right Shift", () => {
    const g = controlRows("open", "keyboard", resolveControls("open"));
    const dash = g.flatMap((x) => x.rows).find((r) => r.id === "dash")!;
    const i = dash.labels.indexOf("Space");
    expect(dash.capInputs![i]).toEqual(["Space"]);
    const e = unbindAll("open", undefined, undefined, "keyboard", "dash", dash.capInputs![i]!);
    expect(e.issues).toEqual([]);
    expect(resolveControls("open", e.player).keyboard.dash).toEqual(["ShiftLeft", "ShiftRight"]);
    const both = unbindAll("open", undefined, undefined, "keyboard", "dash", ["ShiftLeft", "ShiftRight"]);
    expect(resolveControls("open", both.player).keyboard.dash).toEqual(["Space"]);
    expect(both.message).toBe("Removed Shift from Dash or sprint. Dash or sprint is now Space.");
  });
});

describe("undo of the last change", () => {
  it("a rebind with a swap is undone whole: both actions are back", () => {
    const c = memoryControls("side");
    const before = c.player();
    const e = rebind(c.kind, c.game(), before, "keyboard", "jump", 0, "KeyE");
    expect(c.set(e.player)).toEqual([]);
    const u = undoFor(c.kind, c.game(), before, e)!;
    expect(u).toEqual({ player: {} });
    const back = undoEdit(c.kind, c.game(), u);
    expect(back.issues).toEqual([]);
    expect(back.message).toBe("Undone. Your controls are as they were before that change.");
    expect(c.set(back.player)).toEqual([]);
    expect(c.resolved().keyboard.jump).toEqual(["Space"]);
    expect(c.resolved().keyboard.interact).toEqual(["KeyE"]);
  });

  it("restores only the one change, on top of earlier ones and of the game's own controls", () => {
    const c = memoryControls("side", { game: { keyboard: { jump: ["KeyN"] } } });
    expect(c.set(rebind(c.kind, c.game(), c.player(), "keyboard", "attack", 0, "KeyZ").player)).toEqual([]);
    const before = c.player();
    const removed = unbindAll(c.kind, c.game(), before, "keyboard", "attack", ["Mouse0"]);
    expect(c.set(removed.player)).toEqual([]);
    expect(c.resolved().keyboard.attack).toEqual(["KeyZ"]);
    expect(c.set(undoEdit(c.kind, c.game(), undoFor(c.kind, c.game(), before, removed)!).player)).toEqual([]);
    expect(c.resolved().keyboard.attack).toEqual(["KeyZ", "Mouse0"]);
    expect(c.resolved().keyboard.jump).toEqual(["KeyN"]);
  });

  it("a preset is undone; an edit that changed nothing or was refused offers no undo", () => {
    const c = memoryControls("open");
    const before = c.player();
    const p = presetEdit(c.kind, c.game(), before, "left_handed");
    expect(c.set(p.player)).toEqual([]);
    expect(undoFor(c.kind, c.game(), before, p)).toEqual({ player: {} });
    const same = presetEdit(c.kind, c.game(), {}, "wasd");
    expect(undoFor(c.kind, c.game(), {}, same)).toBeNull();
    const bad = rebind("side", null, {}, "keyboard", "move_up", 0, "Mouse0");
    expect(bad.issues.length).toBeGreaterThan(0);
    expect(undoFor("side", null, {}, bad)).toBeNull();
  });
});
