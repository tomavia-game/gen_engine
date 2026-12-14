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
import { Button, PAD_INPUTS, type ControlDevice, type InputFrame, type ResolvedControls, type UiCommand, type View } from "@gen/spec";
import type { InputKind } from "../contracts";
import { PAD_TUNING, Pad, TOUCH_TUNING, type Dir, type NavAction } from "./bindings";
import { PAD_TRIGGERS, compileBindings, defaultBindings, profileKind, type ButtonMap, type CompiledBindings, type Situation } from "./compiled";
import { EMPTY_PAD, type PadState } from "./gamepad";
import { BACK_HOLD_MS, WHEEL_TUNING, type BindingProfile, type DriveControl, type OpenIntent } from "./openBindings";
import { clampUnit, type Vec } from "./stick";

export type InputMode = "game" | "menu";

/**
 * G2: what the prompt stack (prompts.ts) gives the shared controls this tick, set by
 * `readFrame`: `jump` makes Space and the pad's B jump instead of dash; `padOptions` (0 to
 * 2) lets X and then Y take the prompt's second and third choices instead of attacking
 * and throwing.
 */
export interface PromptContext {
  jump: boolean;
  padOptions: number;
}

export interface CoreOptions {
  view: View;
  twinStick: boolean;
  initialKind?: InputKind;
  /** "open" for games with spec.open (openBindings.ts); "classic" otherwise. */
  profile?: BindingProfile;
}

/**
 * Raw device state the open-world layer (`camera.ts`, `drive.ts`) needs beyond the
 * merged frame: which device steers, the triggers, the camera-turn input.
 */
export interface RawControls {
  /** Keyboard direction axes, -1..1 each, before normalisation (y: -1 is W or Up). */
  keyX: number;
  keyY: number;
  /** Gamepad left stick after its dead zone, and the analog triggers 0..1. */
  padMove: Vec;
  lt: number;
  rt: number;
  /** Right stick after its dead zone (aim, or camera turn when nothing aims with it). */
  padAim: Vec;
  /** Touch steering stick and the driving buttons of the touch layout. */
  touchMove: Vec;
  touchBrake: boolean;
  /** Camera turn from keys (Z, X), -1..1. */
  turnKeys: number;
  /** Open profile: horizontal right-button mouse drag since the last call, CSS pixels (turns the 3D camera). */
  dragTurn: number;
  /** F1 look mode: pointer-locked mouse movement since the last call, CSS pixels (x right, y down). */
  look: Vec;
  /** F1 look mode: a finger dragging on the right of the screen since the last call, CSS pixels. */
  touchLook: Vec;
  /** The twin-stick right touch stick while held (it turns the view in look mode). */
  touchAim: Vec;
}

/**
 * Right-button drag in the open profile turns the 3D camera. The right button is also
 * Secondary (mining, the off-hand), so its press waits: moving the mouse sideways by
 * `startPx` first makes it a drag; holding still for `holdMs` (or a click) makes it the button.
 */
export const DRAG_TURN = { startPx: 6, holdMs: 110 } as const;

/** Most open-world intents a burst of key presses can queue. */
const INTENT_QUEUE_MAX = 4;

/** Every button bit; the default relevance before the HUD narrows it. */
export const ALL_BUTTONS = Object.values(Button).reduce((a, b) => a | b, 0);

/** Most UI commands a burst of clicks can queue; older ones are kept, newer dropped. */
const UI_QUEUE_MAX = 8;

const clamp1 = (v: number) => Math.max(-1, Math.min(1, v));

/** The bits one pad button gives under a button map. */
function padBitOf(map: ButtonMap, index: number): number {
  let bits = 0;
  for (const [i, bit] of map.padButtons) if (i === index) bits |= bit;
  return bits;
}

