/**
 * Calibration from real play (stream G, deliverable 8): the researched profiles nudged toward what
 * people really did, from stream H's `telemetry/calibration.json` (`Calibration` in @gen/spec telemetry.ts).
 *
 * Pure functions only: the caller reads and parses the file (verify makes no filesystem assumption, so it
 * runs the same in the Lambda, in Node and in tests; the pipeline gets the file from its host). With no
 * file, the empty file, or nothing usable in it, `calibrate` returns the very profile it was given.
 *
 * Two steps. `fromTelemetry` turns H's file into `PlayStats`, the few numbers the rules use (internal to
 * verify); `applyCalibration` applies the rules.
 *
 * From H's file only its simple blocks are read (`CalibrationBlocks` below; H fills them only above its own
 * sample floors and leaves the detailed rows for people to read):
 * - pace: `paceByDifficulty[difficulty]` when it has an entry for the game's difficulty, else `pace`. Each
 *   ratio is people's time over the time of the profile that PROVED that game (H takes the profile's side
 *   from `GameBundle.human`; a game without it gives no ratio), so it is used as it is: 1 means the profile
 *   is right.
 * - bosses: `bossesByDifficulty[difficulty]`: shares of fights won AT attempt 1..8 (not cumulative), the share
 *   never won, the fights.
 * - falls: `fallsByDifficulty[difficulty]`: falls outside boss fights per ten minutes, and sessions.
 *
 * Rules. An entry with fewer than HUMAN_CALIBRATION.minSamples samples (`n`) is ignored. Each rule
 * gives a factor; a parameter's factors are multiplied and the product is clamped to
 * [1 / maxShift, maxShift], so no value moves further than that from the profile passed in (pass the
 * researched one, `HUMAN[id]`). Every rule is monotonic: people slower or worse than the profile make
 * the profile slower or worse, and the other way round.
 *
 * | stats entry                     | measures                                     | parameters it moves                     | factor                   |
 * |---------------------------------|----------------------------------------------|-----------------------------------------|--------------------------|
 * | `pace.go.ratio` r               | people's time to travel to a place / profile's | `detour` (never under 1)               | x r                      |
 * | `pace.talk.ratio` r             | time on a conversation or instruction        | `readWordsPerSecond`, `readOrient`      | / r, x r                 |
 * | `pace.boss`, `pace.defeat` r    | time to win a fight (boss, other foes)       | `pressGap`, `reaction`                  | x sqrt(r) (modest)       |
 * | `bosses[difficulty]`            | tries people took to beat a boss: mean T     | `learnExposures`; first-sight `notice`  | x sqrt(T / T0); / sqrt(T / T0) |
 * |                                 | against T0, the middle of HUMAN_PASS.tries   | and `dodgeSkill` (never above learned)  |                          |
 * | `falls[difficulty].per10min` f  | falls outside boss fights per ten minutes    | `timingSd`, `lapsePerMinute`            | x sqrt(f / HUMAN_FALLS_PER_10MIN) |
 * | `pace.use/collect/drive/craft/build` | time on those steps                     | none of the profile's; `paceFactor` hands them to the pace check | |
 *
 * `boss` and `defeat` are combined into one fight ratio (geometric mean weighted by `n`). In `bosses`,
 * an abandoned fight counts as the profile's patience plus one try (as `HumanBossResult.tries` does).
 */
import { HUMAN_CALIBRATION, HUMAN_FALLS_PER_10MIN, HUMAN_PASS, PACE_KINDS, type Calibration, type Difficulty, type HumanProfile, type PaceKind } from "@gen/spec";

type Entry<T> = Partial<Record<string, T>>;
/**
 * The blocks of H's `Calibration` this reader uses, as a structural type: they are optional here so that
 * the reader compiles against a `Calibration` with or without them (they arrive with H's branch).
 */
export interface CalibrationBlocks {
  pace?: Entry<{ ratio: number; n: number }>;
  paceByDifficulty?: Partial<Record<Difficulty, Entry<{ ratio: number; n: number }>>>;
  bossesByDifficulty?: Partial<Record<Difficulty, { wonByAttempt: number[]; quit: number; n: number }>>;
  fallsByDifficulty?: Partial<Record<Difficulty, { per10min: number; n: number }>>;
}
/** What `calibrate` accepts: H's file as parsed by `parseCalibration`. */
export type PlayCalibrationFile = Calibration | CalibrationBlocks;

