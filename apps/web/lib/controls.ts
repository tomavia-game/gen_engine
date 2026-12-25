import {
  CONTROL_MAX_INPUTS, CONTROL_PRESETS, PAD_INPUTS, TOUCH_DEFAULTS, applyPreset, assignInput, changedActions, clearInput, controlAction,
  controlActions, controlIssues, controlKindOfAnswers, controlsEmpty, fitControls, inputLabel, inputLabels, matchingPreset, presetControls, resetControls,
  resolveControls, sparseControls, validInput,
  type ControlAction, type ControlDevice, type ControlGroupId, type ControlKind, type ControlsSpec, type Job, type TouchOptions,
} from "@gen/spec";
import { recipeFor } from "@gen/design/genres";
import { defaultAnswers } from "./sheet";

export { CONTROL_PRESETS, inputLabel, applyPreset, clearInput, controlsEmpty, fitControls, matchingPreset, resetControls, resolveControls };

export type ControlsTab = ControlDevice | "touch";

const genreView = (genre: string): "side" | "top" | undefined => {
  const v = recipeFor(genre)?.view;
  return v === "side" || v === "top" ? v : undefined;
};

export function sheetKind(job: Pick<Job, "questions">, answers: Record<string, string>): ControlKind {
  return controlKindOfAnswers({ ...defaultAnswers(job), ...answers }, genreView) ?? "side";
}

export const GROUP_LABELS: Record<ControlGroupId, string> = {
  move: "Move", actions: "Actions", menus: "Menus", camera: "Camera", driving: "Driving", building: "Building",
};
const GROUP_ORDER: ControlGroupId[] = ["move", "actions", "menus", "camera", "driving", "building"];

export interface ControlRow {
  action: ControlAction;
  inputs: string[];
  labels: string[];
  editable: boolean;
  note?: string;
  changed: boolean;
}

export interface ControlGroup {
  id: ControlGroupId;
  label: string;
  rows: ControlRow[];
  note?: string;
}

export function controlRows(kind: ControlKind, device: ControlDevice, controls: ControlsSpec | null | undefined): ControlGroup[] {
  const resolved = resolveControls(kind, controls)[device];
  const changed = new Set(changedActions(kind, device, controls));
  const rows: ControlRow[] = [];
  for (const a of controlActions(kind)) {
    if (a.id === "power" && !resolved.power?.length) continue;
    if (a.follows) {
      const followed = controlAction(a.follows)!;
      if (device === "gamepad" && a.padFixed) {
        rows.push({ action: a, inputs: [a.padFixed], labels: inputLabels(device, [a.padFixed]), editable: false, note: a.padFixed === "LS" ? "The left stick" : "Fixed on a controller", changed: false });
        continue;
      }
      const inputs = resolved[a.follows];
      if (!inputs) continue;
      rows.push({ action: a, inputs, labels: inputLabels(device, inputs), editable: false, note: `Same as ${followed.name}`, changed: changed.has(a.follows) });
      continue;
    }
    const inputs = resolved[a.id];
    if (!inputs) continue;
    if (!inputs.length && !a.rebind.includes(device)) continue;
    rows.push({ action: a, inputs, labels: inputLabels(device, inputs), editable: a.rebind.includes(device), changed: changed.has(a.id) });
  }
  const groups: ControlGroup[] = [];
  for (const id of GROUP_ORDER) {
    const mine = rows.filter((r) => r.action.group === id);
    if (id === "move" && device === "gamepad") {
      groups.push({ id, label: GROUP_LABELS[id], rows: [], note: "Move with the left stick." });
      continue;
    }
    if (mine.length) groups.push({ id, label: GROUP_LABELS[id], rows: mine });
  }
  return groups;
}

export function slotCount(row: Pick<ControlRow, "inputs" | "editable">): number {
  return row.editable ? Math.min(row.inputs.length + 1, CONTROL_MAX_INPUTS) : row.inputs.length;
}

const unit = (device: ControlDevice) => (device === "keyboard" ? "key" : "button");
const name = (id: string) => controlAction(id)?.name ?? id;
const join = (device: ControlDevice, inputs: readonly string[]) => inputLabels(device, inputs).join(" and ");

