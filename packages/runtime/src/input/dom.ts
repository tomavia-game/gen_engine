import type { ControlDevice, InputFrame, ResolvedControls, UiCommand, View } from "@gen/spec";
import type { InputKind, InputSource } from "../contracts";
import type { NavAction } from "./bindings";
import type { CompiledBindings } from "./compiled";
import { DRAG_TURN, InputCore, type InputMode, type PromptContext, type RawControls } from "./core";
import type { BindingProfile, DriveControl, OpenIntent } from "./openBindings";
import type { Vec } from "./stick";
import { readPads, type PadLike } from "./gamepad";

export const UI_ATTR = "data-gx-ui";
export const SCROLL_ATTR = "data-gx-scroll";

export interface TouchFeed {
  move(x: number, y: number): void;
  aim(x: number, y: number, active: boolean): void;
  button(bit: number, down: boolean): void;
  activity(): void;
  tap(x: number, y: number): void;
  clearTap(): void;
  drive(control: DriveControl, down: boolean): void;
  intent(intent: OpenIntent): void;
}

export interface GameInput extends InputSource {
  readonly view: View;
  readonly twinStick: boolean;
  readonly mode: InputMode;
  setMode(mode: InputMode): void;
  readonly relevant: number;
  setRelevant(bits: number): void;
  onNav(fn: (nav: NavAction) => void): () => void;
  readonly touch: TouchFeed;
  readonly profile: BindingProfile;
  setProfile(profile: BindingProfile): void;
  setDriving(on: boolean): void;
  setBuilding(on: boolean): void;
  setPromptContext(ctx: PromptContext): void;
  readonly sneaking: boolean;
  clearSneak?(): void;
  takeIntent(): OpenIntent | null;
  controls(): RawControls;
  readonly pointer: Vec | null;
  readonly touchTarget: Vec | null;
  setLook(on: boolean): void;
  readonly lookLocked: boolean;
  readonly bindings: CompiledBindings;
  setBindings(resolved: ResolvedControls | null): void;
  capture(device: ControlDevice, fn: (input: string | null) => void): () => void;
}

export function isGameInput(input: InputSource | null | undefined): input is GameInput {
  const i = input as Partial<GameInput> | null | undefined;
  return !!i && typeof i.setMode === "function" && typeof i.onNav === "function" && !!i.touch;
}

export interface DomInputOptions {
  target: HTMLElement;
  view: View;
  twinStick: boolean;
  initialKind?: InputKind;
  profile?: BindingProfile;
}

function guessKind(win: Window): InputKind {
  try {
    if (win.matchMedia?.("(pointer: coarse)").matches && !win.matchMedia("(pointer: fine)").matches) return "touch";
  } catch {
  }
  return "keyboard";
}

function isTextEntry(el: Element | null): boolean {
  if (!el) return false;
  if ((el as HTMLElement).isContentEditable) return true;
  const tag = el.tagName;
  if (tag === "TEXTAREA" || tag === "SELECT") return true;
  if (tag !== "INPUT") return false;
  const type = (el as HTMLInputElement).type;
  return !["range", "checkbox", "radio", "button", "submit"].includes(type);
}

