/**
 * Keys and pad buttons for the open-world menus (map, items and crafting, build mode,
 * weapon wheel), and the glyphs that name them.
 *
 * The input layer (R2, `src/input`) owns game bindings and is adding these; until it
 * does, the HUD listens for them itself, the same way it listens for H and the left
 * stick click for "What now?". When R2's bindings send the same `menu` commands, drop
 * the listener here and read the labels from `input/bindings.ts`.
 */
import { useEffect, useRef, type ReactElement } from "react";
import { useHud } from "../context";

export type OpenAction = "map" | "bag" | "build" | "wheel";

export const OPEN_KEYS: Record<OpenAction, readonly string[]> = {
  map: ["KeyM"],
  bag: ["KeyC", "KeyI"],
  build: ["KeyB"],
  wheel: ["KeyV"],
};

const KEY_LABEL: Record<OpenAction, string> = { map: "M", bag: "C", build: "B", wheel: "V" };

/** Standard-mapping index of the right stick click: free in both views, so it opens the map. */
export const MAP_PAD_BUTTON = 11;

const isTextEntry = (el: Element | null) =>
  !!el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.tagName === "SELECT" || (el as HTMLElement).isContentEditable);

/** Calls `on(action)` for the open-world keys while `active`. */
export function useOpenKeys(on: (a: OpenAction) => void, active: boolean): void {
  const ref = useRef(on);
  ref.current = on;
  useEffect(() => {
    if (!active || typeof window === "undefined") return;
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.repeat || isTextEntry(document.activeElement)) return;
      for (const a of Object.keys(OPEN_KEYS) as OpenAction[]) {
        if (OPEN_KEYS[a].includes(e.code)) {
          e.preventDefault();
          e.stopPropagation();
          ref.current(a);
          return;
        }
      }
    };
    window.addEventListener("keydown", onKey, true);
    let raf = 0;
    let was = false;
    const pads = typeof navigator !== "undefined" && typeof navigator.getGamepads === "function";
    const poll = () => {
      raf = requestAnimationFrame(poll);
      let down = false;
      for (const p of navigator.getGamepads()) if (p?.connected && p.buttons[MAP_PAD_BUTTON]?.pressed) down = true;
      if (down && !was) ref.current("map");
      was = down;
    };
    if (pads) raf = requestAnimationFrame(poll);
    return () => {
      window.removeEventListener("keydown", onKey, true);
      cancelAnimationFrame(raf);
    };
  }, [active]);
}

/** The control for an open-world action on the device in use; nothing on touch (the button is the control). */
export function OpenKey({ action }: { action: OpenAction }): ReactElement | null {
  const { kind } = useHud();
  if (kind === "touch") return null;
  if (kind === "gamepad") {
    return action === "map" ? <span className="gx-glyph"><span className="gx-padpill">RS</span></span> : null;
  }
  return <span className="gx-glyph"><span className="gx-key">{KEY_LABEL[action]}</span></span>;
}

/** Plain words for the control, for sentences: "press M", "click the map button". */
export function openKeyWord(action: OpenAction, kind: string): string {
  if (kind === "keyboard") return `press ${KEY_LABEL[action]}`;
  if (kind === "gamepad" && action === "map") return "click the right stick";
  const names: Record<OpenAction, string> = { map: "Map", bag: "Items", build: "Build", wheel: "Weapons" };
  return `tap ${names[action]}`;
}
