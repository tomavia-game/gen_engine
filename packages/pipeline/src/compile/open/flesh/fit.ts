import { WORLD_EVENTS, available, type GameSpec } from "@gen/spec";

export function hasHostiles(spec: Pick<GameSpec, "open" | "factions" | "enemies">): boolean {
  const law = spec.open?.wanted.faction ?? "";
  const crew = new Set((spec.factions ?? []).filter((f) => f.kind === "crew" || f.id === law).flatMap((f) => f.members));
  return spec.enemies.some((e) => !crew.has(e.id) && e.faction !== law && !e.flying);
}

const currencyOf = (spec: Pick<GameSpec, "progression" | "items">) => spec.progression.currency || spec.items.find((i) => i.kind === "currency")?.id || "";

function crate(spec: GameSpec): boolean {
  if (currencyOf(spec)) return true;
  return ["ammo", "consumable", "material"].some((k) => spec.items.some((i) => i.kind === k));
}

function traderGoods(spec: GameSpec): boolean {
  const sold = new Set(spec.npcs.flatMap((n) => n.shop.map((s) => s.item)));
  return ["consumable", "ammo", "weapon", "material", "tool"].some((k) => spec.items.some((i) => i.kind === k && !sold.has(i.id))) || spec.items.some((i) => i.kind === "consumable");
}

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

export const FAMILY_EVENTS: Readonly<Record<string, readonly string[]>> = {
  city: ["mugging", "ambush", "supply_drop", "trader", "stranded"],
  both: ["mugging", "ambush", "supply_drop", "trader", "stranded"],
  core: ["ambush", "supply_drop", "trader", "stranded", "mugging"],
  survival: ["ambush", "supply_drop"],
};

export function fittingEvents(spec: GameSpec, wanted?: readonly string[]): string[] {
  const on = new Set<string>(available(WORLD_EVENTS));
  const list = wanted ?? FAMILY_EVENTS[spec.open?.family ?? "core"] ?? [];
  return [...new Set(list)].filter((k) => on.has(k) && !eventUnfitHere(spec, k));
}
