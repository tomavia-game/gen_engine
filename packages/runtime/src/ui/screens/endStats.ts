/**
 * The end card's numbers (#134): only those that fit the game that was played. A game the
 * player cannot fight in (every weapon of kind "none", as in a mystery) shows no foes
 * defeated and no damage dealt unless some happened anyway; times knocked down and damage
 * taken show when the game has fights or they happened; items and secrets when any were
 * found. The time played always shows. Pure, so a test reads it.
 */
import { TICK_HZ, type GameSpec, type SimState } from "@gen/spec";
import { formatTime } from "../labels";

export type EndStat = [label: string, value: string | number];

/** Can the player fight in this game at all? */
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
