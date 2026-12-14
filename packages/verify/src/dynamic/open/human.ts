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
 *    balance toward it with the profile (a harder boss is kept only when the mid bot still wins it).
 * 3. Pace: timers, nightfall and hunger are checked against a person's pace without replaying the game.
 *    The bot's recorded seconds per stage (pace.ts) are scaled per kind of time: travel by the profile's
 *    detour and lapses, fighting by its attack rate against the bot's, plus reading each new instruction.
 * 4. Where the budget allows, one timed or fight-heavy story mission is replayed with a person at the
 *    controls, and the real seconds are compared with the estimate.
 *
 * Whatever the budget cannot afford is reported (`human.unproven`), never skipped in silence.
 */
import {
  CLOCK, HUMAN, HUMAN_OPEN, HUMAN_PASS, HUMAN_SEEDS, NEEDS, PROFILE_FOR,
  type BuiltWorld, type Difficulty, type GameSpec, type HumanBossResult, type HumanProfile, type HumanReport, type HumanVerdict, type Issue,
} from "@gen/spec";
import { createSim } from "@gen/sim";
import type { FightSample } from "../balance";
import { Human } from "../human/human";
import { issue } from "../shared";
import { OpenBot, type BossStart } from "./bot";
import { measureOpenFight, OPEN_TARGETS } from "./balance";
import { missionDirector } from "./director";
import { missionCap, playMission, type MissionRun } from "./playtest";
import type { MissionPlan } from "../../open/plan";
import type { StageTime } from "./pace";

/* ------------------------------------------------------------------ bosses */

export interface OpenHumanFight {
  ref: string;
  seed: number;
  /** Attempts made, the winning one included; the attempt that won (0: never within the patience). */
  attempts: FightSample[];
  wonAt: number;
}

/**
 * One attempt by this person at a boss from its saved start: a fresh sim (a respawn restores the fight), ended
 * by the boss's defeat or the player's first death. The Human carries over between attempts.
 */
export function humanOpenAttempt(spec: GameSpec, world: BuiltWorld, start: BossStart, balance: Record<string, number>, human: Human, botSeed: number, cap: number): FightSample {
  const sim = createSim({ spec, world, seed: botSeed, autostart: true, balance });
  sim.load(start.save);
  sim.drainEvents();
  const bot = new OpenBot(sim, spec, { seed: botSeed, maxBossDeaths: 1, human });
  bot.director = missionDirector(start.quest);
  bot.accept = (q) => q === start.quest;
  bot.quest = start.quest;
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
  return { won, seconds: (sim.state.tick - t0) / 60, hpLostPct: (100 * (sim.state.stats.damageTaken - dmg0)) / Math.max(1, sim.state.player.maxHp), bossLeftPct: won ? 0 : left };
}

/**
 * A chain of attempts by one person until they win, run out of patience (`tries`, default the profile's), or the
 * wall clock passes `deadline`.
 */
export function humanOpenFight(spec: GameSpec, world: BuiltWorld, start: BossStart, balance: Record<string, number>, profile: HumanProfile, seed: number, o: { minutesPlayed?: number; deadline?: number; cap?: number; tries?: number } = {}): OpenHumanFight {
  const human = new Human(profile, seed, { minutesPlayed: o.minutesPlayed });
  const attempts: FightSample[] = [];
  let wonAt = 0;
  const tries = o.tries ?? profile.bossTries;
  for (let i = 0; i < tries; i++) {
    if (i > 0 && o.deadline !== undefined && performance.now() > o.deadline) break;
    const a = humanOpenAttempt(spec, world, start, balance, human, seed * 131 + i, o.cap ?? HUMAN_OPEN.fightCap);
    attempts.push(a);
    if (a.won) {
      wonAt = i + 1;
      break;
    }
  }
  return { ref: start.ref, seed, attempts, wonAt };
}

/** Chains that ended in a win or used up the attempts (not cut short by the wall clock). */
export const finished = (fights: OpenHumanFight[], profile: HumanProfile, d: Difficulty): number =>
  fights.filter((f) => f.wonAt > 0 || f.attempts.length >= attemptsFor(profile, d)).length;

/**
 * Attempts a chain is played to: the profile's patience, but no further than one try past the difficulty's range.
 * A seed not won by then already says "more tries than this difficulty allows", and every further attempt costs
 * about a second of wall clock (it counts as not won within the patience: a little stricter on the win share).
 */
