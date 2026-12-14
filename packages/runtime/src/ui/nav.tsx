/**
 * Menu navigation shared by every screen.
 *
 * Keyboard and gamepad navigation arrive from the input layer as NavActions
 * (see input/core.ts). The top-most registered handler receives them. Menus
 * use real buttons and real DOM focus, so screen readers, mouse hover and
 * touch taps all agree with the keyboard about what is selected.
 */
import { createContext, useContext, useEffect, useRef, type ReactNode, type RefObject } from "react";
import type { NavAction } from "../input/bindings";
import type { InputSource } from "../contracts";
import { isGameInput } from "../input/dom";

export type NavHandler = (n: NavAction) => boolean | void;

export class NavRegistry {
  private stack: { h: { current: NavHandler } }[] = [];
  push(h: { current: NavHandler }): () => void {
    const entry = { h };
    this.stack.push(entry);
    return () => {
      const i = this.stack.indexOf(entry);
      if (i >= 0) this.stack.splice(i, 1);
    };
  }
  dispatch(n: NavAction): boolean {
    for (let i = this.stack.length - 1; i >= 0; i--) {
      if (this.stack[i]!.h.current(n) !== false) return true;
    }
    return false;
  }
}

const NavContext = createContext<NavRegistry | null>(null);

const FALLBACK_KEYS: Record<string, NavAction> = {
  ArrowUp: "up", ArrowDown: "down", ArrowLeft: "left", ArrowRight: "right",
  KeyW: "up", KeyS: "down", KeyA: "left", KeyD: "right",
  Enter: "confirm", Space: "confirm", Escape: "back", Backspace: "back",
};

