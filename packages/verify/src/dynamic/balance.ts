/**
 * The "balance" stage: measure each boss fight with the mid-skill bot (from
 * the situation where the main playthrough met it, so the player has what a
 * real player would have) and each region's cost, derive SimOptions.balance
 * multipliers that bring fights into the target windows, then play the whole
 * game again with them to confirm. Nothing here is hard-coded per game: run it
 * again after the enemy and boss behaviours change and it finds new numbers.
 */
import { BALANCE_WINDOW, HAZARD_EASE, HUMAN_STEER, type BuiltWorld, type GameSpec, type Injection, type Issue } from "@gen/spec";
import { createSim } from "@gen/sim";
import type { VerifyStage } from "../pipeline";
import { Bot, type PlaytestRun } from "./bot";
import type { PlanHints } from "./brain";
import { WorldKnowledge } from "./knowledge";
import { playthrough, runIssues } from "./playtest";
import { dyn, issue, stageBudget, timed, worldFor } from "./shared";
import { humanOn } from "./human/on";
import { easeHazards, enemyCost, hazardFalls, hazardWords } from "./hurt";
import { because, keepOf, refOf, type KeepState } from "./keep";

export interface BalanceTargets {
  /** Seconds a boss fight should take a mid-skill player. */
  bossSeconds: [number, number];
  /** Share of the player's health (percent) a boss fight should cost. */
  bossHpLost: [number, number];
  /** A region costing more than this share of max health (or any death) is too hard. */
  regionMaxShare: number;
  /** A region with enemies costing less than this is trivial. */
  regionMinShare: number;
  /** Measurement rounds per boss, and bot seeds per measurement. */
  rounds: number;
  samples: number;
  /** Simulated seconds per measured fight. */
  fightCap: number;
  /** Wall-clock budget (ms) for all boss measurements of one run. */
  budgetMs: number;
}

export const TARGETS: BalanceTargets = {
  ...BALANCE_WINDOW.standard, rounds: 4, samples: 2, fightCap: 180, budgetMs: 8000,
};

/** The targets for a game's chosen difficulty (#51): its own windows (BALANCE_WINDOW), the same search otherwise. */
export const targetsFor = (spec: Pick<GameSpec, "meta">): BalanceTargets => ({ ...TARGETS, ...BALANCE_WINDOW[spec.meta.difficulty ?? "standard"] });

export interface FightSample {
  won: boolean;
  seconds: number;
  hpLostPct: number;
  /** Boss health left (percent) when the attempt ended. */
  bossLeftPct: number;
}

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const r2 = (v: number) => Math.round(v * 100) / 100;

/** One attempt at a boss from a recorded situation with the given multipliers. */
export function measureFight(spec: GameSpec, world: BuiltWorld, ref: string, start: Injection, balance: Record<string, number>, botSeed: number, hints: PlanHints, cap: number): FightSample {
  const know = new WorldKnowledge(spec, world);
  const pl = know.placements(ref, "boss")[0]!;
  const sim = createSim({ spec, world, seed: botSeed, autostart: true, balance });
  sim.inject({ ...start, area: pl.area, hpPct: 100 });
  sim.drainEvents();
  const bot = new Bot(sim, spec, { seed: botSeed, hints, maxBossAttempts: 1 });
  const dmg0 = sim.state.stats.damageTaken;
  const deaths0 = sim.state.stats.deaths;
  let t0 = -1;
  let left = 100;
  const r = bot.runUntil(() => {
    const b = sim.state.boss;
    if (b && t0 < 0) t0 = sim.state.tick;
    if (b) left = (100 * b.hp) / Math.max(1, b.maxHp);
    return bot.bossesDown.has(ref) || sim.state.stats.deaths > deaths0;
  }, cap, { kind: "boss", area: pl.area, ref, x: pl.spawn.x, y: pl.spawn.y, why: `fight ${ref}` });
  void r;
  const won = bot.bossesDown.has(ref);
  const seconds = t0 < 0 ? cap : (sim.state.tick - t0) / 60;
  const maxHp = sim.state.player.maxHp;
  return { won, seconds, hpLostPct: (100 * (sim.state.stats.damageTaken - dmg0)) / Math.max(1, maxHp), bossLeftPct: won ? 0 : left };
}

export interface BossBalance {
  ref: string;
  hp: number;
  damage: number;
  before: FightSample;
  after: FightSample;
  inWindow: boolean;
}