export class InputCore {
  readonly view: View;
  readonly twinStick: boolean;
  private _kind: InputKind;
  private _mode: InputMode = "game";
  private _relevant = ALL_BUTTONS;
  private kindFns = new Set<(k: InputKind) => void>();
  private navFns = new Set<(n: NavAction) => void>();

  // keyboard and mouse
  /** Held keys and the button each gave under the situation in force. */
  private keyBits = new Map<string, number>();
  /** Held direction keys, most recent last, so the latest press wins on opposite keys. */
  private dirKeys: { code: string; dir: Dir }[] = [];
  /** Held mouse buttons (MouseEvent.button) and the button bit each gives. */
  private mouseHeld = new Map<number, number>();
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

  // open world
  private _profile: BindingProfile = "classic";
  private intents: OpenIntent[] = [];
  private turnKeys: { code: string; dir: number }[] = [];
  private wheelAcc = 0;
  private lastWheelAt = Number.NEGATIVE_INFINITY;
  private lastWheelEvent = Number.NEGATIVE_INFINITY;
  private touchBrake = false;
  private touchTapAt: Vec | null = null;
  private driving = false;
  /** Build mode is on (`camera.ts` sets it from the game state each tick). */
  private building = false;
  /** Right button held in the open profile, before it is known to be a drag or Secondary. */
  private rmb: { x: number; drag: boolean; committed: boolean } | null = null;
  private dragAcc = 0;
  /** F1: a chase or first-person camera: the mouse looks, the right button is plain Secondary. */
  private _look = false;
  private lookAcc: Vec = { x: 0, y: 0 };
  private touchLookAcc: Vec = { x: 0, y: 0 };
  /** G2: the prompt stack's hold on the shared controls, and sneaking toggled on. */
  private prompt: PromptContext = { jump: false, padOptions: 0 };
  private sneakOn = false;
  /** When the pad's Back went down (ms), until released: a tap opens the map. */
  private backDownAt: number | null = null;

  // bindings (input/compiled.ts)
  /** The bindings set by the player shell, used while the profile is of their kind. */
  private custom: ResolvedControls | null = null;
  private b: CompiledBindings;
  /** A rebinding screen waiting for the next press (`capture`). */
  private captureFn: { device: ControlDevice; fn: (input: string | null) => void } | null = null;

  constructor(opts: CoreOptions) {
    this.view = opts.view;
    this.twinStick = opts.twinStick && opts.view === "top";
    this._kind = opts.initialKind ?? "keyboard";
    this._profile = opts.profile ?? "classic";
    this.b = this.compileFor();
  }

  /* -------------------------------------------------------------- bindings */

  /** The bindings in force: the shell's when they are of the profile's kind, else that kind's defaults. */
  private compileFor(): CompiledBindings {
    const kind = profileKind(this._profile, this.view);
    return this.custom && this.custom.kind === kind ? compileBindings(this.custom) : defaultBindings(kind);
  }

  /** The tables the input acts on now. */
  get bindings(): CompiledBindings {
    return this.b;
  }

  /**
   * Use these bindings (defaults, then the game's, then the player's) whenever the profile
   * is of their kind; null goes back to the defaults. Held keys are released, as with a
   * profile change, so nothing stays stuck under the old meaning.
   */
  setBindings(resolved: ResolvedControls | null): void {
    this.custom = resolved;
    this.b = this.compileFor();
    this.releaseHeld();
  }

  private releaseHeld(): void {
    this.keyBits.clear();
    this.dirKeys = [];
    this.mouseHeld.clear();
    this.tapped = 0;
    this.intents = [];
    this.turnKeys = [];
    this.rmb = null;
    this.dragAcc = 0;
    this.sneakOn = false;
    this.backDownAt = null;
    // Pad buttons held now are re-read on the next update; until released they do nothing.
    this.suppressed |= this.padBits;
  }

  /** True while a rebinding screen waits for a press. */
  get capturing(): ControlDevice | null {
    return this.captureFn?.device ?? null;
  }

