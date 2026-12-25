import { z } from "zod";

export type ControlKind = "side" | "top" | "open";
export type ControlDevice = "keyboard" | "gamepad";
export const CONTROL_DEVICES: readonly ControlDevice[] = ["keyboard", "gamepad"];

export const CONTROL_MAX_INPUTS = 3;

const BindingMap = z.record(z.string().max(24), z.array(z.string().max(16)).max(CONTROL_MAX_INPUTS));

export const TouchOptions = z.object({
  stick: z.enum(["left", "right"]).optional(),
  size: z.enum(["small", "medium", "large"]).optional(),
});
export type TouchOptions = z.infer<typeof TouchOptions>;

export const ControlsSpec = z.object({
  keyboard: BindingMap.optional(),
  gamepad: BindingMap.optional(),
  touch: TouchOptions.optional(),
});
export type ControlsSpec = z.infer<typeof ControlsSpec>;

export interface ResolvedControls {
  kind: ControlKind;
  keyboard: Record<string, string[]>;
  gamepad: Record<string, string[]>;
  touch: { stick: "left" | "right"; size: "small" | "medium" | "large" };
}

export const TOUCH_DEFAULTS: ResolvedControls["touch"] = { stick: "left", size: "medium" };

export function controlKind(spec: { open?: unknown; meta: { view: "side" | "top" } }): ControlKind {
  return spec.open ? "open" : spec.meta.view;
}

export const OPEN_WORLD_GENRES: readonly string[] = ["city_sandbox", "survival_sandbox", "open_adventure"];

export function controlKindOfAnswers(
  answers: Readonly<Record<string, string | undefined>>,
  genreView?: (genre: string) => "side" | "top" | undefined,
): ControlKind | null {
  const genre = answers.genre ?? "";
  if (answers.view === "open" || answers.structure === "open_world" || OPEN_WORLD_GENRES.includes(genre)) return "open";
  const fixed = genre && genreView ? genreView(genre) : undefined;
  if (fixed) return fixed;
  if (answers.view === "side" || answers.view === "top") return answers.view;
  return null;
}

export type ControlType = "move" | "button" | "intent" | "turn" | "system";

export type ControlGroupId = "move" | "actions" | "menus" | "camera" | "driving" | "building";

export type ControlContext = "foot" | "vehicle" | "build";
export const CONTROL_CONTEXTS: readonly ControlContext[] = ["foot", "vehicle", "build"];

export interface ControlAction {
  id: string;
  name: string;
  type: ControlType;
  group: ControlGroupId;
  kinds: readonly ControlKind[];
  required: readonly ControlKind[];
  rebind: readonly ControlDevice[];
  contexts: readonly ControlContext[];
  splitFrom?: string;
  follows?: string;
  padFixed?: string;
}

const ALL: readonly ControlKind[] = ["side", "top", "open"];
const OPEN: readonly ControlKind[] = ["open"];
const BOTH: readonly ControlDevice[] = ["keyboard", "gamepad"];
const KEYS: readonly ControlDevice[] = ["keyboard"];
const NONE: readonly ControlDevice[] = [];

const EVERY: readonly ControlContext[] = ["foot", "vehicle", "build"];
const FOOT_BUILD: readonly ControlContext[] = ["foot", "build"];
const FOOT_VEHICLE: readonly ControlContext[] = ["foot", "vehicle"];
const VEHICLE: readonly ControlContext[] = ["vehicle"];
const BUILD: readonly ControlContext[] = ["build"];

const act = (
  id: string, name: string, type: ControlType, group: ControlGroupId, kinds: readonly ControlKind[],
  required: readonly ControlKind[], rebind: readonly ControlDevice[], contexts: readonly ControlContext[], extra: Partial<ControlAction> = {},
): ControlAction => ({ id, name, type, group, kinds, required, rebind, contexts, ...extra });

