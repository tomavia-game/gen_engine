import { MINION_REF, behaviorElementById } from "@gen/design";
import type { Behavior, Enemy, View } from "@gen/spec";
import { slug } from "../util/text";

export type ElementUse = { states: Behavior["states"]; element: string } | { drop: string };

function minionFor(host: Enemy, enemies: readonly Enemy[]): string {
  if (host.minion && host.minion !== host.id && enemies.some((e) => e.id === host.minion)) return host.minion;
  const pool = enemies.filter((e) => e.id !== host.id && e.archetype !== "spawner");
  const best = [...pool].sort((a, b) => a.toughness - b.toughness || Number(b.archetype === "swarm") - Number(a.archetype === "swarm"))[0];
  return best?.id ?? "";
}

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

export function isLibraryBehavior(b: Pick<Behavior, "id" | "states">): boolean {
  const el = behaviorElementById(b.id) ?? behaviorElementById(b.id.replace(/_\d+$/, ""));
  if (!el || el.behavior.states.length !== b.states.length) return false;
  return el.behavior.states.every((st, i) => st.id === b.states[i]!.id);
}
