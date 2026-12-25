import { Button, controlAction, mayShare, padIndex, resolveControls, type ControlContext, type ControlKind, type ResolvedControls, type View } from "@gen/spec";
import { Pad, type Dir } from "./bindings";
import type { BindingProfile, OpenIntent } from "./openBindings";

export const ACTION_BITS: Readonly<Record<string, number>> = {
  jump: Button.Jump,
  attack: Button.Attack,
  secondary: Button.Secondary,
  special: Button.Special,
  dash: Button.Dash,
  interact: Button.Interact,
  item: Button.Item,
  power: Button.Power,
  reload: Button.Reload,
  next: Button.Next,
  prev: Button.Prev,
  exit: Button.Interact,
  handbrake: Button.Dash,
  horn: Button.Jump,
  place: Button.Attack,
  mine: Button.Secondary,
};

export type Situation = ControlContext;
export const SITUATIONS: readonly Situation[] = ["foot", "vehicle", "build"];

const MOVE_DIRS: Readonly<Record<string, Dir>> = { move_up: "up", move_down: "down", move_left: "left", move_right: "right" };

const KEY_INTENT_ACTIONS: Readonly<Record<string, OpenIntent>> = {
  map: "map", craft: "craft", inventory: "inventory", build: "build", view: "view",
  option: "option:1", option2: "option:2", sneak: "sneak",
};

const PAD_INTENT_ACTIONS: Readonly<Record<string, OpenIntent>> = { craft: "craft", inventory: "inventory", build: "build" };

const DIGIT_INTENTS: Readonly<Record<string, OpenIntent>> = Object.fromEntries(
  Array.from({ length: 9 }, (_, i) => [`Digit${i + 1}`, `select:${i}` as OpenIntent]),
);

export interface PadOption {
  index: number;
  n: 1 | 2;
  bit: number;
}

export interface ButtonMap {
  readonly keyButtons: Readonly<Record<string, number>>;
  readonly keyJump: ReadonlySet<string>;
  readonly mouseButtons: Readonly<Record<number, number>>;
  readonly padButtons: ReadonlyArray<readonly [number, number]>;
  readonly padJump: ReadonlySet<number>;
  readonly padOptions: readonly PadOption[];
}

export interface CompiledBindings extends ButtonMap {
  readonly resolved: ResolvedControls;
  readonly kind: ControlKind;
  readonly profile: BindingProfile;
  readonly situations: Readonly<Record<Situation, ButtonMap>>;
  readonly keyMove: Readonly<Record<string, Dir>>;
  readonly pauseKeys: ReadonlySet<string>;
  readonly confirmKeys: ReadonlySet<string>;
  readonly backKeys: ReadonlySet<string>;
  readonly keyIntents: Readonly<Record<string, OpenIntent>>;
  readonly keyTurn: Readonly<Record<string, number>>;
  readonly padIntents: ReadonlyArray<readonly [number, OpenIntent]>;
  readonly padSneak: readonly number[];
  readonly padView: readonly number[];
  readonly ownedKeys: ReadonlySet<string>;
}

export function profileKind(profile: BindingProfile, view: View): ControlKind {
  return profile === "open" ? "open" : view;
}

const isMouse = (input: string) => /^Mouse[0-2]$/.test(input);

