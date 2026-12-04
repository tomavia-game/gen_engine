/**
 * Compile a behaviours entry that names a library element (docs/ELEMENTS.md):
 * an entry whose id is an element's id and whose states are empty becomes that
 * element's proven states on the named enemy. Only with elements switched on.
 *
 * The element's minion placeholder is filled with the host's own minion, else
 * the game's smallest other enemy; an element that needs a minion the game
 * cannot give is dropped. An element is used only on a view and an archetype
 * the engine proved it on.
 */
import { MINION_REF, behaviorElementById } from "@gen/design";
import type { Behavior, Enemy, View } from "@gen/spec";
import { slug } from "../util/text";

export type ElementUse = { states: Behavior["states"]; element: string } | { drop: string };

/** The smallest enemy other than the host that can be called as a helper (never a nest). */
function minionFor(host: Enemy, enemies: readonly Enemy[]): string {
  if (host.minion && host.minion !== host.id && enemies.some((e) => e.id === host.minion)) return host.minion;
  const pool = enemies.filter((e) => e.id !== host.id && e.archetype !== "spawner");
  // Weakest first; among equals a swarm unit, then the earlier enemy (the sort is stable).
  const best = [...pool].sort((a, b) => a.toughness - b.toughness || Number(b.archetype === "swarm") - Number(a.archetype === "swarm"))[0];
  return best?.id ?? "";
}

/** The states an element entry compiles to, or why it is dropped. */
export function elementUse(rawId: unknown, host: Enemy | undefined, enemies: readonly Enemy[], view: View): ElementUse {
  const id = slug(rawId, "");
  const el = behaviorElementById(id);
  if (!el) return { drop: `no library behaviour "${id}" and no states` };
  if (!host) return { drop: `library behaviour ${el.id} names no enemy of this game` };
  if (!el.views.includes(view)) return { drop: `library behaviour ${el.id} is not proven in the ${view} view` };
  if (!el.archetypes.includes(host.archetype)) return { drop: `library behaviour ${el.id} is not proven on a ${host.archetype} (${host.id})` };
  let minion = "";
  if (el.needs.includes("minion")) {
    minion = minionFor(host, enemies);
    if (!minion) return { drop: `library behaviour ${el.id} needs a minion and ${host.id} has no other enemy to call` };
  }
  const fill = (x: Behavior["states"][number]["enter"][number]) => (x.ref === MINION_REF ? { ...x, ref: minion } : { ...x });
  const states = el.behavior.states.map((s) => ({
    id: s.id, enter: s.enter.map(fill), tick: s.tick.map(fill), every: s.every, transitions: s.transitions.map((t) => ({ ...t })),
  }));
  return { states, element: el.id };
}

/**
 * Whether a compiled behaviour is a library element as compile wrote it: the element's id
 * (or `<id>_<n>` when two enemies use the same one) with the element's states in order.
 * The repair ladder keeps these through its first cut (stages/fixes.ts).
 */
export function isLibraryBehavior(b: Pick<Behavior, "id" | "states">): boolean {
  const el = behaviorElementById(b.id) ?? behaviorElementById(b.id.replace(/_\d+$/, ""));
  if (!el || el.behavior.states.length !== b.states.length) return false;
  return el.behavior.states.every((st, i) => st.id === b.states[i]!.id);
}
