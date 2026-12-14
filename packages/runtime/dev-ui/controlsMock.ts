/**
 * An in-memory `ControlsChoice` for the HUD dev page and the HUD tests: the same three
 * layers and checks as the player's (`player/controls.ts`), without the browser save or the
 * input layer. `capture` listens to the window in the capture phase so a press reaches
 * neither the game nor the menu; tests drive it with `press(input)` instead.
 */
import { controlIssues, mergeControls, resolveControls, sparseControls, type ControlDevice, type ControlKind, type ControlsSpec } from "@gen/spec";
import type { ControlsChoice } from "../src/contracts";

export interface MemoryControls extends ControlsChoice {
  /** Finish a running capture as if `input` was pressed (null cancels). False when none runs. */
  press(input: string | null): boolean;
  /** The device of the running capture, if any. */
  capturing(): ControlDevice | null;
  /** Every layer `set` accepted, oldest first. */
  readonly sets: ControlsSpec[];
}

const PAD_NAMES = ["A", "B", "X", "Y", "LB", "RB", "LT", "RT", "Back", "Start", "LS", "RS", "Up", "Down", "Left", "Right"];

export function memoryControls(
  kind: ControlKind,
  opts: { game?: ControlsSpec; player?: ControlsSpec; creator?: (controls: ControlsSpec) => Promise<{ ok: boolean; message: string }> } = {},
): MemoryControls {
  const game = opts.game ?? {};
  let player: ControlsSpec = opts.player ?? {};
  const fns = new Set<() => void>();
  const sets: ControlsSpec[] = [];
  let pending: { device: ControlDevice; fn: (input: string | null) => void; stop: () => void } | null = null;

  const finish = (input: string | null) => {
    const p = pending;
    if (!p) return false;
    pending = null;
    p.stop();
    p.fn(input);
    return true;
  };

  const listen = (device: ControlDevice): (() => void) => {
    if (typeof window === "undefined") return () => {};
    const swallow = (e: Event) => {
      e.preventDefault();
      e.stopImmediatePropagation();
    };
    const onKey = (e: KeyboardEvent) => {
      swallow(e);
      if (e.repeat) return;
      if (e.code === "Escape") finish(null);
      else if (device === "keyboard") finish(e.code);
    };
    const onMouse = (e: MouseEvent) => {
      if (device !== "keyboard" || e.button > 2) return;
      // A click on the screen's own buttons (Back, the tabs) is not a binding.
      if ((e.target as Element | null)?.closest?.("button")) return;
      swallow(e);
      finish(`Mouse${e.button}`);
    };
    let raf = 0;
    const was = new Set<number>();
    const pads = () => {
      const pad = Array.from(navigator.getGamepads?.() ?? []).find((p) => p);
      if (pad) {
        pad.buttons.forEach((b, i) => {
          if (b.pressed && !was.has(i)) {
            was.add(i);
            const name = PAD_NAMES[i];
            if (name === "Start") finish(null);
            else if (name && device === "gamepad") finish(name);
          } else if (!b.pressed) was.delete(i);
        });
      }
      if (pending) raf = requestAnimationFrame(pads);
    };
    // Buttons already down when the capture starts (the confirm that opened it) do not count.
    const first = Array.from(navigator.getGamepads?.() ?? []).find((p) => p);
    first?.buttons.forEach((b, i) => b.pressed && was.add(i));
    raf = requestAnimationFrame(pads);
    window.addEventListener("keydown", onKey, true);
    window.addEventListener("keyup", swallow, true);
    window.addEventListener("mousedown", onMouse, true);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("keydown", onKey, true);
      window.removeEventListener("keyup", swallow, true);
      window.removeEventListener("mousedown", onMouse, true);
    };
  };

  const choice: MemoryControls = {
    kind,
    sets,
    game: () => game,
    player: () => player,
    resolved: () => resolveControls(kind, game, player),
    set(next) {
      const issues = controlIssues(kind, mergeControls(game, next));
      if (issues.length) return issues;
      player = next;
      sets.push(next);
      for (const fn of fns) fn();
      return [];
    },
    subscribe(fn) {
      fns.add(fn);
      return () => fns.delete(fn);
    },
    capture(device, fn) {
      finish(null);
      const entry = { device, fn, stop: () => {} };
      pending = entry;
      entry.stop = listen(device);
      return () => {
        if (pending === entry) {
          pending = null;
          entry.stop();
        }
      };
    },
    press: finish,
    capturing: () => pending?.device ?? null,
  };
  if (opts.creator) {
    const save = opts.creator;
    choice.saveAsGame = () => save(sparseControls(kind, mergeControls(game, player)));
  }
  return choice;
}
