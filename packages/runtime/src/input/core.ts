/**
 * Device-independent input state. No DOM: the browser glue in `dom.ts` feeds
 * it key codes, mouse positions, gamepad snapshots and touch-stick vectors, and
 * tests drive it the same way.
 *
 * Responsibilities
 * - Merge every device into one `InputFrame` per sim tick.
 * - Track the most recently used device (`kind`) so prompts match it.
 * - Hold UI commands and pause requests until the shell collects them.
 * - In menu mode, turn keys and pad presses into navigation instead of game
 *   buttons, and swallow buttons still held when play resumes so the press
 *   that closed a menu does not also jump or attack.
 */
import { Button, type InputFrame, type UiCommand, type View } from "@gen/spec";
import type { InputKind } from "../contracts";
import {
  KEY_BACK, KEY_BUTTONS, KEY_CONFIRM, KEY_MOVE, KEY_PAUSE, MOUSE_BUTTONS, PAD_TUNING, Pad, TOUCH_TUNING,
  isGameKey, type Dir, type NavAction,
} from "./bindings";
import { EMPTY_PAD, type PadState } from "./gamepad";
import { clampUnit, type Vec } from "./stick";

export type InputMode = "game" | "menu";

export interface CoreOptions {
  view: View;
  twinStick: boolean;
  initialKind?: InputKind;
}

/** Every button bit; the default relevance before the HUD narrows it. */
export const ALL_BUTTONS = Object.values(Button).reduce((a, b) => a | b, 0);

/** Most UI commands a burst of clicks can queue; older ones are kept, newer dropped. */
const UI_QUEUE_MAX = 8;

const clamp1 = (v: number) => Math.max(-1, Math.min(1, v));

export class InputCore {
  readonly view: View;
  readonly twinStick: boolean;
  private _kind: InputKind;
  private _mode: InputMode = "game";
  private _relevant = ALL_BUTTONS;
  private kindFns = new Set<(k: InputKind) => void>();
  private navFns = new Set<(n: NavAction) => void>();

  // keyboard and mouse
  private keyBits = new Map<string, number>();
  /** Held direction keys, most recent last, so the latest press wins on opposite keys. */
  private dirKeys: { code: string; dir: Dir }[] = [];
  private mouseBits = 0;
  private mouse: Vec | null = null;
  private lastTouchAt = Number.NEGATIVE_INFINITY;

  // gamepad
  private pad: PadState = EMPTY_PAD;
  private padBits = 0;
  private padNav: string | null = null;
  private padNavNext = 0;

  // touch
  private touchMove: Vec = { x: 0, y: 0 };
  private touchAim: Vec = { x: 0, y: 0 };
  private touchAimActive = false;
  private touchBits = 0;

  // shell hand-off
  private ui: UiCommand[] = [];
  private pauseRequested = false;
  /** Buttons held when a menu closed; ignored until released. */
  private suppressed = 0;
  /** Buttons pressed since the last read, so a tap shorter than a tick still registers. */
  private tapped = 0;

  constructor(opts: CoreOptions) {
    this.view = opts.view;
    this.twinStick = opts.twinStick && opts.view === "top";
    this._kind = opts.initialKind ?? "keyboard";
  }

  /* ------------------------------------------------------------ observers */

  get kind(): InputKind {
    return this._kind;
  }
  get mode(): InputMode {
    return this._mode;
  }
  get relevant(): number {
    return this._relevant;
  }

  onKindChange(fn: (k: InputKind) => void): () => void {
    this.kindFns.add(fn);
    return () => this.kindFns.delete(fn);
  }
  onNav(fn: (n: NavAction) => void): () => void {
    this.navFns.add(fn);
    return () => this.navFns.delete(fn);
  }

  setKind(kind: InputKind): void {
    if (kind === this._kind) return;
    this._kind = kind;
    for (const fn of [...this.kindFns]) fn(kind);
  }

  private nav(n: NavAction): void {
    for (const fn of [...this.navFns]) fn(n);
  }

  /** The HUD says whether a menu owns the input. Entering play swallows buttons still held. */
  setMode(mode: InputMode): void {
    if (mode === this._mode) return;
    this._mode = mode;
    this.tapped = 0;
    if (mode === "game") {
      this.suppressed = this.rawButtons();
    } else {
      // A stick already held when a menu opens must be released before it navigates.
      this.padNav = this.padDir();
      this.padNavNext = Number.POSITIVE_INFINITY;
    }
  }

