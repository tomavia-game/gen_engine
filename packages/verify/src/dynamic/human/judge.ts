/**
 * Judging and steering a boss for a human profile (stream G), used by the regional human stage (stage.ts) and the
 * open-world pass (../open/human.ts). Kept apart from stage.ts, which imports the regional playthrough and balance:
 * the open-world playtest imports this, and through stage.ts that would be an import cycle.
 */
import { HUMAN_ADDS, HUMAN_STEER, type HumanBossResult, type HumanPass, type HumanProfile, type HumanVerdict } from "@gen/spec";
import type { HumanFight } from "./fight";
import { addSplits, shareOf, type HurtSplit } from "./split";

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const r1 = (v: number) => Math.round(v * 10) / 10;
const r2 = (v: number) => Math.round(v * 100) / 100;
const median = (xs: number[]) => {
  if (!xs.length) return 0;
  const s = [...xs].sort((a, b) => a - b);
  return s.length % 2 ? s[(s.length - 1) / 2]! : (s[s.length / 2 - 1]! + s[s.length / 2]!) / 2;
};
const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);

/** The damage step for a fight that is inside its window but leans easy or hard. */
const LEAN_STEP = 1.3;

/** Attempts worth simulating: past the top of the window the fight is too hard whatever happens next. */
export const triesToMeasure = (profile: HumanProfile, pass: HumanPass) => Math.min(profile.bossTries, pass.tries[1] + 1);

/** One boss over several seeds against the difficulty's window. */
export function judgeBoss(ref: string, all: HumanFight[], pass: HumanPass, limit: number): HumanBossResult {
  // Only chains that ran to their end count: one cut by the budget did not lose, it stopped.
  const fights = all.filter((f) => !f.cut);
  if (!fights.length) return { ref, tries: 0, wonShare: 0, firstTryShare: 0, seconds: 0, hpLostPct: 0, verdict: "unproven", judged: 0 };
  const n = fights.length;
  const won = fights.filter((f) => f.won);
  const wins = won.map((f) => f.attempts[f.tries - 1]!);
  const tries = median(fights.map((f) => (f.won ? f.tries : limit + 1)));
  const wonShare = won.length / n;
  const firstTryShare = fights.filter((f) => f.attempts[0]?.won).length / n;
  const seconds = median(wins.map((a) => a.seconds));
  const hpLostPct = median(wins.map((a) => a.hpLostPct));
  const tooHard = (share: number, t: number, secs: number[]) => share < pass.winShare || t > pass.tries[1] || (secs.length > 0 && median(secs) > pass.seconds[1] * 1.5);
  let verdict: HumanVerdict = "ok";
  if (tooHard(wonShare, tries, wins.map((a) => a.seconds))) verdict = "hard";
  else if (firstTryShare === 1 && mean(wins.map((a) => a.hpLostPct)) < pass.trivialHpLost) verdict = "trivial";
  // A chain is only ever cut after a lost attempt (a win ends it), so every cut chain is a seed that had not won yet:
  // it could still have won. "Too hard" from fewer seeds than asked stands only when the complete chains are too hard
  // even if every cut seed had won at its very next try, at once (code review 5, M1); otherwise nothing is proven.
  const cut = all.filter((f) => f.cut && !f.won);
  if (verdict === "hard" && cut.length) {
    const best = cut.map((f) => f.attempts.length + 1);
    const t = median([...fights.map((f) => (f.won ? f.tries : limit + 1)), ...best]);
    if (!tooHard((won.length + cut.length) / (n + cut.length), t, [...wins.map((a) => a.seconds), ...cut.map(() => 0)])) verdict = "unproven";
  }
  if (verdict !== "hard" && cut.length) verdict = "unproven";
  const split = splitOf(fights);
  const total = split.boss + split.summons + split.arena + split.world;
  return {
    ref, tries: r1(tries), wonShare: r2(wonShare), firstTryShare: r2(firstTryShare), seconds: r1(seconds), hpLostPct: r1(hpLostPct), verdict, judged: n,
    ...(total > 0 ? { addsShare: r2(shareOf(split, "summons", "arena")) } : {}),
  };
}

