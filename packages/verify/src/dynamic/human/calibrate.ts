/**
 * Calibration from real play (stream G, deliverable 8): the researched profiles nudged toward what
 * people really did, from the file the telemetry export writes (`PlayCalibration` in @gen/spec).
 *
 * Pure functions only: the caller reads and parses the file (verify makes no filesystem assumption,
 * so it runs the same in the Lambda, in Node and in tests). With no file, or nothing usable in it,
 * `calibrate` returns the very profile it was given.
 *
 * Rules. An entry with fewer than HUMAN_CALIBRATION.minSamples samples (`n`) is ignored. Each rule
 * gives a factor; a parameter's factors are multiplied and the product is clamped to
 * [1 / maxShift, maxShift], so no value moves further than that from the profile passed in (pass the
 * researched one, `HUMAN[id]`). Every rule is monotonic: people slower or worse than the profile make
 * the profile slower or worse, and the other way round.
 *
 * | file entry                      | measures                                     | parameters it moves                     | factor                   |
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
import { HUMAN_CALIBRATION, HUMAN_FALLS_PER_10MIN, HUMAN_PASS, PACE_KINDS, type Difficulty, type HumanProfile, type PaceKind, type PlayCalibration } from "@gen/spec";

const DIFFICULTIES: readonly Difficulty[] = ["relaxed", "standard", "tough"];
type Factors = Partial<Record<keyof HumanProfile | "notice0" | "dodge0", number>>;

const num = (x: unknown): x is number => typeof x === "number" && Number.isFinite(x);
const obj = (x: unknown): x is Record<string, unknown> => typeof x === "object" && x !== null && !Array.isArray(x);
const enough = (e: { n: number } | undefined): boolean => !!e && num(e.n) && e.n >= HUMAN_CALIBRATION.minSamples;
const clampShift = (f: number): number => Math.min(HUMAN_CALIBRATION.maxShift, Math.max(1 / HUMAN_CALIBRATION.maxShift, f));

/** People's time over the profile's for one kind of step: 1 when the file has no usable entry. Clamped. */
export function paceFactor(cal: PlayCalibration | undefined, kind: PaceKind): number {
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

/** The profile adjusted by real play for a game of this difficulty. Without calibration: the same object. */
export function calibrate(profile: HumanProfile, difficulty: Difficulty, cal?: PlayCalibration): HumanProfile {
  if (!cal) return profile;
  const f: Factors = {};
  const mul = (k: keyof Factors, x: number) => {
    if (num(x) && x > 0 && x !== 1) f[k] = (f[k] ?? 1) * x;
  };

  // Pace: the time-like parameters each kind of step speaks about.
  const go = paceFactor(cal, "go");
  mul("detour", go);
  const talk = paceFactor(cal, "talk");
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

/**
 * The calibration file, checked. Returns undefined for anything that is not a version 1 calibration
 * (never throws). Inside a valid file, an entry of the wrong shape or an unknown key is dropped and
 * the rest is kept.
 */
export function loadCalibration(json: unknown): PlayCalibration | undefined {
  if (!obj(json) || json.version !== 1 || !num(json.sessions) || json.sessions < 0) return undefined;
  for (const k of ["pace", "bosses", "falls"] as const) if (json[k] !== undefined && !obj(json[k])) return undefined;
  const pace: PlayCalibration["pace"] = {};
  const bosses: PlayCalibration["bosses"] = {};
  const falls: PlayCalibration["falls"] = {};
  const count = (n: unknown): n is number => num(n) && n >= 0;
  for (const [k, v] of Object.entries((json.pace ?? {}) as Record<string, unknown>)) {
    if (!(PACE_KINDS as readonly string[]).includes(k) || !obj(v) || !num(v.ratio) || v.ratio <= 0 || !count(v.n)) continue;
    pace[k as PaceKind] = { ratio: v.ratio, n: v.n };
  }
  for (const [k, v] of Object.entries((json.bosses ?? {}) as Record<string, unknown>)) {
    if (!(DIFFICULTIES as readonly string[]).includes(k) || !obj(v) || !count(v.n) || !count(v.quit)) continue;
    if (!Array.isArray(v.wonByAttempt) || !v.wonByAttempt.every(count)) continue;
    bosses[k as Difficulty] = { wonByAttempt: [...(v.wonByAttempt as number[])], quit: v.quit, n: v.n };
  }
  for (const [k, v] of Object.entries((json.falls ?? {}) as Record<string, unknown>)) {
    if (!(DIFFICULTIES as readonly string[]).includes(k) || !obj(v) || !count(v.per10min) || !count(v.n)) continue;
    falls[k as Difficulty] = { per10min: v.per10min, n: v.n };
  }
  return { version: 1, sessions: json.sessions, pace, bosses, falls };
}