  /**
   * Hand the next press of a device to `fn` as a `@gen/spec` input string ("KeyZ",
   * "Mouse2", "RB") instead of to the game or the menu. Escape or the pad's Start cancel
   * with null. A new capture cancels the one before. Returns a function that cancels it.
   */
  capture(device: ControlDevice, fn: (input: string | null) => void): () => void {
    this.endCapture(null);
    const entry = { device, fn };
    this.captureFn = entry;
    return () => {
      if (this.captureFn === entry) this.captureFn = null;
    };
  }

  private endCapture(input: string | null): void {
    const c = this.captureFn;
    if (!c) return;
    this.captureFn = null;
    c.fn(input);
  }

  /* ----------------------------------------------------------- open world */

  get profile(): BindingProfile {
    return this._profile;
  }

  /** Switch binding tables. Held keys are released so nothing stays stuck under the old meaning. */
  setProfile(profile: BindingProfile): void {
    if (profile === this._profile) return;
    this._profile = profile;
    this.b = this.compileFor();
    this.keyBits.clear();
    this.mouseHeld.clear();
    this.tapped = 0;
    this.intents = [];
    this.turnKeys = [];
    this.rmb = null;
    this.dragAcc = 0;
    this.sneakOn = false;
    this.backDownAt = null;
  }

  /** G2: what the prompt on screen does with the shared controls (see `PromptContext`). */
  setPromptContext(ctx: PromptContext): void {
    this.prompt = { jump: ctx.jump, padOptions: Math.max(0, Math.min(2, ctx.padOptions | 0)) };
  }

  /** G2: sneaking is toggled on (Q, the left stick click, the touch Sneak button). */
  get sneaking(): boolean {
    return this.sneakOn;
  }

  /** The situation whose button map applies: in a vehicle, else in build mode, else on foot. */
  private get situation(): Situation {
    return this.driving ? "vehicle" : this.building ? "build" : "foot";
  }

  /** The button map of the situation in force (input/compiled.ts). */
  private get map(): ButtonMap {
    return this.b.situations[this.situation];
  }

  /** The button a key gives now: a key shared by Jump and Dash (Space) jumps while the prompt offers a jump on foot. */
  private keyBit(code: string, map: ButtonMap = this.map): number | undefined {
    if (map.keyJump.has(code) && this.prompt.jump && !this.driving) return Button.Jump;
    return map.keyButtons[code];
  }

  private get mouseBits(): number {
    let bits = 0;
    for (const b of this.mouseHeld.values()) bits |= b;
    return bits;
  }

  private isOurKey(code: string): boolean {
    return this.b.ownedKeys.has(code);
  }

  /**
   * The player is in a vehicle: the vehicle's button map applies (Get out, the handbrake, the
   * horn), and the pad's triggers are the accelerator and brake, not Attack and Secondary
   * (`camera.ts` sets this from the game state each tick).
   */
  setDriving(on: boolean): void {
    if (on === this.driving) return;
    const was = this.situation;
    this.driving = on;
    this.changeSituation(was);
    // Getting in ends sneaking; getting out does not bring it back.
    if (on) this.sneakOn = false;
  }

  /** Build mode is on: the build map applies (Place, Mine). `camera.ts` sets it each tick. */
  setBuilding(on: boolean): void {
    if (on === this.building) return;
    const was = this.situation;
    this.building = on;
    this.changeSituation(was);
  }

