/**
 * Controls a creator and a player can change (docs/feedback/streams/d-controls.md).
 *
 * One table of actions, shared by the player's input layer, the design sheet, the pause
 * menu, the server's validation and the tests, with the default bindings of each kind of
 * game. A `ControlsSpec` holds only what differs from those defaults, and the same shape
 * is used for a game's own defaults (`spec.controls`), for the design sheet's request and
 * for one player's changes in their browser.
 *
 * Bindings are a matter of the player's device. The simulation never sees them: it takes
 * an `InputFrame` and writes hints with tokens ({jump}, {interact}) that the HUD replaces
 * with whatever is bound.
 *
 * Inputs are strings:
 *   keyboard and mouse  `KeyboardEvent.code` ("KeyW", "Space", "ShiftLeft") and "Mouse0"
 *                       (left), "Mouse1" (middle), "Mouse2" (right)
 *   gamepad             standard-mapping button names: "A" "B" "X" "Y" "LB" "RB" "LT" "RT"
 *                       "Back" "Start" "LS" "RS" "Up" "Down" "Left" "Right"
 */
import { z } from "zod";

/* ------------------------------------------------------------------ shapes */

export type ControlKind = "side" | "top" | "open";
export type ControlDevice = "keyboard" | "gamepad";
export const CONTROL_DEVICES: readonly ControlDevice[] = ["keyboard", "gamepad"];

/** Most inputs one action can hold on one device. */
export const CONTROL_MAX_INPUTS = 3;

const BindingMap = z.record(z.string().max(24), z.array(z.string().max(16)).max(CONTROL_MAX_INPUTS));

/** Where the touch stick sits and how large the touch buttons are. */
export const TouchOptions = z.object({
  stick: z.enum(["left", "right"]).optional(),
  size: z.enum(["small", "medium", "large"]).optional(),
});
export type TouchOptions = z.infer<typeof TouchOptions>;

/**
 * Bindings that differ from the defaults of the game's kind: action id to the inputs that
 * do it, per device. An action that is absent keeps its default; an empty list means the
 * action has no key (allowed only where the table says the action is not needed).
 */
export const ControlsSpec = z.object({
  keyboard: BindingMap.optional(),
  gamepad: BindingMap.optional(),
  touch: TouchOptions.optional(),
});
export type ControlsSpec = z.infer<typeof ControlsSpec>;

/** Every action of a kind with its inputs, per device, and the touch options in force. */
export interface ResolvedControls {
  kind: ControlKind;
  keyboard: Record<string, string[]>;
  gamepad: Record<string, string[]>;
  touch: { stick: "left" | "right"; size: "small" | "medium" | "large" };
}

export const TOUCH_DEFAULTS: ResolvedControls["touch"] = { stick: "left", size: "medium" };

/** The kind of game a spec is, for controls: an open world, else its view. */
export function controlKind(spec: { open?: unknown; meta: { view: "side" | "top" } }): ControlKind {
  return spec.open ? "open" : spec.meta.view;
}

/**
 * Genre option ids of the design sheet that make an open world (`OPEN_GENRES` in
 * @gen/design; the web app's controls test holds the two lists together). Listed here so
 * the server, which does not depend on @gen/design, reads the answers the same way.
 */
export const OPEN_WORLD_GENRES: readonly string[] = ["city_sandbox", "survival_sandbox", "open_adventure"];

/**
 * The kind of game a design sheet's answers lead to, for controls; the sheet and the
 * server share it. An open world when the answers say so (the view answer "open" of the
 * fixture sheet, the open-world layout, an open-world genre); else the fixed view of the
 * chosen genre when the caller knows it (`genreView`, from @gen/design's recipes: a
 * recipe's view wins over the view answer, as in the pipeline); else the view answer.
 * Null when the answers cannot tell a side view from a top view.
 */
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

/* ------------------------------------------------------------- the actions */

/**
 * What an action is to the input layer:
 *   move    a direction key (keyboard only; a pad moves with its left stick)
 *   button  a held button of the sim's `InputFrame`
 *   intent  a press that opens a screen or toggles something
 *   turn    a held key that turns the camera
 *   system  pause and the "What now?" panel
 */
