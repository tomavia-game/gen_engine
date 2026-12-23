import { TICK_HZ, type GameSpec, type SimState } from "@gen/spec";
import { formatTime } from "../labels";

export type EndStat = [label: string, value: string | number];

export function gameHasFights(spec: Pick<GameSpec, "weapons">): boolean {
  return spec.weapons.some((w) => w.kind !== "none");
}

export function endStats(spec: Pick<GameSpec, "weapons">, state: Pick<SimState, "stats">): EndStat[] {
  const s = state.stats;
  const fights = gameHasFights(spec) || s.kills > 0 || s.damageDealt > 0;
  const out: EndStat[] = [["Time", formatTime(s.ticks / TICK_HZ)]];
  if (fights) out.push(["Defeated", s.kills], ["Damage dealt", Math.round(s.damageDealt)]);
  if (fights || s.deaths > 0) out.push(["Knocked down", s.deaths]);
  if (fights || s.damageTaken > 0) out.push(["Damage taken", Math.round(s.damageTaken)]);
  if (s.secretsFound > 0) out.push(["Secrets", s.secretsFound]);
  else if (s.itemsCollected > 0) out.push(["Items", s.itemsCollected]);
  return out;
}
