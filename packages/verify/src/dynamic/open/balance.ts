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
import { HUMAN_STEER, type BuiltWorld, type GameSpec } from "@gen/spec";
import { createSim } from "@gen/sim";
import { steerBoss, TARGETS, type BalanceTargets, type BossBalance, type FightSample } from "../balance";
import { OpenBot, type BossStart } from "./bot";
import { missionDirector } from "./director";

/** Open-world targets: the regional windows, with one sample per measurement (each fight is a whole run of the bot). */
export const OPEN_TARGETS: BalanceTargets = { ...TARGETS, samples: 1, rounds: 5, fightCap: 180 };

/**
 * Confirming the numbers steering chose (open worlds only). Steering measures one fight per step, so a lucky one can
 * set a boss on a knife edge: numbers the steering seed wins and most others lose (the city fixture's finale boss,
 * glass_queen, when the bot's damage shifted a little). The chosen numbers are played on `seeds` further bot seeds;
 * when any of them is lost, the boss's damage and health are eased by `damage` and `hp` and the numbers confirmed again,
 * at most `rounds` times. Only the final numbers are played, so it costs `seeds` fights when they hold and at most
 * seeds x (rounds + 1) when they do not. Not clock-gated, so the result is the same for (spec, seed) on any machine.
 * `drilled` more confirming fights are played as a person meets the fight after failing the stage once and retrying
 * (the bot fails it on purpose and presses Retry, as the acceptance run's drill pass does): the same numbers met with
 * other health and ammo. Numbers the plain seeds only just pass lost such a finale half the time (stream C, #130).
 */
export const OPEN_CONFIRM = { seeds: 2, drilled: 1, rounds: 2, damage: 0.8, hp: 0.9 } as const;

export interface OpenBossBalance extends BossBalance {
  /** The confirmation: fights won of those played at the final numbers, and how many easing steps it took. */
  confirm?: { won: number; of: number; eased: number };
}

/**
 * Steer one boss (steerBoss on single fights), then confirm the chosen numbers on further bot seeds and ease them
 * while any is lost (OPEN_CONFIRM). `attempt(hp, dmg, k)` plays one fight on bot sample k; steering uses k from 0 to
 * t.samples - 1, the confirmation the next `c.seeds` and then `c.drilled` (k from t.samples + c.seeds on: the caller
 * plays those as drilled fights). A boss steering left lost is not confirmed (nothing to keep).
 */
export function steerOpenBoss(ref: string, base: Record<string, number>, attempt: (hp: number, dmg: number, k: number) => FightSample, t: BalanceTargets = OPEN_TARGETS, first?: FightSample, deadline = Infinity, c: { seeds: number; drilled?: number; rounds: number; damage: number; hp: number } = OPEN_CONFIRM): OpenBossBalance {
  const res: OpenBossBalance = steerBoss(ref, base, attempt, t, first, deadline);
  if (!res.after.won || c.seeds <= 0) return res;
  let { hp, damage } = res;
  let eased = 0;
  for (;;) {
    const fights = Array.from({ length: c.seeds + (c.drilled ?? 0) }, (_, i) => attempt(hp, damage, t.samples + i));
    const won = fights.filter((f) => f.won).length;
    if (won === fights.length || eased >= c.rounds) return { ...res, hp, damage, confirm: { won, of: fights.length, eased } };
    eased++;
    hp = r2(Math.max(HUMAN_STEER.hp[0], hp * c.hp));
    damage = r2(Math.max(HUMAN_STEER.damage[0], damage * c.damage));
  }
}

const r2 = (v: number) => Math.round(v * 100) / 100;

/**
 * One easing step (OPEN_CONFIRM's) on these bosses in a playtest's balance and boss rows, not below the steering
 * floors; false when none of them could move.
 */
export function easeBosses(out: { balance: Record<string, number>; bosses: BossBalance[] }, refs: readonly string[], c: { damage: number; hp: number } = OPEN_CONFIRM): boolean {
  let moved = false;
  for (const ref of refs) {
    const hp0 = out.balance[`${ref}.hp`] ?? 1;
    const dmg0 = out.balance[`${ref}.damage`] ?? 1;
    const hp = r2(Math.max(HUMAN_STEER.hp[0], hp0 * c.hp));
    const damage = r2(Math.max(HUMAN_STEER.damage[0], dmg0 * c.damage));
    if (hp === hp0 && damage === dmg0) continue;
    moved = true;
    out.balance[`${ref}.hp`] = hp;
    out.balance[`${ref}.damage`] = damage;
    const row = out.bosses.find((x) => x.ref === ref);
    if (row) Object.assign(row, { hp, damage });
  }
  return moved;
}

/**
 * One attempt at a boss from its saved start, with these multipliers: ends at the boss's defeat or the player's first
 * death. `drill`: the stage is first failed on purpose and retried, and the fight is the one after the retry.
 */
export function measureOpenFight(spec: GameSpec, world: BuiltWorld, start: BossStart, balance: Record<string, number>, botSeed: number, cap: number, drill = false): FightSample {
  const sim = createSim({ spec, world, seed: botSeed, autostart: true, balance });
  sim.load(start.save);
  sim.drainEvents();
  const bot = new OpenBot(sim, spec, { seed: botSeed, maxBossDeaths: 1, ...(drill ? { drill: true } : {}) });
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
  bosses: OpenBossBalance[];
  cpuMs: number;
}

/** Balance every boss met in these runs (the first start of each), within a wall-clock budget. */
export function balanceOpenBosses(spec: GameSpec, world: BuiltWorld, starts: BossStart[], seed: number, budgetMs: number, base: Record<string, number> = {}, t = OPEN_TARGETS): OpenBalance {
  const c0 = process.cpuUsage();
  const t0 = performance.now();
  const balance = { ...base };
  const bosses: OpenBossBalance[] = [];
  const seen = new Set<string>();
  const list = starts.filter((s) => !seen.has(s.ref) && (seen.add(s.ref), true));
  list.forEach((s, i) => {
    const left = list.length - i;
    const deadline = performance.now() + Math.max(500, (t0 + budgetMs - performance.now()) / left);
    const first = s.first && !Object.keys(base).some((k) => k.startsWith(`${s.ref}.`)) ? s.first : undefined;
    const res = steerOpenBoss(s.ref, balance, (hp, dmg, k) => measureOpenFight(spec, world, s, { ...balance, [`${s.ref}.hp`]: hp, [`${s.ref}.damage`]: dmg }, seed * 31 + k, t.fightCap, k >= t.samples + OPEN_CONFIRM.seeds), t, first, deadline);
    bosses.push(res);
    if (res.hp !== 1) balance[`${s.ref}.hp`] = res.hp;
    if (res.damage !== 1) balance[`${s.ref}.damage`] = res.damage;
  });
  const c = process.cpuUsage(c0);
  return { balance, bosses, cpuMs: Math.round((c.user + c.system) / 1000) };
}
