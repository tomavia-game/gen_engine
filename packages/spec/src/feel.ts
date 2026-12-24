import { z } from "zod";
import { TOP } from "./tuning";
import { SIDE_FEEL_MODEL_IDS, TOP_FEEL_MODEL_IDS, type FlatFeelModel } from "./feel2d";

export const FEEL_MODELS = {
  heavy: { name: "Heavy and deliberate", desc: "A slow, weighty walk, a short winded sprint, no jump. Weapons come up slowly and only steady when aimed. The handling of a survival horror game." },
  arcade: { name: "Fast and loose", desc: "Instant stops and starts, a slide, a high jump you steer in the air, weapons that swap at once and shoot straight from the hip. The handling of an arcade shooter." },
  tactical: { name: "Careful and precise", desc: "Measured movement, a lean into every strafe, sights that zoom and steady, recoil that climbs, slow weighty weapon changes. The handling of a tactical shooter." },
  momentum: { name: "Running and vaulting", desc: "Speed that builds the longer you run, long slides, fast vaults that keep your pace, a view that widens with speed. The handling of a parkour game." },
  gunslinger: { name: "Slow draw, hard kick", desc: "A steady walk, a deliberate draw, single shots that buck the view, rounds loaded one at a time. The handling of a western." },
  brawler: { name: "Close and punchy", desc: "Quick feet, a long lunge into every swing, blows that stop the world for a beat. The handling of a melee action game." },
  steady: { name: "Natural and steady", desc: "An even walk with a natural bob, a plain jump and climb, sights when you want them. The handling of an exploring and gathering game." },
} as const;
export type FeelModel = keyof typeof FEEL_MODELS;
export const FEEL_MODEL_IDS = Object.keys(FEEL_MODELS) as FeelModel[];

export const FEEL_AXES = ["move", "camera", "weapons", "impact"] as const;
export type FeelAxis = (typeof FEEL_AXES)[number];

export type AnyFeelModel = FeelModel | FlatFeelModel;
export const ANY_FEEL_MODEL_IDS: AnyFeelModel[] = [...FEEL_MODEL_IDS, ...SIDE_FEEL_MODEL_IDS, ...TOP_FEEL_MODEL_IDS];
const Model = z.enum(ANY_FEEL_MODEL_IDS as [AnyFeelModel, ...AnyFeelModel[]]);
const FeelTier = z.number().int().min(1).max(5);

export const FeelSpec = z.object({
  model: Model,
  move: Model.optional(),
  camera: Model.optional(),
  weapons: Model.optional(),
  impact: Model.optional(),
  weight: FeelTier.optional(),
  kick: FeelTier.optional(),
});
export type FeelSpec = z.infer<typeof FeelSpec>;

export interface MoveFeel {
  speed: number;
  accel: number;
  stop: number;
  turn: number;
  corner: number;
  strafe: number;
  back: number;
  sprint: { mul: number; ramp: number; cone: number; out: number; coast: number };
  crouch: { speed: number; time: number } | null;
  slide: { boost: number; friction: number; min: number; time: number; steer: number; cooldown: number } | null;
  jump: { height: number; time: number; air: number; keep: number; land: number } | null;
  mantle: { time: number; keep: number; hold: number } | null;
}

export type RecoilPattern = "none" | "climb" | "sway" | "buck";
export type ReloadStyle = "mag" | "rounds";

export interface WeaponFeel {
  holster: number;
  draw: number;
  quick: number | null;
  sights: { time: number; move: number; fov: number; spread: number; kick: number } | null;
  hip: number;
  bloom: { shot: number; max: number; move: number; air: number; crouch: number; delay: number; recover: number };
  recoil: { kick: number; rise: number; pattern: RecoilPattern; recover: number };
  reload: { mul: number; style: ReloadStyle };
  melee: { lunge: number; swing: number };
  hold: { side: number; drop: number; back: number; tilt: number; cant: number; sprint: number; swing: number };
}

