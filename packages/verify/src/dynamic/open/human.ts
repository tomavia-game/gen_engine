/**
 * The human pass for open worlds (stream G; docs/feedback/streams/g-difficulty.md, Design).
 *
 * Runs after the per-mission playtests have passed, with the profile that proves the game's difficulty
 * (`PROFILE_FOR`): a newcomer for relaxed, an average player for standard, a practised one for tough.
 *
 * 1. Bosses: each boss the mission runs met is fought from the saved situation open/balance.ts uses, by
 *    one person (one `Human`, so what they learn on one try counts on the next) as a chain of attempts up
 *    to their patience, on `HUMAN_SEEDS` bot seeds, and judged against `HUMAN_PASS[difficulty]`.
 * 2. Steering: a boss outside the window has its health and damage multipliers steered from the mid-bot
 *    balance toward it with the profile (the regional `steerHumanBoss`: a harder boss need not fall to the mid bot,
 *    the profile's own wins at those numbers are the proof; "too hard" only at the floors, a cut search is unproven).
 * 3. Pace: timers, nightfall and hunger are checked against a person's pace without replaying the game.
 *    The bot's recorded seconds per stage (pace.ts) are scaled per kind of time: travel by the profile's
 *    detour and lapses, fighting by its attack rate against the bot's, plus reading each new instruction.
 * 4. Where the budget allows, our test player replays one timed or fight-heavy story mission itself, and the
 *    real seconds are compared with the estimate.
 *
 * Whatever the budget cannot afford is reported (`human.unproven`), never skipped in silence.
 */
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

/* ------------------------------------------------------------------ bosses */

/**
 * One attempt by this person at a boss from its saved start: a fresh sim (a respawn restores the fight), ended
 * by the boss's defeat or the player's first death. The Human carries over between attempts.
 */
export function humanOpenAttempt(spec: GameSpec, world: BuiltWorld, start: BossStart, balance: Record<string, number>, human: Human, botSeed: number, cap: number): FightSample & { idle?: boolean } {
  const sim = createSim({ spec, world, seed: botSeed, autostart: true, balance });
  sim.load(start.save);
  sim.drainEvents();
  const bot = new OpenBot(sim, spec, { seed: botSeed, maxBossDeaths: 1, human });
  bot.director = missionDirector(start.quest);
  bot.accept = (q) => q === start.quest;
  bot.quest = start.quest;
  // The save is taken as the boss appeared, so its intro is not seen again: the attempt is announced here, under
  // the key the body's own announcement would use (it counts once either way).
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
  // Out of time with no fall and the boss never touched: nothing was fought (human/fight.ts, `idle`).
  const idle = !won && sim.state.stats.deaths === deaths0 && left >= 100;
  return { ...(idle ? { idle } : {}), won, seconds: (sim.state.tick - t0) / 60, hpLostPct: (100 * (sim.state.stats.damageTaken - dmg0)) / Math.max(1, sim.state.player.maxHp), bossLeftPct: won ? 0 : left };
}

/**
 * A chain of attempts by one person, as human/fight.ts `humanFight` plays it for a regional game (same options:
 * tries, a shared purse of simulated seconds, hopeless, the wall clock only as an outer abort), from an open-world
 * boss start. Returns the regional `HumanFight`, so the regional judging and steering apply as they are.
 */
