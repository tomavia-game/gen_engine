/**
 * Chests that give nothing (#98). The sim's chest gives its `item` only; a model sometimes
 * writes a chest with a `flag` (documented for switches, plates and torches) and no item, so
 * opening it gives nothing while the item it was meant to hold has no source at all. Compile
 * fills such a chest from the unsourced item its name (or its look) names
 * (packages/pipeline/src/compile/chests.ts); a chest left empty is reported here.
 */
import type { GameSpec, WorldObject } from "@gen/spec";
import type { Ctx } from "./context";
import { scatteredItems, staticSupply } from "./supply";

const words = (s: string): Set<string> =>
  new Set(s.toLowerCase().split(/[^a-z]+/).filter((w) => w.length >= 4).map((w) => w.replace(/(?<=[^s])s$/, "")));

/** Items nothing gives the player (no beat, chest, drop, shop, start item or action). */
export function unsourcedItems(spec: GameSpec): string[] {
  const scattered = scatteredItems(spec);
  return spec.items.filter((it) => it.kind !== "currency" && staticSupply(spec, it.id, scattered).sources === 0).map((it) => it.id);
}

/**
 * The one unsourced item an empty chest names: a word of the chest's name shared with the item's
 * name, else a word of its look. Undefined when none or several match (no guessing).
 */
export function chestItemFor(spec: GameSpec, chest: WorldObject, unsourced = unsourcedItems(spec)): string | undefined {
  const items = unsourced.map((id) => spec.items.find((i) => i.id === id)!).filter(Boolean);
  for (const text of [chest.name, chest.look?.tags ?? ""]) {
    const mine = words(text);
    const hits = items.filter((it) => [...words(it.name)].some((w) => mine.has(w)));
    if (hits.length === 1) return hits[0]!.id;
    if (hits.length > 1) return undefined;
  }
  return undefined;
}

export function checkChests(ctx: Ctx): void {
  ctx.spec.objects.forEach((o, oi) => {
    if (o.type !== "chest" || o.item) return;
    if (o.flag) {
      ctx.add("object.chest_empty", `objects[${oi}].item`,
        `Chest ${o.id} has a flag (${o.flag}) and no item: opening it gives nothing.`,
        "Give the chest the item it holds; a flag alone belongs on a switch, plate or torch.", "warn");
    } else {
      ctx.add("object.chest_empty", `objects[${oi}].item`, `Chest ${o.id} has neither an item nor a flag: opening it does nothing.`,
        "Give the chest the item it holds, or use another object.");
    }
  });
}