export interface AssignResult {
  controls: ControlsSpec;
  ok: boolean;
  message: string;
}

export function tryAssign(kind: ControlKind, controls: ControlsSpec, device: ControlDevice, action: string, slot: number, input: string): AssignResult {
  const before = resolveControls(kind, controls)[device];
  const next = assignInput(kind, controls, device, action, slot, input);
  const had = new Set(controlIssues(kind, controls).map((i) => i.message));
  const fresh = controlIssues(kind, next).filter((i) => !had.has(i.message));
  if (fresh.length) return { controls, ok: false, message: fresh[0]!.message };
  const after = resolveControls(kind, next)[device];
  const parts = [`${name(action)} is now ${join(device, after[action] ?? [])}.`];
  for (const [id, was] of Object.entries(before)) {
    if (id === action) continue;
    const now = after[id] ?? [];
    if (now.length === was.length && now.every((x, i) => x === was[i])) continue;
    const gained = now.filter((x) => !was.includes(x));
    if (gained.length) parts.push(`${name(id)} moved to ${join(device, gained)}.`);
    else if (!now.length) parts.push(`${name(id)} has no ${unit(device)} now.`);
    else parts.push(`${name(id)} keeps ${join(device, now)}.`);
  }
  return { controls: next, ok: true, message: parts.join(" ") };
}

export function tryClear(kind: ControlKind, controls: ControlsSpec, device: ControlDevice, action: string, input: string): AssignResult {
  const next = clearInput(kind, controls, device, action, input);
  const issue = controlIssues(kind, next).find((i) => i.action === action && i.code === "unbound");
  if (issue) return { controls, ok: false, message: issue.message };
  const left = resolveControls(kind, next)[device][action] ?? [];
  return { controls: next, ok: true, message: left.length ? `${name(action)} is now ${join(device, left)}.` : `${name(action)} has no ${unit(device)} now.` };
}

export function issueLines(kind: ControlKind, controls: ControlsSpec | null | undefined): string[] {
  return [...new Set(controlIssues(kind, controls).map((i) => i.message))];
}

export function setTouch(kind: ControlKind, controls: ControlsSpec, patch: TouchOptions): ControlsSpec {
  return sparseControls(kind, { ...controls, touch: { ...(controls.touch ?? {}), ...patch } });
}

export function touchOptions(controls: ControlsSpec | null | undefined): { stick: "left" | "right"; size: "small" | "medium" | "large" } {
  return { ...TOUCH_DEFAULTS, ...(controls?.touch ?? {}) };
}

