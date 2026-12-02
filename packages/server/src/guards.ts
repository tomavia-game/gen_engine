import type { Config } from "./config";
import { HttpError } from "./errors";
import type { Storage } from "./storage/types";
import { COUNTER_TTL_SECONDS, dayKey } from "./util";

/**
 * Abuse and cost guards. Counters are per UTC day. Spend is kept in
 * micro-dollars so the counter stays an integer.
 */

const spendKey = () => `spend#${dayKey()}`;

export async function spentTodayUsd(storage: Storage): Promise<number> {
  return (await storage.getCounter(spendKey())) / 1e6;
}

/** Refuses new work once today's spend has reached the cap. */
export async function assertBudget(storage: Storage, cfg: Config): Promise<void> {
  if ((await spentTodayUsd(storage)) >= cfg.dailySpendCapUsd) {
    throw new HttpError(503, "budget_exhausted", "We have reached today's game-making budget. Please come back tomorrow.");
  }
}

export async function recordSpend(storage: Storage, usd: number): Promise<void> {
  const micro = Math.round(usd * 1e6);
  if (micro > 0) await storage.addToCounter(spendKey(), micro, COUNTER_TTL_SECONDS);
}

/** Takes one of today's job slots for this IP, or throws 429 if none are left. */
export async function takeIpSlot(storage: Storage, cfg: Config, ip: string): Promise<void> {
  const n = await storage.addToCounter(`ip#${ip}#${dayKey()}`, 1, COUNTER_TTL_SECONDS);
  if (n > cfg.maxJobsPerIpPerDay) {
    throw new HttpError(429, "rate_limited", `You have made ${cfg.maxJobsPerIpPerDay} games today. Please come back tomorrow.`);
  }
}

export function assertAccessCode(cfg: Config, presented: unknown): void {
  if (!cfg.createAccessCode) return;
  // A code people pass on by word of mouth: spaces around it and letter case do not matter.
  const given = typeof presented === "string" ? presented.trim().toLowerCase() : "";
  if (given !== cfg.createAccessCode.toLowerCase()) {
    throw new HttpError(401, "unauthorized", "An access code is needed to make games right now.");
  }
}
