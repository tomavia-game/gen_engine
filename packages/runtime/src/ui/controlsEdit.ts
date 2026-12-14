/**
 * Pure editing for Pause, Controls (`screens/Controls.tsx`; docs/feedback/streams/d-controls.md).
 *
 * The editing helpers in `@gen/spec` work on one sparse set on top of the engine's
 * defaults; `ControlsChoice.set` takes the player's layer on top of the game's own. So the
 * screen edits the merged set (`mergeControls(game, player)`) and hands `set` the layer
 * that reproduces it on top of the game (`playerLayer`). Everything here is pure and
 * tested in `controlsEdit.test.ts`; the screen only draws and calls.
 */
import {
  CONTROL_DEFAULTS, CONTROL_DEVICES, CONTROL_MAX_INPUTS, CONTROL_PRESETS, applyPreset, assignInput, clearInput, controlAction, setBinding,
  controlActions, controlIssues, inputLabel, inputLabels, mergeControls, resolveControls,
  type ControlDevice, type ControlGroupId, type ControlIssue, type ControlKind, type ControlsSpec, type GameSpec, type TouchOptions,
} from "@gen/spec";
import type { InputKind } from "../contracts";
import { ACTION_BUTTON, type Action } from "../input/bindings";

/** The tabs of the screen: the two devices that bind, and the touch layout options. */
export type ControlsTab = ControlDevice | "touch";

export function tabFor(kind: InputKind): ControlsTab {
  return kind === "gamepad" ? "gamepad" : kind === "touch" ? "touch" : "keyboard";
}

export const TAB_NAMES: Record<ControlsTab, string> = { keyboard: "Keyboard and mouse", gamepad: "Controller", touch: "Touch" };

const same = (a: readonly string[] | undefined, b: readonly string[] | undefined) =>
  (a?.length ?? 0) === (b?.length ?? 0) && (a ?? []).every((x, i) => x === b![i]);

/**
 * The player's layer that, on top of the game's own controls, gives `merged` (a sparse set
 * on top of the engine's defaults). An action is in the layer when its inputs in force
 * under `merged` differ from the game's alone; that covers an action the game changed and
 * the player put back to the engine's default. Touch options likewise, field by field.
 */
export function playerLayer(kind: ControlKind, game: ControlsSpec | null | undefined, merged: ControlsSpec): ControlsSpec {
  const base = resolveControls(kind, game);
  const want = resolveControls(kind, merged);
  const out: ControlsSpec = {};
  for (const d of CONTROL_DEVICES) {
    const diff: Record<string, string[]> = {};
    for (const id of Object.keys(want[d])) if (!same(want[d][id], base[d][id])) diff[id] = [...want[d][id]!];
    if (Object.keys(diff).length) out[d] = diff;
  }
  const touch: TouchOptions = {};
  if (want.touch.stick !== base.touch.stick) touch.stick = want.touch.stick;
  if (want.touch.size !== base.touch.size) touch.size = want.touch.size;
  if (touch.stick || touch.size) out.touch = touch;
  return out;
}

/* -------------------------------------------------------------------- rows */

export interface ControlRow {
  /** Action id (or "move" for the pad's one stick row). */
  id: string;
  name: string;
  /** The inputs that do it on this device (the followed action's for a derived row). */
  inputs: string[];
  /** Cap text for each input (both Shift keys read as one "Shift"). */
  labels: string[];
  /**
   * The inputs each cap stands for, in the order of `labels` (an editable row's remove
   * button takes all of them off): ["ShiftLeft", "ShiftRight"] under "Shift".
   */
  capInputs?: string[][];
  /** The player can change it on this device. */
  editable: boolean;
  /** A derived row: the name of the action it follows ("Move up"). */
  follows?: string;
  /** Why a read-only row cannot be changed, in plain words. */
  note?: string;
}

export interface ControlGroup {
  id: ControlGroupId;
  title: string;
  rows: ControlRow[];
}

export const GROUP_TITLES: Record<ControlGroupId, string> = {
  move: "Move", actions: "Actions", menus: "Menus", camera: "Camera", driving: "Driving", building: "Building",
};

