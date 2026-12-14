/**
 * Bindings as data (docs/feedback/streams/d-controls.md): the tables `InputCore` and
 * `readPads` act on, compiled from a `ResolvedControls` (`@gen/spec` controls.ts: the
 * defaults of the game's kind, then the game's own, then the player's).
 *
 * Compiling the defaults of a kind gives exactly the static tables every game used before
 * (bindings.ts, openBindings.ts); `compiled.test.ts` holds it to them field by field, so a
 * game without `spec.controls` and a player without changes get the same input as before.
 *
 * Fixed, whatever the bindings: Escape pauses and goes back, Enter and Space confirm, the
 * number keys pick a weapon or block, the pad's Start pauses, Back pauses (the map in an
 * open world), A confirms and B goes back in menus, and the triggers are the pedals while
 * driving (never a button in a vehicle). Pure.
 *
 * Situations (design review 15): an open world compiles one button map per situation, on
 * foot, in a vehicle and in build mode, from the actions live there (`ControlAction.contexts`).
 * Get out, the handbrake and the horn give the sim the buttons it reads in a vehicle
 * (Interact, Dash, Jump); Place and Mine the ones it reads in build mode (Attack, Secondary).
 * At the defaults every key gives the same button in every situation, as the one table did.
 */
import { Button, controlAction, mayShare, padIndex, resolveControls, type ControlContext, type ControlKind, type ResolvedControls, type View } from "@gen/spec";
import { Pad, type Dir } from "./bindings";
import type { BindingProfile, OpenIntent } from "./openBindings";

/** The button bit of each action that is a held button of the sim. */
export const ACTION_BITS: Readonly<Record<string, number>> = {
  jump: Button.Jump,
  attack: Button.Attack,
  secondary: Button.Secondary,
  special: Button.Special,
  dash: Button.Dash,
  interact: Button.Interact,
  item: Button.Item,
  reload: Button.Reload,
  next: Button.Next,
  prev: Button.Prev,
  // The sim reads these buttons in a vehicle and in build mode (vehicles/player.ts, survival/build.ts).
  exit: Button.Interact,
  handbrake: Button.Dash,
  horn: Button.Jump,
  place: Button.Attack,
  mine: Button.Secondary,
};

/** Where the player is, for which button map applies: on foot, in a vehicle, in build mode. */
export type Situation = ControlContext;
export const SITUATIONS: readonly Situation[] = ["foot", "vehicle", "build"];

const MOVE_DIRS: Readonly<Record<string, Dir>> = { move_up: "up", move_down: "down", move_left: "left", move_right: "right" };

/** Open-world actions that become a UI intent on a key press. */
const KEY_INTENT_ACTIONS: Readonly<Record<string, OpenIntent>> = {
  map: "map", craft: "craft", inventory: "inventory", build: "build", view: "view",
  option: "option:1", option2: "option:2", sneak: "sneak",
};

/** Open-world actions that become a UI intent on a pad press (view, sneak and the options have rules of their own). */
const PAD_INTENT_ACTIONS: Readonly<Record<string, OpenIntent>> = { craft: "craft", inventory: "inventory", build: "build" };

/** The number keys: weapon or block slots 1 to 9. Fixed. */
const DIGIT_INTENTS: Readonly<Record<string, OpenIntent>> = Object.fromEntries(
  Array.from({ length: 9 }, (_, i) => [`Digit${i + 1}`, `select:${i}` as OpenIntent]),
);

/** A pad button that is an action's bit and, while the prompt shows that many choices, the choice instead. */
export interface PadOption {
  index: number;
  /** 1 for the second choice, 2 for the third. */
  n: 1 | 2;
  /** The bit it gives up while the choice is shown (0 when the button does nothing else). */
  bit: number;
}

/** The held buttons of one situation, per device. */
export interface ButtonMap {
  /** Key code to button bit. A key bound to both Jump and Dash (open worlds) is Dash here; see `keyJump`. */
  readonly keyButtons: Readonly<Record<string, number>>;
  /** Keys that are Dash and, while the prompt offers a jump on foot, Jump instead. */
  readonly keyJump: ReadonlySet<string>;
  /** Mouse button (MouseEvent.button) to button bit. */
  readonly mouseButtons: Readonly<Record<number, number>>;
  /** Pad button index to button bit. A button bound to both Jump and Dash is Dash here; see `padJump`. */
  readonly padButtons: ReadonlyArray<readonly [number, number]>;
  /** Pad buttons that are Dash and, while the prompt offers a jump on foot, Jump instead. */
  readonly padJump: ReadonlySet<number>;
  /** Open worlds: pad buttons that take the prompt's second and third choices. */
  readonly padOptions: readonly PadOption[];
}