export function attemptsFor(profile: HumanProfile, d: Difficulty): number {
  return Math.max(1, Math.min(profile.bossTries, HUMAN_PASS[d].tries[1] + 1));
}

const median = (xs: number[]): number => {
  if (!xs.length) return 0;
  const s = [...xs].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m]! : (s[m - 1]! + s[m]!) / 2;
};
const r1 = (n: number) => Math.round(n * 10) / 10;
const r2 = (n: number) => Math.round(n * 100) / 100;

/**
 * A boss as the difficulty's profile met it over several seeds (the Design in the stream doc): hard when fewer
 * than `winShare` of the seeds win within the profile's patience or the usual number of tries is above the range;
 * trivial when every seed wins at the first try losing little health, or the usual tries are below the range.
 * A chain cut short by the wall clock that never won is not a loss: with no seed finished, the boss is unproven.
 */
export function judgeOpenBoss(ref: string, fights: OpenHumanFight[], profile: HumanProfile, d: Difficulty): HumanBossResult {
  const pass = HUMAN_PASS[d];
  const patience = attemptsFor(profile, d);
  const done = fights.filter((f) => f.wonAt > 0 || f.attempts.length >= patience);
  const wins = done.filter((f) => f.wonAt > 0);
  const tries = median(done.map((f) => (f.wonAt > 0 ? f.wonAt : patience + 1)));
  const winning = wins.map((f) => f.attempts[f.wonAt - 1]!);
  const wonShare = done.length ? wins.length / done.length : 0;
  const firstTryShare = done.length ? wins.filter((f) => f.wonAt === 1).length / done.length : 0;
  let verdict: HumanVerdict = "ok";
  if (!done.length) verdict = "unproven";
  else if (wonShare < pass.winShare || tries > pass.tries[1]) verdict = "hard";
  else if ((firstTryShare === 1 && winning.every((a) => a.hpLostPct < pass.trivialHpLost)) || tries < pass.tries[0]) verdict = "trivial";
  return {
    ref, tries: r1(tries), wonShare: r2(wonShare), firstTryShare: r2(firstTryShare),
    seconds: r1(median(winning.map((a) => a.seconds))), hpLostPct: Math.round(median(winning.map((a) => a.hpLostPct))), verdict,
  };
}

/**
 * One step of the multipliers toward the window from what the person's attempts showed. Health follows the
 * fight's length at the person's rate of hitting (the extrapolated time of an attempt against the window's
 * short end); damage follows the tries (softer when they lose too often, harder when they never lose).
 */
