import type { Game } from "../game";
import { mechPrice } from "../mechanics/systems";
import { giveItem, takeItem } from "./items";

function currency(g: Game): string {
  return g.spec.progression.currency || g.spec.items.find((i) => i.kind === "currency")?.id || "";
}

export function refreshShop(g: Game): void {
  const s = g.d.state;
  if (!s.shop) return;
  const have = g.d.state.player.inventory[currency(g)] ?? 0;
  for (const it of s.shop.items) it.affordable = have >= it.price;
}

export function openShop(g: Game, npcId: string): void {
  const npc = g.spec.npcs.find((n) => n.id === npcId);
  if (!npc || !npc.shop.length) return;
  const s = g.d.state;
  s.mode = "shop";
  s.shop = { npc: npcId, items: npc.shop.map((x) => ({ item: x.item, price: mechPrice(g, npcId, x.item, x.price), affordable: false })) };
  refreshShop(g);
}

export function buyItem(g: Game, item: string): boolean {
  const s = g.d.state;
  if (!s.shop) return false;
  const entry = s.shop.items.find((x) => x.item === item);
  if (!entry) return false;
  const cur = currency(g);
  const have = s.player.inventory[cur] ?? 0;
  if (have < entry.price) {
    g.emit({ t: "toast", text: "You cannot afford that." });
    return false;
  }
  if (entry.price > 0) takeItem(g, cur, entry.price);
  giveItem(g, item, 1);
  refreshShop(g);
  return true;
}

export function closeShop(g: Game): void {
  const s = g.d.state;
  s.shop = null;
  if (s.mode === "shop") s.mode = "playing";
}
