import { HUMAN_CALIBRATION, HUMAN_FALLS_PER_10MIN, HUMAN_PASS, PACE_KINDS, type Calibration, type Difficulty, type HumanProfile, type PaceKind } from "@gen/spec";

type Entry<T> = Partial<Record<string, T>>;
export interface CalibrationBlocks {
  pace?: Entry<{ ratio: number; n: number }>;
  paceByDifficulty?: Partial<Record<Difficulty, Entry<{ ratio: number; n: number }>>>;
  bossesByDifficulty?: Partial<Record<Difficulty, { wonByAttempt: number[]; quit: number; n: number }>>;
  fallsByDifficulty?: Partial<Record<Difficulty, { per10min: number; n: number }>>;
}
export type PlayCalibrationFile = Calibration | CalibrationBlocks;

export interface PlayStats {
  version: 1;
  sessions: number;
  pace: Partial<Record<PaceKind, { ratio: number; n: number }>>;
  bosses: Partial<Record<Difficulty, { wonByAttempt: number[]; quit: number; n: number }>>;
  falls: Partial<Record<Difficulty, { per10min: number; n: number }>>;
}

const DIFFICULTIES: readonly Difficulty[] = ["relaxed", "standard", "tough"];
type Factors = Partial<Record<keyof HumanProfile | "notice0" | "dodge0", number>>;

const num = (x: unknown): x is number => typeof x === "number" && Number.isFinite(x);
const obj = (x: unknown): x is Record<string, unknown> => typeof x === "object" && x !== null && !Array.isArray(x);
const enough = (e: { n: number } | undefined): boolean => !!e && num(e.n) && e.n >= HUMAN_CALIBRATION.minSamples;
const clampShift = (f: number): number => Math.min(HUMAN_CALIBRATION.maxShift, Math.max(1 / HUMAN_CALIBRATION.maxShift, f));

export function paceFactor(cal: PlayCalibrationFile | undefined, kind: PaceKind, difficulty: Difficulty = "standard"): number {
  return statsPaceFactor(cal && fromTelemetry(cal, difficulty), kind);
}

export function statsPaceFactor(cal: PlayStats | undefined, kind: PaceKind): number {
  const e = cal?.pace?.[kind];
  return enough(e) && num(e!.ratio) && e!.ratio > 0 ? clampShift(e!.ratio) : 1;
}

export function meanTries(e: { wonByAttempt: number[]; quit: number }, patience: number): number | undefined {
  let w = 0;
  let sum = 0;
  e.wonByAttempt.forEach((share, i) => {
    if (!num(share) || share <= 0) return;
    w += share;
    sum += share * (i + 1);
  });
  if (num(e.quit) && e.quit > 0) {
    w += e.quit;
    sum += e.quit * (patience + 1);
  }
  return w > 0 ? sum / w : undefined;
}

export function calibrate(profile: HumanProfile, difficulty: Difficulty, cal?: PlayCalibrationFile): HumanProfile {
  return applyCalibration(profile, difficulty, cal && fromTelemetry(cal, difficulty));
}

export function applyCalibration(profile: HumanProfile, difficulty: Difficulty, cal?: PlayStats): HumanProfile {
  if (!cal) return profile;
  const f: Factors = {};
  const mul = (k: keyof Factors, x: number) => {
    if (num(x) && x > 0 && x !== 1) f[k] = (f[k] ?? 1) * x;
  };

  const go = statsPaceFactor(cal, "go");
  mul("detour", go);
  const talk = statsPaceFactor(cal, "talk");
  mul("readWordsPerSecond", 1 / talk);
  mul("readOrient", talk);
  let logSum = 0;
  let nSum = 0;
  for (const k of ["boss", "defeat"] as const) {
    const e = cal.pace?.[k];
    if (!enough(e) || !num(e!.ratio) || e!.ratio <= 0) continue;
    logSum += Math.log(clampShift(e!.ratio)) * e!.n;
    nSum += e!.n;
  }
  if (nSum > 0) {
    const fight = Math.sqrt(Math.exp(logSum / nSum));
    mul("pressGap", fight);
    mul("reaction", fight);
  }

  const b = cal.bosses?.[difficulty];
  if (enough(b) && Array.isArray(b!.wonByAttempt)) {
    const t = meanTries(b!, profile.bossTries);
    const [lo, hi] = HUMAN_PASS[difficulty].tries;
    if (t !== undefined) {
      const s = Math.sqrt(t / ((lo + hi) / 2));
      mul("learnExposures", s);
      mul("notice0", 1 / s);
      mul("dodge0", 1 / s);
    }
  }

  const fl = cal.falls?.[difficulty];
  if (enough(fl) && num(fl!.per10min) && fl!.per10min >= 0) {
    const s = Math.sqrt(Math.max(1e-6, fl!.per10min / HUMAN_FALLS_PER_10MIN[difficulty]));
    mul("timingSd", s);
    mul("lapsePerMinute", s);
  }

  if (!Object.keys(f).length) return profile;
  const out: HumanProfile = { ...profile };
  const scaled = (k: keyof Factors, v: number) => v * clampShift(f[k] ?? 1);
  for (const k of ["detour", "readWordsPerSecond", "readOrient", "pressGap", "reaction", "learnExposures", "timingSd", "lapsePerMinute"] as const) {
    if (f[k] !== undefined) out[k] = scaled(k, profile[k]);
  }
  if (f.detour !== undefined) out.detour = Math.max(1, out.detour);
  if (f.notice0 !== undefined) out.notice = [Math.min(profile.notice[1], 1, scaled("notice0", profile.notice[0])), profile.notice[1]];
  if (f.dodge0 !== undefined) out.dodgeSkill = [Math.min(profile.dodgeSkill[1], 1, scaled("dodge0", profile.dodgeSkill[0])), profile.dodgeSkill[1]];
  return out;
}

