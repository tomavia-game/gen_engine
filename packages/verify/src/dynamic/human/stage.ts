/**
 * The "human" stage: the game as the chosen difficulty's player meets it (stream G of the feedback round).
 *
 * The stages before it answer "can this game be finished at all" with the mid-skill bot, cheaply. This one
 * answers "can the person it was made for finish it, and is it worth their while": relaxed is proven with a
 * newcomer, standard with an average player, tough with a practised one (HUMAN, HUMAN_PASS in tuning.ts).
 *
 * 1. Fights. Each boss is fought from the situation the main run met it in, as a chain of attempts by one
 *    person on several seeds. Outside the difficulty's window, the boss's health and damage multipliers are
 *    steered with that person's own hitting rate and falls (this replaces the mid-bot's boss steering, which
 *    tuned fights to a rate of hitting nobody has: the Bit Bounce boss). The mid bot then replays from the
 *    first boss to confirm the game still ends.
 * 2. One whole playthrough by the person with those numbers, when time allows: falls per region, jumps they
 *    keep missing, time per quest stage, the total against the game's stated length, and shop prices against
 *    what they held.
 *
 * It runs only on a game the earlier stages passed, inside a budget of simulated fighting time, and says what it could not
 * afford. The result is `report.human`.
 */
import {
  HUMAN, HUMAN_BUDGET_MS, HUMAN_FIGHT_SECONDS, HUMAN_PASS, HUMAN_SEEDS, PROFILE_FOR, type BuiltWorld, type Difficulty, type GameSpec, type HumanBossResult, type HumanPass,
  type HumanProfile, type HumanRegionResult, type HumanReport, type HumanVerdict, type Injection, type Issue,
} from "@gen/spec";
import type { VerifyStage } from "../../pipeline";
import { playFrom } from "../balance";
import type { PlanHints } from "../brain";
import { playthrough, shopIssues } from "../playtest";
import { dyn, issue, placePath, playCap, timed, worldFor } from "../shared";
import { calibrate, calibrationNote } from "./calibrate";
import { humanOn } from "./on";
import { TEMPER, humanFight, type HumanFight } from "./fight";
import { Human } from "./human";

// (Not imported from ../../pipeline: a value import from there would make this file part of an import cycle.)
const hasErrors = (issues: readonly Issue[]) => issues.some((i) => i.severity === "error" && !i.fixed);
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const r1 = (v: number) => Math.round(v * 10) / 10;
const r2 = (v: number) => Math.round(v * 100) / 100;
const median = (xs: number[]) => {
  if (!xs.length) return 0;
  const s = [...xs].sort((a, b) => a - b);
  return s.length % 2 ? s[(s.length - 1) / 2]! : (s[s.length / 2 - 1]! + s[s.length / 2]!) / 2;
};
const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);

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
  let verdict: HumanVerdict = "ok";
  if (wonShare < pass.winShare || tries > pass.tries[1] || (wins.length > 0 && seconds > pass.seconds[1] * 1.5)) verdict = "hard";
  else if (firstTryShare === 1 && mean(wins.map((a) => a.hpLostPct)) < pass.trivialHpLost) verdict = "trivial";
  // A chain is only ever cut after a lost attempt (a win ends it), so every cut chain is a seed that had not won.
  // Dropping them leaves mostly winners: what remains may say "too hard" (the cut seeds only agree), never "fine".
  if (verdict !== "hard" && all.some((f) => f.cut && !f.won)) verdict = "unproven";
  return { ref, tries: r1(tries), wonShare: r2(wonShare), firstTryShare: r2(firstTryShare), seconds: r1(seconds), hpLostPct: r1(hpLostPct), verdict, judged: n };
}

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

/** Inside the window, which way the fight leans: 1 too easy (too many seeds win at the first try), -1 too hard (too few, or the usual winning try is in the upper half of the window), 0 right. */
const leanDir = (b: HumanBossResult, pass: HumanPass): number =>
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
}