export interface ImpactFeel {
  stop: number;
  hurt: number;
  shake: number;
  punch: number;
  flinch: number;
}

export interface CameraFeel {
  fov: { first: number; chase: number; sprint: number; ease: number };
  eye: { stand: number; crouch: number; slide: number };
  bob: { amp: number; freq: number; roll: number };
  sway: { lag: number; max: number };
  lean: { strafe: number; turn: number };
  land: { dip: number; time: number };
  look: { smooth: number; accel: number; ramp: number; curve: number; mouse: number; aim: number };
  kick: { pitch: number; roll: number; back: number; settle: number };
  chase: { back: number; up: number; shoulder: number; lag: number; aim: number };
  overhead: { zoom: number; lead: number; aim: number };
  shake: number;
}

export const FEEL_MOVE: Record<FeelModel, MoveFeel> = {
  heavy: {
    speed: 0.86, accel: 0.34, stop: 0.2, turn: 0.1, corner: 0.5, strafe: 0.75, back: 0.6,
    sprint: { mul: 1.3, ramp: 0.5, cone: 50, out: 0.35, coast: 1 },
    crouch: { speed: 0.5, time: 0.35 },
    slide: null,
    jump: null,
    mantle: { time: 0.9, keep: 0, hold: 0.35 },
  },
  arcade: {
    speed: 1.08, accel: 0.05, stop: 0.05, turn: 0.04, corner: 1, strafe: 1, back: 1,
    sprint: { mul: 1.5, ramp: 0.08, cone: 180, out: 0, coast: 1.5 },
    crouch: { speed: 0.7, time: 0.1 },
    slide: { boost: 1.35, friction: 7, min: 1.2, time: 0.9, steer: 1.6, cooldown: 0.4 },
    jump: { height: 1, time: 0.5, air: 0.9, keep: 1, land: 0 },
    mantle: { time: 0.3, keep: 0.8, hold: 0 },
  },
  tactical: {
    speed: 0.94, accel: 0.16, stop: 0.12, turn: 0.08, corner: 0.7, strafe: 0.85, back: 0.7,
    sprint: { mul: 1.4, ramp: 0.3, cone: 60, out: 0.25, coast: 1 },
    crouch: { speed: 0.55, time: 0.22 },
    slide: null,
    jump: { height: 0.6, time: 0.42, air: 0.25, keep: 0.6, land: 0.22 },
    mantle: { time: 0.7, keep: 0.2, hold: 0.2 },
  },
  momentum: {
    speed: 1, accel: 0.22, stop: 0.18, turn: 0.12, corner: 1, strafe: 0.9, back: 0.75,
    sprint: { mul: 1.7, ramp: 1.2, cone: 75, out: 0.1, coast: 3 },
    crouch: { speed: 0.65, time: 0.12 },
    slide: { boost: 1.2, friction: 3.5, min: 1.3, time: 1.6, steer: 1, cooldown: 0.3 },
    jump: { height: 1.1, time: 0.58, air: 0.3, keep: 1, land: 0 },
    mantle: { time: 0.26, keep: 1, hold: 0 },
  },
  gunslinger: {
    speed: 0.95, accel: 0.14, stop: 0.12, turn: 0.08, corner: 0.7, strafe: 0.85, back: 0.7,
    sprint: { mul: 1.35, ramp: 0.35, cone: 70, out: 0.2, coast: 1 },
    crouch: { speed: 0.6, time: 0.2 },
    slide: null,
    jump: { height: 0.55, time: 0.44, air: 0.35, keep: 0.7, land: 0.14 },
    mantle: { time: 0.6, keep: 0.3, hold: 0.25 },
  },
  brawler: {
    speed: 1.03, accel: 0.09, stop: 0.08, turn: 0.06, corner: 0.9, strafe: 0.95, back: 0.85,
    sprint: { mul: 1.45, ramp: 0.15, cone: 180, out: 0, coast: 1 },
    crouch: { speed: 0.65, time: 0.12 },
    slide: null,
    jump: { height: 0.8, time: 0.46, air: 0.6, keep: 0.9, land: 0.06 },
    mantle: { time: 0.4, keep: 0.6, hold: 0.1 },
  },
  steady: {
    speed: 0.98, accel: 0.12, stop: 0.1, turn: 0.07, corner: 0.8, strafe: 0.9, back: 0.8,
    sprint: { mul: 1.45, ramp: 0.25, cone: 90, out: 0.1, coast: 1 },
    crouch: { speed: 0.6, time: 0.18 },
    slide: null,
    jump: { height: 0.75, time: 0.48, air: 0.5, keep: 0.8, land: 0.1 },
    mantle: { time: 0.5, keep: 0.4, hold: 0.15 },
  },
};