export const CONTROL_ACTIONS: readonly ControlAction[] = [
  act("move_up", "Move up", "move", "move", ALL, ALL, KEYS, EVERY),
  act("move_down", "Move down", "move", "move", ALL, ALL, KEYS, EVERY),
  act("move_left", "Move left", "move", "move", ALL, ALL, KEYS, EVERY),
  act("move_right", "Move right", "move", "move", ALL, ALL, KEYS, EVERY),

  act("jump", "Jump", "button", "actions", ALL, ["side", "open"], BOTH, FOOT_BUILD),
  act("attack", "Attack", "button", "actions", ALL, ALL, BOTH, FOOT_VEHICLE),
  act("secondary", "Second weapon", "button", "actions", ALL, ALL, BOTH, FOOT_VEHICLE),
  act("special", "Special", "button", "actions", ALL, ALL, BOTH, EVERY),
  act("dash", "Dash or sprint", "button", "actions", ALL, ALL, BOTH, FOOT_BUILD),
  act("power", "Use your power", "button", "actions", ALL, [], BOTH, FOOT_BUILD),
  act("interact", "Talk and use", "button", "actions", ALL, ALL, BOTH, FOOT_BUILD),
  act("item", "Use item", "button", "actions", ALL, ALL, BOTH, EVERY),
  act("reload", "Reload", "button", "actions", OPEN, OPEN, BOTH, EVERY),
  act("next", "Next weapon", "button", "actions", OPEN, OPEN, BOTH, EVERY),
  act("prev", "Previous weapon", "button", "actions", OPEN, [], BOTH, EVERY),
  act("sneak", "Sneak on or off", "intent", "actions", OPEN, OPEN, BOTH, FOOT_BUILD),
  act("option", "Second choice at a prompt", "intent", "actions", OPEN, OPEN, BOTH, EVERY),
  act("option2", "Third choice at a prompt", "intent", "actions", OPEN, [], BOTH, EVERY),

  act("map", "Map", "intent", "menus", OPEN, OPEN, KEYS, EVERY),
  act("craft", "Crafting or bag", "intent", "menus", OPEN, OPEN, BOTH, EVERY),
  act("inventory", "Bag", "intent", "menus", OPEN, [], BOTH, EVERY),
  act("build", "Build mode", "intent", "menus", OPEN, OPEN, BOTH, EVERY),
  act("help", "Help", "system", "menus", ALL, [], KEYS, EVERY),
  act("pause", "Pause", "system", "menus", ALL, [], KEYS, EVERY),

  act("view", "Change the camera", "intent", "camera", OPEN, [], BOTH, EVERY),
  act("camera_left", "Turn the camera left", "turn", "camera", OPEN, [], KEYS, EVERY),
  act("camera_right", "Turn the camera right", "turn", "camera", OPEN, [], KEYS, EVERY),

  act("accelerate", "Accelerate", "move", "driving", OPEN, [], NONE, VEHICLE, { follows: "move_up", padFixed: "RT" }),
  act("brake", "Brake and reverse", "move", "driving", OPEN, [], NONE, VEHICLE, { follows: "move_down", padFixed: "LT" }),
  act("steer_left", "Steer left", "move", "driving", OPEN, [], NONE, VEHICLE, { follows: "move_left", padFixed: "LS" }),
  act("steer_right", "Steer right", "move", "driving", OPEN, [], NONE, VEHICLE, { follows: "move_right", padFixed: "LS" }),
  act("handbrake", "Handbrake", "button", "driving", OPEN, OPEN, BOTH, VEHICLE, { splitFrom: "dash" }),
  act("horn", "Horn", "button", "driving", OPEN, OPEN, BOTH, VEHICLE, { splitFrom: "jump" }),
  act("exit", "Get out", "button", "driving", OPEN, OPEN, BOTH, VEHICLE, { splitFrom: "interact" }),

  act("place", "Place a block", "button", "building", OPEN, OPEN, BOTH, BUILD, { splitFrom: "attack" }),
  act("mine", "Mine", "button", "building", OPEN, OPEN, BOTH, BUILD, { splitFrom: "secondary" }),
];

const BY_ID = new Map(CONTROL_ACTIONS.map((a) => [a.id, a]));

export function controlAction(id: string): ControlAction | undefined {
  return BY_ID.get(id);
}

export function shareContext(kind: ControlKind, x: string, y: string): boolean {
  if (kind !== "open") return true;
  const a = BY_ID.get(x)?.contexts ?? CONTROL_CONTEXTS;
  const b = BY_ID.get(y)?.contexts ?? CONTROL_CONTEXTS;
  return a.some((c) => b.includes(c));
}

export function mayHoldTogether(kind: ControlKind, device: ControlDevice, x: string, y: string): boolean {
  return !shareContext(kind, x, y) || mayShare(kind, device, x, y);
}