/** Pad controls of actions a pad cannot rebind (the stick, Start, Back). */
function padFixed(kind: ControlKind, id: string): string[] | null {
  switch (id) {
    case "pause": return ["Start"];
    case "help": return kind === "open" ? ["Back (hold)"] : ["LS"];
    case "map": return kind === "open" ? ["Back"] : null;
    case "camera_left":
    case "camera_right": return ["RS"];
    default: return null;
  }
}

/**
 * Which actions of a kind this game can use, where that is cheap to know: classic games
 * hide a button the game has no use for (the HUD's button mask, widened by what the spec
 * could still give the player), open worlds hide driving without vehicles and building
 * without blocks, and the arsenal's keys without an arsenal. A rebindable action the game
 * uses is never hidden.
 */
export function usedActions(spec: GameSpec, relevant: number): (id: string) => boolean {
  if (spec.open) {
    const vehicles = (spec.vehicles?.length ?? 0) > 0;
    const blocks = (spec.blocks?.length ?? 0) > 0;
    const arsenal = !!spec.open.arsenal;
    return (id) => {
      const a = controlAction(id);
      if (a?.group === "driving") return vehicles;
      if (a?.group === "building" || id === "build") return blocks;
      if (id === "reload" || id === "next" || id === "prev") return arsenal;
      return true;
    };
  }
  const weapons = spec.weapons.length > 0;
  const could: Partial<Record<Action, boolean>> = {
    jump: spec.meta.view === "side",
    attack: weapons, secondary: weapons, special: weapons,
    dash: true, interact: true, item: spec.items.length > 0,
  };
  return (id) => {
    const bit = ACTION_BUTTON[id as Exclude<Action, "pause">];
    if (bit === undefined) return true;
    return (relevant & bit) !== 0 || !!could[id as Action];
  };
}

/**
 * The rows the screen lists for a kind and device, grouped as the action table groups them.
 * `inForce` is the bindings in force (`ControlsChoice.resolved()`).
 */
export function controlRows(
  kind: ControlKind, device: ControlDevice, inForce: { keyboard: Record<string, string[]>; gamepad: Record<string, string[]> },
  used: (id: string) => boolean = () => true,
): ControlGroup[] {
  const binds = inForce[device];
  const defaults = CONTROL_DEFAULTS[kind][device];
  const groups = new Map<ControlGroupId, ControlRow[]>();
  const push = (g: ControlGroupId, r: ControlRow) => groups.set(g, [...(groups.get(g) ?? []), r]);
  let padMove = false;
  for (const a of controlActions(kind)) {
    if (!used(a.id)) continue;
    if (a.follows) {
      const from = controlAction(a.follows);
      const inputs = device === "gamepad" && a.padFixed ? [a.padFixed] : [...(binds[a.follows] ?? [])];
      if (!inputs.length) continue;
      const labels = device === "gamepad" && a.padFixed ? [a.padFixed === "LS" ? "Left stick" : a.padFixed] : inputLabels(device, inputs);
      push(a.group, { id: a.id, name: a.name, inputs, labels, editable: false, follows: from?.name ?? a.follows, note: `Same as ${from?.name ?? a.follows}.` });
      continue;
    }
    if (a.id in defaults) {
      const inputs = [...(binds[a.id] ?? [])];
      const editable = a.rebind.includes(device);
      // A pad action with no button by default (Bag, Jump in top view) has nothing to show unless the player gave it one.
      if (!editable && !inputs.length) continue;
      if (editable && !inputs.length && !(defaults[a.id]!.length) && device === "gamepad" && kind !== "open") continue;
      const caps = capGroups(device, inputs);
      push(a.group, { id: a.id, name: a.name, inputs, labels: caps.map((c) => c.label), capInputs: caps.map((c) => c.inputs), editable });
      continue;
    }
    if (device === "gamepad") {
      if (a.type === "move") {
        if (padMove) continue;
        padMove = true;
        const labels = kind === "open" ? ["Left stick"] : ["Left stick", "D-pad"];
        push(a.group, { id: "move", name: "Move", inputs: [], labels, editable: false, note: "Cannot be changed on a controller." });
        continue;
      }
      const fixed = padFixed(kind, a.id);
      if (fixed) push(a.group, { id: a.id, name: a.name, inputs: [], labels: fixed, editable: false, note: "Cannot be changed on a controller." });
    }
  }
  const order: ControlGroupId[] = ["move", "actions", "menus", "camera", "driving", "building"];
  return order.filter((g) => groups.has(g)).map((g) => ({ id: g, title: GROUP_TITLES[g], rows: groups.get(g)! }));
}