  /**
   * After the situation changed: every held key, mouse button and pad button now gives the
   * button of the new situation's map, and one whose button changed does nothing until it is
   * released and pressed again (a key held while getting in must not honk or get out). A key
   * that means the same in both keeps its hold (Shift held from a sprint into the handbrake),
   * so nothing changes at the default bindings. A trigger held across getting in or out is
   * suppressed as before.
   */
  private changeSituation(was: Situation): void {
    const now = this.situation;
    if (now === was) return;
    const before = this.b.situations[was];
    const after = this.b.situations[now];
    let hold = 0;
    for (const [code, bit] of [...this.keyBits]) {
      const next = this.keyBit(code, after) ?? 0;
      if (next === bit) continue;
      hold |= next;
      if (next) this.keyBits.set(code, next);
      else this.keyBits.delete(code);
    }
    for (const [button, bit] of [...this.mouseHeld]) {
      const next = after.mouseButtons[button] ?? 0;
      if (next === bit) continue;
      hold |= next;
      if (next) this.mouseHeld.set(button, next);
      else this.mouseHeld.delete(button);
    }
    const raw = this.pad.raw;
    for (const index of raw) {
      const a = padBitOf(before, index);
      const b = padBitOf(after, index);
      if (a !== b) hold |= b;
    }
    if (was === "vehicle" || now === "vehicle") {
      // The triggers' buttons on foot (or in build mode), as before the maps were split.
      const out = was === "vehicle" ? after : before;
      for (const index of raw) if (PAD_TRIGGERS.has(index)) hold |= padBitOf(out, index) & ~this.padBitsOf(raw, this.b.situations.vehicle);
    }
    this.suppressed |= hold;
    this.tapped &= ~hold;
    const bits = this.padBitsOf(raw, after);
    this.pad = { ...this.pad, buttons: bits };
    this.padBits = bits;
  }

  /** The bits of held pad buttons under a map, before the prompt's rules. */
  private padBitsOf(raw: ReadonlySet<number>, map: ButtonMap): number {
    let bits = 0;
    for (const [index, bit] of map.padButtons) if (raw.has(index)) bits |= bit;
    return bits;
  }

  /**
   * F1: look mode (chase or first person). The right button stops being a camera drag,
   * and `lookMove` / `touchLookMove` deltas reach `controls()`.
   */
  setLook(on: boolean): void {
    if (on === this._look) return;
    this._look = on;
    this.rmb = null;
    this.dragAcc = 0;
    this.lookAcc = { x: 0, y: 0 };
    this.touchLookAcc = { x: 0, y: 0 };
  }

  get look(): boolean {
    return this._look;
  }

  /** Pointer-locked mouse movement, CSS pixels. Ignored outside look mode and in menus. */
  lookMove(dx: number, dy: number): void {
    if (!this._look || this._mode !== "game") return;
    this.setKind("keyboard");
    this.lookAcc = { x: this.lookAcc.x + dx, y: this.lookAcc.y + dy };
  }

  /** A finger dragging the view, CSS pixels. Ignored outside look mode and in menus. */
  touchLookMove(dx: number, dy: number): void {
    if (!this._look || this._mode !== "game") return;
    this.setKind("touch");
    this.touchLookAcc = { x: this.touchLookAcc.x + dx, y: this.touchLookAcc.y + dy };
  }

  /** Oldest queued open-world intent (map, craft, build, select), or null. */
  takeIntent(): OpenIntent | null {
    return this.intents.shift() ?? null;
  }

  private intent(i: OpenIntent): void {
    if (i === "sneak") {
      // A toggle the input layer holds for the sim's held Sneak button; never in a menu or a vehicle.
      if (this._mode === "game" && !this.driving) this.sneakOn = !this.sneakOn;
      return;
    }
    if (this.intents.length < INTENT_QUEUE_MAX) this.intents.push(i);
  }

  /** Mouse position relative to the input target in CSS pixels, or null before the mouse moves. */
  get pointer(): Vec | null {
    return this._kind === "keyboard" ? this.mouse : null;
  }

  /** Where the last build-mode tap landed (CSS pixels), until cleared. */
  get touchTarget(): Vec | null {
    return this.touchTapAt;
  }

  /** Touch build layout: a tap on the world picks the cell to build on. `null` clears it. */
  touchTap(x: number, y: number): void;
  touchTap(clear: null): void;
  touchTap(x: number | null, y = 0): void {
    this.touchTapAt = x === null ? null : { x, y };
    if (x !== null) this.setKind("touch");
  }

