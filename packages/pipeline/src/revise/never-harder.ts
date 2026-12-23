import type { GameSpec } from "@gen/spec";
import { neverHarder } from "../rebalance";
import { resolveOps, type BalanceOp } from "./balance";

export function holdPublished(fresh: Record<string, number>, stored: Record<string, number> | undefined, spec: GameSpec, ops: readonly BalanceOp[]): { balance: Record<string, number>; kept: string[] } {
  const harder = resolveOps(spec, ops).filter((o) => o.direction === "harder" && o.aspect !== "speed");
  if (harder.some((o) => o.target !== "boss" && o.target !== "enemy")) return { balance: fresh, kept: [] };
  const held = neverHarder(fresh, stored, spec);
  const free = harder.map((o) => `${o.ref}.`);
  const balance = { ...held.balance };
  const kept: string[] = [];
  for (const k of held.kept) {
    if (free.some((p) => k.startsWith(p))) {
      if (fresh[k] === undefined) delete balance[k];
      else balance[k] = fresh[k]!;
    } else kept.push(k);
  }
  return { balance, kept };
}
