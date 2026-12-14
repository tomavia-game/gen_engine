/**
 * Pure logic of the design sheet's Controls section (docs/feedback/streams/d-controls.md):
 * which kind of game the sheet is about to make, the rows to show per device, editing by
 * capture (a key, a mouse button or a pad button), the line that says what changed, and the
 * summary line. Thin over the `@gen/spec` controls helpers, free of React so it can be tested.
 */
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

/** A genre whose recipe fixes the view decides it, as in the pipeline. */
const genreView = (genre: string): "side" | "top" | undefined => {
  const v = recipeFor(genre)?.view;
  return v === "side" || v === "top" ? v : undefined;
};

/**
 * The kind of game the sheet is about to make: what the answers (over the questions'
 * defaults, which are intake's reading of the idea) lead to; a side view when they cannot tell.
 */
export function sheetKind(job: Pick<Job, "questions">, answers: Record<string, string>): ControlKind {
  return controlKindOfAnswers({ ...defaultAnswers(job), ...answers }, genreView) ?? "side";
}

export const GROUP_LABELS: Record<ControlGroupId, string> = {
  move: "Move", actions: "Actions", menus: "Menus", camera: "Camera", driving: "Driving", building: "Building",
};
const GROUP_ORDER: ControlGroupId[] = ["move", "actions", "menus", "camera", "driving", "building"];

export interface ControlRow {
  action: ControlAction;
  /** The inputs in force, in slot order. */
  inputs: string[];
  /** Cap text per input. */
  labels: string[];
  /** Whether the creator may change it on this device. */
  editable: boolean;
  /** A derived row: what it follows ("Same as Move up"), or the fixed pad control. */
  note?: string;
  /** Whether the row differs from the usual controls. */
  changed: boolean;
}

export interface ControlGroup {
  id: ControlGroupId;
  label: string;
  rows: ControlRow[];
  /** A line instead of rows (a pad moves with its stick). */
  note?: string;
}

