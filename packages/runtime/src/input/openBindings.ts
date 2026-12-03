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

export type BindingProfile = "classic" | "open";

/**
 * Things the open world asks for that are not held buttons of the sim: they become
 * UI commands (`menu`, `build`, `select_weapon`), resolved against the game state by
 * `input/camera.ts`. "select:<n>" picks wheel slot or hotbar slot n (0-based).
 */
export type OpenIntent = "map" | "craft" | "inventory" | "build" | "view" | `select:${number}`;

/**
 * Driving controls that are not buttons of the sim either: the input layer turns
 * them into the steering direction the vehicle model expects (see `drive.ts`).
 */
export type DriveControl = "accelerate" | "brake";

/** Open-world actions that have a binding, for glyphs, hints and the controls list. */
export type OpenAction =
  | "reload" | "next" | "prev" | "wheel" | "map" | "craft" | "inventory" | "build"
  | "accelerate" | "brake" | "steer" | "handbrake" | "horn" | "exit" | "camera" | "select" | "place" | "mine" | "target" | "view";

/* ---------------------------------------------------------------- keyboard */

/** Keyboard buttons in the open profile: the classic table plus the open-world keys. */
export const OPEN_KEY_BUTTONS: Readonly<Record<string, number>> = {
  ...KEY_BUTTONS,
  // Top view never uses Jump, so Space is free: handbrake in a vehicle, dodge or sprint on foot.
  Space: Button.Dash,
  KeyR: Button.Reload,
  // Next weapon; held, the HUD shows the weapon wheel (Tab belongs to the "What now?" panel).
  KeyV: Button.Next,
  // The horn rides on the Jump bit, which the top-view sim does not otherwise use.
  KeyG: Button.Jump,
  ControlLeft: Button.Sneak,
};

export const OPEN_KEY_INTENTS: Readonly<Record<string, OpenIntent>> = {
  KeyM: "map",
  KeyC: "craft",
  KeyI: "inventory",
  KeyB: "build",
  // F1: cycle the camera (overhead, chase, first person).
  KeyY: "view",
  Digit1: "select:0", Digit2: "select:1", Digit3: "select:2", Digit4: "select:3", Digit5: "select:4",
  Digit6: "select:5", Digit7: "select:6", Digit8: "select:7", Digit9: "select:8",
};

/** L1 life: the second and third act of the nearby prompt (the first is Interact); the HUD (ui/open/flesh/LifeHud.tsx) handles them. */
export const LIFE_ACT_KEYS: readonly { code: string; label: string }[] = [{ code: "KeyT", label: "T" }, { code: "KeyU", label: "U" }];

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
  [Pad.RS, Button.Jump],
  [Pad.LS, Button.Sneak],
];

/** Pad buttons that ask for a UI intent on press (d-pad up and right, Back). */
export const OPEN_PAD_INTENTS: ReadonlyArray<readonly [number, OpenIntent]> = [
  [Pad.Back, "map"],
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
  if (action === "view") return kind === "keyboard" ? ["Y"] : ["Pause"];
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
      case "handbrake": return ["Space"];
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
