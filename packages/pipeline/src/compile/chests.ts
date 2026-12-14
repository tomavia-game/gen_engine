/**
 * A chest written with no item gives nothing (#98): the sim's chest gives its `item` only. When
 * its name (or look) names exactly one item that nothing else gives, the chest holds that item;
 * otherwise it is left for verify (`object.chest_empty`) and the repair stage.
 */
import type { GameSpec } from "@gen/spec";
import { chestItemFor, objectUsed, unsourcedItems } from "@gen/verify/chests";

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

/**
 * A chest left with neither an item nor a flag (a cut removed what it held: pruneDangling blanks
 * the item) and that nothing else uses is refilled from the unsourced item its name names, or
 * removed, so a ladder step never leaves object.chest_empty behind. Returns whether it removed
 * anything (the caller prunes again: a removed chest may have been named).
 */
export function mendEmptyChests(spec: GameSpec, log: (msg: string) => void): boolean {
  let removed = false;
  const unsourced = unsourcedItems(spec);
  for (let i = spec.objects.length - 1; i >= 0; i--) {
    const o = spec.objects[i]!;
    if (o.type !== "chest" || o.item || o.flag || objectUsed(spec, o.id)) continue;
    const item = chestItemFor(spec, o, unsourced);
    if (item) {
      o.item = item;
      unsourced.splice(unsourced.indexOf(item), 1);
      log(`chest ${o.id}: lost its item; now holds ${item}, which its name names and nothing else gives`);
      continue;
    }
    spec.objects.splice(i, 1);
    removed = true;
    log(`chest ${o.id}: removed, it held nothing any more`);
  }
  return removed;
}
