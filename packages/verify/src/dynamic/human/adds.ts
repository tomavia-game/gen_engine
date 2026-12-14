/**
 * What fights beside a boss, and which balance keys can soften it without touching the boss or other places
 * (study issue #52):
 *
 * - its summons (any attack naming a `minion` enemy): `<boss>.minions`, a multiplier the sim applies to the damage
 *   of that boss's summons only (boss/helpers.ts spawnMinion);
 * - the other enemies of its region's mix: their own `<enemy>.damage`, but only when no other region's mix names
 *   that enemy (the key is shared by every instance) and the boss does not also summon it (`<boss>.minions` covers
 *   those, and both keys on one enemy would count twice).
 */
import { HUMAN_ADDS, type GameSpec } from "@gen/spec";

export interface BossAdds {
  /** Enemy ids the boss summons. */
  minions: string[];
  /** Enemy ids of the boss's region mix that steering may soften through `<enemy>.damage`. */
  arena: string[];
  /** Enemy ids of the boss's region mix that other regions share (not steerable without changing those places). */
  shared: string[];
}

export function bossAdds(spec: GameSpec, ref: string): BossAdds {
  const boss = spec.bosses.find((b) => b.id === ref);
  const ids = new Set(spec.enemies.map((e) => e.id));
  const minions = [...new Set((boss?.phases ?? []).flatMap((p) => p.attacks.map((a) => a.minion)).filter((m) => !!m && ids.has(m)))];
  const home = spec.regions.filter((r) => r.boss === ref);
  const elsewhere = new Set(spec.regions.filter((r) => r.boss !== ref).flatMap((r) => r.enemies.map((e) => e.enemy)));
  const mix = [...new Set(home.flatMap((r) => r.enemies.map((e) => e.enemy)).filter((e) => ids.has(e)))];
  return {
    minions,
    arena: mix.filter((e) => !elsewhere.has(e) && !minions.includes(e)),
    shared: mix.filter((e) => elsewhere.has(e) && !minions.includes(e)),
  };
}

export const hasAdds = (a: BossAdds) => a.minions.length > 0 || a.arena.length > 0;

/**
 * The balance with the adds' multiplier applied (from `base`, rounded as balance keys are). HUMAN_ADDS.floor is a floor
 * on the key itself (code review 5, m6): an enemy already eased below 1 is not taken under it by the relative
 * multiplier, and one already under it is left where it is.
 */
export function withAdds(base: Record<string, number>, ref: string, a: BossAdds, mul: number): Record<string, number> {
  const out = { ...base };
  const r2 = (v: number) => Math.round(v * 100) / 100;
  const set = (k: string) => {
    const was = base[k] ?? 1;
    const v = r2(mul >= 1 ? was * mul : Math.min(was, Math.max(HUMAN_ADDS.floor, was * mul)));
    if (v === 1) delete out[k];
    else out[k] = v;
  };
  if (a.minions.length) set(`${ref}.minions`);
  for (const e of a.arena) set(`${e}.damage`);
  return out;
}