export const FEEL_WEAPONS: Record<FeelModel, WeaponFeel> = {
  heavy: {
    holster: 0.3, draw: 0.55, quick: null,
    sights: { time: 0.4, move: 0.45, fov: 0.8, spread: 0.25, kick: 0.6 },
    hip: 4.5,
    bloom: { shot: 3, max: 10, move: 4, air: 0, crouch: 0.7, delay: 0.5, recover: 9 },
    recoil: { kick: 1.6, rise: 3.2, pattern: "buck", recover: 0.7 },
    reload: { mul: 1.35, style: "mag" },
    melee: { lunge: 0.5, swing: 1.3 },
    hold: { side: 0.02, drop: 0.04, back: 0.03, tilt: -0.14, cant: 0.05, sprint: 0.6, swing: 1.4 },
  },
  arcade: {
    holster: 0, draw: 0.1, quick: 0.06,
    sights: null,
    hip: 0.6,
    bloom: { shot: 0.5, max: 3, move: 0, air: 0, crouch: 1, delay: 0.08, recover: 30 },
    recoil: { kick: 0.25, rise: 0.6, pattern: "sway", recover: 0.15 },
    reload: { mul: 0.65, style: "mag" },
    melee: { lunge: 1.25, swing: 0.85 },
    hold: { side: -0.05, drop: -0.025, back: -0.05, tilt: 0, cant: 0, sprint: 0, swing: 0.6 },
  },
  tactical: {
    holster: 0.28, draw: 0.42, quick: null,
    sights: { time: 0.22, move: 0.6, fov: 0.68, spread: 0.12, kick: 0.55 },
    hip: 3.5,
    bloom: { shot: 1.4, max: 9, move: 5, air: 8, crouch: 0.6, delay: 0.25, recover: 14 },
    recoil: { kick: 0.7, rise: 1.5, pattern: "climb", recover: 0.4 },
    reload: { mul: 1.15, style: "mag" },
    melee: { lunge: 0.7, swing: 1.1 },
    hold: { side: -0.03, drop: 0, back: 0.06, tilt: -0.04, cant: 0.08, sprint: 0.8, swing: 0.5 },
  },
  momentum: {
    holster: 0.08, draw: 0.2, quick: 0.12,
    sights: null,
    hip: 1.6,
    bloom: { shot: 0.9, max: 5, move: 1, air: 1.5, crouch: 0.9, delay: 0.15, recover: 22 },
    recoil: { kick: 0.4, rise: 0.9, pattern: "sway", recover: 0.25 },
    reload: { mul: 0.85, style: "mag" },
    melee: { lunge: 1, swing: 0.9 },
    hold: { side: 0.05, drop: 0.05, back: 0, tilt: -0.1, cant: -0.1, sprint: 1, swing: 2 },
  },
  gunslinger: {
    holster: 0.2, draw: 0.5, quick: null,
    sights: { time: 0.3, move: 0.7, fov: 0.85, spread: 0.3, kick: 0.8 },
    hip: 2.2,
    bloom: { shot: 6, max: 12, move: 2.5, air: 6, crouch: 0.75, delay: 0.35, recover: 11 },
    recoil: { kick: 2.2, rise: 5, pattern: "buck", recover: 0.6 },
    reload: { mul: 1.2, style: "rounds" },
    melee: { lunge: 0.8, swing: 1.15 },
    hold: { side: 0.06, drop: 0.06, back: -0.02, tilt: 0.08, cant: -0.2, sprint: 0.7, swing: 1 },
  },
  brawler: {
    holster: 0.1, draw: 0.22, quick: 0.14,
    sights: null,
    hip: 2,
    bloom: { shot: 1.2, max: 6, move: 1.5, air: 3, crouch: 0.9, delay: 0.2, recover: 18 },
    recoil: { kick: 0.6, rise: 1.2, pattern: "sway", recover: 0.3 },
    reload: { mul: 0.9, style: "mag" },
    melee: { lunge: 2.4, swing: 0.8 },
    hold: { side: 0, drop: -0.05, back: -0.03, tilt: 0.06, cant: 0, sprint: 0.4, swing: 1.2 },
  },
  steady: {
    holster: 0.16, draw: 0.3, quick: null,
    sights: { time: 0.25, move: 0.7, fov: 0.8, spread: 0.35, kick: 0.75 },
    hip: 2.4,
    bloom: { shot: 1.3, max: 7, move: 2.5, air: 4, crouch: 0.75, delay: 0.25, recover: 15 },
    recoil: { kick: 0.7, rise: 1.6, pattern: "climb", recover: 0.4 },
    reload: { mul: 1, style: "mag" },
    melee: { lunge: 1, swing: 1 },
    hold: { side: 0, drop: 0.02, back: 0, tilt: -0.05, cant: 0.03, sprint: 0.6, swing: 1 },
  },
};

