import { behaviorElementById } from "@gen/design";
import type { Enemy, GameSpec, View } from "@gen/spec";
import type { EncountersOut } from "@gen/pipeline/authoring/schemas";
import { isLibraryBehavior } from "@gen/pipeline/compile/elements";
import { slug } from "@gen/pipeline/util/text";

type Entry = EncountersOut["behaviors"][number];

export const isPick = (b: Entry): boolean => !Array.isArray(b?.states) || b.states.length === 0;

export interface PickScore {
  picks: number;
  customBehaviors: number;
  validPicks?: number;
  archetypeFit?: number;
  picksKept?: number;
  kept: number;
}

export function enemyFor(ref: unknown, enemies: readonly Enemy[]): Enemy | undefined {
  const s = slug(ref, "");
  return enemies.find((e) => e.id === s) ?? enemies.find((e) => slug(e.name, "") === s);
}

export function scorePicks(reply: EncountersOut | null, compiled: GameSpec, plain: GameSpec, view: View): PickScore {
  const entries = (reply?.behaviors ?? []).filter((b) => b && typeof b === "object");
  const picks = entries.filter(isPick);
  const kept = compiled.behaviors.filter(isLibraryBehavior).length;
  const valid = picks.filter((p) => typeof p.id === "string" && !!behaviorElementById(p.id));
  const fit = valid.filter((p) => {
    const el = behaviorElementById(p.id)!;
    const host = enemyFor(p.enemy, plain.enemies);
    return !!host && el.archetypes.includes(host.archetype) && el.views.includes(view);
  });
  const n = picks.length;
  return {
    picks: n, customBehaviors: entries.length - n, kept,
    ...(n ? { validPicks: valid.length / n, archetypeFit: fit.length / n, picksKept: Math.min(1, kept / n) } : {}),
  };
}

export function withoutPicks(reply: EncountersOut): EncountersOut {
  return { ...reply, behaviors: (reply.behaviors ?? []).filter((b) => !isPick(b)) };
}
