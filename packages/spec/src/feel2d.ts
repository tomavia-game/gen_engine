import { SIDE, TOP } from "./tuning";

export const SIDE_FEEL_MODELS = {
  side_crisp: { name: "Tight and exact", desc: "You start, stop and turn at once. Jumps are quick and it is easy to land where you want, and a tap gives a small jump. The camera barely shakes." },
  side_floaty: { name: "Light and floaty", desc: "Jumps are slow and easy to steer. You slide a little before you stop, and you still get onto a ledge if you just miss it." },
  side_heavy: { name: "Heavy and grounded", desc: "You take a moment to get moving, and you stop briefly after a dash or a long fall. The screen shakes more when something is hit." },
  side_slick: { name: "Fast and sliding", desc: "You build up speed and slide when you turn or stop, as if on ice. The camera shows more of what is ahead of you." },
  side_punchy: { name: "Quick and hard-hitting", desc: "You move and jump fast, and you can dash again soon after a dash. You step forward when you swing, and your hits push enemies back." },
} as const;
export type SideFeelModel = keyof typeof SIDE_FEEL_MODELS;
export const SIDE_FEEL_MODEL_IDS = Object.keys(SIDE_FEEL_MODELS) as SideFeelModel[];

export const TOP_FEEL_MODELS = {
  top_crisp: { name: "Sharp and direct", desc: "You move, stop and turn as soon as you press a key, and you stand still at the end of a dodge. The camera barely shakes." },
  top_glide: { name: "Smooth and gliding", desc: "You speed up slowly, turn in a wide curve and slide a little before you stop. The dodge is long and the camera follows a little behind you." },
  top_heavy: { name: "Heavy and deliberate", desc: "You are slow to start and to turn, and you stop briefly after each dodge. Your hits push enemies a long way." },
  top_scrappy: { name: "Quick and scrappy", desc: "You move fast, take a big step forward when you swing, and can dodge again soon after a dodge. The screen shakes when you hit something." },
  top_runner: { name: "Builds to a run", desc: "You speed up to a run if you keep going the same way, and you slow down when you turn sharply. The camera shows more of what is ahead as you go faster." },
} as const;
export type TopFeelModel = keyof typeof TOP_FEEL_MODELS;
export const TOP_FEEL_MODEL_IDS = Object.keys(TOP_FEEL_MODELS) as TopFeelModel[];

export type FlatFeelModel = SideFeelModel | TopFeelModel;
export type FlatFeelView = "side" | "top";
export const FLAT_FEEL_AXES = ["move", "camera", "impact"] as const;
export type FlatFeelAxis = (typeof FLAT_FEEL_AXES)[number];

export interface DashFeel {
  time: number;
  curve: number;
  carry: number;
  rest: number;
  cooldown: number;
}

export interface SideMoveFeel {
  start: number;
  stop: number;
  turn: number;
  tempo: number;
  steer: number;
  drift: number;
  cut: number;
  coyote: number;
  buffer: number;
  ledge: number;
  land: { slow: number; time: number };
  dash: DashFeel;
}

export interface TopMoveFeel {
  start: number;
  stop: number;
  grip: number;
  run: { mul: number; ramp: number; turn: number } | null;
  dash: DashFeel;
}

export interface FlatImpactFeel {
  stop: number;
  hurt: number;
  shake: number;
  recoil: number;
  hold: number;
  push: number;
  lunge: number;
}

export interface FlatCameraFeel {
  zoom: number;
  lead: { run: number; face: number; rate: number };
  dead: { x: number; y: number };
  follow: { x: number; y: number; air: number };
  land: number;
  shake: { amp: number; turn: number; decay: number };
  squash: number;
  dust: number;
  ring: number;
  streak: number;
  ghost: number;
}

