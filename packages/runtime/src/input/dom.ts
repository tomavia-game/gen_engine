/**
 * Browser glue: binds DOM events and the Gamepad API to an `InputCore`.
 * Everything that decides what an input means lives in core.ts; this file
 * only translates events, protects the page from scrolling and zooming, and
 * cleans up after itself.
 */
import type { ControlDevice, InputFrame, ResolvedControls, UiCommand, View } from "@gen/spec";
import type { InputKind, InputSource } from "../contracts";
import type { NavAction } from "./bindings";
import type { CompiledBindings } from "./compiled";
import { DRAG_TURN, InputCore, type InputMode, type PromptContext, type RawControls } from "./core";
import type { BindingProfile, DriveControl, OpenIntent } from "./openBindings";
import type { Vec } from "./stick";
import { readPads, type PadLike } from "./gamepad";

/** Marks HUD elements that take clicks; mouse presses on them never reach the game as attacks. */
export const UI_ATTR = "data-gx-ui";
/** Marks HUD regions that scroll by touch; touch moves inside are left to the browser. */
export const SCROLL_ATTR = "data-gx-scroll";

export interface TouchFeed {
  /** Left stick, each axis -1..1, already past its dead zone. */
  move(x: number, y: number): void;
  /** Right aim stick (twin-stick only). `active` while a finger holds it. */
  aim(x: number, y: number, active: boolean): void;
  button(bit: number, down: boolean): void;
  /** A finger touched the game surface (switches prompts to touch). */
  activity(): void;
  /** Open world, build layout: a tap on the world at this point (CSS pixels in the game element) targets that cell. */
  tap(x: number, y: number): void;
  /** Forget the build target (leaving build mode). */
  clearTap(): void;
  /** Open world, driving layout: the brake button. */
  drive(control: DriveControl, down: boolean): void;
  /** Open world: an on-screen button that asks for the map, crafting or build mode. */
  intent(intent: OpenIntent): void;
}

/** The input source plus the extra seams the HUD uses. Still a plain `InputSource` to the shell. */
export interface GameInput extends InputSource {
  readonly view: View;
  readonly twinStick: boolean;
  readonly mode: InputMode;
  /** "menu" while a HUD screen owns the input: game buttons read as zero and keys navigate. */
  setMode(mode: InputMode): void;
  /** Button bits the current game uses (see `relevantButtons`). */
  readonly relevant: number;
  setRelevant(bits: number): void;
  onNav(fn: (nav: NavAction) => void): () => void;
  readonly touch: TouchFeed;
  /**
   * Open world (docs/OPENWORLD.md, input): the binding profile in use. "open" for games
   * with spec.open; the HUD passes it to `controlLabel` for glyphs and the controls list.
   */
  readonly profile: BindingProfile;
  setProfile(profile: BindingProfile): void;
  /** In a vehicle: the vehicle's buttons apply, and the pad's triggers are the pedals (set from state by camera.ts). */
  setDriving(on: boolean): void;
  /** In build mode: the build buttons apply (Place, Mine; set from state by camera.ts). */
  setBuilding(on: boolean): void;
  /** G2: what the prompt stack does with Space, B, X and Y this tick (set by camera.ts). */
  setPromptContext(ctx: PromptContext): void;
  /** G2: sneaking is toggled on (Q, the left stick click, the touch Sneak button). */
  readonly sneaking: boolean;
  takeIntent(): OpenIntent | null;
  controls(): RawControls;
  /** Mouse position in CSS pixels relative to the game element while the mouse is the device in use. */
  readonly pointer: Vec | null;
  /** Last build-mode tap, CSS pixels, or null. */
  readonly touchTarget: Vec | null;
  /**
   * F1: look mode for a chase or first-person camera (set each tick by camera.ts). A click
   * on the game captures the mouse (pointer lock) instead of attacking; Esc releases it;
   * a menu releases it and closing the menu takes it back. On touch, a drag on the right
   * of the screen looks around.
   */
  setLook(on: boolean): void;
  /** True while the mouse is captured for looking (the HUD hides its "click to look" hint). */
  readonly lookLocked: boolean;
  /**
   * The bindings the input acts on now (input/compiled.ts; `bindings.resolved` is what they
   * were compiled from). Defaults of the profile's kind until `setBindings` is called.
   */
  readonly bindings: CompiledBindings;
  /**
   * Act on these bindings (`@gen/spec` resolveControls: defaults, the game's, the player's)
   * whenever the profile is of their kind; null goes back to the defaults. Held keys are released.
   */
  setBindings(resolved: ResolvedControls | null): void;
  /**
   * Hand the next key or mouse button ("keyboard") or the next freshly pressed pad button
   * ("gamepad") to `fn` as a `@gen/spec` input string, and to nothing else: no menu
   * navigation, no game button, no pause, no HUD key. Escape or the pad's Start cancel
   * with null. Returns a function that cancels without calling `fn`.
   */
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
    /* matchMedia unavailable: assume desktop */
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