export type ControlType = "move" | "button" | "intent" | "turn" | "system";

/** Groups of the controls list. A derived row (`follows`) is shown in its own group. */
export type ControlGroupId = "move" | "actions" | "menus" | "camera" | "driving" | "building";

export interface ControlAction {
  id: string;
  /** Plain words for lists ("Jump", "Use item"). */
  name: string;
  type: ControlType;
  group: ControlGroupId;
  kinds: readonly ControlKind[];
  /** Kinds in which the action must keep at least one input on a device that has it by default. */
  required: readonly ControlKind[];
  /** Devices on which a creator or player may change it. */
  rebind: readonly ControlDevice[];
  /**
   * A derived row: the same physical control as another action in another situation
   * (Accelerate is Move up in a vehicle). It has no binding of its own and is listed so
   * the sheet and the menu can show it.
   */
  follows?: string;
  /** For a derived row on a pad whose control is fixed (the analog triggers, a stick click). */
  padFixed?: string;
}

const ALL: readonly ControlKind[] = ["side", "top", "open"];
const OPEN: readonly ControlKind[] = ["open"];
const BOTH: readonly ControlDevice[] = ["keyboard", "gamepad"];
const KEYS: readonly ControlDevice[] = ["keyboard"];
const NONE: readonly ControlDevice[] = [];

const act = (
  id: string, name: string, type: ControlType, group: ControlGroupId, kinds: readonly ControlKind[],
  required: readonly ControlKind[], rebind: readonly ControlDevice[], extra: Partial<ControlAction> = {},
): ControlAction => ({ id, name, type, group, kinds, required, rebind, ...extra });

/** Every action, in the order lists show them. */
export const CONTROL_ACTIONS: readonly ControlAction[] = [
  act("move_up", "Move up", "move", "move", ALL, ALL, KEYS),
  act("move_down", "Move down", "move", "move", ALL, ALL, KEYS),
  act("move_left", "Move left", "move", "move", ALL, ALL, KEYS),
  act("move_right", "Move right", "move", "move", ALL, ALL, KEYS),

  act("jump", "Jump", "button", "actions", ALL, ["side", "open"], BOTH),
  act("attack", "Attack", "button", "actions", ALL, ALL, BOTH),
  act("secondary", "Second weapon", "button", "actions", ALL, ALL, BOTH),
  act("special", "Special", "button", "actions", ALL, ALL, BOTH),
  act("dash", "Dash or sprint", "button", "actions", ALL, ALL, BOTH),
  act("interact", "Talk and use", "button", "actions", ALL, ALL, BOTH),
  act("item", "Use item", "button", "actions", ALL, ALL, BOTH),
  act("reload", "Reload", "button", "actions", OPEN, OPEN, BOTH),
  act("next", "Next weapon", "button", "actions", OPEN, OPEN, BOTH),
  act("prev", "Previous weapon", "button", "actions", OPEN, [], BOTH),
  act("sneak", "Sneak on or off", "intent", "actions", OPEN, OPEN, BOTH),
  act("option", "Second choice at a prompt", "intent", "actions", OPEN, OPEN, BOTH),
  act("option2", "Third choice at a prompt", "intent", "actions", OPEN, [], BOTH),

  act("map", "Map", "intent", "menus", OPEN, OPEN, KEYS),
  act("craft", "Crafting or bag", "intent", "menus", OPEN, OPEN, BOTH),
  act("inventory", "Bag", "intent", "menus", OPEN, [], BOTH),
  act("build", "Build mode", "intent", "menus", OPEN, OPEN, BOTH),
  act("help", "What now?", "system", "menus", ALL, [], KEYS),
  act("pause", "Pause", "system", "menus", ALL, [], KEYS),

  act("view", "Change the camera", "intent", "camera", OPEN, [], BOTH),
  act("camera_left", "Turn the camera left", "turn", "camera", OPEN, [], KEYS),
  act("camera_right", "Turn the camera right", "turn", "camera", OPEN, [], KEYS),

  act("accelerate", "Accelerate", "move", "driving", OPEN, [], NONE, { follows: "move_up", padFixed: "RT" }),
  act("brake", "Brake and reverse", "move", "driving", OPEN, [], NONE, { follows: "move_down", padFixed: "LT" }),
  act("steer_left", "Steer left", "move", "driving", OPEN, [], NONE, { follows: "move_left", padFixed: "LS" }),
  act("steer_right", "Steer right", "move", "driving", OPEN, [], NONE, { follows: "move_right", padFixed: "LS" }),
  act("handbrake", "Handbrake", "button", "driving", OPEN, [], NONE, { follows: "dash" }),
  act("horn", "Horn", "button", "driving", OPEN, [], NONE, { follows: "jump", padFixed: "RS" }),
  act("exit", "Get out", "button", "driving", OPEN, [], NONE, { follows: "interact" }),

  act("place", "Place a block", "button", "building", OPEN, [], NONE, { follows: "attack" }),
  act("mine", "Mine", "button", "building", OPEN, [], NONE, { follows: "secondary" }),
];