export const SIDE_FEEL_MOVE: Record<SideFeelModel, SideMoveFeel> = {
  side_crisp: {
    start: 0.03, stop: 0.03, turn: 1.5, tempo: 0.86, steer: 2.2, drift: 1, cut: 0.3, coyote: 0.1, buffer: 0.12, ledge: 0,
    land: { slow: 1, time: 0 },
    dash: { time: 0.17, curve: 0, carry: 0, rest: 0, cooldown: 0.45 },
  },
  side_floaty: {
    start: 0.14, stop: 0.22, turn: 1, tempo: 1.3, steer: 1.7, drift: 0.2, cut: 0.6, coyote: 0.16, buffer: 0.18, ledge: 0.2,
    land: { slow: 1, time: 0 },
    dash: { time: 0.28, curve: 0.5, carry: 1, rest: 0, cooldown: 0.6 },
  },
  side_heavy: {
    start: 0.2, stop: 0.12, turn: 1, tempo: 0.92, steer: 1, drift: 0.6, cut: 0.55, coyote: 0.1, buffer: 0.14, ledge: 0,
    land: { slow: 0.4, time: 0.16 },
    dash: { time: 0.22, curve: 0.7, carry: 0.3, rest: 0.1, cooldown: 0.7 },
  },
  side_slick: {
    start: 0.24, stop: 0.3, turn: 1.3, tempo: 1, steer: 1, drift: 0.08, cut: 0.45, coyote: 0.14, buffer: 0.14, ledge: 0.12,
    land: { slow: 1, time: 0 },
    dash: { time: 0.2, curve: 0.2, carry: 1, rest: 0, cooldown: 0.5 },
  },
  side_punchy: {
    start: 0.05, stop: 0.05, turn: 1.2, tempo: 0.8, steer: 1.5, drift: 1, cut: 0.4, coyote: 0.12, buffer: 0.16, ledge: 0.08,
    land: { slow: 1, time: 0 },
    dash: { time: 0.17, curve: 0.85, carry: 1, rest: 0, cooldown: 0.38 },
  },
};

export const TOP_FEEL_MOVE: Record<TopFeelModel, TopMoveFeel> = {
  top_crisp: { start: 0.02, stop: 0.02, grip: 3, run: null, dash: { time: 0.2, curve: 0, carry: 0, rest: 0, cooldown: 0.55 } },
  top_glide: { start: 0.2, stop: 0.32, grip: 0.8, run: null, dash: { time: 0.32, curve: 0.5, carry: 1, rest: 0, cooldown: 0.7 } },
  top_heavy: { start: 0.24, stop: 0.1, grip: 0.7, run: null, dash: { time: 0.24, curve: 0.75, carry: 0.2, rest: 0.16, cooldown: 0.9 } },
  top_scrappy: { start: 0.05, stop: 0.05, grip: 1.6, run: null, dash: { time: 0.2, curve: 0.85, carry: 1, rest: 0, cooldown: 0.42 } },
  top_runner: { start: 0.1, stop: 0.2, grip: 0.55, run: { mul: 1.28, ramp: 1.1, turn: 50 }, dash: { time: 0.22, curve: 0.3, carry: 1, rest: 0, cooldown: 0.6 } },
};

export const FLAT_FEEL_IMPACT: Record<FlatFeelModel, FlatImpactFeel> = {
  side_crisp: { stop: 0.5, hurt: 0.7, shake: 0.5, recoil: 0.8, hold: 0, push: 1, lunge: 0.6 },
  side_floaty: { stop: 0.7, hurt: 1, shake: 0.7, recoil: 0.7, hold: 0.05, push: 0.9, lunge: 0.8 },
  side_heavy: { stop: 1.7, hurt: 1.4, shake: 1.6, recoil: 0.5, hold: 0, push: 1.5, lunge: 0.7 },
  side_slick: { stop: 0.8, hurt: 0.8, shake: 0.9, recoil: 0.65, hold: 0.03, push: 1, lunge: 1.3 },
  side_punchy: { stop: 2.2, hurt: 1.2, shake: 1.4, recoil: 1.4, hold: 0.05, push: 1.6, lunge: 1.6 },
  top_crisp: { stop: 0.5, hurt: 0.7, shake: 0.5, recoil: 0.8, hold: 0, push: 1, lunge: 0.6 },
  top_glide: { stop: 0.7, hurt: 1, shake: 0.7, recoil: 0.8, hold: 0.04, push: 0.9, lunge: 1.2 },
  top_heavy: { stop: 1.8, hurt: 1.4, shake: 1.6, recoil: 0.4, hold: 0, push: 1.6, lunge: 0.6 },
  top_scrappy: { stop: 2.2, hurt: 1.2, shake: 1.4, recoil: 1.3, hold: 0.05, push: 1.5, lunge: 1.7 },
  top_runner: { stop: 0.8, hurt: 0.9, shake: 0.9, recoil: 0.9, hold: 0.03, push: 1.1, lunge: 1.2 },
};