export const FEEL_IMPACT: Record<FeelModel, ImpactFeel> = {
  heavy: { stop: 1.3, hurt: 1.5, shake: 1.3, punch: 0.6, flinch: 3 },
  arcade: { stop: 0.6, hurt: 0.5, shake: 1.1, punch: 1.2, flinch: 1 },
  tactical: { stop: 0, hurt: 0.3, shake: 0.5, punch: 0, flinch: 2 },
  momentum: { stop: 0.5, hurt: 0.5, shake: 0.8, punch: 0.8, flinch: 1 },
  gunslinger: { stop: 1.6, hurt: 1, shake: 1.4, punch: 1, flinch: 2.5 },
  brawler: { stop: 1.8, hurt: 1.2, shake: 1.5, punch: 1.5, flinch: 1.5 },
  steady: { stop: 1, hurt: 1, shake: 1, punch: 0.5, flinch: 1.5 },
};

export const FEEL_CAMERA: Record<FeelModel, CameraFeel> = {
  heavy: {
    fov: { first: 64, chase: 50, sprint: 3, ease: 0.5 },
    eye: { stand: 1.02, crouch: 0.62, slide: 0.62 },
    bob: { amp: 0.055, freq: 0.42, roll: 1.2 },
    sway: { lag: 0.06, max: 0.09 },
    lean: { strafe: 1, turn: 0.3 },
    land: { dip: 0, time: 0 },
    look: { smooth: 0.09, accel: 1.2, ramp: 0.5, curve: 2.2, mouse: 0.85, aim: 0.6 },
    kick: { pitch: 1, roll: 1.5, back: 0.07, settle: 0.5 },
    chase: { back: 4.2, up: 2.2, shoulder: 0.75, lag: 0.22, aim: 0.6 },
    overhead: { zoom: 0.82, lead: 1.5, aim: 0.9 },
    shake: 1.3,
  },
  arcade: {
    fov: { first: 88, chase: 64, sprint: 8, ease: 0.15 },
    eye: { stand: 1.05, crouch: 0.7, slide: 0.5 },
    bob: { amp: 0.012, freq: 0.5, roll: 0 },
    sway: { lag: 0.015, max: 0.03 },
    lean: { strafe: 1.5, turn: 0 },
    land: { dip: 0.05, time: 0.12 },
    look: { smooth: 0.02, accel: 1.8, ramp: 0.2, curve: 1.4, mouse: 1.1, aim: 1 },
    kick: { pitch: 0.5, roll: 0.3, back: 0.03, settle: 0.12 },
    chase: { back: 6.8, up: 3, shoulder: 0.4, lag: 0.05, aim: 1 },
    overhead: { zoom: 1, lead: 2.5, aim: 1 },
    shake: 0.9,
  },
  tactical: {
    fov: { first: 74, chase: 52, sprint: 2, ease: 0.3 },
    eye: { stand: 1.05, crouch: 0.66, slide: 0.66 },
    bob: { amp: 0.022, freq: 0.46, roll: 0.4 },
    sway: { lag: 0.035, max: 0.06 },
    lean: { strafe: 3.5, turn: 0.2 },
    land: { dip: 0.12, time: 0.28 },
    look: { smooth: 0.05, accel: 1.3, ramp: 0.4, curve: 1.9, mouse: 0.95, aim: 0.55 },
    kick: { pitch: 1, roll: 0.6, back: 0.045, settle: 0.3 },
    chase: { back: 3.6, up: 2.1, shoulder: 0.85, lag: 0.1, aim: 0.55 },
    overhead: { zoom: 0.9, lead: 2, aim: 0.85 },
    shake: 0.6,
  },
  momentum: {
    fov: { first: 80, chase: 60, sprint: 12, ease: 0.6 },
    eye: { stand: 1.05, crouch: 0.68, slide: 0.45 },
    bob: { amp: 0.03, freq: 0.4, roll: 0.8 },
    sway: { lag: 0.03, max: 0.05 },
    lean: { strafe: 2, turn: 1.2 },
    land: { dip: 0.16, time: 0.22 },
    look: { smooth: 0.03, accel: 1.6, ramp: 0.3, curve: 1.6, mouse: 1, aim: 1 },
    kick: { pitch: 0.6, roll: 0.5, back: 0.03, settle: 0.18 },
    chase: { back: 6, up: 2.6, shoulder: 0.3, lag: 0.16, aim: 1 },
    overhead: { zoom: 1, lead: 3, aim: 1 },
    shake: 0.8,
  },
  gunslinger: {
    fov: { first: 70, chase: 54, sprint: 3, ease: 0.4 },
    eye: { stand: 1.06, crouch: 0.68, slide: 0.68 },
    bob: { amp: 0.03, freq: 0.36, roll: 0.6 },
    sway: { lag: 0.045, max: 0.07 },
    lean: { strafe: 0.8, turn: 0.2 },
    land: { dip: 0.1, time: 0.25 },
    look: { smooth: 0.06, accel: 1.25, ramp: 0.45, curve: 2, mouse: 0.9, aim: 0.7 },
    kick: { pitch: 1.3, roll: 2, back: 0.09, settle: 0.55 },
    chase: { back: 5, up: 2.4, shoulder: 0.7, lag: 0.14, aim: 0.7 },
    overhead: { zoom: 0.92, lead: 2, aim: 0.9 },
    shake: 1.2,
  },
  brawler: {
    fov: { first: 78, chase: 58, sprint: 6, ease: 0.2 },
    eye: { stand: 1.05, crouch: 0.68, slide: 0.68 },
    bob: { amp: 0.028, freq: 0.48, roll: 0.5 },
    sway: { lag: 0.03, max: 0.05 },
    lean: { strafe: 1.8, turn: 0.5 },
    land: { dip: 0.09, time: 0.16 },
    look: { smooth: 0.03, accel: 1.5, ramp: 0.25, curve: 1.5, mouse: 1, aim: 1 },
    kick: { pitch: 0.8, roll: 0.8, back: 0.05, settle: 0.2 },
    chase: { back: 5.4, up: 2.6, shoulder: 0.5, lag: 0.08, aim: 1 },
    overhead: { zoom: 0.95, lead: 1.5, aim: 1 },
    shake: 1.4,
  },
  steady: {
    fov: { first: 72, chase: 55, sprint: 4, ease: 0.3 },
    eye: { stand: 1.05, crouch: 0.68, slide: 0.68 },
    bob: { amp: 0.035, freq: 0.44, roll: 0.5 },
    sway: { lag: 0.03, max: 0.05 },
    lean: { strafe: 1.2, turn: 0.3 },
    land: { dip: 0.1, time: 0.2 },
    look: { smooth: 0.04, accel: 1.4, ramp: 0.35, curve: 1.7, mouse: 1, aim: 0.75 },
    kick: { pitch: 1, roll: 0.8, back: 0.05, settle: 0.3 },
    chase: { back: 6.2, up: 2.8, shoulder: 0.55, lag: 0.1, aim: 0.75 },
    overhead: { zoom: 1, lead: 1, aim: 0.9 },
    shake: 1,
  },
};

