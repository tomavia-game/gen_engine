import { Button, POWER_BINDINGS, inputLabels, type View } from "@gen/spec";
import { boundLabels } from "./inForce";

export type Action = "jump" | "attack" | "secondary" | "special" | "dash" | "interact" | "item" | "power" | "pause";

export const ACTION_BUTTON: Record<Exclude<Action, "pause">, number> = {
  jump: Button.Jump,
  attack: Button.Attack,
  secondary: Button.Secondary,
  special: Button.Special,
  dash: Button.Dash,
  interact: Button.Interact,
  item: Button.Item,
  power: Button.Power,
};

export type NavAction = "up" | "down" | "left" | "right" | "confirm" | "back" | "pause";

export const KEY_BUTTONS: Readonly<Record<string, number>> = {
  Space: Button.Jump,
  KeyJ: Button.Attack,
  KeyK: Button.Secondary,
  KeyL: Button.Special,
  KeyQ: Button.Special,
  ShiftLeft: Button.Dash,
  ShiftRight: Button.Dash,
  KeyE: Button.Interact,
  KeyF: Button.Item,
};

export type Dir = "left" | "right" | "up" | "down";

export const KEY_MOVE: Readonly<Record<string, Dir>> = {
  KeyA: "left",
  ArrowLeft: "left",
  KeyD: "right",
  ArrowRight: "right",
  KeyW: "up",
  ArrowUp: "up",
  KeyS: "down",
  ArrowDown: "down",
};

export const KEY_PAUSE: ReadonlySet<string> = new Set(["Escape", "KeyP"]);

export const KEY_CONFIRM: ReadonlySet<string> = new Set(["Enter", "NumpadEnter", "Space", "KeyE", "KeyJ"]);
export const KEY_BACK: ReadonlySet<string> = new Set(["Escape", "Backspace"]);

export function isGameKey(code: string): boolean {
  return code in KEY_BUTTONS || code in KEY_MOVE || KEY_PAUSE.has(code) || KEY_CONFIRM.has(code) || KEY_BACK.has(code);
}

export const MOUSE_BUTTONS: Readonly<Record<number, number>> = {
  0: Button.Attack,
  2: Button.Secondary,
};

export const Pad = {
  A: 0,
  B: 1,
  X: 2,
  Y: 3,
  LB: 4,
  RB: 5,
  LT: 6,
  RT: 7,
  Back: 8,
  Start: 9,
  LS: 10,
  RS: 11,
  Up: 12,
  Down: 13,
  Left: 14,
  Right: 15,
} as const;

export function padButtons(view: View): ReadonlyArray<readonly [number, number]> {
  const common: [number, number][] = [
    [Pad.X, Button.Attack],
    [Pad.RT, Button.Attack],
    [Pad.B, Button.Dash],
    [Pad.Y, Button.Special],
    [Pad.RB, Button.Secondary],
    [Pad.LB, Button.Item],
  ];
  return view === "top"
    ? [[Pad.A, Button.Interact], ...common]
    : [[Pad.A, Button.Jump], [Pad.LT, Button.Interact], ...common];
}

export const PAD_TUNING = {
  stickInner: 0.2,
  stickOuter: 0.92,
  trigger: 0.35,
  activity: 0.5,
  navDelay: 380,
  navRepeat: 110,
} as const;

export const TOUCH_TUNING = {
  dead: 0.14,
  mouseGuardMs: 900,
} as const;

export type DeviceKind = "keyboard" | "gamepad" | "touch";

export function bindingLabel(
  action: Action | "confirm" | "back" | "move" | "aim",
  kind: DeviceKind,
  view: View,
  profile: "classic" | "open" = "classic",
): string[] {
  const bound = boundLabels(action, kind, profile === "open" ? "open" : view);
  if (bound) return bound;
  if (action === "power") {
    if (kind === "touch") return ["Power"];
    const inputs = POWER_BINDINGS[profile === "open" ? "open" : view][kind];
    return inputs.length ? inputLabels(kind, inputs) : ["RS"];
  }
  if (profile === "open") {
    if (kind === "keyboard" && action === "dash") return ["Shift", "Space"];
    if (kind === "keyboard" && action === "jump") return ["Space", "G"];
    if (kind === "gamepad" && action === "jump") return ["B"];
    if (kind === "touch" && action === "jump") return ["Jump"];
    if (kind === "keyboard" && action === "special") return ["L", "Middle mouse"];
    if (kind === "gamepad" && action === "secondary") return ["LT"];
    if (kind === "gamepad" && action === "item") return ["D-Down"];
    if (kind === "gamepad" && action === "pause") return ["Start"];
  }
  if (kind === "keyboard") {
    switch (action) {
      case "move": return ["WASD", "Arrows"];
      case "aim": return ["Mouse"];
      case "jump": return ["Space"];
      case "attack": return ["J", "Left mouse"];
      case "secondary": return ["K", "Right mouse"];
      case "special": return ["L", "Q"];
      case "dash": return ["Shift"];
      case "interact": return ["E"];
      case "item": return ["F"];
      case "pause": return ["Esc"];
      case "confirm": return ["Enter"];
      case "back": return ["Esc"];
    }
  }
  if (kind === "gamepad") {
    switch (action) {
      case "move": return ["LS"];
      case "aim": return ["RS"];
      case "jump": return ["A"];
      case "attack": return ["X", "RT"];
      case "secondary": return ["RB"];
      case "special": return ["Y"];
      case "dash": return ["B"];
      case "interact": return [view === "top" ? "A" : "LT"];
      case "item": return ["LB"];
      case "pause": return ["Start"];
      case "confirm": return ["A"];
      case "back": return ["B"];
    }
  }
  switch (action) {
    case "move": return ["Left stick"];
    case "aim": return ["Right stick"];
    case "confirm": return ["Tap"];
    case "back": return ["Close"];
    case "pause": return ["Pause"];
    default: return [action];
  }
}
