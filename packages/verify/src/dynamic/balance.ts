/**
 * The "balance" stage: measure each boss fight with the mid-skill bot (from
 * the situation where the main playthrough met it, so the player has what a
 * real player would have) and each region's cost, derive SimOptions.balance
 * multipliers that bring fights into the target windows, then play the whole
 * game again with them to confirm. Nothing here is hard-coded per game: run it
 * again after the enemy and boss behaviours change and it finds new numbers.
 */
import type { BuiltWorld, GameSpec, Injection, Issue } from "@gen/spec";
import { createSim } from "@gen/sim";
import type { VerifyStage } from "../pipeline";
import { Bot, type PlaytestRun } from "./bot";
import type { PlanHints } from "./brain";
import { WorldKnowledge } from "./knowledge";
import { playthrough, runIssues } from "./playtest";
import { dyn, issue, worldFor } from "./shared";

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
}

export const TARGETS: BalanceTargets = {
  bossSeconds: [40, 120], bossHpLost: [30, 70], regionMaxShare: 1.5, regionMinShare: 0.05, rounds: 5, samples: 2, fightCap: 200,
};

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

const inWindow = (s: FightSample, t: BalanceTargets) =>
  s.won && s.seconds >= t.bossSeconds[0] && s.seconds <= t.bossSeconds[1] && s.hpLostPct >= t.bossHpLost[0] && s.hpLostPct <= t.bossHpLost[1];

/**
 * Find hp and damage multipliers for one boss: fight time scales with boss
 * health; health lost scales with boss damage times fight time. Each round
 * measures, models both as proportional, and steers toward the window centre.
 */
export function balanceBoss(spec: GameSpec, world: BuiltWorld, ref: string, start: Injection, base: Record<string, number>, seed: number, hints: PlanHints, t = TARGETS): BossBalance {
  let hp = base[`${ref}.hp`] ?? 1;
  let dmg = base[`${ref}.damage`] ?? 1;
  const measure = () => average(Array.from({ length: t.samples }, (_, i) => measureFight(spec, world, ref, start, { ...base, [`${ref}.hp`]: hp, [`${ref}.damage`]: dmg }, seed * 31 + i, hints, t.fightCap)));
  const before = measure();
  let m = before;
  const midT = (t.bossSeconds[0] + t.bossSeconds[1]) / 2 - 10;
  const midL = (t.bossHpLost[0] + t.bossHpLost[1]) / 2;
  for (let round = 0; round < t.rounds && !inWindow(m, t); round++) {
    // Time to kill and health lost per second at the current numbers (a lost fight is extrapolated).
    const done = m.won ? 1 : Math.max(0.05, 1 - m.bossLeftPct / 100);
    const T = m.seconds / done;
    const rate = Math.max(0.05, m.hpLostPct / Math.max(1, m.seconds));
    const hpMul = clamp(midT / T, 0.33, 3);
    const T2 = T * hpMul;
    const dmgMul = clamp(midL / (rate * T2), 0.25, 3);
    hp = clamp(hp * hpMul, 0.15, 6);
    dmg = clamp(dmg * dmgMul, 0.1, 4);
    m = measure();
  }
  return { ref, hp: r2(hp), damage: r2(dmg), before, after: m, inWindow: inWindow(m, t) };
}

/** Enemy damage multipliers for regions that are too costly or trivial in the main run. */
export function balanceRegions(spec: GameSpec, run: PlaytestRun, t = TARGETS): Record<string, number> {
  const out: Record<string, number> = {};
  for (const [id, r] of Object.entries(run.regions)) {
    const reg = spec.regions.find((x) => x.id === id);
    if (!reg || reg.boss || !reg.enemies.length) continue;
    const share = r.damage / Math.max(1, r.maxHp);
    let mul = 1;
    if (r.deaths > 0 || share > t.regionMaxShare) mul = clamp(t.regionMaxShare / Math.max(share, t.regionMaxShare * (1 + r.deaths)), 0.35, 0.9);
    else if (share < t.regionMinShare && r.seconds > 20) mul = 1.25;
    if (mul === 1) continue;
    for (const e of reg.enemies) {
      const k = `${e.enemy}.damage`;
      // An enemy shared by several regions takes the gentlest change toward easier.
      out[k] = out[k] === undefined ? mul : Math.min(out[k]!, mul);
    }
  }
  for (const k of Object.keys(out)) out[k] = r2(out[k]!);
  return out;
}

export interface BalanceOutcome {
  balance: Record<string, number>;
  bosses: BossBalance[];
  recheck?: PlaytestRun;
  issues: Issue[];
}

export function autoBalance(spec: GameSpec, world: BuiltWorld, seed: number, hints: PlanHints, main: { bot: Bot; run: PlaytestRun }, t = TARGETS, maxSeconds?: number): BalanceOutcome {
  const issues: Issue[] = [];
  const balance: Record<string, number> = { ...balanceRegions(spec, main.run, t) };
  const bosses: BossBalance[] = [];
  const know = new WorldKnowledge(spec, world);
  for (const b of spec.bosses) {
    const pl = know.placements(b.id, "boss")[0];
    if (!pl) continue;
    const start = main.bot.bossStarts.find((s) => s.ref === b.id)?.at;
    if (!start) continue; // never reached: the playtest issues already say why
    const res = balanceBoss(spec, world, b.id, start, balance, seed, hints, t);
    bosses.push(res);
    if (res.hp !== 1) balance[`${b.id}.hp`] = res.hp;
    if (res.damage !== 1) balance[`${b.id}.damage`] = res.damage;
  }
  let recheck: PlaytestRun | undefined;
  const changed = Object.keys(balance).length > 0;
  if (changed || main.run.result.outcome !== "won") {
    recheck = playthrough(spec, world, { seed, balance, hints, maxSeconds }).run;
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
  if (changed) issues.push(issue("balance.applied", "", `Auto-balance multipliers: ${Object.entries(balance).map(([k, v]) => `${k} x${v}`).join(", ")}.`));
  return { balance, bosses, recheck, issues };
}

export const balanceStage: VerifyStage = {
  name: "balance",
  kind: "dynamic",
  skip: (ctx) => !!ctx.options.noBalance,
  run(ctx) {
    const d = dyn(ctx);
    const main = d.main;
    if (!main) return;
    const world = worldFor(ctx, main.seed);
    const out = autoBalance(ctx.spec, world, main.seed, d.hints, main, TARGETS, ctx.options.maxSeconds);
    ctx.report.balance = out.balance;
    ctx.report.issues.push(...out.issues);
    if (out.recheck) ctx.report.playtests.push(out.recheck.result);
    d.balance = out;
  },
};
