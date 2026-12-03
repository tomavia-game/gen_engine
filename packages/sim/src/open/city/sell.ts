/**
 * Selling to a shop (`shop_sell`, docs/FLESHOUT.md C1). Pure over the spec and the
 * inventory, so the sim and the runtime's Sell tab compute the same offers.
 *
 * A shop buys at PROPERTY.sellShare of a price: what it sells the item for itself, else
 * the cheapest price any shop in the game asks, else ECONOMY.reward[1]. It never buys
 * quest items, keys, the currency, ownership and one-off pickups (vehicle, ability,
 * upgrade, blueprint, weapon, ammo, armour), or the last tool of a tool kind, so selling
 * can never block progress.
 */
import { ECONOMY, PROPERTY, type GameSpec } from "@gen/spec";

export interface SellOffer {
  item: string;
  /** How many the player holds and may sell. */
  n: number;
  /** Money for one. */
  price: number;
}

const NEVER = new Set(["quest", "key", "currency", "vehicle", "ability", "upgrade", "blueprint", "weapon", "ammo", "armor"]);

/** What one of `item` fetches at a shop selling `stock` (null when shops do not buy it). */
export function sellPrice(spec: GameSpec, item: string, stock: readonly { item: string; price: number }[]): number | null {
  const def = spec.items.find((i) => i.id === item);
  if (!def || NEVER.has(def.kind) || item === spec.progression.currency) return null;
  let base = stock.find((s) => s.item === item)?.price ?? -1;
  if (base < 0) {
    for (const npc of spec.npcs) for (const s of npc.shop) if (s.item === item && (base < 0 || s.price < base)) base = s.price;
  }
  if (base < 0) base = ECONOMY.reward[1]!;
  return Math.max(1, Math.floor(base * PROPERTY.sellShare));
}

/** Everything the player could sell at a shop selling `stock`, in inventory order. */
export function sellOffers(spec: GameSpec, inventory: Readonly<Record<string, number>>, stock: readonly { item: string; price: number }[]): SellOffer[] {
  const out: SellOffer[] = [];
  for (const [item, have] of Object.entries(inventory)) {
    if (!(have > 0)) continue;
    const price = sellPrice(spec, item, stock);
    if (price === null) continue;
    const def = spec.items.find((i) => i.id === item)!;
    let n = have;
    if (def.kind === "tool") {
      // Keep one tool of each tool kind: the last of a kind is never sold.
      const sameKind = Object.entries(inventory).reduce((s, [id, k]) => {
        const d = spec.items.find((i) => i.id === id);
        return d && d.kind === "tool" && d.ref === def.ref && k > 0 ? s + k : s;
      }, 0);
      n = Math.min(have, sameKind - 1);
    }
    if (n > 0) out.push({ item, n, price });
  }
  return out;
}
