/**
 * Which street events a game can run: the engine's own rule (`eventUnfit` in
 * `@gen/sim/open/life/fit`, which @gen/verify's `life.event_unfit` uses), mirrored here because
 * the pipeline does not depend on the simulation. `fit.test.ts` checks that both agree on
 * every kind over a set of specs, so a change in the engine shows up as a failing test.
 */
import { WORLD_EVENTS, available, type GameSpec } from "@gen/spec";

/** Enemies that can play a thief or an ambusher: not the law's, not a crew's, not flying. */
export function hasHostiles(spec: Pick<GameSpec, "open" | "factions" | "enemies">): boolean {
  const law = spec.open?.wanted.faction ?? "";
  const crew = new Set((spec.factions ?? []).filter((f) => f.kind === "crew" || f.id === law).flatMap((f) => f.members));
  return spec.enemies.some((e) => !crew.has(e.id) && e.faction !== law && !e.flying);
}

const currencyOf = (spec: Pick<GameSpec, "progression" | "items">) => spec.progression.currency || spec.items.find((i) => i.kind === "currency")?.id || "";

/** Something to put in a supply crate: the currency, ammo, a consumable or a material. */
function crate(spec: GameSpec): boolean {
  if (currencyOf(spec)) return true;
  return ["ammo", "consumable", "material"].some((k) => spec.items.some((i) => i.kind === k));
}

/** Something a trader sells that no shop does (else any consumable). */
function traderGoods(spec: GameSpec): boolean {
  const sold = new Set(spec.npcs.flatMap((n) => n.shop.map((s) => s.item)));
  return ["consumable", "ammo", "weapon", "material", "tool"].some((k) => spec.items.some((i) => i.kind === k && !sold.has(i.id))) || spec.items.some((i) => i.kind === "consumable");
}

/** Why a street event kind cannot happen in this game, "" when it can. */
export function eventUnfitHere(spec: GameSpec, kind: string): string {
  const peds = !!spec.peds?.length;
  switch (kind) {
    case "mugging":
      if (!peds) return "it needs pedestrians (peds) to rob";
      return hasHostiles(spec) ? "" : "it needs an enemy outside the law and crews to play the thief";
    case "ambush":
      return hasHostiles(spec) ? "" : "it needs an enemy outside the law and crews to ambush the player";
    case "stranded":
      return peds ? "" : "it needs pedestrians (peds) to be the one asking";
    case "supply_drop":
      return crate(spec) ? "" : "it needs a currency, ammo, a consumable or a material to put in the crate";
    case "trader":
      if (!peds) return "it needs pedestrians (peds) for the trader's look";
      if (!currencyOf(spec)) return "it needs a currency to pay with";
      return traderGoods(spec) ? "" : "it needs a consumable, ammo, weapon, material or tool item to sell";
    default:
      return "the engine does not run this kind";
  }
}

/** Street events that suit a family (docs/FLESHOUT.md, "Authoring notes"): the wilds have no passers-by. */
export const FAMILY_EVENTS: Readonly<Record<string, readonly string[]>> = {
  city: ["mugging", "ambush", "supply_drop", "trader", "stranded"],
  both: ["mugging", "ambush", "supply_drop", "trader", "stranded"],
  core: ["ambush", "supply_drop", "trader", "stranded", "mugging"],
  survival: ["ambush", "supply_drop"],
};

/** The kinds of street event this game can run, among `wanted` (default: the family's), enabled and fitting. */
export function fittingEvents(spec: GameSpec, wanted?: readonly string[]): string[] {
  const on = new Set<string>(available(WORLD_EVENTS));
  const list = wanted ?? FAMILY_EVENTS[spec.open?.family ?? "core"] ?? [];
  return [...new Set(list)].filter((k) => on.has(k) && !eventUnfitHere(spec, k));
}