const BY_ID = new Map(CONTROL_ACTIONS.map((a) => [a.id, a]));

export function controlAction(id: string): ControlAction | undefined {
  return BY_ID.get(id);
}

/** The actions a kind of game has, derived rows included, in list order. */
export function controlActions(kind: ControlKind): ControlAction[] {
  return CONTROL_ACTIONS.filter((a) => a.kinds.includes(kind));
}

/** The actions of a kind that hold a binding of their own on a device. */
export function boundActions(kind: ControlKind, device: ControlDevice): ControlAction[] {
  const d = CONTROL_DEFAULTS[kind][device];
  return controlActions(kind).filter((a) => !a.follows && a.id in d);
}

/* ---------------------------------------------------------------- defaults */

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
};

/**
 * The bindings every game has had so far, per kind. The input layer compiles its tables
 * from these, and a test there holds the result to the tables it replaced.
 */
export const CONTROL_DEFAULTS: Record<ControlKind, Defaults> = {
  side: {
    keyboard: KEY_COMMON,
    gamepad: {
      // Interact sits on LT so A stays a pure jump: talking never eats a jump in a platformer.
      jump: ["A"], attack: ["X", "RT"], secondary: ["RB"], special: ["Y"], dash: ["B"], interact: ["LT"], item: ["LB"],
    },
  },
  top: {
    keyboard: KEY_COMMON,
    gamepad: {
      jump: [], attack: ["X", "RT"], secondary: ["RB"], special: ["Y"], dash: ["B"], interact: ["A"], item: ["LB"],
    },
  },
  open: {
    keyboard: {
      ...KEY_COMMON,
      // G always jumps (and is the horn in a vehicle). Space is Dash, and Jump while a climb,
      // a jump across, a zip line, a drop or a vault is offered (CONTROL_SHARED).
      jump: ["KeyG", "Space"],
      special: ["KeyL", "Mouse1"],
      dash: ["ShiftLeft", "ShiftRight", "Space"],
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
    },
    gamepad: {
      jump: ["B"], attack: ["X", "RT"], secondary: ["LT"], special: ["Y"], dash: ["B"], interact: ["A"], item: ["Down"],
      reload: ["Left"], next: ["RB"], prev: ["LB"], sneak: ["LS"], option: ["X"], option2: ["Y"],
      craft: ["Up"], inventory: [], build: ["Right"], view: ["RS"],
    },
  },
};

/**
 * Pairs of actions that may sit on one input, because the engine decides between them by
 * what is on screen: `a` happens while its moment is offered, `b` otherwise.
 *   jump / dash        Jump while a climb, jump across, zip line, drop or vault is offered.
 *   option / attack    The prompt's second choice while it shows one on foot.
 *   option2 / special  The third choice while it shows one.
 */
export const CONTROL_SHARED: readonly { kinds: readonly ControlKind[]; devices: readonly ControlDevice[]; a: string; b: string }[] = [
  { kinds: OPEN, devices: BOTH, a: "jump", b: "dash" },
  { kinds: OPEN, devices: ["gamepad"], a: "option", b: "attack" },
  { kinds: OPEN, devices: ["gamepad"], a: "option2", b: "special" },
];