  /** Touch driving layout: the brake button (accelerating is the steering stick's push). */
  touchDrive(control: DriveControl, down: boolean): void {
    if (control === "brake") this.touchBrake = down;
    if (down) this.setKind("touch");
  }

  /** A UI intent from an on-screen button (touch map, craft, build buttons). */
  touchIntent(i: OpenIntent): void {
    this.setKind("touch");
    this.intent(i);
  }

  /**
   * Mouse wheel (open profile): a notch down taps Next, up taps Prev. `deltaY` in
   * pixels, `now` in ms. Returns true when the wheel was used by the game.
   */
  wheel(deltaY: number, now: number): boolean {
    if (this._profile !== "open" || this._mode !== "game") return false;
    if (this.mouseIsEmulated(now)) return false;
    this.setKind("keyboard");
    // A new gesture after a pause starts from zero, so a leftover fraction never fires late.
    if (now - this.lastWheelEvent > 400) this.wheelAcc = 0;
    this.lastWheelEvent = now;
    this.wheelAcc += deltaY;
    if (Math.abs(this.wheelAcc) < WHEEL_TUNING.notch) return true;
    if (now - this.lastWheelAt < WHEEL_TUNING.minGap * 1000) {
      this.wheelAcc = 0;
      return true;
    }
    this.tapped |= this.wheelAcc > 0 ? Button.Next : Button.Prev;
    this.wheelAcc = 0;
    this.lastWheelAt = now;
    return true;
  }

  /** Raw device state for the open-world layer. */
  controls(): RawControls {
    let turn = 0;
    const last = this.turnKeys[this.turnKeys.length - 1];
    if (last) turn = last.dir;
    return {
      keyX: this.keyAxis("left", "right"),
      keyY: this.keyAxis("up", "down"),
      padMove: this.pad.move,
      lt: this.pad.lt,
      rt: this.pad.rt,
      padAim: this.pad.aimMag > 0 ? this.pad.aim : { x: 0, y: 0 },
      touchMove: this.touchMove,
      touchBrake: this.touchBrake,
      turnKeys: turn,
      dragTurn: this.takeDrag(),
      look: this.takeLook("lookAcc"),
      touchLook: this.takeLook("touchLookAcc"),
      touchAim: this.touchAimActive ? this.touchAim : { x: 0, y: 0 },
    };
  }

  private takeLook(k: "lookAcc" | "touchLookAcc"): Vec {
    const v = this._mode === "game" ? this[k] : { x: 0, y: 0 };
    this[k] = { x: 0, y: 0 };
    return v;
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
    if (this.captureFn) {
      // A rebinding screen takes the press; nothing else sees it.
      if (!repeat) this.endCapture(code === "Escape" || this.captureFn.device !== "keyboard" ? null : code);
      return true;
    }
    if (!this.isOurKey(code)) return false;
    this.setKind("keyboard");
    const dir = this.b.keyMove[code];
    if (dir) {
      if (!this.dirKeys.some((k) => k.code === code)) this.dirKeys.push({ code, dir });
      if (this._mode === "menu") this.nav(dir);
    }
    const bit = this.keyBit(code) ?? 0;
    if (bit && !repeat && !this.keyBits.has(code)) this.tapped |= bit;
    // Held keys are kept even when they give no button here, so a change of situation can
    // hold back what they give there (`changeSituation`).
    this.keyBits.set(code, bit);
    if (this._profile === "open") {
      const turn = this.b.keyTurn[code];
      if (turn && !this.turnKeys.some((k) => k.code === code)) this.turnKeys.push({ code, dir: turn });
      const intent = this.b.keyIntents[code];
      // Menu keys work in menus too, so M closes the map it opened.
      if (intent && !repeat) this.intent(intent);
    }
    if (repeat) return true;
    if (this._mode === "game") {
      if (this.b.pauseKeys.has(code)) this.pauseRequested = true;
    } else if (this.b.confirmKeys.has(code)) {
      this.nav("confirm");
    } else if (this.b.backKeys.has(code)) {
      this.nav("back");
    } else if (this.b.pauseKeys.has(code)) {
      this.nav("pause");
    }
    return true;
  }