/** Who dealt the damage over every attempt of these fights. */
export const splitOf = (fights: readonly HumanFight[]): HurtSplit => addSplits(fights.flatMap((f) => f.attempts.map((a) => a.hurt)));

/** How far a measurement is from right (0 when the verdict is ok and the winning attempt's length is in the window). */
function miss(b: HumanBossResult, pass: HumanPass, fights: HumanFight[]): number {
  const out = (v: number, [a, c]: readonly [number, number]) => (v < a ? (a - v) / a : v > c ? (v - c) / c : 0);
  // Among measurements that all lose, the one that leaves the boss with less health is nearer.
  const left = mean(fights.filter((f) => !f.won).map((f) => f.attempts[f.attempts.length - 1]?.bossLeftPct ?? 100)) / 100;
  if (b.verdict === "unproven") return 100;
  if (b.verdict !== "ok") return 10 + (1 - b.wonShare) * 10 + out(b.tries, pass.tries) + (b.wonShare > 0 ? out(b.seconds, pass.seconds) : 1) + left;
  // Inside the window: still off while the winning attempt's length or the share of first-try wins leans out of range.
  return out(b.seconds, pass.seconds) * 0.5 + lean(b, pass) * 0.5;
}

/** What a measurement came to, attempt by attempt: equal signatures mean the seeds played out the same. */
const signature = (fights: readonly HumanFight[]) => fights.map((f) => f.attempts.map((a) => `${a.won ? "W" : "L"}${Math.round(a.seconds * 10)}:${Math.round(a.bossLeftPct)}`).join(",")).join("|");

/** Inside the window, which way the fight leans: 1 too easy (too many seeds win at the first try), -1 too hard (too few, or the usual winning try is in the upper half of the window), 0 right. */
/** +1 when an in-window fight leans easy (too many first-try wins), -1 when it leans hard, 0 when it sits right. */
export const leanDir = (b: HumanBossResult, pass: HumanPass): number =>
  b.firstTryShare > pass.firstTry[1] ? 1 : b.firstTryShare < pass.firstTry[0] || b.tries > (pass.tries[0] + pass.tries[1]) / 2 ? -1 : 0;
const lean = (b: HumanBossResult, pass: HumanPass): number => Math.abs(leanDir(b, pass));

export interface HumanBossBalance {
  result: HumanBossResult;
  hp: number;
  damage: number;
  /** The first measurement, before any steering. */
  before: HumanBossResult;
  rounds: number;
  /** The outer wall-clock limit ran out while measuring: the result is not to be trusted and is not judged. */
  aborted?: boolean;
  /** The multiplier found for the adds (SteerOptions.adds), 1 when they were not steered. */
  adds: number;
  /** Who dealt the damage in the measurement the result rests on. */
  split: HurtSplit;
  /**
   * The result rests on a multiplier at its lowest allowed value (HUMAN_STEER, or HUMAN_ADDS.floor for steered adds),
   * or steering stopped because lowering one changed nothing: multipliers cannot ease this fight further.
   */
  floor: boolean;
  /**
   * The search for better numbers was ended by the purse of simulated fighting time (a round it could not afford, or
   * one it cut short) while the result was still off its window and above the floor: easier (or harder) numbers were
   * not tried. The result is the last complete measurement, at the multipliers the boss ships with.
   */
  purseCut?: boolean;
}

