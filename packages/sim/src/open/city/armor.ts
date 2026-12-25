import { PROPERTY, type Item } from "@gen/spec";
import type { Game } from "../../game";
import { definite } from "../../guide/words";
import type { ItemKindImpl } from "../../logic/items";
import { tierOf } from "../missions/deps";
import { city } from "./data";

export const armorPoints = (g: Game, item: Item): number => Math.max(1, Math.round(tierOf(PROPERTY.armor, item.n || 1) * g.player.maxHp));

export function wearArmor(g: Game, item: Item): boolean {
  const d = city(g);
  const pts = armorPoints(g, item);
  if (pts <= d.armor) {
    g.emit({ t: "toast", text: "The armour you are wearing is stronger." });
    return false;
  }
  d.armor = pts;
  d.armorMax = pts;
  g.emit({ t: "toast", text: `You put on ${definite(item.name)}. It adds ${pts} armour.` });
  return true;
}

export const ARMOR_ITEM: ItemKindImpl = {
  gain(g, item) {
    if (g.spec.open) wearArmor(g, item);
    return false;
  },
};

export function absorb(g: Game, dmg: number): number {
  const d = city(g);
  if (d.armor <= 0 || dmg <= 0) return dmg;
  const took = Math.min(d.armor, dmg);
  d.armor -= took;
  if (d.armor <= 0) {
    d.armor = 0;
    d.armorMax = 0;
    g.emit({ t: "toast", text: "Your armour is used up." });
  }
  return dmg - took;
}

export function dropArmor(g: Game): void {
  const d = city(g);
  d.armor = 0;
  d.armorMax = 0;
}

export function armorView(g: Game): number {
  const d = city(g);
  return d.armor > 0 ? Math.min(1, Math.round((d.armor / Math.max(1, d.armorMax)) * 100) / 100) : 0;
}