export function controlActions(kind: ControlKind): ControlAction[] {
  return CONTROL_ACTIONS.filter((a) => a.kinds.includes(kind));
}

export function boundActions(kind: ControlKind, device: ControlDevice): ControlAction[] {
  const d = CONTROL_DEFAULTS[kind][device];
  return controlActions(kind).filter((a) => !a.follows && a.id in d);
}

type Defaults = Record<ControlDevice, Record<string, string[]>>;

const KEY_COMMON: Record<string, string[]> = {
  move_up: ["KeyW", "ArrowUp"],
  move_down: ["KeyS", "ArrowDown"],
  move_left: ["KeyA", "ArrowLeft"],
  move_right: ["KeyD", "ArrowRight"],
  jump: ["Space"],
  attack: ["KeyJ", "Mouse0"],
  secondary: ["KeyK", "Mouse2"],
  special: ["KeyL", "KeyQ"],
  dash: ["ShiftLeft", "ShiftRight"],
  interact: ["KeyE"],
  item: ["KeyF"],
  help: ["KeyH"],
  pause: ["KeyP"],
  power: [],
};

export const POWER_BINDINGS: Record<ControlKind, { keyboard: string[]; gamepad: string[] }> = {
  side: { keyboard: ["KeyR"], gamepad: ["RS"] },
  top: { keyboard: ["KeyR"], gamepad: ["RS"] },
  open: { keyboard: ["KeyN"], gamepad: [] },
};

export const CONTROL_DEFAULTS: Record<ControlKind, Defaults> = {
  side: {
    keyboard: KEY_COMMON,
    gamepad: {
      jump: ["A"], attack: ["X", "RT"], secondary: ["RB"], special: ["Y"], dash: ["B"], interact: ["LT"], item: ["LB"], power: [],
    },
  },
  top: {
    keyboard: KEY_COMMON,
    gamepad: {
      jump: [], attack: ["X", "RT"], secondary: ["RB"], special: ["Y"], dash: ["B"], interact: ["A"], item: ["LB"], power: [],
    },
  },
  open: {
    keyboard: {
      ...KEY_COMMON,
      jump: ["KeyG", "Space"],
      special: ["KeyL", "Mouse1"],
      dash: ["ShiftLeft", "ShiftRight", "Space"],
      power: [],
      reload: ["KeyR"],
      next: ["KeyV"],
      prev: [],
      sneak: ["KeyQ"],
      option: ["KeyT"],
      option2: ["KeyU"],
      map: ["KeyM"],
      craft: ["KeyC"],
      inventory: ["KeyI"],
      build: ["KeyB"],
      view: ["KeyY"],
      camera_left: ["KeyZ"],
      camera_right: ["KeyX"],
      exit: ["KeyE"],
      handbrake: ["ShiftLeft", "ShiftRight", "Space"],
      horn: ["KeyG"],
      place: ["KeyJ", "Mouse0"],
      mine: ["KeyK", "Mouse2"],
    },
    gamepad: {
      jump: ["B"], attack: ["X", "RT"], secondary: ["LT"], special: ["Y"], dash: ["B"], interact: ["A"], item: ["Down"],
      reload: ["Left"], next: ["RB"], prev: ["LB"], sneak: ["LS"], option: ["X"], option2: ["Y"],
      craft: ["Up"], inventory: [], build: ["Right"], view: ["RS"], power: [],
      exit: ["A"], handbrake: ["B"], horn: ["RS"], place: ["X", "RT"], mine: ["LT"],
    },
  },
};

export const CONTROL_SHARED: readonly { kinds: readonly ControlKind[]; devices: readonly ControlDevice[]; a: string; b: string }[] = [
  { kinds: OPEN, devices: BOTH, a: "jump", b: "dash" },
  { kinds: OPEN, devices: ["gamepad"], a: "option", b: "attack" },
  { kinds: OPEN, devices: ["gamepad"], a: "option2", b: "special" },
  { kinds: OPEN, devices: ["gamepad"], a: "option", b: "place" },
  { kinds: OPEN, devices: ["gamepad"], a: "horn", b: "view" },
];

export function mayShare(kind: ControlKind, device: ControlDevice, x: string, y: string): boolean {
  return CONTROL_SHARED.some((s) => s.kinds.includes(kind) && s.devices.includes(device) && ((s.a === x && s.b === y) || (s.a === y && s.b === x)));
}

