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
  HAZARD_EASE, HUMAN, TEST_PLAYER, TEST_PLAYER_NOTE, HUMAN_BOSS_SECONDS, HUMAN_STEER, HUMAN_BUDGET_MS, HUMAN_FIGHT_CAP, HUMAN_FIGHT_SECONDS, HUMAN_PASS, HUMAN_SEEDS, PROFILE_FOR, type BuiltWorld, type Difficulty, type GameSpec, type HumanBossResult, type HumanPass,
  type HumanProfile, type HumanRegionResult, type HumanReport, type HumanVerdict, type Injection, type Issue,
} from "@gen/spec";
import type { VerifyStage } from "../../pipeline";
import { playFrom, stepBack } from "../balance";
import { easeHazards, enemyCost, fallsAllowed, fellWords, hazardFalls, hazardWords } from "../hurt";
import type { PlaytestRun } from "../bot";
import type { PlanHints } from "../brain";
import { endedAtBoss, playthrough, shopIssues } from "../playtest";
import { dyn, issue, placePath, playCap, timed, worldFor } from "../shared";
import { calibrate, calibrationNote } from "./calibrate";
import { humanOn } from "./on";
import { TEMPER, humanFight, type HumanFight } from "./fight";
import { Human } from "./human";
import { bossAdds, hasAdds, withAdds } from "./adds";
import { shareOf } from "./split";
import { shopPriceIssues } from "./shops";
import { easeWaves, judgeWaves, waveIssues } from "./waves";
import { injectedStart, requiredBosses } from "./unmet";
import { because, keepOf } from "../keep";

// (Not imported from ../../pipeline: a value import from there would make this file part of an import cycle.)
const hasErrors = (issues: readonly Issue[]) => issues.some((i) => i.severity === "error" && !i.fixed);
/** A boss proven too hard for the profile: nothing after it is worth confirming with these numbers. */
const tooHard = (i: Issue) => i.code === "human.boss_hard" || i.code === "human.boss_floor_hard";
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const r1 = (v: number) => Math.round(v * 10) / 10;
const r2 = (v: number) => Math.round(v * 100) / 100;
const median = (xs: number[]) => {
  if (!xs.length) return 0;
  const s = [...xs].sort((a, b) => a - b);
  return s.length % 2 ? s[(s.length - 1) / 2]! : (s[s.length / 2 - 1]! + s[s.length / 2]!) / 2;
};
const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);

export { judgeBoss, steerHumanBoss, triesToMeasure, type HumanBossBalance, type SteerOptions } from "./judge";
import { judgeBoss, steerHumanBoss, triesToMeasure, type HumanBossBalance, type SteerOptions } from "./judge";

/** The balance keys steering a boss can write: its health and damage and its adds' (adds.ts). */
function bossKeys(spec: GameSpec, ref: string): string[] {
  const a = bossAdds(spec, ref);
  return [`${ref}.hp`, `${ref}.damage`, ...(a.minions.length ? [`${ref}.minions`] : []), ...a.arena.map((e) => `${e}.damage`)];
}

/** Why a boss judged at its stored numbers is re-tuned, in one plain sentence ("hard" verdicts only). */
export function hardWhy(name: string, who: string, b: HumanBossResult, seeds: number, limit: number, pass: HumanPass): string {
  const won = Math.round(b.wonShare * (b.judged ?? seeds));
  if (b.wonShare < pass.winShare) return `${who} could not beat ${name} at the stored numbers: ${won} of ${b.judged ?? seeds} seeds won within ${tries(limit)}`;
  if (b.tries > pass.tries[1]) return `${who} usually beat ${name} only on try ${Math.round(b.tries)} at the stored numbers, later than the difficulty allows (try ${pass.tries[0]} to ${pass.tries[1]})`;
  return `${who}'s winning fights with ${name} took about ${Math.round(b.seconds)} seconds at the stored numbers, too long for the difficulty`;
}

export function balanceHumanBoss(spec: GameSpec, world: BuiltWorld, ref: string, start: Injection, base: Record<string, number>, profile: HumanProfile, pass: HumanPass, seed: number, hints: PlanHints, o: SteerOptions): HumanBossBalance {
  const limit = triesToMeasure(profile, pass);
  // What fights beside the boss and can be softened on its own (study issue #52); the caller may switch it off.
  const adds = bossAdds(spec, ref);
  const steerAdds = o.adds !== false && hasAdds(adds);
  const measure = (hp: number, dmg: number, probe = false, mul = 1) =>
    Array.from({ length: probe ? 1 : o.seeds }, (_, i) => humanFight(spec, world, ref, start, { ...withAdds(base, ref, adds, steerAdds ? mul : 1), [`${ref}.hp`]: hp, [`${ref}.damage`]: dmg }, profile, seed * 31 + i, hints, {
      tries: probe ? 1 : limit, minutesPlayed: o.minutesPlayed, cap: pass.seconds[1] * 2, hopeless: 40, deadline: o.deadline, purse: o.purse, gunner: o.gunner,
    }));
  // Where the boss's first summoning phase begins: attempts lost before it never met its summons.
  const phases = spec.bosses.find((b) => b.id === ref)?.phases ?? [];
  const k = phases.findIndex((p) => p.attacks.some((x) => !!x.minion));
  const summonsFrom = k < 0 ? undefined : k === 0 ? 100 : phases[k - 1]!.untilHpPct;
  return steerHumanBoss(ref, base, measure, pass, limit, { ...o, adds: steerAdds, stopWhenSame: true, ...(steerAdds && summonsFrom !== undefined ? { summonsFrom } : {}) });
}

/**
 * A boss steering left at a floor of its multipliers (study issue #52, follow-up; code review 5, M5).
 *
 * - `human.boss_floor_hard` (error): the boss's own health AND damage are at their floors (HUMAN_STEER) and the fight
 *   is still too hard (or short of the difficulty's first-try range): multipliers cannot make this the fight the
 *   difficulty promises, so the game must not ship as a different one; the ladder answers it at the fight (summons,
 *   then the boss's tiers). Only then: adds at their floor alone, or a search that stopped, prove nothing (a cut search
 *   is `human.unproven`).
 * - `human.boss_floor` (warning): the fight is inside the window only with some multiplier (its health, its damage or
 *   its adds') at its floor.
 */
export function bossFloorIssue(spec: GameSpec, ref: string, out: HumanBossBalance, bi: number, pass: HumanPass, difficulty: Difficulty): Issue | null {
  const v = out.result.verdict;
  if (v === "unproven") return null;
  const short = v === "hard" || out.result.firstTryShare < pass.firstTry[0];
  if (!(out.floor && short) && !(out.clamped && v !== "hard")) return null;
  const a = bossAdds(spec, ref);
  const share = Math.round(100 * shareOf(out.split, "summons", "arena"));
  const top = Object.entries(out.split.refs).sort((x, y) => y[1] - x[1]).map(([k]) => k);
  const what = top.length ? top.join(", ") : [...a.minions, ...a.arena, ...a.shared].join(", ");
  const summons = (spec.bosses.find((b) => b.id === ref)?.phases ?? []).some((p) => p.attacks.some((x) => !!x.minion));
  const hint = summons || what
    ? `${share}% of the damage in this fight came from ${what || "what fights beside the boss"}: take the summon out of ${ref}'s phases (or give its shield pylons instead of minions), then lower ${ref}'s toughness and attack tiers.`
    : `Lower ${ref}'s toughness or its attacks' power and speed, or give its phases fewer attacks.`;
  const at = `health x${out.hp}, damage x${out.damage}${out.adds !== 1 ? `, its summons and arena enemies x${out.adds}` : ""}`;
  if (out.floor && short) {
    const b = out.result;
    const how = v === "hard"
      ? b.wonShare < pass.winShare
        ? `the profile won ${Math.round(b.wonShare * 100)}% of seeds (the difficulty asks for ${Math.round(pass.winShare * 100)}%)`
        : b.tries > pass.tries[1]
          ? `the profile usually won only at try ${b.tries} (the target is try ${pass.tries[0]} to ${pass.tries[1]})`
          : `the profile's winning fights took about ${Math.round(b.seconds)} seconds, too long for the difficulty`
      : `${Math.round(b.firstTryShare * 100)}% of seeds won at the first try, the range is ${Math.round(pass.firstTry[0] * 100)} to ${Math.round(pass.firstTry[1] * 100)}%`;
    return issue("human.boss_floor_hard", `bosses[${bi}]`,
      `${ref} is still too hard for ${LABEL[difficulty]} game with its own health and damage at their floors (${at}): ${how}. Multipliers cannot ease it further: what decides it is in the fight itself.`, hint);
  }
  return issue("human.boss_floor", `bosses[${bi}]`, `The fight with ${ref} is inside the window only with a multiplier at its floor (${at}): what else in the arena does the damage?`, hint);
}