  keyUp(code: string): boolean {
    this.keyBits.delete(code);
    this.dirKeys = this.dirKeys.filter((k) => k.code !== code);
    if (this.turnKeys.length) this.turnKeys = this.turnKeys.filter((k) => k.code !== code);
    return this.isOurKey(code);
  }

  /** Window lost focus or the tab was hidden: nothing can still be held. */
  releaseAll(): void {
    this.rmb = null;
    this.dragAcc = 0;
    this.lookAcc = { x: 0, y: 0 };
    this.touchLookAcc = { x: 0, y: 0 };
    this.keyBits.clear();
    this.dirKeys = [];
    this.turnKeys = [];
    this.touchBrake = false;
    this.mouseHeld.clear();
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
    const prev = this.mouse;
    this.mouse = { x, y };
    if (moved) this.setKind("keyboard");
    const r = this.rmb;
    if (r && !r.committed) {
      if (!r.drag && Math.abs(x - r.x) > DRAG_TURN.startPx) {
        r.drag = true;
        this.dragAcc += x - r.x;
      } else if (r.drag && prev) this.dragAcc += x - prev.x;
    }
  }

  /** The drag since the last read, pixels; zero when the game does not own the mouse. */
  private takeDrag(): number {
    const d = this._mode === "game" ? this.dragAcc : 0;
    this.dragAcc = 0;
    return d;
  }

  /** The right button was held still long enough: it is Secondary after all (dom.ts times it). */
  commitRightButton(): void {
    const r = this.rmb;
    if (!r || r.drag || r.committed) return;
    r.committed = true;
    const bit = this.map.mouseButtons[2];
    if (bit) {
      this.mouseHeld.set(2, bit);
      this.tapped |= bit;
    }
  }

