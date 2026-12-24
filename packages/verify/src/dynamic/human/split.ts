import type { Sim, SimEvent } from "@gen/spec";

export type HurtBy = "boss" | "summons" | "arena" | "world";

export interface HurtSplit {
  boss: number;
  summons: number;
  arena: number;
  world: number;
  refs: Record<string, number>;
}

export const emptySplit = (): HurtSplit => ({ boss: 0, summons: 0, arena: 0, world: 0, refs: {} });

export interface HurtSource {
  by: HurtBy;
  ref: string;
  object?: true;
}

type Live = { kind: string; ref: string; ai?: { boss?: unknown; source?: unknown } } | undefined;
const live = (sim: Sim, id: number): Live => (sim as unknown as { get?: (id: number) => Live }).get?.(id);

function classify(e: Live, sim: Sim, depth = 0): HurtSource {
  if (!e) return { by: "world", ref: "" };
  if (e.kind === "boss") return { by: "boss", ref: e.ref };
  if (e.kind === "enemy") return { by: e.ai?.boss ? "summons" : "arena", ref: e.ref };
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
      if (k.by !== "world" || live(sim, id)) known.set(id, k);
    }
    return k;
  };
  for (const e of sim.state.entities) if (e.kind === "enemy" || e.kind === "boss") of(e.id);
  return of;
}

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

export function shareOf(s: HurtSplit, ...by: HurtBy[]): number {
  const total = s.boss + s.summons + s.arena + s.world;
  return total > 0 ? by.reduce((a, k) => a + s[k], 0) / total : 0;
}