export interface SteerOptions {
  seeds: number;
  rounds: number;
  /** Simulated seconds of fighting this boss may cost (the deterministic budget). */
  purse: { seconds: number };
  /** Wall-clock safety only: far beyond what the purse allows on a healthy machine. */
  deadline: number;
  minutesPlayed: number;
  gunner?: boolean;
  /**
   * The fight has adds steering can soften (summons, arena enemies no other region uses): `measure` then takes a
   * fourth argument, the multiplier on their damage, and steering lowers it before the boss's own numbers when
   * they deal much of the damage (HUMAN_ADDS). Absent: the steering is exactly as before (open worlds).
   */
  adds?: boolean;
  /** Stop when a step that eased the fight left every attempt exactly as it was (the regional stage; the open-world pass keeps its old search). */
  stopWhenSame?: boolean;
}

/**
 * Bring one boss into the difficulty's window for its profile. Fight length follows boss health over the
 * person's hitting rate; falls follow boss damage times fight length. Each round measures the first attempts,
 * models both as proportional and takes a damped step; the best measurement wins.
 */
export function steerHumanBoss(
  ref: string, base: Record<string, number>, measure: (hp: number, dmg: number, probe?: boolean, adds?: number) => HumanFight[], pass: HumanPass, limit: number,
  o: Pick<SteerOptions, "rounds" | "deadline" | "purse" | "adds" | "stopWhenSame">,
): HumanBossBalance {
  let hp = base[`${ref}.hp`] ?? 1;
  let dmg = base[`${ref}.damage`] ?? 1;
  let adds = 1;
  const targetT = pass.seconds[0] + (pass.seconds[1] - pass.seconds[0]) * 0.3;
  // The step the measured attempts suggest: kill time against the window, then what the first attempt should cost.
  const step = (fights: HumanFight[], verdict: HumanVerdict, leaning = 0): { hpMul: number; dmgMul: number; addsMul: number } => {
    const all = fights.flatMap((f) => f.attempts);
    const ext = all.map((a) => a.seconds / Math.max(0.08, 1 - a.bossLeftPct / 100));
    const wins = all.filter((a) => a.won).map((a) => a.seconds);
    // With adds (summons that hold a shield, an arena of turrets) an attempt lost early extrapolates the shields and
    // the adds over the whole fight: the median and, inside the window, the winning attempts are the better guide.
    const T = o.adds ? (verdict === "ok" && wins.length ? median(wins) : median(ext)) : mean(ext);
    const rate = Math.max(0.05, mean(all.map((a) => a.hpLostPct / Math.max(1, a.seconds))));
    let hpMul = T < pass.seconds[0] || T > pass.seconds[1] ? clamp(targetT / T, 0.4, 2.5) : 1;
    let dmgMul = verdict === "ok" && hpMul === 1 ? 1 : clamp((pass.firstLoss / (rate * T * hpMul)) ** 0.85, 0.4, 2.5);
    // The model can disagree with the outcome (a fall caps the loss at all of the health): the verdict decides the direction.
    if (verdict === "hard") dmgMul = Math.min(dmgMul, 0.7);
    if (verdict === "trivial") dmgMul = Math.max(dmgMul, 1.3);
    // Inside the window but leaning: a smaller step in damage alone.
    if (verdict === "ok" && hpMul === 1 && leaning !== 0) dmgMul = leaning > 0 ? LEAN_STEP : 1 / LEAN_STEP;
    if (!o.adds) return { hpMul, dmgMul, addsMul: 1 };
    const shield = all.reduce((a, x) => a + (x.shieldSeconds ?? 0), 0) / Math.max(1, all.reduce((a, x) => a + x.seconds, 0));
    return splitStep(splitOf(fights), { hpMul, dmgMul }, adds, verdict, shield);
  };
  // A probe first: one attempt on one seed. A fight lost with the boss far from beaten needs no three-seed
  // measurement to be called too hard, and the full measurement of a hopeless fight is the costliest one.
  let before: HumanBossResult | undefined;
  const probe = measure(hp, dmg, true, adds);
  if (probe[0] && !probe[0].won && (probe[0].attempts[0]?.bossLeftPct ?? 0) > 30) {
    before = judgeBoss(ref, probe, pass, limit);
    const s = step(probe, "hard");
    hp = clamp(hp * s.hpMul, HUMAN_STEER.hp[0], HUMAN_STEER.hp[1]);
    dmg = clamp(dmg * s.dmgMul, HUMAN_STEER.damage[0], HUMAN_STEER.damage[1]);
    adds = clamp(adds * s.addsMul, HUMAN_ADDS.floor, 1);
  }
  let p0 = o.purse.seconds;
  let fights = measure(hp, dmg, false, adds);
  /** Simulated seconds the last full measurement cost: a round is started only when the purse still holds as much. */
  let cost = p0 - o.purse.seconds;
  let m = judgeBoss(ref, fights, pass, limit);
  before ??= m;
  // A measurement the clock cut short (attempts not made) says nothing: stop and say so.
  let aborted = performance.now() > o.deadline;
  let best = { hp, dmg, adds, m, fights, miss: miss(m, pass, fights) };
  let rounds = 0;
  // Damage levels known to be too much and too little (at the adds' current multiplier): once both are known the next try lies between them.
  let hardAt = before !== m ? (base[`${ref}.damage`] ?? 1) : Infinity;
  let stalled = false;
  let easyAt = 0;
  /** The loop ended because the purse could not pay for (or cut short) the next measurement. */
  let poor = false;
  while (rounds < o.rounds && best.miss > 0 && performance.now() < o.deadline) {
    if (o.purse.seconds <= 0 || (o.stopWhenSame && o.purse.seconds < cost)) {
      poor = true;
      break;
    }
    rounds++;
    const s = step(fights, m.verdict, leanDir(m, pass));
    if (s.hpMul === 1 && s.dmgMul === 1 && s.addsMul === 1) break;
    const prev = { hp, dmg };
    // A fight leaning hard or easy inside the window bounds the search the same way.
    if (m.verdict === "hard" || (m.verdict === "ok" && leanDir(m, pass) < 0)) hardAt = Math.min(hardAt, dmg);
    if (m.verdict === "trivial" || (m.verdict === "ok" && leanDir(m, pass) > 0)) easyAt = Math.max(easyAt, dmg);
    hp = clamp(hp * s.hpMul, HUMAN_STEER.hp[0], HUMAN_STEER.hp[1]);
    dmg = clamp(dmg * s.dmgMul, HUMAN_STEER.damage[0], HUMAN_STEER.damage[1]);
    const was = adds;
    adds = clamp(adds * s.addsMul, HUMAN_ADDS.floor, 1);
    // The step only pushed against the clamps: nothing left to try (a floor; a ceiling for an easy fight).
    if (o.stopWhenSame && hp === prev.hp && dmg === prev.dmg && adds === was) {
      stalled = s.hpMul < 1 || s.dmgMul < 1 || s.addsMul < 1;
      break;
    }
    // Bounds on the boss's damage hold only while the adds stay as they were.
    if (adds !== was) {
      hardAt = Infinity;
      easyAt = 0;
    } else if (s.hpMul === 1 && hardAt < Infinity && easyAt > 0 && (dmg >= hardAt || dmg <= easyAt)) dmg = Math.sqrt(hardAt * easyAt);
    const sig = signature(fights);
    p0 = o.purse.seconds;
    fights = measure(hp, dmg, false, adds);
    cost = p0 - o.purse.seconds;
    m = judgeBoss(ref, fights, pass, limit);
    // The same seeds played out exactly as before (who won, when, with how much boss left): the multiplier that moved
    // does not reach what decides this fight (deaths to something else, fights the cap stops). More steps the same
    // way would only cost time.
    const same = !!o.stopWhenSame && signature(fights) === sig;
    if (performance.now() > o.deadline) {
      // Not counted: this round may be missing attempts. Whether what came before was enough is decided below.
      aborted = true;
      break;
    }
    // The simulated-time purse ran out inside this round: its measurement is incomplete (fewer seeds, or none), the
    // best so far stands.
    if (m.verdict === "unproven" || fights.some((f) => f.cut)) {
      poor = true;
      break;
    }
    const ms = miss(m, pass, fights);
    // On a tie between two fights inside the window the later one stands: the search moved the way the lean asked
    // (a tough fight the profile heals through keeps winning at once however hard it hits; it should still hit harder).
    if (ms < best.miss || (ms === best.miss && m.verdict === "ok" && best.m.verdict === "ok")) best = { hp, dmg, adds, m, fights, miss: ms };
    if (same) {
      // Only an easing that changed nothing is a floor; a harder step that changed nothing just ends the search.
      stalled = s.hpMul < 1 || s.dmgMul < 1 || s.addsMul < 1;
      break;
    }
  }
  const atFloor = best.hp <= HUMAN_STEER.hp[0] + 1e-9 || best.dmg <= HUMAN_STEER.damage[0] + 1e-9 || (!!o.adds && best.adds <= HUMAN_ADDS.floor + 1e-9);
  return {
    result: best.m, hp: r2(best.hp), damage: r2(best.dmg), adds: r2(best.adds), split: splitOf(best.fights), before, rounds,
    floor: atFloor || (stalled && best.miss > 0), ...(aborted ? { aborted } : {}),
    ...(poor && !aborted && best.miss > 0 && !atFloor && !stalled ? { purseCut: true } : {}),
  };
}