export interface CompiledBindings extends ButtonMap {
  /** What this was compiled from. */
  readonly resolved: ResolvedControls;
  readonly kind: ControlKind;
  readonly profile: BindingProfile;
  /**
   * The button map of each situation. The fields of `ButtonMap` on the object itself are the
   * foot map (a game without `spec.open` is always on foot, so its three are the same).
   */
  readonly situations: Readonly<Record<Situation, ButtonMap>>;
  readonly keyMove: Readonly<Record<string, Dir>>;
  /** Escape and the keys of `pause`. */
  readonly pauseKeys: ReadonlySet<string>;
  /** Enter, NumpadEnter, Space and the keyboard keys of `interact` and `attack`. */
  readonly confirmKeys: ReadonlySet<string>;
  readonly backKeys: ReadonlySet<string>;
  /** Open worlds: keys that ask for a UI intent (map, craft, the prompt's choices, sneak, the number keys). */
  readonly keyIntents: Readonly<Record<string, OpenIntent>>;
  /** Open worlds: keys that turn the camera, -1 left and 1 right. */
  readonly keyTurn: Readonly<Record<string, number>>;
  /** Open worlds: pad buttons that ask for a UI intent on press (crafting, the bag, build mode). */
  readonly padIntents: ReadonlyArray<readonly [number, OpenIntent]>;
  /** Open worlds: pad buttons that turn sneaking on and off. */
  readonly padSneak: readonly number[];
  /** Open worlds: pad buttons that change the camera on foot. */
  readonly padView: readonly number[];
  /** Every key the game owns: the browser's default (scrolling, find) is suppressed for these. */
  readonly ownedKeys: ReadonlySet<string>;
}

/** The control kind a binding profile and view mean. */
export function profileKind(profile: BindingProfile, view: View): ControlKind {
  return profile === "open" ? "open" : view;
}

const isMouse = (input: string) => /^Mouse[0-2]$/.test(input);

/** The button map of one situation from the bindings in force. */
function compileSituation(resolved: ResolvedControls, situation: Situation): ButtonMap {
  const kind = resolved.kind;
  const keys = resolved.keyboard;
  const pads = resolved.gamepad;
  const live = (id: string) => controlAction(id)?.contexts.includes(situation) ?? true;
  const shared = (device: "keyboard" | "gamepad", inputs: Record<string, string[]>, input: string, a: string, b: string) =>
    live(a) && live(b) && (inputs[a] ?? []).includes(input) && (inputs[b] ?? []).includes(input) && mayShare(kind, device, a, b);

  /* keyboard and mouse */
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
        // The shared key is Dash; Jump only while the prompt offers it (InputCore).
        if (id === "jump") continue;
      }
      keyButtons[input] = (keyButtons[input] ?? 0) | bit;
    }
  }

  /* gamepad */
  const padButtons: [number, number][] = [];
  const padJump = new Set<number>();
  for (const [id, bit] of Object.entries(ACTION_BITS)) {
    if (!live(id)) continue;
    for (const input of pads[id] ?? []) {
      const index = padIndex(input);
      if (index < 0) continue;
      // In a vehicle the triggers are the accelerator and the brake, never a button.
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
    // The second choice shares its button with Attack, in build mode with Place (same bit).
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

  /* keyboard */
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

  /* gamepad */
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

/** The compiled defaults of a kind (cached: they never change). */
export function defaultBindings(kind: ControlKind): CompiledBindings {
  let c = DEFAULTS.get(kind);
  if (!c) DEFAULTS.set(kind, (c = compileBindings(resolveControls(kind))));
  return c;
}

/** Pad buttons that are analog triggers (the pedals while driving). */
export const PAD_TRIGGERS: ReadonlySet<number> = new Set([Pad.LT, Pad.RT]);