/** Write a steered boss into the balance (its health, damage and adds' keys); true when anything changed. */
export function applyBoss(balance: Record<string, number>, spec: GameSpec, ref: string, out: HumanBossBalance): boolean {
  const before = JSON.stringify(balance);
  const next = withAdds(balance, ref, bossAdds(spec, ref), out.adds);
  for (const k of Object.keys(balance)) delete balance[k];
  Object.assign(balance, next);
  if (out.hp === 1) delete balance[`${ref}.hp`];
  else balance[`${ref}.hp`] = out.hp;
  if (out.damage === 1) delete balance[`${ref}.damage`];
  else balance[`${ref}.damage`] = out.damage;
  return JSON.stringify(balance) !== before;
}

/**
 * A boss left without a complete answer ships no harder than written (integration review, A2): its health and damage
 * multipliers at most 1, whatever an earlier balance or a stored game held, and whatever the search had already eased
 * (`eased`, lower numbers only) kept. Writes the balance.
 */
export function noHarderThan(balance: Record<string, number>, ref: string, eased?: { hp: number; damage: number }): void {
  for (const [k, v] of [["hp", eased?.hp], ["damage", eased?.damage]] as const) {
    const key = `${ref}.${k}`;
    const next = Math.min(balance[key] ?? 1, v ?? 1, 1);
    if (next >= 1) delete balance[key];
    else balance[key] = next;
  }
}

/**
 * Numbers nobody proved (the next easier step after a cut search, a too-hard measurement a cut left above the
 * floors, or any other unproven result, such as a probe's step whose measurement the purse cut: second read, B-1)
 * never ship harder than written on either axis: a hard probe on a short loss can raise health to x2.5.
 */
export function unprovenNoHarder(out: HumanBossBalance): void {
  if (!out.untested && !out.measuredHard && out.result.verdict !== "unproven") return;
  out.hp = Math.min(out.hp, 1);
  out.damage = Math.min(out.damage, 1);
}

/** One easing step after a lost playthrough: damage x EASE_STEP, or health with the damage at its floor; null when both are at their floors. */
function easeStep(hp0: number, dmg0: number): { hp: number; dmg: number } | null {
  const atFloor = dmg0 <= HUMAN_STEER.damage[0] + 1e-9;
  const hp = atFloor ? Math.max(HUMAN_STEER.hp[0], r2(hp0 * EASE_STEP)) : hp0;
  const dmg = atFloor ? dmg0 : Math.max(HUMAN_STEER.damage[0], r2(dmg0 * EASE_STEP));
  return hp === hp0 && dmg === dmg0 ? null : { hp, dmg };
}

export function sayWhatShips(bosses: HumanBossResult[], balance: Record<string, number>): void {
  for (const b of bosses) if (b.eased && ![`${b.ref}.hp`, `${b.ref}.damage`].some((k) => (balance[k] ?? 1) < 1)) delete b.eased;
}

const setKey = (balance: Record<string, number>, key: string, v: number) => {
  if (v === 1) delete balance[key];
  else balance[key] = v;
};

/**
 * A boss a whole playthrough lost to (integration review, A3): eased one step and measured again (`measure`, which
 * returns undefined when there is no time). Re-measured inside the window or easier ("ok"): those tested numbers ship.
 * Re-measured too hard ("hard"): the measured numbers never ship; one more easier step does, untested. Not re-measured,
 * or unproven ("untested"): the eased step ships, untested. Every untested exit is no harder than written on both axes.
 * Writes the balance; `shipped` is what it now holds for the boss. Exported for tests.
 */
export function easeBossAfterLoss(balance: Record<string, number>, ref: string, measure: () => HumanBossResult | undefined):
  { outcome: "floor" | "ok" | "hard" | "untested"; hp: number; dmg: number; again?: HumanBossResult; shipped: { hp: number; dmg: number } } {
  const kh = `${ref}.hp`;
  const kd = `${ref}.damage`;
  const hp0 = balance[kh] ?? 1;
  const dmg0 = balance[kd] ?? 1;
  const first = easeStep(hp0, dmg0);
  if (!first) return { outcome: "floor", hp: hp0, dmg: dmg0, shipped: { hp: hp0, dmg: dmg0 } };
  setKey(balance, kh, first.hp);
  setKey(balance, kd, first.dmg);
  const again = measure();
  if (again && (again.verdict === "ok" || again.verdict === "trivial")) return { outcome: "ok", ...first, again, shipped: { ...first } };
  let next = first;
  if (again?.verdict === "hard") next = easeStep(first.hp, first.dmg) ?? first;
  const shipped = { hp: Math.min(next.hp, 1), dmg: Math.min(next.dmg, 1) };
  setKey(balance, kh, shipped.hp);
  setKey(balance, kd, shipped.dmg);
  return { outcome: again?.verdict === "hard" ? "hard" : "untested", ...first, ...(again ? { again } : {}), shipped };
}

/**
 * Where a boss search stopped, for the too-hard and too-easy sentences. A result eased from numbers a complete
 * measurement found too hard (second read, M-1) says both, and that nothing between the two was tried.
 */
export function whereStopped(out: HumanBossBalance, budget: string): string {
  const stopped = out.cut === "rounds" ? `the search used all its ${out.rounds} rounds` : out.cut === "stall" ? "a step that changed nothing ended the search" : `${budget} ended the search`;
  if (out.hardFrom) return `at health x${out.hp} and damage x${out.damage}, eased from health x${out.hardFrom.hp} and damage x${out.hardFrom.damage}, which was too hard${out.cut ? `; ${stopped}` : ""}; numbers between the two were not tried`;
  return out.cut ? `at health x${out.hp} and damage x${out.damage}, where ${stopped}; harder numbers were not tried` : `even at health x${out.hp} and damage x${out.damage}`;
}

/** Takes a boss's untested sentence off the list: a later re-measure says what holds instead (one sentence per boss, second read m-2). */
export function dropUntested(list: EasedUntested[], ref: string): void {
  const j = list.findIndex((e) => (typeof e === "string" ? e : e.ref) === ref);
  if (j >= 0) list.splice(j, 1);
}

/** The default purse of simulated boss fighting for a game with `bosses` fights to measure (HUMAN_FIGHT_CAP). */
export const humanPurse = (bosses: number): number => Math.min(HUMAN_FIGHT_CAP, Math.max(HUMAN_FIGHT_SECONDS, bosses * HUMAN_BOSS_SECONDS));

/** The easing step after a whole playthrough lost to a boss: the damage cap of a too-hard steering round. */
const EASE_STEP = 0.7;

/** Enemy damage multipliers are not eased below this (the balance stage's own floor for regions). */
const REGION_FLOOR = 0.35;

/** The outer wall-clock limit of the stage, in multiples of its nominal budget: only a machine many times slower than expected reaches it. */
const OUTER_LIMIT = 20;

const LABEL: Record<Difficulty, string> = { relaxed: "a relaxed", standard: "a balanced", tough: "a tough" };
const WHO: Record<HumanProfile["id"], string> = { newcomer: "newcomer", average: "average player", practised: "practised player" };
const ordinal = (n: number) => (n <= 1 ? "first" : n === 2 ? "second" : n === 3 ? "third" : `${n}th`);

/** One plain sentence for the creator. */
/**
 * One plain sentence for the creator. It says "finished" only when the person's whole playthrough was won
 * (`minutes` > 0); `unfinished` says in plain words what happened otherwise ("skipped" when it was not played).
 */
const tries = (n: number) => `${n} ${n === 1 ? "try" : "tries"}`;