export const FLAT_FEEL_CAMERA: Record<FlatFeelModel, FlatCameraFeel> = {
  side_crisp: {
    zoom: 1, lead: { run: 1.2, face: 0.4, rate: 6 }, dead: { x: 0.3, y: 0.8 }, follow: { x: 12, y: 10, air: 6 }, land: 0,
    shake: { amp: 0.5, turn: 0, decay: 2.4 }, squash: 0.5, dust: 0.6, ring: 0, streak: 0, ghost: 0.6,
  },
  side_floaty: {
    zoom: 1, lead: { run: 3, face: 0.6, rate: 1.4 }, dead: { x: 1.6, y: 2.4 }, follow: { x: 3.6, y: 3, air: 1.4 }, land: 0,
    shake: { amp: 0.7, turn: 0.6, decay: 1 }, squash: 1.7, dust: 1.2, ring: 0, streak: 0, ghost: 1.6,
  },
  side_heavy: {
    zoom: 0.94, lead: { run: 2, face: 1.8, rate: 1.8 }, dead: { x: 1, y: 1.2 }, follow: { x: 4.5, y: 5, air: 3 }, land: 0.45,
    shake: { amp: 1.6, turn: 1.5, decay: 1.2 }, squash: 1.1, dust: 1.8, ring: 1.4, streak: 0, ghost: 0.8,
  },
  side_slick: {
    zoom: 1, lead: { run: 4.6, face: 0.4, rate: 3.2 }, dead: { x: 0.8, y: 1.8 }, follow: { x: 7, y: 5, air: 2.2 }, land: 0.1,
    shake: { amp: 0.9, turn: 1, decay: 1.4 }, squash: 0.9, dust: 1.4, ring: 0, streak: 0.85, ghost: 1.2,
  },
  side_punchy: {
    zoom: 0.96, lead: { run: 2.2, face: 1.2, rate: 4 }, dead: { x: 0.6, y: 1.2 }, follow: { x: 9, y: 8, air: 4 }, land: 0.15,
    shake: { amp: 1.4, turn: 2, decay: 2.2 }, squash: 1.3, dust: 1, ring: 0.8, streak: 0, ghost: 2,
  },
  top_crisp: {
    zoom: 1, lead: { run: 0.6, face: 0, rate: 6 }, dead: { x: 0.2, y: 0.2 }, follow: { x: 14, y: 14, air: 14 }, land: 0,
    shake: { amp: 0.5, turn: 0, decay: 2.4 }, squash: 0.5, dust: 0.5, ring: 0, streak: 0, ghost: 0.6,
  },
  top_glide: {
    zoom: 1, lead: { run: 2.8, face: 0, rate: 1.4 }, dead: { x: 1.4, y: 1.4 }, follow: { x: 3.4, y: 3.4, air: 3.4 }, land: 0,
    shake: { amp: 0.7, turn: 0.6, decay: 1 }, squash: 1.5, dust: 1.2, ring: 0, streak: 0, ghost: 1.6,
  },
  top_heavy: {
    zoom: 0.94, lead: { run: 1.2, face: 1.4, rate: 2 }, dead: { x: 1, y: 1 }, follow: { x: 4.5, y: 4.5, air: 4.5 }, land: 0,
    shake: { amp: 1.6, turn: 1.5, decay: 1.2 }, squash: 1.1, dust: 1.8, ring: 1.2, streak: 0, ghost: 0.8,
  },
  top_scrappy: {
    zoom: 0.95, lead: { run: 1.6, face: 1.2, rate: 4.5 }, dead: { x: 0.5, y: 0.5 }, follow: { x: 9, y: 9, air: 9 }, land: 0,
    shake: { amp: 1.4, turn: 2, decay: 2.2 }, squash: 1.3, dust: 1, ring: 0.8, streak: 0, ghost: 2,
  },
  top_runner: {
    zoom: 1, lead: { run: 3.8, face: 0, rate: 3 }, dead: { x: 0.7, y: 0.7 }, follow: { x: 6.5, y: 6.5, air: 6.5 }, land: 0,
    shake: { amp: 0.9, turn: 1, decay: 1.4 }, squash: 0.9, dust: 1.5, ring: 0, streak: 0.9, ghost: 1.2,
  },
};

export const FLAT_FEEL_TIERS = {
  weight: [0.7, 0.85, 1, 1.2, 1.45],
  kick: [0.6, 0.8, 1, 1.25, 1.5],
} as const;

export const FLAT_FEEL_LIMITS = {
  turnMin: 1,
  tempoMin: 0.78,
  tempoMax: 1.35,
  coyoteMin: SIDE.coyoteTime,
  coyoteMax: 0.18,
  bufferMin: SIDE.jumpBufferTime,
  ledgeMax: 0.25,
  sideDashTime: SIDE.dashTime,
  topDashTime: TOP.dashTime,
  runMulMax: 1.3,
  zoomMin: 0.92,
  zoomMax: 1,
  stopAdd: 6,
  hardFall: 14,
  holdMax: 0.16,
  dashCurveMax: 0.9,
} as const;

export const SIDE_DASH_DISTANCE = SIDE.dashSpeed * SIDE.dashTime;
export const TOP_DASH_DISTANCE = TOP.dashSpeed * TOP.dashTime;

