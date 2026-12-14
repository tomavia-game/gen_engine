/**
 * The bindings in force, for everything a player reads (docs/feedback/streams/d-controls.md).
 *
 * Every key or button the HUD names comes from `controlLabel` (openBindings.ts). The player
 * shell sets the bindings it gave the input here (`setBindingsInForce`), and the label
 * functions ask `boundLabels` first: for an action whose binding is the kind's default it
 * answers null and the label tables of before apply unchanged; for a changed one it derives
 * the labels from the inputs (`@gen/spec` inputLabels), and a derived row (Accelerate,
 * Handbrake, Get out...) from the action it follows.
 *
 * Module state, like `setLookLabels`: two live players on one page would share it, which
 * the site never does. Pure otherwise.
 */
import { CONTROL_DEFAULTS, inputLabel, inputLabels, type ControlKind, type ResolvedControls } from "@gen/spec";

let inForce: ResolvedControls | null = null;
let version = 0;

/** Set by the player shell when the bindings change; null goes back to the defaults. */
export function setBindingsInForce(resolved: ResolvedControls | null): void {
  inForce = resolved;
  version++;
}

export function bindingsInForce(): ResolvedControls | null {
  return inForce;
}

/** Changes on every `setBindingsInForce`, for memo keys. */
export function bindingsVersion(): number {
  return version;
}

/** The bindings in force for a kind of game, or null when they are another kind's or none are set. */
export function boundFor(kind: ControlKind): ResolvedControls | null {
  return inForce && inForce.kind === kind ? inForce : null;
}

type Device = "keyboard" | "gamepad";

/** The inputs of an action on a device for a kind: the bindings in force, else the defaults. */
export function boundInputs(kind: ControlKind, device: Device, id: string): string[] {
  return boundFor(kind)?.[device][id] ?? CONTROL_DEFAULTS[kind][device][id] ?? [];
}

const same = (a: readonly string[] | undefined, b: readonly string[] | undefined) =>
  (a ?? []).length === (b ?? []).length && (a ?? []).every((x, i) => x === b![i]);

/** What a label says when an action has nothing bound. */
const NONE: Record<Device, string> = { keyboard: "No key", gamepad: "No button" };

const MOVE = ["move_up", "move_left", "move_down", "move_right"] as const;

/** "WASD", "Arrows", or the four keys of a slot in the order up, left, down, right ("I J K L"). */
function moveSlots(b: Record<string, string[]>): string[] {
  const [up, left, down, right] = MOVE.map((id) => b[id] ?? []);
  const n = Math.max(up!.length, left!.length, down!.length, right!.length);
  const out: string[] = [];
  for (let i = 0; i < n; i++) {
    const slot = [up![i], left![i], down![i], right![i]];
    const key = slot.join(",");
    const l = key === "KeyW,KeyA,KeyS,KeyD" ? "WASD"
      : key === "ArrowUp,ArrowLeft,ArrowDown,ArrowRight" ? "Arrows"
      : slot.filter((x): x is string => !!x).map((x) => inputLabel("keyboard", x)).join(" ");
    if (l && !out.includes(l)) out.push(l);
  }
  return out;
}

/** "A D" for a pair of keys, slot by slot. */
function pairSlots(a: readonly string[], b: readonly string[]): string[] {
  const out: string[] = [];
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    const l = [a[i], b[i]].filter((x): x is string => !!x).map((x) => inputLabel("keyboard", x)).join(" ");
    if (l && !out.includes(l)) out.push(l);
  }
  return out;
}

/**
 * Labels for an action from the bindings in force, or null when the labels of before
 * apply: on touch, for actions whose controls are fixed, and for actions (and the actions
 * a derived row follows) that are at the kind's defaults. `look`: the camera is a chase or
 * first-person one, so the camera row also names the mouse.
 */
export function boundLabels(action: string, device: Device | "touch", kind: ControlKind, look = false): string[] | null {
  if (device === "touch") return null;
  const r = boundFor(kind);
  if (!r) return null;
  const b = r[device];
  const base = CONTROL_DEFAULTS[kind][device];
  const changed = (...ids: string[]) => ids.some((id) => id in base && !same(b[id], base[id]));
  const list = (inputs: readonly string[]) => (inputs.length ? inputLabels(device, inputs) : [NONE[device]]);
  const own = (id: string) => list(b[id] ?? []);
  const keys = device === "keyboard";
  switch (action) {
    case "move":
      return keys && changed(...MOVE) ? orNone(moveSlots(b), device) : null;
    case "steer":
      return keys && changed("move_left", "move_right") ? orNone(pairSlots(b.move_left ?? [], b.move_right ?? []), device) : null;
    case "accelerate":
      return keys && changed("move_up") ? own("move_up") : null;
    case "brake":
      return keys && changed("move_down") ? own("move_down") : null;
    case "handbrake":
      return changed("dash") ? own("dash") : null;
    case "horn":
      // The jump keys that are not also Dash (a shared key is the handbrake in a vehicle); the pad's is fixed.
      return keys && changed("jump", "dash") ? list((b.jump ?? []).filter((k) => !(b.dash ?? []).includes(k))) : null;
    case "exit":
      return changed("interact") ? own("interact") : null;
    case "place":
      return changed("attack") ? own("attack") : null;
    case "mine":
      return changed("secondary") ? own("secondary") : null;
    case "camera":
      if (!keys || !changed("camera_left", "camera_right")) return null;
      return [...(look ? ["Mouse"] : []), ...orNone(pairSlots(b.camera_left ?? [], b.camera_right ?? []), device)];
    case "wheel":
      return changed("next") ? [`Hold ${own("next")[0]}`] : null;
    case "next":
    case "prev":
      if (!changed(action)) return null;
      // The mouse wheel stays Next and Prev whatever the keys.
      return keys ? ["Wheel", ...inputLabels(device, b[action] ?? [])] : own(action);
    case "inventory":
      // A pad without a bag button opens the bag with the crafting button.
      if (!keys && !(b.inventory ?? []).length) return changed("craft", "inventory") ? own("craft") : null;
      return changed("inventory") ? own("inventory") : null;
    case "map":
      return keys && changed("map") ? own("map") : null;
    case "help":
      return keys && changed("help") ? [...inputLabels(device, b.help ?? []), "Tab"] : null;
    case "jump": case "attack": case "secondary": case "special": case "dash": case "interact": case "item":
    case "reload": case "craft": case "build": case "view": case "sneak": case "option": case "option2":
      return changed(action) ? own(action) : null;
    default:
      // pause (Esc), confirm, back, aim, select, target: fixed.
      return null;
  }
}

function orNone(labels: string[], device: Device): string[] {
  return labels.length ? labels : [NONE[device]];
}

/** Keys that open "What now?": the help action's keys and Tab, which is fixed. */
export function helpKeys(kind: ControlKind): ReadonlySet<string> {
  return new Set([...boundInputs(kind, "keyboard", "help"), "Tab"]);
}

/** Open worlds: what held opens the weapon wheel, the keys and pad buttons of Next. */
export function wheelInputs(): { keys: ReadonlySet<string>; pad: readonly string[] } {
  return {
    keys: new Set(boundInputs("open", "keyboard", "next").filter((k) => !k.startsWith("Mouse"))),
    pad: boundInputs("open", "gamepad", "next"),
  };
}