export const PAD_INPUTS = ["A", "B", "X", "Y", "LB", "RB", "LT", "RT", "Back", "Start", "LS", "RS", "Up", "Down", "Left", "Right"] as const;
export type PadInput = (typeof PAD_INPUTS)[number];

export function padIndex(input: string): number {
  return (PAD_INPUTS as readonly string[]).indexOf(input);
}

export const MOUSE_INPUTS = ["Mouse0", "Mouse1", "Mouse2"] as const;

const KEY_RE = /^(Key[A-Z]|Digit[0-9]|Numpad[0-9]|NumpadAdd|NumpadSubtract|NumpadMultiply|NumpadDivide|NumpadDecimal|Arrow(Up|Down|Left|Right)|Space|ShiftLeft|ShiftRight|Backquote|Minus|Equal|BracketLeft|BracketRight|Backslash|Semicolon|Quote|Comma|Period|Slash|Backspace|Delete|Insert|Home|End|PageUp|PageDown)$/;

export function reservedInput(kind: ControlKind, device: ControlDevice, input: string): boolean {
  if (device === "keyboard") {
    if (kind === "open" && /^Digit[1-9]$/.test(input)) return true;
    return false;
  }
  if (input === "Start" || input === "Back") return true;
  if (kind !== "open") return input === "Up" || input === "Down" || input === "Left" || input === "Right" || input === "LS";
  return false;
}

export function validInput(device: ControlDevice, input: string): boolean {
  if (device === "gamepad") return padIndex(input) >= 0;
  return KEY_RE.test(input) || (MOUSE_INPUTS as readonly string[]).includes(input);
}

const isMouse = (input: string) => input.startsWith("Mouse");

const KEY_LABELS: Record<string, string> = {
  Space: "Space", ShiftLeft: "Left Shift", ShiftRight: "Right Shift", ArrowUp: "Up arrow", ArrowDown: "Down arrow", ArrowLeft: "Left arrow", ArrowRight: "Right arrow",
  Backquote: "`", Minus: "-", Equal: "=", BracketLeft: "[", BracketRight: "]", Backslash: "\\", Semicolon: ";", Quote: "'",
  Comma: ",", Period: ".", Slash: "/", Backspace: "Backspace", Delete: "Delete", Insert: "Insert", Home: "Home", End: "End",
  PageUp: "Page Up", PageDown: "Page Down", NumpadAdd: "Num +", NumpadSubtract: "Num -", NumpadMultiply: "Num *", NumpadDivide: "Num /",
  NumpadDecimal: "Num .", Mouse0: "Left mouse", Mouse1: "Middle mouse", Mouse2: "Right mouse",
};
const PAD_LABELS: Record<string, string> = { Up: "D-Up", Down: "D-Down", Left: "D-Left", Right: "D-Right" };

export function inputLabel(device: ControlDevice, input: string): string {
  if (device === "gamepad") return PAD_LABELS[input] ?? input;
  if (KEY_LABELS[input]) return KEY_LABELS[input]!;
  if (input.startsWith("Key")) return input.slice(3);
  if (input.startsWith("Digit")) return input.slice(5);
  if (input.startsWith("Numpad")) return `Num ${input.slice(6)}`;
  return input;
}

export function inputLabels(device: ControlDevice, inputs: readonly string[]): string[] {
  const out: string[] = [];
  const bothShifts = inputs.includes("ShiftLeft") && inputs.includes("ShiftRight");
  for (const i of inputs) {
    const l = bothShifts && (i === "ShiftLeft" || i === "ShiftRight") ? "Shift" : inputLabel(device, i);
    if (!out.includes(l)) out.push(l);
  }
  return out;
}

export function mergeControls(...layers: (ControlsSpec | null | undefined)[]): ControlsSpec {
  const out: ControlsSpec = {};
  for (const l of layers) {
    if (!l) continue;
    for (const d of CONTROL_DEVICES) if (l[d]) out[d] = { ...(out[d] ?? {}), ...l[d] };
    if (l.touch) out.touch = { ...(out.touch ?? {}), ...l.touch };
  }
  return out;
}

export function resolveControls(kind: ControlKind, ...layers: (ControlsSpec | null | undefined)[]): ResolvedControls {
  const merged = mergeControls(...layers);
  const out: ResolvedControls = { kind, keyboard: {}, gamepad: {}, touch: { ...TOUCH_DEFAULTS, ...(merged.touch ?? {}) } };
  for (const d of CONTROL_DEVICES) {
    const defaults = CONTROL_DEFAULTS[kind][d];
    for (const id of Object.keys(defaults)) {
      const over = merged[d]?.[id];
      out[d][id] = [...(Array.isArray(over) ? over : defaults[id]!)];
    }
  }
  return out;
}

