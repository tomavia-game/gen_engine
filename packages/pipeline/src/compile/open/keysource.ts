/**
 * A story key's only source is the mission that gives it (issue #81): an object that also holds it
 * is shut until that mission is done (it still opens, later, so it is not a chest of nothing), and
 * a shop that sells it or an enemy that drops it no longer does.
 */
import type { GameSpec } from "@gen/spec";
import { earlyKeys } from "@gen/verify";

export function settleKeySources(spec: GameSpec, fix: (m: string) => void): void {
  for (const k of earlyKeys(spec)) {
    for (const i of k.objects) {
      const ob = spec.objects[i]!;
      if (ob.gate && ob.gate.kind !== "quest") continue;
      ob.gate = { kind: "quest", ref: k.quest, n: 1 };
      fix(`object ${ob.id}: held ${k.item} before mission ${k.quest} hands it out; it stays shut until ${k.quest} is done`);
    }
    for (const n of spec.npcs) {
      const before = n.shop.length;
      n.shop = n.shop.filter((s) => s.item !== k.item);
      if (n.shop.length < before) fix(`shop of ${n.id}: sold ${k.item}, which mission ${k.quest} hands out; no longer`);
    }
    for (const e of [...spec.enemies, ...spec.bosses]) {
      const before = (e.drops ?? []).length;
      if (!before) continue;
      e.drops = (e.drops ?? []).filter((d) => d.item !== k.item);
      if (e.drops.length < before) fix(`${e.id}: dropped ${k.item}, which mission ${k.quest} hands out; no longer`);
    }
  }
}