export function dashTravelled(curve: number, fraction: number): number {
  const u = Math.max(0, Math.min(1, fraction));
  return u + curve * u * (1 - u);
}

interface FlatBase<M extends FlatFeelModel> {
  model: M;
  axes: Record<FlatFeelAxis, M>;
  weight: number;
  kick: number;
  camera: FlatCameraFeel;
  impact: FlatImpactFeel;
}
export interface SideHandling extends FlatBase<SideFeelModel> {
  move: SideMoveFeel;
}
export interface TopHandling extends FlatBase<TopFeelModel> {
  move: TopMoveFeel;
}

export interface FlatFeelSpec {
  model: string;
  move?: string | undefined;
  camera?: string | undefined;
  impact?: string | undefined;
  weight?: number | undefined;
  kick?: number | undefined;
}

export interface FlatFeelHost {
  open?: unknown;
  feel?: FlatFeelSpec | undefined;
  meta: { view: string };
}

const tier = (list: readonly number[], t: number | undefined): number => list[Math.max(1, Math.min(5, Math.round(t ?? 3))) - 1]!;
const isSide = (m: string | undefined): m is SideFeelModel => m !== undefined && Object.hasOwn(SIDE_FEEL_MODELS, m);
const isTop = (m: string | undefined): m is TopFeelModel => m !== undefined && Object.hasOwn(TOP_FEEL_MODELS, m);

export function flatFeelView(model: string): FlatFeelView | null {
  return isSide(model) ? "side" : isTop(model) ? "top" : null;
}

function shared<M extends FlatFeelModel>(feel: FlatFeelSpec, model: M, own: (m: string | undefined) => m is M): FlatBase<M> {
  const axes = { move: own(feel.move) ? feel.move : model, camera: own(feel.camera) ? feel.camera : model, impact: own(feel.impact) ? feel.impact : model };
  const weight = tier(FLAT_FEEL_TIERS.weight, feel.weight);
  const kick = tier(FLAT_FEEL_TIERS.kick, feel.kick);
  const c = FLAT_FEEL_CAMERA[axes.camera];
  const i = FLAT_FEEL_IMPACT[axes.impact];
  return {
    model, axes, weight, kick,
    camera: { ...c, land: c.land * weight, shake: { ...c.shake, amp: c.shake.amp * kick } },
    impact: { ...i, stop: i.stop * kick, hurt: i.hurt * kick, shake: i.shake * kick, push: i.push * kick },
  };
}

const dashOf = (d: DashFeel, weight: number): DashFeel => ({ ...d, rest: d.rest * weight });

export function resolveSideFeel(feel: FlatFeelSpec): SideHandling | null {
  if (!isSide(feel.model)) return null;
  const base = shared(feel, feel.model, isSide);
  const m = SIDE_FEEL_MOVE[base.axes.move];
  return {
    ...base,
    move: { ...m, start: m.start * base.weight, stop: m.stop * base.weight, land: { ...m.land, time: m.land.time * base.weight }, dash: dashOf(m.dash, base.weight) },
  };
}

export function resolveTopFeel(feel: FlatFeelSpec): TopHandling | null {
  if (!isTop(feel.model)) return null;
  const base = shared(feel, feel.model, isTop);
  const m = TOP_FEEL_MOVE[base.axes.move];
  return { ...base, move: { ...m, start: m.start * base.weight, stop: m.stop * base.weight, dash: dashOf(m.dash, base.weight) } };
}

export function sideHandlingOf(spec: FlatFeelHost): SideHandling | null {
  return !spec.open && spec.feel && spec.meta.view === "side" ? resolveSideFeel(spec.feel) : null;
}

export function topHandlingOf(spec: FlatFeelHost): TopHandling | null {
  return !spec.open && spec.feel && spec.meta.view === "top" ? resolveTopFeel(spec.feel) : null;
}

export function flatHandlingOf(spec: FlatFeelHost): SideHandling | TopHandling | null {
  return sideHandlingOf(spec) ?? topHandlingOf(spec);
}

export function feelFitsGame(spec: FlatFeelHost): boolean {
  if (!spec.feel) return true;
  const view = flatFeelView(spec.feel.model);
  if (spec.open) return view === null;
  return view === spec.meta.view;
}

export interface SideAir {
  tempo: number;
  gravity: number;
  jumpSpeed: number;
  speed: number;
}

export function sideAir(move: Pick<SideMoveFeel, "tempo">, env: { gravity: number; jumpSpeed: number; runSpeed: number }): SideAir {
  const s = move.tempo;
  return { tempo: s, gravity: env.gravity / (s * s), jumpSpeed: env.jumpSpeed / s, speed: env.runSpeed / s };
}