export function mayShare(kind: ControlKind, device: ControlDevice, x: string, y: string): boolean {
  return CONTROL_SHARED.some((s) => s.kinds.includes(kind) && s.devices.includes(device) && ((s.a === x && s.b === y) || (s.a === y && s.b === x)));
}

/* ------------------------------------------------------------------ inputs */

export const PAD_INPUTS = ["A", "B", "X", "Y", "LB", "RB", "LT", "RT", "Back", "Start", "LS", "RS", "Up", "Down", "Left", "Right"] as const;
export type PadInput = (typeof PAD_INPUTS)[number];

/** Standard-mapping button index of a pad input name. */
export function padIndex(input: string): number {
  return (PAD_INPUTS as readonly string[]).indexOf(input);
}

export const MOUSE_INPUTS = ["Mouse0", "Mouse1", "Mouse2"] as const;

const KEY_RE = /^(Key[A-Z]|Digit[0-9]|Numpad[0-9]|NumpadAdd|NumpadSubtract|NumpadMultiply|NumpadDivide|NumpadDecimal|Arrow(Up|Down|Left|Right)|Space|ShiftLeft|ShiftRight|Backquote|Minus|Equal|BracketLeft|BracketRight|Backslash|Semicolon|Quote|Comma|Period|Slash|Backspace|Delete|Insert|Home|End|PageUp|PageDown)$/;

/**
 * Inputs nobody can bind. Keyboard: Escape pauses and goes back, Tab opens "What now?"
 * and moves focus, Enter confirms; in an open world the number keys pick a weapon or a
 * block. Gamepad: Start pauses; Back pauses (or is the map, and "What now?" when held, in
 * an open world); outside open worlds the d-pad moves and the left stick click is "What
 * now?"; in an open world the triggers are the accelerator and the brake while driving,
 * so only the actions that have them by default keep them.
 */
export function reservedInput(kind: ControlKind, device: ControlDevice, input: string): boolean {
  if (device === "keyboard") {
    if (kind === "open" && /^Digit[1-9]$/.test(input)) return true;
    return false;
  }
  if (input === "Start" || input === "Back") return true;
  if (kind !== "open") return input === "Up" || input === "Down" || input === "Left" || input === "Right" || input === "LS";
  return false;
}

/** Whether a string names an input of the device at all. */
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
  NumpadDecimal: "Num .", Mouse0: "LMB", Mouse1: "MMB", Mouse2: "RMB",
};
const PAD_LABELS: Record<string, string> = { Up: "D-Up", Down: "D-Down", Left: "D-Left", Right: "D-Right" };

/**
 * The name of one input as a person reads it ("W", "Right Shift", "Up arrow", "LMB", "D-Left").
 * The one table for the design sheet, the pause menu and the hints.
 */
export function inputLabel(device: ControlDevice, input: string): string {
  if (device === "gamepad") return PAD_LABELS[input] ?? input;
  if (KEY_LABELS[input]) return KEY_LABELS[input]!;
  if (input.startsWith("Key")) return input.slice(3);
  if (input.startsWith("Digit")) return input.slice(5);
  if (input.startsWith("Numpad")) return `Num ${input.slice(6)}`;
  return input;
}

/** Labels for an action's inputs, in order; both Shift keys together read as one "Shift". */
export function inputLabels(device: ControlDevice, inputs: readonly string[]): string[] {
  const out: string[] = [];
  const bothShifts = inputs.includes("ShiftLeft") && inputs.includes("ShiftRight");
  for (const i of inputs) {
    const l = bothShifts && (i === "ShiftLeft" || i === "ShiftRight") ? "Shift" : inputLabel(device, i);
    if (!out.includes(l)) out.push(l);
  }
  return out;
}

/* -------------------------------------------------------------- resolution */

/** Later layers win, action by action; touch options field by field. */
export function mergeControls(...layers: (ControlsSpec | null | undefined)[]): ControlsSpec {
  const out: ControlsSpec = {};
  for (const l of layers) {
    if (!l) continue;
    for (const d of CONTROL_DEVICES) if (l[d]) out[d] = { ...(out[d] ?? {}), ...l[d] };
    if (l.touch) out.touch = { ...(out.touch ?? {}), ...l.touch };
  }
  return out;
}