/**
 * Bring one boss into the difficulty's window for its profile. Fight length follows boss health over the
 * person's hitting rate; falls follow boss damage times fight length. Each round measures the first attempts,
 * models both as proportional and takes a damped step; the best measurement wins.
 */
export function steerHumanBoss(
  ref: string, base: Record<string, number>, measure: (hp: number, dmg: number, probe?: boolean) => HumanFight[], pass: HumanPass, limit: number, o: Pick<SteerOptions, "rounds" | "deadline" | "purse">,
): HumanBossBalance {
  let hp = base[`${ref}.hp`] ?? 1;
  let dmg = base[`${ref}.damage`] ?? 1;
  const targetT = pass.seconds[0] + (pass.seconds[1] - pass.seconds[0]) * 0.3;
  // The step the measured attempts suggest: kill time against the window, then what the first attempt should cost.
  const step = (fights: HumanFight[], verdict: HumanVerdict, leaning = 0): { hpMul: number; dmgMul: number } => {
    const all = fights.flatMap((f) => f.attempts);
    const T = mean(all.map((a) => a.seconds / Math.max(0.08, 1 - a.bossLeftPct / 100)));
    const rate = Math.max(0.05, mean(all.map((a) => a.hpLostPct / Math.max(1, a.seconds))));
    const hpMul = T < pass.seconds[0] || T > pass.seconds[1] ? clamp(targetT / T, 0.4, 2.5) : 1;
    let dmgMul = verdict === "ok" && hpMul === 1 ? 1 : clamp((pass.firstLoss / (rate * T * hpMul)) ** 0.85, 0.4, 2.5);
    // The model can disagree with the outcome (a fall caps the loss at all of the health): the verdict decides the direction.
    if (verdict === "hard") dmgMul = Math.min(dmgMul, 0.7);
    if (verdict === "trivial") dmgMul = Math.max(dmgMul, 1.3);
    // Inside the window but leaning: a smaller step in damage alone.
    if (verdict === "ok" && hpMul === 1 && leaning !== 0) dmgMul = leaning > 0 ? LEAN_STEP : 1 / LEAN_STEP;
    return { hpMul, dmgMul };
  };
  // A probe first: one attempt on one seed. A fight lost with the boss far from beaten needs no three-seed
  // measurement to be called too hard, and the full measurement of a hopeless fight is the costliest one.
  let before: HumanBossResult | undefined;
  const probe = measure(hp, dmg, true);
  if (probe[0] && !probe[0].won && probe[0].attempts[0]!.bossLeftPct > 30) {
    before = judgeBoss(ref, probe, pass, limit);
    const s = step(probe, "hard");
    hp = clamp(hp * s.hpMul, 0.15, 6);
    dmg = clamp(dmg * s.dmgMul, 0.1, 4);
  }
  let fights = measure(hp, dmg);
  let m = judgeBoss(ref, fights, pass, limit);
  before ??= m;
  // A measurement the clock cut short (attempts not made) says nothing: stop and say so.
  let aborted = performance.now() > o.deadline;
  let best = { hp, dmg, m, miss: miss(m, pass, fights) };
  let rounds = 0;
  // Damage levels known to be too much and too little: once both are known the next try lies between them.
  let hardAt = before !== m ? (base[`${ref}.damage`] ?? 1) : Infinity;
  let easyAt = 0;
  while (rounds < o.rounds && best.miss > 0 && o.purse.seconds > 0 && performance.now() < o.deadline) {
    rounds++;
    const s = step(fights, m.verdict, leanDir(m, pass));
    if (s.hpMul === 1 && s.dmgMul === 1) break;
    // A fight leaning hard or easy inside the window bounds the search the same way.
    if (m.verdict === "hard" || (m.verdict === "ok" && leanDir(m, pass) < 0)) hardAt = Math.min(hardAt, dmg);
    if (m.verdict === "trivial" || (m.verdict === "ok" && leanDir(m, pass) > 0)) easyAt = Math.max(easyAt, dmg);
    hp = clamp(hp * s.hpMul, 0.15, 6);
    dmg = clamp(dmg * s.dmgMul, 0.1, 4);
    if (s.hpMul === 1 && hardAt < Infinity && easyAt > 0 && (dmg >= hardAt || dmg <= easyAt)) dmg = Math.sqrt(hardAt * easyAt);
    fights = measure(hp, dmg);
    m = judgeBoss(ref, fights, pass, limit);
    if (performance.now() > o.deadline) {
      // Not counted: this round may be missing attempts. What came before stands; that steering was cut is reported.
      aborted = true;
      break;
    }
    // The simulated-time purse ran out inside this round: its measurement is incomplete, the best so far stands.
    if (m.verdict === "unproven") break;
    const ms = miss(m, pass, fights);
    if (ms < best.miss) best = { hp, dmg, m, miss: ms };
  }
  return { result: best.m, hp: r2(best.hp), damage: r2(best.dmg), before, rounds, ...(aborted ? { aborted } : {}) };
}

