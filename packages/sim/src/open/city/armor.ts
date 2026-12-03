/**
 * Armour (item kind `armor`, docs/FLESHOUT.md C1). Picking one up or buying one wears it
 * at once: PROPERTY.armor[tier] of the player's max health in armour points, which take
 * damage before health and never regenerate. A better piece replaces a worn-down one; a
 * worse one does nothing while the worn armour is stronger. Falling (or being arrested)
 * loses what is left.
 */
import { PROPERTY, type Item } from "@gen/spec";
import type { Game } from "../../game";
import type { ItemKindImpl } from "../../logic/items";
import { tierOf } from "../missions/deps";
import { city } from "./data";

/** Armour points an armour item gives this player. */
export const armorPoints = (g: Game, item: Item): number => Math.max(1, Math.round(tierOf(PROPERTY.armor, item.n || 1) * g.player.maxHp));

export function wearArmor(g: Game, item: Item): boolean {
  const d = city(g);
  const pts = armorPoints(g, item);
  if (pts <= d.armor) {
    g.emit({ t: "toast", text: "Your armour is already stronger than this." });
    return false;
  }
  d.armor = pts;
  d.armorMax = pts;
  g.emit({ t: "toast", text: `${item.name} on: it takes the next ${pts} damage before your health does.` });
  return true;
}

/** Item kind armor: worn when gained, never kept in the inventory. */
export const ARMOR_ITEM: ItemKindImpl = {
  gain(g, item) {
    if (g.spec.open) wearArmor(g, item);
    return false;
  },
};

/** Damage after armour: points soak up what they can. */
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

/** PlayerView.armor: what is left of the worn armour, 0..1 of what it started with. */
export function armorView(g: Game): number {
  const d = city(g);
  return d.armor > 0 ? Math.min(1, Math.round((d.armor / Math.max(1, d.armorMax)) * 100) / 100) : 0;
}
