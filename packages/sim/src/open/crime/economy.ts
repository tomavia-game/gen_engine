import { ECONOMY, districtAt } from "@gen/spec";
import type { Entity } from "../../entity";
import { setAnim } from "../../entity";
import type { Game } from "../../game";
import type { ObjectImpl } from "../../objects";
import { spawnPickup } from "../../spawn";
import { takeItem } from "../../logic/items";
import { poiKind, type PoiKindImpl } from "../core";
import { crime } from "./data";
import { clearWanted, hasWanted, stars } from "./wanted";

export function currency(g: Game): string {
  return g.spec.progression.currency || g.spec.items.find((i) => i.kind === "currency")?.id || "";
}

export function money(g: Game): number {
  const cur = currency(g);
  return cur ? g.d.state.player.inventory[cur] ?? 0 : 0;
}

export function giveMoney(g: Game, amount: number): void {
  const cur = currency(g);
  const n = Math.round(amount);
  if (!cur || n === 0) return;
  if (n < 0) return void takeMoney(g, -n);
  const inv = g.d.state.player.inventory;
  inv[cur] = (inv[cur] ?? 0) + n;
  announce(g, n);
}

export function takeMoney(g: Game, amount: number): number {
  const cur = currency(g);
  if (!cur || amount <= 0) return 0;
  const took = takeItem(g, cur, Math.round(amount));
  if (took > 0) announce(g, -took);
  return took;
}

export function rewardMoney(g: Game, tier: number): number {
  const t = Math.max(-5, Math.min(5, Math.round(tier)));
  const amount = Math.sign(t) * ECONOMY.reward[Math.abs(t)]!;
  if (amount > 0) giveMoney(g, amount);
  else if (amount < 0) takeMoney(g, -amount);
  return amount;
}

function announce(g: Game, n: number): void {
  const total = money(g);
  crime(g).money = total;
  g.emit({ t: "money", n, total });
}

export function moneySeen(g: Game, total: number): void {
  crime(g).money = total;
}

export function settleMoney(g: Game): void {
  const c = crime(g);
  const now = money(g);
  if (now === c.money) return;
  const n = now - c.money;
  c.money = now;
  g.emit({ t: "money", n, total: now });
}

export function dropMoney(g: Game, e: Entity, x: number, y: number): void {
  const a = g.area;
  if (!a.open) return;
  const cur = currency(g);
  if (!cur) return;
  const region = g.spec.regions.find((r) => r.id === districtAt(a, x, y));
  if (!region?.district?.turf) return;
  const def = g.spec.enemies.find((d) => d.id === e.ref);
  const per = Math.max(1, g.spec.items.find((i) => i.id === cur)?.n || 1);
  const n = Math.floor((ECONOMY.drop[Math.max(1, Math.min(5, def?.toughness ?? 1))] ?? 0) / per);
  if (n > 0) spawnPickup(g, cur, x, y, n);
}

export const garagePrice = () => ECONOMY.price[ECONOMY.garage]!;

export interface GarageVehicles {
  damaged(g: Game): boolean;
  repair(g: Game): void;
}
let garageVehicles: GarageVehicles | null = null;
export function registerGarageVehicles(h: GarageVehicles | null): void {
  garageVehicles = h;
}

export function useGarage(g: Game, at: { x: number; y: number }): boolean {
  const wanted = hasWanted(g) && stars(g) > 0;
  const damaged = !!garageVehicles?.damaged(g);
  if (!wanted && !damaged) {
    g.emit({ t: "toast", text: "Your vehicle has no damage, and nobody is looking for you." });
    return false;
  }
  const price = garagePrice();
  if (money(g) < price) {
    g.emit({ t: "toast", text: `The garage charges ${price}. You have ${money(g)}.` });
    return false;
  }
  takeMoney(g, price);
  if (damaged) garageVehicles!.repair(g);
  if (wanted) clearWanted(g);
  g.emit({ t: "object", id: g.player.id, ref: "garage", type: "garage", state: "use", x: at.x, y: at.y });
  g.emit({ t: "toast", text: wanted ? "Your vehicle is repaired and repainted, and nobody is looking for you now." : "Your vehicle is repaired." });
  return true;
}

export const GARAGE_OBJECT: ObjectImpl = {
  init(_g, e) {
    setAnim(e, "idle");
  },
  canUse: (g) => (hasWanted(g) && stars(g) > 0) || !!garageVehicles?.damaged(g),
  use(g, e) {
    if (useGarage(g, e)) g.signal("interact", e.ref, 0);
  },
};

export interface CrimePoiKind extends PoiKindImpl {
  price?: number;
}

export function crimePoiKinds(): Record<string, CrimePoiKind> {
  return {
    armory: { ...poiKind("armory"), services: ["weapons", "ammo"] },
    garage: { ...poiKind("garage"), services: ["repair", "respray", "lose the wanted level", "vehicles"], price: ECONOMY.garage },
  };
}
