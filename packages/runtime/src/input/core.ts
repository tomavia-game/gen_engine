import { Button, PAD_INPUTS, type ControlDevice, type InputFrame, type ResolvedControls, type UiCommand, type View } from "@gen/spec";
import type { InputKind } from "../contracts";
import { PAD_TUNING, Pad, TOUCH_TUNING, type Dir, type NavAction } from "./bindings";
import { PAD_TRIGGERS, compileBindings, defaultBindings, profileKind, type ButtonMap, type CompiledBindings, type Situation } from "./compiled";
import { EMPTY_PAD, type PadState } from "./gamepad";
import { BACK_HOLD_MS, WHEEL_TUNING, type BindingProfile, type DriveControl, type OpenIntent } from "./openBindings";
import { clampUnit, type Vec } from "./stick";

export type InputMode = "game" | "menu";

export interface PromptContext {
  jump: boolean;
  padOptions: number;
  hop?: boolean;
}

export interface CoreOptions {
  view: View;
  twinStick: boolean;
  initialKind?: InputKind;
  profile?: BindingProfile;
}

export interface RawControls {
  keyX: number;
  keyY: number;
  padMove: Vec;
  lt: number;
  rt: number;
  padAim: Vec;
  touchMove: Vec;
  touchBrake: boolean;
  turnKeys: number;
  dragTurn: number;
  look: Vec;
  touchLook: Vec;
  touchAim: Vec;
}

export const DRAG_TURN = { startPx: 6, holdMs: 110 } as const;

const INTENT_QUEUE_MAX = 4;

export const ALL_BUTTONS = Object.values(Button).reduce((a, b) => a | b, 0);

const UI_QUEUE_MAX = 8;

