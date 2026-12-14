/**
 * A chest written with no item gives nothing (#98): the sim's chest gives its `item` only. When
 * its name (or look) names exactly one item that nothing else gives, the chest holds that item;
 * otherwise it is left for verify (`object.chest_empty`) and the repair stage.
 */
import type { GameSpec } from "@gen/spec";
import { chestItemFor, unsourcedItems } from "@gen/verify/chests";

export function fillEmptyChests(spec: GameSpec, fix: (msg: string) => void): void {
  const unsourced = unsourcedItems(spec);
  for (const o of spec.objects) {
    if (o.type !== "chest" || o.item) continue;
    const item = chestItemFor(spec, o, unsourced);
    if (!item) continue;
    o.item = item;
    unsourced.splice(unsourced.indexOf(item), 1);
    fix(`chest ${o.id}: had no item; now holds ${item}, which its name names and nothing else gave`);
  }
}