/**
 * The bindings in force: the kind's defaults, then each layer (the game's, then the
 * player's). Entries for actions the kind does not bind on that device are ignored; nothing
 * else is checked here (see `controlIssues` and `fitControls`).
 */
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

/** The actions whose binding differs from the kind's default on a device. */
export function changedActions(kind: ControlKind, device: ControlDevice, controls: ControlsSpec | null | undefined): string[] {
  const defaults = CONTROL_DEFAULTS[kind][device];
  const over = controls?.[device] ?? {};
  return Object.keys(defaults).filter((id) => Array.isArray(over[id]) && !sameInputs(over[id]!, defaults[id]!));
}

/** The same controls with every entry that equals the default (or names nothing the kind binds) removed. */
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

/* -------------------------------------------------------------- validation */

export type ControlIssueCode = "unknown_action" | "not_rebindable" | "bad_input" | "reserved" | "too_many" | "duplicate" | "unbound" | "conflict" | "bad_touch";

export interface ControlIssue {
  code: ControlIssueCode;
  device?: ControlDevice;
  action?: string;
  /** The other action of a conflict. */
  other?: string;
  input?: string;
  /** A sentence a creator or player can act on. */
  message: string;
}

const DEVICE_NAME: Record<ControlDevice, string> = { keyboard: "keyboard", gamepad: "controller" };
const nameOf = (id: string) => BY_ID.get(id)?.name ?? id;

/**
 * Everything wrong with a set of controls for a kind of game; empty means it can be used.
 * `controls` is a sparse set on top of the defaults (merge the game's and the player's
 * first to check what a player would end up with).
 */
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
          issues.push({ code: "bad_input", device, action: id, input, message: `${a.name} needs a key, not a mouse button.` });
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
          if (ids[i] === ids[j] || mayShare(kind, device, ids[i]!, ids[j]!)) continue;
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

/**
 * What can be kept of a set of controls for a kind of game: entries that raise an issue
 * are dropped (the action goes back to its default) until none is left. Compile uses it
 * for the kind of game that was actually built, and the player for stored changes, so a
 * stale or foreign entry never breaks input. Returns a sparse set; empty when nothing is kept.
 */
