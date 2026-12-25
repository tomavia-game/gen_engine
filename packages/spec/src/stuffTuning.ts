import type { SubstanceId } from "./signature";
import { Stuff } from "./signature";

export const STUFF = {
  step: 0.1,
  full: 8,
  maxWet: 420,
  maxSmoke: 900,
  maxWave: 220,
  pourCap: 720,

  fireHurt: 1,
  fireEnemy: 0.55,
  fireAgain: 0.8,
  chargeHurt: 0.7,
  chargeEnemy: 0.45,
  chargeStun: 1.5,
  chargeWarn: 5,
  chargeLive: 5,
  chargeSpeed: 3,
  crush: 2.2,
  creak: 5,
  pinned: 10,
  oilSpread: 10,

  heatMelt: 4,
  heatMetal: 8,
  metalCool: 60,
  wetTime: 60,
  dryTime: 90,
  iceTime: 110,
  freezeRun: 4,
  freezeReach: 6,
  relight: 80,

  steam: 90,
  smokeHide: 60,
  smokeRay: 150,
  smokeFade: 1,

  iceGrip: 0.3,
  oilGrip: 0.06,
  wadeSlow: 0.78,
  tripEvery: 1.1,
  tripTime: 0.55,

  eyeRange: 15,
  eyeBlink: 3,

  resetIdle: 60,
  resetNear: 2.5,
  eventsPerStep: 6,
} as const;

export interface Burning {
  warn: number;
  catchAt: number;
  fuel: number;
  smoke: number;
}

export const BURN: Partial<Record<number, Burning>> = {
  [Stuff.Brush]: { warn: 6, catchAt: 4, fuel: 14, smoke: 12 },
  [Stuff.Timber]: { warn: 9, catchAt: 10, fuel: 34, smoke: 9 },
  [Stuff.Prop]: { warn: 8, catchAt: 9, fuel: 26, smoke: 9 },
  [Stuff.Oil]: { warn: 4, catchAt: 1, fuel: 16, smoke: 5 },
};

export interface PourFeel {
  speed: number;
  range: number;
  splash: number;
  amount: number;
  trail: boolean;
  element: string;
  damage: number;
}

export const POUR: Record<SubstanceId, PourFeel> = {
  fire: { speed: 15, range: 8.5, splash: 0.9, amount: 0, trail: false, element: "fire", damage: 0.4 },
  water: { speed: 14, range: 7.5, splash: 1.3, amount: 26, trail: false, element: "none", damage: 0 },
  cold: { speed: 15, range: 8, splash: 1.3, amount: 0, trail: true, element: "ice", damage: 0.25 },
  charge: { speed: 20, range: 9, splash: 1, amount: 0, trail: false, element: "electric", damage: 0.35 },
  smoke: { speed: 12, range: 7, splash: 2.4, amount: 200, trail: false, element: "none", damage: 0 },
  oil: { speed: 13, range: 7.5, splash: 1.2, amount: 2, trail: true, element: "none", damage: 0 },
};

export const POUR_HAND = { assist: 0.62, streamEvery: 0.14, streamShare: 0.4 } as const;
export const POUR_FOE = { oneIn: 2, every: 4.2, tell: 0.8, near: 2.2, far: 7.5, damage: 0.6 } as const;

export const POUR_STRENGTH: Record<1 | 2 | 3 | 4 | 5, number> = { 1: 0.75, 2: 0.88, 3: 1, 4: 1.15, 5: 1.3 };
