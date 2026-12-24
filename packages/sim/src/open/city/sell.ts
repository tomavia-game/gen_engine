import { ECONOMY, PROPERTY, type GameSpec } from "@gen/spec";

export interface SellOffer {
  item: string;
  n: number;
  price: number;
}

const NEVER = new Set(["quest", "key", "currency", "vehicle", "ability", "upgrade", "blueprint", "weapon", "ammo", "armor"]);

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

export function sellOffers(spec: GameSpec, inventory: Readonly<Record<string, number>>, stock: readonly { item: string; price: number }[]): SellOffer[] {
  const out: SellOffer[] = [];
  for (const [item, have] of Object.entries(inventory)) {
    if (!(have > 0)) continue;
    const price = sellPrice(spec, item, stock);
    if (price === null) continue;
    const def = spec.items.find((i) => i.id === item)!;
    let n = have;
    if (def.kind === "tool") {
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