const clamp1 = (v: number) => Math.max(-1, Math.min(1, v));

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

  private keyBits = new Map<string, number>();
  private dirKeys: { code: string; dir: Dir }[] = [];
  private mouseHeld = new Map<number, number>();
  private mouse: Vec | null = null;
  private lastTouchAt = Number.NEGATIVE_INFINITY;

  private pad: PadState = EMPTY_PAD;
  private padBits = 0;
  private padNav: string | null = null;
  private padNavNext = 0;

  private touchMove: Vec = { x: 0, y: 0 };
  private touchAim: Vec = { x: 0, y: 0 };
  private touchAimActive = false;
  private touchBits = 0;

  private ui: UiCommand[] = [];
  private pauseRequested = false;
  private suppressed = 0;
  private tapped = 0;

  private _profile: BindingProfile = "classic";
  private intents: OpenIntent[] = [];
  private turnKeys: { code: string; dir: number }[] = [];
  private wheelAcc = 0;
  private lastWheelAt = Number.NEGATIVE_INFINITY;
  private lastWheelEvent = Number.NEGATIVE_INFINITY;
  private touchBrake = false;
  private touchTapAt: Vec | null = null;
  private driving = false;
  private building = false;
  private rmb: { x: number; drag: boolean; committed: boolean } | null = null;
  private dragAcc = 0;
  private _look = false;
  private lookAcc: Vec = { x: 0, y: 0 };
  private touchLookAcc: Vec = { x: 0, y: 0 };
  private prompt: PromptContext = { jump: false, padOptions: 0 };
  private sneakOn = false;
  private backDownAt: number | null = null;

  private custom: ResolvedControls | null = null;
  private b: CompiledBindings;
  private captureFn: { device: ControlDevice; fn: (input: string | null) => void } | null = null;

  constructor(opts: CoreOptions) {
    this.view = opts.view;
    this.twinStick = opts.twinStick && opts.view === "top";
    this._kind = opts.initialKind ?? "keyboard";
    this._profile = opts.profile ?? "classic";
    this.b = this.compileFor();
  }

  private compileFor(): CompiledBindings {
    const kind = profileKind(this._profile, this.view);
    return this.custom && this.custom.kind === kind ? compileBindings(this.custom) : defaultBindings(kind);
  }

  get bindings(): CompiledBindings {
    return this.b;
  }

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
    this.suppressed |= this.padBits;
  }

  get capturing(): ControlDevice | null {
    return this.captureFn?.device ?? null;
  }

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

  get profile(): BindingProfile {
    return this._profile;
  }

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

  setPromptContext(ctx: PromptContext): void {
    this.prompt = { jump: ctx.jump, padOptions: Math.max(0, Math.min(2, ctx.padOptions | 0)), hop: !!ctx.hop };
  }

  get sneaking(): boolean {
    return this.sneakOn;
  }

  clearSneak(): void {
    this.sneakOn = false;
  }

  private get situation(): Situation {
    return this.driving ? "vehicle" : this.building ? "build" : "foot";
  }

  private get map(): ButtonMap {
    return this.b.situations[this.situation];
  }

  private keyBit(code: string, map: ButtonMap = this.map): number | undefined {
    if (map.keyJump.has(code) && (this.prompt.jump || this.prompt.hop) && !this.driving) return Button.Jump;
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

  setDriving(on: boolean): void {
    if (on === this.driving) return;
    const was = this.situation;
    this.driving = on;
    this.changeSituation(was);
    if (on) this.sneakOn = false;
  }

  setBuilding(on: boolean): void {
    if (on === this.building) return;
    const was = this.situation;
    this.building = on;
    this.changeSituation(was);
  }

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
      const out = was === "vehicle" ? after : before;
      for (const index of raw) if (PAD_TRIGGERS.has(index)) hold |= padBitOf(out, index) & ~this.padBitsOf(raw, this.b.situations.vehicle);
    }
    this.suppressed |= hold;
    this.tapped &= ~hold;
    const bits = this.padBitsOf(raw, after);
    this.pad = { ...this.pad, buttons: bits };
    this.padBits = bits;
  }

  private padBitsOf(raw: ReadonlySet<number>, map: ButtonMap): number {
    let bits = 0;
    for (const [index, bit] of map.padButtons) if (raw.has(index)) bits |= bit;
    return bits;
  }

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

  lookMove(dx: number, dy: number): void {
    if (!this._look || this._mode !== "game") return;
    this.setKind("keyboard");
    this.lookAcc = { x: this.lookAcc.x + dx, y: this.lookAcc.y + dy };
  }

  touchLookMove(dx: number, dy: number): void {
    if (!this._look || this._mode !== "game") return;
    this.setKind("touch");
    this.touchLookAcc = { x: this.touchLookAcc.x + dx, y: this.touchLookAcc.y + dy };
  }

  takeIntent(): OpenIntent | null {
    return this.intents.shift() ?? null;
  }

  private intent(i: OpenIntent): void {
    if (i === "sneak") {
      if (this._mode === "game" && !this.driving) this.sneakOn = !this.sneakOn;
      return;
    }
    if (this.intents.length < INTENT_QUEUE_MAX) this.intents.push(i);
  }

  get pointer(): Vec | null {
    return this._kind === "keyboard" ? this.mouse : null;
  }

  get touchTarget(): Vec | null {
    return this.touchTapAt;
  }

  touchTap(x: number, y: number): void;
  touchTap(clear: null): void;
  touchTap(x: number | null, y = 0): void {
    this.touchTapAt = x === null ? null : { x, y };
    if (x !== null) this.setKind("touch");
  }

  touchDrive(control: DriveControl, down: boolean): void {
    if (control === "brake") this.touchBrake = down;
    if (down) this.setKind("touch");
  }

  touchIntent(i: OpenIntent): void {
    this.setKind("touch");
    this.intent(i);
  }

  wheel(deltaY: number, now: number): boolean {
    if (this._profile !== "open" || this._mode !== "game") return false;
    if (this.mouseIsEmulated(now)) return false;
    this.setKind("keyboard");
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

  setMode(mode: InputMode): void {
    if (mode === this._mode) return;
    this._mode = mode;
    this.tapped = 0;
    if (mode === "game") {
      this.suppressed = this.rawButtons();
    } else {
      this.padNav = this.padDir();
      this.padNavNext = Number.POSITIVE_INFINITY;
    }
  }

  setRelevant(bits: number): void {
    this._relevant = bits;
  }

  keyDown(code: string, repeat = false): boolean {
    if (this.captureFn) {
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
    this.keyBits.set(code, bit);
    if (this._profile === "open") {
      const turn = this.b.keyTurn[code];
      if (turn && !this.turnKeys.some((k) => k.code === code)) this.turnKeys.push({ code, dir: turn });
      const intent = this.b.keyIntents[code];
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

  private mouseIsEmulated(now: number): boolean {
    return now - this.lastTouchAt < TOUCH_TUNING.mouseGuardMs;
  }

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

  private takeDrag(): number {
    const d = this._mode === "game" ? this.dragAcc : 0;
    this.dragAcc = 0;
    return d;
  }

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

  private padDir(): string | null {
    const { navX, navY } = this.pad;
    if (navY !== 0) return navY < 0 ? "up" : "down";
    if (navX !== 0) return navX < 0 ? "left" : "right";
    return null;
  }

  padUpdate(raw: PadState, now: number): void {
    const prev = this.pad.raw;
    if (this.captureFn) {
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
    const pause = pressed(Pad.Start) || (!open && pressed(Pad.Back));
    if (open) {
      if (pressed(Pad.Back)) this.backDownAt = now;
      if (prev.has(Pad.Back) && !state.raw.has(Pad.Back)) {
        if (this.backDownAt !== null && now - this.backDownAt < BACK_HOLD_MS) this.intent("map");
        this.backDownAt = null;
      }
      for (const [index, intent] of this.b.padIntents) {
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

  private mapPad(state: PadState, skip?: (index: number, bit: number) => boolean): PadState {
    let buttons = 0;
    for (const [index, bit] of this.map.padButtons) {
      if (!state.raw.has(index) || skip?.(index, bit)) continue;
      buttons |= bit;
    }
    return { ...state, buttons, driveButtons: this.padBitsOf(state.raw, this.b.situations.vehicle) };
  }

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
      b = this.mapPad(state, (index, bit) =>
        (bit === Button.Dash && jumping.includes(index)) || choosing.some((o) => o.index === index && o.bit === bit)).buttons;
      if (jumping.length) b |= Button.Jump;
    }
    if (foot && this.prompt.hop && !jumping.length && [...map.padJump].some(has)) b |= Button.Jump;
    for (const o of map.padOptions) {
      if (!pressed(o.index) || !game) continue;
      if (o.bit ? choosing.includes(o) : !this.driving) this.intent(o.n === 1 ? "option:1" : "option:2");
    }
    for (const i of this.b.padSneak) if (pressed(i) && game) this.intent("sneak");
    for (const i of this.b.padView) if (pressed(i) && game && !this.driving) this.intent("view");
    return { ...state, buttons: b };
  }

  touchActivity(now: number): void {
    this.lastTouchAt = now;
    this.setKind("touch");
  }

  touchStick(x: number, y: number): void {
    this.touchMove = clampUnit(x, y);
    if (x !== 0 || y !== 0) this.setKind("touch");
  }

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

  read(aimFrom?: { x: number; y: number }): InputFrame {
    const held = this.rawButtons();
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
