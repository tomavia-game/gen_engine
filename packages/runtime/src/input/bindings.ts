/**
 * Device bindings. One table per device so the controls reference shown in the
 * pause menu and the glyphs in prompts come from the same data the input layer
 * uses: what the player reads is what the game does.
 */
import { Button, type View } from "@gen/spec";
import { boundLabels } from "./inForce";

/** Abstract game actions. Each maps to one `Button` bit except `pause`. */
export type Action = "jump" | "attack" | "secondary" | "special" | "dash" | "interact" | "item" | "pause";

export const ACTION_BUTTON: Record<Exclude<Action, "pause">, number> = {
  jump: Button.Jump,
  attack: Button.Attack,
  secondary: Button.Secondary,
  special: Button.Special,
  dash: Button.Dash,
  interact: Button.Interact,
  item: Button.Item,
};

/** Menu navigation, emitted by keyboard and gamepad while a menu has the input. */
export type NavAction = "up" | "down" | "left" | "right" | "confirm" | "back" | "pause";

/* ---------------------------------------------------------------- keyboard */

/** KeyboardEvent.code to button bit. Layout independent (KeyW is W on QWERTY, Z on AZERTY). */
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

/** Keys that confirm in menus. Space and E double as confirm so one hand never leaves the game keys. */
export const KEY_CONFIRM: ReadonlySet<string> = new Set(["Enter", "NumpadEnter", "Space", "KeyE", "KeyJ"]);
export const KEY_BACK: ReadonlySet<string> = new Set(["Escape", "Backspace"]);

/** Every key the game owns; default browser behaviour (scrolling, find) is suppressed for these. */
export function isGameKey(code: string): boolean {
  return code in KEY_BUTTONS || code in KEY_MOVE || KEY_PAUSE.has(code) || KEY_CONFIRM.has(code) || KEY_BACK.has(code);
}

/** Mouse button index (MouseEvent.button) to button bit. */
export const MOUSE_BUTTONS: Readonly<Record<number, number>> = {
  0: Button.Attack,
  2: Button.Secondary,
};

/* ----------------------------------------------------------------- gamepad */

/** Standard-mapping gamepad button indices. */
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

/**
 * Gamepad button index to button bit, by view. Top view has no jump, so A
 * becomes interact there. Side view puts interact on LT so A stays a pure jump
 * (talking to someone should never eat a jump in a platformer).
 */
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

/** Dead zones and thresholds, tuned for common pads with worn sticks. */
export const PAD_TUNING = {
  /** Radial inner dead zone for sticks, as a fraction of full deflection. */
  stickInner: 0.2,
  /** Deflection treated as full (sticks rarely reach 1.0 on diagonals). */
  stickOuter: 0.92,
  /** Analog trigger value counted as pressed. */
  trigger: 0.35,
  /** Deflection that counts as "the player touched the pad" for device switching and menus. */
  activity: 0.5,
  /** Menu navigation repeat: first delay and then interval, in ms. */
  navDelay: 380,
  navRepeat: 110,
} as const;

/* ------------------------------------------------------------------- touch */

export const TOUCH_TUNING = {
  /** Fraction of the stick radius ignored around the centre. */
  dead: 0.14,
  /** After a touch, mouse events for this long are treated as emulated and ignored. */
  mouseGuardMs: 900,
} as const;

/* ------------------------------------------------------- reference & glyphs */

export type DeviceKind = "keyboard" | "gamepad" | "touch";

/** Short label for the control bound to an action, used by prompts and the controls reference. */
export function bindingLabel(
  action: Action | "confirm" | "back" | "move" | "aim",
  kind: DeviceKind,
  view: View,
  profile: "classic" | "open" = "classic",
): string[] {
  // An action the creator or the player rebound shows what is bound (input/inForce.ts).
  const bound = boundLabels(action, kind, profile === "open" ? "open" : view);
  if (bound) return bound;
  // The open-world profile (openBindings.ts) keeps every classic key and adds a few.
  if (profile === "open") {
    if (kind === "keyboard" && action === "dash") return ["Shift", "Space"];
    // G2: Jump climbs, jumps across, vaults, rides zip lines and drops (Space while the prompt offers it).
    if (kind === "keyboard" && action === "jump") return ["Space", "G"];
    if (kind === "gamepad" && action === "jump") return ["B"];
    if (kind === "touch" && action === "jump") return ["Jump"];
    // G2: Q is Sneak in open worlds.
    if (kind === "keyboard" && action === "special") return ["L", "MMB"];
    if (kind === "gamepad" && action === "secondary") return ["LT"];
    if (kind === "gamepad" && action === "item") return ["D-Down"];
    if (kind === "gamepad" && action === "pause") return ["Start"];
  }
  if (kind === "keyboard") {
    switch (action) {
      case "move": return ["WASD", "Arrows"];
      case "aim": return ["Mouse"];
      case "jump": return ["Space"];
      case "attack": return ["J", "LMB"];
      case "secondary": return ["K", "RMB"];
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