function average(xs: FightSample[]): FightSample {
  const n = xs.length;
  return {
    won: xs.filter((x) => x.won).length * 2 >= n,
    seconds: xs.reduce((a, x) => a + x.seconds, 0) / n,
    hpLostPct: xs.reduce((a, x) => a + x.hpLostPct, 0) / n,
    bossLeftPct: xs.reduce((a, x) => a + x.bossLeftPct, 0) / n,
  };
}

export const inWindow = (s: FightSample, t: BalanceTargets) =>
  s.won && s.seconds >= t.bossSeconds[0] && s.seconds <= t.bossSeconds[1] && s.hpLostPct >= t.bossHpLost[0] && s.hpLostPct <= t.bossHpLost[1];

/**
 * Find hp and damage multipliers for one boss: fight time scales with boss
 * health; health lost scales with boss damage times fight time. Each round
 * measures, models both as proportional, and steers toward the window centre.
 */
export function balanceBoss(spec: GameSpec, world: BuiltWorld, ref: string, start: Injection, base: Record<string, number>, seed: number, hints: PlanHints, t = TARGETS, first?: FightSample, deadline = Infinity): BossBalance {
  return steerBoss(ref, base, (hp, dmg, i) => measureFight(spec, world, ref, start, { ...base, [`${ref}.hp`]: hp, [`${ref}.damage`]: dmg }, seed * 31 + i, hints, t.fightCap), t, first, deadline);
}

/**
 * The steering of balanceBoss with any way of measuring one attempt (sample i at the
 * given multipliers): the regional bot from an injected situation, or the open-world
 * bot from a saved mission run (open/balance.ts).
 */
export function steerBoss(ref: string, base: Record<string, number>, attempt: (hp: number, dmg: number, sample: number) => FightSample, t = TARGETS, first?: FightSample, deadline = Infinity): BossBalance {
  let hp = base[`${ref}.hp`] ?? 1;
  let dmg = base[`${ref}.damage`] ?? 1;
  const measure = () => average(Array.from({ length: t.samples }, (_, i) => attempt(hp, dmg, i)));
  const before = first ?? measure();
  let m = before;
  let best = { hp, dmg, m, miss: miss(m, t) };
  // Aim at the shorter end of the time window: the least change that lands inside it.
  const midT = t.bossSeconds[0] + (t.bossSeconds[1] - t.bossSeconds[0]) * 0.2;
  const midL = (t.bossHpLost[0] + t.bossHpLost[1]) / 2;
  for (let round = 0; round < t.rounds && !inWindow(m, t) && performance.now() < deadline; round++) {
    // Time to kill and health lost per second at the current numbers (a lost fight is extrapolated).
    const done = m.won ? 1 : Math.max(0.05, 1 - m.bossLeftPct / 100);
    const T = m.seconds / done;
    const rate = Math.max(0.05, m.hpLostPct / Math.max(1, m.seconds));
    // Damped steps (single fights are noisy): at most halve or double per round.
    const hpMul = clamp(Math.sqrt(midT / T) ** 1.4, 0.5, 2);
    const T2 = T * hpMul;
    const dmgMul = clamp((midL / (rate * T2)) ** 0.7, 0.5, 2);
    hp = clamp(hp * hpMul, HUMAN_STEER.hp[0], HUMAN_STEER.hp[1]);
    dmg = clamp(dmg * dmgMul, HUMAN_STEER.damage[0], HUMAN_STEER.damage[1]);
    m = measure();
    const ms = miss(m, t);
    if (ms < best.miss) best = { hp, dmg, m, miss: ms };
  }
  return { ref, hp: r2(best.hp), damage: r2(best.dmg), before, after: best.m, inWindow: inWindow(best.m, t) };
}

/** How far a fight is from the target windows (0 inside; a lost fight is far). */
function miss(m: FightSample, t: BalanceTargets): number {
  if (!m.won) return 1000 + m.bossLeftPct;
  const out = (v: number, [a, b]: [number, number]) => (v < a ? (a - v) / a : v > b ? (v - b) / b : 0);
  return out(m.seconds, t.bossSeconds) + out(m.hpLostPct, t.bossHpLost);
}

/**
 * Enemy damage multipliers for regions that are too costly or trivial in the main run. With `why`, each enemy key
 * eased gets one plain sentence on the region that asked for it (a revision keeping its stored balance, keep.ts).
 */