export const FEEL_TIERS = {
  weight: [0.75, 0.88, 1, 1.18, 1.4],
  kick: [0.6, 0.8, 1, 1.25, 1.5],
} as const;

export const FEEL_LIMITS = {
  wallPush: 0.5,
  mantleGap: 1,
  mantleReach: 0.8,
  mantleSquare: 0.42,
  mantleArc: 0.55,
  mantleMin: 0.1,
  tap: 0.2,
  landSlow: 0.5,
  hardLand: 0.15,
  slideFloor: 0.6,
  sprintFade: 2,
  aimSteady: 0.5,
  reloadMin: 0.12,
  overheadZoomMax: 1,
} as const;

export const FEEL_VIEW = {
  kickFull: 2.5,
  overSprint: 1.3,
  aimEase: 0.08,
  chaseSprint: 0.5,
  chaseZoom: 0.6,
  slideDrop: 0.12,
  dipAttack: 0.25,
  bobFrom: 0.5,
  strideEase: 0.25,
  sprintBob: 0.35,
  aimStill: 0.7,
  crouchBob: 0.6,
  bobSide: 0.5,
  turnFull: 3,
  slideRoll: 5,
  leanEase: 0.3,
  aimShoulder: 0.35,
  stickFull: 0.92,
  flinchSettle: 0.35,
  punchSettle: 0.12,
  punchFov: 1.6,
} as const;