  /* -------------------------------------------- page protection on target */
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

  /** Keys belong to the game while focus is on the game, on nothing in particular, or in the HUD. */
  const keysAreOurs = (): boolean => {
    const ae = doc.activeElement;
    if (!ae || ae === doc.body || ae === doc.documentElement) return true;
    if (target.contains(ae)) return !isTextEntry(ae);
    return false;
  };

  // A rebinding screen waiting for a press takes it before anything else on the page (the
  // HUD's own key listeners included): window, capture phase, registered first.
  on(win, "keydown", (e: KeyboardEvent) => {
    if (!core.capturing || e.ctrlKey || e.metaKey || e.altKey) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    core.keyDown(e.code, e.repeat);
  }, { capture: true });
  /** After a captured mouse press, the click it makes must not press a HUD button. */
  let swallowClickUntil = 0;
  // Only a press on the game surface is a mouse binding. A press on HUD UI (`[data-gx-ui]`:
  // the Controls screen's Back, its tabs, another row's Change) is never captured as
  // "Mouse0": it reaches the UI as a normal click, and the game path below skips it too.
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
    // Always release, even if focus moved, so keys never stick.
    if (core.keyUp(e.code) && keysAreOurs()) e.preventDefault();
  });

  /* ----------------------------------------------------- F1 look capture */
  let locked = false;
  /** The lock was let go for a menu: take it back when play resumes. */
  let relock = false;
  /** The browser refused a lock (no support, sandboxed frame): clicks act as clicks again. */
  let lockFailed = typeof (target as Partial<HTMLElement>).requestPointerLock !== "function";
  const requestLock = () => {
    if (lockFailed) return;
    try {
      const p = target.requestPointerLock() as unknown as Promise<void> | undefined;
      p?.catch?.(() => {
        // A re-lock without a click is refused by some browsers: the next click retries.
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
  // Touch look: one finger on the right of the screen, away from the HUD's sticks and buttons.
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

  /* ---------------------------------------------------------------- mouse */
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
    // Browsers fire zero-distance moves on layout changes; only real motion switches the device.
    const moved = !lastMouse || Math.abs(x - lastMouse.x) + Math.abs(y - lastMouse.y) > 2;
    lastMouse = { x, y };
    core.mouseMove(x, y, now(), moved);
  });
  on(target, "pointerdown", (e: PointerEvent) => {
    if (e.pointerType === "mouse") {
      const onUi = (e.target as Element | null)?.closest?.(`[${UI_ATTR}]`);
      if (!onUi && core.look && core.mode === "game" && !locked && !lockFailed) {
        // The capturing click only captures: it never attacks.
        requestLock();
        if (!target.contains(doc.activeElement)) target.focus({ preventScroll: true });
        return;
      }
      if (!onUi) {
        core.mouseButton(e.button, true, now());
        // Open profile: a right button held still becomes Secondary; moved sideways first, a camera drag.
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
  // Open world: the wheel cycles weapons, and the middle button must not start autoscroll.
  on(target, "wheel", (e: WheelEvent) => {
    if (core.profile !== "open" || (e.target as Element | null)?.closest?.(`[${SCROLL_ATTR}], [${UI_ATTR}]`)) return;
    const dy = e.deltaMode === 1 ? e.deltaY * 40 : e.deltaMode === 2 ? e.deltaY * 400 : e.deltaY;
    if (core.wheel(dy, now()) && e.cancelable) e.preventDefault();
  }, { passive: false });
  on(target, "mousedown", (e: MouseEvent) => {
    if (core.profile === "open" && e.button === 1) e.preventDefault();
  });

  /* ---------------------------------------------------------------- touch */
  on(target, "touchmove", (e: TouchEvent) => {
    const el = e.target as Element | null;
    if (el?.closest?.(`[${SCROLL_ATTR}], input`)) return;
    if (e.cancelable) e.preventDefault();
  }, { passive: false });
  // Safari pinch gestures.
  on(target, "gesturestart", (e: Event) => e.preventDefault());
  on(target, "gesturechange", (e: Event) => e.preventDefault());
  // Double-tap zoom on browsers that ignore touch-action on some elements.
  on(target, "dblclick", (e: Event) => e.preventDefault());

  /* ---------------------------------------------------------------- focus */
  on(win, "blur", () => core.releaseAll());
  on(doc, "visibilitychange", () => {
    if (doc.visibilityState === "hidden") core.releaseAll();
  });

  /* -------------------------------------------------------------- gamepad */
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
  // Polled on its own frame loop, not only in read(): menus must work while the sim is paused.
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
      // A pad press is only seen while the pads are polled.
      if (device === "gamepad") startLoop();
      return cancel;
    },
    setDriving: (on) => core.setDriving(on),
    setBuilding: (on) => core.setBuilding(on),
    setPromptContext: (ctx) => core.setPromptContext(ctx),
    get sneaking() {
      return core.sneaking;
    },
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
      // Menus and dialogue need the cursor; play takes the captured mouse back.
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
