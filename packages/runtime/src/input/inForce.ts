import { CONTROL_DEFAULTS, inputLabel, inputLabels, type ControlKind, type ResolvedControls } from "@gen/spec";

let inForce: ResolvedControls | null = null;
let version = 0;

export function setBindingsInForce(resolved: ResolvedControls | null): void {
  inForce = resolved;
  version++;
}

export function bindingsInForce(): ResolvedControls | null {
  return inForce;
}

export function bindingsVersion(): number {
  return version;
}

export function boundFor(kind: ControlKind): ResolvedControls | null {
  return inForce && inForce.kind === kind ? inForce : null;
}

type Device = "keyboard" | "gamepad";

export function boundInputs(kind: ControlKind, device: Device, id: string): string[] {
  return boundFor(kind)?.[device][id] ?? CONTROL_DEFAULTS[kind][device][id] ?? [];
}

const same = (a: readonly string[] | undefined, b: readonly string[] | undefined) =>
  (a ?? []).length === (b ?? []).length && (a ?? []).every((x, i) => x === b![i]);

const NONE: Record<Device, string> = { keyboard: "No key", gamepad: "No button" };

const MOVE = ["move_up", "move_left", "move_down", "move_right"] as const;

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

function pairSlots(a: readonly string[], b: readonly string[]): string[] {
  const out: string[] = [];
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    const l = [a[i], b[i]].filter((x): x is string => !!x).map((x) => inputLabel("keyboard", x)).join(" ");
    if (l && !out.includes(l)) out.push(l);
  }
  return out;
}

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
    case "handbrake": case "horn": case "exit": case "place": case "mine":
      return changed(action) ? own(action) : null;
    case "camera":
      if (!keys || !changed("camera_left", "camera_right")) return null;
      return [...(look ? ["Mouse"] : []), ...orNone(pairSlots(b.camera_left ?? [], b.camera_right ?? []), device)];
    case "wheel":
      return changed("next") ? [`Hold ${own("next")[0]}`] : null;
    case "next":
    case "prev":
      if (!changed(action)) return null;
      return keys ? ["Wheel", ...inputLabels(device, b[action] ?? [])] : own(action);
    case "inventory":
      if (!keys && !(b.inventory ?? []).length) return changed("craft", "inventory") ? own("craft") : null;
      return changed("inventory") ? own("inventory") : null;
    case "power":
      return (b.power ?? []).length ? own("power") : null;
    case "map":
      return keys && changed("map") ? own("map") : null;
    case "help":
      return keys && changed("help") ? [...inputLabels(device, b.help ?? []), "Tab"] : null;
    case "jump": case "attack": case "secondary": case "special": case "dash": case "interact": case "item":
    case "reload": case "craft": case "build": case "view": case "sneak": case "option": case "option2":
      return changed(action) ? own(action) : null;
    default:
      return null;
  }
}

function orNone(labels: string[], device: Device): string[] {
  return labels.length ? labels : [NONE[device]];
}

export function helpKeys(kind: ControlKind): ReadonlySet<string> {
  return new Set([...boundInputs(kind, "keyboard", "help"), "Tab"]);
}

export function wheelInputs(): { keys: ReadonlySet<string>; pad: readonly string[] } {
  return {
    keys: new Set(boundInputs("open", "keyboard", "next").filter((k) => !k.startsWith("Mouse"))),
    pad: boundInputs("open", "gamepad", "next"),
  };
}
