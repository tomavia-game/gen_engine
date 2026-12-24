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
