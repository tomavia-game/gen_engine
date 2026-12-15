// The game's own key bindings for play-live.mjs. The player is written with the default keys
// (WASD, J, E, Space...); every key it presses goes through `translate`, which maps a default key
// to its action for the game's kind and then to the first keyboard input the game binds to that
// action (`@gen/spec` controls.ts: the kind's defaults with spec.controls on top). A fresh browser
// context has no player overrides, so that is what a person meets.
//
// Fixed keys are not translated: Enter and Space confirm in menus, Escape pauses and goes back,
// Backspace goes back, the digits pick a weapon or block (runtime/src/input/compiled.ts).

/** Default keyboard inputs, as in packages/spec/src/controls.ts (CONTROL_DEFAULTS); keys-check.ts holds the two together. */
const KEY_COMMON = {
  move_up: ["KeyW", "ArrowUp"], move_down: ["KeyS", "ArrowDown"], move_left: ["KeyA", "ArrowLeft"], move_right: ["KeyD", "ArrowRight"],
  jump: ["Space"], attack: ["KeyJ", "Mouse0"], secondary: ["KeyK", "Mouse2"], special: ["KeyL", "KeyQ"], dash: ["ShiftLeft", "ShiftRight"],
  interact: ["KeyE"], item: ["KeyF"], help: ["KeyH"], pause: ["KeyP"],
};
export const KEY_DEFAULTS = {
  side: KEY_COMMON,
  top: KEY_COMMON,
  open: {
    ...KEY_COMMON,
    jump: ["KeyG", "Space"], special: ["KeyL", "Mouse1"], dash: ["ShiftLeft", "ShiftRight", "Space"],
    reload: ["KeyR"], next: ["KeyV"], prev: [], sneak: ["KeyQ"], option: ["KeyT"], option2: ["KeyU"], map: ["KeyM"],
    craft: ["KeyC"], inventory: ["KeyI"], build: ["KeyB"], view: ["KeyY"], camera_left: ["KeyZ"], camera_right: ["KeyX"],
    // Driving and building rows with their own bindings (Get out, Handbrake, Horn, Place, Mine).
    exit: ["KeyE"], handbrake: ["ShiftLeft", "ShiftRight", "Space"], horn: ["KeyG"], place: ["KeyJ", "Mouse0"], mine: ["KeyK", "Mouse2"],
  },
};

/** The action each default key the script presses stands for, by kind (a shared key goes to the use the script means). */
export function defaultKeyActions(kind) {
  const m = {};
  for (const [action, inputs] of Object.entries(KEY_DEFAULTS[kind])) for (const i of inputs) if (!i.startsWith("Mouse") && !(i in m)) m[i] = action;
  // The script holds Space to sprint in open worlds (G is its jump there) and to jump elsewhere.
  if (kind === "open") m.Space = "dash";
  return m;
}

/** Defaults of a kind with a ControlsSpec's keyboard layer on top, action by action (spec resolveControls). */
export function resolveKeyboard(kind, controls) {
  const out = {};
  for (const [id, inputs] of Object.entries(KEY_DEFAULTS[kind])) {
    const over = controls?.keyboard?.[id];
    out[id] = [...(Array.isArray(over) ? over : inputs)];
  }
  return out;
}

/** Page side: the bindings in force, from the player itself when this build exposes them, else resolved from the spec. */
export function pageBindings() {
  const c = document.querySelector("[data-gen-player]")?.__genPlayer;
  if (!c) return null;
  const spec = c.spec;
  const kind = spec.open ? "open" : spec.meta.view;
  try {
    const r = c.controls?.resolved?.();
    if (r?.keyboard) return { kind, source: "player", keyboard: r.keyboard, game: spec.controls ?? null };
  } catch {
    /* an older build */
  }
  const b = c.input?.bindings?.resolved;
  if (b?.keyboard) return { kind, source: "input", keyboard: b.keyboard, game: spec.controls ?? null };
  return { kind, source: "spec", keyboard: null, game: spec.controls ?? null };
}

/**
 * The translator for one game: default key -> the key (or "MouseN") the game binds to the same action.
 * Keys that are not a default of any action (Enter, Escape, Backspace, digits) pass through.
 */
export function makeTranslator(kind, keyboard) {
  const actions = defaultKeyActions(kind);
  const table = keyboard ?? {};
  const first = (action) => {
    const inputs = table[action] ?? KEY_DEFAULTS[kind][action] ?? [];
    return inputs.find((i) => !i.startsWith("Mouse")) ?? inputs[0] ?? null;
  };
  const map = {};
  for (const [key, action] of Object.entries(actions)) {
    const to = first(action);
    // An action the game leaves unbound: press nothing rather than a key that may now do something else.
    if (to !== key) map[key] = to ?? "";
  }
  // Actions the script names directly (no default key of their own to translate from): "@exit" is the
  // game's Get out key, falling back to interact in builds and games without that row.
  for (const [pseudo, action, fallback] of [["@exit", "exit", "interact"], ["@handbrake", "handbrake", "dash"], ["@horn", "horn", "jump"]]) {
    map[pseudo] = first(action) ?? first(fallback) ?? "";
  }
  const translate = (key) => map[key] ?? key;
  translate.map = map;
  translate.action = (action) => first(action);
  return translate;
}