const sameInputs = (a: readonly string[], b: readonly string[]) => a.length === b.length && a.every((x, i) => x === b[i]);

export function changedActions(kind: ControlKind, device: ControlDevice, controls: ControlsSpec | null | undefined): string[] {
  const defaults = CONTROL_DEFAULTS[kind][device];
  const over = controls?.[device] ?? {};
  return Object.keys(defaults).filter((id) => Array.isArray(over[id]) && !sameInputs(over[id]!, defaults[id]!));
}

export function sparseControls(kind: ControlKind, controls: ControlsSpec | null | undefined): ControlsSpec {
  const out: ControlsSpec = {};
  for (const d of CONTROL_DEVICES) {
    const ids = changedActions(kind, d, controls);
    if (ids.length) out[d] = Object.fromEntries(ids.map((id) => [id, [...controls![d]![id]!]]));
  }
  const t = controls?.touch;
  const touch: TouchOptions = {};
  if (t?.stick && t.stick !== TOUCH_DEFAULTS.stick) touch.stick = t.stick;
  if (t?.size && t.size !== TOUCH_DEFAULTS.size) touch.size = t.size;
  if (touch.stick || touch.size) out.touch = touch;
  return out;
}

export function controlsEmpty(controls: ControlsSpec | null | undefined): boolean {
  return !controls || (!Object.keys(controls.keyboard ?? {}).length && !Object.keys(controls.gamepad ?? {}).length && !controls.touch?.stick && !controls.touch?.size);
}

export type ControlIssueCode = "unknown_action" | "not_rebindable" | "bad_input" | "reserved" | "too_many" | "duplicate" | "unbound" | "conflict" | "bad_touch";

export interface ControlIssue {
  code: ControlIssueCode;
  device?: ControlDevice;
  action?: string;
  other?: string;
  input?: string;
  message: string;
}

const DEVICE_NAME: Record<ControlDevice, string> = { keyboard: "keyboard", gamepad: "controller" };
const nameOf = (id: string) => BY_ID.get(id)?.name ?? id;

export function controlIssues(kind: ControlKind, controls: ControlsSpec | null | undefined): ControlIssue[] {
  const issues: ControlIssue[] = [];
  if (!controls) return issues;
  for (const device of CONTROL_DEVICES) {
    const defaults = CONTROL_DEFAULTS[kind][device];
    const over = controls[device] ?? {};
    for (const [id, inputs] of Object.entries(over)) {
      const a = BY_ID.get(id);
      if (!a || a.follows || !a.kinds.includes(kind) || !(id in defaults)) {
        issues.push({ code: "unknown_action", device, action: id, message: `"${id}" is not a control of this kind of game on a ${DEVICE_NAME[device]}.` });
        continue;
      }
      if (sameInputs(inputs, defaults[id]!)) continue;
      if (!a.rebind.includes(device)) {
        issues.push({ code: "not_rebindable", device, action: id, message: `${a.name} cannot be changed on a ${DEVICE_NAME[device]}.` });
        continue;
      }
      if (inputs.length > CONTROL_MAX_INPUTS) issues.push({ code: "too_many", device, action: id, message: `${a.name} can have at most ${CONTROL_MAX_INPUTS} keys.` });
      if (new Set(inputs).size !== inputs.length) issues.push({ code: "duplicate", device, action: id, message: `${a.name} lists the same key twice.` });
      for (const input of inputs) {
        if (!validInput(device, input)) {
          issues.push({ code: "bad_input", device, action: id, input, message: `"${input.slice(0, 16)}" is not a key or button that can be used.` });
        } else if (isMouse(input) && a.type !== "button") {
          issues.push({ code: "bad_input", device, action: id, input, message: `${a.name} cannot be on a mouse button. Choose a key.` });
        } else if (reservedInput(kind, device, input) && !defaults[id]!.includes(input)) {
          issues.push({ code: "reserved", device, action: id, input, message: `${inputLabel(device, input)} is kept for the menus and cannot be ${a.name}.` });
        } else if (device === "gamepad" && kind === "open" && (input === "LT" || input === "RT") && !defaults[id]!.includes(input)) {
          issues.push({ code: "reserved", device, action: id, input, message: `${input} is the ${input === "RT" ? "accelerator" : "brake"} in a vehicle and cannot be ${a.name}.` });
        }
      }
    }
    const resolved = resolveControls(kind, controls)[device];
    for (const a of boundActions(kind, device)) {
      if (a.required.includes(kind) && defaults[a.id]!.length > 0 && resolved[a.id]!.length === 0) {
        issues.push({ code: "unbound", device, action: a.id, message: `${a.name} needs a ${device === "keyboard" ? "key" : "button"}.` });
      }
    }
    const holders = new Map<string, string[]>();
    for (const [id, inputs] of Object.entries(resolved)) for (const input of inputs) holders.set(input, [...(holders.get(input) ?? []), id]);
    for (const [input, ids] of holders) {
      for (let i = 0; i < ids.length; i++) {
        for (let j = i + 1; j < ids.length; j++) {
          if (ids[i] === ids[j] || mayHoldTogether(kind, device, ids[i]!, ids[j]!)) continue;
          issues.push({
            code: "conflict", device, action: ids[i]!, other: ids[j]!, input,
            message: `${nameOf(ids[i]!)} and ${nameOf(ids[j]!)} are both on ${inputLabel(device, input)}.`,
          });
        }
      }
    }
  }
  return issues;
}