export function balanceHumanBoss(spec: GameSpec, world: BuiltWorld, ref: string, start: Injection, base: Record<string, number>, profile: HumanProfile, pass: HumanPass, seed: number, hints: PlanHints, o: SteerOptions): HumanBossBalance {
  const limit = triesToMeasure(profile, pass);
  const measure = (hp: number, dmg: number, probe = false) =>
    Array.from({ length: probe ? 1 : o.seeds }, (_, i) => humanFight(spec, world, ref, start, { ...base, [`${ref}.hp`]: hp, [`${ref}.damage`]: dmg }, profile, seed * 31 + i, hints, {
      tries: probe ? 1 : limit, minutesPlayed: o.minutesPlayed, cap: pass.seconds[1] * 2, hopeless: 40, deadline: o.deadline, purse: o.purse, gunner: o.gunner,
    }));
  return steerHumanBoss(ref, base, measure, pass, limit, o);
}

/** Enemy damage multipliers are not eased below this (the balance stage's own floor for regions). */
const REGION_FLOOR = 0.35;

/** The outer wall-clock limit of the stage, in multiples of its nominal budget: only a machine many times slower than expected reaches it. */
const OUTER_LIMIT = 20;

/** The damage step for a fight that is inside its window but leans easy or hard. */
const LEAN_STEP = 1.3;

const LABEL: Record<Difficulty, string> = { relaxed: "a relaxed", standard: "a balanced", tough: "a tough" };
const WHO: Record<HumanProfile["id"], string> = { newcomer: "newcomer", average: "average player", practised: "practised player" };
const ordinal = (n: number) => (n <= 1 ? "first" : n === 2 ? "second" : n === 3 ? "third" : `${n}th`);

/** One plain sentence for the creator. */
/**
 * One plain sentence for the creator. It says "finished" only when the person's whole playthrough was won
 * (`minutes` > 0); `unfinished` says in plain words what happened otherwise ("skipped" when it was not played).
 */
const tries = (n: number) => `${n} ${n === 1 ? "try" : "tries"}`;

