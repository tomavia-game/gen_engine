import { OPEN_FAIR, PROPERTY, type Property } from "@gen/spec";
import type { Game } from "../../game";
import { listOf } from "../../guide/words";
import { core, emitSave, openArea } from "../core";
import { currency, giveMoney, money, takeMoney } from "../crime";
import { tierOf } from "../missions/deps";
import { giveVehicle } from "../vehicles";
import { city, propertiesOf, propertyDef } from "./data";
import { near } from "./places";

export const priceOf = (p: Property): number => tierOf(PROPERTY.price, p.price);
export const incomeOf = (p: Property): number => (p.income > 0 ? tierOf(PROPERTY.income, p.income) : 0);

export function propertyDoor(g: Game, p: Property): { x: number; y: number; name: string } | null {
  const a = openArea(g);
  const poi = a?.open?.pois.find((x) => x.id === p.at);
  if (!poi) return null;
  const d = poi.door ?? poi;
  return { x: d.x, y: d.y, name: poi.name };
}

export const owns = (g: Game, id: string): boolean => city(g).owned.includes(id);

export function propertyHere(g: Game): Property | null {
  const a = openArea(g);
  if (!a || g.area !== a || !g.player.alive) return null;
  for (const p of propertiesOf(g)) {
    const d = propertyDoor(g, p);
    if (d && near(g.player.x, g.player.y, d.x, d.y, PROPERTY.near)) return p;
  }
  return null;
}

export function buyProperty(g: Game, id: string): string {
  const p = propertyDef(g, id);
  if (!p) return "There is no such place for sale.";
  if (owns(g, id)) return `${p.name} is already yours.`;
  if (propertyHere(g)?.id !== id) return `Go to ${propertyDoor(g, p)?.name ?? p.name} to buy it.`;
  const price = priceOf(p);
  const have = money(g);
  if (have < price) {
    const cur = g.spec.items.find((i) => i.id === currency(g))?.name.toLowerCase() ?? "money";
    return `${p.name} costs ${price} ${cur}. You have ${have}: earn ${price - have} more.`;
  }
  takeMoney(g, price);
  grantProperty(g, p, price);
  return "";
}

export function grantProperty(g: Game, p: Property, paid: number): void {
  const d = city(g);
  if (d.owned.includes(p.id)) return;
  d.owned.push(p.id);
  d.bank[p.id] = 0;
  const a = openArea(g);
  const door = propertyDoor(g, p);
  const c = core(g);
  if (a && door) {
    if (!c.found.includes(p.at)) c.found.push(p.at);
    if (p.safehouse && !c.rests.some((r) => r.area === a.id && Math.abs(r.x - door.x) < 2 && Math.abs(r.y - door.y) < 2)) {
      c.rests.push({ area: a.id, x: door.x, y: door.y });
    }
    if (p.vehicle) giveVehicle(g, p.vehicle, { x: door.x, y: door.y }, `property:${p.id}`);
  }
  if (propertyHere(g)?.id === p.id) d.at = p.id;
  g.emit({ t: "property", property: p.id, state: "bought", n: paid });
  const gives = [p.safehouse ? "a place to heal and save" : "", p.vehicle ? "a vehicle outside" : "", incomeOf(p) ? `${incomeOf(p)} a day` : ""].filter(Boolean);
  g.emit({ t: "toast", text: `You bought ${p.name}.${gives.length ? ` It gives you ${listOf(gives)}.` : ""}` });
  g.signal("property_bought", p.id, 1);
  g.d.guideDirty = true;
}

export function tickProperty(g: Game): void {
  const d = city(g);
  const c = core(g);
  if (d.day === 0) d.day = c.day;
  if (c.day > d.day) {
    const days = c.day - d.day;
    d.day = c.day;
    for (const id of d.owned) {
      const p = propertyDef(g, id);
      const inc = p ? incomeOf(p) : 0;
      if (inc) d.bank[id] = Math.min(inc * PROPERTY.holdDays, (d.bank[id] ?? 0) + inc * days);
    }
  }
  const here = propertyHere(g);
  const id = here?.id ?? "";
  if (id === d.at) return;
  d.at = id;
  if (!here || !owns(g, here.id)) return;
  visit(g, here);
}

function visit(g: Game, p: Property): void {
  const d = city(g);
  const bank = d.bank[p.id] ?? 0;
  if (bank > 0) {
    d.bank[p.id] = 0;
    giveMoney(g, bank);
    g.emit({ t: "property", property: p.id, state: "income", n: bank });
  }
  if (!p.safehouse) {
    if (bank > 0) g.emit({ t: "toast", text: `You collected ${bank} from ${p.name}.` });
    return;
  }
  const pl = g.player;
  pl.hp = pl.maxHp;
  g.d.state.player.hp = pl.hp;
  emitSave(g);
  g.emit({ t: "toast", text: bank > 0 ? `${p.name}: you collected ${bank}, your health is full and the game is saved.` : `${p.name}: your health is full and the game is saved.` });
}

export function nearOwnedSafehouse(g: Game, x: number, y: number): boolean {
  if (!propertiesOf(g).length) return false;
  const d = city(g);
  if (!d.owned.length || g.area !== openArea(g)) return false;
  for (const id of d.owned) {
    const p = propertyDef(g, id);
    if (!p?.safehouse) continue;
    const door = propertyDoor(g, p);
    if (door && near(x, y, door.x, door.y, OPEN_FAIR.safeRadius)) return true;
  }
  return false;
}