  setRelevant(bits: number): void {
    this._relevant = bits;
  }

  /* -------------------------------------------------------------- keyboard */

  /** Returns true when the key belongs to the game (the caller then suppresses the browser default). */
  keyDown(code: string, repeat = false): boolean {
    if (!isGameKey(code)) return false;
    this.setKind("keyboard");
    const dir = KEY_MOVE[code];
    if (dir) {
      if (!this.dirKeys.some((k) => k.code === code)) this.dirKeys.push({ code, dir });
      if (this._mode === "menu") this.nav(dir);
    }
    const bit = KEY_BUTTONS[code];
    if (bit) {
      if (!repeat && !this.keyBits.has(code)) this.tapped |= bit;
      this.keyBits.set(code, bit);
    }
    if (repeat) return true;
    if (this._mode === "game") {
      if (KEY_PAUSE.has(code)) this.pauseRequested = true;
    } else if (KEY_CONFIRM.has(code)) {
      this.nav("confirm");
    } else if (KEY_BACK.has(code)) {
      this.nav("back");
    } else if (KEY_PAUSE.has(code)) {
      this.nav("pause");
    }
    return true;
  }

  keyUp(code: string): boolean {
    this.keyBits.delete(code);
    this.dirKeys = this.dirKeys.filter((k) => k.code !== code);
    return isGameKey(code);
  }

  /** Window lost focus or the tab was hidden: nothing can still be held. */
  releaseAll(): void {
    this.keyBits.clear();
    this.dirKeys = [];
    this.mouseBits = 0;
    this.touchMove = { x: 0, y: 0 };
    this.touchAim = { x: 0, y: 0 };
    this.touchAimActive = false;
    this.touchBits = 0;
    this.tapped = 0;
  }

  /* ----------------------------------------------------------------- mouse */

  private mouseIsEmulated(now: number): boolean {
    return now - this.lastTouchAt < TOUCH_TUNING.mouseGuardMs;
  }

  /** Mouse position relative to the input target, in CSS pixels. `moved` is false for synthetic no-op moves. */
  mouseMove(x: number, y: number, now: number, moved = true): void {
    if (this.mouseIsEmulated(now)) return;
    this.mouse = { x, y };
    if (moved) this.setKind("keyboard");
  }

  mouseButton(button: number, down: boolean, now: number): void {
    const bit = MOUSE_BUTTONS[button];
    if (!down) {
      if (bit) this.mouseBits &= ~bit;
      return;
    }
    if (this.mouseIsEmulated(now)) return;
    this.setKind("keyboard");
    if (bit) {
      this.mouseBits |= bit;
      this.tapped |= bit;
    }
  }

  /* --------------------------------------------------------------- gamepad */

  private padDir(): string | null {
    const { navX, navY } = this.pad;
    if (navY !== 0) return navY < 0 ? "up" : "down";
    if (navX !== 0) return navX < 0 ? "left" : "right";
    return null;
  }

  /** Feed a merged gamepad snapshot (see `readPads`). `now` in ms drives menu repeat. */
  padUpdate(state: PadState, now: number): void {
    const prev = this.pad.raw;
    this.pad = state;
    this.tapped |= state.buttons & ~this.padBits;
    this.padBits = state.buttons;
    const pressed = (i: number) => state.raw.has(i) && !prev.has(i);
    let fresh = false;
    for (const i of state.raw) if (!prev.has(i)) fresh = true;
    if (fresh || (state.active && (Math.hypot(state.move.x, state.move.y) > 0 || state.aimMag > 0))) {
      this.setKind("gamepad");
    }
    const pause = pressed(Pad.Start) || pressed(Pad.Back);
    if (this._mode === "game") {
      if (pause) this.pauseRequested = true;
      this.padNav = this.padDir();
      return;
    }
    if (pause) this.nav("pause");
    if (pressed(Pad.A)) this.nav("confirm");
    if (pressed(Pad.B)) this.nav("back");
    const dir = this.padDir();
    if (dir !== this.padNav) {
      this.padNav = dir;
      if (dir) {
        this.nav(dir as NavAction);
        this.padNavNext = now + PAD_TUNING.navDelay;
      }
    } else if (dir && now >= this.padNavNext) {
      this.nav(dir as NavAction);
      this.padNavNext = now + PAD_TUNING.navRepeat;
    }
  }

