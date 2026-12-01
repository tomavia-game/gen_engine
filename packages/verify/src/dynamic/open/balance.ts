/**
 * Auto-balance for open-world bosses (docs/OPENWORLD.md, "Proving completable within
 * the time budget": the finale boss is balanced from its per-mission run).
 *
 * The regional procedure (../balance.ts, `steerBoss`) with the open-world bot: every
 * boss a mission run met is measured from the sim saved as it appeared in that run, so
 * the player has what the mission plan predicts plus what the bot bought or made on the
 * way (a gun, rounds, heals, a sword), exactly as in the run. Multipliers land in the
 * report's `balance` (GameBundle.balance), which the player's sim uses.
 */
import type { BuiltWorld, GameSpec } from "@gen/spec";
import { createSim } from "@gen/sim";
import { steerBoss, TARGETS, type BalanceTargets, type BossBalance, type FightSample } from "../balance";
import { OpenBot, type BossStart } from "./bot";
import { missionDirector } from "./director";

/** Open-world targets: the regional windows, with one sample per measurement (each fight is a whole run of the bot). */
export const OPEN_TARGETS: BalanceTargets = { ...TARGETS, samples: 1, rounds: 5, fightCap: 180 };

/** One attempt at a boss from its saved start, with these multipliers: ends at the boss's defeat or the player's first death. */
export function measureOpenFight(spec: GameSpec, world: BuiltWorld, start: BossStart, balance: Record<string, number>, botSeed: number, cap: number): FightSample {
  const sim = createSim({ spec, world, seed: botSeed, autostart: true, balance });
  sim.load(start.save);
  sim.drainEvents();
  const bot = new OpenBot(sim, spec, { seed: botSeed, maxBossDeaths: 1 });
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
  // The boss's health reaching zero is a win even when its defeat event fell outside the bot's step.
  if (!won && left <= 0.5 && sim.state.stats.deaths === deaths0) won = true;
  return { won, seconds: (sim.state.tick - t0) / 60, hpLostPct: (100 * (sim.state.stats.damageTaken - dmg0)) / Math.max(1, sim.state.player.maxHp), bossLeftPct: won ? 0 : left };
}

export interface OpenBalance {
  balance: Record<string, number>;
  bosses: BossBalance[];
  cpuMs: number;
}

/** Balance every boss met in these runs (the first start of each), within a wall-clock budget. */
export function balanceOpenBosses(spec: GameSpec, world: BuiltWorld, starts: BossStart[], seed: number, budgetMs: number, base: Record<string, number> = {}, t = OPEN_TARGETS): OpenBalance {
  const c0 = process.cpuUsage();
  const t0 = performance.now();
  const balance = { ...base };
  const bosses: BossBalance[] = [];
  const seen = new Set<string>();
  const list = starts.filter((s) => !seen.has(s.ref) && (seen.add(s.ref), true));
  list.forEach((s, i) => {
    const left = list.length - i;
    const deadline = performance.now() + Math.max(500, (t0 + budgetMs - performance.now()) / left);
    const first = s.first && !Object.keys(base).some((k) => k.startsWith(`${s.ref}.`)) ? s.first : undefined;
    const res = steerBoss(s.ref, balance, (hp, dmg, k) => measureOpenFight(spec, world, s, { ...balance, [`${s.ref}.hp`]: hp, [`${s.ref}.damage`]: dmg }, seed * 31 + k, t.fightCap), t, first, deadline);
    bosses.push(res);
    if (res.hp !== 1) balance[`${s.ref}.hp`] = res.hp;
    if (res.damage !== 1) balance[`${s.ref}.damage`] = res.damage;
  });
  const c = process.cpuUsage(c0);
  return { balance, bosses, cpuMs: Math.round((c.user + c.system) / 1000) };
}