export function fitControls(kind: ControlKind, controls: ControlsSpec | null | undefined): ControlsSpec {
  const parsed = ControlsSpec.safeParse(controls ?? {});
  let fit: ControlsSpec = parsed.success ? sparseControls(kind, parsed.data) : {};
  const split = new Set<string>();
  for (let round = 0; round < 64; round++) {
    const issues = controlIssues(kind, fit);
    if (!issues.length) break;
    let moved = false;
    for (const i of issues) {
      if (i.code !== "conflict" || !i.device) continue;
      for (const id of [i.action, i.other]) {
        const a = id ? BY_ID.get(id) : undefined;
        if (!a?.splitFrom || fit[i.device]?.[a.id] || split.has(`${i.device}:${a.id}`)) continue;
        split.add(`${i.device}:${a.id}`);
        const was = formerInputs(i.device, a.id, resolveControls(kind, fit)[i.device]);
        if (!was || sameInputs(was, CONTROL_DEFAULTS[kind][i.device][a.id] ?? [])) continue;
        fit = { ...fit, [i.device]: { ...(fit[i.device] ?? {}), [a.id]: was } };
        moved = true;
      }
    }
    if (moved) continue;
    let dropped = false;
    for (const i of issues) {
      if (!i.device) continue;
      for (const id of [i.action, i.other]) {
        if (id && fit[i.device]?.[id]) {
          const rest = { ...fit[i.device] };
          delete rest[id];
          fit = { ...fit, [i.device]: rest };
          dropped = true;
        }
      }
    }
    if (!dropped) break;
  }
  return sparseControls(kind, fit);
}

function formerInputs(device: ControlDevice, id: string, resolved: Record<string, string[]>): string[] | null {
  const from = BY_ID.get(id)?.splitFrom;
  if (!from) return null;
  if (id === "horn") return device === "keyboard" ? (resolved.jump ?? []).filter((k) => !(resolved.dash ?? []).includes(k)) : null;
  return [...(resolved[from] ?? [])];
}

export function setBinding(kind: ControlKind, controls: ControlsSpec | null | undefined, device: ControlDevice, action: string, inputs: readonly string[]): ControlsSpec {
  const next: ControlsSpec = { ...(controls ?? {}), [device]: { ...(controls?.[device] ?? {}), [action]: [...inputs] } };
  return sparseControls(kind, next);
}

