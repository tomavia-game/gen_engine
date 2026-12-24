import {
  CLOCK, HUMAN, HUMAN_OPEN, HUMAN_PASS, HUMAN_SEEDS, HUMAN_STEER, NEEDS, PROFILE_FOR,
  type BuiltWorld, type Difficulty, type GameSpec, type HumanBossResult, type HumanPass, type HumanProfile, type HumanReport, type HumanVerdict, type Issue,
  TEST_PLAYER,
  TEST_PLAYER_NOTE,
} from "@gen/spec";
import { createSim } from "@gen/sim";
import type { FightSample } from "../balance";
import { Human } from "../human/human";
import type { FightOptions, HumanFight } from "../human/fight";
import { judgeBoss, leanDir, steerHumanBoss, triesToMeasure, type HumanBossBalance } from "../human/judge";
import { issue } from "../shared";
import { OpenBot, type BossStart } from "./bot";
import { missionDirector } from "./director";
import { missionCap, playMission, type MissionRun } from "./playtest";
import type { MissionPlan } from "../../open/plan";
import type { StageTime } from "./pace";

export function humanOpenAttempt(spec: GameSpec, world: BuiltWorld, start: BossStart, balance: Record<string, number>, human: Human, botSeed: number, cap: number): FightSample & { idle?: boolean } {
  const sim = createSim({ spec, world, seed: botSeed, autostart: true, balance });
  sim.load(start.save);
  sim.drainEvents();
  const bot = new OpenBot(sim, spec, { seed: botSeed, maxBossDeaths: 1, human });
  bot.director = missionDirector(start.quest);
  bot.accept = (q) => q === start.quest;
  bot.quest = start.quest;
  human.fighting(start.ref, `${start.ref}:${botSeed}:1`);
  let won = false;
  bot.listeners.push((e) => {
    if (e.t === "boss" && e.ref === start.ref && e.state === "defeated") won = true;
  });
  const st = sim.state;
  const dmg0 = st.stats.damageTaken;
  const deaths0 = st.stats.deaths;
  const t0 = st.tick;
  let left = 100;
  bot.run(() => {
    const b = sim.state.boss;
    if (b && b.ref === start.ref) left = (100 * b.hp) / Math.max(1, b.maxHp);
    return won || left <= 0.5 || sim.state.stats.deaths > deaths0;
  }, cap);
  if (!won && left <= 0.5 && sim.state.stats.deaths === deaths0) won = true;
  const idle = !won && sim.state.stats.deaths === deaths0 && left >= 100;
  return { ...(idle ? { idle } : {}), won, seconds: (sim.state.tick - t0) / 60, hpLostPct: (100 * (sim.state.stats.damageTaken - dmg0)) / Math.max(1, sim.state.player.maxHp), bossLeftPct: won ? 0 : left };
}

export function humanOpenFight(spec: GameSpec, world: BuiltWorld, start: BossStart, balance: Record<string, number>, profile: HumanProfile, seed: number, o: FightOptions = {}): HumanFight {
  const human = new Human(profile, seed, { minutesPlayed: o.minutesPlayed });
  const attempts: (FightSample & { idle?: boolean })[] = [];
  const tries = o.tries ?? profile.bossTries;
  let cut: HumanFight["cut"];
  for (let i = 0; i < tries; i++) {
    if (o.deadline !== undefined && performance.now() > o.deadline) {
      cut = "clock";
      break;
    }
    if (o.purse && o.purse.seconds <= 0) {
      cut = "purse";
      break;
    }
    const a = humanOpenAttempt(spec, world, start, balance, human, seed * 131 + i, o.cap ?? HUMAN_OPEN.fightCap);
    if (o.purse) o.purse.seconds -= a.seconds;
    if (a.idle) {
      cut = "idle";
      break;
    }
    attempts.push(a);
    if (a.won) break;
    if (o.hopeless !== undefined && i >= 1 && a.bossLeftPct > o.hopeless && attempts[i - 1]!.bossLeftPct > o.hopeless) break;
  }
  return { ref: start.ref, won: attempts[attempts.length - 1]?.won ?? false, tries: attempts.length, attempts, human, ...(cut ? { cut } : {}) };
}

const r1 = (n: number) => Math.round(n * 10) / 10;
const r2 = (n: number) => Math.round(n * 100) / 100;