export function balanceRegions(spec: GameSpec, run: PlaytestRun, t = TARGETS, why?: Map<string, string>): Record<string, number> {
  const out: Record<string, number> = {};
  const costly = new Set<string>();
  const ease = (ids: Iterable<string>, mul: number, said: string) => {
    for (const id of ids) {
      const k = `${id}.damage`;
      if (why && mul < 1 && !why.has(k)) why.set(k, said);
      out[k] = out[k] === undefined ? mul : Math.min(out[k]!, mul);
    }
  };
  const times = (n: number) => `${n} ${n === 1 ? "time" : "times"}`;
  for (const [id, r] of Object.entries(run.regions)) {
    const reg = spec.regions.find((x) => x.id === id);
    if (!reg) continue;
    const onHazards = hazardFalls(r);
    const eased = easeHazards(spec, (r.hurt?.falls ?? []).filter((f) => !f.fight).length, onHazards, 1);
    if (eased < 1) ease(["hazard"], eased, `the playtest bot fell in ${reg.name} (${hazardWords(onHazards)}) at the stored numbers`);
    if (!reg.enemies.length) continue;
    const mix = reg.enemies.map((e) => e.enemy);
    if (reg.boss) {
      // A boss's region (#260): its rooms on the way to the fight are eased when the bot fell there outside the fight
      // (each lost attempt at the boss is the fight's). Never on the health share (it holds the fight's damage) and
      // never made harder; the boss's keys and what it summons are left to its own fight.
      const f = run.result.bossFights[reg.boss];
      const rooms = Math.max(0, r.deaths - (f ? (f.won ? f.attempts - 1 : f.attempts) : 0));
      const cost = enemyCost(r, mix, { rooms: true });
      const falls = Math.min(rooms, cost.falls);
      if (falls === 0) continue;
      const summons = new Set((spec.bosses.find((b) => b.id === reg.boss)?.phases ?? []).flatMap((p) => p.attacks.map((a) => a.minion)).filter(Boolean));
      ease([...cost.fell].filter((e) => !summons.has(e)), clamp(1 / (1 + falls), 0.35, 0.9), `the playtest bot fell ${times(falls)} to enemies in ${reg.name} before its boss fight at the stored numbers`);
      continue;
    }
    const total = r.damage / Math.max(1, r.maxHp);
    const cost = enemyCost(r, mix);
    const share = cost.damage / Math.max(1, r.maxHp);
    if (r.deaths > 0 || total > t.regionMaxShare) for (const e of mix) costly.add(`${e}.damage`);
    if (cost.falls > 0 || share > t.regionMaxShare) {
      const mul = clamp(t.regionMaxShare / Math.max(share, t.regionMaxShare * (1 + cost.falls)), 0.35, 0.9);
      ease(share > t.regionMaxShare ? cost.hurt : cost.fell, mul, `the playtest bot ${cost.falls > 0 ? `fell ${times(cost.falls)} to enemies` : `lost ${Math.round(share * 100)}% of its health to enemies`} in ${reg.name} at the stored numbers`);
    } else if (r.deaths === 0 && total < t.regionMinShare && r.seconds > 20) ease(mix, 1.25, "");
  }
  for (const k of costly) if (out[k]! > 1) delete out[k];
  for (const k of Object.keys(out)) out[k] = r2(out[k]!);
  return out;
}

/**
 * Region easing for a revision that keeps its stored balance: the main run was played with the stored numbers, so
 * an enemy a region asks to ease is eased from its stored value (not below the balance stage's floor of 0.35), a
 * touched enemy takes the fresh value as without the option, and no enemy the edit did not touch is made harder.
 */
function keptRegions(spec: GameSpec, run: PlaytestRun, t: BalanceTargets, keep: KeepState): Record<string, number> {
  const why = new Map<string, string>();
  const fresh = balanceRegions(spec, run, t, why);
  const out: Record<string, number> = { ...keep.start };
  for (const [k, mul] of Object.entries(fresh)) {
    if (keep.touched.has(refOf(k))) {
      out[k] = mul;
      continue;
    }
    if (mul >= 1) continue;
    const was = keep.start[k] ?? 1;
    const next = r2(Math.min(was, Math.max(k === HAZARD_EASE.key ? HAZARD_EASE.floor : 0.35, was * mul)));
    if (next === was) continue;
    out[k] = next;
    because(keep, [k], why.get(k) ?? "a region asked for it to be eased");
  }
  return out;
}

