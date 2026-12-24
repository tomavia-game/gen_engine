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

/**
 * What a measurement came to, attempt by attempt: equal signatures mean the seeds played out the same. A won attempt
 * also carries the health it cost: a harder step on a fight won every time moves exactly that (and a trivial verdict
 * reads it), so a fight that only hurt more is not one "the step changed nothing" (stream G, the body rule round).
 */
const signature = (fights: readonly HumanFight[]) => fights.map((f) => f.attempts.map((a) => `${a.won ? `W${Math.round(a.hpLostPct)}:` : "L"}${Math.round(a.seconds * 10)}:${Math.round(a.bossLeftPct)}`).join(",")).join("|");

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
   * The boss's own health AND damage multipliers are both at their floors (HUMAN_STEER) in the measurement the result
   * rests on: multipliers cannot ease this boss further (code review 5, M5). Adds at their floor alone, or a search
   * that stopped, is not a floor.
   */
  floor: boolean;
  /** Some multiplier of the result (the boss's health or damage, or its adds') is at its floor: the fight fits only shrunk that far. */
  clamped: boolean;
  /**
   * Why the search ended with the result still off its window (or leaning) and the boss above its floor: the purse of
   * simulated fighting time (a round it could not pay for, or one it cut short, after the one extension), the limit
   * of rounds, or a step that changed nothing (the same numbers again, or an easing every attempt shrugged off, with
   * no purse left to try the floors). Numbers past where it stopped were not tried.
   */
  cut?: "purse" | "rounds" | "stall" | "idle";
  /** Seeds of the result's measurement whose chain stopped at an attempt in which the boss was never fought (`HumanFight.cut` "idle"). */
  idle?: number;
  /** Simulated seconds `SteerOptions.extend` added to the purse (at most once per boss). */
  extended?: number;
  /**
   * The search measured the fight too hard but was cut above the floor: nothing proves it too hard, so the result's
   * verdict is "unproven" (code review 5, B1) and its numbers are those of the last complete measurement.
   */
  measuredHard?: boolean;
  /** The result was eased from these numbers, which a complete measurement found too hard; nothing between the two was tried (M-1). */
  hardFrom?: { hp: number; damage: number };
  /**
   * Set when the search was cut (rounds, purse, clock, an idle round or a stall) with every complete measurement too hard: hp, damage and adds
   * are then NOT the measured numbers but the next easier step the search would have tried from its last complete
   * measurement (the same step a round takes), or the floors when that step moves nothing. Never shipped as tested:
   * the verdict is unproven (integration ruling, code review 5).
   */
  untested?: boolean;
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
  /**
   * Asked at most once, when the purse or the round limit would end a search that is still off its window: the
   * simulated seconds to add to the purse (deterministic; the regional stage gives what is left of its ceiling,
   * HUMAN_FIGHT_CAP). The search also gets `rounds` more rounds. Absent: no extension (open worlds).
   */
  extend?: () => number;
  pressOn?: boolean;
  /**
   * The boss's health (percent) at which its first summoning phase begins (100 when it summons from the start); absent
   * when it summons nothing. An attempt lost before the boss got that low never met the summons, so the adds' share of
   * the damage is measured over the attempts that did; while none has, the summons count as deciding the fight (the
   * capped health step holds), since their share was never measured (study issue #52; code review 5).
   */
  summonsFrom?: number;
}

/** The damage step of a fight judged too hard; also the health step when its damage is already at the floor. */
const HARD_STEP = 0.7;

/**
 * Bring one boss into the difficulty's window for its profile. Fight length follows boss health over the
 * person's hitting rate; falls follow boss damage times fight length. Each round measures the first attempts,
 * models both as proportional and takes a damped step; the best measurement wins.
 *
 * "Too hard" is a proof, not where the money ran out (code review 5, B1 and M5): a result that is still hard is
 * returned as "hard" only with the boss's own health and damage both at their floors; a search the purse, the rounds
 * or a stall ended above them returns "unproven" (`measuredHard`), after one extension of the purse (`extend`).
 */