/** Connects the input layer's navigation to the registry. Falls back to raw keys for foreign InputSources. */
export function NavProvider({ input, registry, children }: { input: InputSource; registry: NavRegistry; children: ReactNode }) {
  useEffect(() => {
    if (isGameInput(input)) return input.onNav((n) => registry.dispatch(n));
    const onKey = (e: KeyboardEvent) => {
      const n = FALLBACK_KEYS[e.code];
      if (n && !e.repeat && registry.dispatch(n)) e.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [input, registry]);
  return <NavContext.Provider value={registry}>{children}</NavContext.Provider>;
}

/** Receive navigation while mounted and `active`. Return false to let lower handlers see it. */
export function useNavHandler(handler: NavHandler, active = true): void {
  const reg = useContext(NavContext);
  const ref = useRef(handler);
  ref.current = handler;
  useEffect(() => {
    if (!reg || !active) return;
    return reg.push(ref);
  }, [reg, active]);
}

export const NAV_ATTR = "data-gx-nav";

function navItems(root: HTMLElement | null): HTMLElement[] {
  if (!root) return [];
  return Array.from(root.querySelectorAll<HTMLElement>(`[${NAV_ATTR}]`)).filter(
    (el) => el.getAttribute("aria-disabled") !== "true" && !(el as HTMLButtonElement).disabled,
  );
}

/**
 * Whether hovering may move a menu's focus. After the keyboard or a pad moves the focus, a
 * list that scrolls under a resting mouse fires pointerover on whatever slides under it;
 * that must not pull the focus back. Hover counts again once the mouse really moves (a
 * pointermove at new coordinates).
 */
export class HoverGate {
  private last: { x: number; y: number } | null = null;
  private held = false;

  /** A pointermove; true when it is real movement that lifts a hold. */
  moved(x: number, y: number): boolean {
    const same = !!this.last && this.last.x === x && this.last.y === y;
    this.last = { x, y };
    if (same || !this.held) return false;
    this.held = false;
    return true;
  }

  /** The focus was moved by the keyboard or a pad. */
  navigated(): void {
    this.held = true;
  }

  allows(): boolean {
    return !this.held;
  }
}

export interface MenuOptions {
  onBack?: () => void;
  /** Start / P. Defaults to onBack. */
  onPause?: () => void;
  /** Left and right also move between items (card rows). */
  horizontal?: boolean;
  /** Ignore confirm for this long after opening, so a mashed attack button cannot pick blindly. */
  guardMs?: number;
  /** A stricter test of a confirm than `guardMs` (the end card's, #154); false ignores it. */
  canConfirm?: () => boolean;
  autoFocus?: boolean;
  /** Called when focus moves, for UI sounds. */
  onMove?: () => void;
  active?: boolean;
}

/**
 * Focus management for a menu container: focuses the first item on open,
 * moves focus with navigation (wrapping), clicks the focused item on confirm,
 * keeps Tab inside the menu, follows mouse hover, and gives focus back to the
 * page when the menu closes.
 */
export function useMenu(ref: RefObject<HTMLElement | null>, opts: MenuOptions = {}): void {
  const optsRef = useRef(opts);
  optsRef.current = opts;
  const openedAt = useRef(0);
  const active = opts.active ?? true;
  const hover = useRef(new HoverGate());

  useEffect(() => {
    if (!active) return;
    openedAt.current = performance.now();
    const root = ref.current;
    if (!root) return;
    if (optsRef.current.autoFocus !== false) {
      const first = root.querySelector<HTMLElement>("[data-gx-autofocus]") ?? navItems(root)[0];
      first?.focus({ preventScroll: true });
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Tab") return;
      const items = navItems(root);
      if (!items.length) return;
      const i = items.indexOf(document.activeElement as HTMLElement);
      const next = e.shiftKey ? (i <= 0 ? items.length - 1 : i - 1) : (i + 1) % items.length;
      hover.current.navigated();
      items[next]!.focus({ preventScroll: true });
      e.preventDefault();
    };
    const focusUnder = (e: PointerEvent) => {
      const el = (e.target as Element).closest?.(`[${NAV_ATTR}]`) as HTMLElement | null;
      if (el && root.contains(el) && document.activeElement !== el && el.getAttribute("aria-disabled") !== "true") {
        el.focus({ preventScroll: true });
      }
    };
    const onOver = (e: PointerEvent) => {
      if (e.pointerType !== "mouse" || !hover.current.allows()) return;
      focusUnder(e);
    };
    const onPointerMove = (e: PointerEvent) => {
      if (e.pointerType === "mouse" && hover.current.moved(e.clientX, e.clientY)) focusUnder(e);
    };
    root.addEventListener("keydown", onKey);
    root.addEventListener("pointerover", onOver);
    root.addEventListener("pointermove", onPointerMove);
    return () => {
      root.removeEventListener("keydown", onKey);
      root.removeEventListener("pointerover", onOver);
      root.removeEventListener("pointermove", onPointerMove);
      if (root.contains(document.activeElement)) (document.activeElement as HTMLElement).blur();
    };
  }, [ref, active]);

  useNavHandler((n) => {
    const root = ref.current;
    const o = optsRef.current;
    const items = navItems(root);
    const cur = document.activeElement as HTMLElement | null;
    const i = cur ? items.indexOf(cur) : -1;
    const move = (d: number) => {
      if (!items.length) return;
      const next = i < 0 ? 0 : (i + d + items.length) % items.length;
      hover.current.navigated();
      items[next]!.focus({ preventScroll: true });
      items[next]!.scrollIntoView?.({ block: "nearest" });
      o.onMove?.();
    };
    switch (n) {
      case "up":
        move(-1);
        return true;
      case "down":
        move(1);
        return true;
      case "left":
      case "right": {
        const dir = n === "left" ? -1 : 1;
        if (cur && i >= 0 && cur.hasAttribute("data-gx-slider")) {
          cur.dispatchEvent(new CustomEvent("gx-step", { detail: dir }));
        } else if (o.horizontal) {
          move(dir);
        }
        return true;
      }
      case "confirm":
        if (performance.now() - openedAt.current < (o.guardMs ?? 0)) return true;
        if (o.canConfirm && !o.canConfirm()) return true;
        if (cur && i >= 0) cur.click();
        else move(1);
        return true;
      case "back":
        o.onBack?.();
        return true;
      case "pause":
        (o.onPause ?? o.onBack)?.();
        return true;
    }
    return true;
  }, active);
}
