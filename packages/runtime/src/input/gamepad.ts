/**
 * Gamepad snapshot reading. Pure: takes plain objects shaped like the Gamepad
 * API so tests can feed fakes. All connected pads are merged, so a player who
 * picks up a second controller is never locked out.
 */
import type { View } from "@gen/spec";
import { PAD_TUNING, Pad, padButtons } from "./bindings";
import { OPEN_PAD_BUTTONS, TRIGGERS, type BindingProfile } from "./openBindings";
import type { CompiledBindings } from "./compiled";
import { radialDeadZone, type Vec } from "./stick";

export interface PadButtonLike {
  pressed: boolean;
  value: number;
}
export interface PadLike {
  connected?: boolean;
  mapping?: string;
  buttons: readonly PadButtonLike[];
  axes: readonly number[];
}

export interface PadState {
  move: Vec;
  aim: Vec;
  /** Raw right-stick deflection after the dead zone (0 when centred). */
  aimMag: number;
  /** Button bits held. */
  buttons: number;
  /** Raw pad button indices held (for edges: pause, menu confirm). */
  raw: ReadonlySet<number>;
  /** Left stick or d-pad direction for menus, after a larger threshold than movement. */
  navX: number;
  navY: number;
  /** True when the player is clearly using the pad right now (for device switching). */
  active: boolean;
  /** Analog trigger values 0..1 (open world: accelerator and brake in a vehicle). */
  lt: number;
  rt: number;
  /** Button bits from everything except the triggers, used while driving. */
  driveButtons: number;
}

export const EMPTY_PAD: PadState = {
  move: { x: 0, y: 0 }, aim: { x: 0, y: 0 }, aimMag: 0, buttons: 0, raw: new Set(), navX: 0, navY: 0, active: false,
  lt: 0, rt: 0, driveButtons: 0,
};

function held(b: PadButtonLike | undefined, index: number): boolean {
  if (!b) return false;
  // Triggers report analog values; some browsers set `pressed` at a hair-trigger threshold.
  if (index === Pad.LT || index === Pad.RT) return b.value >= PAD_TUNING.trigger;
  return b.pressed || b.value > 0.5;
}

/**
 * Merge every connected pad into one snapshot. `bindings` is the compiled bindings in force
 * (input/compiled.ts), or a profile for the default tables of that profile and view.
 */
export function readPads(pads: ReadonlyArray<PadLike | null | undefined>, view: View, bindings: BindingProfile | CompiledBindings = "classic"): PadState {
  let mx = 0, my = 0, ax = 0, ay = 0, aimMag = 0, buttons = 0, navX = 0, navY = 0, lt = 0, rt = 0, driveButtons = 0;
  let active = false;
  const raw = new Set<number>();
  const profile = typeof bindings === "string" ? bindings : bindings.profile;
  const open = profile === "open";
  const map = typeof bindings !== "string" ? bindings.padButtons : open ? OPEN_PAD_BUTTONS : padButtons(view);
  for (const pad of pads) {
    if (!pad || pad.connected === false) continue;
    for (let i = 0; i < pad.buttons.length; i++) if (held(pad.buttons[i], i)) raw.add(i);
    lt = Math.max(lt, finite(pad.buttons[Pad.LT]?.value));
    rt = Math.max(rt, finite(pad.buttons[Pad.RT]?.value));
    const ls = radialDeadZone(pad.axes[0] ?? 0, pad.axes[1] ?? 0, PAD_TUNING.stickInner, PAD_TUNING.stickOuter);
    const rs = radialDeadZone(pad.axes[2] ?? 0, pad.axes[3] ?? 0, PAD_TUNING.stickInner, PAD_TUNING.stickOuter);
    if (Math.hypot(ls.x, ls.y) > Math.hypot(mx, my)) { mx = ls.x; my = ls.y; }
    const rm = Math.hypot(rs.x, rs.y);
    if (rm > aimMag) { ax = rs.x; ay = rs.y; aimMag = rm; }
    const lsRaw = Math.hypot(pad.axes[0] ?? 0, pad.axes[1] ?? 0);
    const rsRaw = Math.hypot(pad.axes[2] ?? 0, pad.axes[3] ?? 0);
    if (lsRaw > PAD_TUNING.activity || rsRaw > PAD_TUNING.activity) active = true;
    if (Math.abs(pad.axes[0] ?? 0) > PAD_TUNING.activity) navX = Math.sign(pad.axes[0]!);
    if (Math.abs(pad.axes[1] ?? 0) > PAD_TUNING.activity) navY = Math.sign(pad.axes[1]!);
  }
  for (const [index, bit] of map) {
    if (!raw.has(index)) continue;
    buttons |= bit;
    if (!TRIGGERS.has(index)) driveButtons |= bit;
  }
  // The d-pad overrides the stick: digital input is deliberate. In the open profile the
  // d-pad carries reload, item, crafting and build mode, so there it only navigates menus.
  const dx = (raw.has(Pad.Right) ? 1 : 0) - (raw.has(Pad.Left) ? 1 : 0);
  const dy = (raw.has(Pad.Down) ? 1 : 0) - (raw.has(Pad.Up) ? 1 : 0);
  if (dx !== 0 || dy !== 0) {
    if (!open) {
      const n = dx !== 0 && dy !== 0 && view === "top" ? Math.SQRT1_2 : 1;
      mx = dx * n;
      my = dy * n;
    }
    navX = dx;
    navY = dy;
  }
  if (raw.size > 0) active = true;
  return { move: { x: mx, y: my }, aim: { x: ax, y: ay }, aimMag, buttons, raw, navX, navY, active, lt, rt, driveButtons };
}

function finite(v: number | undefined): number {
  return typeof v === "number" && Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : 0;
}