export function createDomInput(options: DomInputOptions): GameInput {
  const { target, view } = options;
  const doc = target.ownerDocument;
  const win = doc.defaultView ?? window;
  const core = new InputCore({ view, twinStick: options.twinStick, initialKind: options.initialKind ?? guessKind(win), profile: options.profile });
  const now = () => win.performance.now();
  const off: (() => void)[] = [];
  const on = <K extends string>(el: EventTarget, type: K, fn: (e: any) => void, opts?: AddEventListenerOptions) => {
    el.addEventListener(type, fn, opts);
    off.push(() => el.removeEventListener(type, fn, opts));
  };

  const prevStyle = {
    touchAction: target.style.touchAction,
    userSelect: target.style.userSelect,
    webkitUserSelect: target.style.getPropertyValue("-webkit-user-select"),
    callout: target.style.getPropertyValue("-webkit-touch-callout"),
    overscroll: target.style.overscrollBehavior,
  };
  target.style.touchAction = "none";
  target.style.userSelect = "none";
  target.style.setProperty("-webkit-user-select", "none");
  target.style.setProperty("-webkit-touch-callout", "none");
  target.style.overscrollBehavior = "contain";
  const addedTabIndex = !target.hasAttribute("tabindex");
  if (addedTabIndex) target.setAttribute("tabindex", "0");

  const keysAreOurs = (): boolean => {
    const ae = doc.activeElement;
    if (!ae || ae === doc.body || ae === doc.documentElement) return true;
    if (target.contains(ae)) return !isTextEntry(ae);
    return false;
  };

  on(win, "keydown", (e: KeyboardEvent) => {
    if (!core.capturing || e.ctrlKey || e.metaKey || e.altKey) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    core.keyDown(e.code, e.repeat);
  }, { capture: true });
  let swallowClickUntil = 0;
  on(win, "pointerdown", (e: PointerEvent) => {
    if (!core.capturing || e.pointerType !== "mouse") return;
    const el = e.target as Element | null;
    if (!el || !target.contains(el) || el.closest?.(`[${UI_ATTR}]`)) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    swallowClickUntil = now() + 1000;
    core.mouseButton(e.button, true, now());
  }, { capture: true });
  const swallowClick = (e: Event) => {
    if (now() > swallowClickUntil) return;
    if (e.type !== "pointerup") swallowClickUntil = 0;
    e.preventDefault();
    e.stopImmediatePropagation();
  };
  on(win, "pointerup", swallowClick, { capture: true });
  on(win, "click", swallowClick, { capture: true });
  on(win, "auxclick", swallowClick, { capture: true });
  on(win, "contextmenu", swallowClick, { capture: true });

  on(win, "keydown", (e: KeyboardEvent) => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.code === "Tab") return;
    if (!keysAreOurs()) return;
    if (core.keyDown(e.code, e.repeat)) e.preventDefault();
  });
  on(win, "keyup", (e: KeyboardEvent) => {
    if (core.keyUp(e.code) && keysAreOurs()) e.preventDefault();
  });

  let locked = false;
  let relock = false;
  let lockFailed = typeof (target as Partial<HTMLElement>).requestPointerLock !== "function";
  const requestLock = () => {
    if (lockFailed) return;
    try {
      const p = target.requestPointerLock() as unknown as Promise<void> | undefined;
      p?.catch?.(() => {
        if (!relock) lockFailed = true;
      });
    } catch {
      lockFailed = true;
    }
  };
  const releaseLock = () => {
    if (locked && doc.exitPointerLock) doc.exitPointerLock();
  };
  on(doc, "pointerlockchange", () => {
    locked = doc.pointerLockElement === target;
  });
  on(doc, "pointerlockerror", () => {
    if (!relock) lockFailed = true;
  });
  let touchLook: { id: number; x: number; y: number } | null = null;
  on(win, "pointermove", (e: PointerEvent) => {
    if (!touchLook || e.pointerId !== touchLook.id) return;
    core.touchLookMove(e.clientX - touchLook.x, e.clientY - touchLook.y);
    touchLook.x = e.clientX;
    touchLook.y = e.clientY;
  });
  const endTouchLook = (e: PointerEvent) => {
    if (touchLook && e.pointerId === touchLook.id) touchLook = null;
  };
  on(win, "pointerup", endTouchLook);
  on(win, "pointercancel", endTouchLook);

  let lastMouse: { x: number; y: number } | null = null;
  on(win, "pointermove", (e: PointerEvent) => {
    if (e.pointerType !== "mouse") return;
    if (locked) {
      core.lookMove(e.movementX, e.movementY);
      return;
    }
    const r = target.getBoundingClientRect();
    const x = e.clientX - r.left;
    const y = e.clientY - r.top;
    const moved = !lastMouse || Math.abs(x - lastMouse.x) + Math.abs(y - lastMouse.y) > 2;
    lastMouse = { x, y };
    core.mouseMove(x, y, now(), moved);
  });
  on(target, "pointerdown", (e: PointerEvent) => {
    if (e.pointerType === "mouse") {
      const onUi = (e.target as Element | null)?.closest?.(`[${UI_ATTR}]`);
      if (!onUi && core.look && core.mode === "game" && !locked && !lockFailed) {
        requestLock();
        if (!target.contains(doc.activeElement)) target.focus({ preventScroll: true });
        return;
      }
      if (!onUi) {
        core.mouseButton(e.button, true, now());
        if (e.button === 2 && core.profile === "open") win.setTimeout(() => core.commitRightButton(), DRAG_TURN.holdMs);
        if (!target.contains(doc.activeElement)) target.focus({ preventScroll: true });
      }
    } else {
      core.touchActivity(now());
      const el = e.target as Element | null;
      const r = target.getBoundingClientRect();
      if (core.look && core.mode === "game" && !touchLook && e.clientX - r.left > r.width * 0.4
        && !el?.closest?.(`button, .gx-tzone, [${UI_ATTR}], [${SCROLL_ATTR}]`)) {
        touchLook = { id: e.pointerId, x: e.clientX, y: e.clientY };
      }
    }
  });
  on(win, "pointerup", (e: PointerEvent) => {
    if (e.pointerType === "mouse") core.mouseButton(e.button, false, now());
  });
  on(target, "contextmenu", (e: Event) => e.preventDefault());
  on(target, "wheel", (e: WheelEvent) => {
    if (core.profile !== "open" || (e.target as Element | null)?.closest?.(`[${SCROLL_ATTR}], [${UI_ATTR}]`)) return;
    const dy = e.deltaMode === 1 ? e.deltaY * 40 : e.deltaMode === 2 ? e.deltaY * 400 : e.deltaY;
    if (core.wheel(dy, now()) && e.cancelable) e.preventDefault();
  }, { passive: false });
  on(target, "mousedown", (e: MouseEvent) => {
    if (core.profile === "open" && e.button === 1) e.preventDefault();
  });

  on(target, "touchmove", (e: TouchEvent) => {
    const el = e.target as Element | null;
    if (el?.closest?.(`[${SCROLL_ATTR}], input`)) return;
    if (e.cancelable) e.preventDefault();
  }, { passive: false });
  on(target, "gesturestart", (e: Event) => e.preventDefault());
  on(target, "gesturechange", (e: Event) => e.preventDefault());
  on(target, "dblclick", (e: Event) => e.preventDefault());

  on(win, "blur", () => core.releaseAll());
  on(doc, "visibilitychange", () => {
    if (doc.visibilityState === "hidden") core.releaseAll();
  });

  let raf = 0;
  const pads = (): PadLike[] => {
    try {
      return (win.navigator.getGamepads?.() ?? []).filter((p): p is Gamepad => !!p);
    } catch {
      return [];
    }
  };
  const pollPads = () => {
    const list = pads();
    if (list.length) core.padUpdate(readPads(list, view, core.bindings), now());
    return list.length;
  };
  const loop = () => {
    raf = 0;
    if (pollPads() > 0) raf = win.requestAnimationFrame(loop);
  };
  const startLoop = () => {
    if (!raf) raf = win.requestAnimationFrame(loop);
  };
  on(win, "gamepadconnected", startLoop);
  on(win, "gamepaddisconnected", () => {
    if (pads().length === 0) core.padUpdate(readPads([], view, core.bindings), now());
  });
  if (pads().length) startLoop();

  let destroyed = false;
  const touch: TouchFeed = {
    move: (x, y) => core.touchStick(x, y),
    aim: (x, y, active) => core.touchAimStick(x, y, active),
    button: (bit, down) => core.touchButton(bit, down),
    activity: () => core.touchActivity(now()),
    tap: (x, y) => core.touchTap(x, y),
    clearTap: () => core.touchTap(null),
    drive: (control, down) => core.touchDrive(control, down),
    intent: (i) => core.touchIntent(i),
  };

  return {
    view,
    twinStick: core.twinStick,
    get kind() {
      return core.kind;
    },
    get mode() {
      return core.mode;
    },
    get relevant() {
      return core.relevant;
    },
    get profile() {
      return core.profile;
    },
    get pointer() {
      return core.pointer;
    },
    get touchTarget() {
      return core.touchTarget;
    },
    get lookLocked() {
      return locked;
    },
    setLook(on: boolean) {
      if (on === core.look) return;
      core.setLook(on);
      if (!on) {
        relock = false;
        touchLook = null;
        releaseLock();
      }
    },
    setProfile: (p) => core.setProfile(p),
    get bindings() {
      return core.bindings;
    },
    setBindings: (resolved) => core.setBindings(resolved),
    capture(device, fn) {
      const cancel = core.capture(device, fn);
      if (device === "gamepad") startLoop();
      return cancel;
    },
    setDriving: (on) => core.setDriving(on),
    setBuilding: (on) => core.setBuilding(on),
    setPromptContext: (ctx) => core.setPromptContext(ctx),
    get sneaking() {
      return core.sneaking;
    },
    clearSneak: () => core.clearSneak(),
    takeIntent: () => core.takeIntent(),
    controls: () => core.controls(),
    touch,
    read(aimFrom?: { x: number; y: number }): InputFrame {
      return core.read(aimFrom);
    },
    onKindChange: (fn) => core.onKindChange(fn),
    onNav: (fn) => core.onNav(fn),
    pushUi: (cmd: UiCommand) => core.pushUi(cmd),
    consumePause: () => core.consumePause(),
    setMode(mode) {
      if (mode === core.mode) return;
      core.setMode(mode);
      if (mode === "menu") {
        touchLook = null;
        if (locked) {
          relock = true;
          releaseLock();
        }
      } else if (relock && core.look) {
        relock = false;
        requestLock();
      }
    },
    setRelevant: (bits) => core.setRelevant(bits),
    destroy() {
      if (destroyed) return;
      destroyed = true;
      for (const f of off.splice(0)) f();
      if (raf) win.cancelAnimationFrame(raf);
      raf = 0;
      core.releaseAll();
      releaseLock();
      target.style.touchAction = prevStyle.touchAction;
      target.style.userSelect = prevStyle.userSelect;
      target.style.setProperty("-webkit-user-select", prevStyle.webkitUserSelect);
      target.style.setProperty("-webkit-touch-callout", prevStyle.callout);
      target.style.overscrollBehavior = prevStyle.overscroll;
      if (addedTabIndex) target.removeAttribute("tabindex");
    },
  };
}