export function steerHumanBoss(
  ref: string, base: Record<string, number>, measure: (hp: number, dmg: number, probe?: boolean, adds?: number) => HumanFight[], pass: HumanPass, limit: number,
  o: Pick<SteerOptions, "rounds" | "deadline" | "purse" | "adds" | "stopWhenSame" | "extend" | "summonsFrom" | "pressOn">,
): HumanBossBalance {
  const [hpLo, hpHi] = HUMAN_STEER.hp;
  const [dLo, dHi] = HUMAN_STEER.damage;
  const eps = 1e-9;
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
    // Too easy and shorter than the window's aim: a longer fight as well as a harder-hitting one (a boss a lost probe
    // shrank to the window's lower edge is trivial for its brevity; damage alone barely moves a fight that short).
    if (verdict === "trivial" && T < targetT) hpMul = Math.max(hpMul, clamp(targetT / T, 1, 2.5));
    let dmgMul = verdict === "ok" && hpMul === 1 ? 1 : clamp((pass.firstLoss / (rate * T * hpMul)) ** 0.85, 0.4, 2.5);
    // The model can disagree with the outcome (a fall caps the loss at all of the health): the verdict decides the direction.
    if (verdict === "hard") dmgMul = Math.min(dmgMul, HARD_STEP);
    if (verdict === "trivial") dmgMul = Math.max(dmgMul, 1.3);
    // Inside the window but leaning: a smaller step in damage alone.
    if (verdict === "ok" && hpMul === 1 && leaning !== 0) dmgMul = leaning > 0 ? LEAN_STEP : 1 / LEAN_STEP;
    if (!o.adds) return { hpMul, dmgMul, addsMul: 1 };
    const shield = all.reduce((a, x) => a + (x.shieldSeconds ?? 0), 0) / Math.max(1, all.reduce((a, x) => a + x.seconds, 0));
    const met = o.summonsFrom === undefined ? all : all.filter((a) => a.won || a.bossLeftPct <= o.summonsFrom!);
    return splitStep(met.length ? addSplits(met.map((a) => a.hurt)) : splitOf(fights), { hpMul, dmgMul }, adds, verdict, shield, !met.length);
  };
  /** Simulated seconds the last full measurement cost: a round is started only when the purse still holds as much. */
  let cost = 0;
  let maxRounds = o.rounds;
  let extended = 0;
  let grown = false;
  /** Once per boss: more simulated time, and as many rounds again, for a search its budget would end off the window. */
  const grow = (): boolean => {
    if (grown || !o.extend) return false;
    grown = true;
    extended = Math.max(0, o.extend());
    o.purse.seconds += extended;
    maxRounds += o.rounds;
    return true;
  };
  const affordable = () => o.purse.seconds > 0 && (!o.stopWhenSame || o.purse.seconds >= cost);
  const tried = new Set<string>();
  const keyOf = (h: number, d: number, a: number) => `${h.toFixed(6)}:${d.toFixed(6)}:${a.toFixed(6)}`;
  /** One full measurement at the current numbers; one the purse cut short is made again, once, on the extended purse. */
  const full = (): HumanFight[] => {
    tried.add(keyOf(hp, dmg, adds));
    let p0 = o.purse.seconds;
    let f = measure(hp, dmg, false, adds);
    cost = p0 - o.purse.seconds;
    if (f.some((x) => x.cut === "purse") && performance.now() <= o.deadline && grow() && o.purse.seconds > 0) {
      p0 = o.purse.seconds;
      f = measure(hp, dmg, false, adds);
      cost = p0 - o.purse.seconds;
    }
    return f;
  };
  // A probe first: one attempt on one seed. A fight lost with the boss far from beaten needs no three-seed
  // measurement to be called too hard, and the full measurement of a hopeless fight is the costliest one.
  let before: HumanBossResult | undefined;
  const probe = measure(hp, dmg, true, adds);
  if (probe[0] && !probe[0].won && (probe[0].attempts[0]?.bossLeftPct ?? 0) > 30) {
    before = judgeBoss(ref, probe, pass, limit);
    const s = step(probe, "hard");
    hp = clamp(hp * s.hpMul, hpLo, hpHi);
    dmg = clamp(dmg * s.dmgMul, dLo, dHi);
    adds = clamp(adds * s.addsMul, HUMAN_ADDS.floor, 1);
  }
  let fights = full();
  let m = judgeBoss(ref, fights, pass, limit);
  before ??= m;
  // A measurement the clock cut short (attempts not made) says nothing: stop and say so.
  let aborted = performance.now() > o.deadline;
  let best = { hp, dmg, adds, m, fights, miss: miss(m, pass, fights) };
  /** The last complete measurement (all seeds played to their end): the next easier step is taken from it. */
  let last = { hp, dmg, adds, m, fights };
  let rounds = 0;
  // Damage levels known to be too much and too little (at the adds' current multiplier): once both are known the next try lies between them.
  // (A bound on damage holds at the health it was measured at: not when the probe's step moved the health.)
  let hardAt = before !== m && hp === (base[`${ref}.hp`] ?? 1) ? (base[`${ref}.damage`] ?? 1) : Infinity;
  let easyAt = 0;
  /** Why the search stopped short of an answer (see HumanBossBalance.cut). */
  let why: HumanBossBalance["cut"];
  /** An easing every attempt shrugged off sends the next round to the floors, once: they prove the fight hard or open the search again. */
  let toFloor = false;
  let floorTried = false;
  /** A measurement with the boss's health and damage both at their floors was still too hard: the proof. */
  let floorHard = false;
  /** A harder step pushed only against the ceilings, or changed nothing in how the fights went: steering cannot make it harder. */
  let harderInVain = false;
  /** Boss damage levels a full measurement found too hard, or leaning hard. */
  const hardAbove: number[] = [];
  const noteHard = (x: HumanBossResult, d: number) => {
    if (x.verdict === "hard" || (x.verdict === "ok" && leanDir(x, pass) < 0)) hardAbove.push(d);
  };
  noteHard(m, dmg);
  // Tries in which the boss was never fought (it slept, or waited behind waves past the attempt's cap) are no guide
  // for a step: the search stops, and the result says how many seeds were left unknown.
  if (fights.some((f) => f.cut === "idle")) why = "idle";
  while (!why && best.miss > 0 && !aborted) {
    // The clock's outer limit ends the search as an abort, never as an answer (integration review, A4): a search left
    // on the deadline must not read as one that finished, or a clock-made "too hard" fails a sound game.
    if (performance.now() >= o.deadline) {
      aborted = true;
      break;
    }
    const pressing = !!o.pressOn && best.m.verdict === "hard" && rounds < 2 * o.rounds;
    if (rounds >= maxRounds && !pressing && !grow()) {
      why = "rounds";
      break;
    }
    if (!affordable() && !(grow() && affordable())) {
      why = "purse";
      break;
    }
    rounds++;
    const prev = { hp, dmg, adds };
    const leaning = leanDir(m, pass);
    let easing: boolean;
    if (toFloor) {
      toFloor = false;
      floorTried = true;
      easing = true;
      hardAt = Math.min(hardAt, dmg);
      hp = hpLo;
      dmg = dLo;
      if (o.adds) adds = HUMAN_ADDS.floor;
    } else {
      const s = step(fights, m.verdict, leaning);
      if (s.hpMul === 1 && s.dmgMul === 1 && s.addsMul === 1) break;
      // Still too hard (or leaning hard) with the boss's damage at its floor: its health is what is left to ease (the
      // model keeps it when the measured length is inside the window, which would stop the search short of the floor).
      if ((m.verdict === "hard" || (m.verdict === "ok" && leaning < 0)) && dmg <= dLo + eps && s.hpMul >= 1) s.hpMul = m.verdict === "hard" ? HARD_STEP : 1 / LEAN_STEP;
      easing = s.hpMul < 1 || s.dmgMul < 1 || s.addsMul < 1;
      // A fight leaning hard or easy inside the window bounds the search the same way.
      if (m.verdict === "hard" || (m.verdict === "ok" && leaning < 0)) hardAt = Math.min(hardAt, dmg);
      if (m.verdict === "trivial" || (m.verdict === "ok" && leaning > 0)) easyAt = Math.max(easyAt, dmg);
      hp = clamp(hp * s.hpMul, hpLo, hpHi);
      dmg = clamp(dmg * s.dmgMul, dLo, dHi);
      adds = clamp(adds * s.addsMul, HUMAN_ADDS.floor, 1);
      // The step only pushed against the clamps: nothing left to try (a floor; a ceiling for an easy fight).
      if (o.stopWhenSame && hp === prev.hp && dmg === prev.dmg && adds === prev.adds) {
        if (easing) why = "stall";
        else harderInVain = true;
        break;
      }
      // Bounds on the boss's damage hold only while the adds and the boss's health stay as they were.
      if (adds !== prev.adds || hp !== prev.hp) {
        hardAt = Infinity;
        easyAt = 0;
      } else if (s.hpMul === 1 && hardAt < Infinity && easyAt > 0 && (dmg >= hardAt || dmg <= easyAt)) dmg = Math.sqrt(hardAt * easyAt);
    }
    // Never the same numbers twice (code review 5, M5): the seeds would only play out as they did.
    if (tried.has(keyOf(hp, dmg, adds))) {
      // (A bisection that lands on a measured value has run out of room between "too hard" and "too easy": that is
      // the search ending, not a fight steering cannot make harder.)
      ({ hp, dmg, adds } = prev);
      why = "stall";
      break;
    }
    const sig = signature(fights);
    fights = full();
    m = judgeBoss(ref, fights, pass, limit);
    // The same seeds played out exactly as before (who won, when, with how much boss left): the multiplier that moved
    // does not reach what decides this fight (deaths to something else, fights the cap stops).
    const same = !!o.stopWhenSame && signature(fights) === sig;
    if (performance.now() > o.deadline) {
      // Not counted: this round may be missing attempts. Whether what came before was enough is decided below.
      aborted = true;
      break;
    }
    // The simulated-time purse ran out inside this round (after the extension): its measurement is incomplete (fewer
    // seeds, or none), the best so far stands.
    if (m.verdict === "unproven" || fights.some((f) => f.cut)) {
      why = fights.some((f) => f.cut === "idle") ? "idle" : "purse";
      break;
    }
    noteHard(m, dmg);
    last = { hp, dmg, adds, m, fights };
    const ms = miss(m, pass, fights);
    const atFloors = hp <= hpLo + eps && dmg <= dLo + eps;
    if (atFloors && m.verdict === "hard") {
      // Too hard with nothing of the boss's own left to ease: this measurement is the answer.
      best = { hp, dmg, adds, m, fights, miss: ms };
      floorHard = true;
      break;
    }
    // On a tie between two fights inside the window the later one stands: the search moved the way the lean asked
    // (a tough fight the profile heals through keeps winning at once however hard it hits; it should still hit harder).
    // (Not when the fights came out exactly as before: then the step moved nothing, and the numbers measured first stand.)
    if (ms < best.miss || (ms === best.miss && m.verdict === "ok" && best.m.verdict === "ok" && !same)) best = { hp, dmg, adds, m, fights, miss: ms };
    if (same) {
      // A harder step that changed nothing just ends the search. An easing that changed nothing is no proof: the floors
      // are tried once (one more measurement), which either shows the fight too hard there or opens the search again.
      if (!easing) {
        harderInVain = true;
        break;
      }
      if (floorTried || atFloors) {
        why = "stall";
        break;
      }
      toFloor = true;
    }
  }
  // A later complete measurement that came out inside the window or too easy beats a too-hard best, whatever ended the
  // search (second read, M-1): the shipped numbers are never ones a complete measurement found too hard. The too-hard
  // numbers it was eased from are kept for the creator's sentence (nothing between the two was tried).
  let hardFrom: { hp: number; damage: number } | undefined;
  if (best.m.verdict === "hard" && !floorHard && (last.m.verdict === "ok" || last.m.verdict === "trivial")) {
    hardFrom = { hp: r2(best.hp), damage: r2(best.dmg) };
    best = { ...last, miss: miss(last.m, pass, last.fights) };
  }
  const floor = floorHard || (best.hp <= hpLo + eps && best.dmg <= dLo + eps);
  const clamped = best.hp <= hpLo + eps || best.dmg <= dLo + eps || (!!o.adds && best.adds <= HUMAN_ADDS.floor + eps);
  const cut = !aborted && (best.miss > 0 || why === "idle") && !floor ? why : undefined;
  // Idle seeds are counted over the round that was cut (the last one measured), not over the best measurement: the
  // creator reads how many seeds of the cut round never reached the fight.
  const idle = (why === "idle" ? fights : best.fights).filter((f) => f.cut === "idle").length;
  let result = best.m;
  if (result.verdict === "hard" && cut) result = { ...result, verdict: "unproven" };
  // Cut by anything (the rounds, the purse, the clock, an idle round, a stall) with nothing but too-hard measurements:
  // never ship numbers a complete measurement found too hard. Ship the step the search would have taken next from its
  // last complete measurement (or the floors if that step moves nothing), and say it is untested.
  const nextUp = best.m.verdict === "hard" && !floor && (aborted || !!cut) && last.m.verdict === "hard";
  if (nextUp) {
    adds = last.adds;
    const s = step(last.fights, "hard", leanDir(last.m, pass));
    if (last.dmg <= dLo + eps && s.hpMul >= 1) s.hpMul = HARD_STEP;
    let nh = clamp(last.hp * s.hpMul, hpLo, hpHi);
    let nd = clamp(last.dmg * Math.min(1, s.dmgMul), dLo, dHi);
    let na = clamp(last.adds * Math.min(1, s.addsMul), HUMAN_ADDS.floor, 1);
    nh = Math.min(nh, last.hp);
    // A step that moves nothing (the adds at their floor and none of the damage the boss's own): one easing step on an
    // axis that can still move, not the floors (second read, m-3).
    if (nh === last.hp && nd === last.dmg && na === last.adds) {
      nd = clamp(last.dmg * HARD_STEP, dLo, dHi);
      if (nd === last.dmg) nh = clamp(last.hp * HARD_STEP, hpLo, hpHi);
    }
    best = { ...best, hp: nh, dmg: nd, adds: na };
    result = { ...result, verdict: "unproven" };
  }
  // Too easy for a person is either a fight won at once on every seed losing little health (judgeBoss), or, where the
  // window has an upper end on first-try wins (tough), one still above it that steering could not make harder (the
  // boss's damage at its ceiling, or a harder step that changed nothing): it stays easier than the difficulty promises.
  // A search the purse or the rounds ended while it leaned easy is not that: harder numbers were simply not tried.
  // (Only while no damage was ever found too hard: a fight that turns hard a little above where it leans easy is the
  // edge of its window, not one steering cannot make harder.)
  if (result.verdict === "ok" && result.firstTryShare > pass.firstTry[1] && (best.dmg >= dHi - eps || harderInVain) && !hardAbove.some((d) => d > best.dmg + eps)) result = { ...result, verdict: "trivial" };
  return {
    result, hp: r2(best.hp), damage: r2(best.dmg), adds: r2(best.adds), split: splitOf(best.fights), before, rounds, floor, clamped,
    ...(aborted ? { aborted } : {}), ...(cut ? { cut } : {}), ...(extended > 0 ? { extended } : {}), ...(idle ? { idle } : {}),
    ...(best.m.verdict === "hard" && cut ? { measuredHard: true } : {}), ...(nextUp ? { untested: true } : {}), ...(hardFrom ? { hardFrom } : {}),
  };
}

