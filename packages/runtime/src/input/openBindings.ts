/**
 * Open-world bindings (docs/OPENWORLD.md, "Input"). Games with `spec.open` use the
 * "open" profile: every classic binding keeps its key, so hints and glyphs that
 * name an existing action stay right, and the open world adds the keys it needs
 * (reload, weapon cycling, map, crafting, build mode, driving, camera turn).
 * Games without `spec.open` use the "classic" profile and nothing here applies.
 *
 * One table per device again, so the controls list in "What now?" and the glyphs
 * in hints come from the same data the input layer acts on.
 */
import { Button, type View } from "@gen/spec";
import { KEY_BUTTONS, MOUSE_BUTTONS, Pad, bindingLabel, type Action } from "./bindings";
import { boundLabels } from "./inForce";

export type BindingProfile = "classic" | "open";

/**
 * Things the open world asks for that are not held buttons of the sim: they become
 * UI commands (`menu`, `build`, `select_weapon`), resolved against the game state by
 * `input/camera.ts`. "select:<n>" picks wheel slot or hotbar slot n (0-based).
 */
export type OpenIntent = "map" | "craft" | "inventory" | "build" | "view" | `select:${number}` | "option:1" | "option:2" | "sneak";

/**
 * Driving controls that are not buttons of the sim either: the input layer turns
 * them into the steering direction the vehicle model expects (see `drive.ts`).
 */
export type DriveControl = "accelerate" | "brake";

/** Open-world actions that have a binding, for glyphs, hints and the controls list. */
export type OpenAction =
  | "reload" | "next" | "prev" | "wheel" | "map" | "craft" | "inventory" | "build"
  | "accelerate" | "brake" | "steer" | "handbrake" | "horn" | "exit" | "camera" | "select" | "place" | "mine" | "target" | "view"
  // G2: the prompt stack's second and third choices (input/prompts.ts) and sneaking.
  | "option" | "option2" | "sneak";

/* ---------------------------------------------------------------- keyboard */

/** Keyboard buttons in the open profile: the classic table plus the open-world keys. */
export const OPEN_KEY_BUTTONS: Readonly<Record<string, number>> = {
  ...KEY_BUTTONS,
  // Space is Dash (sprint or dodge on foot, handbrake in a vehicle); while the prompt offers a
  // climb, jump, zip line, drop or vault it is Jump instead (core.ts, `setPromptContext`).
  Space: Button.Dash,
  KeyR: Button.Reload,
  // Next weapon; held, the HUD shows the weapon wheel (Tab belongs to the "What now?" panel).
  KeyV: Button.Next,
  // Jump on foot (climb, jump across, vault, zip line, drop); the horn in a vehicle.
  KeyG: Button.Jump,
  // G2: Q toggles sneaking (OPEN_KEY_INTENTS), so it is no held button here; Special keeps L
  // and the middle button. Ctrl is not used: Ctrl+W, held while walking, closes the tab.
  KeyQ: 0,
};

export const OPEN_KEY_INTENTS: Readonly<Record<string, OpenIntent>> = {
  KeyM: "map",
  KeyC: "craft",
  KeyI: "inventory",
  KeyB: "build",
  // F1: cycle the camera (overhead, chase, first person).
  KeyY: "view",
  // G2: the prompt's second and third choices, and sneak on or off.
  KeyT: "option:1",
  KeyU: "option:2",
  KeyQ: "sneak",
  Digit1: "select:0", Digit2: "select:1", Digit3: "select:2", Digit4: "select:3", Digit5: "select:4",
  Digit6: "select:5", Digit7: "select:6", Digit8: "select:7", Digit9: "select:8",
};

/**
 * G2: Back on a pad. A tap (released before this many milliseconds) opens the map; held
 * this long it opens "What now?" (the HUD polls it; ui/index.tsx).
 */
export const BACK_HOLD_MS = 450;

/** Keys that turn the orbiting 3D camera: -1 to the left, 1 to the right. */
export const OPEN_KEY_TURN: Readonly<Record<string, number>> = { KeyZ: -1, KeyX: 1 };

/** Mouse buttons in the open profile: the middle button throws the special. */
export const OPEN_MOUSE_BUTTONS: Readonly<Record<number, number>> = { ...MOUSE_BUTTONS, 1: Button.Special };

/** Mouse wheel: one notch down is Next, up is Prev, delivered as a one-tick tap. */
export const WHEEL_TUNING = {
  /** Pixels of wheel delta per notch (line and page deltas are converted first). */
  notch: 40,
  /** Seconds between two wheel taps, so a fast flick does not skip the whole wheel. */
  minGap: 0.09,
} as const;

/* ----------------------------------------------------------------- gamepad */

/**
 * Pad buttons in the open profile. RT and LT carry Attack and Secondary on foot; in a
 * vehicle they are the accelerator and the brake instead (`PadState.drive`), so they
 * never fire a gun by accident while driving.
 *
 * G2 layout, decided in core.ts from the prompt stack (input/prompts.ts) each tick:
 * - B is Dash (sprint or dodge, the handbrake driving) and Jump while the prompt offers a
 *   climb, jump across, zip line, drop or vault.
 * - X is Attack and the prompt's second choice while it shows one on foot; Y is Special
 *   and the third choice while it shows one.
 * - The left stick click turns sneaking on and off; the right stick click cycles the
 *   camera on foot and sounds the horn in a vehicle.
 * - Back opens the map on a tap and "What now?" when held (BACK_HOLD_MS).
 */