export function humanLine(spec: GameSpec, difficulty: Difficulty, profile: HumanProfile, bosses: HumanBossResult[], minutes: number, verdict: HumanVerdict, unfinished = "", untested: readonly string[] = []): string {
  const head = `Playtested for ${LABEL[difficulty]} game`;
  const who = `our ${WHO[profile.id]}`;
  const judged = bosses.filter((b) => b.verdict !== "unproven");
  const last = judged[judged.length - 1];
  const name = (ref: string) => spec.bosses.find((b) => b.id === ref)?.name ?? ref;
  const parts: string[] = [];
  if (last) {
    const hard = judged.find((b) => b.verdict === "hard");
    if (hard) parts.push(`${who} could not beat ${name(hard.ref)} in ${tries(Math.max(1, Math.round(hard.tries) - 1))}`);
    else parts.push(`${who} beat ${name(last.ref)} on the ${ordinal(Math.round(last.tries))} try in a test fight`);
  }
  if (minutes > 0) {
    // The fight was then met again inside a whole, won playthrough: say the simpler thing.
    if (parts.length && !judged.some((b) => b.verdict === "hard")) parts[0] = parts[0]!.replace(" in a test fight", "");
    parts.push(`${last ? "" : `${who} `}finished in about ${Math.max(1, Math.round(minutes))} minutes`);
  } else if (unfinished && unfinished !== "skipped") parts.push(`${last ? "" : `${who} `}${last ? "but " : ""}${unfinished}`);
  else if (unfinished === "skipped" && last) parts.push("the whole game was not played through as that player for lack of time");
  // A boss whose test fights were cut (the clock, or the fighting budget on some seeds) is named: the line must not
  // read as a whole game played when a fight in it was never tested, or only partly.
  const cutNames = [...untested, ...bosses.filter((b) => b.verdict === "unproven" && !untested.includes(b.ref)).map((b) => b.ref)].map(name);
  if (cutNames.length) {
    const rest = `${cutNames.join(" and ")} ${cutNames.length > 1 ? "were" : "was"} not fully tested for lack of time${minutes > 0 ? "" : `, and the whole game was not played through as ${parts.length ? "that player" : who}`}`;
    return `${head}: ${parts.length ? `${parts.join(" and ")}, but ` : ""}${rest}.`;
  }
  if (!parts.length) return verdict === "unproven" ? `${head}: there was no time to play it through as ${who}.` : `${head}.`;
  // An honest label: a fight that had to be made easier than written is said to be so.
  const eased = judged.filter((b) => b.eased && b.verdict !== "hard").map((b) => name(b.ref));
  const tail = eased.length ? ` ${eased.join(" and ")} ${eased.length > 1 ? "were" : "was"} made easier than written, because that player could not beat ${eased.length > 1 ? "them" : "it"} as written.` : "";
  return `${head}: ${parts.join(parts.some((x) => x.startsWith("but ")) ? ", " : " and ")}.${tail}`;
}

