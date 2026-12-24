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

export class HoverGate {
  private last: { x: number; y: number } | null = null;
  private held = false;

  moved(x: number, y: number): boolean {
    const same = !!this.last && this.last.x === x && this.last.y === y;
    this.last = { x, y };
    if (same || !this.held) return false;
    this.held = false;
    return true;
  }

  navigated(): void {
    this.held = true;
  }

  allows(): boolean {
    return !this.held;
  }
}

export interface MenuOptions {
  onBack?: () => void;
  onPause?: () => void;
  horizontal?: boolean;
  guardMs?: number;
  canConfirm?: () => boolean;
  autoFocus?: boolean;
  onMove?: () => void;
  active?: boolean;
}

export function pressGuarded(now: number, openedAt: number, guardMs: number | undefined): boolean {
  return now - openedAt < (guardMs ?? 0);
}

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
        if (pressGuarded(performance.now(), openedAt.current, o.guardMs)) return true;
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