/**
 * Why a boss ships at numbers nobody tested after a search found only too-hard ones: the clock, the purse or the rounds
 * ("time"), a following round in which the test player never reached the fight on some seeds ("idle"), a step that
 * changed nothing ("stall"), or a re-measure after a lost playthrough that was still too hard ("lossHard").
 */
export type UntestedWhy = { kind: "time" } | { kind: "idle"; seeds: number } | { kind: "stall" } | { kind: "lossHard" };
/** A boss shipped untested: its ref alone (said as "time"), or with the true reason. */
export type EasedUntested = string | { ref: string; why: UntestedWhy };

/** The creator's sentence for a boss shipped at the next easier step, untested; it names what really happened. */
export function untestedSaid(name: string, why: UntestedWhy = { kind: "time" }): string {
  switch (why.kind) {
    case "idle":
      return `${name} was too hard in our last complete test; in the next one the test player never reached the fight on ${why.seeds} ${why.seeds === 1 ? "seed" : "seeds"}, so we made it easier and did not test that version.`;
    case "stall":
      return `${name} was too hard in our last test, and a step that eased it changed nothing in how the fights went, so we made it easier and did not test that version.`;
    case "lossHard":
      return `${name} was too hard in our last test, and still too hard when we tested it again made easier, so we made it easier once more and did not test that version.`;
    default:
      return `${name} was too hard in our last test, so we made it easier again; we ran out of time to test that version.`;
  }
}

/**
 * `_firstEased` is kept for the call shape only: the "eased from the first playthrough" sentence was taken out (no
 * caller can reach it: with the human stage on the balance stage writes no boss keys, and a stored balance comes only
 * through VerifyOptions.keep, which nothing outside tests passes). `notAsWritten`: eased bosses whose lost measurement
 * was not at the numbers as written (a stored balance, or the steered numbers a whole playthrough lost to).
 */
export function humanLine(spec: GameSpec, difficulty: Difficulty, profile: HumanProfile, bosses: HumanBossResult[], minutes: number, verdict: HumanVerdict, unfinished = "", untested: readonly string[] = [], easedUntested: readonly EasedUntested[] = [], _firstEased: readonly string[] = [], hardRegions: readonly HumanRegionResult[] = [], notAsWritten: readonly string[] = [], testedHarder: readonly string[] = []): string {
  const refs = easedUntested.map((e) => (typeof e === "string" ? e : e.ref));
  const line = humanLineCore(spec, difficulty, profile, bosses, minutes, verdict, unfinished, untested.concat(), refs, hardRegions, notAsWritten);
  // A boss shipped at the next easier step after a cut search (integration ruling): said in the creator's words.
  const said = easedUntested.map((e) => (typeof e === "string" ? untestedSaid(spec.bosses.find((b) => b.id === e)?.name ?? e) : untestedSaid(spec.bosses.find((b) => b.id === e.ref)?.name ?? e.ref, e.why)));
  if (testedHarder.length) {
    const names = testedHarder.map((ref) => spec.bosses.find((b) => b.id === ref)?.name ?? ref);
    said.push(`${names.join(" and ")} ${names.length > 1 ? "were" : "was"} tested at harder numbers than the game has: the whole game could not be finished at those, so they were taken back.`);
  }
  return said.length ? `${line} ${said.join(" ")}` : line;
}