const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? "" : "s"}`;

export function nearestPreset(kind: ControlKind, device: ControlDevice, controls: ControlsSpec | null | undefined): { id: string; name: string; changes: number } {
  const mine = resolveControls(kind, controls)[device];
  let best: { id: string; name: string; changes: number } | null = null;
  for (const p of CONTROL_PRESETS) {
    if (p.device !== device) continue;
    const theirs = resolveControls(kind, presetControls(p.id, kind))[device];
    const changes = Object.keys(theirs).filter((id) => JSON.stringify(theirs[id]) !== JSON.stringify(mine[id])).length;
    if (!best || changes < best.changes) best = { id: p.id, name: device === "gamepad" && p.id === "pad_standard" ? "Controller" : p.name, changes };
  }
  return best!;
}

export function controlsSummaryLine(kind: ControlKind, controls: ControlsSpec | null | undefined): string {
  const c = sparseControls(kind, controls);
  if (controlsEmpty(c)) return "The usual controls";
  const parts: string[] = [];
  const keys = changedActions(kind, "keyboard", c).length;
  const pad = changedActions(kind, "gamepad", c).length;
  for (const [device, n] of [["keyboard", keys], ["gamepad", pad]] as const) {
    if (!n) continue;
    const near = nearestPreset(kind, device, c);
    parts.push(near.changes ? `${near.name}, ${plural(near.changes, "change")}` : near.name);
  }
  const t = touchOptions(c);
  if (t.stick !== TOUCH_DEFAULTS.stick) parts.push("stick on the right");
  if (t.size !== TOUCH_DEFAULTS.size) parts.push(`${t.size} touch buttons`);
  const line = parts.join(", ");
  return line.charAt(0).toUpperCase() + line.slice(1);
}

export function controlsForRequest(kind: ControlKind, controls: ControlsSpec | null | undefined): ControlsSpec | undefined {
  const c = sparseControls(kind, controls);
  return controlsEmpty(c) ? undefined : c;
}

export function sheetControls(job: Pick<Job, "questions">, answers: Record<string, string>, controls: ControlsSpec): ControlsSpec | undefined {
  return controlsForRequest(sheetKind(job, answers), controls);
}

export function carryControls(job: Pick<Job, "questions">, answers: Record<string, string>, controls: ControlsSpec | null | undefined): ControlsSpec | undefined {
  if (!controls) return undefined;
  const kind = sheetKind(job, answers);
  return controlsForRequest(kind, fitControls(kind, controls));
}

export function controlsBlocked(job: Pick<Job, "questions">, answers: Record<string, string>, controls: ControlsSpec): boolean {
  return issueLines(sheetKind(job, answers), controls).length > 0;
}

export function controlsBlockedLine(job: Pick<Job, "questions">, answers: Record<string, string>, controls: ControlsSpec): string | null {
  const lines = issueLines(sheetKind(job, answers), controls);
  if (!lines.length) return null;
  return `Fix the controls first (Controls, above): ${lines[0]}${lines.length > 1 ? ` And ${lines.length - 1} more.` : ""}`;
}

export type Captured = { input: string } | { cancel: true } | null;

export function keyCapture(e: { code: string; ctrlKey?: boolean; metaKey?: boolean; altKey?: boolean }): Captured {
  if (e.code === "Escape") return { cancel: true };
  if (e.ctrlKey || e.metaKey || e.altKey) return null;
  return validInput("keyboard", e.code) ? { input: e.code } : null;
}

export function mouseCapture(button: number, action: string): Captured {
  if (button < 0 || button > 2) return null;
  return controlAction(action)?.type === "button" ? { input: `Mouse${button}` } : null;
}

export type PointerVerdict = { do: "stop" } | { do: "pass" } | { do: "cancel" } | { do: "bind"; input: string };

export function pointerCapture(p: {
  device: ControlDevice;
  action: string;
  pointerType: string;
  button: number;
  onSlot: boolean;
  onControl: boolean;
}): PointerVerdict {
  if (p.onSlot) return { do: "stop" };
  if (p.onControl) return { do: "pass" };
  if (p.device !== "keyboard" || p.pointerType !== "mouse") return { do: "cancel" };
  const r = mouseCapture(p.button, p.action);
  return r && "input" in r ? { do: "bind", input: r.input } : { do: "cancel" };
}

export const CONTROL_SELECTOR = "button, a[href], input, select, textarea, label, summary, [role=tab], [role=button]";

export function padCapture(was: readonly boolean[], now: readonly boolean[]): Captured {
  for (let i = 0; i < Math.min(now.length, PAD_INPUTS.length); i++) {
    if (now[i] && !was[i]) return PAD_INPUTS[i] === "Start" ? { cancel: true } : { input: PAD_INPUTS[i]! };
  }
  return null;
}

export const SAVED_LINE = "Saved. Everyone who plays this game now gets these controls.";
export const SAVE_FAILED_LINE = "We couldn't save the controls. Please try again.";

export async function saveControlsLine(
  client: { saveControls(id: string, editToken: string, controls: ControlsSpec): Promise<unknown> },
  gameId: string,
  editToken: string,
  controls: ControlsSpec,
): Promise<{ ok: boolean; message: string }> {
  try {
    await client.saveControls(gameId, editToken, controls);
    return { ok: true, message: SAVED_LINE };
  } catch (err) {
    const message = err instanceof Error && err.name === "ApiError" && err.message ? err.message : SAVE_FAILED_LINE;
    return { ok: false, message };
  }
}
