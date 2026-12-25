import { Button, type View } from "@gen/spec";
import { KEY_BUTTONS, MOUSE_BUTTONS, Pad, bindingLabel, type Action } from "./bindings";
import { boundLabels } from "./inForce";

export type BindingProfile = "classic" | "open";

export type OpenIntent = "map" | "craft" | "inventory" | "build" | "view" | `select:${number}` | "option:1" | "option:2" | "sneak";

export type DriveControl = "accelerate" | "brake";

export type OpenAction =
  | "reload" | "next" | "prev" | "wheel" | "map" | "craft" | "inventory" | "build"
  | "accelerate" | "brake" | "steer" | "handbrake" | "horn" | "exit" | "camera" | "select" | "place" | "mine" | "target" | "view"
  | "option" | "option2" | "sneak";

export const OPEN_KEY_BUTTONS: Readonly<Record<string, number>> = {
  ...KEY_BUTTONS,
  Space: Button.Dash,
  KeyR: Button.Reload,
  KeyV: Button.Next,
  KeyG: Button.Jump,
  KeyQ: 0,
};

export const OPEN_KEY_INTENTS: Readonly<Record<string, OpenIntent>> = {
  KeyM: "map",
  KeyC: "craft",
  KeyI: "inventory",
  KeyB: "build",
  KeyY: "view",
  KeyT: "option:1",
  KeyU: "option:2",
  KeyQ: "sneak",
  Digit1: "select:0", Digit2: "select:1", Digit3: "select:2", Digit4: "select:3", Digit5: "select:4",
  Digit6: "select:5", Digit7: "select:6", Digit8: "select:7", Digit9: "select:8",
};

export const BACK_HOLD_MS = 450;

export const OPEN_KEY_TURN: Readonly<Record<string, number>> = { KeyZ: -1, KeyX: 1 };

export const OPEN_MOUSE_BUTTONS: Readonly<Record<number, number>> = { ...MOUSE_BUTTONS, 1: Button.Special };

export const WHEEL_TUNING = {
  notch: 40,
  minGap: 0.09,
} as const;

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

export const OPEN_PAD_INTENTS: ReadonlyArray<readonly [number, OpenIntent]> = [
  [Pad.Up, "craft"],
  [Pad.Right, "build"],
];

export const TRIGGERS: ReadonlySet<number> = new Set([Pad.LT, Pad.RT]);

type Kind = "keyboard" | "gamepad" | "touch";

let lookLabels = false;
export function setLookLabels(on: boolean): void {
  lookLabels = on;
}

export function openBindingLabel(action: OpenAction, kind: Kind): string[] {
  const bound = boundLabels(action, kind, "open", lookLabels);
  if (bound) return bound;
  if (action === "view") return kind === "keyboard" ? ["Y"] : kind === "gamepad" ? ["RS"] : ["Camera"];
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
      case "handbrake": return ["Shift", "Space"];
      case "horn": return ["G"];
      case "exit": return ["E"];
      case "camera": return lookLabels ? ["Mouse", "Z X"] : ["Z X"];
      case "select": return ["1-9"];
      case "place": return ["Left mouse", "J"];
      case "mine": return ["Right mouse", "K"];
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

export const OPEN_CONTROL_TOKENS: readonly OpenAction[] = [
  "reload", "next", "prev", "wheel", "map", "craft", "inventory", "build",
  "accelerate", "brake", "steer", "handbrake", "horn", "exit", "camera", "place", "mine",
  "sneak", "option", "option2", "view",
];

export function isOpenAction(s: string): s is OpenAction {
  return (OPEN_CONTROL_TOKENS as readonly string[]).includes(s) || s === "select" || s === "target" || s === "view";
}

const CLASSIC_ACTIONS = new Set(["jump", "attack", "secondary", "special", "dash", "interact", "item", "power", "pause", "confirm", "back", "move", "aim"]);

export function controlLabel(
  action: Action | "confirm" | "back" | "move" | "aim" | OpenAction,
  kind: Kind,
  view: View,
  profile: BindingProfile,
): string[] {
  if (!CLASSIC_ACTIONS.has(action)) return openBindingLabel(action as OpenAction, kind);
  return bindingLabel(action as Action, kind, view, profile);
}