export const FEEL_HANDS = {
  swapDrop: 0.34,
  swapTilt: 0.9,
  swapCant: 0.5,
  quickUnder: 0.15,
  pop: 0.04,
  slowOver: 0.4,
  wobble: 0.07,
  aim: { x: -0.15, y: 0.066, z: 0.045, long: { x: -0.14, y: 0.075, z: 0.1 } },
  kick: { time: 0.16, back: 0.05, up: 0.14, rise: 0.012, side: 0.6 },
  sprint: { drop: 0.025, turn: 0.5, tilt: 0.16 },
  crouch: { rise: 0.02, cant: 0.07 },
  slide: { drop: 0.05, cant: 0.32 },
  air: { float: 0.035 },
  land: { drop: 0.07 },
  round: { time: 0.2, tilt: 0.14, drop: 0.022 },
  lag: { pitch: 0.6 },
  mantle: { drop: 0.3, reach: 0.14 },
  lunge: 0.22,
} as const;

export const FEEL_RECOIL_CLIMB: readonly number[] = [0, 0, 0.4, 0.8, 1, 0.6, -0.4, -1, -0.8, 0.3, 1, -0.6];

export interface Handling {
  model: FeelModel;
  axes: Record<FeelAxis, FeelModel>;
  weight: number;
  kick: number;
  move: MoveFeel;
  camera: CameraFeel;
  weapons: WeaponFeel;
  impact: ImpactFeel;
}