export function fitControls(kind: ControlKind, controls: ControlsSpec | null | undefined): ControlsSpec {
  const parsed = ControlsSpec.safeParse(controls ?? {});
  let fit: ControlsSpec = parsed.success ? sparseControls(kind, parsed.data) : {};
  // Entries for actions this kind lacks were dropped by `sparseControls`; now the rest.
  for (let round = 0; round < 64; round++) {
    const issues = controlIssues(kind, fit);
    if (!issues.length) break;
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

/* ------------------------------------------------------------------ editing */

/** Set one action's inputs on a device. The result is sparse; check it with `controlIssues`. */
export function setBinding(kind: ControlKind, controls: ControlsSpec | null | undefined, device: ControlDevice, action: string, inputs: readonly string[]): ControlsSpec {
  const next: ControlsSpec = { ...(controls ?? {}), [device]: { ...(controls?.[device] ?? {}), [action]: [...inputs] } };
  return sparseControls(kind, next);
}

/**
 * Put `input` in slot `slot` of an action (0 is the main key). An action that held the
 * input and may not share it is given the key this one gave up, when that leaves no new
 * clash, and loses the input otherwise: the result never has two actions on the input.
 */
export function assignInput(kind: ControlKind, controls: ControlsSpec | null | undefined, device: ControlDevice, action: string, slot: number, input: string): ControlsSpec {
  const resolved = resolveControls(kind, controls)[device];
  const mine = [...(resolved[action] ?? [])];
  const at = Math.max(0, Math.min(slot, mine.length, CONTROL_MAX_INPUTS - 1));
  const gaveUp = mine[at];
  const without = mine.filter((x, i) => i === at || x !== input);
  without[Math.min(at, without.length)] = input;
  let next = setBinding(kind, controls, device, action, without);
  for (const [id, inputs] of Object.entries(resolved)) {
    if (id === action || !inputs.includes(input) || mayShare(kind, device, id, action)) continue;
    const taken = new Set(Object.entries(resolveControls(kind, next)[device]).filter(([k]) => k !== id && !mayShare(kind, device, k, id)).flatMap(([, v]) => v));
    const swap = gaveUp && gaveUp !== input && !taken.has(gaveUp) && !inputs.includes(gaveUp) && !(isMouse(gaveUp) && BY_ID.get(id)?.type !== "button") ? gaveUp : null;
    const theirs = inputs.flatMap((x) => (x === input ? (swap ? [swap] : []) : [x]));
    next = setBinding(kind, next, device, id, theirs);
  }
  return next;
}

/** Remove one input from an action. */
export function clearInput(kind: ControlKind, controls: ControlsSpec | null | undefined, device: ControlDevice, action: string, input: string): ControlsSpec {
  const mine = resolveControls(kind, controls)[device][action] ?? [];
  return setBinding(kind, controls, device, action, mine.filter((x) => x !== input));
}

/** Back to the defaults for one device (or all of it, touch options included). */
export function resetControls(controls: ControlsSpec | null | undefined, device?: ControlDevice | "touch"): ControlsSpec {
  if (!device || !controls) return {};
  const next = { ...controls };
  delete next[device];
  return next;
}

/* ------------------------------------------------------------------ presets */

export interface ControlPreset {
  id: string;
  device: ControlDevice;
  name: string;
  /** One line under the name. */
  hint: string;
}

export const CONTROL_PRESETS: readonly ControlPreset[] = [
  { id: "wasd", device: "keyboard", name: "WASD", hint: "Move with W A S D or the arrows. The usual layout." },
  { id: "arrows", device: "keyboard", name: "Arrow keys", hint: "Move with the arrows; attacks on A, S and D." },
  { id: "left_handed", device: "keyboard", name: "Left-handed", hint: "Move with I J K L; actions under the left hand, mouse on the left." },
  { id: "pad_standard", device: "gamepad", name: "Standard", hint: "The usual controller layout." },
  { id: "pad_swapped", device: "gamepad", name: "Swapped face buttons", hint: "A and B change places, and X and Y." },
];

/** The bindings a preset sets for a kind of game, as a sparse set for its device. */
export function presetControls(id: string, kind: ControlKind): ControlsSpec {
  const open = kind === "open";
  const d = CONTROL_DEFAULTS[kind];
  switch (id) {
    case "arrows":
      return sparseControls(kind, {
        keyboard: {
          move_up: ["ArrowUp"], move_down: ["ArrowDown"], move_left: ["ArrowLeft"], move_right: ["ArrowRight"],
          attack: ["KeyA", "Mouse0"], secondary: ["KeyS", "Mouse2"], special: open ? ["KeyD", "Mouse1"] : ["KeyD", "KeyQ"],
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

/** Replace one device's bindings with a preset, keeping the other device and the touch options. */
export function applyPreset(kind: ControlKind, controls: ControlsSpec | null | undefined, presetId: string): ControlsSpec {
  const preset = CONTROL_PRESETS.find((p) => p.id === presetId);
  if (!preset) return sparseControls(kind, controls);
  const base = resetControls(controls ?? {}, preset.device);
  return sparseControls(kind, { ...base, ...presetControls(presetId, kind) });
}

/** The preset a device's bindings equal, if any ("wasd" and "pad_standard" are the defaults). */
export function matchingPreset(kind: ControlKind, device: ControlDevice, controls: ControlsSpec | null | undefined): string | null {
  const mine = sparseControls(kind, controls)[device] ?? {};
  for (const p of CONTROL_PRESETS) {
    if (p.device !== device) continue;
    const theirs = presetControls(p.id, kind)[device] ?? {};
    const keys = new Set([...Object.keys(mine), ...Object.keys(theirs)]);
    if ([...keys].every((k) => mine[k] && theirs[k] && sameInputs(mine[k]!, theirs[k]!))) return p.id;
  }
  return null;
}

/* ------------------------------------------------------------------ summary */

/**
 * Which actions were changed, without the keys: what a game's creator set and what a
 * player set on top, for play tracking (docs/feedback/streams/h-telemetry.md). No key
 * names, nothing that identifies a person.
 */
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