export function fromTelemetry(cal: PlayCalibrationFile | unknown, difficulty: Difficulty): PlayStats | undefined {
  if (!obj(cal)) return undefined;
  const count = (n: unknown): n is number => num(n) && n >= 0;
  const blocks = cal as Record<string, unknown>;
  const pick = (k: string): Record<string, unknown> | undefined => (obj(blocks[k]) ? (blocks[k] as Record<string, unknown>) : undefined);

  const pace: PlayStats["pace"] = {};
  const byDiff = pick("paceByDifficulty")?.[difficulty];
  const paceBlock = obj(byDiff) && Object.keys(byDiff).length ? byDiff : pick("pace");
  for (const [k, v] of Object.entries(paceBlock ?? {})) {
    if (!(PACE_KINDS as readonly string[]).includes(k) || !obj(v) || !num(v.ratio) || v.ratio <= 0 || !count(v.n) || v.n <= 0) continue;
    pace[k as PaceKind] = { ratio: v.ratio, n: v.n };
  }

  const bosses: PlayStats["bosses"] = {};
  const falls: PlayStats["falls"] = {};
  for (const d of DIFFICULTIES) {
    const b = pick("bossesByDifficulty")?.[d];
    if (obj(b) && Array.isArray(b.wonByAttempt) && b.wonByAttempt.every(count) && count(b.quit) && count(b.n) && b.n > 0) {
      bosses[d] = { wonByAttempt: [...(b.wonByAttempt as number[])], quit: b.quit, n: b.n };
    }
    const f = pick("fallsByDifficulty")?.[d];
    if (obj(f) && count(f.per10min) && count(f.n) && f.n > 0) falls[d] = { per10min: f.per10min, n: f.n };
  }

  if (!Object.keys(pace).length && !Object.keys(bosses).length && !Object.keys(falls).length) return undefined;
  return { version: 1, sessions: count(blocks.sessions) ? blocks.sessions : 0, pace, bosses, falls };
}

export function hasPlayData(cal: PlayCalibrationFile | unknown): boolean {
  return DIFFICULTIES.some((d) => fromTelemetry(cal, d) !== undefined);
}

export function calibrationShift(before: HumanProfile, after: HumanProfile): Record<string, number> {
  const out: Record<string, number> = {};
  if (before === after) return out;
  for (const k of Object.keys(before) as (keyof HumanProfile)[]) {
    const a = before[k];
    const b = after[k];
    if (typeof a === "number" && typeof b === "number") {
      if (a !== b && a !== 0) out[k] = b / a;
    } else if (Array.isArray(a) && Array.isArray(b)) {
      a.forEach((x: number, i: number) => {
        if (x !== b[i] && x !== 0) out[`${k}[${i}]`] = (b[i] as number) / x;
      });
    }
  }
  return out;
}

export function calibrationNote(before: HumanProfile, after: HumanProfile, cal?: PlayCalibrationFile): string | undefined {
  const parts = Object.entries(calibrationShift(before, after)).map(([k, f]) => `${k} x${Math.round(f * 100) / 100}`);
  if (!parts.length) return undefined;
  const sessions = obj(cal) ? (cal as Record<string, unknown>).sessions : undefined;
  const n = num(sessions) && sessions > 0 ? ` (${sessions} play sessions)` : "";
  return `The ${after.id} profile was adjusted to how people really play${n}: ${parts.join(", ")}.`;
}
