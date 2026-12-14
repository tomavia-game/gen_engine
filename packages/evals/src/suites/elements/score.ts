/**
 * The elements suite's measurements of a model's encounters answer: which library elements it
 * picked, on which enemies, and what compile kept. Pure functions of the reply and the compiled spec.
 */
import { behaviorElementById } from "@gen/design";
import type { Enemy, GameSpec, View } from "@gen/spec";
import type { EncountersOut } from "@gen/pipeline/authoring/schemas";
import { isLibraryBehavior } from "@gen/pipeline/compile/elements";
import { slug } from "@gen/pipeline/util/text";

type Entry = EncountersOut["behaviors"][number];

/** An entry naming a library element: empty states, so the engine fills them in (docs/ELEMENTS.md). */
export const isPick = (b: Entry): boolean => !Array.isArray(b?.states) || b.states.length === 0;

export interface PickScore {
  /** Entries with empty states: library elements the model chose. */
  picks: number;
  /** Entries that write their own states. */
  customBehaviors: number;
  /** Picks whose id is exactly a library element's id (undefined with no picks). */
  validPicks?: number;
  /** Picks on an enemy of the game whose archetype the element lists, in a view it is proven in. */
  archetypeFit?: number;
  /** Picks that survived compile as the element's states. */
  picksKept?: number;
  /** Library behaviours in the compiled spec. */
  kept: number;
}

/** The enemy an entry names, by id or by name, as compile resolves it. */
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

/** The reply with its library picks removed: the control game, which differs from the picked one only by the picks. */
export function withoutPicks(reply: EncountersOut): EncountersOut {
  return { ...reply, behaviors: (reply.behaviors ?? []).filter((b) => !isPick(b)) };
}
