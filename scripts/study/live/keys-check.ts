// Holds play-live's key translation (live/keys.mjs) to the engine: its default tables equal
// @gen/spec's CONTROL_DEFAULTS, its resolution equals resolveControls, and for every kind of game
// and the presets a creator can pick (the defaults, "arrows", "left_handed") plus a single rebind,
// the keys the script presses, fed to the runtime's own InputCore with the game's bindings, walk up
// and right, attack and talk. No browser needed.
//
//   node_modules/.bin/tsx scripts/study/live/keys-check.ts
import { Button, CONTROL_DEFAULTS, presetControls, resolveControls, type ControlKind, type ControlsSpec } from "../../../packages/spec/src/index.ts";
import { InputCore } from "../../../packages/runtime/src/input/core.ts";
import { KEY_DEFAULTS, makeTranslator, resolveKeyboard } from "./keys.mjs";

let bad = 0;
const check = (ok: boolean, what: string) => {
  if (!ok) bad++;
  console.log(`${ok ? "ok  " : "FAIL"} ${what}`);
};
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

for (const kind of ["side", "top", "open"] as ControlKind[]) {
  check(same(KEY_DEFAULTS[kind], CONTROL_DEFAULTS[kind].keyboard), `${kind}: keys.mjs defaults equal CONTROL_DEFAULTS`);
  const layers: [string, ControlsSpec][] = [
    ["defaults", {}],
    ["arrows", presetControls("arrows", kind)],
    ["left_handed", presetControls("left_handed", kind)],
    ["interact on R", { keyboard: { interact: ["KeyR"], ...(kind === "open" ? { reload: ["KeyN"] } : {}) } }],
  ];
  for (const [name, controls] of layers) {
    const resolved = resolveControls(kind, controls);
    check(same(resolveKeyboard(kind, controls), resolved.keyboard), `${kind}/${name}: resolution equals resolveControls`);
    const tr = makeTranslator(kind, resolved.keyboard);
    const core = new InputCore({ view: kind === "side" ? "side" : "top", twinStick: false, profile: kind === "open" ? "open" : "classic" });
    core.setBindings(resolved);
    const frame = (keys: string[]) => {
      for (const k of keys) core.keyDown(tr(k));
      const f = core.read();
      for (const k of keys) core.keyUp(tr(k));
      core.read();
      return f;
    };
    const up = frame(["KeyW", "KeyD"]);
    check((kind === "side" || up.moveY < 0) && up.moveX > 0, `${kind}/${name}: W+D pressed as ${tr("KeyW")}+${tr("KeyD")} moves up and right (${up.moveX}, ${up.moveY})`);
    const atk = frame(["KeyJ"]);
    check((atk.buttons & Button.Attack) !== 0, `${kind}/${name}: J pressed as ${tr("KeyJ")} attacks`);
    const use = frame(["KeyE"]);
    check((use.buttons & Button.Interact) !== 0, `${kind}/${name}: E pressed as ${tr("KeyE")} interacts`);
    if (kind !== "open") {
      const j = frame(["Space"]);
      check((j.buttons & Button.Jump) !== 0, `${kind}/${name}: Space pressed as ${tr("Space")} jumps`);
    } else {
      const j = frame(["KeyG"]);
      check((j.buttons & Button.Jump) !== 0, `${kind}/${name}: G pressed as ${tr("KeyG")} jumps`);
    }
  }
}
// The Get out key: the exit row where the game binds one, else interact.
{
  const open = makeTranslator("open", resolveControls("open", { keyboard: { exit: ["KeyX"], camera_right: ["Period"] } }).keyboard);
  check(open("@exit") === "KeyX", `an open world with Get out on X gets off with ${open("@exit")}`);
  const top = makeTranslator("top", resolveControls("top", {}).keyboard);
  check(top("@exit") === "KeyE", `a game without the row gets off with interact (${top("@exit")})`);
}
console.log(bad ? `${bad} check(s) failed` : "all checks passed");
process.exit(bad ? 1 : 0);
