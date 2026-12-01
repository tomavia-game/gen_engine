/**
 * Minimal keyboard input used only when `createInput` is unavailable (the
 * input module is still a stub that throws). The real module replaces it with
 * gamepad, touch and remapping; this keeps the shell playable meanwhile.
 */
import { Button, type InputFrame, type UiCommand } from "@gen/spec";
import type { InputKind, InputSource } from "../contracts";

const KEYS: Record<string, number> = {
  Space: Button.Jump, KeyZ: Button.Jump, KeyW: 0, ArrowUp: 0,
  KeyJ: Button.Attack, KeyX: Button.Attack, KeyK: Button.Secondary, KeyC: Button.Secondary,
  KeyL: Button.Special, KeyV: Button.Special, ShiftLeft: Button.Dash, ShiftRight: Button.Dash,
  KeyE: Button.Interact, Enter: Button.Interact, KeyQ: Button.Item,
};

export function createFallbackInput(target: HTMLElement): InputSource {
  const down = new Set<string>();
  let ui: UiCommand | undefined;
  let pause = false;
  let mouse: { x: number; y: number } | null = null;
  let mouseButtons = 0;
  const onKey = (e: KeyboardEvent) => {
    if (e.type === "keydown") {
      if (e.code === "Escape" || e.code === "KeyP") pause = true;
      down.add(e.code);
      if (e.code.startsWith("Arrow") || e.code === "Space") e.preventDefault();
    } else down.delete(e.code);
  };
  const onMouse = (e: MouseEvent) => {
    const r = target.getBoundingClientRect();
    mouse = { x: e.clientX - r.left, y: e.clientY - r.top };
    if (e.type === "mousedown") mouseButtons |= e.button === 2 ? Button.Secondary : Button.Attack;
    if (e.type === "mouseup") mouseButtons &= ~(e.button === 2 ? Button.Secondary : Button.Attack);
  };
  const blur = () => down.clear();
  window.addEventListener("keydown", onKey);
  window.addEventListener("keyup", onKey);
  window.addEventListener("blur", blur);
  target.addEventListener("mousemove", onMouse);
  target.addEventListener("mousedown", onMouse);
  target.addEventListener("mouseup", onMouse);
  const has = (...codes: string[]) => codes.some((c) => down.has(c));
  return {
    kind: "keyboard" as InputKind,
    read(aimFrom) {
      const f: InputFrame = {
        moveX: (has("ArrowRight", "KeyD") ? 1 : 0) - (has("ArrowLeft", "KeyA") ? 1 : 0),
        moveY: (has("ArrowDown", "KeyS") ? 1 : 0) - (has("ArrowUp", "KeyW") ? 1 : 0),
        aimX: 0,
        aimY: 0,
        buttons: mouseButtons,
      };
      for (const [code, bit] of Object.entries(KEYS)) if (bit && down.has(code)) f.buttons |= bit;
      if (mouse && aimFrom) {
        f.aimX = mouse.x - aimFrom.x;
        f.aimY = mouse.y - aimFrom.y;
      }
      if (ui) {
        f.ui = ui;
        ui = undefined;
      }
      return f;
    },
    onKindChange() {
      return () => {};
    },
    pushUi(cmd) {
      ui = cmd;
    },
    consumePause() {
      const p = pause;
      pause = false;
      return p;
    },
    destroy() {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("keyup", onKey);
      window.removeEventListener("blur", blur);
      target.removeEventListener("mousemove", onMouse);
      target.removeEventListener("mousedown", onMouse);
      target.removeEventListener("mouseup", onMouse);
    },
  };
}