/** What the rules read: people against the proving profile per kind of step, boss tries and falls per difficulty. */
export interface PlayStats {
  version: 1;
  /** Play sessions behind the file. */
  sessions: number;
  /** People's median time for a step of this kind over the proving profile's time for the same step. */
  pace: Partial<Record<PaceKind, { ratio: number; n: number }>>;
  /** Boss fights by the game's difficulty: the share won AT attempt 1, 2, 3..., the share never won, the fights counted. */
  bosses: Partial<Record<Difficulty, { wonByAttempt: number[]; quit: number; n: number }>>;
  /** Falls outside boss fights per ten minutes of play. */
  falls: Partial<Record<Difficulty, { per10min: number; n: number }>>;
}

const DIFFICULTIES: readonly Difficulty[] = ["relaxed", "standard", "tough"];
type Factors = Partial<Record<keyof HumanProfile | "notice0" | "dodge0", number>>;

const num = (x: unknown): x is number => typeof x === "number" && Number.isFinite(x);
const obj = (x: unknown): x is Record<string, unknown> => typeof x === "object" && x !== null && !Array.isArray(x);
const enough = (e: { n: number } | undefined): boolean => !!e && num(e.n) && e.n >= HUMAN_CALIBRATION.minSamples;
const clampShift = (f: number): number => Math.min(HUMAN_CALIBRATION.maxShift, Math.max(1 / HUMAN_CALIBRATION.maxShift, f));

/** People's time over the profile's for one kind of step: 1 when the file has no usable entry. Clamped. */
export function paceFactor(cal: PlayCalibrationFile | undefined, kind: PaceKind, difficulty: Difficulty = "standard"): number {
  return statsPaceFactor(cal && fromTelemetry(cal, difficulty), kind);
}

/** `paceFactor` on the derived numbers. */
export function statsPaceFactor(cal: PlayStats | undefined, kind: PaceKind): number {
  const e = cal?.pace?.[kind];
  return enough(e) && num(e!.ratio) && e!.ratio > 0 ? clampShift(e!.ratio) : 1;
}

/** Mean tries people took over a boss, from the shares won at each attempt and the share abandoned. */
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

/** The profile adjusted by real play (H's file) for a game of this difficulty. Without usable data: the same object. */
export function calibrate(profile: HumanProfile, difficulty: Difficulty, cal?: PlayCalibrationFile): HumanProfile {
  return applyCalibration(profile, difficulty, cal && fromTelemetry(cal, difficulty));
}

/** The rules, on the derived numbers. Without them, or nothing that moves: the same object. */
export function applyCalibration(profile: HumanProfile, difficulty: Difficulty, cal?: PlayStats): HumanProfile {
  if (!cal) return profile;
  const f: Factors = {};
  const mul = (k: keyof Factors, x: number) => {
    if (num(x) && x > 0 && x !== 1) f[k] = (f[k] ?? 1) * x;
  };

  // Pace: the time-like parameters each kind of step speaks about.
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

  // Bosses: people who need more tries than the profile is balanced to make the profile learn slower.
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

  // Falls: people who fall more than the profile is balanced to make its hands less steady.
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
  // A first sight is never better than knowing the warning, and no chance passes 1.
  if (f.notice0 !== undefined) out.notice = [Math.min(profile.notice[1], 1, scaled("notice0", profile.notice[0])), profile.notice[1]];
  if (f.dodge0 !== undefined) out.dodgeSkill = [Math.min(profile.dodgeSkill[1], 1, scaled("dodge0", profile.dodgeSkill[0])), profile.dodgeSkill[1]];
  return out;
}

/* ------------------------------------------------------------ H's file to the rules' numbers */

/**
 * The blocks of stream H's file the rules read, for a game of this difficulty (see the header). Undefined for
 * the empty file, for anything malformed (never throws) and when no entry is usable, so that `calibrate`
 * then returns the very profile it was given. Malformed entries are dropped one by one.
 */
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

/** True when the file has any entry the reader can use (for some difficulty). */
export function hasPlayData(cal: PlayCalibrationFile | unknown): boolean {
  return DIFFICULTIES.some((d) => fromTelemetry(cal, d) !== undefined);
}

/* ------------------------------------------------------------ what moved */

/** Factor by which each parameter moved (after / before), only those that moved; `notice[0]` for a pair's first value. */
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

/** One line for the `human.calibrated` issue, or undefined when nothing moved. */
export function calibrationNote(before: HumanProfile, after: HumanProfile, cal?: PlayCalibrationFile): string | undefined {
  const parts = Object.entries(calibrationShift(before, after)).map(([k, f]) => `${k} x${Math.round(f * 100) / 100}`);
  if (!parts.length) return undefined;
  const sessions = obj(cal) ? (cal as Record<string, unknown>).sessions : undefined;
  const n = num(sessions) && sessions > 0 ? ` (${sessions} play sessions)` : "";
  return `The ${after.id} profile was adjusted to how people really play${n}: ${parts.join(", ")}.`;
}