export interface BalanceOutcome {
  balance: Record<string, number>;
  bosses: BossBalance[];
  recheck?: PlaytestRun;
  issues: Issue[];
}

export function autoBalance(spec: GameSpec, world: BuiltWorld, seed: number, hints: PlanHints, main: { bot: Bot; run: PlaytestRun }, t = TARGETS, maxSeconds?: number, budgetMs = t.budgetMs, opts: { noBosses?: boolean; keep?: KeepState } = {}): BalanceOutcome {
  const issues: Issue[] = [];
  const t0 = performance.now();
  const keep = opts.keep;
  /** What the main run was played with: nothing, or a revision's stored balance (keep.ts). */
  const start = keep?.start ?? {};
  const balance: Record<string, number> = keep ? keptRegions(spec, main.run, t, keep) : { ...balanceRegions(spec, main.run, t) };
  const bosses: BossBalance[] = [];
  const know = new WorldKnowledge(spec, world);
  // With the human stage on, boss fights are tuned there, against a person's rate of hitting (human/stage.ts).
  for (const b of opts.noBosses ? [] : spec.bosses) {
    const pl = know.placements(b.id, "boss")[0];
    if (!pl) continue;
    const at = main.bot.bossStarts.find((s) => s.ref === b.id)?.at;
    if (!at) continue; // never reached: the playtest issues already say why
    // A revision keeps a boss the edit did not touch while the main run (played with its stored numbers) beat it.
    const f0 = main.bot.fights[b.id];
    if (keep && !keep.touched.has(b.id)) {
      if (f0?.won) continue;
      because(keep, [`${b.id}.hp`, `${b.id}.damage`], `the playtest bot could not beat ${b.name} at the stored numbers`);
    }
    // The main playthrough's first attempt is the first measurement.
    const f = main.bot.fights[b.id];
    const first: FightSample | undefined = f && f.attempts >= 1 && Object.keys(balance).every((k) => !k.startsWith(`${b.id}.`))
      ? { won: f.won && f.attempts === 1, seconds: f.firstSeconds ?? f.seconds, hpLostPct: f.won && f.attempts === 1 ? f.hpLostPct : 100, bossLeftPct: f.won && f.attempts === 1 ? 0 : f.firstLeftPct ?? f.bossLeftPct ?? 50 }
      : undefined;
    const left = spec.bosses.length - bosses.length;
    const res = balanceBoss(spec, world, b.id, at, balance, seed, hints, t, first, performance.now() + Math.max(500, (t0 + budgetMs - performance.now()) / Math.max(1, left)));
    bosses.push(res);
    if (res.hp !== 1) balance[`${b.id}.hp`] = res.hp;
    else if (keep) delete balance[`${b.id}.hp`];
    if (res.damage !== 1) balance[`${b.id}.damage`] = res.damage;
    else if (keep) delete balance[`${b.id}.damage`];
  }
  let recheck: PlaytestRun | undefined;
  // What differs from the numbers the main run was played with (every key, without a stored balance).
  const changed = movedKeys(start, balance).length > 0;
  // A playthrough stuck on navigation or a missing piece cannot be fixed by numbers: no re-check then.
  const fixable = main.run.result.outcome === "won" || main.run.result.outcome === "lost";
  // With boss steering left to the human stage, a run lost at a boss is confirmed there, after it has steered.
  const later = !!opts.noBosses && main.run.result.outcome === "lost" && main.bot.bossStarts.length > 0;
  if (fixable && !later && (changed || main.run.result.outcome === "lost")) {
    const first = [...main.bot.bossStarts].sort((a, b) => a.seconds - b.seconds)[0];
    const confirm = (): PlaytestRun => {
      const now = movedKeys(start, balance);
      // Only boss numbers changed: replay from the first boss fight's situation to the end (cheaper, same check).
      const bossOnly = now.every((k) => spec.bosses.some((b) => k.startsWith(`${b.id}.`)));
      // A main run that lost is confirmed by a whole playthrough, so a game that ships has one full winning run.
      return bossOnly && first && main.run.result.outcome === "won" ? playFrom(spec, world, seed, balance, hints, first.at, maxSeconds) : playthrough(spec, world, { seed, balance, hints, maxSeconds }).run;
    };
    recheck = confirm();
    // The overshoot (feedback round, stream G): a main run that WON at the numbers it was played with must never be
    // failed because balance then made a fight harder. A confirming run lost at a boss steps back what balance raised.
    if (main.run.result.outcome === "won" && recheck.result.outcome !== "won") {
      const back = stepBack(spec, recheck, start, balance, confirm);
      // Undefined: back at the main run's own numbers, and the main run (already in the report) is the confirmation.
      recheck = back.run;
      for (const bb of bosses) {
        bb.hp = balance[`${bb.ref}.hp`] ?? start[`${bb.ref}.hp`] ?? 1;
        bb.damage = balance[`${bb.ref}.damage`] ?? start[`${bb.ref}.damage`] ?? 1;
      }
      issues.push(issue("balance.stepped_back", "", back.note));
    }
  }
  if (recheck) {
    issues.push(...runIssues(spec, world, recheck, { balanceLater: false, label: "After auto-balance:" }).map((i) => ({ ...i, code: i.code === "playtest.lost" ? "balance.failed" : i.code })));
    if (recheck.result.outcome !== "won" && !issues.some((i) => i.code === "balance.failed")) {
      issues.push(issue("balance.failed", "", `Even with auto-balance (${JSON.stringify(balance)}) the mid-skill bot did not finish (outcome ${recheck.result.outcome}).`, "Fix the issues reported for the balanced playtest."));
    }
  }
  for (const bb of bosses) {
    const bi = spec.bosses.findIndex((x) => x.id === bb.ref);
    const fight = recheck?.result.bossFights[bb.ref];
    const after = fight ? { won: fight.won, seconds: fight.seconds, hpLostPct: fight.hpLostPct, bossLeftPct: 0 } : bb.after;
    if (!inWindow(after, t)) {
      issues.push(issue("balance.boss_window", `bosses[${bi}]`,
        `After auto-balance (hp x${bb.hp}, damage x${bb.damage}) the fight with ${bb.ref} ${after.won ? "is won" : "is lost"} in ${Math.round(after.seconds)}s at ${Math.round(after.hpLostPct)}% of the player's health; the target is ${t.bossSeconds[0]}-${t.bossSeconds[1]}s and ${t.bossHpLost[0]}-${t.bossHpLost[1]}%.`,
        after.won && after.hpLostPct < t.bossHpLost[0] ? `Raise ${bb.ref}'s attack power or speed.` : `Lower ${bb.ref}'s toughness or attack power, or give its phases fewer attacks.`));
    }
  }
  if (movedKeys(start, balance).length) issues.push(issue("balance.applied", "", `Auto-balance multipliers: ${Object.entries(balance).map(([k, v]) => `${k} x${v}`).join(", ")}.`));
  return { balance, bosses, recheck, issues };
}