/**
 * An action's inputs grouped by the cap that shows them, as `inputLabels` labels them: one
 * entry per label, with every input that label stands for.
 */
export function capGroups(device: ControlDevice, inputs: readonly string[]): { label: string; inputs: string[] }[] {
  const bothShifts = device === "keyboard" && inputs.includes("ShiftLeft") && inputs.includes("ShiftRight");
  const out: { label: string; inputs: string[] }[] = [];
  for (const input of inputs) {
    const label = bothShifts && (input === "ShiftLeft" || input === "ShiftRight") ? "Shift" : inputLabel(device, input);
    const at = out.find((g) => g.label === label);
    if (at) at.inputs.push(input);
    else out.push({ label, inputs: [input] });
  }
  return out;
}

/* ----------------------------------------------------------------- editing */

/** One edit: the player's new layer, what is wrong with it (nothing changes then), and one plain line. */
export interface ControlsEdit {
  player: ControlsSpec;
  issues: ControlIssue[];
  message: string;
}

const nameOf = (id: string) => controlAction(id)?.name ?? id;
const keysText = (device: ControlDevice, inputs: readonly string[]) => inputLabels(device, inputs).join(" or ");
const noKey = (device: ControlDevice) => (device === "keyboard" ? "key" : "button");

function edit(kind: ControlKind, game: ControlsSpec | null | undefined, next: ControlsSpec, message: string): ControlsEdit {
  const issues = controlIssues(kind, next);
  return { player: playerLayer(kind, game, next), issues, message: issues.length ? issues[0]!.message : message };
}

/** What else changed on a device between two merged sets, one short sentence per action. */
function moved(kind: ControlKind, device: ControlDevice, before: ControlsSpec, after: ControlsSpec, except: string): string[] {
  const b = resolveControls(kind, before)[device];
  const a = resolveControls(kind, after)[device];
  const out: string[] = [];
  for (const id of Object.keys(a)) {
    if (id === except || same(a[id], b[id])) continue;
    const gained = a[id]!.filter((x) => !b[id]!.includes(x));
    if (!a[id]!.length) out.push(`${nameOf(id)} has no ${noKey(device)} now.`);
    else if (gained.length) out.push(`${nameOf(id)} moved to ${keysText(device, gained)}.`);
    else out.push(`${nameOf(id)} is now ${keysText(device, a[id]!)}.`);
  }
  return out;
}

/**
 * Put a pressed input in slot `slot` of an action (slot = the number of inputs adds one).
 * Another action that held it gets the key this one gave up, or loses it; the message says so.
 */
export function rebind(
  kind: ControlKind, game: ControlsSpec | null | undefined, player: ControlsSpec | null | undefined,
  device: ControlDevice, action: string, slot: number, input: string,
): ControlsEdit {
  const merged = mergeControls(game, player);
  const had = resolveControls(kind, merged)[device][action] ?? [];
  if (had[slot] === input || (slot >= had.length && had.includes(input))) {
    return { player: playerLayer(kind, game, merged), issues: [], message: `${nameOf(action)} is already ${keysText(device, [input])}.` };
  }
  const next = assignInput(kind, merged, device, action, slot, input);
  const now = resolveControls(kind, next)[device][action] ?? [];
  const lines = [`${nameOf(action)} is now ${keysText(device, now)}.`, ...moved(kind, device, merged, next, action)];
  return edit(kind, game, next, lines.join(" "));
}

/** Take one input off an action. A needed action's last key stays, and the issue says why. */
export function unbind(
  kind: ControlKind, game: ControlsSpec | null | undefined, player: ControlsSpec | null | undefined,
  device: ControlDevice, action: string, input: string,
): ControlsEdit {
  const merged = mergeControls(game, player);
  const next = clearInput(kind, merged, device, action, input);
  const now = resolveControls(kind, next)[device][action] ?? [];
  const rest = now.length ? `${nameOf(action)} is now ${keysText(device, now)}.` : `${nameOf(action)} has no ${noKey(device)} now.`;
  return edit(kind, game, next, `Removed ${keysText(device, [input])} from ${nameOf(action)}. ${rest}`);
}

