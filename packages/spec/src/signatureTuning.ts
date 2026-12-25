import type { PowerId, PowerLimit, PowerUse, Signature, SignatureTwist } from "./signature";

type Five = readonly [number, number, number, number, number];
const five = (t: Five, tier: number): number => t[Math.max(1, Math.min(5, Math.round(tier))) - 1]!;

export const POWER_LIMIT_TUNING = {
  cooldown: { wait: [2.2, 1.8, 1.4, 1.1, 0.8] as Five },
  meter: { seconds: [4.5, 5.5, 6.5, 8, 10] as Five, refill: 2.6, restart: 0.35 },
  charges: { n: [4, 5, 6, 7, 8] as Five, again: 5 },
  faster: { wait: 1.35, seconds: 0.75, charges: -1, beat: 0.75 },
} as const;

export const POWER_BEAT = { every: [2, 2.2, 2.4, 2.7, 3] as Five, warn: 0.5 } as const;

export const POWER_PRICE_TUNING = {
  health: { share: 0.04, floor: 0.2 },
  noise: { radius: 14, seconds: 4 },
  dark: { step: 0.16, least: 0.3 },
} as const;

export const GRAVITY_TUNING = { ceiling: 16, turn: 0.18, foeRange: 18 } as const;
export const TIME_TUNING = { seconds: [3, 3.6, 4.4, 5.4, 6.6] as Five, stepW: 1.5, stepH: 0.5 } as const;
export const RECALL_TUNING = { seconds: [3, 3.4, 3.8, 4.4, 5] as Five, pace: 5.5, every: 3, still: 0.02 } as const;
export const trailTiles = (seconds: number): number => seconds * RECALL_TUNING.pace;
export const SWAP_TUNING = { nudge: 0.55 } as const;
export const SIZE_TUNING = {
  small: { w: 0.5, h: 0.8, topW: 0.4, topH: 0.36, damage: 0.55, taken: 1.25, sight: 0.55 },
  full: { damage: [1, 1.05, 1.1, 1.2, 1.3] as Five },
} as const;
export const SWITCH_REST = 0.12;

export const SITE_TUNING = { goalReach: 0.9, goalAcross: 2.4, trapped: 3.5, stuckHint: 25, blockedMargin: 1.5, warn: 0.6 } as const;
export const DUEL_TUNING = { hp: [4, 5, 5, 6, 7] as Five, rounds: 4, open: 2.2, rest: 1.4, arm: 2, walk: 6, speed: [2.2, 2.5, 2.9, 3.3, 3.7] as Five, faster: 0.15 } as const;
export const ESCAPE_TUNING = { grace: 2.5, gap: 6, slack: 1.9, wait: 2, shake: 0.12 } as const;

const USES: Record<PowerId, readonly PowerUse[]> = {
  gravity_flip: ["tap", "hold"],
  time_stop: ["tap", "hold"],
  recall: ["tap"],
  world_swap: ["tap", "hold", "land", "beat"],
  size_shift: ["tap", "hold", "land", "beat"],
  pour: ["tap", "hold"],
};

const LIMITS: Record<PowerUse, readonly PowerLimit[]> = {
  tap: ["free", "cooldown", "meter", "charges"],
  hold: ["free", "meter"],
  land: ["free"],
  strike: ["free", "cooldown"],
  beat: ["free"],
};

const NO_METER: readonly PowerId[] = ["recall", "pour"];

const TWISTS: Record<PowerId, readonly SignatureTwist[]> = {
  gravity_flip: ["borrowed", "faster"],
  time_stop: ["borrowed", "faster", "foes_have_it"],
  recall: ["borrowed", "faster"],
  world_swap: ["borrowed", "faster", "reversed"],
  size_shift: ["borrowed", "faster", "reversed"],
  pour: ["borrowed", "faster", "foes_have_it"],
};

export const usesFor = (power: PowerId): readonly PowerUse[] => USES[power];
export const limitsFor = (power: PowerId, use: PowerUse): readonly PowerLimit[] =>
  LIMITS[use].filter((l) => l !== "meter" || !NO_METER.includes(power));
export const twistsFor = (power: PowerId): readonly SignatureTwist[] => TWISTS[power];

export interface PowerNumbers {
  wait: number;
  meter: number;
  refill: number;
  charges: number;
  beat: number;
  seconds: number;
}

export function powerNumbers(s: Pick<Signature, "strength">, power: PowerId, faster = false): PowerNumbers {
  const L = POWER_LIMIT_TUNING;
  const f = L.faster;
  const span = power === "recall" ? RECALL_TUNING.seconds : TIME_TUNING.seconds;
  return {
    wait: five(L.cooldown.wait, s.strength) * (faster ? f.wait : 1),
    meter: five(L.meter.seconds, s.strength) * (faster ? f.seconds : 1),
    refill: L.meter.refill,
    charges: five(L.charges.n, s.strength) + (faster ? f.charges : 0),
    beat: five(POWER_BEAT.every, s.strength) * (faster ? f.beat : 1),
    seconds: five(span, s.strength) * (faster && power !== "recall" ? f.seconds : 1),
  };
}

export const twistIn = (s: Pick<Signature, "twists">, region: string): SignatureTwist | "" =>
  s.twists.find((t) => t.region === region)?.twist ?? "";