export function settled(ref: string, fights: HumanFight[], seeds: number, pass: HumanPass, limit: number): boolean {
  const left = seeds - fights.length;
  if (left <= 0) return true;
  const lose = (): FightSample => ({ won: false, seconds: 60, hpLostPct: 100, bossLeftPct: 50 });
  const make = (wonAt: number, hp: number): HumanFight => {
    const attempts = [...Array.from({ length: wonAt ? wonAt - 1 : limit }, lose), ...(wonAt ? [{ won: true, seconds: (pass.seconds[0] + pass.seconds[1]) / 2, hpLostPct: hp, bossLeftPct: 0 }] : [])];
    return { ref, won: wonAt > 0, tries: attempts.length, attempts, human: fights[0]!.human };
  };
  const cases = [make(0, 0), make(1, 0), make(pass.tries[0], 60), make(Math.min(limit, pass.tries[1]), 60)];
  const v = cases.map((c) => {
    const b = judgeBoss(ref, [...fights, ...Array.from({ length: left }, () => c)], pass, limit);
    return `${b.verdict}:${leanDir(b, pass)}`;
  });
  return v.every((x) => x === v[0]);
}

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

export interface PaceFactors {
  travel: number;
  drive: number;
  fight: number;
  work: number;
  botGap: number;
  workGap: number;
}

export function paceFactors(profile: HumanProfile, stages: StageTime[]): PaceFactors {
  const gap = (secs: number, presses: number) => (presses >= HUMAN_OPEN.minPresses ? clamp(secs / presses, HUMAN_OPEN.botGap[0], HUMAN_OPEN.botGap[1]) : HUMAN_OPEN.botPressGap);
  const botGap = gap(stages.reduce((a, s) => a + s.fight, 0), stages.reduce((a, s) => a + s.presses, 0));
  const workGap = gap(stages.reduce((a, s) => a + s.work, 0), stages.reduce((a, s) => a + s.workPresses, 0));
  const lapse = 1 + (profile.lapsePerMinute * profile.lapseSeconds) / 60;
  const rate = (g: number) => Math.max(1, (Math.max(profile.pressGap, g) / g) / Math.max(0.1, profile.attackUptime)) * lapse;
  const slips = 1 + profile.wrongPress[1];
  return { travel: profile.detour * lapse, drive: lapse, fight: rate(botGap), work: lapse * slips, botGap: r2(botGap), workGap: r2(workGap) };
}

export interface StageEstimate {
  key: string;
  seconds: number;
  clock: number;
  read: number;
}

export function estimateStage(profile: HumanProfile, f: PaceFactors, s: StageTime, human: Human): Omit<StageEstimate, "key"> {
  if (TARGET_PACED.has(s.type)) return { seconds: s.seconds, clock: s.used, read: 0 };
  const travel = Math.max(0, s.seconds - s.fight - s.work - s.drive);
  let words = 0;
  for (const t of s.texts) {
    const [instruction = "", reason = "", how = ""] = t.split("\n");
    words += human.readGuide(instruction, reason, how);
  }
  const wrong = travel > HUMAN_OPEN.minTravelForWrongWay ? profile.wrongWay * profile.wrongWaySeconds * HUMAN_OPEN.wrongWayLegs : 0;
  const play = travel * f.travel + s.drive * f.drive + s.fight * f.fight + s.work * f.work + wrong + s.starts * profile.moveLatency;
  const scale = s.seconds > 0 ? play / s.seconds : 1;
  const still = s.timer > 0 || FOLLOW.has(s.type) ? 0 : s.seconds > 0 ? Math.max(0, 1 - s.drive / s.seconds) : 1;
  return { seconds: r1(play + words * still), clock: r1(s.used * scale), read: r1(words * still) };
}

const FOLLOW = new Set(["tail", "chase", "escort", "race"]);
const TARGET_PACED = new Set(["tail", "escape"]);

export interface TimerCheck {
  path: string;
  quest: string;
  stage: number;
  timer: number;
  estimate: number;
  spare: number;
  replayed?: boolean;
}

export interface OpenHumanArgs {
  spec: GameSpec;
  worldFor: (seed: number) => BuiltWorld;
  runs: MissionRun[];
  balance: Record<string, number>;
  plan?: MissionPlan;
  difficulty?: Difficulty;
  profile?: HumanProfile;
  seeds?: number;
  steer?: boolean;
  replay?: boolean;
  fightSeconds?: number;
  hardEnd?: number;
}

const CUT_EASE = 0.7;

export function easeAfterCut(hp: number, damage: number): { hp: number; damage: number } {
  const [hpLo] = HUMAN_STEER.hp;
  const [dLo] = HUMAN_STEER.damage;
  if (damage > dLo + 1e-9) return { hp, damage: r2(Math.max(dLo, damage * CUT_EASE)) };
  return { hp: r2(Math.max(hpLo, hp * CUT_EASE)), damage };
}

function capAtWritten(balance: Record<string, number>, ref: string, eased?: { hp: number; damage: number }): Record<string, number> {
  const moved: Record<string, number> = {};
  for (const [k, v] of [["hp", eased?.hp], ["damage", eased?.damage]] as const) {
    const at = `${ref}.${k}`;
    const now = balance[at] ?? 1;
    const next = Math.min(now, v ?? 1, 1);
    if (next !== now) moved[at] = balance[at] = next;
  }
  return moved;
}

