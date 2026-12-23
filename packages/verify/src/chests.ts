import type { GameSpec, WorldObject } from "@gen/spec";
import type { Ctx } from "./context";
import { scatteredItems, staticSupply } from "./supply";
import { forEachActionList } from "./view";

const words = (s: string): Set<string> =>
  new Set(s.toLowerCase().split(/[^a-z]+/).filter((w) => w.length >= 4).map((w) => w.replace(/(?<=[^s])s$/, "")));

export function unsourcedItems(spec: GameSpec): string[] {
  const scattered = scatteredItems(spec);
  return spec.items.filter((it) => it.kind !== "currency" && staticSupply(spec, it.id, scattered).sources === 0).map((it) => it.id);
}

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

export function objectUsed(spec: GameSpec, id: string): boolean {
  if (spec.quests.some((q) => q.stages.some((st) => st.objective.ref === id || st.objective.to === id))) return true;
  if (spec.rules.some((r) => r.ref === id)) return true;
  let used = false;
  forEachActionList(spec, (arr) => { if (arr.some((a) => a.ref === id)) used = true; });
  return used;
}

export function checkChests(ctx: Ctx): void {
  ctx.spec.objects.forEach((o, oi) => {
    if (o.type !== "chest" || o.item) return;
    if (!o.flag && objectUsed(ctx.spec, o.id)) return;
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