export function assignInput(kind: ControlKind, controls: ControlsSpec | null | undefined, device: ControlDevice, action: string, slot: number, input: string): ControlsSpec {
  const resolved = resolveControls(kind, controls)[device];
  const mine = [...(resolved[action] ?? [])];
  const at = Math.max(0, Math.min(slot, mine.length, CONTROL_MAX_INPUTS - 1));
  const gaveUp = mine[at];
  const without = mine.filter((x, i) => i === at || x !== input);
  without[Math.min(at, without.length)] = input;
  let next = setBinding(kind, controls, device, action, without);
  for (const [id, inputs] of Object.entries(resolved)) {
    if (id === action || !inputs.includes(input) || mayHoldTogether(kind, device, id, action)) continue;
    const taken = new Set(Object.entries(resolveControls(kind, next)[device]).filter(([k]) => k !== id && !mayHoldTogether(kind, device, k, id)).flatMap(([, v]) => v));
    const swap = gaveUp && gaveUp !== input && !taken.has(gaveUp) && !inputs.includes(gaveUp) && !(isMouse(gaveUp) && BY_ID.get(id)?.type !== "button") ? gaveUp : null;
    const theirs = inputs.flatMap((x) => (x === input ? (swap ? [swap] : []) : [x]));
    next = setBinding(kind, next, device, id, theirs);
  }
  return next;
}

export function clearInput(kind: ControlKind, controls: ControlsSpec | null | undefined, device: ControlDevice, action: string, input: string): ControlsSpec {
  const mine = resolveControls(kind, controls)[device][action] ?? [];
  return setBinding(kind, controls, device, action, mine.filter((x) => x !== input));
}

export function resetControls(controls: ControlsSpec | null | undefined, device?: ControlDevice | "touch"): ControlsSpec {
  if (!device || !controls) return {};
  const next = { ...controls };
  delete next[device];
  return next;
}

export interface PowerHolder {
  signature?: unknown;
  controls?: ControlsSpec | null | undefined;
}

const POWER_SPARE: Record<ControlDevice, readonly string[]> = {
  keyboard: ["KeyR", "KeyN", "KeyC", "KeyV", "KeyX", "KeyG", "KeyT", "KeyB", "KeyU", "KeyO", "KeyI", "KeyZ", "KeyY", "KeyM", "Period", "Comma", "Slash", "Semicolon"],
  gamepad: ["RS", "LS", "Left", "Right", "Up", "Down", "LB", "RB", "Y", "B", "X", "A"],
};

function powerInput(kind: ControlKind, device: ControlDevice, resolved: Record<string, string[]>): { input: string; from: string[] } | null {
  const tries = [...new Set([...POWER_BINDINGS[kind][device], ...POWER_SPARE[device]])]
    .filter((x) => validInput(device, x) && !reservedInput(kind, device, x));
  const holders = (input: string) => Object.keys(resolved).filter((id) => id !== "power" && resolved[id]!.includes(input) && !mayHoldTogether(kind, device, id, "power"));
  const free = tries.find((x) => !holders(x).length);
  if (free) return { input: free, from: [] };
  const spare = tries.find((x) => holders(x).every((id) => !BY_ID.get(id)?.required.includes(kind) || resolved[id]!.length > 1));
  return spare ? { input: spare, from: holders(spare) } : null;
}

export function withPower(kind: ControlKind, controls: ControlsSpec | null | undefined): ControlsSpec {
  let out: ControlsSpec = { ...(controls ?? {}) };
  for (const device of CONTROL_DEVICES) {
    const resolved = resolveControls(kind, out)[device];
    if (resolved.power?.length) continue;
    const at = powerInput(kind, device, resolved);
    if (!at) continue;
    const next: Record<string, string[]> = { ...(out[device] ?? {}), power: [at.input] };
    for (const id of at.from) next[id] = resolved[id]!.filter((x) => x !== at.input);
    out = { ...out, [device]: next };
  }
  return out;
}

export function controlsOf(kind: ControlKind, spec: PowerHolder, fitted: ControlsSpec | null | undefined = spec.controls): ControlsSpec {
  return spec.signature ? withPower(kind, fitted) : { ...(fitted ?? {}) };
}

export function hasPower(kind: ControlKind, controls: ControlsSpec | null | undefined): boolean {
  const r = resolveControls(kind, controls);
  return CONTROL_DEVICES.some((d) => !!r[d].power?.length);
}

export function powerIssues(kind: ControlKind, controls: ControlsSpec | null | undefined): ControlIssue[] {
  const r = resolveControls(kind, controls);
  return CONTROL_DEVICES.filter((d) => !r[d].power?.length).map((device) => ({
    code: "unbound", device, action: "power", message: `Your power needs a ${device === "keyboard" ? "key" : "button"}.`,
  }));
}

export interface ControlPreset {
  id: string;
  device: ControlDevice;
  name: string;
  hint: string;
}