/**
 * Share a damage step between the boss and its adds by who dealt the damage (study issue #52). When the adds deal
 * at least HUMAN_ADDS.share of it, a cut in damage goes to them first (down to HUMAN_ADDS.floor) and the boss's own
 * damage takes only what is left; a rise restores the adds first. And while the adds deal that share and can still be
 * softened, a lost fight cuts the boss's health by no more than HUMAN_ADDS.hpStep a round: how long a fight lost early
 * would have lasted is a poor guide (the phases with the summons were often never reached), and shrinking the boss
 * for it leaves a fight the adds decide (or keep long behind a shield). A boss whose adds deal little of the damage and
 * hold no shield, or whose adds are at their floor already, steps like a boss with none (code review 5, B1). Pure: the split, the step the totals suggest, the adds' current
 * multiplier.
 */
export function splitStep(split: HurtSplit, s: { hpMul: number; dmgMul: number }, adds: number, verdict: HumanVerdict, shield = 0, unseen = false): { hpMul: number; dmgMul: number; addsMul: number } {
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
  // The gentler cut in health only while the adds decide the fight (their share of the damage, or of its length behind
  // a shield they hold) and can still be softened.
  // Summons no attempt has met yet (`unseen`) count as deciding it: their share was never measured.
  if ((sN >= HUMAN_ADDS.share || shield >= HUMAN_ADDS.shieldShare || unseen) && adds > HUMAN_ADDS.floor + 1e-9) hpMul = Math.max(hpMul, HUMAN_ADDS.hpStep);
  return { hpMul, dmgMul, addsMul };
}