/** Take several inputs off an action at once (the inputs under one cap). */
export function unbindAll(
  kind: ControlKind, game: ControlsSpec | null | undefined, player: ControlsSpec | null | undefined,
  device: ControlDevice, action: string, inputs: readonly string[],
): ControlsEdit {
  const merged = mergeControls(game, player);
  const mine = resolveControls(kind, merged)[device][action] ?? [];
  const next = setBinding(kind, merged, device, action, mine.filter((x) => !inputs.includes(x)));
  const now = resolveControls(kind, next)[device][action] ?? [];
  const rest = now.length ? `${nameOf(action)} is now ${keysText(device, now)}.` : `${nameOf(action)} has no ${noKey(device)} now.`;
  return edit(kind, game, next, `Removed ${keysText(device, inputs)} from ${nameOf(action)}. ${rest}`);
}

/** Use a preset for its device; the other device and the touch options stay. */
export function presetEdit(kind: ControlKind, game: ControlsSpec | null | undefined, player: ControlsSpec | null | undefined, presetId: string): ControlsEdit {
  const merged = mergeControls(game, player);
  const p = CONTROL_PRESETS.find((x) => x.id === presetId);
  const next = applyPreset(kind, merged, presetId);
  return edit(kind, game, next, p ? `Using the ${p.name} layout.` : "Nothing changed.");
}

/** Change a touch option (stick side, button size). */
export function setTouch(kind: ControlKind, game: ControlsSpec | null | undefined, player: ControlsSpec | null | undefined, patch: TouchOptions): ControlsEdit {
  const merged = mergeControls(game, player);
  const next: ControlsSpec = { ...merged, touch: { ...(merged.touch ?? {}), ...patch } };
  const t = resolveControls(kind, next).touch;
  const msg = patch.stick ? `The stick is on the ${t.stick}, the buttons on the ${t.stick === "left" ? "right" : "left"}.` : `Touch buttons are ${t.size} now.`;
  return edit(kind, game, next, msg);
}

/* -------------------------------------------------------------------- undo */

/**
 * What Undo puts back after one change (a rebind, a removed key, a preset): the player's
 * layer as it was before that change. The screen offers it in the status line until the next
 * change; Undo itself offers nothing (no redo).
 */
export interface ControlsUndo {
  player: ControlsSpec;
}

/** The Undo an applied edit offers: the layer before it, or null when the edit changed nothing in force. */
export function undoFor(kind: ControlKind, game: ControlsSpec | null | undefined, before: ControlsSpec, edit: ControlsEdit): ControlsUndo | null {
  if (edit.issues.length) return null;
  const was = resolveControls(kind, game, before);
  const now = resolveControls(kind, game, edit.player);
  return JSON.stringify(was) === JSON.stringify(now) ? null : { player: before };
}

/** The edit that restores the player's controls to what they were before the undone change. */
export function undoEdit(kind: ControlKind, game: ControlsSpec | null | undefined, undo: ControlsUndo): ControlsEdit {
  const issues = controlIssues(kind, mergeControls(game, undo.player));
  return { player: undo.player, issues, message: issues.length ? issues[0]!.message : "Undone. Your controls are as they were before that change." };
}

/** Whether an action can take another input on a device. */
export function canAdd(inputs: readonly string[]): boolean {
  return inputs.length < CONTROL_MAX_INPUTS;
}

/** The capture line: what to press, and how to stop. */
export function capturePrompt(device: ControlDevice, action: string): string {
  return device === "keyboard"
    ? `Press the new key or mouse button for ${nameOf(action)}. Press Escape to stop.`
    : `Press the new button for ${nameOf(action)}. Press Start to stop.`;
}

/**
 * Where the keyboard focus goes after an edit of a row: the button that started a capture
 * (Change for slot 0, else "+"), then the row's Change, then its first remove button. The
 * first that exists wins (a full row has no "+"; a row being captured has no buttons yet).
 */
export function focusAfterEdit(action: string, slot: number): string[] {
  const change = `[data-gx-ctl-change="${action}"]`;
  return [...(slot > 0 ? [`[data-gx-ctl-add="${action}"]`] : []), change, `[data-gx-ctl-row="${action}"] [data-gx-ctl-remove]`];
}