export const humanStage: VerifyStage = {
  name: "human",
  kind: "dynamic",
  skip: (ctx) => !humanOn(ctx),
  run(ctx) {
    timed(ctx, "human", () => {
      const d = dyn(ctx);
      const main = d.main;
      // Only a game the cheap proofs passed is worth a person's time.
      // A main run lost at a boss is still a game to tune: boss steering was left to this stage.
      const lostAtBoss = main?.run.result.outcome === "lost" && main.bot.bossStarts.length > 0;
      const proven = d.balance?.recheck ? d.balance.recheck.result.outcome === "won" : main?.run.result.outcome === "won" || lostAtBoss;
      // (A brief requirement the game misses is the ladder's business, not a reason to skip the person.)
      // A stage replay that timed out although the whole run was won does not block either, as in the pipeline's own rule (stages/fixes.ts).
      const won = main?.run.result.outcome === "won";
      // A main run LOST at a boss left that boss to this stage (balance was told noBosses): the stage replays that
      // failed with the untuned boss (inject.quest_stage) are that same loss seen again, not a reason to leave the
      // boss untuned. The game still has to be finished below with the new numbers, or the report fails as before.
      if (!main || !proven || hasErrors(ctx.report.issues.filter((i) => i.code !== "checklist.fail" && !((won || lostAtBoss) && i.code === "inject.quest_stage")))) return;
      const t0 = performance.now();
      const spec = ctx.spec;
      const difficulty = spec.meta.difficulty as Difficulty;
      const pass = HUMAN_PASS[difficulty];
      const profile = calibrate(HUMAN[PROFILE_FOR[difficulty]], difficulty, ctx.options.human?.calibration);
      const calibrated = calibrationNote(HUMAN[PROFILE_FOR[difficulty]], profile, ctx.options.human?.calibration);
      if (calibrated) ctx.report.issues.push(issue("human.calibrated", "", calibrated));
      const budget = ctx.options.human?.budgetMs ?? HUMAN_BUDGET_MS;
      // The budget that decides what is measured is simulated time (the same on any machine); the clock is a
      // safety far beyond it, and whatever it cuts is reported.
      // The caller may give less (the time left on a job's deadline): never more than that.
      const hardEnd = t0 + Math.min(budget * OUTER_LIMIT, ctx.options.human?.clockMs ?? Infinity);
      let unmeasured = false;
      /** Bosses the clock cut before or during their test fights: the creator's line names them. */
      const untested: string[] = [];
      let fightSeconds = ctx.options.human?.fightSeconds ?? HUMAN_FIGHT_SECONDS;
      const seeds = ctx.options.human?.seeds ?? HUMAN_SEEDS;
      const world = worldFor(ctx, main.seed);
      const balance: Record<string, number> = { ...ctx.report.balance };
      const issues: Issue[] = [];
      /** The multipliers before this stage steered anything. */
      const balance0 = { ...balance };
      const bosses: HumanBossResult[] = [];
      let changed = false;
      let unproven = false;

      // 1. Fights.
      const starts = [...main.bot.bossStarts].sort((a, b) => a.seconds - b.seconds);
      starts.forEach((s, k) => {
        const bi = spec.bosses.findIndex((b) => b.id === s.ref);
        if (bi < 0) return;
        if (performance.now() > hardEnd) {
          // Only when the machine is several times slower than the stage allows for: a boss nobody measured is not a proven game.
          unproven = true;
          unmeasured = true;
          untested.push(s.ref);
          issues.push(issue("human.boss_unmeasured", `bosses[${bi}]`, `The clock ran out before ${s.ref} could be fought as the ${profile.id} profile (the stage's outer limit of ${Math.round((hardEnd - t0) / 1000)} s).`, `Verify again; if it repeats, lower ${s.ref}'s toughness so its fights are shorter.`));
          return;
        }
        // Each boss gets its share of the simulated fighting time that is left.
        const share = Math.max(0, fightSeconds) / (starts.length - k);
        const purse = { seconds: share };
        fightSeconds -= share;
        const out = balanceHumanBoss(spec, world, s.ref, s.at, balance, profile, pass, main.seed, d.hints, {
          seeds, rounds: 5, purse, deadline: hardEnd, minutesPlayed: (s.seconds / 60) * profile.timeFactor * 0.6,
        });
        // What was not used goes back; an overshoot (a seed's first attempt always runs) is charged to the bosses after.
        fightSeconds += purse.seconds;
        if (out.aborted && out.result.verdict === "ok") {
          // A complete measurement inside the window stands; only the search for a better one was cut.
          issues.push(issue("human.unproven", `bosses[${bi}]`, `The clock cut the balancing of ${s.ref} short after ${out.rounds} rounds; the last complete measurement (inside the window) was kept.`));
        } else if (out.aborted) {
          unproven = true;
          unmeasured = true;
          untested.push(s.ref);
          issues.push(issue("human.boss_unmeasured", `bosses[${bi}]`, `The clock ran out while ${s.ref} was being fought as the ${profile.id} profile (the stage's outer limit of ${Math.round((hardEnd - t0) / 1000)} s).`, `Verify again; if it repeats, lower ${s.ref}'s toughness so its fights are shorter.`));
          return;
        }
        // Said plainly on the report: the fight as written was beyond this player and was made easier.
        if (out.before.verdict === "hard" && out.result.verdict !== "unproven" && (out.hp < (balance0[`${s.ref}.hp`] ?? 1) || out.damage < (balance0[`${s.ref}.damage`] ?? 1))) out.result.eased = true;
        bosses.push(out.result);
        if (out.result.verdict === "unproven") {
          // The fighting budget ran out before every seed's chain of attempts was complete: seeds that were cut had not
          // won, so nothing is known, and that is not "too hard" either.
          unproven = true;
          const k = out.result.judged ?? 0;
          issues.push(issue("human.unproven", `bosses[${bi}]`, k
            ? `${s.ref} was only partly tested for the ${profile.id} profile: ${k} of ${seeds} seeds finished their tries; the budget of simulated fighting time (${Math.round(share)} s for this boss) cut the rest before they had won.`
            : `${s.ref} could not be judged for the ${profile.id} profile: the budget of simulated fighting time (${Math.round(share)} s for this boss) ran out before any of the ${seeds} seeds finished its tries.`));
        }
        const was = { hp: balance[`${s.ref}.hp`] ?? 1, dmg: balance[`${s.ref}.damage`] ?? 1 };
        if (out.hp !== was.hp || out.damage !== was.dmg) {
          changed = true;
          if (out.hp === 1) delete balance[`${s.ref}.hp`];
          else balance[`${s.ref}.hp`] = out.hp;
          if (out.damage === 1) delete balance[`${s.ref}.damage`];
          else balance[`${s.ref}.damage`] = out.damage;
          issues.push(issue("human.balanced", `bosses[${bi}]`,
            `For the ${profile.id} profile ${s.ref} was ${out.before.verdict === "ok" ? "outside its time window" : out.before.verdict} (won by ${Math.round(out.before.wonShare * 100)}% of seeds, usual try ${out.before.tries}, ${out.before.seconds}s); now health x${out.hp}, damage x${out.damage}: won by ${Math.round(out.result.wonShare * 100)}%, usual try ${out.result.tries}, ${out.result.seconds}s.`));
        }
        const b = out.result;
        if (b.verdict === "hard") {
          issues.push(issue("human.boss_hard", `bosses[${bi}]`,
            `${s.ref} is too hard for ${LABEL[difficulty]} game: over ${seeds} seeds the ${profile.id} profile won ${Math.round(b.wonShare * 100)}% of the time within ${triesToMeasure(profile, pass)} tries (usual winning try ${b.tries}; the target is try ${pass.tries[0]} to ${pass.tries[1]}), even at health x${out.hp} and damage x${out.damage}.`,
            `Lower ${s.ref}'s toughness or its attacks' power and speed, give its phases fewer attacks, or put a heal before the fight.`));
        } else if (b.verdict === "trivial") {
          issues.push(issue("human.boss_trivial", `bosses[${bi}]`,
            `${s.ref} is too easy for ${LABEL[difficulty]} game: the ${profile.id} profile usually won at try ${b.tries} (the target is try ${pass.tries[0]} to ${pass.tries[1]}; ${Math.round(b.firstTryShare * 100)}% of seeds at the first try) losing ${b.hpLostPct}% of its health, even at health x${out.hp} and damage x${out.damage}.`,
            `Raise ${s.ref}'s toughness or its attacks' power, or add an attack to a phase.`));
        }
      });

      // The game must still end with the person's numbers: the mid bot replays from the first boss, and
      // where it cannot (a tough game can be beyond it), the person's own playthrough below is the proof.
      let ended = !changed && !lostAtBoss;
      let midNote = "";
      if (!ended && starts[0] && !unmeasured && !issues.some((i) => i.code === "human.boss_hard")) {
        const again = playFrom(spec, world, main.seed, balance, d.hints, starts[0].at, ctx.options.maxSeconds);
        ctx.report.playtests.push(again.result);
        ended = again.result.outcome === "won";
        midNote = again.result.outcome;
      }
      ctx.report.balance = balance;

      // 2. The whole game, once, as that person.
      const regions: HumanRegionResult[] = [];
      const stages: Record<string, number> = {};
      let minutes = 0;
      let tightJumps = 0;
      let skipped = false;
      /** What the person's whole playthrough came to, in plain words, when it did not end in a win. */
      let unfinished = "";
      const cap = playCap(spec, ctx.options.maxSeconds) * profile.timeFactor;
      /** The multipliers as the playthrough met them: region easing works from these, once. */
      const entering = { ...balance };
      let easedNote = "";
      const cost = main.run.ms * profile.timeFactor * 2.5;
      if (!unmeasured && !issues.some((i) => i.code === "human.boss_hard")) {
        if (performance.now() + cost > hardEnd) {
          // Clock-gated in every case. (Region easing and the shop check below only happen when the playthrough ran.)
          unproven = true;
          skipped = true;
          issues.push(issue("human.unproven", "", `No time was left to play the whole game as the ${profile.id} profile (about ${Math.round(cost)} ms needed, ${Math.max(0, Math.round(hardEnd - performance.now()))} ms left); the fights were measured, the regions and shop prices were not checked for this player.`));
        } else {
          const human = new Human(profile, main.seed);
          const { bot, run } = playthrough(spec, world, { seed: main.seed, skill: TEMPER[profile.id], balance, hints: d.hints, maxSeconds: cap, maxBossAttempts: profile.bossTries, human });
          const r = run.result;
          r.profile = profile.id;
          ctx.report.playtests.push(r);
          if (r.outcome === "won") {
            ended = true;
            minutes = r1(r.seconds / 60);
          } else {
            // Not a finished game: the report must not say it was, and nothing should be borrowed from it as proven.
            unproven = true;
            const lost = Object.entries(r.bossFights).find(([, f]) => !f.won);
            const name = (ref: string) => spec.bosses.find((b) => b.id === ref)?.name ?? ref;
            unfinished = r.outcome === "lost" && lost ? `gave up on ${name(lost[0])} after ${tries(Math.max(1, lost[1].attempts - 1))} when playing the whole game` : r.outcome === "lost" ? "lost the game when playing it through" : "did not get to the end when playing it through";
          }
          for (const [id, g] of Object.entries(run.regions)) {
            const ri = spec.regions.findIndex((x) => x.id === id);
            const reg = spec.regions[ri];
            if (!reg || reg.boss) continue;
            const verdict: HumanVerdict = g.deaths > pass.regionFalls ? "hard" : "ok";
            regions.push({ id, falls: g.deaths, verdict });
            if (verdict === "hard") {
              // Ease the region's enemies for the person, as the balance stage does for the mid bot.
              const mul = r2(clamp(1 / (1 + g.deaths - pass.regionFalls), 0.4, 0.85));
              // One easing per enemy per run: the strongest any of its regions asks for, never the product, and
              // not below the balance stage's own floor.
              const eased: string[] = [];
              for (const e of reg.enemies) {
                const k = `${e.enemy}.damage`;
                const was = entering[k] ?? 1;
                const next = r2(Math.min(was, Math.max(REGION_FLOOR, was * mul)));
                balance[k] = Math.min(balance[k] ?? 1, next);
                eased.push(`${e.enemy} x${balance[k]}`);
              }
              easedNote = eased.join(", ");
              issues.push(issue("human.region_hard", `regions[${ri}]`, `${id} cost the ${profile.id} profile ${g.deaths} falls in one playthrough (the limit for ${LABEL[difficulty]} game is ${pass.regionFalls}); its enemies' damage is now ${easedNote} (not played again with it).`,
                `Lower ${id}'s difficulty or thin its enemy mix.`));
            }
          }
          const ss = [...bot.stageStarts].sort((a, b) => a.seconds - b.seconds);
          ss.forEach((s, i) => {
            stages[`${s.quest}:${s.stage}`] = r1((ss[i + 1]?.seconds ?? r.seconds) - s.seconds);
          });
          tightJumps = bot.tightJumps.length;
          for (const j of bot.tightJumps) {
            const at = placePath(spec, world, j.area, j.x, j.y);
            issues.push(issue("human.jump_tight", at.path, `A jump the way needs in ${at.where} was missed again and again by the ${profile.id} profile: it only lands with near-perfect timing.`,
              "Lower the ledge or narrow the gap there, or move the ability that makes it easy earlier."));
          }
          if (r.outcome === "won") {
            const stated = spec.meta.minutes * profile.timeFactor;
            if (minutes > stated) issues.push(issue("human.over_budget", "meta.minutes", `The ${profile.id} profile needed ${minutes} minutes; the game says ${spec.meta.minutes} (a person may take up to ${r1(stated)}).`, "Shorten the way or raise meta.minutes."));
            const fixed = structuredClone(spec);
            const shops = shopIssues(fixed, bot.wallet, { fix: true });
            if (shops.some((i) => i.fixed)) ctx.spec = fixed;
            issues.push(...shops.map((i) => ({ ...i, message: i.message.replace("the mid-skill bot", `the ${profile.id} profile`) })));
          } else if (r.outcome === "lost" && spec.lose.timeLimit > 0 && r.seconds >= spec.lose.timeLimit - 1) {
            issues.push(issue("human.timer_tight", "lose.timeLimit", `The game's time limit of ${spec.lose.timeLimit}s ran out on the ${profile.id} profile (the mid-skill bot needed ${Math.round(main.run.result.seconds)}s).`, "Raise the time limit or shorten the way."));
          } else if (r.outcome === "lost") {
            const st = r.stuck;
            const boss = Object.entries(r.bossFights).find(([, f]) => !f.won);
            const bi = boss ? spec.bosses.findIndex((b) => b.id === boss[0]) : -1;
            // The fights said it could be won; a playthrough that lost it anyway is worth a warning, not a rebuild.
            issues.push(issue("human.stuck", bi >= 0 ? `bosses[${bi}]` : "", `Playing the whole game, the ${profile.id} profile gave up${boss ? ` on ${boss[0]} after ${boss[1].attempts - 1} tries` : ""}${st ? ` (${st.note})` : ""}.`));
          } else {
            const st = r.stuck;
            const at = st ? placePath(spec, world, st.area, st.x, st.y) : { path: "", where: "" };
            issues.push(issue("human.stuck", at.path, `Playing the whole game, the ${profile.id} profile did not finish (${r.outcome}${st ? ` at ${at.where} on "${st.objective}": ${st.note}` : ""}); the mid-skill bot did.`));
          }
          ctx.report.balance = balance;
        }
      }

      if (!ended && !unmeasured && !issues.some((i) => i.code === "human.boss_hard")) {
        issues.push(issue("balance.failed", "", `With the multipliers found for the ${profile.id} profile (${JSON.stringify(balance)}) neither the mid-skill bot (${midNote || "not run"}) nor the ${profile.id} profile finished the game.`, "Lower the bosses' toughness or attack power, or give the player a heal before the fight."));
      }
      const worst = (xs: HumanVerdict[]): HumanVerdict => (xs.includes("hard") ? "hard" : unproven ? "unproven" : xs.includes("trivial") ? "trivial" : "ok");
      // A hard region was eased and not played again: that is unproven for the whole, not a boss that cannot be beaten.
      if (regions.some((r) => r.verdict === "hard")) unproven = true;
      const verdict = worst(bosses.map((b) => b.verdict));
      const report: HumanReport = {
        version: 1, difficulty, profile: profile.id, seeds, bosses, regions, stages, tightJumps, minutes, verdict,
        line: humanLine(spec, difficulty, profile, bosses, minutes, verdict, unfinished || (skipped ? "skipped" : ""), untested), ms: Math.round(performance.now() - t0),
      };
      ctx.report.human = report;
      ctx.report.issues.push(...issues);
    });
  },
};
