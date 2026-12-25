import type { SubstanceId } from "./signature";
import type { BiomeId } from "./vocab";
import { Stuff } from "./signature";

export const STUFF = {
  step: 0.1,
  full: 8,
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

export const POUR_HAND = { settles: 8, assist: 0.62, streamEvery: 0.14, streamShare: 0.4 } as const;
export const POUR_FOE = { every: 4.2, tell: 0.8, near: 2.2, far: 7.5, damage: 0.6 } as const;

export const POUR_STRENGTH: Record<1 | 2 | 3 | 4 | 5, number> = { 1: 0.75, 2: 0.88, 3: 1, 4: 1.15, 5: 1.3 };

export const STUFF_DRESS = { most: 14, topEvery: 170, sideEvery: 24, platforms: 0.6, ponds: 6, arrivals: 6 } as const;

type Dressing = readonly [kind: number, weight: number];

const { Brush, Timber, Oil, Water, Metal } = Stuff;
const GREEN: readonly Dressing[] = [[Brush, 5], [Timber, 1], [Water, 2]];
const WET: readonly Dressing[] = [[Water, 5], [Brush, 2], [Metal, 1], [Oil, 1]];
const STEEL: readonly Dressing[] = [[Metal, 5], [Oil, 2], [Water, 2]];
const STONE: readonly Dressing[] = [[Brush, 2], [Timber, 2], [Oil, 1], [Water, 1], [Metal, 1]];
const ROCK: readonly Dressing[] = [[Water, 3], [Metal, 2], [Brush, 1]];

const DRESS: Record<BiomeId, readonly Dressing[]> = {
  forest: GREEN, meadow: GREEN, autumn_woods: GREEN, jungle: GREEN, farm: GREEN, village: GREEN, suburbs: GREEN, haunted: GREEN, sky_islands: GREEN, alien: GREEN, candyland: GREEN,
  swamp: WET, beach: WET, sewer: WET, underwater: WET, harbor: WET,
  factory: STEEL, lab: STEEL, space_station: STEEL, downtown: STEEL, city: STEEL,
  library: STONE, castle: STONE, dungeon: STONE, crypt: STONE, temple: STONE, ruins: STONE, desert: STONE,
  snow: ROCK, mountain: ROCK, cave: ROCK, crystal_cave: ROCK, volcano: [[Metal, 3], [Oil, 3], [Brush, 1]],
};

const ANSWERS: Record<SubstanceId, Partial<Record<number, number>>> = {
  fire: { [Brush]: 3, [Timber]: 3, [Oil]: 2, [Metal]: 0.2, [Water]: 0.6 },
  water: { [Metal]: 1, [Oil]: 1, [Water]: 0.4 },
  cold: { [Water]: 5, [Metal]: 0.2, [Oil]: 0.4 },
  charge: { [Metal]: 4, [Water]: 3, [Oil]: 1.5 },
  smoke: {},
  oil: { [Brush]: 2, [Timber]: 1.5, [Oil]: 2 },
};

export function dressFor(biome: string, substances: readonly SubstanceId[]): Dressing[] {
  const base = DRESS[biome as BiomeId] ?? STONE;
  const own = new Map(base);
  for (const s of substances) for (const [k, n] of Object.entries(ANSWERS[s])) if (n! > 1.5 && !own.has(Number(k))) own.set(Number(k), 1);
  if (!substances.some((s) => s === "fire" || s === "oil")) own.delete(Timber);
  return [...own].map(([k, n]) => [k, n * Math.max(...substances.map((s) => ANSWERS[s][k] ?? 1))] as const);
}