export function steerStep(hp: number, dmg: number, fights: OpenHumanFight[], verdict: HumanVerdict, d: Difficulty): { hp: number; dmg: number } {
  const pass = HUMAN_PASS[d];
  const s = HUMAN_OPEN.steer;
  const all = fights.flatMap((f) => f.attempts);
  // Time to bring the boss down at this person's rate: a lost attempt is extrapolated from the health it took off.
  const T = median(all.map((a) => a.seconds / (a.won ? 1 : Math.max(0.05, 1 - a.bossLeftPct / 100))));
  const target = pass.seconds[0] + (pass.seconds[1] - pass.seconds[0]) * s.secondsAt;
  let hpMul = 1;
  if (T > pass.seconds[1] || (verdict === "trivial" && T < pass.seconds[0]) || (verdict === "hard" && T > target)) hpMul = clamp(target / Math.max(1, T), s.hpStep[0], s.hpStep[1]);
  // Never won at all: a bigger step (the person is far from the window, and every round costs seconds).
  const none = verdict === "hard" && fights.every((f) => f.wonAt === 0);
  const dmgMul = verdict === "hard" ? s.hardDamage ** (none ? 2 : 1) : verdict === "trivial" ? s.trivialDamage : 1;
  return { hp: r2(clamp(hp * hpMul, s.hp[0], s.hp[1])), dmg: r2(clamp(dmg * dmgMul, s.damage[0], s.damage[1])) };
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
  return { travel: profile.detour * lapse, drive: lapse, fight: rate(botGap), work: rate(workGap), botGap: r2(botGap), workGap: r2(workGap) };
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
 * (once per instruction in the game: `read` holds the gists already read); under a clock they read on the move,
 * so the clock estimate leaves reading out. A wrong first turn costs the way there and back on a stage with travel.
 */
export function estimateStage(profile: HumanProfile, f: PaceFactors, s: StageTime, read: Set<string>, human: Human): Omit<StageEstimate, "key"> {
  // Following someone takes as long as their way does, whoever follows.
  if (TARGET_PACED.has(s.type)) return { seconds: s.seconds, clock: s.used, read: 0 };
  const travel = Math.max(0, s.seconds - s.fight - s.work - s.drive);
  let words = 0;
  for (const t of s.texts) {
    const gist = t.replace(/\d+(\.\d+)?/g, "#");
    if (read.has(gist)) continue;
    read.add(gist);
    words += human.readFor(t);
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
  /** Replay one story mission with a person when the budget allows (default true). */
  replay?: boolean;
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
  /** Per-boss fights (every attempt), for tables and tests. */
  fights: OpenHumanFight[];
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
  /** Wall-clock ms of the boss fights (first measurement, steering) and attempts made in all. */
  timing: { measure: number; steer: number; attempts: number };
}

/**
 * The human pass. `budgetMs` is wall-clock: bosses take what they need first (they decide the verdict), then the
 * replay if a share is left; pace checks cost nothing. What the budget cannot afford is reported as unproven.
 */
export function openHumanPass(a: OpenHumanArgs, budgetMs: number): OpenHumanResult {
  const t0 = performance.now();
  const deadline = t0 + budgetMs;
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
  const read = new Set<string>();
  const est = new Map<string, StageEstimate>();
  const missionSeconds = new Map<string, number>();
  for (const r of runs) {
    let total = 0;
    for (const s of r.stages ?? []) {
      const e = estimateStage(profile, pace, s, read, reader);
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
  const fights: OpenHumanFight[] = [];
  const bosses: HumanBossResult[] = [];
  const starts: { start: BossStart; minutes: number }[] = [];
  let played = 0;
  for (const r of runs) {
    for (const s of r.bossStarts ?? []) if (!starts.some((x) => x.start.ref === s.ref)) starts.push({ start: s, minutes: played / 60 });
    played += missionSeconds.get(r.quest) ?? 0;
  }
  const timing = { measure: 0, steer: 0, attempts: 0 };
  /** Fewest seeds a boss's verdict rests on (chains cut short by the budget do not count). */
  let measured = nSeeds;
  const bossShare = a.replay === false ? 1 : HUMAN_OPEN.bossShare;
  starts.forEach(({ start, minutes }, i) => {
    const name = spec.bosses.find((b) => b.id === start.ref)?.name ?? start.ref;
    const bi = spec.bosses.findIndex((b) => b.id === start.ref);
    const mine = t0 + budgetMs * bossShare;
    if (mine - performance.now() < HUMAN_OPEN.minBossMs) {
      // Not even one attempt fits: say so instead of overrunning the budget.
      bosses.push({ ref: start.ref, tries: 0, wonShare: 0, firstTryShare: 0, seconds: 0, hpLostPct: 0, verdict: "unproven" });
      measured = 0;
      issues.push(issue("human.unproven", bi >= 0 ? `bosses[${bi}]` : "", `${name} was not fought by ${whoWords(profile.id)}: the human pass had no time left for it.`));
      return;
    }
    const until = performance.now() + Math.max(HUMAN_OPEN.minBossMs, (mine - performance.now()) / (starts.length - i));
    const measure = (bal: Record<string, number>, seeds = nSeeds): OpenHumanFight[] => {
      const out: OpenHumanFight[] = [];
      for (let k = 0; k < seeds; k++) {
        if (k > 0 && performance.now() > until) break;
        // Seeds still to come cannot change the verdict: save the wall clock.
        if (k >= 2 && settled(start.ref, out, seeds, profile, d)) break;
        out.push(humanOpenFight(spec, world, start, bal, profile, firstSeed * 1009 + k + 1, { minutesPlayed: minutes, deadline: until, tries: attemptsFor(profile, d) }));
      }
      return out;
    };
    const m0 = performance.now();
    let f = measure(balance);
    timing.measure += performance.now() - m0;
    timing.attempts += f.reduce((x, y) => x + y.attempts.length, 0);
    const s0 = performance.now();
    let res = judgeOpenBoss(start.ref, f, profile, d);
    const before = res;
    // Steering from the mid-bot balance, a few rounds while the boss's share of the budget lasts.
    if (a.steer !== false) {
      let hp = balance[`${start.ref}.hp`] ?? 1;
      let dmg = balance[`${start.ref}.damage`] ?? 1;
      for (let round = 0; round < HUMAN_OPEN.steer.rounds && (res.verdict === "hard" || res.verdict === "trivial") && performance.now() < until; round++) {
        const next = steerStep(hp, dmg, f, res.verdict, d);
        if (next.hp === hp && next.dmg === dmg) break;
        const trial = { ...balance, [`${start.ref}.hp`]: next.hp, [`${start.ref}.damage`]: next.dmg };
        // A boss made harder for the profile must still fall to the mid bot (which proved the mission).
        if (res.verdict === "trivial" && !measureOpenFight(spec, world, start, trial, firstSeed * 31 + 7, OPEN_TARGETS.fightCap).won) break;
        // Steering rounds probe on fewer seeds (an attempt costs about a second of wall clock); the verdict is theirs.
        const f2 = measure(trial, Math.min(nSeeds, HUMAN_OPEN.steer.seeds));
        timing.attempts += f2.reduce((x, y) => x + y.attempts.length, 0);
        const r2 = judgeOpenBoss(start.ref, f2, profile, d);
        // Keep a step that did not make things worse: a softer boss that is still out of reach for this person is
        // a step on the way (the next round goes further), not a reason to stop.
        if (!worse(r2, res, d)) {
          ({ hp, dmg } = next);
          f = f2;
          res = r2;
        } else break;
      }
      if (hp !== (balance[`${start.ref}.hp`] ?? 1)) steered[`${start.ref}.hp`] = balance[`${start.ref}.hp`] = hp;
      if (dmg !== (balance[`${start.ref}.damage`] ?? 1)) steered[`${start.ref}.damage`] = balance[`${start.ref}.damage`] = dmg;
    }
    timing.steer += performance.now() - s0;
    fights.push(...f);
    bosses.push(res);
    const who = whoWords(profile.id);
    const n = finished(f, profile, d);
    measured = Math.min(measured, n);
    const seen = `${who} over ${n} seed${n === 1 ? "" : "s"}: usually won on try ${res.tries}, ${Math.round(res.wonShare * 100)}% of seeds won within ${attemptsFor(profile, d)} tries`;
    const path = bi >= 0 ? `bosses[${bi}]` : "";
    if (steered[`${start.ref}.hp`] !== undefined || steered[`${start.ref}.damage`] !== undefined) {
      issues.push(issue("balance.applied", path, `Human balance for ${name} (${d}): health x${balance[`${start.ref}.hp`] ?? 1}, damage x${balance[`${start.ref}.damage`] ?? 1}; before: ${before.verdict}, tries ${before.tries}; after: ${res.verdict}, tries ${res.tries}.`));
    }
    if (res.verdict === "hard") {
      issues.push(issue("human.boss_hard", path, `${name} is too hard for a ${d} game: ${seen}.`, `Lower ${name}'s toughness or attack power, or give the player a stronger weapon or heals before the fight.`));
    } else if (res.verdict === "trivial") {
      issues.push(issue("human.boss_trivial", path, `${name} is too easy for a ${d} game: ${seen}, losing ${res.hpLostPct}% health.`, `Raise ${name}'s toughness or attack power.`));
    } else if (res.verdict === "unproven") {
      issues.push(issue("human.unproven", path, `${name} was not fought by ${who}: the human pass ran out of time.`));
    }
  });

  // Timers: every stage the clock ran on, its estimate against what the clock gave.
  const timers: TimerCheck[] = [];
  for (const r of runs) for (const s of r.stages ?? []) {
    if (s.stage < 0 || s.timer <= 0) continue;
    const e = est.get(`${r.quest}:${s.stage}`)!;
    const qi = spec.quests.findIndex((q) => q.id === r.quest);
    timers.push({ path: `quests[${qi}].stages[${s.stage}]`, quest: r.quest, stage: s.stage, timer: s.timer, estimate: e.clock, spare: r1(s.timer - e.clock) });
  }

  // Replay one mission with a person: a timed story mission first (the tightest), else the one with the most fighting.
  let replay: OpenHumanReplay | undefined;
  if (a.replay !== false) {
    const left = deadline - performance.now();
    // The wall clock a replay costs: the bot's run, stretched by the person's pace.
    const cost = (r: MissionRun) => r.cpuMs * Math.max(1, (missionSeconds.get(r.quest) ?? r.seconds) / Math.max(1, r.seconds));
    const pick = pickReplay(runs, timers, (r) => cost(r) < left);
    if (pick && left > HUMAN_OPEN.minReplayMs) {
      const m = (a.plan?.missions ?? []).find((x) => x.quest === pick.quest);
      if (m) {
        const r0 = performance.now();
        const human = new Human(profile, firstSeed * 7 + 3, { minutesPlayed: played / 120 });
        const { run } = playMission(spec, world, firstSeed, m, { human, balance, cap: Math.round(missionCap(spec, m) * profile.timeFactor), maxBossDeaths: profile.bossTries });
        const real = (run.stages ?? []).filter((s) => s.stage >= 0);
        const seconds = r1(real.reduce((x, s) => x + s.seconds, 0));
        const estimate = r1((pick.stages ?? []).filter((s) => s.stage >= 0).reduce((x, s) => x + (est.get(`${pick.quest}:${s.stage}`)?.seconds ?? 0), 0));
        replay = { quest: pick.quest, outcome: run.outcome, seconds, estimate, ratio: estimate > 0 ? r2(seconds / estimate) : 0, ms: Math.round(performance.now() - r0) };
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
            ? issue("human.timer_tight", `quests[${qi}]`, `${whoWords(profile.id, true)} ran out of time on "${title}" when it was replayed with a person at the controls (${why.slice(0, 200)}).`, "Raise the stage's timer tier or shorten its route.")
            : issue("human.unproven", `quests[${qi}]`, `"${title}" replayed with ${whoWords(profile.id)} did not finish (${run.outcome}: ${why.slice(0, 200)}); the mid bot finished it, so this is reported, not failed.`));
        }
      }
    } else if (pickReplay(runs, timers, () => true)) {
      issues.push(issue("human.unproven", "", `No mission was replayed with ${whoWords(profile.id)} for lack of time; timers and pace are estimates from the bot's runs.`));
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
    balance, steered, issues, verdict, line: humanLine(spec, d, profile.id, bosses, timers), ms,
    timing: { measure: Math.round(timing.measure), steer: Math.round(timing.steer), attempts: timing.attempts },
  };
}

/**
 * Whatever the seeds still to come do (lose every try, win at the first try untouched, or win within the range), the
 * verdict stays the same.
 */
export function settled(ref: string, fights: OpenHumanFight[], seeds: number, profile: HumanProfile, d: Difficulty): boolean {
  const left = seeds - fights.length;
  if (left <= 0) return true;
  const n = attemptsFor(profile, d);
  const lose = (): FightSample => ({ won: false, seconds: 60, hpLostPct: 100, bossLeftPct: 50 });
  const make = (wonAt: number, hp: number): OpenHumanFight => ({
    ref, seed: -1, wonAt, attempts: [...Array.from({ length: Math.max(0, (wonAt || n) - (wonAt ? 1 : 0)) }, lose), ...(wonAt ? [{ won: true, seconds: 60, hpLostPct: hp, bossLeftPct: 0 }] : [])],
  });
  const pass = HUMAN_PASS[d];
  const cases = [make(0, 0), make(1, 0), make(pass.tries[0], 60), make(Math.min(n, pass.tries[1]), 60)];
  const v = cases.map((c) => judgeOpenBoss(ref, [...fights, ...Array.from({ length: left }, () => c)], profile, d).verdict);
  return v.every((x) => x === v[0]);
}

/** A step is worse when it leaves ok, flips hard to trivial or back, or takes the tries and win share further out. */
function worse(n: HumanBossResult, o: HumanBossResult, d: Difficulty): boolean {
  if (n.verdict === "ok" || n.verdict === o.verdict && n.verdict === "unproven") return false;
  if (o.verdict === "ok" || n.verdict !== o.verdict) return true;
  const pass = HUMAN_PASS[d];
  const dist = (r: HumanBossResult) => Math.max(0, pass.winShare - r.wonShare) * 4 + Math.max(0, r.tries - pass.tries[1]) + Math.max(0, pass.tries[0] - r.tries) + (r.verdict === "trivial" ? Math.max(0, pass.trivialHpLost - r.hpLostPct) / 100 : 0);
  return dist(n) > dist(o);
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
 * Survival nights: a game whose nights are dangerous must let the profile reach light or a bed before the first
 * night falls. The story chain's estimated seconds up to the first stage that builds a light or a bed are compared
 * with the seconds from the start hour to nightfall (less the dusk warning).
 */
function nightCheck(spec: GameSpec, chain: MissionRun[], est: Map<string, StageEstimate>, profile: HumanProfile): Issue[] {
  const clock = spec.open?.clock;
  if (!clock || !clock.nights || !spec.blocks?.length) return [];
  const day = CLOCK.dayLength[Math.max(1, Math.min(5, clock.dayLength)) - 1]!;
  const toNight = (((CLOCK.night - clock.startHour) % 24 + 24) % 24) / 24 * day - CLOCK.duskWarning;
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
          `Night falls ${Math.round(toNight + CLOCK.duskWarning)} s into the game, but ${whoWords(profile.id)} would build the first light or bed ("${q!.title}", stage ${s.stage + 1}) only after about ${Math.round(t)} s.`,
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

function whoWords(id: HumanProfile["id"], cap = false): string {
  const w = id === "newcomer" ? "a newcomer" : id === "average" ? "our average player" : "a practised player";
  return cap ? w[0]!.toUpperCase() + w.slice(1) : w;
}

const DIFFICULTY_WORDS: Record<Difficulty, string> = { relaxed: "a relaxed game", standard: "a balanced game", tough: "a tough game" };

/** One plain sentence for the creator: the last boss's tries and the tightest timer. */
export function humanLine(spec: GameSpec, d: Difficulty, id: HumanProfile["id"], bosses: HumanBossResult[], timers: TimerCheck[]): string {
  const parts: string[] = [];
  const last = bosses[bosses.length - 1];
  if (last) {
    const name = spec.bosses.find((b) => b.id === last.ref)?.name ?? last.ref;
    if (last.verdict === "unproven") parts.push(`${whoWords(id)} had no time to fight ${name}`);
    else if (last.wonShare === 0) parts.push(`${whoWords(id)} could not beat ${name}`);
    else parts.push(`${whoWords(id)} beat ${name} on try ${Math.max(1, Math.round(last.tries))}`);
  }
  const tight = [...timers].sort((a, b) => a.spare - b.spare)[0];
  if (tight) parts.push(tight.spare >= 0 ? `had ${Math.round(tight.spare)} seconds to spare on the tightest timer` : `ran ${Math.round(-tight.spare)} seconds over the tightest timer`);
  if (!parts.length) return `Playtested for ${DIFFICULTY_WORDS[d]}: ${whoWords(id)} finished every mission.`;
  return `Playtested for ${DIFFICULTY_WORDS[d]}: ${parts.join(" and ")}.`;
}

/** The HumanReport of an open world (when no other stage builds one). */
export function openHumanReport(r: OpenHumanResult): HumanReport {
  return {
    version: 1, difficulty: r.difficulty, profile: r.profile, seeds: r.seeds, bosses: r.bosses, regions: [], stages: r.stages,
    tightJumps: 0, minutes: r.minutes, verdict: r.verdict, line: r.line, ms: r.ms,
  };
}

/**
 * The open-world human pass as the verify stage runs it: only after every story mission and the finale passed (a
 * game the mid bot cannot finish is not measured for people), inside `budgetMs`. Returns the pass's result, or the
 * issue saying why it did not run. The caller puts `openHumanReport(result)` on the report and the steered balance
 * into report.balance (open/stage.ts does both when no other stage made the HumanReport).
 */
export function openHumanForStage(spec: GameSpec, rep: { runs: MissionRun[]; skipped: string[]; balance: Record<string, number> }, worldFor: (seed: number) => BuiltWorld, plan: MissionPlan | undefined, o: { budgetMs?: number; seeds?: number } = {}): { result?: OpenHumanResult; issues: Issue[] } {
  const main = rep.runs.filter((r) => r.kind === "story" || r.kind === "finale");
  const failed = main.filter((r) => r.outcome !== "done" && r.outcome !== "won");
  const skipped = (plan?.missions ?? []).filter((m) => (m.kind === "story" || m.kind === "finale") && rep.skipped.includes(m.quest));
  if (!main.length || failed.length || skipped.length) {
    const why = !main.length ? "no story mission was played" : failed.length ? `the mid bot did not finish ${failed.map((r) => r.quest).join(", ")}` : `${skipped.map((m) => m.quest).join(", ")} were not played for lack of time`;
    return { issues: [issue("human.unproven", "", `The human pass did not run: ${why}.`)] };
  }
  const budgetMs = o.budgetMs ?? HUMAN_OPEN.budgetMs;
  const result = openHumanPass({ spec, worldFor, runs: rep.runs, balance: rep.balance, plan, ...(o.seeds ? { seeds: o.seeds } : {}) }, budgetMs);
  const issues = [...result.issues];
  if (result.ms > budgetMs * HUMAN_OPEN.overBudget) issues.push(issue("human.over_budget", "", `The human pass took ${(result.ms / 1000).toFixed(1)} s against a budget of ${(budgetMs / 1000).toFixed(1)} s.`));
  return { result, issues };
}