const pick = (list: readonly number[], t: number | undefined): number => list[Math.max(1, Math.min(5, Math.round(t ?? 3))) - 1]!;

export const isOpenFeelModel = (m: string | undefined): m is FeelModel => m !== undefined && Object.hasOwn(FEEL_MODELS, m);

export function resolveFeel(feel: FeelSpec): Handling {
  const model = isOpenFeelModel(feel.model) ? feel.model : "steady";
  const axes: Record<FeelAxis, FeelModel> = {
    move: isOpenFeelModel(feel.move) ? feel.move : model,
    camera: isOpenFeelModel(feel.camera) ? feel.camera : model,
    weapons: isOpenFeelModel(feel.weapons) ? feel.weapons : model,
    impact: isOpenFeelModel(feel.impact) ? feel.impact : model,
  };
  const w = pick(FEEL_TIERS.weight, feel.weight);
  const k = pick(FEEL_TIERS.kick, feel.kick);
  const m = FEEL_MOVE[axes.move];
  const c = FEEL_CAMERA[axes.camera];
  const g = FEEL_WEAPONS[axes.weapons];
  const i = FEEL_IMPACT[axes.impact];
  return {
    model,
    axes,
    weight: w,
    kick: k,
    move: {
      ...m,
      accel: m.accel * w,
      stop: m.stop * w,
      turn: m.turn * w,
      sprint: { ...m.sprint, ramp: m.sprint.ramp * w },
      jump: m.jump ? { ...m.jump, land: m.jump.land * w } : null,
      mantle: m.mantle ? { ...m.mantle, time: m.mantle.time * w } : null,
    },
    camera: {
      ...c,
      bob: { ...c.bob, amp: c.bob.amp * w },
      land: { ...c.land, dip: c.land.dip * w },
      kick: { ...c.kick, pitch: c.kick.pitch * k, roll: c.kick.roll * k, back: c.kick.back * k },
    },
    weapons: {
      ...g,
      bloom: { ...g.bloom, shot: g.bloom.shot * k },
      recoil: { ...g.recoil, kick: g.recoil.kick * k, rise: g.recoil.rise * k },
    },
    impact: { ...i, shake: i.shake * k },
  };
}

export interface FeelHost {
  open?: unknown;
  feel?: FeelSpec | undefined;
}

export function handlingOf(spec: FeelHost): Handling | null {
  return spec.open && spec.feel && isOpenFeelModel(spec.feel.model) ? resolveFeel(spec.feel) : null;
}

const row = (spec: FeelHost): MoveFeel | null => {
  const f = spec.open ? spec.feel : undefined;
  if (!f || !isOpenFeelModel(f.model)) return null;
  return FEEL_MOVE[isOpenFeelModel(f.move) ? f.move : f.model];
};

export function topWalkSpeed(spec: FeelHost & { player: { speed: number } }): number {
  const base = pick(TOP.moveSpeed, spec.player.speed);
  const m = row(spec);
  return m ? base * m.speed : base;
}

export function topSprintMul(spec: FeelHost): number {
  const m = row(spec);
  return m ? m.sprint.mul : TOP.sprintMul;
}

export type FeelStance = "stand" | "crouch" | "slide" | "air" | "mantle";

export interface FeelView {
  stance: FeelStance;
  sprint: boolean;
  aim: number;
  bloom: number;
  kick: number;
  rise: number;
  draw: number;
  z: number;
  land: number;
}

export type FeelFx = "crouch" | "stand" | "slide" | "slide_end" | "mantle" | "hard_land" | "aim" | "unaim" | "holster" | "draw" | "round" | "kick";