/** The rows of one device, grouped as the pause menu groups them. */
export function controlRows(kind: ControlKind, device: ControlDevice, controls: ControlsSpec | null | undefined): ControlGroup[] {
  const resolved = resolveControls(kind, controls)[device];
  const changed = new Set(changedActions(kind, device, controls));
  const rows: ControlRow[] = [];
  for (const a of controlActions(kind)) {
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
    // A pad action with nothing by default and no way to change it would be an empty, dead row.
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

/** How many slots a row shows: its inputs, plus one empty slot to add another while there is room. */
export function slotCount(row: Pick<ControlRow, "inputs" | "editable">): number {
  return row.editable ? Math.min(row.inputs.length + 1, CONTROL_MAX_INPUTS) : row.inputs.length;
}

const unit = (device: ControlDevice) => (device === "keyboard" ? "key" : "button");
const name = (id: string) => controlAction(id)?.name ?? id;
const join = (device: ControlDevice, inputs: readonly string[]) => inputLabels(device, inputs).join(" and ");

export interface AssignResult {
  controls: ControlsSpec;
  ok: boolean;
  /** One line for the status: what happened, or why nothing did. */
  message: string;
}

/**
 * Put a captured input in an action's slot. A clash is resolved by `assignInput` (the
 * other action takes the key this one gave up) and said in one line; an input that would
 * raise a new issue (kept for the menus, a mouse button for a key-only action) is refused.
 */
export function tryAssign(kind: ControlKind, controls: ControlsSpec, device: ControlDevice, action: string, slot: number, input: string): AssignResult {
  const before = resolveControls(kind, controls)[device];
  const next = assignInput(kind, controls, device, action, slot, input);
  const had = new Set(controlIssues(kind, controls).map((i) => i.message));
  // Any issue the change would add refuses it, also one on another action (taking the only key of a needed action).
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

/** Remove one input from an action; refused when the action needs it. */
export function tryClear(kind: ControlKind, controls: ControlsSpec, device: ControlDevice, action: string, input: string): AssignResult {
  const next = clearInput(kind, controls, device, action, input);
  const issue = controlIssues(kind, next).find((i) => i.action === action && i.code === "unbound");
  if (issue) return { controls, ok: false, message: issue.message };
  const left = resolveControls(kind, next)[device][action] ?? [];
  return { controls: next, ok: true, message: left.length ? `${name(action)} is now ${join(device, left)}.` : `${name(action)} has no ${unit(device)} now.` };
}

/** Plain lines for everything still wrong, de-duplicated; while any is shown the sheet cannot be sent. */
export function issueLines(kind: ControlKind, controls: ControlsSpec | null | undefined): string[] {
  return [...new Set(controlIssues(kind, controls).map((i) => i.message))];
}

/** Set one touch option; the default value is dropped so the set stays sparse. */
export function setTouch(kind: ControlKind, controls: ControlsSpec, patch: TouchOptions): ControlsSpec {
  return sparseControls(kind, { ...controls, touch: { ...(controls.touch ?? {}), ...patch } });
}

export function touchOptions(controls: ControlsSpec | null | undefined): { stick: "left" | "right"; size: "small" | "medium" | "large" } {
  return { ...TOUCH_DEFAULTS, ...(controls?.touch ?? {}) };
}

const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? "" : "s"}`;

/**
 * The preset a device's bindings are closest to (fewest actions that differ; the list's
 * order breaks ties, so the usual layout wins) and how many actions differ from it: the
 * summary names what the creator started from and counts only their own changes.
 */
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

/** The folded section's summary: "The usual controls", "Arrow keys", "WASD, 2 changes", "Swapped face buttons, stick on the right". */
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

/** What the request sends: only what differs from the defaults, and nothing when nothing does. */
export function controlsForRequest(kind: ControlKind, controls: ControlsSpec | null | undefined): ControlsSpec | undefined {
  const c = sparseControls(kind, controls);
  return controlsEmpty(c) ? undefined : c;
}

/** The sheet's controls as the start request sends them, for the kind the answers lead to. */
export function sheetControls(job: Pick<Job, "questions">, answers: Record<string, string>, controls: ControlsSpec): ControlsSpec | undefined {
  return controlsForRequest(sheetKind(job, answers), controls);
}

/**
 * The controls a retry sends with the new job (they are not on the public job, so the browser
 * kept what the sheet sent): fitted to the kind the new sheet's answers lead to, so a set that
 * no longer fits drops what it must instead of failing the retry. Undefined when nothing is left.
 */
export function carryControls(job: Pick<Job, "questions">, answers: Record<string, string>, controls: ControlsSpec | null | undefined): ControlsSpec | undefined {
  if (!controls) return undefined;
  const kind = sheetKind(job, answers);
  return controlsForRequest(kind, fitControls(kind, controls));
}

/** Whether the controls still have an issue, which keeps the sheet from being sent. */
export function controlsBlocked(job: Pick<Job, "questions">, answers: Record<string, string>, controls: ControlsSpec): boolean {
  return issueLines(sheetKind(job, answers), controls).length > 0;
}

/**
 * The line beside the sheet's disabled submit button while the controls have an issue (the
 * Controls section may be folded, so its own list may be out of sight). Null when nothing blocks.
 */
export function controlsBlockedLine(job: Pick<Job, "questions">, answers: Record<string, string>, controls: ControlsSpec): string | null {
  const lines = issueLines(sheetKind(job, answers), controls);
  if (!lines.length) return null;
  return `Fix the controls first (Controls, above): ${lines[0]}${lines.length > 1 ? ` And ${lines.length - 1} more.` : ""}`;
}

/* ------------------------------------------------------------------ capture */

export type Captured = { input: string } | { cancel: true } | null;

/**
 * A key press during capture: Escape cancels; presses with Ctrl, Meta or Alt and keys that
 * cannot be bound are ignored (null), so a browser shortcut never becomes a binding.
 */
export function keyCapture(e: { code: string; ctrlKey?: boolean; metaKey?: boolean; altKey?: boolean }): Captured {
  if (e.code === "Escape") return { cancel: true };
  if (e.ctrlKey || e.metaKey || e.altKey) return null;
  return validInput("keyboard", e.code) ? { input: e.code } : null;
}

/** A mouse button during capture: only for actions that are held buttons (Attack, not Map). */
export function mouseCapture(button: number, action: string): Captured {
  if (button < 0 || button > 2) return null;
  return controlAction(action)?.type === "button" ? { input: `Mouse${button}` } : null;
}

/**
 * What a pointer press does while a key is awaited:
 *   stop  the capturing slot itself was pressed: stop, and swallow its click so it does not start again
 *   pass  another control of the page (a tab, another slot, Generate, a link): stop and let the click
 *         do its own job, so it never turns into a binding of the left mouse button
 *   bind  a mouse button on the rest of the page, for an action that can take one
 *   cancel anything else (a touch tap, a mouse button the action cannot take): stop
 */
export type PointerVerdict = { do: "stop" } | { do: "pass" } | { do: "cancel" } | { do: "bind"; input: string };

export function pointerCapture(p: {
  device: ControlDevice;
  action: string;
  pointerType: string;
  button: number;
  /** The press landed on the slot that is capturing. */
  onSlot: boolean;
  /** The press landed on another interactive element (button, link, input, label, summary, tab). */
  onControl: boolean;
}): PointerVerdict {
  if (p.onSlot) return { do: "stop" };
  if (p.onControl) return { do: "pass" };
  if (p.device !== "keyboard" || p.pointerType !== "mouse") return { do: "cancel" };
  const r = mouseCapture(p.button, p.action);
  return r && "input" in r ? { do: "bind", input: r.input } : { do: "cancel" };
}

/** Elements a press on which is a press on a control of the page, not a mouse button to bind. */
export const CONTROL_SELECTOR = "button, a[href], input, select, textarea, label, summary, [role=tab], [role=button]";

/** The pad button pressed since the last poll (standard mapping); Start cancels. */
export function padCapture(was: readonly boolean[], now: readonly boolean[]): Captured {
  for (let i = 0; i < Math.min(now.length, PAD_INPUTS.length); i++) {
    if (now[i] && !was[i]) return PAD_INPUTS[i] === "Start" ? { cancel: true } : { input: PAD_INPUTS[i]! };
  }
  return null;
}

/* ------------------------------------------------- the creator's play page */

export const SAVED_LINE = "Saved. Everyone who plays this game now gets these controls.";
export const SAVE_FAILED_LINE = "We couldn't save the controls. Please try again.";

/**
 * "Save as this game's controls" from the pause menu: posts the controls and turns the
 * answer into the line the menu shows. The server's own message is shown when it refuses.
 */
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
