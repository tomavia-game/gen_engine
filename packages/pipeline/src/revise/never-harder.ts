/**
 * An edit that does not ask for a harder game never publishes a fight harder than the published one.
 *
 * Found on a live edit (study of 2026-12-16, the open-world western): "add a stagecoach chase" rebuilt the game,
 * verification measured the boss again, and the published record's multipliers (health x0.51, damage x0.25, what
 * the simulated player had needed) were replaced by the fresh ones, which had no entry for him: twice the health
 * and four times the damage on an edit that asked nothing about difficulty. The change list said so honestly, but
 * saying it is not enough.
 *
 * The rule is the republish check's (rebalance.ts neverHarder): per key of the balance record the lower of the
 * published and the fresh number is kept (lower is easier; an absent key is x1). Only a request about difficulty
 * may raise a number: "make the game harder" (or a place or a group of fighters) lifts the hold for everything,
 * and a named boss or enemy made harder lifts it for that one's keys. The numbers that ship are then never above
 * the ones verification just played the game with, so its proof stands.
 */
import type { GameSpec } from "@gen/spec";
import { neverHarder } from "../rebalance";
import { resolveOps, type BalanceOp } from "./balance";

export function holdPublished(fresh: Record<string, number>, stored: Record<string, number> | undefined, spec: GameSpec, ops: readonly BalanceOp[]): { balance: Record<string, number>; kept: string[] } {
  const harder = resolveOps(spec, ops).filter((o) => o.direction === "harder" && o.aspect !== "speed");
  // A harder game, place or group: every number may move.
  if (harder.some((o) => o.target !== "boss" && o.target !== "enemy")) return { balance: fresh, kept: [] };
  const held = neverHarder(fresh, stored, spec);
  const free = harder.map((o) => `${o.ref}.`);
  const balance = { ...held.balance };
  const kept: string[] = [];
  for (const k of held.kept) {
    if (free.some((p) => k.startsWith(p))) {
      // The request asked for this one to be harder: the fresh number stands.
      if (fresh[k] === undefined) delete balance[k];
      else balance[k] = fresh[k]!;
    } else kept.push(k);
  }
  return { balance, kept };
}