export interface OpenHumanReplay {
  quest: string;
  outcome: string;
  seconds: number;
  estimate: number;
  ratio: number;
  ms: number;
}

export interface OpenHumanResult {
  difficulty: Difficulty;
  profile: HumanProfile["id"];
  seeds: number;
  bosses: HumanBossResult[];
  fights: HumanFight[];
  stages: Record<string, number>;
  minutes: number;
  timers: TimerCheck[];
  pace: PaceFactors;
  replay?: OpenHumanReplay;
  balance: Record<string, number>;
  steered: Record<string, number>;
  issues: Issue[];
  verdict: HumanVerdict;
  line: string;
  ms: number;
  timing: { bosses: number; replay: number; fightSeconds: number };
}

export function openHumanPass(a: OpenHumanArgs, budgetMs: number): OpenHumanResult {
  const t0 = performance.now();
  const outer = t0 + budgetMs * HUMAN_OPEN.abortFactor;
  const byJob = a.hardEnd !== undefined && a.hardEnd < outer;
  const deadline = byJob ? a.hardEnd! : outer;
  const { spec } = a;
  const d: Difficulty = a.difficulty ?? spec.meta.difficulty ?? "standard";
  const profile = a.profile ?? HUMAN[PROFILE_FOR[d]];
  const nSeeds = a.seeds ?? HUMAN_SEEDS;
  const issues: Issue[] = [];
  const firstSeed = a.runs[0]?.seed ?? spec.meta.seed;
  const runs = a.runs.filter((r) => r.seed === firstSeed);
  const world = a.worldFor(firstSeed);
  const reader = new Human(profile, 1);

  const allStages = runs.flatMap((r) => r.stages ?? []);
  const pace = paceFactors(profile, allStages);
  const est = new Map<string, StageEstimate>();
  const missionSeconds = new Map<string, number>();
  for (const r of runs) {
    let total = 0;
    for (const s of r.stages ?? []) {
      const e = estimateStage(profile, pace, s, reader);
      const key = `${r.quest}:${s.stage}`;
      est.set(key, { key, ...e });
      total += e.seconds;
    }
    missionSeconds.set(r.quest, total);
  }

  const balance = { ...a.balance };
  const steered: Record<string, number> = {};
  const fights: HumanFight[] = [];
  const bosses: HumanBossResult[] = [];
  const easedUntested: string[] = [];
  const fought: string[] = [];
  const starts: { start: BossStart; minutes: number }[] = [];
  let played = 0;
  for (const r of runs) {
    for (const s of r.bossStarts ?? []) if (!starts.some((x) => x.start.ref === s.ref)) starts.push({ start: s, minutes: played / 60 });
    played += missionSeconds.get(r.quest) ?? 0;
  }
  const pass = HUMAN_PASS[d];
  const limit = triesToMeasure(profile, pass);
  const timing = { bosses: 0, replay: 0, fightSeconds: 0 };
  let measured = nSeeds;
  const b0 = performance.now();
  let fightSeconds = a.fightSeconds ?? HUMAN_OPEN.fightSeconds;
  starts.forEach(({ start, minutes }, k) => {
    const name = spec.bosses.find((b) => b.id === start.ref)?.name ?? start.ref;
    const bi = spec.bosses.findIndex((b) => b.id === start.ref);
    const path = bi >= 0 ? `bosses[${bi}]` : "";
    const noHarderThanWritten = (eased?: { hp: number; damage: number }) => void Object.assign(steered, capAtWritten(balance, start.ref, eased));
    const unmeasured = (eased?: { hp: number; damage: number }) => {
      noHarderThanWritten(eased);
      bosses.push({ ref: start.ref, tries: 0, wonShare: 0, firstTryShare: 0, seconds: 0, hpLostPct: 0, verdict: "unproven" });
      measured = 0;
      issues.push(issue("human.boss_unmeasured", path, `The clock ran out ${eased ? "while" : "before"} ${name} ${eased ? "was being" : "could be"} fought as the ${profile.id} profile (${byJob ? `the job's clock, ${Math.max(0, Math.round((deadline - t0) / 1000))} s from the pass's start` : `the pass's outer limit of ${Math.round(budgetMs * HUMAN_OPEN.abortFactor)} ms`})${eased ? `; it ships at health x${r2(balance[`${start.ref}.hp`] ?? 1)} and damage x${r2(balance[`${start.ref}.damage`] ?? 1)}, no harder than written, not tested` : ""}.`, `Verify again; if it repeats, lower ${name}'s toughness so its fights are shorter.`));
    };
    if (performance.now() > deadline) return unmeasured();
    const purse = { seconds: fightSeconds / (starts.length - k) };
    fightSeconds -= purse.seconds;
    const spent0 = purse.seconds;
    const base = { hp: balance[`${start.ref}.hp`] ?? 1, dmg: balance[`${start.ref}.damage`] ?? 1 };
    const seen = new Map<string, HumanFight[]>();
    const measurements: { hp: number; dmg: number; fights: HumanFight[] }[] = [];
    const key = (h: number, d: number) => `${r2(h)}:${r2(d)}`;
    const measure = (hp: number, dmg: number, probe = false): HumanFight[] => {
      const out: HumanFight[] = [];
      const seeds = probe ? 1 : nSeeds;
      const bal = { ...balance, [`${start.ref}.hp`]: hp, [`${start.ref}.damage`]: dmg };
      for (let j = 0; j < seeds; j++) {
        if (j >= 2 && settled(start.ref, out, seeds, pass, limit)) break;
        out.push(humanOpenFight(spec, world, start, bal, profile, firstSeed * 1009 + j + 1, {
          tries: probe ? 1 : limit, minutesPlayed: minutes, cap: HUMAN_OPEN.fightCap, hopeless: 40, deadline, purse,
        }));
      }
      if (!probe) {
        seen.set(key(hp, dmg), out);
        measurements.push({ hp, dmg, fights: out });
      }
      return out;
    };
    let res: HumanBossResult;
    let hp = base.hp;
    let dmg = base.dmg;
    let before: HumanBossResult;
    let steeredOut: HumanBossBalance | undefined;
    let tested: { hp: number; dmg: number; fights: HumanFight[] } | undefined;
    if (a.steer === false) {
      res = before = judgeBoss(start.ref, measure(hp, dmg), pass, limit);
    } else {
      const out = steerHumanBoss(start.ref, balance, measure, pass, limit, { rounds: HUMAN_OPEN.steer.rounds, deadline, purse, pressOn: true });
      ({ result: res, before } = out);
      steeredOut = out;
      hp = out.hp;
      dmg = out.damage;
      if (out.untested) {
        const same = (x: HumanBossResult) => JSON.stringify({ ...x, verdict: "" });
        tested = [...measurements].reverse().find((m) => same(judgeBoss(start.ref, m.fights, pass, limit)) === same(res));
      } else if (out.measuredHard && res.verdict === "unproven") ({ hp, damage: dmg } = easeAfterCut(hp, dmg));
    }
    if (res.verdict === "unproven") {
      hp = Math.min(hp, 1);
      dmg = Math.min(dmg, 1);
    }
    timing.fightSeconds += spent0 - purse.seconds;
    fightSeconds += Math.max(0, purse.seconds);
    if (steeredOut?.untested || (steeredOut?.measuredHard && res.verdict === "unproven")) easedUntested.push(start.ref);
    if (performance.now() > deadline && !(res.judged ?? 0)) {
      fought.push(start.ref);
      return unmeasured({ hp, damage: dmg });
    }
    if (hp !== base.hp) steered[`${start.ref}.hp`] = balance[`${start.ref}.hp`] = hp;
    if (dmg !== base.dmg) steered[`${start.ref}.damage`] = balance[`${start.ref}.damage`] = dmg;
    const last = tested?.fights ?? seen.get(key(hp, dmg)) ?? [];
    fights.push(...last);
    bosses.push(res);
    const who = whoWords(profile.id);
    const n = Math.max(1, last.length);
    measured = Math.min(measured, res.judged ?? (last.length || nSeeds));
    const said = `${who} over ${n} seed${n === 1 ? "" : "s"}: usually won on try ${res.tries}, ${Math.round(res.wonShare * 100)}% of seeds won within ${limit} tries`;
    if (steered[`${start.ref}.hp`] !== undefined || steered[`${start.ref}.damage`] !== undefined) {
      issues.push(issue("human.balanced", path, `For ${who} (${d}) ${name} was ${before.verdict} (usual try ${before.tries}); now health x${hp}, damage x${dmg}: ${res.verdict}, usual try ${res.tries}.`));
    }
    if (res.verdict === "unproven") {
      const share = Math.round(spent0);
      const idle = steeredOut?.cut === "idle" ? (steeredOut.idle ?? 0) : last.filter((f) => f.cut === "idle").length;
      const idleWhy = `on ${idle} seed${idle === 1 ? "" : "s"} a try ran out of time before ${name} was ever fought`;
      const at = steeredOut?.untested ? (tested ? { hp: r2(tested.hp), damage: r2(tested.dmg) } : undefined) : steeredOut && { hp: steeredOut.hp, damage: steeredOut.damage };
      issues.push(issue("human.unproven", path, steeredOut?.measuredHard || steeredOut?.untested
        ? `${name} was too hard in our last test, so we made it easier again; we ran out of time to test that version. (${at ? `At health x${at.hp} and damage x${at.damage} it` : "In that test it"} won ${Math.round(res.wonShare * 100)}% of ${res.judged ?? n} seeds within ${limit} tries; ${steeredOut.aborted ? "the clock ended the search" : steeredOut.cut === "rounds" ? `the search used all its ${steeredOut.rounds} rounds` : steeredOut.cut === "stall" ? "a step that eased it changed nothing" : steeredOut.cut === "idle" ? idleWhy : `the budget of simulated fighting time (${share} s for this boss) ended the search`}; it ships at health x${hp} and damage x${dmg}, untested.)`
        : idle > 0
          ? `${name} was only partly tested for ${who}: ${idleWhy}, so those seeds say nothing; ${res.judged ?? 0} of ${nSeeds} seeds finished their tries.`
          : `${name} was only partly tested for ${who}: ${res.judged ?? 0} of ${nSeeds} seeds finished their tries; ${steeredOut?.aborted ? "the clock" : `the budget of simulated fighting time (${share} s for this boss)`} cut the rest before they had won.`));
    } else if (res.verdict === "hard") {
      issues.push(issue("human.boss_hard", path, `${name} is too hard for a ${d} game: ${said}.`, `Lower ${name}'s toughness or attack power, or give the player a stronger weapon or heals before the fight.`));
    } else if (res.verdict === "trivial") {
      issues.push(issue("human.boss_trivial", path, `${name} is too easy for a ${d} game: ${said}, losing ${res.hpLostPct}% health.`, `Raise ${name}'s toughness or attack power.`));
    }
  });
  timing.bosses = Math.round(performance.now() - b0);
  const unmet = spec.bosses.filter((b) => !starts.some((s) => s.start.ref === b.id));
  for (const b of unmet) {
    Object.assign(steered, capAtWritten(balance, b.id));
    bosses.push({ ref: b.id, tries: 0, wonShare: 0, firstTryShare: 0, seconds: 0, hpLostPct: 0, verdict: "unproven", judged: 0 });
    measured = 0;
    issues.push(issue("human.boss_unmet", `bosses[${spec.bosses.indexOf(b)}]`, `No mission run met ${b.name}, so nobody tested that fight: it ships no harder than written, untested.`,
      `Give ${b.name} a defeat stage in a mission, or take it out.`, "warn"));
  }

  const timers: TimerCheck[] = [];
  for (const r of runs) for (const s of r.stages ?? []) {
    if (s.stage < 0 || s.timer <= 0) continue;
    const e = est.get(`${r.quest}:${s.stage}`)!;
    const qi = spec.quests.findIndex((q) => q.id === r.quest);
    timers.push({ path: `quests[${qi}].stages[${s.stage}]`, quest: r.quest, stage: s.stage, timer: s.timer, estimate: e.clock, spare: r1(s.timer - e.clock) });
  }

  let replay: OpenHumanReplay | undefined;
  if (a.replay !== false) {
    const pick = pickReplay(runs, timers, (r) => (missionSeconds.get(r.quest) ?? Infinity) <= HUMAN_OPEN.replaySeconds);
    const m = pick && (a.plan?.missions ?? []).find((x) => x.quest === pick.quest);
    if (pick && m && performance.now() <= deadline) {
      const r0 = performance.now();
      const human = new Human(profile, firstSeed * 7 + 3, { minutesPlayed: played / 120 });
      const { run } = playMission(spec, world, firstSeed, m, { human, balance, cap: Math.round(missionCap(spec, m) * profile.timeFactor), maxBossDeaths: profile.bossTries });
      timing.replay = Math.round(performance.now() - r0);
      const real = (run.stages ?? []).filter((s) => s.stage >= 0);
      const seconds = r1(real.reduce((x, s) => x + s.seconds, 0));
      const estimate = r1((pick.stages ?? []).filter((s) => s.stage >= 0).reduce((x, s) => x + (est.get(`${pick.quest}:${s.stage}`)?.seconds ?? 0), 0));
      replay = { quest: pick.quest, outcome: run.outcome, seconds, estimate, ratio: estimate > 0 ? r2(seconds / estimate) : 0, ms: timing.replay };
      for (const s of real) {
        const t = timers.find((x) => x.quest === pick.quest && x.stage === s.stage);
        if (t && s.timer > 0) Object.assign(t, { estimate: s.used, spare: r1(s.timer - s.used), replayed: true });
      }
      const title = spec.quests.find((q) => q.id === pick.quest)?.title ?? pick.quest;
      if (run.outcome !== "done") {
        const qi = spec.quests.findIndex((q) => q.id === pick.quest);
        const why = run.stuck ? `${run.stuck.objective}: ${run.stuck.note}` : run.outcome;
        const timedOut = /time ran out|time_out/i.test(why);
        issues.push(timedOut
          ? issue("human.timer_tight", `quests[${qi}]`, `The clock ran out on "${title}" when ${whoWords(profile.id)} replayed it (${why.slice(0, 200)}).`, "Raise the stage's timer tier or shorten its route.")
          : issue("human.unproven", `quests[${qi}]`, `"${title}" replayed with ${whoWords(profile.id)} did not finish (${run.outcome}: ${why.slice(0, 200)}); the mid bot finished it, so this is reported, not failed.`));
      }
    } else if (pick) {
      issues.push(issue("human.unproven", "", `No mission was replayed with ${whoWords(profile.id)}: the clock's outer limit had passed; timers and pace are estimates from the bot's runs.`));
    } else if (pickReplay(runs, timers, () => true)) {
      issues.push(issue("human.unproven", "", `No mission was replayed with ${whoWords(profile.id)}: none is short enough (${HUMAN_OPEN.replaySeconds} s at the person's pace); timers and pace are estimates from the bot's runs.`));
    }
  }

  for (const t of timers) {
    if (t.spare >= 0) continue;
    const title = spec.quests.find((q) => q.id === t.quest)?.title ?? t.quest;
    issues.push(issue("human.timer_tight", t.path,
      `The clock on stage ${t.stage + 1} of "${title}" gives ${Math.round(t.timer)} s; ${whoWords(profile.id)} would need about ${Math.round(t.estimate)} s${t.replayed ? " (measured in a replay)" : " (estimated from the bot's run at a person's pace)"}.`,
      "Raise the stage's timer tier (a lower tier gives more time) or move its target nearer."));
  }

  const chain = runs.filter((r) => r.kind === "story" || r.kind === "finale");
  issues.push(...nightCheck(spec, chain, est, profile), ...hungerCheck(spec, chain, missionSeconds, profile));

  const stages: Record<string, number> = {};
  for (const [k, e] of est) if (!k.endsWith(":-1")) stages[k] = e.seconds;
  const bossExtra = bosses.length ? fights.reduce((x, f) => x + f.attempts.reduce((y, t) => y + t.seconds, 0), 0) / Math.max(1, fights.length / Math.max(1, bosses.length)) : 0;
  const minutes = r1(([...missionSeconds.values()].reduce((x, y) => x + y, 0) + bossExtra) / 60);
  const verdict: HumanVerdict = bosses.some((b) => b.verdict === "hard") || timers.some((t) => t.spare < 0)
    ? "hard"
    : bosses.some((b) => b.verdict === "unproven") || (!bosses.length && !timers.length)
      ? bosses.length || timers.length ? "unproven" : "ok"
      : bosses.length && bosses.every((b) => b.verdict === "trivial") ? "trivial" : "ok";
  const ms = Math.round(performance.now() - t0);
  return {
    difficulty: d, profile: profile.id, seeds: bosses.length ? measured : nSeeds, bosses, fights, stages, minutes, timers, pace, ...(replay ? { replay } : {}),
    balance, steered, issues, verdict, line: humanLine(spec, d, profile.id, bosses, timers, {
      easedUntested, fought, unmet: unmet.map((b) => b.id),
      ...(replay ? { replay: { title: spec.quests.find((q) => q.id === replay!.quest)?.title ?? replay.quest, finished: replay.outcome === "done" } } : {}),
    }), ms,
    timing: { ...timing, fightSeconds: Math.round(timing.fightSeconds) },
  };
}

function pickReplay(runs: MissionRun[], timers: TimerCheck[], affordable: (r: MissionRun) => boolean): MissionRun | undefined {
  const story = runs.filter((r) => r.kind === "story" && r.outcome === "done" && !r.bossStarts?.length && affordable(r));
  const timed = timers.filter((t) => story.some((r) => r.quest === t.quest)).sort((x, y) => x.spare - y.spare)[0];
  if (timed) return story.find((r) => r.quest === timed.quest);
  const fight = (r: MissionRun) => (r.stages ?? []).reduce((x, s) => x + s.fight, 0);
  const pressured = story.filter((r) => (r.stages ?? []).some((s) => ["tail", "chase", "escort", "race"].includes(s.type)));
  return (pressured.length ? pressured : story).sort((x, y) => fight(y) - fight(x) || y.seconds - x.seconds)[0];
}

export function secondsToNightfall(clock: { startHour: number; dayLength: number }): number {
  const day = CLOCK.dayLength[Math.max(1, Math.min(5, clock.dayLength)) - 1]!;
  return (((CLOCK.night - clock.startHour) % 24 + 24) % 24) / 24 * day;
}

export function nightCheck(spec: GameSpec, chain: MissionRun[], est: Map<string, StageEstimate>, profile: HumanProfile): Issue[] {
  const clock = spec.open?.clock;
  if (!clock || !clock.nights || !spec.blocks?.length) return [];
  const toNight = secondsToNightfall(clock);
  const safe = new Set(spec.blocks.filter((b) => b.light || b.object === "bed").map((b) => b.id));
  let t = 0;
  for (const r of chain) {
    for (const s of r.stages ?? []) {
      t += est.get(`${r.quest}:${s.stage}`)?.seconds ?? 0;
      const q = spec.quests.find((x) => x.id === r.quest);
      const o = s.stage >= 0 ? q?.stages[s.stage]?.objective : undefined;
      if (o?.type === "build" && o.ref && safe.has(o.ref)) {
        if (t <= toNight) return [];
        const qi = spec.quests.indexOf(q!);
        return [issue("human.timer_tight", `quests[${qi}].stages[${s.stage}]`,
          `Night falls ${Math.round(toNight)} s into the game, but ${whoWords(profile.id)} would build the first light or bed ("${q!.title}", stage ${s.stage + 1}) only after about ${Math.round(t)} s.`,
          "Start the game earlier in the day (open.clock.startHour), lengthen the day (open.clock.dayLength), or ask for a campfire or torch in the first mission.")];
      }
    }
  }
  return [];
}

function hungerCheck(spec: GameSpec, chain: MissionRun[], missionSeconds: Map<string, number>, profile: HumanProfile): Issue[] {
  const tier = spec.open?.needs?.hunger;
  const traces = chain.map((r) => r.hunger).filter((h) => !!h);
  if (!tier || !traces.length) return [];
  const full = NEEDS.hungerSeconds[Math.max(1, Math.min(5, tier)) - 1]!;
  const seconds = chain.reduce((x, r) => x + (missionSeconds.get(r.quest) ?? 0), 0);
  const need = seconds / full;
  const supply = traces[0]!.start + traces.reduce((x, h) => x + h.eaten, 0) + traces[traces.length - 1]!.held;
  if (need <= supply) return [];
  return [issue("human.timer_tight", "open.needs.hunger",
    `At ${whoWords(profile.id)}'s pace the story takes about ${Math.round(seconds / 60)} minutes, which empties the hunger bar ${need.toFixed(1)} times; the food on the story's way fills it ${supply.toFixed(1)} times.`,
    "Make hunger slower (a lower open.needs.hunger tier) or put more food on the story's way (berry bushes, animals near home, a food reward).")];
}

function whoWords(id: HumanProfile["id"], cap = false): string {
  const w = `our ${TEST_PLAYER[id]}`;
  return cap ? w[0]!.toUpperCase() + w.slice(1) : w;
}

const DIFFICULTY_WORDS: Record<Difficulty, string> = { relaxed: "a relaxed game", standard: "a balanced game", tough: "a tough game" };

export interface HumanLineContext {
  easedUntested?: readonly string[];
  fought?: readonly string[];
  unmet?: readonly string[];
  replay?: { title: string; finished: boolean };
}

export function humanLine(spec: GameSpec, d: Difficulty, id: HumanProfile["id"], bosses: HumanBossResult[], timers: TimerCheck[], ctx: HumanLineContext = {}): string {
  const met = bosses.filter((b) => !ctx.unmet?.includes(b.ref));
  const rest = otherBosses(spec, met.slice(0, -1), ctx);
  const parts: string[] = [];
  const first = `${whoWords(id)}, ${TEST_PLAYER_NOTE},`;
  const last = met[met.length - 1];
  if (last) {
    const name = spec.bosses.find((b) => b.id === last.ref)?.name ?? last.ref;
    const tries = triesToMeasure(HUMAN[id], HUMAN_PASS[d]);
    if (last.verdict === "unproven" && ctx.easedUntested?.includes(last.ref)) parts.push(`${first} found ${name} too hard, so we made ${name} easier; that easier version was not tested`);
    else if (last.verdict === "unproven" && ((last.judged ?? 0) > 0 || ctx.fought?.includes(last.ref))) parts.push(`${first} fought ${name} but ran out of time before every try was done`);
    else if (last.verdict === "unproven") parts.push(`${first} had no time to fight ${name}`);
    else if (last.wonShare === 0) parts.push(`${first} could not beat ${name} within ${tries} tries`);
    else if (last.verdict === "hard") parts.push(`${first} found ${name} too hard (it won ${Math.round(last.wonShare * 100)}% of its runs within ${tries} tries, usually on try ${Math.max(1, Math.round(last.tries))})`);
    else parts.push(`${first} beat ${name} on try ${Math.max(1, Math.round(last.tries))}`);
  }
  const tight = [...timers].sort((a, b) => a.spare - b.spare)[0];
  if (tight) {
    const t = tight.spare >= 0 ? `had ${Math.round(tight.spare)} seconds to spare on the tightest timer` : `ran ${Math.round(-tight.spare)} seconds over the tightest timer`;
    parts.push(parts.length ? t : `${first} ${t}`);
  }
  if (!parts.length) {
    const r = ctx.replay;
    return (r
      ? `Playtested for ${DIFFICULTY_WORDS[d]}: ${first} replayed "${r.title}" ${r.finished ? "and finished it" : "but did not finish it"}; the other missions were timed from our bot's runs at a person's pace.`
      : `Playtested for ${DIFFICULTY_WORDS[d]}: ${first} played no mission itself; every mission was timed from our bot's runs at a person's pace.`) + rest;
  }
  return `Playtested for ${DIFFICULTY_WORDS[d]}: ${parts.join(" and ")}.${rest}`;
}

function otherBosses(spec: GameSpec, earlier: readonly HumanBossResult[], ctx: HumanLineContext): string {
  const names = (refs: readonly string[]) => refs.map((ref) => spec.bosses.find((b) => b.id === ref)?.name ?? ref).join(" and ");
  const refs = (keep: (b: HumanBossResult) => boolean) => earlier.filter(keep).map((b) => b.ref);
  const eased = refs((b) => b.verdict === "unproven" && !!ctx.easedUntested?.includes(b.ref));
  const partly = refs((b) => b.verdict === "unproven" && !eased.includes(b.ref) && ((b.judged ?? 0) > 0 || !!ctx.fought?.includes(b.ref)));
  const never = refs((b) => b.verdict === "unproven" && !eased.includes(b.ref) && !partly.includes(b.ref));
  const hard = refs((b) => b.verdict === "hard");
  const unmet = ctx.unmet ?? [];
  const were = (list: readonly string[]) => (list.length > 1 ? "were" : "was");
  let out = "";
  if (hard.length) out += ` ${names(hard)} ${were(hard)} too hard for that player.`;
  if (eased.length) out += ` ${names(eased)} ${were(eased)} too hard for that player, so we made ${eased.length > 1 ? "them" : "it"} easier; that easier version was not tested.`;
  if (partly.length) out += ` ${names(partly)} ${were(partly)} not fully tested for lack of time.`;
  if (never.length) out += ` ${names(never)} ${were(never)} not tested for lack of time.`;
  if (unmet.length) out += ` ${names(unmet)} ${were(unmet)} not tested: none of our playtests met ${unmet.length > 1 ? "them" : "it"}.`;
  return out;
}

export function openHumanReport(r: OpenHumanResult): HumanReport {
  return {
    version: 1, difficulty: r.difficulty, profile: r.profile, seeds: r.seeds, bosses: r.bosses, regions: [], stages: r.stages,
    tightJumps: 0, minutes: r.minutes, verdict: r.verdict, line: r.line, ms: r.ms,
  };
}

export const finished = (r: Pick<MissionRun, "kind" | "outcome">): boolean => r.outcome === "done" || (r.kind === "finale" && r.outcome === "won");

export function openHumanForStage(spec: GameSpec, rep: { runs: MissionRun[]; skipped: string[]; balance: Record<string, number> }, worldFor: (seed: number) => BuiltWorld, plan: MissionPlan | undefined, o: { budgetMs?: number; seeds?: number; hardEnd?: number } = {}): { result?: OpenHumanResult; eased?: Record<string, number>; issues: Issue[] } {
  const main = rep.runs.filter((r) => r.kind === "story" || r.kind === "finale");
  const failed = main.filter((r) => !finished(r));
  const skipped = (plan?.missions ?? []).filter((m) => (m.kind === "story" || m.kind === "finale") && rep.skipped.includes(m.quest));
  if (!main.length || failed.length || skipped.length) {
    const why = !main.length ? "no story mission was played" : failed.length ? `the mid bot did not finish ${failed.map((r) => r.quest).join(", ")}` : `${skipped.map((m) => m.quest).join(", ")} were not played for lack of time`;
    const eased = Object.assign({}, ...spec.bosses.map((b) => capAtWritten({ ...rep.balance }, b.id)));
    return { eased, issues: [issue("human.unproven", "", `The human pass did not run: ${why}.`)] };
  }
  const budgetMs = o.budgetMs ?? HUMAN_OPEN.budgetMs;
  const result = openHumanPass({ spec, worldFor, runs: rep.runs, balance: rep.balance, plan, ...(o.seeds ? { seeds: o.seeds } : {}), ...(o.hardEnd !== undefined ? { hardEnd: o.hardEnd } : {}) }, budgetMs);
  return { result, issues: [...result.issues] };
}
