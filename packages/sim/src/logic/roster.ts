/**
 * Who may fight in each wave (issue: a nine-wave arena opened with a heavy brute and
 * shooters that out-ranged the starting weapon). Pure functions of the spec, shared by the
 * sim (logic/waves.ts picks and swaps wave enemies with them) and verify's fairness check.
 *
 * - The toughness ceiling rises with the wave: wave 1 fields only the region mix's lowest
 *   toughness tier, the last wave its highest.
 * - In wave 1 of a region with several waves there are no brutes, and no ranged enemy that
 *   stands farther off than the player's starting weapon reaches.
 */
import { ENEMY_AGGRO_RANGE, MELEE_REACH, RANGED_RANGE, t5, type Enemy, type GameSpec, type Region } from "@gen/spec";

/** Player weapon kinds that hit at a distance (their reach is RANGED_RANGE). */
const PLAYER_RANGED = new Set(["ranged_shot", "ranged_charge", "thrown_bomb", "boomerang", "auto_shot", "ranged_auto", "ranged_spray"]);

/** Enemy archetypes whose attack range follows their aggro range (ai/archetypes). */
export const RANGED_ARCHETYPES = new Set(["shooter", "sniper", "lobber", "turret"]);

/** How far the player's primary weapon hits, in tiles (0 without one). */
export function startReach(spec: GameSpec): number {
  const w = spec.weapons.find((x) => x.id === spec.player.primary);
  if (!w || w.kind === "none" || w.kind === "heal_pulse") return 0;
  return PLAYER_RANGED.has(w.kind) ? t5(RANGED_RANGE, w.range) : t5(MELEE_REACH, w.range);
}

/**
 * The distance a ranged enemy keeps while it attacks, by its own aggro range (the same
 * rules as its archetype: a shooter closes in past 85% of its aggro, a lobber past 90%, a
 * sniper holds its long range, a turret fires out to 130%). 0 for enemies that close in.
 */
export function standoff(e: Enemy): number {
  const aggro = t5(ENEMY_AGGRO_RANGE, e.aggression);
  switch (e.archetype) {
    case "shooter": return aggro * 0.85;
    case "lobber": return aggro * 0.9;
    case "sniper": return Math.max(10, aggro * 1.6);
    case "turret": return aggro * 1.3;
    default: return 0;
  }
}

/** A ranged enemy that attacks from beyond what the player's starting weapon reaches. */
export function outranges(spec: GameSpec, e: Enemy): boolean {
  return RANGED_ARCHETYPES.has(e.archetype) && standoff(e) > startReach(spec);
}

/** The highest toughness tier wave `n` (1-based) of the region may field. */
export function waveTierCap(spec: GameSpec, region: Region, n: number): number {
  const mix = mixOf(spec, region);
  if (!mix.length) return 5;
  const lo = Math.min(...mix.map((e) => e.toughness));
  const hi = Math.max(...mix.map((e) => e.toughness));
  const of = region.waves?.count ?? 1;
  if (of <= 1) return hi;
  return lo + Math.round(((hi - lo) * (Math.max(1, Math.min(of, n)) - 1)) / (of - 1));
}

/** Enemies of the region mix that wave `n` may field, in mix order (never empty when the mix is not). */
export function waveRoster(spec: GameSpec, region: Region, n: number): Enemy[] {
  const mix = mixOf(spec, region);
  if (!mix.length) return [];
  const cap = waveTierCap(spec, region, n);
  let pool = mix.filter((e) => e.toughness <= cap);
  if (!pool.length) pool = mix.filter((e) => e.toughness === Math.min(...mix.map((x) => x.toughness)));
  if (n === 1 && (region.waves?.count ?? 1) > 1) {
    const gentle = pool.filter((e) => e.archetype !== "brute" && !outranges(spec, e));
    if (gentle.length) pool = gentle;
  }
  return pool;
}

/** May this enemy fight in wave `n`? (Enemies outside the region mix are judged by their toughness alone.) */
export function waveAllows(spec: GameSpec, region: Region, n: number, e: Enemy): boolean {
  if (waveRoster(spec, region, n).some((x) => x.id === e.id)) return true;
  if (mixOf(spec, region).some((x) => x.id === e.id)) return false;
  if (e.toughness > waveTierCap(spec, region, n)) return false;
  return !(n === 1 && (region.waves?.count ?? 1) > 1 && (e.archetype === "brute" || outranges(spec, e)));
}

function mixOf(spec: GameSpec, region: Region): Enemy[] {
  const out: Enemy[] = [];
  for (const m of region.enemies) {
    const e = spec.enemies.find((x) => x.id === m.enemy);
    if (e && !out.includes(e)) out.push(e);
  }
  return out;
}