/**
 * Share a damage step between the boss and its adds by who dealt the damage (study issue #52). When the adds deal
 * at least HUMAN_ADDS.share of it, a cut in damage goes to them first (down to HUMAN_ADDS.floor) and the boss's own
 * damage takes only what is left; a rise restores the adds first. And while the adds can still be softened, a lost
 * fight cuts the boss's health by no more than HUMAN_ADDS.hpStep a round: how long a fight lost early would have
 * lasted is a poor guide (the phases with the summons were often never reached), and shrinking the boss for it
 * leaves a fight the adds decide. Pure: the split, the step the totals suggest, the adds' current multiplier.
 */
export function splitStep(split: HurtSplit, s: { hpMul: number; dmgMul: number }, adds: number, verdict: HumanVerdict, shield = 0): { hpMul: number; dmgMul: number; addsMul: number } {
  const sN = shareOf(split, "summons", "arena");
  let { hpMul, dmgMul } = s;
  let addsMul = 1;
  // A fight made long by a shield its minions hold: weaker minions first (`<boss>.minions` scales their health too).
  if (hpMul < 1 && shield >= HUMAN_ADDS.shieldShare && adds > HUMAN_ADDS.floor + 1e-9) addsMul = Math.max(HUMAN_ADDS.floor / adds, hpMul);
  if (dmgMul < 1 && sN >= HUMAN_ADDS.share) {
    const sB = shareOf(split, "boss");
    const sW = 1 - sN - sB;
    const now = adds * addsMul;
    // The adds' factor that alone brings the total to dmgMul (boss and world unchanged).
    const room = HUMAN_ADDS.floor / now;
    const alone = (dmgMul - sB - sW) / sN;
    if (alone >= room) {
      addsMul *= Math.min(1, alone);
      dmgMul = 1;
    } else {
      const k = Math.min(1, room);
      addsMul *= k;
      // What the boss's own hits must still give up once the adds are at their floor.
      dmgMul = sB > 0 ? clamp((dmgMul - sN * k - sW) / sB, 0.4, 1) : 1;
    }
  } else if (dmgMul > 1 && adds < 1 && addsMul === 1) {
    addsMul = Math.min(1 / adds, dmgMul);
    dmgMul = dmgMul / addsMul;
  }
  hpMul = Math.max(hpMul, HUMAN_ADDS.hpStep);
  return { hpMul, dmgMul, addsMul };
}