export const OPEN_PAD_BUTTONS: ReadonlyArray<readonly [number, number]> = [
  [Pad.A, Button.Interact],
  [Pad.X, Button.Attack],
  [Pad.RT, Button.Attack],
  [Pad.LT, Button.Secondary],
  [Pad.B, Button.Dash],
  [Pad.Y, Button.Special],
  [Pad.RB, Button.Next],
  [Pad.LB, Button.Prev],
  [Pad.Left, Button.Reload],
  [Pad.Down, Button.Item],
];

/** Pad buttons that ask for a UI intent on press (d-pad up and right; Back on release, core.ts). */
export const OPEN_PAD_INTENTS: ReadonlyArray<readonly [number, OpenIntent]> = [
  [Pad.Up, "craft"],
  [Pad.Right, "build"],
];

/** Gamepad buttons that are triggers (analog). */
export const TRIGGERS: ReadonlySet<number> = new Set([Pad.LT, Pad.RT]);

/* ------------------------------------------------------- reference & glyphs */

type Kind = "keyboard" | "gamepad" | "touch";

/**
 * F1: whether the camera is a chase or first-person one, so "camera" names mouse look
 * (the player shell sets it when the mode changes; labels only).
 */
let lookLabels = false;
export function setLookLabels(on: boolean): void {
  lookLabels = on;
}

/** Labels for an open-world action on a device. Touch labels are the on-screen button names. */
export function openBindingLabel(action: OpenAction, kind: Kind): string[] {
  // An action the creator or the player rebound shows what is bound (input/inForce.ts).
  const bound = boundLabels(action, kind, "open", lookLabels);
  if (bound) return bound;
  if (action === "view") return kind === "keyboard" ? ["Y"] : kind === "gamepad" ? ["RS"] : ["View"];
  if (action === "sneak") return kind === "keyboard" ? ["Q"] : kind === "gamepad" ? ["LS"] : ["Sneak"];
  if (action === "option") return kind === "keyboard" ? ["T"] : kind === "gamepad" ? ["X"] : ["Tap"];
  if (action === "option2") return kind === "keyboard" ? ["U"] : kind === "gamepad" ? ["Y"] : ["Tap"];
  if (kind === "keyboard") {
    switch (action) {
      case "reload": return ["R"];
      case "next": return ["Wheel", "V"];
      case "prev": return ["Wheel"];
      case "wheel": return ["Hold V"];
      case "map": return ["M"];
      case "craft": return ["C"];
      case "inventory": return ["I"];
      case "build": return ["B"];
      case "accelerate": return ["W"];
      case "brake": return ["S"];
      case "steer": return ["A D"];
      // The same keys, in the same order, as Dash: a tip may name either ("Hold {dash} to drift").
      case "handbrake": return ["Shift", "Space"];
      case "horn": return ["G"];
      case "exit": return ["E"];
      case "camera": return lookLabels ? ["Mouse", "Z X"] : ["Z X"];
      case "select": return ["1-9"];
      case "place": return ["LMB", "J"];
      case "mine": return ["RMB", "K"];
      case "target": return ["Mouse"];
    }
  }
  if (kind === "gamepad") {
    switch (action) {
      case "reload": return ["D-Left"];
      case "next": return ["RB"];
      case "prev": return ["LB"];
      case "wheel": return ["Hold RB"];
      case "map": return ["Back"];
      case "craft": return ["D-Up"];
      case "inventory": return ["D-Up"];
      case "build": return ["D-Right"];
      case "accelerate": return ["RT"];
      case "brake": return ["LT"];
      case "steer": return ["LS"];
      case "handbrake": return ["B"];
      case "horn": return ["RS"];
      case "exit": return ["A"];
      case "camera": return ["RS"];
      case "select": return ["RB"];
      case "place": return ["X", "RT"];
      case "mine": return ["LT"];
      case "target": return ["LS"];
    }
  }
  switch (action) {
    case "reload": return ["Reload"];
    case "next": return ["Next"];
    case "prev": return ["Prev"];
    case "wheel": return ["Weapon"];
    case "map": return ["Map"];
    case "craft": return ["Craft"];
    case "inventory": return ["Bag"];
    case "build": return ["Build"];
    case "accelerate": return ["Left stick"];
    case "brake": return ["Brake"];
    case "steer": return ["Left stick"];
    case "handbrake": return ["Drift"];
    case "horn": return ["Horn"];
    case "exit": return ["Get out"];
    case "camera": return ["Drag"];
    case "select": return ["Next"];
    case "place": return ["Place"];
    case "mine": return ["Mine"];
    case "target": return ["Tap"];
  }
}

/** Open-world control tokens a hint may use, beyond the classic ones ({reload}, {map}...). */
export const OPEN_CONTROL_TOKENS: readonly OpenAction[] = [
  "reload", "next", "prev", "wheel", "map", "craft", "inventory", "build",
  "accelerate", "brake", "steer", "handbrake", "horn", "exit", "camera", "place", "mine",
  "sneak", "option", "option2", "view",
];

export function isOpenAction(s: string): s is OpenAction {
  return (OPEN_CONTROL_TOKENS as readonly string[]).includes(s) || s === "select" || s === "target" || s === "view";
}

const CLASSIC_ACTIONS = new Set(["jump", "attack", "secondary", "special", "dash", "interact", "item", "pause", "confirm", "back", "move", "aim"]);

/**
 * Labels for any action, classic or open-world, under a profile. The HUD's glyphs,
 * token replacement and controls list call this so open-world games show their keys.
 */
export function controlLabel(
  action: Action | "confirm" | "back" | "move" | "aim" | OpenAction,
  kind: Kind,
  view: View,
  profile: BindingProfile,
): string[] {
  if (!CLASSIC_ACTIONS.has(action)) return openBindingLabel(action as OpenAction, kind);
  return bindingLabel(action as Action, kind, view, profile);
}