function humanLineCore(spec: GameSpec, difficulty: Difficulty, profile: HumanProfile, bosses: HumanBossResult[], minutes: number, verdict: HumanVerdict, unfinished: string, untested: readonly string[], skip: readonly string[], hardRegions: readonly HumanRegionResult[] = [], notAsWritten: readonly string[] = []): string {
  bosses = bosses.filter((b) => !skip.includes(b.ref));
  const head = `Playtested for ${LABEL[difficulty]} game`;
  // Says what kind of test player it was, once; never a claim about people (integration review, wording).
  // `our test player (average skill)`, and once, after the first mention, what a test player is (TEST_PLAYER_NOTE).
  let introduced = false;
  const who = (end = false) => {
    if (introduced) return "that player";
    introduced = true;
    return `our ${TEST_PLAYER[profile.id]}, ${TEST_PLAYER_NOTE}${end ? "" : ","}`;
  };
  const judged = bosses.filter((b) => b.verdict !== "unproven");
  const last = judged[judged.length - 1];
  const name = (ref: string) => spec.bosses.find((b) => b.id === ref)?.name ?? ref;
  const parts: string[] = [];
  if (last) {
    const hard = judged.find((b) => b.verdict === "hard");
    // A fight usually won, but later than the difficulty allows (human.boss_floor_hard), says so rather than "could not beat".
    if (hard && hard.wonShare >= HUMAN_PASS[difficulty].winShare && hard.tries <= HUMAN_PASS[difficulty].tries[1]) parts.push(`${who()} usually beat ${name(hard.ref)} only on the ${ordinal(Math.round(hard.tries))} try (too late for ${LABEL[difficulty]} game)`);
    else if (hard) parts.push(`${who()} could not beat ${name(hard.ref)} in ${tries(Math.max(1, Math.round(hard.tries) - 1))}`);
    else parts.push(`${who()} beat ${name(last.ref)} on the ${ordinal(Math.round(last.tries))} try in a test fight`);
  }
  // A region the test player found too hard (human.region_hard) is named next to the boss sentence (integration ruling 4).
  for (const r of hardRegions.filter((x) => x.verdict === "hard")) {
    const where = spec.regions.find((x) => x.id === r.id)?.name ?? r.id;
    parts.push(`${who()} fell ${fellWords(r.falls, r.hazards ?? {})}${where}`);
  }
  const played = !!unfinished && unfinished !== "skipped";
  if (minutes > 0) {
    // The fight was then met again inside a whole, won playthrough: say the simpler thing.
    if (parts.length && !judged.some((b) => b.verdict === "hard")) parts[0] = parts[0]!.replace(" in a test fight", "");
    parts.push(`${last ? "" : `${who()} `}finished in about ${Math.max(1, Math.round(minutes))} minutes`);
  } else if (played) parts.push(`${last ? "" : `${who()} `}${last ? "but " : ""}${unfinished}`);
  else if (unfinished === "skipped" && last) parts.push("the whole game was not played through for lack of time");
  // A boss whose test fights were cut (the clock, or the fighting budget on some seeds) is named: the line must not
  // read as a whole game played when a fight in it was never tested, or only partly. A game that was played and lost
  // says what happened (above), never "not played through" (integration review, A6).
  const never = untested.map(name);
  const partly = bosses.filter((b) => b.verdict === "unproven" && !untested.includes(b.ref)).map((b) => name(b.ref));
  if (never.length || partly.length) {
    const said: string[] = [];
    if (never.length) said.push(`${never.join(" and ")} ${never.length > 1 ? "were" : "was"} not tested with ${who(true)}`);
    if (partly.length) said.push(`${partly.join(" and ")} ${partly.length > 1 ? "were" : "was"} not fully tested for lack of time`);
    const tail = minutes > 0 || played ? "" : `, and the whole game was not played through`;
    return `${head}: ${parts.length ? `${parts.join(parts.some((x) => x.startsWith("but ")) ? ", " : " and ")}, but ` : ""}${said.join(", and ")}${tail}.`;
  }
  if (!parts.length) return verdict === "unproven" ? `${head}: there was no time to play it through with ${who(true)}.` : `${head}.`;
  // An honest label: a fight that had to be made easier than written is said to be so; "as written" only when the
  // measurement that was lost was at the numbers as written.
  const easedAll = judged.filter((b) => b.eased && b.verdict !== "hard");
  const eased = easedAll.filter((b) => !notAsWritten.includes(b.ref)).map((b) => name(b.ref));
  const easedLater = easedAll.filter((b) => notAsWritten.includes(b.ref)).map((b) => name(b.ref));
  let tail = eased.length ? ` ${eased.join(" and ")} ${eased.length > 1 ? "were" : "was"} made easier than written, because that player could not beat ${eased.length > 1 ? "them" : "it"} as written.` : "";
  if (easedLater.length) tail += ` ${easedLater.join(" and ")} ${easedLater.length > 1 ? "were" : "was"} made easier, because that player could not beat ${easedLater.length > 1 ? "them" : "it"} at the numbers first tried.`;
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
      const spec0 = ctx.spec;
      // Only a game the cheap proofs passed is worth a person's time.
      // A main run lost at a boss is still a game to tune: boss steering was left to this stage.
      const lostAtBoss = !!main && main.bot.bossStarts.length > 0 && endedAtBoss(main.run.result);
      const proven = d.balance?.recheck ? d.balance.recheck.result.outcome === "won" || endedAtBoss(d.balance.recheck.result) : main?.run.result.outcome === "won" || lostAtBoss;
      // (A brief requirement the game misses is the ladder's business, not a reason to skip the person.)
      // A stage replay that timed out although the whole run was won does not block either, as in the pipeline's own rule (stages/fixes.ts).
      const won = main?.run.result.outcome === "won";
      // A main run LOST at a boss left that boss to this stage (balance was told noBosses): the stage replays that
      // failed with the untuned boss (inject.quest_stage) are that same loss seen again, not a reason to leave the
      // boss untuned. The game still has to be finished below with the new numbers, or the report fails as before.
      // A run that ended stuck in a boss fight (a softlock or timeout while it fought the boss, the tough Blot of the
      // wave-4 table) is that same loss: its playtest finding is not a reason to leave the boss untuned either.
      const atBossFinding = (i: Issue) => lostAtBoss && (i.code === "playtest.softlock" || i.code === "playtest.timeout") && !!spec0.regions[Number(/^regions\[(\d+)\]/.exec(i.path)?.[1] ?? -1)]?.boss;
      if (!main || !proven || hasErrors(ctx.report.issues.filter((i) => i.code !== "checklist.fail" && !((won || lostAtBoss) && i.code === "inject.quest_stage") && !atBossFinding(i)))) return;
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
      // The caller's clock counts from the start of verification, not of this stage (code review 5, e13): the time
      // the playtests and balance took is already spent from what the caller gave.
      const hardEnd = Math.min(t0 + budget * OUTER_LIMIT, (ctx.startedAt ?? t0) + (ctx.options.human?.clockMs ?? Infinity));
      let unmeasured = false;
      /** Bosses the clock cut before or during their test fights: the creator's line names them. */
      const untested: string[] = [];
      /** Bosses shipped at the next easier step after a cut search found only too-hard numbers (never tested). */
      const easedUntested: EasedUntested[] = [];
      /** Eased bosses whose lost measurement was not at the numbers as written (humanLine's `notAsWritten`). */
      const notAsWritten: string[] = [];
      const testedHarder: string[] = [];
      const seeds = ctx.options.human?.seeds ?? HUMAN_SEEDS;
      const world = worldFor(ctx, main.seed);
      const balance: Record<string, number> = { ...ctx.report.balance };
      const issues: Issue[] = [];
      /** The multipliers before this stage steered anything. */
      const balance0 = { ...balance };
      const bosses: HumanBossResult[] = [];
      let changed = false;
      let unproven = false;
      /** A revision keeping its stored balance (../keep.ts): bosses it did not touch are judged at their stored numbers first. */
      const keep = keepOf(ctx);
      const lostTo = new Set(Object.entries(main.run.result.bossFights).filter(([, f]) => !f.won).map(([ref]) => ref));

      // 1. Fights: each boss the main run met, then each boss the game requires that it never met (study issue #54),
      // fought from an injected situation (unmet.ts) and balanced like the others.
      /** Bosses the win names that a main run lost at an earlier boss never reached (checked against the confirming run). */
      const unreached: { ref: string; bi: number; note: Issue }[] = [];
      const starts = [...main.bot.bossStarts].sort((a, b) => a.seconds - b.seconds);
      const fightList: { ref: string; at: Injection; seconds: number; injected?: boolean }[] = [...starts];
      for (const { ref, need } of requiredBosses(spec)) {
        if (starts.some((s) => s.ref === ref)) continue;
        const bi = spec.bosses.findIndex((b) => b.id === ref);
        const at = injectedStart(spec, world, main.bot.stageStarts, ref);
        const why = need === "win" ? "the win condition names it" : need === "quest" ? "a main quest's stage asks for it" : "a boss gate waits on it";
        const what = won ? "the game was won without fighting it" : "the playthrough never reached it";
        const note = issue("human.boss_unmet", `bosses[${bi}]`,
          `${ref} is required (${why}) but the main playthrough never met it: ${what}. ${at ? `It was fought from an injected situation instead (in its area, with what the run held at its latest stage start${won ? "" : " there"} and what beating the bosses before it gives).` : "It has no place in the built world, so it was not fought."}`,
          need === "win" && won
            ? `Make sure nothing finishes the main quest before ${ref} is beaten (a talk's advance_quest, an item, a rule), or end the game at that fight.`
            : `Put ${ref} on the way the main quest leads, or drop the stage or gate that names it.`,
          // A won run that skipped the boss the win names has a hollow win: an error. A run lost at an earlier boss
          // never got this far, which says nothing of this boss: a warning, and the run that confirms the eased
          // numbers below must meet it (unreached), or the error comes back.
          need === "win" && (won || !lostAtBoss) ? "error" : "warn");
        issues.push(note);
        if (need === "win" && !won && lostAtBoss) unreached.push({ ref, bi, note });
        if (at) fightList.push({ ref, ...at, injected: true });
      }
      // The purse of simulated fighting time grows with the bosses to fight (code review 5): four bosses sharing the
      // one-boss purse stopped steering after two measurements, well above the multipliers' floor.
      let fightSeconds = ctx.options.human?.fightSeconds ?? humanPurse(fightList.length);
      // What a boss whose search the purse would end off its window may still draw on, once (code review 5, B1): the
      // default purse grows up to HUMAN_FIGHT_CAP; a purse the caller set is its own ceiling.
      const ceiling = ctx.options.human?.fightSeconds ?? HUMAN_FIGHT_CAP;
      /** Simulated seconds the bosses before this one cost (overshoots and extensions included). */
      let spent = 0;
      /**
       * A boss the clock left without a complete answer ships no harder than written (integration review, A2): its
       * health and damage multipliers at most 1, whatever an earlier balance or a stored game held, and whatever the
       * search had already eased (`eased`, lower numbers only) kept.
       */
      const noHarderThanWritten = (ref: string, eased?: { hp: number; damage: number }) => noHarderThan(balance, ref, eased);
      fightList.forEach((s, k) => {
        const bi = spec.bosses.findIndex((b) => b.id === s.ref);
        if (bi < 0) return;
        if (performance.now() > hardEnd) {
          // Only when the machine is several times slower than the stage allows for: a boss nobody measured is not a proven game.
          noHarderThanWritten(s.ref);
          unproven = true;
          unmeasured = true;
          untested.push(s.ref);
          issues.push(issue("human.boss_unmeasured", `bosses[${bi}]`, `The clock ran out before ${s.ref} could be fought as the ${profile.id} profile (the stage's outer limit, ${Math.max(0, Math.round((hardEnd - t0) / 1000))} s from its start).`, `Verify again; if it repeats, lower ${s.ref}'s toughness so its fights are shorter.`));
          return;
        }
        // Each boss gets its share of the simulated fighting time that is left.
        const share = Math.min(HUMAN_BOSS_SECONDS, Math.max(0, fightSeconds) / (fightList.length - k));
        const purse = { seconds: share };
        fightSeconds -= share;
        if (keep && !keep.touched.has(s.ref)) {
          const who = `the ${WHO[profile.id]}`;
          const name = spec.bosses[bi]!.name;
          if (lostTo.has(s.ref)) {
            because(keep, bossKeys(spec, s.ref), `the playtest bot lost to ${name} at the stored numbers`);
          } else {
            // One measurement at the stored numbers: a boss the edit did not touch keeps them unless they are too hard.
            const limit = triesToMeasure(profile, pass);
            const fights = Array.from({ length: seeds }, (_, i) => humanFight(spec, world, s.ref, s.at, balance, profile, main.seed * 31 + i, d.hints, {
              tries: limit, minutesPlayed: (s.seconds / 60) * profile.timeFactor * 0.6, cap: pass.seconds[1] * 2, hopeless: 40, deadline: hardEnd, purse,
            }));
            const at = judgeBoss(s.ref, fights, pass, limit);
            if (at.verdict !== "hard") {
              spent += share - purse.seconds;
              fightSeconds += purse.seconds;
              if (s.injected) at.from = "injected";
              bosses.push(at);
              if (at.verdict === "unproven") unproven = true;
              const said = at.verdict === "unproven"
                ? `${s.ref} kept its stored multipliers without a full judgement: the budget of simulated fighting time ran out before every seed finished its tries (${at.judged ?? 0} of ${seeds} did), and none of them showed it too hard.`
                : at.verdict === "trivial"
                  ? `${s.ref} kept its stored multipliers although ${who} usually won at try ${at.tries} (easier than ${LABEL[difficulty]} game asks): the edit did not touch it, so it is not made harder.`
                  : `${s.ref} kept its stored multipliers: ${who} usually won at try ${at.tries} over ${seeds} seeds.`;
              issues.push(issue("human.kept", `bosses[${bi}]`, said));
              return;
            }
            because(keep, bossKeys(spec, s.ref), hardWhy(name, who, at, seeds, limit, pass));
          }
        }
        // The bosses after this one keep what they would get (at most HUMAN_BOSS_SECONDS each); the rest of the ceiling
        // is this boss's extension.
        const later = fightList.length - k - 1;
        const extend = () => Math.max(0, ceiling - spent - share - Math.min(Math.max(0, fightSeconds), later * HUMAN_BOSS_SECONDS));
        const out = balanceHumanBoss(spec, world, s.ref, s.at, balance, profile, pass, main.seed, d.hints, {
          seeds, rounds: 5, purse, deadline: hardEnd, minutesPlayed: (s.seconds / 60) * profile.timeFactor * 0.6, extend,
        });
        // What was not used goes back (never the extension: it was drawn from above the game's purse); an overshoot
        // (the one attempt that crossed the purse) is charged to the bosses after.
        const extended = out.extended ?? 0;
        spent += share + extended - purse.seconds;
        fightSeconds += Math.min(purse.seconds, Math.max(0, purse.seconds - extended));
        // Numbers nobody proved (the next easier step after a cut search, or a too-hard measurement a cut left above the
        // floors) never ship harder than written on either axis (a hard probe on a short loss can raise health to x2.5).
        unprovenNoHarder(out);
        if (out.aborted && out.untested) {
          // The clock cut a search that had found only too-hard numbers: the next easier step ships, untested (below).
        } else if (out.aborted && out.result.verdict === "ok") {
          // A complete measurement inside the window stands; only the search for a better one was cut.
          issues.push(issue("human.unproven", `bosses[${bi}]`, `The clock cut the balancing of ${s.ref} short after ${out.rounds} rounds; the last complete measurement (inside the window) was kept.`));
        } else if (out.aborted) {
          // Nothing the search had already eased is lost, and nothing ships harder than written.
          noHarderThanWritten(s.ref, out);
          unproven = true;
          unmeasured = true;
          untested.push(s.ref);
          issues.push(issue("human.boss_unmeasured", `bosses[${bi}]`, `The clock ran out while ${s.ref} was being fought as the ${profile.id} profile (the stage's outer limit, ${Math.max(0, Math.round((hardEnd - t0) / 1000))} s from its start).`, `Verify again; if it repeats, lower ${s.ref}'s toughness so its fights are shorter.`));
          return;
        }
        // Said plainly on the report: the fight as written was beyond this player and was made easier.
        if (out.before.verdict === "hard" && out.result.verdict !== "unproven" && (out.hp < (balance0[`${s.ref}.hp`] ?? 1) || out.damage < (balance0[`${s.ref}.damage`] ?? 1))) {
          out.result.eased = true;
          // The fight lost first was at a stored balance, not at the numbers as written.
          if ((balance0[`${s.ref}.hp`] ?? 1) !== 1 || (balance0[`${s.ref}.damage`] ?? 1) !== 1) notAsWritten.push(s.ref);
        }
        bosses.push(out.result);
        const budget = `the budget of simulated fighting time (${Math.round(share)} s for this boss${extended ? `, extended once by ${Math.round(extended)} s` : ""})`;
        if (out.result.verdict === "unproven" && (out.measuredHard || out.untested)) {
          // Measured too hard, but the search ended before the floor (code review 5, B1): nobody may read "too hard"
          // into a search the budget stopped. Not fully tested; the creator's line names it.
          unproven = true;
          const b = out.result;
          const stop = out.aborted ? "the clock ended the search" : out.cut === "idle" ? `on ${out.idle ?? 0} seeds a try ran out of time before ${s.ref} was ever fought` : out.cut === "rounds" ? `the search used all its ${out.rounds} rounds` : out.cut === "stall" ? "a step that eased it changed nothing in how the fights went, and there was no budget left to try the floors" : `${budget} ended the search`;
          const why: UntestedWhy = out.aborted || out.cut === "purse" || out.cut === "rounds" ? { kind: "time" } : out.cut === "idle" ? { kind: "idle", seeds: out.idle ?? 0 } : out.cut === "stall" ? { kind: "stall" } : { kind: "time" };
          if (out.untested) easedUntested.push(why.kind === "time" ? s.ref : { ref: s.ref, why });
          issues.push(issue("human.unproven", `bosses[${bi}]`, out.untested
            ? `${untestedSaid(spec.bosses[bi]!.name, why)} Last test: the ${profile.id} profile won ${Math.round(b.wonShare * 100)}% of ${b.judged ?? seeds} seeds within ${triesToMeasure(profile, pass)} tries (usual winning try ${b.tries}), and ${stop}; it now ships at health x${out.hp} and damage x${out.damage}${out.adds !== 1 ? ` (its summons and arena enemies x${out.adds})` : ""}, the next easier step the search would have tried.`
            : `${s.ref} was not proven too hard for the ${profile.id} profile: at health x${out.hp} and damage x${out.damage}${out.adds !== 1 ? ` (its summons and arena enemies x${out.adds})` : ""} it won ${Math.round(b.wonShare * 100)}% of ${b.judged ?? seeds} seeds within ${triesToMeasure(profile, pass)} tries (usual winning try ${b.tries}; the target is try ${pass.tries[0]} to ${pass.tries[1]}), but ${stop}; easier numbers (down to health x${HUMAN_STEER.hp[0]}, damage x${HUMAN_STEER.damage[0]}) were not tried.`));
        } else if (out.result.verdict === "unproven" && out.idle) {
          // Tries that ran out of time before the boss was ever fought are not lost fights (B1 follow-up).
          unproven = true;
          issues.push(issue("human.unproven", `bosses[${bi}]`,
            `${s.ref} was only partly tested for the ${profile.id} profile: on ${out.idle} of ${seeds} seeds a try ran out of time (${Math.round(pass.seconds[1] * 2)} s) before ${s.ref} was ever fought or hurt, so those seeds say nothing; ${out.result.judged ?? 0} finished their tries.`));
        } else if (out.result.verdict === "unproven") {
          // The fighting budget ran out before every seed's chain of attempts was complete: seeds that were cut had not
          // won, so nothing is known, and that is not "too hard" either.
          unproven = true;
          const k = out.result.judged ?? 0;
          issues.push(issue("human.unproven", `bosses[${bi}]`, k
            ? `${s.ref} was only partly tested for the ${profile.id} profile: ${k} of ${seeds} seeds finished their tries; ${budget} cut the rest before they had won.`
            : `${s.ref} could not be judged for the ${profile.id} profile: ${budget} ran out before any of the ${seeds} seeds finished its tries.`));
        }
        if (s.injected) out.result.from = "injected";
        if (applyBoss(balance, spec, s.ref, out)) {
          // A boss the run never met does not change how the run ends.
          if (!s.injected) changed = true;
          issues.push(issue("human.balanced", `bosses[${bi}]`,
            `For the ${profile.id} profile ${s.ref}${s.injected ? " (fought from an injected situation)" : ""} was ${out.before.verdict === "ok" ? "outside its time window" : out.before.verdict} (won by ${Math.round(out.before.wonShare * 100)}% of seeds, usual try ${out.before.tries}, ${out.before.seconds}s); now health x${out.hp}, damage x${out.damage}${out.adds !== 1 ? `, its summons and arena enemies x${out.adds}` : ""}: won by ${Math.round(out.result.wonShare * 100)}%, usual try ${out.result.tries}, ${out.result.seconds}s.`));
        }
        const floor = bossFloorIssue(spec, s.ref, out, bi, pass, difficulty);
        if (floor) issues.push(floor);
        const b = out.result;
        // A hard result is a proof (judge.ts: the boss's own multipliers at their floors, human.boss_floor_hard above);
        // a trivial one a search cut short says where it stopped.
        const at = whereStopped(out, budget);
        if (b.verdict === "hard" && floor?.code !== "human.boss_floor_hard") {
          issues.push(issue("human.boss_hard", `bosses[${bi}]`,
            `${s.ref} is too hard for ${LABEL[difficulty]} game: over ${seeds} seeds the ${profile.id} profile won ${Math.round(b.wonShare * 100)}% of the time within ${triesToMeasure(profile, pass)} tries (usual winning try ${b.tries}; the target is try ${pass.tries[0]} to ${pass.tries[1]}), ${at}.`,
            `Lower ${s.ref}'s toughness or its attacks' power and speed, give its phases fewer attacks, or put a heal before the fight.`));
        } else if (b.verdict === "trivial") {
          // Two ways to be too easy (judge.ts): won at once everywhere barely touched, or (tough) won at the first try
          // on more seeds than the window allows with steering unable to make it harder.
          const why = b.firstTryShare === 1 && b.hpLostPct < pass.trivialHpLost
            ? `the ${profile.id} profile won at the first try on every seed losing ${b.hpLostPct}% of its health`
            : `the ${profile.id} profile won at the first try on ${Math.round(b.firstTryShare * 100)}% of seeds (${LABEL[difficulty]} game asks for at most ${Math.round(pass.firstTry[1] * 100)}%) and harder numbers changed nothing`;
          issues.push(issue("human.boss_trivial", `bosses[${bi}]`,
            `${s.ref} is too easy for ${LABEL[difficulty]} game: ${why}, ${at}.`,
            `Raise ${s.ref}'s toughness or its attacks' power, or add an attack to a phase.`));
        }
        // Short of the difficulty's range with nothing left to ease: not an "ok" fight on the report either.
        if (floor?.code === "human.boss_floor_hard") b.verdict = "hard";
      });

      /** A won confirming run that never fought a boss the win names: the hollow win of study issue #54 after all. */
      const hollow = (fights: Record<string, { won: boolean } | undefined>) => {
        for (const u of unreached.splice(0)) {
          if (fights[u.ref]?.won) {
            // The confirming run met and beat it: the warning only said the lost run never got that far (review 5, M2).
            issues.splice(issues.indexOf(u.note), 1);
            continue;
          }
          if (fights[u.ref]) continue;
          issues.push(issue("human.boss_unmet", `bosses[${u.bi}]`, `${u.ref} is required (the win condition names it) but the run that confirmed the new numbers won the game without fighting it.`,
            `Make sure nothing finishes the main quest before ${u.ref} is beaten (a talk's advance_quest, an item, a rule), or end the game at that fight.`, "error"));
        }
      };
      // The game must still end with the person's numbers: the mid bot replays from the first boss, and
      // where it cannot (a tough game can be beyond it), the person's own playthrough below is the proof.
      let ended = !changed && !lostAtBoss;
      let midNote = "";
      /** The mid bot's confirming run, when it ran to an end. */
      let midRun: PlaytestRun | undefined;
      /** The clock left no time to confirm with the mid bot that the game still ends: reported, never judged. */
      let unconfirmed = false;
      if (!ended && starts[0] && !unmeasured && !issues.some(tooHard)) {
        // Clock-gated like the playthrough below: started only when the main run's own cost fits, and stopped at the end.
        if (performance.now() + main.run.ms > hardEnd) unconfirmed = true;
        else {
          // After a main run that lost, the confirmation is a whole playthrough (one full winning run by the mid bot).
          const p = lostAtBoss ? playthrough(spec, world, { seed: main.seed, balance, hints: d.hints, maxSeconds: ctx.options.maxSeconds, deadline: hardEnd }) : undefined;
          const again = p ? { ...p.run, clockCut: p.bot.clockCut } : playFrom(spec, world, main.seed, balance, d.hints, starts[0].at, ctx.options.maxSeconds, hardEnd);
          if (again.clockCut) unconfirmed = true;
          else {
            ctx.report.playtests.push(again.result);
            midRun = again;
            ended = again.result.outcome === "won";
            midNote = again.result.outcome;
            if (ended) hollow(again.result.bossFights);
          }
        }
        if (unconfirmed) {
          unproven = true;
          issues.push(issue("human.unproven", "", `No time was left to confirm with the mid-skill bot that the game still ends with the numbers found for the ${profile.id} profile.`));
        }
      }
      ctx.report.balance = balance;

      /** A boss the person's whole playthrough lost to: eased one step, then measured again when there is time (A3). */
      const easeAfterLoss = (ref: string, bi: number) => {
        const at = fightList.find((f) => f.ref === ref);
        const limit = triesToMeasure(profile, pass);
        const out = easeBossAfterLoss(balance, ref, () => {
          if (!(at && performance.now() < hardEnd && fightSeconds > 0)) return undefined;
          const purse = { seconds: Math.min(HUMAN_BOSS_SECONDS, fightSeconds) };
          const fights = Array.from({ length: seeds }, (_, i) => humanFight(spec, world, ref, at.at, balance, profile, main.seed * 31 + i, d.hints, {
            tries: limit, minutesPlayed: (at.seconds / 60) * profile.timeFactor * 0.6, cap: pass.seconds[1] * 2, hopeless: 40, deadline: hardEnd, purse,
          }));
          fightSeconds -= Math.max(0, Math.min(HUMAN_BOSS_SECONDS, fightSeconds) - purse.seconds);
          return judgeBoss(ref, fights, pass, limit);
        });
        if (out.outcome === "floor") return; // both at their floors: nothing left to ease (the stuck finding stands)
        const { hp, dmg, again } = out;
        const name = spec.bosses[bi]!.name;
        const k = bosses.findIndex((b) => b.ref === ref);
        // One sentence per boss: whatever this re-measure decides replaces what the search said (second read, m-2).
        dropUntested(easedUntested, ref);
        if (again && out.outcome === "ok") {
          // Lost at the steered numbers, not as written, unless that boss was already eased from a loss as written.
          if (!(k >= 0 && bosses[k]!.eased) && !notAsWritten.includes(ref)) notAsWritten.push(ref);
          if (k >= 0) bosses[k] = { ...again, eased: true, ...(bosses[k]!.from ? { from: bosses[k]!.from } : {}) };
          issues.push(issue("human.balanced", `bosses[${bi}]`, `The ${profile.id} profile's whole playthrough lost to ${ref}; it was made easier one step (health x${hp}, damage x${dmg}) and measured again: won by ${Math.round(again.wonShare * 100)}%, usual try ${again.tries}.`));
        } else if (again && out.outcome === "hard") {
          if (k >= 0) bosses[k] = { ...bosses[k]!, verdict: "unproven" };
          easedUntested.push({ ref, why: { kind: "lossHard" } });
          issues.push(issue("human.unproven", `bosses[${bi}]`, `${untestedSaid(name, { kind: "lossHard" })} (The ${profile.id} profile's whole playthrough lost to it; made easier one step and measured again it was still too hard (won ${Math.round(again.wonShare * 100)}%, usual try ${again.tries}); it now ships at health x${out.shipped.hp} and damage x${out.shipped.dmg}, no harder than written.)`));
        } else {
          if (k >= 0) bosses[k] = { ...bosses[k]!, verdict: "unproven" };
          easedUntested.push(ref);
          issues.push(issue("human.unproven", `bosses[${bi}]`, `${name} was too hard in our last test, so we made it easier again; we ran out of time to test that version. (The ${profile.id} profile's whole playthrough lost to it; it now ships at health x${out.shipped.hp} and damage x${out.shipped.dmg}${again ? `, and a measure at those numbers was not inside the window either (won ${Math.round(again.wonShare * 100)}%)` : ""}.)`));
        }
      };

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
      let foesEased = false;
      let wavesHard = false;
      /** One life: the run lost outside a boss fight finished when played again with that place eased (#222). */
      let runEased = false;
      /** One life: the run lost outside a boss fight did not finish even eased, or could not be played again. */
      let runLost = false;
      const cost = main.run.ms * profile.timeFactor * 2.5;
      if (!unmeasured && !issues.some(tooHard)) {
        if (performance.now() + cost > hardEnd) {
          // Clock-gated in every case. (Region easing and the shop check below only happen when the playthrough ran.)
          unproven = true;
          skipped = true;
          issues.push(issue("human.unproven", "", `No time was left to play the whole game as the ${profile.id} profile (about ${Math.round(cost)} ms needed, ${Math.max(0, Math.round(hardEnd - performance.now()))} ms left); the fights were measured, the regions and shop prices were not checked for this player.`));
        } else {
          const human = new Human(profile, main.seed);
          const { bot, run } = playthrough(spec, world, { seed: main.seed, skill: TEMPER[profile.id], balance, hints: d.hints, maxSeconds: cap, maxBossAttempts: profile.bossTries, human, deadline: hardEnd });
          if (bot.clockCut) {
            // The estimate was wrong and the clock stopped the playthrough: nothing of it is judged.
            unproven = true;
            skipped = true;
            issues.push(issue("human.unproven", "", `The clock stopped the whole playthrough as the ${profile.id} profile after ${Math.round(run.result.seconds)} s of play; the fights were measured, the regions and shop prices were not checked for this player.`));
          } else {
            d.person = { bot, run };
            const r = run.result;
            r.profile = profile.id;
            ctx.report.playtests.push(r);
            /** What the stage held before this playthrough: a one-life run won when played again eased takes back only its own doubt. */
            const unprovenBeforeRun = unproven;
            if (r.outcome === "won") {
              ended = true;
              minutes = r1(r.seconds / 60);
              hollow(r.bossFights);
            } else {
              // Not a finished game: the report must not say it was, and nothing should be borrowed from it as proven.
              unproven = true;
              const lost = Object.entries(r.bossFights).find(([, f]) => !f.won);
              const name = (ref: string) => spec.bosses.find((b) => b.id === ref)?.name ?? ref;
              unfinished = r.outcome === "lost" && lost ? `gave up on ${name(lost[0])} after ${tries(Math.max(1, lost[1].attempts - 1))} when playing the whole game` : r.outcome === "lost" ? "lost the game when playing it through" : "did not get to the end when playing it through";
            }
            // One life (permadeath): a single fall is the whole run (#222), so a place may cost none.
            const fallLimit = fallsAllowed(spec);
            /** Where a lost one-life run ended outside a boss fight, eased below: played again once (#222). */
            let runLostAt: { ri: number; name: string } | undefined;
            for (const [id, g0] of Object.entries(run.regions)) {
              const ri = spec.regions.findIndex((x) => x.id === id);
              const reg = spec.regions[ri];
              if (!reg) continue;
              // A boss's own region (#260): its rooms on the way to the fight are a place like any other. The falls in
              // the fight itself (each lost attempt) are the boss's, judged by its fights; only the rest count here,
              // and only the region's own enemies are eased, never the boss's keys or what it summons.
              const fightFalls = reg.boss ? Object.entries(bot.fights).filter(([ref]) => ref === reg.boss).reduce((n, [, f]) => n + (f.won ? f.attempts - 1 : f.attempts), 0) : 0;
              const g = { ...g0, deaths: Math.max(0, g0.deaths - fightFalls) };
              const summons = new Set(reg.boss ? (spec.bosses.find((b) => b.id === reg.boss)?.phases ?? []).flatMap((ph) => ph.attacks.map((a) => a.minion)).filter(Boolean) : []);
              const own = reg.enemies.filter((e) => !summons.has(e.enemy));
              if (reg.boss && !own.length) continue;
              const verdict: HumanVerdict = g.deaths > fallLimit ? "hard" : "ok";
              // A one-life run that ended in the boss fight is the boss's (easeAfterLoss), not the rooms'.
              if (fallLimit === 0 && g.deaths > 0) runLostAt = { ri, name: reg.name };
              const onHazards = hazardFalls(g0);
              const hazards = hazardWords(onHazards);
              regions.push({ id, falls: g.deaths, verdict, ...(verdict === "hard" && hazards ? { hazards: onHazards } : {}) });
              if (verdict === "hard") {
                // Ease the region's enemies for the person, as the balance stage does for the mid bot.
                const cost = enemyCost(g0, own.map((e) => e.enemy), { rooms: true, ...(fallLimit === 0 ? { least: 0 } : {}) });
                const toEnemies = Math.min(g.deaths, cost.falls);
                const foes = toEnemies > 0 ? [...cost.fell].filter((e) => !summons.has(e)) : [];
                const mul = r2(clamp(1 / (1 + Math.min(g.deaths - fallLimit, toEnemies)), 0.4, 0.85));
                // One easing per enemy per run: the strongest any of its regions asks for, never the product, and
                // not below the balance stage's own floor.
                const eased: string[] = [];
                for (const e of foes) {
                  const k = `${e}.damage`;
                  const was = entering[k] ?? 1;
                  const next = r2(Math.min(was, Math.max(REGION_FLOOR, was * mul)));
                  balance[k] = Math.min(balance[k] ?? 1, next);
                  eased.push(`${e} x${balance[k]}`);
                }
                const hazardWas = entering[HAZARD_EASE.key] ?? 1;
                const hazardNow = easeHazards(spec, g.deaths, onHazards, hazardWas);
                if (hazardNow < hazardWas) {
                  balance[HAZARD_EASE.key] = Math.min(balance[HAZARD_EASE.key] ?? 1, hazardNow);
                  because(keep, [HAZARD_EASE.key], `the ${WHO[profile.id]} fell in ${reg.name} (${hazards}) at the stored numbers`);
                }
                const hazardSaid = hazardNow < hazardWas ? `hazard damage at x${balance[HAZARD_EASE.key]}` : "";
                foesEased = eased.length > 0;
                easedNote = [foesEased ? `its enemies' damage at ${eased.join(", ")}` : "", hazardSaid].filter(Boolean).join(" and ");
                because(keep, foes.map((e) => `${e}.damage`), `the ${WHO[profile.id]} fell ${toEnemies} ${toEnemies === 1 ? "time" : "times"} to enemies in ${reg.name}${reg.boss ? " before its boss fight" : ""} at the stored numbers`);
                issues.push(issue("human.region_hard", `regions[${ri}]`, `${id} cost the ${profile.id} profile ${g.deaths} ${g.deaths === 1 ? "fall" : "falls"}${reg.boss ? " outside its boss fight" : ""} in one playthrough (the limit for ${LABEL[difficulty]} game is ${fallLimit}${fallLimit === 0 ? ": one life, so a fall ends the run" : ""})${hazards ? `, ${hazards}` : ""}${eased.length ? `; its enemies' damage is now ${eased.join(", ")}${fallLimit === 0 ? "" : " (not played again with it)"}` : "; its enemies keep their numbers, because they did not cause it"}.${!hazards ? "" : hazardSaid ? ` The whole game now has ${hazardSaid}.` : " Its hazards keep their number."}`,
                  `${eased.length || !hazards ? `Lower ${id}'s difficulty or thin its enemy mix.` : ""}${hazards ? `${eased.length ? " " : ""}Take a hazards beat out of ${id} or lower its difficulty.` : ""}`));
              }
            }
            // Waves (waves.ts): judged on the late waves of each waves region, eased like a region when too hard.
            const judged = judgeWaves(bot.waves, difficulty);
            const wavesEased: Record<string, Record<string, number>> = {};
            for (const w of judged) {
              if (w.verdict !== "hard") continue;
              // A boss's arena too (#235): its waves are the region's own enemies, which the player must get through,
              // and easing them only lowers numbers the boss's fight was measured with (never harder). The boss's own
              // keys and its summons (`<boss>.minions`) are not touched here.
              const ease = easeWaves(spec, w, difficulty, entering, REGION_FLOOR, run.regions[w.region]);
              for (const [k, v] of Object.entries(ease)) balance[k] = Math.min(balance[k] ?? 1, v);
              because(keep, Object.keys(ease), `the waves in ${spec.regions.find((r) => r.id === w.region)?.name ?? w.region} were too hard for the ${WHO[profile.id]} at the stored numbers`);
              wavesEased[w.region] = Object.fromEntries(Object.keys(ease).map((k) => [k, balance[k]!]));
              wavesHard = true;
            }
            issues.push(...waveIssues(spec, judged, difficulty, profile.id, wavesEased));
            // One life (#222): the verdict is about the whole run. A run lost in a place outside a boss fight is played
            // again once with that place's enemies eased; still lost, or no time to play it, it is not shipped as proven.
            if (runLostAt && r.outcome !== "won" && !Object.values(r.bossFights).some((f) => !f.won)) {
              const at = `regions[${runLostAt.ri}]`;
              const moved = JSON.stringify(balance) !== JSON.stringify(entering);
              const again = moved && performance.now() < hardEnd
                ? playthrough(spec, world, { seed: main.seed, skill: TEMPER[profile.id], balance, hints: d.hints, maxSeconds: cap, maxBossAttempts: profile.bossTries, human: new Human(profile, main.seed), deadline: hardEnd })
                : undefined;
              if (again && !again.bot.clockCut && again.run.result.outcome === "won") {
                again.run.result.profile = profile.id;
                ctx.report.playtests.push(again.run.result);
                ended = true;
                runEased = true;
                unproven = unprovenBeforeRun;
                unfinished = "";
                minutes = r1(again.run.result.seconds / 60);
                issues.push(issue("human.run_eased", at, `One life: the ${profile.id} profile lost the whole run in ${runLostAt.name}; with ${easedNote || "its enemies eased"} it played the whole game again and finished.`));
              } else {
                // The replay is on the report too, so what ended it can be read there.
                if (again && !again.bot.clockCut) ctx.report.playtests.push({ ...again.run.result, profile: profile.id });
                runLost = true;
                issues.push(issue("human.run_lost", at, `One life: the ${profile.id} profile lost the whole run in ${runLostAt.name}${!moved ? "; its enemies did not cause the fall, so easing them would change nothing" : again && !again.bot.clockCut ? `, and again with ${easedNote || "its enemies eased"}` : `; there was no time to play it again with ${easedNote || "its enemies eased"}`}. A ${LABEL[difficulty].replace(/^an? /, "")} game with one life must be one its player can finish.`,
                  `Make ${runLostAt.name} gentler (${moved && (foesEased || !easedNote) ? "fewer or weaker enemies" : "fewer hazards"}, a heal before it), or give the player more health.`));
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
            // Shop prices against what this person earned (shops.ts): goods the way needs after any playthrough, the
            // rest after a won one; then the cheapest-item check of the playtest stage with this person's wallet.
            // Reported only: this playthrough runs only when the clock allows, so nothing it finds may edit the spec
            // verify returns (code review 5, N1); a repair acts on the findings.
            const prices = shopPriceIssues(spec, bot.wallet, { difficulty, who: profile.id, fix: false, won: r.outcome === "won" });
            const shops = r.outcome === "won" ? shopIssues(spec, bot.wallet, { fix: false }) : [];
            issues.push(...prices, ...shops.map((i) => ({ ...i, message: i.message.replace("the mid-skill bot", `the ${profile.id} profile`) })));
            if (r.outcome === "won") {
              const stated = spec.meta.minutes * profile.timeFactor;
              if (minutes > stated) issues.push(issue("human.over_budget", "meta.minutes", `The ${profile.id} profile needed ${minutes} minutes; the game says ${spec.meta.minutes} (a person may take up to ${r1(stated)}).`, "Shorten the way or raise meta.minutes."));
            } else if (r.outcome === "lost" && spec.lose.timeLimit > 0 && r.seconds >= spec.lose.timeLimit - 1) {
              issues.push(issue("human.timer_tight", "lose.timeLimit", `The game's time limit of ${spec.lose.timeLimit}s ran out on the ${profile.id} profile (the mid-skill bot needed ${Math.round(main.run.result.seconds)}s).`, "Raise the time limit or shorten the way."));
            } else if (runEased || runLost) {
              // A one-life run lost outside a boss fight: human.run_eased or human.run_lost above says what happened.
            } else if (r.outcome === "lost") {
              const st = r.stuck;
              const boss = Object.entries(r.bossFights).find(([, f]) => !f.won);
              const bi = boss ? spec.bosses.findIndex((b) => b.id === boss[0]) : -1;
              // The fights said it could be won; a playthrough that lost it anyway is worth a warning, not a rebuild.
              issues.push(issue("human.stuck", bi >= 0 ? `bosses[${bi}]` : "", `Playing the whole game, the ${profile.id} profile gave up${boss ? ` on ${boss[0]} after ${boss[1].attempts - 1} tries` : ""}${st ? ` (${st.note})` : ""}.`));
              // A whole playthrough lost at a boss is a too-hard measure of that boss (integration review, A3): never
              // ship the numbers it lost to. The next easier step (damage x0.7, or health x0.7 with the damage at its
              // floor, the step a too-hard round takes), measured again when the clock and the purse allow.
              if (boss && bi >= 0) easeAfterLoss(boss[0], bi);
            } else {
              const st = r.stuck;
              const at = st ? placePath(spec, world, st.area, st.x, st.y) : { path: "", where: "" };
              issues.push(issue("human.stuck", at.path, `Playing the whole game, the ${profile.id} profile did not finish (${r.outcome}${st ? ` at ${at.where} on "${st.objective}": ${st.note}` : ""}); the mid-skill bot did.`));
            }
            ctx.report.balance = balance;
          }
        }
      }

      // The overshoot (feedback round, stream G): the main run won the game at the numbers this stage started from
      // (balance0, which the balance stage confirmed), so a game neither confirming run finished after this stage made
      // a fight harder is stepped back toward them (balance.ts, stepBack), never failed. The test player was not
      // measured at the numbers that ship then: unproven, said in the note.
      if (!ended && won && midRun && starts[0] && !unmeasured && !unconfirmed && !issues.some(tooHard)) {
        const at = starts[0].at;
        const tested = { ...balance };
        const back = stepBack(spec, midRun, balance0, balance, () => playFrom(spec, world, main.seed, balance, d.hints, at, ctx.options.maxSeconds, hardEnd), "the human stage");
        if (back.run) ctx.report.playtests.push(back.run.result);
        ended = true;
        unproven = true;
        ctx.report.balance = balance;
        const moved = Object.keys(tested).some((k) => balance[k] !== tested[k]);
        testedHarder.push(...bosses.filter((b) => bossKeys(spec, b.ref).some((k) => (balance[k] ?? 1) < (tested[k] ?? 1))).map((b) => b.ref));
        issues.push(issue("balance.stepped_back", "", `${back.note}${moved ? ` The ${profile.id} profile was not measured again at these numbers.` : ""}`));
      }
      // The mid bot's confirmation did not run for want of time: unproven (said above), not a game that does not end.
      if (!ended && !unmeasured && !unconfirmed && !issues.some(tooHard)) {
        issues.push(issue("balance.failed", "", `With the multipliers found for the ${profile.id} profile (${JSON.stringify(balance)}) neither the mid-skill bot (${midNote || "not run"}) nor the ${profile.id} profile finished the game.`, "Lower the bosses' toughness or attack power, or give the player a heal before the fight."));
      }
      const worst = (xs: HumanVerdict[]): HumanVerdict => (xs.includes("hard") ? "hard" : unproven ? "unproven" : xs.includes("trivial") ? "trivial" : "ok");
      // A hard region was eased and not played again: that is unproven for the whole, not a boss that cannot be beaten.
      if ((regions.some((r) => r.verdict === "hard") && !runEased) || wavesHard) unproven = true;
      // A one-life run its player could not finish is the verdict of the whole game, whatever the bosses say (#222).
      const verdict = runLost ? "hard" : worst(bosses.map((b) => b.verdict));
      sayWhatShips(bosses, balance);
      const report: HumanReport = {
        version: 1, difficulty, profile: profile.id, seeds, bosses, regions, stages, tightJumps, minutes, verdict,
        line: humanLine(spec, difficulty, profile, bosses, minutes, verdict, unfinished || (skipped ? "skipped" : ""), untested, easedUntested, [], regions, notAsWritten, testedHarder), ms: Math.round(performance.now() - t0),
      };
      ctx.report.human = report;
      ctx.report.issues.push(...issues);
    });
  },
};