export function humanOpenFight(spec: GameSpec, world: BuiltWorld, start: BossStart, balance: Record<string, number>, profile: HumanProfile, seed: number, o: FightOptions = {}): HumanFight {
  const human = new Human(profile, seed, { minutesPlayed: o.minutesPlayed });
  const attempts: (FightSample & { idle?: boolean })[] = [];
  const tries = o.tries ?? profile.bossTries;
  let cut: HumanFight["cut"];
  for (let i = 0; i < tries; i++) {
    // Cut by the clock or the simulated-time purse: incomplete, and not to be judged as lost. A seed's first attempt
    // included, as in human/fight.ts (code review 5, M4): a chain with no attempt is cut, never judged.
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
    // Nothing fought is not a lost attempt: the chain is cut there (code review 5, B1 follow-up).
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

/**
 * Whatever the seeds still to come do (lose every try, win at the first try untouched, or win within the range),
 * the regional `judgeBoss` verdict and the way the fight leans stay the same: those seeds need not be fought. Deterministic, so it changes
 * no answer, only the cost.
 */
export function settled(ref: string, fights: HumanFight[], seeds: number, pass: HumanPass, limit: number): boolean {
  const left = seeds - fights.length;
  if (left <= 0) return true;
  const lose = (): FightSample => ({ won: false, seconds: 60, hpLostPct: 100, bossLeftPct: 50 });
  const make = (wonAt: number, hp: number): HumanFight => {
    const attempts = [...Array.from({ length: wonAt ? wonAt - 1 : limit }, lose), ...(wonAt ? [{ won: true, seconds: (pass.seconds[0] + pass.seconds[1]) / 2, hpLostPct: hp, bossLeftPct: 0 }] : [])];
    return { ref, won: wonAt > 0, tries: attempts.length, attempts, human: fights[0]!.human };
  };
  const cases = [make(0, 0), make(1, 0), make(pass.tries[0], 60), make(Math.min(limit, pass.tries[1]), 60)];
  // The verdict and which way an in-window fight leans (what steering acts on) must both be settled.
  const v = cases.map((c) => {
    const b = judgeBoss(ref, [...fights, ...Array.from({ length: left }, () => c)], pass, limit);
    return `${b.verdict}:${leanDir(b, pass)}`;
  });
  return v.every((x) => x === v[0]);
}

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

/* -------------------------------------------------------------------- pace */

/** How much longer than the bot each kind of time takes this profile (factors over the bot's seconds). */
export interface PaceFactors {
  /** Walking: detour and lapses. */
  travel: number;
  /**
   * Driving: lapses only. The person drives the bot's route (at the wheel the replay keeps them from stopping to
   * look around, see OpenBot.humanSituation), so wayfinding in a car is not in the model; a known gap.
   */
  drive: number;
  /** Fighting outside a boss: the person's attack rate against the bot's measured cadence. */
  fight: number;
  /** Work (mining, chopping, building): the same against the bot's cadence at work. */
  work: number;
  /** The bot's measured seconds between attack presses while fighting and while working. */
  botGap: number;
  workGap: number;
}

export function paceFactors(profile: HumanProfile, stages: StageTime[]): PaceFactors {
  const gap = (secs: number, presses: number) => (presses >= HUMAN_OPEN.minPresses ? clamp(secs / presses, HUMAN_OPEN.botGap[0], HUMAN_OPEN.botGap[1]) : HUMAN_OPEN.botPressGap);
  const botGap = gap(stages.reduce((a, s) => a + s.fight, 0), stages.reduce((a, s) => a + s.presses, 0));
  const workGap = gap(stages.reduce((a, s) => a + s.work, 0), stages.reduce((a, s) => a + s.workPresses, 0));
  const lapse = 1 + (profile.lapsePerMinute * profile.lapseSeconds) / 60;
  // The person's hands hold back attack presses to their own rate and take only some chances (human.ts filter).
  const rate = (g: number) => Math.max(1, (Math.max(profile.pressGap, g) / g) / Math.max(0.1, profile.attackUptime)) * lapse;
  // Work (no foe near) is not limited to the fight's press rate (Moment.work): only lapses and slips slow it.
  const slips = 1 + profile.wrongPress[1];
  return { travel: profile.detour * lapse, drive: lapse, fight: rate(botGap), work: lapse * slips, botGap: r2(botGap), workGap: r2(workGap) };
}

/** One stage as the profile would play it: seconds, and the seconds of a running clock it would use. */
export interface StageEstimate {
  key: string;
  seconds: number;
  clock: number;
  read: number;
}

/**
 * Seconds this profile needs for a stage the bot played in `s.seconds`. Reading a new instruction stops a person
 * (as Human.readGuide counts it; `human` remembers what was read); under a clock they read on the move,
 * so the clock estimate leaves reading out. A wrong first turn costs the way there and back on a stage with travel.
 */
export function estimateStage(profile: HumanProfile, f: PaceFactors, s: StageTime, human: Human): Omit<StageEstimate, "key"> {
  // Following someone takes as long as their way does, whoever follows.
  if (TARGET_PACED.has(s.type)) return { seconds: s.seconds, clock: s.used, read: 0 };
  const travel = Math.max(0, s.seconds - s.fight - s.work - s.drive);
  let words = 0;
  // As the person reads in play (Human.readGuide): new instructions, and each how line once. `human` keeps what was read.
  for (const t of s.texts) {
    const [instruction = "", reason = "", how = ""] = t.split("\n");
    words += human.readGuide(instruction, reason, how);
  }
  const wrong = travel > HUMAN_OPEN.minTravelForWrongWay ? profile.wrongWay * profile.wrongWaySeconds * HUMAN_OPEN.wrongWayLegs : 0;
  const play = travel * f.travel + s.drive * f.drive + s.fight * f.fight + s.work * f.work + wrong + s.starts * profile.moveLatency;
  const scale = s.seconds > 0 ? play / s.seconds : 1;
  // Read on the move (no stop) at the wheel, against a clock or keeping a target in sight.
  const still = s.timer > 0 || FOLLOW.has(s.type) ? 0 : s.seconds > 0 ? Math.max(0, 1 - s.drive / s.seconds) : 1;
  return { seconds: r1(play + words * still), clock: r1(s.used * scale), read: r1(words * still) };
}

/** Stages where the person keeps something in sight: no stopping to read. */
const FOLLOW = new Set(["tail", "chase", "escort", "race"]);
/**
 * Stages whose length something else sets, not the player: a tail lasts as long as the walk being tailed, an
 * escape as long as the law searches.
 */
const TARGET_PACED = new Set(["tail", "escape"]);

export interface TimerCheck {
  /** Spec path of the stage: quests[i].stages[j]. */
  path: string;
  quest: string;
  stage: number;
  /** Seconds the clock gave in the bot's run, and the profile's estimate of what it uses. */
  timer: number;
  estimate: number;
  spare: number;
  /** Measured by a replay with a person (absent: estimated). */
  replayed?: boolean;
}

/* -------------------------------------------------------------------- pass */

export interface OpenHumanArgs {
  spec: GameSpec;
  worldFor: (seed: number) => BuiltWorld;
  /** The passed per-mission runs (open/playtest.ts), all seeds; the first seed's are used for pace. */
  runs: MissionRun[];
  /** The mid-bot balance (report.balance): the starting point. */
  balance: Record<string, number>;
  plan?: MissionPlan;
  /** Default: spec.meta.difficulty and its profile. */
  difficulty?: Difficulty;
  profile?: HumanProfile;
  /** Bot seeds per boss (default HUMAN_SEEDS). */
  seeds?: number;
  /** Steer bosses outside the window (default true). */
  steer?: boolean;
  /** Replay one story mission with a person when it is short enough (default true). */
  replay?: boolean;
  /** Simulated seconds of boss fighting for the whole pass (default HUMAN_OPEN.fightSeconds). */
  fightSeconds?: number;
  /**
   * The job's clock: performance.now() by which the pass must stop (the verify run's start plus
   * HumanOptions.clockMs, as the regional human stage computes its hard end). The pass stops at whichever comes
   * first, this or its own outer limit. Absent: the outer limit only.
   */
  hardEnd?: number;
}

/**
 * The damage step the search takes on a fight judged too hard (judge.ts HARD_STEP; the model may step further, never
 * less): the next easier numbers a search cut while the fight was too hard would have tried.
 */
const CUT_EASE = 0.7;

/**
 * The numbers to ship when the search was cut with its last complete measurement too hard: the shipped numbers are
 * never ones a complete measure found too hard. The boss's damage takes the step the search would have taken next,
 * its health once the damage is at its floor, never below the floors (HUMAN_STEER).
 */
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
  /** Seconds of the mission's stages, played by the person and estimated from the bot's run. */
  seconds: number;
  estimate: number;
  ratio: number;
  ms: number;
}

/** What the open-world human pass found: the pieces of a HumanReport, the steered balance and issues. */
export interface OpenHumanResult {
  difficulty: Difficulty;
  profile: HumanProfile["id"];
  seeds: number;
  bosses: HumanBossResult[];
  /** Per-boss fights (every attempt) of the measurement each verdict rests on, for tables and tests. */
  fights: HumanFight[];
  /** Seconds per stage, "questId:stageIndex" (the walk to the giver is stage -1, left out here). */
  stages: Record<string, number>;
  minutes: number;
  timers: TimerCheck[];
  pace: PaceFactors;
  replay?: OpenHumanReplay;
  /** The balance after steering (the mid-bot balance when nothing changed). */
  balance: Record<string, number>;
  /** Multipliers changed by steering, by key. */
  steered: Record<string, number>;
  issues: Issue[];
  verdict: HumanVerdict;
  line: string;
  ms: number;
  /** Wall-clock ms of the boss fights and of the replay, and simulated seconds of fighting spent. */
  timing: { bosses: number; replay: number; fightSeconds: number };
}

/**
 * The human pass. What it measures is bounded by simulated quantities only, so a slow machine gets the same answer
 * as a fast one: a purse of simulated seconds of fighting shared by the bosses (`fightSeconds`), fixed seeds and
 * steering rounds, and a replay only for a mission whose estimated length is under `HUMAN_OPEN.replaySeconds`.
 * `budgetMs` is the nominal wall-clock cost; the clock aborts only at `HUMAN_OPEN.abortFactor` times it, and a boss
 * it cuts is `human.boss_unmeasured` (a warning: the game is unproven for its difficulty and nothing is repaired for it), anything else `human.unproven`.
 */
export function openHumanPass(a: OpenHumanArgs, budgetMs: number): OpenHumanResult {
  const t0 = performance.now();
  const outer = t0 + budgetMs * HUMAN_OPEN.abortFactor;
  // The job's clock, when it ends first (HumanOptions.clockMs): the pass stops there, not at its own outer limit.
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

  // Pace: per stage of every passed run of the first seed, in run order.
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

  // Bosses: the first start of each boss over the runs (as auto-balance uses), fought after the minutes the profile
  // has played by then (the controls have settled that much).
  const balance = { ...a.balance };
  const steered: Record<string, number> = {};
  const fights: HumanFight[] = [];
  const bosses: HumanBossResult[] = [];
  /** Bosses found too hard whose easier numbers ship untested (the line names them). */
  const easedUntested: string[] = [];
  /** Bosses the clock stopped while they were being fought, before any seed finished its tries. */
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
  /** Fewest seeds a boss's verdict rests on. */
  let measured = nSeeds;
  const b0 = performance.now();
  // The simulated fighting time left, shared by the bosses still to come (as the regional stage splits it).
  let fightSeconds = a.fightSeconds ?? HUMAN_OPEN.fightSeconds;
  starts.forEach(({ start, minutes }, k) => {
    const name = spec.bosses.find((b) => b.id === start.ref)?.name ?? start.ref;
    const bi = spec.bosses.findIndex((b) => b.id === start.ref);
    const path = bi >= 0 ? `bosses[${bi}]` : "";
    /**
     * A boss the clock left without a complete answer ships no harder than written (the regional stage's rule,
     * human/stage.ts noHarderThanWritten): its health and damage multipliers each at most 1 and at most what the
     * balance holds, and whatever the search had already eased (`eased`, lower numbers only) kept. Written to
     * `steered` too: the verify stage merges that into the report's balance.
     */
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
    // Every full measurement by its multipliers, so the fights reported are those the verdict rests on.
    const seen = new Map<string, HumanFight[]>();
    /** Every full measurement in order, with its numbers: the one a result rests on is found again by judging it. */
    const measurements: { hp: number; dmg: number; fights: HumanFight[] }[] = [];
    const key = (h: number, d: number) => `${r2(h)}:${r2(d)}`;
    const measure = (hp: number, dmg: number, probe = false): HumanFight[] => {
      const out: HumanFight[] = [];
      const seeds = probe ? 1 : nSeeds;
      const bal = { ...balance, [`${start.ref}.hp`]: hp, [`${start.ref}.damage`]: dmg };
      for (let j = 0; j < seeds; j++) {
        // A seed the purse (or the clock) leaves no attempt for is still played to that point: humanOpenFight returns it
        // as a cut chain, so the judgement knows a seed is missing (code review 5, M4) instead of judging the rest alone.
        // Seeds still to come cannot change the verdict: they need not be fought.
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
    /** The measurement the verdict rests on, when the shipped numbers are not the measured ones (`untested`). */
    let tested: { hp: number; dmg: number; fights: HumanFight[] } | undefined;
    if (a.steer === false) {
      res = before = judgeBoss(start.ref, measure(hp, dmg), pass, limit);
    } else {
      const out = steerHumanBoss(start.ref, balance, measure, pass, limit, { rounds: HUMAN_OPEN.steer.rounds, deadline, purse, pressOn: true });
      ({ result: res, before } = out);
      steeredOut = out;
      hp = out.hp;
      dmg = out.damage;
      // Cut while the last complete measurement was too hard: those numbers are not shipped (they were measured too
      // hard); the next easier ones the search would have tried are, untested (the verdict stays unproven). A result
      // marked `untested` already is that step (steerHumanBoss took it): it ships as returned, eased once, not twice.
      if (out.untested) {
        const same = (x: HumanBossResult) => JSON.stringify({ ...x, verdict: "" });
        tested = [...measurements].reverse().find((m) => same(judgeBoss(start.ref, m.fights, pass, limit)) === same(res));
      } else if (out.measuredHard && res.verdict === "unproven") ({ hp, damage: dmg } = easeAfterCut(hp, dmg));
      // A boss made harder than the mid bot's balance (a tough game leaning easy) need not fall to the mid bot: the
      // profile's own wins at these numbers are the proof a person can finish it, as in the regional stage.
    }
    // Every unproven result ships no harder than written on either axis, keeping what was eased (second read, M-2): the
    // mid bot's balance can be above x1, and a hard probe's step can raise health.
    if (res.verdict === "unproven") {
      hp = Math.min(hp, 1);
      dmg = Math.min(dmg, 1);
    }
    timing.fightSeconds += spent0 - purse.seconds;
    fightSeconds += Math.max(0, purse.seconds);
    if (steeredOut?.untested || (steeredOut?.measuredHard && res.verdict === "unproven")) easedUntested.push(start.ref);
    // The clock passing after a complete measurement does not undo it (second read, M-3): a result that rests on one
    // stands (inside the window, or the next step after one found too hard); only a boss with none is unmeasured.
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
      // Not "too hard" and not fine: the purse cut seeds, or the search for easier numbers (code review 5, B1, M4).
      const share = Math.round(spent0);
      // Seeds whose chain stopped at a try in which the boss was never fought: not the budget's doing.
      const idle = steeredOut?.cut === "idle" ? (steeredOut.idle ?? 0) : last.filter((f) => f.cut === "idle").length;
      const idleWhy = `on ${idle} seed${idle === 1 ? "" : "s"} a try ran out of time before ${name} was ever fought`;
      // The numbers the win share was measured at: the search's own when it shipped the next step untested.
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

  // Timers: every stage the clock ran on, its estimate against what the clock gave.
  const timers: TimerCheck[] = [];
  for (const r of runs) for (const s of r.stages ?? []) {
    if (s.stage < 0 || s.timer <= 0) continue;
    const e = est.get(`${r.quest}:${s.stage}`)!;
    const qi = spec.quests.findIndex((q) => q.id === r.quest);
    timers.push({ path: `quests[${qi}].stages[${s.stage}]`, quest: r.quest, stage: s.stage, timer: s.timer, estimate: e.clock, spare: r1(s.timer - e.clock) });
  }

  // Replay one mission with a person: a timed story mission first (the tightest), else the one with the most fighting,
  // among those a person would finish within HUMAN_OPEN.replaySeconds by the estimate (a simulated rule).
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
      // The replay measured the clocks of this mission: those stand in for the estimates.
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

  // Night and hunger over the story chain, at the profile's pace.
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

/**
 * Seconds from the start hour to the first nightfall: the deadline a person plays to in a survival game's first day.
 *
 * Nightfall, not the dusk warning (code review 5, h6). The warning is notice that night is coming, shown so a person
 * can head home or light a fire; nothing hostile comes before night itself, so a light built after the warning and
 * before nightfall is in time. The person's pace (the estimate) already carries their reading, lapses and detours, so
 * taking the warning off as well counted a margin twice, and it tied this check to a number tuned for the HUD: when
 * the warning was doubled from 30 to 60 s, every survival game lost 30 s here.
 */
export function secondsToNightfall(clock: { startHour: number; dayLength: number }): number {
  const day = CLOCK.dayLength[Math.max(1, Math.min(5, clock.dayLength)) - 1]!;
  return (((CLOCK.night - clock.startHour) % 24 + 24) % 24) / 24 * day;
}

/**
 * Survival nights: a game whose nights are dangerous must let the profile reach light or a bed before the first
 * night falls. The story chain's estimated seconds up to the first stage that builds a light or a bed are compared
 * with the seconds from the start hour to nightfall (secondsToNightfall).
 */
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

/**
 * Hunger over the story chain: at the profile's pace the bar drains for longer than the bot's. What the chain
 * offers is the bar it starts with, what the bot ate on the way and the food left at the end; a person who needs
 * more than that must go hunting (needs never kill, so this is a warning).
 */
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

/** The test player as issues name it (TEST_PLAYER in @gen/spec): never a claim about people. */
function whoWords(id: HumanProfile["id"], cap = false): string {
  const w = `our ${TEST_PLAYER[id]}`;
  return cap ? w[0]!.toUpperCase() + w.slice(1) : w;
}

const DIFFICULTY_WORDS: Record<Difficulty, string> = { relaxed: "a relaxed game", standard: "a balanced game", tough: "a tough game" };

/** What else the line may say: bosses found too hard and eased but not tested again, and the mission replayed, if one. */
export interface HumanLineContext {
  /** Bosses the test player found too hard that ship at easier numbers nobody tested. */
  easedUntested?: readonly string[];
  /** Bosses fought before the clock ran out with no seed's tries complete: never said to have had no time to fight (M-3). */
  fought?: readonly string[];
  unmet?: readonly string[];
  /** The story mission our test player replayed itself, and whether it finished it. */
  replay?: { title: string; finished: boolean };
}

/**
 * One plain sentence for the creator: the last boss's tries and the tightest timer, or, with neither, what was run.
 * Says only what was run: never "beat" for a boss judged too hard, never "no time to fight" for a boss that was fought.
 */
export function humanLine(spec: GameSpec, d: Difficulty, id: HumanProfile["id"], bosses: HumanBossResult[], timers: TimerCheck[], ctx: HumanLineContext = {}): string {
  const met = bosses.filter((b) => !ctx.unmet?.includes(b.ref));
  const rest = otherBosses(spec, met.slice(0, -1), ctx);
  const parts: string[] = [];
  // The first mention names the test player and says once what it is (the regional line's shape, TEST_PLAYER_NOTE).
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
  // No boss and no timer: say what was run. Missions were timed from our bot's runs at a person's pace; the test
  // player itself played only the mission it replayed, if any.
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

/** The HumanReport of an open world (when no other stage builds one). */
export function openHumanReport(r: OpenHumanResult): HumanReport {
  return {
    version: 1, difficulty: r.difficulty, profile: r.profile, seeds: r.seeds, bosses: r.bosses, regions: [], stages: r.stages,
    tightJumps: 0, minutes: r.minutes, verdict: r.verdict, line: r.line, ms: r.ms,
  };
}

/**
 * A story mission or the finale the mid bot finished. Only the finale may end in "won" (the open-world rule: only the
 * finale wins the game); a story mission whose run ended with the game won has a wrong win condition, which the static
 * check blocks, so it is not a finished mission here (code review 5, h7: the arm that accepted it is gone).
 */
export const finished = (r: Pick<MissionRun, "kind" | "outcome">): boolean => r.outcome === "done" || (r.kind === "finale" && r.outcome === "won");

/**
 * The open-world human pass as the verify stage runs it: only after every story mission and the finale passed (a
 * game the mid bot cannot finish is not measured for people), inside `budgetMs`. Returns the pass's result, or the
 * issue saying why it did not run. The caller puts `openHumanReport(result)` on the report and the steered balance
 * into report.balance (open/stage.ts does both when no other stage made the HumanReport).
 */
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