  /* ----------------------------------------------------------------- touch */

  /** Any touch on the game surface: switches prompts to touch and guards against emulated mouse events. */
  touchActivity(now: number): void {
    this.lastTouchAt = now;
    this.setKind("touch");
  }

  touchStick(x: number, y: number): void {
    this.touchMove = clampUnit(x, y);
    if (x !== 0 || y !== 0) this.setKind("touch");
  }

  /** Right-hand aim stick (top view, twin-stick). Attacks while held past the dead zone. */
  touchAimStick(x: number, y: number, active: boolean): void {
    this.touchAim = clampUnit(x, y);
    this.touchAimActive = active;
    if (active) this.setKind("touch");
  }

  touchButton(bit: number, down: boolean): void {
    if (down) {
      this.touchBits |= bit;
      this.tapped |= bit;
      this.setKind("touch");
    } else {
      this.touchBits &= ~bit;
    }
  }

  /* ------------------------------------------------------------ hand-off */

  pushUi(cmd: UiCommand): void {
    if (this.ui.length < UI_QUEUE_MAX) this.ui.push(cmd);
  }

  consumePause(): boolean {
    const p = this.pauseRequested;
    this.pauseRequested = false;
    return p;
  }

  private touchAimFiring(): boolean {
    return this.twinStick && this.touchAimActive && Math.hypot(this.touchAim.x, this.touchAim.y) > TOUCH_TUNING.dead;
  }

  private rawButtons(): number {
    let bits = this.mouseBits | this.pad.buttons | this.touchBits;
    for (const b of this.keyBits.values()) bits |= b;
    if (this.touchAimFiring()) bits |= Button.Attack;
    return bits;
  }

  private keyAxis(neg: Dir, pos: Dir): number {
    for (let i = this.dirKeys.length - 1; i >= 0; i--) {
      const d = this.dirKeys[i]!.dir;
      if (d === neg) return -1;
      if (d === pos) return 1;
    }
    return 0;
  }

  /** Build this tick's frame. `aimFrom` is the player's position in the same CSS pixel space as the mouse. */
  read(aimFrom?: { x: number; y: number }): InputFrame {
    const held = this.rawButtons();
    // A suppressed button becomes live again once it has been released.
    this.suppressed &= held;
    const raw = held | this.tapped;
    this.tapped = 0;
    const ui = this.ui.shift();
    if (this._mode === "menu") {
      const frame: InputFrame = { moveX: 0, moveY: 0, aimX: 0, aimY: 0, buttons: 0 };
      if (ui) frame.ui = ui;
      return frame;
    }

    let kx = this.keyAxis("left", "right");
    let ky = this.keyAxis("up", "down");
    if (this.view === "top" && kx !== 0 && ky !== 0) {
      kx *= Math.SQRT1_2;
      ky *= Math.SQRT1_2;
    }
    const sx = kx + this.pad.move.x + this.touchMove.x;
    const sy = ky + this.pad.move.y + this.touchMove.y;
    // Top view moves in 2D, so speed is capped by length. Side view treats the axes
    // separately: holding down (ladders, drop-through) must not slow the run.
    const move = this.view === "top" ? clampUnit(sx, sy) : { x: clamp1(sx), y: clamp1(sy) };

    let aim: Vec = { x: 0, y: 0 };
    if (this.twinStick && this.touchAimActive) {
      aim = this.touchAim;
    } else if (this.pad.aimMag > 0) {
      aim = this.pad.aim;
    } else if (this.twinStick && this._kind === "keyboard" && this.mouse && aimFrom) {
      aim = { x: this.mouse.x - aimFrom.x, y: this.mouse.y - aimFrom.y };
    }

    const frame: InputFrame = {
      moveX: move.x,
      moveY: move.y,
      aimX: aim.x,
      aimY: aim.y,
      buttons: raw & ~this.suppressed,
    };
    if (ui) frame.ui = ui;
    return frame;
  }
}
