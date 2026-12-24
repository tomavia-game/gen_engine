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

const LEAN_STEP = 1.3;

export const triesToMeasure = (profile: HumanProfile, pass: HumanPass) => Math.min(profile.bossTries, pass.tries[1] + 1);

export function judgeBoss(ref: string, all: HumanFight[], pass: HumanPass, limit: number): HumanBossResult {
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

export const splitOf = (fights: readonly HumanFight[]): HurtSplit => addSplits(fights.flatMap((f) => f.attempts.map((a) => a.hurt)));

function miss(b: HumanBossResult, pass: HumanPass, fights: HumanFight[]): number {
  const out = (v: number, [a, c]: readonly [number, number]) => (v < a ? (a - v) / a : v > c ? (v - c) / c : 0);
  const left = mean(fights.filter((f) => !f.won).map((f) => f.attempts[f.attempts.length - 1]?.bossLeftPct ?? 100)) / 100;
  if (b.verdict === "unproven") return 100;
  if (b.verdict !== "ok") return 10 + (1 - b.wonShare) * 10 + out(b.tries, pass.tries) + (b.wonShare > 0 ? out(b.seconds, pass.seconds) : 1) + left;
  return out(b.seconds, pass.seconds) * 0.5 + lean(b, pass) * 0.5;
}

const signature = (fights: readonly HumanFight[]) => fights.map((f) => f.attempts.map((a) => `${a.won ? `W${Math.round(a.hpLostPct)}:` : "L"}${Math.round(a.seconds * 10)}:${Math.round(a.bossLeftPct)}`).join(",")).join("|");

export const leanDir = (b: HumanBossResult, pass: HumanPass): number =>
  b.firstTryShare > pass.firstTry[1] ? 1 : b.firstTryShare < pass.firstTry[0] || b.tries > (pass.tries[0] + pass.tries[1]) / 2 ? -1 : 0;
const lean = (b: HumanBossResult, pass: HumanPass): number => Math.abs(leanDir(b, pass));

export interface HumanBossBalance {
  result: HumanBossResult;
  hp: number;
  damage: number;
  before: HumanBossResult;
  rounds: number;
  aborted?: boolean;
  adds: number;
  split: HurtSplit;
  floor: boolean;
  clamped: boolean;
  cut?: "purse" | "rounds" | "stall" | "idle";
  idle?: number;
  extended?: number;
  measuredHard?: boolean;
  hardFrom?: { hp: number; damage: number };
  untested?: boolean;
}

export interface SteerOptions {
  seeds: number;
  rounds: number;
  purse: { seconds: number };
  deadline: number;
  minutesPlayed: number;
  gunner?: boolean;
  adds?: boolean;
  stopWhenSame?: boolean;
  extend?: () => number;
  pressOn?: boolean;
  summonsFrom?: number;
}

const HARD_STEP = 0.7;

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
  const step = (fights: HumanFight[], verdict: HumanVerdict, leaning = 0): { hpMul: number; dmgMul: number; addsMul: number } => {
    const all = fights.flatMap((f) => f.attempts);
    const ext = all.map((a) => a.seconds / Math.max(0.08, 1 - a.bossLeftPct / 100));
    const wins = all.filter((a) => a.won).map((a) => a.seconds);
    const T = o.adds ? (verdict === "ok" && wins.length ? median(wins) : median(ext)) : mean(ext);
    const rate = Math.max(0.05, mean(all.map((a) => a.hpLostPct / Math.max(1, a.seconds))));
    let hpMul = T < pass.seconds[0] || T > pass.seconds[1] ? clamp(targetT / T, 0.4, 2.5) : 1;
    if (verdict === "trivial" && T < targetT) hpMul = Math.max(hpMul, clamp(targetT / T, 1, 2.5));
    let dmgMul = verdict === "ok" && hpMul === 1 ? 1 : clamp((pass.firstLoss / (rate * T * hpMul)) ** 0.85, 0.4, 2.5);
    if (verdict === "hard") dmgMul = Math.min(dmgMul, HARD_STEP);
    if (verdict === "trivial") dmgMul = Math.max(dmgMul, 1.3);
    if (verdict === "ok" && hpMul === 1 && leaning !== 0) dmgMul = leaning > 0 ? LEAN_STEP : 1 / LEAN_STEP;
    if (!o.adds) return { hpMul, dmgMul, addsMul: 1 };
    const shield = all.reduce((a, x) => a + (x.shieldSeconds ?? 0), 0) / Math.max(1, all.reduce((a, x) => a + x.seconds, 0));
    const met = o.summonsFrom === undefined ? all : all.filter((a) => a.won || a.bossLeftPct <= o.summonsFrom!);
    return splitStep(met.length ? addSplits(met.map((a) => a.hurt)) : splitOf(fights), { hpMul, dmgMul }, adds, verdict, shield, !met.length);
  };
  let cost = 0;
  let maxRounds = o.rounds;
  let extended = 0;
  let grown = false;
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
  let aborted = performance.now() > o.deadline;
  let best = { hp, dmg, adds, m, fights, miss: miss(m, pass, fights) };
  let last = { hp, dmg, adds, m, fights };
  let rounds = 0;
  let hardAt = before !== m && hp === (base[`${ref}.hp`] ?? 1) ? (base[`${ref}.damage`] ?? 1) : Infinity;
  let easyAt = 0;
  let why: HumanBossBalance["cut"];
  let toFloor = false;
  let floorTried = false;
  let floorHard = false;
  let harderInVain = false;
  const hardAbove: number[] = [];
  const noteHard = (x: HumanBossResult, d: number) => {
    if (x.verdict === "hard" || (x.verdict === "ok" && leanDir(x, pass) < 0)) hardAbove.push(d);
  };
  noteHard(m, dmg);
  if (fights.some((f) => f.cut === "idle")) why = "idle";
  while (!why && best.miss > 0 && !aborted) {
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
      if ((m.verdict === "hard" || (m.verdict === "ok" && leaning < 0)) && dmg <= dLo + eps && s.hpMul >= 1) s.hpMul = m.verdict === "hard" ? HARD_STEP : 1 / LEAN_STEP;
      easing = s.hpMul < 1 || s.dmgMul < 1 || s.addsMul < 1;
      if (m.verdict === "hard" || (m.verdict === "ok" && leaning < 0)) hardAt = Math.min(hardAt, dmg);
      if (m.verdict === "trivial" || (m.verdict === "ok" && leaning > 0)) easyAt = Math.max(easyAt, dmg);
      hp = clamp(hp * s.hpMul, hpLo, hpHi);
      dmg = clamp(dmg * s.dmgMul, dLo, dHi);
      adds = clamp(adds * s.addsMul, HUMAN_ADDS.floor, 1);
      if (o.stopWhenSame && hp === prev.hp && dmg === prev.dmg && adds === prev.adds) {
        if (easing) why = "stall";
        else harderInVain = true;
        break;
      }
      if (adds !== prev.adds || hp !== prev.hp) {
        hardAt = Infinity;
        easyAt = 0;
      } else if (s.hpMul === 1 && hardAt < Infinity && easyAt > 0 && (dmg >= hardAt || dmg <= easyAt)) dmg = Math.sqrt(hardAt * easyAt);
    }
    if (tried.has(keyOf(hp, dmg, adds))) {
      ({ hp, dmg, adds } = prev);
      why = "stall";
      break;
    }
    const sig = signature(fights);
    fights = full();
    m = judgeBoss(ref, fights, pass, limit);
    const same = !!o.stopWhenSame && signature(fights) === sig;
    if (performance.now() > o.deadline) {
      aborted = true;
      break;
    }
    if (m.verdict === "unproven" || fights.some((f) => f.cut)) {
      why = fights.some((f) => f.cut === "idle") ? "idle" : "purse";
      break;
    }
    noteHard(m, dmg);
    last = { hp, dmg, adds, m, fights };
    const ms = miss(m, pass, fights);
    const atFloors = hp <= hpLo + eps && dmg <= dLo + eps;
    if (atFloors && m.verdict === "hard") {
      best = { hp, dmg, adds, m, fights, miss: ms };
      floorHard = true;
      break;
    }
    if (ms < best.miss || (ms === best.miss && m.verdict === "ok" && best.m.verdict === "ok" && !same)) best = { hp, dmg, adds, m, fights, miss: ms };
    if (same) {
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
  let hardFrom: { hp: number; damage: number } | undefined;
  if (best.m.verdict === "hard" && !floorHard && (last.m.verdict === "ok" || last.m.verdict === "trivial")) {
    hardFrom = { hp: r2(best.hp), damage: r2(best.dmg) };
    best = { ...last, miss: miss(last.m, pass, last.fights) };
  }
  const floor = floorHard || (best.hp <= hpLo + eps && best.dmg <= dLo + eps);
  const clamped = best.hp <= hpLo + eps || best.dmg <= dLo + eps || (!!o.adds && best.adds <= HUMAN_ADDS.floor + eps);
  const cut = !aborted && (best.miss > 0 || why === "idle") && !floor ? why : undefined;
  const idle = (why === "idle" ? fights : best.fights).filter((f) => f.cut === "idle").length;
  let result = best.m;
  if (result.verdict === "hard" && cut) result = { ...result, verdict: "unproven" };
  const nextUp = best.m.verdict === "hard" && !floor && (aborted || !!cut) && last.m.verdict === "hard";
  if (nextUp) {
    adds = last.adds;
    const s = step(last.fights, "hard", leanDir(last.m, pass));
    if (last.dmg <= dLo + eps && s.hpMul >= 1) s.hpMul = HARD_STEP;
    let nh = clamp(last.hp * s.hpMul, hpLo, hpHi);
    let nd = clamp(last.dmg * Math.min(1, s.dmgMul), dLo, dHi);
    let na = clamp(last.adds * Math.min(1, s.addsMul), HUMAN_ADDS.floor, 1);
    nh = Math.min(nh, last.hp);
    if (nh === last.hp && nd === last.dmg && na === last.adds) {
      nd = clamp(last.dmg * HARD_STEP, dLo, dHi);
      if (nd === last.dmg) nh = clamp(last.hp * HARD_STEP, hpLo, hpHi);
    }
    best = { ...best, hp: nh, dmg: nd, adds: na };
    result = { ...result, verdict: "unproven" };
  }
  if (result.verdict === "ok" && result.firstTryShare > pass.firstTry[1] && (best.dmg >= dHi - eps || harderInVain) && !hardAbove.some((d) => d > best.dmg + eps)) result = { ...result, verdict: "trivial" };
  return {
    result, hp: r2(best.hp), damage: r2(best.dmg), adds: r2(best.adds), split: splitOf(best.fights), before, rounds, floor, clamped,
    ...(aborted ? { aborted } : {}), ...(cut ? { cut } : {}), ...(extended > 0 ? { extended } : {}), ...(idle ? { idle } : {}),
    ...(best.m.verdict === "hard" && cut ? { measuredHard: true } : {}), ...(nextUp ? { untested: true } : {}), ...(hardFrom ? { hardFrom } : {}),
  };
}

export function splitStep(split: HurtSplit, s: { hpMul: number; dmgMul: number }, adds: number, verdict: HumanVerdict, shield = 0, unseen = false): { hpMul: number; dmgMul: number; addsMul: number } {
  const sN = shareOf(split, "summons", "arena");
  let { hpMul, dmgMul } = s;
  let addsMul = 1;
  if (hpMul < 1 && shield >= HUMAN_ADDS.shieldShare && adds > HUMAN_ADDS.floor + 1e-9) addsMul = Math.max(HUMAN_ADDS.floor / adds, hpMul);
  if (dmgMul < 1 && sN >= HUMAN_ADDS.share) {
    const sB = shareOf(split, "boss");
    const sW = 1 - sN - sB;
    const now = adds * addsMul;
    const room = HUMAN_ADDS.floor / now;
    const alone = (dmgMul - sB - sW) / sN;
    if (alone >= room) {
      addsMul *= Math.min(1, alone);
      dmgMul = 1;
    } else {
      const k = Math.min(1, room);
      addsMul *= k;
      dmgMul = sB > 0 ? clamp((dmgMul - sN * k - sW) / sB, 0.4, 1) : 1;
    }
  } else if (dmgMul > 1 && adds < 1 && addsMul === 1) {
    addsMul = Math.min(1 / adds, dmgMul);
    dmgMul = dmgMul / addsMul;
  }
  if ((sN >= HUMAN_ADDS.share || shield >= HUMAN_ADDS.shieldShare || unseen) && adds > HUMAN_ADDS.floor + 1e-9) hpMul = Math.max(hpMul, HUMAN_ADDS.hpStep);
  return { hpMul, dmgMul, addsMul };
}
