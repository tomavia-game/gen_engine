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

const hasErrors = (issues: readonly Issue[]) => issues.some((i) => i.severity === "error" && !i.fixed);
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
import { hardSiteIssues } from "../sites/stage";

function bossKeys(spec: GameSpec, ref: string): string[] {
  const a = bossAdds(spec, ref);
  return [`${ref}.hp`, `${ref}.damage`, ...(a.minions.length ? [`${ref}.minions`] : []), ...a.arena.map((e) => `${e}.damage`)];
}

export function hardWhy(name: string, who: string, b: HumanBossResult, seeds: number, limit: number, pass: HumanPass): string {
  const won = Math.round(b.wonShare * (b.judged ?? seeds));
  if (b.wonShare < pass.winShare) return `${who} could not beat ${name} at the stored numbers: ${won} of ${b.judged ?? seeds} seeds won within ${tries(limit)}`;
  if (b.tries > pass.tries[1]) return `${who} usually beat ${name} only on try ${Math.round(b.tries)} at the stored numbers, later than the difficulty allows (try ${pass.tries[0]} to ${pass.tries[1]})`;
  return `${who}'s winning fights with ${name} took about ${Math.round(b.seconds)} seconds at the stored numbers, too long for the difficulty`;
}

export function balanceHumanBoss(spec: GameSpec, world: BuiltWorld, ref: string, start: Injection, base: Record<string, number>, profile: HumanProfile, pass: HumanPass, seed: number, hints: PlanHints, o: SteerOptions): HumanBossBalance {
  const limit = triesToMeasure(profile, pass);
  const adds = bossAdds(spec, ref);
  const steerAdds = o.adds !== false && hasAdds(adds);
  const measure = (hp: number, dmg: number, probe = false, mul = 1) =>
    Array.from({ length: probe ? 1 : o.seeds }, (_, i) => humanFight(spec, world, ref, start, { ...withAdds(base, ref, adds, steerAdds ? mul : 1), [`${ref}.hp`]: hp, [`${ref}.damage`]: dmg }, profile, seed * 31 + i, hints, {
      tries: probe ? 1 : limit, minutesPlayed: o.minutesPlayed, cap: pass.seconds[1] * 2, hopeless: 40, deadline: o.deadline, purse: o.purse, gunner: o.gunner,
    }));
  const phases = spec.bosses.find((b) => b.id === ref)?.phases ?? [];
  const k = phases.findIndex((p) => p.attacks.some((x) => !!x.minion));
  const summonsFrom = k < 0 ? undefined : k === 0 ? 100 : phases[k - 1]!.untilHpPct;
  return steerHumanBoss(ref, base, measure, pass, limit, { ...o, adds: steerAdds, stopWhenSame: true, ...(steerAdds && summonsFrom !== undefined ? { summonsFrom } : {}) });
}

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

export function noHarderThan(balance: Record<string, number>, ref: string, eased?: { hp: number; damage: number }): void {
  for (const [k, v] of [["hp", eased?.hp], ["damage", eased?.damage]] as const) {
    const key = `${ref}.${k}`;
    const next = Math.min(balance[key] ?? 1, v ?? 1, 1);
    if (next >= 1) delete balance[key];
    else balance[key] = next;
  }
}

export function unprovenNoHarder(out: HumanBossBalance): void {
  if (!out.untested && !out.measuredHard && out.result.verdict !== "unproven") return;
  out.hp = Math.min(out.hp, 1);
  out.damage = Math.min(out.damage, 1);
}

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

export function whereStopped(out: HumanBossBalance, budget: string): string {
  const stopped = out.cut === "rounds" ? `the search used all its ${out.rounds} rounds` : out.cut === "stall" ? "a step that changed nothing ended the search" : `${budget} ended the search`;
  if (out.hardFrom) return `at health x${out.hp} and damage x${out.damage}, eased from health x${out.hardFrom.hp} and damage x${out.hardFrom.damage}, which was too hard${out.cut ? `; ${stopped}` : ""}; numbers between the two were not tried`;
  return out.cut ? `at health x${out.hp} and damage x${out.damage}, where ${stopped}; harder numbers were not tried` : `even at health x${out.hp} and damage x${out.damage}`;
}

