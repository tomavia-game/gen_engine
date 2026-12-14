/**
 * trader: a wandering trader stops for a while and sells one thing no shop in the game
 * sells, at ECONOMY.price[LIFE.traderPrice]. Facing them offers "Buy ..." with the price.
 * Done when the player bought something before the trader moves on, missed otherwise.
 */
import { ECONOMY, LIFE, type GameSpec } from "@gen/spec";
import { giveItem } from "../../../logic/items";
import type { EventImpl } from "./kit";
import { eventPed } from "./kit";
import { currency, money, takeMoney } from "../../crime/economy";
import { say } from "../say";
import { SAY, buyLabel, itemName, pedCalled, sentence, whereFrom } from "../texts";
import { indefinite } from "../../../guide/words";

const KINDS = ["consumable", "ammo", "weapon", "material", "tool"];

/** What a trader sells: the first useful item no NPC shop sells, else the first consumable. */
export function traderItem(spec: GameSpec): string {
  const sold = new Set(spec.npcs.flatMap((n) => n.shop.map((s) => s.item)));
  for (const kind of KINDS) {
    const it = spec.items.find((i) => i.kind === kind && !sold.has(i.id));
    if (it) return it.id;
  }
  return spec.items.find((i) => i.kind === "consumable")?.id ?? "";
}

export const traderPrice = (): number => ECONOMY.price[LIFE.traderPrice]!;

export const TRADER: EventImpl = {
  label: "Trader",
  hostile: false,
  unfit(spec: GameSpec) {
    if (!spec.peds?.length) return "it needs pedestrians (peds) for the trader's look";
    if (!(spec.progression.currency || spec.items.some((i) => i.kind === "currency"))) return "it needs a currency to pay with";
    return traderItem(spec) ? "" : "it needs a consumable, ammo, weapon, material or tool item to sell";
  },
  start(g, ev) {
    const item = traderItem(g.spec);
    if (!item || !currency(g)) return false;
    const e = eventPed(g, ev, ev.x, ev.y);
    if (!e) return false;
    ev.s.item = item;
    ev.n.price = traderPrice();
    ev.n.trader = e.id;
    return true;
  },
  tick(g, ev) {
    const e = g.get(ev.n.trader ?? 0);
    if (!e || !e.alive || e.ai.lf !== "hold") return ev.n.bought ? "done" : "missed";
    if (!e.say && Math.hypot(g.player.x - e.x, g.player.y - e.y) < 5 && !ev.n.greeted) {
      ev.n.greeted = 1;
      say(g, e, pedCalled(g, e.ref), SAY.traderHello);
    }
    return "run";
  },
  acts(g, ev, e) {
    if (e.id !== ev.n.trader) return [];
    return [{ id: "trade", label: buyLabel(g, ev.s.item!, ev.n.price!, currency(g)) }];
  },
  act(g, ev, e, id) {
    if (id !== "trade" || e.id !== ev.n.trader) return;
    const price = ev.n.price!;
    if (money(g) < price) {
      g.emit({ t: "toast", text: `You need ${price} ${itemName(g, currency(g))} for ${indefinite(itemName(g, ev.s.item!))}.` });
      return;
    }
    takeMoney(g, price);
    giveItem(g, ev.s.item!, 1, { x: e.x, y: e.y });
    ev.n.bought = (ev.n.bought ?? 0) + 1;
    say(g, e, pedCalled(g, e.ref), SAY.traderThanks);
  },
  text(g, ev) {
    return sentence(`A trader has stopped ${whereFrom(g, ev.x, ev.y)}, selling ${indefinite(itemName(g, ev.s.item ?? ""))} that no shop sells. Go and buy one before they move on`);
  },
  timeout: (_g, ev) => (ev.n.bought ? "done" : "missed"),
  doneText: () => "The trader moved on. You got what they had.",
  missedText: () => "The trader moved on.",
};