export const CONTROL_PRESETS: readonly ControlPreset[] = [
  { id: "wasd", device: "keyboard", name: "WASD", hint: "Move with W, A, S and D or the arrow keys. This is the usual layout." },
  { id: "arrows", device: "keyboard", name: "Arrow keys", hint: "Move with the arrow keys and attack with A, S and D." },
  { id: "left_handed", device: "keyboard", name: "Left-handed", hint: "Move with I, J, K and L and attack with F, D and S." },
  { id: "pad_standard", device: "gamepad", name: "Standard", hint: "This is the usual controller layout." },
  { id: "pad_swapped", device: "gamepad", name: "Swapped face buttons", hint: "A and B swap places, and so do X and Y." },
];

export function presetControls(id: string, kind: ControlKind): ControlsSpec {
  const open = kind === "open";
  const d = CONTROL_DEFAULTS[kind];
  switch (id) {
    case "arrows":
      return sparseControls(kind, {
        keyboard: {
          move_up: ["ArrowUp"], move_down: ["ArrowDown"], move_left: ["ArrowLeft"], move_right: ["ArrowRight"],
          attack: ["KeyA", "Mouse0"], secondary: ["KeyS", "Mouse2"], special: open ? ["KeyD", "Mouse1"] : ["KeyD", "KeyQ"],
          ...(open ? { place: ["KeyA", "Mouse0"], mine: ["KeyS", "Mouse2"] } : {}),
        },
      });
    case "left_handed":
      return sparseControls(kind, {
        keyboard: {
          move_up: ["KeyI"], move_down: ["KeyK"], move_left: ["KeyJ"], move_right: ["KeyL"],
          attack: ["KeyF", "Mouse0"], secondary: ["KeyD", "Mouse2"], special: open ? ["KeyS", "Mouse1"] : ["KeyS", "KeyO"],
          interact: ["KeyU"], item: ["Semicolon"],
          ...(open
            ? {
              jump: ["KeyN", "Space"], reload: ["KeyY"], sneak: ["KeyO"], next: ["KeyB"], build: ["KeyV"], view: ["KeyR"],
              option2: ["KeyE"], inventory: ["KeyQ"], camera_left: ["Comma"], camera_right: ["Period"],
              exit: ["KeyU"], horn: ["KeyN"], place: ["KeyF", "Mouse0"], mine: ["KeyD", "Mouse2"],
            }
            : {}),
        },
      });
    case "pad_swapped": {
      const swap: Record<string, string> = { A: "B", B: "A", X: "Y", Y: "X" };
      return sparseControls(kind, { gamepad: Object.fromEntries(Object.entries(d.gamepad).map(([a, inputs]) => [a, inputs.map((i) => swap[i] ?? i)])) });
    }
    default:
      return {};
  }
}

export function applyPreset(kind: ControlKind, controls: ControlsSpec | null | undefined, presetId: string): ControlsSpec {
  const preset = CONTROL_PRESETS.find((p) => p.id === presetId);
  if (!preset) return sparseControls(kind, controls);
  const base = resetControls(controls ?? {}, preset.device);
  return sparseControls(kind, { ...base, ...presetControls(presetId, kind) });
}

export function matchingPreset(kind: ControlKind, device: ControlDevice, controls: ControlsSpec | null | undefined): string | null {
  const { power: _power, ...mine } = sparseControls(kind, controls)[device] ?? {};
  for (const p of CONTROL_PRESETS) {
    if (p.device !== device) continue;
    const theirs = presetControls(p.id, kind)[device] ?? {};
    const keys = new Set([...Object.keys(mine), ...Object.keys(theirs)]);
    if ([...keys].every((k) => mine[k] && theirs[k] && sameInputs(mine[k]!, theirs[k]!))) return p.id;
  }
  return null;
}

export interface ControlsSummary {
  kind: ControlKind;
  game: { keyboard: string[]; gamepad: string[]; touch: boolean };
  player: { keyboard: string[]; gamepad: string[]; touch: boolean };
}

export function controlsSummary(kind: ControlKind, game?: ControlsSpec | null, player?: ControlsSpec | null): ControlsSummary {
  const side = (c: ControlsSpec | null | undefined) => {
    const s = sparseControls(kind, c);
    return { keyboard: Object.keys(s.keyboard ?? {}), gamepad: Object.keys(s.gamepad ?? {}), touch: !!s.touch };
  };
  return { kind, game: side(game), player: side(player) };
}
