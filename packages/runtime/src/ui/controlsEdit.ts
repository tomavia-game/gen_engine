import {
  CONTROL_DEFAULTS, CONTROL_DEVICES, CONTROL_MAX_INPUTS, CONTROL_PRESETS, applyPreset, assignInput, clearInput, controlAction, setBinding,
  controlActions, controlIssues, hasPower, inputLabel, inputLabels, mergeControls, powerIssues, resolveControls, withPower,
  type ControlDevice, type ControlGroupId, type ControlIssue, type ControlKind, type ControlsSpec, type GameSpec, type TouchOptions,
} from "@gen/spec";
import type { InputKind } from "../contracts";
import { ACTION_BUTTON, type Action } from "../input/bindings";
import { powerPressed } from "../input/relevance";

export type ControlsTab = ControlDevice | "touch";

export function tabFor(kind: InputKind): ControlsTab {
  return kind === "gamepad" ? "gamepad" : kind === "touch" ? "touch" : "keyboard";
}

export const TAB_NAMES: Record<ControlsTab, string> = { keyboard: "Keyboard and mouse", gamepad: "Controller", touch: "Touch" };

const same = (a: readonly string[] | undefined, b: readonly string[] | undefined) =>
  (a?.length ?? 0) === (b?.length ?? 0) && (a ?? []).every((x, i) => x === b![i]);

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

export interface ControlRow {
  id: string;
  name: string;
  inputs: string[];
  labels: string[];
  capInputs?: string[][];
  editable: boolean;
  follows?: string;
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

export function usedActions(spec: GameSpec, relevant: number): (id: string) => boolean {
  const used = usedInGame(spec, relevant);
  return (id) => (id === "power" ? powerPressed(spec) : used(id));
}

function usedInGame(spec: GameSpec, relevant: number): (id: string) => boolean {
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

export function controlRows(
  kind: ControlKind, device: ControlDevice, inForce: { keyboard: Record<string, string[]>; gamepad: Record<string, string[]> },
  used: (id: string) => boolean = () => true, names: Partial<Record<string, string>> = {},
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
      if (!editable && !inputs.length) continue;
      if (editable && !inputs.length && !(defaults[a.id]!.length) && device === "gamepad" && kind !== "open") continue;
      const caps = capGroups(device, inputs);
      push(a.group, { id: a.id, name: names[a.id] || a.name, inputs, labels: caps.map((c) => c.label), capInputs: caps.map((c) => c.inputs), editable });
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

export interface ControlsEdit {
  player: ControlsSpec;
  issues: ControlIssue[];
  message: string;
}

const nameOf = (id: string) => controlAction(id)?.name ?? id;
const keysText = (device: ControlDevice, inputs: readonly string[]) => inputLabels(device, inputs).join(" or ");
const noKey = (device: ControlDevice) => (device === "keyboard" ? "key" : "button");

function edit(kind: ControlKind, game: ControlsSpec | null | undefined, next: ControlsSpec, message: string): ControlsEdit {
  const issues = [...controlIssues(kind, next), ...(hasPower(kind, game) ? powerIssues(kind, next) : [])];
  return { player: playerLayer(kind, game, next), issues, message: issues.length ? issues[0]!.message : message };
}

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

export function unbind(
  kind: ControlKind, game: ControlsSpec | null | undefined, player: ControlsSpec | null | undefined,
  device: ControlDevice, action: string, input: string,
): ControlsEdit {
  const merged = mergeControls(game, player);
  const next = clearInput(kind, merged, device, action, input);
  const now = resolveControls(kind, next)[device][action] ?? [];
  const rest = now.length ? `${nameOf(action)} is now ${keysText(device, now)}.` : `${nameOf(action)} has no ${noKey(device)} now.`;
  return edit(kind, game, next, `${keysText(device, [input])} was removed from ${nameOf(action)}. ${rest}`);
}

export function unbindAll(
  kind: ControlKind, game: ControlsSpec | null | undefined, player: ControlsSpec | null | undefined,
  device: ControlDevice, action: string, inputs: readonly string[],
): ControlsEdit {
  const merged = mergeControls(game, player);
  const mine = resolveControls(kind, merged)[device][action] ?? [];
  const next = setBinding(kind, merged, device, action, mine.filter((x) => !inputs.includes(x)));
  const now = resolveControls(kind, next)[device][action] ?? [];
  const rest = now.length ? `${nameOf(action)} is now ${keysText(device, now)}.` : `${nameOf(action)} has no ${noKey(device)} now.`;
  return edit(kind, game, next, `${keysText(device, inputs)} was removed from ${nameOf(action)}. ${rest}`);
}

export function presetEdit(kind: ControlKind, game: ControlsSpec | null | undefined, player: ControlsSpec | null | undefined, presetId: string): ControlsEdit {
  const merged = mergeControls(game, player);
  const p = CONTROL_PRESETS.find((x) => x.id === presetId);
  const plain = applyPreset(kind, merged, presetId);
  const next = hasPower(kind, game) ? withPower(kind, plain) : plain;
  return edit(kind, game, next, p ? `You are using the ${p.name} layout now.` : "Nothing changed.");
}

export function setTouch(kind: ControlKind, game: ControlsSpec | null | undefined, player: ControlsSpec | null | undefined, patch: TouchOptions): ControlsEdit {
  const merged = mergeControls(game, player);
  const next: ControlsSpec = { ...merged, touch: { ...(merged.touch ?? {}), ...patch } };
  const t = resolveControls(kind, next).touch;
  const msg = patch.stick ? `The stick is on the ${t.stick} now, and the buttons are on the ${t.stick === "left" ? "right" : "left"}.` : `The touch buttons are ${t.size} now.`;
  return edit(kind, game, next, msg);
}

export interface ControlsUndo {
  player: ControlsSpec;
}

export function undoFor(kind: ControlKind, game: ControlsSpec | null | undefined, before: ControlsSpec, edit: ControlsEdit): ControlsUndo | null {
  if (edit.issues.length) return null;
  const was = resolveControls(kind, game, before);
  const now = resolveControls(kind, game, edit.player);
  return JSON.stringify(was) === JSON.stringify(now) ? null : { player: before };
}

export function undoEdit(kind: ControlKind, game: ControlsSpec | null | undefined, undo: ControlsUndo): ControlsEdit {
  const issues = controlIssues(kind, mergeControls(game, undo.player));
  return { player: undo.player, issues, message: issues.length ? issues[0]!.message : "The last change was undone." };
}

export function canAdd(inputs: readonly string[]): boolean {
  return inputs.length < CONTROL_MAX_INPUTS;
}

export function capturePrompt(device: ControlDevice, action: string): string {
  return device === "keyboard"
    ? `Press the new key or mouse button for ${nameOf(action)}. Press Escape to cancel.`
    : `Press the new button for ${nameOf(action)}. Press Start to cancel.`;
}

export function focusAfterEdit(action: string, slot: number): string[] {
  const change = `[data-gx-ctl-change="${action}"]`;
  return [...(slot > 0 ? [`[data-gx-ctl-add="${action}"]`] : []), change, `[data-gx-ctl-row="${action}"] [data-gx-ctl-remove]`];
}