  mouseButton(button: number, down: boolean, now: number): void {
    if (down && this.captureFn && !this.mouseIsEmulated(now)) {
      this.endCapture(this.captureFn.device === "keyboard" && button >= 0 && button <= 2 ? `Mouse${button}` : null);
      return;
    }
    const bit = this.map.mouseButtons[button];
    if (!down) {
      const r = button === 2 ? this.rmb : null;
      // A click that was neither a drag nor held still still counts as one press.
      if (r && !r.drag && !r.committed && bit) this.tapped |= bit;
      if (button === 2) this.rmb = null;
      this.mouseHeld.delete(button);
      return;
    }
    if (button === 2 && this._profile === "open" && !this._look && this._mode === "game" && this.mouse && !this.mouseIsEmulated(now)) {
      this.setKind("keyboard");
      this.rmb = { x: this.mouse.x, drag: false, committed: false };
      return;
    }
    if (this.mouseIsEmulated(now)) return;
    this.setKind("keyboard");
    if (bit) {
      this.mouseHeld.set(button, bit);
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
  padUpdate(raw: PadState, now: number): void {
    const prev = this.pad.raw;
    if (this.captureFn) {
      // A rebinding screen takes the first fresh press; nothing else sees it.
      for (const i of raw.raw) {
        if (prev.has(i)) continue;
        const name = PAD_INPUTS[i];
        this.endCapture(i === Pad.Start || this.captureFn.device !== "gamepad" || !name ? null : name);
        break;
      }
      this.pad = { ...raw, buttons: 0, driveButtons: 0 };
      this.padNav = this.padDir();
      return;
    }
    const mapped = this.mapPad(raw);
    const state = this._profile === "open" ? this.openPad(mapped, prev) : mapped;
    this.pad = state;
    const bits = state.buttons;
    this.tapped |= bits & ~this.padBits;
    this.padBits = bits;
    const pressed = (i: number) => state.raw.has(i) && !prev.has(i);
    let fresh = false;
    for (const i of state.raw) if (!prev.has(i)) fresh = true;
    if (fresh || (state.active && (Math.hypot(state.move.x, state.move.y) > 0 || state.aimMag > 0))) {
      this.setKind("gamepad");
    }
    const open = this._profile === "open";
    // The open profile gives Back to the map; Start alone pauses there.
    const pause = pressed(Pad.Start) || (!open && pressed(Pad.Back));
    if (open) {
      // Back: a tap opens (or closes) the map on release; held, the HUD opens "What now?".
      if (pressed(Pad.Back)) this.backDownAt = now;
      if (prev.has(Pad.Back) && !state.raw.has(Pad.Back)) {
        if (this.backDownAt !== null && now - this.backDownAt < BACK_HOLD_MS) this.intent("map");
        this.backDownAt = null;
      }
      for (const [index, intent] of this.b.padIntents) {
        // In menus the d-pad navigates; Back still closes the map it opened.
        if (pressed(index) && (this._mode === "game" || index === Pad.Back)) this.intent(intent);
      }
    }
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

  /**
   * The button bits of a snapshot's held pad buttons under the button map of the situation
   * in force (the snapshot's own `buttons` came from whichever table `readPads` was given).
   * `driveButtons` is the vehicle map's, which leaves the triggers out: they are the pedals.
   */
  private mapPad(state: PadState, skip?: (index: number, bit: number) => boolean): PadState {
    let buttons = 0;
    for (const [index, bit] of this.map.padButtons) {
      if (!state.raw.has(index) || skip?.(index, bit)) continue;
      buttons |= bit;
    }
    return { ...state, buttons, driveButtons: this.padBitsOf(state.raw, this.b.situations.vehicle) };
  }

  /**
   * G2: the open profile's pad buttons that depend on the prompt and on driving (see
   * openBindings.ts OPEN_PAD_BUTTONS; which buttons come from the bindings): the button
   * Jump shares with Dash (B) jumps while the prompt offers a jump, the buttons the choices
   * share with Attack and Special (X, Y) take the prompt's choices while it shows them, the
   * sneak and camera buttons (the stick clicks) toggle sneaking and cycle the camera on
   * foot. The horn (the right stick click by default) is the vehicle map's own button now.
   */
  private openPad(state: PadState, prev: ReadonlySet<number>): PadState {
    const has = (i: number) => state.raw.has(i);
    const pressed = (i: number) => state.raw.has(i) && !prev.has(i);
    const game = this._mode === "game";
    const foot = !this.driving;
    const map = this.map;
    const jumping = foot && this.prompt.jump ? [...map.padJump].filter(has) : [];
    const choosing = foot ? map.padOptions.filter((o) => this.prompt.padOptions >= o.n && has(o.index)) : [];
    let b = state.buttons;
    if (jumping.length || choosing.length) {
      // The shared buttons give up their usual bit; another button held for it (RT for Attack) keeps it.
      b = this.mapPad(state, (index, bit) =>
        (bit === Button.Dash && jumping.includes(index)) || choosing.some((o) => o.index === index && o.bit === bit)).buttons;
      if (jumping.length) b |= Button.Jump;
    }
    for (const o of map.padOptions) {
      if (!pressed(o.index) || !game) continue;
      // A button shared with an action takes the choice only while the prompt shows it.
      if (o.bit ? choosing.includes(o) : !this.driving) this.intent(o.n === 1 ? "option:1" : "option:2");
    }
    for (const i of this.b.padSneak) if (pressed(i) && game) this.intent("sneak");
    for (const i of this.b.padView) if (pressed(i) && game && !this.driving) this.intent("view");
    return { ...state, buttons: b };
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
    if (this.sneakOn && this._profile === "open" && !this.driving) bits |= Button.Sneak;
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