export function dropUntested(list: EasedUntested[], ref: string): void {
  const j = list.findIndex((e) => (typeof e === "string" ? e : e.ref) === ref);
  if (j >= 0) list.splice(j, 1);
}

export const humanPurse = (bosses: number): number => Math.min(HUMAN_FIGHT_CAP, Math.max(HUMAN_FIGHT_SECONDS, bosses * HUMAN_BOSS_SECONDS));

const EASE_STEP = 0.7;

const REGION_FLOOR = 0.35;

const OUTER_LIMIT = 20;

const LABEL: Record<Difficulty, string> = { relaxed: "a relaxed", standard: "a balanced", tough: "a tough" };
const WHO: Record<HumanProfile["id"], string> = { newcomer: "newcomer", average: "average player", practised: "practised player" };
const ordinal = (n: number) => (n <= 1 ? "first" : n === 2 ? "second" : n === 3 ? "third" : `${n}th`);

const tries = (n: number) => `${n} ${n === 1 ? "try" : "tries"}`;

export type UntestedWhy = { kind: "time" } | { kind: "idle"; seeds: number } | { kind: "stall" } | { kind: "lossHard" };
export type EasedUntested = string | { ref: string; why: UntestedWhy };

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

export function humanLine(spec: GameSpec, difficulty: Difficulty, profile: HumanProfile, bosses: HumanBossResult[], minutes: number, verdict: HumanVerdict, unfinished = "", untested: readonly string[] = [], easedUntested: readonly EasedUntested[] = [], _firstEased: readonly string[] = [], hardRegions: readonly HumanRegionResult[] = [], notAsWritten: readonly string[] = [], testedHarder: readonly string[] = []): string {
  const refs = easedUntested.map((e) => (typeof e === "string" ? e : e.ref));
  const line = humanLineCore(spec, difficulty, profile, bosses, minutes, verdict, unfinished, untested.concat(), refs, hardRegions, notAsWritten);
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
    if (hard && hard.wonShare >= HUMAN_PASS[difficulty].winShare && hard.tries <= HUMAN_PASS[difficulty].tries[1]) parts.push(`${who()} usually beat ${name(hard.ref)} only on the ${ordinal(Math.round(hard.tries))} try (too late for ${LABEL[difficulty]} game)`);
    else if (hard) parts.push(`${who()} could not beat ${name(hard.ref)} in ${tries(Math.max(1, Math.round(hard.tries) - 1))}`);
    else parts.push(`${who()} beat ${name(last.ref)} on the ${ordinal(Math.round(last.tries))} try in a test fight`);
  }
  for (const r of hardRegions.filter((x) => x.verdict === "hard")) {
    const where = spec.regions.find((x) => x.id === r.id)?.name ?? r.id;
    parts.push(`${who()} fell ${fellWords(r.falls, r.hazards ?? {})}${where}`);
  }
  const played = !!unfinished && unfinished !== "skipped";
  if (minutes > 0) {
    if (parts.length && !judged.some((b) => b.verdict === "hard")) parts[0] = parts[0]!.replace(" in a test fight", "");
    parts.push(`${last ? "" : `${who()} `}finished in about ${Math.max(1, Math.round(minutes))} minutes`);
  } else if (played) parts.push(`${last ? "" : `${who()} `}${last ? "but " : ""}${unfinished}`);
  else if (unfinished === "skipped" && last) parts.push("the whole game was not played through for lack of time");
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
      const lostAtBoss = !!main && main.bot.bossStarts.length > 0 && endedAtBoss(main.run.result);
      const proven = d.balance?.recheck ? d.balance.recheck.result.outcome === "won" || endedAtBoss(d.balance.recheck.result) : main?.run.result.outcome === "won" || lostAtBoss;
      const won = main?.run.result.outcome === "won";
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
      const hardEnd = Math.min(t0 + budget * OUTER_LIMIT, (ctx.startedAt ?? t0) + (ctx.options.human?.clockMs ?? Infinity));
      let unmeasured = false;
      const untested: string[] = [];
      const easedUntested: EasedUntested[] = [];
      const notAsWritten: string[] = [];
      const testedHarder: string[] = [];
      const seeds = ctx.options.human?.seeds ?? HUMAN_SEEDS;
      const world = worldFor(ctx, main.seed);
      const balance: Record<string, number> = { ...ctx.report.balance };
      const issues: Issue[] = [];
      const balance0 = { ...balance };
      const bosses: HumanBossResult[] = [];
      let changed = false;
      let unproven = false;
      const keep = keepOf(ctx);
      const lostTo = new Set(Object.entries(main.run.result.bossFights).filter(([, f]) => !f.won).map(([ref]) => ref));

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
          need === "win" && (won || !lostAtBoss) ? "error" : "warn");
        issues.push(note);
        if (need === "win" && !won && lostAtBoss) unreached.push({ ref, bi, note });
        if (at) fightList.push({ ref, ...at, injected: true });
      }
      let fightSeconds = ctx.options.human?.fightSeconds ?? humanPurse(fightList.length);
      const ceiling = ctx.options.human?.fightSeconds ?? HUMAN_FIGHT_CAP;
      let spent = 0;
      const noHarderThanWritten = (ref: string, eased?: { hp: number; damage: number }) => noHarderThan(balance, ref, eased);
      fightList.forEach((s, k) => {
        const bi = spec.bosses.findIndex((b) => b.id === s.ref);
        if (bi < 0) return;
        if (performance.now() > hardEnd) {
          noHarderThanWritten(s.ref);
          unproven = true;
          unmeasured = true;
          untested.push(s.ref);
          issues.push(issue("human.boss_unmeasured", `bosses[${bi}]`, `The clock ran out before ${s.ref} could be fought as the ${profile.id} profile (the stage's outer limit, ${Math.max(0, Math.round((hardEnd - t0) / 1000))} s from its start).`, `Verify again; if it repeats, lower ${s.ref}'s toughness so its fights are shorter.`));
          return;
        }
        const share = Math.min(HUMAN_BOSS_SECONDS, Math.max(0, fightSeconds) / (fightList.length - k));
        const purse = { seconds: share };
        fightSeconds -= share;
        if (keep && !keep.touched.has(s.ref)) {
          const who = `the ${WHO[profile.id]}`;
          const name = spec.bosses[bi]!.name;
          if (lostTo.has(s.ref)) {
            because(keep, bossKeys(spec, s.ref), `the playtest bot lost to ${name} at the stored numbers`);
          } else {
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
        const later = fightList.length - k - 1;
        const extend = () => Math.max(0, ceiling - spent - share - Math.min(Math.max(0, fightSeconds), later * HUMAN_BOSS_SECONDS));
        const out = balanceHumanBoss(spec, world, s.ref, s.at, balance, profile, pass, main.seed, d.hints, {
          seeds, rounds: 5, purse, deadline: hardEnd, minutesPlayed: (s.seconds / 60) * profile.timeFactor * 0.6, extend,
        });
        const extended = out.extended ?? 0;
        spent += share + extended - purse.seconds;
        fightSeconds += Math.min(purse.seconds, Math.max(0, purse.seconds - extended));
        unprovenNoHarder(out);
        if (out.aborted && out.untested) {
        } else if (out.aborted && out.result.verdict === "ok") {
          issues.push(issue("human.unproven", `bosses[${bi}]`, `The clock cut the balancing of ${s.ref} short after ${out.rounds} rounds; the last complete measurement (inside the window) was kept.`));
        } else if (out.aborted) {
          noHarderThanWritten(s.ref, out);
          unproven = true;
          unmeasured = true;
          untested.push(s.ref);
          issues.push(issue("human.boss_unmeasured", `bosses[${bi}]`, `The clock ran out while ${s.ref} was being fought as the ${profile.id} profile (the stage's outer limit, ${Math.max(0, Math.round((hardEnd - t0) / 1000))} s from its start).`, `Verify again; if it repeats, lower ${s.ref}'s toughness so its fights are shorter.`));
          return;
        }
        if (out.before.verdict === "hard" && out.result.verdict !== "unproven" && (out.hp < (balance0[`${s.ref}.hp`] ?? 1) || out.damage < (balance0[`${s.ref}.damage`] ?? 1))) {
          out.result.eased = true;
          if ((balance0[`${s.ref}.hp`] ?? 1) !== 1 || (balance0[`${s.ref}.damage`] ?? 1) !== 1) notAsWritten.push(s.ref);
        }
        bosses.push(out.result);
        const budget = `the budget of simulated fighting time (${Math.round(share)} s for this boss${extended ? `, extended once by ${Math.round(extended)} s` : ""})`;
        if (out.result.verdict === "unproven" && (out.measuredHard || out.untested)) {
          unproven = true;
          const b = out.result;
          const stop = out.aborted ? "the clock ended the search" : out.cut === "idle" ? `on ${out.idle ?? 0} seeds a try ran out of time before ${s.ref} was ever fought` : out.cut === "rounds" ? `the search used all its ${out.rounds} rounds` : out.cut === "stall" ? "a step that eased it changed nothing in how the fights went, and there was no budget left to try the floors" : `${budget} ended the search`;
          const why: UntestedWhy = out.aborted || out.cut === "purse" || out.cut === "rounds" ? { kind: "time" } : out.cut === "idle" ? { kind: "idle", seeds: out.idle ?? 0 } : out.cut === "stall" ? { kind: "stall" } : { kind: "time" };
          if (out.untested) easedUntested.push(why.kind === "time" ? s.ref : { ref: s.ref, why });
          issues.push(issue("human.unproven", `bosses[${bi}]`, out.untested
            ? `${untestedSaid(spec.bosses[bi]!.name, why)} Last test: the ${profile.id} profile won ${Math.round(b.wonShare * 100)}% of ${b.judged ?? seeds} seeds within ${triesToMeasure(profile, pass)} tries (usual winning try ${b.tries}), and ${stop}; it now ships at health x${out.hp} and damage x${out.damage}${out.adds !== 1 ? ` (its summons and arena enemies x${out.adds})` : ""}, the next easier step the search would have tried.`
            : `${s.ref} was not proven too hard for the ${profile.id} profile: at health x${out.hp} and damage x${out.damage}${out.adds !== 1 ? ` (its summons and arena enemies x${out.adds})` : ""} it won ${Math.round(b.wonShare * 100)}% of ${b.judged ?? seeds} seeds within ${triesToMeasure(profile, pass)} tries (usual winning try ${b.tries}; the target is try ${pass.tries[0]} to ${pass.tries[1]}), but ${stop}; easier numbers (down to health x${HUMAN_STEER.hp[0]}, damage x${HUMAN_STEER.damage[0]}) were not tried.`));
        } else if (out.result.verdict === "unproven" && out.idle) {
          unproven = true;
          issues.push(issue("human.unproven", `bosses[${bi}]`,
            `${s.ref} was only partly tested for the ${profile.id} profile: on ${out.idle} of ${seeds} seeds a try ran out of time (${Math.round(pass.seconds[1] * 2)} s) before ${s.ref} was ever fought or hurt, so those seeds say nothing; ${out.result.judged ?? 0} finished their tries.`));
        } else if (out.result.verdict === "unproven") {
          unproven = true;
          const k = out.result.judged ?? 0;
          issues.push(issue("human.unproven", `bosses[${bi}]`, k
            ? `${s.ref} was only partly tested for the ${profile.id} profile: ${k} of ${seeds} seeds finished their tries; ${budget} cut the rest before they had won.`
            : `${s.ref} could not be judged for the ${profile.id} profile: ${budget} ran out before any of the ${seeds} seeds finished its tries.`));
        }
        if (s.injected) out.result.from = "injected";
        if (applyBoss(balance, spec, s.ref, out)) {
          if (!s.injected) changed = true;
          issues.push(issue("human.balanced", `bosses[${bi}]`,
            `For the ${profile.id} profile ${s.ref}${s.injected ? " (fought from an injected situation)" : ""} was ${out.before.verdict === "ok" ? "outside its time window" : out.before.verdict} (won by ${Math.round(out.before.wonShare * 100)}% of seeds, usual try ${out.before.tries}, ${out.before.seconds}s); now health x${out.hp}, damage x${out.damage}${out.adds !== 1 ? `, its summons and arena enemies x${out.adds}` : ""}: won by ${Math.round(out.result.wonShare * 100)}%, usual try ${out.result.tries}, ${out.result.seconds}s.`));
        }
        const floor = bossFloorIssue(spec, s.ref, out, bi, pass, difficulty);
        if (floor) issues.push(floor);
        const b = out.result;
        const at = whereStopped(out, budget);
        if (b.verdict === "hard" && floor?.code !== "human.boss_floor_hard") {
          issues.push(issue("human.boss_hard", `bosses[${bi}]`,
            `${s.ref} is too hard for ${LABEL[difficulty]} game: over ${seeds} seeds the ${profile.id} profile won ${Math.round(b.wonShare * 100)}% of the time within ${triesToMeasure(profile, pass)} tries (usual winning try ${b.tries}; the target is try ${pass.tries[0]} to ${pass.tries[1]}), ${at}.`,
            `Lower ${s.ref}'s toughness or its attacks' power and speed, give its phases fewer attacks, or put a heal before the fight.`));
        } else if (b.verdict === "trivial") {
          const why = b.firstTryShare === 1 && b.hpLostPct < pass.trivialHpLost
            ? `the ${profile.id} profile won at the first try on every seed losing ${b.hpLostPct}% of its health`
            : `the ${profile.id} profile won at the first try on ${Math.round(b.firstTryShare * 100)}% of seeds (${LABEL[difficulty]} game asks for at most ${Math.round(pass.firstTry[1] * 100)}%) and harder numbers changed nothing`;
          issues.push(issue("human.boss_trivial", `bosses[${bi}]`,
            `${s.ref} is too easy for ${LABEL[difficulty]} game: ${why}, ${at}.`,
            `Raise ${s.ref}'s toughness or its attacks' power, or add an attack to a phase.`));
        }
        if (floor?.code === "human.boss_floor_hard") b.verdict = "hard";
      });

      const hollow = (fights: Record<string, { won: boolean } | undefined>) => {
        for (const u of unreached.splice(0)) {
          if (fights[u.ref]?.won) {
            issues.splice(issues.indexOf(u.note), 1);
            continue;
          }
          if (fights[u.ref]) continue;
          issues.push(issue("human.boss_unmet", `bosses[${u.bi}]`, `${u.ref} is required (the win condition names it) but the run that confirmed the new numbers won the game without fighting it.`,
            `Make sure nothing finishes the main quest before ${u.ref} is beaten (a talk's advance_quest, an item, a rule), or end the game at that fight.`, "error"));
        }
      };
      let ended = !changed && !lostAtBoss;
      let midNote = "";
      let midRun: PlaytestRun | undefined;
      let unconfirmed = false;
      if (!ended && starts[0] && !unmeasured && !issues.some(tooHard)) {
        if (performance.now() + main.run.ms > hardEnd) unconfirmed = true;
        else {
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
        if (out.outcome === "floor") return;
        const { hp, dmg, again } = out;
        const name = spec.bosses[bi]!.name;
        const k = bosses.findIndex((b) => b.ref === ref);
        dropUntested(easedUntested, ref);
        if (again && out.outcome === "ok") {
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

      const regions: HumanRegionResult[] = [];
      const stages: Record<string, number> = {};
      let minutes = 0;
      let tightJumps = 0;
      let skipped = false;
      let unfinished = "";
      const cap = playCap(spec, ctx.options.maxSeconds) * profile.timeFactor;
      const entering = { ...balance };
      let easedNote = "";
      let foesEased = false;
      let wavesHard = false;
      let runEased = false;
      let runLost = false;
      const cost = main.run.ms * profile.timeFactor * 2.5;
      if (!unmeasured && !issues.some(tooHard)) {
        if (performance.now() + cost > hardEnd) {
          unproven = true;
          skipped = true;
          issues.push(issue("human.unproven", "", `No time was left to play the whole game as the ${profile.id} profile (about ${Math.round(cost)} ms needed, ${Math.max(0, Math.round(hardEnd - performance.now()))} ms left); the fights were measured, the regions and shop prices were not checked for this player.`));
        } else {
          const human = new Human(profile, main.seed);
          const { bot, run } = playthrough(spec, world, { seed: main.seed, skill: TEMPER[profile.id], balance, hints: d.hints, maxSeconds: cap, maxBossAttempts: profile.bossTries, human, deadline: hardEnd });
          if (bot.clockCut) {
            unproven = true;
            skipped = true;
            issues.push(issue("human.unproven", "", `The clock stopped the whole playthrough as the ${profile.id} profile after ${Math.round(run.result.seconds)} s of play; the fights were measured, the regions and shop prices were not checked for this player.`));
          } else {
            d.person = { bot, run };
            issues.push(...hardSiteIssues(spec, bot.sites));
            const r = run.result;
            r.profile = profile.id;
            ctx.report.playtests.push(r);
            const unprovenBeforeRun = unproven;
            if (r.outcome === "won") {
              ended = true;
              minutes = r1(r.seconds / 60);
              hollow(r.bossFights);
            } else {
              unproven = true;
              const lost = Object.entries(r.bossFights).find(([, f]) => !f.won);
              const name = (ref: string) => spec.bosses.find((b) => b.id === ref)?.name ?? ref;
              unfinished = r.outcome === "lost" && lost ? `gave up on ${name(lost[0])} after ${tries(Math.max(1, lost[1].attempts - 1))} when playing the whole game` : r.outcome === "lost" ? "lost the game when playing it through" : "did not get to the end when playing it through";
            }
            const fallLimit = fallsAllowed(spec);
            let runLostAt: { ri: number; name: string } | undefined;
            for (const [id, g0] of Object.entries(run.regions)) {
              const ri = spec.regions.findIndex((x) => x.id === id);
              const reg = spec.regions[ri];
              if (!reg) continue;
              const fightFalls = reg.boss ? Object.entries(bot.fights).filter(([ref]) => ref === reg.boss).reduce((n, [, f]) => n + (f.won ? f.attempts - 1 : f.attempts), 0) : 0;
              const g = { ...g0, deaths: Math.max(0, g0.deaths - fightFalls) };
              const summons = new Set(reg.boss ? (spec.bosses.find((b) => b.id === reg.boss)?.phases ?? []).flatMap((ph) => ph.attacks.map((a) => a.minion)).filter(Boolean) : []);
              const own = reg.enemies.filter((e) => !summons.has(e.enemy));
              if (reg.boss && !own.length) continue;
              const verdict: HumanVerdict = g.deaths > fallLimit ? "hard" : "ok";
              if (fallLimit === 0 && g.deaths > 0) runLostAt = { ri, name: reg.name };
              const onHazards = hazardFalls(g0);
              const hazards = hazardWords(onHazards);
              regions.push({ id, falls: g.deaths, verdict, ...(verdict === "hard" && hazards ? { hazards: onHazards } : {}) });
              if (verdict === "hard") {
                const cost = enemyCost(g0, own.map((e) => e.enemy), { rooms: true, ...(fallLimit === 0 ? { least: 0 } : {}) });
                const toEnemies = Math.min(g.deaths, cost.falls);
                const foes = toEnemies > 0 ? [...cost.fell].filter((e) => !summons.has(e)) : [];
                const mul = r2(clamp(1 / (1 + Math.min(g.deaths - fallLimit, toEnemies)), 0.4, 0.85));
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
            const judged = judgeWaves(bot.waves, difficulty);
            const wavesEased: Record<string, Record<string, number>> = {};
            for (const w of judged) {
              if (w.verdict !== "hard") continue;
              const ease = easeWaves(spec, w, difficulty, entering, REGION_FLOOR, run.regions[w.region]);
              for (const [k, v] of Object.entries(ease)) balance[k] = Math.min(balance[k] ?? 1, v);
              because(keep, Object.keys(ease), `the waves in ${spec.regions.find((r) => r.id === w.region)?.name ?? w.region} were too hard for the ${WHO[profile.id]} at the stored numbers`);
              wavesEased[w.region] = Object.fromEntries(Object.keys(ease).map((k) => [k, balance[k]!]));
              wavesHard = true;
            }
            issues.push(...waveIssues(spec, judged, difficulty, profile.id, wavesEased));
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
            const prices = shopPriceIssues(spec, bot.wallet, { difficulty, who: profile.id, fix: false, won: r.outcome === "won" });
            const shops = r.outcome === "won" ? shopIssues(spec, bot.wallet, { fix: false }) : [];
            issues.push(...prices, ...shops.map((i) => ({ ...i, message: i.message.replace("the mid-skill bot", `the ${profile.id} profile`) })));
            if (r.outcome === "won") {
              const stated = spec.meta.minutes * profile.timeFactor;
              if (minutes > stated) issues.push(issue("human.over_budget", "meta.minutes", `The ${profile.id} profile needed ${minutes} minutes; the game says ${spec.meta.minutes} (a person may take up to ${r1(stated)}).`, "Shorten the way or raise meta.minutes."));
            } else if (r.outcome === "lost" && spec.lose.timeLimit > 0 && r.seconds >= spec.lose.timeLimit - 1) {
              issues.push(issue("human.timer_tight", "lose.timeLimit", `The game's time limit of ${spec.lose.timeLimit}s ran out on the ${profile.id} profile (the mid-skill bot needed ${Math.round(main.run.result.seconds)}s).`, "Raise the time limit or shorten the way."));
            } else if (runEased || runLost) {
            } else if (r.outcome === "lost") {
              const st = r.stuck;
              const boss = Object.entries(r.bossFights).find(([, f]) => !f.won);
              const bi = boss ? spec.bosses.findIndex((b) => b.id === boss[0]) : -1;
              issues.push(issue("human.stuck", bi >= 0 ? `bosses[${bi}]` : "", `Playing the whole game, the ${profile.id} profile gave up${boss ? ` on ${boss[0]} after ${boss[1].attempts - 1} tries` : ""}${st ? ` (${st.note})` : ""}.`));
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
      if (!ended && !unmeasured && !unconfirmed && !issues.some(tooHard)) {
        issues.push(issue("balance.failed", "", `With the multipliers found for the ${profile.id} profile (${JSON.stringify(balance)}) neither the mid-skill bot (${midNote || "not run"}) nor the ${profile.id} profile finished the game.`, "Lower the bosses' toughness or attack power, or give the player a heal before the fight."));
      }
      const worst = (xs: HumanVerdict[]): HumanVerdict => (xs.includes("hard") ? "hard" : unproven ? "unproven" : xs.includes("trivial") ? "trivial" : "ok");
      if ((regions.some((r) => r.verdict === "hard") && !runEased) || wavesHard) unproven = true;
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
