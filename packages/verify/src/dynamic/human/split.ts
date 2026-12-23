/**
 * Who hurt the player in a boss fight (study issue #52): the boss itself, what it summoned, the other enemies of
 * the arena (the boss region's own mix: turrets, flyers), or the world (hazards, falls, status ticks).
 *
 * The boss's multipliers (`<boss>.hp`, `<boss>.damage`) scale the boss and its summons; they cannot reach the
 * arena's other enemies. When those do most of the damage, steering the boss alone shrinks it to its floor and the
 * fight is still decided by the adds, so steering needs the split. It reads the `src` of each `player_hurt`
 * event (the entity that dealt the hit; a projectile's shooter) through the bot's event tap, so trials the bot
 * discards are not counted.
 */
import type { Sim, SimEvent } from "@gen/spec";

export type HurtBy = "boss" | "summons" | "arena" | "world";

export interface HurtSplit {
  /** Health points taken, by who dealt them. */
  boss: number;
  summons: number;
  arena: number;
  world: number;
  /** Health points taken from each enemy id that is not the boss (summons and arena together). */
  refs: Record<string, number>;
}

export const emptySplit = (): HurtSplit => ({ boss: 0, summons: 0, arena: 0, world: 0, refs: {} });

export interface HurtSource {
  by: HurtBy;
  ref: string;
  object?: true;
}

/** The live entity behind an id, read from the sim's own table (a Game); undefined for any other Sim. */
type Live = { kind: string; ref: string; ai?: { boss?: unknown; source?: unknown } } | undefined;
const live = (sim: Sim, id: number): Live => (sim as unknown as { get?: (id: number) => Live }).get?.(id);

/** Classify one entity: the boss, one of its summons (the sim marks those with `ai.boss`), another enemy, or the world. */
function classify(e: Live, sim: Sim, depth = 0): HurtSource {
  if (!e) return { by: "world", ref: "" };
  if (e.kind === "boss") return { by: "boss", ref: e.ref };
  if (e.kind === "enemy") return { by: e.ai?.boss ? "summons" : "arena", ref: e.ref };
  // A lingering zone or similar carries its owner in ai.source.
  const src = typeof e.ai?.source === "number" ? e.ai.source : 0;
  if (src && depth < 2) return classify(live(sim, src), sim, depth + 1);
  return e.kind === "object" ? { by: "world", ref: e.ref, object: true } : { by: "world", ref: "" };
}

export function hurtSource(sim: Sim): (id: number, enemy?: string) => HurtSource {
  const known = new Map<number, HurtSource>();
  const of = (id: number, enemy?: string): HurtSource => {
    if (!id) return { by: "world", ref: "" };
    let k = known.get(id);
    if (!k) {
      k = live(sim, id) || !enemy ? classify(live(sim, id), sim) : { by: "arena", ref: enemy };
      // Only a found entity is remembered: an id not (yet) in the table may still turn up.
      if (k.by !== "world" || live(sim, id)) known.set(id, k);
    }
    return k;
  };
  for (const e of sim.state.entities) if (e.kind === "enemy" || e.kind === "boss") of(e.id);
  return of;
}

/**
 * A tally for one fight: pass `take` as the bot's `onEvents`. Entities are classified when they first appear
 * (their spawn event) or when they first hurt the player, so a shooter that died before its shot landed still counts.
 */
export function hurtTally(sim: Sim): { split: HurtSplit; take: (ev: readonly SimEvent[]) => void } {
  const split = emptySplit();
  const of = hurtSource(sim);
  const take = (ev: readonly SimEvent[]) => {
    for (const x of ev) {
      if (x.t === "spawn" && (x.kind === "enemy" || x.kind === "boss")) of(x.id);
      else if (x.t === "player_hurt") {
        const k = of(x.src ?? 0);
        split[k.by] += x.dmg;
        if (k.by === "summons" || k.by === "arena") split.refs[k.ref] = (split.refs[k.ref] ?? 0) + x.dmg;
      }
    }
  };
  return { split, take };
}

/** Sum of several splits. */
export function addSplits(xs: readonly (HurtSplit | undefined)[]): HurtSplit {
  const out = emptySplit();
  for (const s of xs) {
    if (!s) continue;
    out.boss += s.boss;
    out.summons += s.summons;
    out.arena += s.arena;
    out.world += s.world;
    for (const [k, v] of Object.entries(s.refs)) out.refs[k] = (out.refs[k] ?? 0) + v;
  }
  return out;
}

/** Share (0 to 1) of the damage taken that the given sources dealt; 0 when nothing hurt. */
export function shareOf(s: HurtSplit, ...by: HurtBy[]): number {
  const total = s.boss + s.summons + s.arena + s.world;
  return total > 0 ? by.reduce((a, k) => a + s[k], 0) / total : 0;
}
