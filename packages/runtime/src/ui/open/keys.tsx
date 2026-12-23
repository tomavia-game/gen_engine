import { useEffect, useRef, type ReactElement } from "react";
import { useHud } from "../context";
import { padIndex } from "@gen/spec";
import { controlLabel, type OpenAction as InputAction } from "../../input/openBindings";
import { wheelInputs } from "../../input/inForce";

export type OpenAction = "map" | "bag" | "build" | "wheel";

export const INPUT_ACTION: Record<OpenAction, InputAction> = { map: "map", bag: "craft", build: "build", wheel: "wheel" };

export const WHEEL_HOLD_MS = 300;

const isTextEntry = (el: Element | null) =>
  !!el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.tagName === "SELECT" || (el as HTMLElement).isContentEditable);

export function useWheelHold(open: () => void, active: boolean): void {
  const ref = useRef(open);
  ref.current = open;
  useEffect(() => {
    if (!active || typeof window === "undefined") return;
    let since = 0;
    let fired = false;
    let raf = 0;
    let keyDown = false;
    const onDown = (e: KeyboardEvent) => {
      if (!wheelInputs().keys.has(e.code) || e.repeat || e.ctrlKey || e.metaKey || e.altKey || isTextEntry(document.activeElement)) return;
      keyDown = true;
    };
    const onUp = (e: KeyboardEvent) => {
      if (wheelInputs().keys.has(e.code)) keyDown = false;
    };
    const pads = typeof navigator !== "undefined" && typeof navigator.getGamepads === "function";
    const poll = () => {
      raf = requestAnimationFrame(poll);
      let held = keyDown;
      if (pads) {
        const buttons = wheelInputs().pad.map(padIndex).filter((i) => i >= 0);
        for (const p of navigator.getGamepads()) if (p?.connected && buttons.some((i) => p.buttons[i]?.pressed)) held = true;
      }
      const now = performance.now();
      if (!held) {
        since = 0;
        fired = false;
        return;
      }
      if (!since) since = now;
      if (!fired && now - since >= WHEEL_HOLD_MS) {
        fired = true;
        ref.current();
      }
    };
    window.addEventListener("keydown", onDown, true);
    window.addEventListener("keyup", onUp, true);
    raf = requestAnimationFrame(poll);
    return () => {
      window.removeEventListener("keydown", onDown, true);
      window.removeEventListener("keyup", onUp, true);
      cancelAnimationFrame(raf);
    };
  }, [active]);
}

export function OpenKey({ action }: { action: OpenAction }): ReactElement | null {
  const { kind, view, game } = useHud();
  if (kind === "touch") return null;
  const label = controlLabel(INPUT_ACTION[action], kind, view, game?.profile ?? "open")[0];
  if (!label) return null;
  return <span className="gx-glyph"><span className={kind === "gamepad" ? "gx-padpill" : "gx-key"}>{label}</span></span>;
}

export function openKeyWord(action: OpenAction, kind: string, view: "side" | "top" = "top"): string {
  const k = kind === "gamepad" ? "gamepad" : kind === "touch" ? "touch" : "keyboard";
  const label = controlLabel(INPUT_ACTION[action], k, view, "open")[0] ?? action;
  return k === "touch" ? `tap ${label}` : `press ${label}`;
}
