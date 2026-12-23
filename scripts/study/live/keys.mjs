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
    exit: ["KeyE"], handbrake: ["ShiftLeft", "ShiftRight", "Space"], horn: ["KeyG"], place: ["KeyJ", "Mouse0"], mine: ["KeyK", "Mouse2"],
  },
};

export function defaultKeyActions(kind) {
  const m = {};
  for (const [action, inputs] of Object.entries(KEY_DEFAULTS[kind])) for (const i of inputs) if (!i.startsWith("Mouse") && !(i in m)) m[i] = action;
  if (kind === "open") m.Space = "dash";
  return m;
}

export function resolveKeyboard(kind, controls) {
  const out = {};
  for (const [id, inputs] of Object.entries(KEY_DEFAULTS[kind])) {
    const over = controls?.keyboard?.[id];
    out[id] = [...(Array.isArray(over) ? over : inputs)];
  }
  return out;
}

export function pageBindings() {
  const c = document.querySelector("[data-gen-player]")?.__genPlayer;
  if (!c) return null;
  const spec = c.spec;
  const kind = spec.open ? "open" : spec.meta.view;
  try {
    const r = c.controls?.resolved?.();
    if (r?.keyboard) return { kind, source: "player", keyboard: r.keyboard, game: spec.controls ?? null };
  } catch {
  }
  const b = c.input?.bindings?.resolved;
  if (b?.keyboard) return { kind, source: "input", keyboard: b.keyboard, game: spec.controls ?? null };
  return { kind, source: "spec", keyboard: null, game: spec.controls ?? null };
}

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
    if (to !== key) map[key] = to ?? "";
  }
  for (const [pseudo, action, fallback] of [["@exit", "exit", "interact"], ["@handbrake", "handbrake", "dash"], ["@horn", "horn", "jump"]]) {
    map[pseudo] = first(action) ?? first(fallback) ?? "";
  }
  const translate = (key) => map[key] ?? key;
  translate.map = map;
  translate.action = (action) => first(action);
  return translate;
}