/** The keys that differ from the numbers the main run was played with (every key, without a stored balance). */
function movedKeys(start: Record<string, number>, balance: Record<string, number>): string[] {
  return Object.keys({ ...start, ...balance }).filter((k) => (start[k] ?? 1) !== (balance[k] ?? 1) || (k in start) !== (k in balance));
}

/**
 * The balance keys that shape one boss's fight: its own (`<boss>.hp`, `.damage`, `.minions`), the damage and health
 * of what it summons, and of the enemies placed in its arena (they fight beside it, and the boss region's waves are
 * part of the fight).
 */
export function fightKeys(spec: GameSpec, ref: string): (k: string) => boolean {
  const boss = spec.bosses.find((b) => b.id === ref);
  const others = new Set<string>();
  for (const ph of boss?.phases ?? []) for (const a of ph.attacks) if (a.minion) others.add(a.minion);
  for (const r of spec.regions) if (r.boss === ref) for (const e of r.enemies) others.add(e.enemy);
  return (k) => k.startsWith(`${ref}.`) || others.has(k.slice(0, k.lastIndexOf(".")));
}

/**
 * A confirming run lost after balance, where the main run won as played: step back what balance made harder, and
 * confirm again, at most twice.
 *
 * 1. Every key balance RAISED that shapes a boss the confirming run lost to (fightKeys) goes back to the number the
 *    main run won with. Easing is kept: it only helps.
 * 2. Still lost: every raised key goes back (a harder region before the boss can cost the health the fight needs).
 * 3. Still lost: the whole balance goes back to the main run's numbers. That is the game the bot won as written, and
 *    the main run (same seed, same numbers: the simulation is deterministic) is its confirmation; nothing is replayed
 *    and the result has no run.
 *
 * So balance never ships `balance.failed` for a game the bot won with the numbers it was played with. `balance` is
 * edited in place; the result's run confirms the numbers left in it (none: the main run does).
 */