function compileSituation(resolved: ResolvedControls, situation: Situation): ButtonMap {
  const kind = resolved.kind;
  const keys = resolved.keyboard;
  const pads = resolved.gamepad;
  const live = (id: string) => controlAction(id)?.contexts.includes(situation) ?? true;
  const shared = (device: "keyboard" | "gamepad", inputs: Record<string, string[]>, input: string, a: string, b: string) =>
    live(a) && live(b) && (inputs[a] ?? []).includes(input) && (inputs[b] ?? []).includes(input) && mayShare(kind, device, a, b);

  const keyButtons: Record<string, number> = {};
  const keyJump = new Set<string>();
  const mouseButtons: Record<number, number> = {};
  for (const [id, bit] of Object.entries(ACTION_BITS)) {
    if (!live(id)) continue;
    for (const input of keys[id] ?? []) {
      if (isMouse(input)) {
        const n = Number(input.slice(5));
        mouseButtons[n] = (mouseButtons[n] ?? 0) | bit;
        continue;
      }
      if (shared("keyboard", keys, input, "jump", "dash")) {
        keyJump.add(input);
        if (id === "jump") continue;
      }
      keyButtons[input] = (keyButtons[input] ?? 0) | bit;
    }
  }

  const padButtons: [number, number][] = [];
  const padJump = new Set<number>();
  for (const [id, bit] of Object.entries(ACTION_BITS)) {
    if (!live(id)) continue;
    for (const input of pads[id] ?? []) {
      const index = padIndex(input);
      if (index < 0) continue;
      if (situation === "vehicle" && PAD_TRIGGERS.has(index)) continue;
      if (shared("gamepad", pads, input, "jump", "dash")) {
        padJump.add(index);
        if (id === "jump") continue;
      }
      padButtons.push([index, bit]);
    }
  }
  const padOptions: PadOption[] = [];
  if (kind === "open") {
    const optionPartner = situation === "build" ? "place" : "attack";
    for (const [id, n, partner] of [["option", 1, optionPartner], ["option2", 2, "special"]] as const) {
      for (const input of pads[id] ?? []) {
        const index = padIndex(input);
        if (index < 0) continue;
        const bit = shared("gamepad", pads, input, id, partner) ? ACTION_BITS[partner]! : 0;
        padOptions.push({ index, n, bit });
      }
    }
  }
  return { keyButtons, keyJump, mouseButtons, padButtons, padJump, padOptions };
}

export function compileBindings(resolved: ResolvedControls): CompiledBindings {
  const kind = resolved.kind;
  const open = kind === "open";
  const keys = resolved.keyboard;
  const pads = resolved.gamepad;

  const foot = compileSituation(resolved, "foot");
  const situations: Record<Situation, ButtonMap> = open
    ? { foot, vehicle: compileSituation(resolved, "vehicle"), build: compileSituation(resolved, "build") }
    : { foot, vehicle: foot, build: foot };

  const keyMove: Record<string, Dir> = {};
  for (const [id, dir] of Object.entries(MOVE_DIRS)) for (const input of keys[id] ?? []) keyMove[input] = dir;
  const pauseKeys = new Set(["Escape", ...(keys.pause ?? [])]);
  const confirmKeys = new Set(["Enter", "NumpadEnter", "Space", ...[...(keys.interact ?? []), ...(keys.attack ?? [])].filter((k) => !isMouse(k))]);
  const backKeys = new Set(["Escape", "Backspace"]);
  const keyIntents: Record<string, OpenIntent> = {};
  const keyTurn: Record<string, number> = {};
  if (open) {
    for (const [id, intent] of Object.entries(KEY_INTENT_ACTIONS)) for (const input of keys[id] ?? []) if (!isMouse(input)) keyIntents[input] = intent;
    Object.assign(keyIntents, DIGIT_INTENTS);
    for (const input of keys.camera_left ?? []) keyTurn[input] = -1;
    for (const input of keys.camera_right ?? []) keyTurn[input] = 1;
  }

  const padIntents: [number, OpenIntent][] = [];
  const padSneak: number[] = [];
  const padView: number[] = [];
  if (open) {
    for (const [id, intent] of Object.entries(PAD_INTENT_ACTIONS)) {
      for (const input of pads[id] ?? []) if (padIndex(input) >= 0) padIntents.push([padIndex(input), intent]);
    }
    for (const input of pads.sneak ?? []) if (padIndex(input) >= 0) padSneak.push(padIndex(input));
    for (const input of pads.view ?? []) if (padIndex(input) >= 0) padView.push(padIndex(input));
  }

  const ownedKeys = new Set<string>([
    ...SITUATIONS.flatMap((s) => [...Object.keys(situations[s].keyButtons), ...situations[s].keyJump]),
    ...Object.keys(keyMove), ...pauseKeys, ...confirmKeys, ...backKeys, ...Object.keys(keyIntents), ...Object.keys(keyTurn),
  ]);

  return {
    resolved, kind, profile: open ? "open" : "classic", situations, ...foot,
    keyMove, pauseKeys, confirmKeys, backKeys, keyIntents, keyTurn, padIntents, padSneak, padView, ownedKeys,
  };
}

const DEFAULTS = new Map<ControlKind, CompiledBindings>();

export function defaultBindings(kind: ControlKind): CompiledBindings {
  let c = DEFAULTS.get(kind);
  if (!c) DEFAULTS.set(kind, (c = compileBindings(resolveControls(kind))));
  return c;
}

export const PAD_TRIGGERS: ReadonlySet<number> = new Set([Pad.LT, Pad.RT]);