export function stepBack(spec: GameSpec, lost: PlaytestRun, start: Record<string, number>, balance: Record<string, number>, confirm: () => PlaytestRun, by = "auto-balance"): { run?: PlaytestRun; note: string } {
  const raised = () => Object.keys(balance).filter((k) => balance[k]! > (start[k] ?? 1));
  const restore = (keys: string[]) => {
    for (const k of keys) {
      if (k in start) balance[k] = start[k]!;
      else delete balance[k];
    }
  };
  const lostTo = (run: PlaytestRun) => Object.entries(run.result.bossFights).filter(([, f]) => !f.won).map(([ref]) => ref);
  const say = (keys: string[]) => keys.map((k) => `${k} x${start[k] ?? 1}`).join(", ");
  const bosses = lostTo(lost);
  const steps: string[] = [];
  let run = lost;
  // 1. The fight's own keys that balance raised.
  const near = raised().filter((k) => bosses.some((b) => fightKeys(spec, b)(k)));
  if (near.length) {
    restore(near);
    steps.push(`stepped back ${say(near)} (the fight with ${bosses.join(" and ")})`);
    run = confirm();
    if (run.result.outcome === "won") return { run, note: `The mid-skill bot lost ${bosses.join(" and ")} after ${by} made that fight harder, though it won the game as played; ${steps.join("; ")} and won again.` };
  }
  // 2. Every key balance raised.
  const rest = raised();
  if (rest.length) {
    restore(rest);
    steps.push(`stepped back ${say(rest)}`);
    if (movedKeys(start, balance).length === 0) return { note: `The mid-skill bot lost after ${by} made the game harder, though it won it as played; ${steps.join("; ")}: the numbers it won with.` };
    run = confirm();
    if (run.result.outcome === "won") return { run, note: `The mid-skill bot lost after ${by} made the game harder, though it won it as played; ${steps.join("; ")} and won again.` };
  }
  // 3. Back to the numbers the main run won with.
  const all = movedKeys(start, balance);
  restore(all);
  steps.push(`set ${say(all)} back`);
  return { note: `The mid-skill bot did not finish with the numbers of ${by}, though it won the game as played; ${steps.join("; ")}: the game ships at the numbers it was won with.` };
}

export const balanceStage: VerifyStage = {
  name: "balance",
  kind: "dynamic",
  skip: (ctx) => !!ctx.options.noBalance,
  run(ctx) {
    timed(ctx, "balance", () => {
    const d = dyn(ctx);
    const main = d.main;
    if (!main) return;
    const world = worldFor(ctx, main.seed);
    // Leave room for the re-check replay, which costs about what the main run spent from the first boss on.
    const first = [...main.bot.bossStarts].sort((a, b) => a.seconds - b.seconds)[0];
    const replay = first ? main.run.ms * Math.max(0.2, 1 - first.seconds / Math.max(1, main.run.result.seconds)) : main.run.ms;
    const budget = Math.max(1500, Math.min(TARGETS.budgetMs, stageBudget(ctx, 1, 0, Infinity) - replay));
    const keep = keepOf(ctx);
    const out = autoBalance(ctx.spec, world, main.seed, d.hints, main, targetsFor(ctx.spec), ctx.options.maxSeconds, budget, { noBosses: humanOn(ctx), ...(keep ? { keep } : {}) });
    ctx.report.balance = out.balance;
    ctx.report.issues.push(...out.issues);
    if (out.recheck) ctx.report.playtests.push(out.recheck.result);
    d.balance = out;
    });
  },
};

/** Play to the end from a recorded situation (the balanced re-check from the first boss). */
export function playFrom(spec: GameSpec, world: BuiltWorld, seed: number, balance: Record<string, number>, hints: PlanHints, at: Injection, maxSeconds?: number, deadline?: number): PlaytestRun & { clockCut?: boolean } {
  const sim = createSim({ spec, world, seed, balance, autostart: true });
  sim.inject(at);
  sim.drainEvents();
  const bot = new Bot(sim, spec, { seed, hints, maxSeconds: maxSeconds ?? 1200, maxBossAttempts: 3, ...(deadline !== undefined ? { deadline } : {}) });
  const run: PlaytestRun & { clockCut?: boolean } = bot.run();
  if (bot.clockCut) run.clockCut = true;
  // Not a whole playthrough: readers of report.playtests must be able to tell (PlaytestResult.from).
  run.result.from = "boss";
  return run;
}
